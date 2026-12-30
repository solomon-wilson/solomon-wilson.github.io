# Lays the rendered hills over the sky photograph with haze, and writes the strip the page uses.
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import sys, numpy as np, cv2
hills, far, sky, out, width = sys.argv[1:6]; width = int(width)
im = cv2.imread(sky); H, W = im.shape[:2]; deg = W / 360; lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(np.float32); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
s = lin(im / 255.); k = np.clip((s[..., 1:2] - .25) / .5, 0, 1); s[..., 0:1] = np.maximum(s[..., 0:1], s[..., 1:2] * .46 * k)
h = np.load(hills).astype(np.float32); d = np.load(far).astype(np.float32); size = (int(130 * deg), int(20 * deg)); h = cv2.resize(h, size, interpolation=cv2.INTER_LANCZOS4); d = cv2.resize(d, size, interpolation=cv2.INTER_LINEAR)
a = np.clip(h[..., 3:4], 0, 1); km = d[..., :1] / np.maximum(d[..., 3:4], .05) if d.shape[2] == 4 else d[..., :1]; c = h[..., :3] / np.maximum(a, .05)
x = W // 2 + int(-118 * deg); y = H // 2 - int(19 * deg); back = s[y:y + size[1], x:x + size[0]]
low = cv2.GaussianBlur(s[H // 2 - int(3 * deg):H // 2 - int(.3 * deg)].mean(0, keepdims=True), (0, 0), 90)[:, x:x + size[0]]; lum = (low @ np.array([.1, .6, .3]))[..., None]; air = (low * .35 + lum * np.array([.52, .56, .95]) * .65) * .80
el = (H // 2 - (y + np.arange(size[1])))[:, None, None] / deg; k = 1 - np.exp(-(km * (.24 + .30 * np.exp(-np.maximum(el, 0) / 1.5))) ** 1.15); lit = c * float(sys.argv[6]) * (1 - k) + air * k
s[y:y + size[1], x:x + size[0]] = back * (1 - a) + lit * a
# The strip: 118 degrees to each side, from 2 degrees below the sea line to 42 above.
cut = s[H // 2 - int(42 * deg):H // 2 + int(2 * deg), W // 2 - int(118 * deg):W // 2 + int(118 * deg)]; edge = H // 2 - (H // 2 - int(42 * deg)); below = cut[edge - int(.25 * deg):edge - int(.05 * deg)].mean(0); cut[edge:] = below
full = (np.clip(srgb(cut), 0, 1) * 255).astype(np.uint8); strip = cv2.resize(full, (width, int(width * full.shape[0] / full.shape[1])), interpolation=cv2.INTER_AREA); cv2.imwrite(out + '/sky.webp', strip, [cv2.IMWRITE_WEBP_QUALITY, 86]); light = cv2.imread(sys.argv[7]); light = np.roll(light, -light.shape[1] // 4, 1); cv2.imwrite(out + '/light.webp', light, [cv2.IMWRITE_WEBP_QUALITY, 88]); print(strip.shape, os.path.getsize(out + '/sky.webp') // 1024, 'KB'); cv2.imwrite('/tmp/strip.jpg', full[int(18 * deg):, int(0 * deg):int(140 * deg)])
