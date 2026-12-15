"""Shared layout: head with SEO tags, header with mega menus, footer."""
import json, html as H, datetime
import hashlib as _h, os as _os
_PUB = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'public')
ASSET_V = _h.md5((open(_os.path.join(_PUB, 'css', 'styles.css'), 'rb').read() + open(_os.path.join(_PUB, 'js', 'site.js'), 'rb').read())).hexdigest()[:10]

BASE = 'https://everyprint.ca'
NAME = 'EveryPrint'
EMAIL = 'hello@everyprint.ca'
ADDRESS = '42 Carden Street, Guelph, ON N1H 3A2'
YEAR = datetime.date.today().year
TODAY = datetime.date.today().isoformat()
SUPABASE_URL = 'https://nhgxheotxqiaolfzxkvz.supabase.co'
SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5oZ3hoZW90eHFpYW9sZnp4a3Z6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwMDkzOTEsImV4cCI6MjExMTU4NTM5MX0.wNNpNrK9MY0csQJYk2PhP8aX3p2EXdTVnkSCW6KXZwU'

esc = lambda s: H.escape(str(s or ''), quote=True)

CATS = [
    # slug, menu name, page name, short, art, shop category
    ('business-cards', 'Business cards', 'Business Cards', 'Thick premium stocks and finishes that feel established.', 'business-cards', 'Business Cards'),
    ('postcards', 'Postcards and mailers', 'Postcards and Direct Mail', 'Promos, announcements and Canada Post mailers.', 'postcards', 'Postcards'),
    ('flyers-brochures', 'Flyers and brochures', 'Flyers, Sell Sheets and Brochures', 'Menus, sell sheets and folded brochures on 100lb paper.', 'feature-sheets', 'Flyers and Brochures'),
    ('signs', 'Signs', 'Signs and A Frames', 'Coroplast, aluminum, foam board and sidewalk A frames.', 'signs', 'Signs'),
    ('banners-displays', 'Banners and displays', 'Banners and Event Displays', 'Pull up banners, vinyl banners and table covers.', 'banners', 'Banners'),
    ('door-hangers', 'Door hangers', 'Door Hangers', 'Reach every home on the street without postage.', 'door-hangers', 'Door Hangers'),
    ('magnets-calendars', 'Magnets and calendars', 'Magnets and Calendars', 'Stay on the fridge, and top of mind, all year.', 'magnets', 'Magnets'),
    ('stationery', 'Stationery', 'Letterhead, Folders and Notepads', 'Letterhead, presentation folders and notepads.', 'brokerage', 'Stationery'),
]

TOOLS = [
    ('mortgage-calculator', 'Mortgage payment calculator', 'Canadian payments with semi-annual compounding.'),
    ('land-transfer-tax-calculator', 'Land transfer tax calculator', 'Ontario and Toronto, with first-time buyer rebates.'),
    ('cmhc-insurance-calculator', 'CMHC insurance calculator', 'Minimum down payment and default insurance premium.'),
    ('affordability-calculator', 'Affordability calculator', 'What a buyer could qualify for under the stress test.'),
    ('commission-calculator', 'Commission calculator', 'Your take home after split, fees and HST.'),
]

FREEBIES = [
    ('open-house-sign-in-sheet', 'Open house sign-in sheet', 'Printable, with your listing address on top.'),
    ('listing-launch-checklist', 'Listing launch checklist', 'Every step from signed listing to first showing.'),
    ('seller-home-prep-checklist', 'Seller home prep checklist', 'A client-ready list to hand your sellers.'),
    ('buyer-consultation-checklist', 'Buyer consultation checklist', 'Run a confident first meeting with buyers.'),
    ('social-media-caption-bank', 'Social media caption bank', 'Thirty captions you can copy in one click.'),
    ('real-estate-scripts', 'Prospecting scripts', 'Expired, FSBO, circle and open house follow up.'),
    ('farming-calendar', '12 month farming calendar', 'A postcard plan for every month of the year.'),
]

ICON_CHEV = '<svg class="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
ICON_CART = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.4a1 1 0 0 0 1 .8h9.7a1 1 0 0 0 1-.8L21 7H6"/></svg>'
ICON_MENU = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'

