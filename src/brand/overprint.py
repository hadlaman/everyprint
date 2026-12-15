"""The EveryPrint mark (option 5, Overprint): a blue E and a magenta P overlapping like two press plates.
The overlap is drawn as its own colour, so it looks the same in browsers, email and print.
Run: python3 src/brand/overprint.py  (needs Inter Tight 800 in ~/.fonts and rsvg-convert)"""
import os, subprocess, itertools
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
import uharfbuzz as hb

FONT = os.path.expanduser('~/.fonts/inter-tight-800.ttf')
tt = TTFont(FONT); gs = tt.getGlyphSet(); cmap = tt.getBestCmap(); upem = tt['head'].unitsPerEm
INK, BLUE, MAG, WHITE, PAPER = '#0B1220', '#1446F5', '#E6007E', '#FFFFFF', '#F6F4EF'
# multiply(blue, magenta) on light grounds; screen(light blue, magenta) on dark grounds
LIGHT = {'e': BLUE, 'p': MAG, 'x': '#120079'}
DARK = {'e': '#4D74FF', 'p': MAG, 'x': '#EE74FF'}
MONO_INK = {'e': INK, 'p': INK, 'x': INK}
MONO_WHITE = {'e': WHITE, 'p': WHITE, 'x': WHITE}

def glyph(ch, size, x, base):
    g = gs[cmap[ord(ch)]]; k = size / upem
    pen = SVGPathPen(gs); g.draw(TransformPen(pen, (k, 0, 0, -k, x, base)))
    bp = BoundsPen(gs); g.draw(bp); b = bp.bounds
    return pen.getCommands(), (b[0]*k, -b[3]*k, b[2]*k, -b[1]*k)

def paths(size=76, gap=-7, cx=50, cy=50):
    _, eb = glyph('E', size, 0, 0); _, pb = glyph('P', size, 0, 0)
    ew, pw, h = eb[2]-eb[0], pb[2]-pb[0], eb[3]-eb[1]
    x0 = cx - (ew + gap + pw) / 2; base = cy + h / 2
    e, _ = glyph('E', size, x0 - eb[0], base)
    p, _ = glyph('P', size, x0 + ew + gap - pb[0], base)
    return e, p

E, P = paths()
def _bounds():
    _, eb = glyph('E', 76, 0, 0); _, pb = glyph('P', 76, 0, 0)
    ew, pw, h = eb[2]-eb[0], pb[2]-pb[0], eb[3]-eb[1]
    w = ew - 7 + pw
    return (50 - w/2, 50 - h/2, 50 + w/2, 50 + h/2)
BOX = _bounds()  # ink bounds of the mark inside its 100 x 100 drawing space
_ids = itertools.count(1)
def mark(c=LIGHT, uid=None):
    """Inner SVG for a 100 x 100 viewBox. uid keeps clip ids unique when several marks share one page."""
    uid = uid or f'ep{next(_ids)}'
    return (f'<defs><clipPath id="{uid}"><path d="{E}"/></clipPath></defs>'
            f'<path d="{E}" fill="{c["e"]}"/><path d="{P}" fill="{c["p"]}"/>'
            f'<path d="{P}" fill="{c["x"]}" clip-path="url(#{uid})"/>')

if __name__ == '__main__':
    OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets')
    os.makedirs(f'{OUT}/email', exist_ok=True)
    def wordmark(size):
        blob = hb.Blob.from_file_path(FONT); face = hb.Face(blob); font = hb.Font(face); font.scale = (upem, upem)
        buf = hb.Buffer(); buf.add_str('EveryPrint'); buf.guess_segment_properties(); hb.shape(font, buf, {'kern': True})
        order = tt.getGlyphOrder(); k = size / upem; x = 0; out = []
        for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
            pen = SVGPathPen(gs); gs[order[info.codepoint]].draw(TransformPen(pen, (k, 0, 0, -k, x * k, 0)))
            out.append(pen.getCommands()); x += pos.x_advance - 0.04 * upem
        return ' '.join(out), x * k, tt['OS/2'].sCapHeight * k
    d, w, cap = wordmark(58)
    x0, y0, x1, y1 = BOX; mw, mh = x1 - x0, y1 - y0
    def lockup(c, text):
        # mark scaled to the wordmark cap height x 1.35, then the word, all on one baseline
        k = cap * 1.0 / mh; gap = cap * 0.42
        tx = mw * k + gap; total = tx + w + 2
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {-cap*0.25:.1f} {total:.1f} {cap*1.5:.1f}" width="{total:.1f}" height="{cap*1.5:.1f}" role="img" aria-label="EveryPrint">'
                f'<g transform="scale({k:.4f}) translate({-x0:.2f} {-y0:.2f})">{mark(c, "m")}</g><path transform="translate({tx:.2f} {cap:.2f})" d="{d}" fill="{text}"/></svg>')
    def solo(c, bg=None, rx=0, fill=0.8):
        # centre the mark in a square, its width filling `fill` of the square
        k = 100 * fill / mw; ox = (100 - mw * k) / 2 - x0 * k; oy = (100 - mh * k) / 2 - y0 * k
        bgr = f'<rect width="100" height="100" rx="{rx}" fill="{bg}"/>' if bg else ''
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100" role="img" aria-label="EveryPrint">'
                f'{bgr}<g transform="translate({ox:.2f} {oy:.2f}) scale({k:.4f})">{mark(c, "m")}</g></svg>')
    files = {
        'ep-mark.svg': solo(LIGHT, fill=0.96), 'ep-mark-reversed.svg': solo(DARK, fill=0.96),
        'ep-logo-horizontal.svg': lockup(LIGHT, INK), 'ep-logo-horizontal-reversed.svg': lockup(DARK, WHITE),
        'ep-logo-mono.svg': lockup(MONO_INK, INK), 'favicon.svg': solo(DARK, INK, 22, 0.78),
    }
    for n, s in files.items(): open(f'{OUT}/{n}', 'w').write(s)
    open('/tmp/ep-app.svg', 'w').write(solo(LIGHT, WHITE, 0, 0.7))
    run = lambda *a: subprocess.run(['rsvg-convert', *a], check=True)
    run('-w', '64', '-h', '64', f'{OUT}/favicon.svg', '-o', f'{OUT}/favicon.png')
    run('-w', '180', '-h', '180', '/tmp/ep-app.svg', '-o', f'{OUT}/apple-touch-icon.png')
    run('-w', '512', '-h', '512', '/tmp/ep-app.svg', '-o', f'{OUT}/ep-icon-512.png')
    run('-h', '80', f'{OUT}/ep-logo-horizontal-reversed.svg', '-o', f'{OUT}/email/ep-logo-email.png')
    run('-w', '1200', f'{OUT}/ep-logo-horizontal.svg', '-o', f'{OUT}/ep-logo.png')
    print('done', BOX)
