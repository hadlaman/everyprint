import os, json, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
FONT = os.path.expanduser('~/.fonts/inter-tight-800.ttf')
tt = TTFont(FONT); gs = tt.getGlyphSet(); cmap = tt.getBestCmap(); upem = tt['head'].unitsPerEm
def glyph(ch, size, x, base):
    g = gs[cmap[ord(ch)]]; k = size / upem
    pen = SVGPathPen(gs); g.draw(TransformPen(pen, (k, 0, 0, -k, x, base)))
    bp = BoundsPen(gs); g.draw(bp); b = bp.bounds
    return pen.getCommands(), (x + b[0]*k, base - b[3]*k, x + b[2]*k, base - b[1]*k), g.width * k
INK, BLUE, MAG, W, PAPER = '#0B1220', '#1446F5', '#E6007E', '#FFFFFF', '#F6F4EF'
def ep(size, gap, cx=50, cy=50):
    # place E and P centred around cx, cy using ink bounds
    e0, eb, _ = glyph('E', size, 0, 0); p0, pb, _ = glyph('P', size, 0, 0)
    ew, pw = eb[2]-eb[0], pb[2]-pb[0]; h = eb[3]-eb[1]
    total = ew + gap + pw; x0 = cx - total/2; base = cy + h/2
    e, ebb, _ = glyph('E', size, x0 - eb[0], base); p, pbb, _ = glyph('P', size, x0 + ew + gap - pb[0], base)
    return e, p, ebb, pbb
out = {}
# 1 Side by side: ink E, blue P, magenta registration dot in the P counter
e, p, eb, pb = ep(76, 3)
cx = pb[0] + (pb[2]-pb[0])*0.56; cy = pb[1] + (pb[3]-pb[1])*0.30
out['pair'] = lambda ink=INK, blue=BLUE, mag=MAG: f'<path d="{e}" fill="{ink}"></path><path d="{p}" fill="{blue}"></path>'
# 2 Overprint: blue E and magenta P overlapping, multiply
e2, p2, _, _ = ep(76, -16)
out['overprint'] = lambda ink=INK, blue=BLUE, mag=MAG: f'<path d="{e2}" fill="{blue}"></path><path d="{p2}" fill="{mag}" style="mix-blend-mode:multiply"></path>'
# 3 Badge: rounded tile, white EP, magenta sheet underneath
e3, p3, eb3, pb3 = ep(50, 2, 50, 45)
bar_y = eb3[3] + 7
out['badge'] = lambda ink=INK, blue=BLUE, mag=MAG: f'<rect x="4" y="4" width="92" height="92" rx="22" fill="{ink if ink!=W else BLUE}"></rect><path d="{e3}" fill="#FFFFFF"></path><path d="{p3}" fill="#FFFFFF"></path><rect x="{eb3[0]:.1f}" y="{bar_y:.1f}" width="{pb3[2]-eb3[0]:.1f}" height="7" rx="3.5" fill="{mag}"></rect>'
# 4 Refined roller: connected spine, P bowl wraps into the middle bar, bottom sheet
out['roller'] = lambda ink=INK, blue=BLUE, mag=MAG: (f'<path fill-rule="evenodd" d="M14 8H62A27 27 0 0 1 62 62H34V92H14A4 4 0 0 1 10 88V12A4 4 0 0 1 14 8ZM34 28H60A7 7 0 0 1 60 42H34Z" fill="{blue}"></path>'
    f'<path d="M14 8H34V92H14A4 4 0 0 1 10 88V12A4 4 0 0 1 14 8Z" fill="{ink}"></path>'
    f'<rect x="40" y="74" width="48" height="18" rx="4" fill="{mag}"></rect>')
# 5 Crop marks around EP
e5, p5, _, _ = ep(46, 2)
out['crop'] = lambda ink=INK, blue=BLUE, mag=MAG: f'<path d="M6 26V6h20M74 6h20v20M94 74v20H74M26 94H6V74" fill="none" stroke="{mag}" stroke-width="6" stroke-linecap="square"></path><path d="{e5}" fill="{ink}"></path><path d="{p5}" fill="{blue}"></path>'
svgs = {}
for k, f in out.items():
    svgs[k] = {'light': f(), 'dark': f(W, BLUE if k!='overprint' else '#4D74FF', MAG)}
# overprint on dark: screen blend reads better
svgs['overprint']['dark'] = svgs['overprint']['dark'].replace('mix-blend-mode:multiply', 'mix-blend-mode:screen')
svgs['pair']['dark'] = out['pair'](W, '#4D74FF')
json.dump(svgs, open('/tmp/ep_opts.json', 'w'))
# quick render check
import subprocess
rows = ''.join(f'<g transform="translate({i*120+10} 10)"><rect width="100" height="100" fill="{PAPER}"/>{v["light"]}</g><g transform="translate({i*120+10} 130)"><rect width="100" height="100" fill="{INK}"/>{v["dark"]}</g>' for i, v in enumerate(svgs.values()))
open('/tmp/opts.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 610 240" width="1220" height="480"><rect width="610" height="240" fill="#ddd"/>{rows}</svg>')
subprocess.run(['rsvg-convert','/tmp/opts.svg','-o','/tmp/opts.png'],check=True)
