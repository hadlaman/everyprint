import { chrome, sb, requireLogin, money, round2, esc, $, $$, date, statusPill, optionText, toast, STATUS, apiPost } from '/js/common.js';

// Email the agent when their account is approved or declined
async function emailAgentStatus(id) {
  try { const r = await apiPost('notify-status', { agent_id: id }); return r.ok !== false; } catch { return false; }
}

chrome('admin');
const m = await requireLogin();
if (!m) throw new Error('redirecting');
if (!m.profile?.is_admin) {
  $('#gate').innerHTML = '<div class="notice bad">This page is for EveryPrint staff only.</div>';
  throw new Error('not admin');
}
$('#app').classList.remove('hidden');
const db = await sb();

const S = { settings: null, tiers: [], products: [], agents: [], orders: [], ledger: [], costs: {}, comm: [] };

// ---------- Loading ----------
async function load() {
  const [st, tiers, products, agents, orders, ledger, costs, comm] = await Promise.all([
    db.from('settings').select('*').eq('id', 1).single(),
    db.from('pricing_tiers').select('*').order('discount_pct'),
    db.from('products').select('*, product_variants(*)').order('sort').order('name'),
    db.from('profiles').select('*').order('created_at', { ascending: false }),
    db.from('orders').select('*, order_items(*), profiles!agent_id(full_name, brokerage, email, phone)').order('created_at', { ascending: false }).limit(1000),
    db.from('credit_ledger').select('agent_id, amount'),
    db.from('order_item_costs').select('*'),
    db.from('rep_commissions').select('*').order('created_at', { ascending: false }),
  ]);
  for (const r of [st, tiers, products, agents, orders, ledger, costs]) if (r.error) throw r.error;
  S.comm = comm.error ? [] : comm.data;
  S.settings = st.data; S.tiers = tiers.data; S.products = products.data; S.agents = (agents.data || []).filter((a) => a.email || a.is_admin); S.orders = orders.data; // guest checkout sessions have no email, so they stay off the customer list
  S.balance = {};
  ledger.data.forEach((l) => (S.balance[l.agent_id] = round2((S.balance[l.agent_id] || 0) + Number(l.amount))));
  S.costs = Object.fromEntries(costs.data.map((c) => [c.order_item_id, Number(c.cost)]));
}

// ---------- Pricing math (mirror of the database function) ----------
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

// ---------- Modal ----------
function openModal(html, wide = false) {
  $('#modal').innerHTML = `<div class="modal-back" data-close><div class="modal" role="dialog" aria-modal="true" style="${wide ? 'max-width:1180px' : ''}">${html}</div></div>`;
  $('.modal-back').addEventListener('mousedown', (e) => { if (e.target.classList.contains('modal-back')) closeModal(); });
  $$('#modal [data-x]').forEach((b) => b.addEventListener('click', closeModal));
}
const closeModal = () => ($('#modal').innerHTML = '');
const head = (title, sub = '') => `<div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;margin-bottom:16px"><div><h2 style="font-size:26px;margin:0 0 4px">${title}</h2>${sub ? `<p class="muted small" style="margin:0">${sub}</p>` : ''}</div><button class="btn secondary small" data-x>Close</button></div>`;

// ---------- Tabs ----------
let current = 'dash';
function show(tab) {
  current = tab;
  $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  ['dash', 'orders', 'agents', 'reps', 'products', 'pricing'].forEach((t) => $('#tab-' + t).classList.toggle('hidden', t !== tab));
  ({ dash: drawDash, orders: drawOrders, agents: drawAgents, reps: drawReps, products: drawProducts, pricing: drawPricing })[tab]();
}
$$('.tabs button').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
async function refresh() { await load(); show(current); }

// ---------- Overview ----------
function drawDash() {
  const pending = S.agents.filter((a) => a.status === 'pending');
  const toSend = S.orders.filter((o) => o.status === 'paid');
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const live = S.orders.filter((o) => ['paid', 'sent_to_sinalite', 'shipped'].includes(o.status) && new Date(o.paid_at || o.created_at) >= monthStart);
  const sales = live.reduce((s, o) => s + Number(o.subtotal) - Number(o.credit_used), 0);
  const cost = live.reduce((s, o) => s + o.order_items.reduce((t, i) => t + (S.costs[i.id] || 0), 0), 0);
  const cashback = live.reduce((s, o) => s + Number(o.subtotal - o.credit_used) * Number(S.settings.cashback_pct) / 100, 0);
  $('#tab-dash').innerHTML = `
    <div class="grid cols-4" style="margin-bottom:28px">
      <div class="card flat"><p class="muted small" style="margin:0">Accounts to review</p><div style="font-size:30px;font-weight:800">${pending.length}</div></div>
      <div class="card flat"><p class="muted small" style="margin:0">Orders to send to SinaLite</p><div style="font-size:30px;font-weight:800">${toSend.length}</div></div>
      <div class="card flat"><p class="muted small" style="margin:0">Product sales this month</p><div style="font-size:30px;font-weight:800">${money(sales)}</div><p class="small muted" style="margin:0">before tax and shipping</p></div>
      <div class="card flat"><p class="muted small" style="margin:0">Gross profit this month</p><div style="font-size:30px;font-weight:800;color:var(--ok)">${money(sales - cost - cashback)}</div><p class="small muted" style="margin:0">after SinaLite cost and cashback</p></div>
    </div>
    <div class="grid cols-2">
      <div><h3>Accounts waiting for review</h3>${pending.length ? agentTable(pending, true) : '<p class="muted">Nobody waiting.</p>'}</div>
      <div><h3>Paid orders to review and send</h3>${toSend.length ? orderTable(toSend) : '<p class="muted">All caught up.</p>'}</div>
    </div>`;
  bindAgentRows($('#tab-dash'));
  bindOrderRows($('#tab-dash'));
}

