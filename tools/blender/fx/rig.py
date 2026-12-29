"""骨架、平滑蒙皮、动作作者工具(稀疏关键帧+IK+重叠)、次级运动烘焙。"""
import numpy as np
from .core import *

class Skel:
    def __init__(s): s.names = []; s.par = []; s.pos = []; s.R = []; s.chains = []; s.caps = []
    def add(s, name, parent, pos, y=(0, 1, 0), z=(0, 0, 1)):
        Y = unit(y); X = np.cross(Y, z); X = unit(X) if np.linalg.norm(X) > 1e-3 else unit(np.cross(Y, [0, 1, 0.01])); Z = np.cross(X, Y)
        s.names.append(name); s.par.append(-1 if parent is None else s.i(parent)); s.pos.append(np.array(pos, float)); s.R.append(np.stack([X, Y, Z], 1)); return len(s.names) - 1
    def i(s, n): return s.names.index(n)
    def p(s, n): return s.pos[s.i(n)]
    def chain(s, name, parent, pts, stiff=.25, grav=1., drag=.06, rad=.02, group=None, coll=True, z=(0, 0, 1)):
        """次级运动骨链：pts 为 n+1 个点 -> n 根骨 name_0.."""
        pts = [np.array(p, float) for p in pts]; ids = []; par = parent
        for k in range(len(pts) - 1): ids.append(s.add(f'{name}_{k}', par, pts[k], pts[k + 1] - pts[k], z)); par = f'{name}_{k}'
        s.chains.append(dict(name=name, ids=ids, par=s.i(parent), pts=np.array(pts), stiff=np.broadcast_to(stiff, len(ids)).astype(float), grav=grav, drag=drag, rad=rad, group=group, coll=coll)); return ids
    @property
    def n(s): return len(s.names)
    def one(s, n, bone): W = np.zeros((n, s.n)); W[:, s.i(bone)] = 1; return W

def skin(sk, P, segs, blend=.07, power=1.5):
    """segs: (bone, a, b, r[, blendscale]) 胶囊；权重随 (d-dmin)/blend 平滑衰减"""
    D = np.stack([cap(P, a, b, r) for _, a, b, r in segs], 1); m = D.min(1, keepdims=True); w = np.clip(1 - (D - m) / blend, 0, 1) ** power; w /= w.sum(1, keepdims=True)
    W = np.zeros((len(P), sk.n))
    for k, sg in enumerate(segs): W[:, sk.i(sg[0])] += w[:, k]
    return W
def smoothW(m, W, it=2, a=.5):
    w = weld(m.P); n = w.max() + 1; e = np.concatenate([m.F[:, [0, 1]], m.F[:, [1, 2]], m.F[:, [2, 0]]]); e = np.unique(np.sort(w[e], 1), axis=0); U = np.zeros((n, W.shape[1])); U[w] = W; c = np.bincount(e.ravel(), minlength=n)[:, None]
    for _ in range(it):
        S = np.zeros_like(U); np.add.at(S, e[:, 0], U[e[:, 1]]); np.add.at(S, e[:, 1], U[e[:, 0]]); U = U * (1 - a) + a * S / np.maximum(c, 1)
    return U[w]
def cols(sk, P, chains, base, v, top=.12, u=None, closed=False, v0=None):
    """布料绑定到一组并排骨链。u:[0,len(chains)-1] 链坐标；v:[0,1] 沿链；top 以内混入 base 骨"""
    W = np.zeros((len(P), sk.n)); n = len(chains); i0 = np.floor(u).astype(int); f = u - i0
    for a, wa in ((i0, 1 - f), (i0 + 1, f)):
        a = a % n if closed else np.clip(a, 0, n - 1)
        for c in range(n):
            q = a == c
            if not q.any(): continue
            ids = chains[c]; m = len(ids); x = np.clip(v[q] * m, 0, m - 1e-6)
            # 每段骨影响其段内，段间在边界 ±.35 平滑
            for k in range(m):
                lo = ss(k - .4, k + .4, x) if k > 0 else 1.; hi = 1 - ss(k + .6, k + 1.4, x) if k < m - 1 else 1.; W[np.where(q)[0], ids[k]] += wa[q] * lo * hi
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    if top > 0:
        t = 1 - ss(0, top, v); W *= (1 - t)[:, None]; W[:, sk.i(base)] += t
    return W
