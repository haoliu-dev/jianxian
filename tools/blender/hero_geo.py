"""主角几何：共享底模(头/发/手/裤) + 剑修三档外观。"""
import numpy as np
from fx.core import *; from fx.rig import *; from fx.build import *; from fx.parts import *; from fx import mats as MT
from fx.mats import M_
R2 = np.radians
def rig(hk=None, slv=1., hem=(.36, .40), yl=.20, top=(.168, .136), crad=1.):
    """hk: humanoid 参数；slv: 袖链长度倍率；hem/yl: 裙链底部椭圆与离地高"""
    sk, hu = humanoid(**(hk or {})); 
    # 骨链
    a0 = 38; angs = R2(np.linspace(a0, 360 - a0, 8)); sk.angs = angs; prof = lambda a, t: skirt([a], top, hem, 1.05, yl, nv=101, pleat=(1, 0), flare=1.12)[int(round(t * 100)), 0]
    for i, a in enumerate(angs): sk.chain(f'skirt{i}', 'hips', [prof(a, t) for t in (0.06, .36, .68, 1.)], stiff=(.22, .10, .06), drag=.035, rad=.052, group=('sk', 'open'))
    sk.chain('tab', 'hips', [V(0, 1.02, .135), V(0, .80, .20), V(0, .58, .225), V(0, .36, .235)], stiff=(.25, .10, .06), drag=.035, rad=.03)
    for sd, sg in (('l', 1), ('r', -1)):
        E, W = sk.p('foarm_' + sd), sk.p('wrist_' + sd); p = lerp(E, W, .18); sk.chain('slv_' + sd, 'foarm_' + sd, [p + V(0, -.04, 0), p + V(sg * .01, -.04 - .13 * slv, -.02), p + V(sg * .02, -.04 - .27 * slv, -.035)], stiff=(.10, .05), drag=.05, rad=.02, z=(0, 0, 1))
    sk.chain('hair', 'head', [V(0, 1.655, -.105), V(0, 1.49, -.150), V(0, 1.31, -.175), V(0, 1.12, -.185), V(0, .94, -.185)], stiff=(.35, .14, .08, .05), drag=.05, rad=.03, grav=.8)
    for sd, sg in (('l', 1), ('r', -1)): sk.chain('lock_' + sd, 'head', [V(sg * .072, 1.72, .070), V(sg * .088, 1.59, .085), V(sg * .085, 1.45, .10)], stiff=(.35, .16), drag=.06, rad=.012, grav=.8)
    sk.chain('sash', 'hips', [V(.10, 1.04, .135), V(.125, .88, .185), V(.135, .71, .205), V(.14, .54, .21)], stiff=(.2, .08, .04), drag=.06, rad=.02)
    sk.chain('rib', 'head', [V(0, 1.80, -.09), V(0, 1.68, -.20), V(0, 1.52, -.27), V(0, 1.34, -.31)], stiff=(.10, .05, .03), drag=.10, rad=.03, grav=.6)
    for sd in 'lr': sk.caps += [('thigh_' + sd, None, sk.p('shin_' + sd), .094, .076), ('shin_' + sd, None, sk.p('foot_' + sd), .072, .055)]
    sk.caps += [('spine', None, V(0, 1.42, -.01), .115, .12), ('hips', None, V(0, 1.08, 0), .12, .11)]
    for sd in 'lr': sk.caps.append(('uparm_' + sd, None, sk.p('foarm_' + sd), .06, .055))
    sk.caps = [(b, e, r, r2) for b, _, e, r, r2 in sk.caps]; return sk, hu
def cw(sk, m, name, base, top=.12, wide=None):
    """按最近点投影绑定到单链"""
    c = next(c for c in sk.chains if c['name'] == name); p = c['pts']; n = len(p) - 1; best = np.full(len(m.P), 9.); v = np.zeros(len(m.P))
    for k in range(n): d = p[k + 1] - p[k]; t = np.clip((m.P - p[k]) @ d / (d @ d), 0, 1); e = np.linalg.norm(m.P - p[k] - t[:, None] * d, axis=1); q = e < best - 1e-9; v[q] = (k + t[q]) / n; best[q] = e[q]
    m.W = cols(sk, m.P, [c['ids']], base, v, top, np.zeros(len(m.P))); return m
