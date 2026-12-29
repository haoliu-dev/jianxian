"""栖霞镇：民居、铺面、城墙镇门、渡口、祈福树。 run.sh env_town.py [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_lib import *
if __name__ == '__main__': bright(TOWN)
from env_vale import canopy, fallen, GK, MP
LP = lit_paper('lamp_lit'); LPW = lit_paper('lamp_word', ink=lambda c: zi('安', ((c.u * 2) % 1 - .22) / .56, (c.v - .22) / .56) * (np.abs(c.v - .5) < .29)); THK = thatchm('thk'); BBM = M_('bamboo') if 'bamboo' in MATS else None
BB = MT.reg('bam', lambda c: (lambda y, n: dict(col=mix(np.array([.36, .33, .18]) * (1 + .3 * n)[:, None], (.15, .12, .07), np.clip(ss(.04, .0, np.abs((y / .34) % 1 - .5) * .34 * 2) + ss(.1, .5, n) * .5, 0, 1)), rough=np.full(c.n, .6), h=ss(.03, 0, np.abs((y / .34) % 1 - .5)) * .006))(c.uv[:, 1], fbm(c.P * np.array([1, .2, 1]), 20, 3, 182)))
WICK = MT.reg('wick', lambda c: (lambda a, b, n: dict(col=np.array([.36, .27, .15]) * (.55 + .5 * np.where((np.floor(c.uv[:, 0] / .035) + np.floor(c.uv[:, 1] / .035)) % 2 > 0, a, b) + .3 * n)[:, None], rough=np.full(c.n, .9), h=np.where((np.floor(c.uv[:, 0] / .035) + np.floor(c.uv[:, 1] / .035)) % 2 > 0, a, b) * .006))(np.abs(np.sin(c.uv[:, 0] / .035 * np.pi)), np.abs(np.sin(c.uv[:, 1] / .035 * np.pi)), fbm(c.P, 25, 3, 401)))
AWN = lambda nm, col, col2: MT.cloth(nm, col, weave=0, dirtk=.6, stripes=(.62, col2, .75), dy=(-3, -2))
HERB = MT.flat('herb', (.20, .22, .10), .95, 0., var=.9); HERB2 = MT.flat('herb2', (.36, .20, .12), .95, 0., var=.9); RICE = MT.flat('grain', (.52, .43, .26), .95, 0., var=.5); CLAY = MT.flat('clay', (.27, .155, .10), .75, 0., var=.5); BLK = M_('black'); INKC = MT.cloth('indigo', (.09, .12, .17), weave=0, dirtk=.4); RED = MT.cloth('redc', (.42, .075, .045), weave=0, dirtk=.3); LIN = MT.cloth('linen', (.46, .42, .34), weave=0, dirtk=.5)
def bundle(p, l, w, mat): p = np.asarray(p, float); return [strand([p, p - V(0, l * .5, 0), p - V(0, l, .02)], w, .8, 3, 4, mat, taper=(.25, .8, 1., .7))]
def dbl_sheet(Q, mat, dens=1.): return dbl(grid(np.asarray(Q), mat, dens))
def awning(x0, x1, y0, z0, y1, z1, mat, n=9, sag=.10, seed=0):
    t = np.linspace(0, 1, 5); x = np.linspace(0, 1, n); g = np.array([[(lerp(x0, x1, a), lerp(y0, y1, s) - sag * np.sin(np.pi * s) - .06 * np.abs(np.sin(a * np.pi * 3)) * s, lerp(z0, z1, s)) for a in x] for s in t]); f = np.stack([g[-1], g[-1] - V(0, .22, -.03) + V(0, 1, 0) * (.05 * np.sin(np.arange(n) * 2.6 + seed))[:, None]]); return [dbl_sheet(g, mat, .9), dbl_sheet(f, mat, .9)]
@env
def town_house_a():
    """青瓦三开间"""
    m, y1, y0 = cottage(3.0, 2.0, 2.5, PLW, [-3., -1.05, 1.05, 3.], ['win', 'door', 'win2'], swin=.3, seed=401)
    m += [quad((0, y1 - .16, 2.13), (.62, 0, 0), (0, .15, .02), plaque('pq_an', '平安'), 1.4)] + lampion((-1.05, 2.02, 2.55), 1.0, LP) + lampion((1.05, 2.02, 2.55), 1.0, LP) + [tube([(s * 1.05, 2.68, 2.5), (s * 1.05, 2.33, 2.55)], .010, 3, RP) for s in (-1, 1)] + [quad((s * 1.05, 1.62, 2.085), (.075, 0, 0), (0, .5, 0), paper('couplet', (.45, .10, .06), lambda c: words('平安福', c.u, c.v, True, .08), (.10, .06, .04)), 1.6) for s in (-1, 1)]
    r = RS(403); m += basket((2.2, .0, 2.65), .24, .22, WICK, fill=HERB) + [lathe([(0, 0), (.16, 0), (.24, .2), (.22, .38), (.14, .44), (.15, .47), (0, .44)], 10, M_('jarg') if 'jarg' in MATS else CLAY).tf(None, (-2.5, .0, 2.65))]; tufts([(-3.3, 0, 2.3), (3.3, 0, 1.4), (3.3, 0, -1.9), (1.4, 0, 2.6)], LG, r, 4, .32, .26, None, m)
    out('town_house_a', m, 1024, 3.2, light=[0, 2.0, 2.9, '#ff9a48', 18, 7], col=[3.3, 2.3], tall=True, use='民居·青瓦三开间，亮窗，门朝+Z')
@env
def town_house_b():
    """临街二层木楼，下铺上住，带挑廊"""
    W, D = 2.7, 2.1; m = [plinth(W + .3, D + .3, .22, S2, .08, 380, 411)]; m += facade([-W, -.9, .9, W], ['plank', 'door', 'win'], D, .22, 2.75, PLG); m += [quad((0, 1.5, -D), (-W, 0, 0), (0, 1.3, 0), PLG, .4, 5, 3)]
    for s in (-1, 1): m += endwall(D, .22, 2.75, W, s, PLG)
    m += hipskirt(W + .05, D + .05, 3.12, .85, .52, up=.16, n=8, step=.55, ridges=False)
    z2 = D - .15; F2 = facade([-W + .15, -.85, .85, W - .15], ['win2', 'lat', 'win'], z2, 3.05, 5.15, PLW, sill=3.75); m += F2; m += [quad((0, 4.1, -z2), (-W + .15, 0, 0), (0, 1.05, 0), PLW, .4, 5, 3)]
    for s in (-1, 1): m += endwall(z2, 3.05, 5.15, W - .15, s, PLW, 6.45)
    m += gable(W * 2 + .9, z2 + .95, 6.95, 1.65, up=.34, step=.55)
    m += [beam((0, 3.62, D + .72), (W - .1, .035, .035), WR), beam((0, 3.32, D + .72), (W - .1, .03, .03), WR)] + [bx((x, 3.35, D + .72), (.028, .30, .028), WR, ax=1, faces='xXzZ') for x in np.linspace(-W + .15, W - .15, 9)]
    m += [pole((W + .05, 2.72, D + .3), (W + .95, 2.80, D + .75), .03, .025, WD, 5), dbl_sheet([[(W + .55 + a * .24, 2.70 - t * 1.25, D + .56 + a * .10 + .05 * np.sin(t * 5)) for a in (-1, 1)] for t in np.linspace(0, 1, 5)], paper('jiuq', (.47, .12, .07), lambda c: zi('酒', (c.u - .12) / .76, (c.v - .32) / .36), (.80, .66, .42)), 1.6)]
    m += lampion((-.9, 2.18, D + .62), 1.05, LP) + lampion((.9, 2.18, D + .62), 1.05, LP); r = RS(413); tufts([(-3, 0, 2.3), (3.05, 0, .4), (3., 0, -2.)], LG, r, 4, .32, .26, None, m)
    out('town_house_b', m, 1024, 3.0, light=[0, 2.1, 3.0, '#ff9a48', 18, 7], col=[3.0, 2.4], tall=True, use='民居·二层木楼(酒旗)，门朝+Z')
@env
def town_house_c():
    """茅顶土屋带柴棚"""
    W, D = 2.3, 1.75; y0 = 4.25; r = RS(421)
    m = [plinth(W + .3, D + .3, .16, S2, .08, 360, 421)] + facade([-W, -.45, .75, W], ['win', 'door', 'wall'], D, .16, 2.25, PLG, post=WD, beam_=WD) + [quad((0, 1.2, -D), (-W, 0, 0), (0, 1.05, 0), PLG, .4, 5, 3)]
    for s in (-1, 1): m += endwall(D, .16, 2.25, W, s, PLG, 3.9, post=WD, win=.2 if s > 0 else None)
    s_ = np.linspace(0, 1, 6); X = np.linspace(-1, 1, 11); Q = np.array([[(x * (W + .55 + .05 * t), y0 - 2.12 * (t * 1.2 - .2 * t * t) + .07 * np.sin(x * 9 + t * 5) - .10 * x * x, .02 + (D + .8) * t) for x in X] for t in s_]); A = list(flat_([shell(Q, .20, THK, WD, False, .9, .2, True, 60)])); m += A + R180(A) + [tube([(-W - .62, y0 - .04, 0), (-1, y0 + .10, 0), (1, y0 + .08, 0), (W + .62, y0 - .06, 0)], [.17, .19, .19, .16], 7, THK, .8, sub=2)] + [pole((x, y0 + .22, .30), (x + .1, y0 - .05, -.42), .03, .03, BB, 5) for x in (-2.1, -.7, .8, 2.2)] + [pole((x, y0 + .22, -.30), (x + .1, y0 - .05, .42), .03, .03, BB, 5) for x in (-2.1, -.7, .8, 2.2)]
    m += [pole((x, 0, z), (x, 1.95 if z > 0 else 2.0, z), .055, .05, WD, 6, .01) for x in (W + 1.55,) for z in (-1.1, 1.1)] + [beam((W + 1.55, 1.95, 0), (.05, .05, 1.35), WD).tf(None, (0, -.10, 0))]; Q = np.array([[(W + .02 + 1.85 * t, 2.32 - .42 * t, z) for t in np.linspace(0, 1, 3)] for z in np.linspace(-1.45, 1.45, 5)]); m.append(shell(Q, .10, THK, WD, False, .8, .3, True, 60))
    lg = None
    for i in range(16):
        k = i % 6; q = i // 6; p = V(W + .45 + k * .20 + q * .1, .10 + q * .175, -.05 + r.uniform(-.05, .05)); a = lathe([(0, -.55), (.095, -.55), (.10, 0), (.095, .55), (0, .55)], 7, WD, .9).tf(rot('x', 90)).tf(rot('z', 40 * i), p) if lg is None else None
        if lg is None: lg = a; p0 = p; m.append(a)
        else: m.append(inst(lg, None, p - p0 + V(0, 0, r.uniform(-.08, .08))))
    m += [strip((x, 2.12, D + .16), .55, .10, HERB2, i, wind=.02) for i, x in enumerate((-.3, .95))] + bundle((1.25, 2.05, D + .18), .55, .14, HERB2) + bundle((1.5, 2.05, D + .18), .5, .13, HERB) + basket((1.65, 0, D + .55), .26, .24, WICK, fill=RICE); tufts([(-2.6, 0, 1.9), (2.0, 0, 2.2), (-2.6, 0, -1.2)], LG, r, 4, .36, .28, None, m)
    out('town_house_c', m, 1024, 2.8, light=[-.0, 1.6, 2.6, '#ff8f40', 12, 6], col=[2.6, 2.0], tall=True, use='民居·茅顶土屋，右侧柴棚')

FORGE = MT.reg('forgeb', lambda c: (lambda n, n2, j: dict(col=mix(mix(np.array([.20, .125, .095]) * (1 + .35 * n + .3 * n2)[:, None], (.07, .06, .055), j * .8), (.03, .027, .026), ss(.0, .6, n + .55 - np.abs(c.P[:, 1] - 1.2) * .6) * .75), rough=np.full(c.n, .9), h=-j * .008 + n2 * .003))(fbm(c.P, 3, 4, 431), fbm(c.P, 25, 3, 432), joints(.26, .11, .010, .26)(c)))
WATER = MT.flat('water', (.012, .02, .022), .08, 0.); COAL = stone('coal2', (.06, .05, .05), moss=0, ember=1.2, seed=234, lichen=0, scale=3.)
def shelter(W, D, h, posts, y0, rise, eav=.6, up=.26, plh=.18, seed=1, x0=0., post=None, tie=True):
    """敞棚：台基+柱+梁+瓦顶"""
    m = plinth(W + .3, D + .3, plh, seed=seed); P_ = None
    for x in posts:
        for z in (-D, D):
            if P_ is None: P_ = pole((x, plh, z), (x, h, z), .095, .085, post or WR, 8, 0, n=2); b0 = lathe([(.17, 0), (.18, .08), (.12, .14)], 8, SB, .8).tf(None, (x, plh, z)); m += [P_, b0]; p0 = V(x, 0, z)
            else: m += turn([P_, b0], None, V(x, 0, z) - p0)
    B = [beam((0, h - .12, D), (W + .25, .10, .07), WR, dens=.6), beam((0, h - .36, D), (W, .05, .05), WR, dens=.5)]; m += B + R180(B)
    A = [beam((posts[0], h - .05, 0), (.07, .10, D + .25), WR, dens=.6), beam((posts[0], (h + y0) / 2, 0), (.05, (y0 - h) / 2, .05), WR, dens=.6)]; m += A
    for x in posts[1:]: m += turn(A, None, (x - posts[0], 0, 0))
    return m + gable(W * 2 + 1.0, D + eav, y0, rise, up=up, step=.55)
@env
def town_smithy():
    """欧冶残铁匠铺：敞棚+炉+风箱+砧+淬火槽+兵器架"""
    r = RS(431); W, D = 2.7, 1.7; m = shelter(W, D, 2.75, (-W, W), 4.75, 1.75, .75, seed=431); m += [quad((0, 1.45, -D), (W - .1, 0, 0), (0, 1.28, 0), PLG, .8, 5, 3), quad((0, 1.45, -D - .03), (-W + .1, 0, 0), (0, 1.28, 0), PLG, .4, 5, 3), quad((-W, 1.1, -.55), (0, 0, D - .6), (0, .9, 0), PLG, .5, 3, 3), quad((-W - .03, 1.1, -.55), (0, 0, -D + .6), (0, .9, 0), PLG, .5, 3, 3)]
    y = .18; fx = -1.25; fz = 1.0   # 炉置前侧，俯视可见
    m += [grid(np.array([[(fx + a * w, h_, fz + b * w * .85) for a, b in ((1, 1), (1, -1), (-1, -1), (-1, 1))] for w, h_ in ((.74, y), (.72, .95), (.80, .97), (.80, 1.08), (.52, 1.08), (.46, .92))]), FORGE, 1.1, True, False, 30)]
    ck = [rockf((fx + r.uniform(-.36, .36), .97, fz + r.uniform(-.28, .28)), (.13, .09, .12), 433 + i, 8) for i in range(12)]; m.append(sc(lambda P: np.minimum.reduce([q(P) for q in ck] + [box(P, (fx, .90, fz), (.46, .05, .38))]), (fx - .6, .84, fz - .5), (fx + .6, 1.14, fz + .5), .03, 380, COAL, 1.2)); m += [tube([(fx + .1, 1.03, fz + .1), (fx + .75, 1.10, fz + .55)], [.028, .02], 4, IR, .9), pole((fx + .66, 1.09, fz + .48), (fx + 1.0, 1.15, fz + .72), .03, .028, WD, 5)]
    m += [grid(np.array([[(fx - .1 + a * w, h_, -.62 + b * w * .7) for a, b in ((1, 1), (1, -1), (-1, -1), (-1, 1))] for w, h_ in ((.62, .18), (.55, 1.3), (.34, 1.9), (.24, 3.0), (.22, 5.35), (.29, 5.37), (.29, 5.52), (.18, 5.52), (.15, 5.3))]), FORGE, .7, True, False, 30)]
    m += [bevelbox((fx + 1.45, .52, -.55), (.62, .30, .27), .02, None, WD, .9), pole((fx + 2.0, .55, -.55), (fx + 2.7, .55, -.55), .03, .03, WD, 5), pole((fx + 2.7, .38, -.55), (fx + 2.7, .75, -.55), .035, .035, WD, 5)]
    ax, az = .55, 1.25; m += [lathe([(0, .18), (.27, .18), (.25, .42), (.24, .62), (0, .62)], 10, WD, 1.).tf(None, (ax, 0, az)), bevelbox((ax, .74, az), (.20, .06, .11), .02, None, IR, 1.3), bevelbox((ax, .86, az), (.30, .07, .12), .02, None, IR, 1.5), lathe([(.07, 0), (.045, .14), (0, .26)], 6, IR, 1.4).tf(rot('z', -90), (ax + .29, .87, az)), beam((ax - .05, .96, az + .02), (.16, .012, .025), MT.metal('hotiron', (.7, .25, .08), emi=None, rough=.6) if False else FL, dens=2.), beam((ax + .18, 1.0, az - .02), (.09, .045, .045), IR, rot('y', 30), dens=1.4), pole((ax + .18, 1.0, az - .02), (ax + .48, 1.02, az + .22), .016, .016, WD, 4)]
    m += [grid(np.array([[(1.65 + a * w, h_, 1.25 + b * w * .55) for a, b in ((1, 1), (1, -1), (-1, -1), (-1, 1))] for w, h_ in ((.42, .18), (.46, .58), (.40, .58), (.40, .50))]), SBD, 1., True, False, 30), quad((1.65, .51, 1.25), (.40, 0, 0), (0, 0, -.22), M_('water'), .6)]
    m += [beam((W - .25, 1.55, -.4), (.04, .04, .95), WD), beam((W - .25, .75, -.4), (.04, .04, .95), WD)] + [bx((W - .25, .95, z), (.035, .78, .035), WD, ax=1, faces='xXzZ') for z in (-1.3, .5)]
    for i in range(5): z = -1.1 + i * .34; m += [bx((W - .36 + .05 * (i % 2), 1.42, z), (.014, .55, .035 + .02 * (i % 3)), IR, rot('z', 8), 1.2, ax=1), pole((W - .43, .85, z), (W - .47, .55, z), .018, .018, WD, 4)]
    m += [dbl_sheet([[(W + .32 + .01 * np.sin(t * 6), 2.55 - t * 1.15, D + .15 + a * .27 + .05 * np.sin(t * 4)) for a in (-1, 1)] for t in np.linspace(0, 1, 5)], paper('yeq', (.16, .14, .13), lambda c: zi('冶', (c.u - .10) / .8, (c.v - .28) / .42), (.78, .48, .20)), 1.6)] + [quad((0, 2.36, D + .16), (.52, 0, 0), (0, .20, .03), plaque('pq_ye', '冶令', ink=(.62, .30, .12)), 1.4)]
    m.append(rubble(r, 9, (-2.75, .6), (-2.2, 1.6), (.10, .18), stone('coalpile', (.055, .05, .05), moss=0, lichen=0, seed=439), 220, 440, y=.02)); out('town_smithy', m, 1024, 2.9, light=[[-1.25, 1.35, 1.1, '#ff6a1e', 30, 8]], col=[3.0, 2.0], tall=True, use='铁匠铺(欧冶残)，NPC 站于砧右前 (1.2,0,2.6)')
@env
def town_apothecary():
    """白芷药铺：药柜外露、晒药匾、幡"""
    r = RS(451); m, y1, y0 = cottage(2.8, 1.9, 2.55, PLW, [-2.8, -.85, .85, 2.8], ['open', 'door', 'win2'], seed=451, swin=.2, plh=.30); D = 1.9
    dr = MT.reg('drawers', lambda c: (lambda u, v, n: (lambda x, y, e, k: dict(col=mix(mix(np.array([.24, .15, .09]) * (.8 + .4 * k + .4 * n)[:, None], (.05, .035, .025), ss(.10, .05, e)), (.62, .46, .22), ss(.10, .07, np.hypot((x - .5) * 1.2, y - .62)) * .9), rough=.6 + .2 * n, h=ss(.05, .10, e) * .010 + ss(.10, .07, np.hypot((x - .5) * 1.2, y - .62)) * .006))(u - np.floor(u), v - np.floor(v), np.minimum(np.minimum(u - np.floor(u), 1 - u + np.floor(u)), np.minimum(v - np.floor(v), 1 - v + np.floor(v))), np.sin(np.floor(u) * 12.9 + np.floor(v) * 7.1) * .5 + .5))(c.u * 7, c.v * 6, fbm(c.P, 12, 3, 452)))
    m += [quad((-1.82, 1.62, D - .55), (.90, 0, 0), (0, 1.05, 0), dr, 1.5), quad((-1.82, 2.6, D - .3), (.95, 0, 0), (0, .2, 0), PLW, .5), bx((-1.82, .78, D + .05), (.94, .45, .22), WD, ax=0, faces='xXYzZ')]
    for i in range(6): x = -2.55 + i * .28; m += ([lathe([(0, 0), (.06, 0), (.085, .08), (.05, .15), (.06, .18), (0, .17)], 7, (CLAY, M_('drawers'))[0], 1.).tf(None, (x, 1.23, D + .05))] if i % 2 else basket((x, 1.23, D + .06), .10, .08, WICK, 8, HERB if i % 4 else HERB2))
    tr = basket((0, 0, 0), .42, .07, WICK, 12, HERB); rk = [pole((1.0 + s * .1, 0, D + 1.0 + q), (1.0 + s * .2, 1.05, D + .85 + q * .6), .03, .025, BB, 5) for s in (0,) for q in (-.0,)] ; xs = ((1.55, .62, D + 1.25, 14), (2.5, .62, D + 1.2, 10)); 
    m += [bx((2.02, .32, D + 1.2 + s * .3), (1.05, .03, .03), BB, ax=0) for s in (-1, 1)] + [pole((x, 0, D + 1.2 + s * .3), (x, .34, D + 1.2 + s * .3), .03, .03, BB, 5) for x in (1.1, 2.95) for s in (-1, 1)]; first = None
    for i, (x, hh) in enumerate(((1.5, HERB), (2.5, HERB2))): m += [q.tf(rot('x', 12), (x, .36, D + 1.2)) for q in basket((0, 0, 0), .44, .07, WICK, 12, hh)]
    for i in range(7): m += bundle((-.55 + .19 * i if i < 7 else 0, y1 - .20, D + .28), .32 + .1 * (i % 3), .12, (HERB, HERB2)[i % 2])
    m += [pole((-3.05, y1 - .1, D), (-3.1, y1 - .05, D + 1.05), .03, .025, WD, 5), dbl_sheet([[(-3.1 + .02 * np.sin(t * 5), y1 - .12 - t * 1.35, D + .62 + a * .30 + .04 * np.sin(t * 4)) for a in (1, -1)] for t in np.linspace(0, 1, 5)], paper('danq', (.52, .48, .38), lambda c: zi('丹', (c.u - .12) / .76, (c.v - .28) / .42), (.36, .06, .04)), 1.6), quad((0, y1 - .14, D + .16), (.62, 0, 0), (0, .17, .02), plaque('pq_dan', '安命', base=(.045, .075, .06)), 1.4)] + lampion((.72, 1.98, D + .52), .95, LP)
    m += [lathe([(0, 0), (.10, 0), (.17, .12), (.18, .24), (.12, .30), (0, .30)], 10, CLAY, 1.1).tf(None, (-1.0, .0, D + .85)), pole((-1.15, .24, D + .85), (-1.38, .32, D + .95), .02, .025, CLAY, 5), lathe([(.13, 0), (.15, .10), (.12, .14)], 8, FORGE, 1.).tf(None, (-1.42, 0, D + 1.05))]; tufts([(-3.2, 0, 2.2), (3.2, 0, 1.6)], LG, r, 4, .32, .26, None, m)
    out('town_apothecary', m, 1024, 3.0, light=[.6, 2.0, 2.6, '#ffa455', 18, 7], col=[3.1, 2.2], tall=True, use='药铺(白芷)，药柜在左开间，NPC 站 (-1.8,0,2.9)')
@env
def town_story_shed():
    """说书棚：矮台+布篷+书案醒木+鼓+屏风+条凳"""
    r = RS(471); m = [];
    for i in range(9): m.append(bx((-1.76 + i * .44, .30, -.35), (.212, .035, 1.15), WD, rot('z', r.uniform(-.6, .6)), .8, 'xXYZz', ax=2))
    m += [bx((0, .13, .78), (1.95, .14, .03), WD, ax=0, faces='Zz'), bx((-1.95, .13, -.35), (.03, .14, 1.13), WD, ax=2, faces='x'), bx((1.95, .13, -.35), (.03, .14, 1.13), WD, ax=2, faces='X')]
    PS = [(-1.95, -1.45, 3.05), (1.95, -1.45, 3.05), (-1.95, .75, 2.65), (1.95, .75, 2.65)]; m += [pole((x, 0, z), (x, h, z), .06, .05, WR, 7) for x, z, h in PS] + [pole((-2.2, 2.92, -1.45), (2.2, 2.92, -1.45), .045, .045, BB, 6), pole((-2.2, 2.55, .75), (2.2, 2.55, .75), .045, .045, BB, 6)]
    A1 = AWN('awn1', (.33, .085, .055), (.74, .65, .47)); m += awning(-2.25, 2.25, 3.10, -1.6, 2.62, 1.05, A1, 13, .12)
    def scr(c): n = fbm(c.P, 4, 5, 472); x = c.u * 3; y = 1 - c.v; hill = lambda a, b, s: ss(.0, .05, a + b * fbm(np.stack([x * 1., x * 0, x * 0 + s], 1), 1.3, 4, 473) - y) ; ink = np.maximum(hill(.40, .35, 1) * .75, hill(.62, .4, 5) * .35 * ss(.2, .8, y)); sunr = ss(.13, .12, np.hypot(x - 2.3, (y - .74) * 1.6 * 1.)); b = np.array([.50, .46, .36]) * (1 + .2 * n)[:, None]; b = mix(b, (.055, .06, .065), ink * (.75 + .5 * n)); b = mix(b, (.50, .10, .05), sunr * .85); e = np.minimum(np.abs(c.u * 3 - np.round(c.u * 3)) * .6, np.minimum(c.v, 1 - c.v)); b = mix(b, (.10, .06, .04), ss(.035, .025, e)); return dict(col=b, rough=np.full(c.n, .85), h=ss(.035, .025, e) * .01)
    SCR = MT.reg('screen', scr); Q = np.array([[(x, y, -1.22 + z) for x, z in ((-1.35, .18), (-.45, -.06), (.45, .12), (1.35, -.10))] for y in (1.98, .36)]); m += [dbl(grid(Q, SCR, 1.2, False, True, 20))]
    m += [bx((0, .92, -.05), (.72, .035, .30), WR, ax=0), bx((0, .72, -.05), (.66, .10, .24), WR, ax=0, faces='xXzZ')] + [bx((sx * .62, .58, -.05 + sz * .22), (.035, .26, .035), WR, ax=1, faces='xXzZ') for sx in (-1, 1) for sz in (-1, 1)] + [quad((0, .74, .27), (.60, 0, 0), (0, .24, 0), MT.cloth('zhuow', (.34, .06, .04), weave=0, dirtk=.4, motifs=(.24, (.55, .40, .18), .7)), 1.5)]
    m += [bevelbox((.28, .98, .05), (.075, .028, .035), .006, None, WR, 1.5), quad((-.25, .965, .02), (.17, 0, .02), (0, .0, -.12), paper('bookp', (.58, .53, .42), lambda c: glyphs(c.u * 8, c.v * 5, 3) * (np.abs(c.u - .5) > .03) * .8, (.12, .10, .09)), 1.8), lathe([(.02, 0), (.04, .02), (.055, .08), (.05, .08), (0, .03)], 8, M_('bowl') if 'bowl' in MATS else MT.flat('bowl2', (.34, .37, .34), .4, 0., var=.3), 1.4).tf(None, (.52, .955, .02))]
    DR = lathe([(0, -.13), (.26, -.13), (.275, -.12), (.31, 0), (.275, .12), (.26, .13), (0, .13)], 14, MT.reg('drum', lambda c: (lambda n, sk: dict(col=mix(np.array([.36, .07, .045]) * (1 + .3 * n)[:, None], np.array([.56, .48, .35]) * (1 + .2 * n)[:, None], sk), rough=.6 + .2 * sk, h=n * .002 + 0 * sk))(fbm(c.P, 10, 4, 474), ss(.7, .8, np.abs(c.N @ (rot('x', 65) @ V(0, 1, 0)))))), 1.2).tf(rot('x', 65)); m += [DR.tf(None, (-1.25, 1.12, -.15))] + [pole((-1.25 + a, .34, -.15 + b), (-1.25 - a * .6, 1.0, -.15 - b * .6), .022, .02, WR, 5) for a, b in ((.28, .2), (-.28, .2), (0, -.3))]
    B1 = [bx((-1.0, .40, 1.75), (.62, .03, .14), WD, ax=0)] + [bx((-1.0 + s * .5, .19, 1.75), (.03, .19, .11), WD, ax=1, faces='xXzZ') for s in (-1, 1)]; m += B1 + turn(B1, rot('y', 8), (1.95, 0, .05), (-1., 0, 1.75)) + turn(B1, rot('y', -6), (.1, 0, .85), (-1., 0, 1.75)) + turn(B1, rot('y', 4), (2.1, 0, .95), (-1., 0, 1.75))
    m += lampion((-1.95, 2.25, 1.02), 1.0, LP) + lampion((1.95, 2.25, 1.02), 1.0, LP) + [quad((0, 2.42, .98), (.42, 0, 0), (0, .20, .02), plaque('pq_shu', '書', base=(.40, .33, .22), ink=(.09, .06, .05), metal=0.), 1.5)]; out('town_story_shed', m, 1024, 2.4, light=[[-1.95, 2.0, 1.4, '#ff9a48', 14, 6], [1.95, 2.0, 1.4, '#ff9a48', 14, 6]], col=[2.1, 1.4], tall=True, use='说书棚(无目)，NPC 站案后 (0,.33,-.6)；前方条凳')
@env
def town_stall():
    """钱半仙杂货摊"""
    r = RS(491); m = [pole((x, 0, z), (x, h, z), .045, .04, BB, 6) for x, z, h in ((-1.35, -.7, 2.5), (1.35, -.7, 2.5), (-1.35, .75, 2.05), (1.35, .75, 2.05))] + [pole((-1.5, 2.34, -.7), (1.5, 2.34, -.7), .035, .035, BB, 5), pole((-1.5, 1.98, .75), (1.5, 1.98, .75), .035, .035, BB, 5)] + awning(-1.55, 1.55, 2.52, -.85, 2.04, 1.0, AWN('awn2', (.10, .20, .28), (.74, .65, .47)), 11, .12, 2)
    m += [bx((0, .78, .45), (1.3, .035, .42), WD, ax=0), quad((0, .52, .875), (1.28, 0, 0), (0, .24, 0), MT.cloth('stcl', (.36, .22, .07), weave=0, dirtk=.6, motifs=(.3, (.50, .10, .05), .6)), 1.2, 5, 2), bx((0, .38, .45), (1.25, .36, .38), WD, ax=1, faces='xXz')]
    JD = MT.flat('jade', (.16, .36, .28), .25, 0., var=.4); y = .815
    m += basket((-1.05, y, .55), .17, .11, WICK, 9, RICE) + basket((-.68, y, .30), .15, .10, WICK, 9, HERB2) + [lathe([(0, 0), (.05, 0), (.085, .09), (.075, .17), (.03, .21), (.035, .27), (.05, .28), (0, .26)], 8, JD, 1.3).tf(None, (-.35, y, .25)), lathe([(0, 0), (.07, 0), (.10, .10), (.07, .20), (.05, .22), (0, .21)], 8, CLAY, 1.3).tf(None, (-.12, y, .30)), lathe([(0, 0), (.05, .0), (.075, .05), (.11, .08), (.10, .085), (0, .04)], 9, BZ, 1.4).tf(None, (.15, y, .28)), bevelbox((.52, y + .10, .30), (.16, .10, .11), .01, None, WL_, 1.3), bevelbox((.86, y + .07, .32), (.12, .07, .10), .01, None, WL_, 1.3)]
    m += [quad((.0, y + .004, .62), (.36, 0, 0), (0, 0, -.16), MT.reg('bagua', lambda c: (lambda x, z, n: (lambda R, a: dict(col=mix(np.array([.55, .49, .36]) * (1 + .3 * n)[:, None], (.13, .05, .04), np.clip(ss(.03, .015, np.abs(R - .42)) + ss(.03, .015, np.abs(R - .20)) + (R > .24) * (R < .39) * (np.abs((R - .24) * 20 % 1 - .5) < .3) * (np.abs((a / .785) % 1 - .5) < .33) + (R < .19) * (np.sin(a + R * 12) > 0), 0, 1)), rough=np.full(c.n, .9)))(np.hypot(x, z), np.arctan2(x, z) + 3.1416))((c.u - .5) * 2.2, (c.v - .5) * 1., fbm(c.P, 12, 3, 492))), 2.)] + [lathe([(.022, 0), (.03, .10), (.028, .10), (0, .02)], 7, WR, 1.4).tf(None, (.48, y, .62))] + [tube([(.48, y + .05, .62), (.48 + a, y + .22, .62 + b)], .005, 3, WD) for a, b in ((.03, .02), (-.03, .01), (.01, -.03))]
    m += [pole((1.62, 0, .8), (1.62, 2.35, .85), .03, .025, BB, 5), pole((1.5, 2.25, .85), (1.98, 2.27, .85), .014, .014, BB, 4), dbl_sheet([[(1.76 + a * .20, 2.24 - t * 1.4, .85 + .05 * np.sin(t * 4)) for a in (-1, 1)] for t in np.linspace(0, 1, 5)], paper('mingq', (.60, .55, .42), lambda c: zi('命', (c.u - .12) / .76, (c.v - .20) / .34) + (np.abs(np.hypot((c.u - .5) * .4, (c.v - .74) * 1.4) - .13) < .012), (.10, .07, .06)), 1.6)]
    m += [strip((x, 1.95, .80), l, .06, CR if i % 2 else TL, i, wind=.02) for i, (x, l) in enumerate(((-1.1, .3), (-.75, .22), (.8, .34), (1.1, .24)))] + [tube([(-.4, 1.98, .78), (-.4, 1.6, .78)], .005, 3, RP), lathe([(.0, .20), (.06, .16), (.075, .02), (.09, 0), (.07, 0), (0, .12)], 8, BZ, 1.4).tf(None, (-.4, 1.42, .78))] + lampion((.35, 1.72, .80), .8, LPW)
    m += [k for x, z, a in ((-1.8, .3, 0), (-1.75, -.35, 20)) for k in [bevelbox((x, .22, z), (.27, .22, .24), .015, rot('y', a), WD, .8)]]; out('town_stall', m, 512, 1.7, light=[.35, 1.6, 1.0, '#ff9a48', 14, 6], col=[1.6, .9], tall=True, use='杂货摊(钱半仙)，NPC 站摊后 (0,0,-.5)')
WL_ = wood('lacqr', (.20, .13, .09), paint=(.24, .05, .03), seed=191, worn=.7, rough=.6)
BRK = MT.reg('citybrick', lambda c: (lambda n, n2, j, big: dict(col=mix(mix(np.array([.225, .23, .225]) * (1 + .4 * n + .3 * n2)[:, None], (.075, .072, .066), j * .75), np.array([.12, .145, .08]), ss(.05, .4, big + .22 - c.P[:, 1] * .09) * .65), rough=np.full(c.n, .9), h=-j * .010 + n2 * .004))(fbm(c.P, 2.5, 4, 511), fbm(c.P, 22, 3, 512), joints(.46, .20, .014, .46)(c), fbm(c.P, 1.1, 4, 513)))
def citywall(L, H, T, seed, mer=True, x0=0., tp=.10):
    """收分城墙段：墙身+散水+垛口(前侧 +Z)"""
    q = lambda y: T + tp * (1 - y / H); ys = (0, .5, H * .5, H); X = np.linspace(-L / 2, L / 2, 5); F_ = grid(np.array([[(x0 + x, y - (.08 if y == 0 else 0), q(y)) for x in X] for y in ys]), BRK, .8); F_.F = F_.F if True else F_.F; m = [F_] + R180([F_], x0, 0); m += [quad((x0, H, 0), (L / 2, 0, 0), (0, 0, -T), SB, .7, 5, 3)] + ledge(L / 2, T + tp + .10, -.08, .34, SBD, x0, seed=seed, dens=.7, top=True)
    if mer:
        n = max(1, int(round(L / 1.25))); w = L / n; b0 = [bx((x0 - L / 2 + w * .5, H + .33, T - .16), (w * .32, .37, .16), BRK, faces='xXzZ', dens=.8), bx((x0 - L / 2 + w * .5, H + .74, T - .16), (w * .36, .05, .20), SB, dens=.7), bx((x0 - L / 2 + w * .5, H + .12, T - .16), (w * .5, .16, .13), BRK, faces='YzZ', dens=.7)]; m += b0
        for i in range(1, n): m += turn(b0, None, (w * i, 0, 0))
        m += [bx((x0, H + .16, -T + .12), (L / 2, .18, .10), BRK, faces='YzZ', dens=.5)]
    return m
@env
def town_wall():
    r = RS(521); m = citywall(5.0, 2.9, .62, 521); m += [strip((1.4, 2.7, .72), .9, .3, CR, 1, wind=.10, n=7), quad((-1.2, 1.45, .705), (.20, 0, 0), (0, .28, .012), paper('gaoshi', (.58, .53, .41), lambda c: glyphs(c.u * 5, c.v * 6, 11) * (np.minimum(np.minimum(c.u, 1 - c.u), np.minimum(c.v, 1 - c.v)) > .1) * .85, (.13, .10, .09)), 1.6)]; tufts([(-2, 0, .9), (.6, 0, .92), (2.2, 0, .9), (-.9, 0, -.9), (1.5, 0, -.9)], LG, r, 4, .42, .30, None, m); out('town_wall', m, 512, 2.5, col=[2.5, .75], use='城墙直段，5m 模数，垛口朝+Z(城外)')
@env
def town_wall_corner():
    """角台(方 2.4m)，可接任意方向城墙，上立望灯"""
    r = RS(531); H = 3.3; T = 1.15; F_ = grid(np.array([[(x, y, T + .14 * (1 - y / H)) if False else (x * (T + .14 * (1 - y / H)), y, T + .14 * (1 - y / H)) for x in np.linspace(-1, 1, 4)] for y in (-.08, .5, 1.7, H)]), BRK, .8); m = [F_] + turn([F_], rot('y', 90)) + turn([F_], rot('y', 180)) + turn([F_], rot('y', 270)); m += [quad((0, H, 0), (T, 0, 0), (0, 0, -T), SB, .8, 4, 4)] + ledge(T + .25, T + .25, -.08, .34, SBD, seed=531)
    b0 = [bx((-T + .28, H + .33, T - .15), (.28, .37, .15), BRK, faces='xXzZ'), bx((-T + .28, H + .74, T - .15), (.31, .05, .19), SB), bx((.1, H + .10, T - .15), (T - .1, .14, .12), BRK, faces='YzZ', dens=.7), bx((.42, H + .33, T - .15), (.28, .37, .15), BRK, faces='xXzZ'), bx((.42, H + .74, T - .15), (.31, .05, .19), SB)]; m += b0; [m.extend(turn(b0, rot('y', a))) for a in (90, 180, 270)]
    m += [pole((0, H, 0), (0, H + 2.2, 0), .07, .06, WR, 7, .01), beam((.30, H + 2.05, 0), (.42, .035, .035), WR)] + lampion((.55, H + 1.62, 0), 1.35, LPW); m += [tube([(.55, H + 2.02, 0), (.55, H + 1.98, 0)], .01, 3, RP)]; tufts([(1.5, 0, 1.2), (-1.5, 0, 1.3), (0, 0, 1.5)], LG, r, 4, .4, .3, None, m); out('town_wall_corner', m, 512, 1.4, light=[.55, 4.9, 0, '#ff9a48', 22, 9], col=[1.45, 1.45], tall=True, use='城墙角台/端头，四面同构')
@env
def town_gate():
    """镇门：砖券门洞(净宽 3.2 高 3.3)+门楼+栖霞匾，门扇半开"""
    r = RS(541); L, H, T = 7.2, 4.1, 1.05; a = 1.6; sp = 1.75; m = []
    th = np.linspace(0, np.pi, 11); arc = np.array([(a * np.cos(q), sp + 1.55 * np.sin(q)) for q in th]); inn = np.concatenate([[(a, -.05)], arc, [(-a, -.05)]]); X = np.concatenate([[(L / 2, -.05)], [(lerp(L / 2, -L / 2, t), H) if .12 < t < .88 else ((L / 2 if t < .5 else -L / 2), H * (.55 if t in (0, 1) else 1)) for t in np.linspace(0, 1, 11)], [(-L / 2, -.05)]]); tpz = lambda y: T + .10 * (1 - np.clip(y, 0, H) / H)
    F_ = grid(np.array([[(lerp(i[0], o[0], s), lerp(i[1], o[1], s), tpz(lerp(i[1], o[1], s))) for i, o in zip(inn, X)] for s in (1, .5, 0)]), BRK, .85, False, False); m += [F_] + R180([F_]); tun = grid(np.array([[(x, y, z) for x, y in inn] for z in (T + .06, 0, -T - .06)]), BRK, .6); m.append(tun)
    ring = np.array([[(p[0] * k, sp + (p[1] - sp) * k if p[1] > sp else p[1], T + .12 + e) for p in inn] for k, e in ((1.16, -.08), (1.16, .02), (1.0, .02), (1.0, -.10))]); RG = grid(ring, SB, 1., False, False, 30); m += [RG] + R180([RG])
    for s in (-1, 1): m += [grid(np.array([[(s * (L / 2 + (.0)), y, z * tpz(y)) for z in (-1, 0, 1)] for y in (-.05, 1.4, H)]), BRK, .5, False, s < 0)] + ledge((L / 2 - a) / 2 - .02, T + .22, -.08, .34, SBD, s * (L / 2 + a + .04) / 2, seed=542 + s)
    m += [quad((0, H, 0), (L / 2, 0, 0), (0, 0, -T), SB, .7, 6, 3)]; b0 = [bx((-L / 2 + .45, H + .30, T - .13), (.33, .32, .14), BRK, faces='xXzZ', dens=.8), bx((-L / 2 + .45, H + .66, T - .13), (.36, .05, .18), SB, dens=.7)]; m += b0; [m.extend(turn(b0, None, (x, 0, 0))) for x in (.95, L - 1.85, L - .9)]; m += [bx((0, H + .10, T - .12), (L / 2, .12, .10), BRK, faces='YzZ', dens=.6), bx((0, H + .10, -T + .12), (L / 2, .12, .10), BRK, faces='YzZ', dens=.5)]
    W, D = 2.1, .78; m += facade([-W, -.75, .75, W], ['win', 'lat', 'win2'], D, H + .02, H + 1.75, PLG, sill=H + .55); m += [quad((0, H + .9, -D), (-W, 0, 0), (0, .85, 0), PLG, .4, 4, 2)] + [k for s in (-1, 1) for k in endwall(D, H, H + 1.75, W, s, PLG, H + 2.5)]; m += gable(5.4, 1.65, H + 3.15, 1.35, up=.40, step=.5, nu=15)
    m += [quad((0, 3.98, T + .24), (.95, 0, 0), (0, .36, .06), plaque('pq_qixia', '栖霞', ink=(.80, .60, .25)), 1.5), bx((0, 3.98, T + .18), (1.0, .40, .03), WB, rot('x', 9), .5)]
    DR = MT.reg('gatedoor', lambda c: (lambda o, x, y: (lambda d: dict(col=mix(o['col'], (.42, .33, .20), ss(.055, .045, d) * .8), rough=o['rough'], metal=ss(.055, .045, d) * .7, h=o['h'] + np.sqrt(np.clip(1 - (d / .055) ** 2, 0, 1)) * .03))(np.hypot((x % 1 - .5) * .28, (y % 1 - .5) * .32)))(MATS['wr'](c), c.uv[:, 0] / .28, c.uv[:, 1] / .32))
    for s, an in ((-1, 74), (1, 40)):
        R = rot('y', -s * an) if s > 0 else rot('y', an); p = V(s * a * .97, 0, -.15); Q = np.array([[(-s * x, y0_, z) for x in (0.02, .75, 1.5)] for y0_, z in ((3.0, .05), (1.5, .05), (.06, .05))]); d1 = grid(Q, DR, 1., False, s < 0); d2 = grid(Q * V(1, 1, -1), DR, .7, False, s > 0); d2.share = None; e = bx((-s * 1.51, 1.53, 0), (.02, 1.47, .05), WR, ax=1, dens=.5); m += grp([d1, d2, e], R, p)
    m += lampion((-2.15, 2.75, T + .55), 1.45, LPW) + lampion((2.15, 2.75, T + .55), 1.45, LPW) + [beam((s * 2.15, 3.25, T + .30), (.035, .035, .32), WR) for s in (-1, 1)]; tufts([(-3.4, 0, 1.45), (3.5, 0, 1.4), (2., 0, 1.5), (-3.4, 0, -1.4)], LG, r, 4, .4, .3, None, m)
    out('town_gate', m, 1024, 3.6, light=[[-2.15, 2.7, 1.9, '#ff9a48', 24, 9], [2.15, 2.7, 1.9, '#ff9a48', 24, 9]], colliders=[[-2.6, 0, 1.0, 1.2], [2.6, 0, 1.0, 1.2]], tall=True, use='镇门，净宽 3.2m；匾朝+Z(城外)；碰撞见 colliders[x,z,半宽x,半宽z]')


@env
def town_dock():
    """渡口木码头：3m×7m，近端接岸(-Z)，远端系舟柱挂灯"""
    r = RS(551); m = []
    for i in range(20):
        z = -3.35 + i * .352
        if i == 13: m.append(bx((-.8, .42, z), (.7, .035, .16), WD2, rot('y', 5), .8, 'xXYzZ', ax=0)); continue
        m.append(bx((r.uniform(-.05, .05), .42 + r.uniform(-.008, .012), z), (1.45 + r.uniform(-.08, .08), .035, .165), WD2 if i % 3 else WD, rot('y', r.uniform(-1.3, 1.3)), .75, 'xXYzZ', ax=0))
    m += [bx((s * 1.15, .30, 0), (.08, .09, 3.45), WD, ax=2, dens=.6, faces='xXzZ') for s in (-1, 1)]; P1 = [pole((-1.38, -1.4, 0), (-1.42, 1.12, 0), .10, .09, WD, 7, .01, dens=.8), torus_mesh((-1.41, .80, 0), .10, .022, 8, 4, RP), torus_mesh((-1.41, .85, 0), .10, .022, 8, 4, RP)]
    for z in (-2.6, -.3, 3.2): m += grp([k.copy() for k in P1], None, (0, 0, z)) if z == -2.6 else turn(m_p, None, (0, 0, z + 2.6)); m_p = m[-3:] if z == -2.6 else m_p
    m += turn(m_p, rot('y', 180), (0, 0, 0), (0, 0, 0)) + turn(m_p, rot('y', 180), (0, 0, -2.9), (0, 0, 0)) + [pole((1.42, -1.4, 3.2), (1.45, 2.9, 3.2), .10, .07, WD, 7, .015), beam((1.10, 2.75, 3.2), (.42, .035, .035), WD)] + lampion((.80, 2.28, 3.2), 1.25, LPW) + [tube([(.8, 2.72, 3.2), (.8, 2.62, 3.2)], .01, 3, RP)]
    m += [tube([(-1.4, .95, -2.6), (-1.42, .66, -1.5), (-1.41, .92, -.3)], .022, 4, RP, .8, sub=3), tube([(-1.41, .92, -.3), (-1.42, .62, 1.4), (-1.41, .92, 3.2)], .022, 4, RP, .8, sub=3)] + [torus_mesh((-.85, .48 + i * .045, 2.6), .22 - .01 * i, .026, 12, 4, RP) for i in range(3)] + basket((.9, .455, -2.3), .27, .3, WICK, fill=None) + [bevelbox((1.0, .66, -1.6), (.22, .20, .2), .015, rot('y', 14), WD, .9)]
    out('town_dock', m, 1024, 1.5, light=[.8, 2.2, 3.2, '#ff9a48', 20, 8], walk=.46, use='渡口木码头，沿Z长7m，台面高 .46，近岸端 -Z；柱深入水下1.4m')
@env
def town_boat():
    """乌篷船，长 5.6"""
    HU = wood('hull', (.20, .15, .11), paint=(.055, .05, .045), seed=561, worn=.7, moss=.12); t = np.linspace(-1, 1, 13); prof = [(1., .50), (.96, .32), (.80, .08), (.45, -.10), (0, -.14)]; Q = []
    hw = lambda z: .70 * (1 - np.abs(z) ** 2.6 * .72); up = lambda z: .34 * np.abs(z) ** 2.4
    sec = [(x, y) for x, y in prof] + [(-x, y) for x, y in prof[-2::-1]]; out_ = np.array([[(x * hw(z), y + up(z), z * 2.8) for x, y in sec] for z in t]); inn = np.array([[(x * hw(z) * .90, max(y + .06, .06) + up(z) if k not in (0, len(sec) - 1) else y + up(z), z * 2.72) for k, (x, y) in enumerate(sec)] for z in t])
    for a in (out_, inn): a[:, :, 1] += .12
    m = [grid(out_, HU, .8, False, True, 50), grid(inn, WD, .7, False, False, 50)] + [grid(np.array([out_[:, k], inn[:, k]]), WD, .9, False, k == 0) for k in (0, len(sec) - 1)]; m += [grid(np.array([out_[k], inn[k]]), HU, .7, False, k != 0) for k in (0, -1)]
    for mm in m[:2]: mm.x['gl'] = mm.P[:, 2].copy(); mm.x['ga'] = mm.v * 0 + mm.u * 1.2; mm.x['gb'] = mm.P[:, 1] * .2; mm.x['id'] = np.floor(mm.u * 9)
    m += [bx((0, .60, z), (.60, .025, .16), WD, ax=0) for z in (-1.75, 1.7)] + [bx((0, .46, z), (.52, .02, .20), WD, ax=0, faces='YzZ') for z in (-.8, -.35, .1, .55, 1.0)]
    RD = MT.reg('reed', lambda c: (lambda o: dict(col=o['col'] * np.array([.42, .38, .36]), rough=o['rough'], h=o['h']))(MATS['wick'](c))); a = np.linspace(-.12, np.pi + .12, 11)
    for z0, z1, k in ((-1.15, .05, 1.), (-.05, .95, .93)): m += list(flat_([shell(np.array([[(np.cos(q) * .74 * k, .58 + np.sin(q) * .72 * k, z) for q in a] for z in np.linspace(z0, z1, 4)]), .03, RD, WICK, False, 1., .4, True, 50)])); m += [tube([(np.cos(q) * .77 * k, .58 + np.sin(q) * .75 * k, z) for q in a], .022, 4, BB, .8) for z in (z0 + .03, z1 - .03)]
    m += [pole((.35, .75, -2.7), (.95, .10, -3.6), .03, .028, WD, 5), beam((1.05, -.02, -3.75), (.10, .016, .30), WD, rot('x', 34)), pole((-.35, .62, -1.6), (-.45, .70, 2.6), .025, .022, BB, 5)] + lampion((0, 1.02, 1.12), .75, LP, tas=False) + [torus_mesh((.0, .66, 2.1), .16, .024, 10, 4, RP), torus_mesh((.0, .70, 2.1), .14, .024, 10, 4, RP)]
    out('town_boat', m, 1024, .9, light=[0, 1.0, 1.3, '#ff9a48', 12, 5], col=[.85, 2.8], use='乌篷船，船头 +Z；水面约在 y=.18')
@env
def town_lantern_string():
    r = RS(571); m = []; L = 3.0; cv = lambda x: 3.15 - .55 * (1 - (x / L) ** 2)
    P1 = [pole((-L, -.1, 0), (-L - .02, 3.5, 0), .065, .05, WR, 7, .01), torus_mesh((-L, 3.15, 0), .06, .016, 8, 4, RP), lathe([(.17, -.05), (.18, .14), (.08, .20)], 7, SB, .9).tf(None, (-L, 0, 0))]; m += P1 + turn(P1, rot('y', 180)); m += [tube([(x, cv(x), 0) for x in np.linspace(-L, L, 13)], .012, 4, RP, .8)]
    for i, x in enumerate(np.linspace(-2.35, 2.35, 6)): s = (.95, .75, 1.05, .8, 1.0, .75)[i]; m += lampion((x, cv(x) - .10 - .30 * s, 0), s, LPW if i % 2 == 0 else LP) if i != 3 else lampion((x, cv(x) - .10 - .30 * s, 0), s, M_('lan0d'))
    m += [strip((x, cv(x), 0), .35 + .2 * r.rand(), .06, CR if i % 2 else TL, i, wind=.05) for i, x in enumerate((-1.9, -.95, .0, .95, 1.9))]; out('town_lantern_string', m, 512, .25, light=[[-1.4, 2.3, 0, '#ff9a48', 14, 7], [1.4, 2.3, 0, '#ff9a48', 14, 7]], colliders=[[-3, 0, .15, .15], [3, 0, .15, .15]], tall=True, sway=.0, use='跨街灯笼串，两柱间距 6m')
paper('lan0d', (.34, .29, .22), None, (.12, .08, .06))
@env
def town_drying_rack():
    r = RS(581); m = []; P1 = [pole((-1.5, -.05, -.35), (-1.45, 1.9, .03), .035, .03, BB, 6), pole((-1.5, -.05, .35), (-1.45, 1.9, -.03), .035, .03, BB, 6)]; m += P1 + turn(P1, rot('y', 180)) + [pole((-1.75, 1.78, 0), (1.75, 1.80, 0), .03, .028, BB, 6), pole((-1.6, .95, .16), (1.6, .97, .16), .024, .022, BB, 5)]
    def cloth_(x0, x1, y0, l, mat, z=0., s=1.): X = np.linspace(x0, x1, 7); return [dbl(grid(np.array([[(x + .02 * np.sin(t * 4), y0 - a, z + d + (.035 * np.sin(x * 14 + s) + .03) * t * np.sign(d + 1e-3)) for x in X] for t, a, d in ((1, l * .6, -.035), (.4, .15, -.035), (0, -.035, 0.), (.4, .18, .035), (.7, l * .6, .035), (1, l, .04))]), mat, 1.1))]
    m += cloth_(-1.25, -.45, 1.79, 1.05, INKC, s=1) + cloth_(-.30, .35, 1.80, .85, LIN, s=2) + cloth_(.5, 1.25, 1.80, 1.15, MT.cloth('faded', (.33, .15, .10), weave=0, dirtk=.5), s=3)
    Fm = MT.flat('fish', (.34, .33, .30), .55, .1, var=.5)
    for i in range(6): x = -1.3 + i * .22; m.append(strand([(x, .95, .16), (x + .01, .80, .17), (x, .64, .18), (x + .02, .52, .18)], .085, .3, 3, 5, Fm, taper=(.15, 1., .8, .25, .9)))
    m += [torus_mesh((1.0, .10 + .02 * i, .5), .2, .02, 10, 4, RP) for i in range(1)] + basket((.55, 0, .55), .26, .22, WICK, 9); out('town_drying_rack', m, 512, .6, col=[1.6, .35], use='晾衣晒鱼架')
@env
def town_firewood():
    r = RS(591); m = []; L1 = lathe([(0, -.42), (.09, -.42), (.095, 0), (.09, .42), (0, .42)], 6, WD, 1.1).tf(rot('x', 90)); k0 = None; END = MT.reg('logend', lambda c: (lambda R, n, o: dict(col=mix(o['col'], np.array([.38, .29, .18]) * (1 + .25 * np.sin(R * 260) + .3 * n)[:, None], ss(.7, .9, np.abs(c.N[:, 2]))), rough=o['rough'], h=o['h']))(np.hypot(c.u - .5, c.v) * .1, fbm(c.P, 30, 3, 592), MATS['wd1'](c))); L1.setmat(END)
    for j in range(5):
        for i in range(8 - (j % 2) - (1 if j > 3 else 0) * 2):
            p = V(-.70 + i * .20 + (j % 2) * .10 + (.1 if j > 3 else 0) * 2, .10 + j * .172, r.uniform(-.06, .06)); R = rot('z', r.rand() * 360)
            if k0 is None: k0 = L1.tf(None, p); m.append(k0); p0 = p
            else: m += turn([k0], R, p - p0, p0)
    planks = [setattr(k, 'x', {**k.x, 'gl': k.P[:, 2].copy(), 'ga': k.u * .6, 'gb': k.u * 0, 'id': np.zeros(len(k.P))}) for k in m[:1]]; m += [pole((s * .84, -.05, z), (s * .88, 1.1, z), .035, .03, WD, 5) for s in (-1, 1) for z in (-.2, .2)] + [lathe([(0, 0), (.25, 0), (.24, .36), (0, .37)], 9, END, 1.).tf(None, (1.35, 0, .3)), beam((1.35, .55, .3), (.016, .30, .022), WD, rot('z', 28)), bevelbox((1.22, .40, .3), (.10, .055, .016), .01, rot('z', 28), IR, 1.6)]; m[-3].setmat(WD); out('town_firewood', m, 512, .9, col=[.9, .45], use='柴垛与劈柴墩')
@env
def town_barrels():
    r = RS(601); BR = lathe([(0, 0), (.27, 0), (.33, .22), (.345, .42), (.33, .62), (.28, .82), (.25, .82), (.24, .78), (0, .78)], 14, WD, 1., 45); BR.x['gl'] = BR.P[:, 1].copy(); BR.x['ga'] = np.floor(BR.u * 14) * .3 + BR.u; BR.x['gb'] = BR.u * 0; BR.x['id'] = np.floor(BR.u * 14); H1 = [torus_mesh((0, y, 0), q, .014, 14, 4, IR) for y, q in ((.14, .315), (.68, .318))]; B1 = [BR] + H1; m = B1 + turn(B1, rot('y', 70), (.72, 0, .10)) + turn(B1, rot('y', 160), (.33, 0, -.62))
    m += grp([k.copy() for k in turn(B1)], rot('z', 90) @ rot('y', 30), (.15, .345, .95)) if False else []; SK = MT.cloth('sack', (.34, .28, .18), weave=0, dirtk=.6); sk = lambda P: np.minimum.reduce([ell(P, (-.75, .16, .25), (.38, .19, .25)), ell(P, (-.72, .44, .22), (.34, .16, .22), rot('z', 8)), ell(P, (-.55, .17, -.35), (.24, .30, .22))]) + .012 * fbm(P, 9, 3, 602); m.append(sc(sk, (-1.25, -.05, -.7), (-.2, .75, .6), .03, 520, SK, 1.)); m += basket((.75, .0, .85), .28, .24, WICK, 10, RICE) + [torus_mesh((0, .83 + .03 * i, 0), .17, .02, 10, 4, RP) for i in range(2)]; out('town_barrels', m, 512, .8, col=.85, use='木桶、粮袋、箩筐一组(可破坏)')
@env
def town_table_set():
    r = RS(611); m = [bx((0, .74, 0), (.52, .03, .52), WD, ax=0), bx((0, .64, 0), (.44, .06, .44), WD, ax=0, faces='xXzZ')]; L1 = [bx((.42, .36, .42), (.04, .36, .04), WD, ax=1, faces='xXzZ')]; m += L1; [m.extend(turn(L1, rot('y', a))) for a in (90, 180, 270)]
    S_ = [bx((0, .43, .85), (.46, .028, .13), WD, ax=0)] + [bx((s * .36, .21, .85), (.03, .21, .10), WD, ax=1, faces='xXzZ') for s in (-1, 1)]; m += S_; m += turn(S_, rot('y', 95)) + turn(S_, rot('y', 184)); BW = MT.flat('bowlg', (.32, .36, .33), .35, 0., var=.3)
    m += [lathe([(.03, 0), (.045, .015), (.085, .06), (.075, .06), (0, .02)], 9, BW, 1.5).tf(None, p) for p in ((-.25, .77, .2), (.28, .77, .05), (.05, .77, -.3))] + [lathe([(0, 0), (.09, 0), (.12, .08), (.10, .17), (.04, .20), (.045, .23), (0, .24)], 10, CLAY, 1.4).tf(None, (0, .77, .02)), tube([(.10, .87, .02), (.17, .92, .03)], [.02, .012], 5, CLAY, 1.3)] + [lathe([(0, 0), (.035, 0), (.03, .14), (0, .15)], 6, CR, 1.4).tf(None, (-.15, .77, -.12)), lathe([(.004, 0), (.014, .02), (.008, .05), (0, .07)], 5, FL).tf(None, (-.15, .92, -.12))]; out('town_table_set', m, 512, .75, light=[-.15, 1.05, -.1, '#ff9a48', 6, 4], use='茶桌条凳')
@env
def town_brazier():
    """铁篮火盆"""
    m = [pole((np.sin(a) * .36, 0, np.cos(a) * .36), (np.sin(a) * .12, .78, np.cos(a) * .12), .028, .024, IR, 5, 0, n=2) for a in (0, 2.09, 4.19)] + [torus_mesh((0, .42, 0), .245, .014, 12, 4, IR), lathe([(0, .72), (.17, .74), (.25, .86), (.24, .86), (.16, .78)], 10, IR, 1.), torus_mesh((0, 1.10, 0), .33, .022, 14, 4, IR)] + [tube([(np.sin(a) * .22, .82, np.cos(a) * .22), (np.sin(a) * .31, .96, np.cos(a) * .31), (np.sin(a) * .34, 1.18, np.cos(a) * .34)], [.016, .016, .01], 4, IR) for a in np.linspace(0, 6.283, 9)[:-1]]; r = RS(621); ck = [rockf((r.uniform(-.15, .15), 1.0, r.uniform(-.15, .15)), (.11, .09, .10), 622 + i, 8) for i in range(9)]; m.append(sc(lambda P: np.minimum(np.minimum.reduce([q(P) for q in ck]), ell(P, (0, .90, 0), (.24, .10, .24))), (-.36, .78, -.36), (.36, 1.2, .36), .026, 320, COAL, 1.3)); WCC = M_('wc'); m += [pole((-.22, .98, .10), (.18, 1.22, -.08), .045, .04, WCC, 6), pole((.16, .96, .16), (-.12, 1.20, -.12), .04, .035, WCC, 6)]; out('town_brazier', m, 256, .38, light=[0, 1.5, 0, '#ff7a2a', 26, 9], use='铁篮火盆(夜间照明)，火焰特效挂 y=1.1')
@env
def town_notice_board():
    """悬赏榜"""
    r = RS(631); m = [pole((s * .95, -.1, 0), (s * .95, 2.05, 0), .07, .06, WR, 7, .006) for s in (-1, 1)] + [bx((0, .85 + i * .24, 0), (.95, .115, .03), WD, rot('z', r.uniform(-.5, .5)), .9, ax=0) for i in range(5)]; A = list(flat_([roof(2.5, .45, 2.40, .30, TIO, WD, side=1, up=.10, th=.05, dens=1.1, nu=9, nv=4)] + discs(2.5, .45, 2.40, .30, 0, 1, .10, TIO, .4))); m += A + R180(A) + ridge(2.35, 2.36, 0, S3, .09, orn=False, up=.10)
    for i, (x, y, w, h, a) in enumerate(((-.62, 1.52, .20, .27, 3), (-.18, 1.42, .19, .30, -4), (.27, 1.55, .17, .22, 6), (.66, 1.40, .20, .28, -2), (-.55, .98, .22, .16, -5), (.08, .98, .15, .19, 7), (.52, .95, .14, .14, -9))):
        R = rot('z', a); red = i in (1, 3); mt = paper('nt%d' % i, (.60, .55, .43), (lambda c, i=i: (glyphs(c.u * 4, c.v * 5, 60 + i) * (np.abs(c.u - .5) < .4) * (c.v > .34) * (c.v < .92) + zi('令' if i == 1 else '名', (c.u - .25) / .5, (c.v - .03) / .28)) * .9) if i != 0 else (lambda c: np.maximum((np.abs(np.hypot((c.u - .5) * .8, c.v - .36) - .19) < .02) + (np.hypot((np.abs(c.u - .5) - .1) * 1, c.v - .34) < .025) + (np.abs(c.v - .46) < .012) * (np.abs(c.u - .5) < .07) + (np.hypot((c.u - .5) * .8, c.v - .20) < .13) * (c.v < .26), glyphs(c.u * 5, c.v * 6, 5) * (c.v > .68) * (c.v < .92) * (np.abs(c.u - .5) < .4))), (.42, .07, .04) if red else (.10, .08, .07)); Q = np.array([[R @ V(w * a_, -h * b_, 0) + V(x, y, .045 + .03 * (b_ > .5) * (i % 3)) for a_ in (-1, 1)] for b_ in (-1, 0, 1)]); m.append(dbl(grid(Q, mt, 1.8, False, True)))
    m += [strip((.9, 2.0, .10), .5, .09, CR, 1, wind=.05)] + lampion((-1.22, 1.80, .10), .8, LP) + [beam((-1.1, 2.08, .10), (.16, .02, .02), WR)]; tufts([(-.95, 0, .1), (.95, 0, .12)], LG, r, 4, .3, .25, None, m); out('town_notice_board', m, 512, .5, light=[-1.22, 1.8, .4, '#ff9a48', 12, 5], col=[1.05, .2], use='悬赏榜')
CARVE = stone('ritst', (.24, .245, .25), moss=.05, seed=641, lichen=.15)
@env
def town_rift_altar():
    """烬渊秘境祭坛：裂开的圆坛，中央悬烬，三根断柱以铁链相锁"""
    r = RS(641); base = MATS['ritst']
    def f_(c):
        o = base(c); x, z = c.P[:, 0], c.P[:, 2]; R = np.hypot(x, z); a = np.arctan2(x, z); up = (c.N[:, 1] > .6) * (c.P[:, 1] > .3); n = fbm(c.P, 3, 3, 642); ck = fbm(c.P * V(1, 0, 1) + n[:, None] * .05, 1.5, 4, 643, ridge=True); g = np.maximum.reduce([ss(.014, .007, np.abs(R - 1.42)), ss(.014, .007, np.abs(R - 1.08)), glyphs(a / 6.2832 * 20 + .5, (1.40 - R) / .30, 44) * (R > 1.10) * (R < 1.40)]) * up; lv = ss(.80, .93, ck) * (.35 + .65 * ss(1.9, .5, R)) + ss(.62, .50, R + .05 * n) * up * .0; lv = lv * (c.N[:, 1] > .2); gg = np.clip(np.maximum(g * (.5 + .7 * n), lv), 0, 1); o['col'] = mix(o['col'], (.08, .05, .04), np.maximum(g, ss(.70, .85, ck) * (c.N[:, 1] > .2)) * .8); o['emi'] = mix(np.array([.85, .20, .03]) * np.ones((c.n, 1)), (1., .62, .25), ss(.6, 1., gg)) * gg[:, None]; o['h'] = o['h'] - g * .008 - lv * .02; return o
    RT = MT.reg('ritual', f_)
    def disc(P): R = np.hypot(P[:, 0], P[:, 2]); a = np.arctan2(P[:, 0], P[:, 2]); k = np.cos(((a + np.pi / 8) % (np.pi / 4)) - np.pi / 8); d = np.minimum.reduce([np.maximum(np.abs(P[:, 1] - .03) - .13, R * k - 2.15), np.maximum(np.abs(P[:, 1] - .15) - .15, R * k - 1.85), np.maximum(np.abs(P[:, 1] - .28) - .14, R - 1.55)]); return smax(d, -(ell(P, (0, .50, 0), (.50, .26, .50))), .03) + .010 * fbm(P, 5, 4, 644)
    m = [sc(disc, (-2.3, -.1, -2.3), (2.3, .5, 2.3), .05, 1500, RT, .9)]
    PS = stone('rpst', (.26, .26, .265), moss=.08, seed=645, carve=lambda c: glyphs(np.arctan2(c.P[:, 0] - np.round(c.P[:, 0]), c.P[:, 2]) * 2, c.P[:, 1] / .22, 46) * (c.P[:, 1] > .7) * (c.P[:, 1] < 1.9) * .7); tops = []
    for i, (a, h) in enumerate(((.55, 2.6), (2.65, 2.15), (4.6, 1.5))):
        c = V(np.sin(a) * 1.72, 0, np.cos(a) * 1.72); q = unit(V(np.sin(a), 0, np.cos(a))); 
        def pf(P, c=c, h=h, q=q, i=i): u = P - c; y = u[:, 1]; w = .20 + .05 * np.clip(y / 2.5, 0, 1); d = box(u, (0, h / 2, 0), (.19, h / 2 + .1, .19), .03, rot('y', np.degrees(a))); d = np.minimum(d, box(u, (0, .32, 0), (.30, .16, .30), .03, rot('y', np.degrees(a)))); b = -q * (y ** 2 * .055)[:, None]; return smax(d, y - h + .5 * (u @ V(.5, 0, .4)) + .08 * fbm(P, 6, 3, 646 + i), .02) + .010 * fbm(P, 7, 4, 646)
        m.append(sc(pf, c - V(.45, .1, .45), c + V(.45, h + .2, .45), .034, 420, PS, .9)); tops.append(c + V(0, h * .80, 0))
    E = V(0, 1.45, 0)
    for t_ in tops: P_ = [t_, lerp(t_, E, .5) - V(0, .22, 0), E]; m += chain(P_, .055, IR)
    EM = stone('emberst', (.10, .06, .05), moss=0, lichen=0, ember=1.6, seed=647, scale=2.2, crack=1.); m.append(sc(rockf(E, (.30, .40, .27), 648, 14, .08), E - .5, E + .5, .03, 420, EM, 1.6)); sh = [rockf(E + V(np.sin(i * 2.1) * .55, -.35 + .22 * i % .7, np.cos(i * 2.1) * .5), (.08, .10, .07), 650 + i, 8) for i in range(5)]; m.append(sc(lambda P: np.minimum.reduce([q(P) for q in sh]), E - V(.8, .8, .8), E + V(.8, .7, .8), .03, 160, EM, 1.2)); m += [strip(tops[0] + V(-.05, .1, .24), .4, .12, TL, 1, wind=.02), strip(tops[1] + V(.0, 0, .24), .4, .12, TL, 2, wind=.02)]
    out('town_rift_altar', m, 1024, 1.9, light=[0, 1.5, 0, '#ff6a1e', 30, 9], walk=.42, use='秘境祭坛，中央悬浮烬核 y=1.45，正面 +Z')
def chain(pts, s, mat, sub=None, dens=1.):
    """铁链：交替扭转的扁环，共用一枚贴图"""
    pts = np.asarray(pts, float); L = np.linalg.norm(np.diff(pts, axis=0), axis=1).sum(); n = max(2, int(L / (s * 2.3))); C = catmull(pts, np.linspace(0, 1, n)); T = unit(np.gradient(C, axis=0)); o = []; mst = None
    for i in range(n):
        t = T[i]; u = unit(np.cross(t, V(.13, 1, .07) if abs(t[1]) < .9 else V(1, 0, .1))); w = np.cross(t, u); 
        if i % 2: u, w = w, u
        R = np.stack([u, t, np.cross(u, t)], 1); a = np.linspace(0, 2 * np.pi, 8, endpoint=False); 
        if mst is None: Q = np.array([[(np.cos(q) * (s * .72 + e * np.cos(b)), np.sin(q) * (s * 1.5 + e * np.cos(b)), e * np.sin(b)) for q in a] for b in np.linspace(0, -2 * np.pi, 4) for e in (s * .24,)]); mst = grid(Q, mat, dens, True, True, 80); k = mst.copy(); base = k; o.append(k.tf(R, C[i])); mst0 = mst
        else: k = mst0.copy().tf(R, C[i]); k.share = o[0]; o.append(k)
    return o
@env
def town_stash():
    """藏宝箱：青铜镶边的大樟木箱，蹲在石座上，三道锁"""
    W, H, D = .82, .34, .46; y = .18; WL = wood('stashw', (.22, .14, .09), paint=(.05, .10, .085), seed=661, worn=.8, rough=.55); m = ledge(1.05, .66, -.06, .18, SBD, seed=661); m += [bx((0, y + H, 0), (W, H, D), WL, ax=0, dens=1.1)]; a = np.linspace(0, np.pi, 9); Q = np.array([[(x, y + 2 * H + .30 * np.sin(q), (D + .03) * np.cos(q)) for q in a[::-1]] for x in (-W - .03, 0, W + .03)]); lid = grid(Q, WL, 1.1, False, False, 40); planks_attr(lid, 0, 4); m.append(lid)
    for s in (-1, 1): m.append(grid(np.array([[(s * (W + .03), y + 2 * H + .30 * np.sin(q) * k, (D + .03) * np.cos(q)) for q in a] for k in (0, 1)]), WL, 1., False, s < 0, 40))
    BA = MT.metal('bronzea', (.33, .25, .13), wear=(.66, .50, .28), patina=(.12, .24, .19), art=KEY, arts=.09, artd=.003); b0 = [shell(np.array([[(-.66 + dx, y + 2 * H + .315 * np.sin(q), (D + .045) * np.cos(q)) for q in a[::-1]] for dx in (-.055, .055)]), .02, BA, None, False, 1.2, .2, False, 40), bx((-.66, y + H, D + .010), (.055, H, .014), BA, dens=1.2)]; b0 = list(flat_(b0)); m += b0 + turn(b0, None, (.66, 0, 0)) + turn(b0, None, (1.32, 0, 0)); m += [bx((0, y + 2 * H, D + .016), (W + .04, .032, .018), BA, dens=1.1)] + [bx((s * (W + .016), y + 2 * H, 0), (.018, .032, D + .03), BA, dens=.9) for s in (-1, 1)]
    TA = lambda P: smin(ell(P, (0, y + 2 * H - .02, D + .05), (.17, .16, .08)), np.minimum(ell(mirX(P), (.10, y + 2 * H + .13, D + .05), (.05, .07, .04)), ell(P, (0, y + 2 * H - .06, D + .12), (.07, .05, .06))), .03) + .010 * fbm(P, 16, 3, 662); m += [sc(TA, (-.25, y + .4, D - .06), (.25, y + 1.0, D + .24), .018, 320, BZ, 1.6), torus_mesh((0, y + 2 * H - .15, D + .11), .075, .014, 10, 4, IR, 1., rot('x', 80))]
    m += [bevelbox((s * .33, y + 2 * H - .10, D + .05), (.055, .06, .03), .01, None, IR, 1.4) for s in (-1, 1)] + [torus_mesh((s * (W + .05), y + H + .05, 0), .10, .017, 10, 4, BZ, 1., rot('z', 90)) for s in (-1, 1)] + [bevelbox((s * (W - .02), y + .05, q * (D - .02)), (.06, .06, .06), .012, None, BZ, .9) for s in (-1, 1) for q in (-1, 1)] + [strip((-.33, y + .52, D + .035), .34, .11, TL, 1, wind=.02)]; m += [lathe([(.03, 0), (.026, h), (0, h + .004)], 6, CR).tf(None, (x, .18, .55)) for x, h in ((-.95, .14), (.94, .10), (.86, .17))] + [lathe([(.004, 0), (.014, .022), (.008, .05), (0, .07)], 5, FL).tf(None, (x, .18 + h, .55)) for x, h in ((-.95, .14), (.94, .10), (.86, .17))]
    out('town_stash', m, 512, .95, light=[0, .9, .9, '#ffb060', 8, 4], col=[1.05, .66], use='镇上藏宝箱(仓库)，正面 +Z')
@env
def town_prayer_tree():
    """镇中心地标：烬雷劈过仍满冠鎏金的古银杏，枝头挂满祈福牌与红绸，树心含一点余烬"""
    r = RS(671); BK3 = bark('bk3', (.23, .195, .165), (.06, .05, .043), .12, 673, plate=.8); T = np.array([(0, -.2, 0), (.05, .8, .05), (-.15, 1.7, 0), (.05, 2.6, -.05)]); R = [1.05, .80, .68, .62]; roots = [[(np.sin(a) * .3, .45, np.cos(a) * .3), (np.sin(a) * 1.0, .16, np.cos(a) * 1.0), (np.sin(a + .25) * 1.75, .02, np.cos(a + .25) * 1.75), (np.sin(a + .1) * 2.3, -.12, np.cos(a + .1) * 2.3)] for a in (.2, 1.2, 2.3, 3.3, 4.3, 5.4)]
    limbs = [([(0, 2.4, 0), (.75, 3.2, .25), (1.55, 3.7, .55), (2.4, 4.3, .5)], [.42, .32, .24, .15]), ([(0, 2.4, 0), (-.7, 3.3, .1), (-1.35, 3.95, .55), (-2.2, 4.3, .9)], [.40, .30, .22, .13]), ([(0, 2.5, -.05), (.1, 3.5, -.4), (-.15, 4.5, -.7), (.2, 5.5, -.8)], [.40, .32, .24, .14]), ([(.3, 2.9, .1), (.9, 3.6, -.5), (1.5, 4.4, -1.1)], [.24, .19, .11]), ([(-.5, 3.1, .0), (-1.2, 3.6, -.7), (-2.0, 4.1, -1.1)], [.22, .17, .10])]
    def f(P):
        d = path(P, T, R, .1)
        for q in roots: d = smin(d, path(P, q, [.34, .24, .16, .07], .06), .22)
        for p, w in limbs: d = smin(d, path(P, p, w, .08), .16)
        a = np.arctan2(P[:, 0], P[:, 2]); d = d + .06 * np.sin(a * 6 + P[:, 1] * 2.6 + np.sin(a * 2))  * ss(3.4, 2.2, P[:, 1]) * ss(1.6, .6, np.hypot(P[:, 0], P[:, 2])); d = smax(d, -ell(P, (.06, 1.25, .72), (.24, .72, .40)), .08); return d + .04 * fbm(P * V(1, .3, 1), 4., 4, 672)
    bk = MATS.get('lf_bkg', MATS['bk3'])
    def fb_(c): o = bk(c); q = ss(.92, .55, np.sqrt(((c.P[:, 0] - .06) / .30) ** 2 + ((c.P[:, 1] - 1.25) / .80) ** 2)) * (c.P[:, 2] > .05) * (c.P[:, 2] < .75); n = fbm(c.P, 6, 4, 674); e = np.clip(q * (.30 + 1.5 * ss(.2, .8, fbm(c.P, 4.5, 4, 675, ridge=True))), 0, 1); o['col'] = mix(o['col'], (.03, .02, .018), np.clip(q * 1.4 + ss(.1, .4, n) * ss(2.6, 1.2, np.abs(c.P[:, 1] - 1.6)) * (c.P[:, 2] > .2) * .5, 0, 1)); o['emi'] = mix(np.ones((c.n, 1)) * np.array([.8, .16, .02]), (1., .60, .22), ss(.5, 1., e)) * (e ** 1.8)[:, None]; return o
    m = [sc(f, (-2.6, -.2, -2.6), (2.7, 5.7, 2.6), .075, 1500, MT.reg('bk3e', fb_), .55)]; tips = []
    for p, w in limbs: d = unit(np.subtract(p[-1], p[-2])); branchy(p[-1] - d * .12, d, w[-1] * .85, 1.35, 1, BK3, r, m, tips, 4, .12, .8, .5); branchy(np.array(p[-2]), unit(d + V(r.uniform(-.8, .8), .3, r.uniform(-.8, .8))), w[-2] * .42, 1.2, 0, BK3, r, m, tips, 4, .10, .8, .5)
    PT = MT.reg('praytag', lambda c: (lambda n, q: dict(col=mix(np.array([.46, .33, .19]) * (1 + .35 * n)[:, None], (.42, .05, .03), np.clip(q, 0, 1)), rough=np.full(c.n, .8), h=n * .001))(fbm(c.P, 12, 3, 676), zi('福', (c.u - .14) / .72, (c.v - .26) / .40) + ss(.05, .03, np.minimum(np.minimum(c.u, 1 - c.u), np.minimum(c.v, 1 - c.v) * 1.6)) * .7)); T0 = None; R0 = None; pts = []
    for p, w in limbs: C = catmull(np.array(p), np.linspace(.35, 1, 6)); pts += [(q, .85) for q in C]
    pts += [(q[0], .6) for q in tips] + [(lerp(q[0], q[0] - q[1] * .7, .8), .7) for q in tips]
    for i, (p, k) in enumerate(pts):
        for j in range(3 if i % 2 else 2):
            q = np.asarray(p) + V(r.uniform(-.25, .25), -.05, r.uniform(-.25, .25)); l = r.uniform(.20, .75); yaw = rot('y', r.uniform(-60, 60)) @ rot('x', r.uniform(-14, 14))
            if (i * 3 + j) % 5 < 3:
                if T0 is None: T0 = [dbl(quad((0, -.17, 0), (.085, 0, 0), (0, .16, 0), PT, 2.2)), tube([(0, .35, 0), (0, -.02, 0)], .009, 3, CR, .6, False)]; m += grp(T0, yaw, q - V(0, l, 0)); inv = yaw.T; o0 = q - V(0, l, 0)
                else: m += turn(T0, yaw @ inv, q - V(0, l, 0) - o0, o0)
            else:
                L_ = r.uniform(.7, 1.5); 
                if R0 is None: R0 = [strip((0, 0, 0), 1., .10, RED, 1, wind=.10, n=5)]; m += grp(R0, yaw, q); inv2 = yaw.T; o2 = q
                else: k_ = R0[0].copy(); k_.tf(None, -o2).tf(inv2).tf(None, None, V(r.uniform(.7, 1.3), L_, r.uniform(-1.5, 1.5)) if False else V(r.uniform(.7, 1.3), L_, r.uniform(.4, 1.8))).tf(yaw, q); k_.share = R0[0]; m.append(k_)
    m += [torus_mesh((.02, 2.02 + .07 * i, -.02), .70 - .012 * i, .045, 18, 5, RP, .8, rot('z', 3 * (i - 1))) for i in range(3)]; Rr = .80
    for a in np.linspace(-1.1, 1.1, 6): m.append(strip((np.sin(a) * .73, 1.98, np.cos(a) * .73), .46, .13, WP if False else TL, int(a * 5), V(np.cos(a), 0, -np.sin(a)), .10, 5))
    b_ = []; n = 8; RO = 2.55     # 八角石栏座
    for i in range(n): a = i * 2 * np.pi / n; b_.append(bx((np.sin(a) * RO, .16, np.cos(a) * RO), (RO * .40, .24, .17), SB, rot('y', np.degrees(a)), .8, 'xXYzZ')) if i == 0 else b_.extend(turn(b_[:1], rot('y', np.degrees(a))))
    m += [k for i, k in enumerate(b_) if i != 0] if False else b_; IN = MT.flat('incense', (.42, .16, .08), .9, 0.); m += [lathe([(0, 0), (.16, 0), (.17, .04), (.09, .08), (.10, .14), (.27, .24), (.31, .38), (.30, .44), (.26, .44), (.23, .36), (0, .33)], 14, BZ, 1.2).tf(None, (0, .02, 3.15)), lathe([(.24, .37), (.10, .41), (0, .42)], 9, MT.flat('ash', (.33, .31, .29), .95, 0., var=.5), 1.).tf(None, (0, .02, 3.15))] + [tube([(x, .42, 3.15 + z), (x * 1.2, .75, 3.15 + z * 1.3)], [.009, .008], 3, IN) for x, z in ((-.1, .02), (0, -.03), (.09, .04), (.04, .09), (-.05, .08))]
    m += [lathe([(.036, 0), (.03, h), (0, h + .004)], 6, CR).tf(None, (np.sin(a) * RO, .40, np.cos(a) * RO)) for a, h in ((.15, .14), (-.2, .09), (.75, .12), (-.8, .16), (.6, .07))] + [lathe([(.004, 0), (.016, .022), (.009, .05), (0, .075)], 5, FL).tf(None, (np.sin(a) * RO, .40 + h, np.cos(a) * RO)) for a, h in ((.15, .14), (-.2, .09), (.75, .12), (-.8, .16), (.6, .07))]
    canopy([((.15, 6.3, -.85), (1.45, .95, 1.3)), ((2.45, 5.1, .45), (1.35, .85, 1.2)), ((-2.3, 5.1, .75), (1.35, .85, 1.2)), ((1.75, 5.3, -1.35), (1.2, .8, 1.1)), ((-2.05, 5.0, -1.3), (1.2, .8, 1.1)), ((.1, 5.4, .75), (1.2, .75, 1.0)), ((3.35, 4.45, .9), (.75, .45, .7)), ((-3.2, 4.4, 1.2), (.75, .45, .7))], GK, r, m, 28, w=.84); fallen(GK, r, m, 2.6, 40)
    out('town_prayer_tree', m, 1024, 1.1, ao=.4, light=[[0, 1.4, 1.1, '#ff8a3a', 10, 6], [0, .8, 3.0, '#ff9a48', 8, 4]], col=2.7, tall=True, aodist=.7, use='镇中心地标·祈福古银杏，香炉朝 +Z')

if __name__ == '__main__': run(E_)
