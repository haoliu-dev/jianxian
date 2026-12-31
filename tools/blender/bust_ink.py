"""关键对白半身像：水墨。脸用解析雕塑求交(没有网格，就没有折面)，须发衣纹一笔一笔画。纯 numpy，不进 Blender。
用法: /Applications/Blender.app/Contents/Resources/4.3/python/bin/python3.11 -B tools/blender/bust_ink.py <id...>  -> public/assets/portraits/key_<id>.webp (960x1200 透明底，朝画面右；渐隐由界面做)"""
import numpy as np, os, sys, subprocess, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, HERE + '/scroll']; sys.dont_write_bytecode = True
import ink as I; from fx.core import V, ell, cap, smin, smax, sphere, rot, ss
ROOT = os.path.abspath(HERE + '/../..'); W, H, K = 960, 1200, 1.5; w, h = int(W * K), int(H * K); I.w, I.h = w, h; I.Y, I.X = np.mgrid[0:h, 0:w].astype(np.float32); X, Y = I.X, I.Y; F32 = np.float32
fbm = lambda *a, **k: I.fbm(*a, **k); clip = np.clip; RS = np.random.RandomState
def crv(pts, n=40):
    """过点的光滑线(向心 Catmull-Rom)"""
    p = np.asarray(pts, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); m = len(p) - 3; t = np.linspace(0, m - 1e-6, n); i = t.astype(int); u = (t - i)[:, None]; a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)
# ---------------- 画布：d 墨量，warm/tint 本色，a 不透明 ----------------
class Paint:
    def __init__(s, seed=1): s.d = np.zeros((h, w), F32); s.a = np.zeros((h, w), F32); s.c = np.zeros((h, w, 3), F32); s.seed = seed; s.g1 = fbm(5, seed=seed + 3, o=3); s.g2 = fbm(110, seed=seed + 4, o=4); s.g3 = fbm(26, seed=seed + 5, o=3)
    def cover(s, m, k=1.): """盖上一层干净的纸""" ; s.a = np.maximum(s.a, m); q = 1 - m * k; s.d *= q; s.c *= q[..., None]
    def tint(s, m, absorb): s.c += m[..., None] * np.array(absorb, F32)
    def wash(s, m): s.d += m
MA, MB, MS = np.eye(2), np.zeros(2), [1.]; GS, GB, PRE = [1.], np.zeros(2), [None]   # 整幅的缩放与平移；PRE 是画前先改点的函数
def move(ang=0., about=(0, 0), to=None, sc=1.):
    """之后画的东西整体转一个角度(正=逆时针)、挪位、缩放"""
    a = np.radians(ang); MA[:] = np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]]) * sc; MB[:] = np.array(to if to is not None else about, float) - MA @ np.array(about, float); MS[0] = sc * GS[0]; MA[:] *= GS[0]; MB[:] = MB * GS[0] + GB
M_ = lambda p: (np.asarray(p, float) if PRE[0] is None else PRE[0](np.asarray(p, float))) @ MA.T + MB
def frame(k, src, dst):
    """整幅重新取景：k 倍，src 点落在 dst；是重画，不拉伸位图"""
    GS[0] = k; GB[:] = np.array(dst, float) - k * np.array(src, float); move()
def blob(cx, cy, rx, ry, ang=0.):
    """一团洇开的淡墨"""
    c = M_((cx, cy)) * K; q = np.linalg.inv(MA); x, y = (X - c[0]) / K, (Y - c[1]) / K; x, y = q[0, 0] * x + q[0, 1] * y, q[1, 0] * x + q[1, 1] * y; a = np.radians(ang); u, v = x * np.cos(a) + y * np.sin(a), -x * np.sin(a) + y * np.cos(a); return np.exp(-((u / rx) ** 2 + (v / ry) ** 2)).astype(F32)
