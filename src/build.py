"""Builds the static site into /public. Run: python3 src/build.py"""
import os, re, json, html, subprocess, textwrap, datetime, markdown
from layout import page, esc, BASE, NAME, EMAIL, CATS, TOOLS, FREEBIES, faq_html, faq_schema, cta_band, head_block, crumbs_html, TODAY, PHONE, PHONE_TEL, ph, design_offer, DESIGN_EMAIL
from site_data import INDUSTRIES, CITIES, CONSUMER, WIZARD_GOALS
from content_blog_general import GENERAL
from content_cats import CAT_CONTENT
from content_blog import POSTS
from content_tools import TOOL_PAGES
from content_freebies import FREEBIE_PAGES

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public')
SRC = os.path.dirname(__file__)
SITEMAP = []

def write(path, content, sitemap=True, priority='0.6'):
    rel = path.strip('/')
    out = os.path.join(ROOT, rel, 'index.html') if not rel.endswith('.html') else os.path.join(ROOT, rel)
    if rel == '': out = os.path.join(ROOT, 'index.html')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w').write(content)
    if sitemap: SITEMAP.append((path, priority))

ART = {c[0]: c[4] for c in CATS}
PHOTOS = os.path.join(ROOT, 'assets', 'photos')
# Photo slots: key -> (SEO file name without extension, alt text)
PHOTO = {
    'hero': ('everyprint-print-order-delivery-box', 'An EveryPrint order unboxed: business cards, flyers and printed pieces packed in a shipping box'),
    'cat-business-cards': ('everyprint-real-estate-business-cards', 'Thick navy business cards fanned out on a marble desk with a pen and keys'),
    'cat-flyers-brochures': ('everyprint-listing-feature-sheets-brochures', 'Printed flyers and a folded brochure on a kitchen island'),
    'cat-banners-displays': ('everyprint-open-house-retractable-banner', 'Retractable pull up banner standing in a bright entryway'),
    'cat-magnets-calendars': ('everyprint-real-estate-calendar-magnet', 'Branded calendar magnet on a stainless steel fridge'),
    'cat-stationery': ('everyprint-brokerage-team-print-order', 'Branded boxes and bundled business cards on an office desk'),
    'home-team': ('everyprint-brokerage-team-print-order', 'A team print order: branded boxes and bundled business cards on an office desk'),
    're-hero': ('everyprint-real-estate-sign-business-cards-postcards', 'Real estate lawn sign in front of a modern Canadian home, with business cards and a postcard'),
    're-postcards': ('everyprint-just-listed-postcards-mailbox', 'Just Listed postcards with a home photo in a modern mailbox'),
    're-signs': ('everyprint-real-estate-lawn-sign-rider', 'Coroplast lawn sign with a rider on a front lawn in autumn'),
    're-doorhangers': ('everyprint-open-house-door-hanger', 'Open house door hanger on the handle of a navy front door'),
}
def pic(key, fallback, alt=''):
    # Use the real photo when it exists, otherwise the drawn illustration
    if key in PHOTO and os.path.exists(os.path.join(PHOTOS, PHOTO[key][0] + '.webp')):
        return f'/assets/photos/{PHOTO[key][0]}.webp', PHOTO[key][1]
    return fallback, alt
POSTS.extend(GENERAL)
POSTS.sort(key=lambda p: p['date'], reverse=True)
CAT_BY = {c[0]: c for c in CATS}
PP = os.path.join(ROOT, 'assets', 'photos', 'products')
def pjpg(name): return os.path.join(PP, f'everyprint-{name}.jpg')
POST_BY = {p['slug']: p for p in POSTS}
for p in POSTS:
    words = len(re.sub(r'<[^>]+>', ' ', p['body']).split())
    p['mins'] = max(3, round(words / 230))
    p['nice_date'] = datetime.date.fromisoformat(p['date']).strftime('%B %-d, %Y')

# ---------- Images: blog covers and share images ----------
def cover_svg(art, seed):
    tones = [('#ECEFF6', '#C9D7F2'), ('#E4E7EE', '#B9CBEE'), ('#EEF2FA', '#D2DDF3')]
    a, b = tones[seed % 3]
    inner = open(os.path.join(ROOT, 'assets', 'art', f'{art}.svg')).read()
    inner = re.sub(r'^<svg[^>]*>', '', inner).replace('</svg>', '')
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient></defs>
<rect width="800" height="450" fill="url(#bg)"/><path d="M560 0 H800 V450 H480 Z" fill="#1446F5" opacity=".1"/><svg x="160" y="30" width="480" height="390" viewBox="0 0 400 300">{inner}</svg></svg>'''

def og_png(name, title, art, kicker, photo=None):
    lines = textwrap.wrap(title, 26)[:4]
    size = 60 if len(lines) <= 3 else 52
    tspans = ''.join(f'<tspan x="72" dy="{0 if i == 0 else size * 1.12}">{esc(l)}</tspan>' for i, l in enumerate(lines))
    inner = open(os.path.join(ROOT, 'assets', 'art', f'{art}.svg')).read() if art else ''
    inner = re.sub(r'^<svg[^>]*>', '', inner).replace('</svg>', '')
    logo = open(os.path.join(ROOT, 'assets', 'ep-logo-horizontal-reversed.svg')).read()
    lvb = re.search(r'viewBox="([^"]+)"', logo).group(1)
    logo = re.sub(r'^<svg[^>]*>', '', logo).replace('</svg>', '')
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#0B1220"/><rect x="0" y="606" width="1200" height="24" fill="#1446F5"/><rect x="0" y="606" width="120" height="24" fill="#E6007E"/>
<svg x="68" y="56" width="320" height="64" viewBox="{lvb}">{logo}</svg>
<text x="72" y="214" font-family="Inter Tight" font-weight="700" font-size="26" fill="#8FA8FF">{esc(kicker)}</text>
<text x="72" y="290" font-family="Inter Tight" font-weight="800" font-size="{size}" fill="#FFFFFF">{tspans}</text>
{f'<clipPath id="pc"><rect x="660" y="120" width="480" height="360" rx="8"/></clipPath><image href="{photo}" x="660" y="120" width="480" height="360" preserveAspectRatio="xMidYMid slice" clip-path="url(#pc)"/>' if photo else (f'<svg x="700" y="150" width="460" height="345" viewBox="0 0 400 300">{inner}</svg>' if inner else '')}
<text x="72" y="572" font-family="Inter Tight" font-weight="500" font-size="26" fill="#C9CFDB">everyprint.ca</text></svg>'''
    os.makedirs(os.path.join(ROOT, 'assets', 'og'), exist_ok=True)
    src = f'/tmp/og-{name}.svg'
    open(src, 'w').write(svg)
    subprocess.run(['rsvg-convert', '-w', '1200', '-h', '630', src, '-o', os.path.join(ROOT, 'assets', 'og', f'{name}.png')], check=True)
    return f'/assets/og/{name}.png'

os.makedirs(os.path.join(ROOT, 'assets', 'covers'), exist_ok=True)
for i, p in enumerate(POSTS):
    open(os.path.join(ROOT, 'assets', 'covers', f"{p['slug']}.svg"), 'w').write(cover_svg(p['art'], i))
    p['og'] = og_png('post-' + p['slug'], p['title'].split(':')[0], p['art'], p['cat'])
for c in CATS:
    og_png('cat-' + c[0], c[2], None, 'Print for every business', pjpg(c[4]))
og_png('og-default', 'Print for every business', None, 'Prices online, free shipping in Ontario', pjpg('business-card-matte-lamination-plus-spot-uv'))
og_png('industries', 'Print for your industry', None, 'Shop by industry', pjpg('pull-up-banner-premium'))
og_png('local', 'Printing across Ontario', None, 'Free shipping anywhere in Ontario', pjpg('coroplast-rev'))
og_png('personal', 'Print for you and your family', None, 'Invitations, cards and more', pjpg('bookmarks-specialty'))
og_png('help-me-choose', 'Not sure what to print?', None, 'Help me choose', pjpg('brochure-glosstext2'))
og_png('real-estate', 'Real estate print, made easy', 'signs', 'For agents, teams and brokerages', os.path.join(PHOTOS, PHOTO['hero'][0] + '.jpg'))
og_png('tools', 'Free calculators for Canadian agents', 'brokerage', 'Free tools')
og_png('freebies', 'Free printables for real estate agents', 'feature-sheets', 'Freebies')
# Logo, favicon and app icon files are made by src/brand/overprint.py

def post_card(p, h='h3'):
    return f'''<a class="post-card" href="/blog/{p['slug']}/" data-slug="{p['slug']}" data-cat="{esc(p['cat'])}" data-text="{esc((p['title'] + ' ' + p['desc'] + ' ' + p['cat']).lower())}">
<div class="cover"><img src="/assets/covers/{p['slug']}.svg" alt="" width="800" height="450" loading="lazy"></div>
<div class="meta"><span class="tag">{esc(p['cat'])}</span> · {p['mins']} min read</div>
<{h}>{esc(p['title'])}</{h}><p>{esc(p['desc'])}</p><p class="snip hidden"></p></a>'''

def cat_card(c, h='h3'):
    s, m, pname, short, art, shop = c
    return f'''<a class="cat-card" href="/print/{s}/"><div class="art"><img src="{ph(art)}" alt="{esc(pname)} printed by EveryPrint" width="400" height="300" loading="lazy"></div>
<div class="body"><{h}>{esc(m.capitalize() if m[0].islower() else m)}</{h}><p>{esc(short)}</p><span class="textlink">Explore {esc(m.lower())}</span></div></a>'''

CHECK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'

