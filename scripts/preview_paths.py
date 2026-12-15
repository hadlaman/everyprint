"""Preview build: when the site is served from https://hadlaman.github.io/everyprint/ (no custom domain yet),
prefix root-relative links with /everyprint so pages, scripts and images resolve. Not used once public/CNAME exists."""
import os, re, sys
ROOT, BASE = sys.argv[1], sys.argv[2].rstrip('/')
TOP = r'(?:assets|css|js|shop|print|cart|checkout|account|login|register|reset|admin|rep|blog|free-tools|freebies|real-estate|business-pricing|cashback|how-it-works|about|faq|contact|thanks|terms|privacy|refunds|resources|sitemap\.xml)'
pat = re.compile(r'''(["'`(=]\s*)/(''' + TOP + r'''(?=[/?#"'`)\s]))''')
# the bare home link "/" only where it is clearly a link, so strings like join('/') are left alone
home = re.compile(r'''((?:href|action)\s*=\s*["'`]|location\.href\s*=\s*["'`])/(?=["'`#?])''')
for d, _, files in os.walk(ROOT):
    for f in files:
        if not f.endswith(('.html', '.js', '.css')): continue
        p = os.path.join(d, f); s = open(p, encoding='utf-8').read()
        n = pat.sub(lambda m: m.group(1) + BASE + '/' + m.group(2), s)
        n = home.sub(lambda m: m.group(1) + BASE + '/', n)
        if n != s: open(p, 'w', encoding='utf-8').write(n)
print('preview paths set to', BASE)