def field(p, r, closed=False):
    """笔道局部场：返回 (窗口, 归一化离笔心距离, 沿笔 t, 左右侧 side)"""
    p = M_(p) * K; r = np.maximum(r * MS[0] * K, .25); m = r.max() + 3; x0, y0 = np.maximum((p.min(0) - m).astype(int), 0); x1, y1 = (p.max(0) + m).astype(int) + 2; x1, y1 = min(x1, w), min(y1, h)
    if x1 <= x0 or y1 <= y0: return None
    q = np.full((y1 - y0, x1 - x0), 9., F32); T = np.zeros_like(q); Sd = np.zeros_like(q); Rr = np.ones_like(q); n = len(p)
    for i in range(n - 1):
        a, b = p[i], p[i + 1]; mm = max(r[i], r[i + 1]) + 2; u0, v0 = max(int(min(a[0], b[0]) - mm), x0), max(int(min(a[1], b[1]) - mm), y0); u1, v1 = min(int(max(a[0], b[0]) + mm) + 2, x1), min(int(max(a[1], b[1]) + mm) + 2, y1)
        if u1 <= u0 or v1 <= v0: continue
        S = np.s_[v0 - y0:v1 - y0, u0 - x0:u1 - x0]; xx, yy = X[v0:v1, u0:u1] - a[0], Y[v0:v1, u0:u1] - a[1]; dx, dy = b - a; L2 = dx * dx + dy * dy + 1e-6; t = clip((xx * dx + yy * dy) / L2, 0, 1); ex, ey = xx - dx * t, yy - dy * t; rr = r[i] + (r[i + 1] - r[i]) * t; e = np.hypot(ex, ey) / rr; k = e < q[S]
        q[S] = np.where(k, e, q[S]); T[S] = np.where(k, (i + t) / (n - 1), T[S]); Sd[S] = np.where(k, np.sign(dx * ey - dy * ex) * e, Sd[S]); Rr[S] = np.where(k, rr, Rr[S])
    return np.s_[y0:y1, x0:x1], q, T, Sd, Rr
def stroke(P, pts, wd, ink=.9, dry=0., prof=(.3, 1., .8, .1), n=None, lift=0., soft=0., fade=(0., 0.), tint=None, seed=0, mask=None, mode='max'):
    """一笔。prof 沿笔的粗细；dry 飞白；fade 起收处虚掉的长度；lift>0 是提亮的留白笔"""
    p = np.asarray(pts, float); L = np.hypot(*np.diff(p, axis=0).T).sum(); n = n or int(clip(L / 9, 6, 60)); p = crv(p, n); t = np.linspace(0, 1, n); r = wd / 2 * np.interp(t, np.linspace(0, 1, len(prof)), prof); f = field(p, r)
    if f is None: return
    S, q, T, Sd, Rr = f; e = 1. / np.maximum(Rr, 1.) * (1 + soft * 6); c = 1 - ss(1 - e * .9 - soft * .75, 1 + e * .5, q)
    if dry: g = I.samp(P.g1, (T * L * K * .16 + seed * 37.) % (w - 2), (Sd * 34 + 300 + seed * 91) % (h - 2)); c = c * (1 - dry * ss(.50, .62, g * .75 + .32 * T))
    if fade[0]: c = c * ss(0, fade[0], T)
    if fade[1]: c = c * ss(1, 1 - fade[1], T)
    if mask is not None: c = c * mask[S]
    if lift: P.d[S] *= 1 - c * lift; P.c[S] *= (1 - c * lift)[..., None]
    elif mode == 'add': P.d[S] += c * ink
    else: P.d[S] = np.maximum(P.d[S], c * ink * (.86 + .3 * P.g2[S]))
    if not lift and ink > .5: P.a[S] = np.maximum(P.a[S], c)
    if tint is not None: P.c[S] += c[..., None] * np.array(tint, F32)
    return S, c
