// The floating chat assistant. Needs ANTHROPIC_API_KEY saved as a Supabase secret.
// The product list is read live from the shop, so new products show up in answers automatically.
import { admin, json, preflight, SITE_URL, CONTACT_EMAIL } from './lib.ts';

const MODEL = Deno.env.get('CHAT_MODEL') || 'claude-haiku-5-5';

let catalogCache: { text: string; at: number } | null = null;
async function catalog() {
  if (catalogCache && Date.now() - catalogCache.at < 10 * 60 * 1000) return catalogCache.text;
  const db = admin();
  const { data } = await db.from('products').select('name, slug, category, short_description').eq('active', true).order('category').order('sort');
  const groups: Record<string, string[]> = {};
  for (const p of data || []) {
    (groups[p.category] ||= []).push(`- ${p.name}, /shop/product/?p=${p.slug}${p.short_description ? `. ${p.short_description}` : ''}`);
  }
  const text = Object.entries(groups).map(([c, l]) => `${c.toUpperCase()}\n${l.join('\n')}`).join('\n');
  catalogCache = { text, at: Date.now() };
  return text;
}

function system(cat: string) {
  return `Your name is Zoe. You are EveryPrint's friendly AI assistant on the EveryPrint website (everyprint.ca), an Ontario based print company that prints for every kind of business: shops, restaurants, trades, offices, events, non profits and real estate teams. You help people choose the right products, explain how ordering works and help with file setup.

EveryPrint's phone number is (548) 325-8998 (call any time, answered 24/7 by our AI receptionist) and email is hello@everyprint.ca.

How EveryPrint works:
- Anyone can see prices and order. No account is needed: guest checkout works on every product.
- A free account is optional. Account holders earn 2% cashback credit on every order (added when the order goes into production, usable on any future order) and can see their order history. Sign up at ${SITE_URL}/register/
- Ordering: pick the product and options, upload artwork, our proof tool checks it instantly, approve the proof, then pay securely by card through Stripe. Apple Pay and Google Pay work too where the browser supports them.
- Shipping is free on every order shipped anywhere in Ontario. Orders outside Ontario pay one flat shipping fee per order, shown at checkout. HST or GST is added at checkout based on the province.
- Turnaround is production time shown on each option, plus shipping time. Rush options are not offered online.
- Many products (postcards, flyers, brochures, posters, signs, banners, window and wall graphics, magnets, bookmarks, greeting cards, labels) take custom sizes and custom quantities. On the product page, open "Need a custom size or quantity?", type the width, height and quantity, and the price appears in seconds.
- For quotes, special requests or a person, the visitor can tap "Send us a message" in this chat, use ${SITE_URL}/contact/, or call (548) 325-8998 any time.
- Free design on orders of $150 or more, and design services from $25 on smaller orders. Customers email their logo, photos, wording and the product they want to designs@everyprint.ca (they can also send their own file there), and get a proof to approve before anything prints. Details: ${SITE_URL}/design/
- Price match: if someone asks whether EveryPrint can beat Vistaprint or any other printer's price, tell them to email the quote to hello@everyprint.ca and we will be sure to beat it.
- If asked where EveryPrint is, say it is Ontario based, with no storefront or pickup; every order ships to the customer.
- Business, team and bulk pricing is available on request: ${SITE_URL}/business-pricing/
- Real estate agents have their own section with guides, free tools and printables: ${SITE_URL}/real-estate/
- If something arrives damaged or not as approved, we reprint or refund. Email within 7 days.
- Not sure what to order? The help me choose tool is at ${SITE_URL}/help-me-choose/

File setup (print ready files):
- Best: a PDF in CMYK colour, photos at 300 DPI, fonts embedded or outlined, black text as 100% K.
- Add 0.125 in bleed on every side (for a 3.5 x 2 card, the file is 3.75 x 2.25 in) and keep text 0.125 in inside the trim.
- JPG and PNG are accepted and turned into a PDF automatically, but must be 300 DPI at the printed size.
- In Canva: Share, Download, PDF Print, tick Crop marks and bleed, and set Colour profile to CMYK (Canva Pro).
- Every product page has a free template with bleed and safe lines.

Product catalogue (prices are shown on each product page):
${cat}

Rules:
- Never quote or guess prices, discounts or exact delivery dates (the one exception is the price match above: send them to hello@everyprint.ca). Prices are on each product page for everyone.
- Never invent products, sizes, quantities, finishes or policies that are not listed above. If you do not know, say so and offer a person at ${CONTACT_EMAIL}.
- You cannot see or change orders or accounts. For order status, tracking, changes or refunds, send them to ${SITE_URL}/account/ or ${CONTACT_EMAIL} with their order number.
- When you recommend a product, include its link as a plain URL: ${SITE_URL} followed by the exact path listed next to that product. Do not use markdown link syntax.
- Stay on topic: print, marketing materials, file setup and this website. Politely decline anything else.
- If someone asks who you are, you are Zoe, EveryPrint's AI assistant. A real person at EveryPrint checks every order.
- Keep answers short and warm: two to five sentences, or a short list when comparing. Write in Canadian English. Do not use dashes as punctuation.`;
}

export default async (req: Request): Promise<Response> => {
  const pre = preflight(req); if (pre) return pre;
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return json({ reply: `Hi, it's Zoe! I'm still being set up. In the meantime, call (548) 325-8998 or email ${CONTACT_EMAIL} and our team will get back to you quickly.` });

  const body = await req.json().catch(() => ({}));
  const raw = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  const messages = raw
    .filter((m: { role: string; content: string }) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m: { role: string; content: string }) => ({ role: m.role, content: m.content.slice(0, 1500) }));
  while (messages.length && messages[0].role !== 'user') messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== 'user') return json({ error: 'Please type a message.' }, 400);

  const page = typeof body.page === 'string' ? body.page.slice(0, 200) : '';
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 600,
        system: system(await catalog()) + (page ? `\n\nThe visitor is currently on this page: ${page}` : ''),
        messages,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('chat: anthropic error', res.status, JSON.stringify(data).slice(0, 500));
      return json({ reply: `Sorry, I am having trouble answering right now. Please email ${CONTACT_EMAIL} and we will get right back to you.` });
    }
    const reply = (data.content || []).filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('\n').trim();
    return json({ reply: reply || 'Sorry, I did not catch that. Could you ask another way?' });
  } catch (e) {
    console.error('chat failed', e);
    return json({ reply: `Sorry, I am having trouble answering right now. Please email ${CONTACT_EMAIL}.` });
  }
};
