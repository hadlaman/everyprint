// Saves the contact, business pricing and newsletter forms and emails them to the admin address.
import { admin, json, preflight, notify, esc, CONTACT_EMAIL } from './lib.ts';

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
  const { error } = await db.from('messages').insert(row);
  if (error) { console.error(error); return json({ error: 'Your message could not be sent. Please email ' + CONTACT_EMAIL + '.' }, 500); }
  const { data: s } = await db.from('settings').select('admin_email').eq('id', 1).single();
  const title = form === 'tips' ? 'New newsletter signup' : form === 'business' ? 'Business pricing request' : form === 'chat' ? 'Message from the chat' : 'New contact message';
  await notify(`${title}: ${row.name || row.email}`,
    `<p><b>${esc(title)}</b></p><p>Name: ${esc(row.name)}<br>Email: ${esc(row.email)}<br>Company: ${esc(row.company)}<br>Topic: ${esc(row.topic)}<br>Team size: ${esc(row.data.size)}<br>Phone: ${esc(row.data.phone)}<br>Product: ${esc(row.data.product)}<br>Quantity: ${esc(row.data.quantity)}<br>Needed by: ${esc(row.data.deadline)}<br>Best way to reach: ${esc(row.data.contact_pref)}<br>Page: ${esc(row.data.page)}</p><p>${esc(row.message).replace(/\n/g, '<br>')}</p>`,
    s?.admin_email, { replyTo: row.email });
  return json({ ok: true });
};
