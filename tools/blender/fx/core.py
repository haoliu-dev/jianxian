"""数学 / 噪声 / SDF / 网格容器。坐标系即 glTF：Y 上，+Z 正面，角色左侧 = +X。"""
import numpy as np
F = np.float32
def V(*a): return np.array(a, float)
def unit(v, ax=-1):
    v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=ax, keepdims=True), 1e-9)
def ss(a, b, x):
    t = np.clip((np.asarray(x) - a) / (b - a + 1e-12), 0, 1); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
def mix(a, b, t):
    """颜色混合 a,b:(3,)|(n,3) t:(n,)"""
    t = np.asarray(t)[..., None]; return np.asarray(a) * (1 - t) + np.asarray(b) * t
def hexc(s):
    s = s.lstrip('#'); return np.array([int(s[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def interp(xs, ys, x):
    """平滑(单调三次)曲线插值，ys 可为多维"""
    xs = np.asarray(xs, float); ys = np.asarray(ys, float); one = ys.ndim == 1
    if one: ys = ys[:, None]
    x = np.asarray(x, float); h = np.diff(xs)[:, None]; d = np.diff(ys, axis=0) / h
    m = np.zeros_like(ys); m[0] = d[0]; m[-1] = d[-1]
    if len(xs) > 2:
        w1 = 2 * h[1:] + h[:-1]; w2 = h[1:] + 2 * h[:-1]; s = d[:-1] * d[1:] > 0
        with np.errstate(all='ignore'): m[1:-1] = np.where(s, (w1 + w2) / (w1 / d[:-1] + w2 / d[1:]), 0)
    i = np.clip(np.searchsorted(xs, x, 'right') - 1, 0, len(xs) - 2); H = h[i]; t = np.clip((x[..., None] - xs[i][..., None]) / H, 0, 1)
    t2 = t * t; t3 = t2 * t
    r = (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * H * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * H * m[i + 1]
    return r[..., 0] if one else r

# ---------- 噪声 ----------
def _hash(ix, iy, iz, seed):
    h = (ix.astype(np.uint32) * np.uint32(374761393)) ^ (iy.astype(np.uint32) * np.uint32(668265263)) ^ (iz.astype(np.uint32) * np.uint32(2147483647)) ^ np.uint32((seed * 1274126177) & 0xffffffff)
    h = (h ^ (h >> np.uint32(13))) * np.uint32(1274126177); h ^= h >> np.uint32(16)
    h = h * np.uint32(2654435761); return h ^ (h >> np.uint32(15))
_G = unit(np.array([[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1],[1,1,1],[-1,-1,1],[1,-1,-1],[-1,1,-1]], float)).astype(F)
def noise(P, f=1.0, seed=0, period=None):
    """梯度噪声 ~[-1,1]；period(int*3) 可平铺"""
    P = np.asarray(P, F) * F(f) if np.isscalar(f) else np.asarray(P, F) * np.asarray(f, F)
    I = np.floor(P).astype(np.int64); f0 = (P - I).astype(F); w = f0 * f0 * f0 * (f0 * (f0 * 6 - 15) + 10); r = 0
    for c in range(8):
        o = ((c >> 0) & 1, (c >> 1) & 1, (c >> 2) & 1); J = I + np.array(o)
        if period is not None: J = J % np.array(period)
        g = _G[_hash(J[..., 0], J[..., 1], J[..., 2], seed) & np.uint32(15)]
        d = f0 - np.array(o, F); q = (g * d).sum(-1)
        ww = 1
        for k in range(3): ww = ww * (w[..., k] if o[k] else 1 - w[..., k])
        r = r + ww * q
    return r * F(1.55)
def fbm(P, f=1.0, o=4, seed=0, gain=.5, lac=2.0, ridge=False, period=None):
    a = 1.0; s = 0; t = 0
    for i in range(o):
        n = noise(P, np.asarray(f, float) * lac ** i if not np.isscalar(f) else f * lac ** i, seed + i * 17, None if period is None else tuple(int(p * lac ** i) for p in period))
        if ridge: n = 1 - 2 * np.abs(n)
        s = s + a * n; t += a; a *= gain
    return s / t
def worley(P, f=1.0, seed=0, period=None, jitter=.9):
    """返回 F1, F2, cell随机值"""
    P = np.asarray(P, F) * np.asarray(f, F); I = np.floor(P).astype(np.int64); fr = P - I
    d1 = np.full(P.shape[:-1], 9., F); d2 = d1.copy(); cid = np.zeros(P.shape[:-1], F)
    for i in range(-1, 2):
        for j in range(-1, 2):
            for k in range(-1, 2):
                o = np.array([i, j, k]); J = I + o
                if period is not None: J = J % np.array(period)
                h = _hash(J[..., 0], J[..., 1], J[..., 2], seed)
                r = np.stack([(h & np.uint32(1023)) / 1023., ((h >> np.uint32(10)) & np.uint32(1023)) / 1023., ((h >> np.uint32(20)) & np.uint32(1023)) / 1023.], -1).astype(F)
                d = np.linalg.norm(o + .5 + (r - .5) * jitter - fr, axis=-1); c = d < d1
                d2 = np.where(c, d1, np.minimum(d2, d)); cid = np.where(c, (h >> np.uint32(7) & np.uint32(4095)) / 4095., cid); d1 = np.where(c, d, d1)
    return d1, d2, cid

# ---------- SDF ----------
def smin(a, b, k=.03):
    if k <= 0: return np.minimum(a, b)
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k=.03): return -smin(-a, -b, k)
def sU(k, *ds):
    r = ds[0]
    for d in ds[1:]: r = smin(r, d, k)
    return r
def sphere(P, c, r): return np.linalg.norm(P - c, axis=-1) - r
def ell(P, c, r, R=None):
    q = P - np.asarray(c, float)
    if R is not None: q = q @ np.asarray(R)          # R 列 = 局部轴
    r = np.asarray(r, float); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
    return np.where(k0 < 1e-6, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
def cap(P, a, b, ra, rb=None):
    rb = ra if rb is None else rb; a = np.asarray(a, float); b = np.asarray(b, float); d = b - a
    t = np.clip(((P - a) @ d) / (d @ d + 1e-12), 0, 1); return np.linalg.norm(P - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)
def path(P, pts, rs, k=.02):
    r = None
    for i in range(len(pts) - 1):
        d = cap(P, pts[i], pts[i + 1], rs[i], rs[i + 1]); r = d if r is None else smin(r, d, k)
    return r
def box(P, c, h, r=0., R=None):
    q = P - np.asarray(c, float)
    if R is not None: q = q @ np.asarray(R)
    q = np.abs(q) - np.asarray(h, float) + r; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def torus(P, c, R0, r0, ax=1):
    q = P - np.asarray(c, float); o = [i for i in range(3) if i != ax]
    return np.hypot(np.hypot(q[..., o[0]], q[..., o[1]]) - R0, q[..., ax]) - r0
def mirX(P):
    Q = np.array(P, float); Q[..., 0] = np.abs(Q[..., 0]); return Q
def sgrad(f, P, e=1e-3):
    g = np.zeros((len(P), 3))
    for i in range(3):
        d = np.zeros(3); d[i] = e; g[:, i] = f(P + d) - f(P - d)
    return unit(g)
def rot(ax, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a)
    if isinstance(ax, str):
        return np.array({'x': [[1,0,0],[0,c,-s],[0,s,c]], 'y': [[c,0,s],[0,1,0],[-s,0,c]], 'z': [[c,-s,0],[s,c,0],[0,0,1]]}[ax], float)
    x, y, z = unit(ax); C = 1 - c
    return np.array([[c+x*x*C, x*y*C-z*s, x*z*C+y*s],[y*x*C+z*s, c+y*y*C, y*z*C-x*s],[z*x*C-y*s, z*y*C+x*s, c+z*z*C]])

# ---------- 网格 ----------
class M:
    """三角网格 + 每顶点属性。uv 以"米"为单位(各 chart 独立)，打包时统一缩放。"""
    def __init__(s, P, Fc, uv=None, u=None, v=None, mat=0, dens=1.0, crease=60, tag=None):
        n = len(P); s.P = np.asarray(P, float); s.F = np.asarray(Fc, int); s.uv = np.zeros((n, 2)) if uv is None else np.asarray(uv, float)
        s.u = np.zeros(n) if u is None else np.asarray(u, float); s.v = np.zeros(n) if v is None else np.asarray(v, float)
        s.mat = np.full(n, mat) if np.isscalar(mat) else np.asarray(mat); s.chart = np.zeros(n, int); s.dens = [dens]; s.W = None
        s.crease = np.full(len(s.F), float(crease)); s.sdf = None; s.tag = tag; s.share = None; s.x = {}
    def copy(s):
        import copy; return copy.deepcopy(s)
    def tf(s, R=None, t=None, sc=None):
        if sc is not None:
            s.P = s.P * sc
            if np.prod(np.broadcast_to(sc, 3)) < 0: s.F = s.F[:, ::-1]
        if R is not None: s.P = s.P @ np.asarray(R).T
        if t is not None: s.P = s.P + np.asarray(t)
        return s
    def mirror(s, share=True):
        """镜像到 -X；share=True 共用 UV chart"""
        m = s.copy(); m.P[:, 0] *= -1; m.F = m.F[:, ::-1]
        if share: m.share = s
        return m
    def warp(s, f): s.P = f(s.P); return s
    def setmat(s, m): s.mat = np.full(len(s.P), m); return s
    def weight(s, W): s.W = W; return s
    @property
    def ntri(s): return len(s.F)
def join(ms):
    """合并(保留各自 chart；共享 chart 的镜像件指向同一 chart)"""
    ms = [m for q in ms for m in (q if isinstance(q, (list, tuple)) else [q]) if m is not None]; o = M(np.concatenate([m.P for m in ms]), np.zeros((0, 3), int)); fs = []; k = 0; c = 0; ch = []; dens = []; where = {}
    for m in ms:
        fs.append(m.F + k); k += len(m.P)
        if m.share is not None and id(m.share) in where: ch.append(m.chart + where[id(m.share)])
        else: where[id(m)] = c; ch.append(m.chart + c); dens += m.dens; c += len(m.dens)
    for a in ('uv', 'u', 'v', 'mat'): setattr(o, a, np.concatenate([getattr(m, a) for m in ms]))
    o.F = np.concatenate(fs); o.chart = np.concatenate(ch); o.dens = dens; o.crease = np.concatenate([m.crease for m in ms])
    for key in set(k for m in ms for k in m.x): o.x[key] = np.concatenate([m.x.get(key, np.zeros(len(m.P))) for m in ms])
    if all(m.W is not None for m in ms): o.W = np.concatenate([m.W for m in ms])
    return o
def weld(P, q=1e5):
    k = np.round(P * q).astype(np.int64); _, inv = np.unique(k, axis=0, return_inverse=True); return inv.reshape(-1)
def vnormals(P, Fc, w=None):
    w = weld(P) if w is None else w; fn = np.cross(P[Fc[:, 1]] - P[Fc[:, 0]], P[Fc[:, 2]] - P[Fc[:, 0]]); N = np.zeros((w.max() + 1, 3))
    for i in range(3): np.add.at(N, w[Fc[:, i]], fn)
    return unit(N)[w]
def finalize(m):
    """按折角拆分法线，得到最终顶点流"""
    P, Fc = m.P, m.F; a = np.linalg.norm(np.cross(P[Fc[:, 1]] - P[Fc[:, 0]], P[Fc[:, 2]] - P[Fc[:, 0]]), axis=1); keep = a > 1e-10; Fc = Fc[keep]; cr = m.crease[keep]
    fn = np.cross(P[Fc[:, 1]] - P[Fc[:, 0]], P[Fc[:, 2]] - P[Fc[:, 0]]); fu = unit(fn); w = weld(P); nf = len(Fc)
    cv = w[Fc].reshape(-1); cf = np.repeat(np.arange(nf), 3); o = np.argsort(cv, kind='stable'); cnt = np.bincount(cv, minlength=w.max() + 1); st = np.concatenate([[0], np.cumsum(cnt)[:-1]]); mx = cnt.max()
    tab = np.full((len(cnt), mx), -1); pos = np.arange(len(cv)) - np.repeat(st, cnt); tab[cv[o], pos] = cf[o]
    N = np.zeros((nf * 3, 3)); cosc = np.cos(np.radians(cr))
    for j in range(mx):
        nb = tab[cv, j]; ok = nb >= 0; d = (fu[nb] * fu[cf]).sum(1); ok &= d >= np.minimum(cosc[cf], cosc[nb]) - 1e-6; N += fn[nb] * ok[:, None]
    N = unit(N); vi = Fc.reshape(-1); key = np.concatenate([vi[:, None], np.round(N * 200).astype(int)], 1); _, idx, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    o2 = M(P[vi[idx]], inv.reshape(-1, 3), m.uv[vi[idx]], m.u[vi[idx]], m.v[vi[idx]], m.mat[vi[idx]]); o2.N = N[idx]; o2.chart = m.chart[vi[idx]]; o2.dens = m.dens; o2.crease = cr
    for k, a in m.x.items(): o2.x[k] = a[vi[idx]]
    if m.W is not None: o2.W = m.W[vi[idx]]
    if 'cn' in o2.x: q = o2.x['cn'] > .5; o2.N[q] = unit(np.stack([o2.x['cx'], o2.x['cy'], o2.x['cz']], 1))[q]   # 自定义法线(叶片)
    return o2

def grid(Q, mat=0, dens=1.0, closed=False, flip=False, crease=70, tag=None, udim=None):
    """Q[nv,nu,3] -> 网格；closed 时 u 向首尾相接。UV 以平均弧长为单位。"""
    Q = np.asarray(Q, float)
    if closed: Q = np.concatenate([Q, Q[:, :1]], 1)
    nv, nu = Q.shape[:2]; du = np.linalg.norm(np.diff(Q, axis=1), axis=2); dv = np.linalg.norm(np.diff(Q, axis=0), axis=2)
    cu = np.concatenate([[0], np.cumsum(du.mean(0))]); cv = np.concatenate([[0], np.cumsum(dv.mean(1))]); W = cu[-1]; H = cv[-1]
    if udim: W = udim
    u = np.broadcast_to(cu / max(cu[-1], 1e-9), (nv, nu)); v = np.broadcast_to((cv / max(H, 1e-9))[:, None], (nv, nu))
    a = np.arange(nv * nu).reshape(nv, nu); q = np.stack([a[:-1, :-1], a[:-1, 1:], a[1:, 1:], a[1:, :-1]], -1).reshape(-1, 4)
    Pq = Q.reshape(-1, 3)[q]; d1 = np.linalg.norm(Pq[:, 0] - Pq[:, 2], axis=1); d2 = np.linalg.norm(Pq[:, 1] - Pq[:, 3], axis=1); s = d1 <= d2
    T = np.concatenate([np.where(s[:, None], q[:, [0, 1, 2]], q[:, [0, 1, 3]]), np.where(s[:, None], q[:, [0, 2, 3]], q[:, [1, 2, 3]])])
    if flip: T = T[:, ::-1]
    return M(Q.reshape(-1, 3), T, np.stack([u.ravel() * W, v.ravel() * H], 1), u.ravel(), v.ravel(), mat, dens, crease, tag)
def shell(Q, th=.006, mat=0, matin=None, closed=False, dens=1.0, densin=.45, flip=False, crease=70, edges='uv'):
    """有厚度布片：外面 + 内衬 + 卷边。Q[nv,nu,3]，外法线由 (du×dv) 决定(flip 反向)"""
    Q = np.asarray(Q, float); g = grid(Q, mat, dens, closed, flip, crease); N = vnormals(g.P, g.F).reshape(Q.shape[0], -1, 3)[:, :Q.shape[1]]
    I = Q - N * th; i = grid(I, mat if matin is None else matin, densin, closed, not flip, crease); out = [g, i]
    def rim(a, b, fl):
        r = grid(np.stack([a, (a + b) / 2 , b]), mat, .5, False, fl, 80); r.v[:] = 1.0; return r
    if 'v' in edges: out.append(rim(Q[-1] if not closed else np.concatenate([Q[-1], Q[-1][:1]]), I[-1] if not closed else np.concatenate([I[-1], I[-1][:1]]), flip))
    if 'u' in edges and not closed: out.append(rim(Q[:, 0], I[:, 0], flip)); out.append(rim(Q[:, -1], I[:, -1], not flip))
    return out
def tube(pts, rs, nu=8, mat=0, dens=1.0, capends=True, up=None, sub=1, ell2=None, crease=70, twist=0.):
    """沿折线放样圆管；rs 标量/数组；ell2: 第二半径比"""
    pts = np.asarray(pts, float); rs = np.broadcast_to(rs, len(pts)).astype(float)
    if sub > 1:
        x = np.linspace(0, 1, len(pts)); xx = np.linspace(0, 1, (len(pts) - 1) * sub + 1); pts = catmull(pts, xx); rs = interp(x, rs, xx)
    T = np.gradient(pts, axis=0); T = unit(T); n = np.cross(T[0], up if up is not None else ([0, 0, 1] if abs(T[0][2]) < .9 else [0, 1, 0])); n = unit(n); fr = []
    for i in range(len(pts)):
        n = unit(n - T[i] * (n @ T[i])); fr.append((n, np.cross(T[i], n)))
    a = np.linspace(0, 2 * np.pi, nu, endpoint=False); Q = np.zeros((len(pts), nu, 3)); e2 = np.ones(len(pts)) if ell2 is None else np.broadcast_to(ell2, len(pts)) if np.ndim(ell2) < 1 or len(np.atleast_1d(ell2)) == len(pts) else interp(np.linspace(0, 1, len(ell2)), ell2, np.linspace(0, 1, len(pts)))
    for i, (n, b) in enumerate(fr):
        aa = a + twist * i; Q[i] = pts[i] + rs[i] * (np.cos(aa)[:, None] * n + np.sin(aa)[:, None] * b * e2[i])
    if capends: Q = np.concatenate([np.broadcast_to(pts[0], (1, nu, 3)), Q, np.broadcast_to(pts[-1], (1, nu, 3))])
    return grid(Q, mat, dens, True, False, crease)
def catmull(pts, x):
    pts = np.asarray(pts, float); n = len(pts) - 1; X = np.clip(np.asarray(x, float) * n, 0, n - 1e-9); i = X.astype(int); t = (X - i)[:, None]; E = np.concatenate([[2 * pts[0] - pts[1]], pts, [2 * pts[-1] - pts[-2]]])
    a, b, c, d = E[i], E[i + 1], E[i + 2], E[i + 3]; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
def lathe(prof, nu=16, mat=0, dens=1.0, crease=40, wob=None):
    """旋成体 prof[(r,y)] 自下而上"""
    prof = np.asarray(prof, float); a = np.linspace(0, 2 * np.pi, nu, endpoint=False); r = prof[:, 0][:, None]; Q = np.stack([r * np.sin(a), np.broadcast_to(prof[:, 1][:, None], (len(prof), nu)), r * np.cos(a)], -1)
    return grid(Q, mat, dens, True, False, crease)
def bevelbox(c, h, b=.01, R=None, mat=0, dens=1.0, crease=35, seg=1):
    """倒角盒"""
    h = np.asarray(h, float); b = min(b, h.min() * .9); ms = []
    for ax in range(3):
        for s in (-1, 1):
            u, v = (ax + 1) % 3, (ax + 2) % 3; q = np.zeros((4, 4, 3)); us = [-h[u], -h[u] + b, h[u] - b, h[u]]; vs = [-h[v], -h[v] + b, h[v] - b, h[v]]
            for i in range(4):
                for j in range(4):
                    ei = i in (0, 3); ej = j in (0, 3); p = np.zeros(3); p[u] = us[i]; p[v] = vs[j]; p[ax] = s * h[ax]
                    if ei and ej: p[u] = np.sign(us[i]) * (h[u] - b * .42); p[v] = np.sign(vs[j]) * (h[v] - b * .42); p[ax] = s * (h[ax] - b * .42)
                    elif ei: p[u] = np.sign(us[i]) * (h[u] - b * .293); p[ax] = s * (h[ax] - b * .293)
                    elif ej: p[v] = np.sign(vs[j]) * (h[v] - b * .293); p[ax] = s * (h[ax] - b * .293)
                    q[j, i] = p
            ms.append(grid(q, mat, dens, False, s < 0, crease))
    m = join(ms)
    if R is not None: m.tf(R)
    return m.tf(t=c)
def nets(f, lo, hi, res, proj=2):
    """Surface Nets：SDF f(P)->d，体素边长 res(米)。返回 (P, quads)"""
    lo = np.asarray(lo, float); hi = np.asarray(hi, float); n = np.ceil((hi - lo) / res).astype(int) + 1; xs = [lo[i] + np.arange(n[i]) * res for i in range(3)]; D = np.empty(n, F)
    yz = np.stack(np.meshgrid(xs[1], xs[2], indexing='ij'), -1).reshape(-1, 2); step = max(1, int(300000 / len(yz)))
    for a in range(0, n[0], step):
        x = xs[0][a:a + step]; P = np.concatenate([np.repeat(x, len(yz))[:, None], np.tile(yz, (len(x), 1))], 1); D[a:a + step] = f(P).reshape(len(x), n[1], n[2])
    D[D == 0] = 1e-6; S = D < 0; c = np.zeros(n - 1, bool); allin = np.ones(n - 1, bool)
    for k in range(8):
        sl = tuple(slice(1, None) if (k >> i) & 1 else slice(None, -1) for i in range(3)); c |= S[sl]; allin &= S[sl]
    act = c & ~allin; idx = np.full(n - 1, -1); ids = np.argwhere(act); idx[act] = np.arange(len(ids)); acc = np.zeros((len(ids), 3)); cnt = np.zeros(len(ids))
    for ax in range(3):
        o = [i for i in range(3) if i != ax]
        for k in range(4):
            b = np.zeros(3, int); b[o[0]] = k & 1; b[o[1]] = k >> 1; e = b.copy(); e[ax] = 1; p = ids + b; q = ids + e; da = D[tuple(p.T)]; db = D[tuple(q.T)]; m = (da < 0) != (db < 0); t = da / np.where(m, da - db, 1); pt = p.astype(float); pt[:, ax] += t; acc[m] += pt[m]; cnt[m] += 1
    P = lo + acc / cnt[:, None] * res; fs = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3; sl0 = [slice(1, -1)] * 3; sl0[ax] = slice(None, -1); sl1 = [slice(1, -1)] * 3; sl1[ax] = slice(1, None); a = S[tuple(sl0)]; b = S[tuple(sl1)]; off = np.ones(3, int); off[ax] = 0
        for sgn, msk in ((0, a & ~b), (1, ~a & b)):
            e = np.argwhere(msk) + off; du = np.zeros(3, int); du[u] = 1; dv = np.zeros(3, int); dv[v] = 1
            q = [idx[tuple(x.T)] for x in (e - du - dv, e - dv, e, e - du)]; q = np.stack(q if not sgn else q[::-1], 1); fs.append(q)
    Q = np.concatenate(fs)
    for _ in range(proj):
        g = np.zeros_like(P); e = res * .5
        for i in range(3):
            d = np.zeros(3); d[i] = e; g[:, i] = (f(P + d) - f(P - d)) / (2 * e)
        d = f(P); P = P - np.clip(d / np.maximum((g * g).sum(1), .2), -res * .6, res * .6)[:, None] * g
    return P, Q
