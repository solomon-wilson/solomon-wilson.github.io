"""Everything beside the road: palms, boats, houses, lamps, poles, railings, rocks and the frame that holds each card. Metres; +y is forward."""
import sys, math, random; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
import pickle

def palm(seed, height, lean):
    r = random.Random(seed); n = 46; path = []
    for i in range(n + 1): t = i / n; path.append(Vector((lean * (t ** 1.7) * .9 + .06 * math.sin(t * 7 + seed), .25 * math.sin(t * 2.4 + seed), height * t)))
    pts, rad = [], []
    for i, p in enumerate(path):
        t = i / n; base = .15 + .12 * math.exp(-t * 14) - .055 * t; pts.append(p); rad.append(base * (1.06 if i % 2 else .97))
    trunk = tube('trunk', pts, rad, 12); top = path[-1]; vs, fs, uv = [], [], []; count = 25; seg = 9
    for k in range(count):
        a = k * 2.39996 + r.random() * .3; age = k / count; up = 1.25 - 1.95 * age + r.uniform(-.1, .1); L = r.uniform(3.7, 4.6) * (1 - .15 * (age < .15)); W = .62; droop = r.uniform(.9, 1.35)
        d = np.array((math.cos(a), math.sin(a), 0)); s = np.array((-math.sin(a), math.cos(a), 0)); p = np.array(top) + d * .05; ang = up; roll = r.uniform(-.35, .35); k0 = len(vs)
        for i in range(seg + 1):
            t = i / seg; f = d * math.cos(ang) + np.array((0, 0, 1)) * math.sin(ang); nrm = np.cross(s, f); nrm = nrm if nrm[2] > 0 else -nrm; w = W * (1 if i else .8); sag = .30 + .35 * t
            for q, side in ((-1, -1), (0, 0), (1, 1)): vs.append(tuple(p + (s * math.cos(roll) + nrm * math.sin(roll)) * w * side - nrm * w * sag * abs(side))); uv.append((t, .5 + side * .5))
            p = p + f * L / seg; ang -= droop * (1.5 / seg) * (.5 + 1.1 * t)
            if i: b = k0 + (i - 1) * 3; fs += [[b, b + 1, b + 4, b + 3], [b + 1, b + 2, b + 5, b + 4]]
    crown = mesh('crown', vs, fs); nuts = join('nuts', [rbox('n', (.20, .20, .26), .098, (top.x + math.cos(a) * .24, top.y + math.sin(a) * .24, top.z - .22 - .1 * (i % 2)), (r.random(), r.random(), 0), [5, 5, 5]) for i, a in enumerate(np.linspace(0, 5.6, 7))])
    return trunk, crown, np.array(uv), nuts, top

def crown_part(name, crown, uv, top):
    v, t = tris(crown); n = vertex_normals(v, t); n[n[:, 2] < 0] *= -1; out = v - np.array(top); d = np.linalg.norm(out, axis=1, keepdims=True); n = n * .55 + out / np.maximum(d, .2) * .45 + np.array((0, 0, .25)); n /= np.linalg.norm(n, axis=1, keepdims=True)
    bpy.data.objects.remove(crown); return dict(name=name, mat='frond', v=v, n=n, t=t, uv=uv, ao=np.clip(.35 + .24 * d[:, 0], 0, 1), done=True)

def boat():
    L = 4.3; ns, nr = 44, 12; vs, fs = [], []
    def sec(y):
        t = y / L; hw = .78 * (1 - abs(t) ** 2.6) ** .75 + .02; sheer = .95 + .95 * max(t, 0) ** 2.6 + .35 * max(-t, 0) ** 2.4; keel = .02 + .75 * abs(t) ** 5; return hw, sheer, keel
    for inner in (0, 1):
        for i in range(ns + 1):
            y = -L + 2 * L * i / ns; hw, sh, ke = sec(y); off = .045 * inner
            for j in range(nr + 1):
                a = -1 + 2 * j / nr; q = abs(a); x = math.copysign(max(hw - off, .001) * (1 - (1 - q) ** 2.1) ** .62, a) if q else 0; z = ke + off + (sh - ke - off) * q ** 1.7; vs.append((x, y, z))
    row = nr + 1; k = (ns + 1) * row
    for i in range(ns):
        for j in range(nr): a = i * row + j; fs += [[a, a + 1, a + row + 1, a + row], [k + a, k + a + row, k + a + row + 1, k + a + 1]]
        for j in (0, nr): a = i * row + j; fs.append([a, a + row, k + a + row, k + a])
    hull = mesh('hull', vs, fs); rails = [tube('g', [(s * (sec(y)[0] + .01), y, sec(y)[1]) for y in np.linspace(-L + .05, L - .05, 40)], .038, 6) for s in (-1, 1)]
    wood = rails + [rbox('t', (2 * sec(y)[0] * .97, .24, .045), .012, (0, y, sec(y)[1] - .18), n=[2, 2, 2]) for y in (-2.9, -1.5, 0, 1.5, 2.8)] + [rbox('rib', (.03, .05, .5), .01, (s * sec(y)[0] * .93, y, sec(y)[1] - .36), n=[1, 1, 2]) for y in np.linspace(-3.2, 3.2, 12) for s in (-1, 1)] + [tube('m', [(0, 1.5, .1), (.05, 1.5, 3.9)], [.05, .032], 8), tube('oar', [(-.4, -2.6, .82), (.35, 1.9, 1.12)], .022, 6)]
    net = rbox('net', (1.1, 1.3, .5), .2, (0, -.75, .62), n=[16, 18, 8], noise=.05, seed=4); return hull, join('w', wood), net

