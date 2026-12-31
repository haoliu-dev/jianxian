"""交班：末班背靠空甲坐下。拿 heaven_remnant 的成品模型摆姿势、减面、贴图缩到 512，导出两件静物：guard_empty(老张的空甲)、guard_rest(末班)。
两件同一个原点(两副背脊相抵处的地面)：末班脸朝 +Z，老张脸朝 -Z。 run.sh guard_rest.py [预览图前缀]"""
import bpy, bmesh, sys, os, json, math, numpy as np
ROOT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../..'); SRC = ROOT + '/public/assets/models/heaven_remnant.glb'; MAN = ROOT + '/public/assets/manifest.json'; V = lambda *a: np.array(a, float)
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def rx(d): a = math.radians(d); return np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
def ry(d): a = math.radians(d); return np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
def rz(d): a = math.radians(d); return np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
def aim(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC); arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); src = next(o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm and len(o.data.vertices) > 100); MATS = src.data.materials[0]
g = lambda v: V(v[0], v[2], -v[1]); J = {b.name: g(b.head_local) for b in arm.data.bones}; PA = {b.name: b.parent.name if b.parent else None for b in arm.data.bones}; ORDER = [b.name for b in arm.data.bones]
bm0 = bmesh.new(); bm0.from_mesh(src.data); bm0.verts.ensure_lookup_table(); dl = bm0.verts.layers.deform.active; VN = [x.name for x in src.vertex_groups]; P0 = np.array([g(v.co) for v in bm0.verts]); W = [{VN[k]: x for k, x in v[dl].items()} for v in bm0.verts]
# 连成一块的面归一件(接缝处按位置并)
key = {}; root = list(range(len(P0)))
def find(i):
    while root[i] != i: root[i] = root[root[i]]; i = root[i]
    return i
for i, p in enumerate(np.round(P0, 5)): key.setdefault(tuple(p), i); root[find(i)] = find(key[tuple(p)])
for e in bm0.edges: root[find(e.verts[0].index)] = find(e.verts[1].index)
comp = np.array([find(i) for i in range(len(P0))]); PART = {}
for c in np.unique(comp):
    q = P0[comp == c]; lo, hi = q.min(0), q.max(0); w = {}
    for i in np.where(comp == c)[0]:
        for k, x in W[i].items(): w[k] = w.get(k, 0) + x
    b = max(w, key=w.get); n = 'body'
    if b == 'hand_r' and (hi[1] - lo[1] > .12 or lo[2] < -.5 or lo[2] > .5): n = 'spear'
    elif b == 'foarm_l' and (hi[1] - lo[1] > .5 or lo[1] > 1.2): n = 'shield'
    elif b == 'head' and hi[1] < 1.73: n = 'eye'
    elif b == 'head' and abs(lo[1] - 1.56) < .02 and hi[2] < .13 and hi[0] < .13: n = 'face'
    elif b.startswith(('uparm', 'thigh')) and min(hi - lo) < .12 and (lo[1] < 1.28 and hi[1] < 1.46): n = 'wisp'
    PART[c] = n
print({n: list(PART.values()).count(n) for n in set(PART.values())})
part = np.array([PART[c] for c in comp])
def pose(hip, back, chest, head, legs, arms, skirt, plume, ribs, roll=0.):
    """世界朝向：躯干给角度，四肢给目标点。返回 骨 -> (R, 新位置, 缩放)"""
    T = {'root': (np.eye(3), J['root'], 1.)}
    def put(b, R, s=1., at=None): p = PA[b]; Rp, hp, sp = T[p]; T[b] = (R, hp + Rp @ (J[b] - J[p]) * sp if at is None else at, s)
    put('hips', rx(back), at=hip); put('spine', rx(back * .3 + chest * .3)); put('chest', rx(chest) @ rz(roll)); put('neck', rx(chest * .6 + head * .4) @ rz(roll)); put('head', rx(head) @ rz(roll * 2.4)); put('back', T['chest'][0])
    for sd in 'lr':
        put('clav_' + sd, T['chest'][0])
        for (a, b, c), goal, pole in ((('thigh_' + sd, 'shin_' + sd, 'foot_' + sd), *legs[sd]), (('uparm_' + sd, 'foarm_' + sd, 'wrist_' + sd), *arms[sd])):
            put(a, np.eye(3)); o = T[a][1]; l1, l2 = np.linalg.norm(J[b] - J[a]), np.linalg.norm(J[c] - J[b]); d = goal - o; L = min(np.linalg.norm(d), (l1 + l2) * .995); d = d / np.linalg.norm(d); x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = math.sqrt(max(0, l1 * l1 - x * x)); pl = pole - d * (pole @ d); pl /= np.linalg.norm(pl); k = o + d * x + pl * h; e = o + d * L; T[a] = (aim(J[b] - J[a], k - o), o, 1.); put(b, aim(J[c] - J[b], e - k))
            if c[0] == 'f': put(c, rx(-14)); put('toe_' + sd, rx(-14))
            else: put(c, T[b][0]); put('hand_' + sd, T[b][0])
        for i, dr in enumerate(ribs[sd]): b = f'rb_{sd}_{i}'; nx = J[f'rb_{sd}_{i + 1}'] if i < 3 else J[b] + (J[b] - J[f'rb_{sd}_{i - 1}']); put(b, aim(nx - J[b], dr))
    for i in range(3): b = f'pl_{i}'; nx = J[f'pl_{i + 1}'] if i < 2 else J[b] + V(0, -.22, -.12); put(b, aim(nx - J[b], plume[i]))
    for c, (d0, d1, s) in skirt.items():
        for i in range(3): b = f'sk{c}_{i}'; nx = J[f'sk{c}_{i + 1}'] if i < 2 else 2 * J[b] - J[f'sk{c}_1']; put(b, aim(nx - J[b], d0 if i == 0 else d1), s)
    return T
