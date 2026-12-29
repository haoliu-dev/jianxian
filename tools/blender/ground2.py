"""各区地表(格式同 ground.py)：run.sh ground2.py [名...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import ground as g0
from ground import *
def grid_tiles(rows, seed, ncol, jit=.25, wv=.006):
    """错缝铺石：返回 边距e, 块随机id, 倾斜"""
    r = np.random.RandomState(seed); rows = np.cumsum([0] + list(rows)); rows = rows / rows[-1]; w = wp(6, wv, seed).reshape(S, S, 3); x = (X + w[..., 0]) % 1; y = (Y + w[..., 1]) % 1; e = np.full((S, S), 9.); idx = np.zeros((S, S)); tl = np.zeros((S, S)); lu = np.zeros((S, S)); lv = np.zeros((S, S))
    for i in range(len(rows) - 1):
        n = ncol[i % len(ncol)]; cut = np.sort((np.arange(n) + (i % 2) * .5 + r.uniform(-jit, jit, n)) / n % 1)
        for j in range(n):
            a, b = cut[j], cut[(j + 1) % n] + (1 if j == n - 1 else 0); xw = np.where(x < a, x + 1, x); q = (y >= rows[i]) & (y < rows[i + 1]) & (xw >= a) & (xw < b); d = np.minimum(np.minimum(xw - a, b - xw), np.minimum(y - rows[i], rows[i + 1] - y)); e[q] = d[q]; idx[q] = r.rand(); t = r.uniform(-1, 1, 2); u = (xw - (a + b) / 2); v = (y - (rows[i] + rows[i + 1]) / 2); tl[q] = (u * t[0] + v * t[1])[q] * .5; lu[q] = (u / (b - a) + .5)[q]; lv[q] = (v / (rows[i + 1] - rows[i]) + .5)[q]
    return e, idx, tl, lu, lv
def puddle(c, h, pct=12, col=(.05, .055, .06), s=5, w=.012): q = blur(h, s); wl = np.percentile(q, pct); p = ss(w, -w, q - wl); wet = ss(w * 5, 0, q - wl); c = mix(c, c * .6, wet * .8); return mix(c, C(*col), p * .85), lerp(h, np.full((S, S), wl), p * .92)
def g_cobble():
    """青石街：大小不一的磨圆街石，缝里积泥"""
    e, idx, tl, lu, lv = grid_tiles([.13, .16, .12, .15, .13, .17, .12, .15], 301, (7, 6, 8, 6, 7, 5, 8, 6), .28, .012); n = fb(5, 6, 303); n2 = fb(24, 5, 304); n3 = fb(110, 2, 305); ed = e + .005 * n2 + .003 * n; b = ss(.002, .012, ed); dome = ss(0, .045, ed); h = lerp(.16 + .05 * n2, .42 + .30 * dome + .14 * (idx - .5) + tl + .04 * n + .03 * n2, b); st = tint(C(.225, .235, .24), .68 + .55 * idx + .28 * n + .25 * n2 + .12 * n3); st = mix(st, C(.22, .185, .14), ss(.1, .5, fb(3, 4, 306)) * .45); st = mix(st, np.clip(st * 1.35, 0, 1), dome * ss(-.1, .4, n) * .35); jo = tint(C(.085, .072, .055), 1 + .5 * n2); c = mix(jo, st, b); mo = ss(.05, .3, fb(6, 5, 307) + (1 - ss(0, .03, e)) * .4 - .25); c = mix(c, tint(C(.11, .13, .065), 1 + .7 * n3), mo * .7); cv = Cv(c, h); r = np.random.RandomState(31)
    for _ in range(70): leaf(cv, r, r.rand() * S, r.rand() * S, r.uniform(8, 14), C(.24, .15, .07) * r.uniform(.5, 1.), .06)
    c, h = puddle(cv.c, cv.h, 9); return c, h, .74
def g_tomb():
    """古墓方砖：回纹边方砖，间有碎裂与尸水"""
    k = 4; x, y = (X * k) % 1, (Y * k) % 1; I = np.floor(X * k) * 7.1 + np.floor(Y * k) * 3.3; idx = (np.sin(I * 12.9) * 43758.5) % 1; i2 = (np.sin(I * 78.2) * 4375.5) % 1; e = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)) / k; n = fb(5, 6, 311); n2 = fb(26, 5, 312); n3 = fb(120, 2, 313); ed = e + .003 * n2; b = ss(.002, .008, ed); u, v = x - .5, y - .5; R = np.hypot(u, v); a = np.arctan2(u, v); m = np.maximum(np.abs(u), np.abs(v)); car = np.maximum(ss(.012, .005, np.abs(m - .42)), ss(.012, .005, np.abs(m - .375))) ; pet = ss(.02, .008, np.abs(R - (.20 + .07 * np.cos(a * 8)))) + ss(.014, .006, np.abs(R - .09)); car = np.clip(np.maximum(car, pet * (i2 > .45)), 0, 1) * ss(-.35, .15, n + .25); d1, d2, ci = wo(7, 314, wp(9, .02, 315)); ck = ss(.03, .006, d2 - d1 + .01 * n2) * ss(.55, .8, idx + n * .3); h = lerp(.20, .55 + .14 * (idx - .5) + (u * (i2 - .5) + v * (idx - .5)) * .22 + .04 * n + .04 * n2 - .16 * car - .25 * ck, b); st = tint(C(.185, .19, .195), .70 + .5 * idx + .3 * n + .28 * n2 + .12 * n3); st = mix(st, C(.05, .048, .046), np.maximum(car * .6, ck * .9)); st = mix(st, np.clip(st * 1.4, 0, 1), ss(.03, .012, ed) * b * .4); c = mix(tint(C(.055, .05, .045), 1 + .5 * n2), st, b); g = ss(.1, .45, fb(3, 5, 316)); c = mix(c, tint(C(.15, .125, .095), 1 + .5 * n2), g * .55); c = mix(c, C(.085, .105, .075), ss(.15, .5, fb(4, 5, 317)) * .5); c, h = puddle(c, h - .06 * ss(0, .5, -fb(2, 3, 318)), 6, (.035, .04, .036)); return c, h, .78
def g_tomb_dirt():
    """墓土：夯土碎骨纸钱"""
    c, h = soilbase((.135, .118, .10), 321); r = np.random.RandomState(32); cv = Cv(c, h)
    for _ in range(900): pebble(cv, r, r.rand() * S, r.rand() * S, 2.5 + 11 * r.rand() ** 3, C(.21, .20, .185) * r.uniform(.5, 1.2), .09)
    def bone(cx, cy, L, col):
        a = r.rand() * 6.28; ca, sa = np.cos(a), np.sin(a); w = L * r.uniform(.09, .13)
        def f(x, y): u = (x * ca + y * sa) / L; v = np.abs(-x * sa + y * ca); W_ = w * (1 + .9 * ss(.72, .95, np.abs(u))); m = np.clip(W_ - v, 0, 1) * (np.abs(u) < 1); q = v / np.maximum(W_, .1); return m, cv.h[int(cy) % S, int(cx) % S] + .16 * np.sqrt(np.clip(1 - q * q, 0, 1)), np.clip(col * (.5 + .6 * np.sqrt(np.clip(1 - q * q, 0, 1)))[..., None], 0, 1)
        cv.stamp(cx, cy, L, f)
    for _ in range(46): bone(r.rand() * S, r.rand() * S, r.uniform(12, 34), C(.25, .23, .185) * r.uniform(.55, 1.05))
    n = ss(.1, .5, fb(4, 5, 322)); return mix(cv.c, C(.10, .085, .07), n * .5), cv.h, .92
def g_ash():
    """村灰：厚灰、炭屑、烧黑的木片，零星未熄"""
    n = fb(4, 6, 331); n2 = fb(18, 5, 332); n3 = fb(100, 3, 333); h = .45 + .2 * n + .09 * n2 + .03 * n3; c = tint(C(.165, .155, .148), .95 + .55 * n + .4 * n2 + .25 * n3); c = mix(c, tint(C(.05, .044, .042), 1 + .6 * n2), ss(.0, .4, fb(5, 5, 334))[...] * .85); cv = Cv(c, h); r = np.random.RandomState(33)
    for i in range(420):
        L = r.uniform(8, 34); a = r.rand() * 6.28; ca, sa = np.cos(a), np.sin(a); w = L * r.uniform(.10, .28); k = r.uniform(.5, 1.3); cx, cy = r.rand(2) * S; b0 = cv.h[int(cy), int(cx)]
        def f(x, y): u = (x * ca + y * sa) / L; v = (-x * sa + y * ca) / w; m = np.clip((1 - np.abs(v)) * w, 0, 1) * (np.abs(u) < 1 - .15 * np.sin(v * 5 + i)); g = .5 + .5 * np.sin(v * 9 + 3 * np.sin(u * 4)); return m, b0 + .09 + .02 * g, np.clip(C(.050, .043, .040) * k * (.7 + .9 * g)[..., None], 0, 1)
        cv.stamp(cx, cy, L, f)
    for _ in range(420): pebble(cv, r, r.rand() * S, r.rand() * S, r.uniform(2, 7), C(.10, .09, .085) * r.uniform(.5, 2.2), .07)
    hot = ss(.80, .9, fb(26, 3, 335, True)) * ss(.24, .5, fb(5, 4, 336)); c = mix(cv.c, C(.62, .17, .04), hot * .5); return c, cv.h, .95
def lanceleaf(cv, r, cx, cy, L, col, hb, w=.085):
    a = r.rand() * 6.283; ca, sa = np.cos(a), np.sin(a); bend = r.uniform(-.22, .22); base = cv.h[int(cy) % S, int(cx) % S]; W_ = L * w
    def f(x, y): u = (x * ca + y * sa) / L; v = (-x * sa + y * ca) / W_ + bend * u * u / w; e = np.sqrt(np.clip((1 - u) * np.maximum(u + 1, 0) ** .6 * .62, 0, 1)); m = np.clip((e - np.abs(v)) * W_ * .95, 0, 1) * (np.abs(u) < 1); return m, base * .5 + hb + .03 * (1 - np.abs(v)), np.clip(col * (1 + .28 * v - .2 * np.exp(-(v * 4) ** 2) + .2 * u)[..., None], 0, 1)
    cv.stamp(cx, cy, L * 1.05, f)
def g_bamboo():
    """血竹落叶：赭红枯叶铺底"""
    c, h = soilbase((.095, .065, .052), 341); r = np.random.RandomState(34); cv = Cv(c, h * .6); pal = np.array([(.30, .085, .055), (.235, .13, .07), (.34, .19, .10), (.17, .065, .05), (.255, .10, .05), (.19, .15, .085)]); dn = fb(3, 4, 343); N = 3300
    for i in range(N):
        a, b = r.rand(2) * S
        if dn[int(b), int(a)] < -.35 + .3 * r.rand(): continue
        lanceleaf(cv, r, a, b, r.uniform(16, 38), pal[r.randint(6)] * r.uniform(.4, 1.) * (.55 + .6 * i / N), .08 + .30 * i / N)
    for _ in range(26):
        a = r.rand() * 6.28; L = r.uniform(40, 110); ca, sa = np.cos(a), np.sin(a); f = lambda x, y: ((lambda u, v: (np.clip(4.2 - np.abs(v), 0, 1) * (np.abs(u) < 1), .72 + .10 * np.sqrt(np.clip(1 - (v / 4.2) ** 2, 0, 1)), C(.24, .085, .06) * ((.5 + .7 * np.sqrt(np.clip(1 - (v / 4.2) ** 2, 0, 1))) * (1 - .5 * (np.abs((u * L / 26) % 1 - .5) < .06)))[..., None]))((x * ca + y * sa) / L, -x * sa + y * ca)); cv.stamp(r.rand() * S, r.rand() * S, L, f)
    return cv.c, cv.h, .90
def g_swamp():
    """蛊沼：墨绿泥、根须、积水"""
    c, h = soilbase((.092, .092, .066), 351); n = fb(4, 6, 352); n2 = fb(22, 5, 353); rt = ss(.80, .95, fb(5, 4, 354, True, warp=wp(8, .02, 355))); h = h + .12 * n + .22 * rt; c = mix(c, tint(C(.115, .075, .055), 1 + .6 * n2), rt * .85); c = mix(c, tint(C(.09, .125, .055), 1 + .8 * n2), ss(.05, .4, fb(6, 5, 356) - rt * .3) * .7); cv = Cv(c, h); r = np.random.RandomState(35)
    for _ in range(330): lanceleaf(cv, r, r.rand() * S, r.rand() * S, r.uniform(12, 26), C(.21, .09, .055) * r.uniform(.4, 1.1), .1)
    for _ in range(320): pebble(cv, r, r.rand() * S, r.rand() * S, 2.5 + 9 * r.rand() ** 3, C(.16, .165, .14) * r.uniform(.6, 1.1), .08)
    c, h = puddle(cv.c, cv.h, 24, (.030, .045, .036), 6, .014); sc_ = ss(.25, .5, fb(16, 4, 357)) * ss(.3, 0, h - np.percentile(h, 24)) ; c = mix(c, C(.10, .135, .05), sc_ * .35); return c, h, .72
def g_silt():
    """沉城淤泥：水波纹、贝壳、藻"""
    n = fb(3, 6, 361); n2 = fb(20, 5, 362); n3 = fb(100, 3, 363); w = 6.283 * (Y * 19 + 2.6 * fb(3, 3, 364) + 1.1 * fb(8, 3, 365)); rp = .5 + .5 * np.sin(w); h = .42 + .16 * n + .11 * rp ** 1.6 * ss(-.15, .4, fb(3, 4, 399)) + .05 * n2 + .02 * n3; c = tint(C(.135, .135, .108), .85 + .35 * n + .25 * n2 + .2 * n3 + .20 * (rp - .5) * ss(-.15, .4, fb(3, 4, 399))); c = mix(c, tint(C(.075, .115, .085), 1 + .7 * n2), ss(.02, .4, fb(5, 5, 366)) * .75); cv = Cv(c, h); r = np.random.RandomState(36)
    for _ in range(420): pebble(cv, r, r.rand() * S, r.rand() * S, 2.5 + 10 * r.rand() ** 3, C(.21, .22, .20) * r.uniform(.5, 1.1), .10)
    for _ in range(54):
        k = r.uniform(.5, 1.15); L = r.uniform(3.5, 10); a = r.rand() * 6.28; ca, sa = np.cos(a), np.sin(a)
        def f(x, y): u = (x * ca + y * sa) / L; v = (-x * sa + y * ca) / L; R = np.hypot(u, v); an = np.arctan2(v, u + .75); m = np.clip((1 - R) * L, 0, 1); return m, .62 + .1 * (1 - R), np.clip(C(.27, .265, .225) * k * (.6 + .3 * np.cos(an * 16) * (R > .2) + .3 * (1 - R))[..., None], 0, 1)
        cv.stamp(r.rand() * S, r.rand() * S, L, f)
    c, h = puddle(cv.c, cv.h, 12, (.028, .045, .046), 6); return c, h, .66
def g_drowned():
    """沉城石板：藻绿泥封缝"""
    e, idx, tl, lu, lv = grid_tiles([.24, .28, .22, .26], 371, (3, 4, 3, 4), .2, .008); n = fb(5, 6, 372); n2 = fb(24, 5, 373); n3 = fb(110, 2, 374); ed = e + .006 * n2 + .004 * n; b = ss(.003, .016, ed); d1, d2, ci = wo(5, 375, wp(9, .03, 376)); ck = ss(.022, .004, d2 - d1 + .012 * n2) * ss(.0, .3, fb(3, 3, 377) + .08); h = lerp(.22, .55 + .14 * (idx - .5) + tl + .05 * n + .05 * n2 - .22 * ck, b); st = tint(C(.175, .195, .188), .72 + .45 * idx + .3 * n + .28 * n2 + .12 * n3); st = mix(st, C(.045, .06, .055), ck * .85); st = mix(st, np.clip(st * 1.5, 0, 1), ss(.035, .018, ed) * b * .4); al = ss(-.05, .35, fb(4, 6, 378) + (1 - ss(0, .06, e)) * .45 - .05); c = mix(tint(C(.05, .06, .045), 1 + n2 * .5), st, b); c = mix(c, tint(C(.065, .115, .07), 1 + .8 * n2 + .5 * n3), al * .85); h = h + al * .05 * (1 + n3); sl = ss(.2, .5, fb(3, 5, 379)); c = mix(c, tint(C(.13, .125, .095), 1 + .5 * n2), sl * .7); h = lerp(h, .60 + .05 * n2, sl * .6); c, h = puddle(c, h, 14, (.026, .042, .044), 5); return c, h, .62
def g_flesh():
    """蛊母巢菌毯：血脉、鼓胞、黏膜"""
    n = fb(4, 6, 381); n2 = fb(16, 5, 382); n3 = fb(80, 3, 383); v1 = ss(.55, .9, fb(4, 5, 384, True, warp=wp(7, .03, 385))); v2 = ss(.62, .92, fb(11, 4, 386, True, warp=wp(10, .012, 387))); d1, d2, i = wo(15, 388, wp(8, .02, 389)); cell = ss(.0, .5, d2 - d1); sm = np.sqrt(np.clip(1 - (d1 / .55) ** 2, 0, 1)); h = .38 + .13 * n + .10 * sm * ss(-.2, .3, n) + .20 * v1 + .08 * v2 + .02 * n3; c = tint(C(.215, .068, .072), .75 + .4 * n + .35 * n2 + .35 * (cell - .5) + .15 * n3); c = mix(c, tint(C(.32, .165, .135), 1 + .4 * n2), ss(.1, .5, n) * .55); c = mix(c, C(.10, .022, .045), v1 * .75); c = mix(c, C(.13, .03, .05), v2 * .5); c = mix(c, C(.155, .165, .085), ss(.15, .5, fb(5, 5, 390)) * .5); pore = (i > .82) * ss(.26, .20, d1); h = h - pore * .22; c = mix(c, C(.045, .012, .016), pore * .9); rim = (i > .82) * ss(.05, .0, np.abs(d1 - .27)); c = mix(c, C(.42, .25, .17), rim * .6); h += rim * .06; return c, h, .48
def g_snow():
    """厚雪：风纹与踩陷"""
    n = fb(3, 6, 401); n2 = fb(14, 5, 402); n3 = fb(90, 3, 403); w = 6.283 * ((X + Y) * 9 + 1.1 * fb(3, 4, 404) + .4 * fb(9, 3, 405)); rp = (.5 + .5 * np.sin(w)) ** 1.8 * ss(-.2, .4, fb(3, 4, 406)); h = .5 + .22 * n + .08 * n2 + .02 * n3 + .11 * rp; c = tint(C(.47, .53, .60), .95 + .14 * n + .10 * n2 + .05 * n3 + .10 * rp); c = mix(c, C(.29, .36, .46), ss(.05, -.45, n + .5 * n2) * .7); cv = Cv(c, h); r = np.random.RandomState(40)
    for _ in range(46): pebble(cv, r, r.rand() * S, r.rand() * S, 2.5 + 8 * r.rand() ** 2, C(.17, .18, .20) * r.uniform(.6, 1.2), .05)
    return cv.c, cv.h, .86
def g_snowrock():
    """雪岭裸岩：层理黑岩 + 积雪 + 灰烬"""
    n = fb(4, 6, 411); n2 = fb(18, 5, 412); n3 = fb(100, 3, 413); wv = wp(5, .05, 414); st_ = fb(6, 5, 415, fy=20, warp=wv); d1, d2, i = wo(9, 416, wp(8, .03, 417)); ck = ss(.05, .008, d2 - d1 + .02 * n2); h = .42 + .18 * n + .14 * st_ + .10 * (i - .5) + .06 * n2 - .25 * ck; c = tint(C(.165, .175, .195), .75 + .4 * n + .35 * st_ + .3 * n2 + .3 * (i - .5) + .12 * n3); c = mix(c, C(.045, .05, .06), ck * .85); s_ = ss(-.02, .13, fb(4, 5, 418) + .3 * n2 + .55 * (.45 - blur(h, 4)) + .02); c = mix(c, tint(C(.46, .52, .59), 1 + .10 * n2 + .05 * n3), s_ * .96); h = lerp(h, blur(h, 9) + .10 + .02 * n2, s_ * .85); return c, h, .85
def g_ice():
    """冰面：深裂纹、气泡、浮雪"""
    n = fb(3, 5, 421); n2 = fb(18, 5, 422); d1, d2, i = wo(4, 423, wp(6, .05, 424)); d3, d4, i2 = wo(13, 425, wp(10, .02, 426)); ck = ss(.035, .004, d2 - d1 + .008 * n2); ck2 = ss(.045, .006, d4 - d3) * ss(0, .3, fb(4, 4, 427)); h = .5 + .04 * n + .02 * n2 - .22 * ck - .08 * ck2 + .05 * (i - .5); c = tint(C(.105, .185, .24), .85 + .5 * n + .22 * n2 + .35 * (i - .5)); c = mix(c, C(.055, .10, .15), ss(.1, .5, fb(4, 5, 428)) * .7); halo = ss(.20, .0, d2 - d1); c = mix(c, C(.36, .48, .55), np.maximum(halo ** 3 * .5, ck * .75)); c = mix(c, C(.38, .50, .57), ck2 * .5); s_ = ss(.08, .30, fb(4, 6, 429) + .2 * n2); c = mix(c, tint(C(.46, .52, .59), 1 + .1 * n2), s_ * .92); h = h + s_ * .12; return c, h, .34
def g_jade():
    """天宫地砖：灰白玉板嵌金线，金色裂痕"""
    k = 2; x, y = (X * k) % 1, (Y * k) % 1; I = np.floor(X * k) * 7.1 + np.floor(Y * k) * 3.3; idx = (np.sin(I * 12.9) * 43758.5) % 1; n = fb(4, 6, 431); n2 = fb(22, 5, 432); n3 = fb(110, 2, 433); vein = ss(.72, .95, fb(4, 6, 434, True, warp=wp(5, .06, 435))); u, v = x - .5, y - .5; m = np.maximum(np.abs(u), np.abs(v)); D = np.abs(u) + np.abs(v); e = .5 - m; j = ss(.006, .012, e); R = np.hypot(u, v); a = np.arctan2(u, v); gl = np.maximum.reduce([ss(.008, .004, np.abs(m - .455)), ss(.007, .003, np.abs(D - .455)) * (m < .45), ss(.007, .003, np.abs(R - .215)), ss(.007, .003, np.abs(R - (.155 + .045 * np.abs(np.cos(a * 4)))))]) * ss(-.55, -.1, n + .2); d1, d2, ci = wo(3, 436, wp(6, .07, 437)); ce = d2 - d1 + .02 * n2; act = ss(-.05, .2, fb(2, 4, 438) + .1); ck = ss(.040, .010, ce) * act; gold = ss(.022, .006, ce) * act; h = lerp(.30, .58 + .05 * (idx - .5) + .02 * n + .015 * n2 - .02 * gl, j) - .16 * ck + .10 * gold; c = tint(C(.36, .385, .385), .82 + .22 * idx + .2 * n + .1 * n2 + .05 * n3); c = mix(c, C(.20, .25, .25), vein * .4); dk = (D > .455) * (m < .455); c = mix(c, c * C(.62, .74, .72), dk * .8); c = mix(C(.09, .085, .08) * np.ones((S, S, 1)), c, j); c = mix(c, C(.44, .32, .13), gl * .9); c = mix(c, C(.09, .075, .06), ck * .8); c = mix(c, C(.86, .58, .20), gold); so = ss(.05, .5, fb(3, 6, 439)); c = mix(c, tint(C(.085, .08, .08), 1 + .6 * n2), so * .55 * (1 - gold)); return c, h, .42
def g_heavenash():
    """天宫焦砖：碎玉、金屑、厚灰"""
    e, idx, tl, lu, lv = grid_tiles([.25, .25, .25, .25], 441, (4,), .0, .004); n = fb(4, 6, 442); n2 = fb(20, 5, 443); n3 = fb(100, 3, 444); d1, d2, i = wo(9, 445, wp(8, .03, 446)); ck = ss(.05, .008, d2 - d1 + .02 * n2); b = ss(.002, .010, e + .004 * n2); h = lerp(.24, .52 + .16 * (i - .5) + .10 * (idx - .5) + .04 * n2 - .2 * ck, b); c = tint(C(.265, .275, .275), .65 + .4 * i + .25 * n + .3 * n2); c = mix(C(.05, .045, .042) * np.ones((S, S, 1)), c, b * (1 - ck * .85)); a_ = ss(-.15, .3, fb(4, 6, 447) + .2 * n2); c = mix(c, tint(C(.105, .098, .096), 1 + .7 * n2 + .4 * n3), a_ * .85); h = lerp(h, .55 + .08 * n2, a_ * .6); cv = Cv(c, h); r = np.random.RandomState(44)
    for _ in range(520): pebble(cv, r, r.rand() * S, r.rand() * S, 2.5 + 12 * r.rand() ** 3, (C(.34, .36, .36) if r.rand() > .16 else C(.62, .43, .16)) * r.uniform(.6, 1.1), .10)
    hot = ck * b * (1 - a_) * ss(.05, .3, fb(3, 4, 448)); return mix(cv.c, C(.80, .50, .16), hot * .8), cv.h, .8
G2 = dict(cobble=(g_cobble, 12., 1.25), tomb=(g_tomb, 12., 1.35), tombdirt=(g_tomb_dirt, 9., 1.3), ash=(g_ash, 8., 1.3), bamboo=(g_bamboo, 8., 1.35), swamp=(g_swamp, 9., 1.35), silt=(g_silt, 9., 1.3), drowned=(g_drowned, 12., 1.3), flesh=(g_flesh, 13., 1.25), snow=(g_snow, 6.5, 1.), snowrock=(g_snowrock, 10., 1.05), ice=(g_ice, 7., 1.05), jade=(g_jade, 9., 1.0), heavenash=(g_heavenash, 11., 1.15))
if __name__ == '__main__': g0.main(G2, (82, 84))
