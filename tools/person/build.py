# Builds models/person.bin and its textures. Run with Blender's Python module:
#   ROCKETBOX=<folder with the files listed in README.md> python -I tools/person/build.py models
import bpy, bmesh, gzip, json, os, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT, SRC = sys.argv[1], os.environ['ROCKETBOX'] + '/'
SCALE, FEET, FORWARD = 10.06, -8.22, 0.35       # metres to the site's units, the floor, and how far the figure stands forward
L = lambda n: {f'Bip01 {s} {n[0]}': f'{n[1]}.{s}' for s in 'LR'}
NAMES = {'Bip01 Pelvis': 'root', 'Bip01 Spine': 'spine1', 'Bip01 Spine1': 'spine2', 'Bip01 Spine2': 'spine3', 'Bip01 Neck': 'neck', 'Bip01 Head': 'head'}
for s in 'LR': NAMES |= {f'Bip01 {s}Eye': f'eye.{s}', f'Bip01 {s}EyeBlinkTop': f'lid.{s}'}
for pair in [('Clavicle', 'clavicle'), ('UpperArm', 'upperarm'), ('Forearm', 'forearm'), ('Hand', 'hand'), ('Thigh', 'thigh'), ('Calf', 'calf'), ('Foot', 'foot')]: NAMES |= L(pair)
for f in range(5):
    for j, tail in enumerate(['', '1', '2']): NAMES |= L((f'Finger{f}{tail}', f'finger{f}-{j}'))


def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=f'{SRC}{name}')
    rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); obj = next(o for o in bpy.data.objects if o.type == 'MESH')
    at = {b.name: np.array(rig.matrix_world @ b.head_local) for b in rig.data.bones}; up = {b.name: b.parent and b.parent.name for b in rig.data.bones}
    return rig, obj, at, up


def piece(obj, keep, levels, quads=True, crease=0):
    """Copies the faces `keep` accepts, smooths them, and returns triangles with positions, normals, uvs and weights."""
    me = obj.data.copy(); o = bpy.data.objects.new('piece', me); bpy.context.scene.collection.objects.link(o); o.matrix_world = obj.matrix_world
    for g in obj.vertex_groups: o.vertex_groups.new(name=g.name)
    if me.has_custom_normals: me.attributes.remove(me.attributes['custom_normal'])
    bm = bmesh.new(); bm.from_mesh(me); uv = bm.loops.layers.uv.active
    drop = [f for f in bm.faces if not keep(f.material_index, np.mean([l[uv].uv[:] for l in f.loops], 0), obj.matrix_world @ f.calc_center_median())]
    bmesh.ops.delete(bm, geom=drop, context='FACES')
    if quads: bmesh.ops.join_triangles(bm, faces=bm.faces[:], cmp_uvs=True, angle_face_threshold=0.7, angle_shape_threshold=0.9)
    for f in bm.faces: f.smooth = True
    if crease:
        layer = bm.edges.layers.float.get('crease_edge') or bm.edges.layers.float.new('crease_edge')
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0) > crease: e[layer] = 0.7
    bm.to_mesh(me); bm.free()
    if levels:
        s = o.modifiers.new('s', 'SUBSURF'); s.levels = levels; s.boundary_smooth = 'PRESERVE_CORNERS'; s.uv_smooth = 'PRESERVE_BOUNDARIES'
    t = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(t); m = ev.to_mesh(); m.calc_loop_triangles()
    M = np.array(o.matrix_world); P = np.array([v.co[:] for v in m.vertices]) @ M[:3, :3].T + M[:3, 3]
    R = M[:3, :3] / np.linalg.norm(M[:3, :3], axis=0); N = np.array([v.normal[:] for v in m.vertices]) @ R.T
    U = np.array([x.uv[:] for x in m.uv_layers.active.data]); names = [g.name for g in o.vertex_groups]
    W = [{names[g.group]: g.weight for g in v.groups} for v in m.vertices]
    T = [(tuple(x.vertices), tuple(x.loops)) for x in m.loop_triangles]
    ev.to_mesh_clear(); bpy.data.objects.remove(o)
    return dict(P=P, N=N, U=U, W=W, T=T)


