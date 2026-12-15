// Shared helpers for the Netlify Functions (server side only).
import { createClient } from '@supabase/supabase-js';

export const CURRENCY = 'CAD';

// Sales tax by ship-to province. HADLAMAN charges HST in HST provinces and GST elsewhere.
// Confirm these with your accountant before launch.
export const TAX = {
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

export const money = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

export function admin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Supabase server settings are missing');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Who is calling? Returns { user, profile } or throws a Response.
export async function requireAgent(req, db) {
  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) throw json({ error: 'Please log in again.' }, 401);
  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) throw json({ error: 'Please log in again.' }, 401);
  const { data: profile } = await db.from('profiles').select('*').eq('id', data.user.id).single();
  if (!profile || profile.status !== 'approved') throw json({ error: 'Your account is not approved yet.' }, 403);
  return { user: data.user, profile };
}

// ---------- PayPal ----------
const paypalBase = () =>
  (process.env.PAYPAL_ENV || 'sandbox') === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';

async function paypalToken() {
  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_SECRET;
  if (!id || !secret) throw new Error('PayPal settings are missing');
  const res = await fetch(`${paypalBase()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'),
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  const data = await res.json();
  if (!res.ok) throw new Error('PayPal sign in failed: ' + (data.error_description || res.status));
  return data.access_token;
}

export async function paypal(path, body, method = 'POST', requestId) {
  const token = await paypalToken();
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json', prefer: 'return=representation' };
  if (requestId) headers['paypal-request-id'] = requestId;
  const res = await fetch(`${paypalBase()}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

// ---------- Optional email notifications (Resend) ----------
export async function notify(subject, html, to, opts = {}) {
  const key = process.env.RESEND_API_KEY;
  const from = opts.from || process.env.NOTIFY_FROM || 'Realty Print Group <orders@realtyprintgroup.com>';
  if (!key || !to) { console.error('notify skipped: ' + (!key ? 'RESEND_API_KEY missing' : 'no recipient')); return false; }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to, subject, html, ...(opts.replyTo ? { reply_to: opts.replyTo } : {}) }),
    });
    if (!res.ok) console.error('notify failed', res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error('notify failed', e);
    return false;
  }
}