# ---------- Home ----------
HOME_FAQ = [
    ('Who can order from EveryPrint?', 'Anyone. Businesses, non profits, teams, event organisers and real estate agents all order from us. Prices are on every product, and you can check out as a guest without making an account.'),
    ('Do I need an account?', 'No. Guest checkout works on every order. A free account is optional and gives you 2% back as credit on every order, your order history and faster checkout. See <a href="/cashback/">how the 2% back works</a>.'),
    ('What if my file isn\'t print ready?', 'Our proof tool checks size, bleed, resolution and the safe zone the moment you upload, and shows you exactly where your piece will be trimmed. Our team reviews every order again before it goes to press.'),
    ('Can you design it for me?', f'Yes. Design is free on orders of $150 or more, and design services start at just $25 on smaller orders. Email your logo, photos and ideas to <a href="mailto:{DESIGN_EMAIL}">{DESIGN_EMAIL}</a> and we send you a proof to approve. See <a href="/design/">how design works</a>.'),
    ('Do you offer business or bulk pricing?', 'Yes. For teams, franchises and regular large orders we set up business pricing on one account. See <a href="/business-pricing/">business pricing</a>.'),
    ('Is shipping really free?', 'Yes, anywhere in Ontario, on every order with no minimum. Outside Ontario we charge one flat shipping fee per order, shown at checkout before you pay.'),
    ('How do I pay?', 'By credit or debit card, Apple Pay or Google Pay, through Stripe\'s secure checkout. We never see your card number.'),
    ('Where do you ship?', 'Everywhere in Canada. Shipping is free anywhere in Ontario, and one flat fee per order applies outside Ontario.'),
    ('How do I reach you?', f'Call <a href="tel:{PHONE_TEL}">{PHONE}</a> any time, day or night. Our AI receptionist answers 24/7 and passes your request to our team. You can also <a href="/contact/">send us a message</a> and our team replies within one business day.'),
]
home = f'''
<section class="vhero" aria-labelledby="hero-h">
  <video autoplay muted loop playsinline preload="none" poster="/assets/video/everyprint-hero-poster.jpg" aria-hidden="true" tabindex="-1">
    <source data-src="/assets/video/everyprint-hero.mp4" data-mobile="/assets/video/everyprint-hero-mobile.mp4" type="video/mp4">
  </video>
  <div class="container">
    <div>
      <p class="kicker">Print for every business in Ontario</p>
      <h1 id="hero-h" class="rot-h"><span class="sr-only">EveryPrint: a new kind of online print company with premium quality printing, world class service and social responsibility.</span><span class="rotator" aria-hidden="true">
        <span class="rot on">A new kind of <em>online print</em> company.</span>
        <span class="rot"><em>Premium quality</em> printing.</span>
        <span class="rot"><em>World class</em> service.</span>
        <span class="rot"><em>Social</em> responsibility.</span>
        <span class="rot">We are <em>EveryPrint</em>.</span>
      </span></h1>
      <p class="lead">Business cards, flyers, postcards, signs and banners on premium stocks. See your price on every option, check your file instantly and order in minutes, no account needed.</p>
      <div class="actions"><a class="btn light" href="/shop/">Shop all products</a><a class="btn ghost-light" href="/help-me-choose/">Help me choose</a></div>
      <div class="proof-points"><span>{CHECK}Prices for everyone</span><span>{CHECK}Every file checked twice</span><span>{CHECK}Free shipping in Ontario</span><span>{CHECK}2% back with a free account</span></div>
    </div>
    <div class="vhero-card">
      <h2>What are you printing today?</h2>
      <p>Jump straight to the most popular products.</p>
      <div class="quick">
        <a href="/print/business-cards/">Business cards</a><a href="/print/postcards/">Postcards</a>
        <a href="/print/flyers-brochures/">Flyers</a><a href="/print/signs/">Yard signs</a>
        <a href="/print/banners-displays/">Banners</a><a href="/print/door-hangers/">Door hangers</a>
      </div>
      <p style="margin:16px 0 0;font-size:14px">Questions? Call <a href="tel:{PHONE_TEL}" style="color:#fff;font-weight:700">{PHONE}</a>, answered 24/7.</p>
    </div>
  </div>
  <button class="vhero-pause" type="button" aria-label="Pause background video">&#10074;&#10074;</button>
</section>

<section class="strip" aria-label="Why businesses choose EveryPrint"><div class="container">
  <div class="item"><b>Prices up front</b><span>On every size, stock and quantity</span></div>
  <div class="item"><b>Guest checkout</b><span>Order in minutes, no account needed</span></div>
  <div class="item"><b>Instant proof check</b><span>Size, bleed and resolution on upload</span></div>
  <div class="item"><b>Free shipping</b><span>On every order, anywhere in Ontario</span></div>
</div></section>

<section class="section"><div class="container">
  <div class="section-head"><div><p class="kicker">Products</p><h2>Everything your business prints, in one place.</h2></div><div style="display:flex;gap:18px;flex-wrap:wrap"><a class="textlink" href="/help-me-choose/">Not sure what to order? Take the quiz</a><a class="textlink" href="/shop/">Shop all products</a></div></div>
  <div class="grid cols-4">{''.join(cat_card(c) for c in CATS)}</div>
  <div style="margin-top:40px">{design_offer()}</div>
</div></section>

<section class="section bg-mist"><div class="container">
  <div class="section-head"><div><p class="kicker">Shop by industry</p><h2>Print that fits how your business works.</h2></div><a class="textlink" href="/industries/">All industries</a></div>
  <div class="ind-grid">{''.join(f'<a class="ind-tile" href="/industries/{s}/"><b>{esc(n)}</b><span>{esc(b)}</span></a>' for s, n, b, *_ in INDUSTRIES)}</div>
</div></section>

<section class="section"><div class="container split">
  <div>
    <p class="kicker">Built by marketers</p>
    <h2>We know what print has to do for you.</h2>
    <p>EveryPrint is run by a team that has spent years on the other side of the counter, running marketing for busy Ontario businesses. We have rushed signs the morning of an event, redone menus with a typo in the phone number and watched good businesses overpay for print that did not look like them.</p>
    <p>So we built the print shop we always wanted: clear prices, files checked before they print, real people who answer and a reward for coming back.</p>
    <ul class="ticks"><li>Prices on every option, for everyone</li><li>Every order proofed by software when you upload, then by a person before press</li><li>2% back as credit on every order with a free account</li><li>Business pricing for teams, franchises and repeat orders</li></ul>
    <a class="btn" href="/about/">Our story</a>
  </div>
  <div><img src="{ph('business-card-boxes-printed-boxes-with-sleeves')}" alt="Printed business card boxes with sleeves and stacks of cards" width="1000" height="750" loading="lazy" style="width:100%;height:auto;border-radius:var(--radius)"></div>
</div></section>

<section class="section"><div class="container">
  <div class="section-head"><div><p class="kicker">How it works</p><h2>From upload to your door in four steps.</h2></div><a class="textlink" href="/how-it-works/">Full details</a></div>
  <div class="steps-row">
    <div><h3>Choose</h3><p>Pick your product, size, stock and quantity. Your price updates as you go.</p></div>
    <div><h3>Upload</h3><p>Drop in your PDF or image, or start from our free template for that size.</p></div>
    <div><h3>Approve your proof</h3><p>Our proof tool checks your file and shows exactly how it will be trimmed.</p></div>
    <div><h3>We print and ship</h3><p>Pay securely, we check it again by hand, then it goes to press and ships to you.</p></div>
  </div>
</div></section>

<section class="section bg-midnight"><div class="container split">
  <div>
    <p class="kicker">The proof tool</p>
    <h2>See problems before you pay for them.</h2>
    <p>Upload a PDF, JPG or PNG and our proof tool checks it instantly. It flags a missing bleed, a blurry logo or a phone number too close to the edge, then shows a preview of exactly how your piece will be trimmed.</p>
    <ul class="ticks"><li>Size and bleed checked against the product you chose</li><li>Resolution check for photos and logos</li><li>Warnings when text sits too close to the trim</li><li>Front and back from one 2 page PDF, plus a free template for every size</li></ul>
  </div>
  <div class="cashback-visual">
    <p style="margin:0;color:#8FA8FF;font-weight:600">File check</p>
    <div class="row"><span>Size is correct with bleed (3.75 × 2.25 in)</span><b style="color:#7DDBA9">Pass</b></div>
    <div class="row"><span>Resolution is great (300 DPI)</span><b style="color:#7DDBA9">Pass</b></div>
    <div class="row"><span>Phone number close to the trim edge</span><b style="color:#FFD27A">Check</b></div>
    <div class="row"><span>Front and back from page 1 and 2</span><b style="color:#7DDBA9">Pass</b></div>
  </div>
</div></section>

<section class="section cb-section" id="cashback"><div class="container">
  <div class="cb-wrap">
    <div class="cb-copy">
      <p class="kicker">Free account perk</p>
      <div class="cb-two" aria-hidden="true">2%</div>
      <h2>back on every single order.</h2>
      <p>Create a free account and every order puts 2% of your product total back in your account as credit for the next one. No points, no hoops. Slide to see what your print is worth to you.</p>
      <div class="cb-chips" role="group" aria-label="Example businesses">
        <button type="button" data-cb="150">Solo business</button>
        <button type="button" data-cb="600" class="on">Busy shop</button>
        <button type="button" data-cb="1500">Monthly mailers</button>
        <button type="button" data-cb="4000">Multi location</button>
      </div>
    </div>
    <div class="cb-card">
      <label for="cb-range" class="cb-label">Your print spend each month <output id="cb-month">$600</output></label>
      <input type="range" id="cb-range" min="50" max="5000" step="50" value="600" aria-describedby="cb-year-out">
      <div class="cb-scale"><span>$50</span><span>$5,000</span></div>
      <div class="cb-results">
        <div><span>Credit this year</span><b id="cb-year-out">$144</b></div>
        <div><span>Over 5 years</span><b id="cb-five">$720</b></div>
      </div>
      <div class="cb-meter"><i id="cb-meter"></i></div>
      <p class="cb-note" id="cb-note">That's enough credit to cover a full order of business cards, on us.</p>
      <a class="btn block" href="/register/">Create my free account</a>
      <p class="cb-fine">Credit is 2% of what you pay for products, added when your order goes into production. <a href="/cashback/">How it works</a></p>
    </div>
  </div>
</div></section>

<section class="section bg-mist"><div class="container split">
  <div><img src="{pic('re-hero', '/assets/art/signs.svg')[0]}" alt="{esc(pic('re-hero', '', 'Real estate sign')[1])}" width="1200" height="800" loading="lazy" style="width:100%;height:auto;border-radius:var(--radius)"></div>
  <div>
    <p class="kicker">Real estate</p>
    <h2>Realty Print Group is now EveryPrint.</h2>
    <p>Agents, teams and brokerages still get everything they relied on: lawn signs, feature sheets, Just Listed postcards, door hangers and brokerage pricing, plus our free calculators, printables and marketing guides.</p>
    <a class="btn" href="/real-estate/">Real estate print</a>
  </div>
</div></section>

<section class="section bg-mist"><div class="container split" style="align-items:start">
  <div><p class="kicker">Printing near you</p><h2>Local print, delivered free across Ontario.</h2><p>From Guelph, Cambridge, Kitchener and Waterloo to Hamilton, the GTA, London and Ottawa, we ship every order free anywhere in Ontario. No driving to a print shop, no waiting in line.</p><a class="btn" href="/printing/">Find your city</a></div>
  <div><ul class="city-list">{''.join(f'<li><a href="/printing/{s}/">Printing in {esc(n)}</a></li>' for s, n, *_ in CITIES)}</ul></div>
</div></section>

<section class="section"><div class="container split" style="align-items:start">
  <div><p class="kicker">Questions</p><h2>Good to know.</h2><p class="muted">Can't find your answer? <a href="/contact/">Send us a message</a> and our team will reply.</p></div>
  <div>{faq_html(HOME_FAQ)}</div>
</div></section>
{cta_band()}
'''
write('/', page('/', NAME, 'EveryPrint prints business cards, postcards, flyers, signs and banners for every business in Ontario. See prices online, order as a guest, every file checked twice and free shipping in Ontario.', home,
     schema=[faq_schema(HOME_FAQ)], full_title='EveryPrint | Business Cards, Flyers, Signs and Banners Printed in Ontario', og_image='/assets/og/og-home.png', head_extra='<link rel="preload" as="image" href="/assets/video/everyprint-hero-poster.jpg">\n<meta property="og:video" content="https://everyprint.ca/assets/video/everyprint-hero.mp4">\n<meta property="og:video:secure_url" content="https://everyprint.ca/assets/video/everyprint-hero.mp4">\n<meta property="og:video:type" content="video/mp4">\n<meta property="og:video:width" content="1280">\n<meta property="og:video:height" content="720">'), priority='1.0')

# ---------- Category pages ----------
for c in CATS:
    s, m, pname, short, art, shop = c
    d = CAT_CONTENT[s]
    related = ''.join(post_card(POST_BY[x]) for x in d['posts'] if x in POST_BY)
    others = ''.join(cat_card(o) for o in CATS if o[0] != s)[:0]
    specs = ''.join(f'<tr><th scope="row" style="background:#fff;color:var(--ink);white-space:normal">{esc(a)}</th><td>{esc(b)}</td></tr>' for a, b in d['specs'])
    tips = ''.join(f'<div><h3>{esc(a)}</h3><p>{esc(b)}</p></div>' for a, b in d['tips'])
    body = f'''
<section class="page-head dark"><div class="container split">
  <div>{crumbs_html([('Print products', '/shop/'), (m.capitalize(), None)], True)}<h1>{esc(d['h1'])}</h1><p class="lead">{esc(d['lead'])}</p>
  <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:24px"><a class="btn light" href="/shop/?c={esc(shop)}">Shop {esc(m.lower())}</a><a class="btn ghost-light" href="/help-me-choose/">Help me choose</a></div></div>
  <div><img src="{ph(art)}" alt="{esc(pname)} printed by EveryPrint" width="1000" height="750" fetchpriority="high" style="width:100%;height:auto;border-radius:12px"></div>
</div></section>
<section class="section tight" style="padding-bottom:0"><div class="container">{design_offer(subject='Design request: ' + pname)}</div></section>
<section class="section"><div class="container split" style="align-items:start">
  <div class="prose"><div class="answer"><p><strong>{esc(d['faqs'][0][0])}</strong> {d['faqs'][0][1]}</p></div>{d['body']}<h2>What businesses order most</h2><ul class="ticks">{''.join(f'<li>{esc(x)}</li>' for x in d['popular'])}</ul></div>
  <div><div class="table-wrap"><table><caption class="sr-only">Specifications</caption><tbody>{specs}</tbody></table></div>
  <div class="card flat" style="margin-top:20px"><h3>Prices up front, free shipping</h3><p class="muted small">See your price on every option and order as a guest. Shipping is free anywhere in Ontario, and free account holders earn 2% back.</p><a class="btn block" href="/shop/?c={esc(shop)}">See options and prices</a></div></div>
</div></section>
<section class="section tight"><div class="container"><p class="kicker">Popular with</p><div class="chip-row">{''.join(f'<a href="/industries/{x[0]}/">{esc(x[1])}</a>' for x in INDUSTRIES if s in x[3])}</div></div></section>
<section class="section bg-mist"><div class="container"><div class="section-head"><div><p class="kicker">Pro tips</p><h2>Get more from your {esc(m.lower())}.</h2></div></div><div class="steps-row" style="grid-template-columns:repeat(3,minmax(0,1fr))">{tips}</div></div></section>
<section class="section"><div class="container split" style="align-items:start"><div><p class="kicker">Questions</p><h2>{esc(m.capitalize())} FAQ</h2></div><div>{faq_html(d['faqs'])}</div></div></section>
<section class="section bg-mist"><div class="container"><div class="section-head"><div><p class="kicker">Learn more</p><h2>Guides and tips.</h2></div><a class="textlink" href="/blog/">All articles</a></div><div class="grid cols-3">{related}</div></div></section>
{cta_band()}'''
    schema = [faq_schema(d['faqs']), {'@type': 'Service', 'name': pname, 'serviceType': 'Commercial printing', 'provider': {'@id': BASE + '/#org'}, 'areaServed': [{'@type': 'State', 'name': 'Ontario'}, {'@type': 'Country', 'name': 'Canada'}], 'description': d['desc'], 'image': BASE + ph(art)}]
    write(f'/print/{s}/', page(f'/print/{s}/', d['title'], d['desc'], body, schema=schema, crumbs=[('Print products', '/shop/'), (m.capitalize(), None)], og_image=f'/assets/og/cat-{s}.png'), priority='0.9')

