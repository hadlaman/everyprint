// Admin only: Stripe invoices for manual orders. Stripe hosts the invoice and the payment page;
// the email goes out from orders@everyprint.ca. When it is paid, the Stripe webhook marks the order paid.
import { admin, requireAdmin, json, preflight, stripe, notify, money, CONTACT_EMAIL, SITE_URL } from './lib.ts';
import { invoiceEmail } from './emails.ts';

// deno-lint-ignore no-explicit-any
const err = (st: any, fallback: string) => st?.data?.error?.message || fallback;

async function customerFor(r: Record<string, unknown>) {
  const email = String(r.email || '').toLowerCase();
  const found = await stripe(`/customers?email=${encodeURIComponent(email)}&limit=1`, undefined, 'GET');
  if (found.ok && found.data?.data?.[0]) return found.data.data[0].id as string;
  const made = await stripe('/customers', {
    email, name: r.customer_name, phone: r.phone || undefined,
    description: r.company || undefined, metadata: { source: 'everyprint-admin' },
    preferred_locales: { 0: 'en-CA' },
  });
  if (!made.ok) throw new Error(err(made, 'Stripe could not create the customer.'));
  return made.data.id as string;
}

async function hstRate(pct: number) {
  const list = await stripe('/tax_rates?active=true&limit=100', undefined, 'GET');
  // deno-lint-ignore no-explicit-any
  const hit = (list.data?.data || []).find((t: any) => t.display_name === 'HST' && Number(t.percentage) === pct && !t.inclusive);
  if (hit) return hit.id as string;
  const made = await stripe('/tax_rates', { display_name: 'HST', percentage: pct, inclusive: 'false', country: 'CA', state: 'ON', jurisdiction: 'Ontario', tax_type: 'hst', description: `HST ${pct}% (Ontario)` });
  if (!made.ok) throw new Error(err(made, 'Stripe could not create the HST rate.'));
  return made.data.id as string;
}

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  const db = admin();
  let me: { email?: string } = {};
  try { ({ user: me } = await requireAdmin(req, db)); } catch (r) { return r as Response; }
  const b = await req.json().catch(() => ({}));

  // Test copy: emails the admin the invoice email and a preview of the invoice. Nothing is made in Stripe.
  if (b.action === 'test') {
    if (!me?.email) return json({ error: 'Your admin account has no email address.' }, 400);
    const o = b.order || {};
    const { data: s } = await db.from('settings').select('hst_pct, hst_number, invoice_days_due').eq('id', 1).single();
    const price = money(Number(o.client_price) || 0);
    if (!(price > 0)) return json({ error: 'Add a client price first.' }, 400);
    const pct = Number(o.hst_pct ?? s?.hst_pct ?? 13);
    const hst = money(price * pct / 100), total = money(price + hst);
    const days = Math.max(0, Math.min(90, Number(b.days ?? s?.invoice_days_due ?? 7)));
    const today = new Date(); const due = new Date(today.getTime() + days * 864e5).toISOString().slice(0, 10);
    const row = { ref: String(o.ref || 'M-PREVIEW').slice(0, 40), customer_name: String(o.customer_name || 'Customer').slice(0, 120), company: String(o.company || '').slice(0, 120), email: String(o.email || '').slice(0, 200), description: String(o.description || 'Printing').slice(0, 300), quantity: Number(o.quantity) || null, client_price: price, hst_pct: pct, hst, client_total: total };
    const data = { n: 'TEST', ref: row.ref, name: row.customer_name, co: row.company, email: row.email, what: row.description, qty: row.quantity, price, pct, hst, total, issued: today.toISOString().slice(0, 10), due: days ? due : null, hstNo: s?.hst_number || '' };
    const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const url = `${SITE_URL}/invoice-preview/#${b64}`;
    const mail = invoiceEmail(row, { url, number: 'TEST', due: days ? due : null }, false, true);
    const sent = await notify(mail.subject, mail.html, me.email, { replyTo: CONTACT_EMAIL });
    return sent ? json({ ok: true, to: me.email, url }) : json({ error: 'The test email could not be sent.' }, 502);
  }

  if (!b.id || !['create', 'resend', 'void', 'paid-offline'].includes(b.action)) return json({ error: 'Bad request' }, 400);
  if (!Deno.env.get('STRIPE_SECRET_KEY')) return json({ error: 'Stripe is not connected yet. Add the EveryPrint secret key in Supabase as STRIPE_SECRET_KEY.' }, 400);

  const { data: r } = await db.from('manual_orders').select('*').eq('id', b.id).single();
  if (!r) return json({ error: 'Order not found.' }, 404);
  const { data: s } = await db.from('settings').select('hst_pct, hst_number, invoice_days_due').eq('id', 1).single();

  try {
    if (b.action === 'create') {
      if (r.invoice_status === 'open' || r.invoice_status === 'paid') return json({ error: 'This order already has an invoice.' }, 409);
      if (!r.email) return json({ error: 'Add the customer email to the order first.' }, 400);
      if (!(Number(r.client_price) > 0)) return json({ error: 'The order needs a client price first.' }, 400);
      const days = Math.max(0, Math.min(90, Number(b.days ?? s?.invoice_days_due ?? 7)));
      const customer = await customerFor(r);
      const pct = Number(r.hst_pct ?? s?.hst_pct ?? 13);
      const taxRate = pct > 0 ? await hstRate(pct) : null;
      const footer = `EveryPrint Inc. · 42 Carden Street, Guelph ON N1H 3A2 · hello@everyprint.ca · (548) 325-8998${s?.hst_number ? ` · HST ${s.hst_number}` : ''}`;
      const inv = await stripe('/invoices', {
        customer, currency: 'cad', collection_method: 'send_invoice', days_until_due: days, auto_advance: 'false',
        pending_invoice_items_behavior: 'exclude',
        description: `Thanks for your order! Order ${r.ref}.`,
        footer, metadata: { manual_order_id: r.id, order_ref: r.ref },
        custom_fields: { 0: { name: 'Order', value: String(r.ref).slice(0, 30) } },
        ...(taxRate ? { default_tax_rates: { 0: taxRate } } : {}),
      }, 'POST', `ep-inv-${r.id}-${r.updated_at}`);
      if (!inv.ok) throw new Error(err(inv, 'Stripe could not create the invoice.'));
      const desc = [r.description || 'Printing', r.quantity ? `(${Number(r.quantity).toLocaleString('en-CA')})` : ''].filter(Boolean).join(' ');
      const item = await stripe('/invoiceitems', { customer, invoice: inv.data.id, currency: 'cad', amount: Math.round(Number(r.client_price) * 100), description: desc.slice(0, 500) }, 'POST', `ep-ii-${r.id}-${r.updated_at}`);
      if (!item.ok) throw new Error(err(item, 'Stripe could not add the line to the invoice.'));
      const fin = await stripe(`/invoices/${inv.data.id}/finalize`, { auto_advance: 'false' });
      if (!fin.ok) throw new Error(err(fin, 'Stripe could not finalize the invoice.'));
      const f = fin.data;
      const due = f.due_date ? new Date(f.due_date * 1000).toISOString().slice(0, 10) : null;
      const patch = { pay_method: 'card', stripe_invoice_id: f.id, invoice_number: f.number, invoice_url: f.hosted_invoice_url, invoice_pdf: f.invoice_pdf, invoice_status: 'open', invoice_amount: money(f.total / 100), invoice_due: due };
      await db.from('manual_orders').update(patch).eq('id', r.id);
      const mail = invoiceEmail({ ...r, client_total: f.total / 100 }, { url: f.hosted_invoice_url, pdf: f.invoice_pdf, number: f.number, due });
      const sent = await notify(mail.subject, mail.html, r.email, { replyTo: CONTACT_EMAIL });
      if (sent) await db.from('manual_orders').update({ invoice_sent_at: new Date().toISOString() }).eq('id', r.id);
      return json({ ok: true, sent, ...patch });
    }

    if (!r.stripe_invoice_id) return json({ error: 'This order has no invoice yet.' }, 400);

    if (b.action === 'resend') {
      if (r.invoice_status !== 'open') return json({ error: 'Only an open invoice can be sent again.' }, 400);
      if (!r.email) return json({ error: 'This order has no email address.' }, 400);
      const mail = invoiceEmail({ ...r, client_total: r.invoice_amount ?? r.client_total }, { url: r.invoice_url, pdf: r.invoice_pdf, number: r.invoice_number, due: r.invoice_due }, true);
      const sent = await notify(mail.subject, mail.html, r.email, { replyTo: CONTACT_EMAIL });
      if (sent) await db.from('manual_orders').update({ invoice_sent_at: new Date().toISOString() }).eq('id', r.id);
      return json({ ok: sent });
    }

    if (b.action === 'void') {
      if (r.invoice_status !== 'open') return json({ error: 'Only an open invoice can be cancelled.' }, 400);
      const v = await stripe(`/invoices/${r.stripe_invoice_id}/void`, {});
      if (!v.ok) throw new Error(err(v, 'Stripe could not cancel the invoice.'));
      await db.from('manual_orders').update({ invoice_status: 'void' }).eq('id', r.id);
      return json({ ok: true });
    }

    // paid-offline: e-Transfer, cheque or cash. Stripe marks the invoice paid without charging a card.
    if (r.invoice_status !== 'open') return json({ error: 'Only an open invoice can be marked paid.' }, 400);
    const pd = await stripe(`/invoices/${r.stripe_invoice_id}/pay`, { paid_out_of_band: 'true' });
    if (!pd.ok) throw new Error(err(pd, 'Stripe could not mark the invoice paid.'));
    const via = String(b.via || 'Other').slice(0, 40);
    await db.from('manual_orders').update({ invoice_status: 'paid', paid_at: new Date().toISOString(), paid_via: via, pay_method: 'offline' }).eq('id', r.id);
    return json({ ok: true });
  } catch (e) {
    return json({ error: (e as Error).message }, 502);
  }
};