def sicon(path):
    return f'<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#1446F5" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{path}</svg>'
ICONS = {
    'blog': sicon('<path d="M4 4h12l4 4v12H4z"/><path d="M8 10h8M8 14h8M8 18h5"/>'),
    'canva': sicon('<circle cx="12" cy="12" r="9"/><path d="M15 9.5a4 4 0 1 0 0 5"/>'),
    'file': sicon('<path d="M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4"/><rect x="7" y="7" width="10" height="10"/>'),
    'calc': sicon('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M8 18h2M12 18h4"/>'),
    'gift': sicon('<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9M12 8v13M12 8c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1"/>'),
    'info': sicon('<circle cx="12" cy="12" r="9"/><path d="M12 8h0M11 12h1v5h1"/>'),
}

def nav_html():
    cats = ''.join(f'''<a class="mega-link" href="/print/{s}/"><span class="ico"><img src="/assets/art/{a}.svg" alt="" width="40" height="30" loading="lazy"></span><span><b>{esc(m)}</b><span>{esc(short)}</span></span></a>''' for s, m, p, short, a, c in CATS)
    tools = ''.join(f'<li><a href="/free-tools/{s}/">{esc(n)}</a></li>' for s, n, d in TOOLS)
    frees = ''.join(f'<li><a href="/freebies/{s}/">{esc(n)}</a></li>' for s, n, d in FREEBIES[:5])
    return f'''
<a class="skip" href="#main">Skip to content</a>
<div class="topbar"><div class="container"><span><b>Free shipping</b> anywhere in Ontario &nbsp;·&nbsp; <b>No account needed</b> to order</span><span>Questions? <a href="mailto:{EMAIL}">{EMAIL}</a></span></div></div>
<header class="site-header">
  <div class="container bar">
    <a class="logo" href="/" aria-label="{NAME} home"><img src="/assets/ep-logo-horizontal.svg" alt="{NAME}" width="215" height="40"></a>
    <button class="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="main-nav">{ICON_MENU}</button>
    <nav class="nav" id="main-nav" aria-label="Main">
      <div class="has-mega">
        <button type="button" aria-expanded="false">Products {ICON_CHEV}</button>
        <div class="mega"><div class="container">
          <div class="mega-grid">{cats}</div>
          <div class="mega-feature"><h3>Prices for everyone</h3><p>See your price on every option, check your file instantly and order as a guest. A free account adds 2% back on every order.</p><a class="btn light small" href="/shop/">Shop all products</a></div>
        </div></div>
      </div>
      <div class="has-mega">
        <button type="button" aria-expanded="false">Real estate {ICON_CHEV}</button>
        <div class="mega"><div class="container" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) minmax(0,1.1fr)">
          <div class="mega-col"><h4>For agents</h4>
            <a class="mega-link" href="/real-estate/"><span class="ico">{ICONS['info']}</span><span><b>Real estate print</b><span>Signs, feature sheets and farming mail.</span></span></a>
            <a class="mega-link" href="/blog/"><span class="ico">{ICONS['blog']}</span><span><b>Agent marketing blog</b><span>Tips that win listings.</span></span></a>
            <a class="mega-link" href="/business-pricing/"><span class="ico">{ICONS['calc']}</span><span><b>Brokerage and team pricing</b><span>One account for the office.</span></span></a>
          </div>
          <div class="mega-col mega-list"><h4>Free tools</h4><ul class="mega-ul">{tools}<li><a class="textlink" href="/free-tools/">All free tools</a></li></ul></div>
          <div class="mega-col mega-list"><h4>Freebies</h4><ul class="mega-ul">{frees}<li><a class="textlink" href="/freebies/">All freebies</a></li></ul></div>
          <div class="mega-feature"><h3>Realty Print Group is now EveryPrint</h3><p>Same team, same agent friendly print, now open to every business.</p><a class="btn light small" href="/real-estate/">Real estate print</a></div>
        </div></div>
      </div>
      <div class="has-mega">
        <button type="button" aria-expanded="false">Why EveryPrint {ICON_CHEV}</button>
        <div class="mega"><div class="container">
          <div class="mega-grid">
            <a class="mega-link" href="/how-it-works/"><span class="ico">{ICONS['info']}</span><span><b>How it works</b><span>Choose, upload, proof, done.</span></span></a>
            <a class="mega-link" href="/cashback/"><span class="ico">{ICONS['gift']}</span><span><b>2% back</b><span>Credit on every order, free account.</span></span></a>
            <a class="mega-link" href="/business-pricing/"><span class="ico">{ICONS['calc']}</span><span><b>Business pricing</b><span>Bulk, team and repeat orders.</span></span></a>
            <a class="mega-link" href="/about/"><span class="ico">{ICONS['info']}</span><span><b>About us</b><span>A Guelph print company.</span></span></a>
            <a class="mega-link" href="/faq/"><span class="ico">{ICONS['blog']}</span><span><b>FAQ</b><span>Pricing, proofs, shipping.</span></span></a>
            <a class="mega-link" href="/contact/"><span class="ico">{ICONS['file']}</span><span><b>Contact</b><span>Talk to a real person.</span></span></a>
          </div>
          <div class="mega-feature"><h3>Ordering for a team?</h3><p>Set up business pricing for your whole company on one account.</p><a class="btn light small" href="/business-pricing/">See business pricing</a></div>
        </div></div>
      </div>
      <a href="/shop/" data-nav="shop">Shop</a>
      <div class="actions" data-auth-links>
        <a href="/login/" class="btn secondary small">Log in</a>
        <a href="/shop/" class="btn small">Shop now</a>
      </div>
      <a href="/cart/" class="cart-link" aria-label="Cart">{ICON_CART}<span class="badge hidden" data-cart-count>0</span></a>
    </nav>
  </div>
</header>'''