# ---------- Blog ----------
cats_list = sorted(set(p['cat'] for p in POSTS))
blog_body = f'''{head_block('Print and marketing guides', 'Plain English guides to sizes, paper, file setup, direct mail, signs and local marketing for Canadian businesses, plus our real estate playbooks. Search or pick a topic.', [('Blog', None)])}
<section class="section tight"><div class="container">
  <div class="search-box"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
  <label class="sr-only" for="q">Search articles</label><input id="q" type="search" placeholder="Search every guide, for example: what size is a business card?" autocomplete="off"></div>
  <div class="chips" role="group" aria-label="Topics"><button class="active" data-cat="">All topics</button>{''.join(f'<button data-cat="{esc(c)}">{esc(c)}</button>' for c in cats_list)}</div>
  <div class="popular-q"><span>Popular questions:</span>{''.join(f'<button type="button" data-q="{esc(x)}">{esc(x)}</button>' for x in ['business card size', 'how much do business cards cost', 'best paper for flyers', 'yard sign size', 'CMYK', 'bleed', 'banner', 'neighbourhood mail'])}</div>
  <p class="muted small" id="count" role="status" style="margin:16px 0 0"></p>
  <div class="grid cols-3" id="posts" style="margin-top:24px">{''.join(post_card(p, 'h2') for p in POSTS)}</div>
  <div class="card flat hidden" id="empty" style="margin-top:24px"><p style="margin:0">No articles match that search yet. Try another word, or <a href="/contact/">suggest a topic</a>.</p></div>
</div></section>
{cta_band('Put these ideas to work.', 'Prices up front on every product, free shipping in Ontario and 2% back with a free account.', ('Shop all products', '/shop/'))}
<script>
(function(){{var q=document.getElementById('q'),grid=document.getElementById('posts'),cards=[].slice.call(grid.querySelectorAll('.post-card')),cat='',count=document.getElementById('count'),empty=document.getElementById('empty'),idx=null,order=cards.slice();
var bySlug={{}};cards.forEach(function(c){{bySlug[c.dataset.slug]=c;}});
fetch('/blog/search-index.json').then(function(r){{return r.json()}}).then(function(d){{idx=d;run();}}).catch(function(){{}});
var p=new URLSearchParams(location.search);if(p.get('q'))q.value=p.get('q');if(p.get('topic'))cat=p.get('topic');
function esc(t){{return String(t).replace(/[&<>"]/g,function(c){{return{{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}}[c]}});}}
function snippet(text,words){{var low=text.toLowerCase(),i=-1;for(var k=0;k<words.length&&i<0;k++)i=low.indexOf(words[k]);if(i<0)return'';var st=Math.max(0,i-70),en=Math.min(text.length,i+130);var out=(st?'…':'')+text.slice(st,en)+(en<text.length?'…':'');out=esc(out);words.forEach(function(w){{w=w.replace(/[^a-z0-9]/gi,'');if(w.length>2)out=out.replace(new RegExp('('+w+')','ig'),'<mark>$1</mark>')}});return out;}}
function run(){{var t=q.value.trim().toLowerCase().split(/[\\s?,.!]+/).filter(function(w){{return w.length>1||/[0-9]/.test(w)}}),n=0,scored=[];
cards.forEach(function(c){{var s=c.querySelector('.snip');var ok=!cat||c.dataset.cat===cat,score=0,doc=idx&&idx[c.dataset.slug];
if(ok&&t.length){{t.forEach(function(w){{var inHead=c.dataset.text.indexOf(w)>-1,inBody=doc&&doc.text.toLowerCase().indexOf(w)>-1;if(inHead)score+=3;else if(inBody)score+=1;else ok=false;}});}}
c.classList.toggle('hidden',!ok);if(ok){{n++;scored.push([score,c]);}}
if(s){{var sn=ok&&t.length&&doc?snippet(doc.text,t):'';s.innerHTML=sn;s.classList.toggle('hidden',!sn);}}}});
if(t.length){{scored.sort(function(a,b){{return b[0]-a[0]}});scored.forEach(function(x){{grid.appendChild(x[1])}});}}else{{order.forEach(function(c){{grid.appendChild(c)}});}}
count.textContent=n+' guide'+(n===1?'':'s')+(t.length?' for “'+q.value.trim()+'”':'');empty.classList.toggle('hidden',n>0);
document.querySelectorAll('.chips button').forEach(function(x){{x.classList.toggle('active',x.dataset.cat===cat)}});}}
q.addEventListener('input',function(){{clearTimeout(run.t);run.t=setTimeout(run,120)}});
document.querySelectorAll('.chips button').forEach(function(b){{b.addEventListener('click',function(){{cat=b.dataset.cat;run();}});}});
document.querySelectorAll('[data-q]').forEach(function(b){{b.addEventListener('click',function(){{q.value=b.dataset.q;run();q.scrollIntoView({{block:'center'}});}});}});run();}})();
</script>'''
write('/blog/', page('/blog/', 'Print and Marketing Blog', 'Print guides and marketing ideas for Canadian businesses: business card sizes, paper stocks, CMYK, flyer design, direct mail, signs, banners, labels and real estate marketing.', blog_body, crumbs=[('Blog', None)],
     schema=[{'@type': 'Blog', 'name': 'EveryPrint Print and Marketing Blog', 'url': BASE + '/blog/', 'publisher': {'@id': BASE + '/#org'}, 'inLanguage': 'en-CA',
              'blogPost': [{'@type': 'BlogPosting', 'headline': p['title'], 'url': BASE + f"/blog/{p['slug']}/", 'datePublished': p['date']} for p in POSTS]}]), priority='0.8')

md = markdown.Markdown(extensions=['tables', 'toc', 'sane_lists'])
for p in POSTS:
    md.reset()
    html_body = md.convert(textwrap.dedent(p['body']).strip())
    # The opening "Short answer" becomes a highlighted answer box (what AI answers and featured snippets quote)
    html_body = re.sub(r'^<p><strong>Short answer:</strong>(.*?)</p>', r'<div class="answer" id="short-answer"><p><strong>Short answer:</strong>\1</p></div>', html_body, count=1, flags=re.S)
    p['text'] = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', html_body)).strip()
    p['short'] = (re.search(r'id="short-answer"><p><strong>Short answer:</strong>(.*?)</p>', html_body, re.S) or [None, ''])[1]
    qa = []
    for qid, q, ans in re.findall(r'<h2 id="([^"]+)">([^<]*\?)</h2>\s*<p>(.*?)</p>', html_body, re.S):
        qa.append((q, ans))
    if p['short']: qa.insert(0, (p['title'] if p['title'].endswith('?') else 'In short: ' + p['title'], p['short']))
    p['qa'] = qa
    toc = re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', html_body)
    related = [x for x in POSTS if x['slug'] != p['slug'] and x['cat'] == p['cat']][:2]
    related += [x for x in POSTS if x['slug'] != p['slug'] and x not in related][:3 - len(related)]
    body = f'''<header class="article-head"><div class="container">{crumbs_html([('Blog', '/blog/'), (p['cat'], None)])}
<h1>{esc(p['title'])}</h1><div class="meta"><span class="tag">{esc(p['cat'])}</span><span>{p['nice_date']}</span><span>{p['mins']} min read</span><span>By the EveryPrint team</span></div></div></header>
<div class="container"><div class="article-wrap">
<article class="prose"><img src="/assets/covers/{p['slug']}.svg" alt="" width="800" height="450" style="margin-top:0">{html_body}
<div class="callout" style="margin-top:2.4em"><p><strong>Print it with EveryPrint.</strong> Prices up front, instant proof checks and free shipping in Ontario. <a href="/shop/">Browse all products</a>, try <a href="/help-me-choose/">help me choose</a> or call <a href="tel:{PHONE_TEL}">{PHONE}</a>.</p></div></article>
<aside class="toc">{f'<nav aria-label="On this page"><p style="margin:0 0 8px;font-weight:700;color:var(--ink)">On this page</p>' + ''.join(f'<a href="#{i}">{t}</a>' for i, t in toc) + '</nav>' if toc else ''}
<div class="cta-box"><h3>2% back on every order</h3><p>Create a free account and every order earns credit toward the next one.</p><a class="btn light small" href="/register/">Create a free account</a></div></aside>
</div></div>
<section class="section bg-mist"><div class="container"><div class="section-head"><div><p class="kicker">Keep reading</p><h2>More guides.</h2></div><a class="textlink" href="/blog/">All articles</a></div><div class="grid cols-3">{''.join(post_card(x) for x in related)}</div></div></section>'''
    schema = [{'@type': 'BlogPosting', 'headline': p['title'], 'description': p['desc'], 'datePublished': p['date'], 'dateModified': p['date'], 'image': BASE + p['og'],
               'author': {'@type': 'Organization', 'name': NAME, 'url': BASE + '/'}, 'publisher': {'@id': BASE + '/#org'}, 'mainEntityOfPage': BASE + f"/blog/{p['slug']}/", 'articleSection': p['cat'],
               'wordCount': len(p['text'].split()), 'inLanguage': 'en-CA',
               'speakable': {'@type': 'SpeakableSpecification', 'cssSelector': ['h1', '#short-answer']}}]
    if len(p['qa']) >= 2: schema.append(faq_schema(p['qa'][:8]))
    write(f"/blog/{p['slug']}/", page(f"/blog/{p['slug']}/", p['title'], p['desc'], body, schema=schema, crumbs=[('Blog', '/blog/'), (p['title'], None)], og_image=p['og'], og_type='article'), priority='0.7')

open(os.path.join(ROOT, 'blog', 'search-index.json'), 'w').write(json.dumps({p['slug']: {'t': p['title'], 'c': p['cat'], 'text': p['text'][:6000]} for p in POSTS}, ensure_ascii=False))
# ItemList of every guide on the blog hub (helps search engines and answer engines find them all)
# ---------- Free tools ----------
tools_hub = f'''{head_block('Free calculators for Canadian real estate agents', 'Use them in buyer meetings, share them with clients or embed the links in your newsletters. Built for Canadian rules and free to use.', [('Free tools', None)], True)}
<section class="section"><div class="container"><div class="grid cols-3">{''.join(f'<a class="card" style="text-decoration:none;color:inherit" href="/free-tools/{s}/"><h2 style="font-size:22px">{esc(n)}</h2><p class="muted">{esc(d)}</p><span class="textlink">Open the calculator</span></a>' for s, n, d in TOOLS)}
<a class="card flat" style="text-decoration:none;color:inherit" href="/freebies/"><h2 style="font-size:22px">Looking for printables?</h2><p class="muted">Sign-in sheets, checklists, scripts and a caption bank.</p><span class="textlink">See all freebies</span></a></div></div></section>{cta_band()}'''
write('/free-tools/', page('/free-tools/', 'Free Real Estate Calculators for Canadian Agents', 'Free Canadian real estate calculators: mortgage payments, Ontario and Toronto land transfer tax, CMHC insurance, affordability and agent commission.', tools_hub, crumbs=[('Free tools', None)], og_image='/assets/og/tools.png'), priority='0.8')
for s, n, dsc in TOOLS:
    t = TOOL_PAGES[s]
    body = f'''{head_block(esc(t['h1']), esc(t['lead']), [('Free tools', '/free-tools/'), (n, None)], True)}
<section class="section"><div class="container"><div class="tool">{t['form']}{t['result']}</div>
<p class="disclaimer">Estimates only, for discussion purposes. Not financial, legal or tax advice. Rates and rules as of {datetime.date.today().strftime('%B %Y')}.</p></div></section>
<section class="section bg-mist"><div class="container split" style="align-items:start"><div class="prose">{t['body']}</div><div><h2 style="font-size:28px">FAQ</h2>{faq_html(t['faqs'])}
<div class="card" style="margin-top:24px"><h3>More free tools</h3><ul class="ticks" style="margin:0">{''.join(f'<li><a href="/free-tools/{x}/">{esc(y)}</a></li>' for x, y, z in TOOLS if x != s)}</ul></div></div></div></section>{cta_band()}'''
    schema = [faq_schema(t['faqs']), {'@type': 'WebApplication', 'name': t['h1'], 'applicationCategory': 'FinanceApplication', 'operatingSystem': 'Any', 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'CAD'}, 'url': BASE + f'/free-tools/{s}/'}]
    write(f'/free-tools/{s}/', page(f'/free-tools/{s}/', t['title'], t['desc'], body, schema=schema, crumbs=[('Free tools', '/free-tools/'), (n, None)], og_image='/assets/og/tools.png',
          scripts='<script src="/js/tools.js?v=' + TODAY + '" defer></script>'), priority='0.8')

