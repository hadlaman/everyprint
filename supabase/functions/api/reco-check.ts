// A free RECO advertising check for real estate print. Reads the proof images and checks them against
// RECO Bulletins 5.1 (advertising requirements) and 5.2 (permitted terms). A helpful check, not legal approval:
// under TRESA the brokerage stays responsible for its agents' advertising.
import { admin, requireUser, json, preflight } from './lib.ts';

const MODEL = Deno.env.get('RECO_MODEL') || 'claude-sonnet-5-5';

export const PERMITTED = {
  salesperson: ['salesperson', 'real estate salesperson', 'sales representative', 'real estate agent', 'real estate sales representative', 'REALTOR®', 'REALTOR® salesperson'],
  broker: ['broker', 'real estate agent', 'broker real estate agent', 'real estate broker', 'REALTOR®', 'REALTOR® broker'],
  brokerOfRecord: ['broker of record'],
};

const CHECKS: [string, string][] = [
  ['brokerage_shown', 'Brokerage name is clear and prominent'],
  ['brokerage_exact', 'Brokerage name matches the RECO registration'],
  ['brokerage_word', '"Brokerage" or "Real Estate Brokerage" follows the name'],
  ['agent_name', 'Agent name is clear and as registered (no nicknames)'],
  ['agent_title', 'Agent title is a permitted term'],
  ['team', 'Team advertising still names the brokerage and each agent'],
  ['prec', 'No personal real estate corporation is advertised'],
  ['claims', 'Awards, statistics and comparisons show their source'],
  ['offers', 'Offers and promises state their conditions'],
  ['consent', 'Specific property, price or clients shown with consent'],
  ['legible', 'All required text is legible at print size'],
];

function system(inp: Record<string, string>) {
  return `You check Ontario real estate print advertising for EveryPrint, a print shop, before it prints.
Check the attached proof image(s) against RECO's advertising rules under TRESA (RECO Bulletin 5.1 Advertising requirements and Bulletin 5.2 Permitted terms):
- The brokerage name must be clearly and prominently identified, exactly as registered with RECO, followed by "brokerage" or "real estate brokerage". A logo or website alone does not count.
- Each agent named must be clearly and prominently identified with the exact name registered with RECO. Short forms and nicknames are not allowed.
- Each agent must use a permitted term. Salesperson: ${PERMITTED.salesperson.join(', ')}. Broker: ${PERMITTED.broker.join(', ')}. Broker of record: "broker of record". REALTOR® terms only for CREA members. With several agents, one symbol such as an asterisk may point to a single term description, which must be visible.
- Teams must still clearly identify the brokerage and each agent.
- A personal real estate corporation (PREC) must not be advertised or suggest it trades in real estate.
- Statistics, awards, honours and comparative claims ("#1", "top 1%", "most homes sold") need their source, date and basis. Team awards must say they are team awards and give the team size.
- Offers or promises need their conditions, or say where the details are.
- Identifying a specific property, a sale price, or parties to a transaction needs consent.
- Text must be legible and nothing may be false, misleading or deceptive.

What the customer told us (may be blank):
Brokerage name as registered: ${inp.brokerage || '(not given)'}
Agent name(s) as registered: ${inp.name || '(not given)'}
Agent title: ${inp.title || '(not given)'}
Team name: ${inp.team || '(none)'}

Judge only what you can see. If a rule does not apply (for example no team, no awards), use "na". When you are unsure or cannot read something, use "warn" and say why. Never invent text that is not on the proof.
Reply with JSON only, no other text, in this shape:
{"overall":"pass|warn|fail","summary":"one short friendly sentence","items":[${CHECKS.map(([id]) => `{"id":"${id}","result":"pass|warn|fail|na","note":"short plain advice"}`).join(',')}],"seen":{"brokerage":"brokerage name as printed or empty","agents":"agent names and titles as printed or empty"}}`;
}

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  const db = admin();
  let who;
  try { who = await requireUser(req, db); } catch (r) { return r as Response; }
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return json({ error: 'The RECO check is being set up. Our team checks every real estate order by hand in the meantime.' }, 503);

  const b = await req.json().catch(() => ({}));
  const images = (Array.isArray(b.images) ? b.images : []).slice(0, 2)
    .filter((s: unknown) => typeof s === 'string' && /^data:image\/(jpeg|png);base64,/.test(s) && s.length < 2_500_000);
  if (!images.length) return json({ error: 'Upload your artwork first.' }, 400);
  const inp = Object.fromEntries(['brokerage', 'name', 'title', 'team'].map((k) => [k, String(b[k] || '').slice(0, 200).trim()]));

  const since = new Date(Date.now() - 3600e3).toISOString();
  const { count } = await db.from('reco_checks').select('id', { count: 'exact', head: true }).eq('user_id', who.user.id).gte('created_at', since);
  if ((count || 0) >= 15) return json({ error: 'You have run a lot of checks this hour. Please try again a little later.' }, 429);

  const content = [
    ...images.map((s: string) => ({ type: 'image', source: { type: 'base64', media_type: s.slice(5, s.indexOf(';')), data: s.slice(s.indexOf(',') + 1) } })),
    { type: 'text', text: images.length > 1 ? 'Here are the front and back of the proof. Check them together.' : 'Here is the proof. Check it.' },
  ];
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 1500, system: system(inp), messages: [{ role: 'user', content }] }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { console.error('reco-check anthropic', res.status, JSON.stringify(data).slice(0, 400)); return json({ error: 'The check could not run right now. Please try again in a minute.' }, 502); }
    const text = (data.content || []).filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('');
    const m = text.match(/\{[\s\S]*\}/);
    // deno-lint-ignore no-explicit-any
    let out: any;
    try { out = JSON.parse(m ? m[0] : text); } catch { return json({ error: 'The check could not read your proof. Please try again.' }, 502); }
    const ok = new Set(['pass', 'warn', 'fail', 'na']);
    const byId = Object.fromEntries((out.items || []).map((i: { id: string }) => [i.id, i]));
    const items = CHECKS.map(([id, label]) => {
      const i = byId[id] || {};
      return { id, label, result: ok.has(i.result) ? i.result : 'warn', note: String(i.note || '').slice(0, 300) };
    });
    const overall = items.some((i) => i.result === 'fail') ? 'fail' : items.some((i) => i.result === 'warn') ? 'warn' : 'pass';
    const result = { overall, summary: String(out.summary || '').slice(0, 300), items, seen: out.seen || {}, checked_at: new Date().toISOString() };
    await db.from('reco_checks').insert({ user_id: who.user.id, product_slug: String(b.product || '').slice(0, 120), inputs: inp, result });
    return json(result);
  } catch (e) {
    console.error('reco-check failed', e);
    return json({ error: 'The check could not run right now. Please try again in a minute.' }, 502);
  }
};