// ---------- Orders ----------
let orderFilter = 'paid', orderSearch = '';
function orderTable(list) {
  return `<div class="table-wrap"><table>
    <thead><tr><th>Order</th><th>Agent</th><th>Date</th><th>Status</th><th class="num">Total</th><th></th></tr></thead>
    <tbody>${list.map((o) => `<tr>
      <td><b>#${o.order_number}</b><br><span class="small muted">${o.order_items.length} item${o.order_items.length === 1 ? '' : 's'}</span></td>
      <td>${esc(o.profiles?.full_name || o.ship_name || '')}${o.profiles?.email ? '' : ' <span class="pill">Guest</span>'}<br><span class="small muted">${esc(o.profiles?.brokerage || o.ship_company || o.email || '')}</span></td>
      <td>${date(o.created_at)}</td>
      <td>${statusPill(o.status)}</td>
      <td class="num">${money(o.total)}</td>
      <td><button class="btn secondary small" data-order="${o.id}">Open</button></td>
    </tr>`).join('')}</tbody></table></div>`;
}
function bindOrderRows(root) { $$('[data-order]', root).forEach((b) => b.addEventListener('click', () => openOrder(b.dataset.order))); }

function drawOrders() {
  const filters = [['paid', 'To send'], ['sent_to_sinalite', 'In production'], ['shipped', 'Shipped'], ['pending_payment', 'Unpaid'], ['cancelled', 'Cancelled'], ['all', 'All']];
  const q = orderSearch.toLowerCase();
  const list = S.orders.filter((o) => (orderFilter === 'all' || o.status === orderFilter) &&
    (!q || `${o.order_number} ${o.profiles?.full_name} ${o.profiles?.brokerage} ${o.profiles?.email}`.toLowerCase().includes(q)));
  $('#tab-orders').innerHTML = `
    <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:16px">
      <div class="seg">${filters.map(([k, l]) => `<button data-f="${k}" class="${orderFilter === k ? 'active' : ''}">${l} (${k === 'all' ? S.orders.length : S.orders.filter((o) => o.status === k).length})</button>`).join('')}</div>
      <input type="text" id="osearch" placeholder="Search order #, customer or company" value="${esc(orderSearch)}" style="max-width:320px">
    </div>
    ${list.length ? orderTable(list) : '<p class="muted">No orders here.</p>'}`;
  $$('#tab-orders [data-f]').forEach((b) => b.addEventListener('click', () => { orderFilter = b.dataset.f; drawOrders(); }));
  $('#osearch').addEventListener('input', (e) => { orderSearch = e.target.value; clearTimeout(drawOrders.t); drawOrders.t = setTimeout(() => { drawOrders(); $('#osearch').focus(); $('#osearch').setSelectionRange(orderSearch.length, orderSearch.length); }, 250); });
  bindOrderRows($('#tab-orders'));
}