# ---------- Freebies ----------
free_hub = f'''{head_block('Free printables and templates for agents', 'Print them, copy them, hand them to clients. No sign up, no catch.', [('Freebies', None)], True)}
<section class="section"><div class="container"><div class="grid cols-3">{''.join(f'<a class="card" style="text-decoration:none;color:inherit" href="/freebies/{s}/"><h2 style="font-size:22px">{esc(n)}</h2><p class="muted">{esc(d)}</p><span class="textlink">Get it free</span></a>' for s, n, d in FREEBIES)}
<a class="card flat" style="text-decoration:none;color:inherit" href="/blog/canva-hacks-for-real-estate-agents/"><h2 style="font-size:22px">Canva hacks</h2><p class="muted">Fifteen tricks for faster, print ready designs.</p><span class="textlink">Read the guide</span></a>
<a class="card flat" style="text-decoration:none;color:inherit" href="/free-tools/"><h2 style="font-size:22px">Free calculators</h2><p class="muted">Mortgage, land transfer tax, CMHC and more.</p><span class="textlink">Open the tools</span></a></div></div></section>{cta_band()}'''
write('/freebies/', page('/freebies/', 'Free Real Estate Printables, Checklists and Scripts', 'Free printables for real estate agents: open house sign-in sheet, listing and seller checklists, prospecting scripts, caption bank and a farming calendar.', free_hub, crumbs=[('Freebies', None)], og_image='/assets/og/freebies.png'), priority='0.8')
for s, n, dsc in FREEBIES:
    f = FREEBIE_PAGES[s]
    top = '<div class="no-print" style="margin-bottom:24px"><p class="muted" style="margin:0">Tap Copy on any block to copy it.</p></div>' if f['kind'] == 'copy' else '<div class="no-print" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:24px"><button class="btn" type="button" data-print>Print or save as PDF</button><a class="btn secondary" href="/freebies/">More freebies</a></div>'
    others = ''.join(f'<li><a href="/freebies/{x}/">{esc(y)}</a></li>' for x, y, z in FREEBIES if x != s)
    body = f'''{head_block(esc(f['h1']), esc(f['lead']), [('Freebies', '/freebies/'), (n, None)])}
<section class="section"><div class="container"><div class="article-wrap" style="padding:0">
<div>{top}{f['body']}</div>
<aside class="toc no-print"><div class="card"><h3>More freebies</h3><ul class="ticks" style="margin:0">{others}</ul></div>
<div class="cta-box"><h3>Need it printed?</h3><p>Turn your checklists into branded handouts and leave behinds, with free shipping in Ontario.</p><a class="btn light small" href="/shop/">Shop products</a></div></aside>
</div></div></section>'''
    write(f'/freebies/{s}/', page(f'/freebies/{s}/', f['title'], f['desc'], body, crumbs=[('Freebies', '/freebies/'), (n, None)], og_image='/assets/og/freebies.png'), priority='0.7')

# ---------- Resources hub ----------
res_body = f'''{head_block('Resources for real estate agents', 'Guides, calculators and printables to make your marketing easier. All free.', [('Resources', None)], True)}
<section class="section"><div class="container"><div class="section-head"><div><p class="kicker">Latest guides</p><h2>From the blog.</h2></div><a class="textlink" href="/blog/">All articles</a></div><div class="grid cols-3">{''.join(post_card(p) for p in POSTS[:6])}</div></div></section>
<section class="section bg-mist"><div class="container grid cols-2">
<div><h2 style="font-size:30px">Free calculators</h2><ul class="ticks">{''.join(f'<li><a href="/free-tools/{s}/">{esc(n)}</a>: {esc(d)}</li>' for s, n, d in TOOLS)}</ul></div>
<div><h2 style="font-size:30px">Freebies</h2><ul class="ticks">{''.join(f'<li><a href="/freebies/{s}/">{esc(n)}</a>: {esc(d)}</li>' for s, n, d in FREEBIES)}</ul></div>
</div></section>{cta_band()}'''
write('/resources/', page('/resources/', 'Free Resources for Real Estate Agents', 'Free resources for Canadian real estate agents: marketing guides, Canva hacks, mortgage and land transfer tax calculators, checklists and scripts.', res_body, crumbs=[('Resources', None)]), priority='0.7')

# ---------- Company pages ----------
def simple(path, title, desc, h1, lead, inner, crumbs, dark=False, schema=None, cta=True, noindex=False):
    write(path, page(path, title, desc, head_block(h1, lead, crumbs, dark) + inner + (cta_band() if cta else ''), crumbs=crumbs, schema=schema, noindex=noindex), sitemap=not noindex)

simple('/how-it-works/', 'How It Works', 'How ordering print works at EveryPrint: choose your product, upload your file, approve your proof, pay securely and we print and ship.',
 'How it works', 'Four simple steps, and real people behind every one of them.', f'''
<section class="section"><div class="container"><div class="steps-row">
<div><h3>Choose your product</h3><p>Pick the product, size, stock, finish and quantity. Your price shows on every option, no account needed.</p></div>
<div><h3>Upload your file</h3><p>Upload a print ready PDF or a high resolution image. Need a starting point? Download the free template on any product.</p></div>
<div><h3>Approve your proof</h3><p>The proof tool checks size, bleed, resolution and the safe zone instantly and previews exactly how your piece will be trimmed.</p></div>
<div><h3>Pay, print and ship</h3><p>Pay securely by card, Apple Pay or Google Pay. We check your files again by hand, send them to press and ship to your door, free anywhere in Ontario.</p></div>
</div></div></section>
<section class="section bg-mist"><div class="container split" style="align-items:start"><div><h2>What happens after you pay</h2><p>Every order is reviewed by a person before it goes to production. If we spot something the proof tool can't, like a typo in your phone number or a logo cut off at the edge, we contact you before printing. You get an email when your order goes to press and another with tracking when it ships. Account holders can also follow every order in their account.</p></div>
<div>{faq_html([('How long does printing take?', 'Turnaround depends on the product and is shown on each option before you order. Delivery time is added on top, and shipping is free anywhere in Ontario.'), ('Can I change my order after paying?', 'Reply to your order email right away. If your order hasn\'t gone to production yet, we can usually update files or cancel it for a full refund.'), ('What file types can I upload?', 'PDF is best. High resolution JPG and PNG files also work. The proof tool tells you instantly if a file is not suitable.'), ('Do I need an account?', 'No. Guest checkout works on every order. A free account adds 2% back as credit and your order history.')])}</div></div></section>''', [('How it works', None)])

simple('/cashback/', '2% Back on Every Order', 'Create a free EveryPrint account and earn 2% back as credit on every print order. Credit is added when your order goes into production and can be used at checkout.',
 '2% back on every order', 'A thank you for every order you place with a free account, credited automatically and ready for your next one.', f'''
<section class="section"><div class="container split" style="align-items:start">
<div class="prose"><h2>How it works</h2><ol><li><a href="/register/">Create a free account</a>. It takes about thirty seconds.</li><li>Order as usual while logged in.</li><li>When your order goes into production, 2% of what you paid for your products is added to your account as credit.</li><li>At checkout, tick "Use my credit" to apply your balance. If your credit covers the whole order, there is nothing to pay.</li></ol>
<h2>The fine print, in plain English</h2><ul><li>Credit is calculated on the products you paid for, after any credit you used, before tax and shipping.</li><li>Guest orders do not earn credit, so log in before you check out.</li><li>Credit has no cash value and can't be transferred, but every order can use it.</li><li>If an order is cancelled, the credit for that order is removed and any credit you used on it is returned.</li><li>You can see every credit and redemption in your account.</li></ul></div>
<div class="cashback-visual" style="background:var(--midnight)"><p style="margin:0;color:#8FA8FF;font-weight:600">Example</p><div class="row"><span>Order of flyers and a banner</span><b>$500.00</b></div><div class="row"><span>Credit earned</span><b>$10.00</b></div><div class="row"><span>Twelve orders like this</span><b>$120.00 credit</b></div></div>
</div></section>''', [('2% back', None)])

simple('/business-pricing/', 'Business, Team and Brokerage Pricing', 'Business pricing at EveryPrint for teams, franchises, brokerages and repeat orders: one account, consistent branding, special rates and 2% back on every order.',
 'Business, team and brokerage pricing', 'Special rates for your whole company, applied automatically when your team logs in.', f'''
<section class="section"><div class="container split" style="align-items:start">
<div class="prose"><h2>Built for teams</h2><p>When several people order print for one company, things get messy: different versions of the logo, the wrong phone number on a card and invoices nobody can match up. Business pricing fixes that.</p>
<ul><li>Special rates for every person on your account</li><li>Consistent branding on every order</li><li>Each person keeps their own login, order history and 2% back</li><li>Starter kits for new hires and new locations</li><li>Brokerage and team pricing for real estate offices</li><li>A real person who knows your account</li></ul></div>
<div class="card"><h3>Request business pricing</h3><p class="muted small">Tell us about your team and what you order most. We will reply within one business day.</p>
<form class="form" data-form="business"><p class="hp" aria-hidden="true"><label>Leave this empty <input name="website_url" tabindex="-1" autocomplete="off"></label></p>
<div><label for="b-name">Your name</label><input id="b-name" name="name" type="text" required autocomplete="name"></div>
<div><label for="b-co">Company or brokerage</label><input id="b-co" name="company_name" type="text" required autocomplete="organization"></div>
<div class="row"><div><label for="b-email">Email</label><input id="b-email" name="email" type="email" required autocomplete="email"></div><div><label for="b-size">How many people order print?</label><input id="b-size" name="size" type="number" min="1"></div></div>
<div><label for="b-msg">What do you order most?</label><textarea id="b-msg" name="message"></textarea></div>
<button class="btn" type="submit">Request pricing</button></form></div>
</div></section>''', [('Business pricing', None)])

simple('/about/', 'About Us', 'EveryPrint Inc. is an Ontario print company for every business: business cards, flyers, postcards, signs and banners with prices up front and free Ontario shipping.',
 'Print for every business', 'We know what print has to do for a business, because we have spent years doing the marketing ourselves.', f'''
<section class="section"><div class="container split">
<div class="prose"><p>EveryPrint started with a simple frustration. Running marketing for busy Ontario businesses, we watched good owners overpay for print that didn't represent them well, wait too long for it and hope the files were right.</p>
<p>We started by printing for real estate agents as Realty Print Group. Business owners kept asking us for the same thing, so we opened the doors to everyone and became EveryPrint.</p>
<p>The idea is the same as day one: prices you can see before you commit, a proof tool that catches problems before you pay, real people who check every file and a reward for coming back.</p>
<blockquote>Every business deserves print that makes it look established.</blockquote>
<h2>What we believe</h2><ul><li><strong>People over profit.</strong> Fair pricing and honest advice, even when it means a smaller order.</li><li><strong>Get it right the first time.</strong> Every file is checked by software and by a person.</li><li><strong>Make marketing easier.</strong> That is why our guides, templates and tools are free.</li></ul>
<p>EveryPrint Inc. · Call <a href="tel:{PHONE_TEL}">{PHONE}</a> · <a href="mailto:{EMAIL}">{EMAIL}</a></p></div>
<div><img src="{ph('flat-lay')}" alt="EveryPrint business cards, flyers and stickers laid out on a blue table" width="1000" height="750" loading="lazy" style="width:100%;height:auto;border-radius:var(--radius)"></div>
</div></section>''', [('About', None)])

