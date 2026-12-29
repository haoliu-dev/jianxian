"""断天雪岭：雪岩、冰棱、雪松、坠落天宫残骸、冻尸。 run.sh env_snow.py [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_lib import *
from env_town import BB, chain
from env_dungeon import CL_, BONE, skull, IR
E_ = {}
def env(f): E_[f.__name__] = f; return f
SNC = np.array([.66, .72, .80])
def snowed(name, base, amt=.55, lo=.0, rim=True, hs=.02):
    """在既有材质上按朝向/凹处积雪"""
    b0 = MATS[base]
    def f(c):
        o = dict(b0(c)); n = fbm(c.P, 2.6, 4, 1701); n2 = fbm(c.P, 14, 3, 1702); n3 = fbm(c.P, 60, 2, 1703); s = ss(.42, .62, c.N[:, 1] * .75 + n * .38 + n2 * .14 + amt - .42 + .45 * ss(.45, .0, c.P[:, 1] - lo + .2 * n)); sc_ = SNC * (1 + .07 * n2 + .05 * n3 + .10 * n)[:, None]; sc_ = mix(sc_, (.40, .50, .64), np.clip(np.maximum(c.cav, 0) * .7 + ss(.2, -.4, c.N[:, 1]) * .35, 0, .7)); o['col'] = mix(o['col'], sc_, s); o['rough'] = lerp(np.broadcast_to(o['rough'], c.n), .72, s); h0 = np.broadcast_to(o.get('h', 0.), c.n); o['h'] = lerp(h0, hs + .006 * n2, s); o['metal'] = np.broadcast_to(o.get('metal', 0.), c.n) * (1 - s)
        if 'emi' in o: o['emi'] = o['emi'] * (1 - s)[:, None]
        return o
    return MT.reg(name, f)
stone('rk0', (.20, .215, .245), dark=(.07, .08, .10), moss=0, seed=1705, lichen=.1, scale=.7); RK = snowed('rk', 'rk0', .42); stone('pj0', (.52, .53, .53), dark=(.20, .21, .23), moss=0, seed=1707, lichen=.08, crack=.8); PJ = snowed('pj', 'pj0', .40); PJN = M_('pj0'); SNW = MT.reg('snowm', lambda c: (lambda n, n2: dict(col=mix(SNC * (1 + .08 * n + .06 * n2)[:, None], (.42, .52, .66), np.clip(np.maximum(c.cav, 0) * .5 + ss(.35, -.3, c.N[:, 1]) * .4, 0, .7)), rough=np.full(c.n, .7), h=n2 * .012 + n * .02))(fbm(c.P, 3, 4, 1709), fbm(c.P, 18, 4, 1710)))
ICE = MT.reg('icem', lambda c: (lambda n, w, n2: dict(col=mix(mix(np.array([.20, .36, .50]) * (1 + .4 * n)[:, None], (.62, .76, .86), ss(.02, .14, c.cv + .05 * n2) * .8 + w * .45), (.72, .80, .88), ss(.35, .8, c.N[:, 1] + n * .3) * .7), rough=.14 + .12 * np.clip(n2 + .4, 0, 1), h=n * .02 + w * .006, emi=np.array([.10, .30, .46]) * (.20 + .25 * np.clip(n + .3, 0, 1) - .1 * w)[:, None].clip(0)))(fbm(c.P * V(1, .35, 1), 4, 4, 1711), ss(.70, .88, fbm(c.P, 4.5, 3, 1712, ridge=True)), fbm(c.P, 26, 3, 1713)))
GDL = MT.reg('goldl', lambda c: (lambda n, n2: (lambda w: dict(col=mix(np.array([.56, .38, .13]) * (1 + .25 * n2 + .2 * n)[:, None], (.16, .13, .11), w), rough=.40 + .4 * w, metal=.85 * (1 - w), h=n2 * .003 - w * .004))(np.clip(ss(.02, .32, n + n2 * .3) + np.maximum(c.cav, 0) * .7, 0, 1)))(fbm(c.P, 3, 4, 1715), fbm(c.P, 20, 3, 1716))); GDS = snowed('golds', 'goldl', .36); TIG = rtiles('tig', gold=(.50, .345, .115), snow=.52, seed=1717, loss=.08); wood('wsn0', (.20, .16, .135), paint=(.24, .05, .04), seed=1719, worn=.9); WSN = snowed('wsn', 'wsn0', .30); wood('wdn0', (.21, .17, .14), seed=1720); WDN = snowed('wdn', 'wdn0', .34)
def drift(w, d, h, seed, x0=0., z0=0., tris=260, dens=.6): f = lambda P: ell(P, (x0, -.05, z0), (w, h, d)) + .10 * fbm(P, 2, 4, seed) * min(1, h * 3); return sc(f, (x0 - w - .15, -.06, z0 - d - .15), (x0 + w + .15, h + .15, z0 + d + .15), max(.05, w / 26), tris, SNW, dens)
def icicles(ps, m, r, s=.4): m += [lathe([(0, -k * s), (.028 * k ** .5 * (s / .4), -k * s * .35), (.05 * (s / .4), 0)], 5, ICE, .9).tf(None, p) for p in ps for k in (r.uniform(.45, 1.2),)]
def crag(name, spec, seed, tris, use, col, tall=False, size=512):
    fs = [rockf(c, rr, seed + i, 14, rough=.07, lo=.5, hi=.86, strata=.035) for i, (c, rr) in enumerate(spec)]; lo = np.min([np.array(c) - np.array(rr) for c, rr in spec], 0) - .12; hi = np.max([np.array(c) + np.array(rr) for c, rr in spec], 0) + .12; lo[1] = -.1; m = [sc(lambda P: np.minimum.reduce([q(P) for q in fs]), lo, hi, max(.035, (hi - lo).max() / 75), tris, RK, .8)]; R = float(np.abs([lo[0], hi[0], lo[2], hi[2]]).max()); m.append(drift(R * .95, R * .8, .20, seed + 40)); out(name, m, size, R, q=80, col=col, tall=tall, use=use)
@env
def snow_rock_a(): crag('snow_rock_a', [((0, .75, 0), (1.25, 1.35, 1.0)), ((.95, .35, .45), (.75, .7, .65)), ((-.9, .3, .4), (.6, .55, .6))], 1721, 900, '雪岩·大', 1.35)
@env
def snow_rock_b(): crag('snow_rock_b', [((0, 1.6, 0), (.85, 2.3, .75)), ((.6, .8, .3), (.65, 1.3, .6)), ((-.55, .5, .35), (.6, .9, .55))], 1731, 1000, '雪岩·立峰', 1.05, True)
@env
def snow_rock_c(): crag('snow_rock_c', [((0, .22, 0), (.55, .42, .45)), ((.55, .12, .2), (.3, .25, .28))], 1741, 260, '雪岩·小', .5, size=256)
@env
def snow_ridge():
    """4m 雪岩坎：沿 X，可作边界"""
    r = RS(1745); crag('snow_ridge', [((-1.6 + i * .8, .45 + .25 * (i % 2), r.uniform(-.15, .15)), (.75, 1.0 + .35 * r.rand(), .7)) for i in range(5)], 1746, 1100, '雪岩坎 4m 模块(边界)', [2.1, .75])
def spikes(spec, seed, m, tris):
    def one(P, a, d, L, w, s): t = np.clip((P - a) @ d / L, 0, 1); q = P - a - (P - a) @ d[:, None] * d; n1 = unit(np.cross(d, (.3, .2, 1.))); n2 = np.cross(d, n1); an = np.arctan2(q @ n1, q @ n2); rr = np.hypot(q @ n1, q @ n2); k = np.cos((an + s) % (np.pi / 3) - np.pi / 6); y = (P - a) @ d; return np.maximum(rr * k - w * (1 - t) ** .8 - .004, np.maximum(y - L, -y - .3)) * .8
    S = [(np.array(a, float), unit(np.array(d, float)), L, w, i * 1.1) for i, (a, d, L, w) in enumerate(spec)]; f = lambda P: np.minimum.reduce([one(P, *s) for s in S]) - .012 * fbm(P, 5, 3, seed); e = np.array([s[0] + s[1] * s[2] for s in S]); w = max(s[3] for s in S) + .1; lo = np.minimum(e.min(0), np.min([s[0] for s in S], 0)) - w; hi = e.max(0) + [w, .05, w]; hi = np.maximum(hi, np.max([s[0] for s in S], 0) + w); lo[1] = -.1; m.append(sculpt(f, lo, hi, max(.03, (hi - lo).max() / 80), tris, ICE, .9, None, None, 50, 38))
@env
def snow_ice_a():
    m = []; spikes([((0, 0, 0), (.1, 1, .05), 2.7, .36), ((.35, 0, .2), (.45, 1, .25), 1.8, .26), ((-.35, 0, .1), (-.5, 1, .1), 1.6, .25), ((.05, 0, -.35), (-.1, 1, -.5), 1.4, .22), ((-.1, 0, .4), (-.1, 1, .7), 1.1, .18), ((.55, 0, -.2), (.9, 1, -.2), .9, .16)], 1751, m, 700); m.append(drift(.95, .85, .16, 1752)); out('snow_ice_a', m, 512, .8, light=[0, 1.0, .8, '#7fc4ff', 5, 4], col=.7, tall=True, use='冰棱丛·大')
@env
def snow_ice_b():
    m = []; spikes([((0, 0, 0), (.2, 1, .1), 1.0, .17), ((.22, 0, .1), (.6, 1, .3), .7, .12), ((-.2, 0, .05), (-.6, 1, .2), .62, .12), ((0, 0, -.2), (0, 1, -.7), .5, .10)], 1755, m, 240); m.append(drift(.5, .45, .09, 1756, tris=110)); out('snow_ice_b', m, 256, .4, col=.35, use='冰棱丛·小')
def pine(name, seed, H, use, dead=False):
    r = RS(seed); S = []
    for k in range(9): t = k / 9; S.append([.45, t * .95, .45, t * .95 + .12, .012, 0, .4, 0])
    for k in range(34):
        t = .04 + .92 * k / 34; s = (-1) ** k; L = .40 * (1 - t * .72); S.append([.45, t, .45 + s * L, min(.99, t + L * .55), .024, 0, r.uniform(.5, .8), 0]); 
        for j in range(4): u = .25 + .2 * j; S.append([.45 + s * L * u, t + L * .55 * u, .45 + s * L * (u + .24), min(.99, t + L * .55 * u + r.uniform(-.05, .09)), .019, 0, r.uniform(.5, 1.), 0]); 
        S.append([.45 + s * L * .12, t + .02, .45 + s * L * .82, min(.99, t + L * .55 * .8 + .02), .019, 1, 1., 1.6 if r.rand() < .72 else 0])
    cards('needle', strokes(S, .9), (.060, .095, .090), (.085, .115, .10), (.68, .74, .82), 1761, .85); ND = M_('needle'); bark('pineb0', (.17, .125, .105), moss=0, seed=1762); BKS = snowed('pineb', 'pineb0', .28); T = np.array([(0, -.15, 0), (.05, H * .33, .03), (-.04, H * .68, 0), (.06, H, .03)]); m = [tube(T, [.24, .17, .10, .02], 7, BKS, .8, sub=2)]; mst = None; n = 7
    for k in range(n):
        t = k / (n - 1); y = H * (.20 + .74 * t); L = (1.75 - 1.35 * t ** .85) * H / 5.2; nb = 6 if k < 5 else 4; p = catmull(T, [y / H])[0]
        for i in range(nb): a = i * 6.283 / nb + k * .9 + r.uniform(-.2, .2); d = V(np.sin(a), 0, np.cos(a)); l = L * r.uniform(.8, 1.12); q = dbl(card(p + V(0, .1, 0), V(d[2], r.uniform(-.12, .12), -d[0]), d + V(0, .12 + .25 * t, 0), l * .95, l * 1.12, ND, 4, .32 - .15 * t, mst), unit(V(0, 1, 0) + d * .35)); mst = mst or q; m.append(q)
    m += [dbl(card(T[-1] - V(0, .55, 0), (np.cos(a), 0, np.sin(a)), (0, 1, 0), .5, .75, ND, 2, 0, mst), V(0, 1, .2)) for a in (0, 1.57)]; m.append(drift(.75, .7, .15, seed + 3, tris=130)); out(name, m, 512, .35, q=82, col=.32, tall=True, sway=.05, use=use)
@env
def snow_pine_a(): pine('snow_pine_a', 1763, 6.0, '雪松·高')
@env
def snow_pine_b(): pine('snow_pine_b', 1767, 3.9, '雪松·矮')
@env
def snow_pine_dead():
    r = RS(1771); T = np.array([(0, -.15, 0), (.12, 1.4, .05), (.05, 2.8, -.05), (.25, 4.2, .05)]); m = [tube(T, [.24, .18, .11, .025], 7, WDN, .8, sub=2)]; m[0].x.update(gl=m[0].v * 4.3, ga=np.sin(m[0].u * 6.28) * .2, gb=np.cos(m[0].u * 6.28) * .2, id=m[0].u * 0)
    for i in range(11): t = .28 + .065 * i; p = catmull(T, [t])[0]; a = i * 2.4; d = V(np.sin(a), -.18, np.cos(a)); L = 1.15 * (1.25 - t) * r.uniform(.6, 1.1); m.append(tube([p, p + d * L * .5, p + d * L + V(0, .15 * L, 0)], [.045, .03, .008], 4, WDN, .7)); icicles([p + d * L * u - V(0, .02, 0) for u in (.45, .75)][:1 + i % 2], m, r, .30)
    m.append(drift(.6, .55, .14, 1772, tris=110)); out('snow_pine_dead', m, 512, .3, col=.28, tall=True, use='枯松挂冰')
@env
def snow_drift(): out('snow_drift', [drift(1.7, 1.1, .42, 1775, tris=300), drift(.9, .7, .30, 1776, 1.1, .6, 140)], 256, 1.7, q=80, use='雪堆(贴地过渡)')
# ---------- 坠落天宫 ----------
DRG = lambda c, y0, y1: None
def palcol(name, seed, col0=(.46, .47, .47)):
    """盘龙玉柱材质：浮雕云龙带 + 残金"""
    stone(name + '0', col0, dark=(.17, .18, .20), moss=0, seed=seed, lichen=.05, crack=.8); b0 = MATS[name + '0']
    def f(c):
        o = dict(b0(c)); u = c.u; y = c.uv[:, 1]; k = u * 1. + y * .28; d = np.abs((k % 1) - .5 - .07 * np.sin(y * 7)); dr = ss(.115, .08, d); sc_ = dr * ss(.25, .6, np.abs(np.sin((k + u) * 40) * np.sin(y * 34))); cl = MT.motif(CLOUD, u * 5, y * 1.7) * (1 - ss(.16, .13, d)); n = fbm(c.P, 5, 4, seed + 7); g = np.clip(dr * .9 + cl * .55, 0, 1) * ss(.30, -.10, n); o['col'] = mix(mix(o['col'], o['col'] * .5, (1 - np.maximum(dr, cl)) * .35 + sc_ * .4), (.58, .40, .15), g * .85); o['metal'] = g * .8; o['rough'] = o['rough'] - .35 * g; o['h'] = o['h'] + dr * .022 + cl * .012 - sc_ * .008; return o
    MT.reg(name + 'n', f); return snowed(name, name + 'n', .28), M_(name + 'n')
PC, PCN = palcol('pcol', 1781)
def coldrum(L, r0, seed, jag0=True, jag1=True, nu=20, mat=None, dens=.85):
    """圆柱段(轴 Y，居中)，两端破口"""
    r = RS(seed); a = np.linspace(0, 2 * np.pi, nu, endpoint=False); t = np.linspace(-1, 1, 5); e0 = (np.sin(a * 2 + seed) * .10 + r.uniform(-.12, .12, nu)) * jag0; e1 = (np.sin(a * 3 + seed) * .12 + r.uniform(-.14, .14, nu)) * jag1; Q = np.array([[(np.sin(q) * r0, k * L / 2 + (e0[i] * ss(-.4, -1, k) + e1[i] * ss(.4, 1, k)), np.cos(q) * r0) for i, q in enumerate(a)] for k in t]); m = [grid(Q, mat or PC, dens, True, False, 60)]
    for k, j, fl in ((0, jag0, True), (-1, jag1, False)): R = Q[k]; c = V(0, R[:, 1].mean(), 0); m.append(grid(np.array([R, c + (R - c) * .5 + V(0, .06 * (1 if k else -1), 0) * r.uniform(-1, 1, (nu, 1)), np.tile(c, (nu, 1))]), PJ, .7, True, fl, 40))
    return m
@env
def snow_fallcol():
    """横陈的盘龙金柱，断为两截"""
    m = grp(coldrum(3.6, .52, 1783), rot('y', 8) @ rot('z', 88), (-.9, .40, 0)) + grp(coldrum(1.7, .52, 1785), rot('y', -24) @ rot('z', 82), (2.35, .36, .42)); m += [drift(2.9, .85, .36, 1786, .3, .35, 420), rubble(RS(5), 8, (.6, -.8), (2.0, 1.2), (.12, .28), PJ, 320, 1787)]; out('snow_fallcol', m, 1024, 2.9, q=78, col=[3.1, .75], use='倒塌盘龙柱，长轴 X')
@env
def snow_brokencol():
    m = coldrum(2.7, .50, 1791, False, True); m = grp(m, rot('z', 5), (.0, 1.5, 0)) + grp([lathe([(.86, -.1), (.86, .16), (.70, .22), (.72, .36), (.58, .44), (.50, .46)], 18, PJ, .8)], rot('z', 5)); m += [drift(1.15, 1.05, .24, 1792, tris=220)]; r = RS(1793); m.append(rubble(r, 6, (-.9, .5), (1.2, 1.2), (.12, .26), PJ, 260, 1794)); icicles([V(np.sin(a) * .52, 2.6, np.cos(a) * .52) for a in (-.6, .1, .7, 1.4)], m, r, .35); out('snow_brokencol', m, 512, 1.0, q=82, col=.8, tall=True, use='断柱')
@env
def snow_goldroof():
    """坠入雪中的金瓦殿角，斜插"""
    r = RS(1801); Q = np.array([[(-2.3 + 4.6 * u, 2.2 - 1.75 * v * (1.2 - .2 * v) + .55 * max(0, u * 2 - 1) ** 4 * (.3 + .7 * v), -.1 + 2.6 * v) for u in np.linspace(0, 1, 13)] for v in np.linspace(0, 1, 7)]); g = list(flat_([shell(Q, .11, TIG, WSN, False, .8, .35, True, 50)]))
    for k in g[:2]: c = k.P[k.F].mean(1); q = (c[:, 0] > -1.75 + .35 * np.sin(c[:, 2] * 5) + .15 * np.sin(c[:, 2] * 13)); k.F = k.F[q]; k.crease = k.crease[q]
    m = g + [k for k in discs(4.0, 2.6, 2.2, 1.75, -.1, 1, .5, GDS, .55, .25)] + ridge(4.0, 2.16, -.1, GDS, .26, .25, False, .10) + [tube([(2.2, 2.35, -.1), (2.38, 1.55, 1.2), (2.48, 1.10, 2.35), (2.66, 1.35, 2.75), (2.72, 1.75, 2.82), (2.6, 1.95, 2.7)], [.13, .12, .11, .10, .07, .03], 7, GDS, .9, sub=2)] + [pole((-1.9 + i * .62, 1.95, .1), (-2.1 + i * .62, .55, 2.35), .06, .055, WSN, 5, 0, .7, 2) for i in range(4)] + [pole((-2.2, 1.98, -.05), (2.0, 2.02, -.1), .10, .10, WSN, 7, 0, .6, 2), pole((1.9, 1.9, 0), (1.7, -.2, .1), .15, .14, WSN, 8, 0, .7, 2)]
    m = grp(m, rot('z', -8) @ rot('x', -9), (0, -.15, -.9)); icicles([V(x, .55 + .12 * abs(x), 1.62) for x in np.linspace(-1.4, 1.9, 7)], m, r, .4); m += [drift(2.4, 1.2, .5, 1802, -.2, -.6, 380), drift(1.2, .7, .3, 1803, 1.2, 1.5, 160), rubble(r, 7, (-2.4, .8), (0, 1.9), (.10, .22), GDS, 260, 1804)]; out('snow_goldroof', m, 1024, 2.8, q=78, col=[2.5, 1.5], tall=False, aodist=.8, use='坠落金瓦殿角')
@env
def snow_hand():
    """巨大神像之手：自雪中伸出，掌心向天，鎏金剥落"""
    GJ = snowed('gjade', 'goldl', .24); pf = MATS['gjade']; stone('gst', (.42, .42, .41), dark=(.15, .16, .18), moss=0, seed=1811, lichen=.05); gs = MATS['gst']
    def g(c): a = pf(c); b = gs(c); n = fbm(c.P, 1.7, 5, 1812) + .3 * fbm(c.P, 9, 3, 1813); k = ss(-.05, .03, n) * (1 - ss(.45, .7, c.N[:, 1] + .3 * n)); return {q: (lerp(np.broadcast_to(a[q], np.shape(b.get(q, a[q]))) if np.ndim(a[q]) < 2 else a[q], b.get(q, 0.), k if np.ndim(a[q]) < 2 else k[:, None])) for q in ('col', 'rough', 'h', 'metal')}
    HM = MT.reg('handm', g); F_ = [((-.62, 1.95, .05), (-.80, 2.85, .20), (-.78, 3.45, .55), (-.68, 3.75, .95)), ((-.20, 2.10, .0), (-.26, 3.15, .12), (-.22, 3.85, .45), (-.16, 4.20, .85)), ((.22, 2.08, .0), (.28, 3.05, .10), (.30, 3.65, .50), (.28, 3.85, .95)), ((.60, 1.90, .05), (.78, 2.60, .25), (.82, 3.0, .65), (.76, 3.05, 1.02)), ((.55, .95, .15), (1.10, 1.45, .55), (1.25, 2.0, .85), (1.08, 2.42, 1.05))]; rr = ((.22, .20, .18, .11), (.24, .215, .19, .12), (.235, .21, .185, .12), (.20, .18, .16, .10), (.30, .25, .21, .13))
    def f(P):
        d = smin(ell(P, (0, 1.45, .02), (.82, .85, .36)), path(P, [(0, -.6, -.15), (0, .35, -.05), (0, 1.0, 0)], [.62, .55, .55], .05), .2)
        for p, w in zip(F_, rr): d = smin(d, path(P, catmull(np.array(p), np.linspace(0, 1, 8)), np.interp(np.linspace(0, 1, 8), np.linspace(0, 1, 4), w), .02), .09)
        d = smax(d, -ell(P, (0, 1.6, .52), (.50, .62, .26)), .18); d = smin(d, torus(P * V(1, 1, 1), (0, .38, -.05), .66, .10, 1), .03); return d + .012 * fbm(P, 5, 4, 1814)
    m = [sc(f, (-1.2, -.1, -.85), (1.55, 4.45, 1.3), .055, 2600, HM, .8)]; m = grp(m, rot('y', 14) @ rot('x', 10) @ rot('z', 9), (0, -.1, 0)); m += [drift(1.7, 1.4, .55, 1815, tris=360), rubble(RS(7), 7, (-1.6, .7), (1.6, 1.6), (.12, .28), PJ, 280, 1816)]; icicles([V(-.75, 3.05, .75), V(-.3, 3.6, .72), V(.2, 3.5, .7), V(.65, 2.65, .8)], m, RS(3), .5); out('snow_hand', m, 1024, 1.6, q=80, col=1.15, tall=True, aodist=.8, use='巨神之手·地标')
@env
def snow_head():
    """半埋的神像头：面朝 +Z 微仰，冠饰残金，眼中裂隙"""
    f0 = MATS['handm'] if 'handm' in MATS else None
    if f0 is None: g0 = MATS['goldl']; stone('gst', (.42, .42, .41), dark=(.15, .16, .18), moss=0, seed=1811, lichen=.05); gs = MATS['gst']
    G2 = snowed('goldh', 'goldl', .15); pg = MATS['goldh']
    def g(c):
        a = pg(c); b = (gs if f0 is None else MATS['gst'])(c); n = fbm(c.P, 1.3, 5, 1822) + .3 * fbm(c.P, 7, 3, 1823); k = ss(-.12, -.02, n); o = {q: lerp(np.broadcast_to(a[q], (c.n,) if q != 'col' else (c.n, 3)), b.get(q, 0.), k if q != 'col' else k[:, None]) for q in ('col', 'rough', 'h', 'metal')}
        P = c.P; ck = np.abs(P[:, 0] - .52 + .16 * np.sin(P[:, 1] * 3.1) + .12 * fbm(P, 2.2, 3, 1824)); q = ss(.045, .012, ck) * (c.N[:, 2] > .1); o['emi'] = np.array([1., .62, .20]) * (q * .85)[:, None]; o['col'] = mix(o['col'], (.9, .55, .2), q); return o
    HM = MT.reg('headm', g)
    def f(P):
        Q = P.copy(); Q[:, 0] = np.abs(P[:, 0]); d = ell(P, (0, 1.55, 0), (1.12, 1.45, 1.15)); d = smin(d, ell(P, (0, .72, .42), (.70, .70, .62)), .30); d = smin(d, ell(Q, (.52, 1.15, .72), (.42, .38, .36)), .25)
        d = smin(d, path(Q, [(.12, 1.92, 1.10), (.45, 2.02, 1.05), (.85, 1.86, .80)], [.07, .08, .05], .05), .12); d = smax(d, -ell(Q, (.44, 1.68, 1.18), (.30, .13, .17)), .08); d = smin(d, ell(Q, (.44, 1.66, .93), (.27, .16, .15)), .03); d = smax(d, -box(Q, (.44, 1.615, 1.09), (.24, .008, .06), .006), .02)
        d = smin(d, path(P, [(0, 1.98, 1.06), (0, 1.6, 1.22), (0, 1.30, 1.36)], [.09, .11, .15], .03), .10); d = smin(d, ell(Q, (.12, 1.24, 1.20), (.10, .08, .11)), .05); d = smin(d, path(Q, [(0, .93, 1.13), (.14, .95, 1.10), (.29, .91, .98)], [.075, .065, .03], .02), .05); d = smin(d, path(Q, [(0, .78, 1.10), (.12, .78, 1.07), (.24, .85, .98)], [.085, .075, .03], .02), .05); d = smax(d, -path(Q, [(0, .865, 1.22), (.16, .875, 1.17), (.32, .90, 1.02)], [.018] * 3, .01), .015)
        d = smin(d, ell(Q, (1.14, 1.35, -.02), (.12, .48, .22)), .06); d = smin(d, ell(Q, (1.16, .85, .02), (.11, .22, .13)), .05); d = smax(d, ell(P, (0, 1.6, 0), (3, 3, 3)), .01)
        cr = np.maximum(np.abs(P[:, 1] - 2.38 - .10 * P[:, 2]) - .16, np.abs(np.hypot(P[:, 0], P[:, 2] * .97) - 1.02) - .12); d = smin(d, cr - .02, .03)
        for i in range(-3, 4): a = i * .36; b = np.array([np.sin(a) * 1.08, 2.45, np.cos(a) * 1.12]); h = .85 - .13 * abs(i) if i != 2 else .22; d = smin(d, ell((P - b) @ rot('y', np.degrees(a)), (0, h * .45, .0), (.19, h * .62, .10)), .03)
        d = smin(d, ell(P, (0, 2.75, -.1), (.80, .60, .80)), .08); return d + .012 * fbm(P, 4, 4, 1825)
    m = [sc(f, (-1.5, -.1, -1.4), (1.5, 3.75, 1.65), .056, 3200, HM, .8)]; m = grp(m, rot('y', -10) @ rot('z', 13) @ rot('x', -16), (0, -.45, 0)); m += [drift(2.1, 1.9, .55, 1826, .0, -.1, 420), rubble(RS(9), 7, (-2.0, .9), (2.0, 2.0), (.14, .32), PJ, 300, 1827)]; out('snow_head', m, 1024, 1.9, q=80, col=1.6, tall=True, aodist=.8, use='坠落神像头·地标')
@env
def snow_gate_ruin():
    """坠落天门残角：一柱一枋，半没雪中"""
    r = RS(1831); m = grp(coldrum(4.2, .40, 1832, False, False, 14), rot('z', 7), (-1.6, 1.9, 0)) + grp(coldrum(2.0, .40, 1833, False, True, 14), rot('z', -9), (1.7, .8, 0)); m += grp([bx((0, 0, 0), (1.9, .30, .22), PJ, dens=.8), bx((-.1, .36, 0), (2.0, .08, .34), GDS, dens=.8), quad((-.3, 0, .235), (.95, 0, 0), (0, .24, 0), plaque('pq_tm', '天門', base=(.10, .13, .20), ink=(.72, .52, .20), worn=.5), 1.3)], rot('z', -34), (.0, 2.75, 0)) + [drift(1.1, 1., .4, 1834, -1.6, .1, 200), drift(1.5, 1.0, .45, 1835, 1.5, .1, 240), rubble(r, 8, (-.6, -.6), (1.3, 1.1), (.14, .34), PJ, 340, 1836)]; icicles([V(x, 2.55 - .67 * (x + .2), .1) for x in (-1.0, -.4, .3, .9)], m, r, .5); out('snow_gate_ruin', m, 1024, 2.4, q=78, colliders=[[-1.7, 0, .7], [1.6, 0, .7]], col=[2.2, .6], tall=True, use='坠落天门残角')
@env
def snow_corpse():
    """冻尸：跪姿，覆霜，手扶剑"""
    CLB = MT.cloth('frcl', (.13, .16, .22), weave=0, dirtk=.4); CLS = snowed('frcls', 'frcl', .32); SK = snowed('frsk', 'gst2' if 'gst2' in MATS else (MT.flat('gst2', (.30, .36, .42), .55, 0.) and 'gst2'), .15); r = RS(1841)
    def f(P): Q = P.copy(); Q[:, 0] = np.abs(P[:, 0]); d = smin(ell(P, (0, .62, -.05), (.21, .34, .17)), ell(P, (0, .30, -.12), (.27, .24, .26)), .08); d = smin(d, path(Q, [(.13, .30, -.05), (.17, .20, .30), (.18, .07, .02), (.17, .06, -.30)], [.12, .10, .075, .05], .03), .05); d = smin(d, path(Q, [(.23, .86, -.02), (.27, .62, .14), (.05, .60, .34)], [.085, .07, .05], .02), .03); return d - .018 * np.sin(P[:, 1] * 22 + P[:, 0] * 9) * .5 + .015 * fbm(P, 9, 3, 1842)
    m = [sc(f, (-.5, -.05, -.55), (.5, 1.02, .5), .028, 620, CLS, 1.2), sc(lambda P: np.minimum(smin(ell(P, (0, 1.03, .10), (.095, .125, .115)), ell(P, (0, .96, .19), (.06, .06, .05)), .03), smin(ell(P, (0, 1.10, .05), (.115, .115, .12)), sphere(P, V(0, 1.24, -.02), .05), .03) + .004), (-.18, .82, -.12), (.18, 1.35, .3), .02, 220, SK, 1.3)] + [bx((.0, .42, .38), (.022, .46, .008), IR, rot('x', -4), 1.2), bx((0, .74, .355), (.08, .018, .02), GDL, None, 1.2), pole((0, .74, .355), (0, .92, .34), .016, .016, WB, 5, 0, 1, 2)]; icicles([V(.2, .60, .15), V(-.22, .60, .13), V(.02, .56, .36), V(.03, .93, .19)], m, r, .18); spikes([((-.35, 0, .1), (-.5, 1, .3), .5, .09), ((.38, 0, -.1), (.6, 1, 0), .42, .08)], 1843, m, 110); m.append(drift(.62, .6, .13, 1844, tris=130)); out('snow_corpse', m, 512, .45, col=.42, use='冻尸·跪剑修士')
@env
def snow_corpse_ice():
    """冰封立尸：半透错觉的冰棺体内人影"""
    b0 = MATS['icem']
    def g(c):
        o = dict(b0(c)); x = np.abs(c.P[:, 0]); y = c.P[:, 1]; n = fbm(c.P, 5, 3, 1851); b = np.minimum.reduce([np.hypot(x / .11, (y - 1.58) / .14), np.hypot(x / .26, (y - 1.12) / .38), np.hypot((x - .10) / .11, (y - .5) / .5), np.hypot((x - .27) / .075, (y - 1.05) / .36)]) + n * .3; k = ss(1.15, .75, b) * (np.abs(c.N[:, 2]) > .25); o['col'] = mix(o['col'], (.035, .055, .085), k * .85); o['emi'] = o['emi'] * (1 - k)[:, None]; e = ss(.028, .018, np.hypot(x - .045, y - 1.60)) * (c.N[:, 2] > .3); o['emi'] = np.maximum(o['emi'], np.array([.35, .85, 1.]) * e[:, None]); return o
    IM = MT.reg('icebody', g); f = rockf((0, 1.0, 0), (.58, 1.28, .42), 1852, 16, .05, .58, .9, .03, 0); m = [sculpt(f, (-.75, -.08, -.6), (.75, 2.4, .6), .045, 420, IM, 1.2, None, None, 60, 40)]; spikes([((-.45, 0, .15), (-.4, 1, .2), .8, .14), ((.45, 0, .1), (.5, 1, .1), .65, .13), ((.1, 0, .4), (.1, 1, .7), .5, .10)], 1853, m, 180); m.append(drift(.85, .75, .15, 1854, tris=140)); out('snow_corpse_ice', m, 512, .6, light=[0, 1.5, .8, '#7fc4ff', 5, 3.5], col=.55, use='冰封立尸(可破坏/伏兵)')
@env
def snow_beacon():
    """烽燧石灯：石台+铁火笼(beacon)"""
    m = ledge(.85, .85, -.1, .5, PJ, seed=1861) + ledge(.55, .55, .5, 1.35, PJ, seed=1862) + [lathe([(.10, 1.35), (.14, 1.5), (.42, 1.72), (.50, 1.98), (.44, 1.98), (.34, 1.80), (0, 1.76)], 12, CL_, 1.)] + [tube([(np.sin(a) * .47, 1.95, np.cos(a) * .47), (np.sin(a) * .52, 2.3, np.cos(a) * .52), (np.sin(a) * .40, 2.55, np.cos(a) * .40)], [.03, .025, .008], 4, CL_, .8) for a in np.arange(6) / 6 * 6.283] + [lathe([(.36, 1.80), (.22, 2.0), (.0, 2.08)], 9, FL, .9), quad((0, .95, .56), (.24, 0, 0), (0, .28, 0), plaque('pq_ling', '令', base=(.30, .31, .32), ink=(.10, .09, .09), metal=0., marg=.12), 1.3)]; m += [drift(1.35, 1.2, .24, 1863, tris=240)]; icicles([V(x, .48, .87) for x in (-.6, -.2, .35, .7)] + [V(.45, 1.33, .56), V(-.4, 1.33, .56)], m, RS(4), .28); out('snow_beacon', m, 512, .95, q=84, light=[0, 2.5, 0, '#ff9a48', 20, 7], col=.9, use='雪岭烽灯(beacon)')
@env
def snow_banner():
    BN = MT.cloth('snbn', (.16, .19, .27), weave=0, dirtk=.8); m = [pole((0, -.1, 0), (.12, 3.4, .02), .05, .04, WDN, 6, .01, .9, 4), pole((-.05, 3.1, .02), (1.0, 3.22, .10), .03, .022, WDN, 5, 0, .8, 2)]; r = RS(1871); Q = np.array([[V(.10 + .80 * u + .22 * v * u + .10 * np.sin(v * 5), 3.10 - 1.9 * v * (1 - .16 * np.abs(np.sin(u * 8 + 1)) * (v > .9)) + .08 * u, .06 + .26 * v ** 1.5 + .08 * np.sin(u * 6 + v * 4)) for u in np.linspace(0, 1, 6)] for v in np.linspace(0, 1, 8)]); m.append(dbl(grid(Q, MT.reg('snbnm', lambda c, b=MATS['snbn']: (lambda o, k, e: {**o, 'col': mix(o['col'], (.46, .36, .17), k * .8), 'a': e})(b(c), zi('天', (c.u - .15) / .7, (c.v - .22) / .36), ((c.v < .90 + .1 * np.sin(c.u * 23)) & ~((fbm(c.P, 7, 3, 1872) > .30) & (c.v > .55))).astype(float))), 1.))); m.append(drift(.55, .5, .14, 1873, tris=100)); icicles([V(.4, 3.12, .06), V(.75, 3.17, .08)], m, r, .25); out('snow_banner', m, 512, .3, col=.15, tall=True, sway=.08, use='残旗')
@env
def snow_bridge():
    """冰封索桥 4m 模块，沿 X"""
    r = RS(1881); y = lambda x: .22 - .10 * np.cos(x / 2 * np.pi / 2 * 0); m = [bx((-2 + 4 * (i + .5) / 13, .22 + r.uniform(-.015, .015), r.uniform(-.05, .05)), (.13, .035, 1.15), WDN, rot('y', r.uniform(-3, 3)) @ rot('x', r.uniform(-1, 1)), ax=2, faces='xXYzZ') for i in range(13)] + [tube([(-2, .15, z), (0, .13, z), (2, .15, z)], .04, 5, RP, .7) for z in (-.95, .95)]; m += [tube([(-2, 1.05, -1.2), (-1, .98, -1.2), (0, .96, -1.2), (1, .98, -1.2), (2, 1.05, -1.2)], .03, 5, RP, .7)] + [tube([(x, 1.0, -1.2), (x, .2, -1.15)], .014, 4, RP, .6) for x in (-1.5, -.5, .5, 1.5)]; icicles([V(x, .17, 1.18) for x in np.linspace(-1.8, 1.8, 8)], m, r, .32); out('snow_bridge', m, 512, 2.1, col=[2., 1.2], walk=.25, use='索桥 4m 模块，近侧无栏')
if __name__ == '__main__': run(E_)
