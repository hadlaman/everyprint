// Custom sizes and quantities, the same way SinaLite offers them.
// Prices the exact size through SinaLite, adds estimated Ontario shipping and our sliding markup,
// then saves it as a private variant so the normal cart and checkout can use it.
import { admin, json, preflight, money } from './lib.ts';

const SINALITE = 'https://api.sinalite.com/pricing2';
const trim = (n: number) => String(Number(n.toFixed(3))); // 8.50 -> "8.5"

function form(opts: Record<string, string>) {
  return Object.entries(opts).map(([k, v]) => `${encodeURIComponent(`productOptions[${k}]`)}=${encodeURIComponent(v)}`).join('&');
}

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  const b = await req.json().catch(() => ({}));
  const width = Number(b.width), height = Number(b.height), qty = Math.round(Number(b.quantity));
  if (!b.product_id || !b.base_variant_id) return json({ error: 'Pick your options first.' }, 400);
  if (!(width > 0) || !(height > 0)) return json({ error: 'Enter a width and a height in inches.' }, 400);
  if (!(qty > 0)) return json({ error: 'Enter how many you need.' }, 400);

  const db = admin();
  const { data: p } = await db.from('products').select('*').eq('id', b.product_id).eq('active', true).maybeSingle();
  if (!p || !p.custom_size || !p.sinalite_id) return json({ error: 'Custom sizes are not available for this product.' }, 400);
  const short = Math.min(width, height), long = Math.max(width, height);
  const lim = `between ${+p.custom_min_side} and ${+p.custom_max_long} inches (the short side up to ${+p.custom_max_short})`;
  if (short < Number(p.custom_min_side) || long > Number(p.custom_max_long) || short > Number(p.custom_max_short)) {
    return json({ error: `Custom sizes for this product can be ${lim}.` }, 400);
  }
  if (qty < (p.custom_min_qty || 1) || qty > (p.custom_max_qty || 100000)) {
    return json({ error: `Quantity can be from ${(p.custom_min_qty || 1).toLocaleString('en-CA')} to ${(p.custom_max_qty || 100000).toLocaleString('en-CA')}.` }, 400);
  }

  const { data: base } = await db.from('product_variants').select('*').eq('id', b.base_variant_id).eq('product_id', p.id).eq('active', true).maybeSingle();
  if (!base?.sinalite_options) return json({ error: 'Pick your options first.' }, 400);

  const sizeLabel = `${trim(width)} x ${trim(height)} in (custom)`;
  const options = { ...base.options, Size: sizeLabel };

  // Reuse a recent identical quote so repeat clicks do not pile up rows
  const since = new Date(Date.now() - 3 * 864e5).toISOString();
  const { data: existing } = await db.from('product_variants').select('*')
    .eq('product_id', p.id).eq('is_custom', true).eq('active', true).eq('quantity', qty).contains('options', options).gte('created_at', since).limit(1);
  let v = existing?.[0];

  if (!v) {
    const opts: Record<string, string> = {};
    for (const [k, val] of Object.entries(base.sinalite_options as Record<string, string>)) opts[k] = String(val);
    opts.size = `${trim(width)} x ${trim(height)}`;
    opts.qty = String(qty);
    opts.SINAPLUS = 'true';
    let r: Response;
    try {
      r = await fetch(`${SINALITE}/${p.sinalite_id}/en_ca`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8', accept: 'application/json' },
        body: form(opts),
      });
    } catch (e) {
      console.error('custom-price fetch', e);
      return json({ error: 'We could not price that size right now. Please try again or call (548) 325-8998.' }, 502);
    }
    const d = await r.json().catch(() => ({}));
    const print = Number(d?.price);
    if (!r.ok || !(print > 0)) {
      console.error('custom-price sinalite', r.status, JSON.stringify(d).slice(0, 300));
      return json({ error: 'That size could not be priced online. Call (548) 325-8998 and we will quote it right away.' }, 422);
    }
    const weight = Number(d?.packageInfo?.['total weight']) || 3;
    const ship = money(Math.max(16.18, 13.5 + 0.65 * weight) * 1.05);
    // Same sliding markup as the catalogue: 70% at the smallest quantity down to 65% at the largest (log scale)
    const lo = Math.log(p.custom_min_qty || 1), hi = Math.log(p.custom_max_qty || qty);
    const t = hi > lo ? Math.min(1, Math.max(0, (Math.log(qty) - lo) / (hi - lo))) : 0;
    const markup = money(70 - 5 * t);
    const ins = await db.from('product_variants').insert({
      product_id: p.id, options, quantity: qty, print_cost: money(print), weight_lb: weight, ship_cost: ship, cost: money(print + ship),
      markup_pct: markup, trim_w: width, trim_h: height, sides: base.sides, turnaround: base.turnaround,
      sinalite_sku: base.sinalite_sku, sinalite_options: opts, active: true, is_custom: true, sort: 9999,
    }).select().single();
    if (ins.error) { console.error(ins.error); return json({ error: 'Could not save your custom size.' }, 500); }
    v = ins.data;
  }

  // Price for this visitor (account discounts apply when they are signed in)
  let agent: string | null = null;
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (token) { const { data } = await db.auth.getUser(token).catch(() => ({ data: null })); agent = data?.user?.id || null; }
  const { data: price } = await db.rpc('compute_price', { p_agent: agent, p_variant: v.id });
  return json({ variant: { id: v.id, options: v.options, quantity: v.quantity, turnaround: v.turnaround, trim_w: v.trim_w, trim_h: v.trim_h, sides: v.sides, price } });
};
