// Tells the product page which account perks this customer has (for example free postcard bundling).
import { admin, requireUser, json, preflight, topTierPerks, BUNDLE_MIN_QTY } from './lib.ts';

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  const db = admin();
  let who;
  try { who = await requireUser(req, db); } catch (r) { return r as Response; }
  const perks = await topTierPerks(db, who.profile);
  return json({ ...perks, bundle_min_qty: BUNDLE_MIN_QTY });
};
