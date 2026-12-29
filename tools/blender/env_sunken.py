"""沉水幽都 + 蛊母巢。件原点=可行走面 y=0，水面建议 y≈.12。 run.sh env_sunken.py [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_lib import *
from env_town import BB, WICK, chain, CLAY
from env_dungeon import CL_, BONE, skull, IR
from env_bamboo import SILK
E_ = {}
def env(f): E_[f.__name__] = f; return f
CH_['幽'] = 'v1,3.2,1,9.4 v9,3.2,9,9.6 h1,9.4,9,9.4 v5,.4,5,9.4 p3.7,1.4,2.2,3.6,4,3.8,2,6.4,4.2,6.4 d3.4,5.4,4.3,7.2 p7.7,1.4,6.2,3.6,8,3.8,6,6.4,8.2,6.4 d7.4,5.4,8.3,7.2'
CH_['都'] = 'h1.2,1.8,5.2,1.8 v3.2,.4,3.2,4 h.4,3.8,6,3.8 d5.6,1,.6,6.6 v1.8,5.4,1.8,10 v5,5.4,5,10 h1.8,5.4,5,5.4 h1.8,7.5,5,7.5 h1.8,9.6,5,9.6 v6.8,1,6.8,10 p6.8,1,9.2,1,7.9,4,9.4,6.4,7.4,7.4'
def drown(name, base, amt=1., tint=(.055, .105, .085)):
    """水线以下湿暗、水线处藻带"""
    b0 = MATS[base]
    def f(c):
        o = dict(b0(c)); n = fbm(c.P, 4, 4, 1401); y = c.P[:, 1] + .22 * n; wet = ss(.95, .25, y) * amt; al = ss(.0, .18, y) * ss(.75, .32, y) * ss(-.25, .2, fbm(c.P * V(1, .5, 1), 9, 3, 1402)) * amt; dr = ss(.35, .7, fbm(c.P * V(1, .12, 1), 8, 3, 1403)) * .55 * (np.abs(c.N[:, 1]) < .5) * amt; o['col'] = mix(mix(o['col'] * (1 - .5 * wet)[:, None], np.array(tint) * (1 + .6 * n)[:, None], np.clip(al * .85 + dr, 0, .9)), (.36, .37, .33), ss(.05, .02, np.abs(y - .80)) * .18 * amt); o['rough'] = np.clip(np.broadcast_to(o['rough'], c.n) - .38 * wet, .22, 1); return o
    return MT.reg(name, f)
stone('sk0', (.26, .285, .285), moss=.24, mosscol=(.075, .13, .10), seed=1405, carve=joints(.8, .36, .014), lichen=.35); SK = drown('sk', 'sk0'); stone('skp0', (.28, .30, .30), moss=.20, mosscol=(.075, .13, .10), seed=1407, lichen=.4); SKP = drown('skp', 'skp0')
wood('wk0', (.17, .14, .11), moss=.35, seed=1409); WK = drown('wk', 'wk0', .8); wood('wkr0', (.19, .14, .11), paint=(.20, .05, .04), moss=.3, seed=1410, worn=1.); WKR = drown('wkr', 'wkr0', .8); plaster('plk0', (.29, .30, .265), brick=(.20, .19, .17), peel=.42, seed=1411, soot=.35); PLK = drown('plk', 'plk0'); TIK = rtiles('tik', (.115, .15, .155), seed=1413, moss=.42, loss=.09); GRN = MT.reg('verdi', lambda c: (lambda n, n2, q: dict(col=mix(mix(np.array([.20, .165, .095]) * (1 + .3 * n2)[:, None], (.11, .24, .20), ss(-.15, .25, n + n2 * .4)), (.05, .07, .06), ss(.2, .6, -n)), rough=.5 + .3 * ss(-.1, .3, n), metal=.7 * ss(.25, -.1, n + n2 * .4), h=n2 * .003))(fbm(c.P, 3.2, 5, 1415), fbm(c.P, 22, 4, 1416), 0))
def weedcard(name, seed, col, col2, n=9, asp=.4):
    r = RS(seed); S = []
    for i in range(n):
        x = asp * r.uniform(.25, .75); h = r.uniform(.55, .98); p = [(x + asp * .16 * np.sin(k * 1.3 + i * 2) * k / 5, h * k / 5) for k in range(6)]; l = r.uniform(.5, 1.)
        for (a, b), (c_, d), k in zip(p[:-1], p[1:], range(5)): S.append([a, b - .02, c_ + (c_ - a) * .3, d + .05, .024 - .002 * k, 1, l, r.rand() * .5])
    cards(name, strokes(S, asp), col, col2, None, seed, .4); return M_(name)
KP = weedcard('kelp', 1421, (.055, .10, .065), (.12, .13, .05)); KP2 = weedcard('kelp2', 1423, (.11, .055, .06), (.16, .10, .06), 7)
def weeds(cs, r, m, mst, h=1., mat=None, n=4):
    mat = mat or KP
    for x, z in cs:
        for i in range(n): a = r.rand() * 6.28; d = V(np.sin(a), 0, np.cos(a)); k = h * r.uniform(.6, 1.1); q = dbl(card(V(x, -.1, z) + d * r.uniform(0, .15), V(d[2], 0, -d[0]), V(0, 1, 0) + d * r.uniform(.05, .35), k * .45, k, mat, 4, r.uniform(.1, .5), mst.get(mat)), unit(V(0, 1, 0) + d * .3)); mst.setdefault(mat, q); m.append(q)
def hang(pts, r, m, mst, l=.8):
    for p in pts: a = r.rand() * 6.28; q = dbl(card(p, (np.cos(a), 0, -np.sin(a)), (0, -1, .05), l * .4, l * r.uniform(.6, 1.2), KP, 2, 0, mst.get(KP)), V(np.sin(a), .4, np.cos(a))); mst.setdefault(KP, q); m.append(q)
@env
def sunken_hall():
    """半淹殿宇：仅露上半身与重檐，屋顶塌一洞，内有幽光"""
    r = RS(1431); W, D = 3.7, 2.4; y1 = 1.75; GW = lattice('win_dr', .55, 6, 5, torn=.25, col=(.30, .42, .38), emi=(.25, .85, .75)); m = []; mst = {}; xs = [-W, -2.1, -.75, .75, 2.1, W]
    for a, b, k in zip(xs[:-1], xs[1:], (1, 1, 0, 1, 1)):
        c = (a + b) / 2; w = (b - a) / 2
        if k: m += [quad((c, .55, D), (w, 0, 0), (0, .75, 0), PLK, .8, 3, 3), quad((c, 1.05, D + .03), (w - .22, 0, 0), (0, .42, 0), GW, 1.2)] + [beam((c, 1.05 + s * .46, D + .05), (w - .14, .045, .05), WKR, dens=.7) for s in (-1, 1)]
        else: m += [quad((c, .6, D - .5), (w, 0, 0), (0, 1.1, 0), BL, .3), grp([quad((0, 0, 0), (.36, 0, 0), (0, .95, 0), GW, 1.2)], rot('y', 32) @ rot('z', 5), (-.45, .7, D + .12))]
    m += [pole((x, -.5, D + .02), (x, y1, D + .02), .15, .14, WKR, 8, 0, n=2) for x in xs] + [beam((0, y1 - .08, D + .04), (W + .2, .13, .11), WKR, dens=.6)] + [quad((0, .6, -D), (-W, 0, 0), (0, 1.1, 0), PLK, .4, 4, 2)] + [k for s in (-1, 1) for k in endwall(D, -.4, y1, W, s, PLK, None, cols=False)]
    m += hipskirt(W - .1, D - .1, y1 + .62, 1.35, .82, TIK, WK, .34, step=.6); y2 = y1 + 1.25; m += [quad((0, (y1 + y2) / 2 + .2, s * (D - .55)), (s * (W - .6), 0, 0), (0, .55, 0), PLK, .6, 4, 2) for s in (-1, 1)] + [quad((s * (W - .6), (y1 + y2) / 2 + .2, 0), (0, 0, -s * (D - .55)), (0, .55, 0), PLK, .6, 3, 2) for s in (-1, 1)]
    G = gable(W * 2 + .4, D + .45, y2 + 1.95, 1.65, up=.48, mat=TIK, dens=.66, nu=17, nv=8, step=.6, rh=.24, rmat=SKP); hole = lambda P: np.hypot((P[:, 0] - 1.7) / .95, (P[:, 2] - 1.3) / .70)
    for k in G[:2]: c = k.P[k.F].mean(1); q = hole(c) > .8 + .25 * np.sin(np.arctan2(c[:, 2] - 1.3, c[:, 0] - 1.7) * 5); k.F = k.F[q]; k.crease = k.crease[q]
    m += G + [pole((1.1 + i * .55, y2 + 1.7, .2), (1.15 + i * .5, y2 + .4, D + .3), .045, .04, WK, 5, 0, .7, 2) for i in range(3)] + [grid(np.array([[(s * (W - .62), lerp(y2 + .3, y2 + 1.95, t), a * (D - .3) * (1 - .95 * t)) for a in (-1, 0, 1)] for t in (0, 1)]), PLK, .7, False, s < 0) for s in (-1, 1)]
    m += grp([quad((0, 0, .04), (.62, 0, 0), (0, .30, .05), plaque('pq_yd', '幽都', base=(.04, .06, .06), ink=(.42, .46, .28), worn=.8), 1.3), bx((0, 0, 0), (.67, .35, .03), WK, rot('x', 9), .5)], rot('z', 6), (0, y1 + .55 + .55, D - .3)); hang([V(x, y1 + .0 + r.uniform(0, .15), D + 1.25) for x in np.linspace(-4.4, 4.4, 9)], r, m, mst, .7); weeds([(-3.9, 2.9), (3.6, 3.0), (1.4, 3.0), (-4.3, -.5)], r, m, mst, .8)
    grp_ = grp(m, rot('z', 2.2) @ rot('x', 1.4), (0, -.05, 0)); out('sunken_hall', grp_, 1024, 4.6, light=[0, .9, 2.9, '#4fe0d0', 14, 6], col=[4.1, 2.8], tall=True, aodist=.9, use='半淹重檐殿')
@env
def sunken_roof():
    """只露屋脊的沉屋，斜插水中，可作障碍"""
    r = RS(1441); m = gable(5.6, 2.2, 1.75, 1.7, up=.42, mat=TIK, dens=.75, nu=13, nv=7, step=.55, rh=.22, rmat=SKP); hole = lambda P: np.hypot((P[:, 0] + 1.1) / .8, (P[:, 2] - 1.05) / .6)
    for k in m[:2]: c = k.P[k.F].mean(1); q = hole(c) > .8 + .3 * np.sin(np.arctan2(c[:, 2] - 1.05, c[:, 0] + 1.1) * 4); k.F = k.F[q]; k.crease = k.crease[q]
    m += [pole((-1.6 + i * .5, 1.5, .25), (-1.65 + i * .5, .15, 2.0), .05, .045, WK, 5, 0, .7, 2) for i in range(3)] + [grid(np.array([[(s * 2.45, lerp(.0, 1.7, t), a * 2.0 * (1 - .95 * t)) for a in (-1, 0, 1)] for t in (0, 1)]), PLK, .7, False, s < 0) for s in (-1, 1)]; m = grp(m, rot('z', -9) @ rot('x', -6), (0, -.25, 0)); weeds([(-2.6, 1.6), (2.3, 2.1), (.4, 2.3), (2.9, -.6)], r, m, {}, .9); out('sunken_roof', m, 1024, 2.8, col=[2.8, 1.9], aodist=.8, use='沉屋屋脊')
def rail(x0, x1, z, y, h=.62, brk=(), mst=None):
    """石栏：望柱+栏板"""
    n = max(1, int(round((x1 - x0) / 1.33))); xs = np.linspace(x0, x1, n + 1); P_ = [bx((0, h * .55, 0), (.10, h * .55, .10), SKP, faces='xXzZY', dens=1.), lathe([(.07, 0), (.12, .07), (.10, .17), (0, .22)], 6, SKP, 1.).tf(None, (0, h * 1.1, 0))]; pn = bx((0, h * .48, 0), (.55, h * .36, .055), SKP, faces='zZY', dens=.9); m = []; first = True; f2 = True
    for i, x in enumerate(xs):
        if ('p', i) not in brk: m += grp(P_, None, (x, y, z)) if first else turn(P_m, None, (x - xm, 0, 0)); P_m, xm = (P_, x) if first else (P_m, xm); first = False
        if i < n and ('b', i) not in brk: c = (x + xs[i + 1]) / 2; m += grp([pn], None, (c, y, z)) if f2 else turn([pnm], None, (c - cm, 0, 0)); pnm, cm = (pn, c) if f2 else (pnm, cm); f2 = False
    return m
@env
def sunken_bridge():
    """石桥 4m 模块：沿 X，净宽 2.8，面高 .30"""
    r = RS(1451); m = ledge(2.0, 1.6, -.5, .30, SK, seed=1452, dens=.85, jit=.02) + rail(-1.995, 2.0 - 1.33, -1.45, .28) + rail(-1.33, .0, 1.45, .10, .34); m += ledge(2.0, .13, .1, .40, SKP, 0, 1.47, seed=1454, dens=.8); weeds([(-1.2, 1.75), (1.4, 1.75), (.2, -1.8)], r, m, {}, .6, n=3); out('sunken_bridge', m, 512, 2.2, q=82, col=None, walk=.30, use='石桥 4m 模块；远侧(-Z)石栏，近侧低缘')
@env
def sunken_bridge_broken():
    r = RS(1461); xs, tops = stepped(np.linspace(-1.6, 1.6, 5), np.array([.1, .75, .35, .9, .2]), .24, 1462, .08); e = np.array([(2.0 - t * 2.2, z) for z, t in zip(xs, tops)]); m = [grid(np.array([[(-2.0, .30, z), (-.9, .30, z), (x, .27, z)] for x, z in e]), SK, .85, False, True), grid(np.array([[(x, .27, z) for x, z in e], [(x - .05, -.1, z) for x, z in e], [(x - .2, -.5, z) for x, z in e]]), SK, .85, False, False, 30)]
    m += [quad((-.4, -.1, s * 1.6), (s * 1.6, 0, 0), (0, .4, 0), SK, .85, 3, 2) for s in (-1, 1)] + rail(-1.995, -.665, -1.45, .28) + rail(-1.995, -.665, 1.45, .10, .34); m.append(rubble(r, 8, (.6, -1.3), (1.9, 1.4), (.18, .36), SKP, 420, 1463, y=-.02)); m += [grp([bx((0, 0, 0), (.12, .40, .12), SKP)], rot('z', 70) @ rot('x', 20), (1.3, .15, -.9))]; weeds([(1.7, .4), (.9, 1.7)], r, m, {}, .7); out('sunken_bridge_broken', m, 512, 2.2, q=82, walk=.30, use='断桥端头，断口朝 +X')
def dcol(name, H, r0, seed, brk, use, extra=None, tris=900):
    r = RS(seed); d = unit(r.randn(3) * V(1, .0, 1) + V(0, 1.9, 0))
    def f(P):
        a = np.arctan2(P[:, 0], P[:, 2]); R = np.hypot(P[:, 0], P[:, 2]); q = R - r0 * (1 - .06 * P[:, 1] / 3) + .012 * np.cos(a * 16) - .012 * fbm(P, 5, 3, seed); dr = np.abs(((P[:, 1] + .3) / .92 + .5) % 1 - .5) * .92; q = q + .02 * ss(.03, .0, dr); q = np.maximum(q, -P[:, 1] - .3)
        if brk: q = smax(q, (P - V(0, H, 0)) @ d + .10 * fbm(P, 3.5, 4, seed + 1) + .05 * fbm(P, 9, 2, seed + 3, ridge=True), .015)
        else: q = np.maximum(q, P[:, 1] - H); q = np.minimum(q, box(P, (0, H + .06, 0), (r0 * 1.35, .12, r0 * 1.35), .03))
        return np.minimum(q, np.minimum(np.maximum(np.hypot(R - r0 * 1.05, (P[:, 1] - .22) * .9) - .15, -1), box(P, (0, -.02, 0), (r0 * 1.55, .14, r0 * 1.55), .02)))
    e = r0 * 1.62; m = [sc(f, (-e, -.2, -e), (e, H + .5, e), max(.034, H / 85), tris, SKP, .9)]; mst = {}
    if extra: extra(r, m, mst)
    weeds([(np.sin(a) * r0 * 1.5, np.cos(a) * r0 * 1.5) for a in (.4, 2.4, 4.6)], r, m, mst, .7, n=3); out(name, m, 512, r0 * 1.5, col=r0 * 1.45, tall=H > 2.2, use=use)
@env
def sunken_pillar(): dcol('sunken_pillar', 3.9, .40, 1471, False, '沉殿石柱', lambda r, m, mst: (m.append(torus_mesh((0, 2.7, 0), .43, .035, 14, 5, GRN)), hang([V(np.sin(a) * .5, 3.95, np.cos(a) * .5) for a in (0., 1.2, 2.2, 3.9, 5.)], r, m, mst, .9)))
@env
def sunken_pillar_broken():
    def ex(r, m, mst):
        f = lambda P: (lambda Q: np.maximum(np.hypot(Q[:, 0], Q[:, 2]) - .37 + .010 * np.cos(np.arctan2(Q[:, 0], Q[:, 2]) * 16) + .02 * fbm(P, 5, 3, 1482), np.abs(Q[:, 1]) - .75 + .10 * fbm(P, 5, 3, 1483)))((P - V(1.15, .22, .55)) @ (rot('y', 30) @ rot('z', 84))); m.append(sc(f, (.2, -.2, -.35), (2.1, .75, 1.5), .036, 420, SKP, .85)); m.append(rubble(r, 5, (-.2, .7), (.6, 1.1), (.10, .20), SKP, 180, 1484))
    dcol('sunken_pillar_broken', 1.7, .40, 1481, True, '断柱与倒节', ex, 700)
@env
def sunken_bell():
    """沉钟：巨大铜钟斜陷淤泥，铭文幽亮"""
    r = RS(1491); def_ = lambda c: (lambda o, a, q, rn: dict(col=mix(mix(o['col'], np.array(o['col']) * .35, q * .8), (.45, 1., .85), rn * .7), rough=o['rough'], metal=o['metal'] * (1 - rn), h=o['h'] + q * .012, emi=np.array([.20, .95, .78]) * (rn * .8)[:, None]))(MATS['verdi'](c), 0, np.clip((np.abs(np.abs(c.v - .52) - .10) < .008) * 1. + (np.abs((c.u * 8) % 1 - .5) > .485) * (np.abs(c.v - .50) < .28) + (np.abs(c.v - .84) < .008), 0, 1), glyphs(c.u * 22, (c.v - .56) / .055, 1493) * (c.v > .56) * (c.v < .56 + .055 * 3) * ss(-.25, .1, fbm(c.P, 3, 3, 1494)))
    BM = MT.reg('bellm', def_); t = [(0, 2.12), (.45, 2.08), (.72, 1.90), (.82, 1.6), (.86, 1.1), (.93, .55), (1.04, .18), (1.12, 0)][::-1]; g = lathe(t, 26, BM, 1.1, 60); gi = lathe([(.98, .0), (.80, .8), (.6, 1.7), (0, 1.9)], 18, BL, .4); gi.F = gi.F[:, ::-1]; lp = lathe([(1.12, .0), (.98, .0)][::-1], 26, GRN, .8); m = [g, gi, lp]
    m += [lathe([(.10, -.05), (.13, .0), (.10, .05), (0, .07)][:], 8, GRN, .9).tf(rot('x', 90), (0, 0, 0)).tf(rot('y', a), (np.sin(np.radians(a)) * .96, .42, np.cos(np.radians(a)) * .96)) for a in (0, 90, 180, 270)]; f = lambda P: np.minimum(path(P, catmull(np.array([(-.42, 2.05, 0), (-.40, 2.45, .0), (0, 2.62, 0), (.40, 2.45, 0), (.42, 2.05, 0)]), np.linspace(0, 1, 9)), [.09] * 9, .02), 9) + .02 * np.sin(P[:, 0] * 40); m.append(sc(f, (-.6, 1.95, -.2), (.6, 2.8, .2), .03, 260, GRN)); m = grp(m, rot('z', -24) @ rot('x', 14), (-.1, .10, 0)); f2 = lambda P: ell(P, (-.2, -.16, 0), (1.75, .42, 1.55)) + .07 * fbm(P, 3.5, 4, 1495); m.append(sc(f2, (-2.1, -.1, -1.8), (1.8, .42, 1.8), .06, 380, drown('siltm', 'soilk0', .7) if soil('soilk0', (.14, .125, .10), .0, 1496) else 0, .7)); m.append(rubble(r, 6, (-1.6, .6), (1.4, 1.5), (.12, .24), SKP, 240, 1497)); mst = {}; weeds([(-1.5, .7), (1.2, 1.0), (1.5, -.3)], r, m, mst, .8); hang([V(-.3, 2.1, .85), V(.5, 1.7, 1.0)], r, m, mst, .8)
    out('sunken_bell', m, 1024, 1.45, q=80, light=[0, 1.1, 1.5, '#4fe0c8', 10, 5], col=1.35, use='沉钟(事件/地标)')
@env
def sunken_weeds(): r = RS(1501); m = []; mst = {}; weeds([(0, 0), (.35, .2), (-.3, .25), (.05, -.35)], r, m, mst, 1.25, KP, 4); weeds([(-.1, .1), (.3, -.2)], r, m, mst, .9, KP2, 3); out('sunken_weeds', m, 256, .6, sway=.2, use='水草丛·散布(可实例化)')
@env
def sunken_lotus():
    r = RS(1511); PD = MT.reg('pad', lambda c: (lambda x, y, n: (lambda R, a: dict(col=mix(mix(np.array([.085, .125, .07]) * (1 + .5 * n)[:, None], (.20, .15, .07), ss(.55, .95, R + n * .4)), (.16, .20, .12), ss(.93, .99, np.cos(a * 11)) * .5), rough=np.full(c.n, .45), h=ss(.9, .99, np.cos(a * 11)) * .004, a=((R < .97 + .03 * np.sin(a * 9)) & ~((np.abs(a - 1.2) < .10) & (R > .1))).astype(float)))(np.hypot(x, y), np.arctan2(x, y)))(c.u * 2 - 1, c.v * 2 - 1, fbm(c.P, 6, 4, 1512))); m = []; ms = None
    for i in range(9):
        a = i * 2.4; R = .28 * np.sqrt(i) * 1.15; s = r.uniform(.24, .46); y = r.choice([.10, .13, .34, .5]) if i % 3 == 0 else .125; t = r.uniform(-.25, .25, 2) * (y > .2); X = np.linspace(-1, 1, 4); q = dbl(grid(np.array([[V(np.sin(a) * R + s * u, y + s * (t[0] * u + t[1] * v) + .10 * s * (u * u + v * v) * (1 if y > .2 else .15), np.cos(a) * R + s * v) for u in X] for v in X]), PD, 1.2), V(0, 1, 0));
        if ms is not None: q.share = ms
        ms = ms or q; m.append(q); m += [tube([(np.sin(a) * R, y, np.cos(a) * R), (np.sin(a) * R * .9, -.1, np.cos(a) * R * .9)], .012, 4, WK, .5)] if y > .2 else []
    PDD = MT.reg('podm', lambda c: dict(col=np.array([.17, .125, .075]) * (1 + .5 * fbm(c.P, 20, 3, 5))[:, None], rough=np.full(c.n, .8), h=c.u * 0)); 
    for x, z, h, l in ((.1, .2, .95, .2), (-.35, -.1, .75, -.25), (.45, -.3, .6, .3)): m += [tube([(x, -.1, z), (x + l * .3, h * .7, z), (x + l, h, z + .05), (x + l * 1.3, h * .88, z + .09)], .014, 4, WK, .6, sub=2), lathe([(0, -.09), (.03, -.06), (.085, .0), (.07, .01), (0, .0)], 8, PDD, 1.4).tf(rot('z', -120 if l > 0 else 120), (x + l * 1.38, h * .84, z + .1))]
    out('sunken_lotus', m, 256, .9, use='枯荷·散布')
LP = MT.reg('petal', lambda c: (lambda n: dict(col=mix(np.array([.72, .40, .32]), (.75, .66, .50), c.v) * (.8 + .3 * n)[:, None], rough=np.full(c.n, .7), h=n * .001, emi=np.array([1., .52, .24]) * (.75 * (1 - c.v) ** 1.2 + .12)[:, None]))(fbm(c.P, 20, 3, 1521)))
def rlamp(c, s, r):
    ps = []; mst = None
    for j, (n, R, t) in enumerate(((8, .19, 62), (6, .12, 28))):
        for i in range(n):
            Q = np.array([[(w * x, v * .20, .03 * (1 - x * x) * -1 + .05 * v * v) for x in (-1, 0, 1)] for v, w in ((0, .035), (.35, .075), (.7, .065), (1, .004))]); q = dbl(grid(Q, LP, 1.6)); q = q if mst is None else inst(mst); mst0 = q if mst is None else None
            if mst is None: mst = q.copy(); q.tf(rot('y', 0)); mr = q
            else: q.share = mr
            q.tf(rot('y', (i + .5 * j) * 360 / n) @ rot('x', t), (0, 0, 0)); a = np.radians((i + .5 * j) * 360 / n); q.tf(None, (np.sin(a) * .07, .03, np.cos(a) * .07)); ps.append(q)
    ps += [lathe([(.15, .0), (.16, .03), (0, .035)], 9, WB, 1.), lathe([(.022, .03), (.02, .12), (0, .125)], 5, CR), lathe([(.004, .12), (.022, .155), (.012, .20), (0, .24)], 5, FL)]; return grp(ps, np.diag([s, s, s]) @ rot('y', r.uniform(0, 90)), c)
@env
def sunken_lamp(): out('sunken_lamp', rlamp((0, 0, 0), 1.35, RS(1)), 128, .28, q=86, light=[0, .5, 0, '#ffa050', 5, 3.5], use='莲花河灯·浮水面(y=水面)')
@env
def sunken_lamps():
    r = RS(1531); a = rlamp((0, 0, 0), 1.35, r); m = list(a)
    for x, z, s in ((.55, .25, .85), (-.45, .4, .95), (.15, -.55, .8), (-.6, -.3, .7), (.85, -.25, .7)): m += [inst(k, rot('y', r.uniform(0, 360)) @ np.diag([s] * 3), (x, 0, z)) for k in a]
    out('sunken_lamps', m, 128, .9, q=86, light=[0, .6, 0, '#ffa050', 12, 5], use='河灯群')
@env
def sunken_wreck():
    """沉船：肋骨外露的半截楼船，桅杆斜倒"""
    r = RS(1541); L = 3.4; hw = lambda z: 1.15 * (1 - np.clip(z / L, 0, 1) ** 2.4 * .92); up = lambda z: .75 * np.clip(z / L, 0, 1) ** 2.2; sec = [(1., 1.05), (1.0, .62), (.82, .18), (.42, -.12), (0, -.22)]; zs = np.linspace(-1.0, L, 10); m = []
    for s in (-1, 1): Q = np.array([[(s * x * hw(z), (y if not (k == 0 and s > 0) else y - .28 * np.sin(z * 3) - .25) + up(z), z) for k, (x, y) in enumerate(sec)] for z in zs]); g = shell(Q, .07, WK, WK, False, .9, .5, s < 0, 40); g = list(flat_([g])); [planks_attr(q, 2, 7 + s) for q in g]; m += g
    for i, z in enumerate((-2.6, -2.1, -1.6, -1.1, -.4, .5, 1.4)):
        for s in (-1, 1): h = r.uniform(.55, 1.2) if z < -.9 else 1.12; m.append(tube([(0, -.16, z), (s * .5 * hw(z), -.06, z), (s * .86 * hw(z), .24, z), (s * .97 * hw(z), .68, z), (s * .98 * hw(z) - s * .02, h, z)], [.055, .06, .06, .055, .035], 5, WK, .7))
    m += [beam((0, -.14, -.6), (.07, .08, 2.5), WK, dens=.6), tube([(0, .1, L - .3), (0, 1.0, L + .05), (0, 1.75, L + .25), (0, 2.1, L + .05)], [.10, .10, .08, .03], 6, WK, .8, sub=2)] + [bx((0, .82 + up(z) * .8, z), (hw(z) * .93, .03, .13), WK, rot('z', r.uniform(-3, 3)), ax=0, faces='YzZ') for z in (1.35, 1.65, 1.95, 2.25, 2.5)]
    m += [pole((-.2, .2, .3), (2.5, 2.6, -.9), .10, .06, WK, 7, .0, .8, 3), pole((1.3, 2.35, -.0), (2.0, 1.3, -1.6), .05, .04, WK, 5)]; sl = MT.cloth('sail', (.27, .24, .19), weave=0, dirtk=1.); Q = np.array([[V(*lerp(V(1.35, 2.3, -.05), V(1.98, 1.35, -1.55), u)) + V(.05 * np.sin(v * 5 + u * 3), -1.05 * v * (.5 + .5 * abs(np.sin(u * 7 + 1))), .12 * np.sin(u * 8) * v) for u in np.linspace(0, 1, 9)] for v in np.linspace(0, 1, 4)]); m.append(dbl_(Q, sl)); m = grp(m, rot('z', 11) @ rot('x', -7), (0, .12, -.3)); mst = {}; weeds([(1.2, 1.2), (-1.2, .4), (-.6, -2.4), (.9, -1.6)], r, m, mst, .9); hang([V(-1.0, 1.1, .8), V(1.1, .9, 1.4)], r, m, mst, .7); out('sunken_wreck', m, 1024, 2.4, q=78, col=[1.3, 3.2], use='沉船，船首 +Z')
def dbl_(Q, mat): return dbl(grid(np.asarray(Q), mat, 1.))
@env
def sunken_wall():
    r = RS(1551); xs, tops = stepped(np.linspace(-2, 2, 7), np.array([2.0, 2.15, 1.5, 1.75, .95, 1.1, .6]), .36, 1552, .06); A = [grid(np.array([[(x, h * q - .3 * (1 - q), s * (.62 - .10 * q)) for x, h in zip(xs, tops)] for q in (0, .35, .7, 1)]), SK, .85, False, s < 0) for s in (1, -1)]; m = A + [grid(np.array([[(x, h, s * .52) for x, h in zip(xs, tops)] for s in (1, 0, -1)]), SK, .8)] + [quad((s * 2, h / 2 - .15, 0), (0, 0, -s * .58), (0, h / 2 + .15, 0), SK, .6) for s, h in ((-1, tops[0]), (1, tops[-1]))]; m.append(rubble(r, 8, (.2, .6), (2.0, 1.4), (.14, .30), SKP, 340, 1553)); mst = {}; weeds([(-1.5, .85), (.1, .9), (1.3, 1.3)], r, m, mst, .8); hang([V(-1.5, 1.95, .56), V(-.6, 1.5, .58), V(.6, 1., .6)], r, m, mst, .7); out('sunken_wall', m, 512, 2.1, col=[2.0, .65], use='沉城残墙 4m')
@env
def sunken_paifang():
    """幽都牌坊：半沉石坊，净宽 3.4"""
    m = []; r = RS(1561); P1 = [bx((-2.0, 1.55, 0), (.24, 1.95, .24), SKP, faces='xXzZ', dens=.8)] + ledge(.42, .62, -.4, .42, SKP, -2.0, 0, seed=1562) + [lathe([(.0, .0), (.30, .0), (.34, .12), (.30, .42), (.18, .56), (0, .60)], 9, SKP, .9).tf(rot('x', 0), (-2.0, .42, .42))]; m += P1 + turn(P1, None, (4.0, 0, 0)); m += [bx((0, 2.75, 0), (2.35, .20, .17), SKP, dens=.8), bx((0, 3.35, 0), (2.6, .16, .20), SKP, dens=.8), quad((0, 3.05, .10), (.75, 0, 0), (0, .20, 0), plaque('pq_yd2', '幽都', base=(.18, .20, .20), ink=(.30, .75, .62), metal=0., worn=.6, marg=.08), 1.6), bx((0, 3.05, 0), (.80, .16, .09), SKP, dens=.8)]
    m += gable(6.0, .85, 4.15, .55, up=.42, mat=TIK, dens=.8, nu=11, nv=4, step=.5, rh=.2, rmat=SKP) + [chain([(-1.6, 2.6, .1), (-.9, 1.9, .15), (-.3, 1.55, .1)], .07, IR)] + lampion((1.35, 2.05, .1), 1.3, lit_paper('ydlan', (.30, .55, .50), (.25, .95, .82), 1.)) + [tube([(1.35, 2.55, .1), (1.35, 2.4, .1)], .012, 4, RP)]; mst = {}; hang([V(x, 3.6, .85) for x in (-2.6, -1.4, .3, 1.9, 2.7)], r, m, mst, .8); weeds([(-2.5, .7), (2.4, .8)], r, m, mst, .8); out('sunken_paifang', m, 1024, 2.7, q=78, light=[1.35, 2.0, .5, '#4fe0d0', 9, 5], colliders=[[-2, 0, .5], [2, 0, .5]], tall=True, use='幽都牌坊，净宽 3.4')
@env
def sunken_guard():
    """镇水兽：蹲踞石兽，半身淹没，目有幽光"""
    ey = MATS['skp']
    def g(c): o = ey(c); q = ss(.055, .045, np.sqrt((np.abs(c.P[:, 0]) - .155) ** 2 + (c.P[:, 1] - 1.66) ** 2 + (c.P[:, 2] - .55) ** 2) - .02); o['emi'] = np.array([.25, 1., .85]) * q[:, None]; o['col'] = mix(o['col'], (.4, 1, .85), q); return o
    GM = MT.reg('guardm', g)
    def f(P):
        Q = P.copy(); Q[:, 0] = np.abs(P[:, 0]); d = smin(ell(Q, (0, .72, -.25), (.42, .62, .52)), ell(Q, (0, 1.05, .12), (.38, .45, .36)), .15); d = smin(d, ell(Q, (.36, .45, -.35), (.22, .36, .42)), .08); d = smin(d, path(Q, [(.27, 1.05, .28), (.29, .6, .46), (.28, .24, .52)], [.17, .135, .12], .03), .06); d = smin(d, box(Q, (.28, .20, .62), (.13, .07, .17), .05), .04); d = smin(d, box(Q, (.42, .20, .05), (.12, .07, .22), .05), .05)
        h = smin(ell(Q, (0, 1.58, .28), (.35, .33, .34)), box(Q, (0, 1.45, .58), (.19, .13, .17), .07), .08); h = smin(h, ell(Q, (.0, 1.55, .73), (.11, .07, .07)), .04); h = smin(h, path(Q, [(.06, 1.76, .60), (.18, 1.79, .54), (.30, 1.72, .38)], [.05, .06, .04], .02), .03); h = smax(h, -ell(Q, (.155, 1.66, .59), (.07, .05, .06)), .02); h = smin(h, sphere(Q, V(.155, 1.66, .55), .055), .01); h = smax(h, -box(Q, (0, 1.36, .72), (.13, .035, .16), .02), .02); h = np.minimum(h, cap(Q, (.10, 1.40, .72), (.10, 1.30, .74), .03, .008))
        a = np.arctan2(P[:, 0], P[:, 1] - 1.5); mn = ell(Q, (0, 1.50, .10), (.52, .52, .30)) - .05 * np.cos(a * 11) * ss(.1, .4, np.hypot(Q[:, 0], P[:, 1] - 1.5)); d = smin(d, smin(h, mn, .04), .05); d = smin(d, path(Q, [(.24, 1.88, .16), (.34, 2.10, .05), (.28, 2.30, -.08)], [.07, .055, .015], .02), .03); d = smin(d, path(P, [(0, .5, -.7), (.05, 1.0, -.9), (.0, 1.45, -.75), (-.05, 1.6, -.55)], [.12, .13, .14, .05], .03), .05); return d + .012 * fbm(P, 7, 4, 1571)
    m = [sc(f, (-.75, .05, -1.15), (.75, 2.4, .95), .032, 2300, GM, 1.)] + ledge(.72, 1.0, -.4, .20, SK, 0, -.08, seed=1572); r = RS(1573); mst = {}; weeds([(-.8, .8), (.85, .5), (.7, -.9)], r, m, mst, .8); hang([V(.3, 1.35, .5), V(-.35, 1.0, .35)], r, m, mst, .5); out('sunken_guard', grp(m, rot('z', 4)), 1024, .95, q=78, col=[.75, 1.], use='镇水石兽')
@env
def sunken_sluice():
    """水闸：石墩、铁木闸板、绞盘(交互朝 +Z)"""
    r = RS(1581); m = [k for s in (-1, 1) for k in ledge(.42, .75, -.5, 2.2, SK, s * 1.75, 0, seed=1582 + s, dens=.8)] + [bx((0, 2.42, 0), (2.35, .22, .40), SKP, dens=.8)]; m += [bx((-1.12 + .45 * i, .95 + .02 * (i % 2), 0), (.215, 1.15, .06), WK, ax=1, faces='xXzZY') for i in range(6)] + [bx((0, y, .075), (1.33, .06, .02), IR, dens=.7) for y in (.35, 1.05, 1.75)]; wh = [torus_mesh((0, 0, 0), .52, .045, 14, 5, GRN, 1., rot('x', 90))] + [pole((np.sin(a) * .1, np.cos(a) * .1, 0), (np.sin(a) * .66, np.cos(a) * .66, 0), .035, .03, WK, 5, 0, .8, 2) for a in np.arange(6) / 6 * 6.283] + [lathe([(.12, -.10), (.14, .0), (.12, .10), (0, .12)], 8, GRN).tf(rot('x', 90))]; m += grp(wh, None, (0, 1.75, .52)) + [pole((0, 1.75, .10), (0, 1.75, .6), .06, .06, IR, 6, 0, .8, 2)] + [chain([(s * .55, 2.25, .25), (s * .55, 1.75, .14)], .07, IR) for s in (-1, 1)]; mst = {}; hang([V(x, 2.25, .42) for x in (-1.9, -.9, 1.2, 2.0)], r, m, mst, .7); weeds([(-1.9, 1.0), (1.8, 1.0)], r, m, mst, .7); out('sunken_sluice', m, 512, 2.2, q=84, col=[2.2, .7], use='水闸绞盘(sluice)')
@env
def sunken_drain():
    r = RS(1591); a = np.linspace(-.15, np.pi + .15, 11); inn = np.array([(.62 * np.cos(q), .55 + .62 * np.sin(q)) for q in a]); X = np.array([(1.15 * np.sign(np.cos(q)) * min(1, abs(np.cos(q)) * 1.5), .55 + min(.98, 1.35 * max(np.sin(q), -.4))) for q in a]); m = [grid(np.array([[(p[0], p[1], .45) for p in q] for q in (inn, lerp(inn, X, .5), X)]), SK, .9), grid(np.array([[(p[0], p[1], z) for p in inn] for z in (.5, 0, -.4)]), SK, .7), quad((0, .55, -.35), (.7, 0, 0), (0, .7, 0), BL, .2), quad((0, 1.53, 0), (1.15, 0, 0), (0, 0, -.45), SK, .8)] + [quad((s * 1.15, .6, 0), (0, 0, -s * .45), (0, .93, 0), SK, .7) for s in (-1, 1)] + [pole((x, -.1, .40), (x, .55 + np.sqrt(.62 ** 2 - x * x), .40), .028, .028, IR, 5, 0, .8, 2) for x in (-.4, -.14, .38)] + [pole((.10, -.05, .42), (.30, .62, .72), .028, .024, IR, 5, 0, .8, 2)]; m.append(rubble(r, 6, (-.9, .6), (.9, 1.1), (.10, .2), SKP, 220, 1592)); mst = {}; hang([V(-.5, 1.4, .5), V(.6, 1.45, .5)], r, m, mst, .6); weeds([(-1., .8), (.95, .85)], r, m, mst, .6); out('sunken_drain', m, 512, 1.2, col=[1.2, .5], use='涵口破栅(drain_mouth)')
@env
def sunken_post():
    m = [pole((-.0, -.6, 0), (.03, 1.45, .02), .12, .10, WK, 8, .01, .9, 3), pole((.42, -.6, -.2), (.36, .95, -.2), .10, .085, WK, 7, .01, .9, 3), torus_mesh((0, 1.0, 0), .13, .025, 9, 4, RP, .8), torus_mesh((0, .93, 0), .13, .025, 9, 4, RP, .8), torus_mesh((.0, 1.18, 0), .118, .012, 9, 4, CR, .8), tube([(.12, .95, .05), (.4, .55, .3), (.8, .12, .5), (1.2, .08, .45)], .022, 4, RP, .6, sub=2), strip((.12, 1.18, .0), .7, .05, CR, 1, V(0, 0, 1), .15), strip((-.06, 1.18, .11), .5, .05, CR, 2, wind=.1)]; weeds([(.2, .15), (-.15, -.1)], RS(3), m, {}, .5, n=3); out('sunken_post', m, 256, .3, col=.2, use='系舟桩·红线(pier_post/red_thread)')
# ---------- 蛊母巢 ----------
def fleshm(name, col=(.30, .055, .05), dark=(.075, .014, .018), vein=(.42, .10, .11), seed=1601, glow=None, gk=.8, rough=.36, f0=1.):
    def f(c):
        P = c.P * f0; n = fbm(P, 2.6, 5, seed); n2 = fbm(P, 16, 3, seed + 1); v = ss(.74, .90, fbm(P + n2[:, None] * .02, 2.8, 3, seed + 2, ridge=True)); v2 = ss(.72, .88, fbm(P, 7.5, 3, seed + 3, ridge=True)); d1, d2, i = worley(P + n[:, None] * .1, 9., seed); ce = ss(.0, .22, d2 - d1); b = np.array(col) * (.62 + .5 * ce + .4 * n + .25 * n2)[:, None]; b = mix(b, dark, (1 - ce) * .7 + np.maximum(c.cav, 0) * .6 + ss(.1, .5, -n) * .4); b = mix(b, vein, np.maximum(v * .75, v2 * .45)); o = dict(col=np.clip(b, 0, 1), rough=np.clip(rough + .2 * n2 + .15 * (1 - ce), .16, 1), h=ce * .014 + v * .016 + v2 * .006 + n2 * .002)
        if glow is not None: q = glow(c, n, ce); o['emi'] = np.array([1., .30, .12]) * (q * gk)[:, None]; o['col'] = mix(o['col'], (.9, .32, .14), q * .6)
        return o
    return MT.reg(name, f)
FS = fleshm('fleshs'); FSD = fleshm('fleshd', (.20, .05, .055), seed=1605, f0=.8, rough=.45); EGG = fleshm('eggm', (.44, .20, .13), (.14, .03, .03), (.30, .05, .06), 1609, lambda c, n, ce: ss(.75, .15, np.abs(c.N[:, 1] - .1)) * ss(-.35, .3, n) * (.35 + .65 * ce) * ss(.03, .25, c.P[:, 1]), .85, .24, 1.6); TEN = fleshm('tend', (.24, .05, .05), seed=1611, rough=.4, f0=1.4)
def matf(P, w, d, seed, h=.13): a = np.arctan2(P[:, 0] / w, P[:, 2] / d); k = 1 + .16 * np.sin(a * 5 + seed) + .10 * np.sin(a * 9 + seed * 2); return ell(P * np.stack([1 / k, k * 0 + 1, 1 / k], 1), (0, -.03, 0), (w, h, d)) - .035 * fbm(P, 3.5, 4, seed) - .02 * fbm(P, 5, 3, seed + 1, ridge=True)
def eggf(c, r, h, tilt=0., tr=0.):
    R = rot('x', tilt) @ rot('z', tr); c = np.asarray(c, float)
    return lambda P: (lambda Q: ell(Q, (0, h * .48, 0), (r, h * .52, r)) - .10 * r * np.clip(-(Q[:, 1] / h - .3), 0, 1) + .012 * np.cos(np.arctan2(Q[:, 0], Q[:, 2]) * 7) * ss(.4, 1., Q[:, 1] / h))((P - c) @ R)
def tendr(pts, r0, m, mat=None, nu=6): m.append(tube(pts, [r0 * 1.5, r0, r0 * .7, r0 * .35][:len(pts)], nu, mat or TEN, .9, sub=2))
@env
def hive_eggs():
    r = RS(1621); sp = [(0, 0, .34, .95, 0, 0), (.52, .15, .26, .70, 8, -12), (-.46, .22, .29, .80, 10, 10), (.15, .56, .22, .55, 18, -4), (-.22, -.45, .25, .66, -14, 6), (.42, -.42, .21, .52, -14, -14), (-.75, -.12, .18, .42, 0, 22)]; f = lambda P: matf(P, 1.15, 1.0, 3, .15); m = [sc(f, (-1.5, -.05, -1.35), (1.5, .3, 1.35), .055, 340, FS, .8)] + [sc(eggf((x, .02, z), a, h, t, u), (x - a - .15, -.03, z - a - .2), (x + a + .15, h + .12, z + a + .2), .028 + .012 * a, int(150 + 200 * a), EGG, 1.1) for x, z, a, h, t, u in sp]
    for i in range(6): a = i * 1.05 + .3; tendr([(np.sin(a) * 1.15, .02, np.cos(a) * 1.05), (np.sin(a + .2) * .8, .13, np.cos(a + .2) * .75), (np.sin(a + .5) * .5, .22, np.cos(a + .5) * .45), (np.sin(a + .6) * .32, .42, np.cos(a + .6) * .3)], .04, m, nu=5)
    out('hive_eggs', m, 512, .95, light=[0, .8, .4, '#ff6a3a', 9, 4], col=.85, use='卵囊簇(可破坏/孵化)')
@env
def hive_egg_big():
    def f(P): d = eggf((0, 0, 0), .78, 1.95)(P); a = np.arctan2(P[:, 0], P[:, 2]); return d
    m = [sc(f, (-1., -.05, -1.), (1., 2.1, 1.), .05, 900, EGG, 1.), sc(lambda P: matf(P, 1.25, 1.2, 5, .18), (-1.6, -.05, -1.6), (1.6, .35, 1.6), .06, 300, FS, .8)]
    for i in range(7): a = i * .9; tendr([(np.sin(a) * 1.35, .0, np.cos(a) * 1.3), (np.sin(a + .15) * .95, .30, np.cos(a + .15) * .93), (np.sin(a + .35) * .80, .9, np.cos(a + .35) * .80), (np.sin(a + .7) * .60, 1.45, np.cos(a + .7) * .60)], .07, m)
    out('hive_egg_big', m, 512, .95, light=[0, 1.2, .9, '#ff6a3a', 14, 5], col=.9, use='巨卵(精英孵化)')
@env
def hive_mat():
    r = RS(1631); m = [sc(lambda P: matf(P, 1.7, 1.5, 7, .10), (-2.2, -.05, -2.), (2.2, .22, 2.), .06, 700, FS, .75)]
    for i in range(6): a = i * 1.05 + .5; tendr([(np.sin(a) * .5, .08, np.cos(a) * .45), (np.sin(a + .15) * 1.2, .10, np.cos(a + .15) * 1.05), (np.sin(a + .05) * 1.9, .05, np.cos(a + .05) * 1.7), (np.sin(a + .25) * 2.45, -.03, np.cos(a + .25) * 2.2)], .05, m, nu=5)
    for x, z, s in ((.6, .3, .13), (-.5, .6, .10), (.1, -.7, .12), (-.9, -.3, .08)): m.append(lathe([(s * 1.5, .0), (s * 1.2, s * .8), (s * .8, s * 1.1), (s * .55, s * .9), (0, s * .4)], 8, TEN, 1.2).tf(None, (x, .06, z)))
    out('hive_mat', m, 512, 1.8, q=78, use='菌毯贴地件(可走)')
def ribs(x0, x1, H, T, n, m, mat):
    for i in range(n): x = lerp(x0, x1, (i + .5) / n); m.append(tube([(x, -.1, T + .10), (x + .04, H * .35, T + .16), (x, H * .75, T + .02), (x - .02, H * 1.0, -.1)], [.13, .10, .08, .03], 6, mat, .8, sub=2))
@env
def hive_wall():
    """巢壁 4m：沿 X，高 3.2，正面 +Z；顶边不规则"""
    def f(P):
        top = 3.05 + .30 * np.sin(P[:, 0] * 2.1 + 1) + .18 * np.sin(P[:, 0] * 5.3); d = box(P, (0, 1.4, 0), (2.0, 1.9, .36 + 0), .12); d = smax(d, P[:, 1] - top, .15); d = smin(d, ell(P, (0, .0, .25), (2.3, .5, .6)), .25); a = P[:, 0] / .8; r_ = np.abs((a - np.floor(a)) - .5); d = d - .14 * ss(.32, .0, r_) * ss(-.6, .2, P[:, 2]); 
        for x, y, s in ((-1.2, 1.6, .33), (.35, 2.1, .27), (1.25, 1.2, .36), (-.35, 1.0, .22)): d = smin(d, torus(P * V(1, 1, 1), (x, y, .46), s, .09, 2), .10); d = smax(d, -ell(P, (x, y, .55), (s * .8, s * .8, .28)), .05)
        return np.maximum(d, np.abs(P[:, 0]) - 2.0) - .05 * fbm(P, 2.5, 4, 1641)
    m = [sc(f, (-2.06, -.05, -.7), (2.06, 3.7, 1.0), .062, 2000, FSD, .8)] + [sc(eggf((x, y - s * .75, .38), s * .62, s * 1.5), (x - s, y - s * 1.2, .38 - s), (x + s, y + s * 1.1, .4 + s), .035, 150, EGG, 1.) for x, y, s in ((-1.2, 1.6, .33), (.35, 2.1, .27), (1.25, 1.2, .36))]
    out('hive_wall', m, 1024, 2.1, q=78, light=[0, 1.6, 1.2, '#ff6a3a', 8, 5], col=[2.0, .55], tall=True, use='巢壁 4m 模块，正面 +Z')
@env
def hive_wall_low():
    f = lambda P: np.maximum(smin(ell(P, (-1.1, -.05, 0), (1.3, .75 , .55)), ell(P, (1.0, -.05, .05), (1.4, .62, .5)), .3), np.abs(P[:, 0]) - 2.) - .05 * fbm(P, 3, 4, 1645) - .03 * fbm(P, 6, 3, 1646, ridge=True); m = [sc(f, (-2.06, -.05, -.8), (2.06, .95, .8), .06, 600, FSD, .8)]; tendr([(-2., .1, .5), (-.8, .62, .35), (.6, .55, .4), (1.9, .05, .6)], .07, m); out('hive_wall_low', m, 512, 2.1, col=[2.0, .45], use='巢壁·近侧矮段')
@env
def hive_arch():
    """肋骨拱门：净宽 3，沿 X 张开"""
    m = []; mst = None
    for z, k, s in ((0, 1., 1.), (-.75, .94, .85), (.75, .92, .8)):
        for sg in (-1, 1): P = np.array([(sg * 1.75, -.2, z), (sg * 2.0, 1.2 * k, z), (sg * 1.65, 2.6 * k, z), (sg * .75, 3.45 * k, z), (sg * .0, 3.60 * k, z + .1 * sg)]); m.append(tube(P, np.array([.26, .22, .17, .12, .04]) * s, 8, BONE, .75, sub=2))
    f = lambda P: (lambda Q: smin(ell(Q, (1.85, .1, 0), (.62, .8, 1.35)), path(Q, [(1.95, .6, -.3), (2.05, 1.5, -.2), (1.75, 2.5, -.2), (.9, 3.4, 0)], [.35, .22, .16, .10], .05), .2))(np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1)) - .04 * fbm(P, 4, 4, 1651); m.append(sc(f, (-2.8, -.05, -1.6), (2.8, 3.8, 1.6), .075, 1300, FS, .75))
    for i, (x, l) in enumerate(((-1.0, .7), (-.45, 1.0), (.2, .6), (.8, .9), (1.2, .5))): y = 3.45 - .35 * abs(x); tendr([(x, y, .0), (x + .03, y - l * .5, .04), (x - .02, y - l, .0), (x, y - l * 1.25, .02)], .05, m, nu=5)
    out('hive_arch', m, 1024, 2.4, q=78, colliders=[[-1.95, 0, .6], [1.95, 0, .6]], tall=True, use='肋骨巢门，净宽 2.6')
@env
def hive_pillar():
    def f(P): R = np.hypot(P[:, 0], P[:, 2]); a = np.arctan2(P[:, 0], P[:, 2]); w = .34 + .55 * ss(.9, -.1, P[:, 1]) ** 2 + .42 * ss(2.4, 3.8, P[:, 1]); return np.maximum(R - w * (1 + .16 * np.sin(a * 5 + P[:, 1] * 1.8)), P[:, 1] - 3.7) * .8 - .05 * fbm(P, 3, 4, 1661)
    m = [sc(f, (-1.15, -.05, -1.15), (1.15, 3.8, 1.15), .062, 1200, FSD, .8)] + [sc(eggf((np.sin(a) * .42, y, np.cos(a) * .42), .20, .5, 20 * np.cos(a), -20 * np.sin(a)), (np.sin(a) * .42 - .4, y - .1, np.cos(a) * .42 - .4), (np.sin(a) * .42 + .4, y + .7, np.cos(a) * .42 + .4), .035, 130, EGG, 1.) for a, y in ((.3, 1.2), (2.3, 1.7), (4.4, .9), (-.7, 2.0))]; out('hive_pillar', m, 512, .8, light=[0, 1.6, .8, '#ff6a3a', 7, 4], col=.6, tall=True, use='肉柱')
@env
def hive_sac():
    m = [tube([(0, 3.6, 0), (.05, 3.0, .02), (-.02, 2.4, 0), (0, 2.0, 0)], [.10, .05, .06, .14], 7, TEN, .9, sub=2), sc(lambda P: (lambda Q: smin(ell(Q, (0, 1.35, 0), (.46, .62, .46)), ell(Q, (0, 1.95, 0), (.18, .32, .18)), .15) + .015 * np.cos(np.arctan2(Q[:, 0], Q[:, 2]) * 6))(P), (-.6, .6, -.6), (.6, 2.4, .6), .04, 620, EGG, 1.)]
    for i in range(4): a = i * 1.57; tendr([(np.sin(a) * .16, 1.95, np.cos(a) * .16), (np.sin(a) * .44, 1.45, np.cos(a) * .44), (np.sin(a + .4) * .36, .85, np.cos(a + .4) * .36), (np.sin(a + .5) * .12, .35, np.cos(a + .5) * .12)], .035, m, nu=5)
    out('hive_sac', m, 512, .5, light=[0, 1.4, .6, '#ff6a3a', 9, 4], tall=True, sway=.06, use='悬垂卵囊(顶点 y=3.6 接巢顶)')
@env
def hive_cradle():
    """蛊母摇篮(cradle)：木摇篮被菌肉吞裹，内有襁褓"""
    CW = wood('cradw', (.24, .16, .11), paint=(.30, .06, .045), seed=1671, worn=.9); m = [bx((0, .62, 0), (.40, .03, .62), CW, ax=2)] + [bx((s * .43, .80, 0), (.025, .20, .64), CW, rot('z', -s * 10), ax=2) for s in (-1, 1)] + [bx((0, .88 + .08 * (s < 0), s * .64), (.42, .27 + .08 * (s < 0), .025), CW, rot('x', s * 8), ax=0) for s in (-1, 1)] + [tube([(-.55, .30, z), (-.3, .20, z), (0, .17, z), (.3, .20, z), (.55, .30, z)], .04, 5, CW, .8) for z in (-.5, .5)] + [pole((s * .36, .22, z), (s * .36, .62, z), .035, .035, CW, 5, 0, .8, 2) for s in (-1, 1) for z in (-.5, .5)]
    SW = MT.cloth('swad', (.45, .10, .07), weave=0, dirtk=.6); m += [sc(lambda P: smin(ell(P, (0, .82, .06), (.20, .14, .38)), ell(P, (0, .86, -.32), (.13, .12, .13)), .06) - .012 * np.sin(P[:, 2] * 40 + P[:, 0] * 12), (-.3, .62, -.55), (.3, 1.05, .52), .025, 300, SW, 1.2), sc(lambda P: matf(P, 1.05, 1.15, 11, .24), (-1.4, -.05, -1.5), (1.4, .4, 1.5), .06, 340, FS, .8)]
    for i in range(8): a = i * .79; tendr([(np.sin(a) * 1.0, .05, np.cos(a) * 1.05), (np.sin(a + .1) * .72, .42, np.cos(a + .1) * .85), (np.sin(a + .2) * .52, .85, np.cos(a + .2) * .70), (np.sin(a + .6) * .28, 1.02, np.cos(a + .6) * .42)], .05, m, nu=5)
    out('hive_cradle', m, 512, .9, light=[0, 1.5, 0, '#ff5a3a', 10, 4], col=[.7, .85], use='血肉摇篮(cradle)')
if __name__ == '__main__': run(E_)
