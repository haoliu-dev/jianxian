"""幕三(光影节奏)：断天雪岭 snow_* / 崩坏天宫 sky_* / 司命殿 fate_*。 run.sh env_act3.py [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import env_lib as L_
from env_lib import *
if __name__ == '__main__': bright(dict(TOWN, tig=((.96, .68, .22), .42), jw=((.92, .91, .89), .28), jwp=((.90, .88, .88), .28), stn=((.60, .67, .78), .40), wr=((.80, .22, .14), .38), pq_tm=None, pq_sm=None, ink=((.17, .15, .20), .5), inkb=((.20, .17, .22), .5), win_gd=None))
import env_act2 as A2
from env_act2 import flat, ramp, faceup, A3, glowbark, foliage, canopy, step, EV
from env_vale import trunk
RKP = EV.paintbark('bk3p', (.24, .18, .20), (.42, .32, .32), (.62, .50, .46), 4001); E_ = {}
def env(f): E_[f.__name__] = f; return f
U = 6.283185
# ---------- 共用 ----------
def snowon(name, base, th=.45, seed=4011, amt=.40, fq=1.5):
    """朝上的面积雪：雪边圆润，凹处偏蓝"""
    b0 = MATS[base]
    def f(c): o = dict(b0(c)); n = fbm(c.P, fq, 3, seed); s = ss(th - .05, th + .07, c.N[:, 1] + amt * n); t = np.clip(.55 + .5 * n + .35 * (c.N[:, 1] - .6) + .25 * c.N[:, 0], 0, .999); sn = ramp(t, ((.66, .78, .94), (.82, .90, .98), (.95, .97, 1.), (1., 1., 1.)), .4); ed = ss(th - .16, th - .04, c.N[:, 1] + amt * n) * (1 - s); o['col'] = mix(np.clip(o['col'], 0, 1) * (1 - .25 * ed)[:, None], sn, s); o['rough'] = lerp(np.broadcast_to(o.get('rough', .8), c.n), .85, s); o['h'] = lerp(np.broadcast_to(o.get('h', 0.), c.n), .02, s); o['metal'] = np.broadcast_to(o.get('metal', 0.), c.n) * (1 - s); return o
    return MT.reg('lf_' + name, f)
SNW = MT.reg('lf_snw', lambda c: (lambda n: dict(col=ramp(np.clip(.50 + .45 * n + .30 * (c.N[:, 1] - .4) + .22 * c.N[:, 0] - .3 * np.clip(c.cav, 0, 1), 0, .999), ((.60, .74, .94), (.76, .86, .98), (.93, .96, 1.), (1., 1., 1.)), .35), rough=np.full(c.n, .88), h=n * .02))(fbm(c.P, 1.2, 3, 4013)))
rtiles('tig', (.62, .42, .12), seed=4021, moss=0, loss=.01); TIG = M_('tig'); TIGS = snowon('tigs', 'tig', .96, 4023, .9, .55); GD = flat('gd3', ((.46, .26, .12), (.78, .50, .18), (.96, .74, .30), (1., .92, .60)), 4025, 2.5, .36, None, .35); GDE = flat('gde3', ((.80, .46, .14), (1., .74, .28), (1., .94, .62)), 4026, 2.5, .36, ((1., .62, .20), .35), .2)
stone('jw', (.62, .61, .60), dark=(.42, .42, .46), moss=0, seed=4031, carve=joints(1.1, .42, .012, 1.2), lichen=0, crack=.25); stone('jwp', (.62, .61, .60), dark=(.42, .42, .46), moss=0, seed=4033, lichen=0, crack=.25); JW, JWP = M_('jw'), M_('jwp'); stone('stn', (.42, .46, .52), dark=(.20, .24, .32), moss=0, seed=4035, lichen=0, crack=.6); STN = M_('stn'); STNS = snowon('stns', 'stn', .52); JWS = snowon('jws', 'jwp', .62)
def _golden(ms_fn):
    """屋脊改用金色"""
    s0 = L_.S3; L_.S3 = GD
    try: return ms_fn()
    finally: L_.S3 = s0
def vor(pts, poly):
    """多边形内的 Voronoi 碎片(凸多边形裁剪)"""
    o = []
    for i, p in enumerate(pts):
        q = [np.array(a, float) for a in poly]
        for j, w in enumerate(pts):
            if i == j: continue
            m_, d = (p + w) / 2, w - p; s = [(a - m_) @ d for a in q]; r = []
            for k in range(len(q)):
                a, b, x, y = q[k], q[(k + 1) % len(q)], s[k], s[(k + 1) % len(q)]
                if x <= 0: r.append(a)
                if x * y < 0: r.append(a + (b - a) * x / (x - y))
            q = r
            if len(q) < 3: break
        if len(q) >= 3: o.append(np.array(q))
    return o
def prism(poly, y1, y0, top, side=None, gap=0., bev=.03, taper=.0, dens=1.):
    """多边形板：顶面+倒棱+侧壁"""
    q = np.asarray(poly, float); c = q.mean(0); d = q - c; n = np.linalg.norm(d, axis=1, keepdims=True) + 1e-6; q = c + d * np.maximum(1 - gap / n, .05); q = np.concatenate([q, q[:1]]); s = lambda k: c + (q - c) * k; y3 = lambda p, y: np.stack([p[:, 0], np.full(len(p), y), p[:, 1]], 1); k = 1 - bev / (n.mean() + 1e-6); a = faceup(grid(np.array([y3(s(.002), y1), y3(s(k), y1)]), top, dens)); b = grid(np.array([y3(s(k), y1), y3(s(1.), y1 - bev * .8), y3(s(1 - taper), y0)]), side if side is not None else top, dens * .8, False, False, 30)
    f = b.P[b.F[0]]; nn = np.cross(f[1] - f[0], f[2] - f[0]); g_ = f.mean(0) - V(c[0], 0, c[1]); b.F = b.F if nn @ g_ > 0 else b.F[:, ::-1]; return [a, b]
def blobp(R, n, seed, k=.08): return np.array([(np.sin(a) * R * (1 + k * np.sin(a * 3 + seed) + k * .7 * np.sin(a * 5 + 2 * seed)), np.cos(a) * R * (1 + k * np.sin(a * 3 + seed) + k * .7 * np.sin(a * 5 + 2 * seed))) for a in np.arange(n) / n * U])
def mound(R, h, seed, mat, tris=300, c=(0, 0, 0), res=.08): c = np.asarray(c, float); R = np.asarray(R, float); return sc(lambda P: ell(P, c + V(0, -.05, 0), (R[0], h, R[1])) - .10 * h * fbm(P, 1.6, 3, seed) - .05, c - V(R[0] + .3, .06, R[1] + .3), c + V(R[0] + .3, h + .35, R[1] + .3), res, tris, mat, .8)
# ============================== 断天雪岭 ==============================
def _bough(seed, n=17):
    """冷杉枝：中轴 + 两侧斜出的针叶束"""
    r = RS(seed); S = [[.4, 0, .4, .96, .016, 0, .45, .1]]
    for i in range(n):
        t = .04 + .90 * i / n; L = .37 * (1 - t) ** .75 + .05
        for g in (-1, 1): S.append([.4, t, .4 + g * L * r.uniform(.88, 1.05), min(.99, t + L * r.uniform(.50, .75)), .030, 1, r.uniform(.6, 1.), r.rand()])
    return S
SPB = []
for i, (a, b, t) in enumerate((((.08, .28, .32), (.14, .38, .38), (.24, .50, .46)), ((.22, .48, .48), (.44, .66, .68), (.80, .90, .96)), ((.72, .85, .95), (.95, .98, 1.), (1., 1., 1.)))): cards(f'lf_spb{i}', strokes(_bough(4040 + i), .8), a, b, t, 4044 + i, .95); SPB.append(M_(f'lf_spb{i}'))
SPC = MT.reg('lf_spc', lambda c: (lambda t: dict(col=ramp(t, ((.05, .20, .25), (.10, .32, .34), (.24, .48, .48), (.62, .78, .86))), rough=np.full(c.n, .95), h=c.u * 0))(np.clip(.32 + .5 * fbm(c.P, 3., 3, 4048) + .45 * c.N[:, 1], 0, .999)))
def spruce(H, R, r, m, rows, n=20, lean=0.):
    """层层下披的雪枝，每层上缘积雪"""
    trunk([([(0, -.1, 0), (lean * .3, H * .35, 0), (lean, H * .9, 0)], [.05 + H * .032, .03 + H * .022, .05])], m, RKP, 220, .06, seed=int(H * 10), rr=.35 + H * .06, roots=4); st = {}
    for i in range(rows):
        t = i / (rows - 1); y = lerp(H * .20, H * .90, t); q = R * (1 - t) ** .90 + .20; dy = H * .74 / rows; c = V(lean * t, y, 0); k = lathe([(q * .74, -dy * .55), (q * .50, dy * .10), (0, dy * 1.05)], 8, SPC, .5, 180).tf(None, c); m.append(k)
        for j, (e, oy, mt, ls) in enumerate(((.50, -.10, 0, 1.12), (.42, .12, 1, 1.02), (.30, .30, 2, .80))):
            N = max(5, int(n * (.45 + .55 * (1 - t)) * (1 - .12 * j)))
            for u in range(N):
                a = (u + .5 * j + r.uniform(-.18, .18)) / N * U + i; d = V(np.sin(a), 0, np.cos(a)); L = q * ls * r.uniform(.88, 1.1); w = max(.34, L * .62); p = c + d * q * .10 + V(0, oy * dy + dy * .25, 0); ax = unit(d + V(0, -e + .12, 0)); sd = unit(np.cross(ax, V(0, 1, 0)) + V(0, r.uniform(-.12, .12), 0)); K = dbl(card(p, sd, ax, w, L, SPB[mt], 3, .22, st.get(mt)), unit(V(0, 1, 0) + d * .75)); st.setdefault(mt, K); m.append(K)
@env
def snow_pine(): r = RS(4101); m = []; spruce(6.6, 1.95, r, m, 7, 13); m.append(mound((1.5, 1.4), .28, 4102, SNW, 180)); out('snow_pine', m, 1024, .5, ao=.3, q=84, col=.5, tall=True, sway=.03, use='雪松·大(高 6.8)')
@env
def snow_pine_b(): r = RS(4111); m = []; spruce(3.9, 1.25, r, m, 5, 11, .15); m.append(mound((.9, .85), .2, 4112, SNW, 120)); out('snow_pine_b', m, 512, .35, ao=.3, q=84, col=.35, tall=True, sway=.04, use='雪松·小(高 4)')
def _ice(c):
    """蓝冰：深色腹地 + 白霜边 + 冰下气泡纹"""
    R = np.hypot(c.P[:, 0], c.P[:, 2]) / 2.1; n = fbm(c.P, 1.3, 4, 4121); d1, d2, i = worley(c.P + .15 * n[:, None], 1.25, 4122); ln = ss(.05, .015, d2 - d1); t = np.clip(.18 + .62 * R ** 2.2 + .34 * n + .10 * (i - .5), 0, .999); b = ramp(t, ((.14, .50, .74), (.30, .68, .86), (.56, .84, .94), (.90, .97, 1.)), .35); b = mix(b, (.82, .95, 1.), ln * .45); bb = worley(c.P, 5.5, 4123); b = mix(b, (.76, .93, 1.), ss(.16, .10, bb[0]) * (bb[2] > .72) * .7); b = mix((b @ A3(.3, .5, .2))[:, None].repeat(3, 1), b, np.full(c.n, .58)) * .9  # 压灰一档：主角的蓝要是场上最鲜的
    return dict(col=np.clip(b, 0, 1), rough=np.full(c.n, .10), h=ln * .004, emi=A3(.12, .24, .32) * (.12 * (1 - t))[:, None])
ICE = MT.reg('lf_ice3', _ice); ICS = flat('ics', ((.36, .57, .69), (.58, .76, .84), (.86, .93, .96)), 4125, 2., .2); WAT = MT.reg('lf_wat3', lambda c: (lambda R, n: dict(col=ramp(np.clip(R * .9 + .2 * n, 0, .999), ((.02, .12, .28), (.03, .20, .40), (.08, .36, .56)), .6), rough=np.full(c.n, .05), h=n * .004))(np.hypot(c.P[:, 0], c.P[:, 2]) / 2.2, fbm(c.P, 2.2, 3, 4126)))
IO = blobp(2.15, 22, 1.7, .05); IPTS = [np.array(p) for p in ((.15, .1), (-.75, .55), (.85, .8), (-.35, -.85), (.9, -.55), (.1, 1.45), (-1.6, -.15), (1.65, .15), (-1.2, 1.35), (-1.35, -1.25), (.5, -1.55), (1.45, 1.35), (1.5, -1.35))]
def ibank(m, seed):
    """冰面四周的雪沿"""
    r = RS(seed); f = lambda P: (lambda a, R: np.hypot((R / (1 + .05 * np.sin(a * 3 + 1.7) + .035 * np.sin(a * 5 + 3.4)) - 2.32) * .85, P[:, 1] * 1.5) - .20 - .07 * fbm(P, 2.2, 3, seed) - .05 * np.sin(a * 4 + 2))(np.arctan2(P[:, 0], P[:, 2]), np.hypot(P[:, 0], P[:, 2])); m.append(sc(f, (-2.95, -.05, -2.95), (2.95, .4, 2.95), .075, 520, SNW, .7))
@env
def snow_ice(): m = prism(IO, .06, -.1, ICE, ICS); ibank(m, 4131); out('snow_ice', m, 512, 2.1, ao=.3, q=86, walk=.05, trap='ice', use='裂冰面·整 R2.1(可走；踩过/重击后换 snow_ice_crack，再换 snow_ice_hole)')
@env
def snow_ice_crack():
    r = RS(4141); m = []
    CK = MT.reg('lf_icec', lambda c: (lambda o, e: dict(o, col=mix(o['col'], (1., 1., 1.), np.clip(e, 0, 1)), rough=np.full(c.n, .25), emi=o['emi'] + A3(.5, .8, .9) * (e * .22)[:, None]))(_ice(c), ss(.80, .93, fbm(c.P, 2.4, 3, 4143, ridge=True)) * .5 + ss(.09, .02, worley(c.P, 1.9, 4144)[1] - worley(c.P, 1.9, 4144)[0]) * .8))
    for q in vor(IPTS, IO): h = r.uniform(-.015, .035); m += prism(q, .06 + h, -.1, CK, ICS, .035, .03)
    ibank(m, 4131); out('snow_ice_crack', m, 512, 2.1, ao=.3, q=86, walk=.05, trap='ice', use='裂冰面·将破(同位替换，白裂满布=警示)')
@env
def snow_ice_hole():
    r = RS(4151); m = prism(IO, .035, -.1, WAT, WAT)
    for i, q in enumerate(vor(IPTS, IO)):
        c = q.mean(0); R = np.hypot(*c)
        if R < .6 or i == 2: continue
        k = prism((q - c) * (.92 if R > 1.4 else .62), .10, -.07, ICE, ICS, .03, .04); T = rot('y', r.uniform(-25, 25)) @ rot('x', r.uniform(-15, 15)) @ rot('z', r.uniform(-15, 15)); m += grp(k, T, (c[0] * 1.03, .06, c[1] * 1.03))
    ibank(m, 4131); out('snow_ice_hole', m, 512, 2.1, ao=.35, q=86, trap='water', use='裂冰面·破(露出寒潭，同位替换；掉落/冻伤区)')
HS = snowon('hands', 'stn', .72, 4161, .35)
@env
def snow_hand():
    """仙人石像之手：自雪中擎起，掌心向天，金镯"""
    r = RS(4161); W = [(0, -.6, -.35), (.05, 1.0, -.25), (.0, 2.05, 0)]; FG = [((-.78, 3.05, .10), (-1.12, 3.95, .22), (-1.08, 4.65, .62), (-.84, 4.95, 1.05)), ((-.30, 3.25, .02), (-.46, 4.40, .05), (-.44, 5.20, .42), (-.30, 5.52, .90)), ((.20, 3.22, .02), (.26, 4.30, .05), (.28, 5.02, .45), (.22, 5.25, .92)), ((.64, 3.00, .10), (.90, 3.75, .20))]; FR = [(.25, .235, .20, .13), (.27, .25, .22, .14), (.265, .245, .21, .135), (.24, .23)]; TH = [(.62, 2.25, .30), (1.18, 2.75, .72), (1.28, 3.35, 1.05), (1.10, 3.75, 1.22)]
    def f(P):
        d = path(P, W, [.74, .62, .60], .1); d = smin(d, box(P, (-.05, 2.70, .02), (.84, .62, .30), .26, rot('x', -6)), .22)
        for p, q in zip(FG, FR): d = smin(d, path(P, p, q, .04), .07)
        d = smin(d, path(P, TH, [.33, .28, .24, .15], .05), .16); d = smax(d, -ell(P, (-.02, 2.75, .62), (.62, .60, .36)), .14); return d - .012 * fbm(P, 3, 3, 4163)
    cut = lambda P: np.maximum(f(P), np.minimum((P - V(.88, 3.66, .19)) @ unit(V(.3, 1., .15)) - .05 * fbm(P, 5, 2, 4164), P[:, 0] - .58)); T = rot('x', 14) @ rot('z', -8); m = [sc(lambda P: cut(P @ T), (-2.2, -.05, -1.6), (2.3, 6.0, 2.8), .085, 2300, HS, .9)]
    fg = lambda P: path(P, [(1.75, .22, 1.35), (2.35, .20, 1.75), (2.85, .16, 1.70)], [.27, .23, .14], .04); m += [sc(fg, (1.3, -.05, .9), (3.2, .6, 2.2), .06, 260, HS, .9)]; b = [torus_mesh((0, 0, 0), .72, .11, 22, 6, GD), torus_mesh((0, .26, 0), .69, .05, 22, 5, GD), torus_mesh((0, -.24, 0), .74, .05, 22, 5, GD)]; m += grp(b, T @ rot('x', 4), T @ V(.02, 1.25, -.20)); m += [mound((2.1, 1.9), .62, 4165, SNW, 420, (0, 0, .1)), mound((.9, .6), .24, 4166, SNW, 110, (2.4, 0, 1.75))]; out('snow_hand', m, 1024, 1.6, ao=.45, q=82, col=1.3, tall=True, aodist=.8, use='仙人石像之手(高 5.3，地标/绕柱挡路)，掌心朝 +Z')
HT = rot('x', -26) @ rot('z', 11) @ rot('y', -8); HC = V(0, 1.05, 0)
def _face(c):
    """石像面：垂目、眉、唇刻线；额心金印"""
    o = dict(MATS['stn'](c)); Q = (c.P - HC) @ HT; x, y, z = np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]; fr = z > .5; ln = ss(.050, .022, np.abs(y - .20 + .16 * (1 - ((x - .58) / .40) ** 2) * (np.abs(x - .58) < .40))) * (np.abs(x - .58) < .41) + ss(.050, .024, np.abs(y - .62 - .16 * np.sqrt(np.clip(1 - ((x - .55) / .52) ** 2, 0, 1)))) * (np.abs(x - .55) < .52) + ss(.030, .014, np.abs(y + .80 + .045 * np.cos(x * 9))) * (x < .36); ln = np.clip(ln, 0, 1) * fr; o['col'] = mix(np.clip(o['col'], 0, 1), (.20, .24, .34), ln * .85); g = ss(.13, .10, np.hypot(Q[:, 0], (y - .98) * .8)) * fr; o['col'] = mix(o['col'], (1., .78, .32), g); o['h'] = np.broadcast_to(o['h'], c.n) - ln * .02; return o
MT.reg('lf_facem0', _face); FCM = snowon('facem', 'lf_facem0', .86, 4171, .30)
@env
def snow_head():
    """坠落的仙人石首：半埋雪中，闭目，金冠残缺"""
    def g(Q):
        A = np.stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]], 1); d = ell(A, (0, .25, -.15), (1.38, 1.72, 1.42)); d = smin(d, ell(A, (0, -.75, .20), (.98, .95, 1.02)), .35); d = smin(d, path(A, [(0, .55, 1.17), (0, .05, 1.40), (0, -.28, 1.50)], [.10, .14, .19], .05), .12); d = smin(d, ell(A, (.14, -.34, 1.30), (.13, .10, .16)), .06); d = smax(d, -ell(A, (.60, .28, 1.52), (.42, .20, .26)), .12); d = smin(d, ell(A, (.58, .22, 1.02), (.36, .20, .22)), .05); d = smin(d, path(A, [(.08, .66, 1.24), (.55, .82, 1.10), (1.02, .60, .80)], [.07, .08, .05], .03), .10); d = smin(d, ell(A, (0, -.73, 1.10), (.30, .085, .17)), .05); d = smin(d, ell(A, (0, -.89, 1.07), (.24, .09, .16)), .04); d = smin(d, ell(A, (1.38, -.10, -.08), (.16, .52, .30)), .06); d = smin(d, ell(A, (0, 1.35, -.45), (1.25, .75, 1.15)), .10); return smin(d, ell(A, (0, 2.25, -.55), (.55, .55, .55)), .10)
    m = [sc(lambda P: g((P - HC) @ HT) - .010 * fbm(P, 4, 3, 4173), (-2.3, -.05, -2.6), (2.3, 4.2, 2.4), .085, 3000, FCM, 1.)]; cr = []
    for i in range(9):
        a = np.radians(-100 + 25 * i); h = (.62 + .55 * np.cos(a) ** 2) * (.45 if i in (6, 7) else 1.); p = V(np.sin(a) * 1.30, 1.10, -.40 + np.cos(a) * 1.20); T = rot('y', np.degrees(a)) @ rot('x', 10); cr += grp([bx((0, h * .5, 0), (.24, h * .5, .05), GD), lathe([(.24, 0), (.16, .16), (0, .42)], 4, GD, 1.).tf(rot('y', 45)).tf(None, (0, h, 0), V(1, 1, .3))], T, p)
    cr += [torus_mesh((0, 0, 0), 1., .085, 28, 5, GD).tf(None, (0, 1.12, -.40), V(1.31, 1, 1.21)), torus_mesh((0, 2.0, -.52), .46, .08, 16, 5, GD)]; m += grp(cr, HT, HC); m += [mound((2.5, 2.2), .68, 4175, SNW, 520, (0, 0, -.1)), mound((1.1, .7), .34, 4176, SNW, 120, (-1.4, 0, 1.8))]; out('snow_head', m, 1024, 2.0, ao=.45, q=84, col=1.95, tall=True, aodist=.8, use='坠落的仙人石首(高 4，地标)，面朝 +Z')
def eaves(W, D, y, tile, wall, win, rows=True, plq=None, y1=2.2, rise=1.15, seed=1):
    """殿阁一层：墙窗柱 + 腰檐 + 歇山金顶。y 为楼面高"""
    xs = [-W, -W * .34, W * .34, W]; yc = y + y1 / 2; hh = y1 / 2; m = []
    for s in (-1, 1): m += [quad((0, yc, s * D), (s * W, 0, 0), (0, hh, 0), wall, .7, 5, 3), quad((s * W, yc, 0), (0, 0, -s * D), (0, hh, 0), wall, .7, 4, 3)]
    for a, b in zip(xs[:-1], xs[1:]): c = (a + b) / 2; hw = (b - a) / 2 - .14; zw = hh - .34; cy = y + y1 - .30 - zw; m += [quad((c, cy, D + .03), (hw, 0, 0), (0, zw, 0), win, 1.1)] + [bx((c, cy + q * (zw + .03), D + .05), (hw + .05, .05, .06), WR, faces='yYzZ', ax=0) for q in (-1, 1)]
    m += [quad((s * (W + .03), y + y1 - .30 - (hh - .34), 0), (0, 0, -s * (D - .4)), (0, hh - .34, 0), win, 1.1) for s in (-1, 1)] + [pole((x, y, s * (D + .04)), (x, y + y1, s * (D + .04)), .13, .12, WR, 8, 0, .8, 2) for x in xs for s in (1, -1) if s > 0 or abs(x) > W * .5] + [bx((0, y + y1 - .10, D + .05), (W + .2, .13, .12), GD)]
    yt = y + y1; m += hipskirt(W, D, yt + .42, .95, .55, tile, WR, .46, step=.6) + gable(W * 2 + .3, D + .30, yt + .42 + rise, rise, up=.50, mat=tile, matin=WR, dens=.7, nu=13, nv=6, step=.6, rh=.22, rmat=GD) + [dbl(grid(np.array([[(s * (W - .05), lerp(yt + .38, yt + .36 + rise, t), a * D * (1 - .95 * t)) for a in (-1, 0, 1)] for t in (0, 1)]), wall, .7, False, s < 0)) for s in (-1, 1)]
    if plq: m += [quad((0, yt + .10, D + .98), (.80, 0, 0), (0, .30, .07), plq, 1.3)]
    return m
RW = flat('redw', ((.46, .10, .10), (.64, .16, .13), (.80, .26, .18)), 4181, 1.2); WGD = lattice('win_gd', 1.0, 5, 5, col=(1., .82, .50), emi=(1., .66, .26), wood_=(.60, .16, .10)); WDK = lattice('win_dkb', 0., 5, 5, torn=.25, col=(.46, .54, .66), wood_=(.42, .16, .14))
@env
def snow_palace():
    """坠落仙宫残骸：整座金顶斜插雪中"""
    r = RS(4191); m = _golden(lambda: eaves(2.7, 1.9, 0, TIGS, RW, WDK, y1=2.5, rise=1.35)); m = grp(m, rot('y', 8) @ rot('z', -13) @ rot('x', -9), (.2, -.75, -.2)); m += [mound((4.0, 2.9), .85, 4192, SNW, 700, (-.5, 0, .1), .11), mound((1.7, 1.1), .5, 4193, SNW, 160, (2.6, 0, 2.0)), rubble(r, 9, (-3.4, 1.6), (3.6, 3.2), (.18, .42), JWS, 420, 4194, y=.05)]
    p = [pole((0, 0, 0), (0, 2.6, 0), .19, .18, WR, 8, 0, .9, 3), torus_mesh((0, .3, 0), .20, .05, 10, 5, GD), torus_mesh((0, 2.55, 0), .20, .07, 10, 5, GD)]; m += grp(p, rot('y', 62) @ rot('x', 80), (-3.3, .24, 2.2)); out('snow_palace', m, 1024, 3.6, ao=.45, q=82, col=[3.2, 2.2], tall=True, aodist=.9, use='坠落仙宫残骸(金顶斜插雪中，地标/挡路)，正面 +Z')
def jcol(H, broken=None, mat=None, gold=True, tris=0):
    """盘云玉柱"""
    mt = mat or JWP; m = [lathe([(.62, 0), (.62, .16), (.50, .24), (.52, .34), (.40, .44)], 12, mt, 1.), lathe([(.40, .44), (.37, H * .5), (.36, H)], 12, mt, .9)] + [torus_mesh((0, .48, 0), .41, .06, 14, 5, GD)]
    if not broken: m += [torus_mesh((0, H - .06, 0), .38, .06, 14, 5, GD), lathe([(.36, H), (.52, H + .22), (.60, H + .24), (.60, H + .44), (0, H + .44)], 12, mt, 1.)]
    t = np.linspace(0, 1, 26); y1 = H * (.97 if not broken else .80); m.append(tube([(np.sin(a * 13) * (.42 + .02 * np.sin(a * 60)), lerp(.75, y1, a), np.cos(a * 13) * (.42 + .02 * np.sin(a * 60))) for a in t], .055 + .035 * np.sin(t * np.pi) ** .5 * (1 + .4 * np.sin(t * 55)), 5, GD, 1.)); return m
@env
def snow_pillar():
    """断裂玉柱：残桩 + 倒伏柱身(矮掩体)"""
    r = RS(4201); jag = lambda P: P[:, 1] - 1.25 - .35 * np.sin(P[:, 0] * 5 + 1) - .22 * np.cos(P[:, 2] * 7); m = [lathe([(.62, 0), (.62, .16), (.50, .24), (.52, .34), (.40, .44)], 12, JWS, 1.), sc(lambda P: np.maximum(np.hypot(P[:, 0], P[:, 2]) - .39, np.maximum(jag(P), .3 - P[:, 1])), (-.5, .25, -.5), (.5, 1.95, .5), .06, 240, JWS, .9), torus_mesh((0, .48, 0), .41, .06, 14, 5, GD)]
    f = jcol(3.0, None, JWS)[1:]; m += grp(f, rot('y', 74) @ rot('x', 90), (.75, .34, .35)); m += [mound((1.0, .8), .22, 4202, SNW, 120), mound((1.9, .55), .24, 4203, SNW, 150, (2.4, 0, .95)), rubble(r, 5, (.2, -.5), (1.4, .5), (.12, .24), JWS, 160, 4204)]; out('snow_pillar', m, 512, 1.6, ao=.45, q=84, colliders=[[0, 0, .6, .6], [2.45, .80, 1.65, .5]], use='断玉柱(残桩+倒伏柱身，矮掩体，可绕打)')
@env
def snow_cliff():
    """雪崖 8m：竖岩积雪"""
    r = RS(4211); RKS = snowon('rks', 'lf_rk3', .44); fs = [rockf((x, y, z), (a, b, d), 4212 + i, 11, .03, .55, .86, .04, 0) for i, (x, y, z, a, b, d) in enumerate(((-3.0, 1.1, -.4, 1.5, 2.6, 1.2), (-1.3, 1.6, -.7, 1.5, 3.3, 1.2), (.6, 1.3, -.4, 1.4, 2.7, 1.2), (2.2, 1.7, -.7, 1.5, 3.5, 1.2), (3.5, .9, -.3, 1.0, 2.0, 1.1), (-2.2, .3, .7, .9, .9, .7), (1.5, .3, .8, 1.1, .9, .7)))]; m = [sc(lambda P: np.minimum.reduce([q(P) for q in fs]), (-4.7, -.1, -2.1), (4.7, 5.2, 1.7), .11, 1900, RKS, .7), mound((4.3, .8), .42, 4219, SNW, 260, (0, 0, 1.1), .1)]
    for x, y, z, l in ((-2.6, 2.6, .55, .7), (-2.2, 2.7, .55, 1.0), (-1.9, 2.55, .55, .5), (1.2, 2.5, .6, .8), (1.6, 2.65, .6, 1.1), (2.0, 2.5, .6, .6)): m.append(tube([(x, y, z), (x, y - l * .5, z + .02), (x, y - l, z)], [.11, .07, .01], 5, ICS, 1.))
    out('snow_cliff', m, 1024, 4.0, ao=.45, q=80, col=[4.0, 1.2], tall=True, aodist=.8, use='雪崖 8m 模块(沿 X，边界)，正面 +Z')
flat('rk3', ((.24, .30, .44), (.36, .44, .58), (.50, .58, .70), (.68, .74, .82)), 4213, .8, .9, None, 0., .75); RKS2 = snowon('rks2', 'lf_rk3', .62)
@env
def snow_rock(): fs = [rockf(c, R, 4221 + i, 11, .03, .55, .85, .03, 0) for i, (c, R) in enumerate((((0, .5, 0), (.95, .95, .8)), ((.85, .22, .35), (.55, .5, .5)), ((-.75, .18, .4), (.5, .4, .45))))]; m = [sc(lambda P: np.minimum.reduce([q(P) for q in fs]), (-1.5, -.1, -1.1), (1.6, 1.7, 1.1), .05, 520, RKS2, .8), mound((1.25, .7), .2, 4225, SNW, 120, (0, 0, .4))]; out('snow_rock', m, 512, .9, ao=.4, q=84, col=.9, use='雪石(高 1.4)')
# ============================== 崩坏天宫 ==============================
CLD = MT.reg('lf_cld', lambda c: (lambda t: dict(col=ramp(t, ((.72, .62, .84), (.94, .72, .80), (1., .90, .88), (1., .99, .96)), .5), rough=np.full(c.n, 1.), h=c.u * 0, emi=ramp(t, ((.10, .06, .16), (.20, .10, .12), (.22, .17, .15), (.25, .24, .22)), .6)))(np.clip(.52 + .42 * c.N[:, 1] + .16 * c.N[:, 0] + .22 * fbm(c.P, 1., 3, 4301) - .2 * np.clip(c.cav, 0, 1), 0, .999)))
def cloudf(bl, k=.16): return lambda P: smax(np.minimum.reduce([ell(P, b[:3], (b[3], b[3] * .72, b[3])) for b in bl]) if k < .01 else __import__('functools').reduce(lambda a, b: smin(a, b, k), [ell(P, b[:3], (b[3], b[3] * .72, b[3])) for b in bl]), -P[:, 1] - .35, .25)
@env
def sky_cloud():
    """祥云团"""
    bl = [(0, .55, 0, 1.15), (-1.25, .25, .15, .85), (1.3, .30, .1, .90), (.45, .95, -.35, .80), (-.55, .85, -.3, .7), (-2.15, .02, .2, .55), (2.2, .05, .25, .6), (.1, .1, .75, .75), (-.95, .0, .8, .5), (1.1, .0, .8, .55)]; m = [sc(cloudf(bl), (-3., -.5, -1.6), (3.1, 2.0, 1.8), .11, 900, CLD, .6)]
    out('sky_cloud', m, 512, 2.4, ao=.25, q=84, sway=.02, use='祥云团(平台边缘/遮接缝，宜缓慢浮动)')
SKL = (.50, .62, .82)  # 台面纹线用霁青，不用金：金色留给指路
def _med(c):
    """平台面 45° 一瓣：白玉、霁青线莲瓣与云雷环"""
    x, z = c.P[:, 0], c.P[:, 2]; R = np.hypot(x, z); a = np.degrees(np.arctan2(x, z)); a = (a + 22.5) % 45 - 22.5; s = np.radians(a) * R; n = fbm(c.P, 1.2, 4, 4311); b = ramp(.50 + .55 * n + .10 * (a > 0), ((.76, .76, .84), (.86, .84, .88), (.94, .92, .91), (.99, .97, .94)), .25); pet = lambda R0, R1, w: ss(.045, .025, np.abs(np.abs(s) - w * np.sin(np.clip((R - R0) / (R1 - R0), 0, 1) * np.pi) ** .7)) * (R > R0) * (R < R1); g = np.maximum(pet(.75, 2.45, .62), pet(1.05, 2.05, .34)); g = np.maximum(g, np.maximum.reduce([ss(.035, .02, np.abs(R - q)) for q in (.62, .74, 2.60, 3.30, 4.70)] )); f = (np.degrees(np.arctan2(x, z)) / 7.5) % 1; g = np.maximum(g, ss(.09, .05, np.abs(np.abs(f - .5) - .28)) * (R > 2.74) * (R < 3.16)); g = np.maximum(g, ss(.03, .018, np.abs(np.abs(f - .5) * 2 - (R - 2.74) / .42)) * 0); tl = np.maximum(ss(.018, .008, np.abs(R - 4.0)) * (R > 3.3), ss(.016, .008, np.abs((np.abs(s) - R * np.radians(11.25)))) * (R > 3.3) * (R < 4.7)); b = mix(b, (.60, .60, .70), tl * .7); b = mix(b, SKL, g * .85); ctr = ss(.60, .56, R); b = mix(b, ramp(np.clip(1 - R / .6, 0, .99), ((.46, .64, .80), (.66, .82, .92), (.94, .98, 1.))), ctr); return dict(col=np.clip(b, 0, 1), rough=lerp(np.full(c.n, .38), .3, g), h=g * .006 - tl * .008)
MEDM = MT.reg('lf_med', _med); RKR = flat('rkr', ((.40, .32, .52), (.58, .44, .60), (.78, .58, .64), (.94, .78, .74)), 4313, .8, .7, None, 0., .75)
def under(R, dep, seed, tris, y=-.42, res=.16):
    """浮岛底岩：倒锥"""
    def f(P): r_ = np.hypot(P[:, 0], P[:, 2]); a = np.arctan2(P[:, 0], P[:, 2]); t = np.clip((y - P[:, 1]) / dep, 0, 1); w = R * (1 - t) ** .75 * (1 + .10 * np.sin(a * 5 + seed) + .06 * np.sin(a * 11 + seed * 2)); return smax((r_ - w) * .62, P[:, 1] - y, .05) - .16 * fbm(P * V(1, .4, 1), .9, 3, seed)
    return sc(f, (-R * 1.3, y - dep - .2, -R * 1.3), (R * 1.3, y + .15, R * 1.3), res, tris, RKR, .5)
def fan(R0, R1, a0, a1, n, y, mat, dens=1., rows=3): A = np.radians(np.linspace(a0, a1, n)); return faceup(grid(np.array([[(np.sin(q) * R_, y, np.cos(q) * R_) for q in A] for R_ in np.linspace(R0, R1, rows)]), mat, dens))
def around(ms, n, step_=None): ms = list(flat_(ms)); return ms + [k for i in range(1, n) for k in turn(ms, rot('y', (step_ or 360 / n) * i))]
@env
def sky_isle():
    """浮空玉台 R5：台面 y=0"""
    m = around([fan(.01, 4.78, -22.5, 22.5, 9, 0, MEDM, 1.3, 6)], 8); A = np.radians(np.linspace(-22.5, 22.5, 7)); rg = [(4.78, 0), (4.80, .07), (4.98, .07), (5.0, 0.0), (5.0, -.20)]; skirt = [(5.0, -.20), (5.12, -.24), (5.12, -.40), (4.7, -.62)]
    for pr, mt in ((rg, GD), (skirt, JWP)): g = grid(np.array([[(np.sin(q) * R_, y, np.cos(q) * R_) for q in A] for R_, y in pr]), mt, .9, False, False, 35); f = g.P[g.F[-1 if mt == GD else len(g.F) // 2]]; nn = np.cross(f[1] - f[0], f[2] - f[0]); g.F = g.F if nn @ V(0, 0, 1) > 0 else g.F[:, ::-1]; m += around([g], 8)
    m.append(under(4.7, 4.6, 4315, 900)); r = RS(4317)
    for a, y, s in ((.5, -1.2, 1.), (2.2, -1.6, 1.2), (3.6, -1.0, .9), (5.0, -1.5, 1.1)): bl = [(np.sin(a) * 4.3 + dx_, y + dy, np.cos(a) * 4.3 + dz_, q * s) for dx_, dy, dz_, q in ((0, 0, 0, .95), (.9, -.15, .3, .7), (-.85, -.1, .2, .75), (.2, .3, -.3, .7))]; f = lambda P, bl=bl: __import__('functools').reduce(lambda a, b: smin(a, b, .15), [ell(P, b[:3], (b[3], b[3] * .6, b[3])) for b in bl]); c = V(*bl[0][:3]); m.append(sc(f, c - 2.1, c + 2.1, .14, 200, CLD, .5))
    out('sky_isle', m, 1024, 5.0, ground=False, ao=.35, q=84, walk=.001, aodist=.8, use='浮空玉台 R5(台面 y=0，战斗平台；底部岩锥下探 5m)')
def _deck(id, W, use):
    """飞桥 4m：沿 X，半宽 W+.05，面 y=0"""
    TP = MT.reg('lf_deckt' + id, lambda c: (lambda n, x, z: (lambda g, j: dict(col=mix(mix(ramp(.52 + .55 * n + .12 * np.sin(np.floor(c.P[:, 0]) * 7), ((.76, .76, .84), (.86, .84, .88), (.94, .92, .91), (.99, .97, .94)), .25), (.60, .60, .70), j * .7), SKL, g * .85), rough=np.full(c.n, .38), h=g * .005 - j * .008))(np.maximum(ss(.030, .016, np.abs(z - W + .33)), ss(.05, .03, np.abs(np.hypot(x, c.P[:, 2]) - .42)) + ss(.03, .018, np.abs(np.hypot(x, c.P[:, 2]) - .30))), ss(.018, .008, np.abs(((c.P[:, 0] + .5) % 1) - .5) * 1.) * (z < W - .35)))(fbm(c.P, 1.2, 4, 4321), ((c.P[:, 0] + 1) % 2) - 1, np.abs(c.P[:, 2]))); m = [faceup(grid(np.array([[(x, 0, z) for x in np.linspace(-2, 2, 5)] for z in np.linspace(.05 - W, W - .05, 4)]), TP, 1.2))]; ar = [(-2, -.75), (-1.4, -.45), (-.6, -.30), (.6, -.30), (1.4, -.45), (2, -.75)]
    for s in (-1, 1): m += [bx((0, .0, s * W), (2., .09, .09), GD, faces='zZY'), grid(np.array([[(x, -.08, s * (W + .05)) for x, _ in ar], [(x, y, s * (W + .05)) for x, y in ar]]), JWP, .9, False, s < 0)] + [lathe([(0, -.10), (.12, -.06), (.14, .02), (.09, .07), (0, .09)], 8, GDE, 1.).tf(rot('x', 90 * s), (x, -.32, s * (W + .07))) for x in (0,)]
    m += [grid(np.array([[(x, y, z) for x, y in ar] for z in (-W - .05, W + .05)]), JWP, .4)]; out(id, m, 512, max(2.2, W), ground=False, ao=.35, q=86, walk=.001, use=use)
@env
def sky_deck(): _deck('sky_deck', 1.55, '飞桥 4m 模块·窄(沿 X 首尾相接)，面 y=0，净宽 2.8；断桥散板用')
@env
def sky_span(): _deck('sky_span', 4.2, '飞桥 4m 模块·宽(沿 X 首尾相接)，面 y=0，净宽 8.2；主路用')
def _lift(warm):
    E, K = (((1., .36, .06), (1., .50, .14)) if warm else ((.20, .78, 1.), (.78, .98, 1.)))
    def f(c): x, z = c.P[:, 0], c.P[:, 2]; R = np.hypot(x, z); a = np.arctan2(x, z); n = fbm(c.P, 1.6, 3, 4331); b = ramp(.5 + .5 * n, ((.74, .76, .85), (.86, .86, .90), (.95, .94, .94)) if not warm else ((.62, .50, .50), (.78, .64, .58), (.90, .78, .70)), .3); sp = np.abs(((R * 1.55 - a * 3 / U) % 1) - .5); g = np.maximum(ss(.10, .06, np.abs(sp - .12)) * (R > .42) * (R < 1.22), np.maximum(ss(.05, .03, np.abs(R - 1.36)), ss(.36, .32, R))); ck = 0; o = dict(rough=np.full(c.n, .35), h=-g * .006); b = mix(b, K, g * .85); o['col'] = np.clip(b, 0, 1); o['emi'] = A3(*E) * (g * .75)[:, None]; return o
    return MT.reg(f'lf_lift{int(warm)}', f)
def liftbase(m, y=0.):
    """云头托底"""
    m += [torus_mesh((0, y - .06, 0), 1.60, .085, 28, 6, GD), lathe([(0, -.95), (.35, -.80), (.95, -.42), (1.55, -.16), (1.58, -.08)], 20, JWP, .8, 60).tf(None, (0, y, 0))]; P0 = None
    for i in range(6):
        a = i * 60 + 30; t = np.linspace(0, 1, 9); q = tube([((1.62 + .20 * np.sin(b * 5.2)) * 1., -.18 - .30 * b - .14 * np.sin(b * 6), .42 * (b - .5)) for b in t], .10 * (1 - .5 * t), 5, GDE, .8)
        if P0 is None: P0 = q; q.tf(rot('y', a)); m.append(q); a0 = a
        else: m.append(inst(P0, rot('y', a - a0)))
@env
def sky_lift(): LM = _lift(0); m = [faceup(grid(np.array([[(np.sin(a) * R, .0, np.cos(a) * R) for a in np.linspace(0, U, 33)] for R in (.01, .8, 1.56)]), LM, 1.3))]; liftbase(m); out('sky_lift', m, 512, 1.6, ground=False, ao=.3, q=86, light=[0, .5, 0, '#6fdcff', 9, 5], walk=.001, use='踏台·稳 R1.6(青光=会升降/可久站)，面 y=0；引擎上下移动')
@env
def sky_lift_fall():
    LM = _lift(1); r = RS(4341); m = []; po = np.array([(np.sin(a) * 1.60, np.cos(a) * 1.60) for a in np.arange(24) / 24 * U]); pts = [r.uniform(-1.3, 1.3, 2) for _ in range(13)]
    for q in vor(pts, po): c = q.mean(0); k = prism(q - c, 0, -.30, LM, JWP, .045, .03, .12); [k_.tf(None, (c[0], 0, c[1])) for k_ in k]; T = rot('x', r.uniform(-3.5, 3.5)) @ rot('z', r.uniform(-3.5, 3.5)); m += grp(k, T, V(c[0], r.uniform(-.05, .0), c[1]) - T @ V(c[0], 0, c[1]))
    m += [torus_mesh((0, -.06, 0), 1.62, .07, 28, 5, GD), lathe([(0, -.70), (.5, -.52), (1.2, -.32), (1.45, -.24)], 14, MT.reg('lf_emb3', lambda c: (lambda n: dict(col=ramp(.5 + .6 * n, ((.60, .16, .06), (1., .46, .14), (1., .84, .44))), rough=np.full(c.n, .8), h=n * 0, emi=A3(1., .44, .12) * (.5 + .5 * np.clip(n, 0, 1))[:, None]))(fbm(c.P, 3, 3, 4343))), .7, 60)]
    for i in range(7): a = r.rand() * U; m += grp(prism(blobp(r.uniform(.12, .24), 5, i, .2), .06, -.08, JWP, JWP, 0, .02), rot('x', r.uniform(-30, 30)), (np.sin(a) * r.uniform(.6, 1.5), -.9 - .5 * r.rand(), np.cos(a) * r.uniform(.6, 1.5)))
    out('sky_lift_fall', m, 512, 1.6, ground=False, ao=.35, q=86, light=[0, .5, 0, '#ff9a40', 9, 5], walk=.001, trap='fall', use='踏台·将坠 R1.6(橙光碎裂=踩上即抖、随后坠落)，与 sky_lift 同位')
@env
def sky_rail():
    """玉栏 4m 沿 X"""
    m = []; P_ = [bx((0, .42, 0), (.10, .42, .10), JWP, faces='xXzZ'), lathe([(.13, .84), (.16, .92), (.09, .98), (.14, 1.08), (.11, 1.20), (0, 1.30)], 8, GD, 1.)]; xs = (-1.9, -.633, .633, 1.9); P_ = grp(P_, None, (xs[0], 0, 0)); m += P_; [m.extend(turn(P_, None, (x - xs[0], 0, 0))) for x in xs[1:]]
    CR_ = MT.reg('lf_railp', lambda c: (lambda u, v: (lambda q: dict(col=mix(ramp(.5 + .5 * fbm(c.P, 1.5, 3, 4351), ((.78, .78, .86), (.89, .87, .90), (.97, .95, .94)), .3), (.94, .70, .32), q * .9), rough=np.full(c.n, .4), h=q * .01, metal=q * .3))(np.clip(np.maximum(ss(.05, .03, np.abs(((np.hypot(u, v) * 3.2 - np.arctan2(v, np.abs(u)) / U) % 1) - .5) * .6) * (np.hypot(u, v) < .42), ss(.03, .018, np.abs(np.maximum(np.abs(u) * .82, np.abs(v)) - .44))), 0, 1)))((c.u - .5) * 2.0, c.v - .5)); b = [quad((-1.266, .40, s * .05), (s * .53, 0, 0), (0, .25, 0), CR_, 1.2) for s in (1,)]; b += [quad((-1.266, .40, -.05), (-.53, 0, 0), (0, .25, 0), CR_, 1.2), bx((-1.266, .70, 0), (.55, .055, .075), JWP, faces='yYzZ'), bx((-1.266, .10, 0), (.55, .055, .075), JWP, faces='YzZ')]; b[1].share = b[0]; m += b
    for k in (1, 2): m += turn(b, None, (1.266 * k, 0, 0))
    out('sky_rail', m, 512, 2.0, ao=.35, q=86, col=[2., .12], use='玉栏 4m 模块(沿 X，高 1.3)')
@env
def sky_pillar(): m = jcol(5.2); m += [lathe([(0, 0), (.14, .05), (.24, .22), (.16, .42), (.05, .60), (0, .72)], 8, flat('flmg', ((1., .62, .22), (1., .86, .48), (1., .98, .84)), 3, 2., .5, ((1., .60, .22), .95)), 1.).tf(None, (0, 5.64, 0))]; out('sky_pillar', m, 512, .7, ao=.35, q=84, light=[0, 5.9, .4, '#ffc070', 8, 6], col=.62, tall=True, use='盘云玉柱(高 6.3，顶上长明火)')
@env
def exit_gate():
    """出口小牌坊(全区通用)：两柱一檐、门前两级条石；俯视是一道横杠加一条直路，和渡石的圆阵不混"""
    c = [pole((-1.75, 0, 0), (-1.75, 3.25, 0), .15, .13, WR, 8, 0, .9, 3), bx((-1.75, .22, 0), (.27, .24, .27), STN, faces='xXzZY')]; m = c + turn(c, None, (3.5, 0, 0))
    m += [bx((0, 2.62, 0), (2.15, .10, .09), WR, ax=0), bx((0, 3.18, 0), (2.35, .12, .11), WR, ax=0), quad((0, 2.90, .13), (.62, 0, 0), (0, .30, -.12), plaque('pq_ex', '出', base=(.10, .20, .42), ink=(1., .97, .90), metal=0., worn=0., marg=.08), 2.)]
    m += gable(5.0, .62, 3.36, .52, up=.42, dens=.9, nu=11, nv=4, step=.5, rh=.15); m += [k for i in range(2) for k in ledge(1.45, .55, -.12, .10, STN, 0, .75 + 1.12 * i, seed=4371 + i, dens=1.)]
    out('exit_gate', m, 512, 1.8, ao=.4, q=84, col=None, walk=.0, tall=True, aodist=.7, use='出口小牌坊(各区出口通用，引擎摆放，不带碰撞)，门前条石朝 +Z')
@env
def sky_gate():
    """南天门：三间金顶，中间净宽 4.4"""
    m = []; X = (2.65, 4.35); c = jcol(3.9, None, JWP)[:-1]; ALL = []
    for i, x in enumerate((-X[1], -X[0], X[0], X[1])): ALL += grp(c, None, (x, 0, 0)) if i == 0 else turn(c, None, (x + X[1], 0, 0))
    m += ALL; m += [bx((0, 4.55, 0), (2.9, .26, .22), GD), bx((0, 5.55, 0), (2.9, .18, .24), GD), quad((0, 5.05, .20), (2.45, 0, 0), (0, .36, 0), RW, .8, 5, 2), quad((0, 5.05, -.20), (-2.45, 0, 0), (0, .36, 0), RW, .8, 5, 2)] + [bx((s * 2.65, 5.0, 0), (.22, .9, .22), JWP, faces='xXzZ') for s in (-1, 1)] + [quad((0, 4.70, 1.05), (1.15, 0, 0), (0, .46, -.24), plaque('pq_tm', '天門', base=(.10, .20, .42), ink=(1., .84, .42), worn=0., marg=.08), 1.5)]
    m += _golden(lambda: gable(6.6, 1.25, 6.75, .95, up=.62, mat=TIG, matin=WR, dens=.8, nu=13, nv=5, step=.55, rh=.26, rmat=GD)); sd = _golden(lambda: gable(2.7, 1.0, 5.15, .70, x0=-3.75, up=.40, mat=TIG, matin=WR, dens=.7, nu=9, nv=4, step=.55, rh=.18, rmat=GD)) + [bx((-3.5, 4.05, 0), (.95, .16, .18), GD), bx((-3.5, 4.30, 0), (.95, .10, .14), RW)]; m += sd + turn(sd, rot('y', 180)); out('sky_gate', m, 1024, 4.6, ao=.4, q=82, colliders=[[s * x, 0, .5, .5] for s in (-1, 1) for x in X], tall=True, aodist=.8, use='南天门(区域入口/关底门)，中间净宽 4.2，匾朝 +Z')
@env
def sky_hall():
    """琉璃金殿：玉阶、朱柱、重檐金顶"""
    m = ledge(3.9, 2.9, -.2, .34, JW, seed=4361, dens=.7) + ledge(3.5, 2.5, .34, .66, JW, seed=4362, dens=.7); m += [k for i in range(2) for k in ledge(1.2, .20, -.2, .44 - .22 * i, JW, 0, 3.05 + .36 * i, seed=4363 + i, dens=.7)]; m += _golden(lambda: eaves(2.9, 1.9, .66, TIG, RW, WGD, y1=2.3, rise=.5)); m += _golden(lambda: eaves(1.95, 1.2, 4.05, TIG, RW, WGD, y1=1.35, rise=1.15, plq=None)); m += [lathe([(.0, 0), (.16, .05), (.24, .22), (.10, .36), (.13, .46), (0, .74)], 8, GDE, 1.).tf(None, (0, 6.98, 0))]
    out('sky_hall', m, 1024, 4.2, ao=.45, q=82, light=[[0, 1.9, 3.0, '#ffc070', 12, 6]], col=[3.9, 2.9], tall=True, aodist=.9, use='琉璃金殿(地标/阻挡，高 7.7)，正面 +Z')
_ol = EV._leafmask
def _petal(kind, x, y):
    if kind != 'petal': return _ol(kind, x, y)
    R = np.hypot(x, y); a = np.arctan2(x, y); return (R < .55 + .42 * np.abs(np.cos(a * 2.5)) ** .7) & ~((R < .16)), R
EV._leafmask = _petal; PCH = foliage('pch', 'petal', (.86, .44, .62), (.98, .68, .78), (1., .92, .92), 30, .135, 4371)
@env
def sky_peach():
    """蟠桃花树"""
    r = RS(4372); m = []; trunk([([(0, -.1, 0), (.35, .9, .1), (.05, 1.9, .0), (.40, 3.0, .1)], [.30, .23, .18, .09]), ([(.20, 1.5, .05), (-.75, 2.2, .4), (-1.55, 2.5, .6)], [.16, .11, .05]), ([(.15, 2.2, .05), (1.1, 2.7, .3), (1.9, 2.9, .3)], [.14, .10, .05])], m, RKP, 440, .05, seed=11, rr=.8); canopy([((.4, 4.0, 0), (1.3, .9, 1.2)), ((-1.45, 3.2, .55), (1.15, .75, 1.0)), ((1.85, 3.4, .35), (1.1, .72, .95)), ((.3, 3.3, 1.15), (1.0, .62, .85)), ((.2, 3.5, -1.2), (1.1, .7, .9)), ((-2.2, 2.6, 1.1), (.6, .4, .55))], PCH, r, m, 24, flat=.4); EV.fallen(PCH, r, m, 2.6, 60); out('sky_peach', m, 1024, .4, ao=.28, q=84, col=.4, tall=True, sway=.05, use='蟠桃花树(高 5，落英)')
# ============================== 司命殿 ==============================
wood('ink', (.10, .09, .11), dark=(.03, .03, .04), seed=4401, worn=.2); INK = M_('ink'); stone('inkb', (.12, .11, .14), dark=(.04, .04, .05), moss=0, seed=4403, lichen=0, crack=.25); INB = M_('inkb'); RG = flat('rg3', ((.34, .13, .08), (.66, .32, .12), (.92, .60, .24), (1., .86, .50)), 4405, 2.5, .34, ((1., .50, .16), .10), .4); FIR = flat('fir3', ((1., .52, .16), (1., .78, .36), (1., .97, .80)), 3, 2., .5, ((1., .56, .18), 1.))
def _dial(c):
    """命簿星盘 45° 一瓣：命字、星宿连线、刻度"""
    x, z = c.P[:, 0], c.P[:, 2]; R = np.hypot(x, z); a = np.degrees(np.arctan2(x, z)); a = (a + 22.5) % 45 - 22.5; s = np.radians(a) * R; n = fbm(c.P, 1.1, 4, 4411); b = ramp(.46 + .55 * n, ((.085, .075, .115), (.115, .10, .15), (.155, .13, .185), (.21, .165, .21)), .3); g = np.maximum.reduce([ss(w, w * .55, np.abs(R - q)) for q, w in ((2.75, .03), (2.87, .02), (4.35, .045), (4.50, .02), (5.95, .05))]); tk = (a / 1.875) % 1; g = np.maximum(g, ss(.14, .07, np.abs(tk - .5)) * (R > 5.62) * (R < np.where(np.abs(a / 5.625 - np.round(a / 5.625)) < .17, 5.30 + .32 * 0 + .60, 5.82)) * .9); g = np.maximum(g, ss(.02, .010, np.abs(np.abs(a) - 22.5) * np.pi / 180 * R) * (R > 2.75) * (R < 5.6)); w = words('命', (s + .42) / .84, (4.02 - R) / .84) * (np.abs(s) < .42) * (np.abs(R - 3.6) < .42); ringw = ss(.03, .016, np.abs(np.hypot(s, R - 3.6) - .60)); g = np.maximum(g, ringw)
    ST = [(-.95, 4.75), (-.45, 5.15), (.15, 4.82), (.62, 5.30), (1.15, 4.95)]; sta = np.zeros(c.n); lin = np.zeros(c.n)
    for i, (sx, r0) in enumerate(ST):
        d = np.hypot(s - sx, R - r0); an = np.arctan2(s - sx, R - r0); sta = np.maximum(sta, ss(.11, .06, d * (1 + .9 * np.abs(np.sin(an * 2)))))
        if i != 4: q = V(ST[i + 1][0] - sx, ST[i + 1][1] - r0); l = q @ q; t = np.clip(((s - sx) * q[0] + (R - r0) * q[1]) / l, 0, 1); lin = np.maximum(lin, ss(.018, .009, np.hypot(s - sx - t * q[0], R - r0 - t * q[1])))
    sun_ = ss(.05, .02, np.abs(R - 1.38)); q8 = np.stack([np.cos(np.radians(a) * 8), 0 * a, 0 * a], 1); Lc = 1.62 + .30 * np.abs(np.cos(np.radians(a) * 12)) ** 1.5 + .62 * np.clip(np.cos(np.radians(a) * 8), 0, 1) ** 3; tc = np.clip((R - 1.36) / (Lc - 1.36), 0, 1); cor = (R > 1.36) * (R < Lc); hole = ss(1.38, 1.34, R); b = mix(b, (.72, .46, .20), np.clip(g * .85 + lin * .55, 0, 1)); hot = np.clip(np.maximum(w, sta), 0, 1); b = mix(b, (1., .82, .46), hot); cc = ramp(1 - tc, ((.42, .05, .06), (.82, .20, .08), (1., .56, .20), (1., .92, .66)), .25); b = np.where(cor[:, None], cc, b); b = mix(b, (.012, .010, .022), hole); b = mix(b, (1., .96, .82), sun_); return dict(col=np.clip(b, 0, 1), rough=np.maximum(lerp(np.full(c.n, .60), .35, g), hole), metal=g * .4, h=g * .006 + w * .006, emi=A3(1., .50, .16) * (hot * .55 + g * .06)[:, None] + np.where(cor[:, None], cc * .75, 0))
@env
def fate_dial():
    """命簿星盘 R6.2：Boss 场中央，黑日居中"""
    DL = MT.reg('lf_dial', _dial); Y = .12; m = around([fan(.01, 5.98, -22.5, 22.5, 9, Y, DL, 1.6, 7)], 8); A = np.radians(np.linspace(-22.5, 22.5, 7)); g = grid(np.array([[(np.sin(q) * R_, y, np.cos(q) * R_) for q in A] for R_, y in ((5.98, Y), (6.04, Y + .05), (6.20, Y + .05), (6.26, Y - .02), (6.30, -.06))]), RG, .9, False, False, 35); f = g.P[g.F[len(g.F) // 2]]; g.F = g.F if np.cross(f[1] - f[0], f[2] - f[0]) @ V(0, 1, .4) > 0 else g.F[:, ::-1]; m += around([g], 8); out('fate_dial', m, 1024, 6.2, ao=.2, q=86, light=[0, 1.0, 0, '#ff9a40', 8, 7], walk=.12, use='命簿星盘 R6.2(Boss 场中央，可走，高 .12)；45° 一瓣八重对称，可缓慢自转')
def rays(n, R0, R1, w, mat, m, y0=0., c=(0, 0, 0)):
    P0 = None
    for i in range(n):
        k = 1. if i % 2 == 0 else .68; q = grid(np.array([[(-w, R0, 0), (0, R0, .05), (w, R0, 0)], [(-w * .7, lerp(R0, R1, .5), 0), (0, lerp(R0, R1, .5), .04), (w * .7, lerp(R0, R1, .5), 0)], [(-.004, R1, 0), (0, R1, .0), (.004, R1, 0)]]), mat, 1., False, True); q = dbl(q)
        if P0 is None: P0 = q
        else: q.share = P0
        m.append(q.tf(rot('z', 360 / n * i) @ np.diag([1, k, 1.]), c))
@env
def fate_throne():
    """天帝空座：九级墨阶、日轮靠背；座上只剩一根牧羊鞭"""
    r = RS(4421); m = []
    for i, (w, d, h) in enumerate(((3.6, 2.5, .30), (3.0, 2.0, .60), (2.4, 1.5, .90))): m += ledge(w, d, -.1 if i == 0 else h - .30, h, INB, 0, -(2.5 - d) * .55, seed=4422 + i, dens=.7) + [bx((0, h - .03, -(2.5 - d) * .55 + d + .01), (w, .025, .02), RG, faces='ZY')]
    m += [bx((0, .60, z), (.80, .60 - .15 * i, .22), flat('rcar', ((.36, .05, .07), (.58, .09, .09), (.74, .18, .12)), 4425, 1.5), faces='YZxX') for i, z in enumerate(())]; y = .90; z0 = -.75; m += [bx((0, y + .28, z0), (1.05, .28, .62), INK), bx((0, y + .60, z0 + .04), (1.02, .06, .58), M_('lf_rcar') if 'lf_rcar' in MATS else RW), bx((0, y + 1.55, z0 - .55), (1.00, 1.05, .10), INK)] + [k for s in (-1, 1) for k in (bx((s * 1.05, y + .95, z0), (.10, .08, .62), RG), bx((s * 1.05, y + .55, z0 + .52), (.10, .42, .10), INK), lathe([(.0, -.02), (.16, .04), (.18, .16), (.08, .28), (0, .30)], 8, RG, 1.).tf(None, (s * 1.05, y + 1.02, z0 + .56)), bx((s * 1.05, y + 1.6, z0 - .55), (.09, 1.15, .13), RG))]
    c = V(0, y + 3.05, z0 - .58); m += [lathe([(0, 0), (1.05, 0), (1.05, .06), (0, .06)], 28, flat('blk3', ((.02, .018, .03), (.05, .04, .07)), 5), .8, 30).tf(rot('x', 90), c), torus_mesh(c + V(0, 0, .04), 1.08, .10, 32, 6, RG, 1., rot('x', 90)), torus_mesh(c + V(0, 0, .02), 1.24, .035, 32, 5, FIR, 1., rot('x', 90))]; rays(24, 1.34, 2.15, .10, RG, m, 0, c)
    m += [bx((0, y + 2.42, z0 - .42), (.62, .22, .04), RG), quad((0, y + 2.42, z0 - .37), (.56, 0, 0), (0, .18, 0), plaque('pq_sm', '司命', base=(.10, .03, .05), ink=(1., .80, .40), worn=0., marg=.06), 2.)]; m += [tube([(.62, y + .66, z0 + .42), (.70, y + 1.5, z0 - .05), (.76, y + 2.15, z0 - .40), (.68, y + 2.42, z0 - .36), (.52, y + 2.34, z0 - .30)], .035, 6, flat('crook', ((.50, .34, .20), (.72, .54, .34), (.88, .72, .50)), 4429, 4.), 1., sub=2)]
    fl = [lathe([(.20, 0), (.12, .10), (.06, .20), (.06, .80), (.22, .92), (.24, 1.0), (.14, .98), (0, .96)], 8, RG, 1.), lathe([(0, .96), (.12, 1.02), (.15, 1.12), (.06, 1.32), (0, 1.46)], 7, FIR, 1.)]; fl = grp(fl, None, (-2.6, .60, 1.1)); m += fl + turn(fl, None, (5.2, 0, 0)); out('fate_throne', m, 1024, 3.4, ao=.45, q=82, light=[[-2.6, 1.9, 1.2, '#ffa050', 9, 5], [2.6, 1.9, 1.2, '#ffa050', 9, 5], [0, 3.9, .3, '#ffb060', 8, 6]], col=[3.6, 2.4], tall=True, aodist=.8, use='天帝空座(场北地标，高 6)，座上倚一根牧羊鞭；正面 +Z')
def link(mat): t = np.linspace(0, U, 15)[:-1]; q = torus_mesh((0, 0, 0), .20, .062, 14, 6, mat, 1., rot('x', 90)); q.P = q.P * V(1, 1, 1) + V(0, 1, 0) * (np.sign(q.P[:, 1]) * .17 * ss(.02, .10, np.abs(q.P[:, 1])))[:, None]; return q
def anchor(m, r):
    """锁座：墨石兽环"""
    m += [lathe([(1.0, -.05), (1.0, .18), (.86, .26), (.80, .50), (.62, .62), (0, .64)], 8, INB, .9, 30), torus_mesh((0, .28, 0), .90, .05, 16, 5, RG), torus_mesh((0, .60, 0), .56, .05, 14, 5, RG), torus_mesh((0, .84, 0), .26, .075, 14, 6, RG, 1., rot('x', 90))]
    for i in range(4): m += grp([lathe([(.16, 0), (.12, .16), (.05, .40), (0, .55)], 5, RG, 1.)], rot('y', 90 * i + 45) @ rot('x', 38), rot('y', 90 * i + 45) @ V(0, .40, .72))
@env
def fate_chain():
    """垂天金锁：自天顶直落，四条锁住黑日"""
    r = RS(4441); m = []; anchor(m, r); q = link(RG); q.tf(rot('y', 90), (0, 1.30, 0)); m.append(q)
    for i in range(1, 15): m.append(inst(q, rot('y', 90 * (i % 2)) , V(0, 0, 0)).tf(None, (.018 * np.sin(i), .58 * i, 0)))
    TG = paper('talr', (.86, .20, .12), None); m += [k for y, s in ((2.6, 1), (4.3, -1)) for k in [strip((s * .10, y, .12), .85, .22, TG, y, V(1, 0, 0), .10)]]; out('fate_chain', m, 512, 1.0, ao=.35, q=86, light=[0, 1.4, .6, '#ffa040', 8, 5], col=.95, tall=True, sway=.01, use='垂天金锁·整(可击破：断一条，天倾一分/Boss 失一重护)，高 9.5')
@env
def fate_chain_cut():
    r = RS(4451); m = []; anchor(m, r); q = link(RG); L = [((.05, 1.24, .05), rot('y', 90) @ rot('x', 12)), ((.38, 1.38, .16), rot('z', 60)), ((.78, .98, .30), rot('z', 40) @ rot('y', 80)), ((1.12, .52, .42), rot('z', 34)), ((1.42, .16, .62), rot('x', 84) @ rot('z', 40)), ((1.70, .10, 1.02), rot('x', 90) @ rot('z', 100)), ((1.42, .18, 1.40), rot('x', 78) @ rot('z', 150)), ((.92, .08, 1.52), rot('x', 90) @ rot('z', 85)), ((-1.35, .10, .85), rot('x', 88) @ rot('z', 30))]
    for i, (p, T) in enumerate(L): k = q if i == 0 else inst(q0, None, None); q0 = q.copy() if i == 0 else q0; (setattr(k, 'share', None) if i == 0 else setattr(k, 'share', q)); k.tf(T, p); m.append(k)
    m.append(rubble(r, 5, (-1.3, .5), (1.2, 1.4), (.10, .20), INB, 120, 4453)); out('fate_chain_cut', m, 512, 1.0, ao=.35, q=86, col=.95, use='垂天金锁·断(同位替换，余锁委地)')
@env
def fate_column():
    """盘龙墨柱"""
    H = 6.4; m = [lathe([(.86, 0), (.86, .22), (.70, .32), (.72, .46), (.50, .60)], 12, INB, 1., 30), lathe([(.50, .60), (.46, H * .5), (.46, H)], 14, INK, .8, 60), lathe([(.46, H), (.70, H + .24), (.80, H + .26), (.80, H + .50), (0, H + .50)], 12, INB, 1., 30), torus_mesh((0, .62, 0), .51, .07, 16, 5, RG), torus_mesh((0, H - .08, 0), .49, .07, 16, 5, RG)]; t = np.linspace(0, 1, 40); an = lambda a: 1.0 - a * 14.5; R = lambda a: .58 + .06 * np.sin(a * 40); B = [V(np.sin(an(a)) * R(a), lerp(4.55, 1.0, a), np.cos(an(a)) * R(a)) for a in t]
    m.append(tube(B, .185 * np.sin(np.clip(t * 1.0 + .10, 0, 1) * np.pi) ** .55 + .012, 6, RG, 1.)); P0 = None
    for i in range(1, 38, 2):
        a = t[i]; d = unit(B[i] * V(1, 0, 1)); q = lathe([(.05, 0), (.03, .10), (0, .20)], 4, RG, .8)
        if P0 is None: P0 = q
        else: q.share = P0
        tn = unit(B[i + 1] - B[i - 1]); up = unit(d + V(0, .35, 0)); sd = unit(np.cross(up, tn)); q.tf(np.stack([sd, up, np.cross(sd, up)], 1), B[i] + d * .09); m.append(q)
    c = B[0] + V(.02, .12, .10); hd = lambda P: (lambda Q: __import__('functools').reduce(lambda a, b: smin(a, b, .05), [ell(Q, (0, .02, 0), (.20, .17, .24)), ell(Q, (0, -.03, .28), (.12, .08, .20)), ell(Q, (0, -.13, .22), (.10, .045, .18)), path(Q, [(.09, .12, -.05), (.16, .30, -.22), (.14, .42, -.40)], [.05, .035, .012]), path(Q, [(0.0, .02, .46), (.0, .06, .50)], [.05, .03])]))(np.stack([np.abs((P - c)[:, 0]), (P - c)[:, 1], (P - c)[:, 2]], 1)); m += [sc(hd, c - V(.4, .35, .6), c + V(.4, .6, .7), .035, 380, RG, 1.1)] + [lathe([(.035, 0), (.02, .03), (0, .035)], 6, FIR, 1.).tf(rot('x', 60), c + V(s * .10, .10, .20)) for s in (-1, 1)]; out('fate_column', m, 1024, .9, ao=.4, q=82, col=.85, tall=True, use='盘龙墨柱(高 6.9)，龙首朝 +Z')
def _rolls(c):
    """命簿架：每格一卷，红签；少数未尽之命泛金光"""
    nx, ny = 9, 5; u, v = c.u * nx, c.v * ny; i, j = np.floor(u), np.floor(v); x, y = u - i - .5, (v - j - .5) * .92; H = lambda k: (np.sin(i * 12.99 + j * 78.23 + k) * 43758.5) % 1; R = np.hypot(x, y + .04); fr = np.maximum(np.abs(x), np.abs(v - j - .5)) > .44; emp = H(1) < .16; lit = H(2) > .84; sp = np.abs(((R * 9 - np.arctan2(y, x) / U) % 1) - .5); disk = R < .34; pal = np.where((H(3) > .5)[:, None], (.80, .68, .48), (.68, .50, .34)); b = np.broadcast_to(A3(.075, .06, .085), (c.n, 3)).copy(); b[disk & ~emp] = (pal * (.62 + .55 * sp[:, None] + .1))[disk & ~emp]; tg = (np.abs(x - .02) < .07) & (y > .16) & (y < .46) & ~emp; b[tg] = (.78, .15, .10); core = (R < .10) & ~emp; b[core] = (.40, .16, .12); b = mix(b, (.46, .24, .12), fr * 1.); gl = (disk & ~emp & lit).astype(float); b = mix(b, (1., .78, .40), gl * .65); return dict(col=np.clip(b, 0, 1), rough=np.full(c.n, .75), h=np.where(disk & ~emp, .03 - R * .04, 0) + fr * .02, emi=A3(1., .56, .20) * (gl * .75)[:, None])
@env
def fate_shelf():
    """命簿架墙 4m：高 4.2"""
    m = [quad((0, 2.05, .16), (1.86, 0, 0), (0, 1.55, 0), MT.reg('lf_rolls', _rolls), 1.3), bx((0, .25, 0), (2., .27, .42), INB, dens=.8), bx((0, 3.80, 0), (2., .20, .40), INK, ax=0), bx((0, 3.62, .30), (2., .035, .14), RG, faces='yYZ'), bx((0, 4.06, 0), (2., .06, .48), INB), bx((0, 4.06, .49), (2., .05, .02), RG, faces='ZYy'), bx((0, 4.06, -.49), (2., .05, .02), RG, faces='zYy')] + [quad((0, 2.05, -.30), (-2., 0, 0), (0, 1.9, 0), INK, .5, 4, 3)]; p = [bx((-1.93, 2.05, .02), (.07, 1.56, .36), INK, ax=1, faces='xXZ')]; m += p + turn(p, None, (3.86, 0, 0)) + [bx((0, y, .20), (1.86, .03, .10), INK, faces='yYZ', ax=0) for y in (1.12, 1.74, 2.36, 2.98)]
    m += [strip((x, 3.58, .46), .75, .26, paper(f'tag{i}', c_, None), i, V(1, 0, 0), .05) for i, (x, c_) in enumerate(((-1.3, (.80, .18, .12)), (.0, (.86, .66, .34)), (1.3, (.80, .18, .12))))]; out('fate_shelf', m, 1024, 2.1, ao=.4, q=84, light=[0, 2.1, 1.0, '#ff9a48', 5, 4.5], col=[2., .42], tall=True, use='命簿架墙 4m 模块(4m 网格，正面 +Z)，泛金光者命未尽')
@env
def fate_shelf_low(): m = ledge(2., .30, -.1, .50, INB, seed=4471, dens=.8) + [bx((0, .56, 0), (2., .06, .33), INB)] + [bx((0, .57, s * .34), (2., .06, .025), RG, faces='zZYy') for s in (-1, 1)]; p = grp([lathe([(.20, 0), (.14, .08), (.16, .26), (.05, .40), (0, .46)], 6, RG, 1.)], None, (-1.75, .60, 0)); m += p + turn(p, None, (3.5, 0, 0)); out('fate_shelf_low', m, 512, 2.1, ao=.35, q=84, col=[2., .34], use='近侧矮阶栏 4m(屏幕下方)')
RGD = flat('rgd', ((.12, .09, .11), (.24, .16, .14), (.40, .28, .20)), 4461, 2.5, .5, None, .3)
def lampt(lit):
    RG = globals()['RG'] if lit else RGD; m = [lathe([(.42, 0), (.40, .08), (.16, .16), (.10, .30), (.06, .42)], 10, RG, 1.), tube([(0, .4, 0), (0, 2.45, 0)], [.05, .04], 6, RG, 1.)]; cup = [lathe([(.02, -.06), (.13, .0), (.15, .06), (.10, .05), (0, .02)], 8, RG, 1.)]; fl = lathe([(0, .02), (.06, .07), (.075, .14), (.03, .26), (0, .34)], 6, FIR, 1.); P_ = [(0, 2.5, 0)] + [(np.sin(a) * R, y, np.cos(a) * R) for R, y, a0, n in ((.46, 2.05, .4, 4), (.66, 1.45, .0, 4)) for a in np.arange(n) / n * U + a0]; m0 = None
    for i, p in enumerate(P_):
        if i: d = V(p[0], 0, p[2]); m.append(tube([(0, p[1] - .42, 0), d * .55 + V(0, p[1] - .40, 0), d + V(0, p[1] - .05, 0)], .024, 5, RG, .8, sub=2))
        for k, q in enumerate(cup + ([fl] if lit else [])): m.append(q.tf(None, p) if i == 0 else inst(q, None, V(*p) - V(*P_[0])))
    return m
@env
def fate_lamp(): out('fate_lamp', lampt(1), 256, .5, ao=.3, q=86, light=[0, 2.3, .2, '#ffa850', 13, 7], col=.4, use='连枝长明灯·燃(九盏；三千六百盏由外向内点)')
@env
def fate_lamp_off(): out('fate_lamp_off', lampt(0), 256, .5, ao=.3, q=86, col=.4, use='连枝长明灯·熄(同位替换：点灯/灭灯机制)')
@env
def fate_eclipse():
    """日蚀：黑日与冕焰，立面朝 +Z，悬于王座之后"""
    def f(c):
        x, y = c.u * 2 - 1, c.v * 2 - 1; R = np.hypot(x, y); a = np.arctan2(x, y); q = np.stack([np.cos(a), np.sin(a), 0 * a], 1); n = fbm(q, 2.2, 4, 4481) + .35 * fbm(q, 7., 2, 4482); L = .50 + .26 * np.clip(.45 + 1.2 * n, 0, 1) + .16 * np.clip(np.cos(a * 2 + .5), 0, 1) ** 4; t = (R - .40) / (L - .40); t2 = np.clip(t + .16 * fbm(np.stack([x, y, 0 * x], 1), 5., 3, 4483), 0, .999); b = ramp(1 - t2, ((.52, .07, .06), (.88, .22, .08), (1., .58, .20), (1., .92, .66)), .25); blk = R < .40; b[blk] = (.012, .01, .02); e = b * np.where(blk, 0, .95)[:, None]; ring = ss(.018, .006, np.abs(R - .405)); b = mix(b, (1., .97, .86), ring); return dict(col=b, rough=np.full(c.n, 1.), h=c.u * 0, emi=mix(e, (1., .92, .74), ring), a=((R < L) & (R < .985)).astype(float))
    m = [quad((0, 0, 0), (6, 0, 0), (0, 6, 0), MT.reg('lf_ecl', f), 1., 3, 3)]; out('fate_eclipse', m, 1024, 6.0, ground=False, ao=0., q=88, light=[0, 0, 2., '#ff8a30', 20, 14], tall=True, use='日蚀(直径 12 面片，中心为原点，黑日 R2.4；俯视战斗镜头看不到，供 Boss 登场/标题低机位)')
@env
def fate_well():
    """斩相井：井中浮着没有五官的白面"""
    r = RS(4491); m = [lathe([(1.75, -.05), (1.75, .16), (1.45, .24), (1.38, .78), (1.52, .86), (1.52, 1.0), (1.08, 1.0), (1.05, .2)], 8, INB, 1., 25), torus_mesh((0, .93, 0), 1.53, .05, 24, 5, RG), torus_mesh((0, .24, 0), 1.50, .04, 24, 5, RG)]; WL = MT.reg('lf_wellw', lambda c: (lambda R, n: dict(col=ramp(np.clip(R + .25 * n, 0, .99), ((.88, .94, 1.), (.52, .66, .84), (.18, .22, .40), (.07, .06, .14)), .5), rough=np.full(c.n, .1), h=n * 0, emi=A3(.60, .78, 1.) * (.34 * np.clip(1 - R - .3 * n, 0, 1))[:, None]))(np.hypot(c.P[:, 0], c.P[:, 2]) / 1.1, fbm(c.P, 2, 3, 4493))); m.append(faceup(grid(np.array([[(np.sin(a) * s, .74, np.cos(a) * s) for a in np.linspace(0, U, 25)] for s in (.01, .6, 1.10)]), WL, 1.2)))
    MK = MT.reg('lf_mask', lambda c: (lambda t: dict(col=ramp(t, ((.60, .64, .78), (.84, .86, .92), (.98, .97, .95))), rough=np.full(c.n, .25), h=c.u * 0, emi=A3(.30, .34, .42) * (.12 * t)[:, None]))(np.clip(.45 + .4 * c.N[:, 1] + .3 * c.N[:, 2] - .4 * np.clip(c.cav, 0, 1), 0, .99))); q = sc(lambda P: np.maximum(smin(ell(P, (0, .02, 0), (.21, .27, .15)), ell(P, (0, -.03, .125), (.035, .09, .05)), .06), -P[:, 2] - .02), (-.3, -.35, -.1), (.3, .35, .25), .022, 260, MK, 1.2); k0 = None
    for x, y, z, rx, ry, rz, s in ((.15, .80, .25, -78, 10, 12, 1.), (-.52, .80, -.15, -84, -30, 40, .9), (.55, .80, -.42, -80, 40, 200, .85), (-.10, .80, .70, -72, 5, -30, .8), (0.0, 1.55, -.10, -18, 8, 6, 1.1), (.85, 1.30, .35, -30, 38, -14, .85), (-.80, 1.75, .10, -12, -32, 12, .8)):
        k = q.copy(); nosdf(k); 
        if k0 is None: k0 = k
        else: k.share = k0
        m.append(k.tf(rot('y', ry) @ rot('x', rx) @ rot('z', rz) * s, (x, y, z)))
    for i in range(8): a = i * U / 8 + .39; m += [bx((np.sin(a) * 1.40, .50, np.cos(a) * 1.40), (.05, .20, .02), RG, rot('y', np.degrees(a)), faces='xXyYZ')]
    out('fate_well', m, 1024, 1.7, ao=.4, q=84, light=[0, 1.6, .2, '#b8d4ff', 5, 5], col=1.7, use='斩相井(召唤点/机关/剧情物)：白面从井中浮起')
if __name__ == '__main__': run(E_)
