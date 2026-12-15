# Builds the print piece textures: EveryPrint branded cards plus crops of the real product photos
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os, random
random.seed(7)
F = os.path.expanduser('~/.fonts/')
f = lambda w, s: ImageFont.truetype(F + f'inter-tight-{w}.ttf', s)
fi = lambda w, s: ImageFont.truetype(F + f'inter-{w}.ttf', s)
out = 'tex'; os.makedirs(out, exist_ok=True)
INK, BLUE, MAG, PAPER = (11,18,32), (20,70,245), (230,0,126), (246,244,239)
logo_d, logo_l = Image.open('logo-dark.png').convert('RGBA'), Image.open('logo-light.png').convert('RGBA')
mark, mark_r = Image.open('mark.png').convert('RGBA'), Image.open('mark-rev.png').convert('RGBA')
def paste_fit(im, lg, h, xy):
    lg = lg.resize((int(lg.width * h / lg.height), h), Image.LANCZOS); im.alpha_composite(lg, xy); return lg.width
n = 0
def save(im):
    global n; im.save(f'{out}/t{n:02d}.png'); n += 1
W, H = 700, 400  # 3.5 x 2 card at 200 px per inch
names = [('Maya Chen', 'Owner, Northside Bakery'), ('Daniel Okafor', 'Lead Electrician'), ('Priya Shah', 'Realtor'), ('Luca Romano', 'Head Chef'), ('Sara Haddad', 'Studio Director')]
for i, (nm, role) in enumerate(names):
    # front: logo card in a brand colour
    bg = [PAPER, INK, BLUE, (255,255,255), MAG][i]
    im = Image.new('RGBA', (W, H), bg + (255,)); d = ImageDraw.Draw(im)
    dark = bg in (INK, BLUE, MAG)
    if bg in (BLUE, MAG): paste_fit(im, logo_l, 96, (W//2 - 230, H//2 - 48))
    else: paste_fit(im, mark_r if dark else mark, 150, (W//2 - 130, H//2 - 75))
    d.rectangle([0, H-16, W, H], fill=MAG if bg != MAG else BLUE)
    save(im)
    # back: name card
    im = Image.new('RGBA', (W, H), (255,255,255,255) if i % 2 == 0 else PAPER + (255,)); d = ImageDraw.Draw(im)
    paste_fit(im, logo_d, 54, (48, 44))
    d.text((48, 190), nm, font=f(800, 44), fill=INK); d.text((48, 246), role, font=fi(500, 26), fill=(91,100,117))
    d.text((48, 318), 'everyprint.ca', font=fi(600, 24), fill=BLUE)
    d.rectangle([W-70, 0, W, H], fill=BLUE if i % 2 else MAG)
    save(im)
# postcards and flyers with bold promo type
promos = [('GRAND\nOPENING', BLUE, (255,255,255)), ('20% OFF\nTHIS WEEK', MAG, (255,255,255)), ('NOW\nHIRING', INK, (255,255,255)), ('OPEN\nHOUSE', (255,255,255), INK), ('FREE\nESTIMATES', (255,210,0), INK)]
for t, bg, fg in promos:
    im = Image.new('RGBA', (900, 600), bg + (255,)); d = ImageDraw.Draw(im)
    d.multiline_text((60, 120), t, font=f(800, 130), fill=fg, spacing=6)
    paste_fit(im, logo_l if fg == (255,255,255) else logo_d, 46, (60, 520))
    save(im)
# portrait flyers
fly = [('SPRING\nSALE', 'Up to 40% off everything', (255,255,255), BLUE, MAG), ('LIVE\nMUSIC', 'Every Friday night', INK, (255,255,255), (255,210,0)), ('NEW\nMENU', 'Fresh, local, seasonal', PAPER, INK, MAG), ('YARD\nSALE', 'Saturday 8 am', (255,210,0), INK, BLUE)]
for t, sub, bg, fg, ac in fly:
    im = Image.new('RGBA', (510, 660), bg + (255,)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 510, 26], fill=ac)
    d.multiline_text((40, 110), t, font=f(800, 112), fill=fg, spacing=4)
    d.text((40, 400), sub, font=fi(600, 30), fill=fg)
    d.rectangle([40, 470, 300, 540], fill=ac); d.text((60, 486), 'Learn more', font=f(700, 30), fill=(255,255,255) if ac != (255,210,0) else INK)
    paste_fit(im, logo_l if fg == (255,255,255) else logo_d, 34, (40, 600))
    save(im)
# round stickers (with transparency)
for bg, lg in [((255,255,255), mark), (INK, mark_r), (MAG, logo_l), ((255,210,0), mark)]:
    im = Image.new('RGBA', (420, 420), (0,0,0,0)); d = ImageDraw.Draw(im)
    d.ellipse([0, 0, 419, 419], fill=bg + (255,))
    if lg is logo_l: paste_fit(im, lg, 56, (210 - 130, 182))
    else: paste_fit(im, lg, 150, (210 - 130, 135))
    im.save(f'{out}/t{n:02d}.png'); n += 1
print(n, 'textures')
