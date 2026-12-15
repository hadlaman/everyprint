// Shared server helpers for the EveryPrint Supabase Edge Functions.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.45.4';

export const SITE_URL = Deno.env.get('SITE_URL') || 'https://everyprint.ca';
export const CONTACT_EMAIL = Deno.env.get('CONTACT_EMAIL') || 'hello@everyprint.ca';
export const NOTIFY_FROM = Deno.env.get('NOTIFY_FROM') || 'EveryPrint <orders@everyprint.ca>';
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

export function brandEmail({ preheader = '', heading, body, cta, url, after = '' }: { preheader?: string; heading: string; body: string; cta?: string; url?: string; after?: string }) {
  const logo = `${SITE_URL}/assets/email/ep-logo-email.png`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${heading}</title></head>
<body style="margin:0;padding:0;background:#F6F4EF;font-family:Inter,Arial,Helvetica,sans-serif;color:#0B1220">
<div style="display:none;max-height:0;overflow:hidden">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F4EF"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #E3E1DA">
<tr><td style="background:#0B1220;padding:24px 32px"><img src="${logo}" width="200" height="40" alt="EveryPrint" style="display:block;border:0"></td></tr>
<tr><td style="padding:36px 32px 8px">
<h1 style="margin:0 0 16px;font-size:26px;line-height:1.25;color:#0B1220">${heading}</h1>
<div style="font-size:17px;line-height:1.55;color:#3A4252">${body}</div>
${cta ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr><td style="background:#1446F5;border-radius:10px"><a href="${url}" style="display:inline-block;padding:14px 26px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none">${cta}</a></td></tr></table>` : ''}
${after ? `<p style="margin:24px 0 0;font-size:15px;line-height:1.55;color:#5B6475">${after}</p>` : ''}
</td></tr>
<tr><td style="padding:28px 32px 32px"><hr style="border:0;border-top:1px solid #E3E1DA;margin:0 0 20px">
<p style="margin:0;font-size:13px;line-height:1.6;color:#5B6475">EveryPrint Inc. · (548) 325-8998 · everyprint.ca<br>Print for every business. Free shipping in Ontario, and 2% back on every order for account holders.<br>Questions? Reply to this email or write to <a href="mailto:${CONTACT_EMAIL}" style="color:#1446F5">${CONTACT_EMAIL}</a></p>
</td></tr></table></td></tr></table></body></html>`;
}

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
const cad = (n: unknown) => '$' + Number(n || 0).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// deno-lint-ignore no-explicit-any
function itemsTable(items: any[]) {
  const rows = (items || []).map((i) => {
    const opts = Object.values(i.options || {}).filter(Boolean).join(' · ');
    return `<tr><td style="padding:10px 0;border-bottom:1px solid #EEECE6;vertical-align:top"><b style="color:#0B1220">${esc(i.product_name)}</b><br><span style="font-size:14px;color:#5B6475">${esc(opts)}${opts ? ' · ' : ''}${Number(i.quantity).toLocaleString('en-CA')} pcs${i.job_name ? ` · ${esc(i.job_name)}` : ''}</span></td><td style="padding:10px 0 10px 12px;border-bottom:1px solid #EEECE6;text-align:right;vertical-align:top;white-space:nowrap">${cad(i.unit_price)}</td></tr>`;
  }).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 0;font-size:15px">${rows}</table>`;
}
// deno-lint-ignore no-explicit-any
function totalsTable(o: any) {
  const line = (l: string, v: string, strong = false) => `<tr><td style="padding:4px 0;color:${strong ? '#0B1220' : '#5B6475'};${strong ? 'font-weight:700' : ''}">${l}</td><td style="padding:4px 0;text-align:right;${strong ? 'font-weight:700;color:#0B1220' : ''}">${v}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:10px 0 0;font-size:15px">
    ${line('Products', cad(o.subtotal))}
    ${Number(o.credit_used) > 0 ? line('Credit used', '−' + cad(o.credit_used)) : ''}
    ${line('Shipping', Number(o.shipping) > 0 ? cad(o.shipping) : '<span style="color:#0E7A4F;font-weight:700">Free</span>')}
    ${line(esc(o.tax_label || 'Tax'), cad(o.tax))}
    ${line('Total paid', cad(o.total) + ' CAD', true)}</table>`;
}

export async function sendOrderEmail(db: SupabaseClient, orderId: string, event: 'received' | 'production' | 'shipped' | 'cancelled') {
  try {
    const { data: o } = await db.from('orders').select('*, order_items(*), profiles!agent_id(email, full_name)').eq('id', orderId).single();
    const to = o?.profiles?.email || o?.email;
    if (!to) return false;
    const first = esc((o.profiles?.full_name || o.ship_name || '').trim().split(/\s+/)[0] || 'there');
    const n = o.order_number;
    const isGuest = !o.profiles?.email;
    const myOrder = isGuest ? `${SITE_URL}/contact/` : `${SITE_URL}/account/`;
    const { data: s } = await db.from('settings').select('cashback_pct').eq('id', 1).single();
    const cb = Math.round(Math.max(0, o.subtotal - o.credit_used) * Number(s?.cashback_pct || 0)) / 100;
    let subject = '', html = '';
    if (event === 'received') {
      subject = `Order #${n} confirmed`;
      html = brandEmail({
        preheader: `Thanks ${first}, we have your order and your files.`,
        heading: `Thanks, ${first}! Order #${n} is in.`,
        body: `<p style="margin:0">We have your payment and your artwork. Our team checks every file by hand, then sends your order to production, usually within one business day. We will email you at each step.</p>${itemsTable(o.order_items)}${totalsTable(o)}
          ${!isGuest && cb > 0 ? `<p style="margin:18px 0 0;background:#ECEFF6;border-radius:8px;padding:12px 14px;font-size:15px"><b>${cad(cb)} credit</b> lands in your account as soon as this order goes into production.</p>` : ''}
          ${isGuest ? `<p style="margin:18px 0 0;background:#ECEFF6;border-radius:8px;padding:12px 14px;font-size:15px">Ordering again? <a href="${SITE_URL}/register/" style="color:#1446F5;font-weight:700">Create a free account</a> to track orders and earn 2% back as credit on every order.</p>` : ''}`,
        cta: isGuest ? undefined : 'View my order', url: myOrder,
        after: `Spot a typo or need a change? Reply to this email right away, before it goes to press. Your order number is #${n}.`,
      });
    } else if (event === 'production') {
      subject = `Order #${n} is in production`;
      html = brandEmail({
        preheader: 'Your files passed our check and are going to press.',
        heading: `Order #${n} is going to press`,
        body: `<p style="margin:0">Good news, ${first}. Your files passed our final check and your order is now in production. We will send you tracking as soon as it ships.</p>${itemsTable(o.order_items)}
          ${Number(o.cashback_earned) > 0 ? `<p style="margin:18px 0 0;background:#ECEFF6;border-radius:8px;padding:12px 14px;font-size:15px"><b>${cad(o.cashback_earned)} credit</b> was just added to your account. Use it on your next order.</p>` : ''}`,
        cta: isGuest ? undefined : 'View my order', url: myOrder,
      });
    } else if (event === 'shipped') {
      subject = `Order #${n} has shipped`;
      const track = o.tracking_url || (o.tracking_number ? `https://www.google.com/search?q=${encodeURIComponent(o.tracking_number)}` : '');
      html = brandEmail({
        preheader: 'Your print is on its way.',
        heading: `Your order is on its way, ${first}!`,
        body: `<p style="margin:0">Order #${n} has shipped${o.ship_city ? ` to ${esc(o.ship_city)}` : ''}. Thanks for ordering with us.</p>
          ${o.tracking_number ? `<p style="margin:16px 0 0;font-size:15px">Tracking number: <b>${esc(o.tracking_number)}</b></p>` : ''}${itemsTable(o.order_items)}`,
        cta: track ? 'Track my package' : (isGuest ? undefined : 'View my order'), url: track || myOrder,
        after: 'If anything arrives damaged or not as approved, reply within 7 days and we will make it right.',
      });
    } else if (event === 'cancelled') {
      subject = `Order #${n} was cancelled`;
      html = brandEmail({
        preheader: 'Your order was cancelled.',
        heading: `Order #${n} was cancelled`,
        body: `<p style="margin:0">Hi ${first}, your order #${n} has been cancelled.${o.stripe_payment_intent || o.paypal_capture_id ? ' Your payment is being refunded to your original payment method, which usually takes 5 to 10 business days to show up.' : ''}${Number(o.credit_used) > 0 ? ' Any credit you used has been returned to your account.' : ''}</p>`,
        after: 'Questions about this? Just reply to this email.',
      });
    } else return false;
    return await notify(subject, html, to, { replyTo: CONTACT_EMAIL });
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

  const { data: settings } = await db.from('settings').select('admin_email').eq('id', 1).single();
  await notify(
    `New paid order #${order.order_number} ($${Number(order.total).toFixed(2)})`,
    `<p><b>${esc(order.ship_name)}</b>${order.ship_company ? ` (${esc(order.ship_company)})` : ''} paid order #${order.order_number} for $${Number(order.total).toFixed(2)} CAD by card.</p><p>Email: ${esc(order.email || '')}</p><p>Open the admin panel to review the files and send it to production.</p>`,
    settings?.admin_email,
  );
  await sendOrderEmail(db, order.id, 'received');
  return { ok: true, order: updated };
}