async function openOrder(id) {
  const o = S.orders.find((x) => x.id === id);
  const files = o.order_items.flatMap((i) => i.files || []);
  const signed = {};
  for (const f of files) {
    if (f.path && !signed[f.path]) {
      const { data } = await db.storage.from('artwork').createSignedUrl(f.path, 3600, { download: f.name || true });
      signed[f.path] = data?.signedUrl;
    }
  }
  const proofPaths = files.map((f) => f.proof_path).filter(Boolean);
  if (proofPaths.length) {
    const { data } = await db.storage.from('artwork').createSignedUrls(proofPaths, 3600);
    (data || []).forEach((d) => (signed[d.path] = d.signedUrl));
  }
  const cost = o.order_items.reduce((s, i) => s + (S.costs[i.id] || 0), 0);
  const shipTo = [o.ship_name, o.ship_company, o.ship_address1, o.ship_address2, `${o.ship_city}, ${o.ship_province} ${o.ship_postal}`, o.ship_phone].filter(Boolean).join('\n');
  const lvlIcon = { ok: '✓', warn: '!', bad: '✕' };

  openModal(`
    ${head(`Order #${o.order_number}`, `${date(o.created_at)} · ${STATUS[o.status]?.[0] || o.status}`)}
    <div class="grid cols-2" style="gap:20px;margin-bottom:20px">
      <div class="card flat">
        <p class="small muted" style="margin:0 0 4px">Agent</p>
        <p style="margin:0"><b>${esc(o.profiles?.full_name)}</b><br>${esc(o.profiles?.brokerage || '')}<br><a href="mailto:${esc(o.profiles?.email)}">${esc(o.profiles?.email)}</a> · ${esc(o.profiles?.phone || '')}</p>
      </div>
      <div class="card flat">
        <p class="small muted" style="margin:0 0 4px">Ship to (blind ship from SinaLite)</p>
        <p style="margin:0;white-space:pre-line">${esc(shipTo)}</p>
        <button class="btn secondary small" style="margin-top:8px" id="copy-ship">Copy address</button>
      </div>
    </div>
    ${o.notes ? `<div class="notice info" style="margin-bottom:16px;white-space:pre-line"><b>Notes:</b> ${esc(o.notes)}</div>` : ''}
    ${o.order_items.map((i) => `
      <div class="card" style="margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div>
            <h3 style="margin:0 0 4px">${esc(i.product_name)} · ${Number(i.quantity).toLocaleString('en-CA')}</h3>
            <p class="small muted" style="margin:0">${esc(optionText(i.options))}${i.job_name ? ` · Job: ${esc(i.job_name)}` : ''}</p>
          </div>
          <div class="small" style="text-align:right">Price <b>${money(i.unit_price)}</b><br>Your cost ${money(S.costs[i.id] || 0)} · Margin <b style="color:var(--ok)">${money(i.unit_price - (S.costs[i.id] || 0))}</b></div>
        </div>
        <div class="grid cols-2" style="gap:16px;margin-top:14px">
          <div>${(i.files || []).map((f) => `
            <div style="display:flex;gap:12px;align-items:center;margin-bottom:10px">
              ${signed[f.proof_path] ? `<a href="${esc(signed[f.proof_path])}" target="_blank" rel="noopener"><img src="${esc(signed[f.proof_path])}" alt="${esc(f.side)} proof" style="width:96px;height:96px;object-fit:contain;background:var(--mist);border:1px solid var(--line);border-radius:4px"></a>` : ''}
              <div class="small"><b>${esc(f.side)}</b>${f.page > 1 ? ` (page ${f.page})` : ''}<br>${esc(f.name)}<br>${signed[f.path] ? `<a href="${esc(signed[f.path])}">Download print file</a>` : ''}</div>
            </div>`).join('')}</div>
          <div class="small">
            <p style="margin:0 0 6px"><b>Proof check</b> · approved ${i.proof?.approved_at ? new Date(i.proof.approved_at).toLocaleString('en-CA') : ''}${i.proof?.accepted_warnings ? ' · <span style="color:var(--warn)">accepted warnings</span>' : ''}</p>
            ${Object.entries(i.proof?.results || {}).map(([side, r]) => (r.checks || []).map((c) => `<div style="color:${c.level === 'bad' ? 'var(--bad)' : c.level === 'warn' ? 'var(--warn)' : 'var(--ok)'}">${lvlIcon[c.level] || ''} ${esc(side)}: ${esc(c.text)}</div>`).join('')).join('')}
          </div>
        </div>
      </div>`).join('')}
    <div class="grid cols-2" style="gap:20px">
      <div class="summary card flat">
        <div class="line"><span>Subtotal</span><span>${money(o.subtotal)}</span></div>
        ${Number(o.credit_used) > 0 ? `<div class="line"><span>Credit used</span><span>−${money(o.credit_used)}</span></div>` : ''}
        <div class="line"><span>Shipping</span><span>${money(o.shipping)}</span></div>
        <div class="line"><span>${esc(o.tax_label || 'Tax')}</span><span>${money(o.tax)}</span></div>
        <div class="line total"><span>Paid</span><span>${money(o.total)}</span></div>
        <div class="line small"><span>Your SinaLite cost</span><span>${money(cost)}</span></div>
        <div class="line small"><span>Cashback ${Number(o.cashback_earned) > 0 ? 'given' : 'to give'}</span><span>${money(Number(o.cashback_earned) || round2((o.subtotal - o.credit_used) * S.settings.cashback_pct / 100))}</span></div>
        ${(o.stripe_payment_intent || o.paypal_capture_id) ? `<p class="small muted" style="margin:0">Stripe payment ${esc(o.stripe_payment_intent || o.paypal_capture_id)}</p>` : ''}
      </div>
      <div class="card flat form" id="actions">
        ${o.status === 'paid' ? `
          <p style="margin:0"><b>Next step:</b> place this order on SinaLite, then record it here. Account holders get their 2% credit when you do.</p>
          <div><label for="sref">SinaLite order number</label><input id="sref" type="text" value="${esc(o.sinalite_order_ref || '')}"></div>
          <button class="btn" data-act="send">Mark as sent to SinaLite</button>` : ''}
        ${o.status === 'sent_to_sinalite' ? `
          <p style="margin:0">SinaLite order: <b>${esc(o.sinalite_order_ref || 'not recorded')}</b></p>
          <div><label for="track">Tracking number</label><input id="track" type="text" value="${esc(o.tracking_number || '')}"></div>
          <div><label for="turl">Tracking link (optional)</label><input id="turl" type="text" value="${esc(o.tracking_url || '')}"></div>
          <button class="btn" data-act="ship">Mark as shipped</button>` : ''}
        ${o.status === 'shipped' ? `<p style="margin:0">Shipped ${date(o.shipped_at)}${o.tracking_number ? ` · Tracking ${esc(o.tracking_number)}` : ''}</p>` : ''}
        ${o.status === 'pending_payment' ? '<p style="margin:0" class="muted">The customer started checkout but has not paid. Nothing to do.</p>' : ''}
        ${o.status !== 'cancelled' ? `<button class="btn secondary small" data-act="cancel" style="justify-self:start">Cancel order</button>` : `<p class="muted" style="margin:0">Cancelled ${date(o.cancelled_at)}</p>`}
      </div>
    </div>`, true);

  $('#copy-ship').addEventListener('click', async () => { await navigator.clipboard.writeText(shipTo); toast('Address copied'); });
  const act = async (patch, msg) => {
    const { error } = await db.from('orders').update(patch).eq('id', o.id);
    if (error) return toast(error.message, true);
    const ev = { sent_to_sinalite: 'production', shipped: 'shipped', cancelled: 'cancelled' }[patch.status];
    let mailed = null;
    if (ev) { try { mailed = (await apiPost('notify-order', { order_id: o.id, event: ev })).ok; } catch { mailed = false; } }
    toast(mailed === false ? `${msg} The email to the customer could not be sent.` : mailed ? `${msg} The customer was emailed.` : msg, mailed === false);
    closeModal(); await refresh();
  };
  $('[data-act=send]')?.addEventListener('click', () => act({ status: 'sent_to_sinalite', sinalite_order_ref: $('#sref').value.trim() || null }, 'Sent to SinaLite. Cashback added.'));
  $('[data-act=ship]')?.addEventListener('click', () => act({ status: 'shipped', tracking_number: $('#track').value.trim() || null, tracking_url: $('#turl').value.trim() || null }, 'Marked as shipped'));
  $('[data-act=cancel]')?.addEventListener('click', () => {
    const paid = ['paid', 'sent_to_sinalite', 'shipped'].includes(o.status);
    if (!window.confirm(`Cancel order #${o.order_number}?${paid ? ' Any cashback earned is reversed and credit used is returned. Remember to refund the payment in your Stripe dashboard.' : ''}`)) return;
    act({ status: 'cancelled' }, 'Order cancelled');
  });
}