hand = lambda m, uv, c: m == 0 and uv[1] < 0.18 and (uv[0] < 0.25 or uv[0] > 0.75) and c.z > 0.8
rig, obj, at, up = load('Business_Male_02.fbx')
suit = piece(obj, lambda m, uv, c: m == 0 and not hand(m, uv, c), 1, crease=1.1)
rig, obj, _, _ = load('Male_Adult_12.fbx')
eye = lambda uv: uv[0] < 0.36 and uv[1] < 0.2 and uv[0] > 0.19
head = piece(obj, lambda m, uv, c: m == 1 and not (eye(uv) and c.z > 1.66), 1)
inside = (head['U'][:, 0] < 0.36) & (head['U'][:, 1] < 0.4); head['U'][inside] = [0.5, 0.985]      # the mouth's inside only needs to be dark
eyes = piece(obj, lambda m, uv, c: m == 1 and eye(uv) and c.z > 1.66, 1)
hands = piece(obj, lambda m, uv, c: hand(m, uv, c), 1)
for n, x in dict(suit=suit, head=head, eyes=eyes, hands=hands).items(): print(n, len(x['P']), len(x['T']), x['P'].min(0).round(3), x['P'].max(0).round(3), x['U'].min(0).round(3), x['U'].max(0).round(3))

# Hair: the scalp again, where the photograph shows hair, with how thickly it grows at each point.
shade = np.asarray(Image.open(f'{SRC}m007_head_color.tga').convert('L').filter(ImageFilter.GaussianBlur(7))).astype(float)
ramp = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1)
at_uv = {v: head['U'][l] for t in head['T'] for v, l in zip(*t)}; u = np.array([at_uv[v] for v in range(len(head['P']))]); x, y, z = np.abs(head['P'][:, 0]), head['P'][:, 1], head['P'][:, 2]
thick = ramp(62, 36, shade[np.clip(((1 - u[:, 1]) * 2048).astype(int), 0, 2047), np.clip((u[:, 0] * 2048).astype(int), 0, 2047)]) * ramp(1.60, 1.67, z)
thick *= 1 - ramp(0.071, 0.076, x) * ramp(1.715, 1.705, z) * ramp(0.04, 0.03, np.abs(y - 0.005))          # not on the ears
thick *= 1 - ramp(-0.08, -0.09, y) * ramp(1.745, 1.735, z)                                                      # nor the brows
hair = dict(head, T=[t for t in head['T'] if max(thick[v] for v in t[0]) > 0.02], extra=thick)

# ---- Bones: the ones that move, plus a second forearm bone so that the wrist's twist is shared along the sleeve ----
def kept(n):
    while n and n not in NAMES: n = up[n]
    return NAMES.get(n, 'root')
place = lambda p: np.stack([p[..., 0] * SCALE, p[..., 2] * SCALE + FEET, -p[..., 1] * SCALE + FORWARD], -1)
turn = lambda n: np.stack([n[..., 0], n[..., 2], -n[..., 1]], -1)
bones = [dict(name=NAMES[n], parent=kept(up[n]) if up[n] else None, head=place(at[n])) for n in at if n in NAMES]
for b in bones:
    if b['name'].startswith('thigh'): b['parent'] = 'root'
    if b['name'].startswith('clavicle'): b['parent'] = 'spine3'
home = {b['name']: b['head'] for b in bones}
for s in 'LR':
    i = next(i for i, b in enumerate(bones) if b['name'] == f'hand.{s}')
    bones.insert(i, dict(name=f'twist.{s}', parent=f'forearm.{s}', head=(home[f'forearm.{s}'] + home[f'hand.{s}']) / 2)); bones[i + 1]['parent'] = f'twist.{s}'
