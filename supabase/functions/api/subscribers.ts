// Print tips and offers subscribers.
// Public: unsubscribe (one click from the email footer, or the List-Unsubscribe header).
// Admin only: preview, test and send the monthly email from the Subscribers tab.
import { admin, requireAdmin, requireUser, json, preflight, CORS, HELLO_FROM, CONTACT_EMAIL } from './lib.ts';
import { offerEmail } from './emails.ts';

const SITE = 'https://everyprint.ca';
const API = 'https://nhgxheotxqiaolfzxkvz.supabase.co/functions/v1/api';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const unsubPage = (token: string) => `${SITE}/unsubscribe/?t=${token}`;
const oneClick = (token: string) => `${API}/unsubscribe?t=${token}`;

// deno-lint-ignore no-explicit-any
function campaign(b: any) {
  const c = {
    subject: String(b.subject || '').trim().slice(0, 150),
    heading: String(b.heading || '').trim().slice(0, 150),
    body: String(b.body || '').trim().slice(0, 8000),
    button_label: String(b.button_label || '').trim().slice(0, 60),
    button_url: String(b.button_url || '').trim().slice(0, 500),
    preheader: String(b.preheader || '').trim().slice(0, 150),
  };
  if (!c.subject) throw json({ error: 'Add a subject line.' }, 400);
  if (!c.body) throw json({ error: 'Write the email first.' }, 400);
  if (c.button_url && !/^https:\/\//.test(c.button_url)) throw json({ error: 'The button link has to start with https://' }, 400);
  if (c.button_url && !c.button_label) throw json({ error: 'Add a label for the button, or clear the link.' }, 400);
  return c;
}

/** Unsubscribe: works from the site page (JSON) and from mail apps' one click POST. */
export async function unsubscribe(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  let token = new URL(req.url).searchParams.get('t') || '';
  if (!token) { const b = await req.json().catch(() => ({})); token = String(b.t || b.token || ''); }
  if (!UUID.test(token)) return json({ error: 'That unsubscribe link is not valid.' }, 400);
  const db = admin();
  const { data } = await db.from('subscribers').update({ status: 'unsubscribed', unsubscribed_at: new Date().toISOString() })
    .eq('token', token).select('email').maybeSingle();
  if (!data) return json({ error: 'That unsubscribe link is not valid.' }, 404);
  return json({ ok: true, email: data.email });
}

/** The signed in customer's own print tips subscription, shown as a checkbox on the account page. */
export async function mySubscription(req: Request): Promise<Response> {
  const pre = preflight(req); if (pre) return pre;
  const db = admin();
  let who;
  try { who = await requireUser(req, db); } catch (r) { return r as Response; }
  const email = String(who.user.email || '').toLowerCase();
  if (who.guest || !email) return json({ error: 'Log in to manage your emails.' }, 401);
  const b = await req.json().catch(() => ({}));
  const { data: sub } = await db.from('subscribers').select('id, status').eq('email', email).maybeSingle();
  if (b.action === 'set') {
    const on = !!b.on;
    if (on) {
      if (sub) await db.from('subscribers').update({ status: 'subscribed', unsubscribed_at: null, consent_note: 'Ticked the box in their account' }).eq('id', sub.id);
      else await db.from('subscribers').insert({ email, name: who.profile?.full_name || null, source: 'account signup', consent_note: 'Ticked the box in their account' });
    } else if (sub) {
      await db.from('subscribers').update({ status: 'unsubscribed', unsubscribed_at: new Date().toISOString() }).eq('id', sub.id);
    }
    await db.from('profiles').update({ marketing_opt_in: on }).eq('id', who.user.id);
    return json({ ok: true, subscribed: on });
  }
  return json({ subscribed: sub?.status === 'subscribed' });
}

async function sendBatch(mails: unknown[]) {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) throw new Error('RESEND_API_KEY is not set');
  const r = await fetch('https://api.resend.com/emails/batch', {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(mails),
  });
  if (!r.ok) { console.error('batch send', r.status, (await r.text()).slice(0, 300)); return false; }
  return true;
}

// deno-lint-ignore no-explicit-any
const mailFor = (c: any, s: { email: string; token: string }) => {
  const m = offerEmail(c, unsubPage(s.token));
  return {
    from: HELLO_FROM, to: s.email, reply_to: CONTACT_EMAIL, subject: m.subject, html: m.html,
    headers: { 'List-Unsubscribe': `<${oneClick(s.token)}>, <mailto:${CONTACT_EMAIL}?subject=unsubscribe>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  };
};

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const db = admin();
  let me;
  try { me = await requireAdmin(req, db); } catch (r) { return r as Response; }
  // deno-lint-ignore no-explicit-any
  const b: any = await req.json().catch(() => ({}));
  let c;
  try { c = campaign(b); } catch (r) { return r as Response; }

  if (b.action === 'preview') return json(offerEmail(c, unsubPage('00000000-0000-0000-0000-000000000000')));

  if (b.action === 'test') {
    const ok = await sendBatch([mailFor({ ...c, subject: '[Test] ' + c.subject }, { email: me.user.email!, token: '00000000-0000-0000-0000-000000000000' })]);
    return ok ? json({ ok: true, to: me.user.email }) : json({ error: 'The test could not be sent.' }, 502);
  }

  if (b.action === 'send') {
    const { data: list, error } = await db.from('subscribers').select('id, email, token').eq('status', 'subscribed').order('created_at');
    if (error) return json({ error: error.message }, 500);
    if (!list?.length) return json({ error: 'There is nobody subscribed yet.' }, 400);
    if (Number(b.expected) !== list.length) return json({ error: `The list changed to ${list.length} people. Check it and send again.` }, 409);
    const { data: camp } = await db.from('subscriber_campaigns').insert({ ...c, sent_by: me.user.id }).select('id').single();
    let sent = 0, failed = 0;
    for (let i = 0; i < list.length; i += 100) {
      const chunk = list.slice(i, i + 100);
      const ok = await sendBatch(chunk.map((s) => mailFor(c, s)));
      if (ok) {
        sent += chunk.length;
        await db.from('subscribers').update({ last_emailed_at: new Date().toISOString() }).in('id', chunk.map((s) => s.id));
      } else failed += chunk.length;
    }
    if (camp) await db.from('subscriber_campaigns').update({ sent_count: sent, failed_count: failed, sent_at: new Date().toISOString() }).eq('id', camp.id);
    return json({ ok: failed === 0, sent, failed });
  }
  return json({ error: 'Unknown action' }, 400);
};
