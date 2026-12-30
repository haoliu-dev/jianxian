"""UV 打包 / 纹素空间材质求值 / AO 烘焙 / GLB 写出 / manifest。"""
import bpy, json, os, struct, subprocess, tempfile, time
import numpy as np
from .core import *
from .rig import limit4, m2q
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..')); MODELS = ROOT + '/public/assets/models'; TEX = ROOT + '/public/assets/textures'; MAN = ROOT + '/public/assets/manifest.json'; HI = int(os.environ.get('FX_HI', 1))
if HI > 1: MODELS = ROOT + '/.tmp/hires/models'; MAN = ROOT + '/.tmp/hires/manifest.json'; os.makedirs(MODELS, exist_ok=True)      # 头像用高清烘焙，不进包
TMP = os.environ.get('FXTMP', '/tmp/claude-501/fx'); os.makedirs(TMP, exist_ok=True)
SDFS = [None]
MATS = {}
def mat(f): MATS[f.__name__] = f; f.id = len(MATS); return f     # @mat 注册；网格用 name.id
def matid(n): return MATS[n].id

# ---------- Blender 辅助 ----------
def bl_mesh(name, P, Fc, uv=None, smooth=True):
    me = bpy.data.meshes.new(name); P = np.asarray(P); Q = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); k = np.asarray(Fc).shape[1]; n = len(Fc)
    me.vertices.add(len(Q)); me.vertices.foreach_set('co', Q.astype(F).ravel()); me.loops.add(n * k); me.loops.foreach_set('vertex_index', np.asarray(Fc, np.int32).ravel()); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(n, dtype=np.int32) * k)
    if smooth: me.polygons.foreach_set('use_smooth', np.ones(n, bool))
    if uv is not None: l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.asarray(uv, F)[np.asarray(Fc).ravel()].ravel())
    me.update(); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob
def bl_get(ob):
    me = ob.data; me.calc_loop_triangles(); n = len(me.loop_triangles); P = np.zeros(len(me.vertices) * 3, F); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1).astype(float)
    T = np.zeros(n * 3, np.int32); me.loop_triangles.foreach_get('vertices', T); L = np.zeros(n * 3, np.int32); me.loop_triangles.foreach_get('loops', L); return P, T.reshape(-1, 3), L.reshape(-1, 3)
def rm(ob): me = ob.data; bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
def sculpt(f, lo, hi, res, tris, mat=0, dens=1.0, imp=None, detail=None, angle=66, crease=180, sym=False, island=.02):
    """SDF 雕刻 -> 体素网 -> 减面 -> 智能 UV。imp(P)->[0,1] 需保留密度的区域；detail: 更细的 SDF 供法线"""
    P, Q = nets(f, lo, hi, res); ob = bl_mesh('sc', P, Q); bpy.context.view_layer.objects.active = ob; ob.select_set(True); n0 = len(Q) * 2
    d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / n0); d.use_collapse_triangulate = True
    if sym: d.use_symmetry = True; d.symmetry_axis = 'X'
    if imp is not None:
        g = ob.vertex_groups.new(name='g'); w = np.clip(imp(P), 0, 1); qz = np.round(w * 20).astype(int)
        for k in np.unique(qz): g.add(np.where(qz == k)[0].tolist(), 1 - k / 20 * .95, 'REPLACE')
        d.vertex_group = 'g'; d.vertex_group_factor = 1.0
    bpy.ops.object.modifier_apply(modifier='d'); n1 = len(ob.data.polygons)
    if HARD and n1 > tris * 1.12: d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = tris / n1; d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')      # 权重减面会超预算，再均匀减一次
    m = unwrap(ob, mat, dens, angle, crease, island); 
    if detail is not None or f is not None: SDFS.append(detail or f); m.x['sdf'] = np.full(len(m.P), len(SDFS) - 1)
    return m