def poly(pts, n=240, closed=True, smooth=True, wob=1., soft=1.):
    """闭合形 -> 软边蒙版，边线带手抖"""
    p = M_(pts) * K; p = crv(np.vstack([p, p[:1]]), n) if smooth else p; xx, yy = X + (P_.g3 - .5) * 5 * wob, Y + (P_.g2 - .5) * 6 * wob; ins = np.zeros((h, w), bool); q = np.roll(p, -1, 0); y0, y1 = max(int(p[:, 1].min()) - 6, 0), min(int(p[:, 1].max()) + 6, h)
    s = np.s_[y0:y1]; xs, ys = xx[s], yy[s]; r = np.zeros(xs.shape, bool)
    for a, b in zip(p, q):
        if a[1] == b[1]: continue
        k = (a[1] > ys) != (b[1] > ys); r ^= k & (xs < (b[0] - a[0]) * (ys - a[1]) / (b[1] - a[1]) + a[0])
    ins[s] = r; return I.blur(ins.astype(F32), soft)
def fold(P, pts, wd=6, ink=.95, side=1, spread=46, wash=.30, mask=None, dry=.25, prof=(.55, 1., .7, .5, .12), seed=0, line=True):
    """衣纹：一道钉头鼠尾的线，再往一侧分染"""
    p = np.asarray(pts, float); f = field(crv(p, 40), np.full(40, float(spread)) * np.interp(np.linspace(0, 1, 40), [0, .3, .7, 1], [.55, 1, .9, .35]))
    if f is not None and wash: S, q, T, Sd, Rr = f; m = (Sd * side > 0) * ss(1, 0, q) ** 1.5 * ss(0, .12, T) * ss(1, .6, T) * (.75 + .5 * P.g2[S]) * wash; P.d[S] += m * (mask[S] if mask is not None else 1)
    if line: stroke(P, p, wd, ink, dry=dry, prof=prof, mask=mask, seed=seed)