def footer_html():
    cats = ''.join(f'<li><a href="/print/{s}/">{esc(m)}</a></li>' for s, m, *_ in CATS)
    return f'''
<footer class="site-footer">
  <div class="container">
    <div class="cols">
      <div class="brand">
        <img src="/assets/ep-logo-horizontal-reversed.svg" alt="{NAME}" width="236" height="44" loading="lazy">
        <p>Print for every business, from business cards to banners. Prices for everyone, every file checked by a person and free shipping anywhere in Ontario.</p>
        <form class="newsletter" data-form="tips">
          <p class="hidden"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></p>
          <label class="sr-only" for="tips-email">Email for print tips</label>
          <input id="tips-email" type="email" name="email" placeholder="Your email for monthly print tips" required>
          <button class="btn small" type="submit">Join</button>
        </form>
      </div>
      <div><h4>Products</h4><ul>{cats}</ul></div>
      <div><h4>Real estate</h4><ul><li><a href="/real-estate/">Real estate print</a></li><li><a href="/blog/">Agent marketing blog</a></li><li><a href="/free-tools/">Free calculators</a></li><li><a href="/freebies/">Freebies</a></li><li><a href="/resources/">All resources</a></li></ul></div>
      <div><h4>Company</h4><ul><li><a href="/about/">About us</a></li><li><a href="/how-it-works/">How it works</a></li><li><a href="/cashback/">2% back</a></li><li><a href="/business-pricing/">Business pricing</a></li><li><a href="/faq/">FAQ</a></li><li><a href="/contact/">Contact</a></li><li><a href="/account/">My account</a></li></ul></div>
    </div>
    <div class="legal"><span>© {YEAR} EveryPrint Inc. · {ADDRESS} · All prices in Canadian dollars.</span><nav aria-label="Legal"><a href="/terms/">Terms</a><a href="/privacy/">Privacy</a><a href="/refunds/">Refunds and reprints</a><a href="/sitemap.xml">Sitemap</a></nav></div>
  </div>
</footer>'''

ORG = {
    '@type': 'Organization', '@id': BASE + '/#org', 'name': NAME, 'url': BASE + '/',
    'logo': BASE + '/assets/ep-logo.png', 'email': EMAIL,
    'address': {'@type': 'PostalAddress', 'streetAddress': '42 Carden Street', 'addressLocality': 'Guelph', 'addressRegion': 'ON', 'postalCode': 'N1H 3A2', 'addressCountry': 'CA'},
    'areaServed': {'@type': 'Country', 'name': 'Canada'},
    'description': 'EveryPrint is a Canadian print company in Guelph, Ontario: business cards, postcards, flyers, signs, banners and more, with prices for everyone and free shipping in Ontario.',
}

