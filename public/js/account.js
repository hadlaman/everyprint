import { chrome, sb, requireLogin, money, esc, $, $$, qs, date, statusPill, optionText, signOut, toast, me } from '/js/common.js';

chrome('account');
const m = await requireLogin();
if (!m) throw new Error('redirecting');
const { profile } = m;
const db = await sb();

$('#hello').textContent = `Hi ${(profile.full_name || '').split(' ')[0] || 'there'}`;
$('#sub').textContent = [profile.brokerage, profile.email].filter(Boolean).join(' · ');
$('#logout').addEventListener('click', signOut);

if (profile.status === 'pending') $('#banner').innerHTML = '<div class="notice warn">Thanks for applying! Your account is being reviewed. We will email you as soon as you are approved, usually within one business day.</div>';
if (profile.status === 'rejected') $('#banner').innerHTML = `<div class="notice bad">We could not approve this account. If you think this is a mistake, email <a href="mailto:hello@realtyprintgroup.com">hello@realtyprintgroup.com</a>.</div>`;
const thanks = qs('thanks');

const [{ data: orders }, { data: balance }, { data: ledger }] = await Promise.all([
  db.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }),
  db.rpc('credit_balance', { p_agent: profile.id }),
  db.from('credit_ledger').select('*').order('created_at', { ascending: false }).limit(200),
]);
const visible = (orders || []).filter((o) => o.status !== 'pending_payment' || o.id === thanks);
const lifetime = (ledger || []).filter((l) => l.kind === 'earn').reduce((s, l) => s + Number(l.amount), 0);

if (thanks) {
  const o = visible.find((x) => x.id === thanks);
  if (o) $('#banner').innerHTML = `<div class="notice ok"><b>Thank you! Order #${o.order_number} is confirmed.</b> Our team will review your files and send it to production. You will see updates right here.</div>`;
}

$('#stats').innerHTML = `
  <div class="card flat"><p class="muted small" style="margin:0">Cashback available</p><div style="font-size:30px;font-weight:800;color:var(--deep)">${money(balance)}</div></div>
  <div class="card flat"><p class="muted small" style="margin:0">Cashback earned all time</p><div style="font-size:30px;font-weight:800">${money(lifetime)}</div></div>
  <div class="card flat"><p class="muted small" style="margin:0">Orders</p><div style="font-size:30px;font-weight:800">${visible.length}</div></div>`;

// Orders
$('#tab-orders').innerHTML = visible.length ? `
  <div class="table-wrap"><table>
    <thead><tr><th>Order</th><th>Date</th><th>Items</th><th>Status</th><th class="num">Total</th><th></th></tr></thead>
    <tbody>${visible.map((o) => `<tr>
      <td><b>#${o.order_number}</b></td>
      <td>${date(o.created_at)}</td>
      <td>${o.order_items.map((i) => esc(i.product_name)).join(', ')}</td>
      <td>${statusPill(o.status)}</td>
      <td class="num">${money(o.total)}</td>
      <td><button class="btn secondary small" data-order="${o.id}">View</button></td>
    </tr>`).join('')}</tbody>
  </table></div>` : `<div class="card"><p>No orders yet.</p>${profile.status === 'approved' ? '<a class="btn" href="/shop/">Start an order</a>' : ''}</div>`;

$$('[data-order]').forEach((b) => b.addEventListener('click', () => openOrder(visible.find((o) => o.id === b.dataset.order))));