RE_LINKS = [('real-estate-signs', 'Lawn signs and A frames', '/shop/?c=Signs', 're-signs', 'Coroplast lawn signs, H stands, open house A frames and aluminum signs.'),
            ('postcards', 'Just Listed and Just Sold postcards', '/shop/?c=Postcards', 're-postcards', 'Farm your area with thick, glossy postcards from 100 to 5,000.'),
            ('door-hangers', 'Open house door hangers', '/shop/?c=Door%20Hangers', 're-doorhangers', 'Invite the whole street without postage.'),
            ('feature-sheets', 'Feature sheets and brochures', '/shop/?c=Flyers%20and%20Brochures', None, 'Gloss or matte feature sheets and folded listing brochures.')]
re_cards = ''.join(f'''<a class="cat-card" href="{u}"><div class="art"><img src="{pic(k, '/assets/art/feature-sheets.svg')[0] if k else '/assets/art/feature-sheets.svg'}" alt="" width="400" height="300" loading="lazy"></div><div class="body"><h3>{esc(n)}</h3><p>{esc(d)}</p><span class="textlink">Shop now</span></div></a>''' for _, n, u, k, d in RE_LINKS)
write('/real-estate/', page('/real-estate/', 'Real Estate Print for Agents, Teams and Brokerages', 'Real estate print from EveryPrint, formerly Realty Print Group: lawn signs, feature sheets, Just Listed postcards, door hangers and brokerage pricing, plus free agent tools.', f'''
<section class="page-head dark"><div class="container split">
  <div>{crumbs_html([('Real estate', None)], True)}<h1>Real estate print, made easy.</h1><p class="lead">Realty Print Group is now EveryPrint. Same team, same agent friendly print, with prices up front and free shipping across Ontario.</p>
  <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:24px"><a class="btn light" href="/help-me-choose/">What should I order?</a><a class="btn ghost-light" href="/business-pricing/">Brokerage pricing</a></div></div>
  <div><img src="{pic('re-hero', '/assets/art/hero.svg')[0]}" alt="{esc(pic('re-hero', '', '')[1])}" width="1200" height="800" fetchpriority="high" style="width:100%;height:auto;border-radius:var(--radius)"></div>
</div></section>
<section class="section"><div class="container"><div class="section-head"><div><p class="kicker">For listings</p><h2>Everything a listing needs.</h2></div><a class="textlink" href="/shop/">All products</a></div><div class="grid cols-4">{re_cards}</div></div></section>
<section class="section bg-mist"><div class="container grid cols-3">
<a class="card" style="text-decoration:none;color:inherit" href="/blog/"><h3>Agent marketing blog</h3><p class="muted">Farming, open houses, signs, Canva and file setup.</p><span class="textlink">Read the blog</span></a>
<a class="card" style="text-decoration:none;color:inherit" href="/free-tools/"><h3>Free calculators</h3><p class="muted">Mortgage, land transfer tax, CMHC, affordability and commission.</p><span class="textlink">Open the tools</span></a>
<a class="card" style="text-decoration:none;color:inherit" href="/freebies/"><h3>Free printables</h3><p class="muted">Sign in sheets, checklists, scripts and a farming calendar.</p><span class="textlink">Get them free</span></a>
</div></section>
<section class="section"><div class="container split" style="align-items:start"><div><p class="kicker">Questions</p><h2>For Realty Print Group customers</h2></div><div>{faq_html([('What happened to Realty Print Group?', 'Realty Print Group is now part of EveryPrint. Same team and the same products, now open to every business.'), ('Do I still have my account and credit?', 'Yes. Log in with the same email and password. Any credit you earned is still in your account.'), ('Do agents still get special pricing?', 'Prices are now shown to everyone. Teams and brokerages can still get special rates on one account through <a href="/business-pricing/">brokerage pricing</a>.')])}</div></div></section>
{cta_band()}''', crumbs=[('Real estate', None)], og_image='/assets/og/real-estate.png'), priority='0.9')

DESIGN_FAQ = [
    ('Is design really free?', f'Yes. When your order comes to $150 or more, our designers create your design for free. Email <a href="mailto:{DESIGN_EMAIL}">{DESIGN_EMAIL}</a> with what you need and we take it from there.'),
    ('How much does design cost on smaller orders?', 'Design services start at just $25. We tell you the price before we start, so there are no surprises.'),
    ('What should I send?', 'Your logo (a PDF, SVG or large PNG is best), any photos, the exact wording, your brand colours, a few examples you like, and the product, size and quantity you want.'),
    ('Can I email you my own file instead?', f'Yes. Send it to <a href="mailto:{DESIGN_EMAIL}">{DESIGN_EMAIL}</a> with the product, size and quantity and we will help get it print ready. You can also upload it yourself on any product page for an instant proof check.'),
    ('Do I see the design before it prints?', 'Always. We send you a proof to approve, and nothing goes to press until you say yes.'),
    ('How fast will I hear back?', 'Our team replies within one business day with next steps.'),
]
simple('/design/', 'Free Print Design on Orders of $150 or More', f'EveryPrint designs your business cards, flyers, signs and more. Free design on orders of $150 or more, design services from $25. Email {DESIGN_EMAIL}.',
 'Free design on orders of $150 or more', 'No designer? No file? Our team designs your business cards, flyers, postcards, signs and banners for you. Design services start at just $25 on smaller orders.', f"""
<section class="section"><div class="container">{design_offer()}</div></section>
<section class="section bg-mist"><div class="container">
  <div class="section-head"><div><p class="kicker">How it works</p><h2>From idea to print in four steps.</h2></div></div>
  <div class="steps-row">
    <div><h3>Email us</h3><p>Send your logo, photos, wording and the product you want to <a href="mailto:{DESIGN_EMAIL}">{DESIGN_EMAIL}</a>.</p></div>
    <div><h3>Get a quote</h3><p>Free on orders of $150 or more. Smaller orders start at $25, and you see the price first.</p></div>
    <div><h3>Approve your proof</h3><p>We send you the design to check. Ask for changes or approve it.</p></div>
    <div><h3>We print and ship</h3><p>Your order goes to press and ships to you, free anywhere in Ontario.</p></div>
  </div>
</div></section>
<section class="section"><div class="container split" style="align-items:start"><div><p class="kicker">Questions</p><h2>Design FAQ</h2></div><div>{faq_html(DESIGN_FAQ)}</div></div></section>""", [('Design services', None)], schema=[faq_schema(DESIGN_FAQ), {'@type': 'Service', 'name': 'Print design services', 'serviceType': 'Graphic design for print', 'provider': {'@id': BASE + '/#org'}, 'areaServed': {'@type': 'Country', 'name': 'Canada'}, 'offers': [{'@type': 'Offer', 'name': 'Free design on orders of $150 or more', 'price': '0', 'priceCurrency': 'CAD'}, {'@type': 'Offer', 'name': 'Design services on smaller orders', 'priceSpecification': {'@type': 'PriceSpecification', 'minPrice': '25', 'priceCurrency': 'CAD'}}]}])

FAQS_ALL = HOME_FAQ + [
    ('What does an account cost?', 'Nothing. Accounts are free and optional.'),
    ('Can I order without a file?', f'Yes. Email your logo, photos and wording to <a href="mailto:{DESIGN_EMAIL}">{DESIGN_EMAIL}</a> and our designers create it for you. Design is free on orders of $150 or more and starts at $25 on smaller orders. See <a href="/design/">design services</a>.'),
    ('Do you charge tax?', 'Yes. HST or GST is charged based on the province you ship to and shown before you pay.'),
    ('What if something is wrong with my order?', 'If there is a printing error on our side, we will reprint it. Let us know within 7 days of delivery with photos. See our <a href="/refunds/">refunds and reprints policy</a>.'),
    ('I used to order from Realty Print Group. What changed?', 'Realty Print Group is now EveryPrint. Your login and any credit you earned still work. See <a href="/real-estate/">real estate print</a>.'),
]
simple('/faq/', 'Frequently Asked Questions', 'Answers about ordering from EveryPrint: guest checkout, free accounts, 2% back, proofs, file setup, payment, tax, shipping and reprints.',
 'Frequently asked questions', 'Everything people ask us, in one place.', f'<section class="section"><div class="container narrow">{faq_html(FAQS_ALL)}</div></section>', [('FAQ', None)], schema=[faq_schema(FAQS_ALL)])

simple('/contact/', 'Contact Us', 'Contact EveryPrint about a print order, business pricing or a file. A real person replies within one business day.',
 'Talk to us', f'Questions about an order, a quote or a file? Call {PHONE} any time, or send us a message in three quick steps and a real person will reply within one business day.', f'''
<section class="section"><div class="container split" style="align-items:start">
<div><div class="inline-wizard" id="message-wizard"><noscript><p>Please email <a href="mailto:hello@everyprint.ca">hello@everyprint.ca</a> or call (548) 325-8998.</p></noscript></div></div>
<div class="prose"><h2>Other ways to reach us</h2><p>Email: <a href="mailto:{EMAIL}">{EMAIL}</a></p><p>Phone: <a href="tel:{PHONE_TEL}">{PHONE}</a>, answered 24/7 by our AI receptionist</p><p>Prefer to chat? <button type="button" class="linkish" data-open-chat>Open the EveryPrint assistant</button></p><p>Existing order? Reply to your order email, or log in to <a href="/account/">your account</a> to see its status and tracking.</p><h3>Quick answers</h3><ul><li><a href="/faq/">Frequently asked questions</a></li><li><a href="/blog/print-file-setup-bleed-safe-zone-resolution/">How to set up a print file</a></li><li><a href="/cashback/">How the 2% back works</a></li></ul></div>
</div></section>''', [('Contact', None)])

simple('/thanks/', 'Thank You', 'Thanks for getting in touch with EveryPrint.', 'Thank you!', 'We have your message and will reply within one business day.',
 '<section class="section"><div class="container"><a class="btn" href="/">Back to home</a> <a class="btn secondary" href="/shop/">Shop products</a></div></section>', [('Thank you', None)], cta=False, noindex=True)

# One click unsubscribe from the monthly print tips and offers email
UNSUB_JS = """<script>
(function () {
  var t = new URLSearchParams(location.search).get('t') || '', out = document.getElementById('unsub-msg');
  function say(h) { out.innerHTML = h; }
  if (!/^[0-9a-f-]{36}$/i.test(t)) { say('<div class="notice warn">This link is missing its code. Reply to any of our emails with "unsubscribe" and we will take you off the list.</div>'); return; }
  fetch(window.EP_API + '/unsubscribe', { method: 'POST', headers: { 'content-type': 'application/json', apikey: window.EP_ANON, authorization: 'Bearer ' + window.EP_ANON }, body: JSON.stringify({ t: t }) })
    .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Something went wrong.'); return d; }); })
    .then(function (d) { say('<div class="notice ok"><b>You are unsubscribed.</b> We will not send ' + String(d.email || 'you').replace(/</g, '&lt;') + ' any more print tips or offers. Order emails still arrive as usual.</div><p>Changed your mind? You can join again any time from the bottom of any page.</p>'); })
    .catch(function (e) { say('<div class="notice bad">' + String(e.message).replace(/</g, '&lt;') + ' Reply to any of our emails with "unsubscribe" and we will take you off the list.</div>'); });
})();
</script>"""
# Invited clients choose a password here. The link from the invite email carries a one time code (?t=...).
JOIN_JS = """<script type="module">
var box = document.getElementById('join');
var t = new URLSearchParams(location.search).get('t') || '';
var e = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var call = function (body) { return fetch(window.EP_API + '/join', { method: 'POST', headers: { 'content-type': 'application/json', apikey: window.EP_ANON, authorization: 'Bearer ' + window.EP_ANON }, body: JSON.stringify(Object.assign({ t: t }, body)) }).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw Object.assign(new Error(d.error || 'Something went wrong.'), d); return d; }); }); };
var stuck = function (msg) { box.innerHTML = '<div class="notice warn">' + e(msg) + '</div><p style="margin-top:16px"><a class="btn" href="/login/">Log in</a></p><p class="small muted">Already chose a password? Log in. Forgot it? Use "Forgot your password?" on the log in page. Need a hand? Call <a href="tel:+15483258998">(548) 325-8998</a> or email <a href="mailto:hello@everyprint.ca">hello@everyprint.ca</a>.</p>'; };
try {
  var d = await call({ action: 'peek' });
  box.innerHTML = '<p class="lead">Hi ' + e(d.name || 'there') + '! Choose a password and your account is ready.</p>' +
    '<form class="form card" id="jf" novalidate><div><label for="je">Email</label><input id="je" type="email" autocomplete="username" value="' + e(d.email) + '" readonly></div>' +
    '<div><label for="jp">Password</label><input id="jp" type="password" autocomplete="new-password" minlength="8" required><div class="help">At least 8 characters.</div></div>' +
    '<div id="jm" role="status" aria-live="polite"></div><button class="btn" type="submit">Create my account</button></form>';
  document.getElementById('jf').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var pw = document.getElementById('jp').value, btn = ev.target.querySelector('button'), m = document.getElementById('jm');
    if (pw.length < 8) { m.innerHTML = '<div class="notice bad">Use at least 8 characters.</div>'; return; }
    btn.disabled = true; btn.textContent = 'Setting up…';
    try {
      var r = await call({ action: 'set', password: pw });
      var db = await (await import('/js/common.js')).sb();
      var li = await db.auth.signInWithPassword({ email: r.email, password: pw });
      if (li.error) { location.href = '/login/'; return; }
      location.href = '/account/';
    } catch (err) { btn.disabled = false; btn.textContent = 'Create my account'; m.innerHTML = '<div class="notice bad">' + e(err.message) + '</div>'; }
  });
} catch (err) { stuck(err.message); }
</script>"""
write('/join/', page('/join/', 'Join EveryPrint', 'Finish setting up your EveryPrint account.', head_block('Welcome to EveryPrint', 'Your account is almost ready.', [('Join', None)]) +
  '<section class="section"><div class="container" style="max-width:480px"><div id="join"><p class="muted">One moment…</p></div></div></section>',
  noindex=True, scripts=JOIN_JS, crumbs=[('Join', None)]), sitemap=False)

