"""荒祠村：焚毁屋、祠堂、焦树、草席尸、纸扎作坊。 run.sh env_burnt.py [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_lib import *
from env_town import BB, WICK, HERB, dbl_sheet, bundle, chain, COAL, WATER, CLAY
from env_dungeon import CL_, BONE, skull, IR
E_ = {}
def env(f): E_[f.__name__] = f; return f
CH = wood('char', (.115, .095, .08), dark=(.02, .018, .017), burn=.95, seed=1001, rough=.9); chf = MATS['char']
def chem(c): o = chf(c); n = fbm(c.P, 3.2, 4, 1002); cr = ss(.62, .85, fbm(c.P, 11, 3, 1003, ridge=True)); k = np.clip(cr * ss(.12, .42, n), 0, 1); o['emi'] = np.array([1., .30, .05]) * (k * .95)[:, None]; o['col'] = mix(o['col'], (.9, .35, .1), k * .7); return o
CHE = MT.reg('chare', chem); PLB = plaster('plburn', (.255, .23, .195), peel=.48, seed=1005, soot=.95); ASH = MT.reg('ashm', lambda c: (lambda n, n2, h: dict(col=mix(np.array([.235, .225, .215]) * (1 + .35 * n + .35 * n2)[:, None], (.045, .04, .038), ss(.0, .4, n2 + n * .4 - .02)), rough=np.full(c.n, .96), h=n2 * .010, emi=np.array([1., .28, .05]) * (ss(.8, .95, h) * ss(.2, .45, n) * .7)[:, None]))(fbm(c.P, 2.6, 4, 1006), fbm(c.P, 16, 4, 1007), fbm(c.P, 14, 3, 1008, ridge=True)))
TIB = rtiles('tib', (.105, .10, .10), seed=1009, moss=0, loss=.16); BWC = MT.cloth('shroud', (.42, .39, .32), weave=0, dirtk=.9)
def cpole(a, b, r0, r1, e=False, n=4): return pole(a, b, r0, r1, CHE if e else CH, 6, .02, .9, n)
def ashheap(w, d, h, seed, x0=0., z0=0., tris=260): f = lambda P: ell(P, (x0, -.04, z0), (w, h, d)) + .07 * fbm(P, 3, 4, seed); return sc(f, (x0 - w - .2, -.05, z0 - d - .2), (x0 + w + .2, h + .2, z0 + d + .2), .06, tris, ASH, .6)
def ruinwall(xs, tops, z, T, mat, seed, R=None, t=None, dens=.75):
    """残墙：沿 X，给出各点高度"""
    xs, tops = stepped(np.asarray(xs, float), np.asarray(tops, float), .17, seed, .06); A = [grid(np.array([[(x, h * q, s * (T - .05 * q ** 4)) for x, h in zip(xs, tops)] for q in (-.04, .35, .7, 1)]), mat, dens if s > 0 else dens * .8, False, s < 0) for s in (1, -1)]; A.append(grid(np.array([[(x, h + .03 * (1 - abs(s)), s * (T - .05)) for x, h in zip(xs, tops)] for s in (1, 0, -1)]), mat, dens)); A += [quad((xs[k], tops[k] / 2, z), (0, 0, -s * T), (0, tops[k] / 2, 0), mat, .6) for k, s in ((0, -1), (-1, 1))]
    for a in A[:3]: a.P[:, 2] += z
    return grp(A, R, t)
@env
def burnt_house_a():
    """烧塌的三开间：柱架残立，檩椽塌落，余火未尽"""
    r = RS(1011); W, D = 2.7, 1.9; m = plinth(W + .3, D + .3, .20, SBD, seed=1012); m += ruinwall(np.linspace(-W, W, 7), (2.3, 2.45, 1.9, 1.2, .8, 1.35, .7), -D, .12, PLB, 1013) + ruinwall(np.linspace(-D, D, 5), (2.1, 1.5, 1.0, .55, .35), 0, .12, PLB, 1014, rot('y', -90), (-W, 0, 0)) + ruinwall(np.linspace(0, 1.6, 3), (.55, .9, .3), D, .11, PLB, 1015)
    m += [cpole((x, .1, z), (x + r.uniform(-.1, .1), h, z + r.uniform(-.1, .1)), .085, .06, e) for x, z, h, e in ((-W, D, 2.4, 0), (-.95, D, 2.55, 1), (.95, D, 1.3, 1), (W, D, 2.2, 0), (W, -D, 2.6, 0), (-W, 0, 3.4, 0), (-W, -D, 2.6, 0), (.95, -D, 2.5, 0), (W, 0, 1.7, 1))]
    m += [cpole((-W - .2, 2.5, D), (.2, 2.55, D), .07, .06), cpole((-W - .2, 3.42, 0), (.3, 3.05, .1), .08, .07, 1), cpole((-W, 2.5, -D - .2), (-W, 2.5, D + .2), .06, .06), cpole((-W, 3.4, 0), (-W, 2.45, D + .3), .05, .05), cpole((-W, 3.4, 0), (-W, 2.45, -D - .3), .05, .05), cpole((-1.4, 3.25, .02), (-1.5, 2.45, D + .35), .05, .045), cpole((-1.4, 3.2, 0), (-1.3, 2.35, -D - .2), .05, .045), cpole((.3, 3.05, .1), (1.9, .25, 1.1), .08, .06, 1, 5), cpole((2.6, 2.55, -1.8), (.6, .3, .2), .07, .06, 1, 5), cpole((-.2, 1.5, -1.0), (1.8, .25, -.7), .06, .05), cpole((.4, .28, 1.4), (2.4, .32, .5), .06, .05, 1), cpole((-1.9, .3, .6), (-.6, 1.4, -1.5), .05, .045), cpole((1.2, .3, -1.2), (2.9, .9, .4), .055, .05), cpole((.1, .28, .3), (1.3, .35, 1.9), .05, .04, 1), cpole((-1.6, .3, -.4), (-.2, .3, .9), .05, .04)]
    Q = np.array([[(-2.85 + 1.7 * u - .25 * (1 - v) * u, 3.38 - 1.05 * v * (1.1 - .1 * v) - .30 * u * v, -.05 - 2.25 * v) for u in np.linspace(0, 1, 6)] for v in np.linspace(0, 1, 5)]); m.append(shell(Q, .07, TIB, CH, False, .8, .3, False, 50)); m += [ashheap(1.5, 1.05, .38, 1017, .6, -.1, 380), ashheap(.8, .6, .25, 1018, -1.5, .3, 160)]; m.append(rubble(r, 9, (.2, .4), (2.6, 2.6), (.10, .22), PLB, 300, 1020, flat=.5)); out('burnt_house_a', m, 1024, 2.8, light=[.9, .9, .2, '#ff6a1e', 14, 6], col=[3.0, 2.2], aodist=.8, use='焚毁民居·柱架残立')
@env
def burnt_house_b():
    """整片瓦顶塌坐在残墙上"""
    r = RS(1031); W, D = 2.4, 1.7; m = plinth(W + .25, D + .25, .18, SBD, seed=1032); m += ruinwall(np.linspace(-W, W, 6), (1.0, 1.7, 2.2, 1.9, 1.5, .8), -D, .12, PLB, 1033) + ruinwall(np.linspace(-D, D, 4), (1.3, .9, .7, .6), 0, .12, PLB, 1034, rot('y', -90), (-W, 0, 0)) + ruinwall(np.linspace(-D, D, 4), (.5, .9, 1.4, 1.5), 0, .12, PLB, 1035, rot('y', -90), (W, 0, 0)) + ruinwall(np.linspace(-W, -.9, 3), (.7, 1.1, .6), D, .12, PLB, 1036)
    def sl(u, v): x = -2.9 + 5.8 * u; y = 2.55 - 1.85 * v - .45 * u * v + .10 * np.sin(u * 7) - .55 * np.exp(-((u - .62) ** 2 / .02 + (v - .45) ** 2 / .05)); return (x + .1 * np.sin(v * 5), y, -1.6 + 3.7 * v)
    Q = np.array([[sl(u, v) for u in np.linspace(0, 1, 15)] for v in np.linspace(0, 1, 9)]); g = list(flat_([shell(Q, .09, TIB, CH, False, .85, .3, True, 55)])); hole = lambda P: np.hypot((P[:, 0] - .75) / .62, (P[:, 2] + .05) / .60)
    for k in g[:2]: c = k.P[k.F].mean(1); k.F = k.F[hole(c) > .85 + .25 * np.sin(np.arctan2(c[:, 2], c[:, 0] - .75) * 5)]; k.crease = k.crease[:len(k.F)]
    m += g + [cpole((-2.5, .2, D - .1), (-2.45, 2.0, D - .1), .08, .06), cpole((2.4, .2, -D), (2.6, 2.9, -D - .1), .08, .06, 1), cpole((-2.3, .2, -D), (-2.5, 3.0, -D), .08, .06), cpole((.4, .4, -.5), (1.0, 2.6, .3), .06, .05, 1), cpole((1.1, .3, .4), (.5, 2.3, -.4), .055, .045), cpole((.2, 1.75, .05), (1.5, 1.45, -.15), .05, .05, 1), cpole((-2.7, 2.5, -1.3), (2.9, 2.75, -1.35), .07, .07), cpole((1.6, .1, 2.2), (2.9, .5, 1.4), .06, .05)]; m += ridge(3.1, 2.62, -1.62, S3, .15, x0=-1.2, orn=False, up=.05); m += [ashheap(1.0, .7, .3, 1037, .8, .1, 200)]; q = []
    for i in range(9): q.append(bx((r.uniform(-2.4, 2.4), .05, 2.15 + r.uniform(0, .5)), (.09, .015, .12), TIB, rot('y', r.uniform(0, 90)) @ rot('x', r.uniform(-15, 15)), 1.))
    m += q; out('burnt_house_b', m, 1024, 2.6, light=[.8, 1.6, .2, '#ff6a1e', 12, 5], col=[2.8, 2.1], aodist=.8, use='焚毁民居·塌坐瓦顶')
@env
def burnt_hall():
    """荒祠正堂：未烧尽的祠堂，门扇倒伏，匾歪"""
    W, D = 3.3, 2.3; r = RS(1041); m = plinth(W + .55, D + .75, .55, SBD, seed=1042, steps=(0, 1.1, 2)); y1 = 3.45; xs = [-W, -1.25, 1.25, W]; dk = MT.flat('darkin', (.018, .015, .014), .95, 0.); PLR = plaster('plred', (.27, .085, .06), peel=.42, seed=1043, soot=.55)
    m += [quad((-2.27, 1.9, D - .55), (.95, 0, 0), (0, 1.35, 0), PLR, 1., 3, 3), quad((2.27, 1.9, D - .55), (.95, 0, 0), (0, 1.35, 0), PLR, 1., 3, 3), quad((0, 1.9, -1.2), (1.3, 0, 0), (0, 1.35, 0), dk, .3), quad((-1.25, 1.9, .3), (0, 0, -1.5), (0, 1.35, 0), PLB, .4), quad((1.25, 1.9, .3), (0, 0, 1.5), (0, 1.35, 0), PLB, .4), quad((0, 2.0, -D), (-W, 0, 0), (0, 1.45, 0), PLB, .5, 5, 3)] + [quad((x, 1.95, D - .53), (.42, 0, 0), (0, .5, 0), M_('win_dark'), 1.3) for x in (-2.27, 2.27)]
    P1 = [pole((-W, .55, D), (-W, y1, D), .15, .14, WR, 9, 0, n=2), lathe([(.26, 0), (.27, .10), (.17, .20)], 9, SB, .8).tf(None, (-W, .55, D))]; m += P1; [m.extend(turn(P1, None, (x, 0, z))) for x, z in ((W - 1.25, 0), (W + 1.25, 0), (2 * W, 0), (0, -2 * D), (2 * W, -2 * D))]
    m += [k for s in (-1, 1) for k in endwall(D, .55, y1, W, s, PLB, 5.3)] + [beam((0, y1 - .12, D), (W + .25, .14, .10), WR, dens=.6), beam((0, y1 - .48, D), (W, .08, .07), WB, dens=.6)]
    al = bx((0, 1.0, -.6), (.85, .45, .30), WR, ax=0); m += [al] + [lathe([(.03, 0), (.026, h), (0, h)], 6, CR).tf(None, (x, 1.45, -.5)) for x, h in ((-.6, .18), (.62, .1))] + [bx((x, 1.45 + h, -.72), (.06, h, .02), WB, ax=1) for x, h in ((-.36, .17), (-.18, .2), (0, .24), (.2, .19), (.38, .15))]
    def hh(P): return np.minimum(np.hypot((P[:, 0] + 1.7) / .85, (P[:, 2] - 1.5) / .60), np.hypot((P[:, 0] - 2.6) / .5, (P[:, 2] + 1.2) / .7))
    R_ = gable(8.0, D + 1.25, 6.0, 2.35, up=.55, mat=rtiles('tih', (.12, .125, .125), seed=1044, moss=.36, loss=.08), th=.1, dens=.62, nu=21, nv=9, step=.55, rh=.24); 
    for k in R_[:2]: c = k.P[k.F].mean(1); q = hh(c) > .8 + .25 * np.sin(np.arctan2(c[:, 2], c[:, 0]) * 9 + c[:, 0] * 6); k.F = k.F[q]; k.crease = k.crease[q]
    m += R_ + [cpole((-3.0 + i * .62, 5.2, .6), (-3.05 + i * .62, 3.75, D + .9), .045, .04, 0, 2) for i in range(4)] + [cpole((-3.4, 4.35, 1.5), (-.6, 4.35, 1.5), .06, .06, 0, 2)]
    m += grp([quad((0, 0, .04), (.72, 0, 0), (0, .34, .06), plaque('pq_ci', '祠', base=(.055, .05, .05), ink=(.60, .44, .19), worn=.9), 1.3), bx((0, 0, 0), (.77, .39, .03), WB, rot('x', 9), .5)], rot('z', -11), (.05, 3.02, D + .20)); m += grp([quad((0, 0, 0), (.42, 0, 0), (0, 1.15, 0), lattice('doorbrk', 0., 4, 9, kind=1, torn=.35, col=(.34, .30, .24)), 1.2), bx((0, 0, -.03), (.45, 1.18, .025), WR, ax=1, dens=.6)], rot('y', 24) @ rot('x', -84), (.55, .64, D + .1))
    m += [strip((-1.9, y1 - .5, D + .12), 1.3, .34, CR, 1, wind=.08, n=8), strip((1.9, y1 - .5, D + .12), .8, .34, CR, 2, wind=.10, n=8)] + lampion((-.95, 2.35, D + .25), 1.35, paper('whlan', (.50, .47, .40), lambda c: zi('奠', ((c.u * 2) % 1 - .2) / .6, (c.v - .2) / .6) * (np.abs(c.v - .5) < .31), (.07, .06, .06)), nu=12); tufts([(-3.7, 0, 3.2), (3.5, 0, 3.1), (1.8, 0, 3.5), (-1.7, 0, 3.6), (3.9, 0, -1)], LG, r, 5, .5, .34, None, m)
    out('burnt_hall', m, 1024, 3.8, col=[3.7, 2.7], tall=True, aodist=.8, light=[0, 1.7, -.2, '#8fd0a0', 8, 5], use='荒祠正堂，台基高 .55，正面 +Z')
def burnttree(name, seed, H, lean, glow, use):
    r = RS(seed); T = np.array([(0, -.15, 0), (lean * .3, H * .30, .05), (lean * .55, H * .62, -.08), (lean * 1.1, H, .10)]); R = np.array([.34, .24, .18, .07]); bk = MATS['char']; rt = [[(np.sin(a) * .15, .2, np.cos(a) * .15), (np.sin(a) * .5, .03, np.cos(a) * .5), (np.sin(a + .3) * .85, -.10, np.cos(a + .3) * .85)] for a in (0, 1.4, 2.7, 4.1, 5.3)]
    def f(P):
        d = path(P, T, R, .06)
        for q in rt: d = smin(d, path(P, q, [.13, .09, .03], .04), .10)
        a = np.arctan2(P[:, 0], P[:, 2]); return d + .02 * np.sin(a * 6 + P[:, 1] * 3) + .03 * fbm(P * V(1, .3, 1), 6, 3, seed)
    m = [sc(f, (-1.2 + min(0, lean), -.15, -1.1), (1.2 + max(0, lean), H + .1, 1.1), .045, 900, CHE if glow else CH, .8)]; tips = []
    for i, t in enumerate((.42, .55, .68, .82, .95)): p = catmull(T, [t])[0]; a = i * 2.3 + seed; branchy(p, (np.sin(a), .55, np.cos(a)), .12 * (1.2 - t), 1.45 * (1.25 - t * .5), 1, CHE if glow and i < 3 else CH, r, m, tips, 5, .12, .8, .7)
    m.append(ashheap(.8, .7, .12, seed + 1, tris=140)); out(name, m, 512, .32, light=[0, H * .35, .3, '#ff6a1e', 8, 4] if glow else None, tall=True, sway=.05, use=use)
@env
def burnt_tree_a(): burnttree('burnt_tree_a', 1051, 4.2, .7, True, '焦树·余火')
@env
def burnt_tree_b(): burnttree('burnt_tree_b', 1057, 3.2, -.9, False, '焦树·断')
MATT = M_('wick')
def matcorpse(x, z, yaw, seed, foot=True):
    r = RS(seed); a = np.linspace(0, 2 * np.pi, 12, endpoint=False); Q = np.array([[(np.cos(q) * R * 1.15, max(.0, .15 + np.sin(q) * R * .72), zz) for q in a] for zz, R in ((-.86, .06), (-.85, .17), (-.55, .235), (-.1, .25), (.35, .215), (.68, .19), (.70, .10))]); g = grid(Q, WICK, 1., True, False, 60); m = [g] + [torus_mesh((0, .15, zz), rr, .014, 12, 4, RP, 1., rot('x', 90) @ np.diag([1.13, 1., .74])) for zz, rr in ((-.5, .245), (.1, .238), (.5, .21))]; SKN = M_('foot') if 'foot' in MATS else MT.flat('foot', (.24, .24, .21), .8, 0., var=.4)
    if foot: m += [tube([(x_, .15, .62), (x_ * 1.2, .16, .84), (x_ * 1.35, .27, .90)], [.045, .037, .026], 6, SKN, sub=2) for x_ in (-.07, .08)]
    return grp(m, rot('y', yaw), (x, 0, z))
@env
def burnt_corpse_mat():
    m = matcorpse(0, 0, 0, 1061) + [strip((.0, .335, -.3), .01, .10, TL, 1)] if False else matcorpse(0, 0, 0, 1061); TG = paper('toetag', (.58, .53, .42), lambda c: zi('名', (c.u - .15) / .7, (c.v - .15) / .5), (.10, .08, .07)); m += [quad((.02, .335, -.28), (.09, 0, .02), (0, -.02, .14), TG, 1.8), lathe([(.03, 0), (.045, .015), (.085, .06), (.07, .06), (0, .02)], 9, MT.flat('bowl3', (.33, .31, .27), .5, 0., var=.4), 1.4).tf(None, (.1, .0, -1.12))] + [tube([(.1 + dx, .03, -1.12), (.1 + dx * 1.6, .26, -1.13)], .006, 3, CR) for dx in (-.03, 0, .03)]; m.append(sc(lambda P: ell(P, (0, -.02, 0), (.42, .035, 1.0)) + .03 * fbm(P, 6, 3, 1062), (-.6, -.03, -1.2), (.6, .05, 1.2), .05, 90, ASH, .6)); out('burnt_corpse_mat', m, 256, .4, use='草席裹尸(单)，长轴 Z')
PCOL = lambda nm, col, ink=None, inkc=(.09, .06, .05): paper(nm, col, ink, inkc)
def horsef(P):
    Q = mirX(P); d = ell(P, (0, .92, 0), (.23, .25, .52)); d = smin(d, ell(P, (0, .97, -.36), (.23, .25, .26)), .05); d = smin(d, path(P, [(0, 1.05, .38), (0, 1.38, .60), (0, 1.55, .70)], [.17, .12, .10], .04), .05); d = smin(d, path(P, [(0, 1.56, .70), (0, 1.40, .98)], [.105, .06], .02), .03); d = smin(d, cap(Q, (.05, 1.63, .66), (.06, 1.77, .64), .03, .008), .015)
    for z in (.36, -.42): d = smin(d, path(Q, [(.13, .78, z), (.145, .40, z + .02), (.145, .03, z)], [.09, .055, .05], .02), .03)
    return d
@env
def burnt_paper_horse():
    """纸马：糊纸骨架，眼未点；一角烧焦"""
    def hf(c):
        n = fbm(c.P, 5, 4, 1081); n2 = fbm(c.P, 26, 3, 1082); b = np.array([.56, .53, .46]) * (1 + .15 * n + .1 * n2)[:, None]; a = np.abs((c.P[:, 1] * 4.5 + .3 * np.sin(c.P[:, 2] * 6)) % 1 - .5); b = b * (1 - .16 * ss(.06, .02, a))[:, None]; sad = (np.abs(c.P[:, 2] + .02) < .24) * (c.P[:, 1] > .82); b = mix(b, (.42, .07, .045), sad); ed = sad * ss(.03, .018, np.abs(np.abs(c.P[:, 2] + .02) - .215)); b = mix(b, (.60, .45, .18), ed); br = ss(.02, .012, np.abs(c.P[:, 2] - .80)) * (c.P[:, 1] > 1.3) + ss(.02, .012, np.abs(c.P[:, 1] - 1.30)) * (c.P[:, 2] > .4); b = mix(b, (.42, .07, .045), np.clip(br, 0, 1)); ck = np.hypot(np.abs(c.P[:, 0]) - .09, (c.P[:, 1] - 1.47)) + np.abs(c.P[:, 2] - .84) * .6; b = mix(b, (.60, .17, .13), ss(.07, .04, ck) * .8); q = ss(.0, .35, fbm(c.P, 3, 4, 1083) - (c.P[:, 2] + .15) * .8 - .15); b = mix(b, (.035, .03, .028), q); e = ss(.35, .5, q) * ss(.75, .55, q); return dict(col=b, rough=np.full(c.n, .88), h=n2 * .002 - ss(.06, .02, a) * .003, emi=np.array([1., .35, .08]) * (e * .8 * ss(0, .3, n))[:, None])
    HM = MT.reg('phorse', hf); m = [sc(horsef, (-.32, -.03, -.72), (.32, 1.82, 1.1), .036, 1000, HM, 1.)]; MN = PCOL('mane', (.10, .09, .09)); m += [strip((0, 1.74 - i * .10, .60 - i * .055), .24, .10, MN, i, V(0, .3, 1), .1, 4) for i in range(6)] + [strip((0, 1.08, -.62), .75, .16, MN, 2, wind=-.3, n=6)] + [bx((0, .02, 0), (.24, .02, .62), WD, ax=2, dens=.6)]; out('burnt_paper_horse', m, 512, .55, col=[.3, .7], use='纸马，头朝 +Z')
def frameman(P0=(0, 0, 0)):
    """半成品纸人竹骨"""
    c = V(*P0); m = []; J = dict(h=(0, .85, 0), c=(0, 1.18, 0), n=(0, 1.38, 0)); m += [tube([c + V(0, .05, 0), c + V(0, .85, 0), c + V(0, 1.42, 0)], .014, 4, BB, 1.)]
    for y, rr, k in ((.55, .30, 1.), (.75, .23, 1), (.95, .17, 1), (1.12, .20, .8), (1.28, .17, .7), (.30, .34, 1.)): m.append(torus_mesh(c + V(0, y, 0), rr, .009, 10, 3, BB, 1., np.diag([1, 1, k])))
    m += [tube([c + V(np.sin(a) * .34, .30, np.cos(a) * .34), c + V(np.sin(a) * .17, .95, np.cos(a) * .17), c + V(np.sin(a) * .16, 1.28, np.cos(a) * .12)], .008, 3, BB) for a in np.arange(6) * 1.047]; m += [torus_mesh(c + V(0, 1.55, 0), .11, .008, 10, 3, BB), torus_mesh(c + V(0, 1.55, 0), .11, .008, 10, 3, BB, 1., rot('x', 90)), torus_mesh(c + V(0, 1.55, 0), .11, .008, 10, 3, BB, 1., rot('z', 90))]; m += [tube([c + V(s * .17, 1.28, 0), c + V(s * .42, 1.12, .12), c + V(s * .50, .92, .30)], .010, 4, BB) for s in (-1, 1)]; return m
PFACE = lambda nm: MT.reg(nm, lambda c: (lambda x, y, n: (lambda b: dict(col=b, rough=np.full(c.n, .85)))(mix(mix(mix(mix(np.array([.60, .57, .50]) * (1 + .12 * n)[:, None], (.62, .16, .13), ss(1., .6, np.hypot((np.abs(x) - .22) / .11, (y - .10) / .09)) * .8), (.05, .04, .04), np.clip(ss(.025, .012, np.abs(y + .10 + .5 * (np.abs(x) - .17) ** 2 * 4)) * (np.abs(x) > .07) * (np.abs(x) < .28) + ss(.02, .010, np.abs(y + .02 - .10 * np.abs(np.abs(x) - .17))) * (np.abs(x) > .09) * (np.abs(x) < .25), 0, 1)), (.50, .05, .04), ss(1., .8, np.hypot(x / .065, (y - .235) / .03))), (.05, .045, .045), ss(-.27, -.31, y - .10 * np.abs(x)))))(c.u - .5, c.v - .52, fbm(c.P, 9, 3, 1091)))
FACE = PFACE('pface')
@env
def burnt_paper_frame():
    m = frameman(); PW = paper('pskin', (.54, .50, .42)); r = RS(1092)
    for a0, a1, y0, y1, r0, r1 in ((-1.1, .5, .30, .95, .345, .175), (1.6, 2.6, .5, 1.25, .31, .165)): a = np.linspace(a0, a1, 5); m.append(dbl(grid(np.array([[(np.sin(q) * lerp(r0, r1, t) * 1.02, lerp(y0, y1, t) + .03 * np.sin(q * 9), np.cos(q) * lerp(r0, r1, t) * 1.02) for q in a] for t in (0, .5, 1)]), PW, 1.4)))
    x = np.linspace(-1, 1, 4); m.append(dbl(grid(np.array([[(a * .105, 1.55 - b * .125, .06 + .06 * (1 - a * a) * (1 - .5 * b * b)) for a in x] for b in x]), FACE, 2.4, False, True))); m += [bx((0, .03, 0), (.30, .03, .30), WD, dens=.6)] + [strip((.50, .92, .30), .32, .16, PW, 2, wind=.04)]; out('burnt_paper_frame', m, 256, .35, use='半糊的纸人竹骨，眼未点')
@env
def burnt_paper_bench():
    """扎纸作坊案：糊桶、剪、彩纸卷、一排未点睛的脸"""
    r = RS(1111); m = [bx((0, .78, -.22 + i * .22), (1.05, .035, .105), WD, rot('y', r.uniform(-.8, .8)), .9, 'xXYzZ', ax=0) for i in range(3)]; L1 = [bx((-.92, .38, .26), (.045, .38, .045), WD, ax=1, faces='xXzZ')]; m += L1 + turn(L1, None, (1.84, 0, 0)) + turn(L1, None, (0, 0, -.52)) + turn(L1, None, (1.84, 0, -.52)) + [bx((0, .22, 0), (.92, .025, .025), WD, ax=0)]; F1 = [quad((0, 0, 0), (.10, 0, 0), (0, 0, -.13), FACE, 2.2)]; f0 = None
    for i, (x, z, a) in enumerate(((-.72, .12, 8), (-.44, .15, -6), (-.16, .10, 14), (.12, .16, -3), (-.58, -.18, 30))):
        if f0 is None: f0 = grp(F1, rot('y', a), (x, .830, z)); m += f0; a0, p0 = a, V(x, .830, z)
        else: m += turn(f0, rot('y', a - a0), V(x, .822 + .002 * i, z) - p0, p0)
    COLS = ((.44, .08, .05), (.14, .30, .25), (.55, .43, .17), (.12, .17, .25), (.55, .52, .45)); m += [lathe([(0, -.32), (.035, -.32), (.035, .32), (0, .32)], 7, paper('roll%d' % i, COLS[i]), 1.1).tf(rot('z', 90) @ rot('x', 90 if False else 0), (.62 + .02 * i, .85 + (.06 if i > 2 else 0), -.24 + .075 * (i % 3) + (.035 if i > 2 else 0))) for i in range(5)]
    m += [lathe([(0, 0), (.09, 0), (.115, .16), (.10, .16), (.09, .09), (0, .09)], 10, WD, 1.2).tf(None, (.52, .815, .16)), pole((.52, .9, .16), (.60, 1.12, .20), .010, .013, BB, 4), bx((.86, .83, .18), (.09, .006, .014), IR, rot('y', 35), 1.5), bx((.86, .835, .18), (.09, .006, .014), IR, rot('y', 62), 1.5)]; m += [pole((x, .0, .62 + z), (x + .3, 1.5 + .1 * i, -.42), .014, .010, BB, 4) for i, (x, z) in enumerate(())] + basket((-.55, .0, .75), .26, .28, WICK, 10) + [tube([(-.55 + dx, .1, .75 + dz), (-.55 + dx * 2.4, .85, .75 + dz * 2.0)], .010, 3, BB) for dx, dz in ((.08, .02), (-.09, .04), (.02, -.08), (.05, .09), (-.04, -.05))]
    m += [quad((.35 + r.uniform(-.5, .5), .012 + .002 * i, .75 + r.uniform(-.2, .3)), rot('y', 40 * i) @ V(.11, 0, 0), rot('y', 40 * i) @ V(0, 0, -.14), paper('scr%d' % (i % 3), COLS[(0, 2, 4)[i % 3]]), 1.) for i in range(6)] + [lathe([(.03, 0), (.026, .10), (0, .10)], 6, CR).tf(None, (.28, .815, -.2)), lathe([(.004, 0), (.014, .022), (.008, .05), (0, .07)], 5, FL).tf(None, (.28, .915, -.2))]; out('burnt_paper_bench', m, 512, .9, light=[.28, 1.1, -.1, '#ff9a48', 7, 4], col=[1.05, .4], use='扎纸案')
@env
def burnt_paper_rack():
    """晾纸人架：四件纸衣与面具成排吊着"""
    P1 = [pole((-1.45, -.05, -.3), (-1.4, 2.05, .02), .035, .03, BB, 6), pole((-1.45, -.05, .3), (-1.4, 2.05, -.02), .035, .03, BB, 6)]; m = P1 + turn(P1, rot('y', 180)) + [pole((-1.65, 1.95, 0), (1.65, 1.97, 0), .03, .028, BB, 6)]; COLS = ((.42, .075, .05), (.13, .27, .23), (.50, .47, .40), (.42, .075, .05))
    for i, x in enumerate((-1.0, -.34, .34, 1.0)):
        PM = MT.reg('robe%d' % i, (lambda col, i: lambda c: (lambda n, X, y: dict(col=mix(mix(np.array(col) * (1 + .2 * n)[:, None], (.58, .45, .18), np.clip(ss(.02, .012, np.abs(y - .92)) + ss(.03, .02, np.abs(X - .06 * (1 - y) * 3)) * (y < .42) + motif(CLOUD, X / .5 * 1.5 + .5, y * 4) * (y > .55) * (y < .86) * .7, 0, 1)), (.03, .026, .024), ss(.1, .3, n + (y - .75) * (1.2 if i % 2 else .3))), rough=np.full(c.n, .88)))(fbm(c.P, 5, 4, 1120 + i), c.u - .5, c.v))(COLS[i], i)); y0 = 1.52; prof = [(0, .10), (.08, .24), (.16, .30), (.30, .16), (.55, .19), (.95, .27)]; ph = i * 1.3; Q = np.array([[(x + a * w, y0 - t, .05 * np.sin(a * 4 + ph) * t + .04 * np.sin(ph)) for a in np.linspace(-1, 1, 7)] for t, w in prof]); m.append(dbl(grid(Q, PM, 1.2, False, True))); m += [tube([(x, 1.95, 0), (x, 1.54, .02)], .006, 3, RP)]; q = np.linspace(-1, 1, 4); fz = .05; Rm = rot('y', (12, -20, 6, -8)[i]) @ rot('x', 10); G = np.array([[Rm @ V(a * .10, -b * .125, fz * (1 - a * a) * (1 - .4 * b * b)) + V(x, 1.66, .04) for a in q] for b in q]); fk = dbl(grid(G, FACE, 2.2, False, True)); fk.share = None if i == 0 else fm; fm = fk if i == 0 else fm; m.append(fk)
    out('burnt_paper_rack', m, 512, .9, col=[1.5, .3], sway=.15, use='晾纸人架(纸衣+面具)')
@env
def burnt_bell():
    """村口警钟：木架铜钟，绳断"""
    r = RS(1141); m = [cpole((s * 1.0, -.1, 0), (s * .92, 2.75, 0), .11, .09, s > 0) for s in (-1, 1)] + [cpole((-1.35, 2.62, 0), (1.35, 2.66, 0), .10, .10)] + [cpole((s * .96, .05, q), (s * .94, 1.15, 0), .06, .05) for s in (-1, 1) for q in (-.75, .75)]; BL_ = MT.metal('bellb', (.27, .215, .125), wear=(.58, .46, .26), patina=(.12, .24, .19), art=KEY, arts=.10, artd=.003); m += [lathe([(.34, 0), (.42, .0), (.43, .05), (.385, .18), (.35, .45), (.315, .72), (.24, .86), (.10, .92), (0, .93)], 18, BL_, 1.2, 45).tf(rot('z', 5), (0, 1.40, 0)), lathe([(0, .55), (.24, .55), (.33, .04)], 14, BL, .4).tf(rot('z', 5), (0, 1.40, 0)), torus_mesh((-.08, 2.38, 0), .075, .025, 10, 5, BL_, 1., rot('x', 90))] + [tube([(-.08, 2.42, 0), (-.05, 2.62, 0)], .03, 5, RP)]
    m += [pole((.55, 1.75, .55), (.62, 1.55, -.55), .06, .06, WD, 7), tube([(.55, 1.75, .3), (.52, 2.62, .02)], .012, 3, RP), tube([(.6, 1.6, -.3), (.55, 2.62, -.02)], .012, 3, RP), strip((-.55, 2.55, .11), .7, .16, CR, 1, wind=.08), quad((-.02, 1.92, .345), (.085, .006, 0), (0, .17, .02), TL, 1.8)]; m.append(rubble(r, 7, (-1.3, -.5), (1.2, .7), (.07, .15), S2, 160, 1143)); out('burnt_bell', m, 512, .5, colliders=[[-.96, 0, .15, .4], [.96, 0, .15, .4]], col=[1.1, .3], tall=True, use='村口警钟(任务件 village_bell)')
@env
def burnt_debris():
    r = RS(1151); m = [ashheap(1.0, .75, .20, 1152, tris=220)]
    for i in range(8): a = r.uniform(0, 3.14); c = V(r.uniform(-.5, .5), .14 + .07 * i, r.uniform(-.35, .35)); d = V(np.cos(a), r.uniform(-.15, .15), np.sin(a)) * r.uniform(.5, 1.05); m.append(cpole(c - d, c + d, .055, .045, i % 3 == 0, 3))
    m += [bx((r.uniform(-.9, .9), .06 + .03 * r.rand(), r.uniform(-.7, .7)), (.09, .014, .12), TIB, rot('y', r.uniform(0, 180)) @ rot('x', r.uniform(-25, 25)), 1.) for i in range(12)]; out('burnt_debris', m, 512, .8, light=[0, .5, 0, '#ff6a1e', 7, 4], col=.7, use='焦梁堆，余火')
@env
def burnt_pailou():
    """村口白幡丧门：竹扎，挂奠灯"""
    r = RS(1171); m = [pole((s * 1.75, -.1, 0), (s * 1.7, 3.6, 0), .06, .045, BB, 7, .015) for s in (-1, 1)] + [pole((-2.1, 3.05, 0), (2.1, 3.1, 0), .045, .04, BB, 6), pole((-1.95, 2.55, 0), (1.95, 2.58, 0), .04, .035, BB, 6)] + [pole((s * 1.75, .9, 0), (s * 1.3, .0, .5), .035, .03, BB, 5) for s in (-1, 1)]; WLN = paper('whlan2', (.60, .56, .46), lambda c: zi('奠', ((c.u * 2) % 1 - .2) / .6, (c.v - .2) / .6) * (np.abs(c.v - .5) < .31), (.07, .06, .06), emi=lambda c_, b: b * np.array([.8, .85, .75]) * (.55 * (1 - .5 * np.abs(c_.v * 2 - 1) ** 2))[:, None])
    for s in (-1, 1): m += lampion((s * 1.2, 2.05, .02), 1.35, WLN, tas=False, nu=12) + [tube([(s * 1.2, 2.56, 0), (s * 1.2, 2.44, .02)], .008, 3, RP)]
    m += [dbl_sheet([[(x, 3.05 - t * .55 - .16 * np.sin(np.pi * (((x + 1.7) / .85) % 1)) * t, .05 + .03 * np.sin(x * 7)) for x in np.linspace(-1.7, 1.7, 17)] for t in (0, .5, 1)], M_('shroud'), .9)] + [quad((0, 2.80, .10), (.40, 0, 0), (0, .20, .02), paper('dianb', (.60, .56, .46), lambda c: zi('奠', (c.u - .27) / .46, (c.v - .06) / .88), (.07, .06, .06)), 1.5)] + [strip((x, 2.55 if abs(x) < 1.8 else 3.05, .05), l, .13, WP, i, wind=.10, n=7) for i, (x, l) in enumerate(((-1.95, 2.0), (1.95, 1.8), (-.6, .9), (.55, .7), (-1.62, 1.4), (1.6, 1.5)))]
    out('burnt_pailou', m, 512, .3, light=[[-1.2, 2.0, .4, '#cfe6d8', 9, 5], [1.2, 2.0, .4, '#cfe6d8', 9, 5]], colliders=[[-1.75, 0, .15, .2], [1.75, 0, .15, .2]], tall=True, sway=.1, use='白幡丧门，净宽 3.2')
if __name__ == '__main__': run(E_)
