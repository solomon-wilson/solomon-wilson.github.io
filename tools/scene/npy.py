import bpy, sys, numpy as np
for p in sys.argv[1:]:
    im = bpy.data.images.load(p); im.colorspace_settings.name = 'Non-Color'; a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], 4)[::-1]; np.save(p.replace('.exr', '.npy'), a[..., [2, 1, 0, 3]].astype(np.float16)); print(p, a.shape, a.max((0, 1)))
