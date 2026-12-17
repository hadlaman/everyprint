// Every email EveryPrint sends, in one place, with one look.
// The same shell is used for the Supabase sign up and password emails (see scripts/build_auth_emails.mjs).

export const BRAND = {
  site: 'https://everyprint.ca',
  phone: '(548) 325-8998',
  tel: '+15483258998',
  hello: 'hello@everyprint.ca',
  designs: 'designs@everyprint.ca',
  ig: 'https://www.instagram.com/everyprintca/',
  fb: 'https://www.facebook.com/everyprintcanada',
};

const C = { ink: '#0B1220', body: '#3A4252', muted: '#5B6475', line: '#E3E1DA', bg: '#F3F1EC', blue: '#1446F5', magenta: '#E6007E', ice: '#ECEFF6', ok: '#0E7A4F' };
const FONT = "Inter,'Helvetica Neue',Helvetica,Arial,sans-serif";

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
export const cad = (n: unknown) => '$' + Number(n || 0).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- Building blocks ----------
export const p = (html: string, extra = '') => `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.6;color:${C.body};${extra}">${html}</p>`;
export const button = (label: string, url: string) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:10px 0 22px"><tr><td style="background:${C.blue};border-radius:10px"><a href="${url}" style="display:inline-block;padding:15px 28px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px">${label}</a></td></tr></table>`;
export const box = (html: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 18px"><tr><td style="background:${C.ice};border-radius:12px;padding:16px 18px;font-family:${FONT};font-size:15px;line-height:1.55;color:${C.ink}">${html}</td></tr></table>`;
export const small = (html: string) => `<p style="margin:16px 0 0;font-family:${FONT};font-size:14px;line-height:1.55;color:${C.muted}">${html}</p>`;
const perk = (title: string, text: string) => `<tr><td valign="top" style="padding:0 12px 14px 0;width:26px"><div style="width:22px;height:22px;border-radius:11px;background:${C.blue};color:#fff;font-family:${FONT};font-size:13px;font-weight:700;line-height:22px;text-align:center">&#10003;</div></td><td style="padding:0 0 14px;font-family:${FONT};font-size:15px;line-height:1.5;color:${C.body}"><b style="color:${C.ink}">${title}</b><br>${text}</td></tr>`;
export const perks = (rows: [string, string][]) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 10px">${rows.map(([t, x]) => perk(t, x)).join('')}</table>`;
export const linkFallback = (url: string) => `<p style="margin:18px 0 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${C.muted}">Button not working? Copy this link into your browser:<br><a href="${url}" style="color:${C.blue};word-break:break-all">${url}</a></p>`;

/** The EveryPrint email frame. `why` is the small line explaining why they got it. */
export function shell({ title, preheader = '', heading, body, why = '' }: { title: string; preheader?: string; heading: string; body: string; why?: string }) {
  const logo = `${BRAND.site}/assets/email/ep-logo-email.png`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:${C.bg};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${esc(preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:28px 14px 36px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td style="background:${C.ink};border-radius:16px 16px 0 0;padding:24px 32px"><a href="${BRAND.site}" style="text-decoration:none"><img src="${logo}" width="200" height="40" alt="EveryPrint" style="display:block;border:0;outline:none"></a></td></tr>
<tr><td style="font-size:0;line-height:0;height:5px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="72%" style="background:${C.blue};height:5px;font-size:0;line-height:0">&nbsp;</td><td width="28%" style="background:${C.magenta};height:5px;font-size:0;line-height:0">&nbsp;</td></tr></table></td></tr>
<tr><td style="background:#ffffff;padding:36px 32px 30px;border-left:1px solid ${C.line};border-right:1px solid ${C.line}">
<h1 style="margin:0 0 18px;font-family:'Inter Tight',${FONT};font-size:28px;line-height:1.2;font-weight:800;letter-spacing:-0.02em;color:${C.ink}">${heading}</h1>
${body}
</td></tr>
<tr><td style="background:#ffffff;border:1px solid ${C.line};border-top:0;border-radius:0 0 16px 16px;padding:0 32px 28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px solid ${C.line};padding-top:20px;font-family:${FONT};font-size:13px;line-height:1.65;color:${C.muted}">
<b style="color:${C.ink}">Questions?</b> Reply to this email, or call <a href="tel:${BRAND.tel}" style="color:${C.blue};text-decoration:none">${BRAND.phone}</a> any time. We answer 24/7.<br>
Free design on orders over $150 &middot; Free shipping anywhere in Ontario
</td></tr></table>
</td></tr>
<tr><td align="center" style="padding:22px 20px 0;font-family:${FONT};font-size:12px;line-height:1.7;color:#8A8F99">
<a href="${BRAND.site}" style="color:#5B6475;text-decoration:none;font-weight:700">everyprint.ca</a> &nbsp;&middot;&nbsp; <a href="${BRAND.ig}" style="color:#5B6475;text-decoration:none">Instagram</a> &nbsp;&middot;&nbsp; <a href="${BRAND.fb}" style="color:#5B6475;text-decoration:none">Facebook</a><br>
EveryPrint Inc. &middot; Print for every business &middot; Ontario, Canada${why ? `<br>${why}` : ''}
</td></tr>
</table></td></tr></table></body></html>`;
}

// ---------- Order pieces ----------
// deno-lint-ignore no-explicit-any
export function itemsTable(items: any[]) {
  const rows = (items || []).map((i) => {
    const opts = Object.values(i.options || {}).filter(Boolean).join(' · ');
    return `<tr><td style="padding:12px 0;border-bottom:1px solid #EEECE6;vertical-align:top;font-family:${FONT};font-size:15px;line-height:1.45;color:${C.body}"><b style="color:${C.ink}">${esc(i.product_name)}</b><br><span style="font-size:14px;color:${C.muted}">${esc(opts)}${opts ? ' · ' : ''}${Number(i.quantity).toLocaleString('en-CA')} pcs${i.job_name ? ` · ${esc(i.job_name)}` : ''}</span></td><td style="padding:12px 0 12px 12px;border-bottom:1px solid #EEECE6;text-align:right;vertical-align:top;white-space:nowrap;font-family:${FONT};font-size:15px;color:${C.ink}">${cad(i.unit_price)}</td></tr>`;
  }).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 6px">${rows}</table>`;
}
// deno-lint-ignore no-explicit-any
export function totalsTable(o: any) {
  const line = (l: string, v: string, strong = false) => `<tr><td style="padding:4px 0;font-family:${FONT};font-size:15px;color:${strong ? C.ink : C.muted};${strong ? 'font-weight:800' : ''}">${l}</td><td style="padding:4px 0;text-align:right;font-family:${FONT};font-size:15px;color:${C.ink};${strong ? 'font-weight:800' : ''}">${v}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 18px">
    ${line('Products', cad(o.subtotal))}
    ${Number(o.credit_used) > 0 ? line('Credit used', '&minus;' + cad(o.credit_used)) : ''}
    ${line('Shipping', Number(o.shipping) > 0 ? cad(o.shipping) : `<span style="color:${C.ok};font-weight:700">Free</span>`)}
    ${line(esc(o.tax_label || 'Tax'), cad(o.tax))}
    ${line('Total paid', cad(o.total) + ' CAD', true)}</table>`;
}

// Picks the carrier's own tracking page from the number SinaLite sends.
export function trackingLink(num?: string | null, url?: string | null) {
  if (url) return url;
  const n = String(num || '').replace(/\s+/g, '').toUpperCase();
  if (!n) return '';
  if (/^1Z[0-9A-Z]{16}$/.test(n)) return `https://www.ups.com/track?loc=en_CA&tracknum=${n}`;
  if (/^\d{16}$/.test(n) || /^[A-Z]{2}\d{9}CA$/.test(n)) return `https://www.canadapost-postescanada.ca/track-reperage/en#/search?searchFor=${n}`;
  if (/^[A-Z]\d{11}$/.test(n) || /^D\d{14,}$/.test(n)) return `https://www.canpar.com/en/tracking/track.htm?barcode=${n}`;
  return `https://www.google.com/search?q=${encodeURIComponent(n + ' tracking')}`;
}

// ---------- The emails ----------
export type Mail = { subject: string; html: string };
const first = (name: unknown) => esc(String(name || '').trim().split(/\s+/)[0] || 'there');

export function welcomeEmail({ name, credit = 2 }: { name?: string; credit?: number }): Mail {
  const f = first(name);
  return {
    subject: `Welcome to EveryPrint, ${f}`,
    html: shell({
      title: 'Welcome to EveryPrint', preheader: `Your account is ready, and ${credit}% back on every order starts now.`,
      heading: `Welcome to EveryPrint, ${f}!`,
      body: p('Your account is all set. From business cards to banners, we print for every kind of business in Ontario, with prices up front and a real person checking every file before it goes to press.') +
        perks([
          [`${credit}% back on every order`, 'Added to your account as credit when your order goes to production. Use it on anything, any time.'],
          ['Free design on orders over $150', `Send your logo, photos and wording to <a href="mailto:${BRAND.designs}" style="color:${C.blue}">${BRAND.designs}</a> and we will design it for you. Smaller jobs start at $25.`],
          ['Free shipping anywhere in Ontario', 'No minimums and no surprise fees at checkout.'],
          ['Your orders in one place', 'Track every order, reorder in seconds and see your credit on your account page.'],
        ]) +
        button('Start shopping', `${BRAND.site}/shop/`) +
        small(`Not sure what you need? Try our <a href="${BRAND.site}/help-me-choose/" style="color:${C.blue}">help me choose</a> tool, or just reply to this email and tell us about your project.`),
      why: 'You are getting this because you created an EveryPrint account.',
    }),
  };
}

// A client invite from the admin: we set up their account, they choose a password
export function inviteEmail({ name, url, note, linked = 0, from, credit = 2 }: { name?: string; url: string; note?: string; linked?: number; from?: string; credit?: number }): Mail {
  const f = first(name);
  return {
    subject: `${f}, your EveryPrint account is ready`,
    html: shell({
      title: 'Your EveryPrint account', preheader: 'Choose a password and you are all set. It takes a minute.',
      heading: `You are invited, ${f}!`,
      body: p(`We set up a free EveryPrint account for you${from ? ` (${esc(from)} on our team sent this)` : ''}. Choose a password and you are all set.`) +
        (note ? box(esc(note).replace(/\n/g, '<br>')) : '') +
        perks([
          [`${credit}% back on every order`, 'Added to your account as credit, to use on anything, any time.'],
          [linked ? `Your ${linked === 1 ? 'order is' : `${linked} orders are`} already there` : 'Your orders in one place', 'Track every order, see your invoices and reorder in a few taps.'],
          ['Free shipping anywhere in Ontario', 'No minimums and no surprise fees at checkout.'],
        ]) +
        button('Choose my password', url) +
        small(`This link works for 30 days. Questions? Just reply to this email or call ${BRAND.phone}.`) + linkFallback(url),
      why: 'You are getting this because our team invited you to EveryPrint. If you were not expecting it, you can ignore this email.',
    }),
  };
}

// deno-lint-ignore no-explicit-any
export function orderEmail(event: 'received' | 'production' | 'shipped' | 'cancelled', o: any, opts: { isGuest?: boolean; cashback?: number } = {}): Mail {
  const n = o.order_number;
  const f = first(o.profiles?.full_name || o.ship_name);
  const myOrder = opts.isGuest ? `${BRAND.site}/contact/` : `${BRAND.site}/account/`;
  const why = `You are getting this because you placed order #${n} with EveryPrint.`;
  if (event === 'received') return {
    subject: `Order #${n} confirmed`,
    html: shell({
      title: `Order #${n} confirmed`, preheader: `Thanks ${f}, we have your order and your files.`,
      heading: `Thanks, ${f}! Order #${n} is in.`,
      body: p('We have your payment and your artwork. A real person checks every file before it prints, then we send your order to production, usually within one business day. We will email you at every step.') +
        itemsTable(o.order_items) + totalsTable(o) +
        (!opts.isGuest && Number(opts.cashback) > 0 ? box(`<b>${cad(opts.cashback)} credit</b> lands in your account as soon as this order goes into production.`) : '') +
        (opts.isGuest ? box(`Ordering again? <a href="${BRAND.site}/register/" style="color:${C.blue};font-weight:700">Create a free account</a> to track orders and earn 2% back as credit on every order.`) : '') +
        (opts.isGuest ? '' : button('View my order', myOrder)) +
        small(`Spot a typo or need a change? Reply right away, before it goes to press. Your order number is <b>#${n}</b>.`),
      why,
    }),
  };
  if (event === 'production') return {
    subject: `Order #${n} is in production`,
    html: shell({
      title: `Order #${n} is in production`, preheader: 'Your files passed our check and are going to press.',
      heading: `Order #${n} is going to press`,
      body: p(`Good news, ${f}. Your files passed our final check and your order is now in production. We will send you tracking as soon as it ships.`) +
        itemsTable(o.order_items) +
        (Number(o.cashback_earned) > 0 ? box(`<b>${cad(o.cashback_earned)} credit</b> was just added to your account. Use it on your next order.`) : '') +
        (opts.isGuest ? '' : button('View my order', myOrder)),
      why,
    }),
  };
  if (event === 'shipped') {
    const track = trackingLink(o.tracking_number, o.tracking_url);
    return {
      subject: `Order #${n} has shipped`,
      html: shell({
        title: `Order #${n} has shipped`, preheader: 'Your print is on its way.',
        heading: `Your order is on its way, ${f}!`,
        body: p(`Order #${n} has shipped${o.ship_city ? ` to ${esc(o.ship_city)}` : ''}. Thanks for printing with us.`) +
          (o.tracking_number ? box(`Tracking number: <b>${esc(o.tracking_number)}</b>`) : '') +
          itemsTable(o.order_items) +
          (track ? button('Track my package', track) : opts.isGuest ? '' : button('View my order', myOrder)) +
          small('If anything arrives damaged or not as approved, reply within 7 days and we will make it right.'),
        why,
      }),
    };
  }
  return {
    subject: `Order #${n} was cancelled`,
    html: shell({
      title: `Order #${n} was cancelled`, preheader: 'Your order was cancelled.',
      heading: `Order #${n} was cancelled`,
      body: p(`Hi ${f}, your order #${n} has been cancelled.${o.stripe_payment_intent || o.paypal_capture_id ? ' Your payment is being refunded to your original payment method, which usually takes 5 to 10 business days to show up.' : ''}${Number(o.credit_used) > 0 ? ' Any credit you used has been returned to your account.' : ''}`) +
        small('Questions about this? Just reply to this email.'),
      why,
    }),
  };
}

// deno-lint-ignore no-explicit-any
export function adminNewOrderEmail(o: any): Mail {
  return {
    subject: `New paid order #${o.order_number} (${cad(o.total)})`,
    html: shell({
      title: 'New paid order', preheader: `${o.ship_name || o.email} paid ${cad(o.total)}.`,
      heading: `New order #${o.order_number}`,
      body: p(`<b style="color:${C.ink}">${esc(o.ship_name)}</b>${o.ship_company ? ` (${esc(o.ship_company)})` : ''} paid <b style="color:${C.ink}">${cad(o.total)} CAD</b> by card.`) +
        itemsTable(o.order_items || []) +
        box(`Email: ${esc(o.email || '')}<br>Ships to: ${esc([o.ship_city, o.ship_province].filter(Boolean).join(', '))}`) +
        button('Open the admin', `${BRAND.site}/admin/#orders`),
      why: 'Order alert for the EveryPrint team.',
    }),
  };
}

const FORM_LABEL: Record<string, string> = { contact: 'Contact form', business: 'Business pricing request', tips: 'Newsletter signup', wizard: 'Quote request', chat: 'Message from the chat' };
// deno-lint-ignore no-explicit-any
export function adminMessageEmail(m: any): Mail {
  const title = FORM_LABEL[m.form] || 'New message';
  const rows = [['Name', m.name], ['Email', m.email], ['Phone', m.data?.phone], ['Company', m.company], ['Topic', m.topic], ['Product', m.data?.product], ['Quantity', m.data?.quantity], ['Needed by', m.data?.deadline], ['Best way to reach', m.data?.contact_pref], ['Team size', m.data?.size], ['Page', m.data?.page]]
    .filter(([, v]) => v).map(([k, v]) => `<tr><td style="padding:5px 14px 5px 0;font-family:${FONT};font-size:14px;color:${C.muted};white-space:nowrap;vertical-align:top">${k}</td><td style="padding:5px 0;font-family:${FONT};font-size:15px;color:${C.ink}">${esc(v)}</td></tr>`).join('');
  return {
    subject: `${title}: ${m.name || m.email}`,
    html: shell({
      title, preheader: String(m.message || '').slice(0, 90),
      heading: title,
      body: `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px">${rows}</table>` +
        (m.message ? box(esc(m.message).replace(/\n/g, '<br>')) : '') +
        button('Reply to ' + esc(first(m.name) === 'there' ? 'them' : first(m.name)), `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent('Re: your message to EveryPrint')}`) +
        small(`Also saved in the admin under <a href="${BRAND.site}/admin/#messages" style="color:${C.blue}">Messages</a>.`),
      why: 'Message alert for the EveryPrint team.',
    }),
  };
}

// deno-lint-ignore no-explicit-any
export function messageReceivedEmail(m: any): Mail {
  const f = first(m.name);
  const quote = m.form === 'wizard' || m.form === 'business';
  return {
    subject: quote ? 'We got your quote request' : 'We got your message',
    html: shell({
      title: 'We got your message', preheader: 'A real person will get back to you within one business day.',
      heading: `Thanks, ${f}. We're on it.`,
      body: p(quote
        ? 'We got your request and a real person on our team will put your pricing together and get back to you within one business day, usually much sooner.'
        : 'We got your message and a real person on our team will get back to you within one business day, usually much sooner.') +
        (m.message ? box(`<span style="color:${C.muted};font-size:13px">What you sent us</span><br>${esc(m.message).replace(/\n/g, '<br>')}`) : '') +
        p(`Need it sooner? Call <a href="tel:${BRAND.tel}" style="color:${C.blue}">${BRAND.phone}</a>. It's answered 24/7.`) +
        button('Browse products', `${BRAND.site}/shop/`),
      why: 'You are getting this because you sent EveryPrint a message on everyprint.ca.',
    }),
  };
}

export const MAIL_ADDRESS = 'EveryPrint Inc., 42 Carden Street, Guelph, ON N1H 3A2';
const unsubLine = (url?: string) => `You are getting this because you signed up for print tips and offers from EveryPrint.<br>${MAIL_ADDRESS}<br>${url ? `<a href="${url}" style="color:#5B6475">Unsubscribe</a> any time with one click.` : 'Reply with "unsubscribe" any time to stop.'}`;

export function newsletterEmail(unsubUrl?: string): Mail {
  return {
    subject: 'You are on the list',
    html: shell({
      title: 'You are on the list', preheader: 'Monthly print tips and offers from EveryPrint.',
      heading: "You're on the list!",
      body: p('Thanks for signing up. About once a month we will send you short, useful print tips, new products and offers. No spam, ever.') +
        box('<b>A tip to start:</b> for anything you hand out, 16pt stock with a matte or soft touch finish feels noticeably more premium for only a few dollars more.') +
        button('Shop print', `${BRAND.site}/shop/`),
      why: unsubLine(unsubUrl),
    }),
  };
}

/** The monthly tips and offers email, written in the admin Subscribers tab. Plain text in, branded email out. */
export function offerEmail(c: { subject: string; heading?: string; body?: string; button_label?: string; button_url?: string; preheader?: string }, unsubUrl?: string): Mail {
  const paras = String(c.body || '').trim().split(/\n\s*\n/).filter(Boolean)
    .map((x) => p(esc(x.trim()).replace(/\n/g, '<br>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'))).join('');
  const url = /^https:\/\//.test(c.button_url || '') ? esc(c.button_url) : '';
  return {
    subject: c.subject,
    html: shell({
      title: c.subject, preheader: c.preheader || '',
      heading: esc(c.heading || c.subject),
      body: paras + (url && c.button_label ? button(esc(c.button_label), url) : ''),
      why: unsubLine(unsubUrl),
    }),
  };
}

// Orders the team takes by phone, email or in person (admin, Profit split and Orders tabs)
// deno-lint-ignore no-explicit-any
export function manualOrderEmail(event: 'received' | 'production' | 'shipped' | 'cancelled', r: any): Mail {
  const n = esc(r.ref);
  const f = first(r.customer_name);
  const why = `You are getting this because you placed order ${n} with EveryPrint.`;
  const what = r.description ? box(`<b>${esc(r.description)}</b>${r.quantity ? `<br>Quantity: ${Number(r.quantity).toLocaleString('en-CA')}` : ''}`) : '';
  const line = (l: string, v: string, strong = false) => `<tr><td style="padding:4px 0;font-family:${FONT};font-size:15px;color:${strong ? C.ink : C.muted};${strong ? 'font-weight:800' : ''}">${l}</td><td style="padding:4px 0;text-align:right;font-family:${FONT};font-size:15px;color:${C.ink};${strong ? 'font-weight:800' : ''}">${v}</td></tr>`;
  const totals = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 18px">${line('Your price', cad(r.client_price))}${line(`HST ${Number(r.hst_pct)}%`, cad(r.hst))}${line('Total', cad(r.client_total) + ' CAD', true)}</table>`;
  const credit = Number(r.cashback_amount) > 0 && r.agent_id ? box(`<b>${cad(r.cashback_amount)} credit</b> is on your EveryPrint account for this order. Use it on your next one.`) : '';
  if (event === 'received') return {
    subject: `Order ${r.ref} confirmed`,
    html: shell({ title: `Order ${n} confirmed`, preheader: `Thanks ${f}, we have your order.`, heading: `Thanks, ${f}! We have your order.`,
      body: p('This is your copy of the order we set up for you. A real person checks every file before it prints, and we will email you when it goes to press and again when it ships.') + what + totals + credit +
        small(`Need a change? Just reply to this email or call us at ${BRAND.phone}. Your order number is <b>${n}</b>.`), why }),
  };
  if (event === 'production') return {
    subject: `Order ${r.ref} is in production`,
    html: shell({ title: `Order ${n} is in production`, preheader: 'Your order is going to press.', heading: `Order ${n} is going to press`,
      body: p(`Good news, ${f}. Your order is now in production. We will send you tracking as soon as it ships.`) + what + credit, why }),
  };
  if (event === 'shipped') {
    const track = trackingLink(r.tracking_number, r.tracking_url);
    return {
      subject: `Order ${r.ref} has shipped`,
      html: shell({ title: `Order ${n} has shipped`, preheader: 'Your print is on its way.', heading: `Your order is on its way, ${f}!`,
        body: p(`Order ${n} has shipped. Thanks for printing with us.`) + (r.tracking_number ? box(`Tracking number: <b>${esc(r.tracking_number)}</b>`) : '') + what +
          (track ? button('Track my package', track) : '') +
          small('If anything arrives damaged or not as approved, reply within 7 days and we will make it right.'), why }),
    };
  }
  return {
    subject: `Order ${r.ref} was cancelled`,
    html: shell({ title: `Order ${n} was cancelled`, preheader: 'Your order was cancelled.', heading: `Order ${n} was cancelled`,
      body: p(`Hi ${f}, your order ${n} has been cancelled. If you already paid, we will refund you the same way you paid.`) + small('Questions about this? Just reply to this email.'), why }),
  };
}

// The invoice email for a manual order: Stripe hosts the invoice and the card payment page,
// and the email itself comes from orders@everyprint.ca.
// deno-lint-ignore no-explicit-any
export function invoiceEmail(r: any, inv: { url: string; pdf?: string; number?: string; due?: string | null }, reminder = false, test = false): Mail {
  const f = first(r.customer_name);
  const n = esc(inv.number || r.ref);
  const due = inv.due ? new Date(inv.due + 'T12:00:00').toLocaleDateString('en-CA', { month: 'long', day: 'numeric', year: 'numeric' }) : '';
  const what = r.description ? `<b>${esc(r.description)}</b>${r.quantity ? `<br>Quantity: ${Number(r.quantity).toLocaleString('en-CA')}` : ''}<br>` : '';
  return {
    subject: `${test ? '[Test] ' : ''}${reminder ? 'Reminder: ' : ''}Invoice ${inv.number || r.ref} from EveryPrint, ${cad(r.client_total)}`,
    html: shell({
      title: `Invoice ${n}`, preheader: `${cad(r.client_total)}${due ? ` due ${due}` : ''}. Pay securely online in a minute.`,
      heading: reminder ? `A friendly reminder, ${f}` : `Here is your invoice, ${f}`,
      body: (test ? box(`<b>Test copy, only you got this.</b> This is exactly what ${esc(r.customer_name || 'your customer')} will get. Nothing was created in Stripe and the customer was not emailed. The button opens a preview of the invoice; the real one opens on Stripe's secure payment page.`) : '') +
        p(reminder ? `Just a quick reminder that invoice ${n} is still open. You can pay it online in a minute with a card, Apple Pay or Google Pay.` : `Thanks for your order! Here is your invoice for order ${esc(r.ref)}. You can pay it online in a minute with a card, Apple Pay or Google Pay.`) +
        box(`${what}Total with HST: <b>${cad(r.client_total)}</b>${due ? `<br>Due: <b>${due}</b>` : ''}`) +
        button('View and pay invoice', inv.url) +
        (inv.pdf ? small(`Need a copy for your records? <a href="${inv.pdf}" style="color:${C.blue}">Download the PDF</a>.`) : '') +
        small(`Questions about this invoice? Just reply to this email or call ${BRAND.phone}.`) + linkFallback(inv.url),
      why: `You are getting this because you placed order ${esc(r.ref)} with EveryPrint.`,
    }),
  };
}

// ---------- Samples for previews and tests ----------
const SAMPLE_ORDER = {
  order_number: 1042, ship_name: 'Jordan Lee', ship_company: 'Northside Coffee', ship_city: 'Guelph', ship_province: 'ON', email: 'jordan@example.com',
  subtotal: 184.5, credit_used: 0, shipping: 0, tax: 23.99, tax_label: 'HST 13%', total: 208.49, cashback_earned: 3.69,
  tracking_number: '1Z999AA10123456784', tracking_url: '', stripe_payment_intent: 'pi_test',
  profiles: { full_name: 'Jordan Lee' },
  order_items: [
    { product_name: 'Business Cards', options: { Size: '3.5 x 2 in', Stock: '16pt', Coating: 'Matte' }, quantity: 500, unit_price: 64.5, job_name: 'Jordan cards' },
    { product_name: 'Flyers', options: { Size: '8.5 x 11 in', Stock: '100lb Gloss Text' }, quantity: 250, unit_price: 120 },
  ],
};
const SAMPLE_MANUAL = { ref: 'M-2612-A1B2', customer_name: 'Mark Lee', description: 'Postcards 6x9, 14pt gloss', quantity: 1000, client_price: 256, hst_pct: 13, hst: 33.28, client_total: 289.28, cashback_amount: 4.8, agent_id: 'x', tracking_number: '1Z999AA10123456784' };
const SAMPLE_MSG = { form: 'wizard', name: 'Jordan Lee', email: 'jordan@example.com', company: 'Northside Coffee', topic: 'Menu boards', message: 'Hi! We need 4 menu boards and 500 flyers for our grand opening on the 20th. Can you help with the design too?', data: { phone: '(519) 555 0101', product: 'Posters', quantity: '4', deadline: 'Jan 20', page: '/help-me-choose/' } };

export const CATALOG: Record<string, { label: string; group: string; when: string; render: () => Mail }> = {
  welcome: { label: 'Welcome', group: 'Accounts', when: 'Right after someone confirms their new account.', render: () => welcomeEmail({ name: 'Jordan Lee' }) },
  order_received: { label: 'Order confirmed', group: 'Orders', when: 'As soon as a payment goes through.', render: () => orderEmail('received', SAMPLE_ORDER, { cashback: 3.69 }) },
  order_production: { label: 'In production', group: 'Orders', when: 'When you mark an order as sent to SinaLite.', render: () => orderEmail('production', SAMPLE_ORDER) },
  order_shipped: { label: 'Shipped', group: 'Orders', when: 'When you mark an order as shipped.', render: () => orderEmail('shipped', SAMPLE_ORDER) },
  order_cancelled: { label: 'Cancelled', group: 'Orders', when: 'When you cancel an order.', render: () => orderEmail('cancelled', SAMPLE_ORDER) },
  client_invite: { label: 'Client invite', group: 'Accounts', when: 'When you invite a client from Customers or a manual order.', render: () => inviteEmail({ name: 'Jordan Lee', url: `${BRAND.site}/join/?t=sample`, note: 'Great chatting today! Your postcards are already in your account.', linked: 1, from: 'Bashar' }) },
  manual_received: { label: 'Manual order confirmed', group: 'Manual orders', when: 'When you add a manual order and tick "Email them".', render: () => manualOrderEmail('received', SAMPLE_MANUAL) },
  manual_invoice: { label: 'Invoice to pay', group: 'Manual orders', when: 'When you email an invoice for a manual order.', render: () => invoiceEmail({ ...SAMPLE_MANUAL, client_total: 289.28 }, { url: 'https://invoice.stripe.com/i/sample', pdf: 'https://pay.stripe.com/invoice/sample/pdf', number: 'EP-0001', due: '2027-01-08' }) },
  manual_production: { label: 'Manual order in production', group: 'Manual orders', when: 'When a manual order moves to In production.', render: () => manualOrderEmail('production', SAMPLE_MANUAL) },
  manual_shipped: { label: 'Manual order shipped', group: 'Manual orders', when: 'When a manual order moves to Shipped with tracking.', render: () => manualOrderEmail('shipped', SAMPLE_MANUAL) },
  message_received: { label: 'We got your message', group: 'Messages', when: 'When someone sends a contact form, quote request or chat message.', render: () => messageReceivedEmail(SAMPLE_MSG) },
  newsletter: { label: 'Newsletter welcome', group: 'Messages', when: 'When someone signs up for print tips.', render: () => newsletterEmail(`${BRAND.site}/unsubscribe/?t=sample`) },
  monthly_offer: { label: 'Monthly tips and offers', group: 'Messages', when: 'When you send a monthly email from the Subscribers tab.', render: () => offerEmail({ subject: 'Your monthly print tips from EveryPrint', heading: 'A sample monthly email', body: 'This is where your note goes. Write it in plain sentences, with a blank line between paragraphs.\n\n**Bold text** works with two stars on each side, and the button below can point to any page on everyprint.ca.', button_label: 'Shop print', button_url: `${BRAND.site}/shop/` }, `${BRAND.site}/unsubscribe/?t=sample`) },
  admin_order: { label: 'Team: new paid order', group: 'Team alerts', when: 'Sent to the order alert email on every paid order.', render: () => adminNewOrderEmail(SAMPLE_ORDER) },
  admin_message: { label: 'Team: new message', group: 'Team alerts', when: 'Sent to the order alert email for every form or chat message.', render: () => adminMessageEmail(SAMPLE_MSG) },
};

// ---------- Supabase account emails ----------
// These are pasted into Supabase (Authentication, Emails). {{ .ConfirmationURL }} and {{ .Token }} are filled in by Supabase.
const U = '{{ .ConfirmationURL }}';
export const AUTH_EMAILS: Record<string, { label: string; subject: string; when: string; html: string }> = {
  confirm_signup: {
    label: 'Confirm sign up', subject: 'Confirm your email for EveryPrint', when: 'When someone creates an account.',
    html: shell({
      title: 'Confirm your email', preheader: 'One tap to finish creating your EveryPrint account.',
      heading: 'Confirm your email',
      body: p('Thanks for creating an EveryPrint account! Tap the button below to confirm your email address, and your account is ready to go.') +
        button('Confirm my email', U) +
        perks([['2% back on every order', 'Credit added to your account each time an order goes to production.'], ['Free design on orders over $150', 'And free shipping anywhere in Ontario.']]) +
        small('Did not sign up? You can safely ignore this email.') + linkFallback(U),
      why: 'You are getting this because this email was used to create an EveryPrint account.',
    }),
  },
  reset_password: {
    label: 'Reset password', subject: 'Reset your EveryPrint password', when: 'When someone asks for a password reset.',
    html: shell({
      title: 'Reset your password', preheader: 'Choose a new password for your EveryPrint account.',
      heading: 'Reset your password',
      body: p('We got a request to reset the password for your EveryPrint account. Tap the button below to choose a new one. The link works for one hour.') +
        button('Choose a new password', U) +
        small('Did not ask for this? You can ignore this email and your password stays the same.') + linkFallback(U),
      why: 'You are getting this because a password reset was requested for your EveryPrint account.',
    }),
  },
  magic_link: {
    label: 'Sign in link', subject: 'Your EveryPrint sign in link', when: 'When someone signs in with an email link.',
    html: shell({
      title: 'Your sign in link', preheader: 'Tap to sign in to EveryPrint.',
      heading: 'Your sign in link',
      body: p('Tap the button below to sign in to your EveryPrint account. The link works once and expires in one hour.') +
        button('Sign in to EveryPrint', U) +
        small('Did not ask for this? You can safely ignore this email.') + linkFallback(U),
      why: 'You are getting this because a sign in link was requested for your EveryPrint account.',
    }),
  },
  change_email: {
    label: 'Confirm email address', subject: 'Confirm your email for EveryPrint', when: 'When a guest turns their order into an account, or someone changes their email.',
    html: shell({
      title: 'Confirm your email', preheader: 'One tap to confirm your email with EveryPrint.',
      heading: 'Confirm your email address',
      body: p('Tap the button below to confirm <b>{{ .NewEmail }}</b> for your EveryPrint account. Your cart, files and any orders stay right where they are.') +
        button('Confirm my email', U) +
        small('Did not ask for this? You can safely ignore this email.') + linkFallback(U),
      why: 'You are getting this because this email was added to an EveryPrint account.',
    }),
  },
  invite: {
    label: 'Team invite', subject: 'You are invited to EveryPrint', when: 'When the team invites someone from Supabase.',
    html: shell({
      title: 'You are invited', preheader: 'Accept your invite to EveryPrint.',
      heading: "You're invited to EveryPrint",
      body: p('You have been invited to create an account on everyprint.ca. Tap the button below to accept and set your password.') +
        button('Accept invite', U) + linkFallback(U),
      why: 'You are getting this because the EveryPrint team invited you.',
    }),
  },
  reauthentication: {
    label: 'Verification code', subject: 'Your EveryPrint verification code', when: 'When someone needs to confirm a sensitive change.',
    html: shell({
      title: 'Your verification code', preheader: 'Your EveryPrint verification code.',
      heading: 'Your verification code',
      body: p('Enter this code to confirm the change to your EveryPrint account:') +
        `<p style="margin:6px 0 20px;font-family:${FONT};font-size:34px;font-weight:800;letter-spacing:6px;color:${C.ink}">{{ .Token }}</p>` +
        small('Did not ask for this? Someone may be trying to change your account. Reply to this email and we will help.'),
      why: 'You are getting this because a verification code was requested for your EveryPrint account.',
    }),
  },
};
