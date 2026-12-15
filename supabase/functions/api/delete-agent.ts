// Admin only: permanently deletes a customer's account, login and uploaded files.
// Customers with paid orders are kept (your order and tax records need them); block them instead.
import { admin, requireAdmin, json, preflight } from './lib.ts';

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  const db = admin();
  let me;
  try { me = await requireAdmin(req, db); } catch (r) { return r as Response; }

  const { agent_id } = await req.json().catch(() => ({}));
  if (!agent_id) return json({ error: 'Missing account' }, 400);
  if (agent_id === me.user.id) return json({ error: 'You cannot delete your own account.' }, 400);
  const { data: a } = await db.from('profiles').select('id, email, is_admin').eq('id', agent_id).maybeSingle();
  if (!a) return json({ error: 'Account not found.' }, 404);
  if (a.is_admin) return json({ error: 'Admin accounts cannot be deleted here.' }, 400);

  const { count } = await db.from('orders').select('id', { count: 'exact', head: true }).eq('agent_id', agent_id).neq('status', 'pending_payment');
  if ((count || 0) > 0) return json({ error: `This customer has ${count} order${count === 1 ? '' : 's'} on file, which you need to keep for your records. Set their status to blocked instead.` }, 409);

  await db.from('orders').delete().eq('agent_id', agent_id).eq('status', 'pending_payment');
  for (const folder of [`${agent_id}/artwork`, `${agent_id}/proofs`]) {
    for (let i = 0; i < 20; i++) {
      const { data: files } = await db.storage.from('artwork').list(folder, { limit: 1000 });
      if (!files?.length) break;
      await db.storage.from('artwork').remove(files.map((f) => `${folder}/${f.name}`));
      if (files.length < 1000) break;
    }
  }
  const { error } = await db.auth.admin.deleteUser(agent_id);
  if (error) return json({ error: 'Could not delete this account: ' + error.message }, 500);
  return json({ ok: true, email: a.email });
};
