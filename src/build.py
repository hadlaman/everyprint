"""Builds the static site into /public. Run: python3 src/build.py"""
import os, re, json, html, subprocess, textwrap, datetime, markdown
from layout import page, esc, BASE, NAME, EMAIL, CATS, TOOLS, FREEBIES, faq_html, faq_schema, cta_band, head_block, crumbs_html, TODAY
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
    'hero': ('realty-print-group-real-estate-sign-business-cards-postcards', 'Real estate lawn sign in front of a modern Canadian home, with business cards and a postcard printed by Realty Print Group'),
    'cat-business-cards': ('realty-print-group-real-estate-business-cards', 'Thick navy real estate business cards fanned out on a marble desk with a pen and house keys'),
    'cat-real-estate-postcards': ('realty-print-group-just-listed-postcards-mailbox', 'Just Listed real estate postcards with a home photo in a modern mailbox'),
    'cat-real-estate-signs': ('realty-print-group-real-estate-lawn-sign-rider', 'Real estate coroplast lawn sign with a blue rider on a front lawn in autumn'),
    'cat-feature-sheets-brochures': ('realty-print-group-listing-feature-sheets-brochures', 'Listing feature sheets and a folded real estate brochure on a kitchen island'),
    'cat-door-hangers': ('realty-print-group-open-house-door-hanger', 'Open house door hanger with a home photo hanging on the brass handle of a navy front door'),
    'cat-magnets-calendars': ('realty-print-group-real-estate-calendar-magnet', 'Real estate calendar magnet on a stainless steel fridge'),
    'cat-banners-displays': ('realty-print-group-open-house-retractable-banner', 'Retractable banner stand in the foyer of a home during an open house'),
    'cat-brokerage-team-printing': ('realty-print-group-brokerage-team-print-order', 'Brokerage print order: branded boxes and bundled business cards on an office desk'),
    'home-brokerage': ('realty-print-group-print-order-delivery-box', 'Realty Print Group delivery box with business cards, postcards and a rolled banner'),
}
def pic(key, fallback, alt=''):
    # Use the real photo when it exists, otherwise the drawn illustration
    if key in PHOTO and os.path.exists(os.path.join(PHOTOS, PHOTO[key][0] + '.webp')):
        return f'/assets/photos/{PHOTO[key][0]}.webp', PHOTO[key][1]
    return fallback, alt
POSTS.sort(key=lambda p: p['date'], reverse=True)
POST_BY = {p['slug']: p for p in POSTS}
for p in POSTS:
    words = len(re.sub(r'<[^>]+>', ' ', p['body']).split())
    p['mins'] = max(3, round(words / 230))
    p['nice_date'] = datetime.date.fromisoformat(p['date']).strftime('%B %-d, %Y')

# ---------- Images: blog covers and share images ----------
def cover_svg(art, seed):
    tones = [('#E9EFFB', '#C9D7F2'), ('#DCE6F8', '#B9CBEE'), ('#EEF2FA', '#D2DDF3')]
    a, b = tones[seed % 3]
    inner = open(os.path.join(ROOT, 'assets', 'art', f'{art}.svg')).read()
    inner = re.sub(r'^<svg[^>]*>', '', inner).replace('</svg>', '')
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient></defs>
<rect width="800" height="450" fill="url(#bg)"/><path d="M560 0 H800 V450 H480 Z" fill="#133A8C" opacity=".1"/><svg x="160" y="30" width="480" height="390" viewBox="0 0 400 300">{inner}</svg></svg>'''

def og_png(name, title, art, kicker, photo=None):
    lines = textwrap.wrap(title, 26)[:4]
    size = 60 if len(lines) <= 3 else 52
    tspans = ''.join(f'<tspan x="72" dy="{0 if i == 0 else size * 1.12}">{esc(l)}</tspan>' for i, l in enumerate(lines))
    inner = open(os.path.join(ROOT, 'assets', 'art', f'{art}.svg')).read() if art else ''
    inner = re.sub(r'^<svg[^>]*>', '', inner).replace('</svg>', '')
    logo = open(os.path.join(ROOT, 'assets', 'rpg-logo-horizontal-reversed.svg')).read()
    logo = re.sub(r'^<svg[^>]*>', '', logo).replace('</svg>', '')
    lvb = re.search(r'viewBox="([^"]+)"', open(os.path.join(ROOT, 'assets', 'rpg-logo-horizontal-reversed.svg')).read()).group(1)
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#0A1F44"/><path d="M760 0 H1200 V630 H640 Z" fill="#133A8C"/>
<svg x="66" y="58" width="420" height="60" viewBox="{lvb}">{logo}</svg>
<text x="72" y="214" font-family="Schibsted Grotesk" font-weight="700" font-size="26" fill="#8FB0FF">{esc(kicker)}</text>
<text x="72" y="290" font-family="Schibsted Grotesk" font-weight="800" font-size="{size}" fill="#FFFFFF">{tspans}</text>
{f'<clipPath id="pc"><rect x="660" y="120" width="480" height="360" rx="8"/></clipPath><image href="{photo}" x="660" y="120" width="480" height="360" preserveAspectRatio="xMidYMid slice" clip-path="url(#pc)"/>' if photo else (f'<svg x="700" y="150" width="460" height="345" viewBox="0 0 400 300">{inner}</svg>' if inner else '')}
<text x="72" y="572" font-family="Schibsted Grotesk" font-weight="500" font-size="26" fill="#C9D4EC">realtyprintgroup.com</text></svg>'''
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
    ph = os.path.join(PHOTOS, PHOTO[('cat-' + c[0])][0] + '.jpg') if ('cat-' + c[0]) in PHOTO and os.path.exists(os.path.join(PHOTOS, PHOTO['cat-' + c[0]][0] + '.jpg')) else None
    og_png('cat-' + c[0], c[2], c[4], 'Print for real estate agents', ph)
