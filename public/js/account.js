import { chrome, sb, requireLogin, money, esc, $, $$, qs, date, statusPill, optionText, signOut, toast, me, apiPost, PROVINCES } from '/js/common.js';

chrome('account');
const m = await requireLogin();
if (!m) throw new Error('redirecting');
const db = await sb();
let profile = m.profile;

// Admins can look at a customer's account exactly as they see it (?as=<their id>). Read only: nothing is saved or sent.
const asId = qs('as');
const viewAs = !!(asId && (m.profile?.is_admin || m.profile?.is_super_admin) && asId !== m.profile.id);
if (viewAs) {
  const { data: them } = await db.from('profiles').select('*').eq('id', asId).maybeSingle();
  if (!them) { $('#banner').innerHTML = '<div class="notice bad">That customer could not be found. <a href="/admin/#customers">Back to admin</a></div>'; throw new Error('not found'); }
  profile = them;
  document.body.classList.add('viewing-as');
  $('#logout').style.display = 'none';
}

// First visit after confirming a new account: send the welcome email (the server makes sure it only goes once).
if (!viewAs && profile.email && !profile.welcomed_at) apiPost('welcome', {}).catch(() => {});

$('#hello').textContent = `Hi ${(profile.full_name || '').split(' ')[0] || 'there'}`;
$('#sub').textContent = [profile.brokerage && profile.brokerage.toUpperCase() !== 'NA' ? profile.brokerage : '', profile.email].filter(Boolean).join(' · ');
$('#logout').addEventListener('click', signOut);

const viewBanner = viewAs ? `<div class="notice warn view-as" style="margin-bottom:12px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap"><span><b>You are viewing ${esc(profile.full_name || profile.email)}'s account</b>, exactly as they see it. Read only: nothing you do here changes their account or emails them.</span><a class="btn secondary small" href="/admin/#customers">Back to admin</a></div>` : '';
if (viewAs) $('#banner').innerHTML = viewBanner;
if (profile.status === 'rejected') $('#banner').innerHTML = viewBanner + `<div class="notice bad">This account cannot place orders right now. If you think this is a mistake, email <a href="mailto:hello@everyprint.ca">hello@everyprint.ca</a>.</div>`;
const thanks = qs('thanks');

const [{ data: orders }, { data: balance }, { data: ledger }, { data: manual }] = await Promise.all([
  db.from('orders').select('*, order_items(*)').eq('agent_id', profile.id).order('created_at', { ascending: false }),
  db.rpc('credit_balance', { p_agent: profile.id }),
  db.from('credit_ledger').select('*').eq('agent_id', profile.id).order('created_at', { ascending: false }).limit(200),
  db.rpc('account_manual_orders', { p_agent: profile.id }),
]);
const visible = (orders || []).filter((o) => o.status !== 'pending_payment' || o.id === thanks);
// Orders we took by phone, email or in person, with their invoice and tracking
const MANUAL = { ordered: ['Order received', 'info'], in_production: ['In production', 'warn'], shipped: ['Shipped', 'ok'], delivered: ['Delivered', 'ok'], paid: ['Paid', 'ok'], cancelled: ['Cancelled', 'bad'] };
const mPill = (r) => r.invoice_status === 'open' && r.status !== 'cancelled' ? '<span class="pill warn">Invoice to pay</span>' : `<span class="pill ${MANUAL[r.status]?.[1] || ''}">${esc(MANUAL[r.status]?.[0] || r.status)}</span>`;
const mine = manual || [];
const rows = [...visible.map((o) => ({ kind: 'web', id: o.id, day: o.created_at, o })), ...mine.map((r) => ({ kind: 'manual', id: r.id, day: r.order_date + 'T12:00:00', r }))].sort((a, b) => new Date(b.day) - new Date(a.day));
const lifetime = (ledger || []).filter((l) => l.kind === 'earn').reduce((s, l) => s + Number(l.amount), 0);

