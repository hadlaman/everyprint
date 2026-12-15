// Creates an order from the cart. Every price is worked out here on the server,
// so nobody can change prices in their browser.
import { admin, requireAgent, json, paypal, money, TAX, CURRENCY, notify, esc, topTierPerks, BUNDLE_MIN_QTY, BUNDLE_LABEL, sendOrderEmail } from '../lib/shared.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const db = admin();
  let agent;
  try { agent = await requireAgent(req, db); } catch (r) { return r; }
  const { user, profile } = agent;

  let body;
  try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  const items = Array.isArray(body.items) ? body.items : [];
  const ship = body.shipping || {};
  if (!items.length) return json({ error: 'Your cart is empty.' }, 400);
  if (items.length > 50) return json({ error: 'Too many items in one order.' }, 400);

  const province = String(ship.province || '').toUpperCase();
  const tax = TAX[province];
  for (const f of ['name', 'address1', 'city', 'postal', 'phone']) {
    if (!String(ship[f] || '').trim()) return json({ error: 'Please fill in the full shipping address.' }, 400);
  }
  if (!tax) return json({ error: 'Please choose a province.' }, 400);

  // Load variants
  const ids = [...new Set(items.map((i) => i.variant_id))];
  const { data: variants, error: vErr } = await db
    .from('product_variants')
    .select('id, options, quantity, cost, sides, active, products(name, active, category)')
    .in('id', ids);
  if (vErr) return json({ error: 'Could not load products.' }, 500);
  const byId = Object.fromEntries((variants || []).map((v) => [v.id, v]));

  const perks = await topTierPerks(db, profile);
  const lines = [];
  let subtotal = 0;
  for (const it of items) {
    const v = byId[it.variant_id];
    if (!v || !v.active || !v.products?.active) return json({ error: 'One of the items in your cart is no longer available.' }, 400);
    const files = Array.isArray(it.files) ? it.files : [];
    if (!files.length) return json({ error: `Please upload artwork for ${v.products.name}.` }, 400);
    for (const f of files) {
      if (typeof f.path !== 'string' || !f.path.startsWith(`${user.id}/`)) return json({ error: 'Artwork file not found.' }, 400);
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
      files: files.map((f) => ({ side: f.side, path: f.path, page: Number(f.page) || 1, name: String(f.name || '').slice(0, 200), size: Number(f.size) || 0, proof_path: f.proof_path || null })),
      proof: it.proof,
    });
  }

  const { data: settings } = await db.from('settings').select('*').eq('id', 1).single();
  // Free (or the inside Ontario rate) for Ontario, one flat fee per order everywhere else
  const shipping = money(province === 'ON' ? (settings?.shipping_flat || 0) : (settings?.shipping_outside_on ?? 25));

  let creditUsed = 0;
  if (body.use_credit) {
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
      subtotal, credit_used: creditUsed, shipping,
      tax_label: tax.label, tax_rate: tax.rate, tax: taxAmt, total,
      ship_name: ship.name, ship_company: ship.company || null, ship_address1: ship.address1, ship_address2: ship.address2 || null,
      ship_city: ship.city, ship_province: province, ship_postal: String(ship.postal).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{3})(.{3})$/, '$1 $2'), ship_phone: ship.phone,
      notes: String(body.notes || '').slice(0, 2000) || null,
    })
    .select()
    .single();
  if (oErr) return json({ error: 'Could not create your order.' }, 500);

  for (const l of lines) {
    const { cost, ...row } = l;
    const { data: item, error: iErr } = await db.from('order_items').insert({ ...row, order_id: order.id }).select('id').single();
    if (iErr) return json({ error: 'Could not save your order items.' }, 500);
    await db.from('order_item_costs').insert({ order_item_id: item.id, cost });
  }

  // Fully paid with cashback credit: no PayPal needed
  if (total <= 0) {
    await db.from('credit_ledger').insert({ agent_id: user.id, order_id: order.id, amount: -creditUsed, kind: 'redeem', note: `Used on order #${order.order_number}` });
    await db.from('orders').update({ status: 'paid' }).eq('id', order.id);
    await notify(`New order #${order.order_number} (paid with credit)`, `<p>${esc(profile.full_name)} placed order #${order.order_number}, paid fully with cashback credit.</p>`, settings?.admin_email);
    await sendOrderEmail(db, order.id, 'received');
    return json({ orderId: order.id, orderNumber: order.order_number, paid: true });
  }

  const breakdown = {
    item_total: { currency_code: CURRENCY, value: subtotal.toFixed(2) },
    shipping: { currency_code: CURRENCY, value: shipping.toFixed(2) },
    tax_total: { currency_code: CURRENCY, value: taxAmt.toFixed(2) },
  };
  if (creditUsed > 0) breakdown.discount = { currency_code: CURRENCY, value: creditUsed.toFixed(2) };

  const pp = await paypal('/v2/checkout/orders', {
    intent: 'CAPTURE',
    purchase_units: [{
      reference_id: order.id,
      custom_id: order.id,
      invoice_id: `RPG-${order.order_number}`,
      description: `Realty Print Group order #${order.order_number}`,
      soft_descriptor: 'REALTYPRINTGRP',
      amount: { currency_code: CURRENCY, value: total.toFixed(2), breakdown },
    }],
    payment_source: {
      paypal: {
        experience_context: { brand_name: 'Realty Print Group', shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW', locale: 'en-CA' },
      },
    },
  }, 'POST', `rpg-create-${order.id}`);

  if (!pp.ok) {
    console.error('PayPal create failed', pp.status, JSON.stringify(pp.data));
    return json({ error: 'PayPal could not start the payment. Please try again.' }, 502);
  }
  await db.from('orders').update({ paypal_order_id: pp.data.id }).eq('id', order.id);
  return json({ orderId: order.id, orderNumber: order.order_number, paypalOrderId: pp.data.id, total });
};
