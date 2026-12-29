"""崩坏天宫 / 司命殿：浮空平台、玉栏、天门、星盘、命簿架、王座、金裂地砖、巨链。 run.sh env_heaven.py [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_lib import *
from env_town import BB, chain
from env_dungeon import CL_, BONE, skull, IR
from env_snow import coldrum, palcol, spikes
E_ = {}
def env(f): E_[f.__name__] = f; return f
JCOL = (.50, .54, .54); GEM = np.array([1., .62, .20])
def crackf(P, seed, f0=.55, w=.018):
    """金色裂隙：低频折线网，稀疏"""
    q = P + .16 * np.stack([fbm(P, 2.2, 3, seed + k) for k in (1, 2, 3)], 1); d1, d2, i = worley(q, f0, seed); e = d2 - d1; m = ss(-.25, .15, fbm(P, .45, 3, seed + 5)); return ss(w * 2.2, w * .6, e) * m, ss(.16, .0, e) * m
def jade(name, col=JCOL, crack=0., seed=1901, carve=None, gold=None, f0=.55, y0=None):
    stone(name + '0', col, dark=(.20, .23, .25), moss=0, seed=seed, lichen=0, crack=.55, carve=carve); b0 = MATS[name + '0']
    def f(c):
        o = dict(b0(c)); n = fbm(c.P * V(1, .6, 1), 1.6, 5, seed + 3); v = ss(.80, .93, fbm(c.P + n[:, None] * .3, 1.3, 4, seed + 4, ridge=True)); o['col'] = mix(o['col'] * (1 + .15 * n)[:, None], (.30, .40, .40), v * .35); o['rough'] = np.clip(np.broadcast_to(o['rough'], c.n) - .42 + .2 * np.clip(n, 0, 1), .22, 1); o['metal'] = np.zeros(c.n)
        if gold is not None: g = np.clip(gold(c), 0, 1) * ss(.42, .12, fbm(c.P, 4, 4, seed + 8)); o['col'] = mix(o['col'], (.60, .42, .15), g); o['metal'] = g * .85; o['rough'] = lerp(o['rough'], .36, g); o['h'] = o['h'] + g * .006
        if crack: k, hl = crackf(c.P, seed + 9, f0); o['emi'] = GEM * np.clip(k * 1.1 * crack + hl ** 2 * .16 * crack, 0, 1)[:, None]; o['col'] = mix(o['col'], (.95, .62, .25), k); o['h'] = o['h'] - k * .02; o['metal'] = o['metal'] * (1 - k)
        return o
    return MT.reg(name, f)
J1 = jade('jd1'); J2 = jade('jd2', (.40, .45, .47), seed=1907); JB = jade('jdb', (.44, .485, .49), seed=1909, carve=joints(1.0, .42, .012, 1.)); GDH = MT.reg('goldh2', lambda c: (lambda n, n2: (lambda w: dict(col=mix(np.array([.60, .42, .15]) * (1 + .22 * n2 + .2 * n)[:, None], (.17, .13, .09), w), rough=.34 + .4 * w, metal=.9 * (1 - .7 * w), h=n2 * .002))(np.clip(ss(.16, .46, n + n2 * .3) + np.maximum(c.cav, 0) * .8, 0, 1)))(fbm(c.P, 3, 4, 1911), fbm(c.P, 24, 3, 1912))); LQ = wood('lacq', (.13, .10, .10), paint=(.055, .070, .125), seed=1913, worn=.7, rough=.6); LR = wood('lacr', (.17, .11, .09), paint=(.24, .045, .04), seed=1914, worn=.7, rough=.6); TIH = rtiles('tihv', gold=(.52, .36, .12), seed=1915, loss=.05)
def tilef(c):
    """天宫地砖：1m 方砖、回纹金线、云心"""
    x, z = c.P[:, 0], c.P[:, 2]; i, j = np.floor(x), np.floor(z); fx, fz = x - i - .5, z - j - .5; e = np.maximum(np.abs(fx), np.abs(fz)); r = np.hypot(fx, fz); h = (np.sin(i * 12.9 + j * 78.2) * 43758.5) % 1; return e, r, np.arctan2(fx, fz), h
def floorm(name, crack, seed, ring=None):
    def gold(c): e, r, a, h = tilef(c); u = np.abs(c.N[:, 1]) > .7; return (np.maximum(ss(.012, .006, np.abs(e - .43)), (h > .55) * ss(.014, .007, np.abs(r - .20 - .05 * np.cos(a * 6)))) + (0 if ring is None else ring(c))) * u
    jade(name + 'j', (.36, .40, .425), crack, seed, None, gold, .42); b = MATS[name + 'j']
    def f(c): o = dict(b(c)); e, r, a, h = tilef(c); u = np.abs(c.N[:, 1]) > .7; q = ss(.478, .490, e) * u; o['col'] = mix(o['col'] * np.where(u, .78 + .44 * h, 1.)[:, None], (.05, .06, .075), q * .85); o['h'] = o['h'] - q * .02 + np.where(u, h * .006, 0); return o
    return MT.reg(name, f)
FM = floorm('hfl', .0, 1921); FMC = floorm('hflc', 1., 1923); stone('rkh0', (.215, .225, .25), dark=(.06, .07, .09), moss=0, seed=1925, lichen=.05, scale=.6)
def rkh(c): o = dict(MATS['rkh0'](c)); k, hl = crackf(c.P, 1927, .38, .022); d = ss(-.2, -1.2, c.P[:, 1]); o['emi'] = GEM * np.clip(k * .9 + hl ** 2 * .12, 0, 1)[:, None] * d[:, None]; o['col'] = mix(o['col'], (.9, .55, .2), k * d); return o
RKH = MT.reg('rkhg', rkh); CP, CPN = palcol('hcol', 1929, (.42, .455, .46))
def under(hx, hz, dep, seed, tris, y0=-.55, rnd=False):
    """浮岛底岩：倒锥石笋"""
    rs = RS(seed); T_ = [(rs.uniform(-.6, .6) * hx, rs.uniform(-.6, .6) * hz, rs.uniform(.45, 1.) * dep, rs.uniform(.25, .45) * min(hx, hz)) for _ in range(7)]
    def f(P):
        y = np.clip((y0 - P[:, 1]) / dep, 0, 1); k = (1 - y ** .75 * .92); d = (np.hypot(P[:, 0] / hx, P[:, 2] / hz) - k) * min(hx, hz) if rnd else np.maximum(np.abs(P[:, 0]) - hx * k, np.abs(P[:, 2]) - hz * k); d = np.maximum(d, P[:, 1] - y0)
        for x, z, L, w in T_: t = np.clip((y0 - P[:, 1]) / L, 0, 1.2); d = smin(d, np.maximum(np.hypot(P[:, 0] - x, P[:, 2] - z) - w * (1.05 - t), P[:, 1] - y0), .12)
        return d * .7 - .10 * fbm(P, .9, 4, seed) - .05 * fbm(P, 2.6, 3, seed + 1, ridge=True)
    return sc(f, (-hx - .3, y0 - dep - .4, -hz - .3), (hx + .3, y0 + .05, hz + .3), max(.10, dep / 34), tris, RKH, .5)
def deck(hx, hz, mat, seed, brk=None):
    """台面 y=0 + 两层玉边"""
    X = np.linspace(-hx, hx, max(3, int(hx * 2) + 1)); Z = np.linspace(-hz, hz, max(3, int(hz * 2) + 1)); m = [grid(np.array([[(x, 0, z) for x in X] for z in Z]), mat, 1., False, True)]; m += ledge(hx + .06, hz + .06, -.26, .015, J2, seed=seed, top=False, dens=.8) + ledge(hx - .10, hz - .10, -.60, -.24, JB, seed=seed + 1, top=False, dens=.8); return m
@env
def heaven_plat8(): out('heaven_plat8', deck(4, 4, FM, 1931) + [under(3.9, 3.9, 4.2, 1932, 1500)], 1024, 5.6, q=78, use='浮空平台 8x8m，台面 y=0，四边可拼', walk=0., aodist=.8, ground=20.)
@env
def heaven_plat8c(): out('heaven_plat8c', deck(4, 4, FMC, 1935) + [under(3.9, 3.9, 4.6, 1936, 1500)], 1024, 5.6, q=78, use='浮空平台 8x8m·金裂', walk=0., aodist=.8, ground=20.)
@env
def heaven_plat4(): out('heaven_plat4', deck(2, 2, FMC, 1938) + [under(1.9, 1.9, 2.6, 1939, 700)], 512, 2.8, q=82, use='浮空平台 4x4m(可作塌陷 falling_terrace)', walk=0., ground=20.)
@env
def heaven_bridge():
    """连桥 4m：沿 X，宽 3，微拱近乎平，栏在远侧"""
    m = [grid(np.array([[(x, 0, z) for x in np.linspace(-2, 2, 5)] for z in np.linspace(-1.4, 1.4, 4)]), FM, 1., False, True)] + ledge(2.0, 1.5, -.30, .06, J2, seed=1941, top=False) + [quad((0, .06, s * 1.44), (2.0, 0, 0), (0, 0, -.06), J2, .8, 5, 2) for s in (-1, 1)]; A = np.linspace(0, np.pi, 9); m += [grid(np.array([[(-1.95 * np.cos(a), -1.05 + .72 * np.sin(a) if i == 0 else -.28, z) for a in A] for i in (0, 1)]), JB, .7, False, s < 0) for s, z in ((1, 1.38), (-1, -1.38))] + [grid(np.array([[(-1.95 * np.cos(a), -1.05 + .72 * np.sin(a), z) for a in A] for z in (-1.38, 1.38)]), JB, .5)]; m += jrail(-2, 2, -1.38, last=False); out('heaven_bridge', m, 512, 2.4, q=80, use='连桥 4m，沿 X，净宽 2.6', walk=0., ground=20.)
def jpost(x, z, h=.95): return [bx((x, h * .5, z), (.10, h * .5, .10), J1, faces='xXzZ', dens=1.), lathe([(.08, 0), (.135, .03), (.115, .08), (.13, .16), (.07, .26), (0, .30)], 8, GDH, 1.).tf(None, (x, h, z))]
def jpanel(x, z, w, h=.95):
    f = lambda c: dict(MATS['jpn'](c)); return [bx((x, h * .82, z), (w, .055, .065), J1, faces='yYzZ', dens=1.), bx((x, h * .06, z), (w, .06, .08), J1, faces='YzZ', dens=.8), quad((x, h * .43, z + .025), (w, 0, 0), (0, h * .33, 0), JPN, 1.2), quad((x, h * .43, z - .025), (-w, 0, 0), (0, h * .33, 0), JPN, 1.2)]
JPN = jade('jpn', (.46, .50, .50), seed=1943, gold=lambda c: MT.motif(CLOUD, c.u * 2, c.v * 1.0) * .8 + (np.minimum(np.minimum(c.u, 1 - c.u) * 3, np.minimum(c.v, 1 - c.v)) < .05))
def jrail(x0, x1, z, last=True, brk=()):
    n = max(1, int(round((x1 - x0) / 1.333))); m = []; A = jpost(x0, z); B = jpanel(x0 + (x1 - x0) / n / 2, z, (x1 - x0) / n / 2 - .10); d = (x1 - x0) / n
    for i in range(n + (1 if last else 0)): m += A if i == 0 else ([] if ('p', i) in brk else turn(A, None, (d * i, 0, 0)))
    for i in range(n): m += B if i == 0 else ([] if ('b', i) in brk else turn(B, None, (d * i, 0, 0)))
    return m
@env
def heaven_rail(): out('heaven_rail', jrail(-2, 2, 0, False), 512, 2.0, q=82, col=[2.0, .12], use='玉栏 4m(右端缺柱便于续接)')
@env
def heaven_rail_broken():
    m = jrail(-2, 2, 0, False, {('b', 1), ('b', 2)}); r = RS(1945); m += [grp(jpanel(0, 0, .42), rot('y', 24) @ rot('x', 78), (.15, .06, .55)), rubble(r, 8, (-.4, -.3), (1.6, .8), (.07, .16), J2, 260, 1946)]; m += [bx((.62, .22, 0), (.10, .24, .10), J1, rot('z', -8))]; out('heaven_rail_broken', m, 512, 2., q=82, col=[2.0, .15], use='玉栏·断')
@env
def heaven_post(): out('heaven_post', jpost(0, 0), 128, .2, q=86, col=.15, use='玉栏端柱')
@env
def heaven_gate():
    """天门：四柱三间，净宽 4.4；金瓦残缺，门楣悬裂光"""
    r = RS(1951); m = []; P1 = coldrum(5.2, .36, 1952, False, False, 14, CPN, .75); P1 = grp(P1, None, (-2.6, 2.75, 0)) + [lathe([(.66, -.05), (.66, .14), (.50, .22), (.56, .40), (.42, .52), (.36, .55)], 14, J1, .9).tf(None, (-2.6, 0, 0)), lathe([(.37, 4.9), (.46, 5.0), (.46, 5.12), (.37, 5.2)], 14, GDH, .9).tf(None, (-2.6, 0, 0))]; m += P1 + turn(P1, None, (5.2, 0, 0)); S = grp(coldrum(3.6, .28, 1953, False, False, 12, CPN, .7), None, (-4.6, 1.9, 0)) + [lathe([(.52, -.05), (.52, .14), (.40, .20), (.42, .34), (.28, .42)], 12, J1, .9).tf(None, (-4.6, 0, 0))]; m += S + grp(coldrum(2.2, .28, 1954, False, True, 12, CPN, .7), None, (4.6, 1.2, 0)) + turn(S[-1:], None, (9.2, 0, 0))
    m += [beam((0, 4.55, 0), (2.9, .22, .16), LQ, dens=.7), beam((0, 5.35, 0), (3.1, .20, .20), LQ, dens=.7), beam((-3.6, 3.45, 0), (1.35, .17, .14), LQ, dens=.7)] + [quad((x, 4.95, s * .10), (s * .62, 0, 0), (0, .20, 0), JPN, 1.) for x in (-1.85, 1.85) for s in (-1, 1)] + [quad((0, 4.98, .30), (1.05, 0, 0), (0, .44, .05), plaque('pq_tianmen', '天門', base=(.05, .07, .14), ink=(.82, .60, .24), worn=.3, metal=.8), 1.3), bx((0, 4.98, .22), (1.12, .50, .04), GDH, rot('x', 6), .6)]
    bk = [bx((-2.9, 5.65, 0), (.10, .08, .45), LR, dens=.6), bx((-2.9, 5.80, 0), (.34, .07, .10), GDH, dens=.6), bx((-2.9, 5.92, 0), (.10, .06, .62), LQ, dens=.6)]; m += bk + [k for i in range(1, 7) for k in turn(bk, None, (.97 * i, 0, 0))]
    G = gable(7.4, 1.45, 7.05, .95, up=.62, mat=TIH, dens=.62, nu=17, nv=5, step=.6, rh=.30, rmat=GDH); hole = lambda P: np.hypot((P[:, 0] - 2.4) / .9, (P[:, 2] - .75) / .5)
    for k in G[:2]: c = k.P[k.F].mean(1); q = hole(c) > .8 + .25 * np.sin(np.arctan2(c[:, 2] - .75, c[:, 0] - 2.4) * 5); k.F = k.F[q]; k.crease = k.crease[q]
    m += G + gable(2.7, 1.1, 4.75, .65, x0=-3.75, up=.40, mat=TIH, dens=.62, nu=9, nv=4, step=.6, rh=.22, rmat=GDH, orn=False) + ledge(.95, .8, -.1, .12, JB, -2.6, 0, seed=1955) + ledge(.95, .8, -.1, .12, JB, 2.6, 0, seed=1956); m.append(rubble(r, 9, (3.7, -.8), (5.4, 1.3), (.14, .34), J2, 340, 1957)); spikes_ = None
    out('heaven_gate', m, 1024, 4.9, q=78, light=[0, 4.2, 1.2, '#ffc060', 16, 7], colliders=[[-2.6, 0, .7], [2.6, 0, .7], [-4.6, 0, .55], [4.6, 0, .7]], tall=True, aodist=.9, use='天门，中门净宽 4.0')
def cyl(prof, mat, dens, n=40): return lathe(prof, n, mat, dens, 40)
@env
def heaven_stardisk():
    """星盘(Boss 场中央)：R4.2 高 .3 可走上；二十八宿刻度、星图金线缓光"""
    def f(c):
        x, z = c.P[:, 0], c.P[:, 2]; R = np.hypot(x, z); a = np.arctan2(x, z); n = fbm(c.P, 2, 5, 1961); n2 = fbm(c.P, 18, 3, 1962); b = np.array([.075, .10, .165]) * (1 + .5 * n + .3 * n2)[:, None]; ln = np.zeros(c.n)
        for q, w in ((3.95, .035), (3.30, .02), (3.22, .012), (2.45, .02), (1.30, .02), (1.22, .012), (.55, .02)): ln = np.maximum(ln, ss(w, w * .5, np.abs(R - q)))
        t28 = np.abs((a / (2 * np.pi) * 28) % 1 - .5) * 2 * np.pi / 28 * R; ln = np.maximum(ln, ss(.014, .007, np.abs(np.pi / 28 * R - t28)) * (R > 3.30) * (R < 3.95)); ln = np.maximum(ln, ss(.012, .006, np.abs((a / (2 * np.pi) * 112 + .5) % 1 - .5) * 2 * np.pi / 112 * R) * (R > 2.45) * (R < 2.56)); gl = glyphs(a / (2 * np.pi) * 28, (3.86 - R) / .5, 1963) * (R > 3.36) * (R < 3.86)
        th = np.arctan2(x - .25, z); r2 = np.hypot(x - .4, z + .1); ln = np.maximum(ln, ss(.018, .009, np.abs(r2 - 1.75)) * (R < 2.45)); rs = RS(1964); st = np.zeros(c.n); cl = np.zeros(c.n)
        for k in range(9):
            p = [np.array([rs.uniform(-1, 1), rs.uniform(-1, 1)]) * .35 + V(np.sin(k * .72), np.cos(k * .72)) * rs.uniform(1.2, 2.0)]
            for j in range(rs.randint(3, 6)): p.append(p[-1] + rs.uniform(-.42, .42, 2))
            for j, q in enumerate(p):
                if np.hypot(*q) > 2.35: continue
                d = np.hypot(x - q[0], z - q[1]); w = rs.uniform(.03, .06); st = np.maximum(st, np.maximum(ss(w, w * .5, d), ss(.0, 1., w * .55 / np.maximum(d, .01) - .35) * .6))
                if j: q0 = p[j - 1]; e = q - q0; L = e @ e + 1e-6; t = np.clip(((x - q0[0]) * e[0] + (z - q0[1]) * e[1]) / L, 0, 1); cl = np.maximum(cl, ss(.011, .005, np.hypot(x - q0[0] - t * e[0], z - q0[1] - t * e[1])) * .7)
        sw = np.cos(a * 2 - np.log(np.maximum(R, .05)) * 3.2); neb = np.clip(sw * .5 + .5, 0, 1) * ss(2.4, .4, R) * (.5 + n); b = b + (np.array([.05, .09, .19]) * np.clip(neb, 0, 1)[:, None]); g = np.clip(np.maximum(ln, gl * .85), 0, 1) * ss(.55, .25, n + n2 * .2); b = mix(b, (.60, .43, .16), g); k, hl = crackf(c.P, 1965, .36, .020); e_ = np.clip(st + cl, 0, 1); b = mix(b, (.8, .9, 1.), e_); b = mix(b, (.95, .62, .25), k); return dict(col=b, rough=np.clip(.34 + .2 * n2 + .1 * n, .2, .8), metal=g * .85 * (1 - e_) * (1 - k), h=-g * .004 - k * .015, emi=np.clip(np.array([.45, .72, 1.]) * (e_ * .95 + neb * .10)[:, None] + GEM * (k * 1. + hl ** 2 * .15 + g * .14)[:, None], 0, 1))
    SM = MT.reg('stard', f); X = np.linspace(-1, 1, 11); Q = np.array([[(x * np.sqrt(1 - z * z / 2) * 4.05, .30, z * np.sqrt(1 - x * x / 2) * 4.05) for x in X] for z in X]); m = [grid(Q, SM, 1.3, False, True)]; S_ = 40; a = np.linspace(0, 2 * np.pi, S_ + 1)
    for p0, p1, mt in (((4.05, .30), (4.10, .315), GDH), ((4.10, .315), (4.22, .29), GDH), ((4.22, .29), (4.25, .14), J1), ((4.25, .14), (4.62, .13), J2), ((4.62, .13), (4.66, -.1), J1)): m += [grid(np.array([[(q[0] * np.sin(b), q[1], q[0] * np.cos(b)) for b in a[i * 10:i * 10 + 11]] for q in (p0, p1)]), mt, .7, False, True) for i in range(4)]
    out('heaven_stardisk', m, 1024, 4.7, q=82, light=[0, 1.6, 0, '#9cc4ff', 18, 8], walk=.30, use='星盘·Boss 场中央，可走上')
@env
def heaven_armillary():
    """浑天仪"""
    m = ledge(.95, .95, -.05, .28, J1, seed=1971) + ledge(.70, .70, .28, .52, J2, seed=1972); c = V(0, 1.95, 0); m += [torus_mesh(c, R, w, 30, 5, GDH, .8, T) for R, w, T in ((1.18, .045, rot('x', 90)), (1.10, .04, rot('z', 90) @ rot('y', 30)), (1.02, .035, np.eye(3)), (.90, .03, rot('x', 34)), (.80, .03, rot('x', 62) @ rot('y', 40)))]; m += [pole(c + rot('x', 34) @ V(0, -1.2, 0), c + rot('x', 34) @ V(0, 1.2, 0), .03, .03, GDH, 5, 0, .8, 2), lathe([(np.sin(a) * .30, -np.cos(a) * .30) for a in np.linspace(0, np.pi, 8)], 14, MT.reg('starorb', lambda c: (lambda n: dict(col=np.array([.35, .55, .85]) * (1 + .5 * n)[:, None], rough=np.full(c.n, .3), emi=np.array([.5, .75, 1.]) * np.clip(.55 + .6 * n, .15, 1)[:, None]))(fbm(c.P, 6, 4, 1973))), 1.2, 180).tf(None, c)]
    for i in range(4): a = i * np.pi / 2 + np.pi / 4; s, k = np.sin(a), np.cos(a); m.append(tube([(s * .85, .50, k * .85), (s * .98, .75, k * .98), (s * .72, 1.05, k * .72), (s * .95, 1.35, k * .95), (s * .80, 1.62, k * .80), (s * .98, 1.72, k * .98)], [.11, .10, .08, .07, .08, .03], 7, GDH, .9, sub=2))
    m += [bx((0, 1.0, 0), (.09, .5, .09), GDH)]; out('heaven_armillary', m, 512, 1.15, q=84, light=[0, 2.0, 0, '#8fc0ff', 14, 6], col=1.0, tall=True, use='浑天仪')
def book(c, s, mat, yaw=0): return bx(c, s, mat, rot('y', yaw), 1., 'xXYzZ')
@env
def heaven_bookrack():
    """命簿架：高 3.2 宽 2.8，密排命簿与垂签，部分发光"""
    r = RS(1981); W, H, D = 1.4, 3.2, .34; m = [bx((s * W, H / 2, 0), (.06, H / 2, D), LQ, ax=1, dens=.8) for s in (-1, 1)] + [bx((0, y, 0), (W, .035, D), LQ, ax=0, faces='yYZz', dens=.8) for y in (.18, .78, 1.38, 1.98, 2.58, 3.14)] + [quad((0, H / 2, -D + .02), (W, 0, 0), (0, H / 2, 0), LQ, .4), quad((0, H / 2, -D), (-W, 0, 0), (0, H / 2, 0), LQ, .4), bx((0, H + .06, 0), (W + .16, .06, D + .08), GDH, dens=.7)]
    def bk(c): u = c.u * 17; i = np.floor(u); f = u - i; h = (np.sin(i * 12.9 + np.floor(c.P[:, 1] / .6) * 37.7) * 43758.5) % 1; h2 = (np.sin(i * 45.1 + np.floor(c.P[:, 1] / .6) * 11.3) * 9631.5) % 1; top = c.v < .10 + .22 * h2; n = fbm(c.P, 14, 3, 1982); cs = np.stack([lerp(.30, .07, h), lerp(.055, .10, h), lerp(.045, .20, h)], 1); cs = np.where((h2 > .72)[:, None], np.array([.40, .33, .20]), cs) * (1 + .35 * n)[:, None]; lb = (np.abs(f - .5) < .22) * (c.v > .42) * (c.v < .80); cs = mix(cs, (.52, .46, .33), lb * .9); cs = mix(cs, (.08, .05, .04), lb * glyphs(f * 1.6, (c.v - .42) / .127, 1983) * .8); g = ((h * 7.7) % 1 > .86); cs = mix(cs, (.02, .02, .03), np.maximum(top, ss(.42, .49, np.abs(f - .5)))); e = np.array([1., .70, .28]) * (g * ~top * (.35 + .5 * lb))[:, None]; return dict(col=np.clip(cs, 0, 1), rough=np.full(c.n, .8), h=-(top * 1.) * .03 - ss(.40, .5, np.abs(f - .5)) * .02, emi=e)
    BK = MT.reg('books', bk); m += [quad((0, y + .30, D - .10 - .02 * (k % 2)), (W - .06, 0, 0), (0, .265, 0), BK, 1.3) for k, y in enumerate((.18, .78, 1.38, 1.98, 2.58))]
    m += [strip((x, y, D + .03), l, .10, TL, i, wind=.04, n=4) for i, (x, y, l) in enumerate(((-.9, 2.56, .45), (-.2, 1.96, .5), (.55, 2.56, .35), (1.0, 1.36, .4), (.2, 1.36, .3)))] + [book((x, .05 + .07 * k, .62 + .1 * k), (.16, .035, .22), (LR, LQ)[k % 2], a) for x, k, a in ((-.7, 0, 20), (-.68, 1, 45), (.6, 0, -15))] + [bx((-1.52, 1.5, .1), (.03, 1.6, .03), LR, rot('x', -14), ax=1), bx((-1.95, 1.5, .1), (.03, 1.6, .03), LR, rot('x', -14), ax=1)] + [bx((-1.73, .35 + .4 * i, .1 - (.35 + .4 * i - 1.5) * .25), (.20, .02, .03), LR, ax=0) for i in range(7)]
    out('heaven_bookrack', m, 1024, 1.7, q=80, light=[.2, 1.6, 1., '#ffc878', 7, 4], col=[1.75, .45], tall=True, use='命簿架')
@env
def heaven_desk():
    """司命案：摊开的命簿(life_book)悬字生光"""
    m = [bx((0, .84, 0), (1.25, .05, .48), LQ, ax=0), bx((0, .74, 0), (1.15, .05, .42), GDH, faces='xXzZ')]; L1 = [bx((-1.05, .36, 0), (.07, .36, .40), LQ, ax=1), bx((-1.05, .06, 0), (.10, .06, .50), GDH)]; m += L1 + turn(L1, None, (2.1, 0, 0)) + [quad((0, .42, -.30), (1., 0, 0), (0, .30, 0), LQ, .8), quad((0, .42, .30), (1., 0, 0), (0, .30, 0), JPN, .8)]
    PG = MT.reg('page', lambda c: (lambda q, n: dict(col=mix(np.array([.66, .58, .42]) * (1 + .15 * n)[:, None], (.85, .55, .2), q), rough=np.full(c.n, .85), emi=GEM * (q * .9 + .12)[:, None]))(glyphs((c.u * 2 % 1) * 5.4 - .2, c.v * 7.6 - .3, 1991) * (np.abs((c.u * 2) % 1 - .5) < .42) * (np.abs(c.v - .5) < .43), fbm(c.P, 12, 3, 1992))); x = np.linspace(-1, 1, 9); m += [grid(np.array([[(k * .46, .915 + .085 * np.abs(np.sin(np.clip(abs(k), 0, 1) * np.pi)) ** .8 + .02 * (1 - abs(k)) - .0, z) for k in x] for z in (-.30, .30)]), PG, 2., False, True), bx((0, .90, 0), (.49, .012, .33), LR), bx((0, .905, .305), (.46, .03, .004), M_('page'), faces='Z')]
    m += [pole((.78, .90, .1), (.92, 1.28, .02), .012, .010, LR, 5), lathe([(.07, .89), (.085, .93), (.08, .99), (.055, .98), (0, .95)], 9, GDH, 1.).tf(None, (.80, 0, .10)), bx((.78, .905, -.22), (.14, .018, .09), J2)] + [book((-.84 + .02 * k, .92 + .07 * k, .02 - .02 * k), (.17, .034, .22), (LR, LQ, LR)[k], 8 * k - 6) for k in range(3)] + [strip((-1.0, .85, .49), .42, .15, TL, 0, wind=.03, n=4)]
    out('heaven_desk', m, 512, 1.25, q=85, light=[0, 1.4, .1, '#ffc060', 14, 5], col=[1.3, .52], use='司命案与命簿(life_book)')
@env
def heaven_throne():
    """帝座：三级台、九龙屏、裂痕贯穿"""
    TH = jade('jth', (.42, .46, .47), 1., 2001, gold=lambda c: MT.motif(CLOUD, c.uv[:, 0] * 1.6, c.uv[:, 1] * 1.6) * .75, f0=.75); m = []
    for i, (w, d, y) in enumerate(((2.6, 2.0, .24), (2.15, 1.6, .48), (1.7, 1.2, .72))): m += ledge(w, d, y - .26 if i else -.1, y, JB if i < 2 else J1, 0, -.25 * i, seed=2002 + i, dens=.8)
    z = -.75; m += [bx((0, 1.05, z), (.92, .34, .60), TH, dens=.9), bx((0, 1.42, z + .04), (.80, .05, .54), MT.cloth('cush', (.30, .05, .05), weave=0, dirtk=.6))] + [bx((s * .98, 1.45, z), (.13, .62, .62), TH, dens=.9) for s in (-1, 1)] + [lathe([(0, -.70), (.13, -.68), (.17, -.55), (.12, -.4), (.12, .4), (.17, .55), (.13, .68), (0, .70)], 9, GDH, .9).tf(rot('x', 90), (s * .98, 2.12, z)) for s in (-1, 1)]
    def bkf(P):
        d = box(P, (0, 2.3, z - .62), (1.15, 1.55, .13), .06); d = smin(d, ell(P, (0, 3.75, z - .62), (.80, .62, .15)), .1); Q = mirX(P); d = smin(d, path(Q, catmull(np.array([(.35, 4.30, z - .5), (.95, 4.05, z - .48), (1.30, 3.45, z - .5), (1.10, 2.85, z - .45), (1.42, 2.25, z - .5), (1.25, 1.55, z - .48)]), np.linspace(0, 1, 14)), np.interp(np.linspace(0, 1, 14), (0, .2, 1), (.10, .17, .11)), .02), .05); d = smin(d, path(Q, [(.35, 4.30, z - .5), (.18, 4.38, z - .30), (.10, 4.25, z - .20)], [.15, .13, .08], .02), .05); d = smin(d, path(Q, [(.32, 4.42, z - .55), (.45, 4.66, z - .65)], [.05, .015], .01), .03); d = smin(d, sphere(P, V(0, 3.75, z - .46), .26), .02); return d + .012 * fbm(P, 8, 3, 2005)
    TB_ = jade('jtb', (.44, .47, .47), 1., 2007, f0=.75, gold=lambda c: np.clip(ss(1.02, 1.12, np.abs(c.P[:, 0])) + ss(3.3, 3.5, c.P[:, 1]) + MT.motif(CLOUD, c.P[:, 0] * 1.5 + .5, c.P[:, 1] * 1.5) * .6, 0, 1)); m.append(sc(bkf, (-1.65, .6, z - 1.), (1.65, 4.85, z - .05), .05, 2000, TB_, .85)); m += [strip((s * .62, 1.40, z + .59), .62, .30, MT.cloth('cush2', (.32, .055, .05), weave=0, dirtk=.6), s, wind=.05, n=5) for s in (-1, 1)] + [grp([bx((0, 0, 0), (.028, .72, .010), GDH), bx((0, .74, 0), (.14, .03, .03), GDH), pole((0, .74, 0), (0, 1.02, 0), .022, .022, LR, 5)], rot('z', 9) @ rot('x', 6), (.35, 1.95, z + .05))]
    out('heaven_throne', m, 1024, 2.7, q=80, light=[0, 2.6, .5, '#ffc060', 18, 7], col=[1.9, 1.5], tall=True, aodist=.8, use='帝座(Boss 殿尽头，正面 +Z)')
@env
def heaven_floor_crack():
    """金色裂痕地砖 4x4 贴地片，y=.015"""
    m = [grid(np.array([[(x, .015, z) for x in np.linspace(-2, 2, 5)] for z in np.linspace(-2, 2, 5)]), floorm('hflk', 1.15, 2011), 1., False, True)]; r = RS(2012)
    for i in range(6): a, b = r.uniform(-1.7, 1.7, 2); m.append(bx((a, .05, b), (r.uniform(.10, .26), .035, r.uniform(.10, .22)), J2, rot('y', r.uniform(0, 90)) @ rot('x', r.uniform(-12, 12)), 1., 'xXYzZ'))
    out('heaven_floor_crack', m, 512, 2.8, q=86, light=[0, .5, 0, '#ffb850', 7, 4], use='金裂地砖 4x4(覆盖件，可走)', walk=0.)
@env
def heaven_chain():
    """锁天巨链：自高空斜垂入地，带镇钉"""
    m = [chain([(-1.6, 7.5, -1.4), (-.7, 4.2, -.6), (0, .7, 0)], .42, IR, None, .6)]; m += [tube([(0, -.2, 0), (0, .55, 0), (0, .8, 0)], [.24, .20, .26], 8, IR, .9), lathe([(.0, .78), (.34, .80), (.36, .95), (.22, 1.05), (0, 1.08)], 8, IR, .9), rubble(RS(2021), 8, (-.75, -.75), (.75, .75), (.14, .30), J2, 380, 2022)] + [strip((np.sin(a) * .3, .85, np.cos(a) * .3), .5, .15, TL, i, V(np.cos(a), 0, -np.sin(a)), .03) for i, a in enumerate((.3, -.9))]; out('heaven_chain', m, 512, .8, q=82, col=.55, tall=True, use='锁天巨链，高 7.5')
@env
def heaven_pillar():
    m = grp(coldrum(5.4, .44, 2031, False, False, 16, CPN, .8), None, (0, 3.2, 0)) + ledge(.78, .78, -.05, .22, J1, seed=2032) + [lathe([(.74, .20), (.74, .30), (.60, .38), (.66, .52), (.50, .60), (.45, .62)], 16, J1, .9), lathe([(.45, 5.75), (.56, 5.85), (.56, 6.0), (.45, 6.05), (0, 6.06)], 16, GDH, .9)]; out('heaven_pillar', m, 1024, .8, q=78, col=.75, tall=True, use='盘龙玉柱，高 6')
@env
def heaven_pillar_broken():
    m = grp(coldrum(1.9, .44, 2035, False, True, 16, CPN, .85), None, (0, 1.45, 0)) + ledge(.78, .78, -.05, .22, J1, seed=2036) + [lathe([(.74, .20), (.74, .30), (.60, .38), (.66, .52), (.50, .60), (.45, .62)], 16, J1, .9), rubble(RS(2037), 7, (-.6, .8), (1.2, 1.4), (.12, .28), J2, 300, 2038)] + grp(coldrum(1.0, .44, 2039, True, True, 16, CPN, .85), rot('y', 35) @ rot('z', 86), (1.5, .40, .35)); out('heaven_pillar_broken', m, 512, 1.5, q=82, col=.85, use='断玉柱')
@env
def heaven_lamp():
    """宫灯(palace_lamp)：鹤足铜架六角琉璃灯"""
    GL = MT.reg('glaze', lambda c: (lambda e, n, g: dict(col=mix(mix(np.array([.78, .60, .36]) * (1 + .15 * n)[:, None], (.35, .10, .05), g), (.16, .11, .06), e), rough=np.full(c.n, .4), emi=np.array([1., .66, .30]) * ((1 - e) * (1 - .7 * g) * (.95 - .5 * np.abs(c.v - .5) * 2))[:, None]))(ss(.42, .46, np.maximum(np.abs((c.u * 6) % 1 - .5), np.abs(c.v - .5))) * 1., fbm(c.P, 10, 3, 2041), MT.motif(CLOUD, c.u * 6, c.v * 1.1) * .8)); m = ledge(.30, .30, -.05, .14, J1, seed=2042) + [lathe([(.20, .14), (.10, .22), (.05, .36), (.045, .9), (.08, .96), (.045, 1.02), (.04, 1.55), (.12, 1.62), (.26, 1.68)], 10, GDH, 1.), lathe([(.24, 1.68), (.28, 2.12)], 6, GL, 1.6, 30), lathe([(.42, 2.10), (.34, 2.20), (.16, 2.32), (.07, 2.36), (.08, 2.44), (0, 2.52)], 6, GDH, 1., 30)] + [tube([(np.sin(a) * .38, 2.14, np.cos(a) * .38), (np.sin(a) * .47, 2.16, np.cos(a) * .47), (np.sin(a) * .50, 2.26, np.cos(a) * .50)], [.025, .02, .008], 4, GDH) for a in np.arange(6) / 6 * 6.283] + [tube([(np.sin(a) * .47, 2.14, np.cos(a) * .47), (np.sin(a) * .47, 1.86, np.cos(a) * .47)], [.010, .022], 4, CR, .7) for a in np.arange(6) / 6 * 6.283]; out('heaven_lamp', m, 256, .35, q=85, light=[0, 1.95, 0, '#ffc070', 16, 6.5], col=.32, use='宫灯(palace_lamp)')
@env
def heaven_censer():
    m = ledge(.62, .62, -.05, .20, J1, seed=2051) + [lathe([(0, .52), (.34, .56), (.52, .76), (.54, .98), (.44, 1.10), (.50, 1.16), (.48, 1.20), (.36, 1.18)], 16, GDH, 1.), lathe([(.40, 1.18), (.38, 1.34), (.22, 1.52), (.08, 1.58), (.11, 1.68), (0, 1.78)], 14, MT.metal('cenlid', (.36, .27, .12), wear=(.75, .57, .28), art=CLOUD, arts=.10, artd=.012, rough=.4), 1.)] + [tube([(np.sin(a) * .36, .72, np.cos(a) * .36), (np.sin(a) * .52, .52, np.cos(a) * .52), (np.sin(a) * .44, .32, np.cos(a) * .44), (np.sin(a) * .52, .18, np.cos(a) * .52)], [.10, .10, .06, .08], 7, GDH) for a in (0, 2.094, 4.189)] + [torus_mesh((s * .60, 1.12, 0), .14, .03, 9, 5, GDH, 1., rot('x', 90)) for s in (-1, 1)]; out('heaven_censer', m, 512, .65, q=84, light=[0, 1.5, .4, '#ffb060', 6, 3.5], col=.62, use='香炉(censer)')
@env
def heaven_debris(): out('heaven_debris', [grid(np.array([[(x * .95, .0 + .02 * np.sin(x * 7 + z * 5), z * .8) for x in np.linspace(-1, 1, 4)] for z in np.linspace(-1, 1, 4)]), FMC, 1., False, True), sc(lambda P: np.maximum(np.minimum(box(P, (0, -.10, 0), (.98, .11, .83), .02), rockf((0, -.35, 0), (1.05, 1.1, .85), 2061, 13)(P)), P[:, 1] + .005), (-1.2, -1.6, -1.), (1.2, .03, 1.), .05, 480, RKH, .8)], 512, 1.2, use='悬浮碎台(背景/平台碎块)', ground=20.)
@env
def heaven_debris_b(): out('heaven_debris_b', [sc(rockf((0, 0, 0), (.8, 1.15, .7), 2065, 14, .08), (-1., -1.4, -.95), (1., 1.4, .95), .05, 420, RKH, .8)] + grp(coldrum(.9, .3, 2066, True, True, 12, CPN, .8), rot('z', 60), (.75, .55, .3)), 512, 1.1, use='悬浮碎岩(背景)', ground=20.)
@env
def heaven_page():
    """散落命页 life_page：悬空书页环"""
    r = RS(2071); m = []; P0 = None; PG = M_('page') if 'page' in MATS else MT.reg('page', lambda c: (lambda q: dict(col=mix(np.array([.66, .58, .42]) * np.ones((c.n, 1)), (.85, .55, .2), q), rough=np.full(c.n, .85), emi=GEM * (q * .9 + .15)[:, None]))(glyphs(c.u * 4.4, c.v * 6.2, 1991) * (np.abs(c.u - .5) < .40) * (np.abs(c.v - .5) < .42)))
    for i in range(9):
        a = i * .75; R = .50 + .15 * r.rand(); base = dbl(grid(np.array([[(x * .13, z * .18, .05 * x * x + .03 * z) for x in (-1, 0, 1)] for z in (1, .3, -.3, -1)]), PG, 2.)); 
        if P0 is None: P0 = base
        else: base.share = P0
        m.append(base.tf(rot('y', np.degrees(a) + r.uniform(-30, 30)) @ rot('x', r.uniform(-50, 30)), (np.sin(a) * R, .45 + .16 * i, np.cos(a) * R)))
    out('heaven_page', m, 128, .7, q=88, light=[0, 1.1, 0, '#ffc060', 9, 4], use='悬空命页(life_page)')
@env
def heaven_steps():
    """玉阶：宽 4，5 级升 .75，沿 -Z 向上"""
    m = [];
    for i in range(5): m += ledge(2.0, .20 + .16, -.1, .15 * (i + 1), J1 if i % 2 else J2, 0, .64 - .32 * i, seed=2081 + i, dens=.8)
    m += [bx((s * 2.14, .48, .0), (.15, .12, 1.02), J1, rot('x', 25), .8) for s in (-1, 1)] + [bx((s * 2.14, .28, .92), (.18, .38, .16), J1) for s in (-1, 1)] + [bx((s * 2.14, .62, -.88), (.18, .72, .16), J1) for s in (-1, 1)]; out('heaven_steps', m, 512, 2.3, q=80, rise=.75, use='玉阶 5 级，-Z 向上，升 .75')
if __name__ == '__main__': run(E_)
