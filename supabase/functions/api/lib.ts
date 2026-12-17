// Shared server helpers for the EveryPrint Supabase Edge Functions.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.45.4';

import { orderEmail, adminNewOrderEmail } from './emails.ts';

// Old Realty Print Group values may still sit in the project secrets, so only trust EveryPrint ones.
const envEP = (k: string, fallback: string) => { const v = Deno.env.get(k) || ''; return /everyprint/i.test(v) ? v : fallback; };
export const SITE_URL = envEP('SITE_URL', 'https://everyprint.ca');
export const CONTACT_EMAIL = envEP('CONTACT_EMAIL', 'hello@everyprint.ca');
export const NOTIFY_FROM = envEP('NOTIFY_FROM', 'EveryPrint <orders@everyprint.ca>');
export const HELLO_FROM = 'EveryPrint <hello@everyprint.ca>';
export const CURRENCY = 'CAD';

// Sales tax by ship-to province. Confirm with your accountant.
export const TAX: Record<string, { label: string; rate: number }> = {
  ON: { label: 'HST 13%', rate: 0.13 },
  NB: { label: 'HST 15%', rate: 0.15 },
  NL: { label: 'HST 15%', rate: 0.15 },
  NS: { label: 'HST 14%', rate: 0.14 },
  PE: { label: 'HST 15%', rate: 0.15 },
  AB: { label: 'GST 5%', rate: 0.05 },
  BC: { label: 'GST 5%', rate: 0.05 },
  MB: { label: 'GST 5%', rate: 0.05 },
  QC: { label: 'GST 5%', rate: 0.05 },
  SK: { label: 'GST 5%', rate: 0.05 },
  NT: { label: 'GST 5%', rate: 0.05 },
  NU: { label: 'GST 5%', rate: 0.05 },
  YT: { label: 'GST 5%', rate: 0.05 },
};

export const money = (n: number) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...CORS },
  });
}

export function preflight(req: Request) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  return null;
}

export function admin(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('Supabase server settings are missing');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Who is calling? Any signed in session works, including a guest (anonymous) session.
export async function requireUser(req: Request, db: SupabaseClient) {
  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) throw json({ error: 'Your session expired. Please refresh the page.' }, 401);
  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) throw json({ error: 'Your session expired. Please refresh the page.' }, 401);
  const { data: profile } = await db.from('profiles').select('*').eq('id', data.user.id).maybeSingle();
  if (profile?.status === 'rejected') throw json({ error: 'This account cannot place orders. Please contact us.' }, 403);
  const guest = !!(data.user as { is_anonymous?: boolean }).is_anonymous || !data.user.email;
  return { user: data.user, profile, guest };
}

export async function requireAdmin(req: Request, db: SupabaseClient) {
  const { user, profile } = await requireUser(req, db);
  if (!profile?.is_admin && !profile?.is_super_admin) throw json({ error: 'Not allowed' }, 403);
  return { user, profile };
}

// ---------- Stripe (plain HTTPS, no SDK) ----------
function form(obj: Record<string, unknown>, prefix = ''): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') out.push(...form(v as Record<string, unknown>, key));
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out;
}

export async function stripe(path: string, body?: Record<string, unknown>, method = 'POST', idempotencyKey?: string) {
  const key = Deno.env.get('STRIPE_SECRET_KEY');
  if (!key) throw new Error('Card payments are being set up. Please email ' + CONTACT_EMAIL + ' to order today.');
  const headers: Record<string, string> = { authorization: `Bearer ${key}` };
  if (body) headers['content-type'] = 'application/x-www-form-urlencoded';
  if (idempotencyKey) headers['idempotency-key'] = idempotencyKey;
  const res = await fetch(`https://api.stripe.com/v1${path}`, { method, headers, body: body ? form(body).join('&') : undefined });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

// The fee Stripe actually took on a payment, in dollars, or null if Stripe has not reported it yet.
export async function stripeFee(ref: { charge?: string | null; paymentIntent?: string | null }): Promise<number | null> {
  try {
    // deno-lint-ignore no-explicit-any
    let bt: any = null;
    if (ref.charge) bt = (await stripe(`/charges/${ref.charge}?expand[]=balance_transaction`, undefined, 'GET')).data?.balance_transaction;
    else if (ref.paymentIntent) bt = (await stripe(`/payment_intents/${ref.paymentIntent}?expand[]=latest_charge.balance_transaction`, undefined, 'GET')).data?.latest_charge?.balance_transaction;
    if (bt && typeof bt === 'object' && Number.isFinite(Number(bt.fee))) return Number(bt.fee) / 100;
  } catch (e) { console.error('stripeFee', (e as Error).message); }
  return null;
}

// Our estimate of Stripe's card fee: 2.9% + $0.30 (plus 0.4% on invoices), from settings
export function estimateFee(total: number, s: { stripe_fee_pct?: number; stripe_fee_fixed?: number; stripe_invoice_pct?: number } | null, invoice = false) {
  if (!(Number(total) > 0)) return 0;
  const pct = Number(s?.stripe_fee_pct ?? 2.9) + (invoice ? Number(s?.stripe_invoice_pct ?? 0.4) : 0);
  return money(Number(total) * pct / 100 + Number(s?.stripe_fee_fixed ?? 0.3));
}

async function hmacHex(secret: string, payload: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyStripeSignature(payload: string, header: string, secret: string, toleranceSec = 300) {
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
  const t = Number(parts.t);
  const sigs = header.split(',').filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  if (!t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - t) > toleranceSec) return false;
  const expected = await hmacHex(secret, `${t}.${payload}`);
  return sigs.some((s) => s.length === expected.length && s === expected);
}

// ---------- Email (Resend) ----------
export async function notify(subject: string, html: string, to: string | null | undefined, opts: { from?: string; replyTo?: string } = {}) {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key || !to) { console.error('notify skipped: ' + (!key ? 'RESEND_API_KEY missing' : 'no recipient')); return false; }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: opts.from || NOTIFY_FROM, to, subject, html, ...(opts.replyTo ? { reply_to: opts.replyTo } : {}) }),
    });
    if (!res.ok) console.error('notify failed', res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error('notify failed', e);
    return false;
  }
}

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