def crumbs_html(crumbs, dark=False):
    if not crumbs: return ''
    parts = ['<a href="/">Home</a>'] + [f'<a href="{u}">{esc(n)}</a>' if u else f'<span aria-current="page" style="margin:0">{esc(n)}</span>' for n, u in crumbs]
    return '<nav class="crumbs" aria-label="Breadcrumb">' + '<span>/</span>'.join(parts) + '</nav>'

def crumbs_schema(crumbs, path):
    items = [{'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': BASE + '/'}]
    for i, (n, u) in enumerate(crumbs, start=2):
        items.append({'@type': 'ListItem', 'position': i, 'name': n, 'item': BASE + (u or path)})
    return {'@type': 'BreadcrumbList', 'itemListElement': items}

def page(path, title, desc, body, *, schema=None, og_image='/assets/og/og-default.png', crumbs=None, noindex=False,
         scripts='', head_extra='', og_type='website', full_title=None):
    t = full_title or (f'{title} | {NAME}' if title != NAME else NAME)
    graph = [ORG, {'@type': 'WebSite', '@id': BASE + '/#site', 'url': BASE + '/', 'name': NAME, 'publisher': {'@id': BASE + '/#org'},
                   'potentialAction': {'@type': 'SearchAction', 'target': BASE + '/blog/?q={search_term_string}', 'query-input': 'required name=search_term_string'}}]
    if crumbs: graph.append(crumbs_schema(crumbs, path))
    graph += (schema or [])
    ld = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False).replace('</', '<\\/')
    url = BASE + path
    robots = '<meta name="robots" content="noindex, nofollow">' if noindex else '<meta name="robots" content="index, follow, max-image-preview:large">'
    return f'''<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(t)}</title>
<meta name="description" content="{esc(desc)}">
{robots}
<link rel="canonical" href="{url}">
<meta property="og:site_name" content="{NAME}">
<meta property="og:type" content="{og_type}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE}{og_image}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:locale" content="en_CA">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0B1220">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><link rel="icon" href="/assets/favicon.png" sizes="64x64">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="/css/styles.css?v={ASSET_V}">
<script type="application/ld+json">{ld}</script>
<script>window.EP_API='{SUPABASE_URL}/functions/v1/api';window.EP_ANON='{SUPABASE_ANON}';</script>
{head_extra}
</head>
<body>
{nav_html()}
<main id="main">
{body}
</main>
{footer_html()}
<script src="/js/site.js?v={ASSET_V}" defer></script>
{scripts}
</body>
</html>'''

def faq_html(faqs):
    return '<div class="faq">' + ''.join(f'<details><summary>{esc(q)}</summary><div>{a}</div></details>' for q, a in faqs) + '</div>'

def faq_schema(faqs):
    import re
    return {'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': re.sub(r'<[^>]+>', '', a)}} for q, a in faqs]}

def cta_band(title='Ready when you are.', text='See your price on every option, check your file instantly and order as a guest. Free shipping anywhere in Ontario.', btn=('Shop all products', '/shop/'), btn2=('Create a free account', '/register/')):
    return f'''<section class="cta-band"><div class="container"><div><h2>{title}</h2><p>{text}</p></div>
<div style="display:flex;gap:12px;flex-wrap:wrap"><a class="btn light" href="{btn[1]}">{btn[0]}</a>{f'<a class="btn ghost-light" href="{btn2[1]}">{btn2[0]}</a>' if btn2 else ''}</div></div></section>'''

def head_block(title, lead='', crumbs=None, dark=False, extra=''):
    return f'''<section class="page-head{' dark' if dark else ''}"><div class="container">{crumbs_html(crumbs, dark) if crumbs else ''}<h1>{title}</h1>{f'<p class="lead">{lead}</p>' if lead else ''}{extra}</div></section>'''
