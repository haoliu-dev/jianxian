"""幕二地表：bamfloor(碧竹苔地) redleaf(赤叶蚀土) moonslab(月白石板) mycel(菌毯)。 run.sh ground4.py [名...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import ground as g0
from ground import *; from ground2 import grid_tiles
from ground3 import bands, nz, stroke
def blade(cv, r, x0, y0, an, L, w, col, h0):
    """落竹叶：两头尖"""
    ca, sa = np.cos(an), np.sin(an)
    def f(x, y): u = (x * ca + y * sa) / L; v = -x * sa + y * ca; q = w * np.sqrt(np.clip(1 - u * u, 0, 1)) * (1.1 - .3 * u); m = np.clip(q - np.abs(v) + .3, 0, 1) * (np.abs(u) < 1); return m, h0 + .06 * np.clip(1 - np.abs(v) / w, 0, 1), col * np.where(v > 0, 1.08, .92)[..., None]
    cv.stamp(x0, y0, L * 1.05, f)
def g_bamfloor():
    t = nz(fb(3, 4, 601) + .3 * fb(9, 3, 602)); c = bands(t, ((.30, .44, .22), (.37, .52, .25), (.45, .58, .28), (.54, .62, .33)), .07); cv = Cv(c, .3 + .2 * t); r = np.random.RandomState(61)
    for i in range(1500): a, b = r.rand(2) * S; stroke(cv, a, b, r.rand() * 6.28, r.uniform(8, 18), r.uniform(1.6, 2.8), (C(.36, .53, .24), C(.48, .64, .30), C(.58, .70, .36))[r.randint(3)], .45)
    for i in range(300): a, b = r.rand(2) * S; k = fb_(t, a, b); blade(cv, r, a, b, r.rand() * 6.28, r.uniform(12, 24), r.uniform(2.6, 4.2), (C(.66, .68, .34), C(.58, .66, .32), C(.76, .74, .42), C(.50, .62, .29))[r.randint(4)] * r.uniform(.92, 1.06), .55 + .3 * i / 520) if k > .25 or r.rand() < .4 else 0
    return cv.c, cv.h, .95
def fb_(t, a, b): return t[int(b) % S, int(a) % S]
def g_redleaf():
    t = nz(fb(3, 4, 611) + .35 * fb(8, 3, 612)); c = bands(t, ((.32, .22, .30), (.40, .27, .33), (.48, .33, .36), (.55, .40, .39)), .07); cv = Cv(c, .3 + .2 * t); r = np.random.RandomState(62)
    for i in range(950):
        a, b = r.rand(2) * S
        if fb_(t, a, b) > .30 + r.uniform(-.2, .45): continue
        blade(cv, r, a, b, r.rand() * 6.28, r.uniform(12, 26), r.uniform(2.8, 4.6), (C(.62, .18, .19), C(.74, .27, .20), C(.50, .16, .22), C(.82, .42, .27))[r.randint(4)] * r.uniform(.9, 1.06), .45 + .45 * i / 950)
    return cv.c, cv.h, .95
def g_moonslab():
    e, idx, tl, lu, lv = grid_tiles([.26, .22, .28, .24], 621, (3, 4, 3, 4), .18, .008); n = fb(3, 4, 622); n2 = fb(10, 3, 623); ed = e + .003 * n2; b = ss(.005, .013, ed); t = np.clip(.45 + .55 * (idx - .5) + .35 * n + .22 * n2, 0, .999); st = bands(t, ((.44, .54, .64), (.53, .63, .72), (.62, .72, .79), (.72, .81, .86)), .10); st = mix(st, C(.88, .95, .97), ss(.030, .016, ed) * b * .5)
    R = np.hypot(lu - .5, lv - .5); an = np.arctan2(lv - .5, lu - .5); q = np.clip(ss(.018, .008, np.abs(R - .34)) + ss(.03, .012, np.abs(R - (.16 + .12 * np.abs(np.cos(an * 4))))), 0, 1) * (idx > .74); st = mix(st, C(.36, .62, .70), q * .7); jo = bands(nz(n2), ((.14, .34, .40), (.18, .44, .48), (.26, .56, .56))); c = mix(jo, st, b); h = lerp(.25 + .05 * n2, .55 + .16 * ss(0, .05, ed) + .06 * (idx - .5) + tl * .4 - q * .05, b); return c, h, .55
def g_mycel():
    X_, Y_ = X, Y; n = fb(3, 4, 631); n2 = fb(9, 3, 632); t = nz(n + .35 * n2); c = bands(t, ((.24, .16, .34), (.30, .21, .41), (.36, .26, .47), (.43, .32, .53)), .08); h = .3 + .25 * t
    v = 1 - np.abs(fb(4, 4, 633)) / np.abs(fb(4, 4, 633)).max(); k = ss(.962, .992, v) * ss(-.05, .22, fb(2, 2, 634)); c = mix(c, C(.36, .74, .52), k * .75); h = h + k * .15; cv = Cv(c, h); r = np.random.RandomState(63)
    for i in range(120):
        a, b = r.rand(2) * S; s = r.uniform(5, 15); col = (C(.52, .34, .66), C(.62, .44, .74), C(.34, .22, .50))[r.randint(3)]
        def f(x, y): R = np.hypot(x, y) / s; m = np.clip((1 - R) * s, 0, 1); return m, .5 + .35 * np.sqrt(np.clip(1 - R * R, 0, 1)), np.where((R < .42)[..., None], C(.62, .92, .62) if i % 4 == 0 else np.minimum(col * 1.25, 1), col)
        cv.stamp(a, b, s, f)
    return cv.c, cv.h, .7
G4 = dict(bamfloor=(g_bamfloor, 4.5, 1.), redleaf=(g_redleaf, 5., 1.), moonslab=(g_moonslab, 6., 1.), mycel=(g_mycel, 6., 1.))
if __name__ == '__main__': g0.main(G4, (84, 84))