if (thanks) {
  const o = visible.find((x) => x.id === thanks);
  if (o) $('#banner').innerHTML = `<div class="notice ok"><b>Thank you! Order #${o.order_number} is confirmed.</b> Our team will review your files and send it to production. You will see updates right here.</div>`;
}

$('#stats').innerHTML = `
  <div class="card flat"><p class="muted small" style="margin:0">Credit available</p><div style="font-size:30px;font-weight:800;color:var(--deep)">${money(balance)}</div></div>
  <div class="card flat"><p class="muted small" style="margin:0">Credit earned all time</p><div style="font-size:30px;font-weight:800">${money(lifetime)}</div></div>
  <div class="card flat"><p class="muted small" style="margin:0">Orders</p><div style="font-size:30px;font-weight:800">${visible.length + mine.filter((r) => r.status !== 'cancelled').length}</div></div>`;
const toPay = mine.filter((r) => r.invoice_status === 'open' && r.status !== 'cancelled');
if (toPay.length) $('#banner').insertAdjacentHTML('beforeend', `<div class="notice info">${toPay.length === 1 ? `Invoice ${esc(toPay[0].invoice_number || toPay[0].ref)} for ${money(toPay[0].client_total)} is ready to pay.` : `You have ${toPay.length} invoices ready to pay.`} <a href="${esc(toPay[0].invoice_url)}" target="_blank" rel="noopener">${toPay.length === 1 ? 'Pay it online' : 'Pay the first one'}</a></div>`);

// Orders
$('#tab-orders').innerHTML = rows.length ? `
  <div class="table-wrap"><table>
    <thead><tr><th>Order</th><th>Date</th><th>Items</th><th>Status</th><th class="num">Total</th><th></th></tr></thead>
    <tbody>${rows.map(({ kind, o, r }) => kind === 'web' ? `<tr>
      <td><b>#${o.order_number}</b></td>
      <td>${date(o.created_at)}</td>
      <td>${o.order_items.map((i) => esc(i.product_name)).join(', ')}</td>
      <td>${statusPill(o.status)}</td>
      <td class="num">${money(o.total)}</td>
      <td><button class="btn secondary small" data-order="${o.id}">View</button></td>
    </tr>` : `<tr>
      <td><b>${esc(r.ref)}</b></td>
      <td>${date(r.order_date + 'T12:00:00')}</td>
      <td>${esc(r.description || 'Printing')}${r.quantity ? ` <span class="muted">(${Number(r.quantity).toLocaleString('en-CA')})</span>` : ''}</td>
      <td>${mPill(r)}</td>
      <td class="num">${money(r.client_total)}</td>
      <td><button class="btn secondary small" data-morder="${r.id}">View</button></td>
    </tr>`).join('')}</tbody>
  </table></div>` : `<div class="card"><p>No orders yet.</p><a class="btn" href="/shop/">Start an order</a></div>`;

$$('[data-order]').forEach((b) => b.addEventListener('click', () => openOrder(visible.find((o) => o.id === b.dataset.order))));
$$('[data-morder]').forEach((b) => b.addEventListener('click', () => openManualOrder(mine.find((r) => r.id === b.dataset.morder))));

