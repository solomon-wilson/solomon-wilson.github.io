# Pictures for the opening room: the night view through the window (the rendered hills, out of focus), the desk wood and the wall plaster.
import sys, numpy as np, cv2
hills, far, out = sys.argv[1:4]; rng = np.random.default_rng(5); srgb = lambda c: np.clip(np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055), 0, 1)
def noise(h, w, fy, fx, seed, octaves=5):      # soft noise that repeats at the edges
    r = np.random.default_rng(seed); o = np.zeros((h, w), np.float32); a = 1
    for k in range(octaves):
        n = r.random((max(2, int(fy * 2 ** k)), max(2, int(fx * 2 ** k)))).astype(np.float32); n = np.pad(n, 2, mode='wrap'); H, W = n.shape
        y = (np.arange(h) + .5) / h * (H - 4) + 1.5; x = (np.arange(w) + .5) / w * (W - 4) + 1.5; X, Y = np.meshgrid(x.astype(np.float32), y.astype(np.float32)); o += a * cv2.remap(n, X, Y, cv2.INTER_CUBIC); a *= .5
    return (o - o.min()) / (o.max() - o.min())
def write(name, rgb, q=84): cv2.imwrite(f'{out}/{name}.webp', (np.clip(rgb, 0, 1) * 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, q])
# ---- The window ----
W, H = 1536, 768; h = np.load(hills).astype(np.float32); d = np.load(far).astype(np.float32); deg = h.shape[1] / 130; x0 = int(20 * deg); cw = int(44 * deg); top = np.zeros((int(5 * deg), cw, h.shape[2]), np.float32)
pic = np.concatenate([top, h[:, x0:x0 + cw]], 0)[:cw // 2 + int(1 * deg)]; pic = cv2.resize(pic, (W, int(W * pic.shape[0] / cw)), interpolation=cv2.INTER_CUBIC)[:H]
pic = np.concatenate([pic, np.repeat(pic[-1:], max(0, H - len(pic)), 0)], 0); a = np.clip(pic[..., 3:4], 0, 1); c = np.maximum(pic[..., :3], 0)[..., ::-1] / np.maximum(a, .05)
y = np.linspace(0, 1, H)[:, None, None]; cloud = noise(H, W, 3, 4, 2)[..., None]; sky = np.array([.012, .020, .050]) * (1 - y) + np.array([.055, .052, .085]) * y; sky = sky * (.55 + .95 * cloud ** 1.5)
lum = c @ np.array([.3, .5, .2]); ground = (lum[..., None] * np.array([.10, .14, .26]) * .55 + np.array([.004, .006, .013])); mist = np.exp(-((y - .55) / .16) ** 2) * .30; ground = ground * (1 - mist) + np.array([.045, .045, .075]) * mist
img = sky * (1 - a) + ground * a; img = cv2.GaussianBlur(img, (0, 0), 4.5); write('night', srgb(img), 80)
# Lamps in the houses become soft discs, as in a photograph focused on the desk.
light = np.zeros((H, W, 3), np.float32); top_of = np.argmax(a[..., 0] > .6, 0); tints = np.array([[1, .60, .24], [1, .70, .36], [1, .50, .16], [.80, .88, 1], [1, .80, .55]])
def disc(x, y, r, col):
    n = int(r + 3); X, Y = np.meshgrid(np.arange(-n, n + 1), np.arange(-n, n + 1)); q = np.hypot(X, Y); m = np.clip(r - q + .5, 0, 1) * (.62 + .38 * np.clip((q / r) ** 3, 0, 1)); xs, ys = int(x) - n, int(y) - n
    x1, y1, x2, y2 = max(xs, 0), max(ys, 0), min(xs + 2 * n + 1, W), min(ys + 2 * n + 1, H)
    if x2 > x1 and y2 > y1: light[y1:y2, x1:x2] += m[y1 - ys:y2 - ys, x1 - xs:x2 - xs, None] * col
for i in range(1150):
    x = rng.random() * W; t = top_of[int(x)] + 14; y_ = t + (H * .93 - t) * rng.random() ** .8; near = np.clip((y_ - 250) / 450, 0, 1); 
    if noise_at := (np.sin(x * .013 + 2) + np.sin(y_ * .021 + x * .006)) < -.9 + rng.random() * 1.2: continue
    disc(x, y_, 2.0 + 5.2 * near * (.6 + .5 * rng.random()), tints[rng.integers(5)] * (.10 + .5 * rng.random() ** 2.5))
x = 30
while x < W: disc(x, H * .885 + rng.normal() * 3, 13 + rng.random() * 3, np.array([1, .52, .17]) * .95); x += 95 + rng.random() * 60
light = light + cv2.GaussianBlur(light, (0, 0), 16) * .5; write('night-lights', srgb(light), 78)
# ---- The desk: four boards of dark, varnished wood ----
W, H = 1536, 512; wood = np.zeros((H, W, 3), np.float32); n = 4; ph = H // n
for p in range(n):
    X, Y = np.meshgrid(np.linspace(0, 1, W), np.linspace(-.5, .5, ph)); bend = noise(ph, W, 2, 3, 20 + p, 4) - .5; fine = noise(ph, W, 60, 6, 40 + p, 3); pores = noise(ph, W, 64, 40, 60 + p, 2); off = (rng.random() - .5) * 1.2
    ring = np.hypot((Y - off) * 9 + bend * 2.6, (X - rng.random()) * .55 * 4); g = .5 + .5 * np.sin(ring * 13 + bend * 5 + fine * 1.6); g = g ** 1.6; t = .58 * g + .30 * fine + .12 * noise(ph, W, 3, 5, 80 + p)
    col = np.array([.070, .026, .012]) * (1 - t[..., None]) + np.array([.300, .128, .056]) * t[..., None]; col *= (1 - .45 * np.clip((pores - .66) * 5, 0, 1))[..., None] * (.82 + .36 * rng.random()); col[:2] *= .15; col[2:4] *= .6; wood[p * ph:(p + 1) * ph] = col
write('wood', srgb(wood), 80)
# ---- The wall: trowelled plaster, as a surface-angle map with soft staining in the third channel ----
S = 512; high = noise(S, S, 5, 5, 3, 6) * 1.0 + noise(S, S, 40, 40, 4, 3) * .22; gy, gx = np.gradient(cv2.GaussianBlur(np.pad(high, 8, mode='wrap'), (0, 0), 1.2)); gx, gy = gx[8:-8, 8:-8], gy[8:-8, 8:-8]
write('plaster', np.stack([.5 + gx * 11, .5 - gy * 11, .55 + .45 * noise(S, S, 2, 2, 9, 4)], 2), 80)
import os; print({k: os.path.getsize(f'{out}/{k}.webp') // 1024 for k in ('night', 'night-lights', 'wood', 'plaster')})
