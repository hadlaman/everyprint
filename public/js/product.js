import { chrome, sb, me, money, esc, qs, $, $$, cart, toast, NOT_READY, apiPost, ensureSession, isGuest } from '/js/common.js';
import { ProofTool } from '/js/proof.js';

chrome('products');

const slug = qs('p');
const state = { product: null, variants: [], keys: [], sel: {}, variant: null, proof: null, settings: null };
const QTY = 'Quantity';
const TITLES = ['Salesperson', 'Real estate salesperson', 'Sales representative', 'Real estate agent', 'Real estate sales representative', 'REALTOR®', 'REALTOR® salesperson', 'Broker', 'Real estate broker', 'Broker real estate agent', 'REALTOR® broker', 'Broker of record'];

function fail(msg) {
  $('#error').innerHTML = `<div class="notice ${msg === NOT_READY ? 'info' : 'bad'}">${esc(msg)}</div>`;
  $('#top').classList.add('hidden');
  $('#artwork-section').classList.add('hidden');
}

const { profile, session } = await me();
const member = !!profile && !isGuest(session);
const blocked = profile?.status === 'rejected';
const approved = !blocked; // everyone can order

try {
  const db = await sb();
  const { data: product } = await db.from('products').select('*').eq('slug', slug).eq('active', true).maybeSingle();
  if (!product) { $('#name').textContent = 'Product not found'; fail('This product is not available. Please pick another one from the product list.'); throw null; }
  state.product = product;
  document.title = `${product.name} | EveryPrint`;
  $('#name').textContent = product.name;
  document.querySelectorAll('[data-design-mail]').forEach(el => { el.href = 'mailto:designs@everyprint.ca?subject=' + encodeURIComponent('Design request: ' + product.name); });
  $('#short').textContent = product.short_description || '';
  if (product.image_url) {
    const base = location.pathname.indexOf('/everyprint/') === 0 ? '/everyprint' : '';
    const im = $('#pimg'); im.src = product.image_url.charAt(0) === '/' ? base + product.image_url : product.image_url; im.alt = product.name; im.style.display = 'block';
  }
  $('#desc').innerHTML = product.description ? esc(product.description).replace(/\n/g, '<br>') : '';

  const [{ data: variants, error }, { data: settings }] = await Promise.all([
    db.rpc('product_variants_for_me', { p_product: product.id }),
    db.from('settings').select('cashback_pct').eq('id', 1).single(),
  ]);
  if (error) throw error;
  state.settings = settings;
  if (member && product.category === 'Postcards') {
    try { state.perks = await apiPost('perks', {}); } catch { state.perks = null; }
  }
  state.variants = (variants || []).map((v) => ({ ...v, opts: { ...v.options, [QTY]: String(v.quantity) } }));
  if (!state.variants.length) { fail('Options for this product are being set up. Please check back soon.'); throw null; }

  const keys = [];
  state.variants.forEach((v) => Object.keys(v.options || {}).forEach((k) => { if (!keys.includes(k)) keys.push(k); }));
  keys.push(QTY);
  state.keys = keys;
  state.sel = { ...state.variants[0].opts };
  pickVariant();

  state.proof = new ProofTool($('#proof'), { trimW: state.variant.trim_w, trimH: state.variant.trim_h, sides: state.variant.sides, onChange: updateApproval });
  drawOptions();
  drawReco();
} catch (e) {
  if (e) { console.error(e); if (e.message === NOT_READY) $('#name').textContent = 'Coming soon'; fail(e.message || 'Something went wrong loading this product.'); }
}

function values(key) {
  const vals = [...new Set(state.variants.map((v) => v.opts[key]).filter((x) => x != null && x !== ''))];
  return key === QTY ? vals.sort((a, b) => Number(a) - Number(b)) : vals;
}

function matches(v, sel, skip) {
  return state.keys.every((k) => k === skip || sel[k] == null || v.opts[k] === sel[k]);
}

function pickVariant() {
  state.variant = state.variants.find((v) => matches(v, state.sel)) || null;
}