def limit4(W):
    o = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, o, 1); w = np.where(w < .01, 0, w); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
    q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); o = np.where(q > 0, o, 0); return o.astype(np.uint8), q.astype(np.uint8)

# ---------- 旋转工具 ----------
def eul(p, y, r):
    """俯仰(+前倾) 偏航(+转向左/+X) 侧倾(+向右侧倒)，单位度；Y·X·Z 次序"""
    return rot('y', y) @ rot('x', p) @ rot('z', -r)
def m2q(R):
    R = np.asarray(R, float); t = np.trace(R, axis1=-2, axis2=-1); q = np.zeros(R.shape[:-2] + (4,))
    K = np.zeros(R.shape[:-2] + (4, 4)); m = lambda i, j: R[..., i, j]
    K[..., 0, 0] = m(0, 0) - m(1, 1) - m(2, 2); K[..., 1, 1] = m(1, 1) - m(0, 0) - m(2, 2); K[..., 2, 2] = m(2, 2) - m(0, 0) - m(1, 1); K[..., 3, 3] = t
    K[..., 0, 1] = K[..., 1, 0] = m(0, 1) + m(1, 0); K[..., 0, 2] = K[..., 2, 0] = m(0, 2) + m(2, 0); K[..., 1, 2] = K[..., 2, 1] = m(1, 2) + m(2, 1)
    K[..., 0, 3] = K[..., 3, 0] = m(2, 1) - m(1, 2); K[..., 1, 3] = K[..., 3, 1] = m(0, 2) - m(2, 0); K[..., 2, 3] = K[..., 3, 2] = m(1, 0) - m(0, 1)
    w, v = np.linalg.eigh(K / 3); return v[..., -1]
def q2m(q):
    x, y, z, w = np.moveaxis(np.asarray(q), -1, 0); return np.stack([np.stack([1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], -1), np.stack([2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], -1), np.stack([2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)], -1)], -2)
def qpow(R, t):
    """R 的 t 次幂(从单位阵插值)"""
    q = m2q(R); q = q if q[3] >= 0 else -q; a = 2 * np.arccos(np.clip(q[3], -1, 1))
    if a < 1e-6: return np.eye(3)
    return rot(q[:3] / np.sin(a / 2), np.degrees(a * t))
def swing(a, b):
    a = unit(a); b = unit(b); c = np.cross(a, b); s = np.linalg.norm(c); d = a @ b
    if s < 1e-7: return np.eye(3) if d > 0 else rot(unit(np.cross(a, [.3, .9, .2])), 180)
    return rot(c / s, np.degrees(np.arctan2(s, d)))
def frame(y, z):
    Y = unit(y); X = np.cross(Y, z); X = unit(X); return np.stack([X, Y, np.cross(X, Y)], 1)

DEF = dict(hp=(0, 0, 0), hr=(0, 0, 0), sp=(0, 0, 0), hd=(0, 0, 0), hdw=1., cr=(0, 0), cl=(0, 0),
    R=(-.30, -.36, .16), L=(.30, -.40, .12), Rs=1., Ls=1., B=(0, .5, 1), E=(0, -1, .5), Rw=1., Lt=(0, .3, 1), Lf=(.2, -1, .2), Lw=0., er=(-.55, -.45, -.6), el=(.55, -.45, -.6),
    gr=1., gl=.45, sf=0., fr=(-.13, 0, .06), fl=(.13, 0, .06), rr=(0, -14, 0), rl=(0, 14, 0), tr=0., tl=0., kr=0., kl=0., slip=1., jaw=0., ry=0., ax=(0, 0, 0), Rg=(0, 0, 0), Lg=(0, 0, 0), Rgw=0., Lgw=0.)
