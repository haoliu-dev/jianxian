"""明亮手绘地表：meadow warmslab teasoil shoal。 run.sh ground3.py [名...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import ground as g0
from ground import *; from ground2 import grid_tiles
def bands(t, cols, soft=.05):
    """平涂色阶，软边"""
    c = np.broadcast_to(C(*cols[0]), (S, S, 3)).copy(); n = len(cols)
    for i in range(1, n): e = i / n; c = mix(c, C(*cols[i]), ss(e - soft, e + soft, t))
    return c
def nz(a): return np.clip((a - a.min()) / (a.max() - a.min()), 0, 1)
def stroke(cv, x0, y0, an, L, w, col, h0):
    ca, sa = np.cos(an), np.sin(an)
    def f(x, y): u = (x * ca + y * sa) / L; v = -x * sa + y * ca - .18 * L * u * u; q = w * np.sqrt(np.clip(1 - u, 0, 1)); m = np.clip(q - np.abs(v) + .3, 0, 1) * ((u > 0) & (u < 1)); return m, h0 + .10 * u, col * (.90 + .16 * np.clip(u, 0, 1))[..., None]
    cv.stamp(x0, y0, L * 1.05, f)
def g_meadow():
    """青草地：大块草色 + 疏落草笔触 + 小白花"""
    t = nz(fb(3, 4, 501) + .35 * fb(9, 3, 502)); c = bands(t, ((.42, .53, .24), (.46, .57, .26), (.51, .61, .29), (.56, .65, .32)), .07); h = .3 + .25 * t; cv = Cv(c, h); r = np.random.RandomState(51); an = fb(3, 2, 503) * 2.6 - 1.2
    for i in range(5200): a, b = r.rand(2) * S; k = t[int(b), int(a)]; col = (C(.39, .51, .22), C(.47, .59, .26), C(.58, .68, .33), C(.69, .75, .41))[int(np.clip(k * 3 + r.uniform(-.7, 1.1), 0, 3))]; stroke(cv, a, b, an[int(b), int(a)] - 1.2 + r.randn() * .5, r.uniform(12, 28), r.uniform(1.8, 3.2), col, .4 + .35 * i / 5200)
    for _ in range(70):
        x, y = r.rand(2) * S; s = r.uniform(4, 7); q = (C(.96, .95, .88), C(.98, .84, .40), C(.93, .70, .76))[r.randint(3)]
        def f(u, v): R = np.hypot(u, v) / s; a = np.arctan2(v, u); m = np.clip((.62 + .38 * np.abs(np.cos(a * 2.5)) - R) * s, 0, 1); return m, .9 + 0 * R, np.where((R < .3)[..., None], C(.95, .72, .2), q)
        cv.stamp(x, y, s, f)
    return cv.c, cv.h, .95
def g_warmslab():
    """暖石板路：米黄大石、圆角、草缝、银杏叶"""
    e, idx, tl, lu, lv = grid_tiles([.23, .19, .22, .17, .19], 511, (5, 4, 5, 4, 5), .22, .010); n = fb(3, 4, 512); n2 = fb(11, 3, 513); ed = e + .004 * n2; b = ss(.004, .012, ed); dome = ss(0, .05, ed); t = np.clip(.45 + .75 * (idx - .5) + .35 * n + .22 * n2, 0, .999); st = bands(t, ((.62, .51, .37), (.70, .59, .43), (.77, .67, .50), (.83, .74, .57)), .10); st = mix(st, C(.93, .87, .73), ss(.030, .016, ed) * b * .45); st = mix(st, C(.50, .43, .36), ss(.72, .80, fb(6, 3, 514, True)) * .28); jo = bands(nz(n2), ((.33, .30, .20), (.36, .43, .20), (.46, .55, .24))); c = mix(jo, st, b); h = lerp(.25 + .05 * n2, .55 + .18 * dome + .08 * (idx - .5) + tl * .5, b); cv = Cv(c, h); r = np.random.RandomState(52)
    for _ in range(420):
        a, q = r.rand(2) * S
        if e[int(q), int(a)] < .010: stroke(cv, a, q, r.rand() * 6.28, r.uniform(8, 18), 2., (C(.44, .60, .24), C(.58, .70, .30))[r.randint(2)], .7)
    for _ in range(26): leaf(cv, r, r.rand() * S, r.rand() * S, r.uniform(8, 13), (C(.93, .66, .18), C(.82, .36, .14))[r.randint(2)] * r.uniform(.9, 1.1), .3)
    return cv.c, cv.h, .85
def g_teasoil():
    """茶田土：松软赭土，浅垄，草屑"""
    w = 6.283 * (Y * 10 + .5 * fb(3, 3, 521)); rg = .5 + .5 * np.sin(w); n = fb(4, 4, 522); n2 = fb(14, 3, 523); t = np.clip(.30 + .45 * rg + .30 * n + .20 * n2, 0, .999); c = bands(t, ((.37, .25, .17), (.46, .32, .21), (.55, .40, .26), (.63, .48, .32)), .09); h = .3 + .35 * rg + .08 * n2; cv = Cv(c, h); r = np.random.RandomState(53)
    for _ in range(170): pebble(cv, r, r.rand() * S, r.rand() * S, r.uniform(3, 9), C(.68, .56, .42) * r.uniform(.8, 1.15), .10)
    for _ in range(420): stroke(cv, r.rand() * S, r.rand() * S, r.rand() * 6.28, r.uniform(8, 20), 2., (C(.45, .58, .24), C(.72, .62, .34), C(.35, .48, .20))[r.randint(3)], .55)
    return cv.c, cv.h, .95
def g_shoal():
    """溪滩：细沙 + 圆润彩石"""
    n = fb(4, 4, 531); c = bands(nz(n), ((.68, .60, .46), (.76, .68, .53), (.83, .76, .61)), .12); cv = Cv(c, .25 + .1 * n); r = np.random.RandomState(54); pal = [C(.62, .64, .62), C(.76, .72, .64), C(.50, .57, .60), C(.72, .60, .48), C(.86, .83, .76), C(.56, .62, .52)]; dn = fb(3, 3, 533)
    def ob(cx, cy, R, col, hb):
        a = r.rand() * 3.14; ca, sa = np.cos(a), np.sin(a); el = r.uniform(.62, .95)
        def f(x, y): u = (x * ca + y * sa) / R; v = (-x * sa + y * ca) / R / el; q = np.sqrt(np.abs(u) ** 2.4 + np.abs(v) ** 2.4); m = np.clip((1 - q) * R * .9, 0, 1); d = np.sqrt(np.clip(1 - q * q, 0, 1)); L = np.clip(.5 + .5 * (-x - y) / R * .7 + .2 * d, 0, 1); return m, .3 + hb * d, col * np.where(L > .72, 1.13, np.where(L > .36, 1., .84))[..., None]
        cv.stamp(cx, cy, R * 1.05, f)
    for lo, hi, N, hb in ((4, 8, 1300, .15), (8, 16, 520, .26), (16, 32, 120, .42), (32, 48, 13, .58)):
        for _ in range(N):
            a, b = r.rand(2) * S
            if dn[int(b), int(a)] > -.12 + r.uniform(-.2, .3) or hi > 30: ob(a, b, r.uniform(lo, hi), pal[r.randint(6)] * r.uniform(.92, 1.08), hb)
    return cv.c, cv.h, .8
G3 = dict(meadow=(g_meadow, 4.5, 1.), warmslab=(g_warmslab, 7., 1.), teasoil=(g_teasoil, 5.5, 1.), shoal=(g_shoal, 7., 1.))
if __name__ == '__main__': g0.main(G3, (84, 84))
