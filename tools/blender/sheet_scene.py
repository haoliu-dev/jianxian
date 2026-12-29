"""场景摆放小样(俯视 52° FOV32)：run.sh sheet_scene.py <out.jpg> <场景名>。布景写在 env_scenes.py。点光取自 manifest 的 light。"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from fx.view import *; import json, bpy
from fx.core import fbm, ss
import env_scenes
A = sys.argv[sys.argv.index('--') + 1:]; M = json.load(open(f'{ROOT}/public/assets/manifest.json'))['models']; S = env_scenes.SCENES[A[1]]; RES = (1600, 900)
s = reset(RES, ground=False); s.eevee.taa_render_samples = 32
for o in [o for o in s.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
w = s.world.node_tree.nodes['Background']; w.inputs[0].default_value = (*S['amb'][:3], 1); w.inputs[1].default_value = S['amb'][3]; s.view_settings.exposure = S.get('exp', .9)
if S.get('bright'): s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.look = 'None'
def sun(c, e, r, sh=True, an=.05): d = bpy.data.lights.new('l', 'SUN'); d.energy = e; d.color = c; d.angle = an; d.use_shadow = sh; o = bpy.data.objects.new('l', d); s.collection.objects.link(o); o.rotation_euler = np.radians(r)
for q in S['suns']: sun(*q)
def hx(h): c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return [((x + .055) / 1.055) ** 2.4 for x in c]
def pt(x, y, z, c, e, r=.12): d = bpy.data.lights.new('p', 'POINT'); d.energy = e; d.color = c; d.shadow_soft_size = r; o = bpy.data.objects.new('p', d); s.collection.objects.link(o); o.location = (x, -z, y)
# 地面：两种地表按噪声+路径混合
def ground():
    n = 220; R = S.get('gsize', 34.); x = np.linspace(-R / 2, R / 2, n); X, Z = np.meshgrid(x, x); P = np.stack([X, 0 * X, Z], -1).reshape(-1, 3); m = np.clip(S['mask'](P[:, 0], P[:, 2], fbm(P, .45, 5, 7)), 0, 1); H = S['height'](P[:, 0], P[:, 2], fbm(P, .3, 4, 9)) if 'height' in S else fbm(P, .3, 4, 9) * .06 - .03; me = bpy.data.meshes.new('g'); i = np.arange(n * n).reshape(n, n); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    me.vertices.add(n * n); me.vertices.foreach_set('co', np.stack([P[:, 0], -P[:, 2], H], 1).ravel()); me.loops.add(len(q) * 4); me.loops.foreach_set('vertex_index', q.ravel()); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(len(q)) * 4); me.polygons.foreach_set('use_smooth', np.ones(len(q), bool)); uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', (np.stack([P[:, 0], -P[:, 2]], 1) / 4)[q.ravel()].ravel()); ca = me.color_attributes.new('m', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.stack([m, m, np.clip(S['mask2'](P[:, 0], P[:, 2], fbm(P, .45, 5, 7)), 0, 1) if 'mask2' in S else m, m * 0 + 1], 1).ravel()); me.update(); me.validate(); g = bpy.data.objects.new('g', me); s.collection.objects.link(g)
    mt = bpy.data.materials.new('g'); mt.use_nodes = True; nt = mt.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = S.get('rough', .85); L = nt.links.new; N = nt.nodes.new; va = N('ShaderNodeVertexColor'); va.layer_name = 'm'; cs = []
    for k in S['ground']:
        k, br = k if isinstance(k, tuple) else (k, 1.); t = []
        for nm in ('col', 'nrm'):
            im = bpy.data.images.load(f'{ROOT}/public/assets/textures/ground_{k}_{nm}.webp'); im.alpha_mode = 'CHANNEL_PACKED'; tx = N('ShaderNodeTexImage'); tx.image = im; t.append(tx)
            if nm == 'nrm': im.colorspace_settings.name = 'Non-Color'
        mu = N('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 1; L(t[0].outputs[0], mu.inputs[6]); mu.inputs[7].default_value = (*np.broadcast_to(br, 3), 1); cs.append((mu.outputs[2], t[1].outputs[0], t[0].outputs[1]))
    # 高度混合
    ma = N('ShaderNodeMath'); ma.operation = 'SUBTRACT'; L(cs[1][2], ma.inputs[0]); L(cs[0][2], ma.inputs[1]); m2 = N('ShaderNodeMath'); m2.operation = 'MULTIPLY_ADD'; L(ma.outputs[0], m2.inputs[0]); m2.inputs[1].default_value = .5; L(va.outputs[0], m2.inputs[2]); mr = N('ShaderNodeMapRange'); mr.inputs[1].default_value = .4; mr.inputs[2].default_value = .6; L(m2.outputs[0], mr.inputs[0])
    for j, inp in ((0, 'Base Color'), (1, None)):
        mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(mr.outputs[0], mx.inputs[0]); L(cs[0][j], mx.inputs[6]); L(cs[1][j], mx.inputs[7])
        if inp: L(mx.outputs[2], b.inputs[inp])
        else: nn = N('ShaderNodeNormalMap'); L(mx.outputs[2], nn.inputs['Color']); L(nn.outputs[0], b.inputs['Normal'])
    if len(cs) > 2:     # 第三种地表(道路)：顶点色 B 通道
        sp = N('ShaderNodeSeparateColor'); L(va.outputs[0], sp.inputs[0]); L(sp.outputs[0], m2.inputs[2])
        for j, inp in ((0, 'Base Color'), (1, 'Normal')):
            o = b.inputs[inp].links[0].from_socket; o = o.node.inputs['Color'].links[0].from_socket if j else o; mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(sp.outputs[2], mx.inputs[0]); L(o, mx.inputs[6]); L(cs[2][j], mx.inputs[7])
            if j: nn = N('ShaderNodeNormalMap'); L(mx.outputs[2], nn.inputs['Color']); L(nn.outputs[0], b.inputs[inp])
            else: L(mx.outputs[2], b.inputs[inp])
    g.data.materials.append(mt)
if S.get('ground'): ground()
if 'water' in S:
    y, c, al, wx, wz, wsx, wsz = (*S['water'], 0, 0, 60, 60)[:7]; bpy.ops.mesh.primitive_plane_add(size=1, location=(wx, -wz, y)); g = bpy.context.object; g.scale = (wsx, wsz, 1); mt = bpy.data.materials.new('w'); mt.use_nodes = True; nt = mt.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .07; b.inputs['Alpha'].default_value = al; mt.surface_render_method = 'BLENDED'; t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1.6; tcw = nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(tcw.outputs['Position'], t.inputs['Vector']); t.inputs['Detail'].default_value = 3; bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = .12; nt.links.new(t.outputs[0], bm.inputs['Height']); nt.links.new(bm.outputs[0], b.inputs['Normal']); g.data.materials.append(mt)
def clouds(y, c, dens, sc, seed):
    """云海：噪声透明发光平面"""
    bpy.ops.mesh.primitive_plane_add(size=240, location=(0, 0, y)); g = bpy.context.object; mt = bpy.data.materials.new('cl'); mt.use_nodes = True; mt.surface_render_method = 'BLENDED'; nt = mt.node_tree; N = nt.nodes.new; L = nt.links.new; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs[1].default_value = (seed, seed * .7, 0); mp.inputs[3].default_value = (sc, sc * 1.7, 1); L(tc.outputs['Object'], mp.inputs[0]); t = N('ShaderNodeTexNoise'); t.inputs['Detail'].default_value = 5; t.inputs['Scale'].default_value = 1; L(mp.outputs[0], t.inputs['Vector']); r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .5 - dens * .4; r.color_ramp.elements[1].position = .5 - dens * .4 + .22; r.color_ramp.elements[0].color = (0, 0, 0, 1); L(t.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Alpha']); r2 = N('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position = .35; r2.color_ramp.elements[1].position = .7; r2.color_ramp.elements[0].color = (*[a * .72 for a in c[:2]], c[2] * .88, 1); r2.color_ramp.elements[1].color = (*c, 1); L(t.outputs[0], r2.inputs[0]); L(r2.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1; g.data.materials.append(mt); g.visible_shadow = False
for q in S.get('clouds', []): clouds(*q)
cache = {}
for it in S['props']:
    id, x, z, yaw = it[:4]; sc = it[4] if len(it) > 4 else 1.; y = it[5] if len(it) > 5 else 0.
    if id not in M: print('缺', id); continue
    if id not in cache: cache[id] = [o for o in load(f'{ROOT}/public/assets/{M[id]["file"]}')]; src = cache[id]; [setattr(o, 'hide_render', True) for o in src]; 
    for o in cache[id]:
        if o.type != 'MESH' and M[id]['clips'] == []: continue
        k = o.copy(); k.hide_render = False; k.parent = None; s.collection.objects.link(k); k.rotation_mode = 'XYZ'; k.location = (x, -z, y); k.rotation_euler = (0, 0, np.radians(yaw)); k.scale = (sc,) * 3
    for l in M[id].get('light', []) if S.get('lights', True) else []: a = np.radians(yaw); lx, lz = l[0] * np.cos(a) + l[2] * np.sin(a), -l[0] * np.sin(a) + l[2] * np.cos(a); pt(x + lx * sc, y + l[1] * sc, z + lz * sc, hx(l[3]), l[4] * S.get('lk', 9.))
for q in S.get('pts', []): pt(*q)
if S.get('hero', True):
    try:
        h = load(f'{MODELS}/hero_sword.glb'); a = arm(h); show(h, ['body', 'head', 'hair'] + [f'{p}_t2' for p in ('robe', 'shoulder', 'bracer', 'boots', 'crown')]); hx_, hz_ = S.get('heropos', (0, 0)); (a.parent or a).location = (hx_, -hz_, S.get('heroy', 0)); 
        for tr in a.animation_data.nla_tracks: tr.mute = not tr.name.startswith('idle_combat')
    except Exception as e: print('hero', e)
gamecam(S.get('at', (0, .6, 0)), S.get('dist', 21.), 0); p = shot()
# 后期：轻辉光 + 雾 + 暗角 + 冷暖分级
I = bpy.data.images.load(p); W_, H_ = I.size; a = np.zeros(W_ * H_ * 4, np.float32); I.pixels.foreach_get(a); a = a.reshape(H_, W_, 4)[::-1, :, :3].copy(); br = np.clip(a - (.88 if S.get('bright') else .72), 0, 1) * 1.6; fy = np.fft.fftfreq(H_)[:, None]; fx = np.fft.rfftfreq(W_)[None]; gl = sum(np.stack([np.fft.irfft2(np.fft.rfft2(br[..., i]) * np.exp(-2 * (np.pi * sg) ** 2 * (fx ** 2 + fy ** 2)), (H_, W_)) for i in range(3)], -1) * k for sg, k in ((5, .5), (22, .5), (60, .45))); a = 1 - (1 - np.clip(a, 0, 1)) * (1 - np.clip(gl, 0, 1)); yy = np.linspace(0, 1, H_)[:, None, None]; fg = S.get('fog'); 
if fg: a = a + (np.array(fg[:3]) - a) * (fg[3] * np.clip(1 - yy * 1.5, 0, 1) ** 1.3)
X = np.linspace(-1, 1, W_)[None, :, None]; Y = np.linspace(-1, 1, H_)[:, None, None]; a = a * (1 - (.10 if S.get('bright') else .42) * np.clip((X * X + Y * Y) / 2, 0, 1) ** 1.3); o = np.ones((H_, W_, 4), np.float32); o[..., :3] = np.clip(a, 0, 1); I.pixels.foreach_set(o[::-1].ravel()); I.filepath_raw = p; I.save(); sheet([p], 1, A[0] if A[0].startswith('/') else f'{TMP}/{A[0]}', 88)