LAG = dict(hp=0, hr=0, sp=.018, hd=.05, cr=.02, cl=.02, R=.028, L=.045, B=.04, E=.04, Lt=.06, Lf=.06)

class Clip:
    """keys: [(t, {通道: 值})...] 稀疏；lag: 重叠滞后倍率；vel: t->世界速度(m/s, 供布料风阻)；proc(t,pose) 过程层"""
    def __init__(s, name, dur, keys, loop=False, ev=None, vel=None, lag=1., proc=None, speed=None, fps=None, base=None, wind=(0, 0, 0), step=0.):
        s.name = name; s.dur = dur; s.loop = loop; s.ev = ev or {}; s.vel = vel or (lambda t: V(0, 0, 0)); s.lag = lag; s.proc = proc; s.speed = speed; s.fps = fps or (30 if loop or dur > 1.6 else 60); s.wind = V(*wind); s.tr = {}; s.step = step
        full = dict(DEF); full.update(base or {}); ks = sorted(keys, key=lambda k: k[0])
        for c, d in full.items():
            pts = [(t, k[c]) for t, k in ks if c in k]
            if not pts: pts = [(0, d)]
            if pts[0][0] > 1e-6 and not loop: pts.insert(0, (0, d))
            x = np.array([p[0] for p in pts], float); y = np.array([np.atleast_1d(p[1]) for p in pts], float)
            if loop:
                if len(x) > 1 and x[-1] >= dur - 1e-6: x = x[:-1]; y = y[:-1]
                x = np.concatenate([x - dur, x, x + dur]); y = np.concatenate([y, y, y])
            s.tr[c] = (x, y)
    def pose(s, t):
        o = {}
        if s.step: k = np.floor(t / s.step + 1e-6); t = min(s.dur, s.step * (k + ss(0, .45, t / s.step - k)))   # 一顿一顿的傀儡节奏
        for c, (x, y) in s.tr.items():
            q = t - LAG.get(c, 0) * s.lag
            if not s.loop: q = min(max(q, 0), s.dur) if t < s.dur - 1e-6 else s.dur
            o[c] = y[0].copy() if len(x) == 1 else interp(x, y, np.array(min(max(q, x[0]), x[-1])))
        if s.proc: s.proc(t, o)
        return o

