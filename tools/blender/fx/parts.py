"""可复用部件：头、手、靴、发束、布裙、袖、甲片、贴体带。全部以绑定姿势(A-pose)建模。"""
import numpy as np
from .core import *
from .rig import *
from .build import sculpt

def onto(f, P, off=0., it=6):
    P = np.array(P, float)
    for _ in range(it): g = sgrad(f, P, .002); P = P - g * (f(P) - off)[:, None]
    return P
def strap(f, pts, w, th=.006, off=.002, n=24, mat=0, matin=None, dens=1., cross=5, puff=1., closed=False, crease=60, taper=None, tw=0.):
    """贴体带子：控制点投影到 SDF 表面后扫掠，截面微拱"""
    pts = np.asarray(pts, float); C = catmull(np.concatenate([pts, pts[:1]]) if closed else pts, np.linspace(0, 1, n + 1 if closed else n)); C = C[:-1] if closed else C; C = onto(f, C, off); T = np.roll(C, -1, 0) - np.roll(C, 1, 0) if closed else np.gradient(C, axis=0); T = unit(T); N = sgrad(f, C, .004); S = unit(np.cross(T, N)); x = np.linspace(-1, 1, cross); W = np.full(len(C), w) if taper is None else w * interp(np.linspace(0, 1, len(taper)), taper, np.linspace(0, 1, len(C)))
    Q = C[:, None] + S[:, None] * (x[None, :, None] * W[:, None, None] / 2); q = onto(f, Q.reshape(-1, 3), off, 3).reshape(Q.shape); Nn = sgrad(f, q.reshape(-1, 3), .004).reshape(Q.shape); h = th * (1 - np.abs(x) ** 4 * .65 * puff); top = q + Nn * h[None, :, None]; Q = np.concatenate([(q[:, :1] - Nn[:, :1] * .004), top, (q[:, -1:] - Nn[:, -1:] * .004)], 1)
    if closed: Q = np.concatenate([Q, Q[:1]])
    return grid(Q.transpose(1, 0, 2), mat, dens, False, True, crease)
def ringwrap(f, cs, axs, zs, nu, off=0., rmax=.4, mat=0, dens=1., flip=False, crease=70, extra=None):
    """每环从外向轴心步进到 SDF f=off。cs 环心，axs 轴向，zs u=0 参考方向"""
    a = np.linspace(0, 2 * np.pi, nu, endpoint=False); Q = np.zeros((len(cs), nu, 3))
    for i, (c, x, z) in enumerate(zip(cs, axs, zs)):
        x = unit(x); s = unit(np.cross(x, z)); z = np.cross(s, x); d = np.cos(a)[:, None] * z + np.sin(a)[:, None] * s; t = np.full(nu, rmax); 
        for _ in range(40): t = np.maximum(t - np.maximum(f(c + d * t[:, None]) - off, -.01) * .9, .004)
        Q[i] = c + d * t[:, None]
    if extra is not None: Q = extra(Q)
    return grid(Q, mat, dens, True, flip, crease)