# Invoice preview for the admin's test email. The details ride in the link (#...), so nothing is stored or sent to a server.
INVPREV_JS = """<script>
(function () {
  var box = document.getElementById('inv');
  var e = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var cad = function (n) { return '$' + Number(n || 0).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var day = function (d) { return d ? new Date(d + 'T12:00:00').toLocaleDateString('en-CA', { month: 'long', day: 'numeric', year: 'numeric' }) : ''; };
  var d;
  try { var h = location.hash.slice(1).replace(/-/g, '+').replace(/_/g, '/'); d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(h), function (c) { return c.charCodeAt(0); }))); } catch (x) { d = null; }
  if (!d) { box.innerHTML = '<div class="notice warn">This preview link is missing its details. Send yourself a new test invoice from the admin.</div>'; return; }
  box.innerHTML =
    '<div class="notice ok" style="margin-bottom:20px"><b>Test preview.</b> This is what the invoice will show. Nothing was created in Stripe. Your customer pays on Stripe\\'s secure page, which has these same details and a Pay button.</div>' +
    '<div class="card inv-card">' +
      '<div class="inv-top"><div><img src="/assets/ep-logo-horizontal.svg" alt="EveryPrint" class="inv-logo"><p class="small muted" style="margin:8px 0 0">EveryPrint Inc.<br>42 Carden Street, Guelph ON N1H 3A2<br>hello@everyprint.ca · (548) 325-8998' + (d.hstNo ? '<br>HST ' + e(d.hstNo) : '') + '</p></div>' +
      '<div class="inv-meta"><h2 style="margin:0 0 6px">Invoice</h2><p class="small" style="margin:0">Number <b>' + e(d.n) + '</b><br>Order <b>' + e(d.ref) + '</b><br>Issued ' + day(d.issued) + (d.due ? '<br>Due <b>' + day(d.due) + '</b>' : '<br>Due on receipt') + '</p></div></div>' +
      '<div class="inv-bill"><span class="small muted">Bill to</span><br><b>' + e(d.name) + '</b>' + (d.co ? '<br>' + e(d.co) : '') + (d.email ? '<br>' + e(d.email) : '') + '</div>' +
      '<table class="inv-t"><thead><tr><th>Description</th><th class="num">Amount</th></tr></thead><tbody>' +
        '<tr><td>' + e(d.what) + (d.qty ? ' (' + Number(d.qty).toLocaleString('en-CA') + ')' : '') + '</td><td class="num">' + cad(d.price) + '</td></tr>' +
        '<tr class="sub"><td>Subtotal</td><td class="num">' + cad(d.price) + '</td></tr>' +
        '<tr class="sub"><td>HST (' + e(d.pct) + '%)</td><td class="num">' + cad(d.hst) + '</td></tr>' +
        '<tr class="tot"><td>Amount due</td><td class="num">' + cad(d.total) + '</td></tr>' +
      '</tbody></table>' +
      '<p style="margin:20px 0 0"><button class="btn" type="button" disabled title="This is a test">Pay ' + cad(d.total) + '</button></p>' +
      '<p class="small muted" style="margin:14px 0 0">Thanks for your order! Order ' + e(d.ref) + '.</p>' +
    '</div>' +
    '<p style="margin-top:18px"><button class="btn secondary" type="button" onclick="window.print()">Print or save as PDF</button></p>';
})();
</script>"""
write('/invoice-preview/', page('/invoice-preview/', 'Invoice preview', 'A test preview of an EveryPrint invoice.', head_block('Invoice preview', 'How your invoice looks before it goes to the customer.', [('Invoice preview', None)]) +
  '<section class="section"><div class="container narrow"><div id="inv" role="region" aria-label="Invoice"><p class="muted">One moment…</p></div></div></section>',
  noindex=True, scripts=INVPREV_JS, crumbs=[('Invoice preview', None)]), sitemap=False)

write('/unsubscribe/', page('/unsubscribe/', 'Unsubscribe', 'Stop getting print tips and offers from EveryPrint.', head_block('Unsubscribe', 'Taking you off the print tips and offers list.', [('Unsubscribe', None)]) +
  '<section class="section"><div class="container narrow"><div id="unsub-msg" role="status" aria-live="polite"><p class="muted">One moment…</p></div><p style="margin-top:18px"><a class="btn secondary" href="/">Back to everyprint.ca</a></p></div></section>',
  noindex=True, scripts=UNSUB_JS, crumbs=[('Unsubscribe', None)]), sitemap=False)

LEGAL_NOTE = f'<p class="muted small">Last updated {datetime.date.today().strftime("%B %-d, %Y")}. EveryPrint Inc., 42 Carden Street, Guelph, ON N1H 3A2. Questions about this policy? Email <a href="mailto:{EMAIL}">{EMAIL}</a>.</p>'
simple('/terms/', 'Terms of Service', 'Terms of service for using the EveryPrint website and ordering print.', 'Terms of service', '', f'''<section class="section"><div class="container narrow prose">{LEGAL_NOTE}
<h2>Who we are</h2><p>This website is run by EveryPrint Inc., an Ontario corporation. "We" and "us" mean EveryPrint Inc.</p>
<h2>Ordering</h2><p>Anyone can order, with or without an account. We may refuse or cancel an order, for example when content is unlawful or a payment fails, and we refund anything you paid for a cancelled order.</p>
<h2>Your files and content</h2><p>You are responsible for the content you upload, including spelling, contact details, prices, photos and any advertising rules that apply to your business or profession. You confirm you have the right to use every image, logo and text in your files. We may refuse to print content that is unlawful, misleading or infringes others' rights.</p>
<h2>Proofs</h2><p>Our proof tool checks technical aspects of your file. It does not check spelling, accuracy or legal compliance. When you approve a proof, you confirm the order is ready to print exactly as shown.</p>
<h2>Prices and payment</h2><p>Prices are in Canadian dollars and shown on every product. Shipping within Ontario is free. Orders shipping outside Ontario pay one flat shipping fee per order, shown before payment. Applicable taxes are shown before payment. Payment is processed securely by Stripe.</p>
<h2>Accounts and credit</h2><p>Accounts are free and optional. Account holders earn credit as described on our <a href="/cashback/">2% back page</a>. Credit has no cash value, is not transferable and may be adjusted if an order is cancelled or refunded. We may change the credit program with notice; credit already earned will be honoured.</p>
<h2>Production and delivery</h2><p>Turnaround times are estimates. We are not responsible for delays caused by carriers, weather or events outside our control. Risk passes to you on delivery.</p>
<h2>Reprints and refunds</h2><p>See our <a href="/refunds/">refunds and reprints policy</a>.</p>
<h2>Limitation of liability</h2><p>To the extent permitted by law, our liability for any order is limited to the amount you paid for that order. We are not liable for indirect or consequential losses, such as lost business.</p>
<h2>Governing law</h2><p>These terms are governed by the laws of Ontario and the federal laws of Canada that apply there.</p></div></section>''', [('Terms', None)], cta=False)

simple('/privacy/', 'Privacy Policy', 'How EveryPrint collects, uses and protects personal information, in line with Canadian privacy law.', 'Privacy policy', '', f'''<section class="section"><div class="container narrow prose">{LEGAL_NOTE}
<p>We respect your privacy and handle personal information in line with Canada's Personal Information Protection and Electronic Documents Act (PIPEDA).</p>
<h2>What we collect</h2><ul><li>Order details: your name, email, phone, shipping address, the files you upload and your proofs.</li><li>Account details if you create an account: name, email, phone and company.</li><li>Payment confirmation from Stripe. We never see or store your full card number.</li><li>Messages you send us through forms or email.</li><li>Basic technical data needed to run the site securely, including a private session in your browser that keeps your uploads and cart together.</li></ul>
<h2>How we use it</h2><ul><li>To print, ship and support your orders, including sending files to our production partners.</li><li>To run your account and track your credit.</li><li>To send order messages. Marketing emails are only sent with your consent, and you can unsubscribe at any time.</li></ul>
<h2>Who we share it with</h2><p>We share only what is needed with service providers who help us run the business: our database and hosting providers, Stripe for payments, Resend for email, print production partners and shipping carriers. Some providers may store data outside Canada. We do not sell personal information.</p>
<h2>Your files</h2><p>Uploaded artwork is stored privately and is only accessible to you and our team. We keep files so you can reorder easily; ask us anytime to delete them.</p>
<h2>Your choices</h2><p>You can ask to see, correct or delete your personal information by emailing <a href="mailto:{EMAIL}">{EMAIL}</a>. We keep order records as long as required for tax and accounting purposes.</p>
<h2>Cookies and storage</h2><p>We use your browser's storage to keep your session, your cart and your login. If a partner such as houseola sent you here, we remember that for 30 days and note it on your order. We don't send them your order details. We do not use advertising cookies.</p></div></section>''', [('Privacy', None)], cta=False)

simple('/refunds/', 'Refunds and Reprints Policy', 'EveryPrint refunds, cancellations and reprints policy for custom print orders.', 'Refunds and reprints', 'Custom print is made just for you, so here is exactly how we handle problems.', f'''<section class="section"><div class="container narrow prose">{LEGAL_NOTE}
<h2>Cancelling an order</h2><p>If your order hasn't been sent to production, reply to your order email or contact us and we will cancel it for a full refund to your original payment method. Once production has started, orders can't be cancelled.</p>
<h2>If we made a mistake</h2><p>If your order arrives with a printing defect, damage from shipping or doesn't match your approved proof, we will reprint it at no cost or refund you. Email us within 7 days of delivery with your order number and clear photos.</p>
<h2>If the file had a problem</h2><p>We print exactly what you approve. Errors in approved files, such as spelling mistakes, wrong phone numbers, low resolution images you chose to print or content too close to the trim after a warning, are not eligible for a free reprint. We are always happy to help you reorder quickly.</p>
<h2>Colour</h2><p>Screens and printers show colour differently, and slight variation between screens and print, or between print runs, is normal and not a defect.</p>
<h2>Credit on refunds</h2><p>When an order is cancelled or refunded, the credit earned on it is removed, and any credit you used on it is returned to your account.</p></div></section>''', [('Refunds and reprints', None)], cta=False)