_hp = os.path.join(PHOTOS, PHOTO['hero'][0] + '.jpg')
og_png('og-default', 'Real estate print, priced for agents', 'business-cards', 'Agent pricing and 2% cashback', _hp if os.path.exists(_hp) else None)
og_png('tools', 'Free calculators for Canadian agents', 'brokerage', 'Free tools')
og_png('freebies', 'Free printables for real estate agents', 'feature-sheets', 'Freebies')
subprocess.run(['rsvg-convert', '-w', '180', '-h', '180', '-b', '#FFFFFF', os.path.join(ROOT, 'assets', 'rpg-mark.svg'), '-o', os.path.join(ROOT, 'assets', 'apple-touch-icon.png')], check=True)
subprocess.run(['rsvg-convert', '-w', '600', os.path.join(ROOT, 'assets', 'rpg-logo-stacked.svg'), '-o', os.path.join(ROOT, 'assets', 'rpg-logo-stacked.png')], check=True)

def post_card(p, h='h3'):
    return f'''<a class="post-card" href="/blog/{p['slug']}/" data-cat="{esc(p['cat'])}" data-text="{esc((p['title'] + ' ' + p['desc'] + ' ' + p['cat']).lower())}">
<div class="cover"><img src="/assets/covers/{p['slug']}.svg" alt="" width="800" height="450" loading="lazy"></div>
<div class="meta"><span class="tag">{esc(p['cat'])}</span> · {p['mins']} min read</div>
<{h}>{esc(p['title'])}</{h}><p>{esc(p['desc'])}</p></a>'''

def cat_card(c, h='h3'):
    s, m, pname, short, art, shop = c
    return f'''<a class="cat-card" href="/print/{s}/"><div class="art"><img src="{pic('cat-' + s, f'/assets/art/{art}.svg')[0]}" alt="{esc(pic('cat-' + s, '', '')[1])}" width="400" height="300" loading="lazy"></div>
<div class="body"><{h}>{esc(m.capitalize() if m[0].islower() else m)}</{h}><p>{esc(short)}</p><span class="textlink">Explore {esc(m.lower())}</span></div></a>'''

CHECK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'