# ---------- 头 ----------
def head_sdf(p=None):
    """局部坐标(原点=颅心)。p 覆盖参数可做瘦/胖/鬼脸"""
    o = dict(jaw=1., cheek=1., nose=1., eye=.0145, sock=.021, sockd=0., brow=1., lip=1., mouth=0., ear=1., gaunt=0., neck=.05, chin=1., lid=0., smile=0., full=0.); o.update(p or {})
    def f(Q, fine=True):
        P = mirX(Q); d = ell(P, (0, .028, -.014), (.077, .088, .098)); jw = o['jaw']; d = smin(d, ell(P, (0, -.038, .020), (.0555 * jw, .076, .070)), .035); d = smin(d, cap(P, (.046 * jw, -.052, .006), (.012, -.103 - .006 * (o['chin'] - 1), .062), .018, .014), .026); d = smin(d, sphere(P, V(0, -.106 * (1 + .06 * (o['chin'] - 1)), .070), .0165 * o['chin']), .02)
        d = smin(d, ell(P, (.041, -.030, .054), (.020, .014, .021) if o['gaunt'] < .5 else (.018, .010, .022)), .028 * o['cheek'])
        if o['full'] > 0: d = smin(d, ell(P, (.036, -.056, .046), (.024 * o['full'], .036, .032)), .03)
        if o['gaunt'] > 0: d = smax(d, -ell(P, (.050, -.068, .055), (.016, .026, .03)), .02 * (1 + o['gaunt']))
        d = smin(d, cap(P, (.010, .019, .0835), (.044, .023, .066), .0085 * o['brow'], .005), .018)
        d = smax(d, -ell(P, (.0315, -.002 + 0 * o['sockd'], .097 + .0), (o['sock'], o['sock'] * .72, .022 + o['sockd'])), .012)
        n = o['nose']; d = smin(d, cap(P, (0, .010, .084), (0, -.034, .1035 + .004 * (n - 1)), .0068 * n, .0092 * n), .009); d = smin(d, sphere(P, V(.0095 * n, -.038, .0955), .0068 * n), .006); d = smax(d, -sphere(P, V(.0062, -.046, .099), .0042), .003)
        d = smin(d, cap(P, (0, -.066, .092), (.020, -.071 + o['smile'], .078), .0052 * o['lip'], .003), .007); d = smin(d, cap(P, (0, -.077, .090), (.016, -.076, .079), .0060 * o['lip'], .003), .007)
        if o['mouth'] <= 0: d = smax(d, -cap(P, (0, -.0715, .102), (.024, -.0728 + o['smile'] * 1.3, .083), .0022, .0012), .003)
        else: d = smax(d, -ell(P, (0, -.076 - o['mouth'] * .012, .092), (.020, .004 + o['mouth'] * .016, .03)), .006)
        e = sphere(P, V(.0315, -.003, .0725), o['eye']); lidu = np.maximum(sphere(P, V(.0315, -.003, .0725), o['eye'] + .0030), -(P[..., 1] - .0020 + o['lid'] + .10 * np.abs(P[..., 0] - .031) - .16 * (P[..., 0] - .031))); lidd = np.maximum(sphere(P, V(.0315, -.003, .0725), o['eye'] + .0022), P[..., 1] + .0090 - o['lid'] * .8 - .12 * (P[..., 0] - .031)); d = smin(d, e, .001); d = smin(d, smin(lidu, lidd, .001), .004)
        if o['ear'] > 0: er = o['ear']; a = ell(P, (.079, -.008, -.012), (.007, .030 * er, .018 * er), rot('y', -22)); a = smax(a, -ell(P, (.087, -.006, -.010), (.007, .021 * er, .011 * er), rot('y', -22)), .004); d = smin(d, a, .006)
        d = smin(d, cap(P, (0, -.055, -.022), (0, -.20, -.036), o['neck'] + .002, o['neck'] + .006), .03); return d
    return f
def head_mesh(p, center, tris, mat, scale=1., dens=1.6, cut=-.165, res=.0052, sym=False):
    f0 = head_sdf(p); c = np.asarray(center, float); f = lambda P: smax(f0((P - c) / scale) * scale, (c[1] + cut * scale) - P[:, 1], .004)
    imp = lambda P: np.clip(ss(.03, .075, (P[:, 2] - c[2]) / scale) * ss(-.13, -.10, (P[:, 1] - c[1]) / scale) * (1 - ss(.03, .055, (P[:, 1] - c[1]) / scale)), 0, 1)
    return sculpt(f, c + V(-.105, cut - .01, -.13) * scale, c + V(.105, .135, .135) * scale, res * scale, tris, mat, dens, imp, angle=70, sym=sym), f0

# ---------- 手 ----------
def hand_sdf(sk, sd, s=1., nails=0., thick=1.):
    """绑定姿势：微屈张开。指沿 F，拇指侧 T，掌心 N"""
    W = sk.p('wrist_' + sd); i = sk.i('hand_' + sd); T, F_ = sk.R[i][:, 1], sk.R[i][:, 2]; N = unit(sk.pos[i] - W - F_ * .092 * s); p = lambda f, t, n: W + (F_ * f + T * t + N * n) * s
    fg = []
    for k, (t, l) in enumerate(((.030, .92), (.010, 1.), (-.011, .95), (-.031, .78))): fg.append([p(.088, t, 0), p(.088 + .040 * l, t * 1.05, .004), p(.088 + .067 * l, t * 1.05, .012), p(.088 + .088 * l + nails * .5, t * 1.02, .024 + nails * .1)])
    th = [p(.020, .022, .012), p(.055, .050, .020), p(.082, .058, .028), p(.100 + nails * .3, .056, .034)]; R = np.stack([F_, T, N], 1)
    def f(P):
        d = ell(P, p(.052, 0, .002), V(.052, .043, .0165 * thick) * s, R); d = smin(d, cap(P, p(-.03, 0, 0), p(.03, 0, 0), .026 * s * thick, .027 * s * thick), .015 * s); r = np.array([.0105, .0098, .0088, .0074 if nails == 0 else .0025]) * s * thick
        for q in fg: d = smin(d, path(P, q, r, .003), .006 * s)
        return smin(d, path(P, th, np.array([.014, .0125, .0105, .0085 if nails == 0 else .003]) * s * thick, .003), .010 * s)
    return f