def HC(sk): return V(0, 1.690, .012), 1.06
def torso_sdf(sk, puff=0., sl=.26, wx=1.):
    S, E = sk.p('uparm_l'), sk.p('foarm_l'); e = lerp(S, E, sl)
    def f(Q):
        P = mirX(Q); Sx = P; P = P / V(wx, 1, 1) if wx != 1. else P; d = ell(P, (0, 1.325, .002), (.168 + puff, .20, .118 + puff)); d = smin(d, ell(P, (.07, 1.375, .045), (.085, .075, .075)), .04); d = smin(d, ell(P, (0, 1.10, 0), (.138 + puff, .18, .104 + puff)), .06); d = smin(d, ell(P, (0, .985, -.002), (.158, .11, .118)), .05)
        P = Sx; d = smin(d, path(P, [(0, 1.485, -.02), (.10, 1.475, -.015), S + V(0, .0, 0)], [.060, .055, .053], .03), .035); d = smin(d, cap(P, S, e, .053 + puff, .056 + puff), .03); return d
    return f
def skinmats(sk, **fk):
    c, s = HC(sk); MT.face('skin', c, s, **{**dict(tone=(.80, .625, .515), stubble=.0, browk=.72, browang=.26, lid=.0004, liner=1.15, lip=(.62, .36, .32), smile=.0012, cavk=.45, iris=(.13, .085, .055)), **fk}); MT.hair('hair_cap', ax=c + V(0, .10, -.05) * s); MT.hair('hair_str', freq=85)
    MT.cloth('trouser', (.105, .11, .125), dirtk=.55, foldf=(20, 7, 20), fold=1.1, dy=(.1, .7))
def base_parts(sk, facep=None, hairtris=800, facem=None, longhair=True):
    c, s = HC(sk); skinmats(sk, **(facem or {})); hm, f0 = head_mesh(facep or dict(jaw=.885, chin=.80, cheek=.75, full=.72, nose=.84, brow=.72, lip=.80, lid=.0004, smile=.0015, eye=.0150, neck=.046), c, 1750, M_('skin'), s, dens=2.1); hm.W = skin(sk, hm.P, [('head', c + V(0, -.02, 0), c + V(0, .05, 0), .09), ('neck', sk.p('neck') + V(0, .015, 0), sk.p('neck') + V(0, .05, .0), .05), ('chest', V(0, 1.44, -.01), V(0, 1.46, -.01), .06)], .06)
    hands = [hand_mesh(sk, sd, 340, M_('skin'), s=1.06, dens=1.3) for sd in 'lr']
    # 裤：灯笼裤束入靴
    def tr(P):
        Q = mirX(P); H, K, A = sk.p('thigh_l'), sk.p('shin_l'), sk.p('foot_l'); d = ell(Q, (0, .97, 0), (.134, .09, .100)); d = smin(d, path(Q, [H + V(0, .0, 0), lerp(H, K, .5), K, lerp(K, A, .30), lerp(K, A, .42)], [.066, .078, .077, .083, .052], .03), .025); return smax(d, .33 - Q[:, 1], .01)
    leg = sculpt(tr, (-.3, .30, -.2), (.3, 1.10, .2), .014, 640, M_('trouser'), .8); leg.W = smoothW(leg, skin(sk, leg.P, [('hips', V(0, .99, 0), V(0, 1.05, 0), .13)] + leg_segs(sk, 'l')[1:3] + leg_segs(sk, 'r')[1:3], .085), 3)
    # 发冠层
    def hs(P):
        q = (P - c) / s; a = mirX(q); d = ell(a, (0, .034, -.020), (.0865, .0955, .1125)); d = smin(d, ell(a, (0, -.045, -.062), (.072, .085, .055)), .03); fr = ell(a, (0, -.040, .112), (.074, .121, .092)); d = smax(d, -fr, .012); d = smax(d, -ell(a, (.10, -.075, .035), (.045, .075, .05)), .012)
        az = np.arctan2(a[:, 0], q[:, 2] - .02); d = d - .0022 * np.sin(az * 21 + np.sin(q[:, 1] * 40) * .5) * ss(.11, .04, np.hypot(a[:, 0], q[:, 1] - .12)); d = smin(d, ell(q, (0, .140, -.058), (.036, .033, .038)), .012); return d * s
    hcap = sculpt(hs, c + V(-.13, -.17, -.17), c + V(.13, .22, .14), .0068, hairtris, M_('hair_cap'), 1.1); hcap.W = sk.one(len(hcap.P), 'head')
    st = []; rng = np.random.RandomState(4)
    for k, x in enumerate(np.linspace(-1, 1, 7 if longhair else 5)):          # 披发
        o = V(x * .052, 0, .030 * abs(x)); w = .062; L = [V(x * .060, 1.71, -.085 + .05 * x * x), V(x * .066, 1.62, -.108 + .045 * x * x), V(x * .062, 1.47, -.152 + .02 * x * x), V(x * .058, 1.30, -.182), V(x * .048 + .01 * rng.randn(), 1.12, -.192), V(x * .036 + .02 * rng.randn(), .97 + .05 * abs(x) + .03 * rng.randn(), -.188)]; m = strand(L, w * (1.05 + .12 * rng.randn()), .42, 3, 9, M_('hair_str'), taper=(.55, .95, 1., .85, .5, .04), up=(0, 0, -1)); st.append(cw(sk, m, 'hair', 'head', .16))
    for sg, sd in ((1, 'l'), (-1, 'r')):                  # 鬓发
        for j, (w, dx, ln) in enumerate(((.026, 0, 1.), (.016, .010, .78))):
            L = [V(sg * (.040 + dx), 1.785, .078), V(sg * (.074 + dx * .6), 1.735, .078), V(sg * (.089 + dx * .4), 1.64, .070 + dx), V(sg * (.088 - dx * .2), 1.64 - .19 * ln, .092)]; st.append(cw(sk, strand(L, w, .45, 3, 6, M_('hair_str'), taper=(.3, 1., .9, .04), up=(sg, 0, .4)), 'lock_' + sd, 'head', .1))
    for sg in (1, -1) if longhair else ():                # 中分帘发
        for j, (w, y1, z1, e) in enumerate(((.040, .100, .085, 0.), (.034, .108, .068, .004), (.018, .092, .098, .012))):
            L = [c + V(sg * .004, .124 - .004 * j, .052 - .018 * j) * s, c + V(sg * .026, y1 + .016, z1) * s, c + V(sg * (.058 + .4 * e), y1 - .042, z1 + .004) * s, c + V(sg * (.080 + .3 * e), .012, .062 - .006 * j) * s, c + V(sg * (.083 - e * .6), -.045 - .02 * j, .050 + e) * s]; m = strand(L, w, .40, 3, 7, M_('hair_str'), taper=(.35, 1., .95, .6, .05), up=(sg * .3, .3, 1)); m.W = sk.one(len(m.P), 'head'); st.append(m)
    if not longhair: return dict(head=hm, body=join(hands + [leg]), hair=join([hcap] + st))
    x = .012; L = [c + V(-.002, .124, .05) * s, c + V(-.012, .112, .092) * s, c + V(-.022, .072, .108) * s, c + V(-.018, .030, .108) * s]; m = strand(L, .012, .5, 2, 6, M_('hair_str'), taper=(.5, 1, .7, .05)); m.W = sk.one(len(m.P), 'head'); st.append(m)
    return dict(head=hm, body=join(hands + [leg]), hair=join([hcap] + st))