SPLIT = False; HARD = False
def unwrap(ob, mat=0, dens=1., angle=66, crease=180, island=.02):
    bpy.context.view_layer.objects.active = ob; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(angle), island_margin=island, area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
    P, T, L = bl_get(ob); uv = np.zeros(len(ob.data.loops) * 2, F); ob.data.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)[L.ravel()]; vi = T.ravel(); rm(ob)
    key = np.concatenate([vi[:, None], np.round(uv * 1e5).astype(int)], 1); _, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1, 3); P2 = P[vi[ix]]; uv2 = uv[ix].astype(float)
    a3 = np.linalg.norm(np.cross(P2[inv[:, 1]] - P2[inv[:, 0]], P2[inv[:, 2]] - P2[inv[:, 0]]), axis=1).sum(); e1 = uv2[inv[:, 1]] - uv2[inv[:, 0]]; e2 = uv2[inv[:, 2]] - uv2[inv[:, 0]]; a2 = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum()
    uv2 = (uv2 - uv2.min(0)) * np.sqrt(a3 / max(a2, 1e-12)); m = M(P2, inv, uv2, mat=mat, dens=dens, crease=crease)
    if SPLIT:   # 每个 UV 岛独立成 chart，交给自己的打包器，填充率更高
        lab = np.arange(len(P2))
        for _ in range(400):
            k = lab[inv].min(1); n2 = lab.copy(); np.minimum.at(n2, inv.ravel(), np.repeat(k, 3))
            if (n2 == lab).all(): break
            lab = n2
        _, m.chart = np.unique(lab, return_inverse=True); m.chart = m.chart.reshape(-1); m.dens = [dens] * (m.chart.max() + 1)
    return m
def meshuv(m, mat=0, dens=1., angle=50, crease=None):
    """给任意网格重新做智能 UV"""
    w = weld(m.P); u, ix = np.unique(w, return_index=True); r = unwrap(bl_mesh('x', m.P[ix], w[m.F][(w[m.F][:, 0] != w[m.F][:, 1]) & (w[m.F][:, 1] != w[m.F][:, 2]) & (w[m.F][:, 0] != w[m.F][:, 2])]), mat, dens, angle, 60 if crease is None else crease); return r

# ---------- 图集 ----------
def pack(rects, size, pad=5):
    """rects (w,h) 米·密度 -> 缩放 px/米 与位置(px), rot"""
    rects = np.array(rects, float); area = rects.prod(1).sum(); hi = size / np.sqrt(area); lo = hi * .25; best = None
    def attempt(s):
        wh = rects * s + 2 * pad; ro = wh[:, 0] < wh[:, 1]; w = np.where(ro, wh[:, 1], wh[:, 0]); h = np.where(ro, wh[:, 0], wh[:, 1])   # 横放
        if w.max() > size: return None
        sky = [(0, 0, size)]; pos = np.zeros((len(w), 2))
        for i in np.argsort(-h * 1000 - w):
            bst = None
            for k in range(len(sky)):
                x = sky[k][0]; 
                if x + w[i] > size: break
                y = 0; r = w[i]; j = k
                while r > 1e-6 and j < len(sky): y = max(y, sky[j][1]); r -= sky[j][2]; j += 1
                if y + h[i] <= size and (bst is None or y + h[i] < bst[0]): bst = (y + h[i], x, y)
            if bst is None: return None
            t, x, y = bst; pos[i] = x, y; ns = []; e = x + w[i]
            for a, b, c in sky:
                if a + c <= x or a >= e: ns.append((a, b, c)); continue
                if a < x: ns.append((a, b, x - a))
                if a + c > e: ns.append((e, b, a + c - e))
            ns.append((x, t, w[i])); sky = sorted(ns)
        return pos, ro
    for _ in range(14):
        s = (lo + hi) / 2; r = attempt(s)
        if r: best = (s, *r); lo = s
        else: hi = s
    assert best, 'pack failed'; return best
