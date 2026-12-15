"""Preview build: when the site is served from https://hadlaman.github.io/everyprint/ (no custom domain yet),
prefix root-relative links with /everyprint so pages, scripts and images resolve. Not used once public/CNAME exists."""
import os, re, sys
ROOT, BASE = sys.argv[1], sys.argv[2].rstrip('/')
# Every top level folder and file in the built site, so new pages are covered automatically
names = sorted((x for x in os.listdir(ROOT) if not x.startswith('.') and x not in ('index.html', 'CNAME')), key=len, reverse=True)
TOP = '(?:' + '|'.join(re.escape(x) for x in names) + ')'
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