function choose(key, val) {
  state.sel[key] = val;
  if (key === 'Size') { state.useSize = false; state.sizeOpen = false; }
  if (key === QTY) { state.useQty = false; state.qtyOpen = false; }
  if (!state.variants.some((v) => matches(v, state.sel))) {
    // keep the choice just made, and keep as many earlier choices as possible
    const idx = state.keys.indexOf(key);
    let best = null, bestScore = -1;
    for (const v of state.variants) {
      if (v.opts[key] !== val) continue;
      let score = 0;
      state.keys.forEach((k, i) => { if (k !== key && v.opts[k] === state.sel[k]) score += i < idx ? 100 : 1; });
      if (score > bestScore) { best = v; bestScore = score; }
    }
    if (best) state.sel = { ...best.opts };
  }
  if (state.useSize || state.useQty) { priceCustom(); return; }
  state.custom = null; state.err = '';
  pickVariant();
  drawOptions();
  syncProof();
}

function syncProof() {
  if (state.proof && state.variant) state.proof.setProduct({ trimW: state.variant.trim_w, trimH: state.variant.trim_h, sides: state.variant.sides });
}

// The standard variant that a custom size or quantity is priced from (same stock, printing and finish).
function baseVariant() {
  const others = state.keys.filter((k) => k !== 'Size' && k !== QTY);
  return state.variants.find((v) => matches(v, state.sel))
    || state.variants.find((v) => others.every((k) => state.sel[k] == null || v.opts[k] === state.sel[k]))
    || state.variants[0];
}

function isCustomable() { return !!state.product?.custom_size; }
function fmtIn(n) { return String(Number(Number(n).toFixed(3))); }

function optionButtons(k) {
  const vals = values(k);
  return vals.map((val) => {
    const possible = state.variants.some((v) => v.opts[k] === val && matches(v, state.sel, k));
    const overridden = (k === 'Size' && state.useSize) || (k === QTY && state.useQty);
    const active = !overridden && state.sel[k] === val;
    const label = k === QTY ? Number(val).toLocaleString('en-CA') : val;
    return `<button type="button" class="${active ? 'active' : possible ? '' : 'na'}" aria-pressed="${active}" data-k="${esc(k)}" data-v="${esc(val)}" title="${possible ? '' : 'Not available with your other choices'}">${esc(label)}</button>`;
  }).join('');
}

