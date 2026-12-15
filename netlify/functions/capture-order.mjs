// Called after the agent approves the payment in PayPal. Captures the money and marks the order paid.
import { sendOrderEmail, admin, requireAgent, json, paypal, money, CURRENCY, notify, esc } from '../lib/shared.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const db = admin();
  let agent;
  try { agent = await requireAgent(req, db); } catch (r) { return r; }
  const { user, profile } = agent;

  const { paypalOrderId } = await req.json().catch(() => ({}));
  if (!paypalOrderId) return json({ error: 'Missing payment reference.' }, 400);

  const { data: order } = await db.from('orders').select('*').eq('paypal_order_id', paypalOrderId).single();
  if (!order || order.agent_id !== user.id) return json({ error: 'Order not found.' }, 404);
  if (order.status !== 'pending_payment') return json({ ok: true, orderId: order.id, orderNumber: order.order_number });

  const cap = await paypal(`/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {}, 'POST', `rpg-capture-${order.id}`);
  const capture = cap.data?.purchase_units?.[0]?.payments?.captures?.[0];
  const already = cap.data?.details?.[0]?.issue === 'ORDER_ALREADY_CAPTURED';
  if (!cap.ok && !already) {
    console.error('PayPal capture failed', cap.status, JSON.stringify(cap.data));
    const declined = cap.data?.details?.[0]?.issue === 'INSTRUMENT_DECLINED';
    return json({ error: declined ? 'Your payment method was declined. Please try another one.' : 'Payment could not be completed.', declined }, 402);
  }
  if (!already) {
    const paidValue = Number(capture?.amount?.value || 0);
    if (cap.data.status !== 'COMPLETED' || capture?.amount?.currency_code !== CURRENCY || money(paidValue) !== money(order.total)) {
      console.error('Capture mismatch', JSON.stringify(cap.data));
      return json({ error: 'Payment amount did not match. Please contact us.' }, 409);
    }
  }

  let note = order.notes;
  if (order.credit_used > 0) {
    const { data: bal } = await db.rpc('credit_balance', { p_agent: user.id });
    const usable = Math.min(Number(bal || 0), Number(order.credit_used));
    if (usable > 0) {
      await db.from('credit_ledger').insert({ agent_id: user.id, order_id: order.id, amount: -money(usable), kind: 'redeem', note: `Used on order #${order.order_number}` });
    }
    if (usable < order.credit_used) {
      note = `${note ? note + '\n' : ''}[Admin] Credit shortfall of $${money(order.credit_used - usable).toFixed(2)} at payment time.`;
    }
  }

  await db.from('orders').update({ status: 'paid', paypal_capture_id: capture?.id || null, notes: note }).eq('id', order.id);

  const { data: settings } = await db.from('settings').select('admin_email').eq('id', 1).single();
  await notify(
    `New paid order #${order.order_number} ($${Number(order.total).toFixed(2)})`,
    `<p><b>${esc(profile.full_name)}</b> (${esc(profile.brokerage || '')}) paid order #${order.order_number} for $${Number(order.total).toFixed(2)} CAD.</p><p>Open the admin panel to review the files and send it to SinaLite.</p>`,
    settings?.admin_email
  );
  await sendOrderEmail(db, order.id, 'received');
  return json({ ok: true, orderId: order.id, orderNumber: order.order_number });
};