def house(kind):
    """Small concrete houses with zinc roofs, verandas and lit windows. Returns wall, roof, dark openings, lit openings."""
    r = random.Random(kind); w, d, floors = [(7, 8, 1), (8, 9, 2), (6, 7, 1), (9, 8, 2), (7, 7, 3)][kind]; h = 3.0 * floors + .4; wall = [rbox('w', (w, d, h + 3), .03, (0, 0, (h - 3) / 2), n=[1, 1, 1])]; roof, dark, lit = [], [], []; o = .55; e = h - .05; rise = [1.5, 1.9, 1.2, 1.7, 0][kind]
    if kind == 4: wall += [rbox('p', (w + .3, d + .3, .18), .02, (0, 0, h), n=[1, 1, 1])] + [rbox('p', (.12, d, .8), .02, (s * w / 2, 0, h + .4), n=[1, 1, 1]) for s in (-1, 1)] + [rbox('c', (.3, .3, 1.3), .02, (x, y, h + .7), n=[1, 1, 1]) for x in (-w / 2 + .3, w / 2 - .3) for y in (-d / 2 + .3, d / 2 - .3)]; roof.append(lathe('tank', [(0, h + 2.2), (.65, h + 2.15), (.7, h + 1), (0, h + 1)], 16, 2, (1.4, 1, 0)))
    elif kind in (0, 2): # gable
        a, b = w / 2 + o, d / 2 + o; roof.append(mesh('r', [(-a, -b, e), (0, -b, e + rise), (a, -b, e), (-a, b, e), (0, b, e + rise), (a, b, e), (-a, -b, e - .07), (0, -b, e + rise - .07), (a, -b, e - .07), (-a, b, e - .07), (0, b, e + rise - .07), (a, b, e - .07)], [[0, 1, 4, 3], [1, 2, 5, 4], [6, 9, 10, 7], [7, 10, 11, 8], [0, 6, 7, 1], [1, 7, 8, 2], [3, 4, 10, 9], [4, 5, 11, 10], [0, 3, 9, 6], [2, 8, 11, 5]])); wall.append(mesh('g', [(-w / 2, -d / 2, h - .1), (w / 2, -d / 2, h - .1), (0, -d / 2, e + rise - .1), (-w / 2, d / 2, h - .1), (w / 2, d / 2, h - .1), (0, d / 2, e + rise - .1)], [[0, 1, 2], [4, 3, 5]]))
    else: # hip
        a, b, c = w / 2 + o, d / 2 + o, max(d / 2 - w / 2, .4); roof.append(mesh('r', [(-a, -b, e), (a, -b, e), (a, b, e), (-a, b, e), (0, -c, e + rise), (0, c, e + rise), (-a, -b, e - .08), (a, -b, e - .08), (a, b, e - .08), (-a, b, e - .08)], [[0, 1, 4], [1, 2, 5, 4], [2, 3, 5], [3, 0, 4, 5], [6, 9, 8, 7], [0, 6, 7, 1], [1, 7, 8, 2], [2, 8, 9, 3], [3, 9, 6, 0]]))
    for f in range(floors):
        z = 1.55 + f * 3
        for face in range(4):
            long = d if face % 2 else w; k = 3 if long > 7.5 else 2
            for i in range(k):
                c = (i - (k - 1) / 2) * long / k; door = f == 0 and face == 0 and i == 0; ww, hh, zz = (.95, 2.1, 1.05) if door else (1.15, 1.15, z); (lit if r.random() < .34 else dark).append(rbox('o', (ww, .10, hh) if face % 2 == 0 else (.10, ww, hh), .01, {0: (c, -d / 2 - .01, zz), 1: (w / 2 + .01, c, zz), 2: (c, d / 2 + .01, zz), 3: (-w / 2 - .01, c, zz)}[face], n=[1, 1, 1]))
                if not door: wall.append(rbox('sill', (1.4, .22, .08) if face % 2 == 0 else (.22, 1.4, .08), .01, {0: (c, -d / 2 - .1, zz - .62), 1: (w / 2 + .1, c, zz - .62), 2: (c, d / 2 + .1, zz - .62), 3: (-w / 2 - .1, c, zz - .62)}[face], n=[1, 1, 1]))
        if kind in (1, 3) and f == 1: wall += [rbox('b', (w, 1.5, .16), .02, (0, -d / 2 - .75, 3.05), n=[1, 1, 1]), rbox('b', (w, .08, .8), .02, (0, -d / 2 - 1.46, 3.5), n=[1, 1, 1])] + [rbox('c', (.24, .24, 6), .02, (x, -d / 2 - 1.38, 3), n=[1, 1, 1]) for x in (-w / 2 + .2, 0, w / 2 - .2)]
    if kind in (0, 2): roof.append(rbox('v', (w * .8, 1.9, .06), .01, (0, -d / 2 - .9, 2.55), (.14, 0, 0), n=[1, 1, 1])); wall += [rbox('c', (.14, .14, 2.5), .01, (x, -d / 2 - 1.7, 1.2), n=[1, 1, 1]) for x in (-w * .36, w * .36)]
    return wall, roof, dark, lit

