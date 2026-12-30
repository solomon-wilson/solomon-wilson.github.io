"""The mountains behind Freetown: forest, houses on the lower slopes and morning haze, lit by the sky photograph and rendered as a strip that is laid over it."""
import sys, math, pickle; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
out, px, spp = sys.argv[1], float(sys.argv[2]), int(sys.argv[3])
reset(); sc = bpy.context.scene; rng = np.random.default_rng(7)
def noise(x, y, seed, octaves=6, f=1.0):
    r = np.random.default_rng(seed); s = 0; a = 1
    for o in range(octaves):
        for k in range(3): t = r.random() * 6.283; w = f * 2 ** o * r.uniform(.8, 1.25); s = s + a * np.sin(x * math.cos(t) * w + y * math.sin(t) * w + r.random() * 6.283) / 3
        a *= .5
    return s
def ridge(x, y, seed, f): return 1 - np.abs(noise(x, y, seed, 5, f))
def height(x, y):
    """Metres. The coast runs along x = 0; the land rises to the left (negative x) and follows the shore far ahead."""
    coast = -120 - 260 * np.sin(y / 2600 + .3) - 520 * smooth(1800, 7000, y) * -1.0 + 70 * noise(y * 0, y / 400, 3, 3); d = np.clip(coast - x, 0, None); up = smooth(150, 2600, d)
    big = 640 * np.exp(-((x + 2300) / 1100) ** 2 - ((y - 2600) / 1500) ** 2) + 520 * np.exp(-((x + 1700) / 800) ** 2 - ((y - 5200) / 1300) ** 2) + 560 * np.exp(-((x + 2500) / 1200) ** 2 - ((y + 200) / 1500) ** 2) + 300 * np.exp(-((x + 1000) / 520) ** 2 - ((y - 1500) / 800) ** 2) + 300 * np.exp(-((x + 200) / 900) ** 2 - ((y - 8200) / 900) ** 2)
    h = big * (.62 + .42 * ridge(x / 520, y / 520, 11, 1.0)) * smooth(60, 1200, d) + 26 * smooth(20, 500, d) + 16 * noise(x / 160, y / 160, 5, 4) * smooth(100, 700, d); return np.where(d > 0, np.maximum(h, 1.5 * smooth(0, 60, d)), -6)
