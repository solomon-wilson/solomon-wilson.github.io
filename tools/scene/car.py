"""A plain five-door car for passing traffic. Metres; +y is forward. An original shape."""
import sys, math; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from vehicle import *

HX, HY, ZB, ZT = .87, 2.12, .26, 1.60
WF, WR = 1.32, -1.28; WR_, R = .33, .325
TOP = np.array([(-2.2, 1.40), (-1.95, 1.50), (-1.2, 1.59), (-.4, 1.60), (.15, 1.575), (.45, 1.47), (1.12, 1.03), (1.30, .985), (1.75, .93), (2.05, .82), (2.2, .74)])
def warp(p):
    x0, y, z = p[:, 0], p[:, 1].copy(), p[:, 2] + (ZT + ZB) / 2
    fine = np.linspace(-2.3, 2.3, 400); top = np.interp(fine, TOP[:, 0], TOP[:, 1]); ker = np.exp(-np.linspace(-2, 2, 21) ** 2); top = np.convolve(np.pad(top, 10, 'edge'), ker / ker.sum(), 'valid'); t = np.interp(y, fine, top)
    m = .62; z = np.where(z > m, m + (z - m) * (t - m) / (ZT - m), z); k = np.clip((z - ZB) / (ZT - ZB), 0, 1)
    y = y - .16 * np.clip((z - .95) / .6, 0, 1) * smooth(-1.4, -HY, y) * -1 + .05 * (1 - smooth(0, .25, k)) * (smooth(-1.5, -HY, y) - smooth(1.5, HY, y))
    e = np.abs(x0) / HX; y = y - .20 * e ** 2.6 * smooth(1.0, HY, p[:, 1]) + .09 * e ** 3 * smooth(-1.3, -HY, p[:, 1])
    x = x0 * (1 - .27 * np.clip((z - .98) / .62, 0, 1) ** 1.15 - .06 * (1 - smooth(0, .3, k)) - .09 * smooth(1.0, HY, p[:, 1]) ** 2 - .05 * smooth(-1.4, -HY, p[:, 1]) ** 2)
    w = np.clip((e - .8) / .2, 0, 1); x = x + np.sign(x0) * w * (.016 * np.exp(-((z - .93) / .04) ** 2) - .012 * np.exp(-((z - .58) / .09) ** 2))
    for yc in (WF, WR): r = np.hypot(p[:, 1] - yc, z - R); x = x + np.sign(x0) * w * .03 * np.exp(-((r - .41) / .045) ** 2)
    return np.stack([x, y, z + .03 * (1 - e ** 2) * smooth(.55, 1, k) * (1 - .4 * smooth(.9, 1.2, y))], 1)

