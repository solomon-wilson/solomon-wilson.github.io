# Tiling surfaces, made from noise: tar, sand, painted concrete detail. Also the palm leaf. Saves small WebP files.
import sys, numpy as np, cv2
out = sys.argv[1]; N = 1024
def noise(freq, seed, n=N):
    """Tiling smooth noise with about `freq` bumps across."""
    r = np.random.default_rng(seed); f = np.fft.fft2(r.normal(size=(n, n))); k = np.hypot(*np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n)); f *= np.exp(-((k - freq) / (freq * .45 + .5)) ** 2); a = np.real(np.fft.ifft2(f)); return (a - a.mean()) / a.std()
def normal(h, s): dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s; n = np.stack([-dx, dy, np.ones_like(h)], 2); n /= np.linalg.norm(n, axis=2, keepdims=True); return n
def save(name, rgb, q=80, a=None): im = np.clip(rgb, 0, 255).astype(np.uint8)[..., ::-1]; im = im if a is None else np.dstack([im, np.clip(a, 0, 255).astype(np.uint8)]); cv2.imwrite(f'{out}/{name}.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q])
SIZE = 768
def small(a): return cv2.resize(a.astype(np.float32), (SIZE, SIZE), interpolation=cv2.INTER_AREA)
def cells(count, seed, n=N):
    r = np.random.default_rng(seed); p = (r.random((count, 2)) * n).astype(np.float32); img = np.full((n, n), 255, np.uint8)
    for dx in (-n, 0, n):
        for dy in (-n, 0, n):
            for x, y in p: 
                X, Y = int(x + dx), int(y + dy)
                if 0 <= X < n and 0 <= Y < n: img[Y, X] = 0
    big = np.tile(img, (3, 3)); d, lab = cv2.distanceTransformWithLabels(big, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); return d[n:2*n, n:2*n], lab[n:2*n, n:2*n]
# Tar: stones pressed in binder, worn wheel tracks come later in the page.
d, lab = cells(26000, 1); r = np.random.default_rng(5); tone = r.normal(size=lab.max() + 1)[lab]; stone = np.clip(1 - d / 4.2, 0, 1) ** .6; h = stone * 1.1 + noise(6, 2) * .12 + noise(120, 3) * .10
crack = np.zeros((N, N), np.float32)
for k in range(7):
    x, y, a = r.random() * N, r.random() * N, r.random() * 6.3; a0 = a
    for i in range(900): a += r.normal() * .16 - .02 * np.sin(a - a0); x += np.cos(a) * 1.4; y += np.sin(a) * 1.4; crack[int(y) % N, int(x) % N] = 1
crack = cv2.GaussianBlur(np.tile(crack, (3, 3)), (0, 0), 1.3)[N:2*N, N:2*N]; crack = np.clip(crack * 3.2, 0, 1); h -= crack * 1.6
base = 92 + tone * 13 * (stone > .25) + noise(5, 7) * 5 + noise(60, 8) * 4 + stone * 16 - crack * 60; save('tar', small(np.stack([base * 1.03, base, base * .97], 2)), 62)
nn = normal(cv2.GaussianBlur(h, (0, 0), .8), 1.5); rough = np.clip(.80 + noise(5, 9) * .05 - stone * .10 + crack * .1, 0, 1); save('tar-n', small(np.stack([(nn[..., 0] * .5 + .5) * 255, (nn[..., 1] * .5 + .5) * 255, rough * 255], 2)), 62)
# Sand: wind ripples and footprints.
yy, xx = np.mgrid[0:N, 0:N] / N; warp = noise(3, 21) * .010 + noise(9, 22) * .004; rip = np.sin((yy * 26 + warp * 60 + np.sin(xx * 6.2832) * .3) * 6.2832) * .5 + .5; h = rip ** 1.4 * .55 + noise(4, 23) * .9 + noise(180, 24) * .16 + noise(330, 25) * .13
for k in range(70):
    x, y, a, s = r.random() * N, r.random() * N, r.random() * 6.3, r.uniform(9, 15); X = (xx * N - x + N / 2) % N - N / 2; Y = (yy * N - y + N / 2) % N - N / 2; u = (X * np.cos(a) + Y * np.sin(a)) / (s * 1.9); v = (-X * np.sin(a) + Y * np.cos(a)) / s; q = u * u + v * v; h += -1.5 * np.exp(-q * 1.4) + .55 * np.exp(-((np.sqrt(q) - 1.35) / .3) ** 2)
g = noise(400, 30) * 7 + noise(150, 31) * 5 + noise(5, 32) * 6 + (rip - .5) * 7; dark = (r.random((N, N)) > .996) * -45; save('sand', small(np.stack([204 + g + dark, 172 + g * .95 + dark, 132 + g * .85 + dark], 2)), 62); nn = normal(cv2.GaussianBlur(h, (0, 0), 1.1), 1.3); save('sand-n', small(np.stack([(nn[..., 0] * .5 + .5) * 255, (nn[..., 1] * .5 + .5) * 255, np.full((N, N), 235.)], 2)), 62)
# One palm leaf, lying along the picture: a rib and long leaflets that hang and split.
W, Hh = 1024, 384; S = 2; img = np.zeros((Hh * S, W * S, 4), np.uint8); r = np.random.default_rng(12)
for side in (-1, 1):
    for i in range(118):
        t = .045 + .935 * i / 118 + r.uniform(-.004, .004); L = (.98 * np.sin(np.pi * min(1, .16 + .80 * t)) ** .7) * (Hh / 2 - 5) * r.uniform(.86, 1.0); a = 1.12 - .62 * t + r.uniform(-.07, .07); x, y = t * W, Hh / 2; n = 14; left, right = [], []; wd = r.uniform(6.0, 8.4) * (1 - .4 * t)
        for k in range(n + 1): q = k / n; ww = wd * (np.sin(np.pi * min(1, .12 + q * .88)) ** .6); left.append((x - ww * .5, y)); right.append((x + ww * .5, y)); x += np.cos(a) * L / np.sin(max(a, .6)) / n * .9; y += side * np.sin(a) * L / n * 1.03; a -= .015
        c = np.array([r.uniform(52, 78), r.uniform(92, 122), r.uniform(28, 44)]) * r.uniform(.78, 1.12); c = c if r.random() > .06 else np.array([140, 118, 58]); poly = (np.array(left + right[::-1]) * S).astype(np.int32); cv2.fillPoly(img, [poly], (int(c[0]), int(c[1]), int(c[2]), 255), cv2.LINE_AA)
        mid = ((np.array(left) + np.array(right)) / 2 * S).astype(np.int32); cv2.polylines(img, [mid], False, tuple(int(v * 1.35) for v in c) + (255,), 1, cv2.LINE_AA)
for x in range(0, W * S - 8): k = x / (W * S); cv2.line(img, (x, int(Hh * S / 2 - 6 * S * (1 - k) ** .8 * .7 - 1)), (x, int(Hh * S / 2 + 6 * S * (1 - k) ** .8 * .7 + 1)), (128, 132, 66, 255), 1)
img = cv2.resize(img, (W, Hh), interpolation=cv2.INTER_AREA).astype(np.float32); al = img[..., 3:]; rgb = img[..., :3] / np.maximum(al / 255, .02); solid = al[..., 0] > 100; fill = rgb.copy(); fill[~solid] = (62, 100, 34); save('frond', fill, 78, al[..., 0])

# The sea's surface: waves of many lengths, mostly running one way.
n = 512; r = np.random.default_rng(4); kx, ky = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n); k = np.hypot(kx, ky); k[0, 0] = 1; al = (kx * .35 + ky * .94) / k; ph = np.exp(-(3.2 / k) ** 2) / k ** 3.35 * (.12 + al ** 2) * (k < 150); f = np.fft.fft2(r.normal(size=(n, n))) * np.sqrt(ph); h = np.real(np.fft.ifft2(f)); h /= h.std(); h = np.sign(h) * np.abs(h) ** 1.0 + .16 * h * h; nn = normal(h, 1.0); s0 = np.abs(nn[..., :2]).std(); nn = normal(h, .22 / s0); save('water-n', np.stack([(nn[..., 0] * .5 + .5) * 255, (nn[..., 1] * .5 + .5) * 255, np.clip(128 + h * 40, 0, 255)], 2), 80)
