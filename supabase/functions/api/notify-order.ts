// Admin only: emails the customer when their order goes to production, ships or is cancelled.
import { admin, requireAdmin, json, preflight, sendOrderEmail } from './lib.ts';

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  const db = admin();
  try { await requireAdmin(req, db); } catch (r) { return r as Response; }
  const { order_id, event } = await req.json().catch(() => ({}));
  if (!order_id || !['received', 'production', 'shipped', 'cancelled'].includes(event)) return json({ error: 'Bad request' }, 400);
  return json({ ok: await sendOrderEmail(db, order_id, event) });
};