# ---------- Industries ----------
ind_hub = f"""{head_block('Shop by industry', 'Every business prints differently. Pick yours and see the products, sizes and ideas that work best.', [('Industries', None)], True)}
<section class="section"><div class="container"><div class="ind-grid">{''.join(f'<a class="ind-tile" href="/industries/{s}/"><b>{esc(n)}</b><span>{esc(b)}</span></a>' for s, n, b, *_ in INDUSTRIES)}
<a class="ind-tile" href="/personal/"><b>For you and your family</b><span>Invitations, cards, calendars and more.</span></a></div></div></section>
<section class="section bg-mist"><div class="container split"><div><h2>Ordering for a team or franchise?</h2><p>Business pricing gives everyone on your account special rates, consistent branding and their own order history.</p><a class="btn" href="/business-pricing/">Business pricing</a></div><div>{faq_html([('Do you only print for businesses?', 'No. Businesses are most of our orders, but families, clubs, churches and event planners order from us every day. See <a href="/personal/">print for you</a>.'), ('Can you help me choose?', 'Yes. Our <a href="/help-me-choose/">help me choose</a> tool suggests products in three questions, or call ' + PHONE + ' any time.')])}</div></div></section>{cta_band()}"""
write('/industries/', page('/industries/', 'Print by Industry', 'Printing for restaurants, retail, contractors, clinics, professional services, churches, events, schools, automotive, salons, fitness and real estate across Ontario.', ind_hub, crumbs=[('Industries', None)], og_image='/assets/og/industries.png'), priority='0.8')

for slug, name, blurb, cats, orders, intro in INDUSTRIES:
    if slug == 'real-estate':
        continue  # the real estate hub has its own page
    faqs = [
        (f'What print do {name.lower()} businesses need most?', f'Most start with {", ".join(o.lower() for o in orders[:3])}. Then add {orders[3].lower()} and {orders[4].lower()} as you grow.'),
        ('Can I see prices before I order?', 'Yes. Every product shows its price on every size, stock and quantity, and you can check out as a guest.'),
        ('How fast can I get it?', 'Turnaround shows on every option before you order, usually a few business days plus shipping. Shipping is free anywhere in Ontario.'),
        ('Do you offer pricing for multiple locations?', 'Yes. Business pricing gives your whole team special rates on one account. <a href="/business-pricing/">Ask about business pricing</a>.'),
    ]
    body = f"""<section class="page-head dark"><div class="container split">
  <div>{crumbs_html([('Industries', '/industries/'), (name, None)], True)}<h1>Printing for {esc(name.lower())}</h1><p class="lead">{esc(intro)}</p>
  <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:24px"><a class="btn light" href="/shop/?i={slug}">Shop for {esc(name.lower())}</a><a class="btn ghost-light" href="/help-me-choose/">Help me choose</a></div></div>
  <div><img src="{ph(CAT_BY[cats[0]][4])}" alt="{esc(CAT_BY[cats[0]][2])} for {esc(name.lower())}" width="1000" height="750" fetchpriority="high" style="width:100%;height:auto;border-radius:12px"></div>
</div></section>
<section class="section"><div class="container split" style="align-items:start">
  <div class="prose"><div class="answer"><p><strong>{esc(faqs[0][0])}</strong> {faqs[0][1]}</p></div><h2>What {esc(name.lower())} order most</h2><ul class="ticks">{''.join(f'<li>{esc(o)}</li>' for o in orders)}</ul></div>
  <div class="card flat"><h3>Prices up front, free shipping</h3><p class="muted small">See your price on every option and order as a guest. Shipping is free anywhere in Ontario, and free account holders earn 2% back.</p><a class="btn block" href="/shop/?i={slug}">See products and prices</a><p class="small" style="margin:14px 0 0">Prefer to talk? Call <a href="tel:{PHONE_TEL}">{PHONE}</a>.</p></div>
</div></section>
<section class="section bg-mist"><div class="container"><div class="section-head"><div><p class="kicker">Recommended</p><h2>Products {esc(name.lower())} love.</h2></div><a class="textlink" href="/shop/?i={slug}">See them all</a></div><div class="grid cols-3">{''.join(cat_card(CAT_BY[c]) for c in cats if c in CAT_BY)}</div></div></section>
<section class="section"><div class="container split" style="align-items:start"><div><p class="kicker">Questions</p><h2>Good to know.</h2></div><div>{faq_html(faqs)}</div></div></section>{cta_band()}"""
    schema = [faq_schema(faqs), {'@type': 'Service', 'name': f'Printing for {name.lower()}', 'serviceType': 'Commercial printing', 'provider': {'@id': BASE + '/#org'}, 'areaServed': {'@type': 'State', 'name': 'Ontario'}, 'audience': {'@type': 'BusinessAudience', 'name': name}}]
    write(f'/industries/{slug}/', page(f'/industries/{slug}/', f'Printing for {name}', f'Print for {name.lower()} in Ontario: {", ".join(o.lower() for o in orders[:4])}. Prices online, every file checked and free Ontario shipping.', body,
          schema=schema, crumbs=[('Industries', '/industries/'), (name, None)], og_image='/assets/og/industries.png'), priority='0.8')

# ---------- Local city pages ----------
city_hub = f"""{head_block('Printing across Ontario', 'Order online and get free shipping anywhere in Ontario. Pick your city for local ideas and delivery details.', [('Printing near you', None)], True)}
<section class="section"><div class="container"><div class="answer" style="margin-bottom:32px"><p><strong>Where does EveryPrint deliver?</strong> Everywhere in Canada, with free shipping on every order anywhere in Ontario. You order online, approve your proof and your print arrives at your door or business.</p></div>
<ul class="city-list">{''.join(f'<li><a href="/printing/{s}/">Printing in {esc(n)}</a> <span class="muted small">· {esc(r)}</span></li>' for s, n, r, *_ in CITIES)}</ul></div></section>{cta_band()}"""
write('/printing/', page('/printing/', 'Printing Services Across Ontario', 'Online printing with free shipping anywhere in Ontario: Guelph, Cambridge, Kitchener, Waterloo, Hamilton, Mississauga, Toronto, London, Ottawa and more.', city_hub, crumbs=[('Printing near you', None)], og_image='/assets/og/local.png'), priority='0.8')

for slug, city, region, nearby, note in CITIES:
    faqs = [
        (f'Do you deliver printing to {city}?', f'Yes. Every order ships free to {city} and anywhere else in Ontario, straight to your home or business.'),
        (f'How fast can I get print in {city}?', 'Turnaround is shown on every product before you order, usually a few business days, plus one to three business days for delivery in Ontario.'),
        (f'Do you print for {city} businesses?', f'Yes. We print for shops, restaurants, trades, clinics, churches and real estate agents in {city}, {", ".join(nearby[:3])} and across {region}.'),
        ('How do I reach you about my order?', f'Call {PHONE} any time and Lyn, our AI receptionist, takes your request 24/7, or send a message from our contact page and our team replies within one business day. Every file is checked by our team before it prints.'),
    ]
    tops = ['business-cards', 'postcards', 'signs', 'banners-displays', 'flyers-brochures', 'door-hangers']
    body = f"""<section class="page-head dark"><div class="container">{crumbs_html([('Printing near you', '/printing/'), (city, None)], True)}<h1>Printing in {esc(city)}</h1><p class="lead">Business cards, flyers, postcards, signs and banners for {esc(city)} businesses and families, with prices online and free delivery anywhere in Ontario.</p>
<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:24px"><a class="btn light" href="/shop/">Shop all products</a><a class="btn ghost-light" href="tel:{PHONE_TEL}">Call {PHONE}</a></div></div></section>
<section class="section"><div class="container split" style="align-items:start">
<div class="prose"><div class="answer"><p><strong>Looking for a print shop in {esc(city)}?</strong> EveryPrint prints online and ships free to {esc(city)} and anywhere in Ontario. See your price on every option, upload your file, approve an instant proof and your order arrives at your door.</p></div>
<p>We print for businesses all over {esc(city)}, from {esc(note)}. Whether you need cards for a new hire, signs for a job site or postcards for the neighbourhood, you can order in minutes without driving across town.</p>
<h2>Popular in {esc(city)}</h2><ul class="ticks"><li>Business cards on thick 16pt and premium stocks</li><li>Postcards and door hangers for local neighbourhood marketing</li><li>Coroplast yard signs, A frames and aluminum signs</li><li>Pull up banners and vinyl banners for events and storefronts</li><li>Flyers, menus and brochures</li></ul>
<h2>Also serving</h2><p>{', '.join(esc(n) for n in nearby)} and all of {esc(region)}.</p></div>
<div class="city-facts" style="grid-template-columns:1fr"><div><b>Free Ontario shipping</b>On every order to {esc(city)}, no minimum.</div><div><b>Every file checked twice</b>Instant proof check when you upload, then a real person before it prints.</div><div><b>Answered 24/7</b>Call <a href="tel:{PHONE_TEL}">{PHONE}</a> any time. Our AI receptionist picks up and passes your request to our team.</div></div>
</div></section>
<section class="section bg-mist"><div class="container"><div class="section-head"><div><p class="kicker">Products</p><h2>What {esc(city)} businesses order.</h2></div><a class="textlink" href="/shop/">Shop all</a></div><div class="grid cols-3">{''.join(cat_card(CAT_BY[c]) for c in tops)}</div></div></section>
<section class="section"><div class="container"><div class="section-head"><div><p class="kicker">By industry</p><h2>Print for every {esc(city)} business.</h2></div></div><div class="chip-row">{''.join(f'<a href="/industries/{x[0]}/">{esc(x[1])}</a>' for x in INDUSTRIES)}</div></div></section>
<section class="section bg-mist"><div class="container split" style="align-items:start"><div><p class="kicker">Questions</p><h2>Printing in {esc(city)}: FAQ</h2></div><div>{faq_html(faqs)}</div></div></section>{cta_band()}"""
    schema = [faq_schema(faqs), {'@type': 'Service', 'name': f'Printing services in {city}', 'serviceType': 'Commercial printing', 'provider': {'@id': BASE + '/#org'},
              'areaServed': [{'@type': 'City', 'name': city, 'containedInPlace': {'@type': 'State', 'name': 'Ontario'}}] + [{'@type': 'City', 'name': n} for n in nearby],
              'offers': {'@type': 'Offer', 'description': 'Free shipping anywhere in Ontario', 'priceCurrency': 'CAD'}}]
    write(f'/printing/{slug}/', page(f'/printing/{slug}/', f'Printing in {city}, Ontario', f'Printing in {city}: business cards, flyers, postcards, signs and banners with prices online and free delivery to {city} and across {region}.', body,
          schema=schema, crumbs=[('Printing near you', '/printing/'), (city, None)], og_image='/assets/og/local.png', full_title=f'{city} Printing: Business Cards, Signs, Flyers and Banners | EveryPrint'), priority='0.8')

# ---------- For you (consumers) ----------
pers = f"""<section class="page-head dark"><div class="container split"><div>{crumbs_html([('For you', None)], True)}<h1>Print for you and your family</h1><p class="lead">No business needed. Invitations, holiday cards, calendars, posters and signs for the moments that matter, with prices online and free shipping in Ontario.</p>
<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:24px"><a class="btn light" href="/print/cards-invitations/">Cards and invitations</a><a class="btn ghost-light" href="/help-me-choose/">Help me choose</a></div></div>
<div><img src="{ph('bookmarks-specialty')}" alt="Printed specialty bookmarks and cards" width="1000" height="750" fetchpriority="high" style="width:100%;height:auto;border-radius:12px"></div></div></section>
<section class="section"><div class="container"><div class="grid cols-2">{''.join(f'<div class="card"><h2 style="font-size:26px">{esc(t)}</h2><p class="muted">{esc(b)}</p><div class="chip-row">' + ''.join(f'<a href="/shop/?q={q}">{esc(n)}</a>' for n, q in items) + '</div></div>' for t, b, items in CONSUMER)}</div></div></section>
<section class="section bg-mist"><div class="container split" style="align-items:start"><div><h2>Made easy for everyone</h2><ul class="ticks"><li>Order as a guest, no account needed</li><li>Free templates and an instant proof check</li><li>A real person checks your file before it prints</li><li>Free shipping anywhere in Ontario</li></ul></div>
<div>{faq_html([('Can I order just a few?', 'Many products start at small quantities, like a single sign or 25 invitations. Every quantity and price shows on the product.'), ('Do I need design software?', 'No. Canva works great. Download your design as PDF Print and upload it. Our proof tool checks it instantly.'), ('Can I write on the cards?', 'Choose an uncoated or writable stock so pen ink dries without smudging.')])}</div></div></section>{cta_band()}"""
write('/personal/', page('/personal/', 'Print for You and Your Family', 'Personal printing in Ontario: invitations, holiday and thank you cards, calendars, posters, yard signs and more, with prices online and free Ontario shipping.', pers, crumbs=[('For you', None)], og_image='/assets/og/personal.png'), priority='0.8')