function drawOptions() {
  const p = state.product;
  const c = state.customForm || (state.customForm = {});
  const base = baseVariant();
  $('#options').innerHTML = state.keys.map((k) => {
    if (!values(k).length) return '';
    let extra = '', panel = '';
    if (k === 'Size') {
      if (isCustomable()) {
        const on = state.useSize;
        extra = `<button type="button" class="opt-custom ${on ? 'active' : ''}" aria-pressed="${on}" aria-expanded="${!!state.sizeOpen}" id="size-custom">${on && state.custom ? `${fmtIn(state.custom.trim_w)} × ${fmtIn(state.custom.trim_h)} in` : '<span aria-hidden="true">+</span> Custom size'}</button>`;
        if (state.sizeOpen) panel = `
          <div class="custom-panel" id="size-panel">
            <p class="small" style="margin:0 0 10px">Type the finished size you need. Any size from <b>${+p.custom_min_side} in</b> up to <b>${+p.custom_max_short} × ${+p.custom_max_long} in</b>.</p>
            <div class="custom-grid two">
              <div><label for="cw">Width (in)</label><input id="cw" type="number" inputmode="decimal" step="0.125" min="${+p.custom_min_side}" max="${+p.custom_max_long}" value="${esc(c.w ?? (base?.trim_w ? fmtIn(base.trim_w) : ''))}"></div>
              <div><label for="ch">Height (in)</label><input id="ch" type="number" inputmode="decimal" step="0.125" min="${+p.custom_min_side}" max="${+p.custom_max_long}" value="${esc(c.h ?? (base?.trim_h ? fmtIn(base.trim_h) : ''))}"></div>
            </div>
            <div class="custom-actions"><button type="button" class="btn small" id="size-go">Price this size</button>${on ? '<button type="button" class="btn secondary small" id="size-off">Use a standard size</button>' : ''}</div>
          </div>`;
      } else {
        extra = `<a class="opt-ask" href="mailto:hello@everyprint.ca?subject=${encodeURIComponent('Custom size quote: ' + (p?.name || ''))}">Need another size? Ask us</a>`;
      }
    }
    if (k === QTY && isCustomable()) {
      const on = state.useQty;
      extra = `<button type="button" class="opt-custom ${on ? 'active' : ''}" aria-pressed="${on}" aria-expanded="${!!state.qtyOpen}" id="qty-custom">${on && state.custom ? Number(state.custom.quantity).toLocaleString('en-CA') : '<span aria-hidden="true">+</span> Other amount'}</button>`;
      if (state.qtyOpen) panel = `
        <div class="custom-panel" id="qty-panel">
          <div class="custom-grid one"><div><label for="cq">How many? <span class="muted">(${Number(p.custom_min_qty || 1).toLocaleString('en-CA')} to ${Number(p.custom_max_qty || 100000).toLocaleString('en-CA')})</span></label><input id="cq" type="number" inputmode="numeric" step="1" min="${p.custom_min_qty || 1}" max="${p.custom_max_qty || 100000}" value="${esc(c.q ?? (state.sel[QTY] || ''))}"></div></div>
          <div class="custom-actions"><button type="button" class="btn small" id="qty-go">Price this amount</button>${on ? '<button type="button" class="btn secondary small" id="qty-off">Use a standard amount</button>' : ''}</div>
        </div>`;
    }
    return `<div class="option-group" role="group" aria-label="${esc(k)}">
      <label>${esc(k)}${k === 'Size' && state.useSize && state.custom ? ' <span class="opt-note">custom</span>' : ''}</label>
      <div class="opt-buttons">${optionButtons(k)}${extra}</div>${panel}
    </div>`;
  }).join('') + (state.err ? `<div class="notice bad" role="alert">${esc(state.err)}</div>` : '');

  $$('#options button[data-k]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.k, b.dataset.v)));
  $('#size-custom')?.addEventListener('click', () => { state.sizeOpen = !state.sizeOpen; drawOptions(); if (state.sizeOpen) $('#cw')?.focus(); });
  $('#qty-custom')?.addEventListener('click', () => { state.qtyOpen = !state.qtyOpen; drawOptions(); if (state.qtyOpen) $('#cq')?.focus(); });
  const keep = () => { if ($('#cw')) { c.w = $('#cw').value; c.h = $('#ch').value; } if ($('#cq')) c.q = $('#cq').value; };
  ['#cw', '#ch', '#cq'].forEach((id) => $(id)?.addEventListener('input', keep));
  ['#cw', '#ch'].forEach((id) => $(id)?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#size-go').click(); } }));
  $('#cq')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#qty-go').click(); } });
  $('#size-go')?.addEventListener('click', () => {
    keep();
    if (!(Number(c.w) > 0 && Number(c.h) > 0)) { state.err = 'Enter a width and a height in inches.'; drawOptions(); return; }
    state.useSize = true; state.sizeOpen = false; priceCustom();
  });
  $('#qty-go')?.addEventListener('click', () => {
    keep();
    if (!(Math.round(Number(c.q)) > 0)) { state.err = 'Enter how many you need.'; drawOptions(); return; }
    state.useQty = true; state.qtyOpen = false; priceCustom();
  });
  $('#size-off')?.addEventListener('click', () => { state.useSize = false; state.sizeOpen = false; afterCustomOff(); });
  $('#qty-off')?.addEventListener('click', () => { state.useQty = false; state.qtyOpen = false; afterCustomOff(); });
  drawPrice();
}

function afterCustomOff() {
  state.err = '';
  if (state.useSize || state.useQty) { priceCustom(); return; }
  state.custom = null; pickVariant(); drawOptions(); syncProof();
}

// Custom size or amount, priced live by our production partner
var pricingRun = 0;
async function priceCustom() {
  const p = state.product, c = state.customForm || {};
  const base = baseVariant();
  const w = state.useSize ? Number(c.w) : Number(base.trim_w);
  const h = state.useSize ? Number(c.h) : Number(base.trim_h);
  const q = state.useQty ? Math.round(Number(c.q)) : Number(state.sel[QTY] || base.quantity);
  const run = ++pricingRun;
  state.err = ''; state.pricing = true; drawOptions();
  try {
    const r = await apiPost('custom-price', { product_id: p.id, base_variant_id: base.id, width: w, height: h, quantity: q });
    if (run !== pricingRun) return;
    state.custom = { ...r.variant, opts: { ...r.variant.options, [QTY]: String(r.variant.quantity) } };
    state.variant = state.custom;
    syncProof();
  } catch (e) {
    if (run !== pricingRun) return;
    state.err = e.message;
    if (state.useSize && !state.custom) { state.useSize = false; state.sizeOpen = true; }
    if (state.useQty && !state.custom) { state.useQty = false; state.qtyOpen = true; }
  }
  state.pricing = false;
  drawOptions();
}

function bundleEligible(v) {
  return !!(state.perks?.bundling && state.product?.category === 'Postcards' && v && v.quantity >= (state.perks.bundle_min_qty || 500));
}
function drawPrice() {
  const v = state.variant;
  const box = $('#price');
  if (state.pricing) { box.innerHTML = `<div class="pb-loading"><span class="spinner"></span> Pricing your ${state.useSize ? 'custom size' : 'amount'}…</div>`; return; }
  if (!v) { box.innerHTML = '<p style="margin:0">That combination is not available. Try another option.</p>'; return; }
  const size = v.trim_w && v.trim_h ? `${fmtIn(v.trim_w)}″ × ${fmtIn(v.trim_h)}″` : '';
  const what = `${Number(v.quantity).toLocaleString('en-CA')} pieces${size ? ` · ${size}` : ''}${state.custom ? ' · custom' : ''}`;
  const days = v.turnaround ? esc(String(v.turnaround).replace(/\s*-\s*/g, ' to ').replace(/Business Days/i, 'business days')) : '';
  if (v.price != null) {
    const per = v.price / v.quantity;
    const cb = (v.price * Number(state.settings?.cashback_pct || 0)) / 100;
    box.innerHTML = `
      <p class="pb-what">${what}</p>
      <div class="pb-row">
        <div class="pb-price">${money(v.price)}</div>
        <div class="pb-each"><b>${per < 1 ? `${(per * 100).toFixed(1)}¢` : money(per)}</b> each${days ? `<span>${days}</span>` : ''}</div>
      </div>
      <div class="pb-more">
        <ul class="pb-perks">
          <li>Free shipping anywhere in Ontario</li>
          ${cb > 0 ? `<li>${member ? `You earn <b>${money(cb)}</b> back as credit` : `Earn <b>${money(cb)}</b> back with a <a href="/register/">free account</a>`}</li>` : ''}
          <li>Free design on orders over $150</li>
        </ul>
        ${bundleEligible(v) ? `<label class="check pb-bundle"><input type="checkbox" id="bundle" ${state.bundle ? 'checked' : ''}><span><b>Bundle in bands of 100</b>, free for ${esc(state.perks.tier || 'top tier')} accounts</span></label>` : ''}
        <a class="btn block pb-next" href="#artwork-section">Next: upload your artwork</a>
      </div>`;
    const b = $('#bundle'); if (b) b.addEventListener('change', () => (state.bundle = b.checked));
    const bar = $('#pp-bar');
    if (bar) bar.innerHTML = `<div class="l"><span class="w">${what}</span><span class="p">${money(v.price)}</span></div><div class="e"><b>${per < 1 ? `${(per * 100).toFixed(1)}¢` : money(per)}</b> each${days ? `<br>${days}` : ''}</div>`;
  } else {
    box.innerHTML = `
      <p class="pb-what">${what}${days ? ` · ${days}` : ''}</p>
      <div class="pb-price" style="font-size:26px">Price on request</div>
      <div class="pb-more"><p class="small" style="margin:8px 0 0">Email <a href="mailto:hello@everyprint.ca">hello@everyprint.ca</a> or call <a href="tel:+15483258998">(548) 325-8998</a> and we will quote it today.</p></div>`;
  }
}

// On phones a slim price bar slides in under the header once the price card scrolls away,
// and stays while you are still choosing options.
(() => {
  const bar = $('#pp-bar'), side = document.querySelector('.pp-side'), top = $('#top');
  if (!bar || !side || !top) return;
  let raf = 0;
  const check = () => {
    raf = 0;
    const s = side.getBoundingClientRect(), t = top.getBoundingClientRect();
    bar.classList.toggle('show', s.bottom < 80 && t.bottom > 150 && !!state.variant);
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(check); }, { passive: true });
  addEventListener('resize', check);
})();

// ---------- Free RECO advertising check (real estate) ----------
function isRealEstate() {
  const p = state.product || {};
  return profile?.industry === 'Real estate' || /real.?estate|realtor|listing|open house|lawn sign|feature sheet|just (listed|sold)/i.test(`${p.slug} ${p.name} ${p.category} ${p.short_description || ''}`);
}
function drawReco() {
  const el = $('#reco'); if (!el || !state.proof) return;
  const st = state.proof.status();
  const open = state.recoOpen ?? isRealEstate();
  const f = state.recoForm || (state.recoForm = { brokerage: profile?.reco_brokerage || '', name: profile?.reco_name || profile?.full_name || '', title: profile?.reco_title || '', team: profile?.team_name || '' });
  const r = state.reco;
  const icon = { pass: '✓', warn: '!', fail: '✕', na: '–' };
  el.innerHTML = `<div class="card reco-card${open ? ' open' : ''}" style="margin-top:24px">
    <button type="button" class="reco-head" id="reco-toggle" aria-expanded="${open}">
      <span><b>Real estate ad? Run a free RECO check</b><span class="muted small">We read your proof and check it against RECO's advertising rules before it prints.</span></span>
      <span aria-hidden="true" class="reco-plus">${open ? '−' : '+'}</span>
    </button>
    ${open ? `<div class="reco-body form">
      <div class="row">
        <div><label for="rk-b">Brokerage name, exactly as registered with RECO</label><input id="rk-b" type="text" placeholder="e.g. Example Realty Inc., Brokerage" value="${esc(f.brokerage)}"></div>
        <div><label for="rk-n">Your name, exactly as registered</label><input id="rk-n" type="text" value="${esc(f.name)}"></div>
      </div>
      <div class="row">
        <div><label for="rk-t">Your title on the ad</label><select id="rk-t"><option value="">Choose…</option>${TITLES.map((t) => `<option ${f.title === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
        <div><label for="rk-team">Team name <span class="muted">(optional)</span></label><input id="rk-team" type="text" value="${esc(f.team)}"></div>
      </div>
      <div class="actions" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button type="button" class="btn small" id="rk-go" ${st.complete && !state.recoBusy ? '' : 'disabled'}>${state.recoBusy ? '<span class="spinner"></span> Checking your proof…' : r ? 'Check again' : 'Check my design'}</button>${st.complete ? '' : '<span class="small muted">Upload your artwork above first.</span>'}</div>
      ${state.recoErr ? `<div class="notice bad">${esc(state.recoErr)}</div>` : ''}
      ${r ? `<div class="reco-result ${r.overall}">
        <p class="reco-sum"><b>${r.overall === 'pass' ? 'Looks good.' : r.overall === 'warn' ? 'Worth a second look.' : 'Needs a fix before printing.'}</b> ${esc(r.summary || '')}</p>
        <ul>${r.items.filter((i) => i.result !== 'na').map((i) => `<li class="${i.result}"><span class="ic" aria-hidden="true">${icon[i.result]}</span><span><b>${esc(i.label)}</b>${i.note ? `<br><span class="small">${esc(i.note)}</span>` : ''}</span></li>`).join('')}</ul>
        <p class="small muted" style="margin:10px 0 0">This is a helpful check, not legal advice. Under RECO's rules your brokerage is responsible for your advertising, so check with your broker of record if you are unsure.</p>
      </div>` : ''}
    </div>` : ''}
  </div>`;
  $('#reco-toggle').addEventListener('click', () => { state.recoOpen = !open; drawReco(); });
  const keep = () => { f.brokerage = $('#rk-b').value; f.name = $('#rk-n').value; f.title = $('#rk-t').value; f.team = $('#rk-team').value; };
  ['#rk-b', '#rk-n', '#rk-team'].forEach((id) => $(id)?.addEventListener('input', keep));
  $('#rk-t')?.addEventListener('change', keep);
  $('#rk-go')?.addEventListener('click', runReco);
}
async function runReco() {
  const f = state.recoForm;
  const images = state.proof.faces().map((x) => x.url);
  if (!images.length) return;
  state.recoBusy = true; state.recoErr = ''; drawReco();
  try {
    const r = await apiPost('reco-check', { images, product: state.product.slug, brokerage: f.brokerage, name: f.name, title: f.title, team: f.team });
    if (r.error) throw new Error(r.error);
    state.reco = r;
    if (member && (f.brokerage !== (profile.reco_brokerage || '') || f.name !== (profile.reco_name || '') || f.title !== (profile.reco_title || '') || f.team !== (profile.team_name || ''))) {
      (await sb()).from('profiles').update({ reco_brokerage: f.brokerage || null, reco_name: f.name || null, reco_title: f.title || null, team_name: f.team || null }).eq('id', profile.id).then(() => {}, () => {});
    }
  } catch (e) { state.recoErr = e.message; }
  state.recoBusy = false; drawReco();
}

function updateApproval(st) {
  drawReco();
  const stepOn = (n) => $$('.steps span').forEach((s) => s.classList.toggle('on', Number(s.dataset.step) <= n));
  stepOn(st.complete ? 3 : st.missing.length < (state.variant?.sides || 1) ? 2 : 1);
  $('#warn-wrap').classList.toggle('hidden', !st.hasWarn || st.hasBad);
  const msg = $('#cart-msg');
  if (blocked) msg.innerHTML = '<div class="notice warn">This account cannot place orders. Please contact us.</div>';
  else if (st.hasBad) msg.innerHTML = '<div class="notice bad">Please fix the items marked in red above before ordering.</div>';
  else if (!st.complete) msg.innerHTML = `<div class="notice warn">Please upload the ${st.missing.join(' and ')} artwork.</div>`;
  else msg.innerHTML = '';
  refreshButton();
}

function refreshButton() {
  const st = state.proof?.status();
  const ok = approved && state.variant && state.variant.price != null && st?.ready && $('#approve').checked && (!st.hasWarn || $('#accept-warn').checked);
  $('#add').disabled = !ok;
  if (ok) $$('.steps span').forEach((s) => s.classList.add('on'));
}
$('#approve').addEventListener('change', refreshButton);
$('#accept-warn').addEventListener('change', refreshButton);

const safeName = (n) => n.normalize('NFKD').replace(/[^\w.\-]+/g, '_').slice(-80);

$('#add').addEventListener('click', async () => {
  const btn = $('#add');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Uploading your files…';
  try {
    const db = await sb();
    const sess = await ensureSession();
    const uid = sess.user.id;
    const exps = await state.proof.exports();
    const files = [];
    let frontPath = null;
    for (const e of exps) {
      const id = crypto.randomUUID();
      let path, size = e.file.size, name = e.file.name;
      if (e.sameAsFront && frontPath) {
        path = frontPath;
      } else {
        path = `${uid}/artwork/${id}-${safeName(name)}`;
        const up = await db.storage.from('artwork').upload(path, e.file, { contentType: e.file.type || 'application/pdf', upsert: false });
        if (up.error) throw up.error;
        if (e.side === 'front') frontPath = path;
      }
      const proofPath = `${uid}/proofs/${id}-${e.side}.jpg`;
      const pu = await db.storage.from('artwork').upload(proofPath, e.proof, { contentType: 'image/jpeg', upsert: false });
      if (pu.error) throw pu.error;
      files.push({ side: e.side, path, page: e.page, name, size, proof_path: proofPath });
    }
    const v = state.variant;
    cart.add({
      variant_id: v.id,
      product_slug: state.product.slug,
      product_name: state.product.name,
      options: v.options,
      quantity: v.quantity,
      sides: v.sides,
      job_name: $('#job').value.trim(),
      bundle: bundleEligible(v) && !!state.bundle,
      files,
      proof: { approved_at: new Date().toISOString(), accepted_warnings: $('#accept-warn').checked, results: state.proof.summary(), ...(state.reco ? { reco: state.reco } : {}) },
    });
    toast('Added to your cart');
    location.href = '/cart/';
  } catch (e) {
    console.error(e);
    $('#cart-msg').innerHTML = `<div class="notice bad">Upload failed: ${esc(e.message || 'please try again')}.</div>`;
    btn.textContent = 'Add to cart';
    refreshButton();
  }
});
