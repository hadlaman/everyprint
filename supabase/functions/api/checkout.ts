// Creates an order from the cart and starts a Stripe Checkout payment.
// Every price is worked out here on the server, so nobody can change prices in their browser.
// Works for guests (anonymous sessions) and for signed in accounts.
import { adminNewOrderEmail } from './emails.ts';
import { admin, requireUser, json, preflight, stripe, money, TAX, CURRENCY, SITE_URL, notify, esc, topTierPerks, BUNDLE_MIN_QTY, BUNDLE_LABEL, sendOrderEmail } from './lib.ts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  let db;
  try { db = admin(); } catch { return json({ error: 'Checkout is being set up. Please try again shortly.' }, 500); }
  let who;
  try { who = await requireUser(req, db); } catch (r) { return r as Response; }
  const { user, profile, guest } = who;

  // deno-lint-ignore no-explicit-any
  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  const items = Array.isArray(body.items) ? body.items : [];
  const ship = body.shipping || {};
  if (!items.length) return json({ error: 'Your cart is empty.' }, 400);
  if (items.length > 50) return json({ error: 'Too many items in one order.' }, 400);

  const email = String(guest ? body.email || '' : user.email || body.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return json({ error: 'Please enter a valid email so we can send your receipt.' }, 400);

  const province = String(ship.province || '').toUpperCase();
  const tax = TAX[province];
  for (const f of ['name', 'address1', 'city', 'postal', 'phone']) {
    if (!String(ship[f] || '').trim()) return json({ error: 'Please fill in the full shipping address.' }, 400);
  }
  if (!tax) return json({ error: 'Please choose a province.' }, 400);

  const ids = [...new Set(items.map((i: { variant_id: string }) => i.variant_id))];
  const { data: variants, error: vErr } = await db
    .from('product_variants')
    .select('id, options, quantity, cost, sides, active, products(name, active, category)')
    .in('id', ids);
  if (vErr) return json({ error: 'Could not load products.' }, 500);
  // deno-lint-ignore no-explicit-any
  const byId: Record<string, any> = Object.fromEntries((variants || []).map((v) => [v.id, v]));

  const perks = await topTierPerks(db, profile);
  // deno-lint-ignore no-explicit-any
  const lines: any[] = [];
  let subtotal = 0;
  for (const it of items) {
    const v = byId[it.variant_id];
    if (!v || !v.active || !v.products?.active) return json({ error: 'One of the items in your cart is no longer available.' }, 400);
    const files = Array.isArray(it.files) ? it.files : [];
    if (!files.length) return json({ error: `Please upload artwork for ${v.products.name}.` }, 400);
    for (const f of files) {
      if (typeof f.path !== 'string' || !f.path.startsWith(`${user.id}/`)) return json({ error: 'Artwork file not found. Please add the item to your cart again.' }, 400);
      if (f.proof_path && !String(f.proof_path).startsWith(`${user.id}/`)) return json({ error: 'Proof file not found.' }, 400);
    }
    if (!it.proof?.approved_at) return json({ error: `Please approve the proof for ${v.products.name}.` }, 400);

    const { data: price, error: pErr } = await db.rpc('compute_price', { p_agent: user.id, p_variant: v.id });
    if (pErr || price == null) return json({ error: 'Could not price your order.' }, 500);
    const unit = money(price);
    subtotal = money(subtotal + unit);
    lines.push({
      variant_id: v.id,
      product_name: v.products.name,
      options: it.bundle && perks.bundling && v.products.category === 'Postcards' && v.quantity >= BUNDLE_MIN_QTY
        ? { ...v.options, Bundling: BUNDLE_LABEL } : v.options,
      quantity: v.quantity,
      unit_price: unit,
      cost: v.cost,
      job_name: String(it.job_name || '').slice(0, 120) || null,
      files: files.map((f: Record<string, unknown>) => ({ side: f.side, path: f.path, page: Number(f.page) || 1, name: String(f.name || '').slice(0, 200), size: Number(f.size) || 0, proof_path: f.proof_path || null })),
      proof: it.proof,
    });
  }

  const { data: settings } = await db.from('settings').select('*').eq('id', 1).single();
  const shipping = money(province === 'ON' ? (settings?.shipping_flat || 0) : (settings?.shipping_outside_on ?? 25));

  // Credit is for account holders only
  let creditUsed = 0;
  if (body.use_credit && !guest) {
    const { data: bal } = await db.rpc('credit_balance', { p_agent: user.id });
    creditUsed = money(Math.max(0, Math.min(Number(bal || 0), subtotal)));
  }
  const taxable = money(subtotal - creditUsed + shipping);
  const taxAmt = money(taxable * tax.rate);
  const total = money(taxable + taxAmt);

  const { data: order, error: oErr } = await db
    .from('orders')
    .insert({
      agent_id: user.id,
      email,
      subtotal, credit_used: creditUsed, shipping,
      tax_label: tax.label, tax_rate: tax.rate, tax: taxAmt, total,
      ship_name: ship.name, ship_company: ship.company || null, ship_address1: ship.address1, ship_address2: ship.address2 || null,
      ship_city: ship.city, ship_province: province, ship_postal: String(ship.postal).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{3})(.{3})$/, '$1 $2'), ship_phone: ship.phone,
      notes: String(body.notes || '').slice(0, 2000) || null,
    })
    .select()
    .single();
  if (oErr) { console.error(oErr); return json({ error: 'Could not create your order.' }, 500); }

  for (const l of lines) {
    const { cost, ...row } = l;
    const { data: item, error: iErr } = await db.from('order_items').insert({ ...row, order_id: order.id }).select('id').single();
    if (iErr) return json({ error: 'Could not save your order items.' }, 500);
    await db.from('order_item_costs').insert({ order_item_id: item.id, cost });
  }

  // Fully paid with credit: no card needed
  if (total <= 0) {
    await db.from('orders').update({ status: 'paid' }).eq('id', order.id);
    await db.from('credit_ledger').insert({ agent_id: user.id, order_id: order.id, amount: -creditUsed, kind: 'redeem', note: `Used on order #${order.order_number}` });
    const alert = adminNewOrderEmail({ ...order, status: 'paid', order_items: lines });
    await notify(alert.subject.replace('New paid order', 'New order (paid with credit)'), alert.html, settings?.admin_email, { replyTo: email });
    await sendOrderEmail(db, order.id, 'received');
    return json({ orderId: order.id, orderNumber: order.order_number, paid: true });
  }

  const origin = (() => {
    const o = req.headers.get('origin') || '';
    if (!(/^https:\/\/([a-z0-9-]+\.)*(everyprint\.ca|github\.io)$/i.test(o) || /^http:\/\/localhost(:\d+)?$/.test(o))) return SITE_URL;
    // The GitHub Pages preview lives under /everyprint until the domain is connected
    return /github\.io$/i.test(o) ? `${o}/everyprint` : o;
  })();
  const summary = lines.map((l) => `${l.product_name} x ${Number(l.quantity).toLocaleString('en-CA')}`).join(', ').slice(0, 480);

  let st;
  try {
    st = await stripe('/checkout/sessions', {
      mode: 'payment',
      client_reference_id: order.id,
      customer_email: email,
      success_url: `${origin}/checkout/success/?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout/?cancelled=1`,
      locale: 'en',
      metadata: { order_id: order.id, order_number: String(order.order_number) },
      payment_intent_data: {
        description: `EveryPrint order #${order.order_number}`,
        statement_descriptor_suffix: `ORDER ${order.order_number}`.slice(0, 22),
        metadata: { order_id: order.id, order_number: String(order.order_number) },
      },
      line_items: {
        0: {
          quantity: 1,
          price_data: {
            currency: CURRENCY.toLowerCase(),
            unit_amount: Math.round(total * 100),
            product_data: {
              name: `EveryPrint order #${order.order_number}`,
              description: `${summary}. Includes ${shipping > 0 ? 'shipping' : 'free shipping'} and ${tax.label}${creditUsed > 0 ? `, after $${creditUsed.toFixed(2)} credit` : ''}.`,
            },
          },
        },
      },
    }, 'POST', `ep-checkout-${order.id}`);
  } catch (e) {
    return json({ error: (e as Error).message }, 503);
  }
  if (!st.ok) {
    console.error('Stripe session failed', st.status, JSON.stringify(st.data));
    return json({ error: 'The payment page could not open. Please try again.' }, 502);
  }
  await db.from('orders').update({ stripe_session_id: st.data.id }).eq('id', order.id);
  return json({ orderId: order.id, orderNumber: order.order_number, url: st.data.url, total });
};
