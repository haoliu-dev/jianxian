"""验收渲染：导入成品 GLB，游戏机位(俯视52° FOV32)与近景联系表。"""
import bpy, os, numpy as np, subprocess, glob
from .build import TMP, ROOT, MODELS
SHOTS = ROOT + '/docs/shots'
def reset(res=(300, 300), bg=.012, sun=2.6, ground=True, gcol=(.022, .023, .021)):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'BLENDER_EEVEE_NEXT'; s.eevee.taa_render_samples = 12; s.eevee.use_raytracing = False; s.eevee.use_shadows = True; s.render.resolution_x, s.render.resolution_y = res; s.render.resolution_percentage = 100; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .9; s.render.image_settings.file_format = 'PNG'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.20, .29, .40, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .30
    def L(t, e, c, rot=None, loc=None, **k):
        d = bpy.data.lights.new('l', t); d.energy = e; d.color = c; o = bpy.data.objects.new('l', d); s.collection.objects.link(o)
        if rot: o.rotation_euler = np.radians(rot)
        if loc: o.location = loc
        for a, b in k.items(): setattr(d, a, b)
        return o
    L('SUN', sun * 1.25, (1, .90, .76), (42, 0, -40), angle=.06); L('SUN', 1.9, (.42, .62, 1), (-62, 0, 25), angle=.1, use_shadow=False)
    if ground:
        bpy.ops.mesh.primitive_plane_add(size=60); g = bpy.context.object; g.name = 'GROUND'; m = bpy.data.materials.new('g'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .9; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 60; n.inputs['Detail'].default_value = 8; r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*[c * .6 for c in gcol], 1); r.color_ramp.elements[1].color = (*[c * 2.4 for c in gcol], 1); nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color']); g.data.materials.append(m)
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); s.collection.objects.link(co); s.camera = co; return s
def look(eye, at, fov=32):
    """glTF 坐标 eye/at"""
    from mathutils import Vector
    c = bpy.context.scene.camera; f = lambda p: Vector((p[0], -p[2], p[1])); e, a = f(eye), f(at); c.location = e; c.rotation_euler = (a - e).to_track_quat('-Z', 'Y').to_euler(); c.data.sensor_fit = 'VERTICAL'; c.data.angle = np.radians(fov)
def gamecam(at=(0, .9, 0), dist=15., yaw=0., pitch=52, fov=32):
    p, y = np.radians(pitch), np.radians(yaw); look((at[0] + dist * np.cos(p) * np.sin(y), at[1] + dist * np.sin(p), at[2] + dist * np.cos(p) * np.cos(y)), at, fov)
def load(path, name=None):
    bpy.context.scene.render.fps = 60; before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new = [o for o in bpy.data.objects if o not in before]
    for o in list(new):
        if o.name.startswith('Icosphere'): new.remove(o); bpy.data.objects.remove(o)
    return new
def arm(objs): return next(o for o in objs if o.type == 'ARMATURE')
def play(a, clip, t):
    """t 秒"""
    act = next(x for x in bpy.data.actions if x.name == clip or x.name.startswith(clip + '_')); 
    if a.animation_data is None: a.animation_data_create()
    for tr in a.animation_data.nla_tracks: tr.mute = True
    a.animation_data.action = act; f = t * bpy.context.scene.render.fps + act.frame_range[0] * 0; bpy.context.scene.frame_set(int(f), subframe=f - int(f))
def show(objs, pats):
    for o in objs:
        if o.type == 'MESH': h = not any(p == o.name.split('.')[0] or (p.endswith('*') and o.name.startswith(p[:-1])) for p in pats); o.hide_render = h; o.hide_viewport = h
def attach(objs, a, bone):
    from mathutils import Matrix
    for o in objs:
        if o.parent is None:
            o.rotation_mode = 'QUATERNION'; o.parent = a; o.parent_type = 'BONE'; o.parent_bone = bone; b = a.data.bones[bone]; o.matrix_parent_inverse = Matrix.Identity(4)
            # 骨子空间原点在骨尾；glTF Y上 -> blender 导入时节点已转 Z 上，需抵消
            o.matrix_basis = Matrix.Translation((0, -b.length, 0)) @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
_n = [0]
def shot():
    s = bpy.context.scene; _n[0] += 1; p = f'{TMP}/tile_{_n[0]:03d}.png'; s.render.filepath = p; bpy.ops.render.render(write_still=True); return p
def sheet(tiles, cols, out, q=88):
    ims = []
    for p in tiles: I = bpy.data.images.load(p); w, h = I.size; a = np.zeros(w * h * 4, np.float32); I.pixels.foreach_get(a); ims.append(a.reshape(h, w, 4)[::-1, :, :3].copy()); bpy.data.images.remove(I); os.remove(p)
    h, w = ims[0].shape[:2]; rows = -(-len(ims) // cols); S = np.zeros((rows * h, cols * w, 3), np.float32)
    for i, a in enumerate(ims): r, c = divmod(i, cols); S[r * h:(r + 1) * h, c * w:(c + 1) * w] = a; S[r * h, c * w:(c + 1) * w] = .25; S[r * h:(r + 1) * h, c * w] = .25
    H, W = S.shape[:2]; A = np.ones((H, W, 4), np.float32); A[..., :3] = S; I = bpy.data.images.new('s', W, H); I.pixels.foreach_set(A[::-1].ravel()); t = f'{TMP}/sheet.png'; I.filepath_raw = t; I.file_format = 'PNG'; I.save(); os.makedirs(os.path.dirname(out), exist_ok=True); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', t, '-q:v', '4', out], check=True); print('[sheet]', out, W, H, flush=True)