# ---------- Home ----------
HOME_FAQ = [
    ('Who can order from Realty Print Group?', 'We print for licensed real estate professionals across Canada: agents, teams and brokerages. Apply once with your brokerage and registration number, and your pricing unlocks as soon as you are approved, usually within one business day.'),
    ('How does the 2% cashback work?', 'Every time an order goes into production, 2% of what you paid for your products is added to your account as credit. Use it at checkout on any future order. See <a href="/cashback/">how cashback works</a>.'),
    ('What if my file isn\'t print ready?', 'Our proof tool checks size, bleed, resolution and the safe zone the moment you upload, and shows you exactly where your piece will be trimmed. Our team reviews every order again before it goes to press.'),
    ('Do you offer brokerage or team pricing?', 'Yes. We set up office pricing that applies to every agent on your team, and every agent still earns their own cashback. See <a href="/brokerage-pricing/">brokerage pricing</a>.'),
    ('Is shipping really free?', 'Yes, anywhere in Ontario, on every order with no minimum. Outside Ontario we charge one flat shipping fee per order, shown at checkout before you pay. Either way, the price you see is the price you pay, plus tax.'),
    ('Where do you ship?', 'Everywhere in Canada, to your office, home or brokerage. Shipping is free anywhere in Ontario, and orders going outside Ontario pay one flat fee per order. Turnaround is shown on every option before you order.'),
    ('Can I see prices before I apply?', 'Pricing is reserved for approved real estate professionals, which is how we keep it sharp. Applying takes about two minutes.'),
]
home = f'''
<section class="hero"><div class="container">
  <div>
    <p class="kicker" style="color:#8FB0FF">Print for Canadian real estate professionals</p>
    <h1>Real estate print that wins the <em>next</em> listing.</h1>
    <p class="lead">Business cards, signs, Just Listed postcards and feature sheets, printed on premium stocks and priced for agents. Built by a team that ran marketing inside a Canadian brokerage.</p>
    <div class="actions"><a class="btn light" href="/register/">Apply for agent pricing</a><a class="btn ghost-light" href="/shop/">Shop all products</a></div>
    <div class="proof-points"><span>{CHECK}Agent only pricing</span><span>{CHECK}2% back on every order</span><span>{CHECK}Every file checked twice</span><span>{CHECK}Free shipping across Ontario</span></div>
  </div>
  <div class="hero-art"><a class="cb-badge" href="#cashback" aria-label="2% cashback on every order"><b>2%</b><span>back on<br>every order</span></a><img class="{'photo' if pic('hero', '')[1] else ''}" src="{pic('hero', '/assets/art/hero.svg')[0]}" alt="{esc(pic('hero', '', 'A real estate lawn sign with a Just Listed rider, a Just Sold postcard and business cards')[1])}" width="1500" height="1001" fetchpriority="high"></div>
</div></section>

<section class="strip" aria-label="Why agents choose us"><div class="container">
  <div class="item"><b>2% cashback</b><span>On every order, as credit for the next one</span></div>
  <div class="item"><b>Brokerage rates</b><span>Office and team pricing on one account</span></div>
  <div class="item"><b>Instant proof check</b><span>Size, bleed and resolution checked on upload</span></div>
  <div class="item"><b>Free shipping</b><span>On every order, anywhere in Ontario</span></div>
</div></section>

<section class="section"><div class="container">
  <div class="section-head"><div><p class="kicker">Print products</p><h2>Everything a listing needs, from first impression to Just Sold.</h2></div><div style="display:flex;gap:18px;flex-wrap:wrap"><a class="textlink" href="/shop/?wizard=1">Not sure what to order? Take the quiz</a><a class="textlink" href="/shop/">Shop all products</a></div></div>
  <div class="grid cols-4">{''.join(cat_card(c) for c in CATS)}</div>
</div></section>

<section class="section bg-mist"><div class="container split">
  <div>
    <p class="kicker">Built inside a brokerage</p>
    <h2>We have sat on your side of the desk.</h2>
    <p>Before Realty Print Group, our team ran marketing for a real estate brokerage. We designed feature sheets the night before a listing launched, rushed sign riders the morning of an open house and watched agents overpay for print that didn't look like their brand.</p>
    <p>So we built the print shop we always wanted: agent pricing, files checked before they print, and a reward for being loyal.</p>
    <ul class="ticks"><li>Pricing reserved for real estate professionals, with brokerage rates for teams</li><li>Every order proofed by software the moment you upload, then by a person before press</li><li>2% back on every order as credit toward the next one</li><li>Free tools, templates and guides that make your marketing easier</li></ul>
    <a class="btn" href="/about/">Our story</a>
  </div>
  <div><img src="{pic('home-brokerage', '/assets/art/brokerage.svg')[0]}" alt="{esc(pic('home-brokerage', '', 'Boxed print order with business cards')[1])}" width="1200" height="900" loading="lazy" style="width:100%;height:auto;border-radius:6px"></div>
</div></section>

<section class="section"><div class="container">
  <div class="section-head"><div><p class="kicker">How it works</p><h2>From upload to your doorstep in four steps.</h2></div><a class="textlink" href="/how-it-works/">Full details</a></div>
  <div class="steps-row">
    <div><h3>Apply once</h3><p>Tell us your brokerage and registration number. Once approved, your agent pricing unlocks.</p></div>
    <div><h3>Choose and upload</h3><p>Pick your product, size, stock and quantity, then drop in your PDF or image.</p></div>
    <div><h3>Approve your proof</h3><p>Our proof tool checks your file and shows exactly how it will be trimmed.</p></div>
    <div><h3>We print and ship</h3><p>Pay securely, we check it again, then it goes to press and ships to you.</p></div>
  </div>
</div></section>

<section class="section bg-midnight"><div class="container split">
  <div>
    <p class="kicker">The proof tool</p>
    <h2>See problems before you pay for them.</h2>
    <p>Upload a PDF, JPG or PNG and our proof tool checks it instantly. It flags a missing bleed, a blurry photo or a phone number too close to the edge, then shows a preview of exactly how your piece will be trimmed.</p>
    <ul class="ticks"><li>Size and bleed checked against the product you chose</li><li>Resolution check for photos and headshots</li><li>Warnings when text sits too close to the trim</li><li>Front and back from one 2 page PDF, plus a free template for every size</li></ul>
  </div>
  <div class="cashback-visual">
    <p style="margin:0;color:#8FB0FF;font-weight:600">File check</p>
    <div class="row"><span>Size is correct with bleed (3.75 × 2.25 in)</span><b style="color:#7DDBA9">Pass</b></div>
    <div class="row"><span>Resolution is great (300 DPI)</span><b style="color:#7DDBA9">Pass</b></div>
    <div class="row"><span>Phone number close to the trim edge</span><b style="color:#FFD27A">Check</b></div>
    <div class="row"><span>Front and back from page 1 and 2</span><b style="color:#7DDBA9">Pass</b></div>
  </div>
</div></section>

<section class="section cb-section" id="cashback"><div class="container">
  <div class="cb-wrap">
    <div class="cb-copy">
      <p class="kicker" style="color:#8FB0FF">Cashback calculator</p>
      <div class="cb-two" aria-hidden="true">2%</div>
      <h2>back on every single order.</h2>
      <p>Every order you place puts 2% of your product total back in your wallet as credit. No points, no hoops, and shipping is free across Ontario. Slide to see what your print is worth to you.</p>
      <div class="cb-chips" role="group" aria-label="Example agents">
        <button type="button" data-cb="150">New agent</button>
        <button type="button" data-cb="600" class="on">Busy solo agent</button>
        <button type="button" data-cb="1500">Farming every month</button>
        <button type="button" data-cb="4000">Team or brokerage</button>
      </div>
    </div>
    <div class="cb-card">
      <label for="cb-range" class="cb-label">Your print spend each month <output id="cb-month">$600</output></label>
      <input type="range" id="cb-range" min="50" max="5000" step="50" value="600" aria-describedby="cb-year-out">
      <div class="cb-scale"><span>$50</span><span>$5,000</span></div>
      <div class="cb-results">
        <div><span>Cashback this year</span><b id="cb-year-out">$144</b></div>
        <div><span>Over 5 years</span><b id="cb-five">$720</b></div>
      </div>
      <div class="cb-meter"><i id="cb-meter"></i></div>
      <p class="cb-note" id="cb-note">That's enough credit to cover a full order of business cards, on us.</p>
      <a class="btn block" href="/register/">Apply free and start earning</a>
      <p class="cb-fine">Cashback is 2% of what you pay for products, added when your order goes to production. <a href="/cashback/">How it works</a></p>
    </div>
  </div>
</div></section>

<section class="section bg-mist"><div class="container">
  <div class="section-head"><div><p class="kicker">Free for agents</p><h2>Tools and freebies you will actually use.</h2><p class="muted">Calculators for buyer meetings, printables for open houses and copy you can paste in seconds. No sign up needed.</p></div><a class="textlink" href="/resources/">All resources</a></div>
  <div class="grid cols-3">
    {''.join(f'<a class="card" style="text-decoration:none;color:inherit" href="/free-tools/{s}/"><h3>{esc(n)}</h3><p class="muted small" style="margin:0 0 12px">{esc(d)}</p><span class="textlink">Open the calculator</span></a>' for s, n, d in TOOLS[:3])}
    {''.join(f'<a class="card" style="text-decoration:none;color:inherit" href="/freebies/{s}/"><h3>{esc(n)}</h3><p class="muted small" style="margin:0 0 12px">{esc(d)}</p><span class="textlink">Get it free</span></a>' for s, n, d in [FREEBIES[0], FREEBIES[4], FREEBIES[6]])}
  </div>
</div></section>

<section class="section"><div class="container">
  <div class="section-head"><div><p class="kicker">From the blog</p><h2>Marketing ideas that win listings.</h2></div><a class="textlink" href="/blog/">Read the blog</a></div>
  <div class="grid cols-3">{''.join(post_card(p) for p in POSTS[:3])}</div>
</div></section>

<section class="section bg-mist"><div class="container split" style="align-items:start">
  <div><p class="kicker">Questions</p><h2>Good to know.</h2><p class="muted">Can't find your answer? <a href="/contact/">Talk to us</a>, a real person will reply.</p></div>
  <div>{faq_html(HOME_FAQ)}</div>
</div></section>
{cta_band()}
'''
write('/', page('/', NAME, 'Real estate printing for Canadian agents: business cards, signs, Just Listed postcards and feature sheets. Agent pricing, instant proof checks and 2% cashback.', home,
     schema=[faq_schema(HOME_FAQ)], full_title='Real Estate Printing for Canadian Agents | Realty Print Group'), priority='1.0')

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
  <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:24px"><a class="btn light" href="/shop/?c={esc(shop)}">Order {esc(m.lower())}</a><a class="btn ghost-light" href="/register/">Apply for pricing</a></div></div>
  <div><img src="{pic('cat-' + s, f'/assets/art/{art}.svg')[0]}" alt="{esc(pic('cat-' + s, '', pname)[1])}" width="1200" height="900" fetchpriority="high" style="width:100%;height:auto;border-radius:6px"></div>
