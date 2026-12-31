"""绘卷布景：用游戏里的模型搭景，按层渲出“画稿数据”(明暗、固有色深浅、法线、深度)，交给 ink.py 画成水墨。
用法: tools/lock.sh tools/blender/go.sh scroll/stage.py <镜头...>   结果在 .tmp/scroll/<镜头>/"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.dont_write_bytecode = True
from fx.view import *; import json; from mathutils import Vector, Matrix; from bpy_extras.object_utils import world_to_camera_view as w2c
W, H, SS = 1600, 900, 1.5; OUT = f'{ROOT}/.tmp/scroll'; A = f'{ROOT}/public/assets/models'
a_objs = {}; G = {}; PT = {}; LAY = {}
V = lambda x, y, z: Vector((x, -z, y))
def begin(sun=(48, 0, -40), soft=.12, amb=.25):
    global SUN; s = reset((int(W * SS), int(H * SS)), ground=False); G.clear(); PT.clear(); LAY.clear()
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    d = bpy.data.lights.new('sun', 'SUN'); d.energy = 3.14; d.angle = soft; SUN = bpy.data.objects.new('sun', d); s.collection.objects.link(SUN); SUN.rotation_euler = np.radians(sun)
    n = s.world.node_tree.nodes['Background']; n.inputs[0].default_value = (1, 1, 1, 1); n.inputs[1].default_value = amb
    s.render.film_transparent = True; s.eevee.taa_render_samples = 24; s.view_settings.view_transform = 'Raw'; s.view_settings.look = 'None'; s.view_settings.exposure = 0
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '32'; return s
def _src(name):
    if name not in G:
        o = load(f'{A}/{name}.glb'); G[name] = o
        for x in o: x.hide_render = True
        return o, True
    return G[name], False
def put(layer, name, x=0, y=0, z=0, ry=0, s=1, rx=0, rz=0, sy=None):
    """静物。坐标与游戏一致(Y 朝上)，角度为度。网格共用，摆多少都不占内存。"""
    src, _ = _src(name); e = bpy.data.objects.new('E', None); bpy.context.scene.collection.objects.link(e); e.location = V(x, y, z); e.rotation_mode = 'YXZ'; e.rotation_euler = (np.radians(rx), np.radians(-rz), np.radians(ry)); e.scale = (s, s, sy or s); bpy.context.view_layer.update()
    for o in src:
        if o.type != 'MESH': continue
        c = bpy.data.objects.new('i', o.data); bpy.context.scene.collection.objects.link(c); c.parent = e; c.matrix_parent_inverse = Matrix.Identity(4); c.matrix_basis = o.matrix_world; LAY.setdefault(layer, []).append(c); c.hide_render = True
    return e
HERO = ['body', 'head', 'hair'] + [f'{p}_t2' for p in ('robe', 'shoulder', 'bracer', 'boots', 'crown')]
def actor(layer, name, clip, t, x=0, y=0, z=0, ry=0, s=1, rx=0, rz=0, parts=None, weapon=None, bone='hand_r', bend=None, grow=None, reach=None):
    """人物：摆一个剪辑里的瞬间；bend={骨名:(绕x,绕y,绕z 度)} 再手动掰一掰。"""
    o = load(f'{A}/{name}.glb'); a = arm(o); play(a, clip, t); 
    if name == 'hero_sword' or parts: show(o, parts or HERO)
    if name == 'npc_aheng': only(o, drop=['lan_*'])   # 她手里那盏灯笼不进画
    dg = bpy.context.evaluated_depsgraph_get(); pose = {b.name: b.matrix_basis.copy() for b in a.pose.bones}; a.animation_data.action = None
    for b in a.pose.bones: b.matrix_basis = pose[b.name]
    from mathutils import Euler
    for k, r in (bend or {}).items(): b = a.pose.bones[k]; b.matrix_basis = b.matrix_basis @ Euler(np.radians(r)).to_matrix().to_4x4()
    for k, r in (grow or {}).items(): b = a.pose.bones[k]; b.matrix_basis = b.matrix_basis @ Matrix.Diagonal((*r, 1))
    if weapon: w = load(f'{A}/{weapon}.glb'); attach(w, a, bone); o += [k for k in w if k not in o]
    e = bpy.data.objects.new('A', None); bpy.context.scene.collection.objects.link(e); e.location = V(x, y, z); e.rotation_mode = 'YXZ'; e.rotation_euler = (np.radians(rx), np.radians(-rz), np.radians(ry)); e.scale = (s, s, s)
    for q in o:
        if q.parent is None: q.parent = e; q.matrix_parent_inverse = Matrix.Identity(4)
        if q.type == 'MESH' and not q.hide_render: LAY.setdefault(layer, []).append(q)
    for q in o: q.hide_render = True
    for k, (tx, ty, tz) in (reach or {}).items(): t_ = bpy.data.objects.new('T', None); bpy.context.scene.collection.objects.link(t_); t_.location = V(tx, ty, tz); c = a.pose.bones[k].constraints.new('IK'); c.target = t_; c.chain_count = 4   # 手够到这一点
    bpy.context.view_layer.update(); a['bones'] = 1; a_objs[a.name] = [q for q in o if q.type == 'MESH']; return a
def mesh(layer, name, verts, faces, base=.5, smooth=True, mods=(), bases=None):
    """现捏的形：石阶、山坡、枯手、宽袖。base=固有色深浅，bases=每面一个(只取两档)"""
    me = bpy.data.meshes.new(name); me.from_pydata([V(*p) for p in verts], [], [list(map(int, f)) for f in faces]); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for b in sorted(set(bases)) if bases else [base]: m = bpy.data.materials.new(f'{name}{b}'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (b, b, b, 1); me.materials.append(m)
    k = sorted(set(bases)) if bases else None
    for i, f in enumerate(me.polygons): f.use_smooth = smooth; f.material_index = k.index(bases[i]) if k else 0
    for t, a in mods: q = o.modifiers.new(t, t); [setattr(q, u, v) for u, v in a.items()]
    LAY.setdefault(layer, []).append(o); o.hide_render = True; return o
def lathe(layer, name, prof, c=(0, 0, 0), n=72, base=.8, wob=0., mods=(), sy=1.):
    """车出来的圆器：prof=[(半径,高),...]"""
    t = np.linspace(0, 2 * np.pi, n, endpoint=False); vs = [(c[0] + r * np.sin(a) * (1 + wob * np.sin(3 * a + 1)), c[1] + y + wob * .5 * np.sin(2 * a) * r, c[2] + r * np.cos(a)) for r, y in prof for a in t]; fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(prof) - 1) for j in range(n)]; return mesh(layer, name, vs, fs, base, True, mods)
def slab(layer, name, c, h, base=.6, rot_=0., bevel=.012):
    x, y, z = c; a, b, d = h; q = np.radians(rot_); f = lambda u, v, w_: (x + u * np.cos(q) + w_ * np.sin(q), y + v, z - u * np.sin(q) + w_ * np.cos(q)); vs = [f(u, v, w_) for u in (-a, a) for v in (-b, b) for w_ in (-d, d)]
    return mesh(layer, name, vs, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], base, False, [('BEVEL', dict(width=bevel, segments=2))])
def beads(layer, name, lines, base=.6, voxel=.005, smooth=6):
    """一串串珠子融成一体：lines=[[(x,y,z,半径),...],...]，用来捏骨节分明的手"""
    global _ICO
    if '_ICO' not in globals():
        import bmesh; _ICO = []
        for d in (1, 2): bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=d, radius=1); bm.verts.index_update(); _ICO.append((np.array([v.co[:] for v in bm.verts], np.float32), np.array([[v.index for v in f.verts] for f in bm.faces], np.int32))); bm.free()
    VS, FS, base_ = [], [], 0
    for L in lines:
        for a, b in zip(L, L[1:]):
            a, b = np.array(a, float), np.array(b, float); r = min(a[3], b[3]); n = max(1, int(np.linalg.norm(b[:3] - a[:3]) / (r * .5))); q = a + (b - a) * np.linspace(0, 1, n + 1)[:, None]; v, f = _ICO[0 if r < voxel * 2.5 else 1]
            VS.append((q[:, None, [0, 2, 1]] * [1, -1, 1] + v[None] * q[:, None, 3:]).reshape(-1, 3)); FS.append((f[None] + (np.arange(n + 1) * len(v))[:, None, None] + base_).reshape(-1, 3)); base_ += (n + 1) * len(v)
    VS, FS = np.concatenate(VS).astype(np.float32), np.concatenate(FS).astype(np.int32); me = bpy.data.meshes.new(name); me.vertices.add(len(VS)); me.vertices.foreach_set('co', VS.ravel()); me.loops.add(FS.size); me.loops.foreach_set('vertex_index', FS.ravel()); me.polygons.add(len(FS)); me.polygons.foreach_set('loop_start', np.arange(0, FS.size, 3, dtype=np.int32)); me.update(calc_edges=True)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (base, base, base, 1); me.materials.append(m)
    q = o.modifiers.new('r', 'REMESH'); q.mode = 'VOXEL'; q.voxel_size = voxel; q.use_smooth_shade = True; q = o.modifiers.new('s', 'SMOOTH'); q.iterations = smooth; q.factor = .5; LAY.setdefault(layer, []).append(o); o.hide_render = True; return o
def only(objs, keep=None, drop=None):
    """按骨头取舍：keep=只留这些骨头管的面；drop=去掉这些骨头管的面"""
    import bmesh
    for o in objs:
        if o.type != 'MESH' or not o.vertex_groups: continue
        nm = {g.index: g.name for g in o.vertex_groups}; top = [nm.get(max(v.groups, key=lambda g: g.weight).group, '') if v.groups else '' for v in o.data.vertices]; hit = lambda n, L: any(n == q or (q.endswith('*') and n.startswith(q[:-1])) for q in L)
        o.data = o.data.copy(); bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for i, v in enumerate(bm.verts) if (keep and not hit(top[i], keep)) or (drop and hit(top[i], drop))], context='VERTS'); bm.to_mesh(o.data); bm.free()
def near(objs, a, b, r=.10, z=None):
    """手里拿的东西去掉：这根骨头管的面里，离骨头远于 r 的删掉(r=0 连手一起)"""
    import bmesh; hb = a.data.bones[b].head_local; tb = a.data.bones[b].tail_local
    for o in objs:
        if not o.vertex_groups: continue
        nm = {g.index: g.name for g in o.vertex_groups}; mw = a.matrix_world.inverted() @ o.matrix_world; o.data = o.data.copy(); top = [nm.get(max(v.groups, key=lambda g: g.weight).group, '') if v.groups else '' for v in o.data.vertices]; bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for i, v in enumerate(bm.verts) if top[i] == b and min((mw @ v.co - hb).length, (mw @ v.co - tb).length) > r], context='VERTS'); bm.to_mesh(o.data); bm.free()
def bone(a, n): p = a.matrix_world @ a.pose.bones[n].matrix.translation; return (p[0], p[2], -p[1])
def aim(a, n, d):
    """把一根骨头掰到指向 d(世界方向)，骨根不动：坐下的腿"""
    from mathutils import Vector
    b = a.pose.bones[n]; M = a.matrix_world @ b.matrix; q = (M.to_3x3() @ Vector((0, 1, 0))).normalized().rotation_difference(V(*d).normalized() if hasattr(V(*d), 'normalized') else Vector(V(*d)).normalized()); T_ = Matrix.Translation(M.translation); b.matrix = a.matrix_world.inverted() @ T_ @ q.to_matrix().to_4x4() @ T_.inverted() @ M; bpy.context.view_layer.update()
def grab(a, n, p, k=4):
    """摆好姿势以后，再让手够到 p"""
    t_ = bpy.data.objects.new('T', None); bpy.context.scene.collection.objects.link(t_); t_.location = V(*p); c = a.pose.bones[n].constraints.new('IK'); c.target = t_; c.chain_count = k; bpy.context.view_layer.update()
def mark(key, p): PT.setdefault(key, []).append(p)
def _data_mats():
    for m in bpy.data.materials:
        if not m.use_nodes or m.get('ink'): continue
        nt = m.node_tree; N = nt.nodes; L = nt.links; b = next((n for n in N if n.type == 'BSDF_PRINCIPLED'), None); out = next((n for n in N if n.type == 'OUTPUT_MATERIAL'), None)
        if b is None or out is None: continue
        m['ink'] = 1; ci, ai, ni = b.inputs['Base Color'], b.inputs['Alpha'], b.inputs['Normal']; mk = N.new
        d = mk('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1); s = mk('ShaderNodeShaderToRGB'); L.new(d.outputs[0], s.inputs[0]); bw = mk('ShaderNodeRGBToBW'); L.new(s.outputs[0], bw.inputs[0])
        if ni.links: L.new(ni.links[0].from_socket, d.inputs['Normal'])
        cb = mk('ShaderNodeRGBToBW'); 
        if ci.links: L.new(ci.links[0].from_socket, cb.inputs[0])
        else: cb.inputs[0].default_value = ci.default_value
        g = mk('ShaderNodeNewGeometry'); vt = mk('ShaderNodeVectorTransform'); vt.vector_type = 'NORMAL'; vt.convert_from = 'WORLD'; vt.convert_to = 'CAMERA'; L.new(g.outputs['Normal'], vt.inputs[0]); sp = mk('ShaderNodeSeparateXYZ'); L.new(vt.outputs[0], sp.inputs[0]); cam = mk('ShaderNodeCameraData')
        def comb(a_, b_, c_):
            c = mk('ShaderNodeCombineColor'); [L.new(q, c.inputs[i]) for i, q in enumerate((a_, b_, c_))]; e = mk('ShaderNodeEmission'); L.new(c.outputs[0], e.inputs[0]); r = e.outputs[0]
            if ai.links or ai.default_value < .99:
                mr = mk('ShaderNodeMath'); mr.operation = 'GREATER_THAN'; mr.inputs[1].default_value = .4; (L.new(ai.links[0].from_socket, mr.inputs[0]) if ai.links else setattr(mr.inputs[0], 'default_value', 1)); t = mk('ShaderNodeBsdfTransparent'); x = mk('ShaderNodeMixShader'); L.new(mr.outputs[0], x.inputs[0]); L.new(t.outputs[0], x.inputs[1]); L.new(r, x.inputs[2]); r = x.outputs[0]
            return r
        m['a'] = 1; ra, rb = comb(bw.outputs[0], cb.outputs[0], sp.outputs[0]), comb(sp.outputs[1], sp.outputs[2], cam.outputs['View Z Depth']); ra.node.name = 'INK_A'; rb.node.name = 'INK_B'; m.use_backface_culling = False
def _mode(k):
    for m in bpy.data.materials:
        if m.get('ink'): nt = m.node_tree; nt.links.new(nt.nodes['INK_' + k].outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
def _px(p):
    I = bpy.data.images.load(p); I.colorspace_settings.name = 'Non-Color'; w, h = I.size; a = np.zeros(w * h * 4, np.float32); I.pixels.foreach_get(a); bpy.data.images.remove(I); os.remove(p); return a.reshape(h, w, 4)[::-1].copy()
def finish(shot_id, order, shadow_from={}, suns={}):
    """shadow_from={层:[投影到它上面的层]}：投影者对相机不可见。"""
    d = f'{OUT}/{shot_id}'; os.makedirs(d, exist_ok=True); _data_mats(); s = bpy.context.scene; every = [o for l in LAY.values() for o in l]
    base = SUN.rotation_euler.copy()
    for l in order:
        SUN.rotation_euler = np.radians(suns[l]) if l in suns else base
        for o in every: o.hide_render = True
        for o in LAY[l]: o.hide_render = False; o.visible_camera = True
        for q in shadow_from.get(l, []):
            for o in LAY[q]: o.hide_render = False; o.visible_camera = False
        R = []
        for k in 'AB': _mode(k); s.render.filepath = f'{d}/{l}_{k}.exr'; bpy.ops.render.render(write_still=True); R.append(_px(s.render.filepath))
        a = np.clip(R[0][..., 3:], 0, 1); q = np.maximum(a, 1e-3); z = np.concatenate([R[0][..., :3] / q, R[1][..., :3] / q, a], -1).astype(np.float16); np.save(f'{d}/{l}.npy', z); print('[层]', shot_id, l, f'{a.mean():.3f}', flush=True)
    P = {k: [[*(lambda c: (c.x, 1 - c.y, c.z))(w2c(s, s.camera, V(*p)))] for p in v] for k, v in PT.items()}; json.dump(dict(layers=order, points=P), open(f'{d}/meta.json', 'w'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from shots import SHOTS as ALL
if __name__ == '__main__':
    for k in (sys.argv[sys.argv.index('--') + 1:] or ALL): ALL[k](sys.modules[__name__])
