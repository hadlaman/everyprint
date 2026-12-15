import { chrome, sb, requireLogin, config, cart, money, round2, esc, $, TAX, PROVINCES, apiPost } from '/js/common.js';

chrome('cart');
if (window.innerWidth < 860) $('#wrap').style.gridTemplateColumns = '1fr';

const m = await requireLogin();
if (!m) throw new Error('redirecting');
const { profile } = m;
const items = cart.get();

if (profile.status !== 'approved') {
  $('#wrap').innerHTML = '<div class="notice warn">Your account needs to be approved before you can check out.</div>';
  throw new Error('not approved');
}
if (!items.length) { location.href = '/cart/'; throw new Error('empty'); }

const db = await sb();
$('#province').innerHTML = '<option value="">Choose…</option>' + PROVINCES.map(([c, n]) => `<option value="${c}">${n}</option>`).join('');

// Prefill from last order or profile
const saved = JSON.parse(localStorage.getItem('rpg_ship') || 'null') || {};
const fill = { name: profile.full_name, company: profile.brokerage, phone: profile.phone, city: profile.city, province: 'ON', ...saved };
for (const k of ['name', 'company', 'address1', 'address2', 'city', 'province', 'postal', 'phone']) if (fill[k]) $('#' + k).value = fill[k];

const [{ data: priceRows }, { data: settings }, { data: balance }] = await Promise.all([
  db.rpc('prices_for_variants', { p_ids: items.map((i) => i.variant_id) }),
  db.from('settings').select('*').eq('id', 1).single(),
  db.rpc('credit_balance', { p_agent: profile.id }),
]);
const prices = Object.fromEntries((priceRows || []).map((r) => [r.variant_id, Number(r.price)]));
if (items.some((i) => prices[i.variant_id] == null)) { location.href = '/cart/'; throw new Error('unavailable'); }
const subtotal = round2(items.reduce((s, i) => s + prices[i.variant_id], 0));
const credit = Number(balance || 0);
let useCredit = credit > 0;

function totals() {
  const prov = $('#province').value;
  const [label, rate] = TAX[prov] || ['Tax', 0];
  const creditUsed = useCredit ? round2(Math.min(credit, subtotal)) : 0;
  const shipping = round2(prov && prov !== 'ON' ? (settings?.shipping_outside_on ?? 25) : (settings?.shipping_flat || 0));
  const taxable = round2(subtotal - creditUsed + shipping);
  const tax = round2(taxable * rate);
  return { prov, label, creditUsed, shipping, tax, total: round2(taxable + tax) };
}

function drawSummary() {
  const t = totals();
  const cb = round2(((subtotal - t.creditUsed) * Number(settings?.cashback_pct || 0)) / 100);
  $('#sum').innerHTML = `
    <h3>Order summary</h3>
    <div class="summary">
      ${items.map((i) => `<div class="line small"><span>${esc(i.product_name)} · ${Number(i.quantity).toLocaleString('en-CA')}${i.job_name ? `<br><span class="muted">${esc(i.job_name)}</span>` : ''}</span><span>${money(prices[i.variant_id])}</span></div>`).join('')}
      <div class="line" style="border-top:1px solid var(--line);padding-top:10px"><span>Subtotal</span><b>${money(subtotal)}</b></div>
      ${credit > 0 ? `<label class="check small" style="margin:4px 0"><input type="checkbox" id="use-credit" ${useCredit ? 'checked' : ''}><span>Use my cashback credit (${money(credit)} available)</span></label>` : ''}
      ${t.creditUsed > 0 ? `<div class="line" style="color:var(--ok)"><span>Cashback credit</span><b>−${money(t.creditUsed)}</b></div>` : ''}
      <div class="line"><span>Shipping${t.prov && t.prov !== 'ON' ? ' (outside Ontario)' : ''}</span><span>${t.shipping > 0 ? money(t.shipping) : 'Free'}</span></div>
      <div class="line"><span>${t.prov ? esc(t.label) : 'Tax'}</span><span>${t.prov ? money(t.tax) : 'Choose province'}</span></div>
      <div class="line total"><span>Total</span><span>${money(t.total)} CAD</span></div>
      ${cb > 0 ? `<p class="small" style="margin:0;color:var(--ok)">You will earn ${money(cb)} cashback when this order goes to production.</p>` : ''}
    </div>
    <div id="pay-msg" style="margin-top:14px"></div>
    <div id="paypal" style="margin-top:16px"></div>
    <button class="btn block hidden" id="credit-pay" style="margin-top:16px">Place order with credit</button>
    <p class="small muted" style="margin:12px 0 0">Payments are processed securely by PayPal. You can pay with your PayPal account or a credit or debit card. Your statement will show REALTYPRINTGRP.</p>`;
  $('#use-credit')?.addEventListener('change', (e) => { useCredit = e.target.checked; drawSummary(); });
  renderPay(t);
}