// ---------- Account perks ----------
export const BUNDLE_MIN_QTY = 500;
export const BUNDLE_LABEL = 'Bands of 100 (free)';
export async function topTierPerks(db: SupabaseClient, profile: { tier_id?: string } | null) {
  const { data: tiers } = await db.from('pricing_tiers').select('id, name, discount_pct').order('discount_pct', { ascending: false }).limit(1);
  const top = tiers?.[0];
  const isTop = !!(top && Number(top.discount_pct) > 0 && profile?.tier_id === top.id);
  return { bundling: isTop, tier: isTop ? top.name : null };
}

// ---------- Order emails ----------
export async function sendOrderEmail(db: SupabaseClient, orderId: string, event: 'received' | 'production' | 'shipped' | 'cancelled') {
  try {
    const { data: o } = await db.from('orders').select('*, order_items(*), profiles!agent_id(email, full_name)').eq('id', orderId).single();
    const to = o?.profiles?.email || o?.email;
    if (!to) return false;
    const isGuest = !o.profiles?.email;
    const { data: s } = await db.from('settings').select('cashback_pct').eq('id', 1).single();
    const cashback = Math.round(Math.max(0, o.subtotal - o.credit_used) * Number(s?.cashback_pct || 0)) / 100;
    const mail = orderEmail(event, o, { isGuest, cashback });
    return await notify(mail.subject, mail.html, to, { replyTo: CONTACT_EMAIL });
  } catch (e) {
    console.error('sendOrderEmail failed', e);
    return false;
  }
}

// Marks an order paid after Stripe confirms it. Safe to call more than once.
// deno-lint-ignore no-explicit-any
export async function markPaid(db: SupabaseClient, session: any) {
  const orderId = session?.metadata?.order_id || session?.client_reference_id;
  if (!orderId) return { ok: false, error: 'Order not found.' };
  const { data: order } = await db.from('orders').select('*').eq('id', orderId).maybeSingle();
  if (!order) return { ok: false, error: 'Order not found.' };
  if (order.status !== 'pending_payment') return { ok: true, order };
  if (session.payment_status !== 'paid') return { ok: false, error: 'Payment is not complete yet.', pending: true };
  if (String(session.currency).toUpperCase() !== CURRENCY || Number(session.amount_total) !== Math.round(Number(order.total) * 100)) {
    console.error('Stripe amount mismatch', orderId, session.amount_total, order.total);
    return { ok: false, error: 'Payment amount did not match. Please contact us.' };
  }

  // Only one caller can move the order out of pending_payment, so the steps below run once.
  const { data: updated, error } = await db.from('orders')
    .update({ status: 'paid', stripe_payment_intent: session.payment_intent || null })
    .eq('id', order.id).eq('status', 'pending_payment').select().maybeSingle();
  if (error) { console.error('markPaid update failed', error); return { ok: false, error: 'Could not update your order.' }; }
  if (!updated) return { ok: true, order }; // another call got there first

  if (Number(order.credit_used) > 0) {
    const { data: rows } = await db.from('credit_ledger').select('amount').eq('agent_id', order.agent_id);
    const bal = (rows || []).reduce((s: number, r: { amount: number }) => s + Number(r.amount), 0);
    const usable = Math.min(bal, Number(order.credit_used));
    if (usable > 0) await db.from('credit_ledger').insert({ agent_id: order.agent_id, order_id: order.id, amount: -money(usable), kind: 'redeem', note: `Used on order #${order.order_number}` });
    if (usable < order.credit_used) {
      const note = `${order.notes ? order.notes + '\n' : ''}[Admin] Credit shortfall of $${money(order.credit_used - usable).toFixed(2)} at payment time.`;
      await db.from('orders').update({ notes: note }).eq('id', order.id);
    }
  }

  const { data: settings } = await db.from('settings').select('admin_email, stripe_fee_pct, stripe_fee_fixed').eq('id', 1).single();
  // Keep the real Stripe fee on the order so net profit is clean
  const fee = Number(updated.total) > 0 ? (await stripeFee({ paymentIntent: session.payment_intent }) ?? estimateFee(Number(updated.total), settings)) : 0;
  if (fee) await db.from('orders').update({ stripe_fee: fee }).eq('id', order.id);
  const { data: items } = await db.from('order_items').select('*').eq('order_id', order.id);
  const alert = adminNewOrderEmail({ ...updated, order_items: items || [] });
  await notify(alert.subject, alert.html, settings?.admin_email, { replyTo: updated.email || undefined });
  await sendOrderEmail(db, order.id, 'received');
  return { ok: true, order: updated };
}