// ---------- Agents ----------
let agentFilter = 'pending', agentSearch = '';
const tierName = (id) => S.tiers.find((t) => t.id === id)?.name || 'None';
function agentTable(list, compact = false) {
  return `<div class="table-wrap"><table>
    <thead><tr><th>Customer</th>${compact ? '' : '<th>City</th><th>Tier</th><th class="num">Credit</th>'}<th>Status</th><th></th></tr></thead>
    <tbody>${list.map((a) => `<tr>
      <td><b>${esc(a.full_name || '')}</b>${a.is_rep ? ' <span class="pill ok">Rep</span>' : ''}<br><span class="small muted">${esc(a.brokerage || '')} · ${esc(a.email || '')}</span>${a.referred_by ? `<br><span class="small" style="color:var(--deep)">Rep: ${esc(repName(a.referred_by))}</span>` : ''}</td>
      ${compact ? '' : `<td>${esc(a.city || '')}</td><td>${esc(tierName(a.tier_id))}${a.custom_discount_pct != null ? `<br><span class="small" style="color:var(--deep)">Special ${+a.custom_discount_pct}% off</span>` : ''}</td><td class="num">${money(S.balance[a.id] || 0)}</td>`}
      <td>${a.is_super_admin ? '<span class="pill">Super admin</span>' : a.is_admin ? '<span class="pill">Admin</span>' : `<span class="pill ${a.status === 'approved' ? 'ok' : a.status === 'rejected' ? 'bad' : 'warn'}">${esc(a.status)}</span>`}</td>
      <td style="white-space:nowrap">${a.status === 'pending' ? `<button class="btn small" data-approve="${a.id}">Approve</button> ` : ''}<button class="btn secondary small" data-agent="${a.id}">Edit</button></td>
    </tr>`).join('')}</tbody></table></div>`;
}
function bindAgentRows(root) {
  $$('[data-agent]', root).forEach((b) => b.addEventListener('click', () => openAgent(b.dataset.agent)));
  $$('[data-approve]', root).forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    const { error } = await db.from('profiles').update({ status: 'approved' }).eq('id', b.dataset.approve);
    if (error) { b.disabled = false; return toast(error.message, true); }
    const mailed = await emailAgentStatus(b.dataset.approve);
    toast(mailed ? 'Approved. We emailed them that their pricing is unlocked.' : 'Approved. The welcome email could not be sent, so please let them know.', !mailed); await refresh();
  }));
}
function drawAgents() {
  const q = agentSearch.toLowerCase();
  const list = S.agents.filter((a) => (agentFilter === 'all' || a.status === agentFilter) &&
    (!q || `${a.full_name} ${a.brokerage} ${a.email} ${a.reco_number} ${a.city}`.toLowerCase().includes(q)));
  $('#tab-agents').innerHTML = `
    <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:16px">
      <div class="seg">${['pending', 'approved', 'rejected', 'all'].map((k) => `<button data-f="${k}" class="${agentFilter === k ? 'active' : ''}">${k[0].toUpperCase() + k.slice(1)} (${k === 'all' ? S.agents.length : S.agents.filter((a) => a.status === k).length})</button>`).join('')}</div>
      <input type="text" id="asearch" placeholder="Search name, company or email" value="${esc(agentSearch)}" style="max-width:320px">
    </div>
    <p class="small muted">Accounts are approved automatically. Set an account to rejected to block it from ordering.</p>
    ${list.length ? agentTable(list) : '<p class="muted">No accounts here.</p>'}`;
  $$('#tab-agents [data-f]').forEach((b) => b.addEventListener('click', () => { agentFilter = b.dataset.f; drawAgents(); }));
  $('#asearch').addEventListener('input', (e) => { agentSearch = e.target.value; clearTimeout(drawAgents.t); drawAgents.t = setTimeout(() => { drawAgents(); $('#asearch').focus(); }, 250); });
  bindAgentRows($('#tab-agents'));
}