class Ctx: pass
class Atlas:
    def __init__(s, name, size=1024, q=86, ao=.42, wet=0.): s.name = name; s.size = size * HI; s.parts = []; s.q = q; s.ao = ao; s.half = ()
    def bake(s, occ=(), aores=512, aodist=.35, ground=True):
        t0 = time.time(); S = s.size; ch = []; info = []
        for p in s.parts:
            base = len(ch); p.achart = p.chart + base
            for c, d in enumerate(p.dens): q = p.uv[p.chart == c]; q = q if len(q) else np.zeros((1, 2)); info.append((q.min(0), d)); ch.append((q.max(0) - q.min(0)) * d)
        sc, pos, ro = pack([np.maximum(c, .004) for c in ch], S); s.scale = sc; pad = 5
        for p in s.parts:
            mn = np.array([info[c][0] for c in range(len(info))]); dn = np.array([i[1] for i in info]); q = (p.uv - mn[p.achart]) * dn[p.achart][:, None] * sc + pad; r = ro[p.achart]; q = np.where(r[:, None], q[:, ::-1], q); p.tx = q + pos[p.achart]; p.UV = p.tx / S
        tri = np.full((S, S), -1, np.int32); bar = np.zeros((S, S, 3), F); Pp = []; off = 0; allF = []; 
        for p in s.parts: allF.append(p.F + off); off += len(p.P)
        A = {k: np.concatenate([getattr(p, k) for p in s.parts]) for k in ('P', 'N', 'u', 'v', 'mat', 'tx', 'uv')}; AF = np.concatenate(allF); xk = set(k for p in s.parts for k in p.x); X = {k: np.concatenate([p.x.get(k, np.zeros(len(p.P))) for p in s.parts]) for k in xk}
        cv = np.concatenate([curvature(p) for p in s.parts]); Tt = A['tx'][AF]
        for i in range(len(AF) - 1, -1, -1):
            a, b, c = Tt[i]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c) - .5).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c) + .5).astype(int); x0 = max(x0, 0); y0 = max(y0, 0); x1 = min(x1, S - 1); y1 = min(y1, S - 1); d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
            if abs(d) < 1e-9: continue
            X_ = np.arange(x0, x1 + 1) + .5 - a[0]; Y_ = (np.arange(y0, y1 + 1) + .5 - a[1])[:, None]; w1 = (X_ * (c[1] - a[1]) - Y_ * (c[0] - a[0])) / d; w2 = (Y_ * (b[0] - a[0]) - X_ * (b[1] - a[1])) / d; w0 = 1 - w1 - w2; m = (w0 >= -.02) & (w1 >= -.02) & (w2 >= -.02)
            if m.any(): sub = tri[y0:y1 + 1, x0:x1 + 1]; sub[m] = i; sb = bar[y0:y1 + 1, x0:x1 + 1]; sb[m] = np.stack([w0[m], w1[m], w2[m]], 1)
        yy, xx = np.nonzero(tri >= 0); ti = tri[yy, xx]; bb = np.clip(bar[yy, xx], 0, 1); bb /= bb.sum(1, keepdims=True); V3 = AF[ti]; I = lambda a: (a[V3] * (bb[..., None] if a.ndim > 1 else bb)).sum(1)
        C = Ctx(); C.P = I(A['P']); C.N = unit(I(A['N'])); C.u = I(A['u']); C.v = I(A['v']); C.uv = I(A['uv']); C.cv = I(cv); C.x = {k: I(a) for k, a in X.items()}; Mi = A['mat'][V3[:, 0]]; n = len(ti); dnn = np.array([i[1] for i in info]); chn = np.concatenate([p.achart for p in s.parts])[V3[:, 0]]; C.px = 1 / (sc * dnn[chn])
        # 切线
        Pt = A['P'][AF]; e1 = Pt[:, 1] - Pt[:, 0]; e2 = Pt[:, 2] - Pt[:, 0]; t1 = Tt[:, 1] - Tt[:, 0]; t2 = Tt[:, 2] - Tt[:, 0]; dt = t1[:, 0] * t2[:, 1] - t2[:, 0] * t1[:, 1]; dt = np.where(np.abs(dt) < 1e-9, 1e-9, dt); Tg = (e1 * t2[:, 1:2] - e2 * t1[:, 1:2]) / dt[:, None]; Bg = -(e2 * t1[:, 0:1] - e1 * t2[:, 0:1]) / dt[:, None]
        T = Tg[ti]; T = unit(T - C.N * (T * C.N).sum(1, keepdims=True)); B = Bg[ti]; B = unit(B - C.N * (B * C.N).sum(1, keepdims=True) - T * (B * T).sum(1, keepdims=True))
        Ns = C.N.copy(); C.sdf = C.x.get('sdf', np.zeros(n)).round().astype(int); C.cav = np.zeros(n)
        for k in np.unique(C.sdf):
            if k > 0:
                q = C.sdf == k; f = SDFS[k]; g = sgrad(f, C.P[q], .0012); ok = (g * C.N[q]).sum(1) > .35; Ns[q] = np.where(ok[:, None], g, C.N[q]); e = .008; C.cav[q] = np.clip(1 - (f(C.P[q] + g * e) - f(C.P[q])) / e, -1, 1)
        alpha = np.ones(n); C.Ns = Ns; col = np.full((n, 3), .5); rough = np.full(n, .8); metal = np.zeros(n); hh = np.zeros(n); emi = np.zeros((n, 3)); byid = {f.id: f for f in MATS.values()}
        for k in np.unique(Mi):
            q = Mi == k; c = Ctx(); c.n = int(q.sum())
            for a in ('P', 'N', 'Ns', 'u', 'v', 'uv', 'cv', 'cav', 'px'): setattr(c, a, getattr(C, a)[q])
            c.x = {a: b[q] for a, b in C.x.items()}; r = byid[int(k)](c); col[q] = r['col']; rough[q] = r.get('rough', .8); metal[q] = r.get('metal', 0); hh[q] = r.get('h', 0)
            if 'emi' in r: emi[q] = r['emi']
            if 'a' in r: alpha[q] = r['a']
        # 高度 -> 法线
        Hm = np.full((S, S), np.nan, np.float64); Hm[yy, xx] = hh; Cm = np.full((S, S), -1); Cm[yy, xx] = chn * 1000 + Mi
        def diff(ax):
            a = np.roll(Hm, -1, ax); b = np.roll(Hm, 1, ax); ca = np.roll(Cm, -1, ax) == Cm; cb = np.roll(Cm, 1, ax) == Cm; return np.where(ca & cb, (a - b) / 2, np.where(ca, a - Hm, np.where(cb, Hm - b, 0)))[yy, xx]
        gx = diff(1) / C.px; gy = diff(0) / C.px; nx = (Ns * T).sum(1) - gx; ny = (Ns * B).sum(1) + gy; nz = np.maximum((Ns * C.N).sum(1), .15); ts = unit(np.stack([nx, ny, nz], 1))
        ao = s.bake_ao(A, AF, occ, aores, aodist, ground); ao = upsample(ao, S)[yy, xx]; lap = np.zeros(n)
        k = (1 - s.ao * (1 - ao ** 1.0)); col = np.clip(col * k[:, None], 0, 1); s.has_emi = emi.max() > .01
        s.im = {}; fill = Filler(tri >= 0); s.alpha = alpha.min() < .5
        for nm, d in (('col', col), ('nrm', ts * .5 + .5), ('orm', np.stack([np.clip(ao, 0, 1), np.clip(rough, .05, 1), np.clip(metal, 0, 1)], 1))) + ((('emi', np.clip(emi, 0, 1)),) if s.has_emi else ()):
            im = np.zeros((S, S, 3), F); im[yy, xx] = d; im = fill(im); im = im.reshape(S // 2, 2, S // 2, 2, 3).mean((1, 3)) if nm in s.half else im; s.im[nm] = webp(np.concatenate([im, fillA(yy, xx, alpha, S)], 2) if nm == 'col' and s.alpha else im, f'{s.name}_{nm}', s.q if nm != 'orm' else s.q - 8)
        print(f'[atlas] {s.name} {S}px px/m={sc:.0f} fill={(tri >= 0).mean():.2f} tris={len(AF)} KB={sum(len(x) for x in s.im.values()) // 1024} {time.time() - t0:.1f}s', flush=True); s.C = None
    def bake_ao(s, A, AF, occ, res, dist, ground):
        sce = bpy.context.scene; sce.render.engine = 'CYCLES'; sce.cycles.samples = 24; sce.cycles.device = 'CPU'
        if sce.world is None: sce.world = bpy.data.worlds.new('w')
        sce.world.light_settings.distance = dist; uv = A['tx'] / s.size; uv = np.stack([uv[:, 0], 1 - uv[:, 1]], 1); hid = [(o, o.hide_render) for o in sce.objects]
        for o, _ in hid: o.hide_render = True
        # 共享 UV 的镜像件只烘第一份
        c = np.concatenate([p.achart for p in s.parts]); obs = [bl_mesh('ao', A['P'], AF, uv)]; img = bpy.data.images.new('ao', res, res, float_buffer=True); m = bpy.data.materials.new('ao'); m.use_nodes = True; nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = img; m.node_tree.nodes.active = nd; obs[0].data.materials.append(m)
        for o in occ: obs.append(bl_mesh('occ', o.P, o.F))
        if ground: obs.append(bl_mesh('gr', max(1., ground / 3.) * np.array([[-3, -.002, -3], [3, -.002, -3], [3, -.002, 3], [-3, -.002, 3.]]), np.array([[0, 3, 2, 1]])))
        bpy.ops.object.select_all(action='DESELECT'); obs[0].select_set(True); bpy.context.view_layer.objects.active = obs[0]; sce.render.bake.margin = 6; sce.render.bake.use_clear = True; bpy.ops.object.bake(type='AO')
        px = np.zeros(res * res * 4, F); img.pixels.foreach_get(px); a = px.reshape(res, res, 4)[::-1, :, 0].copy(); bpy.data.images.remove(img)
        for o in obs: rm(o)
        bpy.data.materials.remove(m)
        for o, h in hid: o.hide_render = h
        for _ in range(1): a = (a * 2 + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 6
        return a
def fillA(yy, xx, a, S): A = np.zeros((S, S, 1), F); A[yy, xx, 0] = a; return A
def curvature(p):
    w = weld(p.P); n = w.max() + 1; Q = np.zeros((n, 3)); Q[w] = p.P; N = np.zeros((n, 3)); np.add.at(N, w, p.N); N = unit(N); e = np.concatenate([p.F[:, [0, 1]], p.F[:, [1, 2]], p.F[:, [2, 0]]]); e = np.unique(np.sort(w[e], 1), axis=0); e = e[e[:, 0] != e[:, 1]]; d = Q[e[:, 0]] - Q[e[:, 1]]; l = np.maximum(np.linalg.norm(d, axis=1), 1e-5); c = np.zeros(n); k = np.zeros(n)
    np.add.at(c, e[:, 0], (N[e[:, 0]] * d).sum(1) / l); np.add.at(c, e[:, 1], -(N[e[:, 1]] * d).sum(1) / l); np.add.at(k, e.ravel(), 1); return (c / np.maximum(k, 1))[w]
def upsample(a, S):
    r = a.shape[0]; x = (np.arange(S) + .5) * r / S - .5; i = np.clip(np.floor(x).astype(int), 0, r - 2); f = np.clip(x - i, 0, 1); b = a[i] * (1 - f)[:, None] + a[i + 1] * f[:, None]; return b[:, i] * (1 - f) + b[:, i + 1] * f
class Filler:
    """UV 岛外扩边"""
    def __init__(s, m, it=24):
        S = m.shape[0]; iy, ix = np.meshgrid(np.arange(S), np.arange(S), indexing='ij'); m = m.copy()
        for k in range(it):
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                r = np.roll(m, (dy, dx), (0, 1)) & ~m; iy = np.where(r, np.roll(iy, (dy, dx), (0, 1)), iy); ix = np.where(r, np.roll(ix, (dy, dx), (0, 1)), ix); m |= r
        s.i = (iy, ix); s.m = m
    def __call__(s, im): o = im[s.i]; o[~s.m] = im[s.m].mean(0) if s.m.any() else 0; return o
def save_png(im, path):
    h, w = im.shape[:2]; I = bpy.data.images.new('t', w, h, alpha=im.shape[2] > 3); a = np.ones((h, w, 4), F); a[..., :im.shape[2]] = im; I.alpha_mode = 'CHANNEL_PACKED'; I.colorspace_settings.name = 'Non-Color'; I.pixels.foreach_set(a[::-1].ravel()); I.filepath_raw = path; I.file_format = 'PNG'; I.save(); bpy.data.images.remove(I)
def webp(im, name, q=86):
    p = f'{TMP}/{name}.png'; save_png(im, p); subprocess.run(['cwebp', '-quiet', '-q', str(q), '-sharp_yuv', '-m', '5', p, '-o', p[:-4] + '.webp'], check=True); return open(p[:-4] + '.webp', 'rb').read()

# ---------- GLB ----------
class GLB:
    def __init__(s): s.b = bytearray(); s.j = dict(asset=dict(version='2.0', generator='jinxiaolu fx'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], buffers=[]); s.ext = set()
    def view(s, d, tgt=None):
        while len(s.b) % 4: s.b.append(0)
        v = dict(buffer=0, byteOffset=len(s.b), byteLength=len(d)); s.b += d
        if tgt: v['target'] = tgt
        s.j['bufferViews'].append(v); return len(s.j['bufferViews']) - 1
    def acc(s, a, ty, ct, tgt=None, mm=False, nrm=False):
        a = np.ascontiguousarray(a); d = dict(bufferView=s.view(a.tobytes(), tgt), componentType=ct, count=len(a), type=ty)
        if nrm: d['normalized'] = True
        if mm: q = a.reshape(len(a), -1); d['min'] = [float(x) for x in q.min(0)]; d['max'] = [float(x) for x in q.max(0)]
        s.j['accessors'].append(d); return len(s.j['accessors']) - 1
    def image(s, data): 
        s.j.setdefault('images', []).append(dict(mimeType='image/webp', bufferView=s.view(data))); s.j.setdefault('samplers', [dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)]); s.j.setdefault('textures', []).append(dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=len(s.j['images']) - 1)))); s.ext.add('EXT_texture_webp'); return len(s.j['textures']) - 1
    def material(s, name, im, emis=1.0, alpha=None, double=False):
        m = dict(name=name, pbrMetallicRoughness=dict(baseColorTexture=dict(index=s.image(im['col'])), metallicFactor=1.0, roughnessFactor=1.0)); o = s.image(im['orm']); m['pbrMetallicRoughness']['metallicRoughnessTexture'] = dict(index=o); m['occlusionTexture'] = dict(index=o); m['normalTexture'] = dict(index=s.image(im['nrm']))
        if 'emi' in im: m['emissiveTexture'] = dict(index=s.image(im['emi'])); m['emissiveFactor'] = [1, 1, 1]
        if double: m['doubleSided'] = True
        if alpha: m['alphaMode'] = 'MASK'; m['alphaCutoff'] = alpha
        s.j.setdefault('materials', []).append(m); return len(s.j['materials']) - 1
    def mesh(s, name, p, mi):
        a = dict(POSITION=s.acc(p.P.astype(F), 'VEC3', 5126, 34962, True), NORMAL=s.acc(unit(p.N).astype(F), 'VEC3', 5126, 34962), TEXCOORD_0=s.acc(p.UV.astype(F), 'VEC2', 5126, 34962))
        if p.W is not None: j, w = limit4(p.W); a['JOINTS_0'] = s.acc(j, 'VEC4', 5121, 34962); a['WEIGHTS_0'] = s.acc(w, 'VEC4', 5121, 34962, nrm=True)
        ix = p.F.astype(np.uint16 if len(p.P) < 65536 else np.uint32).reshape(-1); s.j['meshes'].append(dict(name=name, primitives=[dict(attributes=a, indices=s.acc(ix, 'SCALAR', 5123 if ix.dtype == np.uint16 else 5125, 34963), material=mi)])); return len(s.j['meshes']) - 1
    def node(s, **k): s.j['nodes'].append(k); return len(s.j['nodes']) - 1
    def skeleton(s, sk):
        base = len(s.j['nodes']); IB = []
        for i in range(sk.n):
            p = sk.par[i]; R = sk.R[i]; t = sk.pos[i]
            if p >= 0: t = sk.R[p].T @ (t - sk.pos[p]); R = sk.R[p].T @ R
            ch = [base + c for c in range(sk.n) if sk.par[c] == i]; k = dict(name=sk.names[i], translation=[float(x) for x in t], rotation=[float(x) for x in m2q(R)])
            if ch: k['children'] = ch
            s.node(**k); m = np.eye(4); m[:3, :3] = sk.R[i].T; m[:3, 3] = -sk.R[i].T @ sk.pos[i]; IB.append(m.T)
        s.j['scenes'][0]['nodes'].append(base); s.j.setdefault('skins', []).append(dict(joints=[base + i for i in range(sk.n)], skeleton=base, inverseBindMatrices=s.acc(np.array(IB, F), 'MAT4', 5126))); return base
    def anim(s, name, ts, q, tr, sk, base, mask=None):
        ti = s.acc(ts.astype(F), 'SCALAR', 5126, mm=True); t2 = None; sm = []; chs = []
        for i in range(sk.n):
            for path, d in (('rotation', q[:, i]), ('translation', tr[:, i])):
                cst = np.abs(d - d[0]).max() < (4e-4 if path == 'rotation' else 2e-4)
                if path == 'translation' and cst: continue
                if cst: 
                    if t2 is None: t2 = s.acc(ts[:1].astype(F), 'SCALAR', 5126, mm=True)
                    d = d[:1]
                o = s.acc(np.round(d * 32767).astype(np.int16), 'VEC4', 5122, nrm=True) if path == 'rotation' else s.acc(d.astype(F), 'VEC3', 5126); sm.append(dict(input=t2 if cst else ti, output=o, interpolation='LINEAR')); chs.append(dict(sampler=len(sm) - 1, target=dict(node=base + i, path=path)))
        s.j.setdefault('animations', []).append(dict(name=name, samplers=sm, channels=chs))
    def write(s, path):
        while len(s.b) % 4: s.b.append(0)
        s.j['buffers'] = [dict(byteLength=len(s.b))]
        if s.ext: s.j['extensionsUsed'] = sorted(s.ext); s.j['extensionsRequired'] = sorted(s.ext)
        j = json.dumps(s.j, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(s.b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(s.b), 0x004E4942) + s.b)
        if f'{os.sep}env{os.sep}' not in path:   # 角色：法线/UV 量化并合并碎块，约省 13%，画面不变(场景件由 run_env 自行决定)
            from fx.slim import slim
            d = slim(open(path, 'rb').read()); open(path, 'wb').write(d)
        print(f'[glb] {os.path.relpath(path, ROOT)} {os.path.getsize(path) / 1024:.0f}KB', flush=True)

