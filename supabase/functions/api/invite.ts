// Client invites. Admin only: invite a client (we make their account so manual orders can be linked
// right away) or send the invite again. Public: /join reads the invite and lets them choose a password.
// The email link points to everyprint.ca/join/, and the token is used once, when they save a password.
import { admin, requireAdmin, json, preflight, notify, SITE_URL, HELLO_FROM, CONTACT_EMAIL } from './lib.ts';
import { inviteEmail } from './emails.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.45.4';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clip = (s: unknown, n = 200) => String(s ?? '').trim().slice(0, n);
// Exact, case blind email match (_ and % are wildcards in ilike, and emails can contain _)
const exact = (email: string) => email.replace(/[\\%_]/g, (c) => '\\' + c);

// Links manual orders with this email that are not on any account yet
async function linkOrders(db: SupabaseClient, id: string, email: string) {
  const { data } = await db.from('manual_orders').update({ agent_id: id }).is('agent_id', null).ilike('email', exact(email)).select('id');
  return data?.length || 0;
}

// deno-lint-ignore no-explicit-any
async function sendInvite(db: SupabaseClient, profile: any, me: any, note: string, linked: number, resend: boolean) {
  const row = { profile_id: profile.id, token: crypto.randomUUID(), expires_at: new Date(Date.now() + 30 * 864e5).toISOString(), invited_by: me.user.id, note: note || null, updated_at: new Date().toISOString() };
  const { data: old } = await db.from('client_invites').select('sent_count, note').eq('profile_id', profile.id).maybeSingle();
  const { error } = await db.from('client_invites').upsert({ ...row, note: note || old?.note || null, sent_count: (old?.sent_count || 0) + 1 });
  if (error) throw new Error('Could not save the invite: ' + error.message);
  await db.from('profiles').update({ invited_at: new Date().toISOString() }).eq('id', profile.id);
  const { data: s } = await db.from('settings').select('cashback_pct').eq('id', 1).single();
  const { count } = resend ? await db.from('manual_orders').select('id', { count: 'exact', head: true }).eq('agent_id', profile.id) : { count: linked };
  const mail = inviteEmail({ name: profile.full_name, url: `${SITE_URL}/join/?t=${row.token}`, note: note || old?.note || '', linked: count || 0, from: (me.profile?.full_name || '').split(' ')[0], credit: Number(s?.cashback_pct ?? 2) });
  return await notify(mail.subject, mail.html, profile.email, { from: HELLO_FROM, replyTo: CONTACT_EMAIL });
}

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  const db = admin();
  // deno-lint-ignore no-explicit-any
  let me: any;
  try { me = await requireAdmin(req, db); } catch (r) { return r as Response; }
  const b = await req.json().catch(() => ({}));
  const note = clip(b.note, 600);

  if (b.action === 'resend') {
    const { data: p } = await db.from('profiles').select('*').eq('id', b.profile_id).maybeSingle();
    if (!p?.email) return json({ error: 'That account was not found.' }, 404);
    if (p.joined_at) return json({ error: `${p.full_name || p.email} already joined. Send a password reset instead if they are stuck.` }, 409);
    if (!p.invited_at) return json({ error: 'This person made their own account, so there is no invite to send. Send a password reset instead.' }, 409);
    const sent = await sendInvite(db, p, me, note, 0, true);
    return sent ? json({ ok: true, to: p.email }) : json({ error: 'The invite could not be emailed.' }, 502);
  }

  if (b.action !== 'invite') return json({ error: 'Bad request' }, 400);
  const email = clip(b.email).toLowerCase();
  if (!EMAIL_RE.test(email)) return json({ error: 'Add a valid email address.' }, 400);
  const name = clip(b.name, 120);
  if (!name) return json({ error: 'Add their name.' }, 400);
  let rep: string | null = null;
  if (b.rep_id) {
    const { data: r } = await db.from('profiles').select('id').eq('id', b.rep_id).eq('is_rep', true).maybeSingle();
    rep = r?.id || null;
  }

  // Already on file?
  const { data: existing } = await db.from('profiles').select('*').ilike('email', exact(email)).limit(1).maybeSingle();
  if (existing) {
    const linked = b.link_orders === false ? 0 : await linkOrders(db, existing.id, email);
    if (existing.invited_at && !existing.joined_at) {
      const sent = await sendInvite(db, existing, me, note, linked, true);
      return json({ ok: sent, id: existing.id, linked, resent: true, sent, ...(sent ? {} : { error: 'The invite could not be emailed.' }) });
    }
    return json({ ok: true, id: existing.id, linked, exists: true, sent: false });
  }

  // New account with no password yet. Confirmed, because we only ever send the link to this address.
  const made = await db.auth.admin.createUser({
    email, email_confirm: true,
    user_metadata: { full_name: name, phone: clip(b.phone, 40) || null, company: clip(b.company, 160) || null, invited: true },
  });
  if (made.error || !made.data?.user) return json({ error: 'Could not create the account: ' + (made.error?.message || 'unknown error') }, 400);
  const id = made.data.user.id;
  const patch: Record<string, unknown> = { full_name: name, invited_at: new Date().toISOString() };
  if (clip(b.phone, 40)) patch.phone = clip(b.phone, 40);
  if (clip(b.company, 160)) patch.brokerage = clip(b.company, 160);
  if (rep) patch.referred_by = rep;
  await db.from('profiles').update(patch).eq('id', id);
  const { data: profile } = await db.from('profiles').select('*').eq('id', id).single();
  const linked = b.link_orders === false ? 0 : await linkOrders(db, id, email);
  const sent = await sendInvite(db, profile, me, note, linked, false);
  return json({ ok: true, id, linked, sent, ...(sent ? {} : { warning: 'The account was made, but the invite email could not be sent. Try Resend invite.' }) });
};

/** Public: the /join/ page. peek shows who the invite is for; set saves their password once. */
export async function join(req: Request): Promise<Response> {
  const pre = preflight(req); if (pre) return pre;
  const b = await req.json().catch(() => ({}));
  const t = clip(b.t, 60);
  if (!UUID.test(t)) return json({ error: 'This invite link is not complete. Check the email, or ask us for a new one.' }, 400);
  const db = admin();
  const { data: inv } = await db.from('client_invites').select('profile_id, expires_at').eq('token', t).maybeSingle();
  if (!inv) return json({ error: 'This invite was already used or replaced by a newer one.', used: true }, 404);
  if (new Date(inv.expires_at) < new Date()) return json({ error: 'This invite has expired. Reply to the email and we will send a new one.', expired: true }, 410);
  const { data: p } = await db.from('profiles').select('id, email, full_name, joined_at, status').eq('id', inv.profile_id).single();
  if (!p?.email || p.status === 'rejected') return json({ error: 'This invite is no longer active.' }, 404);

  if (b.action === 'set') {
    const pw = String(b.password || '');
    if (pw.length < 8) return json({ error: 'Use at least 8 characters.' }, 400);
    if (pw.length > 72) return json({ error: 'That password is too long. Use 72 characters or fewer.' }, 400);
    const up = await db.auth.admin.updateUserById(p.id, { password: pw, user_metadata: { invited: false } });
    if (up.error) return json({ error: up.error.message }, 400);
    await db.from('client_invites').delete().eq('profile_id', p.id);
    await db.from('profiles').update({ joined_at: new Date().toISOString() }).eq('id', p.id);
    return json({ ok: true, email: p.email });
  }
  return json({ name: String(p.full_name || '').split(' ')[0], email: p.email });
}
