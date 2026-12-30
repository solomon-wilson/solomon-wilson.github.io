"""Bodywork shared by every vehicle: a rounded box bent into shape by warp(), and plates, seams and lights cut from the same surface."""
from kit import *

SHAPE = {}; OFFS, REF = {}, {}
def shape(warp, half, r=.17): SHAPE.update(warp=warp, half=half, r=r); OFFS.clear(); REF.clear()

def body(off=0.0, n=(44, 116, 56)):
    v, f = box_grid(n); g = np.array(SHAPE['half'], float); r = SHAPE['r']
    # more rows where the corners bend
    for a in range(3):
        c = 1 - r / g[a]; s = np.abs(v[:, a]); m = .74; v[:, a] = np.sign(v[:, a]) * np.where(s < m, s / m * c, c + (s - m) / (1 - m) * (1 - c))
    return finish(mesh('body', SHAPE['warp'](rounded(v, g, r, off)), f))

def near(o, off, depth):
    """Keeps only the faces close to the body surface, so a cut block becomes a plate."""
    bvh = BVHTree.FromObject(OFFS[off], bpy.context.evaluated_depsgraph_get()); bm = bmesh.new(); bm.from_mesh(o.data)
    dead = [f for f in bm.faces if max((bvh.find_nearest(v.co)[3] or 0) for v in f.verts) > depth]; bmesh.ops.delete(bm, geom=dead, context='FACES'); bm.to_mesh(o.data); bm.free(); return o
def skin(off, cutter, depth=.035):
    if off not in OFFS: OFFS[off] = body(off); REF[off] = reference(OFFS[off])
    o = OFFS[off].copy(); o.data = OFFS[off].data.copy(); bpy.context.scene.collection.objects.link(o); boolean(o, cutter, 'INTERSECT'); return near(o, off, depth)


def rect(x0, x1, z0, z1, r=.03): return rounded_poly([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], r)
def band(a, b, lo, hi): return prism('c', [(a, lo), (b, lo), (b, hi), (a, hi)], 0, -1.6, 1.6)
def line(poly, w, axis, a, b): c = prism('c', poly, axis, a, b); boolean(c, prism('d', grow(poly, -w), axis, a - .1, b + .1), 'DIFFERENCE'); return c

def wheel(R, W, holes=10, rim=.62):
    """Tyre and rim, lying across x with the outside towards +x."""
    w = W / 2; q = R * rim; tyre = [(q, -w * .82), (q + .03, -w), (R - .045, -w * 1.06), (R - .014, -w * .92), (R, -w * .72)]
    for g in (-.45, 0, .45): tyre += [(R, w * (g - .09)), (R - .012, w * (g - .07)), (R - .012, w * (g + .07)), (R, w * (g + .09))]
    tyre += [(R, w * .72), (R - .014, w * .92), (R - .045, w * 1.06), (q + .03, w), (q, w * .82), (q, -w * .82)]; k = q / .205
    r = lathe('r', [(.001, .045), (.045 * k, .045), (.06 * k, .03), (.075 * k, .022), (.13 * k, .055), (.172 * k, .03), (.185 * k, .035), (q, w * .84), (q + .007, w * .86), (q, w * .78), (.180 * k, .01), (.172 * k, 0), (.13 * k, .025), (.075 * k, -.01), (.001, -.01)], 56)
    for i in range(holes): a = i / holes * 6.2832; boolean(r, lathe('h', [(0, -.1), (.020 * k, -.1), (.020 * k, .1), (0, .1)], 14, 0, (0, .137 * k * math.cos(a), .137 * k * math.sin(a))), 'DIFFERENCE')
    for i in range(5): a = i / 5 * 6.2832 + .3; r = join('r', [r, lathe('n', [(0, .02), (.011, .02), (.011, .042), (0, .046)], 6, 0, (0, .062 * k * math.cos(a), .062 * k * math.sin(a)))])
    return lathe('t', tyre, 56), r, (lambda P, N: np.stack([np.arctan2(P[:, 2], P[:, 1]) / 6.2832 * 20, P[:, 0] / W * 2], 1))

def person(x, y, z, turn=0.0):
    """A seated figure, only ever seen as a dark shape through tinted glass."""
    return [lathe('h', [(.001, -.13), (.07, -.11), (.098, -.03), (.10, .04), (.075, .10), (.001, .13)], 16, 2, (x, y - .02, z)), rbox('b', (.42, .22, .56), .10, (x, y - .06, z - .43), (0, 0, turn), [8, 6, 8]), lathe('n', [(.055, -.1), (.05, .06)], 12, 2, (x, y - .03, z - .12))]

def deliver(parts, out):
    """Works out where light cannot reach, with the wheels in place, then writes the file."""
    extra = []
    for p in parts:
        if p.get('group') == 'wheel':
            for q in p['at']: s = -1 if q[0] < 0 else 1; extra.append(dict(v=p['v'] * [s, 1, 1] + q, n=p['n'] * [s, 1, 1], t=p['t'], flat=True))
    occlusion([p for p in parts if 'group' not in p] + extra, 36, 1.1, 0.0)
    for p in parts:
        if 'group' in p: occlusion([p], 24, .3); p['at'] = [[q[0], q[2], -q[1]] for q in p['at']]
    save(out, parts); import pickle; pickle.dump(parts, open(out + '.pkl', 'wb'))