def clump(P, guide, wd, n=22, ink=.8, base=.10, seed=0, prof=(.5, 1., .95, .7, .22), spread=1., tip=.25, dark=False, hw=1.7, cover=1., mask=None, fray=1., root=.10, sheen=.3):
    """一绺：盖一块底、一侧分染、里头顺势拉毛，末梢散开虚掉"""
    R = RS(seed); g = crv(guide, 34); t = np.linspace(0, 1, 34); r = wd / 2 * np.interp(t, np.linspace(0, 1, len(prof)), prof); L = np.hypot(*np.diff(g, axis=0).T).sum(); f = field(g, r)
    if f is None: return
    S, q, T, Sd, Rr = f; g_ = P.g1[S]; e = 1 - ss(.80, 1.02, q + (I.samp(P.g1, (Sd * 60 + 200 + seed * 53) % (w - 2), (T * L * .10 + seed * 31) % (h - 2)) - .5) * .55); c = e * (ss(1.02, 1 - tip * 1.6, T + .12 * (g_ - .5)) if tip else (T < .997).astype(F32)) * ss(0, root, T + min(.10, root * 1.5) * (g_ - .5)); c = c if mask is None else c * mask[S]; P.a[S] = np.maximum(P.a[S], c); k = 1 - c * cover; P.d[S] *= k; P.c[S] *= k[..., None]
    lum = (.55 + .75 * ss(-.5, .9, Sd)) if not dark else (1. - .50 * np.exp(-((Sd + .25) / .30) ** 2) * (.25 + .75 * np.exp(-((T - sheen) / .16) ** 2))); P.d[S] += c * base * lum * (.75 + .5 * P.g2[S]); tn = np.gradient(g, axis=0); nr = np.stack([-tn[:, 1], tn[:, 0]], 1) / (np.linalg.norm(tn, axis=1)[:, None] + 1e-6)
    for i in range(n):
        o = R.uniform(-.98, .98); a, b = sorted(R.uniform(0, 1, 2)); a *= .45; b = max(.62, b) if R.rand() < .7 else max(b, a + .3); k = slice(int(a * 33), int(b * 33) + 1); q_ = g[k] + nr[k] * (r[k] * (o * (1 + .10 * np.sin(t[k] * 5 + i))))[:, None]
        if b > .9: ex = tn[-1] / (np.linalg.norm(tn[-1]) + 1e-6); q_ = np.vstack([q_, q_[-1] + (ex * R.uniform(.02, .10) * L + nr[-1] * o * wd * .30) * fray])
        lf = R.rand() < (.38 if dark else .30); m_ = None
        stroke(P, q_, hw * R.uniform(.5, 1.5), ink * R.uniform(.55, 1.15) * (1 if not lf else 0), prof=(.3, 1, .9, .15), lift=(.34 if dark else .75) if lf else 0, fade=(.12, .30), n=max(6, len(q_) // 2), seed=i, mask=mask); 
        if not lf and b > .9: S2 = None
def outline(P, pts, wd, **k): stroke(P, pts, wd, **k)
# ---------------- 头：解析雕塑 ----------------
mir = lambda P: np.concatenate([np.abs(P[..., :1]), P[..., 1:]], -1)
def cut(d, e, k): return smax(d, -e, k)
def head(P, o, sock=1.):
    """单位：颅顶 +1，下巴 -1，脸朝 +z。o: 性别年龄参数"""
    g = o.get; Q = mir(P); jw, ch, ck, ho, br, no = g('jaw', 1.), g('chin', 0.), g('cheek', 1.), g('hollow', 1.), g('brow', 1.), g('nose', 1.)
    d = ell(Q, (0, .30, -.10), (.69, .71, .87)); d = smin(d, ell(Q, (0, -.22, .24), (.515, .72, .53)), .10); d = smin(d, cap(Q, (.47 * jw, -.46, .02), (.13 * jw, -.90 + ch, .53), .125, .115), .14); d = smin(d, ell(Q, (0, -.90 + ch, .60), (.155 * jw, .115, .125)), .09)
    d = smin(d, ell(Q, (.375, -.21, .47), (.17, .115, .16)), .10 / max(ck, .5)) if ck else d; d = smin(d, cap(Q, (.44, -.19, .42), (.645, -.08, .0), .060 * ck, .030), .15); d = cut(d, ell(Q, (.52, -.53, .47), (.15, .24, .20)), .15) if ho > .5 else d
    d = smin(d, ell(Q, (0, -.63, .57), (.25, .20, .205)), .09); d = smin(d, cap(Q, (.06, .150, .735), (.42, .165, .545), .070 * br, .050 * br), .07)   # 口轮、眉弓
    if sock: d = cut(d, ell(Q, (.265, -.015, .80), (.185, .125, .165 * sock)), .075)
    d = cut(d, ell(Q, (.66, .22, .36), (.10, .22, .22)), .12)   # 太阳穴
    n = cap(Q, (0, .13, .725), (0, -.33, .935 + .04 * no), .046, .062); n = smin(n, ell(Q, (0, -.385, .945 + .04 * no), (.080, .070, .082)), .05); n = smin(n, ell(Q, (.092, -.415, .845), (.052, .052, .095)), .055); n = smin(n, cap(Q, (0, -.05, .70), (.06, -.40, .73), .07, .12), .12); d = smin(d, n, .10)
    d = cut(d, ell(Q, (.050, -.463, .900), (.026, .020, .044)), .014); d = cut(d, cap(Q, (0, -.50, .84), (0, -.575, .81), .018), .03)   # 鼻孔、人中
    fo = g('fold', .5); d = cut(d, cap(Q, (.165, -.42, .80), (.275, -.70, .665), .012), .02 + .05 * fo) if fo else d
    d = smin(d, cap(Q, (0, -.622, .788), (.135, -.655, .705), .030, .010), .025); d = smin(d, cap(Q, (0, -.708, .772), (.115, -.688, .705), .037, .012), .03); d = cut(d, cap(Q, (0, -.664, .835), (.155, -.670, .715), .010), .016); d = cut(d, ell(Q, (0, -.79, .80), (.12, .035, .06)), .05)
    return d
def ear(P): Q = mir(P); q = Q - V(.600, -.13, -.12); R = rot('y', 30); q = q @ R; d = ell(q, (0, 0, 0), (.045, .225, .135)); d = smax(d, -ell(q, (.055, .025, .012), (.05, .150, .080)), .02); d = smin(d, ell(q, (.018, -.02, .045), (.018, .05, .02)), .02); return d
def neck(P): Q = mir(P); d = cap(Q, (0, -.55, -.26), (0, -1.85, -.38), .33, .37); d = smin(d, cap(Q, (.44, -.40, -.18), (.075, -1.55, .03), .055, .045), .15); return smin(d, ell(P, (0, -1.17, .035), (.075, .10, .06)), .12)
def Rm(yaw, pitch, roll): y, p, r = np.radians([yaw, pitch, roll]); A = np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]]); B = np.array([[1, 0, 0], [0, np.cos(p), -np.sin(p)], [0, np.sin(p), np.cos(p)]]); C = np.array([[np.cos(r), -np.sin(r), 0], [np.sin(r), np.cos(r), 0], [0, 0, 1]]); return C @ B @ A
class Head:
    """cx,cy 头心屏幕位置(960x1200)，S 每单位像素；parts: [(名, sdf)] 靠前者优先"""
    def __init__(s, o, parts, cx, cy, S, yaw=38, pitch=6, roll=0, box=(-1.45, 1.35, -1.9, 1.6), sub=2):
        import hashlib, inspect; key = hashlib.md5(repr((sorted(o.items()), cx, cy, S, yaw, pitch, roll, box, sub, [inspect.getsource(f) for _, f in parts], *[inspect.getsource(f) for f in (head, ear, neck, Rm)])).encode()).hexdigest()[:12]; cf = f'{ROOT}/.tmp/bust/c_{key}.npz'
        if os.path.exists(cf): z_ = np.load(cf, allow_pickle=True)['d'].item(); s.__dict__.update(z_); s.parts = parts; return
        s.R = Rm(yaw, pitch, roll); s.c = (cx, cy); s.S = S; s.o = o; s.parts = parts; x0, x1, y0, y1 = box; st = sub / K / S; gx, gy = np.arange(x0, x1, st), np.arange(y1, y0, -st); gx, gy = np.meshgrid(gx, gy); sh = gx.shape; O = np.stack([gx, gy, np.full(sh, 1.6)], -1).reshape(-1, 3) @ s.R; D = -s.R[2]; F = lambda p: np.min([f(p) for _, f in parts], 0)
        t = np.zeros(len(O)); al = np.arange(len(O)); hit = np.zeros(len(O), bool)
        for _ in range(110):
            e = F(O[al] + D * t[al, None]); t[al] += e * .82; k = np.abs(e) < 4e-4; hit[al[k]] = 1; al = al[~k & (t[al] < 3.6)]
            if not len(al): break
        p = O + D * t[:, None]; q = p[hit]; e = 1.2e-3; N = np.stack([F(q + e * V(*(np.arange(3) == i))) - F(q - e * V(*(np.arange(3) == i))) for i in range(3)], -1); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9; mid = np.argmin([f(q) for _, f in parts], 0); ao = sum(clip(F(q + N * k) / k, 0, 1) * v for k, v in ((.03, .2), (.08, .3), (.18, .3), (.34, .2)))
        put = lambda v, z: (lambda a: (a.__setitem__(hit, v), a.reshape(sh + v.shape[1:]))[1])(np.full((len(O),) + v.shape[1:], z, float)); s.L = {}; ox, oy = (cx + x0 * S) * K, (cy - y1 * S) * K; mx, my = (X - ox) / sub, (Y - oy) / sub; ok = (mx > 0) & (my > 0) & (mx < sh[1] - 1.01) & (my < sh[0] - 1.01); ys, xs = np.where(ok); s.win = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; mx, my = mx[s.win], my[s.win]; i, j = my.astype(int), mx.astype(int); fy, fx = my - i, mx - j
        def up(a):
            u, v = (fy, fx) if a.ndim == 2 else (fy[..., None], fx[..., None]); r = ((a[i, j] * (1 - v) + a[i, j + 1] * v) * (1 - u) + (a[i + 1, j] * (1 - v) + a[i + 1, j + 1] * v) * u).astype(F32); z = np.zeros((h, w) + a.shape[2:], F32); z[s.win] = r; return z
        s.N = up(put(N @ s.R.T, 0.)); s.ao = up(put(ao, 1.)); s.a = I.blur(up(put(np.ones(len(q)), 0.)), 1.); s.pz = put(q @ s.R[2], -9.); s.grid = (x0, y1, st, sh); s.m = {n: I.blur(up(put((mid == k).astype(float), 0.)), 1.) for k, (n, _) in enumerate(parts)}; s.pos = up(put(q, 0.)); os.makedirs(os.path.dirname(cf), exist_ok=True); np.savez_compressed(cf, d=np.array({k: v for k, v in s.__dict__.items() if k not in ('parts', 'L')}, dtype=object))
    def proj(s, p): q = np.asarray(p, float) @ s.R.T; return np.stack([s.c[0] + q[:, 0] * s.S, s.c[1] - q[:, 1] * s.S], 1), q[:, 2]
    def snap(s, pts, n=30):
        """脸面上的一条线：(x,y) 按头的正前方落到面上"""
        q = crv(pts, n); p = np.stack([q[:, 0], q[:, 1], np.full(n, 1.5)], 1); f = lambda a: np.minimum(head(a, s.o), 9)
        for _ in range(90): p[:, 2] -= np.maximum(f(p), 0) * .8
        return p
    def vis(s, p, eps=.05): xy, z = s.proj(p); x0, y1, st, sh = s.grid; q = p @ s.R.T; j = clip(((q[:, 0] - x0) / st).astype(int), 0, sh[1] - 1); i = clip(((y1 - q[:, 1]) / st).astype(int), 0, sh[0] - 1); return z > s.pz[i, j] - eps
    def line(s, P, pts, wd, ink=.9, snap=True, **k):
        p = s.snap(pts) if snap else np.asarray(pts, float); v = s.vis(p); xy = s.proj(p)[0]; i = 0
        while i < len(p):
            if not v[i]: i += 1; continue
            j = i
            while j < len(p) and v[j]: j += 1
            if j - i > 3: stroke(P, xy[i:j], wd, ink, **k)
            i = j + 1
    def skin(s, P, names, light=(.62, .52, .60), k=dict(ao=.95, sh=.42, rim=.40), base=.05, line=1.0, lw=1.5, seed=3, mask=None):
        """结构染：凹处、背光面、转折边，三层淡墨叠出来；边线粗细随手"""
        m = np.clip(sum(s.m[n] for n in names), 0, 1); m = m if mask is None else m * mask; L = V(*light); L = L / np.linalg.norm(L); nl = (s.N * L).sum(-1); g = (fbm(60, seed=seed) - .5); c = 1 - s.ao
        d = base + k['ao'] * ss(.06, .75, c + .05 * g) + k['sh'] * (ss(.42, .20, nl + .16 * g) * .5 + ss(.05, -.30, nl + .16 * g) * .5) + k['rim'] * ss(.52, .10, s.N[..., 2] + .12 * g) ** 1.3; q = I.kuwahara(d.astype(F32), 4); d = q * .6 + d * .4; d = d * (.85 + .35 * P.g2) + (P.g1 - .5) * .035; P.cover(m); P.d += d * m; s.edge(P, m, line, lw, seed)
    def edge(s, P, m, line, lw, seed=3):
        e = np.zeros((h, w), F32); z = s.pos @ s.R[2].astype(F32); z = np.where(s.a > .5, z, -9)
        for a in (0, 1): df = np.abs(np.roll(z, -2, a) - z); e = np.maximum(e, (df > .055).astype(F32))
        e = e * (I.blur(m, 2.) > .12); p = ss(.35, .72, fbm(75, seed=seed + 11)); fat = clip(I.blur(e, lw * 2.0) * 1.8, 0, 1); thin = clip(I.blur(e, lw) * 1.3, 0, 1); d = thin * (1 - p) + fat * p; P.d = np.maximum(P.d, d * line * (.55 + .6 * P.g2)); P.a = np.maximum(P.a, ss(.2, .7, d))