function shipping() {
  const g = (id) => $('#' + id).value.trim();
  return { name: g('name'), company: g('company'), address1: g('address1'), address2: g('address2'), city: g('city'), province: g('province'), postal: g('postal').toUpperCase(), phone: g('phone') };
}
function validate() {
  const s = shipping();
  const missing = ['name', 'address1', 'city', 'province', 'postal', 'phone'].filter((k) => !s[k]);
  if (missing.length) { $('#pay-msg').innerHTML = '<div class="notice bad">Please fill in your full shipping address first.</div>'; $('#' + missing[0]).focus(); return null; }
  if (!/^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/.test(s.postal)) { $('#pay-msg').innerHTML = '<div class="notice bad">Please check the postal code (like A1A 1A1).</div>'; $('#postal').focus(); return null; }
  $('#pay-msg').innerHTML = '';
  localStorage.setItem('rpg_ship', JSON.stringify(s));
  return s;
}
const payload = (s) => ({
  items: items.map((i) => ({ variant_id: i.variant_id, job_name: i.job_name, files: i.files, proof: i.proof })),
  use_credit: useCredit,
  shipping: s,
  notes: $('#notes').value.trim(),
});
function done(orderId) {
  cart.clear();
  location.href = `/account/?thanks=${encodeURIComponent(orderId)}`;
}

let paypalLoaded;
async function loadPaypal() {
  if (!paypalLoaded) {
    paypalLoaded = (async () => {
      const cfg = await config();
      if (!cfg.paypalClientId) throw new Error('PayPal is not set up yet.');
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(cfg.paypalClientId)}&currency=CAD&intent=capture&components=buttons&enable-funding=card`;
        s.onload = res; s.onerror = () => rej(new Error('PayPal could not load. Please refresh the page.'));
        document.head.appendChild(s);
      });
    })();
  }
  return paypalLoaded;
}

async function renderPay(t) {
  const holder = $('#paypal');
  const creditBtn = $('#credit-pay');
  if (t.total <= 0) {
    holder.innerHTML = '';
    creditBtn.classList.remove('hidden');
    creditBtn.onclick = async () => {
      const s = validate(); if (!s) return;
      creditBtn.disabled = true; creditBtn.innerHTML = '<span class="spinner"></span> Placing order…';
      try { const r = await apiPost('create-order', payload(s)); done(r.orderId); }
      catch (e) { $('#pay-msg').innerHTML = `<div class="notice bad">${esc(e.message)}</div>`; creditBtn.disabled = false; creditBtn.textContent = 'Place order with credit'; }
    };
    return;
  }
  try {
    await loadPaypal();
    holder.innerHTML = '';
    let orderId = null;
    window.paypal.Buttons({
      style: { layout: 'vertical', color: 'blue', shape: 'rect', label: 'pay' },
      onClick: (data, actions) => (validate() ? actions.resolve() : actions.reject()),
      createOrder: async () => {
        try {
          const s = validate();
          const r = await apiPost('create-order', payload(s));
          orderId = r.orderId;
          if (r.paid) { done(r.orderId); return ''; }
          return r.paypalOrderId;
        } catch (e) {
          $('#pay-msg').innerHTML = `<div class="notice bad">${esc(e.message)}</div>`;
          throw e;
        }
      },
      onApprove: async (data, actions) => {
        $('#pay-msg').innerHTML = '<div class="notice info"><span class="spinner dark"></span> Confirming your payment…</div>';
        try {
          const r = await apiPost('capture-order', { paypalOrderId: data.orderID });
          done(r.orderId || orderId);
        } catch (e) {
          if (/declined/i.test(e.message)) return actions.restart();
          $('#pay-msg').innerHTML = `<div class="notice bad">${esc(e.message)}</div>`;
        }
      },
      onError: (err) => {
        console.error(err);
        if ($('#pay-msg').textContent.trim()) return;
        $('#pay-msg').innerHTML = `<div class="notice bad">${esc(err?.message && !/Expected an order id/.test(err.message) ? err.message : 'The payment could not be started. Please check your details and try again.')}</div>`;
      },
    }).render('#paypal');
  } catch (e) {
    holder.innerHTML = `<div class="notice bad">${esc(e.message)}</div>`;
  }
}

$('#province').addEventListener('change', drawSummary);
drawSummary();
