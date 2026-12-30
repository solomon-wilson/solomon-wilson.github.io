"""The minibus: a generic long-roof van of the kind that works Freetown's routes. Metres; +y is forward, z is up. No maker's shape or badge is copied."""
import sys, math, time; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from vehicle import *

HX, HY, ZB, ZT = 0.86, 2.42, 0.30, 2.04
H = (ZT - ZB) / 2; ZC = (ZT + ZB) / 2

def warp(p):
    x, y, z = p[:, 0].copy(), p[:, 1].copy(), p[:, 2] + ZC
    k = (z - ZB) / (ZT - ZB)
    front = -0.05 * smooth(.0, .5, k) - 0.80 * np.clip((z - 1.08) / (ZT - 1.08), 0, 1.02) ** 1.12
    y = y + front * smooth(0.25, HY, y); y = y + 0.13 * np.clip((z - 1.15) / .85, 0, 1) ** 1.4 * smooth(-1.6, -HY, y) + .05 * (1 - smooth(0, .25, k)) * (smooth(-1.6, -HY, y) - smooth(1.6, HY, y))
    y = y - .10 * (np.abs(p[:, 0]) / HX) ** 2.6 * smooth(1.2, HY, p[:, 1]) + .05 * (np.abs(p[:, 0]) / HX) ** 3 * smooth(-1.5, -HY, p[:, 1])
    side = 1 - 0.15 * np.clip((z - 1.05) / (ZT - 1.05), 0, 1.05) ** 1.35 - .05 * (1 - smooth(0, .3, k)) - .07 * smooth(1.2, HY, p[:, 1]) ** 2 - .025 * smooth(-1.7, -HY, p[:, 1]) ** 2
    x = x * side; w = np.clip((np.abs(p[:, 0]) / HX - .8) / .2, 0, 1)
    x = x + np.sign(x) * w * (.014 * np.exp(-((z - 1.03) / .035) ** 2) + .012 * np.exp(-((z - .62) / .05) ** 2))
    # lips round the wheels
    for yc in (WF, WR):
        r = np.hypot(p[:, 1] - yc, z - .33); x = x + np.sign(x) * w * .022 * np.exp(-((r - .41) / .035) ** 2)
    z = z + .035 * (1 - (p[:, 0] / HX) ** 2) * smooth(.8, 1, k) - .03 * smooth(.9, 1, k) * smooth(.6, 1.9, p[:, 1])
    return np.stack([x, y, z], 1)
WF, WR = 1.50, -1.38

