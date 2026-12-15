import { chrome, sb, requireLogin, money, esc, $, $$, date, toast, apiPost } from '/js/common.js';

chrome();
const m = await requireLogin();
if (!m) throw new Error('redirecting');
if (!m.profile?.is_rep) {
  $('#gate').innerHTML = '<div class="notice bad">This page is for Realty Print Group sales reps. If you should have access, email hello@realtyprintgroup.com.</div>';
  throw new Error('not a rep');
}
$('#app').classList.remove('hidden');
const db = await sb();

const stat = (label, value, sub = '', color = '') =>
  `<div class="card flat"><p class="muted small" style="margin:0">${label}</p><div style="font-size:30px;font-weight:800;${color ? `color:${color}` : ''}">${value}</div>${sub ? `<p class="small muted" style="margin:0">${sub}</p>` : ''}</div>`;

async function draw() {
  const [sum, agents, lines] = await Promise.all([db.rpc('rep_summary'), db.rpc('rep_agents'), db.rpc('rep_commission_lines')]);
  for (const r of [sum, agents, lines]) if (r.error) { $('#gate').innerHTML = `<div class="notice bad">${esc(r.error.message)}</div>`; return; }
  const s = sum.data?.[0] || {};
  const list = agents.data || [];
  const pending = list.filter((a) => a.status === 'pending');
  const mine = list.filter((a) => a.mine);

  $('#rep-stats').className = 'grid cols-4';
  $('#rep-stats').innerHTML =
    stat('Commission owing to you', money(s.balance), 'earned minus paid out', 'var(--ok)') +
    stat('Earned all time', money(s.earned)) +
    stat('Paid out', money(s.paid)) +
    stat('Your active agents', `${s.active_agents || 0}`, `${s.agents || 0} signed up with your link`);

  const link = `${location.origin}/register/?ref=${encodeURIComponent(s.rep_code || '')}`;
  $('#ref-link').value = s.rep_code ? link : 'Your referral code is being set up. Check back soon.';
  $('#comm-note').textContent = `You earn ${+s.pct || 0}% of the profit on every order from your agents. Profit is what the agent paid for their products, minus the print and shipping cost and their 2% cashback. Commission is added when the order goes to production and removed if an order is cancelled.`;

  $('#pending').innerHTML = pending.length ? `<div class="table-wrap"><table>
    <thead><tr><th>Agent</th><th>RECO</th><th>Applied</th><th></th></tr></thead>
    <tbody>${pending.map((a) => `<tr>
      <td><b>${esc(a.full_name || '')}</b> ${a.mine ? '<span class="pill ok">Your link</span>' : ''}<br><span class="small muted">${esc(a.brokerage || '')} · ${esc(a.city || '')}<br>${esc(a.email || '')} · ${esc(a.phone || '')}</span></td>
      <td>${esc(a.reco_number || '')}</td>
      <td>${date(a.created_at)}</td>
      <td style="white-space:nowrap">
        ${a.mine ? '' : `<label class="small" style="display:block;margin-bottom:6px"><input type="checkbox" data-claim="${a.id}"> I brought in this agent</label>`}
        <button class="btn small" data-review="${a.id}" data-s="approved">Approve</button>
        <button class="btn secondary small" data-review="${a.id}" data-s="rejected">Decline</button>
      </td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Nobody is waiting right now.</p>';

  $('#mine').innerHTML = mine.length ? `<div class="table-wrap"><table>
    <thead><tr><th>Agent</th><th>Status</th><th class="num">Orders</th><th class="num">Spent</th></tr></thead>
    <tbody>${mine.map((a) => `<tr>
      <td><b>${esc(a.full_name || '')}</b><br><span class="small muted">${esc(a.brokerage || '')} · ${esc(a.email || '')}</span></td>
      <td><span class="pill ${a.status === 'approved' ? 'ok' : a.status === 'rejected' ? 'bad' : 'warn'}">${esc(a.status)}</span></td>
      <td class="num">${a.orders}</td><td class="num">${money(a.spent)}</td></tr>`).join('')}</tbody></table></div>`
    : '<p class="muted">No agents yet. Share your link to get started.</p>';

  const L = lines.data || [];
  const kind = { earn: 'Commission', reverse: 'Cancelled order', payout: 'Paid to you', adjust: 'Adjustment' };
  $('#lines').innerHTML = L.length ? `<div class="table-wrap"><table>
    <thead><tr><th>Date</th><th>What</th><th>Agent</th><th class="num">Order</th><th class="num">Amount</th></tr></thead>
    <tbody>${L.map((l) => `<tr>
      <td>${date(l.created_at)}</td>
      <td>${esc(kind[l.kind] || l.kind)}${l.note && l.kind !== 'earn' ? `<br><span class="small muted">${esc(l.note)}</span>` : ''}</td>
      <td>${esc(l.agent_name || '')}</td>
      <td class="num">${l.order_number ? `#${l.order_number}<br><span class="small muted">${money(l.order_subtotal)}</span>` : ''}</td>
      <td class="num" style="font-weight:700;color:${Number(l.amount) < 0 ? 'var(--bad, #b42318)' : 'var(--ok)'}">${money(l.amount)}</td></tr>`).join('')}</tbody></table></div>`
    : '<p class="muted">Commission shows up here as soon as your agents start ordering.</p>';

  $$('[data-review]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.review, status = b.dataset.s;
    const claim = !!document.querySelector(`[data-claim="${id}"]`)?.checked;
    b.disabled = true;
    const { error } = await db.rpc('rep_review_agent', { p_agent: id, p_status: status, p_claim: claim });
    if (error) { b.disabled = false; return toast(error.message, true); }
    let mailed = false;
    try { mailed = (await apiPost('notify-status', { agent_id: id })).ok !== false; } catch {}
    toast(status === 'approved' ? (mailed ? 'Approved. We emailed them that their pricing is unlocked.' : 'Approved. Please let them know, the email could not be sent.') : (mailed ? 'Declined, and we let them know by email.' : 'Declined.'), !mailed);
    draw();
  }));
}

$('#ref-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#ref-link').value); toast('Link copied'); } catch { $('#ref-link').select(); }
});

draw();