</div></section>
<section class="section"><div class="container split" style="align-items:start">
  <div class="prose">{d['body']}<h2>What agents order most</h2><ul class="ticks">{''.join(f'<li>{esc(x)}</li>' for x in d['popular'])}</ul></div>
  <div><div class="table-wrap"><table><caption class="sr-only">Specifications</caption><tbody>{specs}</tbody></table></div>
  <div class="card flat" style="margin-top:20px"><h3>Agent pricing, free shipping, 2% back</h3><p class="muted small">Approved agents see their price on every option. Shipping is free across Ontario, and every order earns 2% back as credit.</p><a class="btn block" href="/shop/?c={esc(shop)}">See options and prices</a></div></div>
</div></section>
<section class="section bg-mist"><div class="container"><div class="section-head"><div><p class="kicker">Pro tips</p><h2>Get more from your {esc(m.lower())}.</h2></div></div><div class="steps-row" style="grid-template-columns:repeat(3,minmax(0,1fr))">{tips}</div></div></section>
<section class="section"><div class="container split" style="align-items:start"><div><p class="kicker">Questions</p><h2>{esc(m.capitalize())} FAQ</h2></div><div>{faq_html(d['faqs'])}</div></div></section>
<section class="section bg-mist"><div class="container"><div class="section-head"><div><p class="kicker">Learn more</p><h2>Guides for agents.</h2></div><a class="textlink" href="/blog/">All articles</a></div><div class="grid cols-3">{related}</div></div></section>
{cta_band()}'''
    schema = [faq_schema(d['faqs']), {'@type': 'Service', 'name': pname, 'serviceType': 'Commercial printing', 'provider': {'@id': BASE + '/#org'}, 'areaServed': {'@type': 'Country', 'name': 'Canada'}, 'audience': {'@type': 'BusinessAudience', 'name': 'Real estate agents'}, 'description': d['desc']}]
    write(f'/print/{s}/', page(f'/print/{s}/', d['title'], d['desc'], body, schema=schema, crumbs=[('Print products', '/shop/'), (m.capitalize(), None)], og_image=f'/assets/og/cat-{s}.png'), priority='0.9')

# ---------- Blog ----------
cats_list = sorted(set(p['cat'] for p in POSTS))
blog_body = f'''{head_block('Real estate marketing tips for agents', 'Practical, Canadian focused guides on farming, listings, open houses, branding and print. Search or pick a topic.', [('Blog', None)])}
<section class="section tight"><div class="container">
  <div class="search-box"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
  <label class="sr-only" for="q">Search articles</label><input id="q" type="search" placeholder="Search tips, for example postcards, Canva or open house" autocomplete="off"></div>
  <div class="chips" role="group" aria-label="Topics"><button class="active" data-cat="">All topics</button>{''.join(f'<button data-cat="{esc(c)}">{esc(c)}</button>' for c in cats_list)}</div>
  <p class="muted small" id="count" role="status" style="margin:16px 0 0"></p>
  <div class="grid cols-3" id="posts" style="margin-top:24px">{''.join(post_card(p, 'h2') for p in POSTS)}</div>
  <div class="card flat hidden" id="empty" style="margin-top:24px"><p style="margin:0">No articles match that search yet. Try another word, or <a href="/contact/">suggest a topic</a>.</p></div>
</div></section>
{cta_band('Put these ideas to work.', 'Agent pricing on every product, and 2% back on every order.')}
<script>
(function(){{var q=document.getElementById('q'),cards=[].slice.call(document.querySelectorAll('#posts .post-card')),cat='',count=document.getElementById('count'),empty=document.getElementById('empty');
var p=new URLSearchParams(location.search);if(p.get('q'))q.value=p.get('q');
function run(){{var t=q.value.trim().toLowerCase().split(/\\s+/).filter(Boolean),n=0;cards.forEach(function(c){{var ok=(!cat||c.dataset.cat===cat)&&t.every(function(w){{return c.dataset.text.indexOf(w)>-1}});c.classList.toggle('hidden',!ok);if(ok)n++;}});count.textContent=n+' article'+(n===1?'':'s');empty.classList.toggle('hidden',n>0);}}
q.addEventListener('input',run);document.querySelectorAll('.chips button').forEach(function(b){{b.addEventListener('click',function(){{document.querySelectorAll('.chips button').forEach(function(x){{x.classList.toggle('active',x===b)}});cat=b.dataset.cat;run();}});}});run();}})();
</script>'''
write('/blog/', page('/blog/', 'Real Estate Marketing Blog for Agents', 'Searchable real estate marketing tips for Canadian agents: farming, Just Listed postcards, open houses, signs, Canva hacks and print file setup.', blog_body, crumbs=[('Blog', None)],
     schema=[{'@type': 'Blog', 'name': 'Realty Print Group Blog', 'url': BASE + '/blog/', 'publisher': {'@id': BASE + '/#org'}}]), priority='0.8')

md = markdown.Markdown(extensions=['tables', 'toc', 'sane_lists'])
for p in POSTS:
    md.reset()
    html_body = md.convert(textwrap.dedent(p['body']).strip())
    toc = re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', html_body)
    related = [x for x in POSTS if x['slug'] != p['slug'] and x['cat'] == p['cat']][:2]
    related += [x for x in POSTS if x['slug'] != p['slug'] and x not in related][:3 - len(related)]
    body = f'''<header class="article-head"><div class="container">{crumbs_html([('Blog', '/blog/'), (p['cat'], None)])}
