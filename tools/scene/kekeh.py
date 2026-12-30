"""A three-wheeled taxi (kekeh). Metres; +y is forward. An original shape."""
import sys, math; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from vehicle import *
HX, HY, ZB, ZT = .64, 1.30, .30, 1.72
def warp(p):
    x0, y, z = p[:, 0], p[:, 1].copy(), p[:, 2] + (ZT + ZB) / 2; k = (z - ZB) / (ZT - ZB); e = np.abs(x0) / HX
    x = x0 * (1 - .56 * smooth(.15, 1.30, p[:, 1]) ** 1.2 * (1 - .62 * smooth(.55, 1.05, z)) - .06 * smooth(1.2, 1.7, z))
    y = y - .30 * smooth(.95, 1.72, z) * smooth(.2, HY, y) - .10 * e ** 2.4 * smooth(.4, HY, p[:, 1]) + .10 * smooth(1.2, 1.72, z) * smooth(-.6, -HY, y); z = z + .05 * (1 - e ** 2) * smooth(.8, 1, k) + .10 * smooth(.5, 1.3, p[:, 1]) * (1 - smooth(0, .3, k)) - .06 * smooth(.9, 1, k) * smooth(.3, 1.3, p[:, 1])
    return np.stack([x, y, z], 1)
def main(out):
    reset(); shape(warp, (HX, HY, (ZT - ZB) / 2), .13); parts = []; add = lambda *a, **k: parts.append(part(*a, **k)); n = (34, 70, 44)
    door = rounded_poly([(-.42, .60), (.52, .60), (.62, .98), (.56, 1.50), (-.42, 1.52)], [.08, .14, .06, .10, .12]); wind = rounded_poly([(-.44, 1.02), (.44, 1.02), (.47, 1.50), (-.47, 1.50)], .07); rear = rounded_poly([(-.32, 1.22), (.32, 1.22), (.30, 1.48), (-.30, 1.48)], .06)
    def cut(o):
        for c in (prism('c', door, 0, -1.2, 1.2), prism('c', wind, 1, .6, 2), prism('c', rear, 1, -2, -.9)): boolean(o, c, 'DIFFERENCE')
        return o
    OFFS[0] = body(0, n); REF[0] = reference(OFFS[0])
    for name, mat, lo, hi in (('shell', 'paint', .1, 1.0), ('canopy', 'canvas', 1.0, 2.2)):
        o = body(0, n); boolean(o, body(-.03, (14, 30, 18)), 'DIFFERENCE'); cut(o); boolean(o, band(-3, 3, lo, hi), 'INTERSECT')
        if mat == 'paint':
            for s in (-1, 1): boolean(o, lathe('c', [(0, 0), (.29, 0), (.29, .5), (0, .5)], 36, 0, (s * .60 - .25, -.86, .22)), 'DIFFERENCE')
        add(name, mat, o, ref=REF[0], ratio=.5)
    add('glass', 'glass', skin(-.01, prism('c', wind, 1, .6, 2), .004), ref=REF[-.01], ratio=.4, open=True); f = prism('c', grow(wind, .02), 1, .6, 2); boolean(f, prism('d', grow(wind, -.012), 1, .5, 2.1), 'DIFFERENCE'); trim = [skin(.004, f, .02)]
    f = prism('c', grow(door, .018), 0, -1.2, 1.2); boolean(f, prism('d', grow(door, -.01), 0, -1.3, 1.3), 'DIFFERENCE'); trim.append(skin(.004, f, .02)); add('trim', 'rubber', join('t', trim), ref=REF[.004], ratio=.5); add('band', 'plastic', skin(.02, band(-3, -1.1, .34, .46), .04), ref=REF[.02], ratio=.4)
    add('tail red', 'lamp red', join('r', [skin(.014, prism('c', rect(*sorted((s * .44, s * .58)), .66, .84, .02), 1, -3, -.9), .03) for s in (-1, 1)]), ref=REF[.014], ratio=.6)
    add('headlamps', 'lamp head', lathe('h', [(.001, .07), (.06, .06), (.085, .03), (.09, 0), (.001, 0)], 24, 1, (0, 1.24, .82))); add('head ring', 'chrome', lathe('h', [(.088, .035), (.104, .03), (.105, -.06), (.088, -.06)], 24, 1, (0, 1.24, .82)))
    bits = [rbox('g', (.20, .52, .05), .02, (0, 1.22, .50), (.25, 0, 0)), tube('f', [(0, .92, .75), (0, 1.12, .24)], .03, 10), tube('b', [(-.34, .62, 1.00), (-.12, .70, 1.03), (.12, .70, 1.03), (.34, .62, 1.00)], .016, 8), tube('s', [(0, .70, 1.03), (0, .86, .6)], .02, 8), tube('e', [(.3, -.9, .28), (.32, -1.36, .26)], .025, 10)]
    for s in (-1, 1): bits += [rbox('m', (.13, .03, .09), .012, (s * .62, .86, 1.20)), tube('a', [(s * .45, .88, 1.10), (s * .62, .87, 1.18)], .008, 6), rbox('fl', (.13, .012, .16), .005, (s * .56, -1.18, .22))]
    add('fittings', 'plastic', join('b', bits)); add('seats', 'seat', join('s', [rbox('s', (1.06, .42, .14), .05, (0, -.46, .66)), rbox('s', (1.06, .10, .50), .05, (0, -.72, .94), (-.14, 0, 0)), rbox('s', (.40, .36, .12), .05, (0, .22, .72)), rbox('f', (1.1, 1.9, .04), .01, (0, -.1, .42))]))
    add('people', 'black', join('p', person(0, .24, 1.36) + person(-.28, -.44, 1.34) + person(.28, -.44, 1.31)), flat=True); add('plate', 'plate', rbox('p', (.34, .01, .10), .004, (0, -1.335, .60)), uv=lambda P, N: np.stack([(P[:, 0] + .17) / .34, (P[:, 2] - .55) / .10], 1), flat=True)
    add('underside', 'black', rbox('u', (.9, 1.6, .14), .05, (0, -.3, .33)))
    at = [[.57, -.86, .22], [-.57, -.86, .22], [.001, 1.10, .22]]; tyre, rim, uv = wheel(.22, .10, 6, .56); add('tyre', 'tyre', tyre, angle=30, group='wheel', at=at, uv=uv); add('rim', 'rim', rim, angle=30, group='wheel', at=at)
    deliver(parts, out)
main(sys.argv[1])
