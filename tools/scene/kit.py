"""Small modelling kit on top of Blender: smooth car bodies, cutters, skins, lathes, ambient occlusion and a compact export."""
import bpy, bmesh, math, json, gzip, struct, random
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

def smooth(a, b, t):
    k = np.clip((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def mesh(name, verts, faces):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces]); me.validate(); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

def finish(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o

def box_grid(n):
    """Points on the surface of a cube from -1 to 1, n = divisions along x, y, z."""
    verts, faces, seen = [], [], {}
    def vid(p):
        k = tuple(round(c, 6) for c in p)
        if k not in seen: seen[k] = len(verts); verts.append(p)
        return seen[k]
    for ax in range(3):
        u, v = [i for i in range(3) if i != ax]
        for s in (-1, 1):
            for i in range(n[u]):
                for j in range(n[v]):
                    q = []
                    for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1)):
                        p = [0, 0, 0]; p[ax] = s; p[u] = -1 + 2 * (i + di) / n[u]; p[v] = -1 + 2 * (j + dj) / n[v]; q.append(vid(tuple(p)))
                    faces.append(q)
    return np.array(verts, float), faces

def rounded(p, half, r, off=0.0):
    half = np.array(half, float); q = np.clip(p * half, -(half - r), half - r); d = p * half - q; l = np.linalg.norm(d, axis=1, keepdims=True); d = np.divide(d, l, out=np.zeros_like(d), where=l > 1e-9)
    return q + d * (r + off)

def rbox(name, size, r=0.03, at=(0, 0, 0), rot=(0, 0, 0), n=None, noise=0.0, seed=0):
    size = np.array(size, float); n = n or [4, 4, 4]; v, f = box_grid(n); r = min(r, size.min() / 2 * 0.98)
    # push the grid lines into the rounded corners
    v = np.sign(v) * (1 - (1 - np.abs(v)) ** 1.0); v = rounded(v, size / 2, r)
    if noise:
        rng = np.random.default_rng(seed); ph = rng.random((3, 3)) * 6.28; v = v + noise * np.stack([np.sin(v[:, (i + 1) % 3] * 9 / size[(i + 1) % 3] * 1.7 + ph[i, 0]) * np.cos(v[:, (i + 2) % 3] * 7 / size[(i + 2) % 3] + ph[i, 1]) for i in range(3)], 1)
    o = finish(mesh(name, v, f)); o.matrix_world = Matrix.Translation(at) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X'); bake(o); return o

def bake(o):
    o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4); return o

def rounded_poly(pts, r, seg=6):
    out = []; n = len(pts)
    for i in range(n):
        p = Vector(pts[i]).to_2d(); a = Vector(pts[i - 1]).to_2d(); b = Vector(pts[(i + 1) % n]).to_2d(); rr = r[i] if isinstance(r, (list, tuple)) else r
        u = (a - p); w = (b - p); la, lb = u.length, w.length; u.normalize(); w.normalize(); ang = u.angle(w); t = min(rr / math.tan(ang / 2), la * .48, lb * .48); s = p + u * t; e = p + w * t
        for k in range(seg + 1):
            q = k / seg; out.append(tuple(s.lerp(p, q).lerp(p.lerp(e, q), q)))
    return out

def prism(name, poly, axis, a, b):
    """A closed outline pushed along an axis. axis 0: outline is (y, z); axis 1: (x, z); axis 2: (x, y)."""
    n = len(poly); vs = []
    for t in (a, b):
        for (u, v) in poly: vs.append({0: (t, u, v), 1: (u, t, v), 2: (u, v, t)}[axis])
    fs = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)] + [list(range(n))[::-1], [n + i for i in range(n)]]
    return finish(mesh(name, vs, fs))

def grow(poly, d):
    """Offsets an outline outward by d."""
    n = len(poly); area = sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n)); s = 1 if area > 0 else -1; out = []
    for i in range(n):
        a, b = np.array(poly[i - 1]), np.array(poly[(i + 1) % n]); t = b - a; t = t / (np.linalg.norm(t) or 1); out.append((poly[i][0] + t[1] * d * s, poly[i][1] - t[0] * d * s))
    return out

def boolean(a, b, op, keep=False, solver='EXACT'):
    m = a.modifiers.new('b', 'BOOLEAN'); m.operation = op; m.object = b; m.solver = solver
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(a.evaluated_get(dg)); a.modifiers.clear(); a.data = me
    if not keep: bpy.data.objects.remove(b)
    return a

def join(name, objs):
    vs, fs = [], []
    for o in objs:
        k = len(vs); vs += [tuple(v.co) for v in o.data.vertices]; fs += [[i + k for i in p.vertices] for p in o.data.polygons]; bpy.data.objects.remove(o)
    return mesh(name, vs, fs)