def coat(sk, mo, mi, hem, top=(.168, .136), y=1.05, yh=.20, a0=34, nu=36, nv=8, pl=(8, .024), cut=None, th=.007, mrim=None, seed=1, flare=1.12):
    a = R2(np.linspace(a0, 360 - a0, nu)); Q = skirt(a, top, hem, y, yh, nv, pl, flare, seed, cut=cut); ms = shell(Q, th, mo, mi, flip=True, densin=.5); A0, A1 = sk.angs[0], sk.angs[-1]
    for i, m in enumerate(ms):
        vv = np.clip((y - m.P[:, 1]) / (y - .20), 0, 1); an = np.arctan2(m.P[:, 0], m.P[:, 2]) % (2 * np.pi); u = np.clip((an - A0) / (A1 - A0), 0, 1) * 7; m.W = cols(sk, m.P, [c['ids'] for c in sk.chains[:8]], 'hips', vv, .10, u); L = (y - yh)
        if i < 2: d = np.minimum((1 - m.v) * L * 1.06, np.minimum(m.u, 1 - m.u) * m.uv[:, 0].max()); m.x['hem'] = d; m.x['along'] = np.where((1 - m.v) * L * 1.06 < np.minimum(m.u, 1 - m.u) * m.uv[:, 0].max(), m.uv[:, 0], m.uv[:, 1])
    return join(ms)
