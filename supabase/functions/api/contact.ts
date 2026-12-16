// Saves the contact, quote, business pricing, chat and newsletter forms, alerts the team,
// and sends the customer a friendly "we got it" email from hello@everyprint.ca.
import { admin, json, preflight, notify, CONTACT_EMAIL, HELLO_FROM } from './lib.ts';
import { adminMessageEmail, messageReceivedEmail, newsletterEmail } from './emails.ts';

const FORMS = ['contact', 'business', 'tips', 'wizard', 'chat'];

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  // deno-lint-ignore no-explicit-any
  const b: any = await req.json().catch(() => ({}));
  const form = FORMS.includes(b.form) ? b.form : null;
  if (!form) return json({ error: 'Bad request' }, 400);
  if (b.website || b.company2 || b.company3) return json({ ok: true }); // honeypot: quietly ignore bots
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

  // A newsletter signup only needs saving once per email
  if (form === 'tips') {
    const { data: dupe } = await db.from('messages').select('id').eq('form', 'tips').eq('email', email).limit(1);
    if (dupe?.length) return json({ ok: true });
  }

  const { error } = await db.from('messages').insert(row);
  if (error) { console.error(error); return json({ error: 'Your message could not be sent. Please email ' + CONTACT_EMAIL + '.' }, 500); }

  const { data: s } = await db.from('settings').select('admin_email').eq('id', 1).single();
  const team = adminMessageEmail(row);
  const reply = form === 'tips' ? newsletterEmail() : messageReceivedEmail(row);
  await Promise.all([
    form === 'tips' ? Promise.resolve(true) : notify(team.subject, team.html, s?.admin_email, { replyTo: row.email }),
    notify(reply.subject, reply.html, row.email, { from: HELLO_FROM, replyTo: CONTACT_EMAIL }),
  ]);
  return json({ ok: true });
};