def lathe(name, prof, seg=48, axis=0, at=(0, 0, 0)):
    """prof: (radius, along) pairs, closed if first == last."""
    vs = []; n = len(prof)
    for i in range(seg):
        a = i / seg * 2 * math.pi; c, s = math.cos(a), math.sin(a)
        for r, t in prof: vs.append({0: (t, r * c, r * s), 1: (r * c, t, r * s), 2: (r * c, r * s, t)}[axis])
    fs = [[i * n + j, i * n + j + 1, ((i + 1) % seg) * n + j + 1, ((i + 1) % seg) * n + j] for i in range(seg) for j in range(n - 1)]
    o = finish(mesh(name, vs, fs)); o.matrix_world = Matrix.Translation(at); return bake(o)

def tube(name, pts, r, seg=8, closed=False):
    pts = [Vector(p) for p in pts]; n = len(pts); vs = []; up = Vector((0.13, 0.2, 1)).normalized()
    for i, p in enumerate(pts):
        t = (pts[(i + 1) % n if closed else min(i + 1, n - 1)] - pts[i - 1 if closed else max(i - 1, 0)]).normalized(); s = t.cross(up); s = s.normalized() if s.length > .05 else t.cross(Vector((1, 0, 0))).normalized(); w = t.cross(s); rr = r[i] if isinstance(r, (list, tuple)) else r
        for k in range(seg): a = k / seg * 2 * math.pi; vs.append(p + s * math.cos(a) * rr + w * math.sin(a) * rr)
    fs = [[i * seg + k, i * seg + (k + 1) % seg, ((i + 1) % n) * seg + (k + 1) % seg, ((i + 1) % n) * seg + k] for i in range(n if closed else n - 1) for k in range(seg)]
    if not closed: fs += [list(range(seg))[::-1], [(n - 1) * seg + k for k in range(seg)]]
    return finish(mesh(name, vs, fs))

def bend(pts, seg=5, r=0.05):
    """Rounds the corners of a wire path."""
    pts = [Vector(p) for p in pts]; out = [pts[0]]
    for i in range(1, len(pts) - 1):
        p, a, b = pts[i], pts[i - 1], pts[i + 1]; s = p + (a - p).normalized() * min(r, (a - p).length * .45); e = p + (b - p).normalized() * min(r, (b - p).length * .45)
        out += [s.lerp(p, k / seg).lerp(p.lerp(e, k / seg), k / seg) for k in range(seg + 1)]
    return out + [pts[-1]]

# ---- Export ----
def tris(o):
    me = o.data; me.calc_loop_triangles(); v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t)
    return v.reshape(-1, 3), t.reshape(-1, 3)

def corner_normals(v, t, angle=38, ref=None):
    """One normal per triangle corner: averaged across faces that meet at less than `angle`; `ref` (a BVH and its vertex normals) wins where it agrees."""
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; fn = np.cross(b - a, c - a); area = np.linalg.norm(fn, axis=1, keepdims=True); un = fn / np.maximum(area, 1e-12)
    un[area[:, 0] < 1e-12] = (0, 0, 1); key = {}; pos = np.round(v / 2e-5).astype(np.int64); ids = np.empty(len(v), int)
    for i, p in enumerate(map(tuple, pos)): ids[i] = key.setdefault(p, len(key))
    fan = [[] for _ in range(len(key))]
    for f in range(len(t)):
        for k in range(3): fan[ids[t[f, k]]].append(f)
    cos = math.cos(math.radians(angle)); out = np.zeros((len(t), 3, 3), np.float32)
    for f in range(len(t)):
        for k in range(3):
            fs = np.array(fan[ids[t[f, k]]]); good = un[fs] @ un[f] > cos; n = fn[fs[good]].sum(0); l = np.linalg.norm(n); out[f, k] = n / l if l > 1e-12 else un[f]
    if ref:
        bvh, rv, rt, rn = ref
        for f in range(len(t)):
            for k in range(3):
                loc, _, idx, d = bvh.find_nearest(Vector(v[t[f, k]]))
                if idx is None: continue
                n = rn[rt[idx]].mean(0) if d > 1e9 else interp(loc, rv[rt[idx]], rn[rt[idx]]); n = n / (np.linalg.norm(n) or 1)
                if n @ un[f] > .72: out[f, k] = n
    return out

def interp(p, tri, vals):
    a, b, c = tri; v0, v1, v2 = b - a, c - a, np.array(p) - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; den = d00 * d11 - d01 * d01
    if abs(den) < 1e-15: return vals.mean(0)
    v = (d11 * d20 - d01 * d21) / den; w = (d00 * d21 - d01 * d20) / den; return vals[0] * (1 - v - w) + vals[1] * v + vals[2] * w

def vertex_normals(v, t):
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); n = np.zeros_like(v)
    for k in range(3): np.add.at(n, t[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def reference(o):
    v, t = tris(o); return BVHTree.FromPolygons([Vector(p) for p in v], t.tolist()), v, t, vertex_normals(v, t)

def hemi(n):
    out = []; g = math.pi * (3 - math.sqrt(5))
    for i in range(n): r = math.sqrt((i + .5) / n); a = i * g; out.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r)))
    return np.array(out)