def build(name, T, keep, moved, mat, faces, turn=np.eye(3)):
    P = np.zeros_like(P0)
    for i, p in enumerate(P0):
        if part[i] in moved: R, c, t = moved[part[i]]; P[i] = R @ (p - c) + t; continue
        q = V(0, 0, 0); s = 0
        for b, x in W[i].items(): R, h, k = T[b]; q += x * (h + R @ (p - J[b]) * k); s += x
        P[i] = q / s
    P[:, 1] = np.maximum(P[:, 1], .012 + .004 * (np.arange(len(P)) % 3)); P = P @ turn.T; bm = bm0.copy(); bm.verts.ensure_lookup_table()
    for v, p in zip(bm.verts, P): v.co = (p[0], -p[2], p[1])
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if part[v.index] not in keep], context='VERTS'); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.clear(); me.materials.append(mat); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
    n0 = len(me.loop_triangles) or sum(len(p.vertices) - 2 for p in me.polygons); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, faces / n0); d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); o.select_set(False); print(name, n0, '->', len(o.data.polygons)); return o
# 贴图：原图缩到 512；空甲不发光、落一层霜灰
for im in bpy.data.images:
    if im.size[0] > 512: im.scale(512, 512); im.pack()
CO = next(n for n in MATS.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and any(l.to_socket.name == 'Base Color' for l in n.outputs['Color'].links)).image
dead = MATS.copy(); dead.name = 'guard_empty'; bs = next(n for n in dead.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
for l in list(dead.node_tree.links):
    if l.to_node == bs and l.to_socket.name.startswith('Emission'): dead.node_tree.links.remove(l)
bs.inputs['Emission Strength'].default_value = 0.; im = CO.copy(); im.name = 'guard_empty_c'; px = np.array(CO.pixels[:], np.float32).reshape(-1, 4); l_ = px[:, :3] @ np.array([.3, .59, .11], np.float32); px[:, :3] = (px[:, :3] * .45 + l_[:, None] * np.array([.50, .55, .62], np.float32)) * .80; im.pixels[:] = px.ravel().tolist(); im.pack()
for n in dead.node_tree.nodes:
    if n.type == 'TEX_IMAGE' and n.image == CO: n.image = im
live = MATS.copy(); live.name = 'guard_rest'
SKF = {0: (V(0, .42, .9), V(0, -.15, 1), .92), 1: (V(.55, .28, .8), V(.75, -.35, .55), .95), 5: (V(-.55, .28, .8), V(-.75, -.35, .55), .95), 2: (V(.9, -.22, -.12), V(.95, -.05, .1), .8), 4: (V(-.9, -.22, -.12), V(-.95, -.05, .1), .8), 3: (V(.1, -.8, -.4), V(.6, -.05, -.3), .3)}
# 末班：背微微后靠，胸塌着，头垂到胸前；两膝撑着枪，两手搭在枪上
hz = .20; sit = pose(V(0, .185, hz), -8, 18, 60, dict(l=(V(.20, .10, hz + .62), V(.25, 1, .2)), r=(V(-.24, .10, hz + .54), V(-.3, 1, .2))), dict(l=(V(.30, .60, hz + .33), V(.9, -.5, -.35)), r=(V(-.30, .60, hz + .30), V(-.9, -.5, -.35))), SKF, (V(.6, .45, .35), V(.75, -.45, .1), V(.2, -1, 0)),
    dict(l=(V(.75, -.35, .1), V(.35, -.95, .05), V(.4, -.9, .1), V(.9, -.06, .4)), r=(V(-.75, -.35, .1), V(-.35, -.95, .05), V(-.4, -.9, .1), V(-.9, -.06, .3))), 2)
sp = P0[part == 'spear']; c = sp.mean(0); ax = np.linalg.svd(sp - c)[2][0]; ax = ax if ax[2] > 0 else -ax; tip = V(.985, .02, -.17); RS_ = aim(ax, tip); kz = [sit['shin_' + s][1] for s in 'lr']; sy = max(k[1] for k in kz) + .11; sz = (kz[0][2] + kz[1][2]) / 2 - .01
sh = P0[part == 'shield']; c2 = sh.mean(0); nr = np.linalg.svd(sh - c2)[2][2]; nr = nr if nr @ (sh[np.argmax(np.abs((sh - c2) @ nr))] - c2) > 0 else -nr; RH = aim(nr, V(.34, .93, .12))
rest = build('guard_rest', sit, ('body', 'face', 'eye', 'wisp', 'spear', 'shield'), dict(spear=(RS_, c, V(.10, sy, sz)), shield=(RH, c2, V(.74, .15, hz - .02))), live, 3000)
# 老张：腿摊平，手落在地上，头歪到一边；没有脸，没有光
z0 = pose(V(0, .175, .19), -4, 22, 66, dict(l=(V(.26, .09, .99), V(.3, 1, 0)), r=(V(-.17, .09, .86), V(-.2, 1, 0))), dict(l=(V(.46, .12, .36), V(.9, .2, -.5)), r=(V(-.44, .12, .46), V(-.9, .2, -.5))), SKF, (V(.6, .4, .4), V(.7, -.6, .1), V(.15, -1, .1)),
    dict(l=(V(.75, -.35, .1), V(.35, -.95, .05), V(.4, -.9, .1), V(.9, -.06, .4)), r=(V(-.75, -.35, .1), V(-.35, -.95, .05), V(-.4, -.9, .1), V(-.9, -.06, .3))), -9)
empty = build('guard_empty', z0, ('body',), {}, dead, 2300, ry(180))
OB = dict(guard_rest=(rest, '交班后坐下的末班(静物)：脸朝 +Z，背靠原点；与 guard_empty 同点同向摆'), guard_empty=(empty, '南廊那副空甲·老张(静物)：脸朝 -Z，背靠原点'))
if arg:
    for o in bpy.data.objects: o.hide_render = o not in (rest, empty)
    S = bpy.context.scene; S.render.engine = 'BLENDER_EEVEE_NEXT'; S.render.resolution_x, S.render.resolution_y = 800, 640; w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .75, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
    l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 3; l.rotation_euler = (.7, .3, .6); S.collection.objects.link(l); bpy.ops.mesh.primitive_plane_add(size=12); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera = cam; cam.data.lens = 60; from mathutils import Vector
    for n, p in (('side', (4.2, 0, 1.3)), ('front', (2.4, -3.6, 1.6)), ('top', (3.2, -1.2, 4.0)), ('back', (2.6, 3.4, 1.6))): cam.location = p; cam.rotation_euler = (Vector((0, 0, .45)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = arg[0] + n + '.png'; bpy.ops.render.render(write_still=True)
if '--export' in arg:
    MD = json.load(open(MAN))
    for n, (o, use) in OB.items():
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; f = f'models/env/{n}.glb'; bpy.ops.export_scene.gltf(filepath=f'{ROOT}/public/assets/{f}', export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=80, export_animations=False, export_skins=False, export_yup=True)
        q = np.array([g(v.co) for v in o.data.vertices]); MD['models'][n] = dict(file=f, clips=[], sockets=[], height=round(float(q[:, 1].max()), 3), radius=0., bbox=[[round(float(x), 2) for x in q.min(0)], [round(float(x), 2) for x in q.max(0)]], use=use); print(n, MD['models'][n]['bbox'], os.path.getsize(f'{ROOT}/public/assets/{f}') // 1024, 'KB')
    json.dump(MD, open(MAN + '.tmp_art', 'w'), ensure_ascii=False, indent=1); os.replace(MAN + '.tmp_art', MAN)
