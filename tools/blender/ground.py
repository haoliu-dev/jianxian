"""可平铺地表贴图 1024(约 4m×4m)： <名>_col.webp(RGB 颜色 + A 高度) 与 <名>_nrm.webp。 run.sh ground.py [名...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np, subprocess
from fx.core import *; from fx.build import save_png, TMP, TEX, manifest
S = 1024; W = 4.; yy, xx = np.mgrid[0:S, 0:S]; X = (xx + .5) / S; Y = (yy + .5) / S; P0 = np.stack([X, Y, 0 * X], -1).reshape(-1, 3)
def fb(f, o=4, s=0, ridge=False, fy=None, warp=None): q = P0 if warp is None else P0 + warp; fy = fy or f; return fbm(q, (f, fy, 1), o, s, ridge=ridge, period=(f, fy, 1 << 12)).reshape(S, S)
def wo(f, s=0, warp=None): q = P0 if warp is None else P0 + warp; q = q + np.array([0, 0, .5 / f]); return [a.reshape(S, S) for a in worley(q, f, s, (f, f, 1 << 12))]
def wp(f, a, s): return np.stack([fb(f, 3, s).ravel(), fb(f, 3, s + 9).ravel(), 0 * X.ravel()], 1) * a
def blur(h, sig): k = np.fft.fftfreq(S); g = np.exp(-2 * (np.pi * sig) ** 2 * (k[:, None] ** 2 + k[None] ** 2)); return np.fft.ifft2(np.fft.fft2(h) * g).real
C = lambda *c: np.array(c, float)
def tint(c, k): return np.asarray(c)[None, None] * np.asarray(k)[..., None] if np.ndim(c) == 1 else c * np.asarray(k)[..., None]
class Cv:
    def __init__(s, col, h): s.c = col.astype(float); s.h = h.astype(float)
    def stamp(s, cx, cy, R, fn):
        """cx,cy,R 像素；fn(dx,dy)->(mask, 高度, 颜色)"""
        r = int(R) + 2; ix = np.arange(int(cx) - r, int(cx) + r + 1); iy = np.arange(int(cy) - r, int(cy) + r + 1); dx, dy = np.meshgrid(ix + .5 - cx, iy + .5 - cy); m, h, c = fn(dx, dy); ii = np.ix_(iy % S, ix % S); a = m[..., None]; s.c[ii] = s.c[ii] * (1 - a) + c * a; s.h[ii] = s.h[ii] * (1 - m) + h * m; 
def leaf(cv, r, cx, cy, L, col, hb):
    a = r.rand() * 6.283; ca, sa = np.cos(a), np.sin(a); w = L * r.uniform(.26, .42); curl = r.uniform(-1, 1); bend = r.uniform(-.25, .25); base = cv.h[int(cy) % S, int(cx) % S]
    def f(x, y):
        u = (x * ca + y * sa) / L; v = (-x * sa + y * ca) / w + bend * (1 - u * u) * 2; e = np.clip(1 - u * u, 0, 1) ** .8 * (1 + .12 * np.cos(u * 14)); m = np.clip((e - np.abs(v)) * w * .9, 0, 1) * (np.abs(u) < 1); mid = np.exp(-(v * w / 1.1) ** 2); vein = np.abs(((u * 5 + np.abs(v) * 1.2) % 1) - .5) < .10; k = 1 + .30 * curl * v * .8 + .25 * u - .22 * mid - .12 * vein; return m, base * .5 + hb + .05 * np.abs(v) * curl + .03 * (1 - np.abs(v)), np.clip(col * k[..., None], 0, 1)
    cv.stamp(cx, cy, L * 1.1, f)
def pebble(cv, r, cx, cy, R, col, hb):
    n = r.randint(5, 9); an = np.sort(r.rand(n)) * 6.283; d0 = r.uniform(.72, .98, n); el = r.uniform(.7, 1.); a = r.rand() * 3.14; ca, sa = np.cos(a), np.sin(a); fl = r.uniform(.15, .55); tl = r.uniform(-.25, .25, 2); base = cv.h[int(cy) % S, int(cx) % S]
    def f(x, y):
        u = (x * ca + y * sa) / R; v = (-x * sa + y * ca) / R / el; d = np.max([u * np.cos(q) + v * np.sin(q) - k for q, k in zip(an, d0)], 0); d = np.maximum(d, np.hypot(u, v) - 1); m = np.clip(-d * R * .8, 0, 1); t = np.clip(-d / fl, 0, 1); dome = np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)); return m, base * .7 + hb * (.25 + .75 * dome) + hb * (u * tl[0] + v * tl[1]) * t, np.clip(col * (.60 + .48 * dome + .25 * (u * tl[0] + v * tl[1]))[..., None], 0, 1)
    cv.stamp(cx, cy, R, f)
def soilbase(col=(.175, .14, .105), s=1): n = fb(3, 6, s); n2 = fb(16, 5, s + 1); n3 = fb(90, 3, s + 2); d1, d2, i = wo(48, s, wp(8, .012, s)); cl = ss(.0, .35, d2 - d1); h = .35 + .16 * n + .10 * n2 + .04 * n3 + .05 * cl; return tint(C(*col), .92 + .35 * n + .35 * n2 + .25 * n3 + .12 * (cl - .5) + .15 * (i - .5)), h
def g_mud():
    c, h = soilbase((.165, .125, .092), 1); r = np.random.RandomState(1); w = fb(4, 3, 7); rut = fb(3, 4, 11, True, 6); cl = blur(h, 3); h = lerp(h, cl, .45) - .16 * ss(.25, .8, rut) + .07 * ss(.05, .25, rut) * ss(.45, .25, rut) + .10 * w; lo = blur(h, 8); wt = np.percentile(lo, 34); wet = ss(wt + .03, wt - .05, lo); cv = Cv(c, h)
    for _ in range(520): pebble(cv, r, r.rand() * S, r.rand() * S, 2.5 + 12 * r.rand() ** 3, C(.27, .25, .22) * r.uniform(.6, 1.1), .08)
    for _ in range(60): leaf(cv, r, r.rand() * S, r.rand() * S, r.uniform(8, 15), C(.26, .17, .09) * r.uniform(.6, 1.1), .10)
    wl = np.percentile(blur(cv.h, 5), 13); pud = ss(.012, -.012, blur(cv.h, 5) - wl); col = mix(cv.c, cv.c * .55, np.clip(wet * .8, 0, 1)); col = mix(col, C(.066, .068, .068), pud * .85); return col, lerp(cv.h, np.full((S, S), wl), pud * .92), .85
def g_grass():
    c, h = soilbase((.13, .115, .08), 21); r = np.random.RandomState(2); dn = fb(4, 4, 23); cv = Cv(c, h); pts = r.rand(15000, 2); lut = np.array([(.115, .145, .070), (.150, .170, .080), (.205, .190, .100), (.265, .225, .130), (.095, .125, .070)])
    for i, (a, b) in enumerate(pts):
        d = dn[int(b * S), int(a * S)]
        if d < -.22 + .25 * r.rand(): continue
        L = r.uniform(9, 24) * (.8 + .5 * d); an = 1.9 * fb_an[int(b * S), int(a * S)] * 3.1 + r.randn() * .8; col = lut[min(4, int(r.rand() ** 1.2 * 5))] * r.uniform(.65, 1.25); ca, sa = np.cos(an), np.sin(an); cu = r.uniform(-.25, .25); hz = .30 + .45 * i / len(pts) * (1 + d * .5)
        def f(x, y): u = (x * ca + y * sa) / L; v = -x * sa + y * ca - cu * L * u * u; w_ = 1.5 * np.sqrt(np.clip(1 - u, 0, 1)); m = np.clip(w_ - np.abs(v) + .35, 0, 1) * ((u > 0) & (u < 1)); return m, hz + .12 * u, col * (.45 + .75 * np.clip(u, 0, 1))[..., None]
        cv.stamp(a * S, b * S, L * 1.05, f)
    for _ in range(26): leaf(cv, r, r.rand() * S, r.rand() * S, r.uniform(9, 16), C(.27, .18, .09) * r.uniform(.6, 1.1), .3)
    return cv.c, cv.h, .92
fb_an = fb(3, 3, 29)
def g_slab():
    r = np.random.RandomState(3); rows = np.cumsum([0, .19, .27, .22, .32]); rows = rows / rows[-1]; w = wp(6, .006, 31).reshape(S, S, 3); x = (X + w[..., 0]) % 1; y = (Y + w[..., 1]) % 1; e = np.full((S, S), 9.); idx = np.zeros((S, S)); tl = np.zeros((S, S)); 
    k = 0
    for i in range(4):
        n = (4, 3, 4, 3)[i]; cut = np.sort((np.arange(n) + r.uniform(.25, .75, n)) / n)
        for j in range(n):
            a, b = cut[j], cut[(j + 1) % n] + (1 if j == n - 1 else 0); xw = np.where(x < a, x + 1, x); q = (y >= rows[i]) & (y < rows[i + 1]) & (xw >= a) & (xw < b); d = np.minimum(np.minimum(xw - a, b - xw), np.minimum(y - rows[i], rows[i + 1] - y)); e[q] = d[q]; idx[q] = r.rand(); t = r.uniform(-1, 1, 2); tl[q] = ((xw - (a + b) / 2) * t[0] + (y - (rows[i] + rows[i + 1]) / 2) * t[1])[q] * .35; k += 1
    n = fb(5, 6, 33); n2 = fb(24, 5, 34); n3 = fb(120, 2, 35); d1, d2, ci = wo(5, 36, wp(9, .03, 37)); ck = ss(.020, .004, (d2 - d1) + .012 * n2) * (ss(.05, .30, fb(3, 3, 38) + .05)); ed = e + .006 * n2 + .004 * n; b = ss(.004, .019, ed); pit = ss(.35, .75, fb(60, 3, 39)); hs = .55 + .10 * (idx - .5) + tl + .05 * n + .05 * n2 + .02 * n3 - .22 * ck - .05 * pit; h = lerp(.20 + .06 * n2, hs, b); st = tint(C(.255, .265, .262), .75 + .42 * idx + .30 * n + .28 * n2 + .14 * n3 - .25 * pit); st = mix(st, C(.23, .20, .155), ss(.05, .5, fb(3, 4, 40)) * .5); st = mix(st, C(.07, .068, .062), np.clip(ck, 0, 1) * .85); st = mix(st, np.clip(st * 1.35, 0, 1), ss(.035, .018, ed) * b * .5); mo = ss(.0, .3, fb(6, 5, 41) + (1 - ss(0, .05, e)) * .55 - .22); jo = mix(C(.085, .075, .058), C(.115, .135, .070), ss(-.3, .3, n2 + n)); c = mix(jo, st, b); c = mix(c, tint(C(.125, .15, .08), 1 + .7 * n3 + .5 * n2), mo * .75); h = h + mo * .04 * (1 + n3); return c, h, .80
def g_gravel():
    c, h = soilbase((.155, .14, .115), 51); r = np.random.RandomState(5); cv = Cv(c * .8, h * .6); pal = np.array([(.30, .295, .275), (.24, .245, .24), (.33, .30, .25), (.20, .195, .185), (.28, .24, .20)])
    for lo, hi, n, hb in ((3, 6, 5200, .10), (6, 12, 1900, .20), (12, 22, 330, .34), (22, 36, 34, .50)):
        for _ in range(n): pebble(cv, r, r.rand() * S, r.rand() * S, r.uniform(lo, hi), pal[r.randint(5)] * r.uniform(.65, 1.15), hb)
    n2 = fb(40, 4, 53); d = ss(.1, .5, fb(4, 5, 54) - .05); return mix(cv.c * (1 + .3 * n2)[..., None], tint(C(.14, .12, .095), 1 + .5 * n2), d * .55), cv.h + .02 * n2, .88
def g_leaves():
    c, h = soilbase((.12, .095, .07), 61); r = np.random.RandomState(6); cv = Cv(c, h * .6); pal = np.array([(.27, .165, .075), (.215, .125, .062), (.31, .215, .10), (.165, .115, .072), (.24, .10, .05), (.20, .185, .09)]); dn = fb(3, 4, 63); N = 2300
    for i in range(N):
        a, b = r.rand(2) * S; 
        if dn[int(b), int(a)] < -.28 + .3 * r.rand(): continue
        leaf(cv, r, a, b, r.uniform(12, 25), pal[r.randint(6)] * r.uniform(.45, 1.) * (.62 + .5 * i / N), .10 + .30 * i / N)
    for _ in range(70):
        a = r.rand() * 6.28; L = r.uniform(30, 75); ca, sa = np.cos(a), np.sin(a); cu = r.uniform(-.2, .2); f = lambda x, y: ((lambda u, v: (np.clip(1.9 * (1.2 - np.abs(u)) - np.abs(v) + .4, 0, 1) * (np.abs(u) < 1), .62 - .05 * np.abs(v), C(.15, .115, .085) * (1.15 - .3 * np.sign(v))[..., None]))((x * ca + y * sa) / L, -x * sa + y * ca - cu * L * ((x * ca + y * sa) / L) ** 2)); cv.stamp(r.rand() * S, r.rand() * S, L, f)
    return cv.c, cv.h, .90
def g_scorched():
    n = fb(4, 6, 71); n2 = fb(20, 5, 72); n3 = fb(110, 3, 73); d1, d2, i = wo(11, 74, wp(7, .035, 75)); e = d2 - d1 + .03 * n2; ck = ss(.075, .012, e); d3, d4, i2 = wo(34, 76, wp(12, .012, 77)); ck2 = ss(.09, .02, d4 - d3) * .5; h = .5 + .12 * n + .08 * n2 + .03 * n3 + .08 * ss(.05, .4, e) + .06 * (i - .5) - .30 * ck - .10 * ck2; c = tint(C(.085, .076, .070), .85 + .5 * n + .5 * n2 + .3 * n3 + .5 * (i - .5)); ash = ss(-.1, .6, fb(9, 6, 78) + .25 * n2 - .02); c = mix(c, tint(C(.25, .235, .22), 1 + .35 * n2 + .3 * n3), ash * .5); c = mix(c, C(.028, .022, .020), np.clip(ck + ck2 * .6, 0, 1) * .9); hot = ck * ss(.10, .42, fb(3, 4, 79) + .02); c = mix(c, C(.52, .13, .035), np.clip(hot * ss(.05, .015, e) * .9, 0, 1)); cv = Cv(c, h); r = np.random.RandomState(7)
    for _ in range(300): pebble(cv, r, r.rand() * S, r.rand() * S, r.uniform(2.5, 9), C(.07, .062, .058) * r.uniform(.6, 1.8), .10)
    return cv.c, cv.h, .93
G = dict(mud=(g_mud, 9., 1.3), grass=(g_grass, 7., 1.6), slab=(g_slab, 14., 1.), gravel=(g_gravel, 11., .95), leaves=(g_leaves, 8., 1.45), scorched=(g_scorched, 11., 1.35))   # 法线强度, 亮度
def main(G=G, Q=(80, 82)):
    os.makedirs(TEX, exist_ok=True); ids = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; out = {}
    for k, (f, st, br) in G.items():
        if ids and k not in ids: continue
        c, h, ro = f(); h = (h - np.percentile(h, .3)) / (np.percentile(h, 99.7) - np.percentile(h, .3)); h = np.clip(h, 0, 1); ao = np.clip(1 - 2.2 * np.maximum(blur(h, 7) - h, 0) - 1.2 * np.maximum(blur(h, 22) - h, 0), .35, 1); c = np.clip(c * ao[..., None] * br, 0, 1); lum = c.mean((0, 1)); lo = np.stack([blur(c[..., i], 90) for i in range(3)], -1); c = np.clip(c - (lo - lum) * .55, 0, 1)   # 压低频，减轻重复感
        hh = blur(h, .6); gx = (np.roll(hh, -1, 1) - np.roll(hh, 1, 1)) / 2 * st; gy = (np.roll(hh, -1, 0) - np.roll(hh, 1, 0)) / 2 * st; N = unit(np.stack([-gx, gy, np.ones((S, S))], -1)); fs = []
        for nm, im, q in ((f'ground_{k}_col', np.concatenate([c, h[..., None]], -1), Q[0]), (f'ground_{k}_nrm', N * .5 + .5, Q[1])):
            p = f'{TMP}/{nm}.png'; save_png(im.astype(np.float32), p); subprocess.run(['cwebp', '-quiet', '-q', str(q), '-alpha_q', '45', '-exact', '-sharp_yuv', '-m', '6', p, '-o', f'{TEX}/{nm}.webp'], check=True); os.remove(p); fs.append(os.path.getsize(f'{TEX}/{nm}.webp') // 1024)
        out[f'ground_{k}'] = dict(col=f'textures/ground_{k}_col.webp', nrm=f'textures/ground_{k}_nrm.webp', height='col.a', tile=W, rough=ro, normal='opengl'); print(k, 'KB', fs, 'lum %.3f' % c.mean(), flush=True)
    manifest(textures=out)
if __name__ == '__main__': main()
