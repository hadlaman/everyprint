# EveryPrint flat lay for the About page: our own branded pieces on Press Blue
from PIL import Image, ImageFilter
import glob, random
random.seed(5)
W, H = 1600, 1200
bg = Image.new('RGBA', (W, H), (20, 70, 245, 255))
grad = Image.linear_gradient('L').resize((W, H)).point(lambda v: int(v * .35))
bg = Image.composite(Image.new('RGBA', (W, H), (14, 52, 200, 255)), bg, grad)
tex = sorted(glob.glob('tex/*.png'))
plan = [  # texture index, centre x, centre y, long side, angle
    (12, 400, 300, 560, -6), (16, 1230, 330, 440, 7), (0, 830, 230, 360, 10), (1, 380, 760, 500, 4),
    (5, 880, 640, 470, -8), (14, 1000, 1010, 500, 5), (19, 1330, 800, 280, 0), (21, 170, 1080, 240, 0),
    (17, 1470, 1090, 330, -12), (3, 520, 1110, 400, -3), (20, 1500, 560, 220, 0),
]
for i, x, y, size, ang in plan:
    t = Image.open(tex[i]).convert('RGBA')
    s = size / max(t.size); t = t.resize((int(t.width * s), int(t.height * s)), Image.LANCZOS)
    r = t.rotate(ang, expand=True, resample=Image.BICUBIC)
    sh = Image.new('RGBA', r.size, (0, 0, 0, 0)); sh.putalpha(r.split()[3].point(lambda a: int(a * .38)))
    sh = sh.filter(ImageFilter.GaussianBlur(14))
    bg.alpha_composite(sh, (x - r.width // 2 + 10, y - r.height // 2 + 18))
    bg.alpha_composite(r, (x - r.width // 2, y - r.height // 2))
bg = bg.convert('RGB')
out = '/home/claude/everyprint/public/assets/photos/products/everyprint-flat-lay'
bg.resize((1000, 750), Image.LANCZOS).save(out + '.jpg', quality=82, progressive=True)
bg.resize((1000, 750), Image.LANCZOS).save(out + '.webp', quality=78)
bg.resize((640, 480)).save('flatlay_preview.jpg', quality=80)
