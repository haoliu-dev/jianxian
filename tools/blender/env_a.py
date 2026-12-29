"""幕一场景件 A：植被、岩石、村野小件。 run.sh env_a.py [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_kit import *
E_ = {}
def env(f): E_[f.__name__] = f; return f
RS = np.random.RandomState
ST = lambda **k: stone('st_grey', **k) if 'st_grey' not in MATS else M_('st_grey')
def leafmats():
    r = RS(3); S = []
    for t in np.linspace(.05, .97, 26):          # 松枝：主枝 + 侧枝，每枝密生针叶
        for sd in (-1, 1):
            L = .40 * np.sin(np.pi * min(1, t * .8 + .18)) + .05; a = np.radians(52 - 25 * t); x0, y0 = .5, t * .8; x1, y1 = x0 + sd * L * np.sin(a), y0 + L * np.cos(a) * .62
            for q in np.linspace(.0, 1, 9): bx, by = lerp(x0, x1, q), lerp(y0, y1, q); an = np.arctan2(sd * np.sin(a), np.cos(a)) + r.uniform(-.75, .75); l = r.uniform(.09, .15); S.append([bx, by, np.clip(bx + np.sin(an) * l, .01, .99), min(.99, by + np.cos(an) * l), .0075, 0, r.uniform(.45, 1.1) * (.65 + .4 * q), r.rand() ** 2])
    r.shuffle(S); S = [[.5, 0, .5, .8, .016, 0, .35, 0]] + S
    cards('pine_n', strokes(S, 1.), (.085, .13, .085), (.15, .20, .095), (.30, .22, .10), 301)
    r = RS(5); S = []
    def twig(x, y, a, l, d):
        x1, y1 = x + np.sin(a) * l, y + np.cos(a) * l; S.append([x, y, x1, y1, .008 * (1 + d), 0, .45, 1.3])
        for q in np.linspace(.25, 1, 5 + 2 * d):
            for sd in (-1, 1): bx, by = lerp(x, x1, q), lerp(y, y1, q); an = a + sd * r.uniform(.5, 1.1); ll = r.uniform(.09, .15); S.append([bx, by, np.clip(bx + np.sin(an) * ll, .01, .99), np.clip(by + np.cos(an) * ll, 0, .99), ll * .26, 1, r.uniform(.5, 1.1), r.rand() ** 2.2])
        if d: [twig(lerp(x, x1, q), lerp(y, y1, q), a + sd * r.uniform(.45, .8), l * .55, d - 1) for q in (.25, .5, .75) for sd in (-1, 1)]
    twig(.5, 0, 0, .82, 1); S.sort(key=lambda s: s[5]); cards('bush_l', strokes(S, 1.), (.12, .15, .085), (.22, .20, .10), (.34, .15, .07), 303)
    S = [[.18, 0, .18, .98, .008, 0, .5, .6]]
    for t in np.linspace(.06, .97, 24):
        L = .175 * np.sin(np.pi * min(1, .18 + t * .85)) + .01
        for sd in (-1, 1): S.append([.18, t - .01, .18 + sd * L, t + L * .35, .021 * (1 - .45 * t), 1, r.uniform(.7, 1.05), t * .7 * r.rand()])
    cards('fern_l', strokes(S, .36), (.10, .155, .075), (.19, .22, .09), (.35, .24, .10), 305)
    cards('grass_l', strokes(blades(RS(7), 18, .7), .7), (.14, .165, .085), (.27, .245, .13), (.38, .31, .17), 307)
    cards('rice_l', strokes(blades(RS(9), 15, .5, .013, .55, .8), .5), (.27, .23, .12), (.42, .34, .17), (.55, .42, .20), 309)
leafmats()
S1 = stone('st1', (.30, .305, .295)); S2 = stone('st2', (.33, .32, .30), moss=.22, scale=1.5, seed=107); BK = bark('bk1', moss=.36, red=.45); BK2 = bark('bk2', (.27, .245, .22), (.07, .062, .058), .16, 143, plate=1.5); WD = wood('wd1'); WD2 = wood('wd2', (.33, .27, .20), moss=.22, seed=125); RP = rope(); SO = soil('soil1'); LG = M_('grass_l')
@env
def act1_pine():
    r = RS(11); T = np.array([(0, -.15, 0), (.12, .7, .05), (-.22, 1.6, .16), (-.55, 2.6, .05), (-.15, 3.6, -.22), (.55, 4.5, -.12), (.62, 5.4, .1)]); R = [.40, .31, .27, .235, .19, .13, .07]; Tc = catmull(T, np.linspace(0, 1, 19)); Rc = interp(np.linspace(0, 1, 7), R, np.linspace(0, 1, 19)); roots = [[(0, .28, 0), (np.sin(a) * .5, .06, np.cos(a) * .5), (np.sin(a + .3) * .95, -.10, np.cos(a + .3) * .95)] for a in (.3, 1.5, 2.7, 3.9, 5.2)]
    B = [(5, 1.2, 1.75, .10), (7, 4.4, 1.9, .12), (9, 2.4, 1.5, .08), (11, .1, 1.45, .09), (12, 3.6, 1.5, .08), (14, 5.4, 1.15, .06), (15, 1.9, 1.35, .06)]      # 段,方位,长,升
    br = []
    for i, a, l, u in B: p = Tc[i]; d = V(np.sin(a), 0, np.cos(a)); q = V(d[2], 0, -d[0]); br.append(([p, p + d * l * .35 + V(0, .22, 0) + q * .12, p + d * l * .7 + V(0, .05 + u, 0) - q * .10, p + d * l + V(0, .18 + u, 0)], Rc[i] * .42))
    def f(P):
        d = path(P, Tc, Rc, .05)
        for q in roots: d = smin(d, path(P, q, [.17, .12, .05], .05), .14)
        for p, w in br: d = smin(d, cap(P, p[0], p[1], w * 1.2, w * .8), .10)
        a = np.arctan2(P[:, 0], P[:, 2]); return smax(d, -sphere(P, V(-.12, 1.65, .43), .10), .05) + .028 * fbm(P * np.array([1, .35, 1]), 5., 3, 12)
    m = [sc(f, (-1.6, -.2, -1.6), (1.6, 5.6, 1.6), .055, 1900, BK, .55)]; mst = None; PN = M_('pine_n'); pads = []
    for p, w in br:
        c = catmull(np.array(p), np.linspace(0, 1, 7)); m.append(tube(c[2:], np.linspace(w * .85, w * .25, 5), 6, BK, .5)); pads.append((c[-1], 1.12)); pads.append((c[4] + V(0, .24, 0), .78))
    pads += [(Tc[-1] + V(0, .20, 0), 1.10), (Tc[-1] + V(.45, -.15, .5), .8), (Tc[-1] + V(-.5, -.25, -.3), .85)]
    for c, s in pads:
        k = int(9 + 4 * s); ph = r.rand() * 6
        for lay, (tilt, rr, hh) in enumerate(((.10, .10, .95), (.42, .05, .72), (.95, .02, .5))):
            for i in range(max(4, k - lay * 4)):
                a = ph + lay + i / max(4, k - lay * 4) * 6.283 + r.uniform(-.2, .2); d = V(np.sin(a), 0, np.cos(a)); roll = r.uniform(-.35, .35); q = card(c + d * rr + V(0, lay * .06, 0), V(d[2], roll, -d[0]), d + V(0, tilt + r.uniform(-.1, .15), 0), .74 * s, hh * s * r.uniform(.85, 1.1), PN, 3, .16, mst, dens=1.6); N = unit((q.P - c) * V(.9, .5, .9) / s + V(0, .55, 0)); q = dbl(q, N); mst = mst or q; m.append(q)
    for i in range(4): a = i * 1.7 + .5; m.append(nosdf(inst(m[0], None, (0, 0, 0))) if False else None)
    out_env('act1_pine', m, 1024, .45, 80, ao=.45)
@env
def act1_dead_tree():
    r = RS(23); T = np.array([(0, -.12, 0), (-.08, .55, .06), (.16, 1.25, .02), (.02, 1.95, -.12)]); R = [.33, .235, .20, .17]; roots = [[(0, .22, 0), (np.sin(a) * .42, .05, np.cos(a) * .42), (np.sin(a - .4) * .85, -.09, np.cos(a - .4) * .85)] for a in (0, 1.3, 2.4, 3.8, 5.1)]; A1 = [(.02, 1.95, -.12), (.42, 2.5, -.02), (.62, 3.1, .12)]; A2 = [(.02, 1.9, -.12), (-.42, 2.35, -.30), (-.85, 2.75, -.22)]
    def f(P):
        d = path(P, T, R, .06)
        for q in roots: d = smin(d, path(P, q, [.13, .10, .04], .05), .12)
        d = smin(smin(d, path(P, A1, [.14, .11, .085], .05), .08), path(P, A2, [.12, .09, .07], .05), .08); tw = np.arctan2(P[:, 0], P[:, 2]) * 5 + P[:, 1] * 4; d = d + .016 * np.sin(tw); return smax(d, -ell(P, (.16, 1.02, .22), (.075, .17, .11)), .05) + .025 * fbm(P * np.array([1, .3, 1]), 6., 3, 14)
    m = [sc(f, (-1.2, -.15, -1.2), (1.2, 3.2, 1.2), .042, 1500, BK2, .7)]; tips = []
    branchy((.60, 3.0, .11), (.25, 1, .15), .085, 1.15, 2, BK2, r, m, tips, 6, .12); branchy((-.82, 2.72, -.22), (-.9, .5, .1), .07, 1.15, 2, BK2, r, m, tips, 6, .10); branchy((.40, 2.45, -.02), (.7, .4, -.75), .06, 1.0, 1, BK2, r, m, tips, 5, .1); branchy((-.1, 1.5, .1), (-.6, .4, .8), .055, .85, 1, BK2, r, m, tips, 5, .1)
    CL = MT.cloth('rag', (.40, .12, .08), weave=0, dirtk=.8); TL = paper('tali', (.60, .50, .30), lambda c: glyphs(c.u * 1.0, c.v * 4., 5) * (np.abs(c.u - .5) < .4))
    for i, k in enumerate((3, 9, 15, 20)):
        if k < len(tips): p = tips[k][0]; l = r.uniform(.45, .8); m.append(dbl(ribbon([p, p + V(.05, -l * .5, .05), p + V(-.03, -l, .02)], .075, 6, CL if i % 2 else TL, None, (0, 0, 1), dens=1.3, cross=2) if False else grid(np.array([[p + V(x, -l * t, .06 * np.sin(t * 5 + i)) for x in (-.04, .04)] for t in np.linspace(0, 1, 6)]), CL if i % 2 else TL, 1.6)))
    out_env('act1_dead_tree', m, 1024, .4, 80, ao=.5)
@env
def act1_rock_big():
    g1 = rockf((-.06, .38, 0), (.95, .82, .80), 4, 15); g2 = rockf((.62, .15, .38), (.46, .42, .42), 9, 12); g3 = rockf((-.55, .06, .55), (.34, .28, .30), 12, 11); f = lambda P: np.minimum(np.minimum(g1(P), g2(P)), g3(P))
    m = [sc(f, (-1.2, -.12, -1.1), (1.25, 1.3, 1.1), .034, 1000, S1, 1.)]; tufts([(.15, -.02, .82), (-.9, -.02, .25), (.98, -.02, -.1), (-.2, -.02, -.8)], LG, RS(2), 4, .36, .26, None, m); out_env('act1_rock_big', m, 512, .85, 82, ao=.7)
@env
def act1_rock_tall():
    g1 = rockf((0, .75, 0), (.62, 1.45, .55), 21, 15, strata=.04); g2 = rockf((.5, .25, .25), (.42, .65, .40), 22, 12); f = lambda P: np.minimum(g1(P), g2(P)); m = [sc(f, (-.9, -.12, -.9), (1.05, 2.3, .9), .038, 900, S1, 1.)]; tufts([(.1, -.02, .6), (-.6, -.02, .1)], LG, RS(4), 4, .34, .25, None, m); out_env('act1_rock_tall', m, 512, .7, 82, ao=.7)
@env
def act1_rock_small():
    fs = [rockf((-.17, .06, .10), (.20, .15, .17), 31, 10), rockf((.18, .05, .02), (.15, .12, .14), 32, 10), rockf((-.02, .04, -.19), (.13, .10, .12), 33, 10)]; f = lambda P: np.minimum.reduce([q(P) for q in fs]); out_env('act1_rock_small', [sc(f, (-.42, -.05, -.38), (.4, .26, .34), .014, 230, S2, 1.)], 256, .3, 82)
@env
def act1_bush():
    r = RS(41); m = []; mst = None; B = M_('bush_l')
    for i in range(30):
        a = i * 2.4 + r.uniform(-.3, .3); t = i / 29; d = V(np.sin(a), 0, np.cos(a)); el = lerp(.25, 2.6, t ** .8); q = card(d * r.uniform(.02, .16) + V(0, lerp(.02, .30, t), 0), V(d[2], r.uniform(-.4, .4), -d[0]), d + V(0, el, 0), .56 * r.uniform(.85, 1.15), .60 * r.uniform(.85, 1.2), B, 3, .20, mst, dens=1.5); q = dbl(q, unit((q.P - V(0, .15, 0)) * V(.7, .7, .7) + V(0, .5, 0))); mst = mst or q; m.append(q)
    for i in range(6): a = i * 1.05 + .2; d = V(np.sin(a), 0, np.cos(a)); m.append(tube([V(0, -.03, 0) + d * .03, d * .13 + V(0, .22, 0), d * .24 + V(0, .46, 0)], [.016, .012, .006], 4, BK2, .5))
    out_env('act1_bush', m, 512, .35, 82, ao=.45)
@env
def act1_fern():
    r = RS(43); m = []; mst = None
    for i in range(11): a = i * 2.4; d = V(np.sin(a), 0, np.cos(a)); q = card(d * .03, V(d[2], r.uniform(-.2, .2), -d[0]), d + V(0, r.uniform(.75, 1.5), 0), .20 * r.uniform(.9, 1.2), .62 * r.uniform(.75, 1.1), M_('fern_l'), 5, .62, mst); q = dbl(q, unit(d * .15 + V(0, 1, 0))); mst = mst or q; m.append(q)
    out_env('act1_fern', m, 256, .3, 84, ao=.4)
@env
def act1_grass():
    m = []; tufts([(0, 0, 0), (.16, 0, .08), (-.12, 0, .13), (.02, 0, -.16)], LG, RS(45), 4, .46, .34, None, m); out_env('act1_grass', m, 256, .3, 84, ao=.4)
@env
def act1_rice_stalks():
    m = []; tufts([(0, 0, 0), (.20, 0, .10), (-.17, 0, .14), (.04, 0, -.2), (-.2, 0, -.13)], M_('rice_l'), RS(46), 4, .92, .46, None, m); out_env('act1_rice_stalks', m, 256, .35, 84, ao=.4)
@env
def act1_grave():
    r = RS(51); md = lambda P: ell(P, (0, -.06, -.75), (.68, .62, .88)) + .05 * fbm(P, 3., 4, 52) + .02 * fbm(P, 11., 2, 53); ring = [rockf((np.sin(a) * .74, .03, -.75 + np.cos(a) * .93), (.15 + .05 * r.rand(), .13, .14), 60 + i, 8) for i, a in enumerate(np.linspace(.75, 5.55, 13))]; m = [sc(lambda P: md(P), (-.9, -.08, -1.8), (.9, .75, .3), .04, 520, SO, .9), sc(lambda P: np.minimum.reduce([q(P) for q in ring]), (-1.05, -.08, -1.95), (1.05, .28, .2), .026, 620, S1, .8)]
    Rt = rot('z', 4) @ rot('x', -5); GL = stone('st_hd', (.40, .40, .375), moss=.30, seed=111, carve=lambda c: (c.N[:, 2] > .7) * np.maximum(glyphs(c.P[:, 0] / .17 + .5 + .06, (1.02 - c.P[:, 1]) / .19, 3) * (np.abs(c.P[:, 0] + .03) < .09) * (c.P[:, 1] > .24) * (c.P[:, 1] < .97), glyphs(c.P[:, 0] / .07 + .5, (1.0 - c.P[:, 1]) / .075, 8) * (np.abs(np.abs(c.P[:, 0] + .02) - .175) < .035) * (c.P[:, 1] > .42) * (c.P[:, 1] < .9)))
    def hs(P): q = (P - V(0, 0, .28)) @ Rt; d = box(q, (0, .5, 0), (.27, .56, .075), .02); d = smax(d, np.hypot(q[:, 0], q[:, 1] - .72) - .345, .015); d = smax(d, -box(q, (0, .52, .085), (.215, .40, .018), .004), .008); d = smax(d, -(.5 * q[:, 0] - .87 * (q[:, 1] - 1.13) + .05 * fbm(P, 9, 3, 3)) - .10, .01); return np.minimum(d, box(P, (0, .03, .28), (.38, .10, .17), .02)) + .006 * fbm(P, 14, 3, 55)
    m.append(sc(hs, (-.45, -.09, .05), (.45, 1.15, .52), .017, 620, GL, 1.5))
    CR = MT.flat('bowl', (.30, .28, .24), .5, 0., var=.4); m.append(lathe([(.03, .0), (.045, .015), (.085, .06), (.09, .075), (.075, .07), (0, .045)], 10, CR).tf(None, (.12, .0, .60))); IN = MT.flat('incense', (.42, .16, .08), .9, 0.)
    for i in range(3): m.append(tube([(-.08 + i * .035, 0, .60), (-.09 + i * .045, .23, .60 + .01 * i)], [.006, .005], 3, IN))
    tufts([(-.55, .1, -.1), (.62, .02, -.45), (-.3, .42, -1.0), (.25, .45, -.6), (.42, 0, .42), (-.6, .05, -1.4)], LG, r, 4, .32, .25, None, m); out_env('act1_grave', m, 512, .45, 82, ao=.65)
@env
def act1_fence():
    r = RS(61); m = []
    for i, x in enumerate((-1.16, -.42, .36, 1.18)): h = (1.15, .98, .62, 1.1)[i]; m.append(pole((x, -.1, 0), (x + r.uniform(-.07, .07), h, r.uniform(-.06, .06)), .062, .048, WD2, 7, .012)); m.append(lathe([(.048, 0), (0, .07)], 6, WD2).tf(None, tuple(m[-1].P[-9:].mean(0) - V(0, .01, 0))) if False else None)
    m += [pole((-1.30, .78, .06), (.52, .72, .07), .040, .032, WD2, 6, .02), pole((-1.28, .36, .06), (1.32, .43, .065), .038, .034, WD2, 6, .02), pole((.30, .60, .075), (1.34, .10, .25), .036, .028, WD2, 6, .015)]
    for x, y in ((-1.15, .775), (-1.15, .37), (-.42, .76), (-.42, .38), (.36, .40), (1.17, .42)): m.append(tube([(x - .045, y - .05, .02), (x - .02, y + .055, .10), (x + .05, y + .045, .105), (x + .04, y - .055, .09), (x - .05, y + .02, .10)], .012, 4, RP, .8, sub=2))
    for x in np.linspace(-1., .2, 6): m.append(pole((x, .02 + r.rand() * .1, .02), (x + r.uniform(-.08, .08), r.uniform(.85, 1.08), .10), .018, .010, WD2, 4, .02))
    tufts([(-1.1, 0, .1), (.4, 0, .05), (1.15, 0, -.05)], LG, r, 3, .34, .25, None, m); out_env('act1_fence', m, 512, .5, 82)
@env
def act1_stump():
    def rings(c):
        r_ = np.hypot(c.P[:, 0] - .02, c.P[:, 2]) + .012 * fbm(c.P, 6, 3, 7); a = np.arctan2(c.P[:, 0], c.P[:, 2]); g = np.sin(r_ * 130 + 2 * fbm(c.P, 9, 3, 10)); ck = ss(.05, .0, np.abs(((a * 1.114 + .25 * fbm(c.P, 5, 3, 9)) % 1) - .5) * r_) * ss(.03, .2, r_); n = fbm(c.P, 14, 4, 8); b = np.array([.27, .225, .165]) * (1 + .14 * g + .3 * n)[:, None]; b = mix(b, (.07, .055, .045), ck * .9); b = mix(b, (.16, .19, .10), ss(.1, .4, n + r_ - .25) * .7); return dict(col=b, rough=np.full(c.n, .9), h=g * .0015 - ck * .01)
    T = MT.reg('rings', rings); bk = MATS['bk2']
    def mixf(c): a = rings(c); b = bk(c); q = ss(.6, .8, c.N[:, 1]) * ss(.33, .37, c.P[:, 1]); return dict(col=mix(b['col'], a['col'], q), rough=b['rough'], h=lerp(b['h'], a['h'], q))
    MM = MT.reg('stumpm', mixf)
    def f(P):
        d = cap(P, (0, -.1, 0), (.02, .42, 0), .40, .33); d = smax(d, P[:, 1] - .46 - .10 * P[:, 0] - .02 * fbm(P, 8, 2, 4), .015); a = np.arctan2(P[:, 0], P[:, 2])
        for q in (0.2, 1.5, 2.6, 3.9, 5.2): d = smin(d, path(P, [(np.sin(q) * .3, .15, np.cos(q) * .3), (np.sin(q + .2) * .55, .02, np.cos(q + .2) * .55), (np.sin(q + .5) * .80, -.09, np.cos(q + .5) * .80)], [.12, .085, .04], .04), .08)
        return d + .018 * np.sin(a * 9 + P[:, 1] * 3) * (P[:, 1] < .44) + .015 * fbm(P, 7, 3, 5)
    m = [sc(f, (-.95, -.1, -.95), (.95, .58, .95), .026, 700, MM, 1.)]; MU = MT.flat('mush', (.48, .36, .22), .7, 0., var=.4)
    for x, y, z, s in ((.35, .14, .22, 1.), (.40, .20, .10, .7), (.30, .09, .32, .75)): m.append(lathe([(.012, -.03), (.014, 0), (.05, .004), (.045, .022), (0, .034)], 8, MU).tf(None, (x, y, z), s * 1.2))
    tufts([(-.5, 0, .3), (.3, 0, -.5)], LG, RS(3), 4, .30, .24, None, m); out_env('act1_stump', m, 512, .46, 82)
@env
def act1_paper_money():
    def al(c): x, y = c.u - .5, c.v - .5; r = np.hypot(x, y); return ((r < .47) & (np.maximum(np.abs(x), np.abs(y)) > .11)).astype(float)
    P_ = paper('pmoney', (.55, .49, .36), lambda c: (np.abs(np.hypot(c.u - .5, c.v - .5) - .40) < .018) * .6 + (np.abs(np.maximum(np.abs(c.u - .5), np.abs(c.v - .5)) - .155) < .014) * .6, (.35, .22, .12), alpha=al); r = RS(71); m = []; mst = None
    for i in range(9):
        a = i * 2.4; R = .10 + .42 * np.sqrt(i / 8); c = V(np.sin(a) * R, .012 + .006 * i, np.cos(a) * R); w = r.uniform(.10, .15); x = np.linspace(-1, 1, 4); th = r.rand() * 6; b = r.uniform(.05, .35); Q = np.array([[c + V(u * w * np.cos(th) - v * w * np.sin(th), b * w * (u * u + .3 * u * v), -u * w * np.sin(th) - v * w * np.cos(th)) for u in x] for v in x]); q = grid(Q, P_, 1.); 
        if mst is not None: q.share = mst; q.uv = mst.uv[:len(q.P)].copy()
        q = dbl(q, V(0, 1, 0)); mst = mst or q; m.append(q)
    out_env('act1_paper_money', m, 128, .3, 86, ao=.2)
@env
def act1_jar():
    def gl(c):
        y = c.P[:, 1]; n = fbm(c.P, 6, 4, 81); n2 = fbm(c.P, 30, 3, 82); a = np.arctan2(c.P[:, 0], c.P[:, 2]); dr = .30 + .07 * np.sin(a * 5 + 2 * n) + .05 * np.sin(a * 11 + 1); g = ss(-.012, .012, y - dr); cl = np.array([.36, .24, .16]) * (1 + .25 * n + .25 * n2)[:, None]; gz = np.array([.085, .075, .058]) * (1 + .5 * n)[:, None]; gz = mix(gz, (.26, .16, .07), ss(.1, .5, n2 + n * .5) * .5); b = mix(cl, gz, g); b = mix(b, (.45, .38, .28), ss(.12, .5, c.cv) * .4); d = ss(.0, .5, fbm(c.P, 3, 4, 83) + .30 - y); b = mix(b, (.20, .17, .13), d * .6); return dict(col=b, rough=np.clip(lerp(.85, .28, g) + d * .4, .2, 1), h=g * .003 + np.sin(y * 230) * .0012)
    J = MT.reg('jarg', gl); CL = MT.cloth('jarc', (.27, .085, .06), weave=0, dirtk=.9); TL = paper('jart', (.66, .56, .33), lambda c: glyphs(c.u, c.v * 3.2, 14) * (np.abs(c.u - .5) < .42)); w = lambda a, y: 0
    m = [lathe([(0, 0), (.165, 0), (.18, .02), (.255, .16), (.292, .31), (.28, .42), (.22, .50), (.165, .535), (.16, .56), (.185, .58), (.18, .592)], 16, J, 1., 45)]; a = np.linspace(0, 2 * np.pi, 20, endpoint=False); Q = []
    for rr, y in ((.0, .645), (.10, .64), (.165, .615), (.192, .585), (.182, .555), (.215, .50), (.235, .47)): k = 0 if y > .56 else (.555 - y) / .08; Q.append(np.stack([np.sin(a) * (rr + .018 * k * np.sin(a * 7)), y + .02 * k * np.sin(a * 7 + 1) + 0 * a, np.cos(a) * (rr + .018 * k * np.sin(a * 7))], 1))
    m += [grid(np.array(Q), CL, 1., True, True), torus_mesh((0, .553, 0), .186, .011, 14, 5, RP)]; x = np.linspace(-.055, .055, 3); m.append(dbl(grid(np.array([[V(q, y, z) for q in x] for y, z in ((.60, .197), (.52, .222), (.44, .285), (.36, .305), (.28, .305))]), TL, 1.8))); out_env('act1_jar', m, 256, .32, 84)
def torus_mesh(c, R, r, n, k, mat, dens=1., ax='y'):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); b = np.linspace(0, -2 * np.pi, k + 1); Q = np.array([[((R + r * np.cos(q)) * np.sin(p), r * np.sin(q), (R + r * np.cos(q)) * np.cos(p)) for p in a] for q in b]); m = grid(Q, mat, dens, True, True, 80); return m.tf({'y': None, 'x': rot('z', 90), 'z': rot('x', 90)}[ax], c)
@env
def act1_crate():
    r = RS(91); m = []; W, H, D = .36, .30, .36
    for sx in (-1, 1):
        for sz in (-1, 1): m.append(beam((sx * (W - .03), H, sz * (D - .03)), (.035, H, .035), WD, dens=.9))
    for k in range(4):
        y = .08 + k * .145
        for s in (-1, 1):
            if not (k == 2 and s == 1): m.append(beam((0, y, s * (D - .0)), (W, .062, .014), WD, rot('z', r.uniform(-1.5, 1.5)), wear=.02))
            m.append(beam((s * (W - .0), y, 0), (.014, .062, D), WD, rot('x', r.uniform(-1.5, 1.5)), wear=.02))
    m.append(beam((-.12, .36, D), (.20, .058, .014), WD, rot('z', -14)))
    for k in range(5): m.append(beam((-.29 + k * .145, 2 * H + .008, 0), (.066, .013, D + .015), WD, rot('y', r.uniform(-2, 2)), wear=.015))
    m += [beam((0, 2 * H + .028, s * .25), (W, .012, .035), WD) for s in (-1, 1)]; m.append(bevelbox((0, .28, 0), (.32, .26, .32), .01, None, MT.flat('dark', (.03, .026, .022), .95, 0.), .3)); m += [tube([(x, .0, D + .02), (x, .3, D + .022), (x, .615, D + .02), (x, .63, 0), (x, .6, -D - .02), (x, 0, -D - .02)], .013, 5, RP, .6) for x in (-.17,)]; out_env('act1_crate', m, 512, .4, 80)
if __name__ == '__main__': run_env(E_)