def panel(sk, name, base, pts, w, mo, mi, nv=8, taper=(1, 1), cross=5, bow=.012, th=.006, pointed=0.):
    x = np.linspace(0, 1, nv); C = catmull(pts, x); y = np.linspace(-1, 1, cross); tw = interp(np.linspace(0, 1, len(taper)), taper, x) * w / 2; Q = C[:, None] + np.stack([y[None] * tw[:, None], -pointed * (1 - np.abs(y))[None] * (x ** 6)[:, None], bow * (np.cos(y * 7.5) * .5)[None] * x[:, None] + -np.abs(y)[None] ** 2 * .02], -1); ms = shell(Q, th, mo, mi, densin=.5, flip=True); L = np.linalg.norm(np.diff(C, axis=0), axis=1).sum()
    for i, m in enumerate(ms):
        if i < 2: W_ = m.uv[:, 0].max(); d1 = (1 - m.v) * L; d2 = np.minimum(m.u, 1 - m.u) * W_; m.x['hem'] = np.minimum(d1, d2); m.x['along'] = np.where(d1 < d2, m.uv[:, 0], m.uv[:, 1])
        cw(sk, m, name, base, .08)
    return join(ms)
def sleeves(sk, mo, mi, r0=.070, r1=.105, drop=.22, a=-.04, b=.62, seed=0):
    out = []
    S, E, W = sk.p('uparm_l'), sk.p('foarm_l'), sk.p('wrist_l'); Q, D = bellsleeve(S, E, W, r0, r1, drop, a, b, 8, 14, seed); ms = shell(Q, .006, mo, mi, closed=True, densin=.55)
    m = join(ms); L = np.linalg.norm(E - S) * (1 - a) + np.linalg.norm(W - E) * b; m.x['hem'] = np.where(m.v < 1, (1 - m.v) * L, 0); m.x['along'] = m.uv[:, 0]
    for sd in 'lr':
        k = m if sd == 'l' else m.mirror(); ch = next(c for c in sk.chains if c['name'] == 'slv_' + sd); W1 = skin(sk, k.P, arm_segs(sk, sd), .10); p0 = ch['pts'][0]; dy = p0[1] - k.P[:, 1]; vv = np.clip(dy / (p0[1] - ch['pts'][-1][1]), 0, 1); q = ss(.0, .4, vv) * ss(.35, .8, k.v); W2 = cols(sk, k.P, [ch['ids']], 'foarm_' + sd, vv, .05, np.zeros(len(k.P))); k.W = W1 * (1 - q)[:, None] + W2 * q[:, None]; out.append(k)
    return out
def robe(sk, t, f, mbody, mlin, mcol, mcol2, msash, skirtk, tabk, slk, sashw=.105):
    """上衣 + 交领 + 腰封 + 裙摆 + 前帘 + 阔袖"""
    P = []; bd = sculpt(f, (-.42, .93, -.2), (.42, 1.56, .2), .0125, 1000, mbody, 1.0); bd.W = body_w(sk, bd.P, bd); bd.x['hem'] = np.full(len(bd.P), 9.); P.append(bd)
    for lay, (off, sgn, mm) in enumerate(((.002, -1, mcol2), (.007, 1, mcol))):   # 右衽：左襟在上
        k = strap(f, [V(sgn * .0, 1.56, -.085), V(sgn * .066, 1.535, -.045), V(sgn * .083, 1.50, .02), V(sgn * .064, 1.43, .10), V(-sgn * .01, 1.27, .13), V(-sgn * .085, 1.10, .10)], .046, .009, off, 13, mm, cross=3, dens=1.2); k.W = body_w(sk, k.P, None); P.append(k)
    s = strap(f, [V(np.sin(a) * .15, 1.055 + .006 * np.cos(a), np.cos(a) * .12) for a in np.linspace(0, 2 * np.pi, 12, endpoint=False)], sashw, .013, .004, 18, msash, cross=4, closed=True, dens=1.1); s.W = skin(sk, s.P, torso_segs(sk)[:3], .08); P.append(s)
    P.append(coat(sk, mbody, mlin, **skirtk)); P.append(panel(sk, 'tab', 'hips', next(c for c in sk.chains if c['name'] == 'tab')['pts'], **tabk)); P += sleeves(sk, mbody, mlin, **slk); return P
