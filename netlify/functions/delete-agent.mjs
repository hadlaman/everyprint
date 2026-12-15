// Admin only: permanently deletes an agent's account, login and uploaded files.
// Agents with paid orders are kept (your order and tax records need them); decline them instead.
import { admin, json } from '../lib/shared.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  let db;
  try { db = admin(); } catch (e) { return json({ error: 'The server is missing its Supabase key, so accounts cannot be deleted yet.' }, 500); }

  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return json({ error: 'Please log in again.' }, 401);
  const { data: u } = await db.auth.getUser(token);
  if (!u?.user) return json({ error: 'Please log in again.' }, 401);
  const { data: me } = await db.from('profiles').select('is_admin').eq('id', u.user.id).single();
  if (!me?.is_admin) return json({ error: 'Only admins can delete accounts.' }, 403);

  const { agent_id } = await req.json().catch(() => ({}));
  if (!agent_id) return json({ error: 'Missing account' }, 400);
  if (agent_id === u.user.id) return json({ error: 'You cannot delete your own account.' }, 400);
  const { data: a } = await db.from('profiles').select('id, email, is_admin').eq('id', agent_id).maybeSingle();
  if (!a) return json({ error: 'Account not found.' }, 404);
  if (a.is_admin) return json({ error: 'Admin accounts cannot be deleted here.' }, 400);

  const { count } = await db.from('orders').select('id', { count: 'exact', head: true }).eq('agent_id', agent_id).neq('status', 'pending_payment');
  if (count > 0) return json({ error: `This agent has ${count} order${count === 1 ? '' : 's'} on file, which you need to keep for your records. Set their status to declined instead, which blocks their pricing and ordering.` }, 409);

  // Unpaid carts that never went through
  await db.from('orders').delete().eq('agent_id', agent_id).eq('status', 'pending_payment');

  // Uploaded artwork and proofs
  for (const folder of [`${agent_id}/artwork`, `${agent_id}/proofs`]) {
    for (let i = 0; i < 20; i++) {
      const { data: files } = await db.storage.from('artwork').list(folder, { limit: 1000 });
      if (!files?.length) break;
      await db.storage.from('artwork').remove(files.map((f) => `${folder}/${f.name}`));
      if (files.length < 1000) break;
    }
  }

  // Deleting the login removes the profile, wallet and special pricing with it
  const { error } = await db.auth.admin.deleteUser(agent_id);
  if (error) return json({ error: 'Could not delete this account: ' + error.message }, 500);
  return json({ ok: true, email: a.email });
};