class Human:
    """人形求解器：姿势 -> 每骨 (D 世界增量旋转, 位置)"""
    def __init__(s, sk): s.sk = sk; s.warn = {}
    def ik(s, a, m, e, T, pole, D0up=None, minb=.03):
        """两段 IK。a,m,e 绑定位；返回关节位与帧"""
        A, tgt, pol = T; l1 = np.linalg.norm(m - a); l2 = np.linalg.norm(e - m); d = tgt - A; L = np.linalg.norm(d); over = L / (l1 + l2); mx = (l1 + l2) * (1 - minb * .12); mn = abs(l1 - l2) + .3 * min(l1, l2); Lc = np.clip(L, mn, mx); d = unit(d)
        ca = np.clip((l1 * l1 + Lc * Lc - l2 * l2) / (2 * l1 * Lc), -1, 1); pv = pol - d * (pol @ d); pv = unit(pv); K = A + d * l1 * ca + pv * l1 * np.sqrt(1 - ca * ca); Epos = A + d * Lc; return K, Epos, over
    def solve(s, o):
        sk = s.sk; n = sk.n; D = np.tile(np.eye(3), (n, 1, 1)); X = np.array(sk.pos); I = sk.i; B = lambda b: sk.pos[I(b)]
        def fk(b, d, pos=None): i = I(b); p = sk.par[i]; D[i] = d; X[i] = pos if pos is not None else X[p] + D[p] @ (sk.pos[i] - sk.pos[p])
        fk('root', np.eye(3), B('root')); Dh = eul(*o['hr']); fk('hips', Dh, B('hips') + o['hp']); sp = o['sp']; fk('spine', Dh @ eul(*(sp * .4)))
        fk('chest', D[I('spine')] @ eul(*(sp * .6))); Dc = D[I('chest')]; Hd = eul(*o['hd']); w = float(o['hdw']); 
        Dhd = Dc @ qpow(Dc.T @ Hd, w); fk('neck', Dc @ qpow(Dc.T @ Dhd, .45)); fk('head', Dhd)
        for sd, sg in (('r', -1), ('l', 1)):
            up = o['c' + sd]; fk('clav_' + sd, Dc @ rot('y', -sg * up[1]) @ rot('z', sg * up[0]) ); a, m, e = B('uparm_' + sd), B('foarm_' + sd), B('wrist_' + sd); A = X[I('chest')] * 0
            i = I('uparm_' + sd); A = X[sk.par[i]] + D[sk.par[i]] @ (a - B('clav_' + sd)); mid = X[I('chest')] + Dc @ (V(0, a[1], a[2]) - B('chest'))
            t = o['R' if sd == 'r' else 'L']; cs = float(o['Rs' if sd == 'r' else 'Ls']); Cr = qpow(Dc, cs); tgt = mid + Cr @ t; gw = float(o['Rgw' if sd == 'r' else 'Lgw']); tgt = lerp(tgt, o['Rg' if sd == 'r' else 'Lg'], gw); pole = Cr @ o['e' + sd]
            K, Ep, ov = s.ik(a, m, e, (A, tgt, pole), pole); s.warn['reach_' + sd] = max(s.warn.get('reach_' + sd, 0), ov)
            b1 = m - a; b2 = e - m; hb = unit(np.cross(b1, b2)); c1 = K - A; c2 = Ep - K; hp = np.cross(c1, c2); hp = unit(hp) if np.linalg.norm(hp) > 1e-5 else unit(np.cross(c1, pole)) * 1
            D1 = frame(c1, np.cross(hp, c1)) @ frame(b1, np.cross(hb, b1)).T; D2 = frame(c2, np.cross(hp, c2)) @ frame(b2, np.cross(hb, b2)).T
            Dcl = D[sk.par[i]]; sw = swing(Dcl @ b1, c1) @ Dcl; tw = sw.T @ D1; D1 = sw @ qpow(tw, .5); fk('uparm_' + sd, D1, A); X[I('foarm_' + sd)] = K; W = np.zeros(3)
            # 手：T=拇指侧/刃向 F=指向
            Tb, Fb = s.handbind[sd]; Bb = frame(Tb, Fb); free = D2; hw = float(o['Rw' if sd == 'r' else 'Lw'])
            if sd == 'r': bd, ed = Cr @ o['B'], Cr @ o['E']
            else: bd, ed = Cr @ o['Lt'], Cr @ o['Lf']
            G = frame(bd, ed); ax = G[:, 0]; H = G.copy()
            # 握柄滑动：手在握平面内最多转 38° 去迎合前臂
            fd = unit(c2); pr = fd - ax * (fd @ ax)
            if np.linalg.norm(pr) > .2 and sd == 'r':
                ang = np.degrees(np.arctan2(np.cross(G[:, 2], pr) @ ax, G[:, 2] @ pr)); ang = np.sign(ang) * min(38, max(0, abs(ang) - 12)) * float(o['slip']); H = rot(ax, ang) @ G
            Dw = H @ Bb.T; Dw = free @ qpow(free.T @ Dw, hw); rel = free.T @ Dw; q = m2q(rel); q = q if q[3] >= 0 else -q; bax = unit(b2); tws = 2 * np.degrees(np.arctan2(q[:3] @ bax, q[3])); tws = (tws + 180) % 360 - 180
            bn = np.degrees(np.arccos(np.clip(unit(c2) @ (Dw @ Fb), -1, 1))); Dw = rot(np.cross(Dw @ Fb, unit(c2)), (bn - 72) * .9 * hw) @ Dw if bn > 72 else Dw   # 手腕弯折上限
            D2f = free @ rot(bax, np.clip(tws * .55, -75, 75)); fk('foarm_' + sd, D2f, K); fk('wrist_' + sd, Dw, Ep); bend = np.degrees(np.arccos(np.clip(unit(c2) @ (Dw @ Fb), -1, 1))); s.warn['wrist_' + sd] = max(s.warn.get('wrist_' + sd, 0), bend * hw)
            if 'hand_' + sd in sk.names:
                hi = I('hand_' + sd); fk('hand_' + sd, (Dw @ qpow(Dw.T @ (G @ Bb.T), hw)) if sd == 'r' else Dw)
            g = float(o['g' + sd]); f2 = float(o['sf']) if sd == 'l' else 0.; palm = -np.cross(Tb, Fb) * sg * -1
            for fg, ex in (('fa', f2), ('fb', 0.)):
                if f'{fg}0_{sd}' in sk.names:
                    hax = unit(np.cross(Fb, s.palm[sd])); c = g * (1 - ex); fk(f'{fg}0_{sd}', Dw @ rot(hax, -8 + 88 * c)); fk(f'{fg}1_{sd}', Dw @ rot(hax, -8 + 88 * c + 4 + 92 * c))
            if 'thumb_' + sd in sk.names: fk('thumb_' + sd, Dw @ rot(unit(Fb), sg * (g * 45)))
        for sd, sg in (('r', -1), ('l', 1)):
            a, m, e = B('thigh_' + sd), B('shin_' + sd), B('foot_' + sd); tb = B('toe_' + sd); f = o['f' + sd]; r = o['r' + sd]; Df = eul(*r); byaw = np.degrees(np.arctan2(tb[0] - e[0], tb[2] - e[2])); Df = eul(r[0], r[1] - byaw, r[2])
            ball = V(f[0], f[1] + tb[1], f[2] + s.balloff); ank = ball + Df @ (e - tb); A = X[I('hips')] + Dh @ (a - B('hips'))
            ky = rot('y', r[1]) @ V(0, 0, 1); hy = Dh @ V(0, 0, 1); hy[1] = 0; pole = unit(ky * .55 + unit(hy) * .45) + V(sg * (.12 + float(o['k' + sd])), .12, 0)
            K, Ep, ov = s.ik(a, m, e, (A, ank, pole), pole, minb=.1); s.warn['leg_' + sd] = max(s.warn.get('leg_' + sd, 0), ov)
            b1 = m - a; b2 = e - m; hb = unit(V(1, 0, 0) - unit(b1) * unit(b1)[0]); c1 = K - A; c2 = Ep - K; hp = -np.cross(c1, c2); hp = np.cross(pole, c1) * -1 if np.linalg.norm(hp) < 1e-5 else hp; hp = unit(hp); hp = hp if hp @ np.cross(V(0, 1, 0), pole) > 0 else -hp
            fr = lambda c: frame(c, np.cross(hp, c)); fb = lambda b: frame(b, np.cross(hb, b)); D1 = fr(c1) @ fb(b1).T; D2 = fr(c2) @ fb(b2).T
            fk('thigh_' + sd, D1, A); fk('shin_' + sd, D2, K); fk('foot_' + sd, Df, Ep); fk('toe_' + sd, Df @ rot(unit(np.cross([0, 1, 0], tb - e)), -float(o['t' + sd]) - min(max(r[0], 0), 60) * (1 - ss(.0, .10, f[1]))))
        for b in ('jaw',):
            if b in sk.names: fk(b, D[I('head')] @ rot('x', float(o['jaw'])))
        if abs(float(o['ry'])) > 1e-6 or np.abs(o['ax']).max() > 1e-6:        # 整体旋转(绕脚底竖轴) + 绕髋翻转
            Ra = rot('y', float(o['ry'])); c = X[I('hips')].copy(); Rb = eul(*o['ax'])
            for b in s.core:
                if b in sk.names and b != 'root': i = I(b); D[i] = Ra @ Rb @ D[i]; X[i] = Ra @ (c + Rb @ (X[i] - c))
        done = set(I(b) for b in s.core if b in sk.names)
        if getattr(s, 'extra', None): done |= set(s.extra(o, D, X))      # 附加骨(环绕符纸等)：返回已求解骨索引
        for i in range(n):
            if i not in done and i not in s.auxids: p = sk.par[i]; D[i] = D[p]; X[i] = X[p] + D[p] @ (sk.pos[i] - sk.pos[p])
        return D, X
    core = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'jaw'] + [f'{b}_{s}' for s in 'lr' for b in ('clav', 'uparm', 'foarm', 'wrist', 'hand', 'thigh', 'shin', 'foot', 'toe', 'fa0', 'fa1', 'fb0', 'fb1', 'thumb')]

    def bake(s, clip, sub=6):
        """逐帧求解 + 骨链物理。返回 times, 局部旋转q[f,b,4], 局部位移[f,b,3]"""
        sk = s.sk; s.warn = {}; s.auxids = set(i for c in sk.chains for i in c['ids']); nf = max(2, int(round(clip.dur * clip.fps)) + 1); ts = np.linspace(0, clip.dur, nf); S = [s.solve(clip.pose(t)) for t in ts]
        Ds = np.array([a for a, _ in S]); Xs = np.array([b for _, b in S]); s.lint(clip, ts, Xs, Ds)
        if sk.chains: s.sim(clip, ts, Ds, Xs, sub)
        G = np.einsum('fbij,bjk->fbik', Ds, np.array(sk.R)); Lr = G.copy(); Lt = Xs.copy()
        for i, p in enumerate(sk.par):
            if p >= 0: Lr[:, i] = np.einsum('fji,fjk->fik', G[:, p], G[:, i]); Lt[:, i] = np.einsum('fji,fj->fi', G[:, p], Xs[:, i] - Xs[:, p])
        q = m2q(Lr)
        for f in range(1, nf): fl = (q[f] * q[f - 1]).sum(-1) < 0; q[f][fl] *= -1
        return ts, q, Lt
    def lint(s, clip, ts, Xs, Ds):
        w = {k: round(float(v), 2) for k, v in s.warn.items() if (k[:5] == 'wrist' and v > 75) or (k[:5] != 'wrist' and v > 1.03)}
        if w: print(f'  [lint] {clip.name}:', w)
        if clip.speed:                                    # 着地脚应以 -speed 匀速后移
            for sd in 'lr':
                b = Xs[:, s.sk.i('toe_' + sd)]; g = b[:, 1] < s.sk.p('toe_' + sd)[1] + .012; v = np.gradient(b[:, 2], ts); q = g & np.roll(g, 1) & np.roll(g, -1)
                if q.any(): print(f'  [lint] {clip.name} foot_{sd} stance v={v[q].mean():.2f}±{v[q].std():.2f} (want {-clip.speed}) frames={q.sum()}')
    def sim(s, clip, ts, Ds, Xs, sub):
        sk = s.sk; nf = len(ts); dt = ts[1] - ts[0]; h = dt / sub; ch = sk.chains; m = max(len(c['ids']) for c in ch); nc = len(ch)
        L = np.zeros((nc, m)); rest = np.zeros((nc, m, 3)); has = np.zeros((nc, m), bool); par = np.array([c['par'] for c in ch]); r0 = np.array([c['pts'][0] - sk.pos[c['par']] for c in ch]); st = np.zeros((nc, m)); gr = np.array([c['grav'] for c in ch]); dr = np.array([c['drag'] for c in ch]); rad = np.array([c['rad'] for c in ch]); col = np.array([c['coll'] for c in ch])
        for i, c in enumerate(ch):
            k = len(c['ids']); d = np.diff(c['pts'], axis=0); rest[i, :k] = d; L[i, :k] = np.linalg.norm(d, axis=1); has[i, :k] = True; st[i, :k] = c['stiff']
        ru = rest / np.maximum(L, 1e-6)[..., None]; pairs = []
        for g in sorted(set(c['group'] for c in ch if c['group'])):
            q = [i for i in range(nc) if ch[i]['group'] == g]; pairs += list(zip(q[:-1], q[1:])) + ([(q[0], q[-1])] if g[1] == 'loop' and len(q) > 2 else [])
        nodes = np.array([c['pts'][1:].tolist() + [[0, 0, 0]] * (m - len(c['ids'])) for c in ch]); pd = [np.linalg.norm(nodes[i] - nodes[j], axis=1) for i, j in pairs]
        caps = [(sk.i(a), sk.pos[sk.i(a)], np.asarray(b, float), r, r2) for a, b, r, r2 in sk.caps]; cyc = 1 if not clip.loop else max(3, int(np.ceil(3.0 / clip.dur)))
        def base(f0, u):
            f = min(int(f0), nf - 2); X = Xs[f] * (1 - u) + Xs[f + 1] * u; Da, Db = Ds[f][par], Ds[f + 1][par]; M_ = Da * (1 - u) + Db * u; M_ /= np.linalg.norm(M_, axis=1, keepdims=True); return X, M_
        X, Dp = base(0, 0); root = X[par] + np.einsum('cij,cj->ci', Dp, r0); Pn = np.zeros((nc, m, 3)); q = root
        for k in range(m): q = q + np.einsum('cij,cj->ci', Dp, rest[:, k]); Pn[:, k] = q
        Vn = np.zeros_like(Pn); out = np.zeros((nf, nc, m, 3)); outD = np.zeros((nf, nc, m, 3, 3)); roots = np.zeros((nf, nc, 3))
        def step(f, u, t, h):
            nonlocal Pn, Vn
            X, Dp = base(f, u); root = X[par] + np.einsum('cij,cj->ci', Dp, r0); wind = clip.wind - clip.vel(t); gust = .25 * np.sin(t * 7 + np.arange(nc)[:, None] * 1.3 + np.arange(m) * .8)[..., None] * (np.linalg.norm(wind) * .18)
            old = Pn; Vn = Vn + h * V(0, -9.8, 0) * gr[:, None, None]; Vn = Vn + (wind * (1 + gust) - Vn) * (1 - np.exp(-dr[:, None, None] * h * 60)); Pn = Pn + Vn * h
            prev = root; Dq = Dp; Dl = []
            for k in range(m):
                want = np.einsum('cij,cj->ci', Dq, rest[:, k]); kk = 1 - (1 - st[:, k]) ** (h * 60); p = Pn[:, k]; p = p + (prev + want - p) * kk[:, None]
                d = p - prev; p = prev + d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6) * L[:, k][:, None]
                for b, ba, bb, r, r2 in caps:
                    Db = Ds[min(f, nf - 2)][b] * (1 - u) + Ds[min(f, nf - 2) + 1][b] * u; A = X[b]; e = Db @ (bb - ba)
                    for fr in (.55, 1.):
                        pm = prev + (p - prev) * fr; tt = np.clip(((pm - A) @ e) / (e @ e), 0, 1); c = A + tt[:, None] * e; dd = pm - c; ln = np.linalg.norm(dd, axis=1); R_ = r + (r2 - r) * tt + rad; q = (ln < R_) & col; p = np.where(q[:, None], p + dd / np.maximum(ln, 1e-6)[:, None] * ((R_ - ln) / fr)[:, None], p)
                p[:, 1] = np.maximum(p[:, 1], .015); Pn[:, k] = p; d = p - prev; dn = d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6); cur = np.einsum('cij,cj->ci', Dq, ru[:, k]); Sw = np.array([swing(cur[c], dn[c]) if has[c, k] else np.eye(3) for c in range(nc)]); Dq = np.einsum('cij,cjk->cik', Sw, Dq); Dl.append(Dq); prev = p
            for (i, j), r in zip(pairs, pd):
                d = Pn[j] - Pn[i]; ln = np.maximum(np.linalg.norm(d, axis=1), 1e-6); lim = np.clip(ln, r * .55, r * 1.45); cor = (d * ((ln - lim) / ln * .5)[:, None]) * (has[i] & has[j])[:, None]; Pn[i] += cor; Pn[j] -= cor
            Vn = (Pn - old) / h * .995; return root, np.stack(Dl, 1)
        if not clip.loop:                                  # 预卷，使首帧稳定
            for _ in range(int(.5 / h)): root, Dl = step(0, 0., 0., h)
        for cy in range(cyc):
            for f in range(nf):
                if f == 0 and (cy == 0): root, Dl = step(0, 0., 0., 1e-4)
                rec = cy == cyc - 1 or cyc == 1
                if rec: roots[f] = root; outD[f] = Dl
                if f < nf - 1:
                    for u in range(sub): root, Dl = step(f, (u + 1) / sub, ts[f] + (u + 1) * h, h)
        if clip.loop:                                      # 残差闭合
            for c in range(nc):
                for k in range(m):
                    if has[c, k]:
                        E = outD[0, c, k] @ outD[-1, c, k].T
                        for f in range(nf): outD[f, c, k] = qpow(E, ss(.4, 1, f / (nf - 1))) @ outD[f, c, k]
        for c in range(nc):
            p = roots[:, c]
            for k, i in enumerate(ch[c]['ids']): Ds[:, i] = outD[:, c, k]; Xs[:, i] = p; p = p + np.einsum('fij,j->fi', outD[:, c, k], rest[c, k])

