// The upload and proofing tool.
// Reads PDF, JPG and PNG files in the browser, checks size, bleed, resolution and
// safe zone, and shows exactly where the job will be trimmed.

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.min.mjs';
const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/pdf.worker.min.mjs';
const PDFLIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';

export const BLEED = 0.125;   // inches added on every side
export const SAFE = 0.125;    // inches inside the trim line
const TOL = 0.04;             // size tolerance in inches
const RATIO_TOL = 0.015;      // aspect ratio tolerance for images
const MAX_MB = 50;
const RENDER_LONG_SIDE = 2000;

const ICON = {
  ok: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  warn: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>',
  bad: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/></svg>',
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const near = (a, b, t = TOL) => Math.abs(a - b) <= t;
const inch = (n) => `${(+n).toFixed(3).replace(/\.?0+$/, '')}″`;

// Colour mode of a PDF: reads colour spaces and the colour operators inside its (compressed) page streams
const latin1 = (u8) => { let t = ''; for (let i = 0; i < u8.length; i += 0x8000) t += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return t; };
async function inflate(u8) {
  try {
    const ds = new DecompressionStream('deflate');
    const out = await new Response(new Blob([u8]).stream().pipeThrough(ds)).arrayBuffer();
    return new Uint8Array(out);
  } catch { return null; }
}
async function pdfColour(buf) {
  const bytes = new Uint8Array(buf);
  const raw = latin1(bytes);
  let all = raw, budget = 25e6, n = 0;
  const re = /<<((?:(?!>>\s*stream)[\s\S]){0,800})>>\s*stream\r?\n/g;
  let m;
  while ((m = re.exec(raw)) && budget > 0 && n < 400) {
    const dict = m[1];
    if (!/FlateDecode/.test(dict) || /\/Subtype\s*\/Image/.test(dict)) continue;
    const startAt = m.index + m[0].length;
    let endAt = raw.indexOf('endstream', startAt);
    if (endAt < 0) break;
    const len = dict.match(/\/Length\s+(\d+)(?!\s+\d+\s+R)/);
    if (len && startAt + Number(len[1]) <= endAt) endAt = startAt + Number(len[1]);
    else while (endAt > startAt && (bytes[endAt - 1] === 10 || bytes[endAt - 1] === 13)) endAt--;
    const dec = await inflate(bytes.subarray(startAt, endAt));
    if (dec) { const t = latin1(dec.subarray(0, Math.min(dec.length, 4e6))); all += '\n' + t; budget -= t.length; n++; }
  }
  // ICC colour profiles say how many channels they have (/N 3 is RGB, /N 4 is CMYK); object streams also use /N, so skip those
  const icc = (k) => [...all.matchAll(/<<[^<>]*\/N\s+(\d)\b[^<>]*>>/g)].some((x) => x[1] === String(k) && !/ObjStm|XRef/.test(x[0]));
  const cmyk = /\/DeviceCMYK|GTS_PDFX/.test(all) || icc(4) || /(^|[\s\]])-?[\d.]+\s+-?[\d.]+\s+-?[\d.]+\s+-?[\d.]+\s+[kK](?=\s)/.test(all);
  const rgbHit = /\/DeviceRGB|\/CalRGB/.test(all) || icc(3) || /(^|[\s\]])-?[\d.]+\s+-?[\d.]+\s+-?[\d.]+\s+(rg|RG)(?=\s)/.test(all);
  if (cmyk && !rgbHit) return 'cmyk';
  if (rgbHit && !cmyk) return 'rgb';
  if (rgbHit && cmyk) return 'mixed';
  return 'unknown';
}
// JPEGs store their colour channel count in the frame header: 4 means CMYK
function jpegColour(buf) {
  const b = new Uint8Array(buf);
  for (let i = 2; i < b.length - 9; ) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return b[i + 9] === 4 ? 'cmyk' : b[i + 9] === 1 ? 'gray' : 'rgb';
    i += 2 + ((b[i + 2] << 8) | b[i + 3]);
  }
  return 'rgb';
}
// Lowest resolution of any photo placed on a PDF page, in DPI (ignores tiny icons)
async function pdfImageDpi(lib, page) {
  try {
    const ops = await page.getOperatorList();
    const O = lib.OPS;
    let m = [1, 0, 0, 1, 0, 0]; const stack = [];
    const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
    let min = null;
    for (let i = 0; i < ops.fnArray.length; i++) {
      const fn = ops.fnArray[i], args = ops.argsArray[i];
      if (fn === O.save) stack.push(m);
      else if (fn === O.restore) m = stack.pop() || [1, 0, 0, 1, 0, 0];
      else if (fn === O.transform) m = mul(m, args);
      else if (fn === O.paintImageXObject || fn === O.paintInlineImageXObject) {
        const pw = fn === O.paintImageXObject ? args[1] : args[0]?.width;
        const ph = fn === O.paintImageXObject ? args[2] : args[0]?.height;
        if (!pw || !ph) continue;
        const wIn = Math.hypot(m[0], m[1]) / 72, hIn = Math.hypot(m[2], m[3]) / 72;
        if (wIn < 0.75 && hIn < 0.75) continue;
        const dpi = Math.min(pw / wIn, ph / hIn);
        if (isFinite(dpi)) min = min == null ? dpi : Math.min(min, dpi);
      }
    }
    return min == null ? null : Math.round(min);
  } catch { return null; }
}

