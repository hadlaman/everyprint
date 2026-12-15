// Stripe webhook: marks orders paid even if the customer closes the tab before returning to the site.
// In Stripe, add an endpoint pointing here for checkout.session.completed and
// checkout.session.async_payment_succeeded, then save its signing secret as STRIPE_WEBHOOK_SECRET.
import { admin, json, verifyStripeSignature, markPaid, CORS } from './lib.ts';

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
  return json({ received: true });
};
