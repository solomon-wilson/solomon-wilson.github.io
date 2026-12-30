import sys, pickle, math; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
src, out, views = sys.argv[1], sys.argv[2], sys.argv[3].split(';'); scale=float(sys.argv[4]) if len(sys.argv)>4 else 1
reset(); parts = pickle.load(open(src, 'rb')); sc = bpy.context.scene
C = {'paint': (.80,.74,.62,.32,0), 'glass': (.02,.025,.03,.06,0), 'rubber': (.012,.012,.013,.6,0), 'plastic': (.03,.03,.033,.5,0), 'chrome': (.8,.8,.8,.08,1), 'lamp red': (.5,.01,.01,.15,0), 'lamp amber': (.8,.25,.02,.15,0), 'lamp white': (.7,.7,.7,.15,0), 'lamp head': (.8,.8,.8,.1,0), 'plate': (.8,.8,.75,.4,0), 'black': (.01,.01,.01,.8,0), 'seat': (.05,.045,.06,.8,0), 'steel': (.35,.36,.38,.35,1), 'tarp': (.03,.12,.35,.45,0), 'sack': (.45,.33,.2,.9,0), 'can': (.75,.5,.05,.4,0), 'rope': (.4,.33,.22,.9,0), 'tyre': (.018,.018,.018,.85,0), 'rim': (.55,.55,.56,.35,1),
 'wood': (.22,.12,.06,.7,0), 'trunk': (.23,.18,.13,.9,0), 'frond': (.06,.14,.03,.5,0), 'wall': (.7,.6,.5,.9,0), 'roof': (.4,.2,.13,.6,0)}
for p in parts:
    m = bpy.data.materials.new(p['name']); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c = C.get(p['mat'], (.5,.5,.5,.6,0)); b.inputs['Base Color'].default_value = (*c[:3], 1); b.inputs['Roughness'].default_value = c[3]; b.inputs['Metallic'].default_value = c[4]
    if p['mat'] == 'paint': b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .05
    if p['mat'] == 'glass': b.inputs['Transmission Weight'].default_value = 1; b.inputs['Base Color'].default_value = (.25,.28,.3,1); b.inputs['IOR'].default_value = 1.02; b.inputs['Coat Weight'].default_value=1
    if p['mat'].startswith('lamp r') or p['mat']=='lamp head': b.inputs['Emission Color'].default_value = (*c[:3], 1); b.inputs['Emission Strength'].default_value = 3
    for q in ([[a[0], -a[2], a[1]] for a in p['at']] if 'at' in p else [[0, 0, 0]]):
        s = -1 if q[0] < 0 else 1; me = bpy.data.meshes.new(p['name']); me.from_pydata([(v[0] * s + q[0], v[1] + q[1], v[2] + q[2]) for v in p['v'].tolist()], [], [t[::s] for t in p['t'].tolist()]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); n = p['n'] * [s, 1, 1]; me.normals_split_custom_set_from_vertices(n.tolist()); o = bpy.data.objects.new(p['name'], me); me.materials.append(m); sc.collection.objects.link(o)
bpy.ops.mesh.primitive_plane_add(size=300); g = bpy.data.materials.new('g'); g.use_nodes = True; g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.10,.095,.09,1); g.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.7; bpy.context.object.data.materials.append(g)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; n = w.node_tree.nodes; e = n.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load('/root/r3d/a/sky_eq.hdr'); w.node_tree.links.new(e.outputs[0], n['Background'].inputs[0])
sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.cycles.use_denoising = True; sc.render.resolution_x = 720; sc.render.resolution_y = 430; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure=.6
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 50
for i, v in enumerate(views):
    x, y, z, tx, ty, tz = map(float, v.split(',')); cam.location = (x, y, z); cam.rotation_euler = (Vector((tx, ty, tz)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{out}-{i}.png'; bpy.ops.render.render(write_still=True)
