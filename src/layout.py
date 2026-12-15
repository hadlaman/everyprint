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

PHONE = '(548) 325-8998'
PHONE_TEL = '+15483258998'
DESIGN_EMAIL = 'designs@everyprint.ca'
IG_URL = 'https://www.instagram.com/everyprintca/'
FB_URL = 'https://www.facebook.com/everyprintcanada'

CATS = [
    # slug, menu name, page name, short, photo, shop category
    ('business-cards', 'Business cards', 'Business Cards', 'Thick premium stocks, foil, spot UV and painted edges.', 'business-card-matte-lamination-plus-spot-uv', 'Business Cards'),
    ('postcards', 'Postcards and mailers', 'Postcards and Direct Mail', 'Promos, announcements and neighbourhood mailers.', 'postcard-uv', 'Postcards'),
    ('flyers-brochures', 'Flyers and brochures', 'Flyers, Sell Sheets and Brochures', 'Menus, sell sheets and folded brochures.', 'brochure-glosstext2', 'Flyers and Brochures'),
    ('booklets-calendars', 'Booklets and calendars', 'Booklets, Catalogues and Calendars', 'Catalogues, programs, menus and wall calendars.', 'booklet-8-5x11', 'Booklets and Calendars'),
    ('signs', 'Signs', 'Signs and A Frames', 'Coroplast, aluminum, foam board and sidewalk A frames.', 'coroplast-rev', 'Signs'),
    ('banners-displays', 'Banners and displays', 'Banners and Event Displays', 'Pull up banners, vinyl banners and table covers.', 'pull-up-banner-premium', 'Banners and Displays'),
    ('posters-wall-graphics', 'Posters and wall graphics', 'Posters, Window and Wall Graphics', 'Large posters, window vinyl, wall decals and canvas.', 'window-graphics', 'Posters and Wall Graphics'),
    ('labels-stickers', 'Labels and stickers', 'Labels and Stickers', 'Roll labels, product labels and cut vinyl decals.', 'roll-labels-circle-label', 'Labels and Stickers'),
    ('door-hangers', 'Door hangers', 'Door Hangers', 'Reach every home on the street without postage.', 'postcard-matte', 'Door Hangers'),
    ('magnets', 'Magnets', 'Fridge and Car Magnets', 'Fridge magnets and vehicle magnets that keep working.', 'car-magnet', 'Magnets'),
    ('stationery', 'Stationery', 'Letterhead, Folders and Forms', 'Letterhead, envelopes, folders, notepads and NCR forms.', 'letterhead-letter-to-client', 'Stationery'),
    ('cards-invitations', 'Cards and invitations', 'Greeting Cards, Invitations and Bookmarks', 'Holiday cards, invitations, thank you cards and bookmarks.', 'bookmarks-specialty', 'Cards and Invitations'),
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

def ph(name):
    return f'/assets/photos/products/everyprint-{name}.webp'

ICON_PHONE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>'
ICON_A11Y = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4" r="2"/><path d="M4 8l8 2 8-2M12 10v5M9 22l3-7 3 7"/></svg>'

def nav_html():
    from site_data import INDUSTRIES, CITIES
    cats = ''.join(f'''<a class="mega-link" href="/print/{s}/"><span class="ico ph"><img src="{ph(a)}" alt="" width="48" height="48" loading="lazy"></span><span><b>{esc(m)}</b><span>{esc(short)}</span></span></a>''' for s, m, p, short, a, c in CATS)
    inds = ''.join(f'<a class="mega-link compact" href="/industries/{s}/"><span><b>{esc(n)}</b><span>{esc(b)}</span></span></a>' for s, n, b, *_ in INDUSTRIES)
    cities = ''.join(f'<li><a href="/printing/{s}/">Printing in {esc(n)}</a></li>' for s, n, *_ in CITIES[:8])
    return f'''
<a class="skip" href="#main">Skip to content</a>
<div class="topbar"><div class="container"><span><a href="/design/"><b>Free design</b> on orders $150+</a> &nbsp;·&nbsp; <b>Free shipping</b> anywhere in Ontario</span><span class="tb-right"><a href="tel:{PHONE_TEL}">{ICON_PHONE}<span>Call 24/7 {PHONE}</span></a><span class="tb-sep" aria-hidden="true">·</span><a class="tb-lyn" href="https://hellolyn.com/?utm_source=everyprint&amp;utm_medium=topbar" target="_blank" rel="noopener">AI receptionist powered by <b>Hellolyn</b></a></span></div></div>
<header class="site-header">
  <div class="container bar">
    <a class="logo" href="/" aria-label="{NAME} home"><img src="/assets/ep-logo-horizontal.svg" alt="{NAME}" width="215" height="40"></a>
    <button class="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="main-nav">{ICON_MENU}</button>
    <nav class="nav" id="main-nav" aria-label="Main">
      <div class="has-mega">
        <button type="button" aria-expanded="false">Products {ICON_CHEV}</button>
        <div class="mega"><div class="container">
          <div class="mega-grid">{cats}</div>
          <div class="mega-feature"><h3>Not sure what to order?</h3><p>Answer three quick questions and we will point you to the right product, stock and quantity.</p><a class="btn light small" href="/help-me-choose/">Help me choose</a><a class="textlink light" href="/shop/">Shop all products</a></div>
        </div></div>
      </div>
      <div class="has-mega">
        <button type="button" aria-expanded="false">Shop by industry {ICON_CHEV}</button>
        <div class="mega"><div class="container">
          <div class="mega-grid">{inds}</div>
          <div class="mega-feature"><h3>Ordering for a team?</h3><p>Business pricing for companies, franchises and brokerages, on one account with special rates.</p><a class="btn light small" href="/business-pricing/">Business pricing</a><a class="textlink light" href="/industries/">All industries</a></div>
        </div></div>
      </div>
      <a href="/personal/" data-nav="personal">For you</a>
      <div class="has-mega">
        <button type="button" aria-expanded="false">Learn {ICON_CHEV}</button>
        <div class="mega"><div class="container" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) minmax(0,1.1fr)">
          <div class="mega-col"><h4>Guides</h4>
            <a class="mega-link" href="/blog/"><span class="ico">{ICONS['blog']}</span><span><b>Print and marketing blog</b><span>Sizes, stocks, file setup and ideas.</span></span></a>
            <a class="mega-link" href="/help-me-choose/"><span class="ico">{ICONS['info']}</span><span><b>Help me choose</b><span>The right product in three questions.</span></span></a>
            <a class="mega-link" href="/faq/"><span class="ico">{ICONS['file']}</span><span><b>FAQ</b><span>Pricing, proofs, shipping.</span></span></a>
          </div>
          <div class="mega-col mega-list"><h4>Printing near you</h4><ul class="mega-ul">{cities}<li><a class="textlink" href="/printing/">All Ontario cities</a></li></ul></div>
          <div class="mega-col mega-list"><h4>Company</h4><ul class="mega-ul"><li><a href="/how-it-works/">How it works</a></li><li><a href="/cashback/">2% back</a></li><li><a href="/business-pricing/">Business pricing</a></li><li><a href="/real-estate/">Real estate print</a></li><li><a href="/about/">About us</a></li><li><a href="/contact/">Contact</a></li></ul></div>
          <div class="mega-feature"><h3>Call us 24/7</h3><p>Questions about a file, a deadline or a big order? Call any time, day or night. Lyn, our AI receptionist powered by Hellolyn, answers every call and passes your request straight to our team.</p><a class="btn light small" href="tel:{PHONE_TEL}">{PHONE}</a><a class="textlink light" href="/contact/" data-message-wizard>Send a message</a></div>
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

def a11y_html():
    return f'''<div class="a11y" data-a11y>
  <button type="button" class="a11y-btn" aria-expanded="false" aria-controls="a11y-panel" aria-label="Accessibility options">{ICON_A11Y}</button>
  <div class="a11y-panel" id="a11y-panel" role="dialog" aria-label="Accessibility options" hidden>
    <div class="a11y-head"><h2>Accessibility</h2><button type="button" class="a11y-close" aria-label="Close accessibility options">×</button></div>
    <div class="a11y-row"><span id="a11y-size-l">Text size</span><div class="a11y-size" role="group" aria-labelledby="a11y-size-l"><button type="button" data-a11y-size="-1" aria-label="Smaller text">A−</button><output data-a11y-size-out>100%</output><button type="button" data-a11y-size="1" aria-label="Larger text">A+</button></div></div>
    <div class="a11y-grid">
      <button type="button" data-a11y-toggle="contrast" aria-pressed="false">High contrast</button>
      <button type="button" data-a11y-toggle="links" aria-pressed="false">Underline links</button>
      <button type="button" data-a11y-toggle="readable" aria-pressed="false">Readable font</button>
      <button type="button" data-a11y-toggle="spacing" aria-pressed="false">Text spacing</button>
      <button type="button" data-a11y-toggle="motion" aria-pressed="false">Stop motion</button>
      <button type="button" data-a11y-toggle="cursor" aria-pressed="false">Big cursor</button>
    </div>
    <button type="button" class="btn secondary small block" data-a11y-reset>Reset</button>
    <p class="a11y-note">Need help ordering? Call <a href="tel:{PHONE_TEL}">{PHONE}</a> any time.</p>
    <a class="a11y-powered" href="https://hadlaman.com/?utm_source=everyprint&amp;utm_medium=accessibility" target="_blank" rel="noopener">Accessibility powered by <b>HADLAMAN</b></a>
  </div>
</div>'''

ICON_PEN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>'
ICON_IG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.1" fill="currentColor" stroke="none"/></svg>'
ICON_FB = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 8h3V4h-3c-2.8 0-4.5 1.8-4.5 4.6V11H7v4h2.5v9h4v-9h3l.5-4h-3.5V9c0-.6.4-1 1-1Z"/></svg>'

def design_offer(compact=False, subject='Design request'):
    from urllib.parse import quote
    href = f'mailto:{DESIGN_EMAIL}?subject={quote(subject)}'
    return f'''<aside class="design-offer{' compact' if compact else ''}" aria-label="Design services">
  <div class="do-icon" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></div>
  <div class="do-body">
    <p class="do-kicker">No file? No designer? No problem.</p>
    <h2>Free design on orders of $150 or more</h2>
    <p>Ordering less? Design services start at just $25. Email your logo, photos and ideas to <a data-design-mail href="{href}">{DESIGN_EMAIL}</a> and our designers send you a proof to approve before anything prints. Already have a file? Send it there too and we will set it up for you.</p>
  </div>
  <div class="do-actions"><a class="btn light" data-design-mail href="{href}">Email {DESIGN_EMAIL}</a><a class="do-more" href="/design/">How design works</a></div>
</aside>'''

def footer_html():
    from site_data import INDUSTRIES, CITIES
    cats = ''.join(f'<li><a href="/print/{s}/">{esc(m)}</a></li>' for s, m, *_ in CATS)
    inds = ''.join(f'<li><a href="/industries/{s}/">{esc(n)}</a></li>' for s, n, *_ in INDUSTRIES)
    cities = ''.join(f'<li><a href="/printing/{s}/">{esc(n)}</a></li>' for s, n, *_ in CITIES[:10])
    return f'''
<footer class="site-footer">
  <div class="container">
    <div class="cols">
      <div class="brand">
        <img src="/assets/ep-logo-horizontal-reversed.svg" alt="{NAME}" width="236" height="44" loading="lazy">
        <p>Print for every business, from business cards to banners. Prices for everyone, every file checked by a person and free shipping anywhere in Ontario.</p>
        <p class="ft-contact"><a href="tel:{PHONE_TEL}">{ICON_PHONE} Call 24/7 {PHONE}</a><a href="https://hellolyn.com/?utm_source=everyprint&amp;utm_medium=footer" target="_blank" rel="noopener" class="ft-lyn">AI receptionist powered by Hellolyn</a><a href="mailto:{EMAIL}">{EMAIL}</a><a href="/contact/" data-message-wizard>Send us a message</a><a href="mailto:{DESIGN_EMAIL}?subject=Design%20request">{ICON_PEN} Design help: {DESIGN_EMAIL}</a></p>
        <ul class="ft-social" aria-label="EveryPrint on social media"><li><a href="{IG_URL}" target="_blank" rel="noopener" aria-label="EveryPrint on Instagram">{ICON_IG}</a></li><li><a href="{FB_URL}" target="_blank" rel="noopener" aria-label="EveryPrint on Facebook">{ICON_FB}</a></li></ul>
        <form class="newsletter" data-form="tips">
          <p class="hidden"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></p>
          <label class="sr-only" for="tips-email">Email for print tips</label>
          <input id="tips-email" type="email" name="email" placeholder="Your email for monthly print tips" required>
          <button class="btn small" type="submit">Join</button>
        </form>
      </div>
      <div><h4>Products</h4><ul>{cats}</ul></div>
      <div><h4>Industries</h4><ul>{inds}<li><a href="/personal/">For you and your family</a></li></ul></div>
      <div><h4>Printing near you</h4><ul>{cities}<li><a href="/printing/">All cities</a></li></ul></div>
      <div><h4>Company</h4><ul><li><a href="/about/">About us</a></li><li><a href="/design/">Design services</a></li><li><a href="/how-it-works/">How it works</a></li><li><a href="/help-me-choose/">Help me choose</a></li><li><a href="/blog/">Blog</a></li><li><a href="/cashback/">2% back</a></li><li><a href="/business-pricing/">Business pricing</a></li><li><a href="/faq/">FAQ</a></li><li><a href="/contact/">Contact</a></li><li><a href="/account/">My account</a></li></ul></div>
    </div>
    <div class="pay-row" aria-label="Payment methods we accept">
      <ul>{''.join(f'<li><img src="/assets/pay/{k}.svg" alt="{a}" width="60" height="38" loading="lazy"></li>' for k, a in [('visa','Visa'),('mastercard','Mastercard'),('amex','American Express'),('discover','Discover'),('apple-pay','Apple Pay'),('google-pay','Google Pay')])}</ul>
      <p>Secure checkout. Your card details are encrypted and never touch our servers.</p>
    </div>
    <div class="legal"><span>© {YEAR} EveryPrint Inc. · All prices in Canadian dollars.</span><nav aria-label="Legal"><a href="/terms/">Terms</a><a href="/privacy/">Privacy</a><a href="/accessibility/">Accessibility</a><a href="/refunds/">Refunds and reprints</a><a href="/sitemap.xml">Sitemap</a></nav></div>
    <div class="powered"><a href="https://hadlaman.com/?utm_source=everyprint&amp;utm_medium=footer" rel="noopener" target="_blank"><span>Website powered by</span><img src="/assets/hadlaman-logo-white.svg" alt="HADLAMAN" width="120" height="18" loading="lazy"></a></div>
  </div>
</footer>
{a11y_html()}'''

ORG = {
    '@type': 'Organization', '@id': BASE + '/#org', 'name': NAME, 'url': BASE + '/',
    'logo': BASE + '/assets/ep-logo.png', 'email': EMAIL, 'telephone': PHONE_TEL,
    'address': {'@type': 'PostalAddress', 'streetAddress': '42 Carden Street', 'addressLocality': 'Guelph', 'addressRegion': 'ON', 'postalCode': 'N1H 3A2', 'addressCountry': 'CA'},
    'areaServed': [{'@type': 'State', 'name': 'Ontario'}, {'@type': 'Country', 'name': 'Canada'}],
    'contactPoint': {'@type': 'ContactPoint', 'telephone': PHONE_TEL, 'email': EMAIL, 'contactType': 'customer service', 'areaServed': 'CA', 'availableLanguage': 'English', 'hoursAvailable': {'@type': 'OpeningHoursSpecification', 'dayOfWeek': ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'], 'opens': '00:00', 'closes': '23:59'}},
    'sameAs': [IG_URL, FB_URL],
    'description': 'EveryPrint is an Ontario print company for every business: business cards, postcards, flyers, signs, banners, labels and more, with prices online, every file checked by a person and free shipping in Ontario.',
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

def page(path, title, desc, body, *, schema=None, og_image='/assets/og/og-home.png', crumbs=None, noindex=False,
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
<meta property="og:image:alt" content="EveryPrint, a new kind of online print company in Ontario">
<meta name="twitter:image" content="{BASE}{og_image}">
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