def main(out):
    reset(); shape(warp, (HX, HY, (ZT - ZB) / 2), .15); parts = []; add = lambda *a, **k: parts.append(part(*a, **k))
    side = [rounded_poly([(-.16, 1.03), (.90, 1.02), (.36, 1.44), (-.16, 1.505)], [.04, .06, .08, .04]), rounded_poly([(-1.12, 1.05), (-.24, 1.03), (-.24, 1.507), (-1.04, 1.50)], .05), rounded_poly([(-1.72, 1.12), (-1.20, 1.06), (-1.12, 1.49), (-1.45, 1.46)], .05)]
    back = rounded_poly([(-.58, 1.08), (.58, 1.08), (.50, 1.43), (-.50, 1.43)], .07); front = rounded_poly([(-.70, 1.10), (.70, 1.10), (.56, .40), (-.56, .40)], .08)
    holes = [('side', p) for p in side] + [('back', back), ('front', front)]
    def cutters(kind, poly):
        if kind == 'side': return [prism('c', poly, 0, .4, 1.3), prism('c', poly, 0, -1.3, -.4)]
        return [prism('c', poly, 1, -3, -1.45)] if kind == 'back' else [prism('c', poly, 2, .99, 2.2)]
    n = (40, 110, 44); shell = body(0, n); OFFS[0] = body(0, n); REF[0] = reference(shell); boolean(shell, body(-.05, (16, 40, 18)), 'DIFFERENCE')
    for kind, poly in holes:
        for c in cutters(kind, poly): boolean(shell, c, 'DIFFERENCE')
    for y in (WF, WR):
        for s in (-1, 1): boolean(shell, lathe('c', [(0, 0), (.395, 0), (.395, .5), (0, .5)], 48, 0, (s * .74 - .25, y, R)), 'DIFFERENCE')
    add('shell', 'paint', shell, ref=REF[0], ratio=.4); glass, seal = [], []
    for kind, poly in holes:
        for c in cutters(kind, grow(poly, .004)): glass.append(skin(-.012, c, .004))
        for c, d in zip(cutters(kind, grow(poly, .018)), cutters(kind, grow(poly, -.01))): boolean(c, d, 'DIFFERENCE'); seal.append(skin(.003, c, .02))
    add('glass', 'glass', join('g', glass), ref=REF[-.012], ratio=.3, open=True); add('seals', 'rubber', join('s', seal), ref=REF[.003], ratio=.45)
    low = [skin(.012, band(-3, 3, .20, .36), .03)]; add('sills', 'plastic', join('l', low), ref=REF[.012], ratio=.3)
    red, white, dark = [], [], []
    for s in (-1, 1):
        red.append(skin(.012, prism('c', rounded_poly([(s * .46, .92), (s * .95, .90), (s * .95, 1.04), (s * .50, 1.02)][::s], .03), 1, -3, -1.72), .03)); white.append(skin(.010, prism('c', rounded_poly([(s * .44, .70), (s * .92, .74), (s * .92, .86), (s * .52, .80)][::s], .03), 1, 1.62, 3), .03))
    dark = [skin(.010, prism('c', rect(-.40, .40, .66, .76, .02), 1, 1.6, 3), .02), skin(.010, prism('c', rect(-.62, .62, .40, .54, .04), 1, 1.6, 3), .02), skin(.010, prism('c', rect(-.55, .55, .40, .50, .04), 1, -3, -1.6), .02)]
    add('tail red', 'lamp red', join('r', red), ref=REF[.012], ratio=.6); add('headlamps', 'lamp head', join('w', white), ref=REF[.010], ratio=.6); add('grille', 'rubber', join('d', dark), ref=REF[.010], ratio=.5); seam = []
    for a, b in ((.4, 1.4), (-1.4, -.4)): seam += [skin(.0015, line(rounded_poly([(-.20, .40), (.86, .40), (1.00, .98), (.38, 1.50), (-.20, 1.545)], .05), .009, 0, a, b), .01), skin(.0015, line(rounded_poly([(-.86, .40), (-.20, .40), (-.20, 1.545), (-1.10, 1.54), (-1.18, 1.0)], .05), .009, 0, a, b), .01)]
    seam += [skin(.0015, line(rounded_poly([(-.68, .60), (.68, .60), (.66, 1.05), (.54, 1.47), (-.54, 1.47), (-.66, 1.05)], .05), .010, 1, -3, -1.5), .01), skin(.0015, line(rounded_poly([(-.70, 1.14), (.70, 1.14), (.60, 2.0), (-.60, 2.0)], .05), .010, 2, .7, 1.3), .01)]
    add('seams', 'rubber', join('se', seam), ref=REF[.0015], ratio=.6)
    bits = [rbox('h', (.03, .15, .03), .012, (s * .875, y, .90)) for s in (-1, 1) for y in (-.08, -.98)] + [tube('w', [(.02, -2.0, 1.10), (.36, -1.93, 1.20)], .008, 6)]
    for s in (-1, 1): bits += [rbox('m', (.20, .11, .13), .045, (s * .93, .80, 1.06), (0, 0, -s * .2), [8, 8, 8]), tube('p', [(s * .55, .1, 1.57), (s * .55, .06, 1.61), (s * .55, -1.25, 1.61), (s * .55, -1.3, 1.565)], .012, 6)]
    add('fittings', 'plastic', join('b', bits)); add('plate', 'plate', rbox('p', (.46, .012, .11), .004, (0, -2.10, .76)), uv=lambda P, N: np.stack([(P[:, 0] + .23) / .46, (P[:, 2] - .705) / .11], 1), flat=True)
    seats = [rbox('d', (1.3, .3, .2), .08, (0, .85, .92)), rbox('f', (1.4, 3.2, .05), .01, (0, -.2, .42))]
    for x, y in ((-.38, .05), (.38, .05), (-.38, -.85), (.38, -.85)): seats += [rbox('s', (.48, .48, .16), .06, (x, y, .60)), rbox('s', (.46, .13, .60), .06, (x, y - .27, .90), (-.2, 0, 0)), rbox('s', (.25, .09, .16), .04, (x, y - .36, 1.24), (-.12, 0, 0))]
    add('seats', 'seat', join('s', seats)); add('people', 'black', join('p', person(-.38, .02, 1.32) + person(.38, .0, 1.30)), flat=True)
    add('underside', 'black', join('u', [rbox('u', (1.3, 3.6, .14), .05, (0, 0, .30))] + [lathe('c', [(0, -.02), (.39, -.02), (.39, .25), (0, .25)], 28, 0, (s * .60 - .115, y, R)) for y in (WF, WR) for s in (-1, 1)]))
    at = [[s * .765, y, R] for y in (WF, WR) for s in (-1, 1)]; tyre, rim, uv = wheel(R, .20, 7, .66); add('tyre', 'tyre', tyre, angle=30, group='wheel', at=at, uv=uv); add('rim', 'rim', rim, angle=30, group='wheel', at=at)
    deliver(parts, out)
main(sys.argv[1])