def hand_mesh(sk, sd, tris, mat, s=1., dens=1.2, nails=0., thick=1.):
    f = hand_sdf(sk, sd, s, nails, thick); W = sk.p('wrist_' + sd); F_ = sk.R[sk.i('hand_' + sd)][:, 2]; c = W + F_ * .08 * s; m = sculpt(f, c - .15 * s - nails * .5, c + .15 * s + nails * .5, .0052 * s, tris, mat, dens); m.W = hand_w(sk, sd, m.P, s); return m
def hand_w(sk, sd, P, s=1.):
    W0 = sk.p('wrist_' + sd); i = sk.i('hand_' + sd); T, F_ = sk.R[i][:, 1], sk.R[i][:, 2]; q = P - W0; x = q @ F_ / s; y = q @ T / s; W = np.zeros((len(P), sk.n)); a = ss(.078, .100, x); b = ss(.118, .142, x); g = ss(-.012, .008, y); th = ss(.026, .042, y) * ss(.015, .035, x) * (1 - ss(.082, .095, x) * (y < .043)) * ((x < .088) | (y > .045)); fo = 1 - ss(-.035, .015, x)
    rest = 1 - th; 
    if f'fa0_{sd}' in sk.names:
        for nm, w in (('fa', g), ('fb', 1 - g)): W[:, sk.i(f'{nm}0_{sd}')] = rest * w * a * (1 - b); W[:, sk.i(f'{nm}1_{sd}')] = rest * w * b
        W[:, sk.i('thumb_' + sd)] = th; W[:, sk.i('wrist_' + sd)] = rest * (1 - a) * (1 - fo); 
    else: W[:, sk.i('wrist_' + sd)] = 1 - fo
    W[:, sk.i('foarm_' + sd)] = fo * (rest if f'fa0_{sd}' in sk.names else 1); return W / W.sum(1, keepdims=True)

# ---------- 靴 / 腿 ----------
def boot_sdf(sk, sd, s=1., curl=.02, shaft=.40, r=.056):
    A = sk.p('foot_' + sd); K = sk.p('shin_' + sd); B = sk.p('toe_' + sd); d = unit(V(B[0] - A[0], 0, B[2] - A[2])); x = np.cross([0, 1, 0], d); p = lambda f, y, l=0.: V(A[0], y, A[2]) + d * f * s + x * l
    def f(P):
        q = path(P, [p(-.045, .046 * s), p(.05, .044 * s), p(.125, .034 * s), p(.185, .034 * s + curl)], np.array([.040, .043, .040, .020]) * s, .02); q = smin(q, path(P, [p(-.02, .05), A + V(0, .02, 0), lerp(A, K, .45), lerp(A, K, shaft / .42)], [.042, .047, r, r * 1.06], .03), .03); q = smax(q, -P[:, 1] + .001, .006); return q
    return f
def leg_segs(sk, sd, r=(.085, .062, .05)):
    t, k, a, b = (sk.p(n + sd) for n in ('thigh_', 'shin_', 'foot_', 'toe_')); return [('hips', sk.p('hips') + V(0, .02, 0), V(0, t[1] + .0, 0), .11), ('thigh_' + sd, t, k, r[0]), ('shin_' + sd, k, a, r[1]), ('foot_' + sd, a, b, .045), ('toe_' + sd, b, b + V(0, 0, .08), .035)]
def arm_segs(sk, sd, r=(.06, .045)):
    c, u, f, w = (sk.p(n + sd) for n in ('clav_', 'uparm_', 'foarm_', 'wrist_')); return [('clav_' + sd, c, lerp(c, u, .8), .065), ('uparm_' + sd, u, f, r[0]), ('foarm_' + sd, f, w, r[1])]
def torso_segs(sk): h, s, c, n = (sk.p(x) for x in ('hips', 'spine', 'chest', 'neck')); return [('hips', h + V(0, -.05, 0), h + V(0, .04, 0), .125), ('spine', s, s + V(0, .1, 0), .12), ('chest', c, n - V(0, .06, 0), .13), ('neck', n, n + V(0, .06, 0), .05), ('head', n + V(0, .11, 0), n + V(0, .2, .02), .07)]
def body_w(sk, P, m=None, blend=.085, it=2):
    W = skin(sk, P, torso_segs(sk) + arm_segs(sk, 'l') + arm_segs(sk, 'r') + leg_segs(sk, 'l')[1:] + leg_segs(sk, 'r')[1:], blend); return smoothW(m, W, it) if m is not None and it else W