<h1>{esc(p['title'])}</h1><div class="meta"><span class="tag">{esc(p['cat'])}</span><span>{p['nice_date']}</span><span>{p['mins']} min read</span><span>By the Realty Print Group team</span></div></div></header>
<div class="container"><div class="article-wrap">
<article class="prose"><img src="/assets/covers/{p['slug']}.svg" alt="" width="800" height="450" style="margin-top:0">{html_body}
<div class="callout" style="margin-top:2.4em"><p><strong>Print it with Realty Print Group.</strong> Agent pricing, instant proof checks and 2% back on every order. <a href="/register/">Apply for pricing</a> or <a href="/shop/">browse products</a>.</p></div></article>
<aside class="toc">{f'<nav aria-label="On this page"><p style="margin:0 0 8px;font-weight:700;color:var(--ink)">On this page</p>' + ''.join(f'<a href="#{i}">{t}</a>' for i, t in toc) + '</nav>' if toc else ''}
<div class="cta-box"><h3>2% back on every order</h3><p>Apply once for agent pricing. Most applications are approved within a business day.</p><a class="btn light small" href="/register/">Apply for pricing</a></div></aside>
</div></div>
<section class="section bg-mist"><div class="container"><div class="section-head"><div><p class="kicker">Keep reading</p><h2>More for agents.</h2></div><a class="textlink" href="/blog/">All articles</a></div><div class="grid cols-3">{''.join(post_card(x) for x in related)}</div></div></section>'''
    schema = [{'@type': 'BlogPosting', 'headline': p['title'], 'description': p['desc'], 'datePublished': p['date'], 'dateModified': p['date'], 'image': BASE + p['og'],
               'author': {'@type': 'Organization', 'name': NAME, 'url': BASE + '/'}, 'publisher': {'@id': BASE + '/#org'}, 'mainEntityOfPage': BASE + f"/blog/{p['slug']}/", 'articleSection': p['cat']}]
    write(f"/blog/{p['slug']}/", page(f"/blog/{p['slug']}/", p['title'], p['desc'], body, schema=schema, crumbs=[('Blog', '/blog/'), (p['title'], None)], og_image=p['og'], og_type='article'), priority='0.7')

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
<div class="cta-box"><h3>Need it printed?</h3><p>Turn your checklists into branded handouts and leave behinds, with agent pricing and 2% back.</p><a class="btn light small" href="/shop/">Shop products</a></div></aside>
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

simple('/how-it-works/', 'How It Works', 'How ordering real estate print works at Realty Print Group: apply for agent pricing, choose and upload, approve your proof, pay and earn 2% cashback.',
 'How it works', 'Four simple steps, and real people behind every one of them.', f'''
<section class="section"><div class="container"><div class="steps-row">
<div><h3>Apply for agent pricing</h3><p>Register with your brokerage, city and registration number. We review every application, usually within one business day, and your prices unlock automatically.</p></div>
<div><h3>Choose and upload</h3><p>Pick your product, size, stock, finish and quantity. Upload a print ready PDF or a high resolution image. Need a starting point? Download a free template on any product.</p></div>
<div><h3>Approve your proof</h3><p>The proof tool checks size, bleed, resolution and the safe zone instantly and previews exactly how your piece will be trimmed. Approve it, add it to your cart.</p></div>
<div><h3>Pay, print and earn</h3><p>Pay securely with PayPal or a card. We review your files again, send them to press and ship to your door for free. 2% of your product total comes back as credit.</p></div>
</div></div></section>
<section class="section bg-mist"><div class="container split" style="align-items:start"><div><h2>What happens after you pay</h2><p>Every order is reviewed by a person before it goes to production. If we spot something the proof tool can't, like a typo in your phone number or a brokerage name that doesn't match, we contact you before printing. You can follow each order's status in your account, from review to production to shipped with tracking.</p></div>
<div>{faq_html([('How long does printing take?', 'Turnaround depends on the product and is shown on each option before you order. Delivery time is added on top, and shipping is free anywhere in Ontario.'), ('Can I change my order after paying?', 'Contact us right away. If your order hasn\'t gone to production yet, we can usually update files or cancel it for a full refund.'), ('What file types can I upload?', 'PDF is best. High resolution JPG and PNG files also work. The proof tool tells you instantly if a file is not suitable.')])}</div></div></section>''', [('How it works', None)])

simple('/cashback/', '2% Cashback on Every Order', 'Earn 2% cashback on every real estate print order with Realty Print Group. Credit is added when your order goes into production and can be used at checkout.',
 '2% back on every order', 'A thank you for every order you place, credited automatically and ready for your next one.', f'''