order = [b['name'] for b in bones]
assert all(b['parent'] is None or order.index(b['parent']) < i for i, b in enumerate(bones))

groups = []
def pack(name, x, uv=lambda u: u):
    P, N, U = place(x['P']), turn(x['N']), uv(x['U']); W = np.zeros((len(P), len(order)))
    for v, w in enumerate(x['W']):
        for n, k in w.items(): W[v, order.index(kept(n))] += k
    for s in 'LR':
        a, b = home[f'forearm.{s}'], home[f'hand.{s}']; k = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); k = np.clip((k - 0.2) / 0.6, 0, 1); k = k * k * (3 - 2 * k)
        i, j = order.index(f'forearm.{s}'), order.index(f'twist.{s}'); W[:, j] += W[:, i] * k; W[:, i] *= 1 - k
    W /= W.sum(1, keepdims=True)
    ids, rows, ix = {}, [], []
    for vs, ls in x['T']:
        for v, l in zip(vs, ls):
            key = (v, *np.round(U[l], 5))
            if key not in ids: ids[key] = len(rows); rows.append((v, U[l]))
            ix.append(ids[key])
    v = [r[0] for r in rows]; N = np.column_stack([N / np.linalg.norm(N, axis=1, keepdims=True), x.get('extra', np.zeros(len(P)))]); groups.append((name, P[v], N[v], np.array([r[1] for r in rows]), W[v], np.array(ix)))

