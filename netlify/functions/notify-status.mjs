// Emails an agent when an admin or sales rep approves or declines their account.
import { admin, json, notify, esc, brandEmail } from '../lib/shared.mjs';

const SITE = 'https://www.realtyprintgroup.com';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  let db;
  try { db = admin(); } catch (e) { console.error('notify-status: ' + e.message); return json({ ok: false, error: 'Email is not set up yet.' }, 200); }

  // Only admins and sales reps can trigger this
  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return json({ error: 'Please log in again.' }, 401);
  const { data: u } = await db.auth.getUser(token);
  if (!u?.user) return json({ error: 'Please log in again.' }, 401);
  const { data: me } = await db.from('profiles').select('is_admin, is_rep').eq('id', u.user.id).single();
  if (!me?.is_admin && !me?.is_rep) return json({ error: 'Not allowed' }, 403);

  const { agent_id } = await req.json().catch(() => ({}));
  if (!agent_id) return json({ error: 'Missing agent' }, 400);
  const { data: a } = await db.from('profiles').select('email, full_name, status').eq('id', agent_id).single();
  if (!a?.email) return json({ error: 'Agent not found' }, 404);

  const first = esc((a.full_name || '').trim().split(/\s+/)[0] || 'there');
  let subject, html;
  if (a.status === 'approved') {
    subject = 'You are approved: your agent pricing is unlocked';
    html = brandEmail({
      preheader: 'Your Realty Print Group account is approved. Log in to see your prices.',
      heading: `Welcome aboard, ${first}!`,
      body: `<p style="margin:0 0 14px">Your Realty Print Group account is approved, and your agent pricing is now unlocked on every product.</p>
        <p style="margin:0 0 6px"><b>Here is what you get:</b></p>
        <ul style="margin:0 0 0 18px;padding:0">
          <li style="margin:0 0 6px">Agent pricing on business cards, signs, postcards, feature sheets and more</li>
          <li style="margin:0 0 6px">Free shipping on every order, anywhere in Ontario</li>
          <li style="margin:0 0 6px">2% back on every order, added to your wallet for the next one</li>
          <li style="margin:0">An instant proof check on every file you upload</li>
        </ul>`,
      cta: 'Log in and see my prices',
      url: `${SITE}/login/?next=/shop/`,
      after: 'Need a hand with your first order or your artwork? Just reply to this email and a real person will help.',
    });
  } else if (a.status === 'rejected') {
    subject = 'About your Realty Print Group application';
    html = brandEmail({
      preheader: 'An update on your Realty Print Group application.',
      heading: `Thanks for applying, ${first}`,
      body: `<p style="margin:0 0 14px">We reviewed your application and weren't able to approve it at this time. Our agent pricing is reserved for licensed real estate professionals, and we couldn't confirm the details we received.</p>
        <p style="margin:0">If you think this is a mistake, just reply with your brokerage name and registration number and we'll take another look.</p>`,
      after: 'Thank you for your interest in Realty Print Group.',
    });
  } else {
    return json({ ok: true, skipped: true });
  }

  const sent = await notify(subject, html, a.email, {
    from: 'Realty Print Group <hello@realtyprintgroup.com>',
    replyTo: 'hello@realtyprintgroup.com',
  });
  return json({ ok: sent });
};
