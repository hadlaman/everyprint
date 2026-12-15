"""Builds the EveryPrint logo files: mark, horizontal lockups (outlined text) and PNG icons."""
import os, subprocess, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

OUT = '/home/claude/everyprint/public/assets'
INK, BLUE, MAG, WHITE = '#0B1220', '#1446F5', '#E6007E', '#FFFFFF'
FONT = os.path.expanduser('~/.fonts/inter-tight-800.ttf')

def mark(spine=INK, loop=BLUE, sheet=MAG, x=0, y=0, s=1.0):
    t = f'transform="translate({x} {y}) scale({s})"'
    return (f'<g {t}><rect x="10" y="10" width="20" height="80" rx="4" fill="{spine}"/>'
            f'<path d="M36 10H68A25 25 0 0 1 68 60H36V42H68A7 7 0 0 0 68 28H36Z" fill="{loop}"/>'
            f'<rect x="36" y="72" width="46" height="18" rx="3" fill="{sheet}"/></g>')

def text_path(text, size, tracking=-0.04):
    blob = hb.Blob.from_file_path(FONT); face = hb.Face(blob); font = hb.Font(face)
    upem = face.upem; font.scale = (upem, upem)
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(font, buf, {'kern': True, 'liga': True})
    tt = TTFont(FONT); gs = tt.getGlyphSet(); order = tt.getGlyphOrder()
    k = size / upem; x = 0; paths = []
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        name = order[info.codepoint]
        pen = SVGPathPen(gs)
        tp = TransformPen(pen, (k, 0, 0, -k, x * k, 0))
        gs[name].draw(tp)
        paths.append(pen.getCommands())
        x += pos.x_advance + tracking * upem
    width = x * k
    asc = tt['OS/2'].sCapHeight * k
    return ' '.join(paths), width, asc

def horizontal(rev=False):
    h = 100; d, w, cap = text_path('EveryPrint', 64)
    gap = 22; total = 92 + gap + w + 6
    tx = 92 + gap; ty = 50 + cap / 2
    fill = WHITE if rev else INK
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total:.1f} {h}" width="{total:.1f}" height="{h}" role="img" aria-label="EveryPrint">'
           f'{mark(WHITE if rev else INK)}<path transform="translate({tx:.2f} {ty:.2f})" d="{d}" fill="{fill}"/></svg>')
    return svg, total

os.makedirs(f'{OUT}/email', exist_ok=True)
open(f'{OUT}/ep-mark.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100" role="img" aria-label="EveryPrint">{mark()}</svg>')
open(f'{OUT}/ep-mark-reversed.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100" role="img" aria-label="EveryPrint">{mark(WHITE)}</svg>')
for rev in (False, True):
    svg, w = horizontal(rev)
    open(f'{OUT}/ep-logo-horizontal{"-reversed" if rev else ""}.svg', 'w').write(svg)
print('logo width at 100 tall:', round(w, 1))
# App icon on Press Blue, all white, with padding
icon = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="{BLUE}"/>{mark(WHITE, WHITE, WHITE, 18, 18, 0.64)}</svg>'
open('/tmp/ep-icon.svg', 'w').write(icon)
fav = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="{INK}"/>{mark(WHITE, BLUE, MAG, 12, 12, 0.76)}</svg>'
open('/tmp/ep-fav.svg', 'w').write(fav)
open(f'{OUT}/favicon.svg', 'w').write(fav)
run = lambda *a: subprocess.run(['rsvg-convert', *a], check=True)
run('-w', '180', '-h', '180', '/tmp/ep-icon.svg', '-o', f'{OUT}/apple-touch-icon.png')
run('-w', '64', '-h', '64', '/tmp/ep-fav.svg', '-o', f'{OUT}/favicon.png')
run('-w', '512', '-h', '512', '/tmp/ep-icon.svg', '-o', f'{OUT}/ep-icon-512.png')
run('-h', '80', f'{OUT}/ep-logo-horizontal-reversed.svg', '-o', f'{OUT}/email/ep-logo-email.png')
run('-w', '1200', f'{OUT}/ep-logo-horizontal.svg', '-o', f'{OUT}/ep-logo.png')
print(sorted(os.listdir(OUT))[:40])