<section class="section"><div class="container split" style="align-items:start">
<div class="prose"><h2>How it works</h2><ol><li>Place any order as usual.</li><li>When your order goes into production, 2% of what you paid for your products is added to your account as credit.</li><li>At checkout, tick "Use my cashback credit" to apply your balance. If your credit covers the whole order, there is nothing to pay.</li></ol>
<h2>The fine print, in plain English</h2><ul><li>Cashback is calculated on the products you paid for, after any credit you used, before tax and shipping.</li><li>Credit has no cash value and can't be transferred, but it never sits idle: every order can use it.</li><li>If an order is cancelled, the cashback for that order is removed and any credit you used on it is returned.</li><li>You can see every credit and redemption in your account wallet.</li></ul></div>
<div class="cashback-visual" style="background:var(--midnight)"><p style="margin:0;color:#8FB0FF;font-weight:600">Example</p><div class="row"><span>Order of postcards and signs</span><b>$500.00</b></div><div class="row"><span>Cashback earned</span><b>$10.00</b></div><div class="row"><span>Twelve orders like this</span><b>$120.00 credit</b></div></div>
</div></section>''', [('2% cashback', None)])

simple('/brokerage-pricing/', 'Brokerage and Team Pricing', 'Office pricing for real estate brokerages and teams: one account, consistent branding, special rates for every agent and 2% cashback on every order.',
 'Brokerage and team pricing', 'Special rates for your whole office, applied automatically when your agents log in.', f'''
<section class="section"><div class="container split" style="align-items:start">
<div class="prose"><h2>Built for offices</h2><p>We ran marketing inside a brokerage, so we know how messy print can get: different versions of the logo, the brokerage name missing from a postcard, and invoices nobody can reconcile. Brokerage pricing fixes that.</p>
<ul><li>Office wide rates for every approved agent</li><li>Consistent, compliant branding on every order</li><li>Each agent keeps their own login, order history and 2% cashback</li><li>New agent starter kits and sign programs</li><li>Free bundling in bands of 100 on postcard orders of 500 or more for Partner accounts, ready to hand out to your team or door knock</li><li>A real person who knows your account</li></ul></div>
<div class="card"><h3>Request brokerage pricing</h3><p class="muted small">Tell us about your office and what you order most. We will reply within one business day.</p>
<form class="form" name="brokerage" method="POST" data-netlify="true" netlify-honeypot="company2" action="/thanks/"><input type="hidden" name="form-name" value="brokerage"><p class="hidden"><label>Leave empty <input name="company2"></label></p>
<div><label for="b-name">Your name</label><input id="b-name" name="name" type="text" required autocomplete="name"></div>
<div><label for="b-brok">Brokerage</label><input id="b-brok" name="brokerage" type="text" required autocomplete="organization"></div>
<div class="row"><div><label for="b-email">Email</label><input id="b-email" name="email" type="email" required autocomplete="email"></div><div><label for="b-agents">Number of agents</label><input id="b-agents" name="agents" type="number" min="1"></div></div>
<div><label for="b-msg">What does your office order most?</label><textarea id="b-msg" name="message"></textarea></div>
<button class="btn" type="submit">Request pricing</button></form></div>
</div></section>''', [('Brokerage pricing', None)])

simple('/about/', 'About Us', 'Realty Print Group was built by a team that ran marketing inside a Canadian real estate brokerage. Professional print, agent pricing and 2% cashback.',
 'Built by brokerage marketers, for agents', 'We know what agents order, how fast they need it and what it should cost, because we were there.', f'''
<section class="section"><div class="container split">
<div class="prose"><p>Realty Print Group started with a simple frustration. While running marketing for a real estate brokerage, we watched talented agents spend too much on print that didn't represent them well, wait too long for it and hope the files were right.</p>
<p>We knew there was a better way. Agents deserve pricing that respects their budget, print that looks as professional as they are and a partner who understands the rush of a listing launch.</p>
<p>So we built it: a print company only for real estate professionals, with a proof tool that catches problems before you pay, agent and brokerage pricing, and a reward on every order.</p>
<blockquote>Every agent deserves marketing that looks like a top producer's.</blockquote>
<h2>What we believe</h2><ul><li><strong>People over profit.</strong> Fair pricing and honest advice, even when it means a smaller order.</li><li><strong>Get it right the first time.</strong> Every file is checked by software and by a person.</li><li><strong>Make agents better marketers.</strong> That is why our guides, tools and printables are free.</li></ul></div>
<div><img src="/assets/art/hero.svg" alt="" width="1000" height="720" style="width:100%;height:auto;background:var(--midnight);border-radius:4px;padding:24px"></div>
</div></section>''', [('About', None)])

FAQS_ALL = HOME_FAQ + [
    ('What does it cost to open an account?', 'Nothing. Accounts are free for approved real estate professionals.'),
    ('Can I order without a file?', 'Right now we print from your files. Use our free templates and <a href="/blog/canva-hacks-for-real-estate-agents/">Canva guide</a> to create one, or contact us if you need design help.'),
    ('What payment methods do you accept?', 'We accept PayPal and major credit and debit cards through PayPal\'s secure checkout. You do not need a PayPal account to pay by card.'),
    ('Do you charge tax?', 'Yes. HST or GST is charged based on the province you ship to and shown before you pay.'),
    ('What if something is wrong with my order?', 'If there is a printing error on our side, we will reprint it. Let us know within 7 days of delivery with photos. See our <a href="/refunds/">refunds and reprints policy</a>.'),
]
simple('/faq/', 'Frequently Asked Questions', 'Answers about Realty Print Group: agent accounts, pricing, 2% cashback, proofs, file setup, payment, tax, shipping and reprints.',
 'Frequently asked questions', 'Everything agents ask us, in one place.', f'<section class="section"><div class="container narrow">{faq_html(FAQS_ALL)}</div></section>', [('FAQ', None)], schema=[faq_schema(FAQS_ALL)])

simple('/contact/', 'Contact Us', 'Contact Realty Print Group about real estate print orders, brokerage pricing or your account. A real person replies within one business day.',
 'Talk to a real person', 'Questions about an order, pricing or a file? Send us a note and we will reply within one business day.', f'''
