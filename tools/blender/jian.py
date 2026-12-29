"""剑修·女剑仙（原创）：高束长马尾末端余烬橙、贴身交领、不对称短披、前短后长分片裙裾、单侧广袖、长靴。 run.sh jian.py [--fast]"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np
from fx.core import *; from fx.rig import *; from fx.build import *; from fx.parts import *; from fx import mats as MT
from fx.mats import M_, CLOUD, KEY, motif, band
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; FAST = '--fast' in A
R2 = np.radians; C0 = V(0, 1.624, .012)
MOON = (.955, .965, .985); SHADE = (.735, .785, .945); AZ = (.47, .82, .91); AZS = (.30, .62, .84); INK = (.085, .40, .62); INKS = (.050, .235, .46); INKL = (.24, .64, .80); GOLD = (.97, .82, .52); CIN = (.86, .185, .11); EMB = (1., .42, .12)
LEG = (.115, .435, .655); LEGS = (.065, .275, .50)
PANELS = [('pfl', 26, .33, 2), ('pfr', -24, .27, 2), ('psl', 64, .90, 4), ('psr', -64, .90, 4), ('pbl', 132, .80, 4), ('pbr', -132, .80, 4), ('pbc', 180, .86, 4)]
YB = 1.045
def surf(a, t, L, flare=1.):
    """裙面：a 角(弧度) t∈[0,1] 沿长度 -> 位置"""
    y = YB - L * t; k = (L * t); r = V(.118 + flare * (.27 * k ** 1.3), 0, .092 + flare * (.33 * k ** 1.2)); sw = max(0, 1 - abs(abs(np.degrees(a)) - 66) / 40) * (L > .6) * t ** 1.7; r = r + V(.20, 0, 0) * sw; w = .040 * (L / .8) ** 2 * np.sin(t * 2 * np.pi * .95 - .35) * t * (1 - .6 * max(0, np.cos(a))); bk = 1 + .28 * max(0, -np.cos(a)) * t; return V(np.sin(a) * (r[0] + w), y, np.cos(a) * (r[2] * bk + w) - .012 * (1 - np.cos(a)) * t - .20 * sw)
def rig_j():
    sk, hu = humanoid(shw=.141, hipw=.080, arm=(.262, .245), leg=(.945, .515, .088), neck=1.482, handscale=.86)
    for n, a, L, k in PANELS: v = n[:2] == 'ps'; sk.chain(n, 'hips', [surf(R2(a), t, L) for t in np.linspace(.04, 1, k + 1)], stiff=tuple(np.array([.26, .15, .11, .09] if v else [.20, .085, .045, .03])[:k]), drag=.075 if v else .045, rad=.02, grav=.45 if v else .75)
    c = C0; pt = [(0, .130, -.150), (0, .115, -.245), (.025, -.060, -.325), (.045, -.29, -.300), (.0, -.54, -.265), (-.055, -.78, -.345)]
    for n, x in (('tl', .055), ('tc', 0), ('tr', -.055)): sk.chain(n, 'head', [c + V(x * (.35 + .2 * i) + x0, y, z) for i, (x0, y, z) in enumerate(pt)], stiff=(.42, .20, .11, .08, .07), drag=.13, rad=.035, grav=.44, group=('tail', 'open'))
    for sd, sg, l in (('l', 1, 1.), ('r', -1, .72)): sk.chain('lk_' + sd, 'head', [c + V(sg * .086, .02, .014), c + V(sg * .092, -.10 * l, .020), c + V(sg * .088, -.21 * l, .032), c + V(sg * .080, -.33 * l, .042)], stiff=(.40, .16, .08), drag=.06, rad=.010, grav=.7)
    for sd, sg in (('l', 1), ('r', -1)): sk.chain('rb_' + sd, 'head', [c + V(sg * .012, .10, -.115), c + V(sg * .07, .06, -.235), c + V(sg * .13, -.16, -.31), c + V(sg * .16, -.42, -.33), c + V(sg * .17, -.70, -.32)], stiff=(.18, .11, .08, .06), drag=.15, rad=.02, grav=.5)
    E, W = sk.p('foarm_l'), sk.p('wrist_l'); p = lerp(E, W, .45); sk.chain('slv', 'foarm_l', [p + V(0, -.03, -.01), p + V(.01, -.17, -.035), p + V(.02, -.32, -.06), p + V(.03, -.48, -.075)], stiff=(.14, .06, .04), drag=.06, rad=.02, grav=.7)
    for sd, sg in (('l', 1), ('r', -1)): sk.chain('sf_' + sd, 'chest', [V(sg * .085, 1.405, -.105), V(sg * .125, 1.33, -.19), V(sg * .20, 1.14, -.28), V(sg * .21, .93, -.29), V(sg * .23, .73, -.37), V(sg * .30, .54, -.46), V(sg * .38, .37, -.50)], stiff=(.30, .20, .16, .13, .11, .09), drag=.17, rad=.02, grav=.42)
    for n, a, L in (('cp0', 70, .30), ('cp1', 125, .42), ('cp2', 172, .46)): a = R2(a); sk.chain(n, 'chest', [V(np.sin(a) * (.10 + .15 * t ** .7) * 1.0, 1.43 - L * t, np.cos(a) * (.07 + .12 * t ** .7) - .015) for t in (.35, .68, 1.)], stiff=(.22, .09), drag=.05, rad=.02, grav=.7)
    sk.chain('sash', 'hips', [V(.085, 1.03, .085), V(.125, .89, .125), V(.14, .72, .145), V(.145, .52, .15)], stiff=(.24, .13, .08), drag=.12, rad=.015, grav=.7)
    for sd in 'lr': sk.caps += [('thigh_' + sd, None, sk.p('shin_' + sd), .072, .052), ('shin_' + sd, None, sk.p('foot_' + sd), .052, .044)]
    sk.caps += [('spine', None, V(0, 1.36, -.01), .088, .095), ('hips', None, V(0, 1.03, 0), .105, .095), ('uparm_l', None, sk.p('foarm_l'), .042, .036), ('uparm_r', None, sk.p('foarm_r'), .042, .036)]
    sk.caps = [(b, e, r, r2) for b, _, e, r, r2 in sk.caps]; return sk, hu
# ================= 材质：手绘/半卡通，干净色块 + 大笔触褶 =================
def silk(name, col, shade=None, lite=None, grad=None, trims=(), mot=None, fold=1., ff=(13, 2.2, 13), rough=.5, seed=1, tipglow=None, vfold=0.):
    """grad:[(v,色,影色)]；trims:[(a,b,色,金属度)] 以 x['hem'] 米计；mot:(周期,色,强度,起v)"""
    col = np.array(col, float); shade = col * V(.55, .62, .78) if shade is None else np.array(shade, float); lite = np.minimum(col * 1.12 + .03, 1) if lite is None else np.array(lite, float)
    def f(c):
        n = fbm(c.P, ff, 2, seed); b = np.broadcast_to(col, (c.n, 3)); s = np.broadcast_to(shade, (c.n, 3)); g = np.zeros(c.n)
        if grad: vs = [q[0] for q in grad]; vv = np.clip(c.v + n * .05, 0, 1); b = np.stack([np.interp(vv, vs, [q[1][k] for q in grad]) for k in range(3)], 1); s = np.stack([np.interp(vv, vs, [q[2][k] for q in grad]) for k in range(3)], 1)
        k = ss(.02, .16, n) * .62 * fold + ss(.18, .24, n) * .20 * fold; h = np.clip(ss(-.10, -.26, n), 0, 1) * .5 * fold
        if vfold: q = np.sin(c.u * vfold * np.pi * 2 + n * 2.2); k = np.maximum(k * .5, ss(.45, .80, q) * .42); h = h * ss(.2, -.4, q)
        b = mix(b, s, np.clip(k, 0, .9)); b = mix(b, lite, h) if grad is None else b * (1 + .10 * h)[:, None]; r = np.full(c.n, rough); m = np.zeros(c.n); emi = np.zeros((c.n, 3))
        if mot: q = motif(CLOUD, c.uv[:, 0] / mot[0], c.uv[:, 1] / mot[0], .1) * mot[2] * ss(mot[3], mot[3] + .25, c.v); b = mix(b, mot[1], q)
        d = c.x.get('hem', np.full(c.n, 9.)); d = np.where(d <= 0, 9., d) if 'hem' in c.x and c.x['hem'].max() > 0 else np.full(c.n, 9.)
        for a, z, tc, mt in trims: t = band(d, a, z, .0012); b = mix(b, np.array(tc) * (1 - .25 * np.clip(k, 0, 1))[:, None], t); m = np.maximum(m, t * mt); r = r * (1 - t * .3)
        if tipglow: q = ss(tipglow[0], 1., c.v); emi = np.array(tipglow[1])[None] * q[:, None]
        return dict(col=b, rough=r, metal=m, h=np.zeros(c.n), emi=emi)
    return MT.reg(name, f)
def gold(name, col=GOLD, dark=(.66, .40, .18)):
    def f(c): n = fbm(c.P, 18., 2, 3); b = np.broadcast_to(np.array(col, float), (c.n, 3)); g = np.clip(-c.cv * 1.5, 0, 1) + ss(.05, .25, n) * .35; b = mix(b, dark, np.clip(g, 0, 1)); b = mix(b, (1., .93, .72), np.clip(ss(.10, .4, c.cv), 0, 1) * .8); return dict(col=b, rough=np.full(c.n, .32), metal=np.full(c.n, .85))
    return MT.reg(name, f)
def flat(name, col, rough=.5, emi=None, metal=0.): 
    def f(c): b = np.broadcast_to(np.array(col, float), (c.n, 3)).copy(); o = dict(col=b, rough=np.full(c.n, rough), metal=np.full(c.n, metal)); o.update(dict(emi=np.broadcast_to(np.array(emi, float), (c.n, 3))) if emi else {}); return o
    return MT.reg(name, f)
HINK = np.array([.050, .058, .090]); HLIT = np.array([.46, .64, .84])
def hairm(name, tip=True):
    """发：墨黑 → 末端微烬橙；大束高光环"""
    def f(c):
        t = c.x['ht'] if 'ht' in c.x else np.zeros(c.n); st = np.sin(c.u * 2 * np.pi * 3 + fbm(c.P, (30, 6, 30), 2, 4) * 5); b = np.broadcast_to(HINK, (c.n, 3)) * (1 + .22 * st)[:, None]; q = c.P - C0; ring = np.exp(-((q[:, 1] - .070 - .012 * np.sin(np.arctan2(q[:, 0], q[:, 2]) * 11)) / .0155) ** 2) * (t < .30) * (q[:, 1] < .125); rl = np.exp(-((t - .30 - .03 * st) / .045) ** 2) * .6 + np.exp(-((t - .52 - .02 * st) / .03) ** 2) * .35; b = mix(b, HLIT, np.clip(ring * 1.0 + rl, 0, .92)); e = ss(.72, 1., t) if tip else 0 * t; b = mix(b, (.52, .12, .06), ss(.50, .80, t) * tip); b = mix(b, (1., .50, .18), e ** 1.2); return dict(col=b, rough=np.full(c.n, .42), emi=np.array([.55, .17, .035])[None] * (e ** 2)[:, None])
    return MT.reg(name, f)
def facemat(name, tone=(.955, .80, .715), sh=(.86, .57, .50), iris=((.10, .045, .04), (.55, .20, .06), (1., .66, .26)), lip=(.80, .30, .27), browc=(.075, .06, .07), mark=True, ex=.0332, ey=-.0135, es=1.07, male=0.):
    """二次元脸：全部解析绘制(颅心局部坐标)，边缘抗锯齿"""
    tone = np.array(tone); sh = np.array(sh)
    def f(c):
        q = c.P - C0; x, y, z = q.T; hd = (np.linalg.norm(q, axis=1) < .19); w = .00045; b = np.broadcast_to(tone, (c.n, 3)).copy(); fr = hd & (z > .025); S = lambda d: ss(w, -w, d)          # d<0 内部
        b = mix(b, sh, hd * ss(-.092, -.150, y + .10 * np.clip(z, 0, 1)) * .55); ax = np.abs(x); u = (ax - ex) / es; v = (y - ey) / es
        b = mix(b, (1., .55, .47), fr * np.exp(-((u - .012) ** 2 / .00022 + (v + .025) ** 2 / .00007)) * .42 * (1 - .8 * male))                                      # 颊红
        b = mix(b, (1., .60, .50), fr * np.exp(-(x ** 2 / .00003 + (y + .036) ** 2 / .00004)) * .25); b = mix(b, sh * .92, fr * np.exp(-((ax - .0045) ** 2 / .000004 + (y + .0425) ** 2 / .0000025)) * .55 * (z > .07))
        # --- 眼 ---
        a = .0225; yu = .0136 * (1 - np.clip(np.abs(u + .0015) / .0240, 0, 1) ** 2.5) + .235 * u; yl = -.0112 * (1 - np.clip(np.abs(u + .001) / .0225, 0, 1) ** 2.8) + .215 * u; ins = fr * S(v - yu) * S(yl - v) * S(np.abs(u) - a)
        wh = mix(np.broadcast_to(V(.96, .95, .96), (c.n, 3)), (.62, .60, .72), ss(-.0060, .0, v - yu) * .9); iu, iv = u - .0005, v - .0012; e = np.hypot(iu / .0112, iv / .0143); ic = [np.interp(iv, [-.0135, -.004, .009], [iris[2][k], iris[1][k], iris[0][k]]) for k in range(3)]; ir = np.stack(ic, 1); ir = mix(ir, iris[2], np.exp(-((iv + .0085) ** 2 / .000022 + iu ** 2 / .00005)) * .75); ir = mix(ir, np.array(iris[0]) * .8, ss(.80, .93, e)); ir = mix(ir, (.035, .02, .03), S((np.hypot(iu / .0044, (iv - .0002) / .0066) - 1) * .004)); ir = mix(ir, np.array(iris[0]) * .5, ss(-.0065, -.001, v - yu) * .75)
        wh = mix(wh, ir, S((e - 1) * .011)); su = x - np.sign(x) * ex; wh = mix(wh, (1, 1, 1), S(np.hypot((su + .0034) / 1., (v - .0068) / 1.2) - .0028)); wh = mix(wh, (1, .96, .9), S(np.hypot(su - .0040, v + .0052) - .0015) * .9); b = mix(b, wh, ins)
        b = mix(b, (.93, .42, .33), fr * np.exp(-((u - .019) ** 2 / .00005 + (v - .235 * u - .004) ** 2 / .00004)) * .5 * (1 - ins))                             # 眼尾飞霞
        th = (.0018 + .0020 * ss(-.016, .018, u)) * (1 - .3 * male); lash = S(np.abs(v - yu - th * .5) - th * .5) * S(np.abs(u + .0008) - .0232); wx = np.clip((u - .0165) / .0125, 0, 1); wing = S(np.abs(v - (.235 * .0165 + .0080 * (1 - male * .6) * wx ** 1.2 + .0052 * (1 - wx) )) - .0021 * (1 - wx) ** .7) * (u > .0165) * (u < .029); b = mix(b, (.045, .03, .04), np.clip(lash + wing, 0, 1) * fr)
        b = mix(b, (.45, .20, .18), S(np.abs(v - yl + .0004) - .00045) * (np.abs(u - .004) < .0165) * .8 * fr); b = mix(b, sh * .80, S(np.abs(v - yu - .0062 - .02 * u) - .0004) * (np.abs(u - .002) < .017) * .7 * fr)
        bu = np.clip((u + .0165) / .046, 0, 1); by = .0205 + .0165 * bu + .0036 * np.sin(bu * 3.0) - .0022 * bu ** 4 - male * .003; bt = (.0021 + .0016 * male) * np.clip(1.15 - bu, 0, 1) ** .55 * ss(0, .10, bu); b = mix(b, browc, S(np.abs(v - by) - bt) * (u > -.0165) * (u < .0295) * .92 * fr)
        # --- 口 ---
        my = -.0665; mu = ax / .0125; lc = my + (.0036 + .0010 * np.sign(x) * (1 - male)) * mu ** 2 - .0006 * np.exp(-(ax / .003) ** 2) + .0; up = S(y - (my + .0036 * np.sqrt(np.clip(1 - mu ** 2, 0, 1)) - .0010 * np.exp(-(ax / .0022) ** 2))) * S(lc - y) * (mu < 1); lo = S((my - .0052 * np.sqrt(np.clip(1 - (mu * 1.12) ** 2, 0, 1))) - y) * S(y - lc) * (mu < .9); b = mix(b, lip, fr * (up * .75 + lo * .62) * (1 - .6 * male) * (z > .05)); b = mix(b, (1, .75, .68), fr * np.exp(-(x ** 2 / .000012 + (y - my + .0030) ** 2 / .0000012)) * .5 * (z > .05)); b = mix(b, (.42, .11, .11), fr * S(np.abs(y - lc) - .00052 * (1.2 - np.clip(mu, 0, 1.2))) * (mu < 1.12) * (z > .05))
        hl = y - (-.072 + .42 * (z + .09)); b = mix(b, HINK, S(-hl) * S(z + .020 + .22 * (y + .02)) * (np.linalg.norm(q, axis=1) < .20))      # 发际：耳后与后颈底色
        if mark:     # 眉心烬纹
            m1 = S(np.abs(x) - .0026 * np.sin(np.pi * np.clip((y - .028) / .017, 0, 1)) ** .8) * (y > .028) * (y < .045); m2 = S(np.abs(ax - .0048 - .10 * (y - .030)) - .0010 * np.sin(np.pi * np.clip((y - .030) / .009, 0, 1))) * (y > .030) * (y < .039); b = mix(b, (.86, .14, .07), np.clip(m1 + m2, 0, 1) * fr)
        return dict(col=b, rough=np.full(c.n, .55), emi=np.array([.30, .10, .02])[None] * (ins * S((e - 1) * .011) * ss(.002, -.012, iv))[:, None])
    return MT.reg(name, f)
# ================= 头 =================
def headsdf(P):
    Q = mirX(P); d = ell(Q, (0, .030, -.014), (.0795, .0905, .0950)); d = smin(d, ell(Q, (0, -.024, .020), (.0575, .062, .0655)), .030); d = smin(d, cap(Q, (.0300, -.053, .014), (.0025, -.0925, .0605), .0190, .0082), .022); d = smin(d, ell(Q, (.0265, -.026, .045), (.0255, .028, .0305)), .022); d = smin(d, cap(Q, (0, -.078, .062), (0, -.060, .0745), .0085, .0095), .014)
    d = smax(d, -ell(Q, (.036, -.013, .1125), (.027, .017, .0290)), .014); d = smin(d, cap(Q, (0, .000, .0800), (0, -.032, .0905), .0036, .0044), .013); d = smin(d, sphere(Q, V(0, -.0335, .0925), .0036), .008)
    a = ell(Q, (.0775, -.010, -.010), (.0055, .024, .015), rot('y', -24)); a = smax(a, -ell(Q, (.0835, -.008, -.007), (.005, .016, .009), rot('y', -24)), .003); d = smin(d, a, .005); return smin(d, cap(Q, (0, -.050, -.020), (0, -.215, -.034), .0290, .0345), .022)
def cust(m, c, sc=(1, 1, 1), k=1.):
    """自定义球面法线：二次元明暗干净的关键。k=与几何法线的混合"""
    N = vnormals(m.P, m.F); S_ = unit((m.P - c) / np.array(sc)); q = unit(lerp(N, S_, k)); m.x['cn'] = np.ones(len(m.P)); m.x['cx'], m.x['cy'], m.x['cz'] = q.T; return m
def head(sk, mat, tris=2900):
    f = lambda P: smax(headsdf(P - C0), (C0[1] - .172) - P[:, 1], .003); imp = lambda P: np.clip(ss(.02, .06, P[:, 2] - C0[2]) * ss(-.125, -.105, P[:, 1] - C0[1]), 0, 1); m = sculpt(f, C0 + V(-.10, -.18, -.12), C0 + V(.10, .13, .12), .0042, tris, mat, 1., imp, angle=80); q = m.P - C0; N = vnormals(m.P, m.F); w = ss(-.115, -.09, q[:, 1]) * ss(.0, .05, q[:, 2]) * .88; S_ = unit(np.stack([q[:, 0] * 1.05, q[:, 1] * .55 + .006, q[:, 2] + .015], 1)); n = unit(N * (1 - w)[:, None] + S_ * w[:, None]); m.x['cn'] = np.ones(len(m.P)); m.x['cx'], m.x['cy'], m.x['cz'] = n.T
    m.W = skin(sk, m.P, [('head', C0 + V(0, -.02, 0), C0 + V(0, .05, 0), .085), ('neck', sk.p('neck') + V(0, .01, 0), sk.p('neck') + V(0, .045, 0), .045), ('chest', V(0, 1.40, -.02), V(0, 1.43, -.02), .05)], .05); return m
def lock(pts, w, mat, th=.42, nv=9, nu=3, taper=(.35, .95, 1., .78, .42, .02), up=(0, 0, 1), t0=0., t1=0., k=.75, cen=None):
    m = strand([np.asarray(p, float) for p in pts], w, th, nu, nv, mat, taper=taper, up=up); m.x['ht'] = lerp(t0, t1, m.v); return cust(m, C0 + V(0, .0, -.01) if cen is None else cen, k=k)
def hairs(sk, mat):
    c = C0; L = lambda *p: [c + V(*q) for q in p]; o = []; H = sk.one
    def hs(P):
        q = P - c; a = mirX(q); d = ell(a, (0, .031, -.017), (.0870, .0975, .1030)); d = smax(d, -ell(a, (0, -.048, .110), (.0775, .128, .100)), .010); d = smax(d, -ell(a, (.10, -.085, .030), (.050, .080, .055)), .012); d = smax(d, -(a[:, 1] + .060 - .42 * (a[:, 2] + .09)), .006)
        r = q - V(0, .100, -.100); an = np.arctan2(r[:, 0], r[:, 1] * .5 + r[:, 2]); d = d + .0020 * np.cos(an * 16) * ss(.02, .06, np.linalg.norm(r, axis=1)); return smin(d, cap(q, (0, .085, -.085), (0, .125, -.135), .030, .026), .025)
    cp = sculpt(hs, c + V(-.12, -.13, -.18), c + V(.12, .17, .12), .0062, 1000, mat, 1.1); cp.x['ht'] = np.zeros(len(cp.P)); cust(cp, c + V(0, .01, -.015), k=.6); cp.W = H(len(cp.P), 'head'); o.append(cp)
    B = [  # 刘海：大块、尖锐、不对称偏分
        (L((.018, .124, .012), (-.010, .112, .080), (-.036, .066, .106), (-.054, .020, .101), (-.060, -.006, .094)), .050, (.2, .3, 1)), (L((.014, .126, -.005), (-.034, .112, .062), (-.068, .062, .084), (-.087, .004, .066), (-.092, -.050, .055)), .050, (-.5, .3, 1)), (L((.018, .124, .016), (.006, .110, .088), (-.008, .070, .110), (-.018, .034, .109), (-.019, .014, .106)), .030, (0, .2, 1)),
        (L((.024, .124, .010), (.044, .110, .074), (.066, .064, .096), (.078, .014, .083), (.079, -.012, .075)), .046, (.3, .3, 1)), (L((.022, .125, -.005), (.058, .106, .048), (.085, .050, .064), (.094, -.010, .052), (.093, -.062, .046)), .046, (.7, .3, 1)), (L((.020, .124, .014), (.026, .114, .086), (.040, .078, .108), (.053, .044, .104)), .026, (.1, .2, 1))]
    for p, w, up in B: m = lock(p, w, mat, .36, 8, 3, (.30, .95, 1., .80, .45, .02), up); m.W = H(len(m.P), 'head'); o.append(m)
    for sg, sd, l in ((1, 'l', 1.), (-1, 'r', .72)):       # 鬓边长束
        for dx, dz, w, k in ((0, 0, .034, 1.), (.004, -.018, .024, .80)): m = lock(L((sg * .076, .066, .016 + dz), (sg * (.094 + dx), .0, .018 + dz), (sg * (.096 + dx), -.10 * l * k, .022 + dz), (sg * .090, -.22 * l * k, .034 + dz), (sg * .080, -.345 * l * k, .046 + dz)), w * .85, mat, .45, 9, 3, (.3, .9, 1, .85, .5, .02), (sg, 0, .35), 0., .92, .5); cw(sk, m, 'lk_' + sd, 'head', .12); o.append(m)
    # 高束长马尾：主束 + 分叉尖梢
    rg = np.random.RandomState(11); T = [chn(sk, n)['pts'] for n in ('tl', 'tc', 'tr')]; root = c + V(0, .108, -.112)
    for i, (x, dz, l, w, t) in enumerate([(0, -.022, 1.03, .100, 1), (-.75, -.008, .94, .082, 1), (.75, -.010, .98, .082, 1), (-.35, .020, .86, .078, 1), (.38, .022, .90, .078, 1), (1.25, .010, .74, .052, .9), (-1.25, .012, .70, .052, .9), (0, .034, .72, .070, .9), (.95, -.024, .60, .040, .75), (-.95, -.026, .64, .040, .75)]):
        p = [root, c + V(x * .018, .150, -.158 + dz * .3)]
        for j in range(1, 6): s_ = lerp(.0, 1, l) if j == 5 else 1; q = T[1][j].copy(); y = c[1] + .13 - (c[1] + .13 - q[1]) * l; q[1] = y if j > 1 else q[1]; q[0] += x * (.030 + .013 * j) + .012 * rg.randn() * (j > 2) + (.016 * np.sin(i * 2.1 + j) if j > 2 else 0); q[2] += dz * (.6 + .2 * j) + .010 * rg.randn() * (j > 2); p.append(q)
        m = lock(p, w, mat, .62, 11, 3, (.34, .95, 1.12, 1.16, 1.06, .80, .03), (0, .25, -1), 0., t, .35, c + V(0, -.3, -.12)); ctr = T[1]; best = np.full(len(m.P), 9.); v = np.zeros(len(m.P))
        for k in range(5): d = ctr[k + 1] - ctr[k]; tt = np.clip((m.P - ctr[k]) @ d / (d @ d), 0, 1); e = np.linalg.norm(m.P - ctr[k] - tt[:, None] * d, axis=1); z = e < best; v[z] = (k + tt[z]) / 5; best[z] = e[z]
        m.W = cols(sk, m.P, [chn(sk, n)['ids'] for n in ('tr', 'tc', 'tl')], 'head', v, .06, np.clip(m.P[:, 0] / .055 + 1, 0, 1.999)); o.append(m)
    return o
def chn(sk, n): return next(c for c in sk.chains if c['name'] == n)
def cw(sk, m, name, base, top=.12):
    c = chn(sk, name); p = c['pts']; n = len(p) - 1; best = np.full(len(m.P), 9.); v = np.zeros(len(m.P))
    for k in range(n): d = p[k + 1] - p[k]; t = np.clip((m.P - p[k]) @ d / (d @ d), 0, 1); e = np.linalg.norm(m.P - p[k] - t[:, None] * d, axis=1); q = e < best - 1e-9; v[q] = (k + t[q]) / n; best[q] = e[q]
    m.W = cols(sk, m.P, [c['ids']], base, v, top, np.zeros(len(m.P))); return m
# ================= 身 =================
def torso(sk):
    U, E, W = sk.p('uparm_l'), sk.p('foarm_l'), sk.p('wrist_l')
    def f(P, arms=True):
        Q = mirX(P); d = ell(Q, (0, 1.275, -.010), (.120, .155, .084)); d = smin(d, ell(Q, (.048, 1.292, .054), (.055, .053, .047)), .030); d = smin(d, ell(Q, (0, 1.115, -.004), (.088, .13, .069)), .05); d = smin(d, ell(Q, (0, .985, -.010), (.136, .100, .097)), .06); d = smin(d, path(Q, [(0, 1.432, -.022), (.065, 1.414, -.018), U + V(-.004, -.006, 0)], [.038, .032, .0325], .03), .035)
        return smin(d, path(Q, [U, lerp(U, E, .5), E, lerp(E, W, .35), W], [.0330, .0300, .0258, .0270, .0205], .02), .022) if arms else d
    return f
def legs(sk, mat, tris=900):
    def f(P):
        Q = mirX(P); H, K, A_ = sk.p('thigh_l'), sk.p('shin_l'), sk.p('foot_l'); d = ell(Q, (0, .975, -.010), (.134, .085, .096)); d = smin(d, path(Q, [H, lerp(H, K, .4), K + V(0, .02, 0), K - V(0, .05, .004), lerp(K, A_, .35), lerp(K, A_, .8)], [.069, .060, .0415, .0385, .037, .026], .02), .03); return smax(d, K[1] - .035 - Q[:, 1], .004)
    m = sculpt(f, (-.24, .22, -.16), (.24, 1.07, .16), .011, tris, mat, .8); m.W = smoothW(m, skin(sk, m.P, [('hips', V(0, .98, 0), V(0, 1.02, 0), .12)] + leg_segs(sk, 'l')[1:3] + leg_segs(sk, 'r')[1:3], .075), 3); return m
def bootm(name, main, shade, dark, edge, em=.7):
    """靴面：月白筒、墨青火焰形鞋帮与底、金线勾边、后缝"""
    def f(c):
        P = c.P; ax = np.abs(P[:, 0]); y = P[:, 1]; z = P[:, 2]; n = fbm(P, (14, 5, 14), 2, 5); b = np.broadcast_to(np.array(main, float), (c.n, 3)); b = mix(b, shade, ss(.06, .20, n) * .30); fl = np.abs(P[:, 0] - np.sign(P[:, 0]) * .10) - .0035 - .010 * np.clip((y - .30) / .15, 0, 1); b = mix(b, edge, ss(.0015, -.0015, fl) * (z > -.02) * ss(.10, .13, y) * .9); q = np.clip((z + .06) / .22, 0, 1)
        ln = y - (.030 + .050 * np.exp(-((q - .18) / .14) ** 2) + .034 * ss(.55, 1., q) + .0); b = mix(b, dark, ss(.001, -.001, ln)); e = ss(.0022, .0010, np.abs(ln - .0012)); b = mix(b, edge, e); b = mix(b, np.array(dark) * .5, ss(.013, .011, y)); return dict(col=b, rough=np.full(c.n, .5), metal=e * em)
    return MT.reg(name, f)
def bootj(sk, m1, m2, mg, tris=700):
    """长靴：收腿、微跟、翻折尖口。靴口藏在护膝翻边内"""
    A_, K_, B = sk.p('foot_l'), sk.p('shin_l'), sk.p('toe_l'); d_ = unit(V(B[0] - A_[0], 0, B[2] - A_[2])); p = lambda q, y: V(A_[0], y, A_[2]) + d_ * q
    def f(P): q = path(P, [p(-.026, .046), p(.030, .047), p(.080, .031), p(.142, .017)], np.array([.0265, .0275, .0235, .0105]), .02); q = smin(q, cap(P, p(-.034, .010), p(-.032, .045), .0135, .021), .010); q = smin(q, path(P, [A_ + V(0, .01, -.004), lerp(A_, K_, .20), lerp(A_, K_, .58) + V(0, 0, -.006), lerp(A_, K_, 1.02)], [.0275, .0275, .0415, .0415], .03), .025); return smax(smax(q, -P[:, 1] + .001, .004), P[:, 1] - lerp(A_, K_, .985)[1], .004)
    m = sculpt(f, A_ + V(-.09, -.09, -.10), A_ + V(.10, .47, .20), .0065, tris, m1, 1.); o = [m]; g = np.linspace(0, 2 * np.pi, 16, endpoint=False); Q = []; fr = lambda a: max(0, np.cos(a)) ** 4
    for t in (0, .45, 1): Q.append(np.array([lerp(A_, K_, .905) + V(np.sin(a) * lerp(.0620, .0515, t), lerp(.050 + .070 * fr(a), -.052 - .050 * fr(a), t), np.cos(a) * lerp(.0620, .0515, t) + .003) for a in g]))
    o += [strap(f, [lerp(A_, K_, h_) + V(np.sin(a) * .06, .03 * max(0, np.cos(a)) ** 2, np.cos(a) * .06) for a in np.linspace(0, 2 * np.pi, 10, endpoint=False)], w_, .004, .001, 12, mg, closed=True, cross=3) for h_, w_ in ((.17, .009), (.80, .013))]; m = join(o); r = m.mirror(); m.W = skin(sk, m.P, leg_segs(sk, 'l')[2:], .035); r.W = skin(sk, r.P, leg_segs(sk, 'r')[2:], .035); return [m, r]
def panel(sk, name, a, L, w, mo, mi, tip=.10, nv=9, cross=5, off=0., prof=(.55, .85, 1., .92, .55), skew=0., flare=1., bow=.010, top=.10, th=.0045, y0=0.):
    """裙片：燕尾尖梢，绑到自己的链"""
    a = R2(a); x = np.linspace(0, 1, nv); y = np.linspace(-1, 1, cross); Q = np.zeros((nv, cross, 3)); wd = interp(np.linspace(0, 1, len(prof)), prof, x) * w / 2; N0 = V(np.sin(a), 0, np.cos(a)); T0 = V(np.cos(a), 0, -np.sin(a)); n0 = 1.
    for i, t in enumerate(x): c = surf(a, t, L, flare) + N0 * (off + .004) + V(0, y0, 0); cur = .5 * min(1, 1.4 - t); rr = .13 + .36 * L * t; Q[i] = c + np.stack([(T0 * (u * wd[i]) - N0 * ((u * wd[i]) ** 2 / (2 * rr)) + N0 * (bow * np.cos(u * 6.) * t) + V(0, -tip * (1 - abs(u)) ** 1.2 * t ** 5 - skew * u * t ** 3, 0)) for u in y])
    ms = shell(Q, th, mo, mi, densin=.6, flip=True)
    for i, m in enumerate(ms):
        if i < 2: d = np.minimum((1 - m.v) * (L + tip * .5), np.minimum(m.u, 1 - m.u) * w * np.interp(m.v, np.linspace(0, 1, len(prof)), prof)); m.x['hem'] = np.maximum(d, 1e-4)
        cw(sk, m, name, 'hips', top)
    return join(ms)
def capeh(sk, f, mo, mi, a0=16, a1=212, ln=(.12, .20, .44), nu=19, n=7, off=.012, seed=0):
    """不对称短披：自右前襟绕左肩至背后，后长前短，尖角下摆"""
    a = R2(np.linspace(a0, a1, nu)); Q = np.zeros((n, nu, 3)); u = np.linspace(0, 1, nu); l = np.interp(u, [0, .32, .62, .85, 1.], [ln[0], ln[1] * 1.05, ln[1] * 1.45, ln[2], ln[2] * .55]); 
    for i in range(n):
        t = i / (n - 1); wx = lerp(.052, .205, t ** .62); wz = lerp(.050, .150, t ** .62); Q[i] = np.stack([np.sin(a) * wx, 1.452 - l * t ** 1.25 - .022 * np.maximum(0, np.sin(u * np.pi * 5)) * t ** 3, np.cos(a) * wz - .018], 1)
    P = Q.reshape(-1, 3); P = P + sgrad(f, P, .004) * np.maximum(off - f(P), 0)[:, None]; Q = P.reshape(Q.shape); ms = shell(Q, .005, mo, mi, densin=.6, flip=True); segs = [('chest', V(0, 1.24, 0), V(0, 1.42, -.01), .085), ('clav_l', sk.p('clav_l'), lerp(sk.p('clav_l'), sk.p('uparm_l'), .9), .05), ('uparm_l', sk.p('uparm_l'), sk.p('foarm_l'), .045), ('clav_r', sk.p('clav_r'), lerp(sk.p('clav_r'), sk.p('uparm_r'), .9), .05)]
    for i, m in enumerate(ms):
        if i < 2: m.x['hem'] = np.maximum(np.minimum((1 - m.v) * np.interp(m.u, u, l), np.minimum(m.u, 1 - m.u) * .55), 1e-4)
        W1 = smoothW(m, skin(sk, m.P, segs, .09), 2); vv = np.clip((1.32 - m.P[:, 1]) / .30, 0, 1); an = np.degrees(np.arctan2(m.P[:, 0], m.P[:, 2] + .018)) % 360; uu = np.interp(an, [70, 125, 172], [0, 1, 1.999]); W2 = cols(sk, m.P, [chn(sk, k)['ids'] for k in ('cp0', 'cp1', 'cp2')], 'chest', vv, .05, uu); q = ss(.0, .35, vv) * ss(55, 80, an) * (an < 280); m.W = W1 * (1 - q)[:, None] + W2 * q[:, None]
    return join(ms)
def sleeve(sk, mo, mi):
    """左侧单袖：肘下绽开的长尖广袖"""
    S, E, W = sk.p('uparm_l'), sk.p('foarm_l'), sk.p('wrist_l'); n, nu = 9, 16; s = np.linspace(.50, 1.88, n); Q = np.zeros((n, nu, 3)); g = np.linspace(0, 2 * np.pi, nu, endpoint=False)
    for i, x in enumerate(s):
        t = i / (n - 1); c = lerp(S, E, x) if x < 1 else lerp(E, W, x - 1); T = unit(lerp(unit(E - S), unit(W - E), ss(.8, 1.2, x))); dn = unit(V(0, -1, 0) - T * -T[1]); sd = np.cross(T, dn); r = lerp(.0345, .066, t ** 1.7); dw = .40 * t ** 2.2 * np.clip(np.cos(g), 0, 1) ** 2.6; w = r * (1 - .25 * t * np.clip(np.cos(g), 0, 1)); Q[i] = c + dn * ((np.cos(g) * r + dw)[:, None]) + sd * ((np.sin(g) * w)[:, None]) - T * (dw * .28)[:, None]
    ms = shell(Q, .0045, mo, mi, closed=True, densin=.6)
    for m in ms[:2]: m.x['hem'] = np.maximum((1 - m.v) * .36, 1e-4)
    m = join(ms); W1 = skin(sk, m.P, arm_segs(sk, 'l'), .06); ch = chn(sk, 'slv'); p0 = ch['pts'][0]; vv = np.clip((p0[1] + .01 - m.P[:, 1]) / (p0[1] - ch['pts'][-1][1]), 0, 1); q = ss(.0, .30, vv) * ss(.45, .8, m.v); W2 = cols(sk, m.P, [ch['ids']], 'foarm_l', vv, .05, np.zeros(len(m.P))); m.W = W1 * (1 - q)[:, None] + W2 * q[:, None]; return m
def outfit(sk, t):
    """t=2 仙光华装 / t=1 素装(少披、少金、短摆)"""
    p = f'j{t}_'; rich = t == 2; f = torso(sk); fb = lambda P: f(P, False)
    W_ = silk(p + 'white', MOON, SHADE, (1., 1., 1.), trims=(), fold=.5); G = gold(p + 'gold') if rich else gold(p + 'gold', (.62, .58, .50), (.28, .24, .22)); K = silk(p + 'ink', INK, INKS, INKL, fold=.7, trims=[(0, .0045, GOLD, .7)] if rich else [(0, .004, (.45, .50, .55), .2)]); R = silk(p + 'red', CIN, (.62, .075, .085), (.98, .36, .22), fold=.5)
    def suit(c):      # 贴身上衣：月白身，墨青胁线与下摆，右窄袖
        x, y, z = c.P.T; n = fbm(c.P, (16, 5, 16), 2, 3); b = np.broadcast_to(np.array(MOON), (c.n, 3)); b = mix(b, SHADE, ss(.08, .22, n) * .34); b = mix(b, SHADE, ss(1.262, 1.240, y) * ss(.02, .07, z) * (np.abs(x) < .11) * ss(1.17, 1.22, y) * .55); side = ss(.004, -.004, .083 + .10 * np.clip(y - 1.12, 0, 1) - np.abs(x)) * (np.abs(x) < .150) * (y < 1.355) * (np.abs(z) < .06 + .02 * (z < 0)); b = mix(b, INK, side); b = mix(b, GOLD, ss(.0028, .0014, np.abs(.083 + .10 * np.clip(y - 1.12, 0, 1) - np.abs(x))) * (np.abs(x) < .15) * (y < 1.355) * (np.abs(z) < .075) * .9 * rich); return dict(col=b, rough=np.full(c.n, .5))
    MT.reg(p + 'suit', suit); bd = sculpt(lambda P: smax(smax(f(P), P[:, 1] - 1.492, .004), .985 - P[:, 1], .004), (-.52, .96, -.14), (.52, 1.49, .16), .0100, 1900, M_(p + 'suit'), 1.0); bd.W = body_w(sk, bd.P, bd); r = [bd]
    for off, sg, mm in ((.002, -1, W_ if rich else R), (.0065, 1, K)):       # 交领
        k = strap(fb, [V(0, 1.502, -.064), V(sg * .036, 1.500, -.040), V(sg * .048, 1.462, .012), V(sg * .036, 1.385, .064), V(-sg * .012, 1.245, .09), V(-sg * .066, 1.130, .07)], .034, .006, off, 14, mm, cross=4, dens=1.3); k.x['hem'] = np.maximum(np.minimum(k.v, 1 - k.v) * .034, 1e-4); k.W = body_w(sk, k.P, None); r.append(k)
    nk = tube([V(0, 1.466, -.031), V(0, 1.488, -.029), V(0, 1.514, -.026)], [.058, .0485, .0445], 14, W_, 1.4); nk.W = skin(sk, nk.P, [('chest', V(0, 1.40, -.02), V(0, 1.45, -.02), .05), ('neck', sk.p('neck'), sk.p('neck') + V(0, .05, 0), .05)], .04); r.append(nk); ne = tube([V(0, 1.507, -.0265), V(0, 1.517, -.0258)], [.0462, .0455], 14, K if not rich else R, 1.4); ne.W = sk.one(len(ne.P), 'neck'); r.append(ne)
    ring = lambda y, a=.13: [V(np.sin(q) * a, y + .008 * np.cos(q), np.cos(q) * a * .8) for q in np.linspace(0, 2 * np.pi, 12, endpoint=False)]
    for y, w, off, mm, h in ((1.075, .098, .004, K, 1), (1.100, .013, .013, R, 0), (1.052, .013, .013, R, 0)): s = strap(fb, ring(y), w, .006, off, 20, mm, cross=4, closed=True, dens=1.3); s.x['hem'] = np.maximum(np.minimum(s.v, 1 - s.v) * w, 1e-4) if h else np.full(len(s.P), 9.); s.W = skin(sk, s.P, torso_segs(sk)[:3], .07); r.append(s)
    cl = join([lathe([(.030, -.004), (.031, .004), (.024, .010), (.012, .012), (0, .010)], 8, G, 1.6).tf(sc=(1.25, 1, .8)).tf(rot('x', 90)).tf(t=V(0, 1.080, .092))] + [tube([V(sg * .040, 1.080, .084), V(sg * .066, 1.094, .071), V(sg * .092, 1.082, .044)], [.007, .0055, .001], 5, G, 1.3) for sg in (1, -1)]); cl.W = skin(sk, cl.P, torso_segs(sk)[:3], .07); r.append(cl)
    # 裙裾：前短后长，里层月白渐墨→烬，外层墨青短片
    gT = [(0, MOON, SHADE), (.28, (.90, .955, .985), (.66, .78, .94)), (.62, AZ, AZS), (1., (.10, .47, .70), (.06, .32, .56))]; TL = silk(p + 'tail', MOON, grad=gT, trims=[(0, .0055, GOLD if rich else (.5, .5, .5), .7 * rich)] + ([(.012, .0145, GOLD, .7)] if rich else []), mot=(.17, (.90, .98, 1.), .62, .30) if rich else None, vfold=2.); FR = silk(p + 'front', MOON, SHADE, trims=[(0, .005, GOLD, .7), (.010, .024, INK, 0)] if rich else [(0, .018, INK, 0)], vfold=2.); LN = silk(p + 'lin', (.66, .89, .95) if rich else (.72, .80, .90), (.42, .69, .87) if rich else (.50, .60, .78), fold=.5)
    VE = silk(p + 'veil', (.93, .98, 1.), grad=[(0, (.97, .985, 1.), (.80, .86, .97)), (.50, (.86, .955, .99), (.70, .84, .96)), (.86, (.62, .87, .95), (.46, .74, .90)), (1., AZ, AZS)], trims=[(0, .0045, GOLD, .7)] if rich else [(0, .006, INK, 0)], mot=(.15, (1., 1., 1.), .55, .45) if rich else None, vfold=2.)
    L = {n: l for n, _, l, _ in PANELS}; s_ = 1. if rich else .80
    r += [panel(sk, 'pbc', 180, L['pbc'] * s_, .25, TL, LN, .14, 11), panel(sk, 'pbl', 132, L['pbl'] * s_, .235, TL, LN, .13, 11, skew=.05), panel(sk, 'pbr', -132, L['pbr'] * s_, .235, TL, LN, .13, 11, skew=-.05), panel(sk, 'psl', 64, L['psl'] * s_, .30, VE, LN, .12, 12, off=.004, skew=.10, cross=6, bow=.016, prof=(.50, .74, .98, 1.12, .84)), panel(sk, 'psr', -64, L['psr'] * s_, .30, VE, LN, .12, 12, off=.004, skew=-.10, cross=6, bow=.016, prof=(.50, .74, .98, 1.12, .84))]
    r += [panel(sk, 'pfr', -24, L['pfr'], .150, FR, LN, .07, 7, off=.007), panel(sk, 'pfl', 26, L['pfl'], .165, FR, LN, .09, 7, off=.012, skew=.03)]
    r += [panel(sk, 'psl', 92, .34, .170, K, LN, .09, 7, off=.016, skew=.04), panel(sk, 'psr', -92, .30, .170, K, LN, .08, 7, off=.016, skew=-.04), panel(sk, 'pbl', 150, .40, .165, K, LN, .10, 7, off=.016, skew=.03), panel(sk, 'pbr', -150, .40, .165, K, LN, .10, 7, off=.016, skew=-.03)]
    # 朱砂系带与玉佩
    q = chn(sk, 'sash')['pts']; r += [cw(sk, ribbon([q[0] + V(d, 0, .012), q[1] + V(d * 1.6, 0, .014), q[2] + V(d * 2.2, 0, .012), q[3] + V(d * 2.6, l, .012)], .026, 9, R, taper=(.6, 1, 1, 1.15), up=(.4, 0, 1), bow=.003, th=.003), 'sash', 'hips', .06) for d, l in ((0, 0), (.020, .10))]; kn = tube([q[0] + V(-.020, .016, .008), q[0] + V(0, .004, .020), q[0] + V(.020, -.010, .010)], [.007, .014, .007], 7, R); kn.W = sk.one(len(kn.P), 'hips'); r.append(kn)
    if rich: J = flat(p + 'jade', (.45, .80, .68), .25, (.06, .15, .11)); j = join([lathe([(.012, -.004), (.024, -.004), (.026, 0), (.024, .004), (.012, .004), (.012, -.004)], 12, J, 1.5).tf(rot('x', 90)).tf(t=q[1] + V(-.028, .03, .010)), tube([q[0] + V(-.012, 0, .01), q[1] + V(-.028, .055, .010)], [.0025, .0025], 4, R)]); cw(sk, j, 'sash', 'hips', .06); r.append(j)
    S_, E_ = sk.p('uparm_l'), sk.p('foarm_l'); ar = join([tube([lerp(S_, E_, .47), lerp(S_, E_, .50), lerp(S_, E_, .53), lerp(S_, E_, .56)], [.0365, .0385, .0385, .0365], 10, G, 1.3)]); ar.W = sk.one(len(ar.P), 'uparm_l'); r.append(ar)
    r.append(sleeve(sk, silk(p + 'slv', MOON, grad=[(0, MOON, SHADE), (.40, (.92, .96, .99), (.68, .79, .95)), (.80, AZ, AZS), (1., (.16, .54, .75), (.08, .36, .60))], trims=[(0, .005, GOLD, .7), (.012, .030, INK, 0)] if rich else [(0, .020, INK, 0)], fold=.55), LN))
    sh = []
    if rich:
        CP = silk(p + 'cape', INK, grad=[(0, (.10, .44, .67), INKS), (.55, (.20, .60, .79), (.10, .40, .64)), (1., AZ, AZS)], trims=[(0, .0055, GOLD, .7), (.013, .0155, GOLD, .7)], mot=(.12, (.90, .98, 1.), .55, .1), fold=.8); sh.append(capeh(sk, f, CP, LN)); cx = V(.030, 1.418, .078); b_ = lathe([(.018, -.003), (.020, .004), (.013, .009), (0, .011)], 8, G, 1.6).tf(rot('x', 68)).tf(rot('y', 14)).tf(t=cx); b_.W = sk.one(len(b_.P), 'chest'); cd = strap(f, [cx, V(-.03, 1.425, .07), V(-.075, 1.455, .02), V(-.070, 1.46, -.05), V(.0, 1.44, -.10), V(.05, 1.43, -.09)], .011, .006, .009, 12, R, cross=3); cd.W = body_w(sk, cd.P); sh.append(cd); sh.append(b_)
    else: s = strap(f, [V(.150, 1.44, -.01), V(.09, 1.40, .07), V(-.03, 1.26, .10), V(-.10, 1.16, .05), V(-.04, 1.26, -.10), V(.10, 1.42, -.07)], .020, .005, .010, 16, K, cross=3, closed=True); s.W = body_w(sk, s.P); sh.append(s)
    if rich:
        SF = silk(p + 'scarf', AZ, grad=[(0, (.95, .98, 1.), SHADE), (.35, (.72, .92, .97), (.52, .76, .92)), (.75, (.36, .76, .89), (.20, .56, .80)), (1., (.98, .62, .36), (.86, .36, .20))], fold=.4)
        for sg, sd in ((1, 'l'), (-1, 'r')):
            q = chn(sk, 'sf_' + sd)['pts']; q = [*q[:6], q[6] + (0 if sg > 0 else V(-.03, .06, .02))]; r.append(cw(sk, ribbon(q, .090, 19, SF, taper=(.35, .8, 1., 1.05, .95, .25), up=(sg * .5, .2, -1), bow=.010, th=.003), 'sf_' + sd, 'chest', .04))
    # 右臂护腕(窄袖) 左臂细护腕
    E, W = sk.p('foarm_l'), sk.p('wrist_l'); mk = lambda a, b, r0, r1, m, n=4: tube([lerp(E, W, x) for x in np.linspace(a, b, n)], np.linspace(r0, r1, n), 10, m, 1.3, True, up=(0, 0, 1)); rg = join([mk(.28, .98, .0385, .0290, K, 5), mk(.24, .31, .0410, .0400, G, 3), mk(.90, 1.0, .0315, .0300, G, 3)] + [tube([lerp(E, W, .42 + .10 * k) + rot(unit(W - E), x) @ (np.cross(unit(W - E), V(0, 1, 0)) * (.0375 - .0012 * k)) for x in np.linspace(0, 360, 9)], [.0028] * 9, 4, R) for k in range(4)]); br = rg.mirror(); br.W = sk.one(len(br.P), 'foarm_r'); lf = mk(.55, 1.0, .0320, .0280, K, 4); lf.W = sk.one(len(lf.P), 'foarm_l')
    # 冠簪、飘带
    c = C0 + V(0, .118, -.128); ax = rot('x', -52); cr = [lathe([(.026, -.014), (.034, -.012), (.0355, 0), (.032, .010), (.028, .016)], 12, G, 1.5).tf(ax, c), tube([c + V(-.105, .010, .0), c + V(0, .004, 0), c + V(.085, -.006, 0)], [.0022, .0036, .0030], 5, G)]
    if rich:
        for sg in (1, -1):
            for j_, (l, up, w) in enumerate(((.118, .056, .0125), (.096, .026, .0105), (.070, .002, .008))):       # 鹤翼三翎，向后上掠
                p_ = [c + ax @ V(sg * .022, .0, .026) + V(0, 0, 0), c + V(sg * (.040 + .1 * l), .014 + up * .5, .020), c + V(sg * (.048 + .35 * l), .020 + up * 1.1, -.012 - .25 * l), c + V(sg * (.046 + .42 * l), .026 + up * 1.7, -.03 - .62 * l)]; cr.append(strand(p_, w * 2, .32, 2, 6, G, taper=(.5, 1., .7, .04), up=(sg, .3, 0)))
        cr.append(strand([c + ax @ V(0, -.004, .030), c + V(0, .034, .030), c + V(0, .062, .012)], .017, .4, 2, 5, G, taper=(.7, 1., .5, .03), up=(0, .3, 1)))
        cr.append(lathe([(.009, -.002), (.010, .004), (0, .009)], 8, flat(p + 'gem', (.95, .30, .12), .2, (.55, .12, .03)), 1.5).tf(rot('x', 38)).tf(t=c + V(0, .022, .030)))
    m = join(cr); m.W = sk.one(len(m.P), 'head'); cr = [m]
    for sg, sd in ((1, 'l'), (-1, 'r')): q = chn(sk, 'rb_' + sd)['pts']; k_ = 1. if rich else .75; cr.append(cw(sk, ribbon([q[0], lerp(q[0], q[1], 1), lerp(q[1], q[2], k_), lerp(q[1], q[3], k_), lerp(q[1], q[4], k_)], .024, 13, R, taper=(.45, .9, 1, 1, 1.1), up=(0, .2, -1), bow=.004, th=.0028), 'rb_' + sd, 'head', .04))
    return dict(robe=join(r), shoulder=join(sh), bracer=join([br, lf]), boots=join(bootj(sk, bootm(p + 'boot', LEG, LEGS, (.06, .24, .42), GOLD if rich else (.70, .80, .90), .7 if rich else 0.), silk(p + 'cuff', INK, INKS, trims=[(0, .0045, GOLD if rich else (.5, .5, .5), .6)]), G)), crown=join(cr))
def build(fast=False, tiers=(2,)):
    sk, hu = rig_j(); facemat('jskin'); hairm('jhair'); LG = silk('jleg', LEG, LEGS, (.26, .62, .80), fold=.35); hd = head(sk, M_('jskin')); hands = [hand_mesh(sk, sd, 420, M_('jskin'), s=.86, dens=1., thick=.86) for sd in 'lr']
    base = dict(head=hd, body=join(hands + [legs(sk, LG)]), hair=join(hairs(sk, M_('jhair')))); S = 512 if fast else 1024; at = []
    a = Atlas('jian_head', S, q=90, ao=.0); fh = finalize(base['head']); a.parts = [fh]; a.bake(ground=False, aores=128); at.append((a, dict(head=fh)))
    fin = {k: finalize(base[k]) for k in ('body', 'hair')}; a = Atlas('jian_base', S, ao=.25); a.parts = list(fin.values()); a.bake(occ=[fh], aodist=.10, ground=False); at.append((a, fin))
    for t in tiers: T = {f'{k}_t{t}': finalize(m) for k, m in outfit(sk, t).items()}; a = Atlas(f'jian_t{t}', S, ao=.35); a.parts = list(T.values()); a.bake(occ=[fin['body']], aodist=.14, ground=False); at.append((a, T))
    return sk, hu, at
if __name__ == '__main__':
    t0 = time.time(); sk, hu, at = build(FAST, (1, 2)); import jian_clips as JC; print('geo', time.time() - t0, flush=True)
    meta = dict(attach=dict(weapon='hand_r', sheath='back'), shade='toon', tiers=dict(common=['body', 'head', 'hair'], parts=['robe', 'shoulder', 'bracer', 'boots', 'crown'], pattern='{part}_t{1..2}'))
    export('hero_sword', at, sk, hu, JC.clips(), 1.76, .34, meta=meta, sockets=['hand_r', 'hand_l', 'head', 'back', 'chest', 'foot_l', 'foot_r']); print('total', time.time() - t0, flush=True)
