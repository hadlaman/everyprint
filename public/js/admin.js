// EveryPrint admin. One page app: Overview, Orders, Customers, Messages, Sales reps, Products, Emails, Settings.
import { sb, requireLogin, money, round2, esc, $, $$, date, optionText, toast, STATUS, apiPost, signOut } from '/js/common.js';

// ---------- Access ----------
const m = await requireLogin();
if (!m) throw new Error('redirecting');
if (!m.profile?.is_admin) {
  $('#gate').innerHTML = `<div class="panel" style="max-width:520px"><h2>This area is for the EveryPrint team</h2><p class="muted">You are signed in as ${esc(m.session.user.email || '')}. If you should have access, ask a super admin to turn it on for you.</p><a class="btn" href="/">Back to the website</a></div>`;
  throw new Error('not admin');
}
const db = await sb();
const ME = m.profile;

// ---------- Icons ----------
const I = {
  dash: '<path d="M3 13h7V3H3zm11 8h7V11h-7zM3 21h7v-5H3zm11-18v5h7V3z"/>',
  orders: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  customers: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 010 8M22 21c0-3-2-5-4-5.6"/>',
  messages: '<path d="M21 12a8 8 0 01-11.6 7.1L3 21l1.9-6.4A8 8 0 1121 12z"/>',
  reps: '<path d="M8 12l3 3 6-6"/><path d="M3 12a9 9 0 1018 0 9 9 0 00-18 0z"/>',
  products: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L3 13V3h10l7.6 7.6a2 2 0 010 2.8z"/><circle cx="8" cy="8" r="1.5"/>',
  emails: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  subs: '<path d="M4 4h16v12H5.2L4 17.2z"/><path d="M8 9h8M8 12h5"/>',
  split: '<path d="M21 12A9 9 0 1112 3v9z"/><path d="M15.5 3.7A9 9 0 0120.3 8.5H15.5z"/>',
  payouts: '<rect x="2" y="6" width="20" height="13" rx="2"/><path d="M2 10h20M6 15h4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
};
const icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
const NAV = [['dash', 'Overview'], ['orders', 'Orders'], ['customers', 'Customers'], ['messages', 'Messages'], ['subs', 'Subscribers'], ['split', 'Profit split'], ['payouts', 'Payouts'], null, ['reps', 'Sales reps'], ['products', 'Products'], ['emails', 'Emails'], ['settings', 'Settings']];

// ---------- Helpers ----------
const S = { subs: [], camps: [], settings: null, tiers: [], products: [], people: [], orders: [], messages: [], manual: [], payouts: [], balance: {}, costs: {}, comm: [] };
const LIVE = ['paid', 'sent_to_sinalite', 'shipped'];
const sales = (o) => Number(o.subtotal) - Number(o.credit_used);
const orderCost = (o) => o.order_items.reduce((t, i) => t + (S.costs[i.id] || 0), 0);
const ago = (d) => {
  if (!d) return '';
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)}m ago`; if (s < 86400) return `${Math.floor(s / 3600)}h ago`; if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return date(d);
};
const when = (d) => (d ? new Date(d).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
const initials = (s) => String(s || '?').trim().split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
const COLORS = ['#1446F5', '#E6007E', '#0E7A4F', '#7A3FF2', '#C2410C', '#0B1220', '#0E7490'];
const tint = (s) => COLORS[[...String(s || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const avatar = (name, email) => `<span class="avatar" style="background:${tint(email || name)}" aria-hidden="true">${esc(initials(name || email))}</span>`;
const pill = (txt, cls = '') => `<span class="pill ${cls}">${esc(txt)}</span>`;
const statusPill = (s) => pill(STATUS[s]?.[0] || s, STATUS[s]?.[1] || '');
const personName = (p) => p?.full_name || p?.email || 'Unknown';
const custOf = (o) => S.people.find((p) => p.id === o.agent_id);
const isGuestOrder = (o) => !custOf(o)?.email;
const FORMS = { contact: ['Contact', ''], business: ['Business pricing', 'ok'], wizard: ['Quote request', 'warn'], chat: ['Chat', ''], tips: ['Newsletter', ''] };
function csv(name, rows) {
  const out = rows.map((r) => r.map((c) => { const v = String(c ?? ''); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([out], { type: 'text/csv' }));
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const empty = (title, text = '') => `<div class="empty"><b>${title}</b>${text}</div>`;
function debounce(fn, ms = 200) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

// Pricing math (mirror of the database function)
function roundPrice(raw) {
  const r = S.settings.price_rounding;
  if (r === 'dollar') return Math.ceil(raw);
  if (r === '99') return Math.max(Math.ceil(raw) - 0.01, round2(raw));
  return round2(raw);
}
function priceFor(cost, productMarkup, { discount = 0, special = null } = {}) {
  cost = Number(cost) || 0;
  const markup = productMarkup === '' || productMarkup == null ? Number(S.settings.default_markup_pct) : Number(productMarkup);
  const floor = cost * (1 + Number(S.settings.min_markup_pct || 0) / 100);
  const raw = special != null ? cost * (1 + special / 100) : cost * (1 + markup / 100) * (1 - discount / 100);
  return roundPrice(Math.max(raw, floor));
}

// ---------- Data ----------
async function load() {
  const [st, tiers, products, people, orders, ledger, costs, comm, msgs, manual, payouts, subs, camps] = await Promise.all([
    db.from('settings').select('*').eq('id', 1).single(),
    db.from('pricing_tiers').select('*').order('discount_pct'),
    db.from('products').select('*, product_variants(*)').eq('product_variants.is_custom', false).order('sort').order('name'),
    db.from('profiles').select('*').order('created_at', { ascending: false }),
    db.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(2000),
    db.from('credit_ledger').select('agent_id, amount'),
    db.from('order_item_costs').select('*'),
    db.from('rep_commissions').select('*').order('created_at', { ascending: false }),
    db.from('messages').select('*').order('created_at', { ascending: false }).limit(2000),
    db.from('manual_orders').select('*').order('order_date', { ascending: false }).order('created_at', { ascending: false }).limit(5000),
    db.from('partner_payouts').select('*').order('paid_on', { ascending: false }).order('created_at', { ascending: false }).limit(5000),
    db.from('subscribers').select('*').order('created_at', { ascending: false }).limit(20000),
    db.from('subscriber_campaigns').select('*').order('created_at', { ascending: false }).limit(50),
  ]);
  for (const r of [st, tiers, products, people, orders, ledger, costs]) if (r.error) throw r.error;
  S.settings = st.data; S.tiers = tiers.data; S.products = products.data; S.people = people.data || []; S.orders = orders.data;
  S.comm = comm.error ? [] : comm.data; S.messages = msgs.error ? [] : msgs.data; S.manual = manual.error ? [] : manual.data; S.payouts = payouts.error ? [] : payouts.data;
  S.subs = subs.error ? [] : subs.data; S.camps = camps.error ? [] : camps.data;
  S.balance = {};
  ledger.data.forEach((l) => (S.balance[l.agent_id] = round2((S.balance[l.agent_id] || 0) + Number(l.amount))));
  S.costs = Object.fromEntries(costs.data.map((c) => [c.order_item_id, Number(c.cost)]));
}
const customers = () => S.people.filter((p) => p.email); // guest checkout sessions have no email
const newMessages = () => S.messages.filter((x) => !x.handled_at && x.form !== 'tips');

// ---------- Shell ----------
let current = 'dash';
function drawNav() {
  const badge = { orders: S.orders.filter((o) => o.status === 'paid').length + S.manual.filter((r) => r.status === 'ordered').length, messages: newMessages().length };
  $('#nav').innerHTML = NAV.map((n) => n ? `<button type="button" data-tab="${n[0]}" class="${current === n[0] ? 'active' : ''}" ${current === n[0] ? 'aria-current="page"' : ''}>${icon(n[0])}<span>${n[1]}</span>${badge[n[0]] ? `<span class="badge">${badge[n[0]]}</span>` : ''}</button>` : '<div class="sep"></div>').join('');
  $$('#nav [data-tab]').forEach((b) => b.addEventListener('click', () => { go(b.dataset.tab); menu(false); }));
}
function menu(open) {
  $('#side').classList.toggle('open', open); $('#scrim').classList.toggle('open', open);
  $('#burger').setAttribute('aria-expanded', String(open));
}
$('#burger').addEventListener('click', () => menu(!$('#side').classList.contains('open')));
$('#scrim').addEventListener('click', () => menu(false));
$('#signout').addEventListener('click', async () => { await signOut(); location.href = '/login/'; });
$('#me').innerHTML = `<i>${esc(initials(ME.full_name || ME.email))}</i><div>${esc(ME.full_name || 'Team member')}<small>${ME.is_super_admin ? 'Super admin' : 'Admin'}</small></div>`;

const VIEWS = { dash: ['Overview', drawDash], orders: ['Orders', drawOrders], customers: ['Customers', drawCustomers], messages: ['Messages', drawMessages], subs: ['Subscribers', drawSubs], split: ['Profit split', drawSplit], payouts: ['Payouts', drawPayouts], reps: ['Sales reps', drawReps], products: ['Products', drawProducts], emails: ['Emails', drawEmails], settings: ['Settings', drawSettings] };
function go(tab, { push = true } = {}) {
  if (!VIEWS[tab]) tab = 'dash';
  current = tab;
  if (push && location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
  $('#title').textContent = VIEWS[tab][0];
  document.title = `${VIEWS[tab][0]} | EveryPrint admin`;
  drawNav();
  VIEWS[tab][1]();
  window.scrollTo(0, 0);
}
async function refresh() {
  const b = $('#reload'); b.classList.add('spin');
  try { await load(); VIEWS[current][1](); drawNav(); } catch (e) { toast(e.message, true); }
  b.classList.remove('spin');
}
$('#reload').addEventListener('click', refresh);
const V = () => $('#view');

// ---------- Modal ----------
function openModal(html, wide = false) {
  $('#modal').innerHTML = `<div class="modal-back"><div class="modal" role="dialog" aria-modal="true" style="max-width:${wide ? '1100px' : '720px'}">${html}</div></div>`;
  $('.modal-back').addEventListener('mousedown', (e) => { if (e.target.classList.contains('modal-back')) closeModal(); });
  $$('#modal [data-x]').forEach((b) => b.addEventListener('click', closeModal));
  document.body.style.overflow = 'hidden';
  setTimeout(() => $('#modal [data-x]')?.focus(), 30);
}
function closeModal() { $('#modal').innerHTML = ''; document.body.style.overflow = ''; }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#modal').innerHTML) closeModal(); });
const head = (title, sub = '', extra = '') => `<div class="drawer-h"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><div class="actions">${extra}<button class="btn quiet small" data-x type="button">Close</button></div></div>`;

// ---------- Global search ----------
const gs = $('#gsearch'), gr = $('#gresults');
gs.addEventListener('input', debounce(() => {
  const q = gs.value.trim().toLowerCase();
  if (q.length < 2) { gr.hidden = true; return; }
  const os = S.orders.filter((o) => `#${o.order_number} ${o.order_number} ${o.ship_name} ${o.email} ${o.ship_company} ${personName(custOf(o))}`.toLowerCase().includes(q)).slice(0, 6);
  const cs = customers().filter((p) => `${p.full_name} ${p.email} ${p.brokerage} ${p.phone}`.toLowerCase().includes(q)).slice(0, 6);
  const mos = S.manual.filter((r) => `${r.ref} ${r.customer_name} ${r.company} ${r.email} ${r.phone}`.toLowerCase().includes(q)).slice(0, 5);
  const ms = S.messages.filter((x) => `${x.name} ${x.email} ${x.company} ${x.message}`.toLowerCase().includes(q)).slice(0, 5);
  const grp = (t, items) => items ? `<div class="grp">${t}</div>${items}` : '';
  gr.innerHTML = (grp('Orders', os.map((o) => `<button type="button" data-o="${o.id}"><b>#${o.order_number}</b> · ${esc(o.ship_name || '')}<small>${STATUS[o.status]?.[0] || o.status} · ${money(o.total)} · ${date(o.created_at)}</small></button>`).join('')) +
    grp('Manual orders', mos.map((r) => `<button type="button" data-mo="${r.id}"><b>${esc(r.ref)}</b> · ${esc(r.customer_name)}<small>${esc(MANUAL_ST[r.status]?.[0] || r.status)} · ${money(r.client_total)} · ${date(r.order_date + 'T12:00:00')}</small></button>`).join('')) +
    grp('Customers', cs.map((p) => `<button type="button" data-c="${p.id}"><b>${esc(personName(p))}</b><small>${esc(p.email)}${p.brokerage ? ' · ' + esc(p.brokerage) : ''}</small></button>`).join('')) +
    grp('Messages', ms.map((x) => `<button type="button" data-m="${x.id}"><b>${esc(x.name || x.email)}</b><small>${esc(FORMS[x.form]?.[0] || x.form)} · ${esc((x.message || '').slice(0, 60))}</small></button>`).join(''))) || '<div class="empty" style="padding:18px">Nothing matches that.</div>';
  gr.hidden = false;
  $$('[data-o]', gr).forEach((b) => b.addEventListener('click', () => { gr.hidden = true; gs.value = ''; openOrder(b.dataset.o); }));
  $$('[data-c]', gr).forEach((b) => b.addEventListener('click', () => { gr.hidden = true; gs.value = ''; openCustomer(b.dataset.c); }));
  $$('[data-mo]', gr).forEach((b) => b.addEventListener('click', () => { gr.hidden = true; gs.value = ''; openManual(b.dataset.mo); }));
  $$('[data-m]', gr).forEach((b) => b.addEventListener('click', () => { gr.hidden = true; gs.value = ''; openMessage(b.dataset.m); }));
}, 150));
document.addEventListener('click', (e) => { if (!e.target.closest('.adm-search')) gr.hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); gs.focus(); } });

