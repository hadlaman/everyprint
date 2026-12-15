import { chrome, sb, me, money, esc, qs, $, $$, cart, toast, NOT_READY, apiPost, ensureSession, isGuest } from '/js/common.js';
import { ProofTool } from '/js/proof.js';

chrome('products');

const slug = qs('p');
const state = { product: null, variants: [], keys: [], sel: {}, variant: null, proof: null, settings: null };
const QTY = 'Quantity';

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
  state.custom = null;
  state.sel[key] = val;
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
  pickVariant();
  drawOptions();
  if (state.proof && state.variant) state.proof.setProduct({ trimW: state.variant.trim_w, trimH: state.variant.trim_h, sides: state.variant.sides });
}

function drawOptions() {
  $('#options').innerHTML = state.keys.map((k) => {
    const vals = values(k);
    if (!vals.length) return '';
    return `<div class="option-group" role="group" aria-label="${esc(k)}">
      <label>${esc(k)}</label>
      <div class="opt-buttons">${vals.map((val) => {
        const possible = state.variants.some((v) => v.opts[k] === val && matches(v, state.sel, k));
        const active = state.custom ? ((k === QTY || k === 'Size') ? false : state.sel[k] === val) : state.sel[k] === val;
        const label = k === QTY ? Number(val).toLocaleString('en-CA') : val;
        return `<button type="button" class="${active ? 'active' : possible ? '' : 'na'}" aria-pressed="${active}" data-k="${esc(k)}" data-v="${esc(val)}" title="${possible ? '' : 'Not available with your other choices'}">${esc(label)}</button>`;
      }).join('')}</div>
    </div>`;
  }).join('');
  $$('#options button').forEach((b) => b.addEventListener('click', () => choose(b.dataset.k, b.dataset.v)));
  drawCustom();
  drawPrice();
}

// ---------- Custom size and quantity (priced live, same model as our production partner) ----------
function drawCustom() {
  const p = state.product;
  if (!p?.custom_size) return;
  const c = state.customForm || {};
  const open = !!state.customOpen;
  const wrap = document.createElement('div');
  wrap.className = 'custom-size' + (state.custom ? ' on' : '');
  wrap.innerHTML = `
    <button type="button" class="custom-toggle" aria-expanded="${open}" aria-controls="custom-body">${state.custom ? 'Custom size selected' : 'Need a custom size or quantity?'}<span aria-hidden="true">${open ? '−' : '+'}</span></button>
    <div id="custom-body" ${open ? '' : 'hidden'}>
      <p class="muted small" style="margin:0 0 12px">Any size from ${+p.custom_min_side} in up to ${+p.custom_max_long} x ${+p.custom_max_short} in, and any quantity from ${Number(p.custom_min_qty || 1).toLocaleString('en-CA')} to ${Number(p.custom_max_qty || 100000).toLocaleString('en-CA')}. Your other choices above stay the same.</p>
      <div class="custom-grid">
        <div><label for="cw">Width (in)</label><input id="cw" type="number" inputmode="decimal" step="0.125" min="${+p.custom_min_side}" max="${+p.custom_max_long}" value="${esc(c.w ?? (state.variant?.trim_w ? +state.variant.trim_w : ''))}"></div>
        <div><label for="ch">Height (in)</label><input id="ch" type="number" inputmode="decimal" step="0.125" min="${+p.custom_min_side}" max="${+p.custom_max_long}" value="${esc(c.h ?? (state.variant?.trim_h ? +state.variant.trim_h : ''))}"></div>
        <div><label for="cq">Quantity</label><input id="cq" type="number" inputmode="numeric" step="1" min="${p.custom_min_qty || 1}" max="${p.custom_max_qty || 100000}" value="${esc(c.q ?? (state.variant?.quantity || ''))}"></div>
      </div>
      <button type="button" class="btn small" id="cgo" style="margin-top:12px">Get my price</button>
      <div id="cmsg" role="status" aria-live="polite" style="margin-top:10px"></div>
    </div>`;
  $('#options').appendChild(wrap);
  wrap.querySelector('.custom-toggle').addEventListener('click', () => { state.customOpen = !open; drawOptions(); });
  const go = wrap.querySelector('#cgo');
  if (!go) return;
  go.addEventListener('click', async () => {
    const w = Number($('#cw').value), h = Number($('#ch').value), q = Math.round(Number($('#cq').value));
    state.customForm = { w: $('#cw').value, h: $('#ch').value, q: $('#cq').value };
    const base = state.variants.find((v) => matches(v, state.sel)) || state.variants[0];
    const msg = $('#cmsg');
    if (!(w > 0 && h > 0 && q > 0)) { msg.innerHTML = '<div class="notice warn">Enter a width, a height and a quantity.</div>'; return; }
    go.disabled = true; go.innerHTML = '<span class="spinner"></span> Pricing your size…';
    try {
      const r = await apiPost('custom-price', { product_id: p.id, base_variant_id: base.id, width: w, height: h, quantity: q });
      state.custom = { ...r.variant, opts: { ...r.variant.options, [QTY]: String(r.variant.quantity) } };
      state.variant = state.custom;
      if (state.proof) state.proof.setProduct({ trimW: state.variant.trim_w, trimH: state.variant.trim_h, sides: state.variant.sides });
      drawOptions();
      $('#cmsg').innerHTML = '<div class="notice ok">Your custom size is priced. Upload your artwork below.</div>';
    } catch (e) {
      go.disabled = false; go.textContent = 'Get my price';
      msg.innerHTML = `<div class="notice bad">${esc(e.message)}</div>`;
    }
  });
}