def vol(P, m, R_, k=.55, light=(.62, -.55), amb=.04, soft=3.):
    """衣服的体积：几道圆褶堆成起伏，背光面落淡墨。R_: [(点列, 半径, 高低)]"""
    H_ = np.zeros((h, w), F32)
    for pts, r, a in R_:
        f = field(crv(pts, 40), r * np.interp(np.linspace(0, 1, 40), [0, .2, .8, 1], [.55, 1, .9, .45]))
        if f is None: continue
        S, q, T, Sd, Rr = f; H_[S] += a * r * K * MS[0] * clip(1 - q * q, 0, 1) ** 2 * ss(0, .12, T) * ss(1, .85, T)
    H_ = I.blur(H_, soft); gy, gx = np.gradient(H_); sh = gx * light[0] + gy * light[1]; P.d += m * (amb + k * clip(sh, 0, 1.2) + (P.g3 - .5) * .05); P.d *= 1 - m * .6 * clip(-sh - .1, 0, 1)
def zoom(P, k, src, dst):
    """整幅放大 k 倍，src 点落到 dst"""
    x, y = (X / K - dst[0]) / k + src[0], (Y / K - dst[1]) / k + src[1]; P.d, P.a, P.c = (I.samp(v, x * K, y * K).astype(F32) for v in (P.d, P.a, P.c))