<section class="section"><div class="container split" style="align-items:start">
<form class="card form" name="contact" method="POST" data-netlify="true" netlify-honeypot="company3" action="/thanks/"><input type="hidden" name="form-name" value="contact"><p class="hidden"><label>Leave empty <input name="company3"></label></p>
<div class="row"><div><label for="c-name">Name</label><input id="c-name" name="name" type="text" required autocomplete="name"></div><div><label for="c-email">Email</label><input id="c-email" name="email" type="email" required autocomplete="email"></div></div>
<div class="row"><div><label for="c-brok">Brokerage</label><input id="c-brok" name="brokerage" type="text" autocomplete="organization"></div><div><label for="c-topic">Topic</label><select id="c-topic" name="topic"><option>Question about an order</option><option>Pricing or my account</option><option>Brokerage or team pricing</option><option>File or design help</option><option>Something else</option></select></div></div>
<div><label for="c-msg">Message</label><textarea id="c-msg" name="message" required></textarea></div>
<button class="btn" type="submit">Send message</button></form>
<div class="prose"><h2>Other ways to reach us</h2><p>Email: <a href="mailto:{EMAIL}">{EMAIL}</a></p><p>Existing order? Log in to <a href="/account/">your account</a> to see its status and tracking.</p><h3>Quick answers</h3><ul><li><a href="/faq/">Frequently asked questions</a></li><li><a href="/blog/print-file-setup-bleed-safe-zone-resolution/">How to set up a print file</a></li><li><a href="/cashback/">How cashback works</a></li></ul></div>
</div></section>''', [('Contact', None)])

simple('/thanks/', 'Thank You', 'Thanks for getting in touch with Realty Print Group.', 'Thank you!', 'We have your message and will reply within one business day.',
 '<section class="section"><div class="container"><a class="btn" href="/">Back to home</a> <a class="btn secondary" href="/blog/">Read the blog</a></div></section>', [('Thank you', None)], cta=False, noindex=True)

LEGAL_NOTE = f'<p class="muted small">Last updated {datetime.date.today().strftime("%B %-d, %Y")}. Questions about this policy? Email <a href="mailto:{EMAIL}">{EMAIL}</a>.</p>'
simple('/terms/', 'Terms of Service', 'Terms of service for using the Realty Print Group website and ordering print.', 'Terms of service', '', f'''<section class="section"><div class="container narrow prose">{LEGAL_NOTE}
<h2>Who can order</h2><p>Accounts are for licensed real estate professionals and brokerages in Canada. We may approve or decline any application and close accounts that misuse the service.</p>
<h2>Your files and content</h2><p>You are responsible for the content you upload, including spelling, contact details, pricing, photos and compliance with your regulator's advertising rules. You confirm you have the right to use every image, logo and text in your files. We may refuse to print content that is unlawful, misleading or infringes others' rights.</p>
<h2>Proofs</h2><p>Our proof tool checks technical aspects of your file. It does not check spelling, accuracy or regulatory compliance. When you approve a proof, you confirm the order is ready to print exactly as shown.</p>
<h2>Prices and payment</h2><p>Prices are in Canadian dollars and shown to approved accounts. Shipping within Ontario is free. Orders shipping outside Ontario pay one flat shipping fee per order, shown before payment. Applicable taxes are shown before payment. Payment is processed securely by PayPal.</p>
<h2>Cashback credit</h2><p>Cashback credit is earned and redeemed as described on our <a href="/cashback/">cashback page</a>. Credit has no cash value, is not transferable and may be adjusted if an order is cancelled or refunded. We may change the cashback program with notice; credit already earned will be honoured.</p>
<h2>Production and delivery</h2><p>Turnaround times are estimates. We are not responsible for delays caused by carriers, weather or events outside our control. Risk passes to you on delivery.</p>
<h2>Reprints and refunds</h2><p>See our <a href="/refunds/">refunds and reprints policy</a>.</p>
<h2>Limitation of liability</h2><p>To the extent permitted by law, our liability for any order is limited to the amount you paid for that order. We are not liable for indirect or consequential losses, such as lost business.</p>
<h2>Governing law</h2><p>These terms are governed by the laws of Ontario and the federal laws of Canada that apply there.</p></div></section>''', [('Terms', None)], cta=False)

simple('/privacy/', 'Privacy Policy', 'How Realty Print Group collects, uses and protects personal information, in line with Canadian privacy law.', 'Privacy policy', '', f'''<section class="section"><div class="container narrow prose">{LEGAL_NOTE}
<p>We respect your privacy and handle personal information in line with Canada's Personal Information Protection and Electronic Documents Act (PIPEDA).</p>
<h2>What we collect</h2><ul><li>Account details: name, email, phone, brokerage, city and registration number.</li><li>Order details: shipping address, files you upload, proofs and order history.</li><li>Payment confirmation from PayPal. We never see or store your full card number.</li><li>Messages you send us through forms or email.</li><li>Basic technical data needed to run the site securely.</li></ul>
<h2>How we use it</h2><ul><li>To review your application and run your account.</li><li>To print, ship and support your orders, including sending files to our production partners.</li><li>To track your cashback credit.</li><li>To send account and order messages. Marketing emails are only sent with your consent, and you can unsubscribe at any time.</li></ul>
<h2>Who we share it with</h2><p>We share only what is needed with service providers who help us run the business: our database and hosting providers, PayPal for payments, print production partners and shipping carriers. Some providers may store data outside Canada. We do not sell personal information.</p>
<h2>Your files</h2><p>Uploaded artwork is stored privately and is only accessible to you and our team. We keep files so you can reorder easily; ask us anytime to delete them.</p>
<h2>Your choices</h2><p>You can ask to see, correct or delete your personal information by emailing <a href="mailto:{EMAIL}">{EMAIL}</a>. We keep order records as long as required for tax and accounting purposes.</p>
<h2>Cookies and storage</h2><p>We use your browser's storage to keep you logged in and remember your cart. We do not use advertising cookies.</p></div></section>''', [('Privacy', None)], cta=False)