// ---------- Overview ----------
function drawDash() {
  const now = new Date();
  const mStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const pStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const pSame = new Date(now.getFullYear(), now.getMonth() - 1, Math.min(now.getDate(), 28), 23, 59);
  const live = S.orders.filter((o) => LIVE.includes(o.status));
  const at = (o) => new Date(o.paid_at || o.created_at);
  const month = live.filter((o) => at(o) >= mStart);
  const prev = live.filter((o) => at(o) >= pStart && at(o) <= pSame);
  const mSales = month.reduce((s, o) => s + sales(o), 0), pSales = prev.reduce((s, o) => s + sales(o), 0);
  const delta = pSales > 0 ? Math.round(((mSales - pSales) / pSales) * 100) : null;
  const mt = totals(ledger().filter((r) => r.ym === ymOf(now)));
  const toSend = S.orders.filter((o) => o.status === 'paid');
  const mToSend = S.manual.filter((r) => r.status === 'ordered');
  const msgs = newMessages();
  const stuck = S.orders.filter((o) => o.status === 'sent_to_sinalite' && Date.now() - new Date(o.sent_at || o.paid_at || o.created_at) > 6 * 864e5);
  const abandoned = S.orders.filter((o) => o.status === 'pending_payment' && Date.now() - new Date(o.created_at) < 7 * 864e5);
  const newCust = customers().filter((p) => Date.now() - new Date(p.created_at) < 30 * 864e5);

  // last 30 days
  const days = [...Array(30)].map((_, i) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (29 - i)); return { d, v: 0, n: 0 }; });
  live.forEach((o) => { const t = at(o); t.setHours(0, 0, 0, 0); const k = days.find((x) => +x.d === +t); if (k) { k.v += sales(o); k.n++; } });
  const max = Math.max(50, ...days.map((x) => x.v));
  const W = 600, H = 170, bw = W / 30;
  const bars = days.map((x, i) => { const h = Math.max(x.v ? 3 : 1, (x.v / max) * (H - 30)); return `<rect class="cbar${i === 29 ? ' today' : ''}" x="${i * bw + 3}" y="${H - 18 - h}" width="${bw - 6}" height="${h}" rx="3"><title>${x.d.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}: ${money(x.v)} from ${x.n} order${x.n === 1 ? '' : 's'}</title></rect>`; }).join('');
  const labels = [0, 7, 14, 21, 29].map((i) => `<text x="${i === 0 ? 2 : i === 29 ? W - 2 : i * bw + bw / 2}" y="${H - 2}" text-anchor="${i === 0 ? 'start' : i === 29 ? 'end' : 'middle'}">${days[i].d.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}</text>`).join('');
  const thirty = days.reduce((s, x) => s + x.v, 0), thirtyN = days.reduce((s, x) => s + x.n, 0);

  const todo = [
    toSend.length && `<button type="button" data-go="orders" data-f="paid"><span class="n m">${toSend.length}</span><span>Paid order${toSend.length === 1 ? '' : 's'} to check and send to SinaLite<small>Oldest ${ago(toSend[toSend.length - 1].paid_at || toSend[toSend.length - 1].created_at)}</small></span><span class="go">›</span></button>`,
    mToSend.length && `<button type="button" data-go="orders" data-f="paid"><span class="n m">${mToSend.length}</span><span>Manual order${mToSend.length === 1 ? '' : 's'} to place on SinaLite<small>Oldest from ${date(mToSend[mToSend.length - 1].order_date + 'T12:00:00')}</small></span><span class="go">›</span></button>`,
    msgs.length && `<button type="button" data-go="messages"><span class="n m">${msgs.length}</span><span>New message${msgs.length === 1 ? '' : 's'} to answer<small>Latest from ${esc(msgs[0].name || msgs[0].email)}, ${ago(msgs[0].created_at)}</small></span><span class="go">›</span></button>`,
    stuck.length && `<button type="button" data-go="orders" data-f="sent_to_sinalite"><span class="n">${stuck.length}</span><span>In production for 6+ days with no tracking<small>Worth a check with SinaLite</small></span><span class="go">›</span></button>`,
    abandoned.length && `<button type="button" data-go="orders" data-f="pending_payment"><span class="n">${abandoned.length}</span><span>Checkout${abandoned.length === 1 ? '' : 's'} started but not paid this week<small>A friendly follow up can win these back</small></span><span class="go">›</span></button>`,
  ].filter(Boolean);

  const recent = S.orders.filter((o) => o.status !== 'pending_payment').slice(0, 6);
  const feed = [
    ...newCust.slice(0, 6).map((p) => ({ t: p.created_at, html: `${avatar(p.full_name, p.email)}<div><b>${esc(personName(p))}</b> created an account<small>${esc(p.email)}</small></div>`, click: `data-c="${p.id}"` })),
    ...S.messages.slice(0, 6).map((x) => ({ t: x.created_at, html: `${avatar(x.name, x.email)}<div><b>${esc(x.name || x.email)}</b> ${({ tips: 'joined the newsletter', wizard: 'sent a quote request', business: 'asked for business pricing', chat: 'sent a message from the chat' })[x.form] || 'sent a message'}<small>${esc((x.message || x.email || '').slice(0, 70))}</small></div>`, click: `data-m="${x.id}"` })),
  ].sort((a, b) => new Date(b.t) - new Date(a.t)).slice(0, 7);

  V().innerHTML = `
    <div class="kpis">
      <div class="kpi"><span class="l"><i class="dot"></i>Sales this month</span><span class="v">${money(mSales)}</span><span class="s">${delta == null ? `${month.length} order${month.length === 1 ? '' : 's'} · before tax and shipping` : `<span class="${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}%</span> vs same days last month`}</span></div>
      <button type="button" class="kpi" data-go="split"><span class="l"><i class="dot g"></i>Net profit this month</span><span class="v" style="color:var(--ok)">${money(mt.net)}</span><span class="s">${mt.n} order${mt.n === 1 ? '' : 's'}, website and manual · see the split</span></button>
      <button type="button" class="kpi ${toSend.length + mToSend.length ? 'alert' : ''}" data-go="orders" data-f="paid"><span class="l"><i class="dot m"></i>Orders to send</span><span class="v">${toSend.length + mToSend.length}</span><span class="s">${toSend.length + mToSend.length ? `${toSend.length ? 'Paid and waiting for you' : ''}${toSend.length && mToSend.length ? ', plus ' : ''}${mToSend.length ? `${mToSend.length} manual` : ''}` : 'All caught up'}</span></button>
      <button type="button" class="kpi ${msgs.length ? 'alert' : ''}" data-go="messages"><span class="l"><i class="dot m"></i>New messages</span><span class="v">${msgs.length}</span><span class="s">${msgs.length ? 'Quotes, chats and contact forms' : 'Inbox zero'}</span></button>
    </div>
    <div class="cols-3-1">
      <section class="panel"><div class="panel-h"><div><h2>Last 30 days</h2><p>${money(thirty)} from ${thirtyN} paid order${thirtyN === 1 ? '' : 's'}</p></div><button class="btn quiet small" data-go="orders" data-f="all" type="button">All orders</button></div>
        <svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Daily sales for the last 30 days"><line x1="0" x2="${W}" y1="${H - 18}" y2="${H - 18}"/>${bars}${labels}</svg>
      </section>
      <section class="panel"><div class="panel-h"><h2>Needs your attention</h2></div>
        ${todo.length ? `<div class="todo">${todo.join('')}</div>` : empty('You are all caught up', '<br>New orders and messages will show up here.')}
      </section>
    </div>
    <div class="cols-2">
      <section class="panel"><div class="panel-h"><h2>Recent orders</h2><button class="btn quiet small" type="button" data-go="orders" data-f="all">View all</button></div>
        ${recent.length ? `<div class="feed">${recent.map((o) => `<div class="frow" role="button" tabindex="0" data-o="${o.id}">${avatar(o.ship_name, o.email)}<div><b>#${o.order_number} · ${esc(o.ship_name || o.email || '')}</b><small>${statusPill(o.status)} ${money(o.total)}</small></div><span class="ago">${ago(o.created_at)}</span></div>`).join('')}</div>` : empty('No orders yet', '<br>Your first order will show up here the moment it is paid.')}
      </section>
      <section class="panel"><div class="panel-h"><h2>Latest activity</h2><span class="count">${customers().length} accounts · ${S.messages.filter((x) => x.form === 'tips').length} on the newsletter</span></div>
        ${feed.length ? `<div class="feed">${feed.map((f) => `<div class="frow" role="button" tabindex="0" ${f.click}>${f.html}<span class="ago">${ago(f.t)}</span></div>`).join('')}</div>` : empty('Nothing yet')}
      </section>
    </div>
    <section class="panel"><div class="panel-h"><h2>Quick links</h2></div>
      <div class="quick">
        <a href="https://dashboard.stripe.com/payments" target="_blank" rel="noopener">💳<span>Stripe<small>Payments, refunds and payouts</small></span></a>
        <a href="https://sinalite.com/en_ca/customer/account/" target="_blank" rel="noopener">🖨️<span>SinaLite<small>Place and track print orders</small></span></a>
        <a href="https://resend.com/emails" target="_blank" rel="noopener">✉️<span>Resend<small>Every email the site has sent</small></span></a>
        <a href="https://search.google.com/search-console?resource_id=sc-domain:everyprint.ca" target="_blank" rel="noopener">📈<span>Search Console<small>How people find everyprint.ca</small></span></a>
      </div>
    </section>`;
  bindGo(V());
}
function bindGo(root) {
  $$('.frow', root).forEach((r) => r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r.click(); } }));
  $$('[data-go]', root).forEach((b) => b.addEventListener('click', () => { if (b.dataset.f) orderFilter = b.dataset.f; go(b.dataset.go); }));
  $$('[data-o]', root).forEach((b) => b.addEventListener('click', () => openOrder(b.dataset.o)));
  $$('[data-c]', root).forEach((b) => b.addEventListener('click', () => openCustomer(b.dataset.c)));
  $$('[data-m]', root).forEach((b) => b.addEventListener('click', () => openMessage(b.dataset.m)));
  $$('[data-mo]', root).forEach((b) => { b.addEventListener('click', () => openManual(b.dataset.mo)); b.addEventListener('keydown', (e) => { if (e.key === 'Enter') openManual(b.dataset.mo); }); });
}

// ---------- Orders ----------
let orderFilter = 'paid', orderQ = '';
// Manual orders sit in the same status tabs as website orders
const MGROUP = { ordered: 'paid', in_production: 'sent_to_sinalite', shipped: 'shipped', delivered: 'shipped', paid: 'shipped', cancelled: 'cancelled', quote: 'quote' };
const manualEmail = (r) => r.email || S.people.find((p) => p.id === r.agent_id)?.email || '';
function orderRows(list) {
  return `<div class="tw"><table class="t cards"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Status</th><th class="num">Total</th></tr></thead><tbody>
    ${list.map((x) => x.kind === 'manual' ? manualRow(x.r) : webRow(x.o ?? x)).join('')}</tbody></table></div>`;
}
const webRow = (o) => `<tr class="click" data-o="${o.id}" tabindex="0">
      <td class="lead"><b>#${o.order_number}</b><span class="sub">${o.order_items.length} item${o.order_items.length === 1 ? '' : 's'}${o.order_items[0] ? ' · ' + esc(o.order_items[0].product_name) : ''}</span></td>
      <td data-l="Customer"><span><b>${esc(o.ship_name || personName(custOf(o)))}</b>${isGuestOrder(o) ? ' ' + pill('Guest') : ''}${o.via ? ' ' + pill(o.via, 'ok') : ''}<span class="sub">${esc(o.ship_company || o.email || '')}</span></span></td>
      <td data-l="Placed">${date(o.created_at)}</td>
      <td data-l="Status">${statusPill(o.status)}</td>
      <td data-l="Total" class="num"><b>${money(o.total)}</b></td>
    </tr>`;
const manualRow = (r) => `<tr class="click" data-mo="${r.id}" tabindex="0">
      <td class="lead"><b>${esc(r.ref)}</b> ${pill('Manual', 'ok')}<span class="sub">${esc(r.description || '')}${r.quantity ? ' · ' + r.quantity : ''}</span></td>
      <td data-l="Customer"><span><b>${esc(r.customer_name)}</b><span class="sub">${esc(r.company || r.email || r.phone || '')}</span></span></td>
      <td data-l="Date">${date(r.order_date + 'T12:00:00')}</td>
      <td data-l="Status"><span class="qs-wrap"><select class="qs" data-qs="${r.id}" aria-label="Status of ${esc(r.ref)}">${Object.entries(MANUAL_ST).map(([k, [l]]) => `<option value="${k}" ${r.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select>${r.invoice_status === 'paid' && r.status !== 'paid' ? pill('Paid', 'ok') : r.invoice_status === 'open' ? pill('Invoiced', 'warn') : ''}</span>${r.tracking_number ? `<span class="sub mono">${esc(r.tracking_number)}</span>` : ''}</td>
      <td data-l="Total" class="num"><b>${money(r.client_total)}</b></td>
    </tr>`;
const manualRows = (list) => orderRows(list.map((r) => ({ kind: 'manual', r })));

// Quick status change from the Orders list, with tracking and the customer email in one step
function openQuickStatus(r, st) {
  const EVQ = { ordered: 'received', in_production: 'production', shipped: 'shipped', cancelled: 'cancelled' };
  const ev = EVQ[st], to = manualEmail(r), name = (r.customer_name || 'the customer').split(' ')[0];
  const say = { received: `Email ${esc(name)} a copy of the order`, production: `Email ${esc(name)} that it is in production`, shipped: `Email ${esc(name)} that it shipped, with tracking`, cancelled: `Email ${esc(name)} that it was cancelled` }[ev];
  openModal(`${head(`Move ${esc(r.ref)} to ${esc(MANUAL_ST[st]?.[0] || st)}`, `${esc(r.customer_name)}${r.company ? ' · ' + esc(r.company) : ''} · ${money(r.client_total)}`)}
    <div class="form">
      ${st === 'shipped' ? `<div class="row"><div><label for="qs-track">Tracking number</label><input id="qs-track" type="text" value="${esc(r.tracking_number || '')}" placeholder="Paste it from the SinaLite email"></div><div><label for="qs-turl">Tracking link (optional)</label><input id="qs-turl" type="url" value="${esc(r.tracking_url || '')}" placeholder="https://"></div></div>` : ''}
      ${st === 'quote' || st === 'cancelled' ? '<p class="small muted" style="margin:0">Quotes and cancelled orders are not counted in profit, and any rep commission comes off.</p>' : ''}
      ${ev ? `<label class="check"><input type="checkbox" id="qs-mail" ${to ? 'checked' : 'disabled'}> <span>${say} <span class="muted">(${to ? esc(to) : 'no email on this order'})</span></span></label>` : ''}
      <div class="actions"><button class="btn" id="qs-save" type="button">Save</button><button class="btn quiet" id="qs-cancel" type="button">Cancel</button></div>
    </div>`);
  $('#qs-cancel').addEventListener('click', () => { closeModal(); drawOrders(); });
  $('#qs-save').addEventListener('click', async (e) => {
    const row = { status: st };
    if (st === 'shipped') { row.tracking_number = $('#qs-track').value.trim() || null; row.tracking_url = $('#qs-turl').value.trim() || null; if (!r.shipped_at) row.shipped_at = new Date().toISOString(); }
    e.target.disabled = true;
    const { error } = await db.from('manual_orders').update(row).eq('id', r.id);
    if (error) { e.target.disabled = false; return toast(error.message, true); }
    let mailed = null;
    if (ev && $('#qs-mail')?.checked) { try { mailed = (await apiPost('notify-manual', { id: r.id, event: ev })).ok; } catch { mailed = false; } }
    toast(`${r.ref} is now ${MANUAL_ST[st]?.[0] || st}.${mailed ? ' The customer was emailed.' : mailed === false ? ' The email could not be sent.' : ''}`, mailed === false);
    closeModal(); await refresh();
  });
}
function drawOrders() {
  const quotes = S.manual.filter((r) => r.status === 'quote').length;
  const F = [['paid', 'To send'], ['sent_to_sinalite', 'In production'], ['shipped', 'Shipped'], ...(quotes || orderFilter === 'quote' ? [['quote', 'Quotes']] : []), ['pending_payment', 'Unpaid'], ['cancelled', 'Cancelled'], ['manual', 'Manual only'], ['all', 'All']];
  const q = orderQ.toLowerCase();
  const mlist = S.manual.filter((r) => !q || `${r.ref} ${r.customer_name} ${r.company} ${r.email} ${r.phone} ${r.description} ${r.referred_by} ${r.tracking_number || ''}`.toLowerCase().includes(q));
  const list = S.orders.filter((o) => (orderFilter === 'all' || o.status === orderFilter) &&
    (!q || `#${o.order_number} ${o.ship_name} ${o.ship_company} ${o.email} ${personName(custOf(o))} ${o.ship_city} ${o.sinalite_order_ref || ''} ${o.tracking_number || ''} ${o.via || ''}`.toLowerCase().includes(q)));
  const mIn = (k) => k === 'all' || k === 'manual' ? S.manual : S.manual.filter((r) => MGROUP[r.status] === k);
  const count = (k) => (k === 'manual' ? 0 : k === 'all' ? S.orders.length : S.orders.filter((o) => o.status === k).length) + mIn(k).length;
  // One list, newest first, website and manual together
  const mixed = orderFilter === 'manual' ? [] : [...list.map((o) => ({ kind: 'web', o, d: o.created_at })), ...mlist.filter((r) => mIn(orderFilter).includes(r)).map((r) => ({ kind: 'manual', r, d: r.order_date + 'T12:00:00' }))].sort((a, b) => new Date(b.d) - new Date(a.d));
  V().innerHTML = `
    <section class="panel">
      <div class="toolbar" style="margin-bottom:14px">
        <div class="chips">${F.map(([k, l]) => `<button type="button" data-f="${k}" class="${orderFilter === k ? 'active' : ''}">${l}<span>${count(k)}</span></button>`).join('')}</div>
        <div class="grow"><input type="search" id="oq" placeholder="Order #, name, email, city or tracking" value="${esc(orderQ)}" aria-label="Search orders"></div>
        <button class="btn quiet small" id="oexp" type="button">Export CSV</button>
        <button class="btn small" id="onew" type="button">New manual order</button>
      </div>
      ${orderFilter === 'paid' && mixed.length ? '<p class="small muted" style="margin:0 0 12px">Ready to place on SinaLite. Website orders are paid: check the files, place them, then mark them sent. For manual orders, change the status right in the list. The customer can be emailed at each step.</p>' : ''}
      ${orderFilter === 'manual' ? (mlist.length ? manualRows(mlist) : empty('No manual orders yet', '<br>Use "New manual order" for orders taken by phone, email or in person, and for past orders you want on the books.')) : mixed.length ? orderRows(mixed) : empty(orderFilter === 'paid' ? 'Nothing to send right now' : 'No orders here', orderFilter === 'paid' ? '<br>New paid orders show up here and in your inbox.' : '')}
    </section>`;
  $$('.chips [data-f]', V()).forEach((b) => b.addEventListener('click', () => { orderFilter = b.dataset.f; drawOrders(); }));
  const inp = $('#oq');
  inp.addEventListener('input', debounce(() => { orderQ = inp.value; drawOrders(); const n = $('#oq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250));
  $('#onew').addEventListener('click', () => openManual(null));
  bindGo(V());
  if (orderFilter === 'manual') { $('#oexp').addEventListener('click', () => csv('everyprint-manual-orders', [['Order', 'Date', 'Status', 'Customer', 'Company', 'Email', 'Phone', 'What', 'Qty', 'Referred by', 'SinaLite cost', 'Other costs', 'Client price', 'HST', 'Invoice total', 'Cashback', 'Sales rep', 'Rep commission', 'How they pay', 'Stripe fees', 'Net profit', 'Notes'],
    ...mlist.map((r) => [r.ref, r.order_date, MANUAL_ST[r.status]?.[0] || r.status, r.customer_name, r.company, r.email, r.phone, r.description, r.quantity, r.referred_by, r.sinalite_cost, r.other_cost, r.client_price, r.hst, r.client_total, r.cashback_amount, r.rep_id ? repName(r.rep_id) : '', r.rep_commission || 0, r.pay_method === 'offline' ? 'e-Transfer, cheque or cash' : 'Card (Stripe)', r.stripe_fee || 0, r.net_profit, r.notes])])); return; }
  $('#oexp').addEventListener('click', () => csv('everyprint-orders', [['Order', 'Date', 'Status', 'Customer', 'Email', 'Company', 'City', 'Province', 'Products', 'Credit used', 'Shipping', 'Tax', 'Total', 'Print cost', 'SinaLite ref', 'Tracking', 'Came from'],
    ...list.map((o) => [o.order_number, o.created_at?.slice(0, 10), STATUS[o.status]?.[0] || o.status, o.ship_name, o.email, o.ship_company, o.ship_city, o.ship_province, o.subtotal, o.credit_used, o.shipping, o.tax, o.total, round2(orderCost(o)), o.sinalite_order_ref, o.tracking_number, o.via || 'EveryPrint website'])]));
  $$('tr[data-o]', V()).forEach((r) => { r.addEventListener('click', () => openOrder(r.dataset.o)); r.addEventListener('keydown', (e) => { if (e.key === 'Enter') openOrder(r.dataset.o); }); });
  $$('select[data-qs]', V()).forEach((sel) => {
    ['click', 'keydown'].forEach((t) => sel.addEventListener(t, (e) => e.stopPropagation()));
    sel.addEventListener('change', () => { const r = S.manual.find((x) => x.id === sel.dataset.qs); if (r && sel.value !== r.status) openQuickStatus(r, sel.value); });
  });
}

async function openOrder(id) {
  const o = S.orders.find((x) => x.id === id);
  if (!o) return toast('That order could not be found.', true);
  const c = custOf(o);
  openModal(`${head(`Order #${o.order_number}`, 'Loading files…')}<div class="adm-loading"><span></span>Loading</div>`, true);
  const files = o.order_items.flatMap((i) => i.files || []);
  const paths = [...new Set(files.flatMap((f) => [f.path, f.proof_path]).filter(Boolean))];
  const signed = {};
  if (paths.length) { const { data } = await db.storage.from('artwork').createSignedUrls(paths, 3600); (data || []).forEach((d) => (signed[d.path] = d.signedUrl)); }
  const cost = orderCost(o);
  const shipTo = [o.ship_name, o.ship_company, o.ship_address1, o.ship_address2, `${o.ship_city}, ${o.ship_province} ${o.ship_postal}`, o.ship_phone].filter(Boolean).join('\n');
  const lvl = { ok: ['✓', 'var(--ok)'], warn: ['!', 'var(--warn)'], bad: ['✕', 'var(--bad)'] };
  const step = (label, at, on, x = false) => `<div class="${on ? 'on' : ''} ${x ? 'x' : ''}">${label}<small>${at ? when(at) : ''}</small></div>`;
  const cancelled = o.status === 'cancelled';
  const cb = Number(o.cashback_earned) || round2(sales(o) * S.settings.cashback_pct / 100);

  openModal(`
    ${head(`Order #${o.order_number}`, `${when(o.created_at)} · ${statusPill(o.status)}`, `<button class="btn quiet small" type="button" id="o-print">Print</button>`)}
    <div class="steps">${step('Placed', o.created_at, true)}${step('Paid', o.paid_at, !!o.paid_at || LIVE.includes(o.status))}${step('In production', o.sent_at, ['sent_to_sinalite', 'shipped'].includes(o.status))}${cancelled ? step('Cancelled', o.cancelled_at, true, true) : step('Shipped', o.shipped_at, o.status === 'shipped')}</div>
    <div class="cols-3-1" style="gap:20px">
      <div style="display:grid;gap:14px;align-content:start;min-width:0">
        ${o.notes ? `<div class="notice info" style="white-space:pre-line"><b>Customer note:</b> ${esc(o.notes)}</div>` : ''}
        ${o.order_items.map((i) => `
          <div class="item">
            <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
              <div><h3>${esc(i.product_name)} · ${Number(i.quantity).toLocaleString('en-CA')}</h3><p class="small muted" style="margin:2px 0 0">${esc(optionText(i.options))}${i.job_name ? ` · Job: <b>${esc(i.job_name)}</b>` : ''}</p></div>
              <div class="small" style="text-align:right">Price <b>${money(i.unit_price)}</b><br><span class="muted">Cost ${money(S.costs[i.id] || 0)} · margin <b style="color:var(--ok)">${money(i.unit_price - (S.costs[i.id] || 0))}</b></span></div>
            </div>
            <div class="thumbs">${(i.files || []).map((f) => `
              <a class="th" href="${esc(signed[f.path] || '#')}" target="_blank" rel="noopener" download>
                ${signed[f.proof_path] ? `<img src="${esc(signed[f.proof_path])}" alt="${esc(f.side)} proof" loading="lazy">` : '<img alt="" src="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27/%3E">'}
                <span><b style="color:var(--ink)">${esc(f.side)}</b>${f.page > 1 ? ` p${f.page}` : ''} · Download</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.name)}</span>
              </a>`).join('') || '<p class="small muted" style="margin:0">No files on this item.</p>'}</div>
            <div class="checks"><b class="small">Proof check</b>${i.proof?.approved_at ? ` <span class="muted">approved ${when(i.proof.approved_at)}</span>` : ''}${i.proof?.accepted_warnings ? ' · <span style="color:var(--warn)">customer accepted warnings</span>' : ''}
              ${Object.entries(i.proof?.results || {}).map(([side, r]) => (r.checks || []).map((x) => `<div style="color:${lvl[x.level]?.[1] || 'inherit'}">${lvl[x.level]?.[0] || ''} ${esc(side)}: ${esc(x.text)}</div>`).join('')).join('')}
              ${i.proof?.reco ? `<div style="margin-top:6px"><b class="small">RECO check: ${i.proof.reco.overall === 'pass' ? 'passed' : i.proof.reco.overall === 'warn' ? 'warnings' : 'issues found'}</b>${(i.proof.reco.items || []).filter((x) => x.result === 'warn' || x.result === 'fail').map((x) => `<div style="color:${x.result === 'fail' ? 'var(--bad)' : 'var(--warn)'}">${x.result === 'fail' ? '✕' : '!'} ${esc(x.label)}${x.note ? `: ${esc(x.note)}` : ''}</div>`).join('')}</div>` : ''}
            </div>
          </div>`).join('')}
      </div>
      <div style="display:grid;gap:14px;align-content:start">
        <div class="box" id="o-act">
          ${o.status === 'paid' ? `<h3>Next step</h3><p class="small" style="margin:0 0 10px">Place this on SinaLite (ship blind to the address below), then record it here.${c?.email ? ' Their credit is added when you do.' : ''}</p>
            <label for="sref">SinaLite order number</label><input id="sref" type="text" value="${esc(o.sinalite_order_ref || '')}" style="margin-bottom:10px">
            <button class="btn block" type="button" data-act="send">Mark as in production</button>` : ''}
          ${o.status === 'sent_to_sinalite' ? `<h3>Next step</h3><p class="small" style="margin:0 0 10px">SinaLite order <b>${esc(o.sinalite_order_ref || 'not recorded')}</b>. Add tracking when it ships.</p>
            <label for="track">Tracking number</label><input id="track" type="text" value="${esc(o.tracking_number || '')}" placeholder="Paste it from the SinaLite email" style="margin-bottom:10px">
            <label for="turl">Tracking link (optional)</label><input id="turl" type="text" value="${esc(o.tracking_url || '')}" placeholder="We pick the carrier for you if blank" style="margin-bottom:10px">
            <button class="btn block" type="button" data-act="ship">Mark as shipped and email the customer</button>` : ''}
          ${o.status === 'shipped' ? `<h3>Shipped</h3><p class="small" style="margin:0 0 10px">${when(o.shipped_at)}</p>
            <label for="track">Tracking number</label><input id="track" type="text" value="${esc(o.tracking_number || '')}" style="margin-bottom:10px">
            <label for="turl">Tracking link (optional)</label><input id="turl" type="text" value="${esc(o.tracking_url || '')}" style="margin-bottom:10px">
            <button class="btn quiet block" type="button" data-act="retrack">Update tracking and email the customer</button>` : ''}
          ${o.status === 'pending_payment' ? `<h3>Not paid</h3><p class="small" style="margin:0">They started checkout but did not pay.${o.email ? ` <a href="mailto:${esc(o.email)}?subject=${encodeURIComponent('Your EveryPrint order')}">Send a friendly follow up</a>.` : ''}</p>` : ''}
          ${cancelled ? `<h3>Cancelled</h3><p class="small" style="margin:0">${when(o.cancelled_at)}</p>` : ''}
        </div>
        <div class="box"><h3>Customer</h3>
          <p style="margin:0;font-size:14.5px"><b>${esc(c?.full_name || o.ship_name || '')}</b> ${isGuestOrder(o) ? pill('Guest') : `<button class="btn quiet small" type="button" data-c="${c.id}" style="margin-left:4px">Profile</button>`}<br>
          <a href="mailto:${esc(o.email || c?.email || '')}">${esc(o.email || c?.email || '')}</a>${o.ship_phone ? `<br><a href="tel:${esc(o.ship_phone)}">${esc(o.ship_phone)}</a>` : ''}${o.via ? `<br><span class="muted">Came from ${esc(o.via)}</span>` : ''}</p></div>
        <div class="box"><h3>Ship to</h3><p style="margin:0 0 10px;white-space:pre-line;font-size:14.5px">${esc(shipTo)}</p><button class="btn quiet small" type="button" id="copy-ship">Copy address</button></div>
        <div class="box"><h3>Money</h3><dl class="kv">
          <dt>Products</dt><dd>${money(o.subtotal)}</dd>
          ${Number(o.credit_used) > 0 ? `<dt>Credit used</dt><dd>−${money(o.credit_used)}</dd>` : ''}
          <dt>Shipping</dt><dd>${Number(o.shipping) ? money(o.shipping) : 'Free'}</dd>
          <dt>${esc(o.tax_label || 'Tax')}</dt><dd>${money(o.tax)}</dd>
          <dt><b>Total</b></dt><dd><b>${money(o.total)}</b></dd>
          <dt>Print cost</dt><dd>${money(cost)}</dd>
          <dt>Credit ${Number(o.cashback_earned) > 0 ? 'given' : 'to give'}</dt><dd>${isGuestOrder(o) ? 'None (guest)' : money(cb)}</dd>
          <dt>Profit</dt><dd style="color:var(--ok);font-weight:700">${money(sales(o) - cost - (isGuestOrder(o) ? 0 : cb))}</dd>
        </dl>${o.stripe_payment_intent ? `<p class="small" style="margin:10px 0 0"><a href="https://dashboard.stripe.com/payments/${esc(o.stripe_payment_intent)}" target="_blank" rel="noopener">Open in Stripe ↗</a></p>` : ''}</div>
        <div class="box"><h3>Emails</h3><p class="small muted" style="margin:0 0 8px">Send an update to the customer again.</p>
          <div class="actions"><select id="re-ev" style="flex:1;min-height:36px"><option value="received">Order confirmed</option>${['sent_to_sinalite', 'shipped'].includes(o.status) ? '<option value="production">In production</option>' : ''}${o.status === 'shipped' ? '<option value="shipped" selected>Shipped</option>' : ''}${cancelled ? '<option value="cancelled" selected>Cancelled</option>' : ''}</select><button class="btn quiet small" type="button" id="re-send">Send</button></div></div>
        ${!cancelled ? '<button class="btn dangerous small" type="button" data-act="cancel" style="justify-self:start">Cancel order</button>' : ''}
      </div>
    </div>`, true);

  bindGo($('#modal'));
  $('#o-print').addEventListener('click', () => window.print());
  $('#copy-ship').addEventListener('click', async () => { try { await navigator.clipboard.writeText(shipTo); toast('Address copied'); } catch { toast('Could not copy. Select the address instead.', true); } });
  $('#re-send').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { const r = await apiPost('admin-tools', { action: 'resend-order', order_id: o.id, event: $('#re-ev').value }); toast(r.ok ? 'Email sent to the customer.' : 'The email could not be sent.', !r.ok); }
    catch (err) { toast(err.message, true); }
    e.target.disabled = false;
  });
  const act = async (patch, msg, btn, forceEv = null) => {
    if (btn) btn.disabled = true;
    const { error } = await db.from('orders').update(patch).eq('id', o.id);
    if (error) { if (btn) btn.disabled = false; return toast(error.message, true); }
    const ev = forceEv || { sent_to_sinalite: 'production', shipped: 'shipped', cancelled: 'cancelled' }[patch.status];
    let mailed = null;
    if (ev) { try { mailed = (await apiPost('notify-order', { order_id: o.id, event: ev })).ok; } catch { mailed = false; } }
    toast(mailed === false ? `${msg} The email to the customer could not be sent.` : mailed ? `${msg} The customer was emailed.` : msg, mailed === false);
    closeModal(); await refresh();
  };
  $('[data-act=send]')?.addEventListener('click', (e) => act({ status: 'sent_to_sinalite', sinalite_order_ref: $('#sref').value.trim() || null }, 'Marked as in production.', e.target));
  $('[data-act=ship]')?.addEventListener('click', (e) => act({ status: 'shipped', tracking_number: $('#track').value.trim() || null, tracking_url: $('#turl').value.trim() || null }, 'Marked as shipped.', e.target));
  $('[data-act=retrack]')?.addEventListener('click', (e) => act({ tracking_number: $('#track').value.trim() || null, tracking_url: $('#turl').value.trim() || null }, 'Tracking updated.', e.target, 'shipped'));
  $('[data-act=cancel]')?.addEventListener('click', (e) => {
    const paid = LIVE.includes(o.status);
    if (!window.confirm(`Cancel order #${o.order_number}?${paid ? '\n\nAny credit earned is reversed and credit used is returned. Remember to refund the payment in Stripe.' : ''}`)) return;
    act({ status: 'cancelled' }, 'Order cancelled.', e.target);
  });
}

// ---------- Customers ----------
let custFilter = 'all', custQ = '';
const tierName = (id) => S.tiers.find((t) => t.id === id)?.name || 'Standard';
const custStats = (id) => { const os = S.orders.filter((o) => o.agent_id === id && LIVE.includes(o.status)); return { n: os.length, spent: os.reduce((s, o) => s + sales(o), 0), last: os[0]?.created_at }; };
const invitedOnly = (p) => !!p.invited_at && !p.joined_at;
const roleOf = (p) => p.is_super_admin ? pill('Super admin') : p.is_admin ? pill('Admin') : p.is_rep ? pill('Rep', 'ok') : p.status === 'rejected' ? pill('Blocked', 'bad') : invitedOnly(p) ? pill('Invited', 'warn') : '';
function drawCustomers() {
  const F = [['all', 'All', (p) => true], ['buyers', 'Have ordered', (p) => custStats(p.id).n > 0], ['reps', 'Sales reps', (p) => p.is_rep], ['invited', 'Invited', invitedOnly], ['team', 'Team', (p) => p.is_admin], ['blocked', 'Blocked', (p) => p.status === 'rejected']];
  const f = F.find((x) => x[0] === custFilter) || F[0];
  const q = custQ.toLowerCase();
  const list = customers().filter((p) => f[2](p) && (!q || `${p.full_name} ${p.email} ${p.brokerage} ${p.phone} ${p.city}`.toLowerCase().includes(q)));
  V().innerHTML = `
    <section class="panel">
      <div class="toolbar" style="margin-bottom:14px">
        <div class="chips">${F.map(([k, l, fn]) => `<button type="button" data-f="${k}" class="${custFilter === k ? 'active' : ''}">${l}<span>${customers().filter(fn).length}</span></button>`).join('')}</div>
        <div class="grow"><input type="search" id="cq" placeholder="Name, email, company or phone" value="${esc(custQ)}" aria-label="Search customers"></div>
        <button class="btn quiet small" id="cexp" type="button">Export CSV</button>
        <button class="btn small" id="cinv" type="button">Invite a client</button>
      </div>
      ${list.length ? `<div class="tw"><table class="t cards"><thead><tr><th>Customer</th><th>Company</th><th>Joined</th><th class="num">Orders</th><th class="num">Spent</th><th class="num">Credit</th><th>Pricing</th></tr></thead><tbody>
        ${list.map((p) => { const st = custStats(p.id); return `<tr class="click" data-c="${p.id}" tabindex="0">
          <td class="lead"><div class="who">${avatar(p.full_name, p.email)}<div><b>${esc(personName(p))}</b> ${roleOf(p)}<span class="sub">${esc(p.email)}</span></div></div></td>
          <td data-l="Company">${esc(p.brokerage || '')}</td>
          <td data-l="Joined">${date(p.created_at)}</td>
          <td data-l="Orders" class="num">${st.n}</td>
          <td data-l="Spent" class="num">${money(st.spent)}</td>
          <td data-l="Credit" class="num">${money(S.balance[p.id] || 0)}</td>
          <td data-l="Pricing">${esc(tierName(p.tier_id))}${p.custom_discount_pct != null ? ` <span class="sub">${+p.custom_discount_pct}% off</span>` : ''}</td>
        </tr>`; }).join('')}</tbody></table></div>` : empty('No customers here', custQ ? '<br>Try a different search.' : '')}
    </section>`;
  $$('.chips [data-f]', V()).forEach((b) => b.addEventListener('click', () => { custFilter = b.dataset.f; drawCustomers(); }));
  const inp = $('#cq');
  inp.addEventListener('input', debounce(() => { custQ = inp.value; drawCustomers(); const n = $('#cq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250));
  $('#cinv').addEventListener('click', () => openInvite());
  $('#cexp').addEventListener('click', () => csv('everyprint-customers', [['Name', 'Email', 'Phone', 'Company', 'City', 'Joined', 'Orders', 'Spent', 'Credit', 'Pricing tier', 'Status'],
    ...list.map((p) => { const st = custStats(p.id); return [p.full_name, p.email, p.phone, p.brokerage, p.city, p.created_at?.slice(0, 10), st.n, round2(st.spent), S.balance[p.id] || 0, tierName(p.tier_id), p.status === 'rejected' ? 'Blocked' : invitedOnly(p) ? 'Invited, not joined yet' : 'Active']; })]));
  $$('tr[data-c]', V()).forEach((r) => { r.addEventListener('click', () => openCustomer(r.dataset.c)); r.addEventListener('keydown', (e) => { if (e.key === 'Enter') openCustomer(r.dataset.c); }); });
}

const repName = (id) => personName(S.people.find((x) => x.id === id));
// Invites a client: makes their account (so orders can be linked now) and emails them a link to choose a password
async function inviteClient(body) {
  const x = await apiPost('invite-client', { action: 'invite', ...body });
  if (x.error && !x.id) throw new Error(x.error);
  const { data: p } = await db.from('profiles').select('*').eq('id', x.id).single();
  if (p) { const i = S.people.findIndex((q) => q.id === p.id); if (i >= 0) S.people[i] = p; else S.people.unshift(p); }
  const linked = x.linked ? ` ${x.linked} manual order${x.linked === 1 ? ' is' : 's are'} now on their account.` : '';
  toast(x.exists ? `${body.email} already has an account, so nothing was sent.${linked}` : x.sent ? `Invite ${x.resent ? 'sent again' : 'sent'} to ${body.email}.${linked}` : (x.warning || x.error || 'The invite email could not be sent.'), !x.exists && !x.sent);
  return x;
}
function openInvite(pre = {}) {
  const unlinked = (em) => { const e = em.trim().toLowerCase(); return e ? S.manual.filter((r) => !r.agent_id && (r.email || '').toLowerCase() === e).length : 0; };
  openModal(`${head('Invite a client', 'We make their account now and email them a link to choose a password. You can add manual orders to it right away.')}
    <div class="form">
      <div class="row"><div><label for="iv-name">Name</label><input id="iv-name" type="text" value="${esc(pre.name || '')}" autocomplete="off"></div><div><label for="iv-email">Email</label><input id="iv-email" type="email" value="${esc(pre.email || '')}" autocomplete="off"></div></div>
      <div class="row"><div><label for="iv-co">Company</label><input id="iv-co" type="text" value="${esc(pre.company || '')}"></div><div><label for="iv-phone">Phone</label><input id="iv-phone" type="tel" value="${esc(pre.phone || '')}"></div></div>
      <div class="row"><div><label for="iv-rep">Brought in by</label><select id="iv-rep"><option value="">Nobody (no commission)</option>${S.people.filter((r) => r.is_rep).map((r) => `<option value="${r.id}">${esc(personName(r))}</option>`).join('')}</select><div class="help">Their rep earns commission on their website orders too.</div></div><div></div></div>
      <div><label for="iv-note">Personal note (optional)</label><textarea id="iv-note" rows="3" maxlength="600" placeholder="e.g. Great chatting today! Your postcards are already in your account."></textarea></div>
      <label class="check" id="iv-linkrow" hidden><input type="checkbox" id="iv-link" checked> <span id="iv-linktxt"></span></label>
      <div class="actions"><button class="btn" id="iv-send" type="button">Send invite</button></div>
    </div>`);
  const linkPaint = () => { const n = unlinked($('#iv-email').value); $('#iv-linkrow').hidden = !n; $('#iv-linktxt').textContent = `Put the ${n === 1 ? 'manual order' : `${n} manual orders`} with this email on their account (their cashback goes on as credit)`; };
  $('#iv-email').addEventListener('input', linkPaint); linkPaint();
  $('#iv-send').addEventListener('click', async (e) => {
    const body = { name: $('#iv-name').value.trim(), email: $('#iv-email').value.trim(), company: $('#iv-co').value.trim(), phone: $('#iv-phone').value.trim(), rep_id: $('#iv-rep').value || null, note: $('#iv-note').value.trim(), link_orders: $('#iv-link').checked };
    if (!body.name) return toast('Add their name.', true);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(body.email)) return toast('Add a valid email address.', true);
    e.target.disabled = true; e.target.textContent = 'Sending…';
    try { const x = await inviteClient(body); closeModal(); await refresh(); if (x.id && !x.exists) openCustomer(x.id); }
    catch (err) { e.target.disabled = false; e.target.textContent = 'Send invite'; toast(err.message, true); }
  });
}
async function openCustomer(id) {
  const a = S.people.find((x) => x.id === id);
  if (!a) return toast('That customer could not be found.', true);
  const { data: specials } = await db.from('agent_pricing').select('*').eq('agent_id', id);
  const sp = Object.fromEntries((specials || []).map((s) => [s.product_id, s.markup_pct]));
  const st = custStats(id);
  const theirOrders = S.orders.filter((o) => o.agent_id === id && o.status !== 'pending_payment');
  const theirMsgs = S.messages.filter((x) => x.email && x.email === a.email);
  const theirManual = S.manual.filter((r) => r.agent_id === id || (!r.agent_id && r.email && a.email && r.email.toLowerCase() === a.email.toLowerCase()));
  const self = id === m.session.user.id;
  openModal(`
    ${head(`<span class="who">${avatar(a.full_name, a.email)}<span>${esc(personName(a))}</span></span>`, `${esc(a.email)} · joined ${date(a.created_at)} ${roleOf(a)}`, `<a class="btn quiet small" href="/account/?as=${a.id}" target="_blank" rel="noopener">View their account</a><a class="btn quiet small" href="mailto:${esc(a.email)}">Email</a>`)}
    <div class="kpis" style="margin-bottom:18px">
      <div class="kpi"><span class="l">Orders</span><span class="v">${st.n}</span></div>
      <div class="kpi"><span class="l">Spent</span><span class="v">${money(st.spent)}</span></div>
      <div class="kpi"><span class="l">Credit</span><span class="v">${money(S.balance[id] || 0)}</span></div>
      <div class="kpi"><span class="l">Last order</span><span class="v" style="font-size:20px">${st.last ? date(st.last) : 'None yet'}</span></div>
    </div>
    ${invitedOnly(a) ? `<div class="notice warn" style="margin-bottom:16px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap"><span><b>Invited ${when(a.invited_at)}</b>, they have not chosen a password yet.</span><button class="btn quiet small" type="button" id="a-reinv">Resend invite</button></div>` : a.invited_at ? `<p class="small muted" style="margin:-6px 0 14px">Joined from an invite on ${date(a.joined_at)}.</p>` : ''}
    <div class="form">
      <div class="row">
        <div><label for="a-name">Name</label><input id="a-name" type="text" value="${esc(a.full_name || '')}"></div>
        <div><label for="a-phone">Phone</label><input id="a-phone" type="text" value="${esc(a.phone || '')}"></div>
      </div>
      <div class="row">
        <div><label for="a-co">Company</label><input id="a-co" type="text" value="${esc(a.brokerage || '')}"></div>
        <div><label for="a-city">City</label><input id="a-city" type="text" value="${esc(a.city || '')}"></div>
      </div>
      <div class="row">
        <div><label for="a-tier">Pricing tier</label><select id="a-tier">${S.tiers.map((t) => `<option value="${t.id}" ${a.tier_id === t.id ? 'selected' : ''}>${esc(t.name)} (${+t.discount_pct}% off)</option>`).join('')}<option value="" ${a.tier_id ? '' : 'selected'}>None (list price)</option></select></div>
        <div><label for="a-disc">Special discount (% off list)</label><input id="a-disc" type="number" min="0" max="90" step="0.5" value="${a.custom_discount_pct ?? ''}" placeholder="Uses the tier"><div class="help">Replaces the tier discount on everything.</div></div>
      </div>
      <div class="row">
        <div><label for="a-status">Account</label><select id="a-status" ${self ? 'disabled' : ''}><option value="approved" ${a.status !== 'rejected' ? 'selected' : ''}>Active</option><option value="rejected" ${a.status === 'rejected' ? 'selected' : ''}>Blocked from ordering</option></select></div>
        <div><label for="a-note">Private team note</label><input id="a-note" type="text" value="${esc(a.admin_note || '')}" placeholder="Only the team sees this"></div>
      </div>
      <details class="box"><summary style="cursor:pointer;font-weight:700">Special price on specific products</summary>
        <p class="small muted">Set a markup on the print cost for this customer only. It replaces their discount on that product. Leave blank for normal pricing.</p>
        <input type="search" id="sp-q" placeholder="Filter products" style="margin-bottom:8px">
        <div class="tw" style="max-height:320px;overflow:auto"><table class="t"><thead><tr><th>Product</th><th>List markup</th><th>Special markup %</th></tr></thead><tbody>
        ${S.products.map((p) => `<tr data-pn="${esc(p.name.toLowerCase())}"><td>${esc(p.name)}</td><td>${p.default_markup_pct ?? S.settings.default_markup_pct}%</td><td><input type="number" step="0.5" min="0" data-sp="${p.id}" value="${sp[p.id] ?? ''}" style="max-width:120px"></td></tr>`).join('')}
        </tbody></table></div>
      </details>
      <div class="box"><h3>Store credit · ${money(S.balance[id] || 0)}</h3>
        <div class="row"><div><label for="c-amt">Add or remove credit ($)</label><input id="c-amt" type="number" step="0.01" placeholder="e.g. 25 or -10"></div><div><label for="c-note">Reason</label><input id="c-note" type="text" placeholder="e.g. Sorry for the delay"></div></div>
      </div>
      <div class="box"><h3>Sales rep</h3>
        <div class="row">
          <div><label for="a-rep">Brought in by</label><select id="a-rep"><option value="">Nobody (no commission)</option>${S.people.filter((r) => r.is_rep && r.id !== a.id).map((r) => `<option value="${r.id}" ${a.referred_by === r.id ? 'selected' : ''}>${esc(personName(r))}</option>`).join('')}</select><div class="help">That rep earns commission on this customer's future orders.</div></div>
          <div><label class="check" style="margin-top:30px"><input type="checkbox" id="a-isrep" ${a.is_rep ? 'checked' : ''}><span>This person is a sales rep</span></label></div>
        </div>
        <div class="row" id="a-repfields" style="${a.is_rep ? '' : 'display:none'}">
          <div><label for="a-code">Referral code</label><input id="a-code" type="text" value="${esc(a.rep_code || '')}" placeholder="e.g. CHRISTINA"><div class="help">Their link: everyprint.ca/?ref=CODE</div></div>
          <div><label for="a-pct">Commission (% of profit)</label><input id="a-pct" type="number" min="0" max="100" step="0.5" value="${a.rep_commission_pct ?? 25}"></div>
        </div>
      </div>
      ${ME.is_super_admin ? `<div class="box"><h3>Team access</h3>
        <div class="row">
          <label class="check"><input type="checkbox" id="a-isadmin" ${a.is_admin ? 'checked' : ''} ${self ? 'disabled' : ''}><span>Admin<span class="help" style="display:block;margin:0">Orders, products, prices, customers and reps.</span></span></label>
          <label class="check"><input type="checkbox" id="a-issuper" ${a.is_super_admin ? 'checked' : ''} ${self ? 'disabled' : ''}><span>Super admin<span class="help" style="display:block;margin:0">Everything, plus giving or removing admin access.</span></span></label>
        </div></div>` : ''}
      <div class="actions" style="justify-content:space-between">
        <button class="btn" id="a-save" type="button">Save changes</button>
        <div class="actions">
          <button class="btn quiet small" id="a-reset" type="button">Send password reset</button>
          <button class="btn quiet small" id="a-welcome" type="button">Send welcome email</button>
          ${a.is_admin || self ? '' : '<button class="btn dangerous small" id="a-delete" type="button">Delete account</button>'}
        </div>
      </div>
      ${theirOrders.length ? `<div><h3 style="font-size:16px;margin:8px 0">Their orders</h3>${orderRows(theirOrders)}</div>` : ''}
      <div><div class="panel-h" style="margin:8px 0"><h3 style="font-size:16px;margin:0">Manual orders</h3><button class="btn quiet small" type="button" id="a-newmo">Add a manual order for them</button></div>${theirManual.length ? manualRows(theirManual) : '<p class="small muted" style="margin:0">None yet. Orders you place for them by phone or in person go here, and their cashback lands on this account.</p>'}</div>
      ${theirMsgs.length ? `<div><h3 style="font-size:16px;margin:8px 0">Their messages</h3><div class="feed">${theirMsgs.map((x) => `<div class="frow" role="button" tabindex="0" data-m="${x.id}"><div><b>${esc(FORMS[x.form]?.[0] || x.form)}</b><small>${esc((x.message || '').slice(0, 90))}</small></div><span class="ago">${ago(x.created_at)}</span></div>`).join('')}</div></div>` : ''}
    </div>`, true);

  $$('#modal tr[data-o]').forEach((r) => r.addEventListener('click', () => openOrder(r.dataset.o)));
  $$('#modal [data-m]').forEach((b) => b.addEventListener('click', () => openMessage(b.dataset.m)));
  $('#sp-q').addEventListener('input', (e) => { const q = e.target.value.toLowerCase(); $$('#modal [data-pn]').forEach((r) => (r.style.display = r.dataset.pn.includes(q) ? '' : 'none')); });
  $('#a-newmo')?.addEventListener('click', () => openManual(null, { agentId: a.id }));
  $$('#modal tr[data-mo]').forEach((r) => r.addEventListener('click', () => openManual(r.dataset.mo)));
  $('#a-isrep').addEventListener('change', (e) => { $('#a-repfields').style.display = e.target.checked ? '' : 'none'; if (e.target.checked && !$('#a-code').value) $('#a-code').value = (a.full_name || '').split(' ')[0].toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  $('#a-reset').addEventListener('click', async (e) => {
    e.target.disabled = true;
    const { error } = await db.auth.resetPasswordForEmail(a.email, { redirectTo: location.origin + '/reset/' });
    e.target.disabled = false;
    toast(error ? error.message : `Password reset link sent to ${a.email}.`, !!error);
  });
  $('#a-reinv')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { const x = await apiPost('invite-client', { action: 'resend', profile_id: id }); if (x.error) throw new Error(x.error); toast(`Invite sent again to ${x.to}.`); await refresh(); }
    catch (err) { e.target.disabled = false; toast(err.message, true); }
  });
  $('#a-welcome').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { await apiPost('admin-tools', { action: 'welcome', profile_id: id }); toast(`Welcome email sent to ${a.email}.`); } catch (err) { toast(err.message, true); }
    e.target.disabled = false;
  });
  $('#a-delete')?.addEventListener('click', async (e) => {
    if (!window.confirm(`Permanently delete ${personName(a)}'s account?\n\nTheir login, profile, credit and uploaded files are removed. This cannot be undone.`)) return;
    e.target.disabled = true; e.target.textContent = 'Deleting…';
    try { await apiPost('delete-agent', { agent_id: id }); toast(`${personName(a)}'s account was deleted.`); closeModal(); await refresh(); }
    catch (err) { e.target.disabled = false; e.target.textContent = 'Delete account'; toast(err.message, true); }
  });
  $('#a-save').addEventListener('click', async (e) => {
    const btn = e.target;
    const disc = $('#a-disc').value === '' ? null : Number($('#a-disc').value);
    const isRep = $('#a-isrep').checked;
    const code = $('#a-code').value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (isRep && !code) return toast('Give the rep a referral code first.', true);
    btn.disabled = true;
    const { error } = await db.from('profiles').update({
      full_name: $('#a-name').value.trim() || null, phone: $('#a-phone').value.trim() || null, brokerage: $('#a-co').value.trim() || null, city: $('#a-city').value.trim() || null,
      ...(self ? {} : { status: $('#a-status').value }), tier_id: $('#a-tier').value || null, custom_discount_pct: disc, admin_note: $('#a-note').value.trim() || null,
      referred_by: $('#a-rep').value || null, is_rep: isRep, rep_code: isRep ? code : a.rep_code, rep_commission_pct: Number($('#a-pct').value || 25),
      ...(ME.is_super_admin && !self ? { is_admin: $('#a-isadmin').checked || $('#a-issuper').checked, is_super_admin: $('#a-issuper').checked } : {}),
    }).eq('id', id);
    if (error) { btn.disabled = false; return toast(error.message.includes('rep_code') ? 'That referral code is already taken.' : error.message, true); }
    for (const inp of $$('[data-sp]')) {
      const pid = inp.dataset.sp;
      if (inp.value === '' && sp[pid] != null) await db.from('agent_pricing').delete().eq('agent_id', id).eq('product_id', pid);
      else if (inp.value !== '' && Number(inp.value) !== Number(sp[pid])) await db.from('agent_pricing').upsert({ agent_id: id, product_id: pid, markup_pct: Number(inp.value) });
    }
    const amt = Number($('#c-amt').value);
    if (amt) {
      const { error: cErr } = await db.from('credit_ledger').insert({ agent_id: id, amount: round2(amt), kind: 'adjust', note: $('#c-note').value.trim() || 'Adjustment by the team' });
      if (cErr) { btn.disabled = false; return toast(cErr.message, true); }
    }
    toast('Saved'); closeModal(); await refresh();
  });
}

// ---------- Messages ----------
let msgFilter = 'new', msgQ = '';
function drawMessages() {
  const F = [['new', 'New', (x) => !x.handled_at && x.form !== 'tips'], ['handled', 'Answered', (x) => x.handled_at && x.form !== 'tips'], ['quotes', 'Quotes', (x) => ['wizard', 'business'].includes(x.form)], ['all', 'All', () => true]];
  const f = F.find((x) => x[0] === msgFilter) || F[0];
  const q = msgQ.toLowerCase();
  const list = S.messages.filter((x) => f[2](x) && (!q || `${x.name} ${x.email} ${x.company} ${x.topic} ${x.message}`.toLowerCase().includes(q)));
  V().innerHTML = `
    <section class="panel">
      <div class="toolbar" style="margin-bottom:14px">
        <div class="chips">${F.map(([k, l, fn]) => `<button type="button" data-f="${k}" class="${msgFilter === k ? 'active' : ''}">${l}<span>${S.messages.filter(fn).length}</span></button>`).join('')}</div>
        <div class="grow"><input type="search" id="mq" placeholder="Name, email or words in the message" value="${esc(msgQ)}" aria-label="Search messages"></div>
        <button class="btn quiet small" id="mexp" type="button">${msgFilter === 'tips' ? 'Export newsletter list' : 'Export CSV'}</button>
      </div>
      <p class="small muted" style="margin:0 0 12px">Everything people send from the contact page, quote forms, business pricing and Zoe's "Message us" lands here. Each one also emails the team, and the sender gets a "we got it" reply.</p>
      ${list.length ? `<div class="tw"><table class="t cards"><thead><tr><th>From</th><th>Type</th><th>Message</th><th>Received</th></tr></thead><tbody>
        ${list.map((x) => `<tr class="click ${!x.handled_at && x.form !== 'tips' ? 'unread' : ''}" data-m="${x.id}" tabindex="0">
          <td class="lead"><div class="who">${avatar(x.name, x.email)}<div><b>${esc(x.name || x.email)}</b><span class="sub">${esc(x.email)}${x.company ? ' · ' + esc(x.company) : ''}</span></div></div></td>
          <td data-l="Type">${pill(FORMS[x.form]?.[0] || x.form, FORMS[x.form]?.[1] || '')}${x.handled_at ? ' ' + pill('Answered', 'ok') : ''}</td>
          <td data-l="Message" class="hide-m" style="max-width:420px"><span style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(x.topic ? x.topic + ': ' : '')}${esc(x.message || (x.form === 'tips' ? 'Signed up for print tips' : ''))}</span></td>
          <td data-l="Received">${ago(x.created_at)}</td>
        </tr>`).join('')}</tbody></table></div>` : empty(msgFilter === 'new' ? 'No new messages' : 'Nothing here', msgFilter === 'new' ? '<br>You are all caught up.' : '')}
    </section>`;
  $$('.chips [data-f]', V()).forEach((b) => b.addEventListener('click', () => { msgFilter = b.dataset.f; drawMessages(); }));
  const inp = $('#mq');
  inp.addEventListener('input', debounce(() => { msgQ = inp.value; drawMessages(); const n = $('#mq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250));
  $('#mexp').addEventListener('click', () => msgFilter === 'tips'
    ? csv('everyprint-newsletter', [['Email', 'Name', 'Signed up'], ...list.map((x) => [x.email, x.name, x.created_at?.slice(0, 10)])])
    : csv('everyprint-messages', [['Received', 'Type', 'Name', 'Email', 'Phone', 'Company', 'Topic', 'Product', 'Quantity', 'Needed by', 'Message', 'Answered'], ...list.map((x) => [x.created_at?.slice(0, 16).replace('T', ' '), FORMS[x.form]?.[0] || x.form, x.name, x.email, x.data?.phone, x.company, x.topic, x.data?.product, x.data?.quantity, x.data?.deadline, x.message, x.handled_at ? 'Yes' : 'No'])]));
  $$('tr[data-m]', V()).forEach((r) => { r.addEventListener('click', () => openMessage(r.dataset.m)); r.addEventListener('keydown', (e) => { if (e.key === 'Enter') openMessage(r.dataset.m); }); });
}
function openMessage(id) {
  const x = S.messages.find((y) => y.id === id);
  if (!x) return;
  const cust = customers().find((p) => p.email === x.email);
  const d = x.data || {};
  const rows = [['Email', `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>`], ['Phone', d.phone && `<a href="tel:${esc(d.phone)}">${esc(d.phone)}</a>`], ['Company', esc(x.company)], ['Topic', esc(x.topic)], ['Product', esc(d.product)], ['Quantity', esc(d.quantity)], ['Needed by', esc(d.deadline)], ['Best way to reach', esc(d.contact_pref)], ['Team size', esc(d.size)], ['Sent from', d.page && `<span class="mono">${esc(d.page)}</span>`], ['Received', when(x.created_at)], ['Answered', x.handled_at ? when(x.handled_at) + (x.handled_by ? ' by ' + esc(repName(x.handled_by)) : '') : '']].filter(([, v]) => v);
  const subject = encodeURIComponent(x.form === 'wizard' || x.form === 'business' ? 'Your EveryPrint quote' : 'Re: your message to EveryPrint');
  const bodyTxt = encodeURIComponent(`Hi ${String(x.name || '').split(' ')[0] || 'there'},\n\n\n\n${x.message ? '> ' + x.message.replace(/\n/g, '\n> ') : ''}`);
  openModal(`
    ${head(`<span class="who">${avatar(x.name, x.email)}<span>${esc(x.name || x.email)}</span></span>`, `${pill(FORMS[x.form]?.[0] || x.form, FORMS[x.form]?.[1] || '')} ${ago(x.created_at)}`)}
    ${x.message ? `<div class="box" style="white-space:pre-line;font-size:16px;line-height:1.6;color:var(--ink);margin-bottom:16px">${esc(x.message)}</div>` : ''}
    <dl class="kv" style="margin-bottom:18px">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    ${cust ? `<p class="small" style="margin:0 0 16px">They have an account. <button class="btn quiet small" type="button" data-c="${cust.id}">Open their profile</button></p>` : ''}
    <div class="actions">
      <a class="btn" href="mailto:${esc(x.email)}?subject=${subject}&body=${bodyTxt}" id="m-reply">Reply by email</a>
      ${d.phone ? `<a class="btn quiet" href="tel:${esc(d.phone)}">Call</a>` : ''}
      ${x.form !== 'tips' ? `<button class="btn quiet" type="button" id="m-done">${x.handled_at ? 'Mark as not answered' : 'Mark as answered'}</button>` : ''}
    </div>`);
  bindGo($('#modal'));
  const mark = async (done) => {
    const { error } = await db.from('messages').update({ handled_at: done ? new Date().toISOString() : null, handled_by: done ? m.session.user.id : null }).eq('id', x.id);
    if (error) return toast(error.message, true);
    x.handled_at = done ? new Date().toISOString() : null; x.handled_by = done ? m.session.user.id : null;
    drawNav(); if (current === 'messages') drawMessages(); if (current === 'dash') drawDash();
  };
  $('#m-done')?.addEventListener('click', async () => { await mark(!x.handled_at); toast(x.handled_at ? 'Marked as answered' : 'Moved back to new'); closeModal(); });
  $('#m-reply').addEventListener('click', () => { if (!x.handled_at && x.form !== 'tips') setTimeout(() => mark(true), 400); });
}

// ---------- Subscribers ----------
// Everyone on the monthly print tips and offers list: website signups, account signups, people added by hand
// and CSV imports. Write and send the monthly email from here. Every email carries a one click unsubscribe.
const SUB_SRC = { website: ['Website', ''], 'account signup': ['Account signup', 'ok'], manual: ['Added by hand', 'warn'], 'csv import': ['CSV import', 'warn'] };
const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;
let subFilter = 'subscribed', subQ = '';
function drawSubs() {
  const on = S.subs.filter((x) => x.status === 'subscribed'), off = S.subs.filter((x) => x.status !== 'subscribed');
  const ym = ymOf(new Date()), fresh = on.filter((x) => ymOf(x.created_at) === ym).length;
  const last = S.camps.find((c) => c.sent_at);
  const F = [['subscribed', 'Subscribed', on], ['unsubscribed', 'Unsubscribed', off], ['all', 'All', S.subs]];
  const f = F.find((x) => x[0] === subFilter) || F[0];
  const q = subQ.toLowerCase();
  const list = f[2].filter((x) => !q || `${x.email} ${x.name || ''} ${x.source}`.toLowerCase().includes(q));
  const shown = list.slice(0, 500);
  V().innerHTML = `
    <div class="kpis">
      <div class="kpi"><span class="l"><i class="dot g"></i>Subscribed</span><span class="v">${on.length}</span><span class="s">Will get the next monthly email</span></div>
      <div class="kpi"><span class="l"><i class="dot"></i>New this month</span><span class="v">${fresh}</span><span class="s">${monthName(ym)}</span></div>
      <div class="kpi"><span class="l"><i class="dot m"></i>Unsubscribed</span><span class="v">${off.length}</span><span class="s">Never emailed again</span></div>
      <div class="kpi"><span class="l"><i class="dot"></i>Last email</span><span class="v" style="font-size:20px">${last ? date(last.sent_at) : 'Not yet'}</span><span class="s">${last ? `${esc(last.subject)} · ${last.sent_count} sent` : 'Write your first one below'}</span></div>
    </div>
    <section class="panel">
      <div class="toolbar" style="margin-bottom:14px">
        <button class="btn" id="s-write" type="button">Write the monthly email</button>
        <button class="btn quiet" id="s-add" type="button">Add a contact</button>
        <button class="btn quiet" id="s-imp" type="button">Import CSV</button>
        <button class="btn quiet" id="s-exp" type="button">Export CSV</button>
      </div>
      <div class="toolbar" style="margin-bottom:14px">
        <div class="chips">${F.map(([k, l, arr]) => `<button type="button" data-f="${k}" class="${subFilter === k ? 'active' : ''}">${l}<span>${arr.length}</span></button>`).join('')}</div>
        <div class="grow"><input type="search" id="sq" placeholder="Search by email or name" value="${esc(subQ)}" aria-label="Search subscribers"></div>
      </div>
      <p class="small muted" style="margin:0 0 12px">People join from the "monthly print tips" box at the bottom of every page and the checkbox when they create an account. Only add people by hand or by CSV if they agreed to get emails from EveryPrint (Canada's anti spam law, CASL).</p>
      ${shown.length ? `<div class="tw"><table class="t cards"><thead><tr><th>Subscriber</th><th>Source</th><th>Status</th><th>Joined</th><th>Last emailed</th><th></th></tr></thead><tbody>
        ${shown.map((x) => `<tr>
          <td class="lead"><div class="who">${avatar(x.name, x.email)}<div><b>${esc(x.name || x.email)}</b><span class="sub">${x.name ? esc(x.email) : ''}</span></div></div></td>
          <td data-l="Source">${pill(SUB_SRC[x.source]?.[0] || x.source, SUB_SRC[x.source]?.[1] || '')}</td>
          <td data-l="Status">${x.status === 'subscribed' ? pill('Subscribed', 'ok') : pill('Unsubscribed', 'bad')}</td>
          <td data-l="Joined">${date(x.created_at)}</td>
          <td data-l="Last emailed">${x.last_emailed_at ? ago(x.last_emailed_at) : '<span class="muted">Not yet</span>'}</td>
          <td><button class="btn quiet small" type="button" data-s="${x.id}">${x.status === 'subscribed' ? 'Unsubscribe' : 'Resubscribe'}</button> <button class="btn quiet small" type="button" data-del="${x.id}" aria-label="Remove ${esc(x.email)}">Remove</button></td>
        </tr>`).join('')}</tbody></table></div>${list.length > shown.length ? `<p class="small muted">Showing the first 500 of ${list.length}. Search to find someone, or export the full list.</p>` : ''}` : empty(S.subs.length ? 'Nobody here' : 'No subscribers yet', S.subs.length ? '' : '<br>Signups from the website show up here, or add people by hand or by CSV.')}
    </section>
    ${S.camps.length ? `<section class="panel"><h3 style="margin:0 0 12px">Sent emails</h3><div class="tw"><table class="t"><thead><tr><th>Subject</th><th>Sent</th><th>Delivered to</th></tr></thead><tbody>
      ${S.camps.map((c) => `<tr class="click" data-camp="${c.id}" tabindex="0"><td><b>${esc(c.subject)}</b></td><td>${c.sent_at ? when(c.sent_at) : '<span class="muted">Not sent</span>'}</td><td>${c.sent_count}${c.failed_count ? ` · ${pill(c.failed_count + ' failed', 'bad')}` : ''}</td></tr>`).join('')}</tbody></table></div><p class="small muted" style="margin:10px 0 0">Tap one to start a new email from it.</p></section>` : ''}`;
  $$('.chips [data-f]', V()).forEach((b) => b.addEventListener('click', () => { subFilter = b.dataset.f; drawSubs(); }));
  const inp = $('#sq');
  inp.addEventListener('input', debounce(() => { subQ = inp.value; drawSubs(); const n = $('#sq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250));
  $('#s-exp').addEventListener('click', () => csv('everyprint-subscribers', [['Email', 'Name', 'Status', 'Source', 'Joined', 'Last emailed', 'Consent'], ...list.map((x) => [x.email, x.name, x.status, x.source, x.created_at?.slice(0, 10), x.last_emailed_at?.slice(0, 10), x.consent_note])]));
  $('#s-add').addEventListener('click', addSub);
  $('#s-imp').addEventListener('click', importSubs);
  $('#s-write').addEventListener('click', () => writeOffer());
  $$('[data-camp]', V()).forEach((r) => r.addEventListener('click', () => writeOffer(S.camps.find((c) => c.id === r.dataset.camp))));
  $$('[data-s]', V()).forEach((b) => b.addEventListener('click', async () => {
    const x = S.subs.find((y) => y.id === b.dataset.s); const on = x.status !== 'subscribed';
    const patch = on ? { status: 'subscribed', unsubscribed_at: null } : { status: 'unsubscribed', unsubscribed_at: new Date().toISOString() };
    const { error } = await db.from('subscribers').update(patch).eq('id', x.id);
    if (error) return toast(error.message, true);
    Object.assign(x, patch); toast(on ? 'Subscribed again' : 'Unsubscribed'); drawSubs();
  }));
  $$('[data-del]', V()).forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure? Remove'; b.classList.add('dangerous'); setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = 'Remove'; b.classList.remove('dangerous'); } }, 4000); return; }
    const { error } = await db.from('subscribers').delete().eq('id', b.dataset.del);
    if (error) return toast(error.message, true);
    S.subs = S.subs.filter((y) => y.id !== b.dataset.del); toast('Removed from the list'); drawSubs();
  }));
}
function addSub() {
  openModal(`${head('Add a contact', 'They get the next monthly email.')}
    <div class="form"><div class="row"><div><label for="as-email">Email</label><input id="as-email" type="email" autocomplete="off" required></div><div><label for="as-name">Name <span class="muted">(optional)</span></label><input type="text" id="as-name" autocomplete="off"></div></div>
    <label for="as-note">How did they agree? <span class="muted">(kept with their record)</span></label><input type="text" id="as-note" placeholder="For example: asked at the open house on Dec 12">
    <label class="check"><input type="checkbox" id="as-ok"><span>This person agreed to get print tips and offers from EveryPrint by email.</span></label>
    <div class="actions"><button class="btn" id="as-go" type="button">Add to the list</button></div><div id="as-msg"></div></div>`);
  $('#as-go').addEventListener('click', async () => {
    const email = $('#as-email').value.trim().toLowerCase(), name = $('#as-name').value.trim();
    const msg = (t) => { $('#as-msg').innerHTML = `<div class="notice warn" style="margin-top:10px">${t}</div>`; };
    if (!EMAIL_RE.test(email)) return msg('Please enter a valid email.');
    if (!$('#as-ok').checked) return msg('Tick the box to confirm they agreed to get emails. Canada\'s anti spam law requires it.');
    const had = S.subs.find((x) => x.email.toLowerCase() === email);
    if (had?.status === 'subscribed') return msg('They are already on the list.');
    const note = `Added by ${ME.full_name || ME.email}: ${$('#as-note').value.trim() || 'agreed to get emails'}`;
    const r = had
      ? await db.from('subscribers').update({ status: 'subscribed', unsubscribed_at: null, name: name || had.name, consent_note: note }).eq('id', had.id).select().single()
      : await db.from('subscribers').insert({ email, name: name || null, source: 'manual', consent_note: note }).select().single();
    if (r.error) return msg(esc(r.error.message));
    S.subs = [r.data, ...S.subs.filter((x) => x.id !== r.data.id)];
    closeModal(); toast('Added to the list'); drawSubs();
  });
}
// Small CSV reader: handles quotes, commas inside quotes and Windows line endings
function parseContactsCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',' || c === ';' || c === '\t') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
function readContacts(text) {
  const rows = parseContactsCSV(text.replace(/^\uFEFF/, ''));
  if (!rows.length) return [];
  const h = rows[0].map((x) => x.trim().toLowerCase());
  let ei = h.findIndex((x) => /e-?mail/.test(x));
  const ni = h.findIndex((x) => x === 'name' || x === 'full name' || x === 'contact name');
  const fi = h.findIndex((x) => /^first/.test(x)), li = h.findIndex((x) => /^last/.test(x));
  let body = rows.slice(1);
  if (ei < 0) { ei = rows[0].findIndex((x) => EMAIL_RE.test(x.trim())); body = rows; } // no header row
  if (ei < 0) return [];
  return body.map((r) => ({ email: String(r[ei] || '').trim().toLowerCase(), name: (ni >= 0 ? r[ni] : [fi >= 0 ? r[fi] : '', li >= 0 ? r[li] : ''].join(' ')).trim() }));
}
function importSubs() {
  openModal(`${head('Import contacts from a CSV', 'Any spreadsheet saved as CSV works. We look for an Email column, and Name or First and Last name if they are there.')}
    <div class="form"><label for="im-file">CSV file</label><input id="im-file" type="file" accept=".csv,text/csv,text/plain">
    <div id="im-sum"></div>
    <label for="im-note">Where did these contacts come from? <span class="muted">(kept with each record)</span></label><input type="text" id="im-note" placeholder="For example: open house sign in sheet, December">
    <label class="check"><input type="checkbox" id="im-ok"><span>Everyone in this file agreed to get print tips and offers from EveryPrint by email.</span></label>
    <div class="actions"><button class="btn" id="im-go" type="button" disabled>Import</button></div><div id="im-msg"></div></div>`);
  let todo = [], fname = '';
  $('#im-file').addEventListener('change', async (e) => {
    const file = e.target.files[0]; if (!file) return;
    fname = file.name;
    const all = readContacts(await file.text());
    const seen = new Set(), have = new Set(S.subs.map((x) => x.email.toLowerCase()));
    let bad = 0, dupe = 0, already = 0; todo = [];
    for (const c of all) {
      if (!EMAIL_RE.test(c.email)) { bad++; continue; }
      if (seen.has(c.email)) { dupe++; continue; }
      seen.add(c.email);
      if (have.has(c.email)) { already++; continue; }
      todo.push(c);
    }
    $('#im-sum').innerHTML = all.length ? `<div class="box" style="margin:10px 0"><b>${todo.length} new contact${todo.length === 1 ? '' : 's'} to add.</b><br><span class="small muted">${already} already on the list (left as they are, so anyone who unsubscribed stays unsubscribed) · ${dupe} repeated in the file · ${bad} without a valid email</span>${todo.length ? `<div class="small" style="margin-top:8px">${todo.slice(0, 5).map((c) => esc(c.name ? `${c.name} <${c.email}>` : c.email)).join('<br>')}${todo.length > 5 ? `<br>and ${todo.length - 5} more` : ''}</div>` : ''}</div>`
      : '<div class="notice warn" style="margin:10px 0">We could not find an email column in that file.</div>';
    $('#im-go').disabled = !todo.length;
  });
  $('#im-go').addEventListener('click', async () => {
    const msg = (t) => { $('#im-msg').innerHTML = `<div class="notice warn" style="margin-top:10px">${t}</div>`; };
    if (!$('#im-ok').checked) return msg('Tick the box to confirm everyone agreed to get emails. Canada\'s anti spam law requires it.');
    const b = $('#im-go'); b.disabled = true; b.textContent = 'Importing…';
    const note = `CSV import (${fname}) by ${ME.full_name || ME.email} on ${new Date().toISOString().slice(0, 10)}: ${$('#im-note').value.trim() || 'agreed to get emails'}`;
    let added = 0;
    for (let i = 0; i < todo.length; i += 500) {
      const { data, error } = await db.from('subscribers').insert(todo.slice(i, i + 500).map((c) => ({ email: c.email, name: c.name || null, source: 'csv import', consent_note: note }))).select();
      if (error) { msg(`Stopped after ${added}: ${esc(error.message)}`); b.textContent = 'Import'; await refresh(); return; }
      added += data.length; S.subs = [...data, ...S.subs];
    }
    closeModal(); toast(`Added ${added} contact${added === 1 ? '' : 's'}`); drawSubs();
  });
}
function writeOffer(from) {
  const on = S.subs.filter((x) => x.status === 'subscribed').length;
  const v = (k) => esc(from?.[k] || '');
  openModal(`${head('Write the monthly email', `Goes to ${on} subscriber${on === 1 ? '' : 's'} from hello@everyprint.ca, with your logo, a one click unsubscribe and our mailing address added for you.`)}
    <div class="split-cards" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start">
      <div class="form">
        <label for="of-subj">Subject line</label><input type="text" id="of-subj" maxlength="150" value="${v('subject')}" placeholder="For example: 3 ways to make your holiday cards pop">
        <label for="of-pre">Preview text <span class="muted">(the grey line after the subject in the inbox)</span></label><input type="text" id="of-pre" maxlength="150" placeholder="For example: plus 10% off postcards this month">
        <label for="of-head">Headline</label><input type="text" id="of-head" maxlength="150" value="${v('heading')}" placeholder="Big title at the top of the email">
        <label for="of-body">Your message</label><textarea id="of-body" rows="10" placeholder="Write plain sentences. Leave a blank line between paragraphs. Put **two stars** around words to make them bold.">${v('body')}</textarea>
        <div class="row"><div><label for="of-bl">Button label <span class="muted">(optional)</span></label><input type="text" id="of-bl" maxlength="60" value="${v('button_label')}" placeholder="Shop postcards"></div><div><label for="of-bu">Button link</label><input id="of-bu" type="url" value="${v('button_url')}" placeholder="https://everyprint.ca/shop/"></div></div>
        <div class="actions" style="flex-wrap:wrap"><button class="btn quiet" id="of-prev" type="button">Preview</button><button class="btn quiet" id="of-test" type="button">Send me a test</button><button class="btn" id="of-send" type="button" ${on ? '' : 'disabled'}>Send to ${on} subscriber${on === 1 ? '' : 's'}</button></div>
        <div id="of-msg"></div>
      </div>
      <div><iframe id="of-frame" title="Email preview" style="width:100%;height:620px;border:1px solid var(--line);border-radius:12px;background:#F3F1EC"></iframe></div>
    </div>`, true);
  const data = () => ({ subject: $('#of-subj').value, preheader: $('#of-pre').value, heading: $('#of-head').value, body: $('#of-body').value, button_label: $('#of-bl').value, button_url: $('#of-bu').value.trim() });
  const msg = (t, cls = 'warn') => { $('#of-msg').innerHTML = t ? `<div class="notice ${cls}" style="margin-top:10px">${t}</div>` : ''; };
  const preview = async () => {
    try { const r = await apiPost('subscribers', { action: 'preview', ...data() }); $('#of-frame').srcdoc = r.html; } catch (e) { msg(esc(e.message)); }
  };
  if (from) preview();
  $('#of-prev').addEventListener('click', preview);
  $('#of-test').addEventListener('click', async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try { const r = await apiPost('subscribers', { action: 'test', ...data() }); msg(`Test sent to ${esc(r.to)}. Check how it looks on your phone too.`, 'ok'); preview(); } catch (err) { msg(esc(err.message)); }
    b.disabled = false;
  });
  $('#of-send').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = `Yes, email ${on} people now`; b.classList.add('dangerous'); msg(`This goes out right away to ${on} subscriber${on === 1 ? '' : 's'} and cannot be undone. Send yourself a test first if you have not.`); return; }
    b.disabled = true; b.textContent = 'Sending…';
    try {
      const r = await apiPost('subscribers', { action: 'send', expected: on, ...data() });
      toast(`Sent to ${r.sent} subscriber${r.sent === 1 ? '' : 's'}${r.failed ? `, ${r.failed} failed` : ''}`, !!r.failed);
      closeModal(); await refresh();
    } catch (err) { msg(esc(err.message), 'bad'); b.disabled = false; b.dataset.sure = ''; b.textContent = `Send to ${on} subscribers`; b.classList.remove('dangerous'); }
  });
}

// ---------- Profit split ----------
// Every live order, website and manual, in one place: what came in, what it cost, the cashback given,
// the net profit, and each partner's share so you know what to invoice each month.
const MANUAL_ST = { quote: ['Quote', ''], ordered: ['Ordered', 'warn'], in_production: ['In production', 'warn'], shipped: ['Shipped', 'ok'], delivered: ['Delivered', 'ok'], paid: ['Paid', 'ok'], cancelled: ['Cancelled', 'bad'] };
const MANUAL_LIVE = (r) => !['quote', 'cancelled'].includes(r.status);
const REFERRERS = ['Bashar', 'Lori', 'Stephanie', 'EveryPrint website', 'houseola', 'Other'];
const partners = () => (Array.isArray(S.settings.partner_split) && S.settings.partner_split.length ? S.settings.partner_split : [{ name: 'EveryPrint Inc.', pct: 20 }, { name: 'Lori', pct: 20 }, { name: 'Stephanie', pct: 20 }, { name: 'Bashar / HADLAMAN Inc.', pct: 40 }]);
const shareOf = (net, p) => round2(net * Number(p.pct) / 100);
const ymOf = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
const monthName = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5) - 1, 1).toLocaleDateString('en-CA', { month: 'long', year: 'numeric' });
const shiftYm = (ym, n) => ymOf(new Date(+ym.slice(0, 4), +ym.slice(5) - 1 + n, 1));
const repCut = (id) => round2(S.comm.filter((c) => c.order_id === id && c.kind !== 'payout').reduce((t, c) => t + Number(c.amount), 0));

// One row shape for both kinds of order
function ledger() {
  const web = S.orders.filter((o) => LIVE.includes(o.status)).map((o) => {
    const price = round2(sales(o)), cost = round2(orderCost(o)), cb = round2(Number(o.cashback_earned) || 0), rep = repCut(o.id), fee = round2(Number(o.stripe_fee) || 0);
    const c = custOf(o);
    return { src: 'web', via: o.via || '', id: o.id, ym: ymOf(o.paid_at || o.created_at), day: (o.paid_at || o.created_at), ref: `#${o.order_number}`, customer: o.ship_name || personName(c), company: o.ship_company || '', what: o.order_items.map((i) => i.product_name).join(', '), referred: [c?.referred_by ? repName(c.referred_by) : '', o.via || ''].filter(Boolean).join(', ') || 'EveryPrint website', status: STATUS[o.status]?.[0] || o.status, cost, price, gross: round2(price - cost), cashback: cb, rep, fee, net: round2(price - cost - cb - rep - fee) };
  });
  const man = S.manual.filter(MANUAL_LIVE).map((r) => ({ src: 'manual', id: r.id, ym: r.order_date.slice(0, 7), day: r.order_date + 'T12:00:00', ref: r.ref, customer: r.customer_name, company: r.company || '', what: r.description || '', referred: r.referred_by || '', status: MANUAL_ST[r.status]?.[0] || r.status, cost: round2(Number(r.sinalite_cost) + Number(r.other_cost)), price: Number(r.client_price), gross: Number(r.gross_profit), cashback: Number(r.cashback_amount), rep: Number(r.rep_commission) || 0, fee: Number(r.stripe_fee) || 0, net: Number(r.net_profit) }));
  return [...web, ...man].sort((a, b) => new Date(b.day) - new Date(a.day));
}
function totals(rows) {
  const t = rows.reduce((a, r) => ({ n: a.n + 1, price: a.price + r.price, cost: a.cost + r.cost, gross: a.gross + r.gross, cashback: a.cashback + r.cashback, rep: a.rep + r.rep, fee: a.fee + (r.fee || 0), net: a.net + r.net }), { n: 0, price: 0, cost: 0, gross: 0, cashback: 0, rep: 0, fee: 0, net: 0 });
  for (const k of Object.keys(t)) if (k !== 'n') t[k] = round2(t[k]);
  t.margin = t.price > 0 ? Math.round((t.net / t.price) * 100) : 0;
  return t;
}

let splitYm = ymOf(new Date());
function drawSplit() {
  const all = ledger();
  const rows = all.filter((r) => r.ym === splitYm);
  const t = totals(rows), prev = totals(all.filter((r) => r.ym === shiftYm(splitYm, -1)));
  const P = partners();
  const bashar = totals(rows.filter((r) => /bashar/i.test(r.referred)));
  const fromHouseola = totals(rows.filter((r) => r.via === 'houseola' || /houseola/i.test(r.referred)));
  const quotes = S.manual.filter((r) => r.status === 'quote');
  const delta = prev.net > 0 ? Math.round(((t.net - prev.net) / prev.net) * 100) : null;
  const months = [...Array(12)].map((_, i) => shiftYm(ymOf(new Date()), -i));
  const first = all.length ? all[all.length - 1].ym : ymOf(new Date());
  const hist = months.filter((ym) => ym >= first || ym === splitYm).map((ym) => ({ ym, ...totals(all.filter((r) => r.ym === ym)) }));
  const isNow = splitYm === ymOf(new Date());
  const pctSum = P.reduce((s, p) => s + Number(p.pct), 0);

  V().innerHTML = `
    <div class="toolbar" style="margin-bottom:16px">
      <div class="monthpick"><button class="btn quiet small" type="button" id="sp-prev" aria-label="Previous month">‹</button><b>${monthName(splitYm)}</b><button class="btn quiet small" type="button" id="sp-next" aria-label="Next month" ${isNow ? 'disabled' : ''}>›</button></div>
      <div class="grow"></div>
      <button class="btn quiet small" type="button" id="sp-csv">Export month</button>
      <button class="btn quiet small" type="button" id="sp-pdf">Download PDF</button>
      <button class="btn small" type="button" id="sp-add">Add manual order</button>
    </div>
    ${pctSum !== 100 ? `<div class="notice bad" style="margin-bottom:16px">The partner shares add up to ${pctSum}%, not 100%. Fix them under Split settings below.</div>` : ''}
    <div class="kpis">
      <div class="kpi"><span class="l"><i class="dot"></i>Sales</span><span class="v">${money(t.price)}</span><span class="s">${t.n} order${t.n === 1 ? '' : 's'} · before HST and shipping</span></div>
      <div class="kpi"><span class="l">Print and other costs</span><span class="v">${money(t.cost)}</span><span class="s">SinaLite, shipping and extras</span></div>
      <div class="kpi"><span class="l"><i class="dot g"></i>Net profit</span><span class="v" style="color:var(--ok)">${money(t.net)}</span><span class="s">${t.margin}% margin${delta == null ? '' : ` · <span class="${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}%</span> vs last month`}</span></div>
      <div class="kpi"><span class="l"><i class="dot m"></i>Cashback given</span><span class="v">${money(t.cashback)}</span><span class="s">${t.rep ? `plus ${money(t.rep)} rep commission` : 'credit back to customer accounts'}</span></div>
    </div>
    <section class="panel">
      <div class="panel-h"><div><h2>Who gets what for ${monthName(splitYm)}</h2><p>Net profit split by partner. These are the amounts to invoice for the month.</p></div></div>
      <div class="kpis split-cards">${P.map((p) => `<div class="kpi"><span class="l">${esc(p.name)} · ${+p.pct}%</span><span class="v">${money(shareOf(t.net, p))}</span><span class="s">${money(t.net)} × ${+p.pct}%${p.charges_hst ? ` · invoices ${money(round2(shareOf(t.net, p) * (1 + Number(S.settings.hst_pct ?? 13) / 100)))} with HST` : p.paid_out === false ? ' · stays in the company' : ''}</span></div>`).join('')}</div>
      <p class="small muted" style="margin:12px 0 0">Referred by Bashar this month: <b>${bashar.n} order${bashar.n === 1 ? '' : 's'}</b>, ${money(bashar.price)} in sales, ${money(bashar.net)} net profit. From houseola: <b>${fromHouseola.n} order${fromHouseola.n === 1 ? '' : 's'}</b>, ${money(fromHouseola.price)} in sales, ${money(fromHouseola.net)} net profit.${quotes.length ? ` · ${quotes.length} open quote${quotes.length === 1 ? '' : 's'} not counted yet.` : ''}</p>
    </section>
    <section class="panel">
      <div class="panel-h"><div><h2>Orders in ${monthName(splitYm)}</h2><p>Website orders come in on their own. Add phone, email and walk in orders with "Add manual order".</p></div></div>
      ${rows.length ? `<div class="tw"><table class="t cards"><thead><tr><th>Order</th><th>Customer</th><th>Referred by</th><th class="num">Cost</th><th class="num">Client price</th><th class="num">Cashback</th><th class="num">Stripe fees</th><th class="num">Net profit</th></tr></thead><tbody>
        ${rows.map((r) => `<tr class="click" tabindex="0" ${r.src === 'web' ? `data-o="${r.id}"` : `data-mo="${r.id}"`}>
          <td class="lead"><b>${esc(r.ref)}</b> ${pill(r.src === 'web' ? 'Website' : 'Manual', r.src === 'web' ? '' : 'ok')}<span class="sub">${date(r.day)} · ${esc(r.status)}${r.what ? ' · ' + esc(r.what.slice(0, 60)) : ''}</span></td>
          <td data-l="Customer"><span><b>${esc(r.customer)}</b><span class="sub">${esc(r.company)}</span></span></td>
          <td data-l="Referred by">${esc(r.referred || '')}</td>
          <td data-l="Cost" class="num">${money(r.cost)}</td><td data-l="Client price" class="num">${money(r.price)}</td>
          <td data-l="Cashback" class="num">${r.cashback ? money(r.cashback) : ''}</td>
          <td data-l="Stripe fees" class="num">${r.fee ? money(r.fee) : ''}</td>
          <td data-l="Net profit" class="num" style="font-weight:800;color:var(--ok)">${money(r.net)}</td></tr>`).join('')}
        <tr class="tot"><td class="lead"><b>Total</b></td><td></td><td></td><td data-l="Cost" class="num"><b>${money(t.cost)}</b></td><td data-l="Client price" class="num"><b>${money(t.price)}</b></td><td data-l="Cashback" class="num"><b>${money(t.cashback)}</b></td><td data-l="Stripe fees" class="num"><b>${money(t.fee)}</b></td><td data-l="Net profit" class="num"><b>${money(t.net)}</b></td></tr>
      </tbody></table></div>` : empty('No orders this month yet', '<br>Website orders show up here once paid. Add your manual orders with the button above.')}
    </section>
    ${quotes.length ? `<section class="panel"><div class="panel-h"><div><h2>Open quotes</h2><p>Not counted in profit until you change the status to Ordered.</p></div></div><div class="feed">${quotes.map((r) => `<div class="frow" role="button" tabindex="0" data-mo="${r.id}">${avatar(r.customer_name, r.email)}<div><b>${esc(r.ref)} · ${esc(r.customer_name)}</b><small>${esc(r.description || '')} · ${money(r.client_price)}</small></div><span class="ago">${date(r.order_date + 'T12:00:00')}</span></div>`).join('')}</div></section>` : ''}
    <section class="panel">
      <div class="panel-h"><div><h2>Month by month</h2><p>The health of the company at a glance. Tap a month to open it.</p></div></div>
      <div class="tw"><table class="t cards"><thead><tr><th>Month</th><th class="num">Orders</th><th class="num">Sales</th><th class="num">Net profit</th><th class="num">Margin</th>${P.map((p) => `<th class="num">${esc(p.name.split(' /')[0])}</th>`).join('')}</tr></thead><tbody>
        ${hist.map((h) => `<tr class="click ${h.ym === splitYm ? 'sel' : ''}" tabindex="0" data-ym="${h.ym}"><td class="lead"><b>${monthName(h.ym)}</b></td><td data-l="Orders" class="num">${h.n}</td><td data-l="Sales" class="num">${money(h.price)}</td><td data-l="Net profit" class="num" style="color:var(--ok);font-weight:700">${money(h.net)}</td><td data-l="Margin" class="num">${h.n ? h.margin + '%' : ''}</td>${P.map((p) => `<td data-l="${esc(p.name)}" class="num">${money(shareOf(h.net, p))}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div>
    </section>
    <section class="panel form">
      <div class="panel-h" style="margin:0"><div><h2>Split settings</h2><p>${ME.is_super_admin ? 'Shares must add up to 100%. Changes apply to every month shown here.' : 'Only a super admin can change the split.'}</p></div></div>
      <div class="split-set">${P.map((p, i) => `<div class="row"><div><label for="ps-n${i}">Partner</label><input id="ps-n${i}" type="text" value="${esc(p.name)}" ${ME.is_super_admin ? '' : 'disabled'}></div><div><label for="ps-p${i}">Share of net profit (%)</label><input id="ps-p${i}" type="number" step="0.5" min="0" max="100" value="${+p.pct}" ${ME.is_super_admin ? '' : 'disabled'}></div></div>`).join('')}</div>
      <div class="row"><div><label for="ps-hst">HST on manual orders (%)</label><input id="ps-hst" type="number" step="0.5" value="${+(S.settings.hst_pct ?? 13)}" ${ME.is_super_admin ? '' : 'disabled'}></div><div><label>Default markup on cost</label><input type="text" value="${+S.settings.default_markup_pct}% (change it in Settings)" disabled></div></div>
      <div class="row"><div><label for="ps-hstno">HST number (shown on invoices)</label><input id="ps-hstno" type="text" value="${esc(S.settings.hst_number || '')}" placeholder="123456789 RT0001" ${ME.is_super_admin ? '' : 'disabled'}></div><div><label for="ps-days">Invoices are due in</label><select id="ps-days" ${ME.is_super_admin ? '' : 'disabled'}>${[[0, 'On receipt'], [7, '7 days'], [14, '14 days'], [30, '30 days']].map(([d, l]) => `<option value="${d}" ${d === +(S.settings.invoice_days_due ?? 7) ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <div class="row"><div><label for="ps-fpct">Stripe card fee (%)</label><input id="ps-fpct" type="number" step="0.01" min="0" value="${+(S.settings.stripe_fee_pct ?? 2.9)}" ${ME.is_super_admin ? '' : 'disabled'}><div class="help">Plus a fixed amount per payment. Stripe Canada: 2.9% + $0.30.</div></div><div><label for="ps-ffix">Stripe fixed fee per payment ($)</label><input id="ps-ffix" type="number" step="0.01" min="0" value="${(+(S.settings.stripe_fee_fixed ?? 0.3)).toFixed(2)}" ${ME.is_super_admin ? '' : 'disabled'}></div></div>
      <div class="row"><div><label for="ps-finv">Stripe invoicing fee (% per paid invoice)</label><input id="ps-finv" type="number" step="0.01" min="0" value="${+(S.settings.stripe_invoice_pct ?? 0.4)}" ${ME.is_super_admin ? '' : 'disabled'}><div class="help">Used for estimates. Once Stripe reports the real fee on a paid order, that is used instead.</div></div><div></div></div>
      ${ME.is_super_admin ? '<button class="btn" id="ps-save" type="button" style="justify-self:start">Save split</button>' : ''}
    </section>`;
  bindGo(V());
  $$('tr[data-o]', V()).forEach((r) => r.addEventListener('keydown', (e) => { if (e.key === 'Enter') openOrder(r.dataset.o); }));
  $$('tr[data-ym]', V()).forEach((r) => { const f = () => { splitYm = r.dataset.ym; drawSplit(); }; r.addEventListener('click', f); r.addEventListener('keydown', (e) => { if (e.key === 'Enter') f(); }); });
  $('#sp-prev').addEventListener('click', () => { splitYm = shiftYm(splitYm, -1); drawSplit(); });
  $('#sp-next').addEventListener('click', () => { if (!isNow) { splitYm = shiftYm(splitYm, 1); drawSplit(); } });
  $('#sp-add').addEventListener('click', () => openManual(null));
  $('#sp-pdf').addEventListener('click', async (e) => {
    const b = e.currentTarget; b.disabled = true; b.textContent = 'Making PDF…';
    try { const { profitPdf } = await import('/js/profit-pdf.js'); await profitPdf({ label: monthName(splitYm), rows, t, prev, partners: P, settings: S.settings }); }
    catch (err) { console.error(err); toast('The PDF could not be made. Please try again.', true); }
    b.disabled = false; b.textContent = 'Download PDF';
  });
  $('#sp-csv').addEventListener('click', () => csv(`everyprint-profit-${splitYm}`, [
    ['Order', 'Source', 'Date', 'Status', 'Customer', 'Company', 'What', 'Referred by', 'Cost', 'Client price', 'Gross profit', 'Cashback', 'Rep commission', 'Stripe fees', 'Net profit', ...P.map((p) => `${p.name} ${+p.pct}%`)],
    ...rows.map((r) => [r.ref, r.src === 'web' ? 'Website' : 'Manual', r.day.slice(0, 10), r.status, r.customer, r.company, r.what, r.referred, r.cost, r.price, r.gross, r.cashback, r.rep, r.fee || 0, r.net, ...P.map((p) => shareOf(r.net, p))]),
    ['Total', '', '', '', '', '', '', '', t.cost, t.price, t.gross, t.cashback, t.rep, t.fee, t.net, ...P.map((p) => shareOf(t.net, p))]]));
  $('#ps-save')?.addEventListener('click', async () => {
    const next = P.map((p, i) => ({ ...p, name: $(`#ps-n${i}`).value.trim() || p.name, pct: Number($(`#ps-p${i}`).value) || 0 }));
    const sum = next.reduce((s, p) => s + p.pct, 0);
    if (Math.abs(sum - 100) > 0.001) return toast(`The shares add up to ${sum}%. They need to make 100%.`, true);
    const { error } = await db.from('settings').update({ partner_split: next, hst_pct: Number($('#ps-hst').value) || 0, hst_number: $('#ps-hstno').value.trim() || null, invoice_days_due: Number($('#ps-days').value), stripe_fee_pct: Number($('#ps-fpct').value) || 0, stripe_fee_fixed: Number($('#ps-ffix').value) || 0, stripe_invoice_pct: Number($('#ps-finv').value) || 0, updated_at: new Date().toISOString() }).eq('id', 1);
    if (error) return toast(error.message, true);
    const rateChanged = ['stripe_fee_pct', 'stripe_fee_fixed', 'stripe_invoice_pct'].some((k, i) => Number(S.settings[k]) !== Number($(['#ps-fpct', '#ps-ffix', '#ps-finv'][i]).value));
    if (rateChanged) await db.from('manual_orders').update({ updated_at: new Date().toISOString() }).eq('stripe_fee_actual', false).eq('pay_method', 'card');
    toast('Split saved'); await refresh();
  });
}

// Same math as the database trigger and the spreadsheet
// Stripe's card fee: 2.9% + $0.30 on the full amount charged, plus 0.4% on invoices (rates in Profit split settings)
function stripeFeeEst(total, invoice) {
  if (!(Number(total) > 0)) return 0;
  const pct = Number(S.settings.stripe_fee_pct ?? 2.9) + (invoice ? Number(S.settings.stripe_invoice_pct ?? 0.4) : 0);
  return round2(Number(total) * pct / 100 + Number(S.settings.stripe_fee_fixed ?? 0.3));
}
// Emails the signed in admin a test copy of the invoice. Nothing is made in Stripe.
async function sendTestInvoice(btn, ref) {
  const price = Number($('#mo-price').value);
  if (!(price > 0)) return toast('Add the cost or a client price first.', true);
  btn.disabled = true;
  try {
    const x = await apiPost('invoice-manual', { action: 'test', days: $('#inv-days') ? Number($('#inv-days').value) : +(S.settings.invoice_days_due ?? 7), order: {
      ref: $('#mo-no').value.trim() || ref || 'M-PREVIEW', customer_name: $('#mo-name').value.trim() || 'Customer', company: $('#mo-co').value.trim(), email: $('#mo-email').value.trim(),
      description: $('#mo-what').value.trim() || 'Printing', quantity: $('#mo-qty').value, client_price: price, hst_pct: +(S.settings.hst_pct ?? 13) } });
    if (x.error) throw new Error(x.error);
    toast(`Test invoice sent to ${x.to}. Nothing was created in Stripe.`);
  } catch (e) { toast(e.message, true); }
  btn.disabled = false;
}
function calcManual(v) {
  const mk = v.markup === '' || v.markup == null ? Number(S.settings.default_markup_pct) : Number(v.markup);
  const cost = (Number(v.sinalite) || 0) + (Number(v.other) || 0);
  const price = v.override ? round2(Number(v.price) || 0) : round2(cost * (1 + mk / 100));
  const hst = round2(price * Number(S.settings.hst_pct ?? 13) / 100);
  const gross = round2(price - cost);
  const cashback = round2(Math.max(gross, 0) * Number(v.cb || 0) / 100);
  const rep = v.rep ? round2(Math.max(gross - cashback, 0) * Number(v.repPct || 0) / 100) : 0;
  const total = round2(price + hst);
  const fee = v.pay === 'offline' ? 0 : v.actualFee != null ? Number(v.actualFee) : stripeFeeEst(total, true);
  return { mk, cost, price, hst, total, gross, cashback, rep, fee, net: round2(gross - cashback - rep - fee) };
}
function paintInvoice(r) {
  const el = $('#mo-inv'); if (!el) return;
  const st = r.invoice_status;
  const changed = st === 'open' && r.invoice_amount != null && Math.abs(Number(r.invoice_amount) - Number(r.client_total)) > 0.004;
  const days = +(S.settings.invoice_days_due ?? 7);
  if (!st || st === 'void') {
    el.innerHTML = `<h3>Invoice</h3><p class="small" style="margin:0 0 10px">${st === 'void' ? 'The last invoice was cancelled. ' : ''}Email ${r.email ? `<b>${esc(r.email)}</b>` : 'the customer'} an invoice for <b>${money(r.client_total)}</b> with HST. They pay online by card, Apple Pay or Google Pay, and the order is marked paid on its own.</p>
      <div class="actions"><select id="inv-days" aria-label="Due">${[[0, 'Due on receipt'], [7, 'Due in 7 days'], [14, 'Due in 14 days'], [30, 'Due in 30 days']].map(([d, l]) => `<option value="${d}" ${d === days ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn small" type="button" id="inv-make" ${r.email && Number(r.client_price) > 0 ? '' : 'disabled'}>Email an invoice</button><button class="btn quiet small" type="button" id="inv-test">Send me a test first</button></div>${r.email ? '' : '<p class="small muted" style="margin:8px 0 0">Add an email above and save first.</p>'}`;
  } else if (st === 'open') {
    el.innerHTML = `<h3>Invoice ${esc(r.invoice_number || '')} ${pill('Waiting for payment', 'warn')}</h3>
      <p class="small" style="margin:0 0 10px">${money(r.invoice_amount)} · ${r.invoice_sent_at ? `emailed ${when(r.invoice_sent_at)}` : 'not emailed yet'}${r.invoice_due ? ` · due ${date(r.invoice_due + 'T12:00:00')}` : ''}</p>
      ${changed ? `<p class="small" style="margin:0 0 10px;color:var(--bad)">The order total is now ${money(r.client_total)}. Cancel this invoice and send a new one.</p>` : ''}
      <div class="actions" style="flex-wrap:wrap"><a class="btn quiet small" href="${esc(r.invoice_url)}" target="_blank" rel="noopener">Open invoice</a><button class="btn quiet small" type="button" id="inv-copy">Copy pay link</button><button class="btn quiet small" type="button" id="inv-resend">Send a reminder</button><button class="btn quiet small" type="button" id="inv-off">Mark paid (e-Transfer, cash)</button><button class="btn quiet small" type="button" id="inv-void">Cancel invoice</button></div>`;
  } else {
    el.innerHTML = `<h3>Invoice ${esc(r.invoice_number || '')} ${pill('Paid', 'ok')}</h3><p class="small" style="margin:0">${money(r.invoice_amount)} paid ${r.paid_at ? when(r.paid_at) : ''}${r.paid_via ? ` · ${esc(r.paid_via)}` : ''}</p>${r.invoice_url ? `<div class="actions" style="margin-top:10px"><a class="btn quiet small" href="${esc(r.invoice_url)}" target="_blank" rel="noopener">Open invoice</a>${r.invoice_pdf ? `<a class="btn quiet small" href="${esc(r.invoice_pdf)}" target="_blank" rel="noopener">PDF</a>` : ''}</div>` : ''}`;
  }
  const call = async (btn, body, ok) => {
    btn.disabled = true;
    try { const x = await apiPost('invoice-manual', { id: r.id, ...body }); if (x.error) throw new Error(x.error); toast(typeof ok === 'function' ? ok(x) : ok); closeModal(); await refresh(); }
    catch (e) { btn.disabled = false; toast(e.message, true); }
  };
  $('#inv-test')?.addEventListener('click', (e) => sendTestInvoice(e.target, r.ref));
  $('#inv-make')?.addEventListener('click', (e) => call(e.target, { action: 'create', days: Number($('#inv-days').value) }, (x) => x.sent ? `Invoice ${x.invoice_number} emailed to ${r.email}.` : `Invoice ${x.invoice_number} made, but the email could not be sent. Use "Copy pay link".`));
  $('#inv-resend')?.addEventListener('click', (e) => call(e.target, { action: 'resend' }, 'Reminder sent.'));
  $('#inv-copy')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(r.invoice_url); toast('Pay link copied. Paste it in a text or email.'); } catch { window.prompt('Copy this pay link:', r.invoice_url); } });
  $('#inv-off')?.addEventListener('click', (e) => { const via = window.prompt('How did they pay? (for example e-Transfer, cheque or cash)', 'e-Transfer'); if (via) call(e.target, { action: 'paid-offline', via }, 'Marked paid.'); });
  $('#inv-void')?.addEventListener('click', (e) => { if (window.confirm(`Cancel invoice ${r.invoice_number}? The customer can no longer pay it. You can send a new one after.`)) call(e.target, { action: 'void' }, 'Invoice cancelled.'); });
}
function openManual(id, preset = {}) {
  const r = id ? S.manual.find((x) => x.id === id) : null;
  if (id && !r) return toast('That order could not be found.', true);
  const today = new Date(); const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const v = (k, d = '') => esc(r?.[k] ?? d);
  const custs = customers().slice().sort((a, b) => personName(a).localeCompare(personName(b)));
  const refs = [...REFERRERS, ...S.people.filter((p) => p.is_rep).map(personName)].filter((x, i, a) => a.indexOf(x) === i);
  if (r?.referred_by && !refs.includes(r.referred_by)) refs.push(r.referred_by);
  openModal(`${head(r ? `Order ${esc(r.ref)}` : 'Add a manual order', r ? `Added ${when(r.created_at)}${r.last_emailed_at ? ` · customer last emailed ${when(r.last_emailed_at)}` : ''}` : 'For orders taken by phone, email or in person, or past orders')}
    <div class="form">
      <div class="row"><div><label for="mo-date">Date</label><input id="mo-date" type="date" value="${v('order_date', iso)}"></div><div><label for="mo-status">Status</label><select id="mo-status">${Object.entries(MANUAL_ST).map(([k, [l]]) => `<option value="${k}" ${(r?.status || 'ordered') === k ? 'selected' : ''}>${l}</option>`).join('')}</select><div class="help">Quotes and cancelled orders are not counted in profit.</div></div></div>
      <div><label for="mo-acct">Customer account (optional)</label><select id="mo-acct"><option value="">No account, or not sure</option>${custs.map((p) => `<option value="${p.id}" ${r?.agent_id === p.id ? 'selected' : ''}>${esc(personName(p))} · ${esc(p.email)}</option>`).join('')}</select><div class="help">Pick their account to fill in their details. Cashback only goes on their account as credit when one is picked.</div><p id="mo-invrow" hidden style="margin:8px 0 0"><button class="btn quiet small" type="button" id="mo-invacct">Invite them to create an account</button> <span class="small muted">Uses the name and email below, and links this order.</span></p></div>
      <div class="row"><div><label for="mo-name">Customer name</label><input id="mo-name" type="text" value="${v('customer_name')}" required></div><div><label for="mo-co">Company</label><input id="mo-co" type="text" value="${v('company')}"></div></div>
      <div class="row"><div><label for="mo-email">Email</label><input id="mo-email" type="email" value="${v('email')}"></div><div><label for="mo-phone">Phone</label><input id="mo-phone" type="tel" value="${v('phone')}"></div></div>
      <div class="row"><div><label for="mo-what">What they ordered</label><input id="mo-what" type="text" value="${v('description')}" placeholder="e.g. Postcards 6x9, 14pt gloss"></div><div><label for="mo-qty">Quantity</label><input id="mo-qty" type="number" min="0" step="1" value="${v('quantity')}"></div></div>
      <div class="row"><div><label for="mo-ref">Referred by</label><select id="mo-ref"><option value="">Nobody in particular</option>${refs.map((x) => `<option ${r?.referred_by === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div><div><label for="mo-no">Order number</label><input id="mo-no" type="text" value="${v('ref')}" placeholder="Made for you if blank"></div></div>
      <div class="row"><div><label for="mo-sl">SinaLite cost ($)</label><input id="mo-sl" type="number" min="0" step="0.01" value="${v('sinalite_cost')}" inputmode="decimal"></div><div><label for="mo-oth">Shipping and other costs ($)</label><input id="mo-oth" type="number" min="0" step="0.01" value="${r ? v('other_cost') : ''}" inputmode="decimal"></div></div>
      <div class="row"><div><label for="mo-mk">Markup on cost (%)</label><input id="mo-mk" type="number" step="0.5" value="${r?.markup_pct ?? ''}" placeholder="${+S.settings.default_markup_pct} (default)"></div><div><label for="mo-price">Client price ($)</label><input id="mo-price" type="number" min="0" step="0.01" inputmode="decimal"><label class="check small" style="margin-top:6px"><input type="checkbox" id="mo-ovr" ${r?.price_override ? 'checked' : ''}> Set the price by hand</label></div></div>
      <div class="row"><div><label for="mo-cb">Cashback</label><select id="mo-cb">${[[0, 'None'], [2, '2% of profit'], [5, '5% of profit']].map(([k, l]) => `<option value="${k}" ${Number(r?.cashback_pct || 0) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div><label for="mo-pay">How they pay</label><select id="mo-pay"><option value="card" ${r?.pay_method !== 'offline' ? 'selected' : ''}>Card through Stripe (fees come off profit)</option><option value="offline" ${r?.pay_method === 'offline' ? 'selected' : ''}>e-Transfer, cheque or cash (no fees)</option></select></div></div>
      <div><label for="mo-notes">Notes</label><input id="mo-notes" type="text" value="${v('notes')}"></div>
      <div class="row"><div><label for="mo-rep">Sales rep who gets a cut</label><select id="mo-rep"><option value="">No rep commission</option>${S.people.filter((p) => p.is_rep || p.id === r?.rep_id).map((p) => `<option value="${p.id}" data-pct="${+(p.rep_commission_pct ?? 25)}" ${r?.rep_id === p.id ? 'selected' : ''}>${esc(personName(p))} (${+(p.rep_commission_pct ?? 25)}%)</option>`).join('')}</select><div class="help">Their cut comes off the profit after cashback, before the partner split, and is added to their balance in Sales reps.</div></div><div><label for="mo-reppct">Their commission (% of profit)</label><input id="mo-reppct" type="number" min="0" max="100" step="0.5" value="${r?.rep_id ? +r.rep_pct : ''}" placeholder="Pick a rep first" ${r?.rep_id ? '' : 'disabled'}></div></div>
      <div class="row" id="mo-shiprow"><div><label for="mo-track">Tracking number</label><input id="mo-track" type="text" value="${v('tracking_number')}" placeholder="Paste it from the SinaLite email"><div class="help">Set the status to Shipped and the customer gets it by email.</div></div><div><label for="mo-turl">Tracking link (optional)</label><input id="mo-turl" type="text" inputmode="url" value="${v('tracking_url')}" placeholder="We pick the carrier for you if blank"></div></div>
      <label class="check" id="mo-mailrow" hidden><input type="checkbox" id="mo-mail"> <span id="mo-mailtxt"></span></label>
      ${r ? `<div class="box" id="mo-inv"></div>` : `<label class="check"><input type="checkbox" id="mo-invnew"> <span>Email them an invoice to pay online <span class="muted">(card, Apple Pay or Google Pay, due in ${+(S.settings.invoice_days_due ?? 7)} days)</span></span></label><p style="margin:-4px 0 0"><button class="btn quiet small" type="button" id="mo-invtest">Send me a test invoice first</button> <span class="small muted">Only you get it. Nothing is created in Stripe.</span></p>`}
      <div class="box" id="mo-sum" aria-live="polite"></div>
      <div class="actions"><button class="btn" id="mo-save" type="button">${r ? 'Save changes' : 'Add order'}</button>${r ? '<button class="btn quiet small" id="mo-del" type="button" style="margin-left:auto">Delete</button>' : ''}</div>
    </div>`);
  const price = $('#mo-price');
  if (!r && preset.agentId) { $('#mo-acct').value = preset.agentId; setTimeout(() => $('#mo-acct').dispatchEvent(new Event('change')), 0); }
  if (r) price.value = Number(r.client_price).toFixed(2);
  const read = () => ({ sinalite: $('#mo-sl').value, other: $('#mo-oth').value, markup: $('#mo-mk').value, override: $('#mo-ovr').checked, price: price.value, cb: $('#mo-cb').value, rep: $('#mo-rep').value, repPct: $('#mo-reppct').value, pay: $('#mo-pay').value, actualFee: r?.stripe_fee_actual && $('#mo-pay').value === 'card' ? r.stripe_fee : null });
  const paint = () => {
    const c = calcManual(read());
    price.readOnly = !$('#mo-ovr').checked;
    if (!$('#mo-ovr').checked) price.value = c.cost ? c.price.toFixed(2) : '';
    const linked = !!$('#mo-acct').value;
    $('#mo-sum').innerHTML = `<div class="kv">
      <span>Client price</span><b>${money(c.price)}</b>
      <span>HST ${+(S.settings.hst_pct ?? 13)}%</span><b>${money(c.hst)}</b>
      <span>Invoice total</span><b>${money(c.total)}</b>
      <span>Gross profit</span><b>${money(c.gross)}${c.price ? ` (${Math.round((c.gross / c.price) * 100)}% margin)` : ''}</b>
      <span>Cashback</span><b>${money(c.cashback)}${c.cashback && !linked ? ' · not credited, no account picked' : ''}</b>
      ${c.rep ? `<span>Rep commission, ${esc($('#mo-rep').selectedOptions[0].text.replace(/ \(.*\)$/, ''))} ${+$('#mo-reppct').value || 0}%</span><b>${money(c.rep)}</b>` : ''}
      <span>Stripe fees${c.fee ? (r?.stripe_fee_actual && $('#mo-pay').value === 'card' ? ', actual' : ', estimate') : ''}</span><b>${c.fee ? money(c.fee) : 'None'}</b>
      <span>Net profit</span><b style="color:var(--ok)">${money(c.net)}</b>
      ${partners().map((p) => `<span>${esc(p.name)} ${+p.pct}%</span><b>${money(shareOf(c.net, p))}</b>`).join('')}
    </div>${c.gross < 0 ? '<p class="small" style="color:var(--bad);margin:8px 0 0">This price is below cost.</p>' : ''}`;
  };
  const EV = { ordered: 'received', in_production: 'production', shipped: 'shipped', cancelled: 'cancelled' };
  const mailEvent = () => { const st = $('#mo-status').value; if (r && r.status === st && !(st === 'shipped' && $('#mo-track').value.trim() !== (r.tracking_number || ''))) return null; if (!r && st !== 'ordered' && st !== 'in_production' && st !== 'shipped') return null; return EV[st] || null; };
  const mailPaint = () => {
    const ev = mailEvent(), to = $('#mo-email').value.trim();
    const label = { received: 'Email them a copy of this order', production: 'Email them that it is in production', shipped: 'Email them that it shipped, with tracking', cancelled: 'Email them that it was cancelled' }[ev];
    $('#mo-mailrow').hidden = !ev;
    if (ev) {
      $('#mo-mailtxt').innerHTML = to ? `${label} <span class="muted">(${esc(to)})</span>` : `${label} <span class="muted">(add an email above first)</span>`;
      $('#mo-mail').disabled = !to;
      if (!to) $('#mo-mail').checked = false;
      else if ($('#mo-mail').dataset.ev !== ev) { $('#mo-mail').checked = ev !== 'received' || !r && $('#mo-date').value >= iso; $('#mo-mail').dataset.ev = ev; }
    }
    if ($('#mo-status').value === 'shipped' && !$('#mo-track').value.trim()) $('#mo-track').placeholder = 'Add tracking so the customer can follow it';
  };
  ['#mo-status', '#mo-email', '#mo-track', '#mo-date', '#mo-acct'].forEach((x) => { $(x).addEventListener('input', mailPaint); $(x).addEventListener('change', mailPaint); });
  if (!r) {
    const invPaint = () => { const ok = !!$('#mo-email').value.trim() && $('#mo-status').value !== 'quote'; $('#mo-invnew').disabled = !ok; if (!ok) $('#mo-invnew').checked = false; };
    ['#mo-email', '#mo-status'].forEach((x) => { $(x).addEventListener('input', invPaint); $(x).addEventListener('change', invPaint); }); invPaint();
    $('#mo-invnew').addEventListener('change', () => { if ($('#mo-invnew').checked && $('#mo-mailtxt').textContent.startsWith('Email them a copy')) $('#mo-mail').checked = false; });
  }
  if (r) paintInvoice(r); else $('#mo-invtest').addEventListener('click', (e) => sendTestInvoice(e.target, null));
  setTimeout(mailPaint, 10);
  ['#mo-sl', '#mo-oth', '#mo-mk', '#mo-price', '#mo-cb', '#mo-ovr', '#mo-acct', '#mo-reppct', '#mo-pay'].forEach((s) => { $(s).addEventListener('input', paint); $(s).addEventListener('change', paint); });
  $('#mo-rep').addEventListener('change', () => {
    const o = $('#mo-rep').selectedOptions[0], on = !!$('#mo-rep').value;
    $('#mo-reppct').disabled = !on; $('#mo-reppct').placeholder = on ? '' : 'Pick a rep first';
    $('#mo-reppct').value = on ? o.dataset.pct : '';
    if (on && !$('#mo-ref').value) { const n = o.text.replace(/ \(.*\)$/, ''); if (![...$('#mo-ref').options].some((x) => x.value === n)) $('#mo-ref').add(new Option(n, n)); $('#mo-ref').value = n; }
    paint();
  });
  // No account yet: invite them from here and pick the new account
  const invRow = () => { const ok = !$('#mo-acct').value && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($('#mo-email').value.trim()) && !!$('#mo-name').value.trim(); $('#mo-invrow').hidden = !ok; };
  ['#mo-acct', '#mo-email', '#mo-name'].forEach((x) => { $(x).addEventListener('input', invRow); $(x).addEventListener('change', invRow); }); invRow();
  $('#mo-invacct').addEventListener('click', async (e) => {
    e.target.disabled = true; e.target.textContent = 'Sending invite…';
    try {
      const x = await inviteClient({ name: $('#mo-name').value.trim(), email: $('#mo-email').value.trim(), company: $('#mo-co').value.trim(), phone: $('#mo-phone').value.trim(), rep_id: $('#mo-rep').value || null, link_orders: true });
      const p = S.people.find((q) => q.id === x.id);
      if (p && ![...$('#mo-acct').options].some((o) => o.value === p.id)) $('#mo-acct').add(new Option(`${personName(p)} · ${p.email}`, p.id));
      $('#mo-acct').value = x.id; $('#mo-acct').dispatchEvent(new Event('change'));
    } catch (err) { toast(err.message, true); }
    e.target.disabled = false; e.target.textContent = 'Invite them to create an account';
  });
  $('#mo-acct').addEventListener('change', () => {
    const p = S.people.find((x) => x.id === $('#mo-acct').value); if (!p) return;
    if (!$('#mo-name').value) $('#mo-name').value = p.full_name || '';
    if (!$('#mo-email').value) $('#mo-email').value = p.email || '';
    if (!$('#mo-phone').value) $('#mo-phone').value = p.phone || '';
    if (!$('#mo-co').value) $('#mo-co').value = p.brokerage || '';
    if (!$('#mo-rep').value && p.referred_by && [...$('#mo-rep').options].some((o) => o.value === p.referred_by)) { $('#mo-rep').value = p.referred_by; $('#mo-rep').dispatchEvent(new Event('change')); }
    if (!$('#mo-ref').value && p.referred_by) { const n = repName(p.referred_by); if (![...$('#mo-ref').options].some((o) => o.value === n)) $('#mo-ref').add(new Option(n, n)); $('#mo-ref').value = n; }
  });
  paint();
  $('#mo-save').addEventListener('click', async (e) => {
    const name = $('#mo-name').value.trim(); const sl = $('#mo-sl').value;
    if (!name) return toast('Add the customer name.', true);
    if (sl === '' && !$('#mo-ovr').checked) return toast('Add the SinaLite cost.', true);
    const c = calcManual(read());
    const row = {
      order_date: $('#mo-date').value || iso, status: $('#mo-status').value, agent_id: $('#mo-acct').value || null,
      customer_name: name, company: $('#mo-co').value.trim() || null, email: $('#mo-email').value.trim() || null, phone: $('#mo-phone').value.trim() || null,
      description: $('#mo-what').value.trim() || null, quantity: $('#mo-qty').value === '' ? null : Math.round(Number($('#mo-qty').value)),
      referred_by: $('#mo-ref').value || null, ref: $('#mo-no').value.trim() || null,
      sinalite_cost: Number(sl) || 0, other_cost: Number($('#mo-oth').value) || 0,
      markup_pct: $('#mo-mk').value === '' ? null : Number($('#mo-mk').value),
      price_override: $('#mo-ovr').checked, client_price: c.price, hst_pct: Number(S.settings.hst_pct ?? 13),
      cashback_pct: Number($('#mo-cb').value), notes: $('#mo-notes').value.trim() || null,
      pay_method: $('#mo-pay').value,
      rep_id: $('#mo-rep').value || null, rep_pct: $('#mo-rep').value ? Math.min(100, Math.max(0, Number($('#mo-reppct').value) || 0)) : 0,
      tracking_number: $('#mo-track').value.trim() || null, tracking_url: $('#mo-turl').value.trim() || null,
    };
    if (row.status === 'shipped' && !(r?.shipped_at)) row.shipped_at = new Date().toISOString();
    const wantInv = !r && $('#mo-invnew')?.checked;
    let ev = !$('#mo-mailrow').hidden && $('#mo-mail').checked ? mailEvent() : null;
    if (wantInv && ev === 'received') ev = null;
    e.target.disabled = true;
    const { data: saved, error } = r ? await db.from('manual_orders').update(row).eq('id', r.id).select().single() : await db.from('manual_orders').insert(row).select().single();
    if (error) { e.target.disabled = false; return toast(error.message, true); }
    let mailed = null;
    if (ev && saved?.id) { try { mailed = (await apiPost('notify-manual', { id: saved.id, event: ev })).ok; } catch { mailed = false; } }
    let msg = r ? 'Order saved.' : 'Order added.';
    if (wantInv && saved?.id) {
      try { const x = await apiPost('invoice-manual', { id: saved.id, action: 'create' }); if (x.error) throw new Error(x.error); msg += x.sent ? ` Invoice ${x.invoice_number} emailed.` : ` Invoice ${x.invoice_number} made, but the email could not be sent.`; }
      catch (err) { msg += ` The invoice could not be made: ${err.message}`; mailed = false; }
    }
    toast(mailed === false ? `${msg} The email to the customer could not be sent.` : mailed ? `${msg} The customer was emailed.` : msg, mailed === false); closeModal();
    splitYm = row.order_date.slice(0, 7);
    await refresh();
  });
  $('#mo-del')?.addEventListener('click', async () => {
    if (!window.confirm(`Delete order ${r.ref} for ${r.customer_name}? This can't be undone${Number(r.cashback_amount) && r.agent_id ? ', and the cashback credit on their account is taken back' : ''}.`)) return;
    const { error } = await db.from('manual_orders').delete().eq('id', r.id);
    if (error) return toast(error.message, true);
    toast('Order deleted'); closeModal(); await refresh();
  });
}

// ---------- Payouts ----------
// Each month's orders are paid out on the 1st of the next month. Partners who charge HST (HADLAMAN Inc.)
// are owed their share plus HST. EveryPrint Inc.'s share stays in the company.
const payees = () => partners().map((p, i) => ({ ...p, key: p.key || `p${i}` })).filter((p) => p.paid_out !== false);
const ymFirst = (ym) => `${ym}-01`;
const dueDate = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5), 1); // the 1st of the following month
const dueLabel = (ym) => dueDate(ym).toLocaleDateString('en-CA', { month: 'long', day: 'numeric', year: 'numeric' });
function owedFor(ym, p, net) {
  const share = shareOf(net, p);
  const hst = p.charges_hst ? round2(share * Number(S.settings.hst_pct ?? 13) / 100) : 0;
  const paid = round2(S.payouts.filter((x) => x.period.slice(0, 7) === ym && x.partner_key === p.key).reduce((t, x) => t + Number(x.amount), 0));
  const due = round2(share + hst);
  return { share, hst, due, paid, left: round2(due - paid) };
}
let payYm = shiftYm(ymOf(new Date()), -1);
function drawPayouts() {
  const all = ledger();
  const netOf = (ym) => totals(all.filter((r) => r.ym === ym)).net;
  const P = payees(), kept = partners().filter((p) => p.paid_out === false);
  const net = netOf(payYm);
  const isOpen = payYm === ymOf(new Date());
  const overdue = !isOpen && new Date() >= dueDate(payYm);
  const first = all.length ? all[all.length - 1].ym : payYm;
  const months = [...Array(12)].map((_, i) => shiftYm(ymOf(new Date()), -i)).filter((ym) => ym >= first || ym === payYm);
  const outstanding = months.filter((ym) => ym !== ymOf(new Date())).reduce((s, ym) => s + P.reduce((t, p) => t + Math.max(0, owedFor(ym, p, netOf(ym)).left), 0), 0);

  V().innerHTML = `
    <div class="toolbar" style="margin-bottom:16px">
      <div class="monthpick"><button class="btn quiet small" type="button" id="po-prev" aria-label="Previous month">‹</button><b>${monthName(payYm)}</b><button class="btn quiet small" type="button" id="po-next" aria-label="Next month" ${isOpen ? 'disabled' : ''}>›</button></div>
      <div class="grow"></div>
      <button class="btn quiet small" type="button" id="po-csv">Export payouts</button>
    </div>
    <div class="notice ${isOpen ? 'info' : overdue && P.some((p) => owedFor(payYm, p, net).left > 0.004) ? 'warn' : 'ok'}" style="margin-bottom:16px">
      ${isOpen ? `${monthName(payYm)} is still open. These amounts grow as orders come in and are paid out on <b>${dueLabel(payYm)}</b>.` : `Orders from ${monthName(payYm)} are paid out on <b>${dueLabel(payYm)}</b>. Net profit for the month: <b>${money(net)}</b>.`}
    </div>
    <div class="kpis">${P.map((p) => { const o = owedFor(payYm, p, net); const done = o.due > 0 && o.left <= 0.004; return `
      <div class="kpi">
        <span class="l">${esc(p.name)} · ${+p.pct}%${p.charges_hst ? ' + HST' : ''}</span>
        <span class="v" style="${done ? 'color:var(--ok)' : ''}">${money(done ? o.paid : o.left)}</span>
        <span class="s">${done ? `Paid in full · ${money(o.due)}` : o.paid > 0 ? `Left to pay of ${money(o.due)} · ${money(o.paid)} paid` : o.due > 0 ? (isOpen ? `So far · paid out ${dueLabel(payYm)}` : overdue ? `<span class="down">Overdue, was due ${dueLabel(payYm)}</span>` : `Due ${dueLabel(payYm)}`) : 'Nothing owed'}</span>
        <span class="s">${money(o.share)} share${p.charges_hst ? ` + ${money(o.hst)} HST` : ''}</span>
        ${!done && o.due > 0 ? `<button class="btn small" type="button" data-pay="${esc(p.key)}" style="margin-top:10px;justify-self:start">${isOpen ? 'Record a payout' : 'Record payout'}</button>` : ''}
      </div>`; }).join('')}
      ${kept.map((p) => `<div class="kpi" style="background:var(--mist);border-color:transparent"><span class="l">${esc(p.name)} · ${+p.pct}%</span><span class="v">${money(shareOf(net, p))}</span><span class="s">Stays in the company, nothing to pay out</span></div>`).join('')}
    </div>
    <section class="panel">
      <div class="panel-h"><div><h2>Month by month</h2><p>${outstanding > 0.004 ? `<b>${money(outstanding)}</b> still to pay for past months.` : 'Everyone is paid up for past months.'} Tap a month to open it.</p></div></div>
      <div class="tw"><table class="t cards"><thead><tr><th>Orders in</th><th>Paid out on</th><th class="num">Net profit</th>${P.map((p) => `<th class="num">${esc(p.name.split(' /')[0])}</th>`).join('')}</tr></thead><tbody>
        ${months.map((ym) => { const n = netOf(ym); const open = ym === ymOf(new Date()); return `<tr class="click ${ym === payYm ? 'sel' : ''}" tabindex="0" data-pym="${ym}">
          <td class="lead"><b>${monthName(ym)}</b>${open ? ' ' + pill('Open') : ''}</td><td data-l="Paid out on">${dueLabel(ym)}</td>
          <td data-l="Net profit" class="num">${money(n)}</td>
          ${P.map((p) => { const o = owedFor(ym, p, n); const st = o.due <= 0 ? '' : o.left <= 0.004 ? pill('Paid', 'ok') : open ? '' : new Date() >= dueDate(ym) ? pill(`${money(o.left)} due`, 'bad') : pill('Due', 'warn'); return `<td data-l="${esc(p.name)}" class="num">${money(o.due)}<span class="sub">${st}</span></td>`; }).join('')}
        </tr>`; }).join('')}
      </tbody></table></div>
    </section>
    <section class="panel">
      <div class="panel-h"><div><h2>Payouts recorded</h2><p>Every e-Transfer, cheque or invoice payment, newest first.</p></div></div>
      ${S.payouts.length ? `<div class="tw"><table class="t cards"><thead><tr><th>Paid on</th><th>To</th><th>For</th><th>How</th><th class="num">Amount</th><th></th></tr></thead><tbody>
        ${S.payouts.map((x) => `<tr><td class="lead"><b>${date(x.paid_on + 'T12:00:00')}</b>${x.note ? `<span class="sub">${esc(x.note)}</span>` : ''}</td><td data-l="To">${esc(partners().find((p) => p.key === x.partner_key)?.name || x.partner_key)}</td><td data-l="For">${monthName(x.period.slice(0, 7))}</td><td data-l="How">${esc(x.method || '')}</td><td data-l="Amount" class="num"><b>${money(x.amount)}</b>${Number(x.hst) ? `<span class="sub">incl. ${money(x.hst)} HST</span>` : ''}</td><td style="justify-content:flex-end">${ME.is_super_admin ? `<button class="btn quiet small" type="button" data-podel="${x.id}" aria-label="Delete payout">✕</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>` : empty('No payouts recorded yet', `<br>Orders from each month are paid out on the 1st of the next month. Record each payment here so everyone can see what is paid.`)}
    </section>`;
  $('#po-prev').addEventListener('click', () => { payYm = shiftYm(payYm, -1); drawPayouts(); });
  $('#po-next').addEventListener('click', () => { if (!isOpen) { payYm = shiftYm(payYm, 1); drawPayouts(); } });
  $$('tr[data-pym]', V()).forEach((r) => { const f = () => { payYm = r.dataset.pym; drawPayouts(); }; r.addEventListener('click', f); r.addEventListener('keydown', (e) => { if (e.key === 'Enter') f(); }); });
  $('#po-csv').addEventListener('click', () => csv('everyprint-payouts', [['Paid on', 'To', 'For month', 'Method', 'Amount', 'HST included', 'Note'], ...S.payouts.map((x) => [x.paid_on, partners().find((p) => p.key === x.partner_key)?.name || x.partner_key, x.period.slice(0, 7), x.method, x.amount, x.hst, x.note])]));
  $$('[data-podel]', V()).forEach((b) => b.addEventListener('click', async () => {
    if (!window.confirm('Delete this payout record? This can\'t be undone.')) return;
    const { error } = await db.from('partner_payouts').delete().eq('id', b.dataset.podel);
    if (error) return toast(error.message, true);
    toast('Payout deleted'); await refresh();
  }));
  $$('[data-pay]', V()).forEach((b) => b.addEventListener('click', () => {
    const p = P.find((x) => x.key === b.dataset.pay); const o = owedFor(payYm, p, net);
    const today = new Date(); const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    openModal(`${head(`Pay ${esc(p.name)}`, `For ${monthName(payYm)} orders · ${money(o.left)} left to pay`)}
      <div class="form">
        <div class="row"><div><label for="po-amt">Amount paid ($)${p.charges_hst ? ', HST included' : ''}</label><input id="po-amt" type="number" step="0.01" min="0" inputmode="decimal" value="${o.left > 0 ? o.left.toFixed(2) : ''}"></div><div><label for="po-date">Paid on</label><input id="po-date" type="date" value="${iso}"></div></div>
        <div class="row"><div><label for="po-how">How</label><select id="po-how"><option>e-Transfer</option><option>Cheque</option><option>Bank transfer</option><option>Cash</option><option>Other</option></select></div><div><label for="po-note">Note (optional)</label><input id="po-note" type="text" placeholder="${p.charges_hst ? 'e.g. HADLAMAN invoice number' : 'e.g. e-Transfer reference'}"></div></div>
        ${p.charges_hst ? `<p class="small muted" style="margin:0" id="po-hst"></p>` : ''}
        <button class="btn" id="po-save" type="button" style="justify-self:start">Save payout</button>
      </div>`);
    const rate = Number(S.settings.hst_pct ?? 13) / 100;
    const hstOf = () => p.charges_hst ? round2((Number($('#po-amt').value) || 0) * rate / (1 + rate)) : 0;
    const paintH = () => { if ($('#po-hst')) $('#po-hst').textContent = `That includes ${money(hstOf())} HST.`; };
    $('#po-amt').addEventListener('input', paintH); paintH();
    $('#po-save').addEventListener('click', async (e) => {
      const amt = round2(Number($('#po-amt').value));
      if (!(amt > 0)) return toast('Enter the amount you paid.', true);
      e.target.disabled = true;
      const { error } = await db.from('partner_payouts').insert({ period: ymFirst(payYm), partner_key: p.key, amount: amt, hst: hstOf(), paid_on: $('#po-date').value || iso, method: $('#po-how').value, note: $('#po-note').value.trim() || null });
      if (error) { e.target.disabled = false; return toast(error.message, true); }
      toast('Payout recorded'); closeModal(); await refresh();
    });
  }));
}

// ---------- Sales reps ----------
function repTotals(id) {
  const rows = S.comm.filter((c) => c.rep_id === id);
  const earned = rows.filter((c) => c.kind !== 'payout').reduce((s, c) => s + Number(c.amount), 0);
  const paid = -rows.filter((c) => c.kind === 'payout').reduce((s, c) => s + Number(c.amount), 0);
  return { earned: round2(earned), paid: round2(paid), owing: round2(earned - paid), rows };
}
function drawReps() {
  const reps = S.people.filter((a) => a.is_rep);
  const owing = reps.reduce((s, r) => s + repTotals(r.id).owing, 0);
  V().innerHTML = `
    <div class="kpis">
      <div class="kpi"><span class="l">Sales reps</span><span class="v">${reps.length}</span></div>
      <div class="kpi"><span class="l">Customers they brought in</span><span class="v">${S.people.filter((p) => p.referred_by).length}</span></div>
      <div class="kpi"><span class="l">Commission earned</span><span class="v">${money(reps.reduce((s, r) => s + repTotals(r.id).earned, 0))}</span></div>
      <div class="kpi ${owing > 0 ? 'alert' : ''}"><span class="l">Owing to reps</span><span class="v">${money(owing)}</span></div>
    </div>
    <section class="panel">
      <div class="panel-h"><div><h2>Reps</h2><p>Commission is a share of your profit (sales minus print cost and the customer's 2% credit). It is added when an order goes to production and reversed if it is cancelled.</p></div></div>
      ${reps.length ? `<div class="tw"><table class="t cards"><thead><tr><th>Rep</th><th>Code</th><th class="num">Rate</th><th class="num">Customers</th><th class="num">Earned</th><th class="num">Paid</th><th class="num">Owing</th><th></th></tr></thead><tbody>
        ${reps.map((r) => { const t = repTotals(r.id); return `<tr>
          <td class="lead"><div class="who">${avatar(r.full_name, r.email)}<div><b>${esc(personName(r))}</b><span class="sub">${esc(r.email || '')}</span></div></div></td>
          <td data-l="Code"><span class="mono">${esc(r.rep_code || '')}</span></td><td data-l="Rate" class="num">${+r.rep_commission_pct}%</td>
          <td data-l="Customers" class="num">${S.people.filter((a) => a.referred_by === r.id).length}</td>
          <td data-l="Earned" class="num">${money(t.earned)}</td><td data-l="Paid" class="num">${money(t.paid)}</td><td data-l="Owing" class="num" style="font-weight:800;color:var(--ok)">${money(t.owing)}</td>
          <td style="white-space:nowrap;justify-content:flex-end"><button class="btn small" type="button" data-pay="${r.id}">Record payout</button> <button class="btn quiet small" type="button" data-c="${r.id}">Edit</button></td></tr>`; }).join('')}</tbody></table></div>`
      : empty('No sales reps yet', '<br>Have them create an account, then open them in Customers and tick "This person is a sales rep".')}
    </section>
    ${S.comm.length ? `<section class="panel"><div class="panel-h"><h2>Commission history</h2></div><div class="tw"><table class="t cards"><thead><tr><th>Date</th><th>Rep</th><th>What</th><th class="num">Profit</th><th class="num">Amount</th></tr></thead><tbody>
      ${S.comm.slice(0, 300).map((c) => `<tr><td data-l="Date">${date(c.created_at)}</td><td data-l="Rep">${esc(repName(c.rep_id))}</td><td data-l="What">${esc(c.note || c.kind)}</td><td data-l="Profit" class="num">${c.profit != null ? money(c.profit) : ''}</td><td data-l="Amount" class="num">${money(c.amount)}</td></tr>`).join('')}
    </tbody></table></div></section>` : ''}`;
  bindGo(V());
  $$('[data-pay]', V()).forEach((b) => b.addEventListener('click', () => {
    const r = S.people.find((x) => x.id === b.dataset.pay); const t = repTotals(r.id);
    openModal(`${head('Record a payout', `${esc(personName(r))} is owed ${money(t.owing)}`)}
      <div class="form"><div class="row">
        <div><label for="p-amt">Amount paid ($)</label><input id="p-amt" type="number" step="0.01" min="0" value="${t.owing > 0 ? t.owing : ''}"></div>
        <div><label for="p-note">Note</label><input id="p-note" type="text" placeholder="e.g. e-Transfer, December commission"></div>
      </div><button class="btn" id="p-save" type="button">Save payout</button></div>`);
    $('#p-save').addEventListener('click', async () => {
      const amt = round2(Number($('#p-amt').value));
      if (!(amt > 0)) return toast('Enter the amount you paid.', true);
      const { error } = await db.from('rep_commissions').insert({ rep_id: r.id, amount: -amt, kind: 'payout', note: $('#p-note').value.trim() || 'Payout' });
      if (error) return toast(error.message, true);
      toast('Payout recorded'); closeModal(); await refresh();
    });
  }));
}

// ---------- Products ----------
let prodQ = '', prodCat = 'all';
function drawProducts() {
  const cats = [...new Set(S.products.map((p) => p.category))].sort();
  const q = prodQ.toLowerCase();
  const list = S.products.filter((p) => (prodCat === 'all' || (prodCat === 'hidden' ? !p.active : p.category === prodCat)) && (!q || `${p.name} ${p.slug} ${p.category}`.toLowerCase().includes(q)));
  V().innerHTML = `
    <section class="panel">
      <div class="toolbar" style="margin-bottom:14px">
        <div class="grow"><input type="search" id="pq" placeholder="Search ${S.products.length} products" value="${esc(prodQ)}" aria-label="Search products"></div>
        <div style="min-width:200px"><select id="pcat" aria-label="Category"><option value="all">All categories</option>${cats.map((c) => `<option ${prodCat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="hidden" ${prodCat === 'hidden' ? 'selected' : ''}>Hidden from the site</option></select></div>
        <button class="btn small" id="new-product" type="button">New product</button>
      </div>
      ${list.length ? `<div class="tw"><table class="t cards"><thead><tr><th>Product</th><th>Category</th><th class="num">Markup</th><th class="num">Options</th><th class="num">From</th><th>Status</th></tr></thead><tbody>
        ${list.map((p) => { const from = Math.min(...p.product_variants.filter((v) => v.active).map((v) => priceFor(v.cost, p.default_markup_pct))); return `<tr class="click" data-p="${p.id}" tabindex="0">
          <td class="lead"><div class="who">${p.image_url ? `<img src="${esc(p.image_url)}" alt="" style="width:40px;height:40px;object-fit:cover;border-radius:8px;flex:0 0 auto" loading="lazy">` : ''}<div><b>${esc(p.name)}</b><span class="sub">/${esc(p.slug)}</span></div></div></td>
          <td data-l="Category">${esc(p.category)}</td>
          <td data-l="Markup" class="num">${p.default_markup_pct ?? S.settings.default_markup_pct}%${p.default_markup_pct == null ? ' <span class="sub" style="display:inline">default</span>' : ''}</td>
          <td data-l="Options" class="num">${p.product_variants.length}</td>
          <td data-l="From" class="num">${isFinite(from) ? money(from) : ''}</td>
          <td data-l="Status">${p.active ? pill('Live', 'ok') : pill('Hidden')}</td>
        </tr>`; }).join('')}</tbody></table></div>` : empty('No products match')}
    </section>`;
  const inp = $('#pq');
  inp.addEventListener('input', debounce(() => { prodQ = inp.value; drawProducts(); const n = $('#pq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250));
  $('#pcat').addEventListener('change', (e) => { prodCat = e.target.value; drawProducts(); });
  $('#new-product').addEventListener('click', () => openProduct(null));
  $$('tr[data-p]', V()).forEach((r) => { r.addEventListener('click', () => openProduct(r.dataset.p)); r.addEventListener('keydown', (e) => { if (e.key === 'Enter') openProduct(r.dataset.p); }); });
}

const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');
const KNOWN = ['quantity', 'cost', 'trim_w', 'trim_h', 'sides', 'turnaround', 'sku', 'active'];
function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',' || c === '\t') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function openProduct(id) {
  const p = id ? S.products.find((x) => x.id === id) : { name: '', slug: '', category: 'Print', short_description: '', description: '', image_url: '', default_markup_pct: null, sort: 0, active: true, product_variants: [] };
  const optKeys = [];
  p.product_variants.forEach((v) => Object.keys(v.options || {}).forEach((k) => { if (!optKeys.includes(k)) optKeys.push(k); }));
  if (!optKeys.length) optKeys.push('Size', 'Stock');
  let rows = p.product_variants.slice().sort((a, b) => a.sort - b.sort || a.quantity - b.quantity)
    .map((v) => ({ id: v.id, options: { ...v.options }, quantity: v.quantity, cost: v.cost, trim_w: v.trim_w, trim_h: v.trim_h, sides: v.sides, turnaround: v.turnaround || '', sku: v.sinalite_sku || '', active: v.active }));
  const removed = [];
  let keys = optKeys.slice();
  let imageUrl = p.image_url || '';

  openModal(`
    ${head(id ? esc(p.name) : 'New product', id ? `${p.product_variants.length} options · ${p.active ? 'live on the site' : 'hidden'}` : '', id && p.active ? `<a class="btn quiet small" href="/shop/product/?p=${esc(p.slug)}" target="_blank" rel="noopener">View on site ↗</a>` : '')}
    <div class="form">
      <div class="row">
        <div><label for="p-name">Product name</label><input id="p-name" type="text" value="${esc(p.name)}" placeholder="Business Cards"></div>
        <div><label for="p-slug">Web address</label><input id="p-slug" type="text" value="${esc(p.slug)}" placeholder="business-cards"><div class="help">everyprint.ca/shop/product/?p=<span id="slug-prev">${esc(p.slug)}</span></div></div>
      </div>
      <div class="row">
        <div><label for="p-cat">Category</label><input id="p-cat" type="text" value="${esc(p.category)}" list="cats"><datalist id="cats">${[...new Set(S.products.map((x) => x.category))].map((c) => `<option value="${esc(c)}">`).join('')}</datalist></div>
        <div><label for="p-markup">List price markup on cost (%)</label><input id="p-markup" type="number" step="0.5" min="0" value="${p.default_markup_pct ?? ''}" placeholder="${S.settings.default_markup_pct} (default)"></div>
      </div>
      <div><label for="p-short">Short description (shows on product cards)</label><input id="p-short" type="text" maxlength="160" value="${esc(p.short_description || '')}"></div>
      <div><label for="p-desc">Full description</label><textarea id="p-desc">${esc(p.description || '')}</textarea></div>
      <div class="row">
        <div><label for="p-img">Product photo</label><input id="p-img" type="file" accept="image/*"><div class="help" id="img-prev">${imageUrl ? `Current: <a href="${esc(imageUrl)}" target="_blank" rel="noopener">view photo</a>` : 'Optional. A square or 4:3 photo looks best.'}</div></div>
        <div class="row"><div><label for="p-sort">Sort order</label><input id="p-sort" type="number" value="${p.sort || 0}"></div><div><label class="check" style="margin-top:34px"><input type="checkbox" id="p-active" ${p.active ? 'checked' : ''}><span>Live on site</span></label></div></div>
      </div>
      <h3 style="margin:12px 0 0">Options and prices</h3>
      <p class="small muted" style="margin:0">Each row is one combination you can order from SinaLite, with your cost for that quantity. Trim size is the finished size in inches, used by the proof checker.</p>
      <div><label for="p-keys">Option names (comma separated)</label><input id="p-keys" type="text" value="${esc(keys.join(', '))}"><div class="help">For example: Size, Stock, Coating, Sides.</div></div>
      <div class="tw" id="vt" style="max-height:420px;overflow:auto"></div>
      <div class="actions"><button class="btn quiet small" id="add-row" type="button">Add row</button><button class="btn quiet small" id="csv-toggle" type="button">Import from spreadsheet</button></div>
      <div class="box hidden" id="csv-box">
        <p class="small" style="margin:0 0 8px">Paste rows from Excel or Google Sheets. The first row must be headings. Use <b>quantity</b>, <b>cost</b>, <b>trim_w</b>, <b>trim_h</b>, <b>sides</b>, <b>turnaround</b> and <b>sku</b>. Any other heading becomes an option, like Size or Stock.</p>
        <textarea id="csv" style="min-height:140px;font-family:ui-monospace,monospace;font-size:13px" placeholder="Size,Stock,Coating,quantity,cost,trim_w,trim_h,sides,turnaround&#10;3.5 x 2 in,16pt,Matte,250,18.40,3.5,2,2,3 business days"></textarea>
        <label class="check small" style="margin:8px 0"><input type="checkbox" id="csv-replace"><span>Replace all existing rows</span></label>
        <button class="btn small" id="csv-go" type="button">Import rows</button>
      </div>
      <div id="p-msg"></div>
      <div class="actions" style="justify-content:space-between"><button class="btn" id="p-save" type="button">Save product</button>${id ? '<button class="btn dangerous small" id="p-del" type="button">Delete product</button>' : ''}</div>
    </div>`, true);

  const markup = () => ($('#p-markup').value === '' ? null : Number($('#p-markup').value));
  const tierCols = S.tiers.filter((t) => Number(t.discount_pct) > 0).slice(0, 2);
  function readTable() {
    $$('#vt tbody tr').forEach((tr, i) => {
      const r = rows[i]; if (!r) return;
      keys.forEach((k, j) => (r.options[k] = tr.querySelector(`[data-o="${j}"]`).value.trim()));
      for (const f of ['quantity', 'cost', 'trim_w', 'trim_h', 'sides', 'turnaround', 'sku']) { const el = tr.querySelector(`[data-f="${f}"]`); if (el) r[f] = el.value; }
      r.active = tr.querySelector('[data-f=active]').checked;
    });
  }
  function drawTable() {
    $('#vt').innerHTML = `<table class="t" style="font-size:13.5px">
      <thead><tr>${keys.map((k) => `<th>${esc(k)}</th>`).join('')}<th>Qty</th><th>Cost</th><th>Trim W″</th><th>Trim H″</th><th>Sides</th><th>Turnaround</th><th>SKU</th><th>Live</th><th class="num">List price</th>${tierCols.map((t) => `<th class="num">${esc(t.name)}</th>`).join('')}<th class="num">Profit</th><th></th></tr></thead>
      <tbody>${rows.map((r, i) => {
        const list = priceFor(r.cost, markup());
        const has = r.cost !== '' && r.cost != null;
        return `<tr>
        ${keys.map((k, j) => `<td><input data-o="${j}" type="text" value="${esc(r.options[k] || '')}" style="min-width:110px;min-height:36px"></td>`).join('')}
        <td><input data-f="quantity" type="number" min="1" value="${esc(r.quantity ?? '')}" style="width:88px;min-height:36px"></td>
        <td><input data-f="cost" type="number" min="0" step="0.01" value="${esc(r.cost ?? '')}" style="width:96px;min-height:36px"></td>
        <td><input data-f="trim_w" type="number" min="0" step="0.001" value="${esc(r.trim_w ?? '')}" style="width:78px;min-height:36px"></td>
        <td><input data-f="trim_h" type="number" min="0" step="0.001" value="${esc(r.trim_h ?? '')}" style="width:78px;min-height:36px"></td>
        <td><select data-f="sides" style="width:64px;min-height:36px"><option ${Number(r.sides) !== 2 ? 'selected' : ''}>1</option><option ${Number(r.sides) === 2 ? 'selected' : ''}>2</option></select></td>
        <td><input data-f="turnaround" type="text" value="${esc(r.turnaround || '')}" style="min-width:120px;min-height:36px"></td>
        <td><input data-f="sku" type="text" value="${esc(r.sku || '')}" style="width:96px;min-height:36px"></td>
        <td><input data-f="active" type="checkbox" ${r.active !== false ? 'checked' : ''} style="width:20px;height:20px"></td>
        <td class="num">${has ? money(list) : ''}</td>
        ${tierCols.map((t) => `<td class="num">${has ? money(priceFor(r.cost, markup(), { discount: Number(t.discount_pct) })) : ''}</td>`).join('')}
        <td class="num" style="color:var(--ok)">${has ? money(list - Number(r.cost)) : ''}</td>
        <td><button class="btn quiet small" type="button" data-del="${i}" aria-label="Remove row">✕</button></td>
      </tr>`; }).join('')}</tbody></table>`;
    $$('#vt input, #vt select').forEach((el) => el.addEventListener('change', () => { readTable(); drawTable(); }));
    $$('#vt [data-del]').forEach((b) => b.addEventListener('click', () => { readTable(); const r = rows.splice(Number(b.dataset.del), 1)[0]; if (r?.id) removed.push(r.id); drawTable(); }));
  }
  drawTable();

  $('#p-name').addEventListener('input', () => { if (!id || !$('#p-slug').dataset.touched) { $('#p-slug').value = slugify($('#p-name').value); $('#slug-prev').textContent = $('#p-slug').value; } });
  $('#p-slug').addEventListener('input', (e) => { e.target.dataset.touched = '1'; $('#slug-prev').textContent = slugify(e.target.value); });
  $('#p-markup').addEventListener('change', () => { readTable(); drawTable(); });
  $('#p-keys').addEventListener('change', () => { readTable(); keys = $('#p-keys').value.split(',').map((s) => s.trim()).filter(Boolean); drawTable(); });
  $('#add-row').addEventListener('click', () => { readTable(); const last = rows[rows.length - 1]; rows.push(last ? { ...last, id: undefined, options: { ...last.options } } : { options: {}, quantity: '', cost: '', sides: 1, active: true }); drawTable(); });
  $('#csv-toggle').addEventListener('click', () => $('#csv-box').classList.toggle('hidden'));
  $('#csv-go').addEventListener('click', () => {
    const data = parseCSV($('#csv').value);
    if (data.length < 2) return toast('Paste a heading row plus at least one row', true);
    readTable();
    const hdr = data[0].map((h) => h.trim());
    const lower = hdr.map((h) => h.toLowerCase().replace(/\s+/g, '_'));
    const optCols = hdr.filter((h, i) => !KNOWN.includes(lower[i]));
    if ($('#csv-replace').checked) { rows.forEach((r) => r.id && removed.push(r.id)); rows = []; keys = optCols.length ? optCols : keys; }
    else optCols.forEach((k) => { if (!keys.includes(k)) keys.push(k); });
    $('#p-keys').value = keys.join(', ');
    for (const line of data.slice(1)) {
      const r = { options: {}, sides: 1, active: true };
      hdr.forEach((h, i) => {
        const v = (line[i] || '').trim(), k = lower[i];
        if (k === 'quantity') r.quantity = v.replace(/[^\d]/g, '');
        else if (k === 'cost') r.cost = v.replace(/[^\d.]/g, '');
        else if (k === 'trim_w' || k === 'trim_h') r[k] = v.replace(/[^\d.]/g, '');
        else if (k === 'sides') r.sides = /2|both|double/i.test(v) ? 2 : 1;
        else if (k === 'active') r.active = !/^(no|false|0)$/i.test(v);
        else if (k === 'turnaround' || k === 'sku') r[k] = v;
        else r.options[h] = v;
      });
      rows.push(r);
    }
    drawTable(); toast(`${data.length - 1} rows added. Check them, then save.`);
  });
  $('#p-img').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    $('#img-prev').textContent = 'Uploading…';
    const path = `${crypto.randomUUID()}-${f.name.replace(/[^\w.\-]+/g, '_')}`;
    const { error } = await db.storage.from('product-images').upload(path, f, { contentType: f.type });
    if (error) { $('#img-prev').textContent = error.message; return; }
    imageUrl = db.storage.from('product-images').getPublicUrl(path).data.publicUrl;
    $('#img-prev').innerHTML = `Uploaded. <a href="${esc(imageUrl)}" target="_blank" rel="noopener">View photo</a>`;
  });
  $('#p-save').addEventListener('click', async () => {
    readTable();
    const msg = $('#p-msg');
    const name = $('#p-name').value.trim();
    const slug = slugify($('#p-slug').value || name);
    if (!name || !slug) { msg.innerHTML = '<div class="notice bad">Please add a product name.</div>'; return; }
    const bad = rows.findIndex((r) => !(Number(r.quantity) > 0) || r.cost === '' || r.cost == null || isNaN(Number(r.cost)));
    if (bad >= 0) { msg.innerHTML = `<div class="notice bad">Row ${bad + 1} needs a quantity and a cost.</div>`; return; }
    const noTrim = rows.filter((r) => !(Number(r.trim_w) > 0 && Number(r.trim_h) > 0)).length;
    const btn = $('#p-save'); btn.disabled = true;
    const fail = (e) => { btn.disabled = false; msg.innerHTML = `<div class="notice bad">${esc(e)}</div>`; };
    const rec = { name, slug, category: $('#p-cat').value.trim() || 'Print', short_description: $('#p-short').value.trim() || null, description: $('#p-desc').value.trim() || null, image_url: imageUrl || null, default_markup_pct: markup(), sort: Number($('#p-sort').value) || 0, active: $('#p-active').checked };
    let pid = id;
    if (id) { const { error } = await db.from('products').update(rec).eq('id', id); if (error) return fail(error.message); }
    else { const { data, error } = await db.from('products').insert(rec).select('id').single(); if (error) return fail(error.message.includes('duplicate') ? 'That web address is already used by another product.' : error.message); pid = data.id; }
    if (removed.length) await db.from('product_variants').delete().in('id', removed);
    const payload = rows.map((r, i) => {
      const opts = {}; keys.forEach((k) => { if (r.options[k]) opts[k] = r.options[k]; });
      const row = { product_id: pid, options: opts, quantity: Number(r.quantity), cost: Number(r.cost), trim_w: r.trim_w === '' || r.trim_w == null ? null : Number(r.trim_w), trim_h: r.trim_h === '' || r.trim_h == null ? null : Number(r.trim_h), sides: Number(r.sides) === 2 ? 2 : 1, turnaround: r.turnaround || null, sinalite_sku: r.sku || null, active: r.active !== false, sort: i };
      if (r.id) row.id = r.id;
      return row;
    });
    const withId = payload.filter((r) => r.id), noId = payload.filter((r) => !r.id);
    if (withId.length) { const { error } = await db.from('product_variants').upsert(withId); if (error) return fail(error.message); }
    if (noId.length) { const { error } = await db.from('product_variants').insert(noId); if (error) return fail(error.message); }
    toast(noTrim ? `Saved. ${noTrim} row${noTrim === 1 ? ' has' : 's have'} no trim size, so the proof checker cannot check those.` : 'Product saved');
    closeModal(); await refresh();
  });
  $('#p-del')?.addEventListener('click', async () => {
    if (!window.confirm(`Delete ${p.name} and all its options?\n\nPast orders keep their details. To just hide it, untick "Live on site" instead.`)) return;
    const { error } = await db.from('products').delete().eq('id', id);
    if (error) return toast(error.message, true);
    toast('Product deleted'); closeModal(); await refresh();
  });
}

// ---------- Emails ----------
let catalog = null, setup = null;
async function getSetup(force = false) { if (!setup || force) setup = await apiPost('admin-tools', { action: 'status' }).catch((e) => ({ error: e.message })); return setup; }
async function drawEmails() {
  V().innerHTML = '<section class="panel"><div class="adm-loading"><span></span>Loading email designs…</div></section>';
  try { catalog = catalog || await apiPost('admin-tools', { action: 'catalog' }); } catch (e) { V().innerHTML = `<section class="panel"><div class="notice bad">${esc(e.message)}. The email tools need the latest server update.</div></section>`; return; }
  const st = await getSetup();
  const dom = st.resend_domain;
  const card = (t, kind) => `<article class="mail"><div class="frame" data-prev="${t.key}" title="Open preview"><iframe data-key="${t.key}" title="${esc(t.label)} preview" loading="lazy" tabindex="-1"></iframe></div>
    <div class="body"><b>${esc(t.label)}</b><p>${esc(t.when)}</p><span class="subj">${esc(t.subject)}</span></div>
    <div class="actions"><button class="btn quiet small" type="button" data-prev="${t.key}">Preview</button><button class="btn quiet small" type="button" data-test="${t.key}">Send me a test</button></div></article>`;
  const groups = {};
  catalog.store.forEach((t) => (groups[t.group] = groups[t.group] || []).push(t));
  V().innerHTML = `
    <section class="panel">
      <div class="panel-h"><div><h2>Email setup</h2><p>Every email uses the same EveryPrint design and is sent through Resend.</p></div>
        <div class="actions"><a class="btn quiet small" href="https://resend.com/emails" target="_blank" rel="noopener">Sent emails log ↗</a><button class="btn small" type="button" id="sync">Copy designs to Resend</button></div></div>
      <div class="status-list">
        <div><i class="${['verified', 'unchecked'].includes(dom?.status) ? '' : 'no'}">${['verified', 'unchecked'].includes(dom?.status) ? '✓' : '!'}</i><div><b>Sending domain everyprint.ca</b><small>${dom ? (dom.status === 'verified' ? 'Verified in Resend. Emails come from @everyprint.ca.' : dom.status === 'unchecked' ? 'Sending key is set. Open Resend to see the domain status.' : `Resend says: ${esc(dom.status)}. DNS records can take up to an hour to be seen.`) : 'Not found in Resend yet.'}</small></div></div>
        <div><i>✓</i><div><b>Order emails come from</b><small>${esc(st.from_orders || '')}. Replies go to ${esc(st.reply_to || '')}.</small></div></div>
        <div><i>✓</i><div><b>Welcome, messages and account emails come from</b><small>${esc(st.from_hello || '')}</small></div></div>
        <div><i>✓</i><div><b>Team alerts go to</b><small>${esc(S.settings.admin_email || 'nobody yet')}. Change it in Settings.</small></div></div>
      </div>
    </section>
    ${Object.entries(groups).map(([g, list]) => `<section class="panel"><div class="panel-h"><h2>${esc(g)}</h2></div><div class="mails">${list.map((t) => card(t)).join('')}</div></section>`).join('')}
    <section class="panel"><div class="panel-h"><div><h2>Account emails</h2><p>Sign up, password and sign in emails are sent by Supabase through Resend, using these same designs.</p></div><a class="btn quiet small" href="https://supabase.com/dashboard/project/nhgxheotxqiaolfzxkvz/auth/templates" target="_blank" rel="noopener">Open in Supabase ↗</a></div>
      <div class="mails">${catalog.auth.map((t) => card(t)).join('')}</div></section>`;
  // Fill the small previews
  const keys = [...catalog.store, ...catalog.auth].map((t) => t.key);
  const htmls = {};
  await Promise.all(keys.map(async (k) => { try { const r = await apiPost('admin-tools', { action: 'preview', key: k }); htmls[k] = r.html; const f = $(`iframe[data-key="${k}"]`); if (f) f.srcdoc = r.html; } catch { /* ignore */ } }));
  $$('[data-prev]', V()).forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.prev, t = [...catalog.store, ...catalog.auth].find((x) => x.key === k);
    openModal(`${head(esc(t.label), `Subject: ${esc(t.subject)}`, `<button class="btn quiet small" type="button" id="pv-test">Send me a test</button>`)}<iframe class="preview-frame" title="Email preview"></iframe>`, true);
    $('#modal iframe').srcdoc = htmls[k] || '';
    $('#pv-test').addEventListener('click', (e) => sendTest(k, e.target));
  }));
  $$('[data-test]', V()).forEach((b) => b.addEventListener('click', (e) => sendTest(b.dataset.test, e.target)));
  $('#sync').addEventListener('click', async (e) => {
    const b = e.target; b.disabled = true; b.textContent = 'Copying…';
    try {
      const r = await apiPost('admin-tools', { action: 'sync-templates' });
      const bad = r.results.filter((x) => !x.ok);
      toast(bad.length ? `${r.results.length - bad.length} copied. ${bad.length} failed: ${bad[0].error}` : `All ${r.results.length} designs are now in Resend under Templates.`, !!bad.length);
    } catch (err) { toast(err.message, true); }
    b.disabled = false; b.textContent = 'Copy designs to Resend';
  });
}
async function sendTest(key, btn) {
  btn.disabled = true; const t = btn.textContent; btn.textContent = 'Sending…';
  try { const r = await apiPost('admin-tools', { action: 'test', key }); toast(`Test sent to ${r.to}.`); } catch (e) { toast(e.message, true); }
  btn.disabled = false; btn.textContent = t;
}

// ---------- Settings ----------
async function drawSettings() {
  const s = S.settings;
  const team = S.people.filter((p) => p.is_admin);
  V().innerHTML = `
    <div class="cols-2" style="align-items:start">
      <section class="panel form">
        <div class="panel-h" style="margin:0"><h2>Store</h2></div>
        <div class="row">
          <div><label for="s-markup">Default list markup (%)</label><input id="s-markup" type="number" step="0.5" value="${s.default_markup_pct}"><div class="help">For products without their own markup.</div></div>
          <div><label for="s-min">Minimum markup (%)</label><input id="s-min" type="number" step="0.5" value="${s.min_markup_pct}"><div class="help">Safety floor. No discount goes below this.</div></div>
        </div>
        <div class="row">
          <div><label for="s-cb">Account credit (% back)</label><input id="s-cb" type="number" step="0.1" value="${s.cashback_pct}"></div>
          <div><label for="s-round">Price rounding</label><select id="s-round"><option value="cent" ${s.price_rounding === 'cent' ? 'selected' : ''}>Exact to the cent</option><option value="dollar" ${s.price_rounding === 'dollar' ? 'selected' : ''}>Round up to the dollar</option><option value="99" ${s.price_rounding === '99' ? 'selected' : ''}>Round to .99</option></select></div>
        </div>
        <div class="row">
          <div><label for="s-ship">Shipping in Ontario ($)</label><input id="s-ship" type="number" step="0.01" value="${s.shipping_flat}"><div class="help">0 shows as free shipping.</div></div>
          <div><label for="s-ship-out">Shipping outside Ontario ($ per order)</label><input id="s-ship-out" type="number" step="0.01" value="${s.shipping_outside_on ?? 25}"></div>
        </div>
        <div><label for="s-email">Team alert email</label><input id="s-email" type="email" value="${esc(s.admin_email || '')}"><div class="help">New paid orders and every message from the site are emailed here.</div></div>
        <button class="btn" id="s-save" type="button" style="justify-self:start">Save settings</button>
      </section>
      <div style="display:grid;gap:24px">
        <section class="panel"><div class="panel-h"><h2>Setup check</h2><button class="btn quiet small" type="button" id="re-check">Check again</button></div><div class="status-list" id="setup"><div class="adm-loading"><span></span>Checking…</div></div></section>
        <section class="panel"><div class="panel-h"><div><h2>Team</h2><p>${ME.is_super_admin ? 'Open a person in Customers to give or remove admin access.' : 'Only a super admin can change who has access.'}</p></div></div>
          <div class="feed">${team.map((p) => `<div class="frow" role="button" tabindex="0" data-c="${p.id}">${avatar(p.full_name, p.email)}<div><b>${esc(personName(p))}</b><small>${esc(p.email)}</small></div><span class="ago">${p.is_super_admin ? 'Super admin' : 'Admin'}</span></div>`).join('')}</div></section>
      </div>
    </div>
    <section class="panel">
      <div class="panel-h"><div><h2>Pricing tiers</h2><p>A tier is a % off the list price. New accounts start on "Standard".</p></div></div>
      <div class="tw"><table class="t cards"><thead><tr><th>Name</th><th>% off list</th><th class="num">Customers</th><th></th></tr></thead><tbody>
        ${S.tiers.map((t) => `<tr><td class="lead"><input type="text" data-tn="${t.id}" value="${esc(t.name)}" aria-label="Tier name"></td><td data-l="% off"><input type="number" step="0.5" min="0" max="90" data-td="${t.id}" value="${t.discount_pct}" style="max-width:110px" aria-label="Discount"></td><td data-l="Customers" class="num">${S.people.filter((a) => a.tier_id === t.id).length}</td><td style="justify-content:flex-end"><button class="btn quiet small" type="button" data-tdel="${t.id}" aria-label="Delete tier">✕</button></td></tr>`).join('')}
      </tbody></table></div>
      <div class="actions" style="margin-top:12px"><button class="btn small" id="t-save" type="button">Save tiers</button><button class="btn quiet small" id="t-add" type="button">Add tier</button></div>
    </section>
    <section class="panel">
      <div class="panel-h"><div><h2>Price calculator</h2><p>Type a print cost to see what each tier pays and what you keep.</p></div></div>
      <div class="form" style="grid-template-columns:repeat(2,minmax(0,200px));display:grid;gap:16px"><div><label for="calc-cost">Print cost ($)</label><input id="calc-cost" type="number" step="0.01" value="50"></div><div><label for="calc-mk">Markup (%)</label><input id="calc-mk" type="number" step="0.5" value="${s.default_markup_pct}"></div></div>
      <div class="tw" style="margin-top:12px" id="calc-out"></div>
    </section>`;
  bindGo(V());

  const calc = () => {
    const cost = Number($('#calc-cost').value) || 0, mk = $('#calc-mk').value;
    $('#calc-out').innerHTML = `<table class="t"><thead><tr><th>Who</th><th class="num">They pay</th><th class="num">Their credit</th><th class="num">You keep</th><th class="num">Margin</th></tr></thead><tbody>${[{ name: 'List price', discount_pct: 0 }, ...S.tiers.filter((t) => Number(t.discount_pct) > 0)].map((t) => {
      const price = priceFor(cost, mk, { discount: Number(t.discount_pct) }); const cb = price * Number(S.settings.cashback_pct) / 100;
      return `<tr><td>${esc(t.name)}${t.id ? ` (${+t.discount_pct}% off)` : ''}</td><td class="num">${money(price)}</td><td class="num">${money(cb)}</td><td class="num" style="color:var(--ok);font-weight:700">${money(price - cost - cb)}</td><td class="num">${price ? Math.round(((price - cost - cb) / price) * 100) : 0}%</td></tr>`;
    }).join('')}</tbody></table>`;
  };
  $('#calc-cost').addEventListener('input', calc); $('#calc-mk').addEventListener('input', calc); calc();

  $('#s-save').addEventListener('click', async () => {
    const { error } = await db.from('settings').update({ default_markup_pct: Number($('#s-markup').value), min_markup_pct: Number($('#s-min').value), cashback_pct: Number($('#s-cb').value), shipping_flat: Number($('#s-ship').value) || 0, shipping_outside_on: Number($('#s-ship-out').value) || 0, price_rounding: $('#s-round').value, admin_email: $('#s-email').value.trim() || null, updated_at: new Date().toISOString() }).eq('id', 1);
    if (error) return toast(error.message, true);
    toast('Settings saved'); await refresh();
  });
  $('#t-save').addEventListener('click', async () => {
    for (const t of S.tiers) {
      const name = $(`[data-tn="${t.id}"]`).value.trim(), d = Number($(`[data-td="${t.id}"]`).value);
      if (name !== t.name || d !== Number(t.discount_pct)) { const { error } = await db.from('pricing_tiers').update({ name, discount_pct: d }).eq('id', t.id); if (error) return toast(error.message, true); }
    }
    toast('Tiers saved'); await refresh();
  });
  $('#t-add').addEventListener('click', async () => { const { error } = await db.from('pricing_tiers').insert({ name: `New tier ${S.tiers.length + 1}`, discount_pct: 0 }); if (error) return toast(error.message, true); await refresh(); });
  $$('[data-tdel]').forEach((b) => b.addEventListener('click', async () => {
    const n = S.people.filter((a) => a.tier_id === b.dataset.tdel).length;
    if (!window.confirm(n ? `${n} customers use this tier. They will pay list price until you move them. Delete it?` : 'Delete this tier?')) return;
    const { error } = await db.from('pricing_tiers').delete().eq('id', b.dataset.tdel);
    if (error) return toast(error.message, true);
    await refresh();
  }));

  const paint = (st) => {
    if (!$('#setup')) return;
    if (st.error) { $('#setup').innerHTML = `<div><i class="no">!</i><div><b>Could not check</b><small>${esc(st.error)}</small></div></div>`; return; }
    const row = (ok, title, sub) => `<div><i class="${ok ? '' : 'no'}">${ok ? '✓' : '!'}</i><div><b>${title}</b><small>${sub}</small></div></div>`;
    $('#setup').innerHTML =
      row(st.stripe, 'Card payments (Stripe)', st.stripe ? (st.stripe_live ? 'Live mode. Real payments are on.' : 'Test mode. Switch to the live key before launch.') : 'No Stripe key yet. Checkout shows a friendly "email us" message.') +
      row(st.stripe_webhook, 'Stripe webhook', st.stripe_webhook ? 'Orders are marked paid even if a customer closes the tab.' : 'Add the webhook signing secret so no paid order is missed.') +
      row(['verified', 'unchecked'].includes(st.resend_domain?.status), 'Email sending (Resend)', st.resend_domain ? (st.resend_domain.status === 'unchecked' ? 'Sending key is set for everyprint.ca.' : `everyprint.ca is ${esc(st.resend_domain.status)}.`) : st.resend ? 'Key is set, but everyprint.ca is not in Resend yet.' : 'No Resend key yet.') +
      row(st.anthropic, 'Zoe, the AI assistant', st.anthropic ? 'Answering questions on every page.' : 'Needs ANTHROPIC_API_KEY in Supabase secrets. Until then she points people to the phone and email.');
  };
  paint(await getSetup());
  $('#re-check').addEventListener('click', async () => paint(await getSetup(true)));
}

// ---------- Start ----------
try {
  await load();
  $('#gate').innerHTML = '';
  $('#view').hidden = false;
  const h = location.hash.slice(1);
  go(VIEWS[h] ? h : 'dash', { push: false });
  window.addEventListener('hashchange', () => { const t = location.hash.slice(1); if (VIEWS[t] && t !== current) go(t, { push: false }); });
} catch (e) {
  $('#gate').innerHTML = `<div class="notice bad">${esc(e.message)}</div>`;
}
