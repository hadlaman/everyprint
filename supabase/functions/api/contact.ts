// Saves the contact, quote, business pricing, chat and newsletter forms, alerts the team,
// and sends the customer a friendly "we got it" email from hello@everyprint.ca.
import { admin, json, preflight, notify, CONTACT_EMAIL, HELLO_FROM } from './lib.ts';
import { adminMessageEmail, messageReceivedEmail, newsletterEmail } from './emails.ts';
import { unsubPage } from './subscribers.ts';

const FORMS = ['contact', 'business', 'tips', 'wizard', 'chat'];

// Every lead is also filed in the HADLAMAN Client Portal (hadlaman.com/portal), which emails an alert.
// The intake key is public by design; it only lets a site add leads to its own client account.
const PORTAL_INTAKE = 'https://hadlaman.com/.netlify/functions/lead-intake';
const PORTAL_KEY = 'f52e25f33feb8933d120e652';
const SOURCES: Record<string, string> = { wizard: 'Send us a message', contact: 'Contact form', business: 'Business pricing form', tips: 'Print tips signup', chat: 'Zoe chat message' };

// deno-lint-ignore no-explicit-any
async function toPortal(form: string, row: any) {
  const d = row.data || {};
  const lines = [
    row.topic && row.topic !== 'Message' ? `Topic: ${row.topic}` : '',
    row.company ? `Company: ${row.company}` : '',
    d.product ? `Product: ${d.product}` : '',
    d.quantity ? `Quantity: ${d.quantity}` : '',
    d.deadline ? `Needed by: ${d.deadline}` : '',
    d.size ? `Team size: ${d.size}` : '',
    d.contact_pref ? `Prefers: ${d.contact_pref}` : '',
    d.page ? `Page: ${d.page}` : '',
  ].filter(Boolean);
  const message = form === 'tips' ? `Signed up for monthly print tips and offers.${d.page ? ` Page: ${d.page}` : ''}` : [row.message, lines.join('\n')].filter(Boolean).join('\n\n');
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(PORTAL_INTAKE, { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key: PORTAL_KEY, source: SOURCES[form] || form, name: row.name || '', email: row.email, phone: d.phone || '', message, website_url: '' }) });
    clearTimeout(t);
    if (!r.ok) console.error('portal lead', r.status, (await r.text()).slice(0, 200));
  } catch (e) { console.error('portal lead', (e as Error).message); }
}

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  // deno-lint-ignore no-explicit-any
  const b: any = await req.json().catch(() => ({}));
  const form = FORMS.includes(b.form) ? b.form : null;
  if (!form) return json({ error: 'Bad request' }, 400);
  if (b.website || b.website_url || b.company2 || b.company3) return json({ ok: true }); // honeypot: quietly ignore bots
  const clip = (s: unknown, n = 300) => String(s ?? '').trim().slice(0, n);
  const email = clip(b.email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: 'Please enter a valid email.' }, 400);
  const row = {
    form,
    name: clip(b.name, 120) || null,
    email,
    company: clip(b.company_name || b.brokerage, 160) || null,
    topic: clip(b.topic, 120) || null,
    message: clip(b.message, 5000) || null,
    data: { size: clip(b.size || b.agents, 40) || null, page: clip(b.page, 200) || null, phone: clip(b.phone, 40) || null, product: clip(b.product, 160) || null, quantity: clip(b.quantity, 60) || null, deadline: clip(b.deadline, 80) || null, contact_pref: clip(b.contact_pref, 40) || null },
  };
  const db = admin();

  // Print tips signups go on the subscriber list (admin, Subscribers). Someone already on it gets nothing new.
  let unsubUrl: string | undefined;
  if (form === 'tips') {
    const { data: sub } = await db.from('subscribers').select('id, status, token').eq('email', email).maybeSingle();
    if (sub?.status === 'subscribed') return json({ ok: true });
    const source = row.data.page === 'register' ? 'account signup' : 'website';
    const saved = sub
      ? await db.from('subscribers').update({ status: 'subscribed', unsubscribed_at: null, source, consent_note: 'Signed up again on everyprint.ca' }).eq('id', sub.id).select('token').single()
      : await db.from('subscribers').insert({ email, name: row.name, source, consent_note: `Signed up on everyprint.ca${row.data.page ? ` (${row.data.page})` : ''}` }).select('token').single();
    if (saved.error) console.error('subscriber', saved.error.message);
    if (saved.data?.token) unsubUrl = unsubPage(saved.data.token);
  }

  const { error } = await db.from('messages').insert(row);
  if (error) { console.error(error); return json({ error: 'Your message could not be sent. Please email ' + CONTACT_EMAIL + '.' }, 500); }

  const { data: s } = await db.from('settings').select('admin_email').eq('id', 1).single();
  const team = adminMessageEmail(row);
  const reply = form === 'tips' ? newsletterEmail(unsubUrl) : messageReceivedEmail(row);
  await Promise.all([
    form === 'tips' ? Promise.resolve(true) : notify(team.subject, team.html, s?.admin_email, { replyTo: row.email }),
    notify(reply.subject, reply.html, row.email, { from: HELLO_FROM, replyTo: CONTACT_EMAIL }),
    toPortal(form, row),
  ]);
  return json({ ok: true });
};