def main(out):
    reset(); parts = []; add = lambda *a, **k: parts.append(part(*a, **k)); trunks = lambda P, N: np.stack([np.arctan2(P[:, 1], P[:, 0]) / 6.2832 * 2, P[:, 2] / 1.2], 1); groups = {}
    for i, (h, lean) in enumerate(((9.5, 1.9), (7.6, -1.2), (11.2, .9))):
        t, c, uv, nuts, top = palm(i + 3, h, lean); a = len(parts); add(f'palm{i} trunk', 'trunk', t, uv=trunks, angle=60); parts.append(crown_part(f'palm{i} crown', c, uv, top)); add(f'palm{i} nuts', 'nut', nuts); parts[a]['ao'] = np.clip(1 - .55 * smooth(h - 1.6, h, parts[a]['v'][:, 2]), 0, 1); parts[a + 2]['ao'] = np.full(len(parts[a + 2]['v']), .45)
        for p in (parts[a], parts[a + 2]): p['done'] = True
    def group(items, ground=0.0, rays=40, reach=2.0): occlusion(items, rays, reach, ground); [p.update(done=True) for p in items]
    a = len(parts); hull, wood, net = boat(); add('boat hull', 'hull', hull, angle=50); add('boat wood', 'wood', wood); add('boat net', 'net', net); group(parts[a:], 0.0, 40, .9)
    # The board that holds a card, 5.35 m wide and 5.12 m high, standing on two posts. Its face is at y = 0, looking towards -y.
    W, Hh, base = 5.35, 5.12, .87; a = len(parts); steel = []
    for s in (-1, 1): steel += [rbox('p', (.05, .30, Hh + base + 4.2), .006, (s * 1.55 - .09, .34, (Hh + base - 4.2) / 2), n=[1, 1, 1]), rbox('p', (.05, .30, Hh + base + 4.2), .006, (s * 1.55 + .09, .34, (Hh + base - 4.2) / 2), n=[1, 1, 1]), rbox('p', (.16, .03, Hh + base + 4.2), .004, (s * 1.55, .34, (Hh + base - 4.2) / 2), n=[1, 1, 1])]
    for z in np.linspace(base + .25, base + Hh - .25, 5): steel.append(rbox('r', (W - .1, .07, .09), .008, (0, .15, z), n=[1, 1, 1]))
    steel += [tube('d', [(-1.5, .42, base + .3), (1.5, .42, base + Hh - .4)], .03, 6), tube('d', [(1.5, .42, base + .3), (-1.5, .42, base + Hh - .4)], .03, 6)]
    for x in (-1.75, 0, 1.75): steel += [tube('a', bend([(x, .10, base + Hh + .02), (x, .02, base + Hh + .32), (x, -.85, base + Hh + .42)], 5, .16), .018, 8), rbox('h', (.62, .20, .09), .03, (x, -.92, base + Hh + .39), (.5, 0, 0), [4, 4, 3])]
    add('board steel', 'galvanised', join('s', steel)); rim = [rbox('f', (W + .16, .16, .10), .015, (0, .05, base - .05), n=[2, 2, 2]), rbox('f', (W + .16, .16, .10), .015, (0, .05, base + Hh + .05), n=[2, 2, 2]), rbox('f', (.10, .16, Hh + .1), .015, (-W / 2 - .05, .05, base + Hh / 2), n=[2, 2, 2]), rbox('f', (.10, .16, Hh + .1), .015, (W / 2 + .05, .05, base + Hh / 2), n=[2, 2, 2]), rbox('b', (W, .05, Hh), .01, (0, .09, base + Hh / 2), n=[2, 2, 2])]
    add('board frame', 'frame', join('f', rim)); group(parts[a:], None, 40, 1.2); add('board lights', 'lamp warm', join('l', [rbox('l', (.52, .13, .02), .005, (x, -.945, base + Hh + .34), (.5, 0, 0), [1, 1, 1]) for x in (-1.75, 0, 1.75)]), flat=True)
    a = len(parts); add('lamp pole', 'galvanised', join('l', [lathe('b', [(0, 0), (.20, 0), (.20, .04), (.11, .06), (.10, .5), (0, .5)], 20, 2), tube('p', bend([(0, 0, 0), (0, 0, 7.4), (1.9, 0, 7.95)], 8, .7), .06, 10), rbox('h', (.78, .27, .10), .045, (2.12, 0, 7.98), (0, -.16, 0), [6, 5, 4])])); group(parts[a:], 0, 32, 1); add('lamp light', 'lamp warm', rbox('l', (.56, .19, .02), .008, (2.13, 0, 7.925), (0, -.16, 0), [1, 1, 1]), flat=True)
    a = len(parts); add('pole', 'wood', join('p', [tube('p', [(0, 0, -1), (.03, .02, 8.6)], [.15, .10], 12), rbox('x', (1.7, .10, .12), .012, (0, 0, 8.1), n=[2, 1, 1]), tube('s', [(.6, .04, 8.05), (.03, .04, 7.5)], .018, 6)])); add('pole caps', 'cap', join('c', [lathe('c', [(0, 8.38), (.035, 8.36), (.055, 8.30), (.03, 8.27), (.055, 8.23), (.02, 8.18), (0, 8.18)], 12, 2, (x, 0, 0)) for x in (-.72, 0, .72)])); group(parts[a:], 0, 32, 1)
    a = len(parts); post = [prism('p', rounded_poly([(-.10, -.5), (.10, -.5), (.075, .78), (-.075, .78)], .03, 3), 1, y - .08, y + .08) for y in (0,)] ; add('rail post', 'concrete', join('p', post)); add('rail bars', 'galvanised', join('b', [tube('b', [(0, -1.5, z), (0, 1.5, z)], .034, 8) for z in (.36, .64)])); group(parts[a:], 0, 32, .8)
    for i in range(3):
        v, f = box_grid((16, 16, 16)); v = v / np.linalg.norm(v, axis=1, keepdims=True); rng = np.random.default_rng(i); q = v.copy(); d = np.ones(len(v))
        for k in range(26): m = rng.normal(size=3); m /= np.linalg.norm(m); d = np.minimum(d, rng.uniform(.62, .95) / np.maximum(v @ m, .05))
        o = finish(mesh('rock', v * d[:, None] * [1.0, .85, .62], f)); a = len(parts); add(f'rock{i}', 'rock', o, angle=28, ratio=.7); group(parts[a:], -.25, 32, .8)
    for i in range(5):
        wall, roof, dark, lit = house(i); a = len(parts); add(f'house{i} wall', 'wall', join('w', wall), angle=20); add(f'house{i} roof', 'roof', join('r', roof), angle=20)
        for nme, mat, os in (('dark', 'opening', dark), ('lit', 'window', lit)):
            if os: add(f'house{i} {nme}', mat, join('o', os), angle=20)
        group(parts[a:], 0, 32, 3)
    for p in parts:
        if not p.get('done') and 'ao' not in p: p['ao'] = np.ones(len(p['v']))
    save(out, parts); pickle.dump(parts, open(out + '.pkl', 'wb')); print({p['name']: len(p['t']) for p in parts})
main(sys.argv[1])