# ---------- Help me choose ----------
wiz_data = json.dumps({g: {'label': l, 'recs': [{'name': n, 'cat': c, 'why': w, 'img': ph(CAT_BY[c][4]), 'shopurl': '/shop/?c=' + CAT_BY[c][5].replace(' ', '%20')} for n, c, w in recs]} for g, l, recs in WIZARD_GOALS})
wiz = f"""{head_block('Help me choose', 'Three quick questions and we will point you to the right product, stock and quantity.', [('Help me choose', None)])}
<section class="section"><div class="container"><div class="chooser" id="wiz">
<div class="wiz-progress" aria-hidden="true"><i id="wiz-bar"></i></div>
<div class="wiz-step" data-step="1"><p class="kicker">Step 1 of 3</p><h2 id="w1">What do you want your print to do?</h2><div class="wiz-opts" role="group" aria-labelledby="w1">{''.join(f'<button type="button" data-goal="{g}" aria-pressed="false">{esc(l)}</button>' for g, l, r in WIZARD_GOALS)}</div></div>
<div class="wiz-step hidden" data-step="2"><p class="kicker">Step 2 of 3</p><h2 id="w2">About how many do you need?</h2><div class="wiz-opts" role="group" aria-labelledby="w2"><button type="button" data-qty="few" aria-pressed="false">Just a few (1 to 50)</button><button type="button" data-qty="some" aria-pressed="false">A good stack (100 to 500)</button><button type="button" data-qty="lots" aria-pressed="false">Lots (1,000 or more)</button><button type="button" data-qty="unsure" aria-pressed="false">Not sure yet</button></div><div class="wiz-nav"><button class="btn secondary small" type="button" data-back>Back</button></div></div>
<div class="wiz-step hidden" data-step="3"><p class="kicker">Step 3 of 3</p><h2 id="w3">When do you need it?</h2><div class="wiz-opts" role="group" aria-labelledby="w3"><button type="button" data-when="soon" aria-pressed="false">As soon as possible</button><button type="button" data-when="week" aria-pressed="false">Within two weeks</button><button type="button" data-when="later" aria-pressed="false">No rush, planning ahead</button></div><div class="wiz-nav"><button class="btn secondary small" type="button" data-back>Back</button></div></div>
<div class="wiz-step hidden" data-step="4" aria-live="polite"><p class="kicker">Your picks</p><h2 id="w-title">Here is what we recommend.</h2><p class="muted" id="w-tip"></p><div class="wiz-results" id="w-results"></div><div class="wiz-nav"><button class="btn secondary small" type="button" data-restart>Start over</button><a class="btn small" href="tel:{PHONE_TEL}">Still unsure? Call {PHONE}</a></div></div>
</div></div></section>
<script>
(function(){{var D={wiz_data};var st={{}},box=document.getElementById('wiz'),bar=document.getElementById('wiz-bar');
function show(n){{box.querySelectorAll('.wiz-step').forEach(function(s){{s.classList.toggle('hidden',s.dataset.step!=String(n));}});bar.style.width=(Math.min(n,3)/3*100)+'%';var h=box.querySelector('[data-step="'+n+'"] h2');if(h){{h.setAttribute('tabindex','-1');h.focus();}}st.step=n;}}
function esc(t){{var d=document.createElement('div');d.textContent=t;return d.innerHTML;}}
function results(){{var g=D[st.goal];var tips={{few:'Small runs cost more per piece, so start with signs or a short run and reorder when you know what works.',some:'This is the sweet spot for most businesses. 250 to 500 keeps the price per piece low without a big stack in the closet.',lots:'Big runs bring the price per piece way down. Check the 1,000 and 2,500 prices on each product.',unsure:'Start smaller the first time. You can reorder the same file in a couple of clicks.'}};var when={{soon:'Need it fast? Pick the shortest turnaround shown on the product, and call us if you have a hard deadline.',week:'Two weeks is plenty for standard turnaround plus free Ontario shipping.',later:'Planning ahead means you can choose any stock or finish without paying for speed.'}};
document.getElementById('w-title').textContent='Best for: '+g.label.toLowerCase();document.getElementById('w-tip').textContent=tips[st.qty]+' '+when[st.when];
document.getElementById('w-results').innerHTML=g.recs.map(function(r){{return '<div class="wiz-rec"><img src="'+r.img+'" alt="" loading="lazy" width="120" height="90"><div><h3>'+esc(r.name)+'</h3><p>'+esc(r.why)+'</p></div><a class="btn small" href="'+r.shopurl+'">See prices</a></div>';}}).join('');show(4);}}
box.addEventListener('click',function(e){{var b=e.target.closest('button');if(!b)return;
if(b.dataset.goal){{st.goal=b.dataset.goal;mark(b);show(2);}}else if(b.dataset.qty){{st.qty=b.dataset.qty;mark(b);show(3);}}else if(b.dataset.when){{st.when=b.dataset.when;mark(b);results();}}else if(b.hasAttribute('data-back')){{show(st.step-1);}}else if(b.hasAttribute('data-restart')){{st={{}};box.querySelectorAll('[aria-pressed]').forEach(function(x){{x.setAttribute('aria-pressed','false')}});show(1);}}}});
function mark(b){{b.parentNode.querySelectorAll('button').forEach(function(x){{x.setAttribute('aria-pressed',String(x===b))}});}}
}})();
</script>
<section class="section bg-mist"><div class="container"><div class="section-head"><div><p class="kicker">Or browse</p><h2>All product categories.</h2></div></div><div class="grid cols-4">{''.join(cat_card(c) for c in CATS)}</div></div></section>"""
write('/help-me-choose/', page('/help-me-choose/', 'Help Me Choose the Right Print', 'Not sure what to print? Answer three quick questions and get product, stock and quantity recommendations for your business or event.', wiz,
      crumbs=[('Help me choose', None)], og_image='/assets/og/help-me-choose.png'), priority='0.8')

# ---------- Accessibility ----------
simple('/accessibility/', 'Accessibility', 'EveryPrint is committed to an accessible website for everyone, in line with the Accessibility for Ontarians with Disabilities Act (AODA) and WCAG 2.1 AA.',
 'Accessibility', 'We want everyone to be able to order print from us, easily.', f"""<section class="section"><div class="container narrow prose">
<p>EveryPrint is committed to meeting the Web Content Accessibility Guidelines (WCAG) 2.1 at level AA and the requirements of the Accessibility for Ontarians with Disabilities Act (AODA).</p>
<h2>What we have built in</h2><ul><li>Keyboard navigation throughout, with visible focus outlines and a skip to content link</li><li>Text alternatives for meaningful images</li><li>Colour contrast that meets AA</li><li>Forms with labels and clear error messages</li><li>A background video that respects reduced motion settings and can be paused</li><li>An accessibility panel (the round button at the bottom left) for larger text, higher contrast, underlined links, a readable font, extra spacing, a bigger cursor and stopping motion</li></ul>
<h2>Need help or found a barrier?</h2><p>Call <a href="tel:{PHONE_TEL}">{PHONE}</a> any time, or email <a href="mailto:{EMAIL}">{EMAIL}</a>. We will help you place your order and fix the problem. Alternate formats of any page are available on request.</p></div></section>""", [('Accessibility', None)], cta=False)

# ---------- Redirects for moved pages ----------
REDIRECTS = {'/industries/real-estate/': '/real-estate/', '/print/real-estate-signs/': '/print/signs/', '/print/real-estate-postcards/': '/print/postcards/',
             '/print/feature-sheets-brochures/': '/print/flyers-brochures/', '/print/brokerage-team-printing/': '/print/stationery/', '/print/magnets-calendars/': '/print/magnets/',
             '/brokerage-pricing/': '/business-pricing/'}
for old, new in REDIRECTS.items():
    write(old, f'<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><title>Moved</title><link rel="canonical" href="{BASE}{new}"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url={new}"><script>location.replace("{new}")</script></head><body><a href="{new}">This page has moved.</a></body></html>', sitemap=False)

# ---------- App pages (shop, account, admin) ----------
APP = [
    ('products', '/shop/', 'Shop Print Products', 'Shop business cards, postcards, flyers, signs, banners, door hangers, magnets and stationery. Prices for everyone and free shipping in Ontario.', False),
    ('product', '/shop/product/', 'Product', 'Order print with prices up front, an instant proof check and free shipping in Ontario.', False),
    ('cart', '/cart/', 'Your Cart', 'Your EveryPrint cart.', True),
    ('checkout', '/checkout/', 'Checkout', 'Secure checkout for your EveryPrint order, with free shipping anywhere in Ontario.', True),
    ('success', '/checkout/success/', 'Thank You', 'Your order is confirmed.', True),
    ('account', '/account/', 'My Account', 'Your orders, credit and profile.', True),
    ('login', '/login/', 'Log In', 'Log in to your EveryPrint account.', False),
    ('register', '/register/', 'Create a Free Account', 'Create a free EveryPrint account to earn 2% back as credit on every order and keep your order history in one place.', False),
    ('reset', '/reset/', 'Reset Password', 'Reset your password.', True),
    ('admin', '/admin/', 'Admin', 'Admin', True),
    ('rep', '/rep/', 'Rep dashboard', 'Your EveryPrint sales rep dashboard: referrals, orders and commission.', True),
]
for name, path, title, desc, noindex in APP:
    raw = open(os.path.join(SRC, 'app', f'{name}.html')).read()
    if name == 'admin':  # the back office is its own full screen app, not wrapped in the site layout
        write(path, raw, sitemap=False)
        continue
    a = raw.index('<div id="site-header"></div>') + len('<div id="site-header"></div>')
    b = raw.index('<div id="site-footer"></div>')
    middle = raw[a:b].strip()
    middle = re.sub(r'^<main[^>]*>', '', middle, count=1)
    middle = re.sub(r'</main>', '', middle, count=1)
    if name in ('login', 'register', 'reset', 'checkout', 'cart', 'account', 'admin', 'products', 'rep', 'success'):
        middle = middle.replace('<div class="container"', '<div class="container"', 1)
    middle = middle.replace('<!--DESIGN_OFFER-->', design_offer(compact=True)).replace('<!--DESIGN_EMAIL-->', DESIGN_EMAIL)
    wrapped = f'<div class="{"section tight" if name not in ("products", "product") else ""}">{middle}</div>'
    scripts = raw[b + len('<div id="site-footer"></div>'):raw.index('</body>')]
    scripts = scripts.replace("chrome('products')", 'chrome()').replace("chrome('cart')", 'chrome()').replace("chrome('account')", 'chrome()').replace("chrome('login')", 'chrome()').replace("chrome('register')", 'chrome()').replace("chrome('admin')", 'chrome()')
    write(path, page(path, title, desc, wrapped, noindex=noindex, scripts=scripts, crumbs=None), sitemap=not noindex, priority='0.8' if name == 'products' else '0.5')

# ---------- 404 ----------
nf = page('/404.html', 'Page not found', 'This page could not be found.', f'''<section class="section"><div class="container narrow"><p class="kicker">404</p><h1>We couldn't find that page.</h1><p class="lead">It may have moved. Try one of these instead.</p>
<div class="grid cols-2" style="margin-top:24px"><a class="card" href="/shop/" style="text-decoration:none">Shop products</a><a class="card" href="/help-me-choose/" style="text-decoration:none">Help me choose</a><a class="card" href="/faq/" style="text-decoration:none">FAQ</a><a class="card" href="/contact/" style="text-decoration:none">Contact us</a></div></div></section>''', noindex=True)
open(os.path.join(ROOT, '404.html'), 'w').write(nf)

# ---------- Sitemap and robots ----------
IMG = {'/': ['hero', 'home-team'], '/real-estate/': ['re-hero']}
def img_tags(p):
    out = ''
    for c in CATS:
        if p == f'/print/{c[0]}/': out += f'<image:image><image:loc>{BASE}{ph(c[4])}</image:loc></image:image>'
    for k in IMG.get(p, []):
        if k in PHOTO and os.path.exists(os.path.join(PHOTOS, PHOTO[k][0] + '.webp')):
            out += f'<image:image><image:loc>{BASE}/assets/photos/{PHOTO[k][0]}.webp</image:loc></image:image>'
    return out
urls = ''.join(f'<url><loc>{BASE}{p}</loc><lastmod>{TODAY}</lastmod><priority>{pr}</priority>{img_tags(p)}</url>' for p, pr in SITEMAP)
open(os.path.join(ROOT, 'sitemap.xml'), 'w').write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">{urls}</urlset>\n')
open(os.path.join(ROOT, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /account/\nDisallow: /checkout/\nDisallow: /cart/\nDisallow: /checkout/success/\nDisallow: /rep/\n\nSitemap: {BASE}/sitemap.xml\n')
print(f'Built {len(SITEMAP)} indexed pages')
