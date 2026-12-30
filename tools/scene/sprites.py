"""Pictures of trees and bushes with clear backgrounds, lit by the same sky, seen from the road looking towards the sun."""
import sys, math; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
src, sky, out = sys.argv[1:4]; reset(); sc = bpy.context.scene
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; n = w.node_tree.nodes; e = n.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(sky); w.node_tree.links.new(e.outputs[0], n['Background'].inputs[0])
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; sc.cycles.transparent_max_bounces = 24; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = 512; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.color_mode = 'RGBA'
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.type = 'ORTHO'; cam.clip_end = 1000
bark = bpy.data.materials.new('bark'); bark.use_nodes = True; bark.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.07, .05, .035, 1)
def leaf(i, tint):
    m = bpy.data.materials.new('leaf'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; im = t.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{src}/leaf{i}.png'); mix = t.nodes.new('ShaderNodeVectorMath'); mix.operation = 'MULTIPLY'; mix.inputs[1].default_value = tint; t.links.new(im.outputs[0], mix.inputs[0]); t.links.new(mix.outputs[0], b.inputs['Base Color']); t.links.new(im.outputs[1], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .55; b.inputs['Transmission Weight'].default_value = 0; b.inputs['Subsurface Weight'].default_value = 0
    tr = t.nodes.new('ShaderNodeBsdfTranslucent'); t.links.new(mix.outputs[0], tr.inputs[0]); ms = t.nodes.new('ShaderNodeMixShader'); ms.inputs[0].default_value = .35; tp = t.nodes.new('ShaderNodeBsdfTransparent'); m2 = t.nodes.new('ShaderNodeMixShader'); t.links.new(b.outputs[0], ms.inputs[1]); t.links.new(tr.outputs[0], ms.inputs[2]); t.links.new(im.outputs[1], m2.inputs[0]); t.links.new(tp.outputs[0], m2.inputs[1]); t.links.new(ms.outputs[0], m2.inputs[2]); b.inputs['Alpha'].default_value = 1
    for l in list(t.links):
        if l.to_socket == b.inputs['Alpha']: t.links.remove(l)
    t.links.new(m2.outputs[0], t.nodes['Material Output'].inputs[0]); return m
info = {}
for name, li, tint, turn in (('oakA', 18, (.62, .95, .42), 0), ('oakB', 18, (.55, .82, .40), 1.2), ('ashA', 16, (.70, 1.0, .45), 2.2), ('oakA', 18, (.72, .98, .40), 3.6), ('aspenA', 17, (.6, .9, .5), .6), ('ashA', 16, (.55, .85, .4), 5.0), ('bushA', 16, (.75, 1.0, .5), 0), ('bushB', 17, (.8, 1.0, .5), 1.0)):
    for o in [o for o in sc.collection.objects if o.type == 'MESH']: bpy.data.objects.remove(o)
    bpy.ops.wm.obj_import(filepath=f'{src}/{name}.obj'); os = [o for o in sc.collection.objects if o.type == 'MESH']; lf = leaf(li, tint); lo = Vector((1e9,) * 3); hi = -lo
    for o in os:
        o.rotation_euler.z += turn; o.data.materials.clear(); o.data.materials.append(lf if 'leaves' in o.name else bark)
    bpy.context.view_layer.update()
    for o in os:
        for v in o.data.vertices: p = o.matrix_world @ v.co; lo = Vector(map(min, lo, p)); hi = Vector(map(max, hi, p))
    size = max(hi.x - lo.x, hi.z - lo.z) * 1.02; c = (lo + hi) / 2; cam.ortho_scale = size; co.location = (c.x, lo.y - 50, lo.z + size / 2); co.rotation_euler = (math.pi / 2, 0, 0); i = len(info); info[i] = (name, round((hi.x - lo.x) / size, 2), round((hi.z - lo.z) / size, 2)); sc.render.filepath = f'{out}/tree{i}.png'; bpy.ops.render.render(write_still=True)
print('SPRITES', info)