def export(id, atlases, sk=None, human=None, clips=(), height=1.8, radius=.4, sub='', meta=None, sockets=None, static_axis=None):
    """atlases: [(Atlas, {部件名: M(已 finalize)})]"""
    g = GLB(); base = None; info = []
    if sk: base = g.skeleton(sk)
    tris = {}
    for at, parts in atlases:
        mi = g.material(at.name, at.im, alpha=.42 if at.alpha else None)
        for n, p in parts.items():
            nd = dict(name=n, mesh=g.mesh(n, p, mi)); tris[n] = len(p.F)
            if sk: nd['skin'] = 0
            g.j['scenes'][0]['nodes'].append(g.node(**nd))
    for c in clips:
        ts, q, t = human.bake(c); g.anim(c.name, ts, q, t, sk, base); d = dict(name=c.name, duration=round(float(c.dur), 4), loop=c.loop, events=c.ev)
        if c.speed: d['speed'] = c.speed
        info.append(d)
    path = f'{MODELS}/{sub}{id}.glb'; g.write(path); e = dict(file=f'models/{sub}{id}.glb', clips=info, sockets=sockets or [], height=round(float(height), 3), radius=round(float(radius), 3)); e.update(meta or {}); manifest({id: e}); print('  tris', tris, 'total', sum(tris.values()), flush=True); return path
def manifest(models=None, drop=(), textures=None):
    """合并写入，不触碰 audio 等其他段"""
    d = {}
    if os.path.exists(MAN):
        with open(MAN) as f: d = json.load(f)
    d.setdefault('models', {}); d['models'].update(models or {})
    if textures: d.setdefault('textures', {}).update(textures)
    for k in drop: d['models'].pop(k, None)
    os.makedirs(os.path.dirname(MAN), exist_ok=True); t = MAN + '.tmp_art'
    with open(t, 'w') as f: json.dump(d, f, ensure_ascii=False, indent=1)
    os.replace(t, MAN)