// Branded email layout that matches the login emails
export function brandEmail({ preheader = '', heading, body, cta, url, after = '' }) {
  const logo = 'https://www.realtyprintgroup.com/assets/email/rpg-logo-email.png';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${heading}</title></head>
<body style="margin:0;padding:0;background:#E9EFFB;font-family:Arial,Helvetica,sans-serif;color:#0A1F44">
<div style="display:none;max-height:0;overflow:hidden">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E9EFFB"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:8px;overflow:hidden">
<tr><td style="background:#0A1F44;padding:24px 32px"><img src="${logo}" width="257" height="36" alt="Realty Print Group" style="display:block;border:0"></td></tr>
<tr><td style="height:4px;background:#2F6BFF;line-height:4px;font-size:0">&nbsp;</td></tr>
<tr><td style="padding:36px 32px 8px">
<h1 style="margin:0 0 16px;font-size:26px;line-height:1.25;color:#0A1F44">${heading}</h1>
<div style="font-size:17px;line-height:1.55;color:#33415c">${body}</div>
${cta ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr><td style="background:#133A8C;border-radius:4px"><a href="${url}" style="display:inline-block;padding:14px 26px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none">${cta}</a></td></tr></table>` : ''}
${after ? `<p style="margin:24px 0 0;font-size:15px;line-height:1.55;color:#5a6782">${after}</p>` : ''}
</td></tr>
<tr><td style="padding:28px 32px 32px"><hr style="border:0;border-top:1px solid #E9EFFB;margin:0 0 20px">
<p style="margin:0;font-size:13px;line-height:1.6;color:#8792a8">Realty Print Group: print for Canadian real estate agents. Agent pricing, free Ontario shipping and 2% back on every order.<br>Questions? Just reply to this email or write to <a href="mailto:hello@realtyprintgroup.com" style="color:#133A8C">hello@realtyprintgroup.com</a></p>
</td></tr></table></td></tr></table></body></html>`;
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Account perks ----------
// Free bundling in bands of 100 on postcard orders of 500 or more, for agents on the top pricing tier.
export const BUNDLE_MIN_QTY = 500;
export const BUNDLE_LABEL = 'Bands of 100 (free)';
export async function topTierPerks(db, profile) {
  const { data: tiers } = await db.from('pricing_tiers').select('id, name, discount_pct').order('discount_pct', { ascending: false }).limit(1);
  const top = tiers?.[0];
  const isTop = !!(top && Number(top.discount_pct) > 0 && profile?.tier_id === top.id);
  return { bundling: isTop, tier: isTop ? top.name : null };
}

// ---------- Order emails to the agent ----------
const SITE_URL = 'https://www.realtyprintgroup.com';
const cad = (n) => '$' + Number(n || 0).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function itemsTable(items) {
  const rows = (items || []).map((i) => {
    const opts = Object.values(i.options || {}).filter(Boolean).join(' · ');
    return `<tr><td style="padding:10px 0;border-bottom:1px solid #eef2fb;vertical-align:top"><b style="color:#0A1F44">${esc(i.product_name)}</b><br><span style="font-size:14px;color:#5a6782">${esc(opts)}${opts ? ' · ' : ''}${Number(i.quantity).toLocaleString('en-CA')} pcs${i.job_name ? ` · ${esc(i.job_name)}` : ''}</span></td><td style="padding:10px 0 10px 12px;border-bottom:1px solid #eef2fb;text-align:right;vertical-align:top;white-space:nowrap">${cad(i.unit_price)}</td></tr>`;
  }).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 0;font-size:15px">${rows}</table>`;
}
function totalsTable(o) {
  const line = (l, v, strong) => `<tr><td style="padding:4px 0;color:${strong ? '#0A1F44' : '#5a6782'};${strong ? 'font-weight:700' : ''}">${l}</td><td style="padding:4px 0;text-align:right;${strong ? 'font-weight:700;color:#0A1F44' : ''}">${v}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:10px 0 0;font-size:15px">
    ${line('Products', cad(o.subtotal))}
    ${Number(o.credit_used) > 0 ? line('Cashback credit used', '−' + cad(o.credit_used)) : ''}
    ${line('Shipping', Number(o.shipping) > 0 ? cad(o.shipping) : '<span style="color:#1c7c45;font-weight:700">Free</span>')}
    ${line(esc(o.tax_label || 'Tax'), cad(o.tax))}
    ${line('Total paid', cad(o.total) + ' CAD', true)}</table>`;
}
export async function sendOrderEmail(db, orderId, event) {
  try {
    const { data: o } = await db.from('orders').select('*, order_items(*), profiles!agent_id(email, full_name)').eq('id', orderId).single();
    if (!o?.profiles?.email) return false;
    const first = esc((o.profiles.full_name || '').trim().split(/\s+/)[0] || 'there');
    const n = o.order_number;
    const { data: s } = await db.from('settings').select('cashback_pct').eq('id', 1).single();
    const cb = Math.round(Math.max(0, o.subtotal - o.credit_used) * Number(s?.cashback_pct || 0)) / 100;
    let subject, html;
    if (event === 'received') {
      subject = `Order #${n} confirmed`;
      html = brandEmail({
        preheader: `Thanks ${first}, we have your order and your files.`,
        heading: `Thanks, ${first}! Order #${n} is in.`,
        body: `<p style="margin:0">We have your payment and your artwork. Our team checks every file by hand, then sends your order to production, usually within one business day. We will email you at each step.</p>${itemsTable(o.order_items)}${totalsTable(o)}
          ${cb > 0 ? `<p style="margin:18px 0 0;background:#E9EFFB;border-radius:6px;padding:12px 14px;font-size:15px"><b>${cad(cb)} cashback</b> lands in your wallet as soon as this order goes into production.</p>` : ''}`,
        cta: 'View my order', url: `${SITE_URL}/account/`,
        after: 'Spot a typo or need a change? Reply to this email right away, before it goes to press.',
      });
    } else if (event === 'production') {
      subject = `Order #${n} is in production`;
      html = brandEmail({
        preheader: 'Your files passed our check and are going to press.',
        heading: `Order #${n} is going to press`,
        body: `<p style="margin:0">Good news, ${first}. Your files passed our final check and your order is now in production. We will send you tracking as soon as it ships.</p>${itemsTable(o.order_items)}
          ${Number(o.cashback_earned) > 0 ? `<p style="margin:18px 0 0;background:#E9EFFB;border-radius:6px;padding:12px 14px;font-size:15px"><b>${cad(o.cashback_earned)} cashback</b> was just added to your wallet. Use it on your next order.</p>` : ''}`,
        cta: 'View my order', url: `${SITE_URL}/account/`,
      });
    } else if (event === 'shipped') {
      subject = `Order #${n} has shipped`;
      const track = o.tracking_url || (o.tracking_number ? `https://www.google.com/search?q=${encodeURIComponent(o.tracking_number)}` : '');
      html = brandEmail({
        preheader: 'Your print is on its way.',
        heading: `Your order is on its way, ${first}!`,
        body: `<p style="margin:0">Order #${n} has shipped${o.ship_city ? ` to ${esc(o.ship_city)}` : ''}. Thanks for ordering with us.</p>
          ${o.tracking_number ? `<p style="margin:16px 0 0;font-size:15px">Tracking number: <b>${esc(o.tracking_number)}</b></p>` : ''}${itemsTable(o.order_items)}`,
        cta: track ? 'Track my package' : 'View my order', url: track || `${SITE_URL}/account/`,
        after: 'If anything arrives damaged or not as approved, reply within 7 days and we will make it right.',
      });
    } else if (event === 'cancelled') {
      subject = `Order #${n} was cancelled`;
      html = brandEmail({
        preheader: 'Your order was cancelled.',
        heading: `Order #${n} was cancelled`,
        body: `<p style="margin:0">Hi ${first}, your order #${n} has been cancelled.${o.paypal_capture_id ? ' Your payment is being refunded to your original payment method, which usually takes 3 to 5 business days to show up.' : ''}${Number(o.credit_used) > 0 ? ' Any cashback credit you used has been returned to your wallet.' : ''}</p>`,
        after: 'Questions about this? Just reply to this email.',
      });
    } else return false;
    return await notify(subject, html, o.profiles.email, { from: 'Realty Print Group <orders@realtyprintgroup.com>', replyTo: 'hello@realtyprintgroup.com' });
  } catch (e) {
    console.error('sendOrderEmail failed', e);
    return false;
  }
}