def sashtails(sk, m, w=.05):
    c = next(c for c in sk.chains if c['name'] == 'sash')['pts']; o = []
    for dx, l in ((0, 1.), (.028, .86)): a = ribbon([p + V(dx, .0, .012 + dx * .3) * (1 if i else .3) for i, p in enumerate(c[:4])] if l == 1. else [c[0], c[1] + V(.03, 0, 0), c[2] + V(.045, .02, 0), c[3] + V(.055, .06, 0)], w, 7, m, taper=(.55, 1, 1, 1.1), up=(0, 0, -1), bow=.006); o.append(cw(sk, a, 'sash', 'hips', .06))
    kn = tube([c[0] + V(-.03, .02, .008), c[0] + V(0, .005, .022), c[0] + V(.03, -.012, .008)], [.012, .022, .012], 8, m); kn.W = sk.one(len(kn.P), 'hips'); return o + [kn]
def both(sk, ml, wf):
    r = ml.mirror(); ml.W = wf(ml, 'l'); r.W = wf(r, 'r'); return [ml, r]
def bracer(sk, r0, r1, mat, a=.12, b=.93, n=6, nu=10, bulge=None, dens=1.3, off=0.):
    E, W = sk.p('foarm_l'), sk.p('wrist_l'); d = unit(W - E); x = np.linspace(a, b, n); r = lerp(r0, r1, np.linspace(0, 1, n)) + (0 if bulge is None else np.array(bulge)); return tube([lerp(E, W, t) for t in x], r, nu, mat, dens, True, up=(0, 0, 1))
def armplate(sk, mat, a, b, r0, r1, arc=(-70, 70), n=4, nu=7, ridge=.006, th=.007, flare=0.):
    """前臂外侧弧形甲片"""
    E, W = sk.p('foarm_l'), sk.p('wrist_l'); d = unit(W - E); o = unit(V(.72, .69, 0) - d * (V(.72, .69, 0) @ d)); s = np.cross(d, o); x = np.linspace(0, 1, n); g = R2(np.linspace(arc[0], arc[1], nu)); Q = np.zeros((n, nu, 3))
    for i, t in enumerate(x): r = lerp(r0, r1, t) + flare * (2 * t - 1) ** 4 + ridge * np.exp(-(g / .22) ** 2); cut = (1 - .10 * (np.abs(g) / g.max()) ** 2); c = lerp(E, W, lerp(a, b, .5 + (t - .5))); Q[i] = c + (np.cos(g) * r)[:, None] * o + (np.sin(g) * r)[:, None] * s
    return join(shell(Q, th, mat, mat, densin=.3, dens=1.4))
def pauldron(sk, mat, rows=4, R=(.105, .085, .11), tilt=38, drop=.045, flare=.014, c0=(.02, .035, 0.), arc=(-100, 100), nu=9, th=.008, scal=0., matin=None, lift=.0, dens=1.3, n=3):
    """叠层肩甲：多片同心弧壳自肩顶向外下叠压"""
    S = sk.p('uparm_l') + V(*c0); ax = rot('z', -tilt); ms = []
    for k in range(rows):
        t0 = k / rows; g = R2(np.linspace(arc[0], arc[1], nu)); Q = np.zeros((n, nu, 3))
        for i in range(n):
            th_ = R2(8 + (t0 * 88) + i / (n - 1) * (88 / rows * 1.45)); lr = 1 + flare / R[0] * (i / (n - 1)) ** 2 * 1.4 + .015 * k; y = np.cos(th_) * R[1] * lr; rr = np.sin(th_); sc = 1 + scal * np.abs(np.sin(g * 2.5)) * (i == n - 1); p = np.stack([np.cos(g) * rr * R[0] * lr * sc, np.full(nu, y) - (sc - 1) * .02 if np.ndim(sc) else np.full(nu, y), np.sin(g) * rr * R[2] * lr], 1); Q[i] = p @ ax.T + S + V(0, lift, 0)
        ms += shell(Q, th, mat, matin or mat, densin=.3, dens=dens, flip=False)
    return join(ms)
def padw(sk, a=.45):
    def f(m, sd): W = np.zeros((len(m.P), sk.n)); W[:, sk.i('clav_' + sd)] = a; W[:, sk.i('uparm_' + sd)] = 1 - a; return W
    return f
def foarmw(sk): return lambda m, sd: sk.one(len(m.P), 'foarm_' + sd)
def boots(sk, mat, tris=420, shaft=.42, r=.057, curl=.012, extra=(), s=1.04):
    f = boot_sdf(sk, 'l', s, curl, shaft, r); A = sk.p('foot_l'); m = sculpt(f, A + V(-.12, -.10, -.14), A + V(.14, .42, .27), .0085, tris, mat, 1.1); return both(sk, join([m] + list(extra)), lambda q, sd: skin(sk, q.P, leg_segs(sk, sd)[2:], .05))