function openManualOrder(r) {
  const open = r.invoice_status === 'open' && r.status !== 'cancelled';
  $('#modal').innerHTML = `
    <div class="modal-back" data-close>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle">
        <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start">
          <div><h2 id="mtitle" style="font-size:26px;margin-bottom:4px">Order ${esc(r.ref)}</h2><p class="muted small" style="margin:0">${date(r.order_date + 'T12:00:00')} · ${mPill(r)}</p></div>
          <button class="btn secondary small" data-close>Close</button>
        </div>
        ${open ? `<div class="notice info" style="margin-top:16px">Invoice ${esc(r.invoice_number || '')} for <b>${money(r.client_total)}</b> is ready${r.invoice_due ? `, due ${date(r.invoice_due + 'T12:00:00')}` : ''}. <a class="btn small" style="margin-left:6px" href="${esc(r.invoice_url)}" target="_blank" rel="noopener">Pay invoice</a></div>` : ''}
        ${r.paid_at ? `<div class="notice ok" style="margin-top:16px">Paid ${date(r.paid_at)}. Thank you!</div>` : ''}
        ${r.tracking_number ? `<div class="notice ok" style="margin-top:16px">Shipped. Tracking: ${r.tracking_url ? `<a href="${esc(r.tracking_url)}" target="_blank" rel="noopener">${esc(r.tracking_number)}</a>` : esc(r.tracking_number)}</div>` : ''}
        <div class="cart-item"><div class="ph"></div><div><h3 style="margin:0 0 4px">${esc(r.description || 'Printing')}</h3>${r.quantity ? `<p class="small muted" style="margin:0">${Number(r.quantity).toLocaleString('en-CA')} pieces</p>` : ''}<p class="small muted" style="margin:0">Ordered with our team</p></div><div class="right" style="text-align:right"><b>${money(r.client_price)}</b></div></div>
        <div class="summary" style="margin-top:16px;max-width:360px;margin-left:auto">
          <div class="line"><span>Subtotal</span><span>${money(r.client_price)}</span></div>
          <div class="line"><span>HST ${+r.hst_pct}%</span><span>${money(r.hst)}</span></div>
          <div class="line total"><span>Total</span><span>${money(r.client_total)}</span></div>
        </div>
        ${r.invoice_pdf ? `<p class="small" style="margin-top:16px"><a href="${esc(r.invoice_pdf)}" target="_blank" rel="noopener">Download the invoice PDF</a></p>` : ''}
        <p class="small muted" style="margin-top:8px">Questions about this order? Call <a href="tel:+15483258998">(548) 325-8998</a> or email <a href="mailto:hello@everyprint.ca">hello@everyprint.ca</a>.</p>
      </div>
    </div>`;
  $$('[data-close]').forEach((el) => el.addEventListener('click', (e) => { if (e.target === el) $('#modal').innerHTML = ''; }));
}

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

