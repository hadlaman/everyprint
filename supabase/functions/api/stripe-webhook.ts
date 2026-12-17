// Stripe webhook: marks orders paid even if the customer closes the tab before returning to the site.
// In Stripe, add an endpoint pointing here for checkout.session.completed and
// checkout.session.async_payment_succeeded, then save its signing secret as STRIPE_WEBHOOK_SECRET.
import { admin, json, verifyStripeSignature, markPaid, notify, esc, CORS, stripe, stripeFee, money } from './lib.ts';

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
      const outOfBand = inv.paid_out_of_band === true || (!inv.charge && !inv.payment_intent && Number(inv.amount_paid) === 0);
      const { data: r } = await db.from('manual_orders').update({ invoice_status: 'paid', paid_at: new Date().toISOString(), paid_via: outOfBand ? 'Marked paid' : 'Card (Stripe)' })
        .eq('id', id).neq('invoice_status', 'paid').select('ref, customer_name, client_total').maybeSingle();
      const { data: s } = await db.from('settings').select('admin_email, stripe_invoice_pct').eq('id', 1).single();
      if (outOfBand) await db.from('manual_orders').update({ pay_method: 'offline' }).eq('id', id);
      else {
        // Find the card payment behind the invoice (older and newer Stripe API shapes)
        let charge = typeof inv.charge === 'string' ? inv.charge : inv.charge?.id || null;
        let pi = typeof inv.payment_intent === 'string' ? inv.payment_intent : inv.payment_intent?.id || null;
        if (!charge && !pi) {
          const ip = await stripe(`/invoice_payments?invoice=${inv.id}&limit=1`, undefined, 'GET');
          const pay = ip.data?.data?.[0]?.payment;
          charge = typeof pay?.charge === 'string' ? pay.charge : null;
          pi = typeof pay?.payment_intent === 'string' ? pay.payment_intent : null;
        }
        const card = await stripeFee({ charge, paymentIntent: pi });
        // Stripe bills its 0.4% invoicing fee separately, so it is added on top of the card fee
        if (card != null) await db.from('manual_orders').update({ pay_method: 'card', stripe_fee: money(card + Number(inv.amount_paid) / 100 * Number(s?.stripe_invoice_pct ?? 0.4) / 100), stripe_fee_actual: true }).eq('id', id);
      }
      if (r) {
        const amt = '$' + (Number(inv.amount_paid || inv.total) / 100).toFixed(2);
        await notify(`Invoice paid: ${r.ref}, ${amt}`, `<p style="font-family:Arial,sans-serif;font-size:15px">${esc(r.customer_name)} paid invoice ${esc(inv.number || '')} for order ${esc(r.ref)} (${amt}). It is marked paid in the admin.</p>`, s?.admin_email);
      }
    }
  }
  return json({ received: true });
};