let pdfjsPromise;
async function pdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import(PDFJS).then((m) => { m.GlobalWorkerOptions.workerSrc = PDFJS_WORKER; return m; });
  }
  return pdfjsPromise;
}

export class ProofTool {
  constructor(root, { trimW, trimH, sides = 1, onChange = () => {} }) {
    this.root = root;
    this.onChange = onChange;
    this.files = {};          // side -> analysis
    this.view = '3d';
    this.zoom = 'fit';
    this.active = 'front';
    this.setProduct({ trimW, trimH, sides }, true);
  }

  // Called when the agent picks a different size or sides option
  setProduct({ trimW, trimH, sides }, first = false) {
    this.trimW = Number(trimW) || 0;
    this.trimH = Number(trimH) || 0;
    this.sides = sides === 2 ? ['front', 'back'] : ['front'];
    if (!this.sides.includes(this.active)) this.active = 'front';
    if (!first) {
      for (const s of Object.keys(this.files)) {
        if (!this.sides.includes(s)) delete this.files[s];
        else this.evaluate(this.files[s]);
      }
      this.reconcileBack();
    }
    this.render();
  }

  get bleedW() { return this.trimW + 2 * BLEED; }
  get bleedH() { return this.trimH + 2 * BLEED; }

  // ---------- UI ----------
  render() {
    const sizeKnown = this.trimW > 0 && this.trimH > 0;
    const sideTabs = this.sides.length > 1
      ? `<div class="side-tabs seg" role="tablist">${this.sides.map((s) => `<button type="button" role="tab" aria-selected="${s === this.active}" class="${s === this.active ? 'active' : ''}" data-side="${s}">${s === 'front' ? 'Front' : 'Back'} ${this.files[s] ? this.badge(this.files[s]) : ''}</button>`).join('')}</div>`
      : '';
    const f = this.files[this.active];
    this.root.innerHTML = `
      <div class="proof">
        <div>
          ${sideTabs}
          <div class="dropzone ${f ? 'hidden' : ''}" tabindex="0" role="button" aria-label="Upload artwork for the ${this.active}">
            <p style="margin:0 0 6px"><b>Drop your ${this.sides.length > 1 ? this.active : ''} file here</b> or click to choose</p>
            <p class="small muted" style="margin:0">PDF, JPG or PNG up to ${MAX_MB} MB.${sizeKnown ? ` Best size: ${inch(this.bleedW)} × ${inch(this.bleedH)} including bleed.` : ''}${this.sides.length > 1 && this.active === 'front' ? ' A 2 page PDF fills the front and back at once.' : ''}</p>
            <input type="file" accept="application/pdf,image/jpeg,image/png" class="sr-only" tabindex="-1">
          </div>
          <div class="stage-tools ${f ? '' : 'hidden'}">
            <div class="seg" aria-label="View">
              <button type="button" data-view="3d" class="${this.view === '3d' ? 'active' : ''}">3D view</button>
              <button type="button" data-view="guides" class="${this.view === 'guides' ? 'active' : ''}">Guides</button>
              <button type="button" data-view="trimmed" class="${this.view === 'trimmed' ? 'active' : ''}">As trimmed</button>
              <button type="button" data-view="plain" class="${this.view === 'plain' ? 'active' : ''}">Original</button>
            </div>
            <div class="seg ${this.view === '3d' ? 'hidden' : ''}" aria-label="Zoom">
              <button type="button" data-zoom="fit" class="${this.zoom === 'fit' ? 'active' : ''}">Fit</button>
              <button type="button" data-zoom="1.5" class="${this.zoom === '1.5' ? 'active' : ''}">150%</button>
              <button type="button" data-zoom="2.5" class="${this.zoom === '2.5' ? 'active' : ''}">250%</button>
            </div>
            <button type="button" class="btn secondary small" data-replace>Replace file</button>
            <button type="button" class="btn secondary small" data-remove>Remove</button>
          </div>
          <div class="stage${f && this.view === '3d' ? ' is3d' : ''}" aria-live="polite">${f ? (this.view === '3d' && !f.failed ? this.card3dHtml() : '<canvas></canvas>') : `<div class="empty">${sizeKnown ? `Your ${this.active} preview will show here.` : 'Choose your options to start.'}</div>`}</div>
          <div class="legend ${f && this.view === 'guides' ? '' : 'hidden'}" style="margin-top:10px">
            <span><i style="background:rgba(180,35,24,.55)"></i>Bleed, trimmed off</span>
            <span><i style="background:#111"></i>Trim line</span>
            <span><i style="background:repeating-linear-gradient(90deg,#4D74FF 0 4px,transparent 4px 7px)"></i>Safe zone, keep text inside</span>
          </div>
        </div>
        <div>
          <h3 style="margin-bottom:12px">File check</h3>
          <div class="checks">${this.checksHtml()}</div>
          ${sizeKnown ? `<div class="card flat" style="margin-top:16px;padding:18px">
            <p class="small" style="margin:0 0 8px"><b>Setup for this product</b></p>
            <p class="small muted" style="margin:0">Finished size ${inch(this.trimW)} × ${inch(this.trimH)}<br>With bleed ${inch(this.bleedW)} × ${inch(this.bleedH)}<br>Keep text ${inch(SAFE)} inside the trim<br>Best: a CMYK PDF with 300 DPI photos and fonts embedded</p>
            <button type="button" class="btn secondary small" data-template style="margin-top:12px">Download blank template</button>
          </div>` : ''}
        </div>
      </div>`;
    this.bind();
    if (f && this.view === '3d' && !f.failed) this.mount3d(); else if (f) this.draw();
    this.onChange(this.status());
  }

