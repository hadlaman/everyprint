// Admin only: emails the agent when their order goes to production, ships or is cancelled.
import { admin, json, sendOrderEmail } from '../lib/shared.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  let db;
  try { db = admin(); } catch (e) { console.error('notify-order: ' + e.message); return json({ ok: false }); }
  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return json({ error: 'Please log in again.' }, 401);
  const { data: u } = await db.auth.getUser(token);
  if (!u?.user) return json({ error: 'Please log in again.' }, 401);
  const { data: me } = await db.from('profiles').select('is_admin').eq('id', u.user.id).single();
  if (!me?.is_admin) return json({ error: 'Not allowed' }, 403);
  const { order_id, event } = await req.json().catch(() => ({}));
  if (!order_id || !['production', 'shipped', 'cancelled'].includes(event)) return json({ error: 'Bad request' }, 400);
  return json({ ok: await sendOrderEmail(db, order_id, event) });
};
