"""青冥山水(明亮)：银杏/红枫/云松/茶垄/花草/莲苇/奇峰/崖壁/梯田/溪瀑/石桥/观景亭/玉晶。 run.sh env_vale.py [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_lib import *
if __name__ == '__main__': bright(TOWN)
E_ = {}
def env(f): E_[f.__name__] = f; return f
def step(x, n=3): return np.floor(np.clip(x, 0, .999) * n) / max(1, n - 1)
# ---------- 手绘叶簇 ----------
def _leafmask(kind, x, y):
    r = np.hypot(x, y); a = np.arctan2(x, y)
    if kind == 'ginkgo': y2 = y + .62; r = np.hypot(x, y2) / 1.45; a = np.arctan2(x, y2); return (r < .96 + .05 * np.cos(a * 13)) & (np.abs(a) < .98 - .35 * (1 - r)) & ~((np.abs(a) < .13 * (r - .45)) & (r > .45)), r
    if kind == 'maple': return r < (.34 + .66 * np.abs(np.cos(a * 3.5 / 1.)) ** 1.5) * (.80 + .22 * np.cos(a)), r
    if kind == 'oval': return (np.abs(x) < .40 * np.sqrt(np.clip(1 - y * y, 0, 1)) * (1 - .15 * y)), np.abs(y)
    if kind == 'needle': y2 = y + .5; r = np.hypot(x, y2) / 1.4; a = np.arctan2(x, y2); return (r < 1) & (np.abs(a) < 1.25) & (np.abs(np.sin(a * 11)) > .22 + .45 * r), r
def leafcard(name, kind, pal, n, seed, s, spread=.36):
    """方形簇卡：n 片大叶层叠，pal=(暗,中,亮) 三阶平涂，叶半面分色"""
    rs = RS(seed); L = []
    for i in range(n): a = rs.rand() * 6.283; R = spread * np.sqrt(rs.rand()); L.append((.5 + np.sin(a) * R, .5 + np.cos(a) * R, a + rs.uniform(-.9, .9), s * rs.uniform(.8, 1.2), min(2, int(3 * (i + rs.uniform(-3, 3)) / n)) if i > 3 else 0))
    pal = np.array(pal, float)
    def f(c):
        A = np.zeros(c.n); col = np.broadcast_to(pal[1], (c.n, 3)).copy(); u, v = c.u, c.v
        for cx, cy, an, sz, t in L:
            dx, dy = (u - cx) / sz, (v - cy) / sz; x = dx * np.cos(an) - dy * np.sin(an); y = dx * np.sin(an) + dy * np.cos(an); q = np.abs(x) + np.abs(y) < 3; k = np.zeros(c.n, bool); k[q], r = _leafmask(kind, x[q], y[q]); rr = np.zeros(c.n); rr[q] = r
            if k.any(): col[k] = pal[max(0, t)] * (np.where(x[k] > 0, 1.06, .90) * (.92 + .14 * rr[k]))[:, None]; A[k] = 1
        return dict(col=np.clip(col, 0, 1), rough=np.full(c.n, .95), h=u * 0, a=A)
    return MT.reg('lf_' + name, f)
def foliage(name, kind, dark, mid, lite, n=24, s=.17, seed=1):
    d, m, l = (np.array(x, float) for x in (dark, mid, lite)); K = [leafcard(f'{name}{i}', kind, p, n, seed + i, s) for i, p in enumerate(((d * .92, d, lerp(d, m, .55)), (lerp(d, m, .55), m, lerp(m, l, .5)), (m, lerp(m, l, .6), l)))]
    def core(c): n1 = fbm(c.P, 3.2, 3, seed); d1, d2, i = worley(c.P, 5.5, seed); t = np.clip(.42 + .50 * c.N[:, 1] + .16 * c.N[:, 0] + .35 * n1 + .22 * (i - .5), 0, .999); q = step(t, 4)[:, None]; return dict(col=np.where(q < .34, lerp(d * .85, d, q * 3), np.where(q < .67, lerp(d, m, (q - .33) * 3), lerp(m, l, (q - .66) * 1.6))) * (.90 + .16 * i)[:, None], rough=np.full(c.n, .96), h=(d2 - d1) * .05)
    return K, MT.reg('lf_' + name + 'c', core)
GK = foliage('gk', 'ginkgo', (.70, .40, .07), (.93, .64, .12), (1., .84, .30), 26, .165, 2001); MP = foliage('mp', 'maple', (.52, .09, .06), (.80, .20, .09), (.98, .42, .16), 26, .165, 2011); PN = foliage('pn', 'needle', (.07, .27, .20), (.16, .45, .27), (.42, .66, .32), 24, .21, 2021); TE = foliage('te', 'oval', (.15, .34, .15), (.33, .53, .20), (.64, .74, .32), 34, .12, 2031)
def _core(nu=9, nv=6):
    t = np.linspace(-1, 1, nv); return [(np.sqrt(max(0, 1 - a * a)) if abs(a) < 1 else 0., a) for a in np.sin(t * np.pi / 2)]
def canopy(blobs, F, r, m, n=18, w=.95, flat=0., lowcut=-.55, core=.80):
    """blobs=[(中心, 半径xyz)]；核心体块给大明暗，外层叶簇卡给手绘轮廓；球形法线"""
    K, CM = F; st = {}; gc = np.mean([b[0] for b in blobs], 0); G = max(np.linalg.norm(np.array(b[0]) - gc) for b in blobs) + 1e-6
    for bi, (c, R) in enumerate(blobs):
        c = np.asarray(c, float); R = np.broadcast_to(np.asarray(R, float), 3)
        k = lathe(_core(), 9, CM, .55, 180)
        if 'c' in st: k.share = st['c']
        else: st['c'] = k
        k.tf(None, None, R * core).tf(rot('y', bi * 67), c); cnorm(k, unit((k.P - c) / R + V(0, .25, 0))); m.append(k); N = int(n * (R[0] * R[2]) ** .5 / .95)
        for i in range(N):
            y = 1 - (i + .5) / N * (1 - lowcut); a = i * 2.39996 + bi; d = V(np.sqrt(max(0, 1 - y * y)) * np.sin(a), y, np.sqrt(max(0, 1 - y * y)) * np.cos(a)); p = c + d * R * r.uniform(.84, 1.02); N_ = unit(d * V(1, 1 + flat, 1) + r.randn(3) * .38); X = unit(np.cross(unit(r.randn(3) + V(0, 1.2, 0)), N_)); Y = np.cross(N_, X); s = w * R.mean() * r.uniform(.70, 1.05) * .62; t = (.30 + .42 * d[1] + .20 * d[0] + .10 * d[2]) + .22 * (c[1] - gc[1]) / G + r.uniform(-.16, .16); t = 0 if t < .22 else 1 if t < .58 else 2
            q = quad((0, 0, 0), (1, 0, 0), (0, 1, 0), K[t], 1.)
            q.uv *= .42 
            if t in st: q.share = st[t]
            else: st[t] = q
            q.tf(np.stack([X * s, Y * s, N_], 1), p); m.append(dbl(q, unit(d / R * R.mean() + V(0, .45, 0))))
def paintbark(name, dark, mid, lite, seed, f=(5, 1.1, 5)):
    """手绘树皮：竖向大笔触三阶"""
    def fn(c): n = fbm(c.P * np.array(f), 1., 3, seed); n2 = fbm(c.P * np.array(f) * 2.7, 1., 2, seed + 1); t = np.clip(.46 + .9 * n + .30 * n2 + .22 * c.N[:, 0] + .18 * c.N[:, 1] - .25 * ss(.7, 0, c.P[:, 1]), 0, .999); q = step(t, 4)[:, None]; b = np.where(q < .5, lerp(np.array(dark), np.array(mid), q * 2), lerp(np.array(mid), np.array(lite), q * 2 - 1)); mo = ss(.12, .2, n2 * .4 + .5 * c.N[:, 1] - .22 + .25 * ss(1.2, 0, c.P[:, 1])); b = mix(b, (.40, .52, .20), mo * .6); return dict(col=b, rough=np.full(c.n, .92), h=ss(-.1, .2, n) * .03)
    return MT.reg('lf_' + name, fn)
BKG = paintbark('bkg', (.30, .22, .18), (.50, .39, .30), (.70, .58, .44), 2041); BKP = paintbark('bkp', (.27, .16, .13), (.47, .29, .21), (.67, .45, .31), 2043)
def trunk(paths, m, mat, tris, res=.05, flare=.5, seed=1, roots=5, rr=.9):
    r = RS(seed); P0, R0 = paths[0]; rt = [[(np.sin(a) * R0[0] * .4, R0[0] * 1.1, np.cos(a) * R0[0] * .4), (np.sin(a) * rr * .55, .10, np.cos(a) * rr * .55), (np.sin(a + .3) * rr, -.10, np.cos(a + .3) * rr)] for a in np.arange(roots) / roots * 6.283 + seed]
    def f(P):
        d = path(P, catmull(np.array(P0, float), np.linspace(0, 1, 9)), np.interp(np.linspace(0, 1, 9), np.linspace(0, 1, len(R0)), R0), .05)
        for q in rt: d = smin(d, path(P, q, [R0[0] * .55, R0[0] * .38, R0[0] * .12], .05), R0[0] * .5)
        for p, w in paths[1:]: d = smin(d, path(P, catmull(np.array(p, float), np.linspace(0, 1, 6)), np.interp(np.linspace(0, 1, 6), np.linspace(0, 1, len(w)), w), .04), .09)
        a = np.arctan2(P[:, 0], P[:, 2]); return d + R0[0] * .06 * np.sin(a * 5 + P[:, 1] * 2)
    A = np.concatenate([np.array(p, float) for p, _ in paths]); e = R0[0] + .12; lo = np.minimum(A.min(0) - e, (-rr - .1, -.1, -rr - .1)); hi = np.maximum(A.max(0) + e, (rr + .1, .2, rr + .1)); lo[1] = -.1; m.append(sc(f, lo, hi, res, tris, mat, .6))
def fallen(F, r, m, R, n, st=None):
    """树下落叶圈"""
    K = F[0]; mst = None
    for i in range(n): a = r.rand() * 6.283; d = R * np.sqrt(r.rand()); s = r.uniform(.07, .13); y = r.rand() * 6.283; q = quad((0, 0, 0), (1, 0, 0), (0, 0, -1), K[1 + i % 2] if False else K[1], 1.); q.uv *= .42; mst, q.share = (mst or q), mst; q.tf(rot('y', np.degrees(y)) @ np.diag([s, 1, s]), (np.sin(a) * d, .02 + .003 * i, np.cos(a) * d)); m.append(cnorm(q, V(0, 1, 0)))
@env
def vale_ginkgo():
    """古银杏：鎏金大冠，高 7"""
    r = RS(2101); m = []; trunk([([(0, -.1, 0), (.10, 1.2, .05), (-.05, 2.5, 0), (.1, 4.0, .0)], [.42, .30, .25, .14]), ([(-.02, 2.3, 0), (-.9, 3.2, .35), (-1.6, 3.9, .5)], [.18, .13, .07]), ([(0, 2.5, 0), (.95, 3.3, .1), (1.6, 4.1, .2)], [.17, .12, .07]), ([(0, 2.9, 0), (.1, 3.7, -.8), (.0, 4.4, -1.3)], [.14, .10, .06])], m, BKG, 620, .055, seed=3, rr=1.05)
    canopy([((0, 5.9, -.1), (1.45, 1.15, 1.4)), ((-1.55, 4.75, .45), (1.25, .95, 1.15)), ((1.6, 4.95, .3), (1.3, 1.0, 1.15)), ((.1, 4.7, 1.3), (1.25, .9, 1.0)), ((-.1, 5.0, -1.5), (1.3, 1., 1.1)), ((-2.3, 3.75, .9), (.8, .55, .75)), ((2.45, 4.0, .75), (.8, .55, .75)), ((.75, 3.75, 1.95), (.75, .5, .7))], GK, r, m, 24); fallen(GK, r, m, 3.0, 64); out('vale_ginkgo', m, 1024, .5, ao=.28, q=84, col=.5, tall=True, sway=.05, use='古银杏·大(高 7，冠径 6)')
@env
def vale_ginkgo_b():
    r = RS(2111); m = []; trunk([([(0, -.1, 0), (-.08, 1.0, .03), (.06, 2.1, 0), (0, 3.2, .0)], [.22, .16, .12, .07]), ([(.03, 1.8, 0), (.55, 2.4, .2), (.9, 2.8, .3)], [.09, .07, .04])], m, BKG, 300, .05, seed=5, rr=.6); canopy([((-.05, 4.0, 0), (1.05, .95, 1.0)), ((.95, 3.2, .35), (.85, .65, .8)), ((-.85, 3.25, .2), (.85, .65, .8)), ((.05, 3.2, -.85), (.85, .7, .75))], GK, r, m, 22); fallen(GK, r, m, 1.9, 34); out('vale_ginkgo_b', m, 512, .3, ao=.28, q=86, col=.3, tall=True, sway=.06, use='银杏·小(高 5)')
@env
def vale_maple():
    r = RS(2121); m = []; trunk([([(0, -.1, 0), (.25, .9, .05), (.05, 1.9, .1), (-.35, 3.0, 0)], [.28, .21, .17, .09]), ([(.10, 1.6, .05), (.95, 2.3, .3), (1.75, 2.7, .4)], [.15, .11, .05]), ([(-.05, 2.2, .05), (-.9, 2.7, .5), (-1.5, 3.0, .7)], [.12, .09, .05])], m, BKP, 440, .05, seed=7, rr=.75); canopy([((-.35, 4.2, -.15), (1.25, .80, 1.15)), ((1.6, 3.25, .35), (1.15, .62, 1.0)), ((-1.5, 3.5, .6), (1.05, .62, .95)), ((.45, 3.5, 1.05), (.95, .55, .8)), ((.3, 3.6, -1.15), (1.05, .65, .85)), ((2.3, 2.6, 1.0), (.62, .36, .58))], MP, r, m, 24, flat=.7); fallen(MP, r, m, 2.5, 50); out('vale_maple', m, 1024, .4, ao=.28, q=84, col=.4, tall=True, sway=.06, use='红枫(高 5，冠径 5)')
@env
def vale_pine():
    """迎客松：层层云片"""
    r = RS(2131); m = []; T = [(0, -.1, 0), (.45, 1.1, .05), (.15, 2.3, 0), (.75, 3.5, .0), (.55, 4.5, 0)]; trunk([(T, [.30, .23, .19, .12, .07]), ([(.25, 1.9, 0), (-.8, 2.35, .35), (-1.9, 2.4, .6)], [.13, .10, .05]), ([(.45, 2.9, 0), (1.4, 3.2, .3), (2.2, 3.15, .5)], [.12, .09, .05]), ([(.6, 3.3, 0), (.2, 3.6, -.8), (-.1, 3.7, -1.4)], [.10, .07, .04])], m, BKP, 560, .05, seed=9, rr=.8)
    canopy([((.55, 4.85, 0), (1.15, .42, 1.0)), ((-1.75, 2.75, .6), (1.15, .36, .85)), ((2.1, 3.5, .5), (1.1, .36, .85)), ((-.1, 4.05, -1.3), (1.0, .36, .8)), ((-.75, 3.75, .7), (.85, .32, .7)), ((1.2, 4.25, .95), (.8, .30, .65))], PN, r, m, 24, w=.95, flat=1.4, core=.86); out('vale_pine', m, 1024, .4, ao=.28, q=84, col=.4, tall=True, sway=.03, use='迎客松(高 5)')
@env
def vale_tea_row():
    """茶垄 3m，沿 X，可首尾相接"""
    r = RS(2141); m = []; n = 6; canopy([((-1.25 + .5 * i, .30, r.uniform(-.04, .04)), (.52, .40 + r.uniform(-.03, .05), .42)) for i in range(n)], TE, r, m, 26, w=.95, lowcut=-.1, core=.84); out('vale_tea_row', m, 512, 1.5, ao=.28, q=84, col=[1.5, .4], use='茶垄 3m 模块，沿 X(可作矮挡)')
@env
def vale_bush():
    r = RS(2145); m = []; canopy([((0, .38, 0), (.62, .50, .55)), ((.55, .25, .2), (.42, .34, .4)), ((-.5, .24, .22), (.44, .34, .4))], TE, r, m, 20, lowcut=-.2, core=.9); out('vale_bush', m, 256, .7, ao=.28, q=84, col=.6, use='圆灌木')
GR = lambda nm, a, b, t, sd, n=20, sp=.6, w=.022: cards('lf_' + nm, strokes(__import__('env_kit').blades(RS(sd), n, .8, w, sp), .8), a, b, t, sd, .95)
GR('gr1', (.38, .52, .20), (.55, .67, .29), (.80, .82, .46), 2151); GR('gr2', (.33, .48, .20), (.47, .61, .27), (.74, .78, .42), 2153, 16, .5, .026); G1, G2_ = M_('lf_gr1'), M_('lf_gr2')
def _flw(sd, cols, n=9):
    r = RS(sd); F_ = [(.12 + .56 * r.rand(), r.uniform(.45, .92), r.uniform(.045, .075), cols[r.randint(len(cols))]) for _ in range(n)]; st = strokes([[.4 + (x - .4) * .4, 0, x, y, .009, 0, .8, .2] for x, y, *_ in F_] + [[.4, 0, .4 + r.uniform(-.25, .25), r.uniform(.3, .55), .022, 1, r.uniform(.6, 1.), .4] for _ in range(9)], .8)
    def f(c):
        a, l, mx = st(c.u, c.v, c); b = mix(np.broadcast_to(np.array([.26, .48, .16]), (c.n, 3)), (.55, .72, .26), mx) * (.6 + .6 * l)[:, None]; x, y = c.u * .8, c.v
        for cx, cy, s, q in F_: dx, dy = (x - cx) / s, (y - cy) / s; R = np.hypot(dx, dy); an = np.arctan2(dx, dy); k = R < .62 + .38 * np.abs(np.cos(an * 2.5)); b[k] = (np.array(q) * (.82 + .25 * R[k])[:, None]); b[R < .26] = (.95, .72, .20); a = np.maximum(a, k)
        return dict(col=np.clip(b, 0, 1), rough=np.full(c.n, .95), h=c.u * 0, a=a)
    return f
FW1 = MT.reg('lf_fw1', _flw(2161, ((.97, .95, .88), (.98, .84, .36)))); FW2 = MT.reg('lf_fw2', _flw(2163, ((.95, .55, .60), (.62, .52, .88), (.96, .93, .90))))
def tuft(cs, mats, r, m, n=5, h=.42, w=.45, st=None, lean=(.05, .38)):
    st = {} if st is None else st
    for c in cs:
        for i in range(n): mt = mats[i % len(mats)]; a = r.rand() * 6.28; d = V(np.sin(a), 0, np.cos(a)); k = r.uniform(.75, 1.2); q = dbl(card(np.asarray(c, float) + d * r.uniform(0, .10) - V(0, .03, 0), V(d[2], 0, -d[0]), V(0, 1, 0) + d * r.uniform(*lean), w * k, h * k, mt, 2, .15, st.get(mt)), unit(V(0, 1, 0) + d * .12)); st.setdefault(mt, q); m.append(q)
    return st
@env
def vale_grass(): r = RS(2171); m = []; tuft([(0, 0, 0), (.30, 0, .12), (-.24, 0, .2), (.06, 0, -.28)], [G1, G2_], r, m, 5, .40, .44); out('vale_grass', m, 256, .4, ao=.28, q=84, sway=.2, use='嫩草丛(大量实例化)')
@env
def vale_flowers(): r = RS(2173); m = []; tuft([(0, 0, 0), (.32, 0, .16), (-.28, 0, .18), (.08, 0, -.30)], [FW1, G1, FW2, FW1], r, m, 5, .46, .46); out('vale_flowers', m, 256, .4, ao=.28, q=86, sway=.2, use='野花丛')
@env
def vale_reeds():
    r = RS(2175); S = __import__('env_kit').blades(RS(4), 9, .5, .014, .35)
    for i in range(6): x = r.uniform(.12, .38); h = r.uniform(.72, .9); S += [[.25 + (x - .25) * .3, 0, x, h, .008, 0, .8, .5]] + [[x + .006 * k, h - .02 + .012 * k, x + .02 + .012 * k + r.uniform(-.02, .03), h + .035 + .014 * k, .016, 1, 1., 2.2] for k in range(5)]
    cards('lf_reed', strokes(S, .5), (.45, .56, .22), (.68, .70, .32), (.97, .84, .62), 2176, .95); K = M_('lf_reed'); m = []; tuft([(0, 0, 0), (.34, 0, .1), (-.28, 0, .22), (.05, 0, -.3)], [K], r, m, 5, 1.55, .78, lean=(.02, .22)); out('vale_reeds', m, 512, .5, ao=.28, q=82, sway=.18, use='芦苇丛(水边，高 1.6)')
@env
def vale_lotus():
    r = RS(2181); PD = MT.reg('lf_pad', lambda c: (lambda x, y: (lambda R, a: dict(col=np.where((step(np.clip(.35 + .35 * R + .25 * np.cos(a * 11) * .5 + .3 * (x + y) * .5, 0, .99), 3) > .6)[:, None], (.50, .72, .34), np.where((np.abs(np.sin(a * 5.5)) < .10 + .05 * R)[:, None], (.56, .76, .42), (.26, .56, .30))) * (1 - .25 * ss(.88, .97, R))[:, None], rough=np.full(c.n, .6), h=R * 0, a=((R < .97 + .02 * np.sin(a * 9)) & ~((np.abs(a - 1.2) < .14) & (R > .06))).astype(float)))(np.hypot(x, y), np.arctan2(x, y)))(c.u * 2 - 1, c.v * 2 - 1)); m = []; ms = None
    PT = MT.reg('lf_petal', lambda c: dict(col=mix(np.broadcast_to(np.array([1., .93, .88]), (c.n, 3)), (.96, .45, .56), step(np.clip(c.v * 1.05 - .1, 0, .99), 4)), rough=np.full(c.n, .8), h=c.u * 0))
    for i in range(11):
        a = i * 2.4; R = .30 * np.sqrt(i); s = r.uniform(.24, .44); hi = i in (2, 5, 8); y = r.uniform(.28, .5) if hi else .03 + .004 * i; t = r.uniform(-.3, .3, 2) * hi; X = np.linspace(-1, 1, 3); q = grid(np.array([[V(np.sin(a) * R + s * u, y + s * (t[0] * u + t[1] * v) + .12 * s * (u * u + v * v) * hi, np.cos(a) * R + s * v) for u in X] for v in X]), PD, 1.2, False, True); q = dbl(q, V(0, 1, 0)); 
        if ms is None: ms = q
        else: q.share = ms; q.uv = ms.uv.copy()
        m.append(q); m += [tube([(np.sin(a) * R, y, np.cos(a) * R), (np.sin(a) * R * .9, -.15, np.cos(a) * R * .9)], .014, 4, G2S, .5)] if hi else []
    P0 = None
    for x, z, h, k in ((.25, .18, .62, 1.), (-.5, .28, .42, .8), (.30, -.62, .50, .62)):
        m.append(tube([(x, -.15, z), (x + .02, h, z)], .014, 4, G2S, .5))
        for j, (n, t) in enumerate(((7, 58), (6, 30), (4, 10)) if k > .7 else ((5, 14), (4, 6))):
            for i in range(n):
                q = dbl(grid(np.array([[(w * e, v * .24, -.045 * (1 - e * e) + .05 * v * v) for e in (-1, 0, 1)] for v, w in ((0, .03), (.4, .085), (.75, .07), (1, .004))]), PT, 1.8))
                if P0 is None: P0 = q
                else: q.share = P0
                a = (i + .5 * j) * 360 / n; q.tf(rot('y', a) @ rot('x', t) * k, (x + np.sin(np.radians(a)) * .035, h, z + np.cos(np.radians(a)) * .035)); m.append(q)
        m.append(lathe([(.03, 0), (.06, .07), (0, .08)], 6, MT.reg('lf_pod', lambda c: dict(col=np.full((c.n, 3), (.93, .74, .26)), rough=np.full(c.n, .8), h=c.u * 0)), 1.).tf(None, (x, h + .01, z)))
    out('vale_lotus', m, 512, 1., ao=.28, q=86, use='荷花荷叶(y=水面)')
G2S = MT.reg('lf_stem', lambda c: dict(col=np.full((c.n, 3), (.34, .56, .26)) * (.85 + .25 * c.v)[:, None], rough=np.full(c.n, .8), h=c.u * 0))
# ---------- 山石 ----------
def cliffm(name, col=(.70, .62, .52), dark=(.40, .37, .40), lite=(.90, .82, .68), grass=.5, seed=2201, f0=1., haze=None, H=1.):
    """手绘岩：竖向披麻皴大色块 + 顶面青绿"""
    def f(c):
        P = c.P * f0; n = fbm(P * V(1, .28, 1), 1.1, 4, seed); n2 = fbm(P * V(1, .35, 1), 4.2, 3, seed + 1); n3 = fbm(P, 9, 2, seed + 2); t = np.clip(.52 + .70 * n + .30 * n2 + .16 * c.N[:, 0] + .14 * c.N[:, 2] + .20 * c.N[:, 1] - .5 * np.clip(c.cav, 0, 1), 0, .999); q = lerp(step(t, 5), t, .35)[:, None]; b = np.where(q < .5, lerp(np.array(dark), np.array(col), q * 2), lerp(np.array(col), np.array(lite), q * 2 - 1)); wr = ss(.62, .80, fbm(P * V(1, .22, 1), 2.4, 3, seed + 3, ridge=True)); b = mix(b, np.array(dark) * .92, wr * .55); b = mix(b, (.52, .58, .44), ss(.18, .36, n2 + .4 * n) * .30)
        up = c.N[:, 1] + .30 * n2 + .22 * n; g = ss(.62, .70, up + grass - .5) * (grass > 0); gt = step(np.clip(.5 + .8 * n + .5 * n3, 0, .99), 3)[:, None]; gc = np.where(gt < .4, (.34, .48, .20), np.where(gt < .7, (.46, .60, .26), (.62, .72, .34))); b = mix(b, gc, g); ed = ss(.50, .62, up + grass - .5) * (1 - g) * (grass > 0); b = b * (1 - .28 * ed)[:, None]
        if haze: b = mix(b, haze, ss(H, 0, c.P[:, 1]) * .8)
        return dict(col=np.clip(b, 0, 1), rough=np.full(c.n, .93), h=(n2 * .03 - wr * .03 + g * .02) / f0)
    return MT.reg('lf_' + name, f)
RKW = cliffm('rkw'); 
@env
def vale_rock():
    fs = [rockf(c, R, 2211 + i, 11, rough=.03, lo=.55, hi=.85, strata=0, k=.03) for i, (c, R) in enumerate((((0, .62, 0), (1.05, 1.15, .85)), ((.95, .30, .35), (.62, .62, .55)), ((-.8, .22, .45), (.55, .45, .5))))]; m = [sc(lambda P: np.minimum.reduce([q(P) for q in fs]), (-1.6, -.1, -1.2), (1.75, 1.95, 1.2), .045, 620, RKW, .8)]; r = RS(3); tuft([(1.3, 0, .8), (-1.1, 0, .9), (.2, 0, .95)], [G1, FW1], r, m, 4, .36, .4); out('vale_rock', m, 512, 1.2, q=84, col=1.15, use='暖色山石(顶青苔)')
@env
def vale_cliff():
    """崖壁 8m：正面 +Z、顶 y=5 青草；y=0 放=山壁背景，y=-5 放=悬崖边"""
    r = RS(2221); cs = [(-3.9 + 1.12 * i + r.uniform(-.12, .12), r.uniform(-.15, .55), r.uniform(.85, 1.25), 5 - (0 if i % 3 else .0) - r.uniform(0, .35)) for i in range(8)]
    def f(P):
        d = box(P, (0, 2.2, -1.3), (4.05, 2.78, 1.3), .05)
        for i, (x, z, w, h) in enumerate(cs): R = np.hypot(P[:, 0] - x, (P[:, 2] - z + .5) * .9); a = np.arctan2(P[:, 0] - x, P[:, 2] - z + .5); q = R * np.cos((a + i) % (np.pi / 3) - np.pi / 6) - w * (1 - .035 * P[:, 1]); d = smin(d, np.maximum(q, P[:, 1] - h), .06)
        d = np.maximum(d - .12 * fbm(P * V(1, .4, 1), 1.0, 3, 2222) - .05 * fbm(P, 2.6, 2, 2223), np.abs(P[:, 0]) - 4.0); return d * .8
    m = [sc(f, (-4.05, -.1, -1.6), (4.05, 5.3, 2.0), .105, 1700, RKW, .55)]; rk = [rockf((x, .2, z), (s, s * .8, s * .9), 2225 + i, 10, .03, .55, .85, .03, 0) for i, (x, z, s) in enumerate(((-3.1, 1.35, .6), (-1.6, 1.5, .4), (1.2, 1.45, .55), (2.9, 1.3, .7), (.1, 1.6, .3)))]; m.append(sc(lambda P: np.minimum.reduce([q(P) for q in rk]), (-3.9, -.1, .6), (3.8, 1.0, 2.2), .07, 380, RKW, .7)); st = tuft([(x, 4.86, .1 + .35 * (i % 2)) for i, x in enumerate(np.linspace(-3.6, 3.6, 9))], [G1, G2_, FW1], r, m, 4, .5, .6, lean=(.2, .9)); tuft([(-2.4, 0, 1.75), (.6, 0, 1.8), (2.1, 0, 1.9)], [G1, FW1], r, m, 4, .4, .45, st); out('vale_cliff', m, 1024, 4.1, q=80, col=[4.0, 1.4], aodist=1., use='崖壁 8m 模块，正面 +Z，顶高 5')
def peak(name, seed, H, W, use, tris=950):
    """远景奇峰：柱状叠峰，低模，底部融入云色"""
    r = RS(seed); cs = [(0, 0, W * .50, H)] + [(np.sin(a) * W * .55 * r.uniform(.6, 1.1), np.cos(a) * W * .45 * r.uniform(.6, 1.1), W * r.uniform(.22, .36), H * r.uniform(.42, .84)) for a in np.arange(7) * .9 + seed]; MTP = cliffm(name, (.58, .62, .60), (.34, .43, .50), (.86, .82, .70), .56, seed, .30, (.80, .88, .93), H * .55)
    def f(P):
        d = np.full(len(P), 99.); 
        for i, (x, z, w, h) in enumerate(cs): t = np.clip(P[:, 1] / h, 0, 1); R = np.hypot(P[:, 0] - x - W * .06 * np.sin(t * 5 + i), P[:, 2] - z); a = np.arctan2(P[:, 0] - x, P[:, 2] - z); k = w * (1.18 - .34 * t - .55 * np.clip((t - .82) / .18, 0, 1) ** 2.2) * (1 + .10 * np.cos(a * 5 + i) + .06 * np.cos(a * 11 + P[:, 1] * .2)); d = smin(d, np.maximum(R - k, P[:, 1] - h), W * .035)
        return (d - W * .05 * fbm(P / W * 6, 1., 3, seed)) * .75
    m = [sc(f, (-W * 1.1, -.1, -W * 1.1), (W * 1.1, H * 1.06, W * 1.1), H / 60, tris, MTP, .11)]; canopy([((x + r.uniform(-.2, .2) * w, h * .985, z + r.uniform(-.2, .2) * w), (w * .42, w * .26, w * .4)) for x, z, w, h in cs[:6]] + [((cs[0][0] + W * .3, H * .80, cs[0][1] + W * .26), (W * .15, W * .10, W * .14)), ((cs[0][0] - W * .32, H * .62, cs[0][1] + W * .25), (W * .14, W * .09, W * .13))], PN, r, m, 9 / (W * .42) * 1.2, w=1.1, lowcut=-.1); out(name, m, 512, W, q=82, tall=True, aodist=H * .12, use=use)
@env
def vale_peak_a(): peak('vale_peak_a', 2231, 26., 7.5, '远景奇峰·高(高 26)，原点在底，沉入云海')
@env
def vale_peak_b(): peak('vale_peak_b', 2241, 17., 9., '远景奇峰·叠(高 17)')
FSW = stone('fsw', (.62, .57, .48), dark=(.30, .28, .26), moss=.25, mosscol=(.38, .52, .20), seed=2251, carve=joints(.46, .24, .02), lichen=.2, crack=.3); PV = stone('pvs', (.66, .62, .54), moss=.12, mosscol=(.40, .54, .22), seed=2253, carve=joints(.7, .34, .014, .9), lichen=.1, crack=.4)
@env
def vale_terraces():
    """三叠弧形茶田，宽 11，层高 .9，正面 +Z"""
    r = RS(2261); m = []; GT = cliffm('gtop', grass=1.6, seed=2262); xs = np.linspace(-5.5, 5.5, 15); hed = []
    for k in range(3):
        y0, y1 = .9 * k - .1, .9 * (k + 1); z = lambda x, k=k: 2.4 - 2.15 * k + .55 * np.sin(x * .42 + k * .9) - .055 * x * x; Q = np.array([[(x, lerp(y0, y1, t) + (.03 * np.sin(x * 7 + k) if t == 1 else 0), z(x) - .10 * t) for x in xs] for t in (1, .5, 0)]); m += [grid(Q, FSW, .8, False, True), grid(np.array([[(x, y1 + .02, lerp(z(x) - .10, z(x) - 2.9, t)) for x in xs] for t in (1, .5, 0)]), GT, .55, False, True), grid(np.array([[(x, y1 + .06, z(x) - .30), (x, y1 + .07, z(x) - .02), (x, y1 - .10, z(x) + .02)] for x in xs]), FSW, .7, False, True)]
        for row in (.75, 1.55): hed += [((x, y1 + .22, z(x) - row), (.66, .36, .38)) for x in np.linspace(-4.7, 4.7, 10 if row < 1 else 9)]
    canopy(hed, TE, r, m, 6, w=1.2, lowcut=.15, core=.97); tuft([(x, 0, 2.7 + .55 * np.sin(x * .42) - .055 * x * x) for x in (-4.6, -2.7, -.6, 1.5, 3.6)], [G1, FW1, G2_], r, m, 4, .42, .5); out('vale_terraces', m, 1024, 5.6, ao=.28, q=80, col=[5.5, 2.6], aodist=.9, use='三叠茶梯田，背景件，正面 +Z，顶高 2.7')
WTM = MT.reg('lf_fall', lambda c: (lambda s, s2: dict(col=np.where((s > .30)[:, None], (.97, 1., 1.), np.where((s > -.05)[:, None], (.74, .92, .95), (.42, .74, .80))) * (.95 + .1 * s2)[:, None], rough=np.full(c.n, .35), h=s * .02, emi=np.full((c.n, 3), (.10, .13, .14)) * (s > .30)[:, None]))(fbm(np.stack([c.u * 9 + .5 * np.sin(c.v * 5), c.v * 1.3, c.u * 0], 1), 1., 3, 2271) + .35 * ss(.88, 1., c.v), fbm(c.P, 5, 2, 2272))); FOAM = MT.reg('lf_foam', lambda c: (lambda R, n: dict(col=np.where((np.abs(np.sin(R * 15 + n * 5)) > .72)[:, None], (.97, 1., 1.), np.where((R < .45 + .2 * n)[:, None], (.80, .95, .96), (.36, .70, .74))), rough=np.full(c.n, .25), h=n * .01))(np.hypot(c.u * 2 - 1, c.v * 2 - 1), fbm(c.P, 2.2, 3, 2273)))
@env
def vale_waterfall():
    """溪瀑：两叠落水，高 4.2，潭在前"""
    r = RS(2281); fs = [rockf(c, R, 2282 + i, 12, .03, .58, .86, .04, 0) for i, (c, R) in enumerate((((-1.9, 2.0, -.6), (1.35, 2.7, 1.2)), ((1.9, 2.1, -.7), (1.4, 2.6, 1.2)), ((0, 1.9, -1.25), (2.3, 3.0, 1.15)), ((-1.25, .8, .5), (.75, 1.1, .7)), ((1.3, .7, .55), (.8, 1.0, .7)), ((0, .85, -.35), (1.5, 1.25, .85)), ((-2.6, .3, 1.3), (.8, .7, .7)), ((2.6, .3, 1.35), (.7, .65, .7)), ((-1.6, .1, 2.5), (.6, .45, .5)), ((1.7, .05, 2.6), (.5, .4, .5))))]; m = [sc(lambda P: np.minimum.reduce([q(P) for q in fs]), (-3.4, -.1, -2.6), (3.5, 4.75, 3.2), .08, 1700, RKW, .65)]
    def ws(pts, w): pts = catmull(np.array(pts, float), np.linspace(0, 1, 9)); return grid(np.array([[p + V(x * lerp(w[0], w[1], i / 8), .05 * np.cos(x * 9 + i), .10 * (1 - x * x)) for x in np.linspace(-1, 1, 6)] for i, p in enumerate(pts)]), WTM, .9, False, True)
    m += [ws([(0, 4.35, -1.6), (0, 4.25, -.75), (.03, 3.4, -.42), (.0, 1.95, -.30)], (.62, .75)), ws([(0, 1.98, -.45), (0, 1.92, .30), (0, 1.2, .62), (0, .06, .70)], (.95, 1.05))]; X = np.linspace(-1, 1, 9); m.append(grid(np.array([[(x * np.sqrt(1 - z * z / 2) * 2.3, .05, 1.75 + z * np.sqrt(1 - x * x / 2) * 1.45) for x in X] for z in X]), FOAM, .8, False, True)); st = tuft([(-2.0, .55, 1.6), (2.1, .5, 1.7), (-1.0, 0, 3.0), (1.1, 0, 3.0), (-3.0, 0, 2.0), (3.0, 0, 2.1)], [G1, G2_, FW1], r, m, 4, .5, .55); canopy([((-2.1, 4.35, -.7), (.8, .42, .7)), ((2.2, 4.45, -.8), (.9, .46, .75)), ((-2.9, 1.0, .6), (.5, .35, .45))], TE, r, m, 16); out('vale_waterfall', m, 1024, 3.3, q=82, col=[3.2, 1.6], tall=True, aodist=.9, use='溪瀑(高 4.5)，潭口朝 +Z')
@env
def vale_bridge():
    """石拱桥：沿 X 跨 8m，净宽 2.4，拱顶高 1.1"""
    r = RS(2291); L = 4.0; h = lambda x: 1.1 * np.cos(np.clip(x / L, -1, 1) * np.pi / 2) ** 1.15 + .02; xs = np.linspace(-L, L, 17); m = [grid(np.array([[(x, h(x), z) for x in xs] for z in np.linspace(-1.25, 1.25, 5)]), PV, .9, False, True)]; A = np.linspace(0, np.pi, 17); arc = np.array([(-2.6 * np.cos(a), -.65 + 1.45 * np.sin(a)) for a in A])
    for s in (-1, 1): m.append(grid(np.array([[(lerp(x, a[0], t) if abs(x) < 9 else 0, lerp(h(x) + .10, max(a[1], -.65), t), s * 1.42) for x, a in zip(xs, arc)] for t in (0, .5, 1)]), PV, .8, False, s > 0)); m.append(grid(np.array([[(a[0] * k, -.65 + (a[1] + .65) * k, s * 1.47) for a in arc] for k in (1.12, 1.)]), stone('ring', (.74, .69, .58), moss=.1, seed=2293, crack=.3), .9, False, s > 0)); m.append(grid(np.array([[(x, h(x) + .12, s * z) for x in xs] for z in (1.25, 1.47)]), PV, .8, False, s > 0)); m.append(grid(np.array([[(x, h(x) + q, s * 1.25) for x in xs] for q in (.12, 0)]), PV, .6, False, s < 0))
    m.append(grid(np.array([[(a[0], a[1], z) for a in arc] for z in (-1.42, 1.42)]), PV, .6)); P0 = [bx((0, .36, 0), (.10, .38, .10), PV, faces='xXzZY'), lathe([(.07, .70), (.13, .78), (.11, .90), (0, .98)], 6, PV, 1.)]; f = True
    for s in (-1, 1):
        px = np.linspace(-3.5, 3.5, 6)
        for x in px: m += grp(P0, None, (x, h(x) + .08, s * 1.36)) if f else turn(P0, None, V(x, h(x) + .08, s * 1.36) - V(px[0], h(px[0]) + .08, -1.36)); f = False
        m.append(grid(np.array([[(x, h(x) + b, s * 1.36 + e) for x in np.linspace(-3.5, 3.5, 13)] for b, e in ((.34, .05), (.56, .05), (.56, -.05), (.34, -.05), (.34, .05))]), PV, .8, False, False, 30))
    st = tuft([(-3.6, 0, 1.75), (3.7, 0, 1.7), (-3.5, 0, -1.8), (3.5, 0, -1.8)], [G1, FW2], r, m, 4, .42, .46); out('vale_bridge', m, 1024, 4.1, q=80, colliders=[[0, -1.36, 4.0, .15], [0, 1.36, 4.0, .15]], arch=[4.0, 1.1], use='石拱桥，沿 X 跨 8m，净宽 2.4；桥面高 y=1.1·cos(πx/8)^1.15')
@env
def vale_pavilion():
    """观景亭：六角攒尖，青瓦朱柱，台基高 .4"""
    r = RS(2301); m = []; n6 = 6; R0 = 2.35; hexr = lambda a, R: R * np.cos(np.pi / 6) / np.cos((a % (np.pi / 3)) - np.pi / 6)
    a = np.linspace(0, 2 * np.pi, 31); ring = lambda R, y: np.array([(np.sin(q) * hexr(q, R), y, np.cos(q) * hexr(q, R)) for q in a]); 
    for R, y0, y1 in ((2.75, -.1, .20), (2.45, .20, .40)): m += [grid(np.array([ring(R, y1), ring(R, y0)]), SB, .8, False, True, 30), grid(np.array([ring(R - .5 if y1 < .3 else .02, y1), ring(R, y1)]), PV, .8, False, True, 30)]
    P1 = [pole((0, .40, R0 * .86), (0, 3.05, R0 * .86), .115, .105, WR, 9, 0, .9, 2), lathe([(.19, .40), (.20, .48), (.13, .56)], 9, SB, .9).tf(None, (0, 0, R0 * .86)), beam((0, 2.98, R0 * .745), (R0 * .43 + .1, .10, .07), WR, rot('y', 0), dens=.7).tf(rot('y', 30)), beam((0, 2.72, R0 * .745), (R0 * .43, .05, .04), WB, dens=.7).tf(rot('y', 30))]
    for i in range(6): m += P1 if i == 0 else turn(P1, rot('y', 60 * i))
    S1_ = [bx((0, .84, R0 * .745), (R0 * .40, .035, .17), WD, ax=0, dens=.9).tf(rot('y', 90)), grid(np.array([[(x, y, R0 * .745 + .17 + e) for x in np.linspace(-R0 * .40, R0 * .40, 3)] for y, e in ((1.22, .16), (.90, .02))]), MT.reg('lf_rail', lambda c: dict(col=np.array([.66, .22, .13]) * np.where(np.abs((c.u * 14) % 1 - .5) < .28, 1., .45)[:, None], rough=np.full(c.n, .8), h=(np.abs((c.u * 14) % 1 - .5) < .28) * .02)), .9, False, True).tf(rot('y', 90)), bx((0, .62, R0 * .745), (R0 * .40, .20, .05), WR, dens=.7).tf(rot('y', 90))]; S1_[1] = dbl(S1_[1])
    for i in (0, 1, 3, 4) : m += S1_ if i == 0 else turn(S1_, rot('y', 60 * i))
    T_ = np.linspace(0, 1, 8); aa = np.linspace(0, np.pi / 3, 9); sec = np.array([[(lambda R, k: (np.sin(q) * R, 4.95 - 1.95 * (t * 1.42 - .42 * t * t) + .52 * k ** 5 * t ** 2, np.cos(q) * R))(hexr(q, lerp(.10, 3.15, t)) * (1 + .05 * abs(q / (np.pi / 6) - 1) ** 4 * t), abs(q / (np.pi / 6) - 1)) for q in aa] for t in T_]); 
    sec = sec[:, ::1]; g = list(flat_([shell(sec, .08, TIO, WD, False, .8, .35, True, 50)])); dk = []; p0 = None; rb = [tube([sec[i, 0] + V(0, .06, 0) for i in range(8)] + [sec[-1, 0] * V(1.06, 1, 1.06) + V(0, .24, 0)], [.05, .06, .07, .075, .08, .08, .08, .075, .03], 6, ST3_, .8)]
    U = g + rb
    for i in range(6): m += U if i == 0 else turn(U, rot('y', 60 * i))
    m += [lathe([(.20, 4.86), (.26, 5.0), (.14, 5.10), (.10, 5.22), (.22, 5.40), (.20, 5.58), (.07, 5.76), (0, 5.98)], 10, MT.reg('lf_gold', lambda c: dict(col=np.array([.93, .70, .27]) * (.88 + .2 * step(np.clip(.5 + .5 * c.N[:, 0] + .3 * c.N[:, 1], 0, .99), 3))[:, None], rough=np.full(c.n, .4), metal=np.full(c.n, .35), h=c.u * 0)), 1.), quad((0, 2.86, R0 * .745 + .12), (.46, 0, 0), (0, .19, .02), plaque('pq_an3', '平安', ink=(.95, .74, .32), base=(.10, .20, .22), worn=.0), 1.5).tf(rot('y', 30 - 30 + 30))]
    lm = lampion((0, 2.35, R0 * .745 + .02), 1.15, lit_paper('lamp_lit')); lm = grp(lm, rot('y', -30)); m += lm + turn(lm, rot('y', 120)) + turn(lm, rot('y', 240)); m += [lathe([(.34, .40), (.20, .46), (.15, .9), (.46, 1.0), (.46, 1.07), (0, 1.07)], 10, SB, .9)] + [lathe([(.17, .40), (.21, .62), (.17, .82), (0, .82)], 8, SB, .8).tf(None, (np.sin(q) * .85, 0, np.cos(q) * .85)) for q in (.3, 2.4, 4.5)]; out('vale_pavilion', m, 1024, 2.8, q=80, light=[0, 2.3, 0, '#ffb060', 10, 5], colliders=[[round(float(np.sin(q) * R0 * .86), 2), round(float(np.cos(q) * R0 * .86), 2), .16, .16] for q in np.arange(6) * np.pi / 3], walk=.40, tall=True, use='六角观景亭，开口朝 ±Z 附近两面，台面高 .4')
ST3_ = S3
JD = MT.reg('lf_jade', lambda c: (lambda n, y: dict(col=np.where((step(np.clip(.45 + .5 * n + .35 * c.N[:, 0] + .25 * c.N[:, 1], 0, .99), 3) > .7)[:, None], (.80, .98, .88), np.where((step(np.clip(.45 + .5 * n + .35 * c.N[:, 0] + .25 * c.N[:, 1], 0, .99), 3) > .3)[:, None], (.42, .85, .72), (.18, .62, .58))), rough=np.full(c.n, .22), h=n * .01, emi=np.array([.22, .62, .50]) * (.18 + .34 * y)[:, None]))(fbm(c.P * V(1, .4, 1), 3.4, 3, 2311), ss(0, 1.8, c.P[:, 1])))
def spikes(spec, seed, m, tris, mat):
    def one(P, a, d, L, w, s): t = np.clip((P - a) @ d / L, 0, 1); q = P - a - (P - a) @ d[:, None] * d; n1 = unit(np.cross(d, (.3, .2, 1.))); n2 = np.cross(d, n1); an = np.arctan2(q @ n1, q @ n2); rr = np.hypot(q @ n1, q @ n2); k = np.cos((an + s) % (np.pi / 3) - np.pi / 6); y = (P - a) @ d; return np.maximum(rr * k - w * np.where(t < .72, 1., (1 - t) / .28), np.maximum(y - L, -y - .3)) * .8
    S = [(np.array(a, float), unit(np.array(d, float)), L, w, i * 1.1) for i, (a, d, L, w) in enumerate(spec)]; f = lambda P: np.minimum.reduce([one(P, *s) for s in S]); e = np.array([s[0] + s[1] * s[2] for s in S]); w = max(s[3] for s in S) + .1; b = np.array([s[0] for s in S]); lo = np.minimum(e, b).min(0) - w; hi = np.maximum(e, b).max(0) + w; lo[1] = -.1; m.append(sculpt(f, lo, hi, max(.025, (hi - lo).max() / 85), tris, mat, .9, None, None, 40, 28))
@env
def vale_crystal():
    m = []; spikes([((0, .1, 0), (.12, 1, .05), 1.75, .24), ((.35, .05, .15), (.55, 1, .3), 1.2, .18), ((-.32, .05, .1), (-.6, 1, .15), 1.05, .17), ((.05, .05, -.3), (-.1, 1, -.55), .95, .15), ((-.1, 0, .36), (-.15, 1, .8), .75, .13)], 2321, m, 420, JD); fs = [rockf((x, .1, z), (s, s * .7, s), 2323 + i, 10, .03, .55, .85, .03, 0) for i, (x, z, s) in enumerate(((.0, .0, .7), (.65, .3, .4), (-.6, .25, .42), (.1, .62, .34)))]; m.append(sc(lambda P: np.minimum.reduce([q(P) for q in fs]), (-1.1, -.1, -.8), (1.15, .75, 1.05), .045, 300, RKW, .8)); out('vale_crystal', m, 512, .8, q=86, light=[0, 1.0, .5, '#7ff0cc', 6, 4], col=.75, use='玉晶矿(可破坏/点缀)')
if __name__ == '__main__': run(E_)
