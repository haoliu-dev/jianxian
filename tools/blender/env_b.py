"""幕一场景件 B：建筑、祭祀、机关物。 run.sh env_b.py [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_kit import *
E_ = {}
def env(f): E_[f.__name__] = f; return f
RS = np.random.RandomState
S1 = stone('st1', (.30, .305, .295)); S2 = stone('st2', (.33, .32, .30), moss=.22, scale=1.5, seed=107); S3 = stone('st3', (.27, .28, .275), moss=.12, seed=113, lichen=.25); WD = wood('wd1'); WD2 = wood('wd2', (.30, .245, .185), moss=.22, seed=125); WR = wood('wr', (.23, .17, .12), paint=(.25, .055, .035), seed=127, worn=.8); WB = wood('wb', (.23, .17, .12), paint=(.045, .06, .062), seed=128); WC = wood('wc', (.16, .12, .09), burn=.55, seed=129); RP = rope(); TI = tiles('ti'); BL = MT.flat('black', (.022, .02, .019), .95, 0.); FL = flame('fl'); IR = MT.metal('iron', (.16, .15, .145), wear=(.40, .37, .33), patina=(.20, .10, .05)); BZ = MT.metal('bronze', (.30, .22, .12), wear=(.62, .47, .26), patina=(.12, .22, .18), art=CLOUD, arts=.05, artd=.0015); TL = paper('tali', (.60, .50, .28), lambda c: glyphs(c.u, c.v * 3.2, 5) * (np.abs(c.u - .5) < .42)); WP = paper('wpaper', (.60, .57, .49)); CR = MT.cloth('ccloth', (.27, .075, .05), weave=0, dirtk=.9)
cards('grass_l', strokes(__import__('env_kit').blades(RS(7), 18, .7), .7), (.14, .165, .085), (.27, .245, .13), (.38, .31, .17), 307); LG = M_('grass_l')
def torus_mesh(c, R, r, n, k, mat, dens=1., R3=None):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); b = np.linspace(0, -2 * np.pi, k + 1); Q = np.array([[((R + r * np.cos(q)) * np.sin(p), r * np.sin(q), (R + r * np.cos(q)) * np.cos(p)) for p in a] for q in b]); return grid(Q, mat, dens, True, True, 80).tf(R3, c)
def sheetq(pts, w, mat, ax=V(1, 0, 0), dens=1.4): ax = unit(ax); return dbl(grid(np.array([[np.asarray(p) + ax * x for x in np.linspace(-w / 2, w / 2, 3)] for p in pts]), mat, dens))
def strip(p, l, w, mat, i=0, ax=V(1, 0, 0), wind=.12, n=6): p = np.asarray(p, float); f = np.cross(ax, (0, 1, 0)); return sheetq([p + V(0, -l * t, 0) + f * (wind * t * t + .035 * np.sin(t * 7 + i)) for t in np.linspace(0, 1, n)], w, mat, ax)
def eave(w, d, y0, rise, z0, side, up, mat, step=.34, x0=0.):
    """檐口瓦当"""
    m = []; mst = None; n = int(w / step)
    for x in (np.arange(n) + .5) / n * 2 - 1:
        p = (x0 + x * w / 2 * 1.03, y0 - rise + up * abs(x) ** 4 + .005, z0 + side * (d + .015))
        if mst is None: mst = lathe([(.052, -.10), (.055, .02), (.040, .026), (0, .022)], 7, mat, 1.).tf(rot('x', 90 * side)); mst.tf(None, p); m.append(mst); p0 = np.array(p)
        else: m.append(inst(mst, None, np.array(p) - p0))
    return m
def ridge(w, y, z, mat, h=.11, x0=0., orn=True, up=.12):
    x = np.linspace(-1, 1, 9); Q = np.array([[(x0 + t * w / 2, y + up * abs(t) ** 4 + b, z + a) for a, b in ((.075, 0), (.075, h * .5), (.045, h), (-.045, h), (-.075, h * .5), (-.075, 0))] for t in x]); m = [grid(Q, mat, .8, True, True, 40)]
    if orn:
        for s in (-1, 1): m.append(tube([(x0 + s * (w / 2 - .10), y + up + .02, z), (x0 + s * (w / 2 + .06), y + up + .20, z), (x0 + s * (w / 2 - .02), y + up + .38, z), (x0 + s * (w / 2 - .17), y + up + .36, z), (x0 + s * (w / 2 - .16), y + up + .27, z)], [.10, .095, .075, .05, .02], 7, mat, .9, sub=2))
    return m
def lantern_paper(c, s, lit, ch=True):
    """纸灯笼 c 中心"""
    e = (lambda c_, b: b * np.array([1., .50, .16]) * (1.25 * (1 - .45 * np.abs(c_.v * 2 - 1) ** 2))[:, None] * (.75 + .25 * np.cos(c_.v * np.pi * 16))[:, None]) if lit else None; nm = 'lan' + str(int(lit)); ink = lambda c_: glyphs((c_.u * 2) % 1 * 1.6 - .3, (c_.v - .22) / .56, 9) * ((c_.u * 2 % 1) > .19) * ((c_.u * 2 % 1) < .81) * (np.abs(c_.v - .5) < .28)
    P_ = MATS[nm].id if nm in MATS else paper(nm, (.80, .52, .28) if lit else (.50, .44, .34), ink, (.25, .03, .02) if lit else (.12, .08, .06), emi=e); t = np.linspace(-1, 1, 9); m = [lathe([(s * .20 * np.sqrt(max(.18, 1 - a * a * .82)) * (1 + .02 * (-1) ** i), s * .27 * a) for i, a in enumerate(t)], 14, P_, 1.6, 80).tf(None, c)]
    m += [lathe([(0, y0), (s * .10, y0), (s * .105, y0 + s * .02), (s * .10, y0 + s * .05), (0, y0 + s * .05)], 10, WB, .7).tf(None, c) for y0 in (-s * .30, s * .25)]; tas = MT.cloth('tas', (.34, .07, .04), weave=0, dirtk=.3); m.append(strand([V(*c) + V(0, -s * .30, 0), V(*c) + V(0, -s * .42, .01), V(*c) + V(0, -s * .58, .02)], s * .055, .9, 3, 4, tas, taper=(.5, .8, 1.))); return m
@env
def act1_lantern():
    m = [pole((0, -.1, 0), (.02, 2.52, 0), .062, .045, WR, 8, .012, n=5), pole((-.12, 2.30, 0), (.66, 2.38, 0), .034, .026, WR, 6, .006), pole((.03, 1.86, 0), (.34, 2.33, 0), .022, .020, WR, 5), tube([(.55, 2.37, 0), (.55, 2.29, 0)], .008, 4, RP)] + lantern_paper((.55, 2.02, 0), .95, True); m += [torus_mesh((.01, 2.30, 0), .052, .014, 8, 4, RP), torus_mesh((.01, 2.335, 0), .050, .014, 8, 4, RP), torus_mesh((.01, 1.5, 0), .056, .010, 8, 4, RP)]
    fs = [rockf((np.sin(a) * .15, .02, np.cos(a) * .15), (.11, .10, .10), 70 + i, 9) for i, a in enumerate((.3, 1.6, 2.9, 4.4, 5.4))]; m.append(sc(lambda P: np.minimum.reduce([q(P) for q in fs]), (-.32, -.08, -.32), (.32, .16, .32), .018, 220, S2)); m.append(sheetq([(.012, 1.46, .062), (.012, 1.30, .066), (.012, 1.12, .064)], .10, TL)); m.append(strip((-.10, 2.28, .0), .65, .07, CR, 1)); out_env('act1_lantern', m, 512, .28, 84)
@env
def act1_gate():
    r = RS(101); m = []; plm = None
    for s in (-1, 1):
        x = 3.3 * s; m.append(tube([(x, .3, 0), (x, 1.6, 0), (x, 3.0, 0), (x * .997, 4.55, 0)], [.205, .20, .19, .175], 10, WR, .55)); m[-1].x.update(gl=m[-1].P[:, 1].copy(), ga=np.sin(m[-1].u * 6.283) * .2, gb=np.cos(m[-1].u * 6.283) * .2)
        if plm is None:
            f = lambda P: np.minimum(np.minimum(box(P, (x, .16, 0), (.38, .26, .62), .03), smin(np.maximum(np.abs(np.abs(P[:, 2]) - .47) * 0 + np.abs(P[:, 0] - x) - .11, np.hypot(np.abs(P[:, 2]) - .42, P[:, 1] - .80) - .33) , box(P, (x, .42, 0), (.15, .14, .60), .03), .06)), torus(P * np.array([1, 1, 1]) - 0, (x, .80, .42), .22, .03, 0) - .0) + .012 * fbm(P, 5, 3, 102); plm = sc(f, (x - .5, -.1, -.85), (x + .5, 1.2, .85), .032, 1000, S3, .7); m.append(plm)
        else: k = nosdf(plm.copy()); k.P[:, 0] *= -1; k.F = k.F[:, ::-1]; k.share = plm; m.append(k)
        m.append(beam((x * 1.19, 3.62, 0), (.62, .12, .07), WR, dens=.7))
    m += [beam((0, 3.62, 0), (3.12, .17, .085), WR, dens=.6, n=4), beam((0, 4.22, 0), (4.0, .15, .10), WB, dens=.6, n=4), beam((0, 4.50, 0), (4.15, .065, .20), WR, dens=.5)]
    bk = MT.reg('plaque', lambda c: (lambda q, n: dict(col=mix(mix(np.array([.05, .055, .058]) * (1 + .4 * n)[:, None], (.62, .45, .18), q * ss(-.35, .1, n)), (.20, .16, .12), ss(.15, .5, n) * .6), rough=.7 - .3 * q, metal=q * .6, h=q * .006 + n * .002))(np.maximum(glyphs((c.P[:, 0] + .92) / .62, (4.20 - c.P[:, 1]) / .50, 6) * (np.abs(c.P[:, 0]) < .92) * (c.P[:, 1] > 3.70), 0.) * (c.N[:, 2] > .5), fbm(c.P, 9, 4, 103)))
    pq = rot('x', 14) @ rot('z', -4); m.append(nosdf(bevelbox((0, 0, 0), (1.02, .30, .035), .015, None, bk, 1.3)).tf(pq, (0, 3.95, .20))); m += [beam(pq @ V(0, s * .31, .02) + V(0, 3.95, .20), (1.10, .04, .05), WR, pq) for s in (-1, 1)] + [beam(pq @ V(s * 1.05, 0, .02) + V(0, 3.95, .20), (.04, .33, .05), WR, pq) for s in (-1, 1)]
    bm = None
    for x in (-3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3):
        q = join([beam((0, 4.60, 0), (.10, .06, .16), WB, dens=.6), beam((0, 4.70, 0), (.05, .05, .42), WR, dens=.6), beam((0, 4.70, 0), (.34, .05, .05), WR, dens=.6), beam((0, 4.79, .36), (.07, .04, .07), WB, dens=.6), beam((0, 4.79, -.36), (.07, .04, .07), WB, dens=.6)]) if bm is None else None
        if bm is None: bm = q; bm.tf(None, (x, 0, 0)); m.append(bm); x_0 = x
        else: m.append(inst(bm, None, (x - x_0, 0, 0)))
    for sd in (1, -1): m.append(roof(8.9, .98, 5.22, .42, TI, WD, side=sd, up=.42, th=.075, dens=.75, nu=19, nv=6)); m += eave(8.9, .98, 5.22, .42, 0, sd, .42, TI)
    for t in m[-2 * 27:]: pass
    m += ridge(8.7, 5.16, 0, S3, .20, up=.40) + [beam((0, 4.88, s * .36), (4.2, .05, .05), WR, dens=.4) for s in (-1, 1)]
    m += [strip((-2.35, 3.46, .10), 1.0, .30, CR, 0, n=8), strip((1.55, 3.46, .10), .62, .26, CR, 2, n=7), strip((3.3, 2.6, .215), .42, .15, TL, 1, wind=.02), strip((-3.3, 2.3, .215), .42, .15, TL, 3, wind=.02)] + lantern_paper((2.45, 3.02, .0), 1.15, False) + [tube([(2.45, 3.45, 0), (2.45, 3.32, 0)], .01, 4, RP)]; tufts([(-3.2, 0, .75), (3.75, 0, .2), (3.1, 0, -.75), (-3.8, 0, -.1)], LG, r, 4, .4, .3, None, m); out_env('act1_gate', m, 1024, 3.6, 82, aodist=.6)
@env
def act1_shrine():
    r = RS(111); f = lambda P: np.minimum.reduce([box(P, (0, .10, 0), (1.0, .20, .85), .03), box(P, (0, .38, -.05), (.82, .12, .66), .03), box(P, (0, .10, .98), (.42, .10, .20), .02)]) + .014 * fbm(P, 4, 4, 112); m = [sc(f, (-1.1, -.1, -.95), (1.1, .56, 1.25), .04, 800, S1, .8)]
    for x in (-.55, .55):
        for z in (-.52, .32): m.append(pole((x, .48, z), (x, 1.62, z), .052, .046, WR, 7, .004, n=2))
    m += [beam((0, 1.05, -.52), (.55, .55, .025), WD), beam((-.55, 1.0, -.10), (.02, .50, .42), WD), beam((.55, .82, -.10), (.02, .32, .42), WD), beam((0, 1.58, .32), (.66, .065, .04), WR), beam((0, 1.58, -.52), (.66, .06, .04), WR), beam((-.55, 1.60, -.10), (.035, .05, .55), WR), beam((.55, 1.60, -.10), (.035, .05, .55), WR), beam((0, .54, -.1), (.52, .03, .42), WD)]
    Y0 = 2.22
    for sd in (1, -1): m.append(roof(1.95, .88, Y0, .52, TI, WD, z0=-.10, side=sd, up=.20, th=.06, dens=1.1, nu=11, nv=6)); m += eave(1.95, .88, Y0, .52, -.10, sd, .20, TI, .28)
    m += ridge(1.75, Y0 - .02, -.10, S3, .12, up=.16)
    for s in (-1, 1): m.append(dbl(grid(np.array([[(s * .62, 1.62, -.10 - .60 * a), (s * .62, 1.62, -.10 + .60 * a)] if False else [(s * .62, lerp(1.64, 2.16, 1 - a), -.10 - .60 * a), (s * .62, lerp(1.64, 2.16, 1 - a), -.10 + .60 * a)] for a in (0.02, 1)]), WD, .5)))
    idol = lambda P: smin(smin(ell(P, (0, .82, -.22), (.21, .25, .16)), ell(P, (0, 1.13, -.20), (.095, .125, .10)), .05), smin(ell(P, (0, .66, -.13), (.30, .10, .20)), box(P, (0, 1.24, -.21), (.05, .05, .04), .03), .02), .05) + .02 * fbm(P, 12, 3, 113); m.append(sc(idol, (-.36, .54, -.45), (.36, 1.34, .12), .022, 420, S2, 1.2))
    m += [lathe([(.05, 0), (.07, .02), (.06, .05), (.125, .10), (.135, .17), (.12, .18), (0, .155)], 12, BZ, 1.4).tf(None, (0, .50, .42)), lathe([(.115, .0), (.06, .02), (0, .03)], 9, FL, 1.2).tf(None, (0, .655, .42))]
    for x, h in ((-.34, .16), (-.26, .10), (.33, .13), (.41, .08)): m += [lathe([(.026, 0), (.024, h), (0, h + .004)], 6, CR).tf(None, (x, .50, .40)), lathe([(.004, 0), (.014, .02), (.008, .045), (0, .065)], 5, FL).tf(None, (x, .50 + h, .40))]
    m += [strip((-.38, 1.54, .37), .50, .17, CR, 1, wind=.04), strip((.36, 1.54, .37), .36, .17, CR, 3, wind=.05), strip((0, 1.54, .37), .26, .10, TL, 2, wind=.03)]; tufts([(.9, 0, .95), (-.95, 0, .9), (-1.05, 0, -.3)], LG, r, 4, .36, .28, None, m); out_env('act1_shrine', m, 1024, 1.3, 80)
@env
def act1_well():
    r = RS(121); m = []; q = []
    for lay, (y, h, R) in enumerate(((.12, .16, .80), (.40, .13, .76))):
        for i in range(8): a = (i + .5 * lay) * np.pi / 4; q.append((a, y, h, R, r.uniform(-.02, .02)))
    def f(P):
        d = None
        for a, y, h, R, o in q: b = box(P, (np.sin(a) * (R + o), y, np.cos(a) * (R + o)), (R * .405, h, .145), .035, rot('y', np.degrees(a))); d = b if d is None else np.minimum(d, b)
        return d + .012 * fbm(P, 5, 4, 122)
    m.append(sc(f, (-1.05, -.08, -1.05), (1.05, .6, 1.05), .036, 1300, S1, .9)); m.append(lathe([(0, .10), (.66, .10)], 12, MT.flat('water', (.012, .02, .022), .08, 0.), .4)); m.append(grid(np.array([[(np.sin(a) * .655, y, np.cos(a) * .655) for a in np.linspace(0, 2 * np.pi, 12, endpoint=False)] for y in (.10, .45)]), S1, .4, True, True))
    for s in (-1, 1): m += [pole((s * .88, -.05, 0), (s * .84, 1.62, 0), .062, .055, WD, 7, .01), pole((s * .87, .55, 0), (s * .86, .75, .32), .03, .03, WD, 5)]
    m += [pole((-1.02, 1.42, 0), (1.05, 1.44, 0), .055, .055, WD, 8, .004), tube([(1.05, 1.44, 0), (1.08, 1.30, .14), (1.20, 1.30, .14)], .02, 5, WD), beam((0, 1.68, 0), (1.0, .035, .05), WD)]; m += [torus_mesh((x, 1.43, 0), .062, .014, 8, 4, RP, 1., rot('z', 90)) for x in (-.10, -.07, -.04, -.01, .02)]; m.append(tube([(.0, 1.38, .05), (.02, .95, .06)], .012, 4, RP)); m += [lathe([(0, 0), (.115, 0), (.145, .24), (.13, .24), (.105, .05), (0, .045)], 10, WD, 1.2).tf(rot('z', 7), (.02, .62, .06)), torus_mesh((.02, .78, .06), .14, .009, 12, 4, IR), torus_mesh((.02, .67, .06), .128, .009, 12, 4, IR), tube([(-.12, .85, .06), (.02, .97, .06), (.16, .84, .06)], .008, 4, IR, sub=2)]; m.append(strip((-.45, 1.65, .055), .45, .12, TL, 1, wind=.03)); tufts([(.95, 0, .4), (-.6, 0, .95), (-1., 0, -.4)], LG, r, 4, .34, .26, None, m); out_env('act1_well', m, 512, 1., 82)
@env
def act1_cart():
    r = RS(131); Rt = rot('x', 9) @ rot('z', 5); O = V(0, .58, 0); m = []; A = lambda b, c: b.tf(Rt, O)
    B = lambda c, h, R=None, mt=WD, **k: beam(c, h, mt, R, **k).tf(Rt, O)
    m += [B((s * .60, 0, .15), (.045, .055, 1.35), n=3, wear=.01) for s in (-1, 1)] + [B((0, .07, -1.0 + i * .235), (.66, .02, .105), rot('y', r.uniform(-2.5, 2.5)), wear=.01) for i in range(8) if i != 5] + [B((0, .0, z), (.60, .04, .04)) for z in (-1.05, -.2, .75)]
    m += [B((s * .66, .24, -.25), (.018, .07, .82), rot('x', r.uniform(-2, 2)), wear=.01) for s in (-1, 1)] + [B((s * .66, .20, z), (.022, .17, .025)) for s in (-1, 1) for z in (-1.0, -.3, .5)] + [B((0, .22, -1.08), (.62, .08, .016))]
    def wheel(c, R3, broke=()):
        o = [torus_like(.50, .055, .045, 18, WD2)] + [lathe([(.05, -.11), (.085, -.09), (.095, 0), (.085, .09), (.05, .11), (0, .11)], 9, WD, 1.).tf(rot('z', 90))]; o += [beam((0, .27 * np.cos(a), .27 * np.sin(a)), (.022, .22, .028), WD2, rot('x', np.degrees(a)) if False else rot('x', np.degrees(a))) .tf(None, None) if False else beam((0, 0, 0), (.022, .21, .028), WD2).tf(None, (0, .27, 0)).tf(rot('x', np.degrees(a))) for i, a in enumerate(np.linspace(0, 2 * np.pi, 8, endpoint=False)) if i not in broke]; o.append(torus_like(.53, .008, .040, 18, IR)); return [k.tf(R3, c) for k in o]
    def torus_like(R, tr, tx, n, mat): a = np.linspace(0, 2 * np.pi, n, endpoint=False); Q = np.array([[(x, (R + q) * np.cos(p), (R + q) * np.sin(p)) for p in a] for x, q in ((tx, -tr), (tx, tr), (-tx, tr), (-tx, -tr), (tx, -tr))]); return grid(Q, mat, .8, True, True, 40)
    m += wheel((-.80, .54, .05), rot('z', 4)) + wheel((.95, .10, -.35), rot('y', 25) @ rot('z', 78), (2, 3)) + [pole((-.95, .54, .03), (.80, .46, .03), .035, .035, WD, 6)]
    m += [pole((s * .30, .54, 1.2), (s * .42, .06, 1.95), .030, .026, WD, 5, .01) for s in ()]; MT_ = straw('mat', (.36, .29, .17), rot_=.55); a = np.linspace(0, 2 * np.pi, 14, endpoint=False); Q = np.array([[(np.cos(q) * R + .02 * np.sin(z * 5), .27 + np.sin(q) * R * .78, z) for q in a] for z, R in ((-.95, .10), (-.93, .20), (-.6, .23), (-.2, .25), (.2, .235), (.55, .20), (.60, .17), (.60, .04))]); m.append(grid(Q, MT_, 1., True, False, 60).tf(Rt, O)); m += [torus_mesh(Rt @ V(.0, .27, z) + O, .225, .015, 14, 4, RP, 1., Rt @ rot('x', 90) @ np.diag([1., 1., .82])) for z in (-.55, .15)]
    SK = MT.flat('foot', (.24, .24, .21), .8, 0., var=.4); m += [tube([Rt @ V(x, .22, .55) + O, Rt @ V(x * 1.2, .21, .72) + O, Rt @ V(x * 1.3, .29, .79) + O], [.045, .036, .026], 6, SK, sub=2) for x in (-.07, .08)]; J = MT.flat('jr', (.12, .085, .06), .35, 0., var=.5); m.append(lathe([(0, 0), (.07, 0), (.12, .10), (.10, .19), (.06, .22), (.075, .24), (0, .225)], 10, J).tf(Rt @ rot('z', 12), Rt @ V(.42, .09, .30) + O)); m.append(strip(Rt @ V(-.68, .30, -.6) + O, .45, .13, CR, 2, V(0, 0, 1), .05)); out_env('act1_cart', m, 1024, 1.1, 78)
@env
def act1_stele():
    r = RS(141); CV = stone('stel', (.31, .315, .305), moss=.22, seed=115, carve=lambda c: (c.N[:, 2] > .55) * np.maximum(glyphs((c.x.get('sx', c.P[:, 0]) + .36) / .145, (1.86 - c.P[:, 1]) / .155, 4) * (np.abs(c.P[:, 0] - .04) < .34) * (c.P[:, 1] > .80), ss(.008, .003, np.abs(np.abs(c.P[:, 0] - .04) - .385)) * (c.P[:, 1] > .78))); Rt = rot('z', -5) @ rot('x', -6)
    def tur(P):   # 赑屃：高拱龟甲、昂首、短粗足
        x, y, z = P.T; sh = smax(ell(P, (0, .26, -.12), (.80, .44, .98)), -y + .16, .04); hx, hz = x / .30, z / .30; ro = np.floor(hz); q = np.minimum(np.abs((hx + .5 * (ro % 2)) % 1 - .5), 9); g = np.maximum(ss(.43, .49, q), ss(.42, .49, np.abs(hz % 1 - .5))); sh = sh + .022 * g * ss(.30, .36, y); rim = ell(P, (0, .20, -.12), (.88, .085, 1.06)); d = smin(sh, rim, .03); d = smin(d, ell(P, (0, .12, -.1), (.62, .16, .85)), .04)
        d = smin(d, path(P, [(0, .20, .72), (0, .34, 1.02), (0, .52, 1.18)], [.19, .16, .16], .05), .05); d = smin(d, ell(P, (0, .60, 1.27), (.19, .155, .24)), .04); d = smin(d, box(P, (0, .545, 1.45), (.115, .07, .10), .05), .05); d = smax(d, -box(P, (0, .535, 1.52), (.16, .014, .13)), .01); Q = mirX(P); d = smin(d, ell(Q, (.115, .70, 1.33), (.05, .045, .06)), .02); d = smin(d, cap(Q, (.09, .72, 1.18), (.14, .84, 1.02), .04, .02), .03)
        for zz, a in ((.62, 1), (-.78, -1)): d = smin(d, path(Q, [(.55, .16, zz), (.80, .10, zz + .16 * a), (.86, .04, zz + .28 * a)], [.17, .15, .13], .05), .05)
        return smin(d, box(P, (.02, .68, -.10), (.50, .07, .20), .025), .02) + .010 * fbm(P, 7, 4, 142)
    def slab(P): q = (P - V(.02, .66, -.10)) @ Rt; d = box(q, (.02, .62, 0), (.44, .72, .115), .025); d = smax(d, .45 * q[:, 0] + .89 * (q[:, 1] - 1.22) + .10 * fbm(P, 4, 4, 143), .01); d = smax(d, -(-.8 * q[:, 0] + .6 * (q[:, 1] - 1.10)) * 0 - 9, .01); return smax(d, -box(q, (.02, .66, .125), (.36, .62, .018), .004), .006) + .006 * fbm(P, 12, 3, 144)
    m = [sc(tur, (-1.05, -.02, -1.3), (1.05, .95, 1.65), .040, 1700, S1, .8), sc(slab, (-.65, .6, -.45), (.70, 2.12, .32), .026, 700, CV, 1.25)]; fr = rockf((1.02, .10, .75), (.30, .15, .22), 145, 9); m.append(sc(fr, (.65, -.08, .45), (1.4, .3, 1.05), .022, 200, S1)); m.append(strip((.30, 1.52, .12), .34, .12, TL, 1, wind=.02)); tufts([(-.8, 0, .75), (.75, 0, -.2), (-.5, 0, -.9), (.45, 0, .95)], LG, r, 4, .34, .26, None, m); out_env('act1_stele', m, 1024, .85, 78)
def stone_lantern(lit):
    W = .185
    def f(P):
        y = P[:, 1]; a = np.arctan2(P[:, 0], P[:, 2]); k = np.cos(((a + np.pi / 6) % (np.pi / 3)) - np.pi / 6); rh = np.hypot(P[:, 0], P[:, 2]) * k
        def pr(y0, y1, r0, r1): t = np.clip((y - y0) / (y1 - y0), 0, 1); return np.maximum(np.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2, (rh - lerp(r0, r1, t)) * .85)
        d = np.minimum.reduce([pr(-.1, .16, .40, .38), pr(.16, .30, .33, .20), pr(.30, 1.02, .135, .115), pr(.98, 1.06, .16, .16), pr(1.06, 1.22, .15, .33), pr(1.22, 1.29, .34, .33)]); bx = np.maximum(np.abs(y - 1.46) - .20, rh - .225); hol = np.maximum(np.abs(y - 1.46) - .165, rh - .175); win = np.maximum(np.maximum(np.abs(y - 1.46) - .125, np.minimum(np.abs(P[:, 0]), np.minimum(np.abs(P[:, 0] * .5 + P[:, 2] * .866), np.abs(P[:, 0] * .5 - P[:, 2] * .866))) - .075), -(rh - .1)); bx = np.maximum(bx, -np.minimum(hol, win)); d = np.minimum(d, bx)
        t = np.clip((y - 1.66) / .30, 0, 1); rf = np.maximum(np.maximum(1.62 + .10 * np.clip(rh / .44, 0, 1) ** 3 * (1 + 0 * k) + .10 * (1 - k) * 4 * np.clip(rh / .44, 0, 1) - y, y - 1.98), rh - lerp(.46, .09, t ** .55)); d = np.minimum(d, rf); d = smin(d, ell(P, (0, 2.07, 0), (.085, .11, .085)), .03); d = smin(d, sphere(P, V(0, 2.19, 0), .03), .02)
        if not lit: d = np.maximum(d, -(.75 * P[:, 0] - .25 * P[:, 2] - .60 * (y - 1.82) - .36 + .05 * fbm(P, 9, 3, 151)) * -1 if False else d)
        return d + .009 * fbm(P, 8, 4, 152)
    m = [sc(f, (-.55, -.1, -.55), (.55, 2.28, .55), .024, 1500, S3, 1.)]
    if lit: m += [lathe([(.0, 1.30), (.10, 1.30), (.10, 1.335), (0, 1.335)], 8, IR, .7), lathe([(.05, 1.33), (.085, 1.39), (.075, 1.46), (.035, 1.54), (0, 1.60)], 9, FL, 1.4)]
    tufts([(.4, 0, .15), (-.35, 0, .3)], LG, RS(153), 4, .30, .24, None, m); out_env('act1_stone_lantern_' + ('lit' if lit else 'unlit'), m, 512, .4, 82)
@env
def act1_stone_lantern_lit(): stone_lantern(True)
@env
def act1_stone_lantern_unlit(): stone_lantern(False)
PL = plaster('pl', (.39, .355, .29), peel=.42); PL2 = plaster('pl2', (.36, .325, .265), peel=.58, seed=187, soot=.42)
@env
def act1_wall_broken():
    r = RS(161); sk = lambda x: 1.95 - .55 * ss(.2, 1.0, x) - .75 * ss(1.0, 1.7, x) + .0 * x
    def f(P): st = np.floor(P[:, 0] / .16 + 10); jag = (np.sin(st * 12.9) * 43758.5 % 1) * .16; return np.minimum(smax(box(P, (0, 1., 0), (1.75, 1.15, .17), .02), P[:, 1] - sk(P[:, 0]) - jag * (P[:, 0] > .1), .02), box(P, (0, .10, 0), (1.82, .22, .24), .03)) + .012 * fbm(P, 6, 4, 162)
    m = [sc(f, (-1.95, -.1, -.35), (1.95, 2.3, .35), .042, 1000, PL, .8)]
    for sd in (1, -1): m.append(roof(1.95, .34, 2.16, .16, TI, WD, x0=-.82, side=sd, up=.0, th=.05, dens=1., nu=6, nv=4)); m += eave(1.95, .34, 2.16, .16, 0, sd, 0, TI, .26, x0=-.82)
    m += ridge(1.95, 2.14, 0, S3, .09, x0=-.82, orn=False, up=0.); q = [rockf((r.uniform(.5, 2.0), .05, r.uniform(.25, .8) * r.choice([-1, 1])), (r.uniform(.09, .2), .09, r.uniform(.09, .16)), 163 + i, 8) for i in range(10)]; m.append(sc(lambda P: np.minimum.reduce([k(P) for k in q]), (.2, -.08, -1.), (2.3, .22, 1.), .03, 420, S2, .7)); tufts([(-1.2, 0, .35), (.2, 0, .38), (1.6, 0, .3), (-.4, 0, -.4)], LG, r, 4, .4, .3, None, m); out_env('act1_wall_broken', m, 512, 1.7, 82)
@env
def act1_house_ruin():
    r = RS(171); W, D = 2.35, 1.75
    def f(P):
        x, y, z = P.T; w = np.abs(np.maximum(np.abs(x) - W, np.abs(z) - D)) - .11; w = np.where((np.abs(x) > W + .11) | (np.abs(z) > D + .11), np.maximum(np.abs(x) - W, np.abs(z) - D) - .11, w); top = 2.05 - 1.35 * ss(.5, 1.7, x + .5 * (z / D)) * ss(-1.6, .6, z) + .22 * fbm(P * np.array([1, 0, 1]), 2.5, 3, 172) * ss(0, 1.2, x + 1); d = np.maximum(w, y - top); d = np.maximum(d, -box(P, (-.45, .85, D), (.48, 1.02, .4))); d = np.maximum(d, -box(P, (-W, 1.25, -.2), (.4, .36, .42))); return np.minimum(d, box(P, (0, 0, 0), (W + .22, .10, D + .22), .03)) + .014 * fbm(P, 5, 4, 173)
    m = [sc(f, (-2.75, -.12, -2.15), (2.75, 2.35, 2.15), .062, 1500, PL2, .75)]; ST_ = straw('thatch', (.29, .25, .17), rot_=.62)
    m += [beam((x, 1.02, D), (.045, 1.02, .15), WD) for x in (-.97, .07)] + [beam((-.45, 1.92, D), (.62, .07, .16), WD), beam((-.70, .92, D + .22), (.235, .86, .02), WD, rot('y', 38)), beam((-W, 1.25, -.2), (.13, .03, .46), WD)] + [beam((-W, 1.25, -.2 + q), (.02, .36, .015), WD) for q in (-.2, 0, .2)]
    for x in (-2.3, -.75, .8, 2.2): h = 1 if x < 1 else .62; m += [pole((x, .05, -D + .16), (x, 2.0, -D + .16), .075, .07, WC, 7), pole((x, 1.84, -D), (x, 2.90 if x < 2 else 2.6, 0), .055, .05, WC, 6, .01)] + ([pole((x, 2.90, 0), (x, 1.82, D + .1), .055, .05, WC, 6, .01)] if x < 2 else [])
    m += [pole((-2.75, 2.96, 0), (1.35, 2.92, 0), .07, .06, WC, 7, .01), pole((-2.7, 2.30, .95), (1.7, 2.24, .98), .05, .045, WC, 6, .015), pole((-2.7, 2.30, -.95), (2.5, 2.26, -.95), .05, .045, WC, 6, .015), pole((.95, .12, .6), (2.75, 1.45, 1.2), .06, .05, WC, 6, .02), pole((.4, .1, -.4), (2.0, .9, .9), .05, .045, WC, 6, .02), pole((1.3, 2.95, 0), (1.9, .1, 1.35), .05, .045, WC, 6, .02)]
    def thatch(x0, x1, side, hole, nu, nv=9):
        s = np.linspace(0, 1, nv); X = np.linspace(x0, x1, nu); Q = np.array([[(x + r.uniform(-.03, .03), 3.16 - 1.28 * t + .10 * fbm(np.array([[x, t * 2, side]]), 1.5, 3, 174)[0] - .10 * np.sin(t * 3.1), side * (.02 + 2.22 * t)) for x in X] for t in s]); 
        for j in range(nu): 
            if hole is not None: Q[:, j] = [Q[0, j] + (q - Q[0, j]) * hole(X[j]) for q in Q[:, j]]
        return shell(Q, .11, ST_, WC, False, .75, .25, side > 0, 60)
    m.append(thatch(-2.85, 1.55, -1, lambda x: 1 - .55 * ss(.2, 1.5, x), 13)); m.append(thatch(-2.85, .75, 1, lambda x: 1 - .75 * ss(-1.0, .7, x), 12)); m.append(tube([(-2.9, 3.16, 0), (-1.5, 3.21, 0), (.2, 3.17, 0), (1.4, 3.12, 0)], [.13, .14, .13, .10], 7, ST_, .7, sub=2))
    rk = [rockf((r.uniform(.6, 2.6), .08, r.uniform(-.3, 2.2)), (r.uniform(.12, .28), .12, r.uniform(.12, .24)), 175 + i, 8) for i in range(12)]; m.append(sc(lambda P: np.minimum.reduce([k(P) for k in rk]), (.2, -.1, -.7), (3., .3, 2.6), .042, 500, PL2, .6)); m += [strip((-.45, 1.86, D + .18), .46, .17, TL, 1, wind=.03), strip((-.12, 1.86, D + .18), .34, .13, TL, 2, wind=.04), strip((-.80, 1.86, D + .18), .55, .20, CR, 4, wind=.05)]; tufts([(-1.8, 0, 2.1), (.6, 0, 2.15), (2.7, 0, .3), (-2.7, 0, 1.2), (-2.65, 0, -1.4)], LG, r, 5, .45, .34, None, m); out_env('act1_house_ruin', m, 1024, 2.6, 80, aodist=.9)
@env
def act1_spirit_banner():
    r = RS(181); BB = MT.reg('bamboo', lambda c: (lambda y, n: dict(col=mix(np.array([.33, .30, .16]) * (1 + .3 * n)[:, None], (.14, .11, .07), np.clip(ss(.04, .0, np.abs((y / .34) % 1 - .5) * .34 * 2) + ss(.1, .5, n) * .5, 0, 1)), rough=np.full(c.n, .6), h=ss(.03, 0, np.abs((y / .34) % 1 - .5)) * .006))(c.P[:, 1], fbm(c.P * np.array([1, .2, 1]), 20, 3, 182)))
    P0 = np.array([(0, -.1, 0), (.05, 1.2, 0), (.02, 2.4, .02), (.22, 3.25, .06), (.62, 3.62, .10)]); m = [tube(P0, [.042, .040, .034, .024, .012], 7, BB, .8, sub=2)]; c = V(.62, 3.60, .10); m += [tube([c, c + V(0, -.22, 0)], .006, 3, RP), torus_mesh(c + V(0, -.28, 0), .21, .014, 12, 4, BB), torus_mesh(c + V(0, -.60, 0), .17, .012, 12, 4, BB)]; m += [tube([c + V(0, -.12, 0), c + V(np.sin(a) * .21, -.28, np.cos(a) * .21)], .004, 3, RP) for a in (0, 2.1, 4.2)]
    FR = paper('fringe', (.56, .53, .45), lambda c_: glyphs(c_.u, c_.v * 7, 7) * (np.abs(c_.u - .5) < .4) * .8, (.10, .08, .07)); 
    for i in range(9): a = i * 2 * np.pi / 9; d = V(np.sin(a), 0, np.cos(a)); m.append(strip(c + V(0, -.28, 0) + d * .21, r.uniform(1.0, 1.7), .085, FR if i % 3 else CR, i, V(d[2], 0, -d[0]), .16 * r.uniform(-.5, 1.2), 7))
    for i in range(6): a = i * np.pi / 3 + .3; d = V(np.sin(a), 0, np.cos(a)); m.append(strip(c + V(0, -.60, 0) + d * .17, r.uniform(.8, 1.2), .07, WP, i + 3, V(d[2], 0, -d[0]), .10, 6))
    fs = [rockf((np.sin(a) * .13, .02, np.cos(a) * .13), (.11, .10, .10), 183 + i, 9) for i, a in enumerate((.3, 1.6, 2.9, 4.4, 5.4))]; m.append(sc(lambda P: np.minimum.reduce([q(P) for q in fs]), (-.3, -.08, -.3), (.3, .16, .3), .018, 200, S2)); out_env('act1_spirit_banner', m, 512, .2, 84)
@env
def act1_chest():
    W, H, D = .50, .19, .34; WL = wood('lacq', (.20, .13, .09), paint=(.20, .04, .028), seed=191, worn=.9, rough=.62); m = [beam((0, .05, s * (D - .06)), (W + .03, .05, .055), WL) for s in (-1, 1)] + [bevelbox((0, .27, 0), (W, H, D), .02, None, WL, 1.2)]; planks_attr(m[-1], 0, 3); a = np.linspace(0, np.pi, 9); Q = np.array([[(x, .47 + .19 * np.sin(q), (D + .02) * np.cos(q)) for q in a[::-1]] for x in (-W - .02, -.2, .2, W + .02)]); lid = grid(Q, WL, 1.2, False, False, 40); planks_attr(lid, 0, 4); m.append(lid)
    for s in (-1, 1): e = np.array([[(s * (W + .02), .47 + .19 * np.sin(q) * k, (D + .02) * np.cos(q)) for q in a] for k in (0, 1)]); m.append(grid(e, WL, 1., False, s < 0, 40))
    for x in (-.40, -.14, .14, .40): m += [shell(np.array([[(x + dx, .47 + .205 * np.sin(q), (D + .035) * np.cos(q)) for q in a[::-1]] for dx in (-.035, .035)]), .015, BZ, None, False, 1.2, .2, False, 40), beam((x, .27, D + .006), (.035, .19, .010), BZ), beam((x, .27, -D - .006), (.035, .19, .010), BZ)]
    m += [beam((0, .47, s * (D + .012)), (W + .03, .022, .014), BZ) for s in (-1, 1)] + [beam((s * (W + .012), .47, 0), (.014, .022, D + .02), BZ) for s in (-1, 1)]; m += [bevelbox((s * (W - .02), y, z * (D - .02)), (.045, .045, .045), .012, None, BZ, .8) for s in (-1, 1) for z in (-1, 1) for y in (.11,)]
    m += [lathe([(.085, 0), (.080, .018), (.055, .024), (0, .026)], 12, BZ, 1.6).tf(rot('x', 90), (0, .45, D + .02)), bevelbox((0, .375, D + .04), (.045, .05, .022), .01, None, IR, 1.4), tube([(-.028, .42, D + .04), (-.026, .47, D + .045), (.026, .47, D + .045), (.028, .42, D + .04)], .008, 5, IR, sub=2)]; m += [torus_mesh((s * (W + .035), .33, 0), .06, .011, 10, 4, BZ, 1., rot('z', 90)) for s in (-1, 1)]; m.append(strip((-.27, .545, D + .015), .32, .10, TL, 1, wind=.02)); out_env('act1_chest', m, 512, .55, 84)
@env
def act1_steps():
    r = RS(201); q = []
    for i in range(5):
        y = .08 + i * .17; z = .9 - i * .36; x = -1.25
        while x < 1.2: w = r.uniform(.45, .85); w = min(w, 1.27 - x); q.append(((x + w / 2, y - .06 + r.uniform(-.008, .012), z - .10 + r.uniform(-.02, .02)), (w / 2 - .006, .15, .34))); x += w
    def f(P): return np.minimum.reduce([box(P, c, h, .025) for c, h in q] + [box(P, (s * 1.42, .32, .15), (.13, .50, .92), .03, rot('x', 25)) if 1 else None for s in (-1, 1)]) + .012 * fbm(P, 5, 4, 202)
    def g(P): return np.maximum(f(P), -P[:, 1] - .1)
    m = [sc(g, (-1.65, -.12, -1.15), (1.65, 1.35, 1.35), .046, 1700, S1, .9)]; tufts([(-1.6, 0, .9), (1.6, 0, .6), (.4, .0, 1.18), (-.5, .33, .43)], LG, r, 3, .3, .24, None, m); out_env('act1_steps', m, 512, 1.4, 82)
@env
def act1_bridge():
    r = RS(211); arc = lambda z: .34 * (1 - (z / 2.4) ** 2) + .10; m = []
    for i, z in enumerate(np.linspace(-2.25, 2.25, 19)):
        if i in (6, 13): continue
        m.append(beam((r.uniform(-.04, .04), arc(z) + .055, z), (.98 + r.uniform(-.05, .05), .028, .108), WD2, rot('x', np.degrees(np.arctan(.68 * z / 5.76))) @ rot('y', r.uniform(-1.6, 1.6)), wear=.008))
    for s in (-1, 1):
        m.append(pole((s * .72, arc(-2.35), -2.35), (s * .72, arc(2.35), 2.35), .085, .085, WD, 7, 0, n=7)); m[-1].P[:, 1] += [arc(z) - arc(2.35) for z in m[-1].P[:, 2]]
        for z in (-2.2, -1.1, 0, 1.1, 2.2): m += [pole((s * .92, arc(z) - (.45 if abs(z) < 2 else .3), z), (s * .94 + r.uniform(-.03, .03), arc(z) + (.80 if not (s == 1 and z == 1.1) else .42), z), .052, .045, WD, 6, .008)]
        zz = np.linspace(-2.25, 2.25, 9) if s < 0 else np.linspace(-2.25, .95, 7); m.append(tube([(s * .94, arc(z) + .70, z) for z in zz], .032, 6, WD, .8)); g = [(s * .94, arc(z) + .38 - .07 * np.sin(np.pi * ((z + 2.2) / 1.1 % 1)), z) for z in np.linspace(-2.2, 2.2, 13)]; m.append(tube(g, .016, 4, RP, .7))
    m += [strip((-.94, arc(0) + .68, .3), .4, .11, CR, 1, V(0, 0, 1), .06), strip((.94, arc(0) + .68, -.6), .35, .10, TL, 2, V(0, 0, 1), -.06)]; out_env('act1_bridge', m, 512, 2.4, 82)
@env
def act1_waypoint():
    """渡口石：圆坛刻阵 + 系舟残柱，灵玉符纹自发光"""
    def cv(c):
        x, z = c.P[:, 0], c.P[:, 2]; R = np.hypot(x, z); a = np.arctan2(x, z); up = (c.N[:, 1] > .7) & (c.P[:, 1] > .20); L = lambda r0, w=.012: ss(w, w * .5, np.abs(R - r0)); g = np.maximum.reduce([L(1.06), L(.74), L(.70, .007), L(.30)]); n = 16; g = np.maximum(g, glyphs(a / (2 * np.pi) * n + .5, (1.03 - R) / .25, 12) * (R > .78) * (R < 1.03)); q = np.abs(((a / (2 * np.pi) * 8) % 1) - .5) * 2; g = np.maximum(g, (np.abs(R - (.34 + .32 * q)) < .010) * (R < .68)); sw = np.abs(((a / np.pi * 1 + np.log(R + .02) * .55) % 1) - .5); g = np.maximum(g, (sw < .05) * (R < .27) * (R > .05)); return g * up
    base = MATS['st3']; 
    def f_(c): o = base(c); g = cv(c); k = np.clip(g * (.62 + .9 * fbm(c.P, 3, 3, 222)), 0, 1); o['col'] = mix(o['col'], (.24, .52, .44), g * .8); o['h'] = o['h'] - g * .008; gl = np.maximum(0, c.P[:, 1] * 0); o['emi'] = np.array([.20, .85, .62]) * k[:, None]; return o
    PM = MT.reg('way', f_); PG = stone('wayp', (.27, .28, .275), moss=.15, seed=117, carve=lambda c: (c.N[:, 2] > .5) * glyphs((c.P[:, 0] + .13) / .26, (1.62 - c.P[:, 1]) / .27, 21) * (np.abs(c.P[:, 0]) < .13) * (c.P[:, 1] > .78)); pg = MATS['wayp']
    def fg(c): o = pg(c); g = (c.N[:, 2] > .5) * glyphs((c.P[:, 0] + .13) / .26, (1.62 - c.P[:, 1]) / .27, 21) * (np.abs(c.P[:, 0]) < .13) * (c.P[:, 1] > .78); o['emi'] = np.array([.20, .85, .62]) * (g * .9)[:, None]; return o
    PG = MT.reg('wayp2', fg)
    def disc(P): R = np.hypot(P[:, 0], P[:, 2]); a = np.arctan2(P[:, 0], P[:, 2]); sg = np.abs(((a / (2 * np.pi) * 12) % 1) - .5) * R * .52; d = np.minimum(np.maximum(np.abs(P[:, 1] - .02) - .13, R - 1.42), np.maximum(np.abs(P[:, 1] - .12) - .13, R - 1.16)); d = np.maximum(d, -np.maximum(np.maximum(sg - .012, 1.17 - R), .1 - P[:, 1])); return smax(d, -(1.28 - .8 * P[:, 0] + .6 * P[:, 2]) * 1 + .05 * fbm(P, 5, 3, 1), .01) + .008 * fbm(P, 6, 4, 223)
    def pil(P): d = np.minimum(box(P, (0, .85, -1.02), (.21, .98, .13), .03), box(P, (0, .20, -1.02), (.34, .14, .22), .03)); d = smax(d, .35 * P[:, 0] + .93 * (P[:, 1] - 1.80) + .06 * fbm(P, 6, 3, 224), .02); d = smin(d, torus(P, (0, .62, -1.02), .235, .035, 1), .01); return d + .008 * fbm(P, 9, 4, 225)
    m = [sc(disc, (-1.5, -.1, -1.5), (1.5, .3, 1.5), .038, 1200, PM, 1.), sc(pil, (-.45, .0, -1.35), (.45, 1.95, -.70), .026, 600, PG, 1.2)]; m += [torus_mesh((0, .80 + i * .035, -1.02), .235, .02, 12, 5, RP, 1., np.diag([1.05, 1., .75])) for i in range(3)] + [tube([(.2, .80, -.90), (.42, .45, -.72), (.62, .28, -.55), (.80, .27, -.62), (.88, .27, -.38), (.70, .28, -.30)], .02, 5, RP, sub=3)]; m += [strip((-.15, .80, -.83), .30, .09, TL, 2, wind=.03)]; out_env('act1_waypoint', m, 1024, 1.3, 80)
@env
def act1_altar():
    r = RS(231); cvf = lambda c: (np.abs(c.N[:, 1]) < .4) * (c.P[:, 1] > .30) * (c.P[:, 1] < .62) * glyphs(np.arctan2(c.P[:, 0], c.P[:, 2]) / (2 * np.pi) * 16, (.62 - c.P[:, 1]) / .32, 31) * .9; SA = stone('alt', (.29, .285, .275), moss=.12, seed=119, carve=cvf); sa = MATS['alt']
    def f(P):
        a = np.arctan2(P[:, 0], P[:, 2]); k = np.cos(((a + np.pi / 8) % (np.pi / 4)) - np.pi / 8); R = np.hypot(P[:, 0], P[:, 2]) * k; y = P[:, 1]; T = lambda y0, y1, r_: np.maximum(np.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2, R - r_); return np.minimum.reduce([T(-.1, .14, 1.12), T(.14, .26, .98), T(.26, .66, .80), T(.66, .74, .90), box(P, (0, .06, 1.12), (.42, .12, .24), .02)]) - .01 + .012 * fbm(P, 5, 4, 232)
    m = [sc(f, (-1.25, -.1, -1.25), (1.25, .82, 1.45), .038, 1400, SA, 1.)]
    m += [lathe([(0, .74), (.16, .74), (.17, .78), (.09, .82), (.08, .90), (.14, .96), (.34, 1.06), (.43, 1.20), (.45, 1.30), (.41, 1.31), (.36, 1.20), (0, 1.12)], 18, BZ, 1.2), lathe([(.37, 1.21), (.25, 1.27), (.12, 1.30), (0, 1.31)], 14, FL, 1.2)]; m += [torus_mesh((s * .47, 1.18, 0), .075, .017, 10, 5, BZ, 1., rot('x', 90)) for s in (-1, 1)]; co = [rockf((np.sin(i * 2.4) * .20 * (i % 3) / 2, 1.30, np.cos(i * 2.4) * .2 * (i % 3) / 2), (.085, .06, .075), 233 + i, 8) for i in range(7)]; CO = stone('coal', (.06, .05, .05), moss=0, ember=1., seed=234, lichen=0, scale=3.); m.append(sc(lambda P: np.minimum.reduce([q(P) for q in co]), (-.35, 1.2, -.35), (.35, 1.42, .35), .018, 260, CO))
    for i, a in enumerate((.6, 1.1, 2.1, 4.2, 5.2, 5.7)): h = (.18, .11, .2, .14, .1, .22)[i]; c = V(np.sin(a) * .74, .74, np.cos(a) * .74); m += [lathe([(.036, 0), (.03, .02), (.027, h), (0, h + .004)], 7, CR).tf(None, c), lathe([(.004, 0), (.015, .022), (.009, .05), (0, .075)], 5, FL).tf(None, c + V(0, h, 0))]
    m += [strip((-.36, .70, .80), .36, .13, TL, 1, wind=.04), strip((.30, .70, .82), .42, .15, CR, 2, wind=.05)]; tufts([(-1.1, 0, .6), (1.1, 0, -.3)], LG, r, 4, .32, .25, None, m); out_env('act1_altar', m, 1024, 1.1, 80)
@env
def act1_coffin():
    CB = wood('cof', (.17, .12, .09), paint=(.055, .035, .032), seed=241, worn=1.); r = RS(242); m = []
    def bx(w0, w1, h0, h1, L, y0, mat, R=None, t=(0, 0, 0), sag=0): 
        Q = np.array([[(w * a * (1 + .10 * (b > .5)), y0 + h * b + (.05 * h * (1 - abs(a)) if b > .5 else 0), z) for a, b in ((1, 0), (1, .8), (.7, 1), (-.7, 1), (-1, .8), (-1, 0))] for z, w, h in ((-L, 0, 0), (-L, w0, h0), (0, (w0 + w1) / 2, (h0 + h1) / 2), (L, w1, h1), (L, 0, 0))]); Q[0, :, 1] = y0 + h0 / 2; Q[-1, :, 1] = y0 + h1 / 2; g = grid(Q, mat, 1., True, False, 35); return planks_attr(g, 2, r.randint(99)).tf(R, t)
    m += [bx(.33, .42, .42, .52, 1.08, .12, CB), bx(.36, .46, .14, .20, 1.16, 0, CB, rot('y', 11) @ rot('z', -9), (.16, .60, .02)), bevelbox((0, .56, 0), (.31, .02, .98), .01, None, BL, .3)] + [beam((0, .06, z), (.5, .06, .07), WD) for z in (-.7, .7)]; ring = paper('cofch', (.10, .045, .035), lambda c: np.maximum(glyphs((c.u - .2) / .6, (c.v - .2) / .6, 77) * (np.abs(c.u - .5) < .3) * (np.abs(c.v - .5) < .3), (np.abs(np.hypot(c.u - .5, c.v - .5) - .42) < .03)), (.48, .32, .12)); m.append(grid(np.array([[(x, y, 1.092) for x in (-.17, .17)] for y in (.53, .19)]), ring, 1.6, flip=True))
    m += [torus_mesh((0, y0, z), 1, .016, 14, 4, RP, .5, np.array([[.45, 0, 0], [0, 0, .30], [0, 1, 0]])) for z, y0 in ()] + [strip((-.2, .74, 1.10), .42, .13, TL, 1, wind=.02), strip((.18, .76, 1.14), .34, .12, TL, 3, wind=.02)]; CH = [[(s * .47, .10, -.45), (s * .40, .62, -.42), (.12, .86, -.40)] for s in (-1, 1)]; m += [tube(q, .02, 5, IR, sub=3) for q in CH]; tufts([(-.55, 0, .6), (.55, 0, -.6)], LG, r, 4, .34, .25, None, m); out_env('act1_coffin', m, 512, .7, 82)
if __name__ == '__main__': run_env(E_)