async function openOrder(o) {
  const paths = o.order_items.flatMap((i) => (i.files || []).map((f) => f.proof_path)).filter(Boolean);
  const urls = {};
  if (paths.length) {
    const { data } = await db.storage.from('artwork').createSignedUrls(paths, 3600);
    (data || []).forEach((d) => (urls[d.path] = d.signedUrl));
  }
  $('#modal').innerHTML = `
    <div class="modal-back" data-close>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle">
        <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start">
          <div><h2 id="mtitle" style="font-size:26px;margin-bottom:4px">Order #${o.order_number}</h2><p class="muted small" style="margin:0">${date(o.created_at)} · ${statusPill(o.status)}</p></div>
          <button class="btn secondary small" data-close>Close</button>
        </div>
        ${o.tracking_number ? `<div class="notice ok" style="margin-top:16px">Shipped. Tracking: ${o.tracking_url ? `<a href="${esc(o.tracking_url)}" target="_blank" rel="noopener">${esc(o.tracking_number)}</a>` : esc(o.tracking_number)}</div>` : ''}
        ${o.order_items.map((i) => `
          <div class="cart-item">
            ${urls[i.files?.[0]?.proof_path] ? `<img src="${esc(urls[i.files[0].proof_path])}" alt="Proof">` : '<div class="ph"></div>'}
            <div>
              <h3 style="margin:0 0 4px">${esc(i.product_name)}</h3>
              <p class="small muted" style="margin:0">${esc(optionText(i.options))} · ${Number(i.quantity).toLocaleString('en-CA')} pieces</p>
              ${i.job_name ? `<p class="small muted" style="margin:0">${esc(i.job_name)}</p>` : ''}
              <div class="thumbs" style="margin-top:8px">${(i.files || []).slice(1).map((f) => urls[f.proof_path] ? `<img src="${esc(urls[f.proof_path])}" alt="${esc(f.side)} proof">` : '').join('')}</div>
            </div>
            <div class="right" style="text-align:right"><b>${money(i.unit_price)}</b></div>
          </div>`).join('')}
        <div class="summary" style="margin-top:16px;max-width:360px;margin-left:auto">
          <div class="line"><span>Subtotal</span><span>${money(o.subtotal)}</span></div>
          ${Number(o.credit_used) > 0 ? `<div class="line"><span>Cashback credit</span><span>−${money(o.credit_used)}</span></div>` : ''}
          <div class="line"><span>Shipping</span><span>${Number(o.shipping) > 0 ? money(o.shipping) : 'Free'}</span></div>
          <div class="line"><span>${esc(o.tax_label || 'Tax')}</span><span>${money(o.tax)}</span></div>
          <div class="line total"><span>Total</span><span>${money(o.total)}</span></div>
          ${Number(o.cashback_earned) > 0 ? `<p class="small" style="color:var(--ok);margin:0">You earned ${money(o.cashback_earned)} cashback on this order.</p>` : ''}
        </div>
        <p class="small muted" style="margin-top:16px">Shipping to: ${esc([o.ship_name, o.ship_address1, o.ship_address2, o.ship_city, o.ship_province, o.ship_postal].filter(Boolean).join(', '))}</p>
      </div>
    </div>`;
  $$('[data-close]').forEach((el) => el.addEventListener('click', (e) => { if (e.target === el) $('#modal').innerHTML = ''; }));
}

// Wallet
const kindLabel = { earn: 'Cashback earned', redeem: 'Used at checkout', adjust: 'Adjustment', reverse: 'Cashback reversed' };
$('#tab-wallet').innerHTML = `
  <div class="card flat" style="margin-bottom:16px"><p style="margin:0">You earn cashback on every order once it goes to production. Use it at checkout any time by ticking “Use my cashback credit”.</p></div>
  ${(ledger || []).length ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>What</th><th>Details</th><th class="num">Amount</th></tr></thead><tbody>
  ${ledger.map((l) => `<tr><td>${date(l.created_at)}</td><td>${kindLabel[l.kind] || esc(l.kind)}</td><td class="muted">${esc(l.note || '')}</td><td class="num" style="color:${Number(l.amount) >= 0 ? 'var(--ok)' : 'var(--ink)'}">${Number(l.amount) >= 0 ? '+' : ''}${money(l.amount)}</td></tr>`).join('')}
  </tbody></table></div>` : '<p class="muted">No cashback activity yet.</p>'}`;

// Profile
$('#tab-profile').innerHTML = `
  <form class="card form" id="pf" style="max-width:720px">
    <div class="row">
      <div><label for="pf-name">Full name</label><input id="pf-name" type="text" value="${esc(profile.full_name || '')}"></div>
      <div><label for="pf-phone">Phone</label><input id="pf-phone" type="tel" value="${esc(profile.phone || '')}"></div>
    </div>
    <div class="row">
      <div><label for="pf-brok">Brokerage</label><input id="pf-brok" type="text" value="${esc(profile.brokerage || '')}"></div>
      <div><label for="pf-city">City</label><input id="pf-city" type="text" value="${esc(profile.city || '')}"></div>
    </div>
    <div><label for="pf-reco">RECO registration number</label><input id="pf-reco" type="text" value="${esc(profile.reco_number || '')}"></div>
    <p class="small muted" style="margin:0">Email: ${esc(profile.email)}. To change your email, contact us.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit">Save changes</button><a class="btn secondary" href="/reset/">Change password</a></div>
  </form>`;
$('#pf').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { error } = await db.from('profiles').update({
    full_name: $('#pf-name').value.trim(), phone: $('#pf-phone').value.trim(), brokerage: $('#pf-brok').value.trim(),
    city: $('#pf-city').value.trim(), reco_number: $('#pf-reco').value.trim(),
  }).eq('id', profile.id);
  if (error) toast(error.message, true); else { toast('Saved'); me(true); }
});

$$('.tabs button').forEach((b) => b.addEventListener('click', () => {
  $$('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
  ['orders', 'wallet', 'profile'].forEach((t) => $('#tab-' + t).classList.toggle('hidden', t !== b.dataset.tab));
}));
