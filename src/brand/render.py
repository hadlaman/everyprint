# EveryPrint hero loop: printed pieces tumbling through Press Blue. Seamless 12 s loop at 30 fps.
import cv2, numpy as np, glob, math, random, sys, subprocess
W, H, FPS, T = 1280, 720, 30, 12.0
NF = int(FPS * T)
random.seed(11); np.random.seed(11)
tex = [cv2.imread(f, cv2.IMREAD_UNCHANGED) for f in sorted(glob.glob('tex/*.png'))]
tex = [t if t.shape[2] == 4 else np.dstack([t, np.full(t.shape[:2], 255, np.uint8)]) for t in tex]

# background drawn once
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
top, bot = np.array([255, 84, 30], np.float32), np.array([214, 58, 18], np.float32)  # BGR of #1E54FF and #123AD6
g = (yy / H)[..., None]
bg = top * (1 - g) + bot * g
glow = np.exp(-(((xx - W * .7) / (W * .55)) ** 2 + ((yy - H * .35) / (H * .7)) ** 2))[..., None]
bg = np.clip(bg + glow * np.array([30, 30, 20], np.float32), 0, 255).astype(np.uint8)

LAYERS = [  # (count, long side px, blur, brightness, fall loops per cycle)
    (12, 120, 3, .78, 1),
    (12, 190, 1, .9, 1),
    (9, 300, 0, 1.0, 2),
]
pieces = []
for li, (cnt, size, blur, bright, loops) in enumerate(LAYERS):
    for i in range(cnt):
        t = tex[random.randrange(len(tex))]
        s = size * random.uniform(.85, 1.15) / max(t.shape[:2])
        im = cv2.resize(t, (int(t.shape[1] * s), int(t.shape[0] * s)), interpolation=cv2.INTER_AREA)
        # back of the piece: its own paper colour with a soft logo mark, never mirrored text
        back = im.copy(); lum = float(im[..., :3].mean()); col = (239, 244, 246) if lum > 110 else (32, 18, 11)
        back[..., :3] = col
        if blur: im = cv2.GaussianBlur(im, (0, 0), blur); back = cv2.GaussianBlur(back, (0, 0), blur)
        pieces.append(dict(im=im, back=back, layer=li, bright=bright, loops=loops,
            x0=(i + random.random()) / cnt * (W + 200) - 100, phase=random.random(),
            drift=random.uniform(20, 60), dphase=random.random() * 6.283, dper=random.choice([1, 2]),
            a0=random.uniform(0, 360), spin=random.choice([-1, 0, 0, 1]), wob=random.uniform(10, 35),
            flip=random.choice([0, 0, 0, 1]), fphase=random.random() * 6.283, sx=random.choice([1, -1])))
pieces.sort(key=lambda p: p['layer'])

def draw(frame, p, t):
    u = t / T
    im = p['im']; h, w = im.shape[:2]; diag = math.hypot(w, h)
    y = -diag + ((p['phase'] + u * p['loops']) % 1.0) * (H + 2 * diag)
    x = p['x0'] + p['drift'] * math.sin(2 * math.pi * u * p['dper'] + p['dphase'])
    ang = math.radians(p['a0'] + 360 * p['spin'] * u + p['wob'] * math.sin(2 * math.pi * u + p['dphase']))
    c = math.cos(2 * math.pi * p['flip'] * u + p['fphase']) if p['flip'] else 1.0
    sy = max(abs(c), .06)
    ca, sa = math.cos(ang), math.sin(ang)
    # texture centre -> (x, y); scale y by tumble, then rotate
    A = np.array([[ca, -sa * sy], [sa, ca * sy]], np.float32)
    cx, cy = w / 2, h / 2
    corners = np.array([[-cx, -cy], [cx, -cy], [cx, cy], [-cx, cy]], np.float32) @ A.T + [x, y]
    x1, y1 = np.floor(corners.min(0)).astype(int) - 12; x2, y2 = np.ceil(corners.max(0)).astype(int) + 16
    X1, Y1, X2, Y2 = max(x1, 0), max(y1, 0), min(x2, W), min(y2, H)
    if X1 >= X2 or Y1 >= Y2: return
    M = np.hstack([A, (np.array([x - X1, y - Y1]) - A @ np.array([cx, cy])).reshape(2, 1)]).astype(np.float32)
    src = im if c >= 0 else p['back']
    wa = cv2.warpAffine(src, M, (X2 - X1, Y2 - Y1), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    a = wa[..., 3:4].astype(np.float32) / 255
    roi = frame[Y1:Y2, X1:X2].astype(np.float32)
    # soft drop shadow
    sh = cv2.GaussianBlur(a, (0, 0), 6 + 4 * p['layer'])
    if sh.ndim == 2: sh = sh[..., None]
    off = 6 + 5 * p['layer']
    shifted = np.zeros_like(sh); shifted[off:] = sh[:-off]
    sh = shifted * (.28 + .06 * p['layer'])
    roi = roi * (1 - sh)
    shade = p['bright'] * (.72 + .28 * abs(c)) * (1 if c >= 0 else .92)
    roi = roi * (1 - a) + wa[..., :3].astype(np.float32) * shade * a
    frame[Y1:Y2, X1:X2] = np.clip(roi, 0, 255).astype(np.uint8)

def frame_at(t):
    f = bg.copy()
    for p in pieces: draw(f, p, t)
    return f

if __name__ == '__main__':
    if sys.argv[1] == 'stills':
        for t in (0.0, 3.0, 6.0, 9.5):
            cv2.imwrite(f'still_{t}.jpg', frame_at(t), [cv2.IMWRITE_JPEG_QUALITY, 85])
    else:
        out = sys.argv[2]
        ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                               '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
        for i in range(NF): ff.stdin.write(frame_at(i / FPS).tobytes())
        ff.stdin.close(); sys.exit(ff.wait())