# ---- Textures ----
tex = lambda f: Image.open(f'{SRC}{f}.tga').convert('RGB')
def save(im, name, q): im.save(f'{OUT}/{name}.webp', quality=q, method=6); print(name, im.size, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
def crop(box):           # box in texture space: left, top, right, bottom (0..1, from the top)
    l, t, r, b = box; return (lambda im: im.crop([round(v * im.size[k % 2]) for k, v in enumerate(box)])), (lambda u: np.stack([(u[:, 0] - l) / (r - l), 1 - (1 - u[:, 1] - t) / (b - t)], -1))
cut, move = crop((0, 0, 1, 0.73))
pack('suit', suit); pack('head', head, move); pack('hair', hair, move)
ecut, emove = crop((0.19, 0.84, 0.36, 1.0)); pack('eyes', eyes, emove)
# Both hands side by side: the outer quarters of the bottom strip of the body texture.
pack('hands', hands, lambda u: np.stack([np.where(u[:, 0] < 0.5, u[:, 0] * 2, u[:, 0] * 2 - 1), (u[:, 1]) / 0.18], -1))
def strip(im):
    w, h = im.size; o = Image.new('RGB', (w // 2, round(h * 0.18))); y = h - o.size[1]
    o.paste(im.crop((0, y, w // 4, h)), (0, 0)); o.paste(im.crop((w * 3 // 4, y, w, h)), (w // 4, 0)); return o
small = lambda im, k: im.resize((round(im.size[0] * k), round(im.size[1] * k)), Image.LANCZOS)
# The suit: navy wool, a whiter shirt, and a plain burgundy tie in place of the patterned one.
def dress(colour, bump):
    c, n = np.asarray(colour).astype(float), np.asarray(bump).astype(float).copy(); light = c.mean(2, keepdims=True)
    cloth = np.clip((c[..., 2:] - c[..., 1:2] - 2) / 5, 0, 1) * (light < 110); shirt = np.clip((light - 80) / 30, 0, 1)
    out = c * (1 - cloth) + c * [0.5, 0.7, 1.12] * cloth; out = out * (1 - shirt) + np.minimum(255, light * [1.08, 1.09, 1.12] + 12) * shirt
    mask = Image.new('L', colour.size, 0); draw = ImageDraw.Draw(mask); w, h = colour.size
    for vs, ls in suit['T']:
        u = suit['U'][list(ls)]; x, y = u[:, 0].mean(), 1 - u[:, 1].mean()
        if (0.385 < x < 0.54 and 0.855 < y < 0.945) or (0.483 < x < 0.606 and 0.907 < y < 1): draw.polygon([(a * w, (1 - b) * h) for a, b in u], fill=255)
    m = np.asarray(mask.filter(ImageFilter.MaxFilter(5))).astype(float)[..., None] / 255
    yy, xx = np.mgrid[0:h, 0:w]; rib = 1 + 0.14 * np.sin((xx + yy) * 2 * np.pi / 7)[..., None]
    out = out * (1 - m) + np.array([88, 17, 28]) * rib * m; n = n * (1 - m) + np.array([128, 128, 255]) * m
    return Image.fromarray(np.clip(out, 0, 255).astype('u1')), Image.fromarray(n.astype('u1'))
cloth, folds = dress(tex('m008_body_color'), tex('m008_body_normal'))
save(small(cloth, .75), 'suit', 80); save(small(folds, .5), 'suit-normal', 84)
# Where each surface shines: skin and leather do, hair and wool do not. Stored as roughness.
def rough(im, k, lo, hi): a = np.asarray(im.convert('L')).astype(float) / 255; return Image.fromarray((np.clip(hi - a * k, lo, hi) * 255).astype('u1')).convert('RGB')
save(small(rough(tex('m008_body_specular'), 1.5, 0.35, 0.92), .25), 'suit-rough', 70); save(small(rough(cut(tex('m007_head_specular')), 1.5, 0.36, 0.95), .25), 'head-rough', 75)
save(small(cut(tex('m007_head_color')), .5), 'head', 86); save(small(cut(tex('m007_head_normal')), .5), 'head-normal', 82)
skin = np.asarray(strip(tex('m007_body_color'))).astype(float); light = skin.mean(2, keepdims=True); k = 0.45 * ramp(120, 190, light)      # calmer nails and palms
save(Image.fromarray(np.clip(skin * (1 - k) + light * [1.02, 0.86, 0.78] * k, 0, 255).astype('u1')), 'hands', 88); save(strip(tex('m007_body_normal')), 'hands-normal', 84)
save(small(ecut(tex('m007_head_color')), .5), 'eyes', 90)

# ---- The file: a length, a JSON header, then plain arrays ----
lo, hi = min(g[1].min() for g in groups), max(g[1].max() for g in groups); blob = b''; G = []
def put(x):
    global blob
    blob += b'\0' * (-len(blob) % 4); o = len(blob); blob += x.tobytes(); return o
for name, p, n, u, w, ix in groups:
    q = np.round((p - lo) / (hi - lo) * 65535).astype('<u2'); nn = np.round(n * 127).astype('i1')
    si = np.argsort(-w, 1)[:, :4]; sw = np.take_along_axis(w, si, 1); sw /= sw.sum(1, keepdims=True); sb = np.round(sw * 255).astype(int); sb[:, 0] += 255 - sb.sum(1)
    print(name, len(p), 'vertices', len(ix) // 3, 'triangles', 'uv', u.min(0).round(3), u.max(0).round(3))
    G.append(dict(name=name, verts=len(p), index=len(ix), p=put(np.pad(q, ((0, 0), (0, 1)))), n=put(nn), u=put(np.round(np.clip(u, 0, 1) * 65535).astype('<u2')), i=put(si.astype('u1')), w=put(sb.astype('u1')), x=put(ix.astype('<u2'))))
B = [dict(name=b['name'], parent=order.index(b['parent']) if b['parent'] else -1, head=[round(float(v), 4) for v in b['head']]) for b in bones]
h = json.dumps(dict(lo=float(lo), hi=float(hi), groups=G, bones=B)).encode(); h += b' ' * (-(len(h) + 4) % 4)
z = gzip.compress(struct.pack('<I', len(h)) + h + blob, 9, mtime=0); open(f'{OUT}/person.bin', 'wb').write(z); print('person.bin', len(z) // 1024, 'KB')
