"""幕三地表：snowfield(晴雪) frostslab(覆雪仙道) skytile(玉京云纹砖) fatetile(墨金命砖)。 run.sh ground5.py [名...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import ground as g0
from ground import *; from ground2 import grid_tiles
from ground3 import bands, nz
def cloud_inlay(lu, lv, w=.045):
    """祥云线刻：三朵卷涡 + 拖尾"""
    q = np.zeros((S, S))
    for cx, cy, R0, sg in ((.50, .42, .20, 1), (.27, .57, .13, -1), (.73, .58, .13, 1)):
        x, y = (lu - cx) * sg, lv - cy; R = np.hypot(x, y); a = np.arctan2(y, x) / (2 * np.pi); f = (R / R0 * 1.6 - a) % 1; q = np.maximum(q, ss(w * 2.2, w, np.abs(f - .5) * R0 / 1.6 / .55) * (R < R0) * (R > R0 * .14))
    return np.maximum(q, ss(w * .30, w * .15, np.abs(lv - .74)) * (np.abs(lu - .5) < .34))
def g_snowfield():
    t = nz(fb(2, 4, 701, fy=3) + .35 * fb(5, 3, 702)); wv = nz(fb(3, 2, 703)); rp = np.sin((Y * 11 + 1.1 * fb(2, 3, 704) + .5 * np.sin(X * 2 * np.pi)) * 2 * np.pi); rp = np.clip(rp, 0, 1) ** 2 * ss(.45, .75, wv); c = bands(t, ((.68, .79, .94), (.77, .86, .96), (.86, .92, .98), (.94, .965, .985)), .16); c = mix(c, C(.62, .75, .93), rp * .50); h = .4 + .4 * t + .10 * rp; cv = Cv(c, h); r = np.random.RandomState(71)
    for _ in range(150):
        a, b = r.rand(2) * S; s = r.uniform(1.4, 3.0); f = lambda x, y: (np.clip((s - np.abs(x) - np.abs(y)) * .8, 0, 1), .8, np.broadcast_to(C(1., 1., 1.), x.shape + (3,))); cv.stamp(a, b, s, f)
    return cv.c, cv.h, .88
def g_frostslab():
    e, idx, tl, lu, lv = grid_tiles([.25, .25, .25, .25], 711, (3, 4, 3, 4), .16, .009); n = fb(3, 4, 712); n2 = fb(10, 3, 713); ed = e + .004 * n2; b = ss(.004, .013, ed); st = bands(np.clip(.45 + .5 * (idx - .5) + .35 * n + .2 * n2, 0, .999), ((.46, .56, .70), (.55, .65, .78), (.64, .73, .84), (.73, .81, .89)), .10); g = cloud_inlay(lu, lv) * (idx > .62); st = mix(st, C(.86, .70, .38), g * .85); c = mix(C(.86, .92, .98), st, b); sn = ss(.03, .20, fb(2, 3, 714) + .10 * n2 + .14 * (1 - ss(0, .05, ed))); c = mix(c, bands(nz(n2), ((.84, .90, .97), (.90, .94, .985), (.95, .97, .99)), .15), sn); h = lerp(lerp(.40, .52 + .08 * (idx - .5) + tl * .3 - g * .04, b), .72 + .10 * n2, sn); return c, h, .75
def g_skytile():
    e, idx, tl, lu, lv = grid_tiles([.5, .5], 721, (2, 2), .0, .0); n = fb(2, 4, 722); n2 = fb(7, 3, 723); b = ss(.003, .007, e); wn = 1 - np.abs(fb(2, 4, 724)) * 3.; vn = ss(.88, .99, wn) * ss(-.10, .2, fb(2, 2, 725)); st = bands(np.clip(.48 + .30 * (idx - .5) + .55 * n + .15 * n2, 0, .999), ((.76, .75, .82), (.85, .82, .85), (.92, .89, .88), (.96, .94, .91)), .16); st = mix(st, C(.62, .74, .82), vn * .45)
    x, y = np.abs(lu - .5) * 2, np.abs(lv - .5) * 2; m_ = np.maximum(x, y); cr = 1 - np.minimum(x, y); fr = np.maximum(ss(.012, .006, np.abs(m_ - .90)), ss(.008, .004, np.abs(m_ - .84)) * (np.minimum(x, y) < .60)); q, w = np.minimum(x, y), m_; fr = np.maximum(fr, ss(.010, .005, np.abs(np.hypot(x - .84, y - .84) - .24)) * (m_ < .84)); g = fr * .75; g = np.maximum(g, cloud_inlay(lu * 1.5 - .25, lv * 1.5 - .25, .032) * (idx > .75) * (m_ < .66)); st = mix(st, C(.88, .68, .36), g * .8); c = mix(C(.74, .56, .34), st, b); return c, lerp(.3, .6 - g * .06, b), .38
def g_fatetile():
    e, idx, tl, lu, lv = grid_tiles([.5, .5], 731, (2, 2), .0, .0); n = fb(2, 4, 732); n2 = fb(8, 3, 733); b = ss(.003, .009, e); st = bands(np.clip(.46 + .4 * (idx - .5) + .5 * n + .2 * n2, 0, .999), ((.095, .095, .145), (.125, .120, .180), (.160, .150, .215), (.210, .185, .245)), .12); cx, cy = (lu - .5) * 2, (lv - .5); fr = ss(.005, .0025, np.abs(e - .022)); k = np.zeros((S, S)); x, y = np.abs(lu - .5) * .5, np.abs(lv - .5) * .5
    m_ = np.maximum(x, y); R_ = np.hypot(x, y); k = np.maximum(ss(.0025, .0012, np.abs(m_ - .205)), ss(.0025, .0012, np.abs(np.hypot(x - .205, y - .205) - .045)) * (m_ < .205)); k = np.maximum(k, np.maximum(ss(.003, .0015, np.abs(R_ - .13)), ss(.003, .0015, np.abs(x + y - .13))) * (idx > .7)); r = np.random.RandomState(73); g = np.maximum(fr, k); st = mix(st, C(.62, .40, .18), g * .62); st = mix(st, C(.34, .09, .09), ss(.20, .34, fb(2, 3, 734)) * .35 * (1 - g)); c = mix(C(.05, .045, .065), st, b); cv = Cv(c, lerp(.3, .6 + tl * .1 - g * .05, b))
    for _ in range(46):
        a, q = r.rand(2) * S; s = r.uniform(1.6, 3.4); cv.stamp(a, q, s, lambda x, y: (np.clip((s - np.hypot(x, y)) * .8, 0, 1) * .8, .6, np.broadcast_to(C(.92, .72, .40), x.shape + (3,))))
    return cv.c, cv.h, .42
G5 = dict(snowfield=(g_snowfield, 5., 1.), frostslab=(g_frostslab, 5., 1.), skytile=(g_skytile, 4., 1.), fatetile=(g_fatetile, 4., 1.))
if __name__ == '__main__': g0.main(G5, (84, 84))
