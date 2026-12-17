// Admin only: emails the customer about a manual order (confirmed, in production, shipped, cancelled).
import { admin, requireAdmin, json, preflight, notify, CONTACT_EMAIL } from './lib.ts';
import { manualOrderEmail } from './emails.ts';

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  const db = admin();
  try { await requireAdmin(req, db); } catch (r) { return r as Response; }
  const { id, event } = await req.json().catch(() => ({}));
  if (!id || !['received', 'production', 'shipped', 'cancelled'].includes(event)) return json({ error: 'Bad request' }, 400);
  const { data: r } = await db.from('manual_orders').select('*, profiles:agent_id(email)').eq('id', id).single();
  const to = r?.email || r?.profiles?.email;
  if (!to) return json({ ok: false, error: 'This order has no email address.' });
  const mail = manualOrderEmail(event, r);
  const ok = await notify(mail.subject, mail.html, to, { replyTo: CONTACT_EMAIL });
  if (ok) await db.from('manual_orders').update({ last_emailed: event, last_emailed_at: new Date().toISOString() }).eq('id', id);
  return json({ ok });
};