async function openAgent(id) {
  const a = S.agents.find((x) => x.id === id);
  const { data: specials } = await db.from('agent_pricing').select('*').eq('agent_id', id);
  const sp = Object.fromEntries((specials || []).map((s) => [s.product_id, s.markup_pct]));
  const theirOrders = S.orders.filter((o) => o.agent_id === id && o.status !== 'pending_payment');
  openModal(`
    ${head(esc(a.full_name || a.email), `${esc(a.brokerage || '')} · ${esc(a.city || '')} · applied ${date(a.created_at)}`)}
    <div class="form">
      <p class="small" style="margin:0"><a href="mailto:${esc(a.email)}">${esc(a.email)}</a> · ${esc(a.phone || '')} · ${theirOrders.length} orders · ${money(theirOrders.reduce((s, o) => s + Number(o.subtotal), 0))} lifetime</p>
      <div class="row">
        <div><label for="a-status">Status</label><select id="a-status">${['pending', 'approved', 'rejected'].map((s) => `<option ${a.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div><label for="a-tier">Pricing tier</label><select id="a-tier"><option value="">None (list price)</option>${S.tiers.map((t) => `<option value="${t.id}" ${a.tier_id === t.id ? 'selected' : ''}>${esc(t.name)} (${+t.discount_pct}% off)</option>`).join('')}</select></div>
      </div>
      <div class="row">
        <div><label for="a-disc">Special discount for this customer (% off list)</label><input id="a-disc" type="number" min="0" max="90" step="0.5" value="${a.custom_discount_pct ?? ''}" placeholder="Leave blank to use the tier"><div class="help">Replaces the tier discount on everything.</div></div>
        <div><label for="a-note">Private note</label><input id="a-note" type="text" value="${esc(a.admin_note || '')}"></div>
      </div>
      <details>
        <summary style="cursor:pointer;font-weight:700">Special price on specific products</summary>
        <p class="small muted">Set a markup on your SinaLite cost for this customer only. It replaces their discount for that product. Leave blank for normal pricing.</p>
        <div class="table-wrap"><table><thead><tr><th>Product</th><th>List markup</th><th>Special markup %</th></tr></thead><tbody>
        ${S.products.map((p) => `<tr><td>${esc(p.name)}</td><td>${p.default_markup_pct ?? S.settings.default_markup_pct}%</td><td><input type="number" step="0.5" min="0" data-sp="${p.id}" value="${sp[p.id] ?? ''}" style="max-width:140px"></td></tr>`).join('')}
        </tbody></table></div>
      </details>
      <div class="card flat">
        <p style="margin:0 0 8px"><b>Cashback credit:</b> ${money(S.balance[id] || 0)}</p>
        <div class="row">
          <div><label for="c-amt">Add or remove credit ($)</label><input id="c-amt" type="number" step="0.01" placeholder="e.g. 25 or -10"></div>
          <div><label for="c-note">Reason</label><input id="c-note" type="text" placeholder="e.g. Welcome bonus"></div>
        </div>
      </div>
      <div class="card flat">
        <p style="margin:0 0 8px"><b>Sales rep</b></p>
        <div class="row">
          <div><label for="a-rep">Customer brought in by</label><select id="a-rep"><option value="">Nobody (no commission)</option>${S.agents.filter((r) => r.is_rep && r.id !== a.id).map((r) => `<option value="${r.id}" ${a.referred_by === r.id ? 'selected' : ''}>${esc(r.full_name || r.email)}</option>`).join('')}</select><div class="help">That rep earns their commission on this agent's future orders.</div></div>
          <div><label><input type="checkbox" id="a-isrep" ${a.is_rep ? 'checked' : ''}> This person is a sales rep</label><div class="help">Reps can approve agents and see their own commission on /rep/.</div></div>
        </div>
        <div class="row" id="a-repfields" style="${a.is_rep ? '' : 'display:none'}">
          <div><label for="a-code">Referral code</label><input id="a-code" type="text" value="${esc(a.rep_code || '')}" placeholder="e.g. CHRISTINA"><div class="help">Their link: ${esc(location.origin)}/?ref=CODE (works on any page, guests included)</div></div>
          <div><label for="a-pct">Commission (% of your profit)</label><input id="a-pct" type="number" min="0" max="100" step="0.5" value="${a.rep_commission_pct ?? 25}"></div>
        </div>
      </div>
      ${m.profile?.is_super_admin ? `<div class="card flat">
        <p style="margin:0 0 8px"><b>Team access</b> <span class="pill">Super admin only</span></p>
        <div class="row">
          <div><label><input type="checkbox" id="a-isadmin" ${a.is_admin ? 'checked' : ''} ${a.id === m.session.user.id ? 'disabled' : ''}> Admin</label><div class="help">Can manage orders, products, prices, customers and reps.</div></div>
          <div><label><input type="checkbox" id="a-issuper" ${a.is_super_admin ? 'checked' : ''} ${a.id === m.session.user.id ? 'disabled' : ''}> Super admin</label><div class="help">Everything an admin can do, plus give or remove admin access.</div></div>
        </div>
      </div>` : ''}
      <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between;align-items:center"><button class="btn" id="a-save">Save</button>${a.is_admin || a.id === m.session.user.id ? '' : '<button class="btn secondary small" id="a-delete" style="color:var(--bad, #b42318);border-color:var(--bad, #b42318)">Delete account</button>'}</div>
    </div>`, true);

  $('#a-delete')?.addEventListener('click', async () => {
    const name = a.full_name || a.email;
    if (!window.confirm(`Permanently delete ${name}'s account? Their login, profile, cashback wallet and uploaded files will be removed. This cannot be undone.`)) return;
    const btn = $('#a-delete'); btn.disabled = true; btn.textContent = 'Deleting…';
    try {
      await apiPost('delete-agent', { agent_id: id });
      toast(`${name}'s account was deleted.`); closeModal(); await refresh();
    } catch (e) {
      btn.disabled = false; btn.textContent = 'Delete account';
      toast(e.message, true);
    }
  });
  $('#a-isrep').addEventListener('change', (e) => { $('#a-repfields').style.display = e.target.checked ? '' : 'none'; if (e.target.checked && !$('#a-code').value) $('#a-code').value = (a.full_name || '').split(' ')[0].toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  $('#a-save').addEventListener('click', async () => {
    const disc = $('#a-disc').value === '' ? null : Number($('#a-disc').value);
    const isRep = $('#a-isrep').checked;
    const newStatus = $('#a-status').value;
    const code = $('#a-code').value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (isRep && !code) return toast('Give the rep a referral code first.', true);
    const { error } = await db.from('profiles').update({
      status: $('#a-status').value, tier_id: $('#a-tier').value || null, custom_discount_pct: disc, admin_note: $('#a-note').value.trim() || null,
      referred_by: $('#a-rep').value || null, is_rep: isRep, rep_code: isRep ? code : a.rep_code, rep_commission_pct: Number($('#a-pct').value || 25),
      ...(m.profile?.is_super_admin && id !== m.session.user.id ? { is_admin: $('#a-isadmin').checked || $('#a-issuper').checked, is_super_admin: $('#a-issuper').checked } : {}),
    }).eq('id', id);
    if (error) return toast(error.message, true);
    for (const inp of $$('[data-sp]')) {
      const pid = inp.dataset.sp;
      if (inp.value === '' && sp[pid] != null) await db.from('agent_pricing').delete().eq('agent_id', id).eq('product_id', pid);
      else if (inp.value !== '' && Number(inp.value) !== Number(sp[pid])) await db.from('agent_pricing').upsert({ agent_id: id, product_id: pid, markup_pct: Number(inp.value) });
    }
    const amt = Number($('#c-amt').value);
    if (amt) {
      const { error: cErr } = await db.from('credit_ledger').insert({ agent_id: id, amount: round2(amt), kind: 'adjust', note: $('#c-note').value.trim() || 'Adjustment' });
      if (cErr) return toast(cErr.message, true);
    }
    let note = 'Saved';
    if (newStatus !== a.status && (newStatus === 'approved' || newStatus === 'rejected')) {
      note = (await emailAgentStatus(id)) ? `Saved, and we emailed ${newStatus === 'approved' ? 'their approval' : 'the decline'} to the customer.` : 'Saved, but the email to the agent could not be sent.';
    }
    toast(note); closeModal(); await refresh();
  });
}

// ---------- Sales reps ----------
const repName = (id) => { const r = S.agents.find((x) => x.id === id); return r ? (r.full_name || r.email) : 'Unknown'; };
function repTotals(id) {
  const rows = S.comm.filter((c) => c.rep_id === id);
  const earned = rows.filter((c) => c.kind !== 'payout').reduce((s, c) => s + Number(c.amount), 0);
  const paid = -rows.filter((c) => c.kind === 'payout').reduce((s, c) => s + Number(c.amount), 0);
  return { earned: round2(earned), paid: round2(paid), owing: round2(earned - paid), rows };
}
function drawReps() {
  const reps = S.agents.filter((a) => a.is_rep);
  $('#tab-reps').innerHTML = `
    <p class="small muted">To add a rep, have them create an account on the site, then open them in the Customers tab and tick "This person is a sales rep". Commission is a share of your profit (product sales minus SinaLite cost and the customer's 2% credit), added when an order is marked sent to SinaLite and reversed if it is cancelled.</p>
    ${reps.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Rep</th><th>Code</th><th class="num">Rate</th><th class="num">Customers</th><th class="num">Earned</th><th class="num">Paid</th><th class="num">Owing</th><th></th></tr></thead>
      <tbody>${reps.map((r) => { const t = repTotals(r.id); const n = S.agents.filter((a) => a.referred_by === r.id); return `<tr>
        <td><b>${esc(r.full_name || '')}</b><br><span class="small muted">${esc(r.email || '')}</span></td>
        <td>${esc(r.rep_code || '')}</td><td class="num">${+r.rep_commission_pct}%</td>
        <td class="num">${n.filter((a) => a.status === 'approved').length} / ${n.length}</td>
        <td class="num">${money(t.earned)}</td><td class="num">${money(t.paid)}</td><td class="num" style="font-weight:800;color:var(--ok)">${money(t.owing)}</td>
        <td style="white-space:nowrap"><button class="btn small" data-pay="${r.id}">Record payout</button> <button class="btn secondary small" data-agent="${r.id}">Edit</button></td></tr>`; }).join('')}</tbody></table></div>`
    : '<p class="muted">No sales reps yet.</p>'}
    ${S.comm.length ? `<h3 style="margin-top:28px">Commission history</h3><div class="table-wrap"><table><thead><tr><th>Date</th><th>Rep</th><th>What</th><th class="num">Profit</th><th class="num">Amount</th></tr></thead><tbody>
      ${S.comm.slice(0, 200).map((c) => `<tr><td>${date(c.created_at)}</td><td>${esc(repName(c.rep_id))}</td><td>${esc(c.note || c.kind)}</td><td class="num">${c.profit != null ? money(c.profit) : ''}</td><td class="num">${money(c.amount)}</td></tr>`).join('')}
    </tbody></table></div>` : ''}`;
  $$('#tab-reps [data-agent]').forEach((b) => b.addEventListener('click', () => openAgent(b.dataset.agent)));
  $$('#tab-reps [data-pay]').forEach((b) => b.addEventListener('click', () => {
    const r = S.agents.find((x) => x.id === b.dataset.pay); const t = repTotals(r.id);
    openModal(`${head('Record a payout', `${esc(r.full_name || r.email)} is owed ${money(t.owing)}`)}
      <div class="form"><div class="row">
        <div><label for="p-amt">Amount paid ($)</label><input id="p-amt" type="number" step="0.01" min="0" value="${t.owing > 0 ? t.owing : ''}"></div>
        <div><label for="p-note">Note</label><input id="p-note" type="text" placeholder="e.g. e-Transfer, November commission"></div>
      </div><button class="btn" id="p-save">Save payout</button></div>`);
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
function drawProducts() {
  $('#tab-products').innerHTML = `
    <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:16px">
      <p class="muted" style="margin:0">Add each SinaLite product, then its options and your cost for each quantity. Prices update automatically from your markups.</p>
      <button class="btn" id="new-product">New product</button>
    </div>
    ${S.products.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Product</th><th>Category</th><th>Markup</th><th>Options</th><th>Status</th><th></th></tr></thead>
      <tbody>${S.products.map((p) => `<tr>
        <td><b>${esc(p.name)}</b><br><span class="small muted">/${esc(p.slug)}</span></td>
        <td>${esc(p.category)}</td>
        <td>${p.default_markup_pct ?? `${S.settings.default_markup_pct} (default)`}%</td>
        <td>${p.product_variants.length}</td>
        <td>${p.active ? '<span class="pill ok">Live</span>' : '<span class="pill">Hidden</span>'}</td>
        <td><button class="btn secondary small" data-product="${p.id}">Edit</button></td>
      </tr>`).join('')}</tbody></table></div>` : '<div class="card"><p>No products yet. Click “New product” to add your first one.</p></div>'}`;
  $('#new-product').addEventListener('click', () => openProduct(null));
  $$('[data-product]').forEach((b) => b.addEventListener('click', () => openProduct(b.dataset.product)));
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
  let rows = p.product_variants
    .slice().sort((a, b) => a.sort - b.sort || a.quantity - b.quantity)
    .map((v) => ({ id: v.id, options: { ...v.options }, quantity: v.quantity, cost: v.cost, trim_w: v.trim_w, trim_h: v.trim_h, sides: v.sides, turnaround: v.turnaround || '', sku: v.sinalite_sku || '', active: v.active }));
  const removed = [];
  let keys = optKeys.slice();
  let imageUrl = p.image_url || '';

  openModal(`
    ${head(id ? `Edit ${esc(p.name)}` : 'New product')}
    <div class="form">
      <div class="row">
        <div><label for="p-name">Product name</label><input id="p-name" type="text" value="${esc(p.name)}" placeholder="Business Cards"></div>
        <div><label for="p-slug">Web address</label><input id="p-slug" type="text" value="${esc(p.slug)}" placeholder="business-cards"><div class="help">realtyprintgroup.com/shop/product/?p=<span id="slug-prev">${esc(p.slug)}</span></div></div>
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
      <p class="small muted" style="margin:0">Each row is one combination you can order from SinaLite, with your cost for that quantity. Trim size is the finished size in inches, used by the proof checker. Prices shown use your current markup and tiers.</p>
      <div><label for="p-keys">Option names (comma separated)</label><input id="p-keys" type="text" value="${esc(keys.join(', '))}"><div class="help">For example: Size, Stock, Coating, Sides. Quantity, cost and trim size have their own columns.</div></div>
      <div class="table-wrap" id="vt"></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn secondary small" id="add-row">Add row</button>
        <button class="btn secondary small" id="csv-toggle">Import from spreadsheet</button>
      </div>
      <div class="card flat hidden" id="csv-box">
        <p class="small" style="margin:0 0 8px">Paste rows copied from Excel or Google Sheets, or CSV text. The first row must be headings. Use <b>quantity</b>, <b>cost</b>, <b>trim_w</b>, <b>trim_h</b>, <b>sides</b>, <b>turnaround</b> and <b>sku</b>. Any other heading becomes an option, like Size or Stock.</p>
        <textarea id="csv" style="min-height:140px;font-family:ui-monospace,monospace;font-size:13px" placeholder="Size,Stock,Coating,quantity,cost,trim_w,trim_h,sides,turnaround&#10;3.5 x 2 in,16pt,Matte,250,18.40,3.5,2,2,3 business days"></textarea>
        <label class="check small" style="margin:8px 0"><input type="checkbox" id="csv-replace"><span>Replace all existing rows</span></label>
        <button class="btn small" id="csv-go">Import rows</button>
      </div>
      <div id="p-msg"></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" id="p-save">Save product</button>${id ? '<button class="btn secondary" id="p-del">Delete product</button>' : ''}</div>
    </div>`, true);

  const markup = () => ($('#p-markup').value === '' ? null : Number($('#p-markup').value));
  const tierCols = S.tiers.slice(0, 3);

  function readTable() {
    $$('#vt tbody tr').forEach((tr, i) => {
      const r = rows[i]; if (!r) return;
      keys.forEach((k, j) => (r.options[k] = tr.querySelector(`[data-o="${j}"]`).value.trim()));
      for (const f of ['quantity', 'cost', 'trim_w', 'trim_h', 'sides', 'turnaround', 'sku']) {
        const el = tr.querySelector(`[data-f="${f}"]`); if (el) r[f] = el.value;
      }
      r.active = tr.querySelector('[data-f=active]').checked;
    });
  }
  function drawTable() {
    $('#vt').innerHTML = `<table style="font-size:14px">
      <thead><tr>${keys.map((k) => `<th>${esc(k)}</th>`).join('')}<th>Qty</th><th>Your cost</th><th>Trim W″</th><th>Trim H″</th><th>Sides</th><th>Turnaround</th><th>SKU</th><th>Live</th>
      <th class="num">List price</th>${tierCols.map((t) => `<th class="num">${esc(t.name)}</th>`).join('')}<th class="num">Profit at list</th><th></th></tr></thead>
      <tbody>${rows.map((r, i) => {
        const list = priceFor(r.cost, markup());
        return `<tr>
        ${keys.map((k, j) => `<td><input data-o="${j}" type="text" value="${esc(r.options[k] || '')}" style="min-width:110px;min-height:38px"></td>`).join('')}
        <td><input data-f="quantity" type="number" min="1" value="${esc(r.quantity ?? '')}" style="width:90px;min-height:38px"></td>
        <td><input data-f="cost" type="number" min="0" step="0.01" value="${esc(r.cost ?? '')}" style="width:100px;min-height:38px"></td>
        <td><input data-f="trim_w" type="number" min="0" step="0.001" value="${esc(r.trim_w ?? '')}" style="width:80px;min-height:38px"></td>
        <td><input data-f="trim_h" type="number" min="0" step="0.001" value="${esc(r.trim_h ?? '')}" style="width:80px;min-height:38px"></td>
        <td><select data-f="sides" style="width:70px;min-height:38px"><option ${Number(r.sides) !== 2 ? 'selected' : ''}>1</option><option ${Number(r.sides) === 2 ? 'selected' : ''}>2</option></select></td>
        <td><input data-f="turnaround" type="text" value="${esc(r.turnaround || '')}" style="min-width:120px;min-height:38px"></td>
        <td><input data-f="sku" type="text" value="${esc(r.sku || '')}" style="width:100px;min-height:38px"></td>
        <td><input data-f="active" type="checkbox" ${r.active !== false ? 'checked' : ''} style="width:20px;height:20px"></td>
        <td class="num">${r.cost !== '' && r.cost != null ? money(list) : ''}</td>
        ${tierCols.map((t) => `<td class="num">${r.cost !== '' && r.cost != null ? money(priceFor(r.cost, markup(), { discount: Number(t.discount_pct) })) : ''}</td>`).join('')}
        <td class="num" style="color:var(--ok)">${r.cost !== '' && r.cost != null ? money(list - Number(r.cost)) : ''}</td>
        <td><button class="btn secondary small" data-del="${i}" aria-label="Remove row">✕</button></td>
      </tr>`; }).join('')}</tbody></table>`;
    $$('#vt input, #vt select').forEach((el) => el.addEventListener('change', () => { readTable(); drawTable(); }));
    $$('#vt [data-del]').forEach((b) => b.addEventListener('click', () => {
      readTable(); const r = rows.splice(Number(b.dataset.del), 1)[0]; if (r?.id) removed.push(r.id); drawTable();
    }));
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
        const v = (line[i] || '').trim();
        const k = lower[i];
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
    drawTable();
    toast(`${data.length - 1} rows added. Check them, then save.`);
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
    const rec = {
      name, slug, category: $('#p-cat').value.trim() || 'Print', short_description: $('#p-short').value.trim() || null,
      description: $('#p-desc').value.trim() || null, image_url: imageUrl || null, default_markup_pct: markup(),
      sort: Number($('#p-sort').value) || 0, active: $('#p-active').checked,
    };
    let pid = id;
    if (id) { const { error } = await db.from('products').update(rec).eq('id', id); if (error) { btn.disabled = false; return (msg.innerHTML = `<div class="notice bad">${esc(error.message)}</div>`); } }
    else {
      const { data, error } = await db.from('products').insert(rec).select('id').single();
      if (error) { btn.disabled = false; return (msg.innerHTML = `<div class="notice bad">${esc(error.message.includes('duplicate') ? 'That web address is already used by another product.' : error.message)}</div>`); }
      pid = data.id;
    }
    if (removed.length) await db.from('product_variants').delete().in('id', removed);
    const payload = rows.map((r, i) => {
      const opts = {}; keys.forEach((k) => { if (r.options[k]) opts[k] = r.options[k]; });
      const row = {
        product_id: pid, options: opts, quantity: Number(r.quantity), cost: Number(r.cost),
        trim_w: r.trim_w === '' || r.trim_w == null ? null : Number(r.trim_w), trim_h: r.trim_h === '' || r.trim_h == null ? null : Number(r.trim_h),
        sides: Number(r.sides) === 2 ? 2 : 1, turnaround: r.turnaround || null, sinalite_sku: r.sku || null, active: r.active !== false, sort: i,
      };
      if (r.id) row.id = r.id;
      return row;
    });
    const withId = payload.filter((r) => r.id), noId = payload.filter((r) => !r.id);
    if (withId.length) { const { error } = await db.from('product_variants').upsert(withId); if (error) { btn.disabled = false; return (msg.innerHTML = `<div class="notice bad">${esc(error.message)}</div>`); } }
    if (noId.length) { const { error } = await db.from('product_variants').insert(noId); if (error) { btn.disabled = false; return (msg.innerHTML = `<div class="notice bad">${esc(error.message)}</div>`); } }
    toast(noTrim ? `Saved. ${noTrim} row${noTrim === 1 ? ' has' : 's have'} no trim size, so the proof checker cannot check those.` : 'Product saved');
    closeModal(); await refresh();
  });

  $('#p-del')?.addEventListener('click', async () => {
    if (!window.confirm(`Delete ${p.name} and all its options? Past orders keep their details. To just hide it, untick “Live on site” instead.`)) return;
    const { error } = await db.from('products').delete().eq('id', id);
    if (error) return toast(error.message, true);
    toast('Product deleted'); closeModal(); await refresh();
  });
}

// ---------- Pricing and settings ----------
function drawPricing() {
  const s = S.settings;
  $('#tab-pricing').innerHTML = `
    <div class="grid cols-2" style="align-items:start">
      <div class="card form">
        <h3 style="margin:0">Store settings</h3>
        <div class="row">
          <div><label for="s-markup">Default list markup (%)</label><input id="s-markup" type="number" step="0.5" value="${s.default_markup_pct}"><div class="help">Used for products without their own markup.</div></div>
          <div><label for="s-min">Minimum markup (%)</label><input id="s-min" type="number" step="0.5" value="${s.min_markup_pct}"><div class="help">Safety floor. No discount goes below this.</div></div>
        </div>
        <div class="row">
          <div><label for="s-cb">Cashback (%)</label><input id="s-cb" type="number" step="0.1" value="${s.cashback_pct}"></div>
          <div><label for="s-ship">Shipping in Ontario ($)</label><input id="s-ship" type="number" step="0.01" value="${s.shipping_flat}"><div class="help">0 shows as free shipping.</div></div>
        </div>
        <div class="row">
          <div><label for="s-ship-out">Shipping outside Ontario, per order ($)</label><input id="s-ship-out" type="number" step="0.01" value="${s.shipping_outside_on ?? 25}"><div class="help">One flat fee for any order shipping to another province.</div></div>
          <div></div>
        </div>
        <div class="row">
          <div><label for="s-round">Price rounding</label><select id="s-round">
            <option value="cent" ${s.price_rounding === 'cent' ? 'selected' : ''}>Exact to the cent</option>
            <option value="dollar" ${s.price_rounding === 'dollar' ? 'selected' : ''}>Round up to the dollar</option>
            <option value="99" ${s.price_rounding === '99' ? 'selected' : ''}>Round to .99</option></select></div>
          <div><label for="s-email">Email for new order alerts</label><input id="s-email" type="email" value="${esc(s.admin_email || '')}"></div>
        </div>
        <button class="btn" id="s-save" style="justify-self:start">Save settings</button>
      </div>
      <div class="card">
        <h3>Pricing tiers</h3>
        <p class="small muted">A tier is a % off the list price. New accounts start on the first tier named “Standard”.</p>
        <div class="table-wrap"><table><thead><tr><th>Name</th><th>% off list</th><th>Agents</th><th></th></tr></thead><tbody>
          ${S.tiers.map((t) => `<tr><td><input type="text" data-tn="${t.id}" value="${esc(t.name)}" style="min-height:38px"></td><td><input type="number" step="0.5" min="0" max="90" data-td="${t.id}" value="${t.discount_pct}" style="width:100px;min-height:38px"></td><td>${S.agents.filter((a) => a.tier_id === t.id).length}</td><td><button class="btn secondary small" data-tdel="${t.id}" aria-label="Delete tier">✕</button></td></tr>`).join('')}
        </tbody></table></div>
        <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap"><button class="btn small" id="t-save">Save tiers</button><button class="btn secondary small" id="t-add">Add tier</button></div>
      </div>
    </div>
    <div class="card" style="margin-top:24px">
      <h3>Markup calculator</h3>
      <p class="small muted">Type a SinaLite cost to see what each tier pays, your profit and the cashback.</p>
      <div class="row form" style="grid-template-columns:repeat(2,minmax(0,200px))"><div><label for="calc-cost">SinaLite cost ($)</label><input id="calc-cost" type="number" step="0.01" value="50"></div><div><label for="calc-mk">Markup (%)</label><input id="calc-mk" type="number" step="0.5" value="${s.default_markup_pct}"></div></div>
      <div class="table-wrap" style="margin-top:12px" id="calc-out"></div>
    </div>`;

  const calc = () => {
    const cost = Number($('#calc-cost').value) || 0, mk = $('#calc-mk').value;
    const rowsHtml = [{ name: 'List price', discount_pct: 0 }, ...S.tiers].map((t) => {
      const price = priceFor(cost, mk, { discount: Number(t.discount_pct) });
      const cb = price * Number(S.settings.cashback_pct) / 100;
      return `<tr><td>${esc(t.name)}${t.id ? ` (${+t.discount_pct}% off)` : ''}</td><td class="num">${money(price)}</td><td class="num">${money(cb)}</td><td class="num" style="color:var(--ok)">${money(price - cost - cb)}</td><td class="num">${price ? Math.round(((price - cost - cb) / price) * 100) : 0}%</td></tr>`;
    }).join('');
    $('#calc-out').innerHTML = `<table><thead><tr><th>Who</th><th class="num">They pay</th><th class="num">Cashback</th><th class="num">Your profit</th><th class="num">Margin</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
  };
  $('#calc-cost').addEventListener('input', calc); $('#calc-mk').addEventListener('input', calc); calc();

  $('#s-save').addEventListener('click', async () => {
    const { error } = await db.from('settings').update({
      default_markup_pct: Number($('#s-markup').value), min_markup_pct: Number($('#s-min').value), cashback_pct: Number($('#s-cb').value),
      shipping_flat: Number($('#s-ship').value) || 0, shipping_outside_on: Number($('#s-ship-out').value) || 0, price_rounding: $('#s-round').value, admin_email: $('#s-email').value.trim() || null, updated_at: new Date().toISOString(),
    }).eq('id', 1);
    if (error) return toast(error.message, true);
    toast('Settings saved'); await refresh();
  });
  $('#t-save').addEventListener('click', async () => {
    for (const t of S.tiers) {
      const name = $(`[data-tn="${t.id}"]`).value.trim(), d = Number($(`[data-td="${t.id}"]`).value);
      if (name !== t.name || d !== Number(t.discount_pct)) {
        const { error } = await db.from('pricing_tiers').update({ name, discount_pct: d }).eq('id', t.id);
        if (error) return toast(error.message, true);
      }
    }
    toast('Tiers saved'); await refresh();
  });
  $('#t-add').addEventListener('click', async () => {
    const { error } = await db.from('pricing_tiers').insert({ name: `New tier ${S.tiers.length + 1}`, discount_pct: 0 });
    if (error) return toast(error.message, true);
    await refresh();
  });
  $$('[data-tdel]').forEach((b) => b.addEventListener('click', async () => {
    const n = S.agents.filter((a) => a.tier_id === b.dataset.tdel).length;
    if (!window.confirm(n ? `${n} accounts use this tier. They will pay list price until you move them. Delete it?` : 'Delete this tier?')) return;
    const { error } = await db.from('pricing_tiers').delete().eq('id', b.dataset.tdel);
    if (error) return toast(error.message, true);
    await refresh();
  }));
}

try { await load(); show('dash'); }
catch (e) { $('#gate').innerHTML = `<div class="notice bad">${esc(e.message)}</div>`; }
