// Stripe webhook: marks orders paid even if the customer closes the tab before returning to the site.
// In Stripe, add an endpoint pointing here for checkout.session.completed and
// checkout.session.async_payment_succeeded, then save its signing secret as STRIPE_WEBHOOK_SECRET.
import { admin, json, verifyStripeSignature, markPaid, notify, esc, CORS } from './lib.ts';

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  if (!secret) return json({ error: 'Webhook secret is not set' }, 500);
  const payload = await req.text();
  const ok = await verifyStripeSignature(payload, req.headers.get('stripe-signature') || '', secret);
  if (!ok) return json({ error: 'Bad signature' }, 400);
  const event = JSON.parse(payload);
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const r = await markPaid(admin(), event.data.object);
    if (!r.ok && !r.pending) console.error('webhook markPaid', r.error, event.data.object?.id);
  }
  if (event.type === 'invoice.paid') {
    // A manual order's invoice was paid (online, or marked paid in Stripe)
    const inv = event.data.object;
    const id = inv?.metadata?.manual_order_id;
    if (id) {
      const db = admin();
      const outOfBand = !inv.charge && !inv.payment_intent && Number(inv.amount_paid) === 0;
      const { data: r } = await db.from('manual_orders').update({ invoice_status: 'paid', paid_at: new Date().toISOString(), paid_via: outOfBand ? 'Marked paid' : 'Card (Stripe)' })
        .eq('id', id).neq('invoice_status', 'paid').select('ref, customer_name, client_total').maybeSingle();
      if (r) {
        const { data: s } = await db.from('settings').select('admin_email').eq('id', 1).single();
        const amt = '$' + (Number(inv.amount_paid || inv.total) / 100).toFixed(2);
        await notify(`Invoice paid: ${r.ref}, ${amt}`, `<p style="font-family:Arial,sans-serif;font-size:15px">${esc(r.customer_name)} paid invoice ${esc(inv.number || '')} for order ${esc(r.ref)} (${amt}). It is marked paid in the admin.</p>`, s?.admin_email);
      }
    }
  }
  return json({ received: true });
};
