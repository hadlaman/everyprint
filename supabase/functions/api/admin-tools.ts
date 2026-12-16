// Admin only helpers for the backend: setup status, email previews and tests,
// resending customer emails, and copying the email designs into Resend as templates.
import { admin, requireAdmin, json, preflight, notify, sendOrderEmail, NOTIFY_FROM, HELLO_FROM, CONTACT_EMAIL } from './lib.ts';
import { CATALOG, AUTH_EMAILS, welcomeEmail } from './emails.ts';

const RESEND = 'https://api.resend.com';

// Sending uses RESEND_API_KEY (sending access, everyprint.ca only). Reading domains and managing
// templates needs a Full access key, kept separately as RESEND_ADMIN_KEY so the sending key stays narrow.
async function resend(path: string, method = 'GET', body?: unknown) {
  const key = Deno.env.get('RESEND_ADMIN_KEY') || Deno.env.get('RESEND_API_KEY');
  if (!key) throw new Error('No Resend key is set');
  const res = await fetch(RESEND + path, { method, headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  const db = admin();
  let me;
  try { me = await requireAdmin(req, db); } catch (r) { return r as Response; }
  // deno-lint-ignore no-explicit-any
  const b: any = await req.json().catch(() => ({}));

  switch (b.action) {
    case 'status': {
      let domain: { name: string; status: string } | null = null;
      try {
        const r = await resend('/domains');
        // deno-lint-ignore no-explicit-any
        const d = (r.data?.data || []).find((x: any) => x.name === 'everyprint.ca');
        if (d) domain = { name: d.name, status: d.status };
        else if (!r.ok) domain = { name: 'everyprint.ca', status: 'unchecked' }; // sending only key cannot list domains
      } catch { /* no key */ }
      return json({
        stripe: !!Deno.env.get('STRIPE_SECRET_KEY'),
        stripe_live: (Deno.env.get('STRIPE_SECRET_KEY') || '').startsWith('sk_live'),
        stripe_webhook: !!Deno.env.get('STRIPE_WEBHOOK_SECRET'),
        resend: !!Deno.env.get('RESEND_API_KEY'),
        resend_admin: !!Deno.env.get('RESEND_ADMIN_KEY'),
        resend_domain: domain,
        anthropic: !!Deno.env.get('ANTHROPIC_API_KEY'),
        from_orders: NOTIFY_FROM, from_hello: HELLO_FROM, reply_to: CONTACT_EMAIL,
      });
    }

    case 'catalog':
      return json({
        store: Object.entries(CATALOG).map(([key, t]) => ({ key, label: t.label, group: t.group, when: t.when, subject: t.render().subject })),
        auth: Object.entries(AUTH_EMAILS).map(([key, t]) => ({ key, label: t.label, when: t.when, subject: t.subject })),
      });

    case 'preview': {
      if (CATALOG[b.key]) return json(CATALOG[b.key].render());
      if (AUTH_EMAILS[b.key]) {
        const t = AUTH_EMAILS[b.key];
        return json({ subject: t.subject, html: t.html.replaceAll('{{ .ConfirmationURL }}', 'https://everyprint.ca/account/').replaceAll('{{ .NewEmail }}', 'jordan@example.com').replaceAll('{{ .Token }}', '482913') });
      }
      return json({ error: 'Unknown email' }, 400);
    }

    case 'test': {
      const to = me.user.email;
      let mail;
      if (CATALOG[b.key]) mail = CATALOG[b.key].render();
      else if (AUTH_EMAILS[b.key]) { const t = AUTH_EMAILS[b.key]; mail = { subject: t.subject, html: t.html.replaceAll('{{ .ConfirmationURL }}', 'https://everyprint.ca/account/').replaceAll('{{ .NewEmail }}', to || '').replaceAll('{{ .Token }}', '482913') }; }
      else return json({ error: 'Unknown email' }, 400);
      const ok = await notify('[Test] ' + mail.subject, mail.html, to, { from: b.key.startsWith('order') ? NOTIFY_FROM : HELLO_FROM, replyTo: CONTACT_EMAIL });
      return ok ? json({ ok: true, to }) : json({ error: 'The test email could not be sent. Check that everyprint.ca is verified in Resend.' }, 502);
    }

    case 'resend-order': {
      if (!b.order_id || !['received', 'production', 'shipped', 'cancelled'].includes(b.event)) return json({ error: 'Bad request' }, 400);
      return json({ ok: await sendOrderEmail(db, b.order_id, b.event) });
    }

    case 'welcome': {
      const { data: p } = await db.from('profiles').select('id, email, full_name').eq('id', b.profile_id).maybeSingle();
      if (!p?.email) return json({ error: 'That customer has no email.' }, 400);
      const { data: s } = await db.from('settings').select('cashback_pct').eq('id', 1).single();
      const mail = welcomeEmail({ name: p.full_name, credit: Number(s?.cashback_pct ?? 2) });
      const ok = await notify(mail.subject, mail.html, p.email, { from: HELLO_FROM, replyTo: CONTACT_EMAIL });
      if (ok) await db.from('profiles').update({ welcomed_at: new Date().toISOString() }).eq('id', p.id);
      return ok ? json({ ok: true }) : json({ error: 'The email could not be sent.' }, 502);
    }

    case 'sync-templates': {
      // Copies every design into Resend (Templates), so the team can see them there and use them in Broadcasts.
      const all = [
        ...Object.entries(CATALOG).map(([k, t]) => ({ alias: `everyprint-${k.replace(/_/g, '-')}`, name: `EveryPrint: ${t.label}`, ...t.render(), from: k.startsWith('order') ? NOTIFY_FROM : HELLO_FROM })),
        ...Object.entries(AUTH_EMAILS).map(([k, t]) => ({ alias: `everyprint-account-${k.replace(/_/g, '-')}`, name: `EveryPrint account: ${t.label}`, subject: t.subject, html: t.html, from: HELLO_FROM })),
      ];
      const probe = await resend('/templates?limit=1');
      if (probe.status === 401 || probe.status === 403) return json({ error: 'Copying designs into Resend needs a Full access Resend key saved in Supabase as RESEND_ADMIN_KEY. Sending emails works without it.' }, 400);
      const results = [];
      for (const t of all) {
        try {
          const body = { name: t.name, alias: t.alias, subject: t.subject, html: t.html, from: t.from, reply_to: CONTACT_EMAIL };
          const found = await resend(`/templates/${t.alias}`);
          const r = found.ok ? await resend(`/templates/${found.data.id}`, 'PATCH', body) : await resend('/templates', 'POST', body);
          if (!r.ok) { results.push({ name: t.name, ok: false, error: r.data?.message || r.status }); continue; }
          const id = r.data.id || found.data?.id;
          const pub = await resend(`/templates/${id}/publish`, 'POST');
          results.push({ name: t.name, ok: pub.ok, error: pub.ok ? null : pub.data?.message || pub.status });
        } catch (e) { results.push({ name: t.name, ok: false, error: (e as Error).message }); }
      }
      return json({ ok: results.every((r) => r.ok), results });
    }
  }
  return json({ error: 'Unknown action' }, 400);
};
