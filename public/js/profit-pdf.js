// Profit split: an EveryPrint branded one page PDF for one month, made in the browser.
// Loaded only when someone taps "Download PDF", so the admin stays fast. Uses pdf-lib (MIT) with Inter (OFL).
import { PDFDocument, rgb, fontkit } from '/js/vendor/pdf-kit.js';

const hex = (h) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const C = { ink: hex('#0B1220'), body: hex('#1F2633'), muted: hex('#5B6475'), line: hex('#E3E1DA'), ice: hex('#ECEFF6'), mist: hex('#F6F4EF'), blue: hex('#1446F5'), magenta: hex('#E6007E'), ok: hex('#0E7A4F'), white: rgb(1, 1, 1) };
const cad = (n) => (Number(n) || 0).toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });
const W = 612, H = 792, M = 40; // US Letter, 40pt margins

export async function profitPdf({ label, rows, t, prev, partners, settings, ordersShown = 'all' }) {
  const [kit, reg, semi, xb, logo] = await Promise.all([
    Promise.resolve(fontkit),
    fetch('/fonts/pdf/Inter-Regular.ttf').then((r) => r.arrayBuffer()),
    fetch('/fonts/pdf/Inter-SemiBold.ttf').then((r) => r.arrayBuffer()),
    fetch('/fonts/pdf/Inter-ExtraBold.ttf').then((r) => r.arrayBuffer()),
    fetch('/assets/ep-logo.png').then((r) => r.arrayBuffer()),
  ]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(kit);
  doc.setTitle(`EveryPrint profit report, ${label}`);
  doc.setAuthor('EveryPrint Inc.');
  doc.setCreator('EveryPrint admin');
  const F = { r: await doc.embedFont(reg, { subset: true }), s: await doc.embedFont(semi, { subset: true }), x: await doc.embedFont(xb, { subset: true }) };
  const img = await doc.embedPng(logo);
  const pg = doc.addPage([W, H]);

  // Helpers work from the top of the page down
  const Y = (y) => H - y;
  const width = (s, f, size) => f.widthOfTextAtSize(String(s), size);
  const fit = (s, f, size, max) => { s = String(s ?? ''); if (!max || width(s, f, size) <= max) return s; while (s.length > 1 && width(s + '…', f, size) > max) s = s.slice(0, -1); return s.trimEnd() + '…'; };
  const text = (s, x, y, { f = F.r, size = 9, color = C.body, align = 'left', max } = {}) => {
    const str = fit(s, f, size, max);
    const w = width(str, f, size);
    pg.drawText(str, { x: align === 'right' ? x - w : align === 'center' ? x - w / 2 : x, y: Y(y), size, font: f, color });
  };
  // y is the top edge (SVG paths draw downward from their origin)
  const box = (x, y, w, h, color, r = 8) => pg.drawSvgPath(`M${r},0 H${w - r} Q${w},0 ${w},${r} V${h - r} Q${w},${h} ${w - r},${h} H${r} Q0,${h} 0,${h - r} V${r} Q0,0 ${r},0 Z`, { x, y: Y(y), color });
  const rule = (y, color = C.line, x1 = M, x2 = W - M, thick = 0.75) => pg.drawLine({ start: { x: x1, y: Y(y) }, end: { x: x2, y: Y(y) }, thickness: thick, color });

  // Brand stripe and header
  pg.drawRectangle({ x: 0, y: Y(6), width: W * 0.72, height: 6, color: C.blue });
  pg.drawRectangle({ x: W * 0.72, y: Y(6), width: W * 0.28, height: 6, color: C.magenta });
  const lw = 150, lh = lw * img.height / img.width;
  pg.drawImage(img, { x: M, y: Y(34 + lh), width: lw, height: lh });
  text('PROFIT REPORT', W - M, 38, { f: F.s, size: 8, color: C.blue, align: 'right' });
  text(label, W - M, 62, { f: F.x, size: 22, color: C.ink, align: 'right' });
  text(`Prepared ${new Date().toLocaleDateString('en-CA', { month: 'long', day: 'numeric', year: 'numeric' })}`, W - M, 76, { size: 8, color: C.muted, align: 'right' });

  // Net profit band
  let y = 94;
  box(M, y, W - 2 * M, 72, C.ink, 10);
  text('Net profit', M + 18, y + 22, { f: F.s, size: 9, color: hex('#AEB6C7') });
  text(cad(t.net), M + 18, y + 54, { f: F.x, size: 28, color: C.white });
  const delta = prev && prev.net > 0 ? Math.round(((t.net - prev.net) / prev.net) * 100) : null;
  const facts = [[`${t.n}`, t.n === 1 ? 'order' : 'orders'], [`${t.margin}%`, 'margin on sales'], [delta == null ? 'New' : `${delta >= 0 ? '+' : ''}${delta}%`, 'vs last month']];
  facts.forEach(([v, l], i) => {
    const x = W - M - 18 - (2 - i) * 92;
    text(v, x, y + 38, { f: F.x, size: 15, color: C.white, align: 'right' });
    text(l, x, y + 52, { size: 7.5, color: hex('#AEB6C7'), align: 'right' });
  });

  // Six figures that make up the net profit
  y = 184;
  const cards = [['Sales', t.price, 'Before HST and shipping'], ['Print and other costs', t.cost, 'SinaLite, shipping, extras'], ['Gross profit', t.gross, 'Sales less costs'],
    ['Cashback given', t.cashback, 'Credit back to customers'], ['Rep commission', t.rep, 'Sales rep cuts'], ['Stripe fees', t.fee, 'Card and invoice fees']];
  const cw = (W - 2 * M - 2 * 10) / 3, ch = 50;
  cards.forEach(([l, v, s], i) => {
    const x = M + (i % 3) * (cw + 10), top = y + Math.floor(i / 3) * (ch + 8);
    box(x, top, cw, ch, C.ice, 8);
    text(l, x + 12, top + 16, { f: F.s, size: 8, color: C.muted, max: cw - 24 });
    text(cad(v), x + 12, top + 33, { f: F.x, size: 13.5, color: C.ink, max: cw - 24 });
    text(s, x + 12, top + 44, { size: 6.8, color: C.muted, max: cw - 24 });
  });

  // Who gets what
  y = 318;
  text('Who gets what', M, y, { f: F.x, size: 12.5, color: C.ink });
  text('Net profit split by partner. These are the amounts to invoice for the month.', M, y + 14, { size: 8, color: C.muted });
  y += 32;
  const hstPct = Number(settings.hst_pct ?? 13);
  const anyHst = partners.some((p) => p.charges_hst);
  const pc = { name: M + 10, pct: M + 300, amt: anyHst ? W - M - 110 : W - M - 10, hst: W - M - 10 };
  text('Partner', pc.name, y, { f: F.s, size: 7.5, color: C.muted });
  text('Share', pc.pct, y, { f: F.s, size: 7.5, color: C.muted, align: 'right' });
  text('Amount', pc.amt, y, { f: F.s, size: 7.5, color: C.muted, align: 'right' });
  if (anyHst) text(`With ${hstPct}% HST`, pc.hst, y, { f: F.s, size: 7.5, color: C.muted, align: 'right' });
  y += 6; rule(y);
  for (const p of partners) {
    const share = Math.round(t.net * Number(p.pct)) / 100;
    y += 18;
    text(p.name, pc.name, y, { f: F.s, size: 9.5, color: C.ink, max: 260 });
    text(`${+p.pct}%`, pc.pct, y, { size: 9.5, color: C.body, align: 'right' });
    text(cad(share), pc.amt, y, { f: F.x, size: 10, color: C.ink, align: 'right' });
    if (anyHst) text(p.charges_hst ? cad(Math.round(share * (100 + hstPct)) / 100) : 'No HST', pc.hst, y, { size: 9, color: p.charges_hst ? C.body : C.muted, align: 'right' });
    y += 7; rule(y);
  }

  // Orders
  y += 28;
  text(`Orders in ${label}`, M, y, { f: F.x, size: 12.5, color: C.ink });
  y += 18;
  const oc = { date: M + 6, ref: M + 54, cust: M + 136, price: M + 336, cost: M + 392, other: M + 470, net: W - M - 6 };
  [['Date', oc.date, 'left'], ['Order', oc.ref, 'left'], ['Customer', oc.cust, 'left'], ['Price', oc.price, 'right'], ['Cost', oc.cost, 'right'], ['Fees, cashback, rep', oc.other, 'right'], ['Net profit', oc.net, 'right']]
    .forEach(([l, x, a]) => text(l, x, y, { f: F.s, size: 7, color: C.muted, align: a }));
  y += 5; rule(y);
  const bottom = 718, rowH = 15;
  const room = Math.max(0, Math.floor((bottom - y - 22) / rowH));
  const list = rows.length > room ? rows.slice(0, room - 1) : rows;
  if (!rows.length) { y += 18; text('No orders this month.', oc.date, y, { size: 9, color: C.muted }); }
  list.forEach((r, i) => {
    y += rowH;
    if (i % 2 === 1) pg.drawRectangle({ x: M, y: Y(y + 4.5), width: W - 2 * M, height: rowH, color: C.mist });
    const d = new Date(r.day).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
    text(d, oc.date, y, { size: 8, color: C.muted });
    text(r.ref, oc.ref, y, { f: F.s, size: 8, color: C.ink, max: 78 });
    text(r.company ? `${r.customer}, ${r.company}` : r.customer, oc.cust, y, { size: 8, color: C.body, max: 148 });
    text(cad(r.price), oc.price, y, { size: 8, align: 'right' });
    text(cad(r.cost), oc.cost, y, { size: 8, color: C.muted, align: 'right' });
    const other = Math.round(((r.cashback || 0) + (r.rep || 0) + (r.fee || 0)) * 100) / 100;
    text(other ? cad(other) : '', oc.other, y, { size: 8, color: C.muted, align: 'right' });
    text(cad(r.net), oc.net, y, { f: F.s, size: 8, color: C.ok, align: 'right' });
  });
  if (list.length < rows.length) { y += rowH; text(`Plus ${rows.length - list.length} more order${rows.length - list.length === 1 ? '' : 's'}. "Export month" in the admin has every order.`, oc.date, y, { size: 8, color: C.muted }); }
  if (rows.length) {
    y += 8; rule(y, C.ink, M, W - M, 1);
    y += 13;
    text('Total', oc.date, y, { f: F.x, size: 8.5, color: C.ink });
    text(cad(t.price), oc.price, y, { f: F.s, size: 8.5, color: C.ink, align: 'right' });
    text(cad(t.cost), oc.cost, y, { f: F.s, size: 8.5, color: C.ink, align: 'right' });
    text(cad(Math.round((t.cashback + t.rep + t.fee) * 100) / 100), oc.other, y, { f: F.s, size: 8.5, color: C.ink, align: 'right' });
    text(cad(t.net), oc.net, y, { f: F.x, size: 8.5, color: C.ok, align: 'right' });
  }

  // Footer
  rule(748);
  text('EveryPrint Inc.  ·  42 Carden Street, Guelph, ON N1H 3A2  ·  everyprint.ca', M, 762, { size: 7.5, color: C.muted });
  text('Confidential, for the EveryPrint partners', W - M, 762, { f: F.s, size: 7.5, color: C.muted, align: 'right' });
  text(`All amounts in CAD. Sales are before HST and shipping.${settings.hst_number ? `  HST ${settings.hst_number}` : ''}`, M, 774, { size: 7, color: C.muted });

  const bytes = await doc.save();
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `EveryPrint profit ${label}.pdf`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  return bytes;
}
