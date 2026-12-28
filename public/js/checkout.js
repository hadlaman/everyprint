import { chrome, sb, me, cart, money, round2, esc, $, TAX, PROVINCES, apiPost, isGuest, qs } from '/js/common.js';

chrome();
if (window.innerWidth < 860) $('#wrap').style.gridTemplateColumns = '1fr';

const items = cart.get();
if (!items.length) { location.href = '/cart/'; throw new Error('empty'); }

const { session, profile } = await me();
if (!session) {
  // Artwork uploads start a private guest session, so an empty session means the cart came from another browser.
  $('#wrap').innerHTML = '<div class="notice warn" style="grid-column:1/-1">Your cart\'s files were uploaded in a different session. Please add your items again from the shop.</div>';
  throw new Error('no session');
}
const guest = isGuest(session);
if (profile?.status === 'rejected') {
  $('#wrap').innerHTML = '<div class="notice warn" style="grid-column:1/-1">This account cannot place orders. Please contact us.</div>';
  throw new Error('blocked');
}
const uid = session.user.id;
if (items.some((i) => i.files?.some((f) => !String(f.path || '').startsWith(uid + '/')))) {
  $('#msg').innerHTML = `<div class="notice warn">Some items in your cart were added before you ${guest ? 'signed out' : 'logged in'}. Please remove them from your <a href="/cart/">cart</a> and add them again, so your files are linked to this order.</div>`;
}
if (qs('cancelled')) $('#msg').insertAdjacentHTML('beforeend', '<div class="notice info">Payment cancelled. Your cart is still here whenever you are ready.</div>');

const db = await sb();
$('#province').innerHTML = '<option value="">Choose…</option>' + PROVINCES.map(([c, n]) => `<option value="${c}">${n}</option>`).join('');

// Contact email: account holders use their login email, guests type one in
if (guest) {
  $('#email-row').classList.remove('hidden');
  $('#account-note').innerHTML = 'Checking out as a guest. <a href="/login/?next=/checkout/">Log in</a> or <a href="/register/">create a free account</a> to earn 2% back on this order.';
} else {
  $('#account-note').innerHTML = `Logged in as <b>${esc(session.user.email)}</b>. Your receipt goes there.`;
}

// Fill in what we know: the account's profile first, then whatever this browser used last time.
const saved = JSON.parse(localStorage.getItem('ep_ship') || 'null') || {};
const member = !guest && !!profile;
const co = profile?.brokerage && !/^(na|n\/a|none|-)$/i.test(profile.brokerage.trim()) ? profile.brokerage : '';
const fromProfile = member ? { name: profile.full_name, company: co, phone: profile.phone, address1: profile.address1, address2: profile.address2, city: profile.city, province: profile.province, postal: profile.postal } : {};
const hasProfileAddr = !!(fromProfile.address1 && fromProfile.city && fromProfile.postal);
const fill = { province: 'ON', ...(hasProfileAddr ? {} : saved), ...Object.fromEntries(Object.entries(fromProfile).filter(([, v]) => v)) };
if (guest) Object.assign(fill, saved);
for (const k of ['email', 'name', 'company', 'address1', 'address2', 'city', 'province', 'postal', 'phone']) if (fill[k] && $('#' + k)) $('#' + k).value = fill[k];
if (member) {
  if (hasProfileAddr) $('#account-note').insertAdjacentHTML('beforeend', ' We filled in your saved address. <a href="/account/?tab=profile">Edit profile</a>');
  const addrNow = () => ['address1', 'address2', 'city', 'province', 'postal', 'phone'].map((k) => ($('#' + k).value || '').trim().toUpperCase()).join('|');
  const addrProfile = ['address1', 'address2', 'city', 'province', 'postal', 'phone'].map((k) => String(fromProfile[k] || '').trim().toUpperCase()).join('|');
  const syncSave = () => {
    const differs = addrNow() !== addrProfile;
    $('#save-row').classList.toggle('hidden', !differs);
    $('#save-txt').textContent = hasProfileAddr ? 'Update my saved shipping address to this one' : 'Save this as my shipping address for next time';
    if (!hasProfileAddr && differs && !$('#save-addr').dataset.touched) $('#save-addr').checked = true;
  };
  $('#save-addr').addEventListener('change', () => ($('#save-addr').dataset.touched = '1'));
  ['address1', 'address2', 'city', 'province', 'postal', 'phone'].forEach((k) => $('#' + k).addEventListener('input', syncSave));
  $('#province').addEventListener('change', syncSave);
  setTimeout(syncSave, 0);
}