def finish(P, id, lim=200_000, rim=5., rk=.93, pad=6):
    """纸、墨、本色合成；外缘留一圈不匀的纸白，压在暗底上不糊"""
    for x in (P.d, P.c, P.a): x[-pad:] = x[-pad - 1:-pad]
    a = clip(P.a, 0, 1); d = clip(P.d, 0, 1.7); gr = fbm(2.4, seed=71, o=2); cl = fbm(420, seed=72, o=3); d = d * (.90 + .2 * gr); halo = I.ss(.10, .42, I.blur(a, rim * K * .8) * (.75 + .5 * P.g3)); halo = halo if getattr(P, 'sheer', None) is None else halo * (1 - I.blur(P.sheer, 3.)); A = np.maximum(a, halo * rk)
    paper = np.stack([.955 - .03 * cl, .935 - .04 * cl, .885 - .05 * cl], -1) * (1 - .03 * (gr - .5))[..., None]; im = paper * np.exp(-d[..., None] * np.array([2.05, 1.95, 1.78], F32)) * np.exp(-P.c); r = np.concatenate([im * A[..., None], A[..., None]], -1).astype(F32)
    r = r[:h // 3 * 3, :w // 3 * 3]; o = []
    for ax in (0, 1): r = np.moveaxis(r, ax, 0); g = [r[i::3] for i in range(3)]; b = np.empty((len(g[0]) * 2,) + r.shape[1:], F32); b[0::2] = (g[0] * 2 + g[1]) / 3; b[1::2] = (g[1] + g[2] * 2) / 3; r = np.moveaxis(b, 0, ax)
    r[..., :3] /= np.maximum(r[..., 3:], 1e-3); f = (clip(r, 0, 1) * 255 + .5).astype(np.uint8); os.makedirs(f'{ROOT}/.tmp/bust', exist_ok=True); p = f'{ROOT}/.tmp/bust/key_{id}.png'; I.png(p, f); out = os.environ.get('OUT', f'{ROOT}/.tmp/bust') + f'/key_{id}.webp'
    for q in range(88, 40, -6):
        subprocess.run(['cwebp', '-quiet', '-m', '6', '-sharp_yuv', '-alpha_q', '90', '-q', str(q), p, '-o', out], check=True)
        if os.path.getsize(out) <= lim: break
    print('[半身]', id, f'q{q}', os.path.getsize(out) // 1024, 'KB', flush=True)

# ---------------- 通用部件 ----------------
SKULL = (V(0, .30, -.10), V(.69, .71, .87))
def onskull(p, off=.07): c, r = SKULL; q = (np.asarray(p, float) - c); k = np.linalg.norm(q / (r + off), axis=-1, keepdims=True); return c + q / k
def haircap(o, a=.02, b=1.1, off=.055, c=0.): return lambda p: smax(ell(p, SKULL[0], SKULL[1] + off), -(p[..., 1] - a - b * p[..., 2] - c * np.abs(p[..., 0])) * .62, .03)
def band(o, dark):
    """衣领一类的带子：两条边线夹一块平涂"""
def strip(P, pts, wd, tone=0., line=.95, lw=4.5, prof=(1, 1), seed=0, tint=None, mask=None, shade=.25, cover=1.):
    g = crv(pts, 60); t = np.linspace(0, 1, 60); r = wd / 2 * np.interp(t, np.linspace(0, 1, len(prof)), prof); S, q, T, Sd, Rr = field(g, r); m = 1 - ss(1 - 1.5 / np.maximum(Rr, 1), 1 + .5 / np.maximum(Rr, 1), q); m = m * (T < .9985) * (T > .0015); m = m if mask is None else m * mask[S]; P.a[S] = np.maximum(P.a[S], m); P.d[S] *= 1 - m * cover; P.c[S] *= (1 - m * cover)[..., None]; P.d[S] += m * (tone * (.75 + .5 * P.g2[S]) + shade * ss(.2, 1, Sd) * (.6 + .8 * P.g3[S]))
    if tint is not None: P.c[S] += m[..., None] * np.array(tint, F32)
    tn = np.gradient(g, axis=0); nr = np.stack([-tn[:, 1], tn[:, 0]], 1) / np.linalg.norm(tn, axis=1)[:, None]
    for sd in (-1, 1): stroke(P, g + nr * (r * sd)[:, None], lw, line, dry=.35, prof=(.6, 1, .7, 1, .5), seed=seed + sd, mask=mask)
def combed(P, Hd, starts, end, n, ink, seed=0, hw=1.8, lift=.3, off=.06, wob=.03, fs=.07):
    """顺着头皮往后梳进发髻的发丝"""
    R = RS(seed); t = np.linspace(0, 1, 16)[:, None]; st = crv(starts, 200); e = np.asarray(end, float)
    for i in range(n):
        a = st[R.randint(200)] + R.normal(0, .02, 3); u0 = R.uniform(0, .45) * (R.rand() < .45); q = a * (1 - t) + (e + R.normal(0, .05, 3)) * t; q = onskull(q + np.sin(t * 3.1) * R.normal(0, wob, 3), off)[int(u0 * 15):]; v = Hd.vis(q, .10); xy = Hd.proj(q)[0]; xy = xy[v] if v.any() else xy[:0]
        if len(xy) < 5: continue
        lf = R.rand() < lift; stroke(P, xy, hw * R.uniform(.5, 1.6), ink * R.uniform(.5, 1.1), prof=(.25, 1, 1, .4), lift=.7 if lf else 0, fade=(fs, .12), n=14, seed=i)

def hairline(f, x=(-1.62, 1.62), n=60):
    """帽缘上的点：每个方位角上，头皮与发际面相交处"""
    o = []
    for a in np.linspace(*x, n):
        t = np.linspace(-1.2, 1.45, 300); q = np.stack([np.sin(a) * np.cos(t), np.sin(t), np.cos(a) * np.cos(t)], 1); q = onskull(SKULL[0] + q, .02); k = np.where(f(q) < 0)[0]; o.append(q[k[0]] if len(k) else q[0])
    return np.array(o)
def five(P, m, k=.8, seed=0):
    """衣上的淡墨并成几块有水痕的笔触，不是喷枪"""
    d = I.kuwahara(P.d, 7) + (P.g3 - .5) * .10 + (P.g2 - .5) * .14; wet = .012 + .07 * ss(.35, .75, fbm(130, seed=seed + 25)); q = 0
    for t in (.24, .42, .62, .84): q = q + ss(t - wet, t + wet, d) * .2
    q = q + .14; ed = clip(np.abs(I.blur(q, 3.) - q) * 1.6, 0, .14); st = ss(.52, .70, fbm(7, 120, seed + 31, 3)) * .08 * ss(.2, .6, P.g3); P.d = P.d * (1 - m * k) + (q + ed - st * ss(.3, .7, q)) * m * k