  badge(a) {
    const lvl = this.level(a);
    const color = lvl === 'bad' ? 'var(--bad)' : lvl === 'warn' ? 'var(--warn)' : 'var(--ok)';
    return `<span aria-hidden="true" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${color};margin-left:6px;vertical-align:middle"></span>`;
  }

  checksHtml() {
    const out = [];
    for (const s of this.sides) {
      const a = this.files[s];
      const label = this.sides.length > 1 ? `<b>${s === 'front' ? 'Front' : 'Back'}:</b> ` : '';
      if (!a) {
        out.push(`<div class="ck warn">${ICON.warn}<span>${label}No file yet.</span></div>`);
        continue;
      }
      for (const c of a.checks) out.push(`<div class="ck ${c.level}">${ICON[c.level]}<span>${label}${c.text}</span></div>`);
    }
    return out.join('');
  }

  bind() {
    const r = this.root;
    const dz = r.querySelector('.dropzone');
    const input = r.querySelector('input[type=file]');
    const pick = () => input.click();
    dz.addEventListener('click', pick);
    dz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('drag'));
    dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('drag'); if (e.dataTransfer.files[0]) this.load(e.dataTransfer.files[0], this.active); });
    input.addEventListener('change', () => { if (input.files[0]) this.load(input.files[0], this.active); });
    r.querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', () => { this.active = b.dataset.side; this.render(); }));
    r.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { this.view = b.dataset.view; this.render(); }));
    r.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => { this.zoom = b.dataset.zoom; this.render(); }));
    r.querySelector('[data-replace]')?.addEventListener('click', pick);
    r.querySelector('[data-remove]')?.addEventListener('click', () => {
      delete this.files[this.active];
      // a 2 page PDF also filled the back: remove that too
      if (this.active === 'front' && this.files.back?.fromFrontPdf) delete this.files.back;
      this.render();
    });
    r.querySelector('[data-template]')?.addEventListener('click', () => this.downloadTemplate());
  }

  // ---------- Loading and analysis ----------
  async load(file, side) {
    const stage = this.root.querySelector('.stage');
    if (file.size > MAX_MB * 1024 * 1024) { alert(`That file is over ${MAX_MB} MB. Please export a smaller PDF.`); return; }
    const type = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : '');
    if (!/pdf|jpeg|png/.test(type)) { alert('Please upload a PDF, JPG or PNG file.'); return; }
    stage.innerHTML = '<div class="empty"><span class="spinner"></span><p>Checking your file…</p></div>';
    try {
      if (type.includes('pdf')) await this.loadPdf(file, side);
      else await this.loadImage(file, side);
    } catch (e) {
      console.error(e);
      this.files[side] = { file, name: file.name, size: file.size, checks: [{ level: 'bad', text: 'We could not read this file. Try exporting it again as a PDF.' }], failed: true };
    }
    this.reconcileBack();
    this.view = '3d'; this._spin = true;
    this.render();
  }

  async loadPdf(file, side) {
    const lib = await pdfjs();
    const buf = await file.arrayBuffer();
    const colour = await pdfColour(buf);
    const doc = await lib.getDocument({ data: buf.slice(0) }).promise;
    const pages = doc.numPages;
    const make = async (n) => {
      const page = await doc.getPage(n);
      const vp1 = page.getViewport({ scale: 1 });
      const wIn = vp1.width / 72, hIn = vp1.height / 72;
      const scale = RENDER_LONG_SIDE / Math.max(vp1.width, vp1.height);
      const vp = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const photoDpi = await pdfImageDpi(lib, page);
      return { kind: 'pdf', file, name: file.name, size: file.size, pages, page: n, wIn, hIn, canvas, colour, photoDpi };
    };
    const a = await make(1);
    this.evaluate(a);
    this.files[side] = a;
    if (side === 'front' && pages >= 2 && this.sides.length > 1) {
      const b = await make(2);
      b.fromFrontPdf = true;
      this.evaluate(b);
      this.files.back = b;
    }
  }

  async loadImage(file, side) {
    const url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const pxW = img.naturalWidth, pxH = img.naturalHeight;
    const scale = Math.min(1, RENDER_LONG_SIDE / Math.max(pxW, pxH));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(pxW * scale); canvas.height = Math.round(pxH * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    const colour = /jpe?g/i.test(file.type) || /\.jpe?g$/i.test(file.name) ? jpegColour(await file.arrayBuffer()) : 'rgb';
    const a = { kind: 'image', file, name: file.name, size: file.size, pages: 1, page: 1, pxW, pxH, canvas, colour };
    this.evaluate(a);
    this.files[side] = a;
  }

  // If the back came from a 2 page front PDF but the agent uploads a new front, keep things tidy
  reconcileBack() {
    if (this.files.back?.fromFrontPdf && this.files.front && this.files.front.file !== this.files.back.file) delete this.files.back;
  }

  evaluate(a) {
    if (a.failed) return;
    a._face = null;
    const checks = [];
    const tw = this.trimW, th = this.trimH, bw = this.bleedW, bh = this.bleedH;
    a.mode = 'bad'; a.rot = false; a.scaled = false;

    if (!tw || !th) {
      a.mode = 'unknown';
      checks.push({ level: 'warn', text: 'Pick your size first so we can check this file.' });
      a.checks = checks; return;
    }

    if (a.kind === 'pdf') {
      const w = a.wIn, h = a.hIn;
      const fit = (W, H) => (near(w, W) && near(h, H) ? 'same' : near(w, H) && near(h, W) ? 'rot' : null);
      let r;
      if ((r = fit(bw, bh))) { a.mode = 'bleed'; a.rot = r === 'rot'; }
      else if ((r = fit(tw, th))) { a.mode = 'trim'; a.rot = r === 'rot'; }
      else {
        const ar = w / h;
        const close = (x) => Math.abs(ar - x) / x <= RATIO_TOL;
        if (close(bw / bh) || close(bh / bw)) { a.mode = 'bleed'; a.rot = close(bh / bw) && !close(bw / bh); a.scaled = true; }
        else if (close(tw / th) || close(th / tw)) { a.mode = 'trim'; a.rot = close(th / tw) && !close(tw / th); a.scaled = true; }
      }
      const dims = `${inch(w)} × ${inch(h)}`;
      if (a.mode === 'bleed' && !a.scaled) checks.push({ level: 'ok', text: `Size is correct with bleed (${dims}).` });
      else if (a.mode === 'bleed') checks.push({ level: 'warn', text: `Your file is ${dims}. The shape is right, so we will scale it to ${inch(a.rot ? bh : bw)} × ${inch(a.rot ? bw : bh)}. Small text may change size slightly.` });
      else if (a.mode === 'trim' && !a.scaled) checks.push({ level: 'warn', text: `No bleed. Your file is exactly the finished size (${dims}). If colour or photos touch the edge, a thin white line may show after cutting. Add ${inch(BLEED)} bleed on every side to be safe.` });
      else if (a.mode === 'trim') checks.push({ level: 'warn', text: `Your file is ${dims} with no bleed. We will scale it to ${inch(a.rot ? th : tw)} × ${inch(a.rot ? tw : th)}. Add bleed if colour touches the edge.` });
      else checks.push({ level: 'bad', text: `Wrong size. Your file is ${dims} but this product needs ${inch(bw)} × ${inch(bh)} with bleed (${inch(tw)} × ${inch(th)} finished). Please resize it or pick the matching size above.` });
      if (a.photoDpi == null) checks.push({ level: 'ok', text: 'PDF file. Text and shapes stay sharp.' });
      else if (a.photoDpi >= 250) checks.push({ level: 'ok', text: `Photos in your PDF are sharp (about ${a.photoDpi} DPI).` });
      else if (a.photoDpi >= 150) checks.push({ level: 'warn', text: `A photo in your PDF is only about ${a.photoDpi} DPI. It will print, but it may look soft. 300 DPI is best.` });
      else checks.push({ level: 'bad', text: `A photo in your PDF is too low resolution (about ${a.photoDpi} DPI) and will print blurry. Please replace it with a higher quality photo and export again.` });
      if (a.pages > 1 && this.sides.length === 1) checks.push({ level: 'warn', text: `Your PDF has ${a.pages} pages. This product is one sided, so only page 1 will print.` });
      if (a.pages > 2 && this.sides.length > 1 && !a.fromFrontPdf) checks.push({ level: 'warn', text: `Your PDF has ${a.pages} pages. Only pages 1 and 2 will print (front and back).` });
      if (a.fromFrontPdf) checks.push({ level: 'ok', text: 'Taken from page 2 of your front PDF.' });
    } else {
      const ar = a.pxW / a.pxH;
      const close = (x) => Math.abs(ar - x) / x <= RATIO_TOL;
      let wIn = 0;
      if (close(bw / bh)) { a.mode = 'bleed'; wIn = bw; }
      else if (close(bh / bw)) { a.mode = 'bleed'; a.rot = true; wIn = bh; }
      else if (close(tw / th)) { a.mode = 'trim'; wIn = tw; }
      else if (close(th / tw)) { a.mode = 'trim'; a.rot = true; wIn = th; }
      const px = `${a.pxW} × ${a.pxH} px`;
      if (a.mode === 'bleed') checks.push({ level: 'ok', text: `Shape is correct with bleed (${px}).` });
      else if (a.mode === 'trim') checks.push({ level: 'warn', text: `No bleed (${px} matches the finished size). If colour or photos touch the edge, add ${inch(BLEED)} bleed on every side.` });
      else checks.push({ level: 'bad', text: `Wrong shape. Your image is ${px}, which does not match ${inch(bw)} × ${inch(bh)} with bleed. It would be stretched or cropped. Please resize it or pick the matching size above.` });
      if (wIn) {
        const dpi = Math.round(a.pxW / wIn);
        a.dpi = dpi;
        if (dpi >= 300) checks.push({ level: 'ok', text: `Resolution is great (${dpi} DPI).` });
        else if (dpi >= 200) checks.push({ level: 'warn', text: `Resolution is ${dpi} DPI. It will print, but 300 DPI looks sharper, especially on text.` });
        else checks.push({ level: 'bad', text: `Resolution is too low (${dpi} DPI). It will print blurry. Please use a 300 DPI file or a PDF.` });
      }
      checks.push({ level: 'ok', text: 'Image file. We will turn it into a print ready PDF at the exact size for you. For the crispest small text, uploading a PDF is best.' });
    }

    if (a.colour === 'cmyk') checks.push({ level: 'ok', text: 'CMYK colour. Ready for the press.' });
    else if (a.colour === 'rgb' || a.colour === 'mixed') checks.push({ level: 'warn', text: `This file uses ${a.colour === 'mixed' ? 'some ' : ''}RGB (screen) colour. Printing uses CMYK, so very bright blues, greens and oranges can come out a little duller than on your screen. For exact colour, export a CMYK PDF. In Canva: Share, Download, PDF Print, then set Colour profile to CMYK.` });

    if (a.mode === 'bleed' || a.mode === 'trim') {
      const g = this.geometry(a);
      const blank = this.blankCheck(a.canvas);
      if (blank) checks.push({ level: 'bad', text: 'This page looks blank. Please check you uploaded the right file.' });
      else {
        const edge = this.edgeCheck(a, g);
        if (edge === 'close') checks.push({ level: 'warn', text: 'Something sits very close to the trim edge. Keep text, logos and phone numbers inside the dashed safe line so nothing gets cut.' });
        else if (edge === 'photo') checks.push({ level: 'ok', text: 'Full bleed background detected. Double check that all text sits inside the dashed safe line.' });
        else checks.push({ level: 'ok', text: 'Text and logos are clear of the trim edge.' });
      }
      if (a.rot) checks.push({ level: 'ok', text: `${a.canvas.width > a.canvas.height ? 'Landscape' : 'Portrait'} layout. We will print it the way you designed it.` });
    }
    a.checks = checks;
  }

  level(a) {
    if (!a) return 'bad';
    if (a.checks.some((c) => c.level === 'bad')) return 'bad';
    if (a.checks.some((c) => c.level === 'warn')) return 'warn';
    return 'ok';
  }

  // Where trim and safe lines fall on the rendered canvas, in pixels
  geometry(a) {
    const W = a.canvas.width, H = a.canvas.height;
    const docW = a.mode === 'bleed' ? (a.rot ? this.bleedH : this.bleedW) : (a.rot ? this.trimH : this.trimW);
    const docH = a.mode === 'bleed' ? (a.rot ? this.bleedW : this.bleedH) : (a.rot ? this.trimW : this.trimH);
    const sx = W / docW, sy = H / docH;
    const b = a.mode === 'bleed' ? BLEED : 0;
    const trim = { x: b * sx, y: b * sy, w: W - 2 * b * sx, h: H - 2 * b * sy };
    const safe = { x: trim.x + SAFE * sx, y: trim.y + SAFE * sy, w: trim.w - 2 * SAFE * sx, h: trim.h - 2 * SAFE * sy };
    return { W, H, trim, safe, hasBleed: a.mode === 'bleed' };
  }

  blankCheck(canvas) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const { width: w, height: h } = canvas;
    const d = ctx.getImageData(0, 0, w, h).data;
    let ink = 0, n = 0;
    for (let i = 0; i < d.length; i += 4 * 16) { n++; if (d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245) ink++; }
    return ink / n < 0.002;
  }

  // Looks for high contrast detail between the trim line and the safe line
  edgeCheck(a, g) {
    const ctx = a.canvas.getContext('2d', { willReadFrequently: true });
    const { W, H, trim, safe } = g;
    const data = ctx.getImageData(0, 0, W, H).data;
    const px = (x, y) => { const i = (Math.floor(y) * W + Math.floor(x)) * 4; return [data[i], data[i + 1], data[i + 2]]; };

    // Reference: colour of the outer edge (bleed area, or outermost pixels)
    const ring = [];
    const outer = g.hasBleed ? Math.max(1, Math.floor(trim.x * 0.6)) : 2;
    for (let x = 0; x < W; x += 6) { ring.push(px(x, outer / 2), px(x, H - 1 - outer / 2)); }
    for (let y = 0; y < H; y += 6) { ring.push(px(outer / 2, y), px(W - 1 - outer / 2, y)); }
    const med = [0, 1, 2].map((c) => ring.map((p) => p[c]).sort((p, q) => p - q)[Math.floor(ring.length / 2)]);
    const varied = ring.filter((p) => Math.max(...p.map((v, c) => Math.abs(v - med[c]))) > 40).length / ring.length;
    if (varied > 0.25) return 'photo';

    let hits = 0, n = 0;
    const step = Math.max(1, Math.round(Math.min(W, H) / 600));
    const bands = [
      [trim.x, trim.y, trim.x + trim.w, safe.y],                       // top
      [trim.x, safe.y + safe.h, trim.x + trim.w, trim.y + trim.h],     // bottom
      [trim.x, safe.y, safe.x, safe.y + safe.h],                       // left
      [safe.x + safe.w, safe.y, trim.x + trim.w, safe.y + safe.h],     // right
    ];
    // stay a couple of pixels inside the trim line so anti-aliasing at the edge is ignored
    const pad = 2;
    for (const [x0, y0, x1, y1] of bands) {
      for (let y = Math.ceil(y0) + pad; y < y1 - pad; y += step) {
        for (let x = Math.ceil(x0) + pad; x < x1 - pad; x += step) {
          n++;
          const p = px(x, y);
          if (Math.max(Math.abs(p[0] - med[0]), Math.abs(p[1] - med[1]), Math.abs(p[2] - med[2])) > 90) hits++;
        }
      }
    }
    return n && hits / n > 0.004 ? 'close' : 'clear';
  }

  // ---------- 3D card preview ----------
  // Trimmed artwork as an image, cached per file
  face(a) {
    if (!a || a.failed || !a.canvas) return null;
    if (a._face) return a._face;
    let sx = 0, sy = 0, sw = a.canvas.width, sh = a.canvas.height;
    if (a.mode === 'bleed' || a.mode === 'trim') { const g = this.geometry(a); sx = g.trim.x; sy = g.trim.y; sw = g.trim.w; sh = g.trim.h; }
    const k = Math.min(1, 1100 / Math.max(sw, sh));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
    c.getContext('2d').drawImage(a.canvas, sx, sy, sw, sh, 0, 0, c.width, c.height);
    a._face = { url: c.toDataURL('image/jpeg', 0.9), ar: c.width / c.height };
    return a._face;
  }

  card3dHtml() {
    const front = this.face(this.files.front) || this.face(this.files[this.active]);
    const two = this.sides.length > 1;
    const back = two ? this.face(this.files.back) : null;
    const ar = front ? front.ar : (this.trimW && this.trimH ? this.trimW / this.trimH : 1.6);
    const img = (f, label) => f ? `<img src="${f.url}" alt="" draggable="false">` : `<div class="c3d-blank"><span>${label}</span></div>`;
    const backLabel = two ? 'Back: upload your back file' : 'Back is blank';
    const thumb = (side, f, label) => `<button type="button" class="c3d-thumb" data-face="${side}" aria-label="Show the ${side}">${f ? `<img src="${f.url}" alt="" style="aspect-ratio:${f.ar}">` : `<span class="c3d-thumb-blank" style="aspect-ratio:${ar}"></span>`}<span>${label}</span></button>`;
    return `<div class="c3d">
      <div class="c3d-scene" tabindex="0" role="img" aria-label="3D preview of your print. Drag or use the arrow keys to turn it, press Enter to flip.">
        <div class="c3d-card" style="--ar:${ar}">
          <div class="c3d-face c3d-front">${img(front, 'Front')}</div>
          <div class="c3d-face c3d-back">${img(back, backLabel)}</div>
          <i class="c3d-shine" aria-hidden="true"></i>
        </div>
        <div class="c3d-shadow" aria-hidden="true"></div>
      </div>
      <div class="c3d-bar"><button type="button" class="btn secondary small" data-flip>Flip it over</button><span class="small muted c3d-hint">Hover to tilt, drag to spin</span></div>
      <div class="c3d-thumbs">${thumb('front', front, 'Front')}${thumb('back', back, two ? 'Back' : 'Back (blank)')}</div>
    </div>`;
  }

  mount3d() {
    const scene = this.root.querySelector('.c3d-scene'), card = this.root.querySelector('.c3d-card');
    if (!scene || !card) return;
    const shine = card.querySelector('.c3d-shine');
    const ar = parseFloat(getComputedStyle(card).getPropertyValue('--ar')) || 1.6;
    const fitSize = () => {
      const maxW = Math.min(scene.clientWidth - 40, 460), maxH = window.innerWidth < 640 ? 300 : 360;
      const w = Math.max(140, Math.min(maxW, maxH * ar));
      card.style.width = w + 'px'; card.style.height = (w / ar) + 'px';
    };
    fitSize();
    if (this._ro) this._ro.disconnect();
    if (window.ResizeObserver) { this._ro = new ResizeObserver(fitSize); this._ro.observe(scene); }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rot = this._rot || 0, tx = 0, ty = 0, drag = null;
    const paint = (anim) => {
      card.style.transition = anim ? 'transform .7s cubic-bezier(.2,.8,.2,1)' : 'none';
      card.style.transform = `rotateX(${tx}deg) rotateY(${rot + ty}deg)`;
      const show = Math.abs(Math.round(rot / 180)) % 2 === 1 ? 'back' : 'front';
      this.root.querySelectorAll('.c3d-thumb').forEach((b) => b.classList.toggle('on', b.dataset.face === show));
      this._rot = Math.round(rot / 180) * 180;
    };
    const flipTo = (side) => {
      const want = side === 'back' ? 1 : 0;
      const k = Math.round(rot / 180);
      if (Math.abs(k) % 2 !== want) rot = (k + 1) * 180;
      tx = 0; ty = 0; paint(true);
    };
    // intro spin when a file arrives
    if (this._spin && !reduce) {
      this._spin = false;
      const target = this.active === 'back' && this.files.back ? 180 : 0;
      rot = target - 540; tx = 8; card.style.transition = 'none'; card.style.transform = `rotateX(${tx}deg) rotateY(${rot}deg)`;
      requestAnimationFrame(() => requestAnimationFrame(() => { rot = target; tx = 0; card.style.transition = 'transform 1.6s cubic-bezier(.16,.84,.24,1)'; card.style.transform = `rotateX(0deg) rotateY(${rot}deg)`; this._rot = rot; this.root.querySelectorAll('.c3d-thumb').forEach((b) => b.classList.toggle('on', b.dataset.face === (target ? 'back' : 'front'))); }));
    } else { this._spin = false; paint(false); }
    const fine = window.matchMedia('(pointer: fine)').matches;
    scene.addEventListener('pointermove', (e) => {
      const r = scene.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      if (shine) shine.style.background = `radial-gradient(circle at ${px * 100}% ${py * 100}%, rgba(255,255,255,.38), rgba(255,255,255,0) 55%)`;
      if (drag) { rot = drag.rot + (e.clientX - drag.x) * 0.7; tx = 0; ty = 0; paint(false); return; }
      if (fine && !reduce) { ty = (px - 0.5) * 34; tx = -(py - 0.5) * 24; paint(false); }
    });
    scene.addEventListener('pointerleave', () => { if (!drag) { tx = 0; ty = 0; paint(true); if (shine) shine.style.background = ''; } });
    scene.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, rot, moved: false }; scene.setPointerCapture?.(e.pointerId); });
    const end = (e) => {
      if (!drag) return;
      const moved = Math.abs(e.clientX - drag.x) > 6;
      drag = null;
      if (!moved) { rot = Math.round(rot / 180) * 180 + 180; } else { rot = Math.round(rot / 180) * 180; }
      tx = 0; ty = 0; paint(true);
    };
    scene.addEventListener('pointerup', end);
    scene.addEventListener('pointercancel', () => { if (drag) { drag = null; rot = Math.round(rot / 180) * 180; paint(true); } });
    scene.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); rot = Math.round(rot / 180) * 180 + 180; paint(true); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); rot += e.key === 'ArrowLeft' ? -30 : 30; paint(true); }
    });
    this.root.querySelector('[data-flip]')?.addEventListener('click', () => { rot = Math.round(rot / 180) * 180 + 180; tx = 0; ty = 0; paint(true); });
    this.root.querySelectorAll('.c3d-thumb').forEach((b) => b.addEventListener('click', () => {
      const side = b.dataset.face;
      if (this.sides.includes(side) && !this.files[side]) { this.active = side; this.render(); return; }   // no back yet: open the back upload
      flipTo(side);
    }));
    if (!fine) { const h = this.root.querySelector('.c3d-hint'); if (h) h.textContent = 'Swipe sideways to spin, tap to flip'; }
  }

  // ---------- Drawing ----------
  draw() {
    const a = this.files[this.active];
    const cv = this.root.querySelector('.stage canvas');
    if (!a || !cv || a.failed) { if (cv) cv.remove(); return; }
    const stage = this.root.querySelector('.stage');
    const ok = a.mode === 'bleed' || a.mode === 'trim';
    const g = ok ? this.geometry(a) : null;
    const src = a.canvas;
    let sx = 0, sy = 0, sw = src.width, sh = src.height;
    if (this.view === 'trimmed' && g) { sx = g.trim.x; sy = g.trim.y; sw = g.trim.w; sh = g.trim.h; }

    const avail = Math.max(240, stage.clientWidth - 64);
    const fit = Math.min(avail / sw, 520 / sh, 1.2);
    const z = this.zoom === 'fit' ? fit : fit * Number(this.zoom);
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(sw * z * dpr); cv.height = Math.round(sh * z * dpr);
    cv.style.width = `${Math.round(sw * z)}px`; cv.style.height = `${Math.round(sh * z)}px`;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', `Preview of ${this.active} artwork`);
    const ctx = cv.getContext('2d');
    ctx.scale(z * dpr, z * dpr);
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);

    if (this.view === 'guides' && g) {
      const { trim, safe, W, H } = g;
      ctx.fillStyle = 'rgba(180,35,24,0.28)';
      if (g.hasBleed) {
        ctx.fillRect(0, 0, W, trim.y); ctx.fillRect(0, trim.y + trim.h, W, H - trim.y - trim.h);
        ctx.fillRect(0, trim.y, trim.x, trim.h); ctx.fillRect(trim.x + trim.w, trim.y, W - trim.x - trim.w, trim.h);
      }
      ctx.lineWidth = 1.5 / z;
      ctx.strokeStyle = '#111';
      ctx.setLineDash([]);
      ctx.strokeRect(trim.x, trim.y, trim.w, trim.h);
      ctx.strokeStyle = '#4D74FF';
      ctx.setLineDash([6 / z, 4 / z]);
      ctx.strokeRect(safe.x, safe.y, safe.w, safe.h);
    }
  }

  // ---------- State for the product page ----------
  // Trimmed proof images of every side with artwork, for the RECO check
  faces() {
    return this.sides.map((side) => ({ side, f: this.face(this.files[side]) })).filter((x) => x.f).map((x) => ({ side: x.side, url: x.f.url }));
  }

  status() {
    const missing = this.sides.filter((s) => !this.files[s]);
    const levels = this.sides.map((s) => this.level(this.files[s]));
    return {
      complete: missing.length === 0,
      missing,
      hasBad: levels.includes('bad'),
      hasWarn: levels.includes('warn'),
      ready: missing.length === 0 && !levels.includes('bad'),
    };
  }

  summary() {
    const out = {};
    for (const s of this.sides) {
      const a = this.files[s];
      if (!a) continue;
      out[s] = { name: a.name, kind: a.kind, mode: a.mode, scaled: !!a.scaled, rotated: !!a.rot, dpi: a.dpi || a.photoDpi || null, colour: a.colour || null, pages: a.pages, page: a.page, checks: a.checks.map((c) => ({ level: c.level, text: c.text.replace(/<[^>]+>/g, '') })) };
    }
    return out;
  }

  // Files to upload: the original artwork plus a trimmed proof image of each side
  async exports() {
    const out = [];
    for (const s of this.sides) {
      const a = this.files[s];
      const g = this.geometry(a);
      const max = 1400;
      const k = Math.min(1, max / Math.max(g.trim.w, g.trim.h));
      const c = document.createElement('canvas');
      c.width = Math.round(g.trim.w * k); c.height = Math.round(g.trim.h * k);
      c.getContext('2d').drawImage(a.canvas, g.trim.x, g.trim.y, g.trim.w, g.trim.h, 0, 0, c.width, c.height);
      const proof = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.86));
      const file = a.kind === 'image' ? await this.imageToPdf(a) : a.file;
      out.push({ side: s, file, sameAsFront: !!a.fromFrontPdf, page: a.page, proof });
    }
    return out;
  }

  // Wrap a JPG or PNG in a PDF page at the exact print size (with bleed when the image has it), keeping every pixel
  async imageToPdf(a) {
    const { PDFDocument } = await import(PDFLIB);
    const pdf = await PDFDocument.create();
    const bytes = new Uint8Array(await a.file.arrayBuffer());
    const isJpg = /jpe?g/i.test(a.file.type) || /\.jpe?g$/i.test(a.file.name);
    const img = isJpg ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
    let w = a.mode === 'trim' ? this.trimW : this.bleedW, h = a.mode === 'trim' ? this.trimH : this.bleedH;
    if (a.rot) [w, h] = [h, w];
    const page = pdf.addPage([w * 72, h * 72]);
    page.drawImage(img, { x: 0, y: 0, width: w * 72, height: h * 72 });
    pdf.setTitle(a.name); pdf.setProducer('EveryPrint'); pdf.setCreator('EveryPrint proof tool');
    const out = await pdf.save();
    const base = a.name.replace(/\.[^.]+$/, '');
    return new File([out], `${base}-print.pdf`, { type: 'application/pdf' });
  }

  async downloadTemplate() {
    const { PDFDocument, rgb, StandardFonts } = await import(PDFLIB);
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const pts = (n) => n * 72;
    for (const side of this.sides) {
      const page = pdf.addPage([pts(this.bleedW), pts(this.bleedH)]);
      const W = pts(this.bleedW), H = pts(this.bleedH), b = pts(BLEED), s = pts(SAFE);
      page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.99, 0.86, 0.85) });
      page.drawRectangle({ x: b, y: b, width: W - 2 * b, height: H - 2 * b, color: rgb(1, 1, 1), borderColor: rgb(0, 0, 0), borderWidth: 0.5 });
      page.drawRectangle({ x: b + s, y: b + s, width: W - 2 * (b + s), height: H - 2 * (b + s), borderColor: rgb(0.18, 0.42, 1), borderWidth: 0.5, borderDashArray: [3, 2] });
      const size = Math.max(5, Math.min(9, W / 40));
      const lines = [
        `${side === 'front' ? 'FRONT' : 'BACK'}  ${this.trimW} x ${this.trimH} in finished, ${this.bleedW} x ${this.bleedH} in with bleed`,
        'Pink = bleed (extend backgrounds here). Black = trim. Blue dashed = safe zone.',
        'Delete this guide layer before you export your PDF.',
      ];
      lines.forEach((t, i) => page.drawText(t, { x: b + s + 2, y: H / 2 + size * (1 - i * 1.5), size, font, color: rgb(0.3, 0.35, 0.47), maxWidth: W - 2 * (b + s) - 4 }));
    }
    const bytes = await pdf.save();
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url; link.download = `EveryPrint-template-${this.trimW}x${this.trimH}in.pdf`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}