const [{ data: priceRows }, { data: settings }, bal] = await Promise.all([
  db.rpc('prices_for_variants', { p_ids: items.map((i) => i.variant_id) }),
  db.from('settings').select('*').eq('id', 1).single(),
  guest ? Promise.resolve({ data: 0 }) : db.rpc('credit_balance', { p_agent: uid }),
]);
const prices = Object.fromEntries((priceRows || []).map((r) => [r.variant_id, Number(r.price)]));
if (items.some((i) => prices[i.variant_id] == null)) { location.href = '/cart/'; throw new Error('unavailable'); }
const subtotal = round2(items.reduce((s, i) => s + prices[i.variant_id], 0));
const credit = Number(bal?.data || 0);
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
      ${credit > 0 ? `<label class="check small" style="margin:4px 0"><input type="checkbox" id="use-credit" ${useCredit ? 'checked' : ''}><span>Use my credit (${money(credit)} available)</span></label>` : ''}
      ${t.creditUsed > 0 ? `<div class="line" style="color:var(--ok)"><span>Credit</span><b>−${money(t.creditUsed)}</b></div>` : ''}
      <div class="line"><span>Shipping${t.prov && t.prov !== 'ON' ? ' (outside Ontario)' : ''}</span><span>${t.shipping > 0 ? money(t.shipping) : 'Free'}</span></div>
      <div class="line"><span>${t.prov ? esc(t.label) : 'Tax'}</span><span>${t.prov ? money(t.tax) : 'Choose province'}</span></div>
      <div class="line total"><span>Total</span><span>${money(t.total)} CAD</span></div>
      ${cb > 0 && !guest ? `<p class="small" style="margin:0;color:var(--ok)">You earn ${money(cb)} back as credit when this order goes to production.</p>` : ''}
    </div>
    <div id="pay-msg" style="margin-top:14px"></div>
    <button class="btn block" id="pay" style="margin-top:16px">${t.total <= 0 ? 'Place order with credit' : `Pay ${money(t.total)} securely`}</button>
    <p class="small muted" style="margin:12px 0 0">Payments are processed by Stripe. Pay with any major credit or debit card, Apple Pay or Google Pay. We never see your card number.</p>`;
  $('#use-credit')?.addEventListener('change', (e) => { useCredit = e.target.checked; drawSummary(); });
  $('#pay').addEventListener('click', pay);
}

function shipping() {
  const g = (id) => ($('#' + id)?.value || '').trim();
  return { name: g('name'), company: g('company'), address1: g('address1'), address2: g('address2'), city: g('city'), province: g('province'), postal: g('postal').toUpperCase(), phone: g('phone') };
}
function validate() {
  const s = shipping();
  const email = ($('#email')?.value || '').trim();
  if (guest && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { $('#pay-msg').innerHTML = '<div class="notice bad">Please enter your email for the receipt.</div>'; $('#email').focus(); return null; }
  const missing = ['name', 'address1', 'city', 'province', 'postal', 'phone'].filter((k) => !s[k]);
  if (missing.length) { $('#pay-msg').innerHTML = '<div class="notice bad">Please fill in your full shipping address first.</div>'; $('#' + missing[0]).focus(); return null; }
  if (!/^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/.test(s.postal)) { $('#pay-msg').innerHTML = '<div class="notice bad">Please check the postal code (like A1A 1A1).</div>'; $('#postal').focus(); return null; }
  $('#pay-msg').innerHTML = '';
  localStorage.setItem('ep_ship', JSON.stringify({ ...s, email: guest ? email : undefined }));
  if (!guest && profile && $('#save-addr')?.checked && !$('#save-row').classList.contains('hidden')) {
    const patch = { address1: s.address1, address2: s.address2 || null, city: s.city, province: s.province, postal: s.postal.replace(/^(.{3})[ -]?(.{3})$/, '$1 $2'), phone: s.phone };
    if (!profile.full_name) patch.full_name = s.name;
    if (!co && s.company) patch.brokerage = s.company;
    db.from('profiles').update(patch).eq('id', profile.id).then(() => {}, () => {});
  }
  return { s, email };
}

// If a partner sent this customer, note it on the order. Never holds up the payment.
async function tagOrder(id) {
  try {
    const v = JSON.parse(localStorage.getItem('ep_via') || 'null');
    if (!id || !v?.via || Date.now() - v.t > 30 * 864e5) return;
    await Promise.race([db.rpc('tag_order', { p_order: id, p_via: v.via }), new Promise((r) => setTimeout(r, 2500))]);
  } catch (e) { console.error(e); }
}

async function pay() {
  const v = validate(); if (!v) return;
  const btn = $('#pay');
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Opening secure payment…';
  try {
    const r = await apiPost('checkout', {
      items: items.map((i) => ({ variant_id: i.variant_id, job_name: i.job_name, files: i.files, proof: i.proof, bundle: i.bundle })),
      use_credit: useCredit,
      email: v.email,
      shipping: v.s,
      notes: $('#notes').value.trim(),
    });
    await tagOrder(r.orderId);
    if (r.paid) { cart.clear(); location.href = `/checkout/success/?order=${encodeURIComponent(r.orderNumber)}`; return; }
    location.href = r.url;
  } catch (e) {
    $('#pay-msg').innerHTML = `<div class="notice bad">${esc(e.message)}</div>`;
    btn.disabled = false; drawSummary();
  }
}

$('#province').addEventListener('change', drawSummary);
drawSummary();
