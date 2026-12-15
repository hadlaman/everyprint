// Emails you when a new agent registers (only if email notifications are set up).
import { admin, json, notify, esc } from '../lib/shared.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const { email } = await req.json().catch(() => ({}));
  if (!email) return json({ ok: true });
  let db;
  try { db = admin(); } catch (e) { console.error('notify-signup: ' + e.message + ' (add SUPABASE_SERVICE_ROLE_KEY in Netlify)'); return json({ ok: true }); }
  const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const { data: p } = await db.from('profiles').select('*').eq('email', String(email).toLowerCase()).eq('status', 'pending').gte('created_at', since).maybeSingle();
  if (!p) return json({ ok: true });
  const { data: s } = await db.from('settings').select('admin_email').eq('id', 1).single();
  await notify(
    `New agent waiting for approval: ${p.full_name || p.email}`,
    `<p><b>${esc(p.full_name)}</b><br>${esc(p.brokerage)}<br>RECO: ${esc(p.reco_number)}<br>${esc(p.email)} · ${esc(p.phone)}</p><p><a href="https://www.realtyprintgroup.com/admin/">Review and approve them in the admin panel</a></p>`,
    s?.admin_email
  );
  return json({ ok: true });
};
