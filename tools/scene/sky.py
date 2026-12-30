# Turns the sunrise photograph (Poly Haven, CC0) into what the world needs: straight ahead sits a quarter of the way across, everything below the sea line
# is replaced, and the sun's real brightness is put back for lighting. Writes sky_full.png (8k strip), sky_eq.hdr (Blender) and light.webp (the page).
import sys, numpy as np, cv2
src, out = sys.argv[1:3]
im = cv2.imread(src); H, W = im.shape[:2]                       # 4096 x 8192
glow = int((6387 + (780-1000)/2000*W) % W)                     # the yellow glow over the sea
ahead = glow - int(9/360*W)                                    # the glow sits 9 degrees right of straight ahead
im = np.roll(im, W//4 - ahead, 1)
deg = W/360; mid = H//2
# Paint out the far city on the left: stretch the sky above it down to the sea line.
top, foot = mid - int(22*deg), mid + int(1.2*deg)
x0, x1 = W//4 - int(118*deg), W//4 - int(47*deg)
full = np.roll(im, W//2 - W//4, 1); x0 += W//4; x1 += W//4       # work with straight ahead in the middle
def fill(a, b, clear, fade):
    y1 = mid - int(clear*deg); part = full[top:y1, a:b]
    tall = cv2.resize(part, (b-a, foot-top), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    k = np.ones(b-a, np.float32); n = int(fade*deg); k[:n] = np.linspace(0,1,n); k[-n:] = np.linspace(1,0,n); k = (k*k*(3-2*k))[None,:,None]
    full[top:foot, a:b] = (tall*k + full[top:foot, a:b]*(1-k)).astype(np.uint8)
fill(x0, x1, 11.5, 9)
fill(W//2+int(76*deg), W//2+int(150*deg), 12.5, 6)
row = mid + int(.2*deg)                                          # below the sea line: a dark, warm sea
cv2.imwrite(out+'/sky_full.png', full)
lin = np.where(full/255. <= .04045, full/255./12.92, ((full/255.+.055)/1.055)**2.4).astype(np.float32)
def light(size):
    s = cv2.resize(lin, size, interpolation=cv2.INTER_AREA); h = s.shape[0]; m = s.max(2, keepdims=True)
    s = s*(1 + 7*np.clip((m-.62)/.38, 0, 1)**2.2)
    horizon = s[int(h*.46):int(h*.495)].mean(0, keepdims=True); y = np.arange(h)[:,None,None]/h
    below = horizon*np.array([.5,.42,.36])*np.clip(1.15-(y-.5)*2.4, .25, 1)
    k = np.clip((y-.499)/.01, 0, 1); return (s*(1-k)+below*k).astype(np.float32)
eq = np.roll(light((4096,2048)), -1024, 1); cv2.imwrite(out+'/sky_eq.hdr', eq)
small = light((512,256)); cv2.imwrite(out+'/light.png', (np.clip(small/8,0,1)**(1/2.2)*255).astype(np.uint8))
cv2.imwrite(out+'/look.jpg', cv2.resize(full[int(H*.3):int(H*.53)], (2000, int(2000*H*.23/W))))
