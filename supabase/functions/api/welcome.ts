// Sends the welcome email once, after a customer has confirmed their new account.
// Called by the account page; safe to call on every visit.
import { admin, requireUser, json, preflight, notify, HELLO_FROM, CONTACT_EMAIL } from './lib.ts';
import { welcomeEmail } from './emails.ts';

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  const db = admin();
  let who;
  try { who = await requireUser(req, db); } catch (r) { return r as Response; }
  const { user, profile, guest } = who;
  if (guest || !user.email || !user.email_confirmed_at || !profile) return json({ ok: true, sent: false });
  if (profile.welcomed_at) return json({ ok: true, sent: false });

  // Claim the welcome first, so two tabs can never send it twice.
  const { data: claimed } = await db.from('profiles').update({ welcomed_at: new Date().toISOString() })
    .eq('id', user.id).is('welcomed_at', null).select('id').maybeSingle();
  if (!claimed) return json({ ok: true, sent: false });

  const { data: s } = await db.from('settings').select('cashback_pct').eq('id', 1).single();
  const mail = welcomeEmail({ name: profile.full_name, credit: Number(s?.cashback_pct ?? 2) });
  const sent = await notify(mail.subject, mail.html, user.email, { from: HELLO_FROM, replyTo: CONTACT_EMAIL });
  if (!sent) await db.from('profiles').update({ welcomed_at: null }).eq('id', user.id); // try again next visit
  return json({ ok: true, sent });
};