// Profile: who you are and where we ship. Checkout fills itself in from this.
const INDUSTRIES = ['Real estate', 'Restaurants and cafes', 'Retail and shops', 'Contractors and trades', 'Health and wellness', 'Professional services', 'Churches and non profits', 'Events and weddings', 'Schools and education', 'Automotive', 'Salons and beauty', 'Fitness and sports', 'Personal use', 'Other'];
const TITLES = ['Salesperson', 'Real estate salesperson', 'Sales representative', 'Real estate agent', 'Real estate sales representative', 'REALTOR®', 'REALTOR® salesperson', 'Broker', 'Real estate broker', 'Broker real estate agent', 'REALTOR® broker', 'Broker of record'];
const clean = (v) => (v && !/^(na|n\/a|none|-)$/i.test(String(v).trim()) ? v : '');
let P = { ...profile, brokerage: clean(profile.brokerage) };
function addressLines(x) {
  return [x.address1 && [x.address1, x.address2].filter(Boolean).join(', '), [x.city, x.province, x.postal].filter(Boolean).join(' ')].filter(Boolean);
}
function drawProfile() {
  const lines = addressLines(P);
  const ready = !!(P.full_name && P.phone && P.address1 && P.city && P.province && P.postal);
  $('#tab-profile').innerHTML = `
    <div class="pf-wrap">
      <aside class="card pf-glance">
        <div class="pf-avatar" aria-hidden="true">${esc(((P.full_name || P.email || '?').trim()[0] || '?').toUpperCase())}</div>
        <h3 style="margin:10px 0 2px">${esc(P.full_name || 'Add your name')}</h3>
        <p class="muted small" style="margin:0">${esc([P.brokerage, P.industry].filter(Boolean).join(' · ') || 'Add your business details')}</p>
        <ul class="pf-facts">
          <li><span>Email</span><b>${esc(P.email)}</b></li>
          <li><span>Phone</span><b>${esc(P.phone || 'Not added')}</b></li>
          <li><span>Ships to</span><b>${lines.length ? lines.map(esc).join('<br>') : 'No address yet'}</b></li>
        </ul>
        <div class="notice ${ready ? 'ok' : 'info'}" style="margin:14px 0 0">${ready ? '<b>Fast checkout is on.</b> We fill in your details and address for you.' : 'Add your phone and shipping address and checkout fills itself in next time.'}</div>
      </aside>
      <form class="pf-forms" id="pf" novalidate>
        <section class="card form">
          <h3 style="margin:0">About you</h3>
          <div class="row">
            <div><label for="pf-name">Full name</label><input id="pf-name" type="text" autocomplete="name" value="${esc(P.full_name || '')}" required></div>
            <div><label for="pf-phone">Phone</label><input id="pf-phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="(519) 555 0123" value="${esc(P.phone || '')}"></div>
          </div>
          <div class="row">
            <div><label for="pf-co">Business name <span class="muted">(optional)</span></label><input id="pf-co" type="text" autocomplete="organization" value="${esc(P.brokerage || '')}"></div>
            <div><label for="pf-ind">What kind of business? <span class="muted">(optional)</span></label><select id="pf-ind"><option value="">Choose…</option>${INDUSTRIES.map((i) => `<option ${P.industry === i ? 'selected' : ''}>${esc(i)}</option>`).join('')}</select></div>
          </div>
        </section>
        <section class="card form">
          <h3 style="margin:0">Shipping address</h3>
          <p class="small muted" style="margin:-6px 0 0">Where your orders go. You can still change it on any order at checkout.</p>
          <div><label for="pf-a1">Street address</label><input id="pf-a1" type="text" autocomplete="address-line1" value="${esc(P.address1 || '')}"></div>
          <div class="row">
            <div><label for="pf-a2">Unit or suite <span class="muted">(optional)</span></label><input id="pf-a2" type="text" autocomplete="address-line2" value="${esc(P.address2 || '')}"></div>
            <div><label for="pf-city">City</label><input id="pf-city" type="text" autocomplete="address-level2" value="${esc(P.city || '')}"></div>
          </div>
          <div class="row">
            <div><label for="pf-prov">Province</label><select id="pf-prov" autocomplete="address-level1"><option value="">Choose…</option>${PROVINCES.map(([c, n]) => `<option value="${c}" ${(P.province || 'ON') === c ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
            <div><label for="pf-postal">Postal code</label><input id="pf-postal" type="text" autocomplete="postal-code" maxlength="7" placeholder="A1A 1A1" value="${esc(P.postal || '')}"></div>
          </div>
        </section>
        <section class="card form" id="bk">
          <h3 style="margin:0">Brand kit</h3>
          <p class="small muted" style="margin:-6px 0 0">Saved once, used on your designs and proof checks.</p>
          <div class="bk-files">
            <div class="bk-file"><div class="bk-thumb" id="bk-logo-img">${P.brand_logo_path ? '' : '<span>Logo</span>'}</div><div><b>${P.industry === 'Real estate' ? 'Brokerage logo' : 'Your logo'}</b><p class="small muted" style="margin:2px 0 8px">PNG with a clear background is best.</p><label class="btn secondary small bk-up">Upload<input type="file" id="bk-logo" accept="image/png,image/jpeg,image/svg+xml" hidden></label></div></div>
            <div class="bk-file"><div class="bk-thumb round" id="bk-head-img">${P.headshot_path ? '' : '<span>Photo</span>'}</div><div><b>Headshot</b><p class="small muted" style="margin:2px 0 8px">A clear, recent photo.</p><label class="btn secondary small bk-up">Upload<input type="file" id="bk-head" accept="image/png,image/jpeg" hidden></label></div></div>
          </div>
          <div id="bk-re" ${P.industry === 'Real estate' ? '' : 'hidden'}>
            <p class="small" style="margin:6px 0 10px"><b>For RECO compliant ads.</b> Use your names exactly as registered with RECO. We check every real estate proof against them.</p>
            <div><label for="pf-rb">Brokerage name as registered with RECO</label><input id="pf-rb" type="text" placeholder="e.g. Example Realty Inc., Brokerage" value="${esc(P.reco_brokerage || '')}"></div>
            <div class="row" style="margin-top:12px">
              <div><label for="pf-rn">Your name as registered</label><input id="pf-rn" type="text" value="${esc(P.reco_name || '')}"></div>
              <div><label for="pf-rt">Your title</label><select id="pf-rt"><option value="">Choose…</option>${TITLES.map((t) => `<option ${P.reco_title === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
            </div>
            <div style="margin-top:12px"><label for="pf-team">Team name <span class="muted">(optional)</span></label><input id="pf-team" type="text" value="${esc(P.team_name || '')}"></div>
          </div>
        </section>
        <section class="card form">
          <h3 style="margin:0">Login and emails</h3>
          <p class="small" style="margin:0">You log in with <b>${esc(P.email)}</b>. To change it, email <a href="mailto:hello@everyprint.ca">hello@everyprint.ca</a>.</p>
          <label class="check"><input type="checkbox" id="pf-news" disabled><span>Send me print tips and offers by email, about once a month</span></label>
          <p class="small muted" id="pf-news-msg" style="margin:-6px 0 0" role="status" aria-live="polite">Checking…</p>
          <a class="btn secondary" href="/reset/" style="justify-self:start">Change password</a>
        </section>
        <div id="pf-msg"></div>
        <div class="pf-save"><button class="btn" type="submit">Save my profile</button></div>
      </form>
    </div>`;
  // Print tips: reads and changes the real subscriber list, and saves the moment the box is ticked or unticked
  const news = $('#pf-news'), newsMsg = $('#pf-news-msg');
  const newsSay = (on) => { newsMsg.textContent = on ? 'You are subscribed. Untick the box any time to unsubscribe.' : 'You are not subscribed. Tick the box to get them.'; };
  if (viewAs) {
    db.from('subscribers').select('status').eq('email', String(P.email || '').toLowerCase()).maybeSingle().then(({ data }) => { const on = data?.status === 'subscribed'; news.checked = on; newsMsg.textContent = on ? 'They are subscribed.' : 'They are not subscribed.'; });
  } else apiPost('my-subscription', { action: 'get' }).then((r) => { news.checked = !!r.subscribed; news.disabled = false; newsSay(r.subscribed); })
    .catch(() => { newsMsg.textContent = 'Could not check right now. Refresh to try again.'; });
  news.addEventListener('change', async () => {
    const on = news.checked; news.disabled = true; newsMsg.textContent = 'Saving…';
    try { const r = await apiPost('my-subscription', { action: 'set', on }); news.checked = !!r.subscribed; newsSay(r.subscribed); toast(r.subscribed ? 'Subscribed to print tips' : 'Unsubscribed from print tips'); }
    catch (err) { news.checked = !on; newsMsg.textContent = err.message; }
    news.disabled = false;
  });
  $('#pf-postal').addEventListener('blur', (e) => { const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); e.target.value = v.length === 6 ? v.slice(0, 3) + ' ' + v.slice(3) : e.target.value.toUpperCase(); });
  $('#pf').addEventListener('submit', saveProfile);
  $('#pf-ind').addEventListener('change', () => { $('#bk-re').hidden = $('#pf-ind').value !== 'Real estate'; });
  showThumb('#bk-logo-img', P.brand_logo_path); showThumb('#bk-head-img', P.headshot_path);
  [['#bk-logo', 'brand_logo_path', 'logo'], ['#bk-head', 'headshot_path', 'headshot']].forEach(([id, col, nm]) => $(id).addEventListener('change', async (e) => {
    const file = e.target.files[0]; if (!file) return;
    if (file.size > 10 * 1024 * 1024) return toast('Please use a file under 10 MB.', true);
    const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z]/g, '');
    const path = `${profile.id}/brand/${nm}-${Date.now()}.${ext}`;
    const up = await db.storage.from('artwork').upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) return toast(up.error.message, true);
    const { error } = await db.from('profiles').update({ [col]: path }).eq('id', profile.id);
    if (error) return toast(error.message, true);
    P[col] = path; toast(nm === 'logo' ? 'Logo saved' : 'Headshot saved'); showThumb(id === '#bk-logo' ? '#bk-logo-img' : '#bk-head-img', path);
  }));
}
async function showThumb(sel, path) {
  if (!path || !$(sel)) return;
  const { data } = await db.storage.from('artwork').createSignedUrl(path, 3600);
  if (data?.signedUrl && $(sel)) $(sel).innerHTML = `<img src="${esc(data.signedUrl)}" alt="">`;
}
async function saveProfile(e) {
  if (viewAs) { e.preventDefault(); return; }
  e.preventDefault();
  const g = (id) => $(id).value.trim();
  const postal = g('#pf-postal').toUpperCase();
  if (!g('#pf-name')) { $('#pf-msg').innerHTML = '<div class="notice bad">Please add your name.</div>'; $('#pf-name').focus(); return; }
  if (postal && !/^[A-Z]\d[A-Z][ -]?\d[A-Z]\d$/.test(postal)) { $('#pf-msg').innerHTML = '<div class="notice bad">Please check the postal code (like A1A 1A1).</div>'; $('#pf-postal').focus(); return; }
  $('#pf-msg').innerHTML = '';
  const row = {
    full_name: g('#pf-name'), phone: g('#pf-phone') || null, brokerage: g('#pf-co') || null, industry: $('#pf-ind').value || null,
    address1: g('#pf-a1') || null, address2: g('#pf-a2') || null, city: g('#pf-city') || null, province: $('#pf-prov').value || null,
    postal: postal ? postal.replace(/^(.{3})[ -]?(.{3})$/, '$1 $2') : null,
    reco_brokerage: g('#pf-rb') || null, reco_name: g('#pf-rn') || null, reco_title: $('#pf-rt').value || null, team_name: g('#pf-team') || null,
  };
  const btn = $('#pf button[type=submit]'); btn.disabled = true;
  const { error } = await db.from('profiles').update(row).eq('id', profile.id);
  btn.disabled = false;
  if (error) { toast(error.message, true); return; }
  P = { ...P, ...row };
  me(true); toast('Profile saved'); drawProfile();
  $('#hello').textContent = `Hi ${(P.full_name || '').split(' ')[0] || 'there'}`;
}
// View as: everything on the profile shows, but nothing can be changed or uploaded
function lockProfile() {
  $$('#tab-profile input, #tab-profile select, #tab-profile textarea, #tab-profile button').forEach((el) => { el.disabled = true; });
  $$('#tab-profile label.btn, #tab-profile a.btn').forEach((el) => { el.setAttribute('aria-disabled', 'true'); el.style.pointerEvents = 'none'; el.style.opacity = '.5'; el.tabIndex = -1; });
  const save = $('#tab-profile .pf-save'); if (save) save.innerHTML = '<p class="small muted" style="margin:0">Read only while viewing as this customer.</p>';
}
drawProfile();
if (viewAs) lockProfile();

$$('.tabs button').forEach((b) => b.addEventListener('click', () => {
  $$('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
  ['orders', 'wallet', 'profile'].forEach((t) => $('#tab-' + t).classList.toggle('hidden', t !== b.dataset.tab));
}));
if (qs('tab') === 'profile') $('[data-tab=profile]')?.click();