# ---------- 发 / 飘带 ----------
def strand(pts, w, th=.35, nu=5, nv=10, mat=0, dens=.9, taper=(.6, 1., .9, .55, .05), up=(0, 0, 1), closed=True, curl=0.):
    """发束：扁椭圆截面渐细"""
    x = np.linspace(0, 1, nv); C = catmull(np.asarray(pts, float), x); T = unit(np.gradient(C, axis=0)); up = np.asarray(up, float); S = unit(np.cross(T, up)); N = np.cross(S, T); r = w / 2 * interp(np.linspace(0, 1, len(taper)), taper, x); a = np.linspace(0, 2 * np.pi, nu * 2, endpoint=False); Q = C[:, None] + S[:, None] * (np.cos(a)[None, :, None] * r[:, None, None]) + N[:, None] * (np.sin(a)[None, :, None] * r[:, None, None] * th); Q = np.concatenate([np.broadcast_to(C[:1], (1, nu * 2, 3)), Q]); return grid(Q, mat, dens, True, True, 100)
def ribbon(pts, w, nv=12, mat=0, matin=None, up=(0, 0, 1), th=.004, taper=(1, 1), wave=0., dens=.9, cross=3, bow=.0):
    x = np.linspace(0, 1, nv); C = catmull(np.asarray(pts, float), x); T = unit(np.gradient(C, axis=0)); S = unit(np.cross(T, np.asarray(up, float))); N = np.cross(S, T); r = w / 2 * interp(np.linspace(0, 1, len(taper)), taper, x); y = np.linspace(-1, 1, cross); Q = C[:, None] + S[:, None] * (y[None, :, None] * r[:, None, None]) + N[:, None] * (bow * (1 - y ** 2)[None, :, None] + wave * np.sin(x * 9)[:, None, None]); return join(shell(Q, th, mat, matin, densin=.5))
def skirt(angs, top, hem, y0, y1, nv=12, pleat=(9, .02), flare=1.3, seed=0, notch=0., cut=None, cz=0., lean=0.):
    """环形裙面 Q[nv,nu]。angs 弧度(0=正面,+=左)；top/hem=(rx,rz)；y1 可为 f(ang)；pleat=(个数,下摆幅度)"""
    v = np.linspace(0, 1, nv); a = np.asarray(angs); rng = np.random.RandomState(seed); ph = rng.rand(4) * 6.28; Q = np.zeros((nv, len(a), 3))
    for i, t in enumerate(v):
        e = t ** flare; rx = lerp(top[0], hem[0], e); rz = lerp(top[1], hem[1], e); pl = pleat[1] * t ** 1.2 * (np.sin(a * pleat[0] + ph[0]) + .45 * np.sin(a * pleat[0] * 1.83 + ph[1] + t * 1.5) + .3 * np.sin(a * 3.1 + ph[2])); yb = y1(a) if callable(y1) else y1; y = lerp(y0, yb, t); Q[i] = np.stack([np.sin(a) * (rx + pl), y + 0 * a, np.cos(a) * (rz + pl) + cz + lean * t * t], 1)
    if cut is not None: Q[-3:, :, 1] += cut(a)[None] * np.array([.25, .6, 1.])[:, None]
    return Q
def bellsleeve(S, E, W, r0, r1, drop, a=.45, b=.62, nv=9, nu=18, seed=0, pleat=.007, fwd=0.):
    """阔袖：沿上臂->前臂的环，袖口向下垂。返回 Q[nv,nu,3], 环的下垂参数"""
    x = np.linspace(0, 1, nv); C = []; T = []
    for t in x:
        s = lerp(a, 1 + b, t); p = lerp(S, E, s) if s < 1 else lerp(E, W, s - 1); k = ss(.8, 1.2, s); C.append(p); T.append(unit(lerp(unit(E - S), unit(W - E), k)))
    ang = np.linspace(0, 2 * np.pi, nu, endpoint=False); Q = np.zeros((nv, nu, 3)); D = np.zeros((nv, nu))
    for i, t in enumerate(x):
        dn = V(0, -1, 0) - T[i] * -T[i][1]; dn = unit(dn); sd = np.cross(T[i], dn); r = lerp(r0, r1, t ** 1.4); c = np.cos(ang); s = np.sin(ang); dw = drop * t ** 1.7 * np.clip(c, 0, 1) ** 1.35; w = r * (1 - .35 * t * np.clip(c, 0, 1)); pl = pleat * t * np.sin(ang * 5 + i * .35 + seed); Q[i] = C[i] + dn * ((c * r + dw + pl)[:, None]) + sd * ((s * w + pl * s)[:, None]) + V(0, 0, 0) - unit(T[i]) * (dw * .10)[:, None]; D[i] = np.clip(dw / max(drop, 1e-6), 0, 1)
    return Q, D