simple('/refunds/', 'Refunds and Reprints Policy', 'Realty Print Group refunds, cancellations and reprints policy for custom real estate print orders.', 'Refunds and reprints', 'Custom print is made just for you, so here is exactly how we handle problems.', f'''<section class="section"><div class="container narrow prose">{LEGAL_NOTE}
<h2>Cancelling an order</h2><p>If your order hasn't been sent to production, contact us and we will cancel it for a full refund. Once production has started, orders can't be cancelled.</p>
<h2>If we made a mistake</h2><p>If your order arrives with a printing defect, damage from shipping or doesn't match your approved proof, we will reprint it at no cost or refund you. Email us within 7 days of delivery with your order number and clear photos.</p>
<h2>If the file had a problem</h2><p>We print exactly what you approve. Errors in approved files, such as spelling mistakes, wrong phone numbers, low resolution images you chose to print or content too close to the trim after a warning, are not eligible for a free reprint. We are always happy to help you reorder quickly.</p>
<h2>Colour</h2><p>Screens and printers show colour differently, and slight variation between screens and print, or between print runs, is normal and not a defect.</p>
<h2>Cashback on refunds</h2><p>When an order is cancelled or refunded, the cashback earned on it is removed, and any credit you used on it is returned to your wallet.</p></div></section>''', [('Refunds and reprints', None)], cta=False)

# ---------- App pages (shop, account, admin) ----------
APP = [
    ('products', '/shop/', 'Shop Real Estate Print', 'Shop real estate print products: business cards, postcards, signs, feature sheets, door hangers, magnets and banners. Agent pricing and 2% cashback.', False),
    ('product', '/shop/product/', 'Product', 'Order real estate print with agent pricing, an instant proof check and 2% cashback.', False),
    ('cart', '/cart/', 'Your Cart', 'Your Realty Print Group cart.', True),
    ('checkout', '/checkout/', 'Checkout', 'Secure checkout.', True),
    ('account', '/account/', 'My Account', 'Your orders, cashback wallet and profile.', True),
    ('login', '/login/', 'Log In', 'Log in to your Realty Print Group agent account.', False),
    ('register', '/register/', 'Apply for Agent Pricing', 'Apply for a Realty Print Group agent account to unlock agent pricing and earn 2% cashback on every order.', False),
    ('reset', '/reset/', 'Reset Password', 'Reset your password.', True),
    ('admin', '/admin/', 'Admin', 'Admin', True),
    ('rep', '/rep/', 'Rep dashboard', 'Rep dashboard', True),
]
for name, path, title, desc, noindex in APP:
    raw = open(os.path.join(SRC, 'app', f'{name}.html')).read()
    a = raw.index('<div id="site-header"></div>') + len('<div id="site-header"></div>')
    b = raw.index('<div id="site-footer"></div>')
    middle = raw[a:b].strip()
    middle = re.sub(r'^<main[^>]*>', '', middle, count=1)
    middle = re.sub(r'</main>', '', middle, count=1)
    if name in ('login', 'register', 'reset', 'checkout', 'cart', 'account', 'admin', 'products', 'rep'):
        middle = middle.replace('<div class="container"', '<div class="container"', 1)
    wrapped = f'<div class="{"section tight" if name not in ("products", "product") else ""}">{middle}</div>'
    scripts = raw[b + len('<div id="site-footer"></div>'):raw.index('</body>')]
    scripts = scripts.replace("chrome('products')", 'chrome()').replace("chrome('cart')", 'chrome()').replace("chrome('account')", 'chrome()').replace("chrome('login')", 'chrome()').replace("chrome('register')", 'chrome()').replace("chrome('admin')", 'chrome()')
    write(path, page(path, title, desc, wrapped, noindex=noindex, scripts=scripts, crumbs=None), sitemap=not noindex, priority='0.8' if name == 'products' else '0.5')

# ---------- 404 ----------
nf = page('/404.html', 'Page not found', 'This page could not be found.', f'''<section class="section"><div class="container narrow"><p class="kicker">404</p><h1>We couldn't find that page.</h1><p class="lead">It may have moved. Try one of these instead.</p>
<div class="grid cols-2" style="margin-top:24px"><a class="card" href="/shop/" style="text-decoration:none">Shop products</a><a class="card" href="/blog/" style="text-decoration:none">Read the blog</a><a class="card" href="/free-tools/" style="text-decoration:none">Free tools</a><a class="card" href="/contact/" style="text-decoration:none">Contact us</a></div></div></section>''', noindex=True)
open(os.path.join(ROOT, '404.html'), 'w').write(nf)

# ---------- Sitemap and robots ----------
IMG = {'/': ['hero', 'home-brokerage']}
for c in CATS: IMG[f'/print/{c[0]}/'] = ['cat-' + c[0]]
def img_tags(p):
    out = ''
    for k in IMG.get(p, []):
        if k in PHOTO and os.path.exists(os.path.join(PHOTOS, PHOTO[k][0] + '.webp')):
            out += f'<image:image><image:loc>{BASE}/assets/photos/{PHOTO[k][0]}.webp</image:loc></image:image>'
    return out
urls = ''.join(f'<url><loc>{BASE}{p}</loc><lastmod>{TODAY}</lastmod><priority>{pr}</priority>{img_tags(p)}</url>' for p, pr in SITEMAP)
open(os.path.join(ROOT, 'sitemap.xml'), 'w').write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">{urls}</urlset>\n')
open(os.path.join(ROOT, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /account/\nDisallow: /checkout/\nDisallow: /cart/\nDisallow: /api/\nDisallow: /rep/\nDisallow: /email-signature.html\n\nSitemap: {BASE}/sitemap.xml\n')
print(f'Built {len(SITEMAP)} indexed pages')