function bundleEligible(v) {
  return !!(state.perks?.bundling && state.product?.category === 'Postcards' && v && v.quantity >= (state.perks.bundle_min_qty || 500));
}
function drawPrice() {
  const v = state.variant;
  const box = $('#price');
  if (!v) { box.innerHTML = '<p style="margin:0">That combination is not available. Try another option.</p>'; return; }
  const size = v.trim_w && v.trim_h ? `${+v.trim_w}″ × ${+v.trim_h}″${state.custom ? ' custom' : ''}` : '';
  if (v.price != null) {
    const per = v.price / v.quantity;
    const cb = (v.price * Number(state.settings?.cashback_pct || 0)) / 100;
    box.innerHTML = `
      <p class="muted small" style="margin:0 0 4px">${Number(v.quantity).toLocaleString('en-CA')} pieces${size ? ` · ${size}` : ''}</p>
      <div class="big">${money(v.price)}</div>
      <p class="muted small" style="margin:4px 0 14px">${per < 1 ? `${(per * 100).toFixed(1)}¢` : money(per)} each${v.turnaround ? ` · ${esc(v.turnaround)}` : ''}</p>
      <p class="small" style="margin:0">Free shipping anywhere in Ontario.${cb > 0 ? (member ? ` You earn <b>${money(cb)}</b> back as credit.` : ` <a href="/register/" style="color:inherit;font-weight:700">Free account</a> holders earn ${money(cb)} back.`) : ''}</p>
      ${bundleEligible(v) ? `<label class="check" style="margin-top:12px;color:inherit"><input type="checkbox" id="bundle" ${state.bundle ? 'checked' : ''}><span><b>Bundle in bands of 100</b>, free for ${esc(state.perks.tier || 'top tier')} accounts</span></label>` : ''}`;
    const b = $('#bundle'); if (b) b.addEventListener('change', () => (state.bundle = b.checked));
  } else {
    box.innerHTML = `
      <p class="muted small" style="margin:0 0 4px">${Number(v.quantity).toLocaleString('en-CA')} pieces${size ? ` · ${size}` : ''}${v.turnaround ? ` · ${esc(v.turnaround)}` : ''}</p>
      <div class="big" style="font-size:24px">Price on request</div>
      <p class="muted small" style="margin:6px 0 0">Email <a style="color:inherit" href="mailto:hello@everyprint.ca">hello@everyprint.ca</a> and we will quote it today.</p>`;
  }
}

function updateApproval(st) {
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
      proof: { approved_at: new Date().toISOString(), accepted_warnings: $('#accept-warn').checked, results: state.proof.summary() },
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
