// Called by the thank you page after Stripe sends the customer back. Checks the payment with Stripe
// and marks the order paid. The Stripe webhook does the same thing, whichever arrives first wins.
import { admin, json, preflight, stripe, markPaid } from './lib.ts';

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  const { session_id } = await req.json().catch(() => ({}));
  if (!session_id || !/^cs_[A-Za-z0-9_]+$/.test(session_id)) return json({ error: 'Missing payment reference.' }, 400);
  let st;
  try { st = await stripe(`/checkout/sessions/${encodeURIComponent(session_id)}`, undefined, 'GET'); }
  catch (e) { return json({ error: (e as Error).message }, 503); }
  if (!st.ok) return json({ error: 'We could not find that payment.' }, 404);
  const db = admin();
  const r = await markPaid(db, st.data);
  if (!r.ok) return json({ error: r.error, pending: !!r.pending }, r.pending ? 202 : 409);
  return json({ ok: true, orderNumber: r.order.order_number, total: r.order.total, email: r.order.email });
};
