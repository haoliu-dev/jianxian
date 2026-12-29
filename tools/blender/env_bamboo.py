"""血竹海：红竹(可实例化)、竹根、蛊瓮、吊脚楼、骨堆、蛛网与茧。 run.sh env_bamboo.py [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_lib import *
from env_town import BB, WICK, HERB, chain, CLAY
from env_dungeon import CL_, BONE, skull
E_ = {}
def env(f): E_[f.__name__] = f; return f
def culmf(name, col, dark, bloom, seed, seg=.42):
    def f(c):
        y = c.x['gl'] / seg if 'gl' in c.x else c.uv[:, 1] / seg; fy = y - np.floor(y); a = c.x.get('ga', c.uv[:, 0]); b_ = c.x.get('gb', c.uv[:, 0] * 0); n = fbm(c.P * V(1, .35, 1), 6, 4, seed); n2 = fbm(np.stack([a * 60, b_ * 60, y * .5], 1), 1., 3, seed + 1); sp = ss(.42, .6, fbm(c.P, 14, 3, seed + 2)); rid = (np.sin(np.floor(y) * 91.7 + c.x.get('id', y * 0) * 7.7) * 43758.5) % 1
        b = np.array(col) * (.72 + .5 * rid + .35 * n + .22 * n2)[:, None]; b = mix(b, dark, np.clip(sp * .7 + ss(.15, .45, n) * .5, 0, 1)); b = mix(b, bloom, ss(.80, .95, fy) * (1 - ss(.965, .985, fy)) * .6 * (.6 + n)); nd = np.maximum(ss(.022, .010, np.abs(fy - .985)), ss(.02, .01, np.abs(fy - .03))); b = mix(b, np.array(dark) * .6, nd * .85); b = b * (1 - .45 * (1 - ss(0, .6, c.P[:, 1])))[:, None]
        return dict(col=np.clip(b, 0, 1), rough=.46 + .14 * n + .25 * sp, h=nd * .006 + ss(.94, .97, fy) * .008 + n2 * .001)
    return MT.reg(name, f)
RB = culmf('redbam', (.36, .052, .036), (.075, .022, .022), (.50, .33, .27), 1101); RBY = culmf('redbam2', (.30, .13, .055), (.08, .04, .03), (.45, .36, .24), 1103); RBD = culmf('deadbam', (.255, .215, .16), (.07, .055, .045), (.4, .37, .3), 1105, .36)
def _spray(seed, n=17, asp=.75):
    r = RS(seed); S = [[asp * .5, 0, asp * .56, .42, .010, 0, .5, .6], [asp * .56, .40, asp * .5, .86, .007, 0, .5, .6]]
    for i in range(n):
        t = .10 + .80 * (i + r.rand() * .6) / n; x = asp * (.5 + .06 * np.sin(t * 4)); s = (-1) ** i; a = s * r.uniform(.45, 1.15); l = r.uniform(.24, .40) * (1.1 - .45 * t); S.append([x, t, np.clip(x + np.sin(a) * l, .015, asp - .015), min(.985, t + np.cos(a) * l * .75), r.uniform(.020, .030), 1, r.uniform(.45, 1.), r.rand() ** 2 * 1.1])
    return S
cards('redleaf', strokes(_spray(5), .75), (.235, .030, .024), (.37, .085, .035), (.42, .25, .10), 1107, .97); RL = M_('redleaf')
cards('redleaf2', strokes(_spray(9, 13), .75), (.15, .022, .024), (.25, .05, .03), (.32, .17, .08), 1108, .97); RL2 = M_('redleaf2')
_cid = [900]
def culm(x, z, H, r0, lean, yaw, mat=None, nu=7, n=7, droop=.35, top=None, y0=-.12, dens=.8):
    """一竿竹：下直上弯；返回(网格, 位置函数)"""
    _cid[0] += 1; d = V(np.sin(yaw), 0, np.cos(yaw)); t = np.linspace(0, 1, n); P = np.array([V(x, y0, z) + d * (lean * a + droop * a ** 3.2 * H * .22) + V(0, (H - y0) * (a - .10 * droop * a ** 4), 0) for a in t]); R = r0 * (1 - .72 * t ** 1.5); m = tube(P, R, nu, mat or RB, dens, top is not None); L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); m.x.update(gl=m.v * L, ga=np.sin(m.u * 6.283) * r0, gb=np.cos(m.u * 6.283) * r0, id=np.full(len(m.P), float(_cid[0]))); return m, lambda a: catmull(P, [a])[0]
def leaves(pf, r, a0, a1, n, mst, out_, s=1., mat=None, twig=True):
    mat = mat or RL
    for i in range(n):
        a = lerp(a0, a1, (i + r.rand() * .5) / n); p = pf(a); y = r.rand() * 6.283; d = V(np.sin(y), 0, np.cos(y)); L = s * r.uniform(.45, .85) * (1.15 - .55 * (a - a0) / max(.01, a1 - a0)); q = p + d * L * .75 + V(0, L * .34, 0)
        if twig and i % 2 == 0: out_.append(tube([p, (p + q) / 2 + V(0, .05, 0), q], [.013, .009, .004], 3, RB, .4, False))
        for k in range(3):
            e = p + (q - p) * (.25 + .36 * k); yy = y + r.uniform(-.8, .8); dd = V(np.sin(yy), 0, np.cos(yy)); w = s * r.uniform(.80, 1.25); c = dbl(card(e, V(dd[2], r.uniform(-.35, .35), -dd[0]), dd + V(0, r.uniform(-.15, .5), 0), w * .85, w * 1.15, mat, 3, r.uniform(.25, .6), mst.get(mat)), unit(V(0, 1, 0) + dd * .45)); mst.setdefault(mat, c); out_.append(c)
def sheath(x, z, r0, s, seed, m, n=2):
    r = RS(seed)
    for i in range(n): a = r.rand() * 6.283; m.append(lathe([(r0 * 1.5, -.05), (r0 * 1.35, s * .2), (r0 * 1.12, s * .5), (r0 * 1.3, s * r.uniform(.6, .75))], 7, RBD, .8, 60).tf(None, (x, 0, z)))
def grove(name, spec, seed, nl, use, ls=1., col=.35, mat=None, extra=None):
    r = RS(seed); m = []; ms = {}
    for i, (x, z, H, r0, lean, yaw) in enumerate(spec): g, pf = culm(x, z, H, r0, lean, yaw, RB if i % 3 != 2 else (mat or RB), 7 if r0 > .05 else 5); m.append(g); leaves(pf, r, .36, .99, int(nl * 1.45) if r0 > .05 else max(4, nl - 1), ms, m, ls * (1 if r0 > .05 else .8), RL if i % 2 == 0 else RL2); sheath(x, z, r0, .5, seed + i, m, 1 if r0 > .06 else 0)
    m += extra(r) if extra else []; out(name, m, 512, col, q=78, col=col, tall=True, sway=.12, use=use, aodist=.6)
@env
def bamboo_a(): grove('bamboo_a', [(0, 0, 6.3, .085, .25, .4), (.42, .18, 5.5, .072, .5, 1.3), (-.38, .22, 5.9, .078, .45, -1.1), (.08, -.42, 5.0, .062, .5, 3.0), (-.22, -.24, 3.8, .045, .4, -2.4)], 1111, 7, '红竹丛·大(5竿)', 1.05, .55)
@env
def bamboo_b(): grove('bamboo_b', [(0, 0, 5.8, .074, .9, 1.2), (-.26, .16, 5.1, .064, .55, .6), (.20, -.22, 4.2, .048, .9, 1.9)], 1121, 7, '红竹丛·斜(3竿)', 1., .38, RBY)
@env
def bamboo_c(): grove('bamboo_c', [(0, 0, 7.2, .125, .25, 2.2)], 1131, 11, '老红竹·独竿粗壮', 1.25, .25)
@env
def bamboo_d():
    def ex(r):
        m = []
        for x, z, h, y in ((.45, .1, 1.25, 1.), (-.1, .46, .72, 2.)): g, pf = culm(x, z, h, .075, .06, y, RBD, 8, 3, 0, 1); m += [g, lathe([(.073, 0), (.055, .0), (.05, -.12), (0, -.12)], 8, RBD, .9).tf(None, pf(1.))] 
        k, pf = culm(0, 0, 3.4, .07, 0, 0, RBD, 7, 5, .2, 1); m.append(k.tf(rot('z', 58) @ rot('x', 12), (.42, 1.15, .1))); return m
    grove('bamboo_d', [(-.35, -.2, 5.2, .07, .5, -1.), (.0, -.42, 4.4, .055, .5, 2.6)], 1141, 7, '红竹丛·折断', 1., .55, None, ex)
@env
def bamboo_young():
    grove('bamboo_young', [(0, 0, 2.3, .028, .3, .3), (.16, .1, 1.8, .022, .4, 1.4), (-.15, .12, 2.0, .025, .4, -1.2), (.03, -.18, 1.5, .02, .35, 3.1)], 1151, 7, '矮红竹丛·前景可用', .72, 0)
@env
def bamboo_shoots():
    r = RS(1161); HU = MT.reg('husk', lambda c: (lambda n, st: dict(col=mix(np.array([.23, .085, .06]) * (.7 + .6 * st + .5 * n)[:, None], (.42, .26, .13), ss(.75, 1., st) * .6), rough=np.full(c.n, .7), h=st * .012 + n * .004))(fbm(c.P * V(1, .2, 1), 40, 3, 1162), (c.v * 7 + np.abs((c.u * 3) % 1 - .5) * 1.6) % 1)); m = []
    for x, z, h in ((0, 0, .95), (.30, .12, .60), (-.26, .20, .72), (.10, -.30, .42), (-.18, -.20, .30), (.42, -.18, .28)): p = r.uniform(-.06, .06, 2) * h; m.append(tube([(x, -.08, z), (x, h * .25, z), (x + p[0], h * .6, z + p[1]), (x + p[0] * 3, h, z + p[1] * 3)], [h * .13, h * .145, h * .09, .004], 8, HU, 1.2, sub=2))
    f = lambda P: ell(P, (0, -.03, 0), (.62, .10, .52)) + .05 * fbm(P, 5, 4, 1163); m.append(sc(f, (-.8, -.06, -.7), (.8, .16, .7), .045, 160, soil('soilr', (.15, .075, .06), .1, 1164), .8)); out('bamboo_shoots', m, 256, .4, use='红竹笋')
@env
def bamboo_fallen():
    r = RS(1171); m = []; mst = {}
    for i, (x, y, z, L, a, b) in enumerate(((-1.9, .10, .1, 4.0, 86, 4), (-1.7, .12, -.25, 3.6, 88, -9), (-1.8, .28, -.05, 3.9, 84, 13), (1.6, .16, .4, 3.2, 88, 196))): g, pf = culm(0, 0, L, .085 - .006 * i, 0, 0, RB if i < 2 else RBD, 7, 5, .1, 1); R = rot('y', b) @ rot('z', -a); m += [g.tf(R, (x, y, z))]; e = R @ pf(.8) + V(x, y, z); leaves(lambda t, e=e, R=R, pf=pf, x=x, y=y, z=z: R @ pf(t) + V(x, y, z), r, .7, .98, 3, mst, m, .7, RL2, False)
    out('bamboo_fallen', m, 512, 1.6, col=[1.9, .45], use='倒伏竹垛，长轴 X，可作矮挡')
@env
def bamboo_root():
    r = RS(1181); RT = bark('rootr', (.20, .085, .065), (.045, .02, .02), moss=.12, seed=1182, plate=1.6); rf = MATS['rootr']
    def g(c): o = rf(c); k = ss(.70, .88, fbm(c.P, 4.5, 4, 1183, ridge=True)) * ss(-.1, .3, fbm(c.P, 1.6, 3, 1184)); o['emi'] = np.array([.95, .06, .03]) * (k * .7)[:, None]; o['col'] = mix(o['col'], (.6, .03, .02), k * .7); return o
    RT = MT.reg('rootg', g); ps = []
    for i in range(9): a = i * .72 + r.uniform(-.2, .2); L = r.uniform(1.0, 1.75); h = r.uniform(.45, 1.05); b = a + r.uniform(-.8, .8); ps.append((np.array([V(np.sin(a) * .15, .15, np.cos(a) * .15), V(np.sin(a) * L * .35, h, np.cos(a) * L * .30), V(np.sin(b) * L * .75, h * .62, np.cos(b) * L * .55), V(np.sin(b) * L, -.12, np.cos(b) * L * .8)]), r.uniform(.10, .17)))
    def f(P):
        d = ell(P, (0, .0, 0), (.75, .55, .6))
        for q, w in ps: d = smin(d, path(P, catmull(q, np.linspace(0, 1, 7)), [w * 1.2, w * 1.1, w, w * .9, w * .8, w * .6, w * .35], .03), .07)
        return d + .025 * fbm(P, 7, 3, 1185) + .012 * np.sin((P[:, 0] + P[:, 2]) * 24 + 6 * fbm(P, 3, 2, 1186))
    m = [sc(f, (-1.95, -.12, -1.6), (1.95, 1.4, 1.6), .05, 2400, RT, .8)]
    for i in range(5): a = r.rand() * 6.28; g_, _ = culm(np.sin(a) * .35, np.cos(a) * .3, r.uniform(.8, 1.5), .06, .2, a, RBD if i % 2 else RB, 6, 3, 0, 1, .3); m.append(g_)
    out('bamboo_root', m, 512, 1.4, light=[0, .7, .6, '#ff2a1a', 7, 4], col=[1.4, 1.1], use='盘结竹根·血脉发光')
# ---------- 蛊 ----------
def _urnm(name, col, glow, seed):
    def f(c):
        n = fbm(c.P, 5, 4, seed); n2 = fbm(c.P, 34, 3, seed + 1); a = (c.u * 1.0 + .06 * np.sin(c.v * 26)) % 1; v = c.v; body = ss(.035, .02, np.abs((a * 3) % 1 / 3 - .1667 - .05 * np.sin(v * 13))) * ss(.24, .28, v) * ss(.80, .76, v); leg = (np.abs((v * 34) % 1 - .5) < .17) * (np.abs((a * 3) % 1 / 3 - .1667 - .05 * np.sin(v * 13)) < .075) * ss(.25, .3, v) * ss(.78, .74, v); q = np.maximum(body, leg * .8); bd = np.maximum(ss(.012, .006, np.abs(v - .84)), ss(.012, .006, np.abs(v - .20))); b = np.array(col) * (1 + .3 * n + .25 * n2)[:, None]; dr = ss(.0, .3, n + .8 * (v - .55)); b = mix(b, np.array(col) * .32, dr * .8); b = mix(b, (.46, .30, .17), np.maximum(q, bd) * .75); return dict(col=b, rough=.42 + .3 * n + .25 * (1 - dr), h=q * .012 + bd * .008 + n2 * .002)
    return MT.reg(name, f)
UR = _urnm('gurn', (.215, .13, .09), 0, 1201); UG = _urnm('gurng', (.10, .135, .10), 0, 1205); GOO = MT.reg('goo', lambda c: (lambda n, d: dict(col=mix(np.array([.05, .10, .03]) * (1 + .5 * n)[:, None], (.40, .60, .18), ss(.25, .05, d) * .7), rough=np.full(c.n, .32), h=-d * .003, emi=np.array([.40, .95, .16]) * (.10 + .42 * ss(.3, .05, d) + .35 * np.clip(n, 0, 1))[:, None]))(fbm(c.P, 9, 4, 1207), worley(c.P, 17, 1208)[0])); CLO = MT.cloth('gucl', (.17, .032, .028), weave=0, dirtk=.8, rough=.97)
def urn(c, s, mat, lid=True, tal=0, glow=False, R=None, nu=13):
    pr = [(.18, 0), (.27, .10), (.37, .34), (.36, .54), (.24, .72), (.19, .77), (.22, .84)]; m = [lathe([(a * s, b * s) for a, b in pr] + ([(.17 * s, .83 * s), (.16 * s, .74 * s)] if not lid else []), nu, mat, 1.1, 60)]
    if lid: m += [lathe([(.255 * s, .74 * s), (.25 * s, .80 * s), (.225 * s, .87 * s), (.12 * s, .92 * s), (0, .93 * s)], nu, CLO, 1.1, 70, lambda *a: 0) if False else lathe([(.27 * s, .73 * s), (.24 * s, .81 * s), (.225 * s, .87 * s), (.12 * s, .92 * s), (0, .93 * s)], nu, CLO, 1.1, 70), torus_mesh((0, .795 * s, 0), .235 * s, .014 * s, 10, 4, RP)]
    else: m.append(lathe([(.17 * s, .76 * s), (0, .77 * s)], 9, GOO if glow else BL, .8))
    if tal: m.append(strip((0, .80 * s, .25 * s), .40 * s, .14 * s, TL, tal, wind=.32, n=5))
    return grp(m, R, c)
@env
def bamboo_urn(): out('bamboo_urn', urn((0, 0, 0), 1.05, UR, True, 1, R=rot('y', 20)), 256, .4, q=84, col=.38, use='蛊瓮·封口(可破坏)')
@env
def bamboo_urn_open():
    m = urn((0, 0, 0), 1.15, UG, False, 0, True); m += [tube([(.18, .93, .02), (.30, .90, .06), (.36, .70, .08), (.38, .48, .09)], [.03, .045, .035, .015], 5, GOO, .9)]; out('bamboo_urn_open', m, 256, .42, light=[0, 1.1, 0, '#8dff4a', 9, 4], col=.4, use='蛊瓮·开口毒光')
@env
def bamboo_urns():
    m = urn((-.42, 0, -.12), 1.2, UR, True, 1, R=rot('y', -20)) + urn((.36, 0, -.30), .95, UG, True, 0) + urn((.12, 0, .38), .70, UR, False, 0, True) + urn((.72, .22, .30), .72, UG, False, 0, False, rot('x', 84) @ rot('z', -50)); q = []
    for i in range(4): a = i * 1.6; q.append(ell); m.append(tube([(.74 + .2 * np.sin(a), .03, .62 + .12 * i), (.8 + .3 * np.sin(a), .05, .75 + .1 * i), (.7 + .4 * np.sin(a), .02, .85 + .1 * i)], [.012, .02, .006], 4, BL, .8))
    out('bamboo_urns', m, 512, .8, light=[.12, .75, .38, '#8dff4a', 6, 3], col=[.9, .55], use='蛊瓮堆')
@env
def bamboo_cauldron():
    """蛊鼎：石灶 + 青铜大鼎 + 沸腾蛊液"""
    r = RS(1231); a = np.linspace(0, 6.283, 8, endpoint=False); fs = [rockf((np.sin(q) * .82, .10, np.cos(q) * .82), (.30, .24, .26), 1232 + i, 9) for i, q in enumerate(a)]; m = [sc(lambda P: np.minimum.reduce([q(P) for q in fs]), (-1.2, -.1, -1.2), (1.2, .42, 1.2), .045, 620, S3, .8)]
    m += [lathe([(0, .30), (.42, .34), (.72, .58), (.80, .86), (.74, 1.08), (.84, 1.16), (.82, 1.20), (.70, 1.13), (.68, 1.04)], 18, CL_, 1.1, 50), lathe([(.71, 1.05), (.35, 1.09), (0, 1.07)], 14, GOO, 1.)] + [torus_mesh((s * .84, 1.22, 0), .15, .035, 9, 5, CL_, 1., rot('x', 90)) for s in (-1, 1)] + [tube([(np.sin(q) * .5, .5, np.cos(q) * .5), (np.sin(q) * .66, .25, np.cos(q) * .66), (np.sin(q) * .62, -.05, np.cos(q) * .62)], [.10, .08, .10], 6, CL_, .9) for q in (.5, 2.6, 4.7)]
    m += [sc(skull((x, y, z), 1.05, rot('y', t)), (x - .17, y - .15, z - .17), (x + .17, y + .16, z + .17), .016, 220, BONE, 1.2) for x, y, z, t in ((.30, 1.13, .28, 30),)] + [lathe([(.05, 0), (.04, .03), (0, .045)], 6, GOO, 1).tf(None, (np.sin(i * 2.1) * .4, 1.06, np.cos(i * 2.1) * .38)) for i in range(5)] + [strip((np.sin(q) * .85, 1.12, np.cos(q) * .85), .45, .16, TL, i, V(np.cos(q), 0, -np.sin(q)), .02) for i, q in enumerate((.2, 1.3, -1.2))]
    out('bamboo_cauldron', m, 512, 1.05, light=[0, 1.5, 0, '#8dff4a', 16, 6], col=1.05, use='蛊鼎(幕二精英/事件点)')
@env
def bamboo_totem():
    """蛊寨图腾柱：蛾眼、獠牙、垂骨"""
    PT = wood('totem', (.21, .15, .11), paint=(.30, .045, .035), seed=1241, worn=.7, moss=.1); pf = MATS['totem']
    def g(c):
        o = pf(c); fr = (c.N[:, 2] > .15); e = np.zeros(c.n)
        for y, w in ((2.55, .16), (1.45, .14)):
            for s in (-1, 1): d = np.hypot((c.P[:, 0] - s * w) / 1., c.P[:, 1] - y); e = np.maximum(e, ss(.055, .045, d) * fr); o['col'] = mix(o['col'], (.50, .42, .28), ss(.10, .09, d) * fr * .8)
        o['col'] = mix(o['col'], (.7, 1, .4), e); o['emi'] = np.array([.5, 1., .2]) * (e * 1.1)[:, None]; return o
    PG = MT.reg('totemg', g)
    def f(P):
        Q = np.abs(P * V(1, 0, 0)) + P * V(0, 1, 1); d = cap(P, (0, -.2, 0), (0, 3.15, 0), .25, .20)
        for y, s in ((2.45, 1.05), (1.35, 1.)): d = smin(d, box(Q, (.0, y, .10), (.27 * s, .36 * s, .20), .06), .04); d = smin(d, path(Q, [(0, y + .02, .34), (.12, y + .28, .33), (.34 * s, y + .30, .20)], [.05, .055, .03], .02), .03); d = smax(d, -ell(Q, (.15, y + .10, .36), (.085, .075, .10)), .02); d = smin(d, ell(Q, (.15, y + .10, .30), (.055, .055, .05)), .01); d = smin(d, cap(Q, (0, y + .08, .32), (0, y - .06, .40), .045, .06), .03); d = smax(d, -box(Q, (0, y - .22, .36), (.20, .055, .10), .02), .02)
        d = smin(d, path(Q, [(.18, 2.95, 0), (.42, 3.15, 0), (.50, 3.50, .03), (.38, 3.72, .06)], [.09, .075, .055, .015], .03), .05); return d + .010 * fbm(P * V(1, .3, 1), 12, 3, 1242)
    m = [sc(f, (-.65, -.2, -.42), (.65, 3.8, .55), .034, 2300, PG, 1.)] + [tube([(s * x, y - .19, .30), (s * x * 1.05, y - .27, .40), (s * x, y - .36 * k, .43)], [.022, .02, .004], 5, BONE, 1.) for y in (2.45, 1.35) for s in (-1, 1) for x, k in ((.06, .9), (.15, 1.05))]
    fs = [rockf((np.sin(a) * .38, .0, np.cos(a) * .36), (.20, .16, .18), 1244 + i, 9) for i, a in enumerate((0, 1.2, 2.5, 3.8, 5.1))]; m.append(sc(lambda P: np.minimum.reduce([q(P) for q in fs]), (-.7, -.08, -.7), (.7, .22, .7), .04, 260, S3)); m += [sc(skull((s * .44, 2.02, .22), .9, rot('y', s * 20)), (s * .44 - .16, 1.86, .05), (s * .44 + .16, 2.2, .4), .017, 170, BONE, 1.1) for s in (-1, 1)] + [tube([(s * .30, 2.55, .05), (s * .42, 2.4, .1), (s * .44, 2.14, .2)], .012, 4, RP, .6) for s in (-1, 1)] + [strip((s * .40, 3.1, .08), .8, .13, CR, 1 + s, wind=.05) for s in (-1, 1)]
    out('bamboo_totem', m, 1024, .5, q=78, light=[0, 2.4, .7, '#8dff4a', 7, 4], col=.42, tall=True, use='蛊寨图腾柱')
@env
def bamboo_skullpole():
    m = [culm(0, 0, 2.9, .05, .12, .8, RB, 7, 5, .1, 1)[0], culm(.12, .06, 2.0, .04, .25, 1.9, RBD, 6, 4, .1, 1)[0], pole((-.45, 2.28, .03), (.62, 2.40, .06), .028, .022, BB, 6)]
    for x, y, z, s, t in ((.12, 2.98, .06, 1.25, 10), (.26, 2.08, .10, .95, -20), (-.36, 1.96, .06, .9, 35)): m.append(sc(skull((x, y, z), s, rot('y', t)), (x - .2, y - .2, z - .2), (x + .2, y + .2, z + .22), .019, 200, BONE, 1.1))
    m += [tube([(-.36, 2.28, .04), (-.36, 2.10, .05)], .01, 4, RP)] + [strip((x, 2.3 + .1 * x, .07), l, .10, CR, i, wind=.06) for i, (x, l) in enumerate(((-.12, .8), (.48, .95), (.56, .6)))] + [tube([(.0, 2.3, .06), (.02, 2.05, .07), (-.01, 1.75, .07)], [.016, .03, .012], 5, BONE)]; out('bamboo_skullpole', m, 256, .22, col=.18, use='骷髅竿·路标')
@env
def bamboo_bones():
    r = RS(1261); m = []; f = lambda P: ell(P, (0, -.10, 0), (1.05, .42, .85)) + .10 * fbm(P, 4, 4, 1262) + .035 * fbm(P, 16, 3, 1263, ridge=True); m.append(sc(f, (-1.3, -.06, -1.1), (1.3, .5, 1.1), .05, 420, MT.reg('bonebed', lambda c: (lambda n, w: dict(col=mix(np.array([.36, .32, .25]) * (.55 + .8 * w + .3 * n)[:, None], (.07, .045, .035), ss(.0, .25, .16 - w + n * .1)), rough=np.full(c.n, .85), h=w * .02))(fbm(c.P, 8, 3, 1264), worley(c.P * V(1, 1, .4), 12, 1265)[1] - worley(c.P * V(1, 1, .4), 12, 1265)[0])), .8))
    for i, (x, y, z, s) in enumerate(((-.3, .42, .3, 1.15), (.35, .40, .15, 1.1), (.02, .52, -.15, 1.2), (.62, .20, .55, 1.05), (-.75, .16, .35, 1.05))): m.append(sc(skull((x, y, z), s, rot('y', r.uniform(-60, 60)) @ rot('z', r.uniform(-30, 30))), (x - .19, y - .19, z - .2), (x + .19, y + .19, z + .2), .02, 170, BONE, 1.1))
    for i in range(13): a = r.uniform(0, 6.28); x, z = r.uniform(-.85, .85), r.uniform(-.6, .75); y = .34 - .28 * (x * x + z * z) + .06; d = V(np.sin(a), r.uniform(-.2, .5), np.cos(a)) * r.uniform(.18, .32); m.append(tube([V(x, y, z) - d, V(x, y, z) - d * .75, V(x, y, z), V(x, y, z) + d * .75, V(x, y, z) + d], [.045, .025, .02, .025, .042], 5, BONE, .8))
    for i in range(5): p = V(-.55 + .11 * i, .22, -.35 + .05 * i); m.append(tube([p, p + V(-.05, .34, .10), p + V(.05, .44, .34), p + V(.12, .22, .50)], [.024, .022, .018, .008], 4, BONE, .8))
    out('bamboo_bones', m, 512, .95, col=.85, use='骨堆')
SILK = MT.reg('silk', lambda c: (lambda n, f1, f2: dict(col=mix(np.array([.47, .45, .40]) * (.70 + .32 * np.maximum(f1, f2) + .25 * n)[:, None], (.17, .11, .09), ss(.05, .5, n - .1) * .7), rough=np.full(c.n, .7), h=np.maximum(f1, f2) * .005))(fbm(c.P, 3, 4, 1271), ss(.55, .85, fbm(c.P * V(1, 4, 1), 7, 3, 1272, ridge=True)), ss(.6, .9, fbm(c.P * V(3, .8, 3), 6, 3, 1273, ridge=True))))
def webcard(name, seed, spokes=13, rings=9, cut=0.):
    r = RS(seed); an = np.sort((np.arange(spokes) + r.uniform(-.25, .25, spokes)) / spokes * 2 * np.pi)
    def f(c):
        x, y = c.u - .5, c.v - .52; R = np.hypot(x, y) * 2; a = np.arctan2(y, x) % (2 * np.pi); d = np.min(np.abs((a[:, None] - an + np.pi) % (2 * np.pi) - np.pi), 1); sp = d * R < .012 + .012 * R; k = np.searchsorted(an, a) % spokes; a0 = an[k - 1]; w = (an[k] - a0) % (2 * np.pi); t = ((a - a0) % (2 * np.pi)) / np.maximum(w, 1e-3); q = R * (1 + .22 * np.sin(np.pi * t)) * (1 + .0 * a); g = q ** .85 * rings + .16 * np.sin(k * 3.7); rg = (np.abs(g - np.round(g)) < .085) & (R > .06); hole = fbm(np.stack([x, y, x * 0], 1), 3.2, 3, seed) > .22 - cut; A_ = (sp | (rg & ~hole) | (R < .07)) & (R < .99); n = fbm(c.P, 9, 3, seed + 1); return dict(col=np.array([.56, .55, .50]) * (1 + .35 * n)[:, None], rough=np.full(c.n, .6), h=c.u * 0, a=A_.astype(float))
    return MT.reg(name, f)
WEB = webcard('web', 1281); WEB2 = webcard('web2', 1285, 11, 7, .12)
def cocoon(c, L, w, tris, seed, face=False, R=None):
    c = np.asarray(c, float); R = np.eye(3) if R is None else R
    def f(P):
        Q = (P - c) @ R; d = smin(ell(Q, (0, -L * .05, 0), (w, L * .5, w * .88)), ell(Q, (0, L * .30, .02), (w * .62, L * .24, w * .60)), .08); d = d - .006 * np.sin(Q[:, 1] * 30 + 5 * np.sin(np.arctan2(Q[:, 0], Q[:, 2]) * 2 + seed)) + .02 * fbm(Q, 5, 3, seed)
        if face: hx_ = np.stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]], 1); d = smin(d, ell(Q, (0, L * .27, w * .50), (.085, .12, .10)), .03); d = smax(d, -ell(hx_, (.035, L * .29, w * .50 + .095), (.022, .018, .03)), .01); d = smax(d, -ell(Q, (0, L * .27 - .065, w * .50 + .085), (.022, .035, .03)), .01); d = smin(d, path(hx_, [(w * .7, -L * .02, w * .5), (.05, .06, w * .95)], [.05, .04], .02), .03)
        return d
    e = abs(R) @ V(w, L * .56, w) + .06; return sc(f, c - e, c + e, .032, tris, SILK, 1.)
@env
def bamboo_web():
    """两竿竹间的大蛛网(挡路装饰，正反可见)"""
    m = [culm(-1.35, 0, 4.4, .07, .5, 1.45, RB, 7, 6, .5, 1)[0], culm(1.40, .05, 4.1, .065, .4, -1.5, RB, 7, 6, .5, 1)[0]]; m += [dbl(quad((0, 1.95, .02), (1.42, 0, 0), (0, 1.45, .12), WEB, 1.6), V(0, .3, 1)), dbl(quad((.75, .75, .25), (.72, 0, -.15), (.10, .70, 0), WEB2, 1.4), V(0, .4, 1))]; m += [tube([a, (V(*a) + V(*b)) / 2 - V(0, .07, 0), b], [.02, .010, .016], 4, SILK, .6) for a, b in (((-1.25, 3.3, 0), (.1, 2.9, .05)), ((1.25, 3.2, 0), (.4, 2.5, .05)), ((-1.32, .5, 0), (-.5, 1.1, 0)), ((1.4, .3, 0), (.8, 1.0, .1)), ((-1.2, 2.0, 0), (1.3, 2.2, 0)))]; m.append(cocoon((-.55, 1.35, .10), .62, .16, 200, 1287)); m += [sc(lambda P: ell(P, (.35, 2.35, .08), (.11, .16, .10)), (.2, 2.1, -.1), (.5, 2.6, .25), .03, 90, SILK)]
    out('bamboo_web', m, 512, 1.4, col=[1.45, .15], tall=True, use='竹间蛛网，沿 X 张开')
@env
def bamboo_cocoon():
    """弯竹吊人茧"""
    P = np.array([(-.55, -.1, 0), (-.50, 1.6, 0), (-.25, 2.75, 0), (.22, 3.10, 0), (.62, 2.85, 0)]); g = tube(P, [.075, .068, .055, .04, .022], 7, RB, .8, sub=2); g.x.update(gl=g.v * 4.6, ga=np.sin(g.u * 6.28) * .07, gb=np.cos(g.u * 6.28) * .07, id=g.u * 0); m = [g, tube([(.42, 3.02, 0), (.45, 2.7, .0), (.45, 2.35, 0)], [.03, .028, .07], 5, SILK), cocoon((.45, 1.55, 0), 1.7, .34, 900, 1291, True)]; m += [tube([(.45, 1.9, 0), (0, 2.3, .1), (-.42, 2.2, 0)], [.03, .012, .02], 4, SILK), tube([(.40, .85, .0), (.2, .4, .1), (.3, 0, .2)], [.05, .02, .03], 4, SILK), dbl(quad((.0, 2.45, .02), (.42, 0, 0), (0, .45, 0), WEB2, 1.2), V(0, .3, 1))]; ms = {}; leaves(lambda a: catmull(P, [a])[0], RS(3), .7, 1., 3, ms, m, .6, RL2, False)
    out('bamboo_cocoon', m, 512, .5, col=.4, tall=True, sway=.05, use='吊茧·内有人形')
@env
def bamboo_cocoons():
    m = [cocoon((-.45, .30, .0), 1.55, .33, 650, 1295, True, rot('y', 25) @ rot('x', -82)), cocoon((.42, .52, -.25), 1.15, .30, 420, 1297, False, rot('z', -14)), cocoon((.52, .16, .50), .62, .20, 160, 1299, False, rot('z', 80))]; f = lambda P: ell(P, (0, -.02, 0), (1.15, .08, .95)) + .05 * fbm(P, 5, 4, 1300); m += [sc(f, (-1.35, -.05, -1.15), (1.35, .13, 1.15), .05, 200, SILK, .7), dbl(quad((.05, .62, -.45), (.8, 0, .1), (0, .6, -.12), WEB2, 1.2), V(0, .5, 1))]; out('bamboo_cocoons', m, 512, 1., col=[1.0, .7], use='地茧堆')
# ---------- 吊脚楼 ----------
THB = thatchm('thatchd', (.215, .165, .12), seed=1311, moss=.22); GWIN = lattice('win_gu', .8, 6, 5, kind=2, col=(.36, .46, .24), emi=(.55, 1., .28)); WK2 = MT.reg('wickd', lambda c: (lambda o, n: {**o, 'col': mix(o['col'] * .62, (.05, .035, .03), ss(.0, .5, n) * .75)})(MATS['wick'](c), fbm(c.P, 2, 4, 1312))); WDD = wood('wdd', (.185, .125, .09), moss=.12, seed=1313)
def horns(w, y, z, mat=None, n=5): return [pole((x + s * .12, y - .34, z + s * .30), (x - s * .10, y + .42, z - s * .34), .035, .022, mat or RB, 5, 0, .7, 2) for x in np.linspace(-w, w, n) for s in (-1, 1)]
@env
def bamboo_house():
    """血竹吊脚楼：正面 +Z，楼梯在前，檐下悬骨铃与毒灯"""
    r = RS(1321); W, D, F = 2.7, 1.9, 1.75; Dp = D + 1.15; m = []
    for x in (-W, -.9, .9, W):
        for z in (-D, .1, Dp - .1): m.append(culm(x, z, F + (.0 if z < 2.5 else 0), .105, .0, 0, RBD if (x + z) % 2 > 1 else RB, 7, 2, 0, None, -.25)[0])
    m += [pole((-W, .25, Dp - .1), (-.9, F - .1, Dp - .1), .045, .045, RBD, 5, 0, .7, 2), pole((W, .25, Dp - .1), (.9, F - .1, Dp - .1), .045, .045, RBD, 5, 0, .7, 2), pole((W, .2, -D), (W, F - .1, .1), .045, .045, RBD, 5, 0, .7, 2), pole((-W, .2, .1), (-W, F - .1, -D), .045, .045, RBD, 5, 0, .7, 2)]
    m += [bx((0, F, (Dp - D) / 2), (W + .28, .07, (Dp + D) / 2 + .1), WDD, ax=0, faces='xXYzZ', dens=.8)] + [pole((-W - .4, F - .10, z), (W + .4, F - .10, z), .06, .06, RB, 6, 0, .7, 2) for z in (-D, .1, Dp)]
    y0, y1 = F + .07, F + 2.35; xs = [-W + .1, -.75, .75, W - .1]; zf = D - .35; m += facade(xs, ['plank', 'door', 'plank'], zf, y0, y1, WK2, WDD, .07, WDD); m += [quad((s * 1.65, y0 + 1.25, zf + .06), (.42, 0, 0), (0, .38, 0), GWIN, 1.2) for s in (-1, 1)] + [beam((s * 1.65, y0 + 1.25 + k * .42, zf + .08), (.50, .035, .04), WDD, dens=.6) for s in (-1, 1) for k in (-1, 1)]
    dc = (zf - D) / 2; hd = (zf + D) / 2; m += [k for s in (-1, 1) for k in endwall(hd, y0, y1, W - .1, s, WK2, y1 + 1.35, dc, True, WDD)] + [quad((0, (y0 + y1) / 2, -D), (-W + .1, 0, 0), (0, (y1 - y0) / 2, 0), WK2, .5, 5, 3)]
    zc = .45; m += gable(W * 2 + 1.7, D + 1.05 + zc * .4, y1 + 1.95, 2.25, 0, zc * .55, .42, THB, WDD, .16, .75, 15, 7, orn=False, rh=.20, rmat=THB, disc=False) + horns(W * .92, y1 + 2.05, zc * .55)
    m += [culm(x, Dp - .12, y1 - .05 - .0, .07, 0, 0, RB, 6, 2, 0, None, F)[0] for x in (-W, -.9, .9, W)] + [pole((-W - .2, y1 - .1, Dp - .12), (W + .2, y1 - .1, Dp - .12), .055, .055, RB, 6, 0, .7, 2)]
    for a, b in ((-W, -.9), (.9, W)): m += [pole((a, F + h, Dp - .1), (b, F + h, Dp - .1), .035, .035, RBD, 5, 0, .7, 2) for h in (.45, .85)] + [pole((lerp(a, b, t), F, Dp - .1), (lerp(a, b, t), F + .85, Dp - .1), .022, .022, RBD, 4, 0, .6, 2) for t in (.25, .5, .75)]
    for s in (-1, 1): m += [pole((s * W, F + h, zf), (s * W, F + h, Dp - .1), .035, .035, RBD, 5, 0, .7, 2) for h in (.45, .85)] + [pole((s * .62, -.05, Dp + 1.55), (s * .55, F + .05, Dp + .05), .055, .055, RB, 5, 0, .7, 2)]
    m += [bx((0, F * (i + .6) / 7, Dp + 1.45 * (1 - (i + .6) / 7) + .05), (.60, .03, .13), WDD, ax=0, faces='xXYzZ') for i in range(7)]
    m += lampion((-1.8, y1 - .75, Dp - .05), 1.35, lit_paper('gulan', (.42, .62, .28), (.50, 1., .25), 1.1)) + lampion((1.8, y1 - .75, Dp - .05), 1.35, M_('gulan')) + [tube([(s * 1.8, y1 - .1, Dp - .05), (s * 1.8, y1 - .38, Dp - .05)], .012, 4, RP) for s in (-1, 1)]
    m += urn((-1.7, 0, .8), 1.1, UR, nu=9) + urn((-1.0, 0, .2), .9, UG, nu=9) + urn((2.2, F + .07, Dp - .55), .75, UR, nu=9) + [sc(skull((0, y1 + .10, Dp + .12), 1.7), (-.3, y1 - .2, Dp - .2), (.3, y1 + .42, Dp + .45), .03, 200, BONE, 1.)] + [strip((x, y1 - .15, Dp - .04), l, .16, CR, i, wind=.08) for i, (x, l) in enumerate(((-.8, .7), (.85, .8), (2.5, .9)))]
    out('bamboo_house', m, 1024, 3.1, light=[[-1.8, y1 - .7, Dp + .3, '#8dff4a', 11, 5], [1.8, y1 - .7, Dp + .3, '#8dff4a', 11, 5]], col=[2.9, 2.6], tall=True, aodist=.9, use='吊脚楼·整屋，楼面高 1.75，前梯至 z=4.6')
@env
def bamboo_hut():
    """塌半边的小吊楼/祭棚：可从前方看入"""
    F = .95; m = [culm(x, z, h, .09, l, a, RB if x < 0 else RBD, 7, 3, .0, None, -.2)[0] for x, z, h, l, a in ((-1.7, -1.3, 3.1, .05, 0), (-1.7, 1.3, 2.9, .05, 0), (1.7, -1.3, 2.9, .10, 1.5), (1.7, 1.3, 1.5, .25, 1.2), (0, -1.3, 3.1, .02, 0), (0, 1.3, F, 0, 0))]
    m += [bx((-.1 + .12 * (i % 3), F + .012 * (i % 2), -1.3 + 2.6 * (i + .5) / 9), (1.85 - .12 * (i % 4), .035, .135), WDD, rot('y', (-1) ** i * .8), ax=0, faces='xXYzZ') for i in range(9) if i != 6] + [pole((-1.95, F - .1, z), (1.95, F - .1, z), .055, .055, RB, 6, 0, .7, 2) for z in (-1.3, 1.3)]
    Q = np.array([[(-2.4 + 4.6 * u + .15 * v, 3.35 - 1.25 * v * (1 - .25 * v) - (1.1 * max(0, u - .45) ** 1.3) * (1 + .5 * v) + .06 * np.sin(u * 9 + v * 4), -.05 + 2.15 * v) for u in np.linspace(0, 1, 17)] for v in np.linspace(0, 1, 10)]); g = list(flat_([shell(Q, .13, THB, WDD, False, .8, .3, False, 60)])); hole = lambda P: np.hypot((P[:, 0] + .55) / .85, (P[:, 2] - 1.15) / .55)
    for k in g[:2]: c = k.P[k.F].mean(1); q = hole(c) > .8 + .3 * np.sin(np.arctan2(c[:, 2] - 1.15, c[:, 0] + .55) * 6); k.F = k.F[q]; k.crease = k.crease[q]
    m += g + [pole((-1.4 + .42 * i, 2.95, .35), (-1.45 + .42 * i, 2.15, 1.95), .035, .03, WDD, 5, 0, .7, 2) for i in range(5)]; Q2 = np.array([[(-2.4 + 4.7 * u, 3.35 - 1.15 * v * (1 - .25 * v) - .25 * u, -.05 - 1.85 * v) for u in np.linspace(0, 1, 9)] for v in np.linspace(0, 1, 5)]); m.append(shell(Q2, .13, THB, WDD, False, .7, .3, True, 60)); m += horns(1.9, 3.32, -.05, n=3) + [quad((-.85, F + .85, -1.25), (.85, 0, 0), (0, .85, 0), WK2, .8, 3, 3), quad((-1.68, F + .8, -.4), (0, 0, -.85), (0, .8, 0), WK2, .8, 3, 3), quad((-1.72, F + .8, -.4), (0, 0, .85), (0, .8, 0), WK2, .8, 3, 3)]
    m += urn((-1.0, F + .05, -.7), .95, UR, True, 1, nu=10) + urn((-.15, F + .05, -.8), .8, UG, False, 0, True, nu=10) + urn((-1.15, F + .05, .15), .65, UG, True, nu=9) + [bx((0, F * (i + .5) / 4, 1.4 + .5 * (1 - (i + .5) / 4)), (.45, .03, .11), WDD, ax=0, faces='xXYzZ') for i in range(4)] + [strip((x, 2.15, 1.75), l, .15, CR, i, wind=.1) for i, (x, l) in enumerate(((-1.6, .8), (-.7, .6)))]
    out('bamboo_hut', m, 1024, 1.9, q=78, light=[-.15, F + 1.2, -.3, '#8dff4a', 10, 5], col=[1.9, 1.5], tall=True, aodist=.7, use='破败吊楼')
@env
def bamboo_bridge():
    """竹栈桥 4m 模块：沿 X，桥面宽 2.4 高 .35；护栏只在远侧(-Z)，近侧矮桩"""
    r = RS(1341); m = [pole((-2.0, .24, z), (2.0, .24, z), .07, .07, RB, 6, 0, .7, 2) for z in (-1.0, 0, 1.0)]; n = 17; mst = []
    for i in range(n):
        x = -2 + 4 * (i + .5) / n
        if i < 4: q = pole((0, .34, -1.22), (0, .34, 1.22), .125, .118, RBD if i % 2 else RB, 6, .004, .9, 2); mst.append((q, q.copy())); q.tf(None, (x, 0, 0))
        else: q = inst(mst[i % 4][1], rot('y', r.uniform(-2.5, 2.5)), (x, r.uniform(-.015, .015), r.uniform(-.07, .07))); q.share = mst[i % 4][0]
        m.append(q)
    for x in (-1.65, 0, 1.65): m += [culm(x, -1.12, 1.35, .055, 0, 0, RB, 6, 2, 0, 1, -.9)[0], culm(x, 1.12, .62, .055, 0, 0, RB, 6, 2, 0, 1, -.9)[0]]
    m += [tube([(-1.65, 1.2, -1.12), (-.8, 1.02, -1.12), (0, 1.2, -1.12), (.8, 1.02, -1.12), (1.65, 1.2, -1.12)], .024, 4, RP, .7, sub=2)] + [strip((x, 1.12, -1.08), l, .11, CR, i, wind=.05) for i, (x, l) in enumerate(((-.9, .4), (.7, .5)))]
    out('bamboo_bridge', m, 512, 2., col=[2., 1.2], walk=.42, use='竹栈桥模块 4m，沿 X；y 平移贴水面')
@env
def bamboo_cage():
    m = [torus_mesh((0, y, 0), R, .03, 10, 4, RB) for y, R in ((.12, .46), (.75, .48), (1.35, .40))]; m += [pole((np.sin(a) * .46, .1, np.cos(a) * .46), (np.sin(a) * .40, 1.36, np.cos(a) * .40), .022, .022, RBD, 4, 0, .6, 2) for a in np.arange(12) / 12 * 6.283] + [pole((np.sin(a) * .40, 1.36, np.cos(a) * .40), (0, 1.75, 0), .02, .02, RBD, 4, 0, .6, 2) for a in np.arange(6) / 6 * 6.283] + [lathe([(0, .08), (.46, .08), (.46, .13), (0, .13)], 10, WDD, .8)]
    f = skull((.05, .82, .12), 1.1, rot('y', 20) @ rot('x', 18)); m += [sc(f, (-.16, .6, -.1), (.26, 1.05, .36), .018, 260, BONE, 1.2), tube([(0, .16, -.12), (-.02, .4, -.14), (.02, .64, -.04), (.04, .72, .04)], [.05, .035, .035, .03], 6, BONE)] + [tube([(0, .62 - .09 * i, -.08), (s * .17, .60 - .09 * i, 0), (s * .10, .53 - .09 * i, .13)], [.018, .016, .008], 4, BONE, .8) for i in range(4) for s in (-1, 1)] + [tube([(s * .08, .18, -.08), (s * .24, .42, .16), (s * .16, .15, .30)], [.035, .025, .03], 5, BONE, .8) for s in (-1, 1)] + [strip((0, 1.7, .1), .5, .12, TL, 1, wind=.4)]
    out('bamboo_cage', m, 256, .5, col=.48, use='囚笼·枯骨')
@env
def bamboo_bloom():
    """开花的血竹：剧情件 bamboo_bloom，白花发微光"""
    r = RS(1361); S = []
    for i in range(26): t = .08 + .88 * i / 26; x = .375 + .05 * np.sin(t * 6); s = (-1) ** i; S += [[x, t, x + s * r.uniform(.06, .22) * (1.1 - t), min(.98, t + r.uniform(.05, .14)), .024, 1, r.uniform(.8, 1.1), r.rand()]]
    S.append([.375, 0, .38, .95, .010, 0, .5, 1.6]); fc = MT.reg('bloomc', lambda c, d=strokes(S, .75): (lambda q: dict(col=mix(np.array([.78, .70, .60]) * (.55 + .5 * q[1])[:, None], (.72, .30, .24), np.clip(q[2] - .5, 0, 1)), rough=np.full(c.n, .8), h=c.u * 0, a=q[0], emi=np.array([1., .82, .62]) * (.28 * q[1])[:, None]))(d(c.u, c.v, c))); m = []; ms = {}
    for i, (x, z, H, r0, l, y) in enumerate(((0, 0, 4.9, .10, .3, 1.0), (.34, .2, 4.0, .07, .45, 1.9), (-.3, .16, 3.6, .062, .5, -1.0))): g, pf = culm(x, z, H, r0, l, y, RBY, 7); m.append(g); leaves(pf, r, .38, .98, 9, ms, m, 1.05, fc); leaves(pf, r, .5, .9, 3, ms, m, .8, RL2, False)
    f = lambda P: ell(P, (0, -.03, 0), (.95, .13, .8)) + .05 * fbm(P, 5, 4, 1363); m.append(sc(f, (-1.15, -.06, -1.), (1.15, .2, 1.), .05, 200, soil('soilb', (.17, .10, .08), .2, 1364), .8)); m += [dbl(card((r.uniform(-.9, .9), .12, r.uniform(-.7, .8)), (1, 0, 0), (0, .15, 1), .26, .34, fc, 2, 0, ms[fc]), V(0, 1, 0)) for i in range(7)]
    out('bamboo_bloom', m, 512, .5, light=[.2, 3.2, .5, '#ffdcb0', 12, 6], col=.45, tall=True, sway=.1, use='血竹开花(剧情物)')
@env
def bamboo_fern():
    r = RS(1371); S = [[.35, 0, .35, .98, .010, 0, .5, .4]]
    for i in range(17): t = .10 + .85 * i / 17; l = .30 * np.sin(np.pi * (.15 + .8 * t)) + .03; S += [[.35, t, .35 + s * l, min(.99, t + l * .55), .021, 1, .6 + .4 * (i % 2), .25 * r.rand()] for s in (-1, 1)]
    cards('fernr', strokes(S, .7), (.10, .15, .085), (.28, .06, .05), None, 1372); F_ = M_('fernr'); m = []; ms = None
    for i in range(11): a = i * 2.4; d = V(np.sin(a), 0, np.cos(a)); h = r.uniform(.65, 1.05); q = dbl(card(d * .05, V(d[2], 0, -d[0]), d * .75 + V(0, .85, 0), h * .5, h, F_, 4, .28, ms), unit(V(0, 1, 0) + d * .5)); ms = ms or q; m.append(q)
    out('bamboo_fern', m, 256, .5, sway=.15, use='毒蕨·散布')
if __name__ == '__main__': run(E_)