def main(out):
    t0 = time.time(); reset(); shape(warp, (HX, HY, H)); parts = []; add = lambda *a, **k: parts.append(part(*a, **k))
    # Windows, as outlines seen from the side (y, z), the back and the front (x, z).
    side = [rounded_poly([(.96, 1.10), (1.80, 1.12), (1.26, 1.80), (.96, 1.84)], [.05, .09, .07, .05]), rounded_poly([(-.34, 1.10), (.86, 1.10), (.86, 1.84), (-.34, 1.85)], .06), rounded_poly([(-1.98, 1.13), (-.46, 1.10), (-.46, 1.85), (-1.90, 1.83)], [.12, .06, .06, .12])]
    back = rounded_poly([(-.66, 1.14), (.66, 1.14), (.58, 1.80), (-.58, 1.80)], .09); front = rounded_poly([(-.76, 1.13), (.76, 1.13), (.63, 1.90), (-.63, 1.90)], .10)
    holes = [('side', p) for p in side] + [('back', back), ('front', front)]
    def cutters(kind, poly):
        if kind == 'side': return [prism('c', poly, 0, .5, 1.3), prism('c', poly, 0, -1.3, -.5)]
        if kind == 'back': return [prism('c', poly, 1, -3, -1.75)]
        return [prism('c', poly, 1, .75, 3)]
    shell = body(0); REF[0] = reference(shell); OFFS[0] = body(0)
    boolean(shell, body(-.045, (18, 40, 22)), 'DIFFERENCE')
    for kind, poly in holes:
        for c in cutters(kind, poly): boolean(shell, c, 'DIFFERENCE')
    for y in (WF, WR):
        for s in (-1, 1): boolean(shell, lathe('c', [(0, 0), (.405, 0), (.405, .5), (0, .5)], 48, 0, (s * .72 - .25, y, .33)), 'DIFFERENCE')
    print('shell', len(shell.data.polygons), round(time.time() - t0, 1)); add('shell', 'paint', shell, ref=REF[0], ratio=.5)
    glass, seal = [], []
    for kind, poly in holes:
        for c in cutters(kind, grow(poly, .004)): glass.append(skin(-.014, c, .004))
        for c, d in zip(cutters(kind, grow(poly, .022)), cutters(kind, grow(poly, -.012))): boolean(c, d, 'DIFFERENCE'); seal.append(skin(.003, c, .02))
    add('glass', 'glass', join('g', glass), ref=REF[-.014], ratio=.3, open=True); add('seals', 'rubber', join('s', seal), ref=REF[.003], ratio=.5)
    print('glass', round(time.time() - t0, 1))
    # Bumpers, lights, seams and trim are pieces of the same surface, slightly further out.
    bump = [skin(.04, band(-3, -2.12, .32, .66), .07), skin(.04, band(1.98, 3, .30, .68), .07)]; add('bumpers', 'plastic', join('b', bump), ref=REF[.04], ratio=.35)
    lamps = {'red': [], 'amber': [], 'white': []}
    for s in (-1, 1):
        for mat, z0, z1 in (('red', .98, 1.30), ('amber', .885, .97), ('white', .79, .875)): lamps[mat].append(skin(.016, prism('c', rect(*sorted((s * .665, s * .92)), z0, z1, .02), 1, -3, -2.0), .03))
        lamps['red'].append(skin(.046, prism('c', rect(*sorted((s * .5, s * .7)), .44, .50, .02), 1, -3, -2.0), .02))
    for m, os in lamps.items(): add('tail ' + m, 'lamp ' + m, join('l', os), ref=REF[.016], ratio=.6)
    head = [skin(.012, prism('c', rounded_poly([(s * .42, .80), (s * .80, .82), (s * .80, 1.02), (s * .50, .98)][::s], .05), 1, 1.7, 3), .03) for s in (-1, 1)]; add('headlamps', 'lamp head', join('h', head), ref=REF[.012], ratio=.6)
    grille = [skin(.010, prism('c', rect(-.38, .38, .80 + i * .052, .832 + i * .052, .008), 1, 1.7, 3), .02) for i in range(4)] + [skin(.045, prism('c', rect(-.55, .55, .40, .54, .03), 1, 1.7, 3), .02)]; add('grille', 'rubber', join('gr', grille), ref=REF[.010], ratio=.6)
    seam = []
    for s in (-1, 1):
        a, b = (.5, 1.4) if s > 0 else (-1.4, -.5)
        seam.append(skin(.0015, line(rounded_poly([(.91, .42), (1.62, .46), (1.90, 1.08), (1.30, 1.90), (.91, 1.92)], .07), .009, 0, a, b), .01))
    seam.append(skin(.0015, line(rounded_poly([(-.40, .42), (.90, .42), (.90, 1.93), (-.40, 1.93)], .06), .009, 0, .5, 1.4), .01))
    seam.append(skin(.0015, prism('c', [(-2.05, 1.045), (-.40, 1.045), (-.40, 1.065), (-2.05, 1.065)], 0, .5, 1.4), .01))
    seam.append(skin(.0015, line(rounded_poly([(-.80, .68), (.80, .68), (.80, 1.12), (.655, 1.90), (-.655, 1.90), (-.80, 1.12)], .07), .011, 1, -3, -1.8), .01))
    add('seams', 'rubber', join('se', seam), ref=REF[.0015], ratio=.6); print('trim', round(time.time() - t0, 1))
    # Handles, plates, mirrors, wipers.
    bits = [rbox('h', (.03, .15, .035), .012, (s * .875, y, .985)) for s, y in ((1, .98), (-1, .98), (1, .80))] + [rbox('h', (.34, .04, .06), .015, (0, -2.425, .84))]
    for s in (-1, 1): bits += [rbox('m', (.17, .09, .25), .045, (s * 1.04, 1.62, 1.30), (0, 0, -s * .18), [8, 8, 8]), tube('a', [(s * .84, 1.56, 1.17), (s * .98, 1.62, 1.20)], .018)]
    bits += [tube('w', bend([(-.05, -2.40, 1.12), (-.02, -2.385, 1.16), (.42, -2.33, 1.40)], 4), .008, 6), rbox('w', (.05, .04, .05), .015, (-.05, -2.41, 1.115))]
    for x0 in (-.55, .08): bits.append(tube('w', [(x0, 2.24, 1.115), (x0 + .30, 2.12, 1.25), (x0 + .52, 2.10, 1.27)], .009, 6))
    for y in (WF, WR):
        for s in (-1, 1): bits.append(rbox('f', (.20, .015, .26), .006, (s * .73, y - .44, .28)))
    add('fittings', 'plastic', join('b', bits)); add('mirror glass', 'chrome', join('m', [rbox('g', (.14, .004, .21), .002, (s * 1.035, 1.572, 1.30), (0, 0, -s * .18)) for s in (-1, 1)]), flat=True)
    add('plate', 'plate', rbox('p', (.46, .012, .11), .004, (0, -2.478, .56)), uv=lambda P, N: np.stack([(P[:, 0] + .23) / .46, (P[:, 2] - .505) / .11], 1), flat=True)
    # Underneath.
    under = [rbox('u', (1.34, 4.1, .16), .05, (0, 0, .33)), rbox('u', (.30, .5, .2), .06, (-.3, -.3, .24)), tube('e', bend([(.32, -1.6, .26), (.42, -2.1, .25), (.42, -2.46, .24)], 4), .028, 12)] + [tube('x', [(-.7, y, .33), (.7, y, .33)], .045) for y in (WF, WR)] + [lathe('c', [(0, -.02), (.40, -.02), (.40, .25), (0, .25)], 28, 0, (s * .60 - .115, y, .33)) for y in (WF, WR) for s in (-1, 1)]
    add('underside', 'black', join('u', under))
    # Seats, a wheel, and people as dark shapes behind tinted glass.
    seats = []
    for row, y in enumerate((.95, .12, -.62, -1.38)):
        for x in ((-.44, .44) if row == 0 else (-.50, 0, .50)): seats += [rbox('s', (.44, .46, .15), .06, (x, y, .80)), rbox('s', (.44, .13, .62), .06, (x, y - .26, 1.13), (-.16, 0, 0)), rbox('s', (.25, .09, .17), .04, (x, y - .33, 1.50), (-.12, 0, 0))]
    seats += [rbox('d', (1.34, .34, .30), .09, (0, 1.78, .98)), rbox('f', (1.5, 4.2, .05), .01, (0, -.1, .62)), tube('w', [(-.44 + .19 * math.cos(a), 1.46 + .07 * math.sin(a), 1.16 + .17 * math.sin(a)) for a in np.linspace(0, 6.283, 25)[:-1]], .016, 6, True)]
    add('seats', 'seat', join('s', seats))
    who = sum([person(x, y, 1.60 + h) for x, y, h in ((-.44, .92, 0), (-.50, .12, .02), (.46, .10, -.03), (0, -.62, .03), (.5, -.64, -.02), (-.48, -1.36, .01))], [])
    add('people', 'black', join('p', who), flat=True)
    # Roof rack and load.
    rail = lambda pts, r=.014: tube('r', bend(pts, 4, .06), r, 8); rz = 2.18; rack = []
    for s in (-1, 1): rack.append(rail([(s * .60, .55, 2.06), (s * .60, .55, rz + .10), (s * .60, -1.95, rz + .10), (s * .60, -1.95, 2.04)])); rack += [tube('p', [(s * .60, y, 2.03), (s * .60, y, rz + .10)], .012, 6) for y in (0, -.6, -1.2, -1.8)]
    rack += [tube('c', [(-.60, y, z), (.60, y, z)], .012, 6) for z in (rz + .10,) for y in (.55, -1.95)] + [tube('c', [(-.60, y, rz - .03), (.60, y, rz - .03)], .012, 6) for y in np.linspace(.5, -1.9, 9)]; rack.append(tube('l', bend([(.38, -2.42, .95), (.38, -2.33, 1.95), (.38, -2.05, rz + .10)], 5, .1), .014, 8)); rack.append(tube('l', bend([(.62, -2.42, .95), (.60, -2.33, 1.95), (.60, -2.02, rz + .10)], 5, .1), .014, 8)); rack += [tube('l', [(.38, y, z), (.61, y, z)], .012, 6) for y, z in ((-2.415, 1.05), (-2.39, 1.3), (-2.365, 1.55), (-2.34, 1.8))]
    add('rack', 'steel', join('r', rack))
    add('load blue', 'tarp', join('t', [rbox('t', (.98, .92, .36), .13, (.02, -1.38, rz + .16), (0, 0, .05), [16, 16, 10], .022, 3), rbox('t', (.5, .42, .24), .1, (.26, -.62, rz + .10), (0, 0, .4), [12, 12, 8], .016, 5)]))
    add('load sack', 'sack', join('t', [rbox('t', (.78, .42, .26), .12, (-.08, -.14, rz + .11), (0, .05, .2), [14, 12, 8], .02, 8), rbox('t', (.4, .66, .24), .11, (-.33, -.68, rz + .10), (0, 0, -.2), [12, 14, 8], .02, 9)]))
    cans = []
    for x, y in ((.36, .30), (.12, .34)): cans += [rbox('j', (.20, .30, .36), .045, (x, y, rz + .17), (0, 0, .06)), tube('j', bend([(x, y - .08, rz + .35), (x, y - .05, rz + .39), (x, y + .05, rz + .39), (x, y + .08, rz + .35)], 3, .02), .012, 6)]
    add('load cans', 'can', join('c', cans))
    add('ropes', 'rope', join('ro', [tube('r', [(x0 + (x1 - x0) * k, y + .02 * math.sin(k * 9), rz + .02 + h * math.sin(math.pi * k) ** .45) for k in np.linspace(0, 1, 22)], .008, 5) for x0, x1, y, h in ((-.6, .6, -1.15, .345), (-.6, .6, -1.62, .345), (-.6, .6, -.16, .235), (-.6, .6, -.66, .235))]))
    # One wheel, used four times.
    at = [[s * .755, y, .33] for y in (WF, WR) for s in (-1, 1)]; tyre, rim, uv = wheel(.33, .185)
    add('tyre', 'tyre', tyre, angle=30, group='wheel', at=at, uv=uv); add('rim', 'rim', rim, angle=30, group='wheel', at=at)
    print('built', round(time.time() - t0, 1), {p['name']: len(p['t']) for p in parts})
    deliver(parts, out)
main(sys.argv[1])