def occlusion(parts, rays=40, reach=1.2, ground=None):
    """Fills part['ao'] for each part. Parts marked open (glass) do not block light."""
    vs, fs = [], []
    for p in parts:
        if p.get('open'): continue
        k = len(vs); vs += [Vector(x) for x in p['v']]; fs += (p['t'] + k).tolist()
    if ground is not None: k = len(vs); vs += [Vector((x, y, ground)) for x, y in ((-30, -30), (30, -30), (30, 30), (-30, 30))]; fs += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
    bvh = BVHTree.FromPolygons(vs, fs); H = hemi(rays)
    for p in parts:
        ao = np.ones(len(p['v']))
        if not p.get('flat'):
            for i, (x, n) in enumerate(zip(p['v'], p['n'])):
                a = np.array((1, 0, 0) if abs(n[0]) < .7 else (0, 1, 0)); u = np.cross(n, a); u /= np.linalg.norm(u); w = np.cross(n, u); o = Vector(x + n * .006); hit = 0
                for h in H:
                    d = bvh.ray_cast(o, Vector(u * h[0] + w * h[1] + n * h[2]), reach)[3]
                    if d is not None: hit += 1 - d / reach
                ao[i] = 1 - hit / rays
        p['ao'] = ao

def part(name, mat, o, angle=38, ref=None, ratio=None, uv=None, **extra):
    """Turns a Blender object into welded arrays; removes the object."""
    if ratio and len(o.data.polygons) > 60:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
    v, t = tris(o); n = corner_normals(v, t, angle, ref); bpy.data.objects.remove(o)
    P = v[t].reshape(-1, 3); N = n.reshape(-1, 3); cols = [np.round(P / 1e-5), np.round(N * 60)]; U = None
    if uv is not None: U = uv(P, N); cols.append(np.round(U * 2000))
    _, first, inv = np.unique(np.concatenate(cols, 1), axis=0, return_index=True, return_inverse=True); inv = np.asarray(inv).reshape(-1)
    T = inv.reshape(-1, 3); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    return dict(name=name, mat=mat, v=P[first], n=N[first], t=T, uv=None if U is None else U[first], **extra)

def strip_order(t, count):
    """Renumbers vertices in the order triangles use them, which compresses far better."""
    order = np.full(count, -1); nxt = 0; out = np.empty(t.size, np.int64)
    for i, x in enumerate(t.reshape(-1)):
        if order[x] < 0: order[x] = nxt; nxt += 1
        out[i] = order[x]
    back = np.empty(nxt, np.int64); used = order >= 0; back[order[used]] = np.nonzero(used)[0]; return out.reshape(-1, 3), back

def save(path, parts):
    """Header (JSON) + quantised arrays, gzipped. Axes are turned to the page's: x right, y up, -z ahead."""
    head, blob = [], bytearray()
    def put(a):
        while len(blob) % 4: blob.append(0)
        at = len(blob); blob.extend(a.tobytes()); return at
    for p in parts:
        t, back = strip_order(p['t'], len(p['v'])); turn = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); v = turn(p['v'][back]); n = turn(p['n'][back]); lo, hi = v.min(0), v.max(0); size = np.maximum(hi - lo, 1e-6)
        q = np.round((v - lo) / size * 65535).astype(np.uint16); d = np.diff(q.astype(np.int32), axis=0, prepend=np.zeros((1, 3), np.int32)).astype(np.int16)
        h = dict(name=p['name'], mat=p['mat'], count=len(v), lo=[round(float(x), 5) for x in lo], size=[round(float(x), 5) for x in size], p=put(d.T.copy()))
        ao = np.clip(p.get('ao', np.ones(len(p['v'])))[back], 0, 1); h['n'] = put(np.concatenate([np.round(n * 127).astype(np.int8).T.copy(), np.round(ao * 127).astype(np.int8)[None]], 0).copy())
        if p.get('uv') is not None: h['u'] = put(np.round(p['uv'][back] * 1024).astype(np.int16).T.copy())
        i = t.reshape(-1); d = np.diff(i, prepend=0); h['tris'] = len(t); big = np.abs(d).max() > 32767; h['i'] = put(d.astype(np.int32 if big else np.int16)); h['wide'] = bool(big)
        for k in ('at', 'group'):
            if k in p: h[k] = p[k]
        head.append(h)
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); raw = struct.pack('<I', len(j)) + j + bytes(blob); z = gzip.compress(raw, 9, mtime=0); open(path, 'wb').write(z)
    print('saved', path, 'parts', len(parts), 'tris', sum(len(p['t']) for p in parts), 'verts', sum(len(p['v']) for p in parts), 'KB', len(z) // 1024)
