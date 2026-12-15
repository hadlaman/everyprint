// Tells the product page which account perks this agent has (for example free postcard bundling).
import { admin, requireAgent, json, topTierPerks, BUNDLE_MIN_QTY } from '../lib/shared.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const db = admin();
  let agent;
  try { agent = await requireAgent(req, db); } catch (r) { return r; }
  const perks = await topTierPerks(db, agent.profile);
  return json({ ...perks, bundle_min_qty: BUNDLE_MIN_QTY });
};