def humanoid(sc=1.0, hipw=.095, shw=.185, arm=(.29, .265), leg=(.95, .51, .09), lean=0., fingers=True, neck=1.53, handscale=1., belly=0.):
    """共享人形骨架(高 1.8m)。返回 (Skel, Human)"""
    sk = Skel(); a = sk.add; hy = leg[0] + .03
    a('root', None, (0, 0, 0)); a('hips', 'root', (0, hy, 0)); a('spine', 'hips', (0, hy + .12, -.005)); a('chest', 'spine', (0, hy + .30, -.01)); ny = neck; a('neck', 'chest', (0, ny, -.015), (0, 1, .15)); a('head', 'neck', (0, ny + .085, 0))
    a('back', 'chest', (.05, hy + .40, -.17), unit([.45, .9, -.05]), (0, 0, -1)); pal = {}; hb = {}
    for sd, sg in (('l', 1), ('r', -1)):
        S = V(sg * shw, ny - .075, -.012); d1 = unit(V(sg * .74, -.67, -.02)); E_ = S + d1 * arm[0]; d2 = unit(V(sg * .68, -.71, .17)); W_ = E_ + d2 * arm[1]
        a('clav_' + sd, 'chest', (sg * .025, ny - .06, .01), S - V(sg * .025, ny - .06, .01)); a('uparm_' + sd, 'clav_' + sd, S, d1); a('foarm_' + sd, 'uparm_' + sd, E_, d2); a('wrist_' + sd, 'foarm_' + sd, W_, d2)
        T = unit(V(0, 0, 1) - d2 * d2[2]); Fd = d2; N = np.cross(T, Fd) * (1 if sd == 'l' else -1); N = N if N[0] * sg < 0 else -N; hb[sd] = (T, Fd); pal[sd] = N; hs = handscale
        a('hand_' + sd, 'wrist_' + sd, W_ + Fd * .092 * hs + N * .022 * hs, T, Fd)
        if fingers:
            for nm, o in (('fa', .018), ('fb', -.022)): a(f'{nm}0_{sd}', 'wrist_' + sd, W_ + Fd * .09 * hs + T * o * hs, Fd, T); a(f'{nm}1_{sd}', f'{nm}0_{sd}', W_ + Fd * .13 * hs + T * o * hs, Fd, T)
            a('thumb_' + sd, 'wrist_' + sd, W_ + Fd * .03 * hs + T * .03 * hs, unit(Fd * .7 + T * .6), N)
        H = V(sg * hipw, leg[0], 0); K = V(sg * (hipw + .018), leg[1], .018); An = V(sg * (hipw + .028), leg[2], -.03); a('thigh_' + sd, 'hips', H, K - H); a('shin_' + sd, 'thigh_' + sd, K, An - K); a('foot_' + sd, 'shin_' + sd, An, V(sg * .012, -.06, .13)); a('toe_' + sd, 'foot_' + sd, An + V(sg * .012, -.065, .13), (0, 0, 1), (0, 1, 0))
    h = Human(sk); h.handbind = hb; h.palm = pal; h.balloff = 0.04; return sk, h