nx, ny = 420, 620; X, Y = np.meshgrid(np.linspace(-5200, 900, nx), np.linspace(-2600, 9800, ny)); Z = height(X, Y); v = np.stack([X, Y, Z], 2).reshape(-1, 3); a = np.arange(nx * ny).reshape(ny, nx); f = np.stack([a[:-1, :-1], a[:-1, 1:], a[1:, 1:], a[1:, :-1]], 2).reshape(-1, 4)
land = mesh('land', v, f); land.data.polygons.foreach_set('use_smooth', [True] * len(land.data.polygons))
def mat(name, rgb, rough=.9, vary=0.0, emit=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Specular IOR Level'].default_value = .2
    if vary:
        o = t.nodes.new('ShaderNodeObjectInfo'); h = t.nodes.new('ShaderNodeValToRGB'); h.color_ramp.elements[0].color = (*[c * (1 - vary) for c in rgb], 1); h.color_ramp.elements[1].color = (*[min(1, c * (1 + vary * 1.4)) for c in (rgb[0] * 1.25, rgb[1], rgb[2] * .8)], 1); t.links.new(o.outputs['Random'], h.inputs[0]); t.links.new(h.outputs[0], b.inputs['Base Color'])
    if emit: b.inputs['Emission Color'].default_value = (1, .62, .28, 1); b.inputs['Emission Strength'].default_value = emit
    return m
land.data.materials.append(mat('soil', (.060, .062, .030)))
def scatter(name, objs, pts, sizes, turn=True):
    """Instances objs on points, through one-vertex-per-point parents."""
    pick = rng.integers(0, len(objs), len(pts))
    for k, o in enumerate(objs):
        P, S = pts[pick == k], sizes[pick == k]; A = rng.random(len(P)) * 6.283 if turn is True else np.where(rng.random(len(P)) < .5, 0, math.pi / 2) + rng.normal(0, .25, len(P))
        # one small square per point: its size and turn are taken by the instance
        c, s = np.cos(A) * S / 2, np.sin(A) * S / 2; q = np.stack([P + np.stack([-c + s, -s - c, 0 * c], 1), P + np.stack([c + s, s - c, 0 * c], 1), P + np.stack([c - s, s + c, 0 * c], 1), P + np.stack([-c - s, -s + c, 0 * c], 1)], 1).reshape(-1, 3)
        h = bpy.data.meshes.new(name); n = len(P); h.vertices.add(n * 4); h.vertices.foreach_set('co', q.ravel()); h.loops.add(n * 4); h.loops.foreach_set('vertex_index', np.arange(n * 4)); h.polygons.add(n); h.polygons.foreach_set('loop_start', np.arange(n) * 4); h.update(calc_edges=True); h.validate()
        ho = bpy.data.objects.new(name, h); sc.collection.objects.link(ho); ho.instance_type = 'FACES'; ho.use_instance_faces_scale = True; ho.show_instancer_for_render = False; o.parent = ho
def blob(seed):
    v, f = box_grid((9, 9, 9)); v = v / np.linalg.norm(v, axis=1, keepdims=True); d = 1 + .22 * noise(v[:, 0] * 3 + seed, v[:, 1] * 3 + v[:, 2] * 4, seed, 3, 1.2); o = finish(mesh('tree', v * d[:, None] * [.62, .62, .55] + [0, 0, .42], f)); o.data.materials.append(tree); return o
tree = mat('tree', (.034, .062, .018), .8, .55); seen = lambda P: np.degrees(np.arctan2(P[:, 0], P[:, 1]))
P = np.stack([rng.uniform(-5000, 800, 900000), rng.uniform(-2400, 9600, 900000)], 1); dist = np.hypot(P[:, 0], P[:, 1]); keep = (rng.random(len(P)) < np.clip(1400 / np.maximum(dist, 1), .05, 1)) & (dist > 420); P, dist = P[keep], dist[keep]; z = height(P[:, 0], P[:, 1]); ok = z > 1.4; P, z, dist = P[ok], z[ok], dist[ok]
town = np.clip(1.5 - z / 160, 0, 1) * smooth(-1.1, .1, noise(P[:, 0] / 420, P[:, 1] / 420, 31, 3)); ok = rng.random(len(P)) > town * .80; P3 = np.column_stack([P, z])[ok]; size = rng.uniform(8, 15, len(P3)) * np.clip((dist[ok] / 1500) ** .5, 1, 2.2); print('trees', len(P3)); scatter('trees', [blob(i) for i in range(5)], P3, size)
parts = {p['name']: p for p in pickle.load(open(sys.argv[4], 'rb'))}; shades = [(.62, .52, .40), (.55, .56, .52), (.66, .42, .30), (.50, .56, .60), (.66, .62, .52)]; roofs = [(.20, .075, .045), (.30, .29, .29), (.24, .10, .06), (.13, .17, .22), (.35, .33, .30)]
homes = []
for i in range(5):
    vs, fs, ms = [], [], []
    for j, (n, m) in enumerate((('wall', mat('w', shades[i], .9)), ('roof', mat('r', roofs[i], .55)), ('dark', mat('d', (.02, .02, .025), .3)), ('lit', mat('l', (.5, .3, .1), .5, 0, 5)))):
        p = parts.get(f'house{i} {n}')
        if p: k = len(vs); vs += p['v'].tolist(); fs += (p['t'] + k).tolist(); ms += [j] * len(p['t'])
    o = mesh(f'home{i}', vs, fs); [o.data.materials.append(m) for m in ()]
    for m in ('w', 'r', 'd', 'l'): o.data.materials.append([q for q in bpy.data.materials if q.name.split('.')[0] == m][-1])
    o.data.polygons.foreach_set('material_index', ms); homes.append(o)
P = np.stack([rng.uniform(-3600, 500, 700000), rng.uniform(-1500, 7000, 700000)], 1); z = height(P[:, 0], P[:, 1]); d = np.hypot(P[:, 0], P[:, 1]); town = np.clip(1.5 - z / 160, 0, 1) * smooth(-1.1, .1, noise(P[:, 0] / 420, P[:, 1] / 420, 31, 3)); ok = (z > 1.6) & (d > 380) & (rng.random(len(P)) < town * .34); P3 = np.column_stack([P, z])[ok]; cell = np.round(P3[:, :2] / 13).astype(int); _, one = np.unique(cell, axis=0, return_index=True); P3 = P3[one]; print('houses', len(P3)); scatter('houses', homes, P3, rng.uniform(1.0, 1.6, len(P3)), 'square')
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; n = w.node_tree.nodes; e = n.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(sys.argv[5]); w.node_tree.links.new(e.outputs[0], n['Background'].inputs[0]); n['Background'].inputs[1].default_value = 1.0
# A panorama from the road, 3 m up: from 118 degrees left of straight ahead to 6 degrees right, 1 degree below the sea line to 19 above.
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.location = (0, 0, 6); co.rotation_euler = (math.pi / 2, 0, 0); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; cam.longitude_min, cam.longitude_max = math.radians(-118), math.radians(12); cam.latitude_min, cam.latitude_max = math.radians(-1), math.radians(19); cam.clip_end = 30000
sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 3; sc.cycles.diffuse_bounces = 2; sc.render.film_transparent = True; sc.render.resolution_x = int(130 * px); sc.render.resolution_y = int(20 * px); sc.view_settings.view_transform = 'Raw'
sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'
sc.render.filepath = out; bpy.ops.render.render(write_still=True)
# The same view again as plain distance, for the haze.
m = bpy.data.materials.new('far'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); em = t.nodes.new('ShaderNodeEmission'); cd = t.nodes.new('ShaderNodeCameraData'); mu = t.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = .001; t.links.new(cd.outputs['View Distance'], mu.inputs[0]); t.links.new(mu.outputs[0], em.inputs['Strength']); t.links.new(em.outputs[0], o.inputs['Surface'])
sc.view_layers[0].material_override = m; sc.cycles.samples = 12; sc.cycles.use_denoising = False; sc.render.filepath = out.replace('.exr', '-far.exr'); bpy.ops.render.render(write_still=True); print('done')
