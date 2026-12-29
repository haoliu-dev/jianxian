"""场景件工具：做旧石/木/瓦/纸/叶片，瓦顶、木板、卡片植被。"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np
from fx.core import *; from fx.build import *; from fx.parts import strand, ribbon; from fx import mats as MT
from fx.mats import M_, KEY, CLOUD, motif, dirt, band
import fx.build as _B; _B.SPLIT = True
def glyphs(u, v, seed=1):
    """类文字刻痕：每格随机横竖撇捺。u,v 以格为单位"""
    i, j = np.floor(u), np.floor(v); x, y = u - i, v - j; r = np.zeros(np.shape(u))
    def h(k): a = np.sin(i * 127.1 + j * 311.7 + k * 74.7 + seed) * 43758.5453; return a - np.floor(a)
    for k in range(4): yy = .16 + .22 * k + .05 * h(k); r = np.maximum(r, (h(k + 9) > .25) * (np.abs(y - yy) < .045) * (x > .12 + .25 * h(k + 3)) * (x < .88 - .25 * h(k + 5)))
    for k in range(3): xx = .22 + .28 * k + .05 * h(k + 20); r = np.maximum(r, (h(k + 23) > .35) * (np.abs(x - xx) < .045) * (y > .10 + .3 * h(k + 26)) * (y < .92 - .3 * h(k + 29)))
    d = np.abs((x - .5) - (y - .5) * (1 if True else -1) * np.sign(h(40) - .5)); return np.maximum(r, (h(41) > .55) * (d < .05) * (y > .5) * (np.abs(x - .5) < .4)).astype(float)
def stone(name, col=(.40, .40, .38), dark=(.15, .155, .15), moss=.35, mosscol=(.145, .17, .10), seed=101, rough=.88, carve=None, lichen=.4, scale=1., ember=0., crack=1.):
    col = np.array(col, float)
    def f(c):
        P = c.P * scale; n = fbm(P, 2.2, 5, seed); n2 = fbm(P, 13., 4, seed + 1); n3 = fbm(P, 60., 2, seed + 2); cr = fbm(P + n2[:, None] * .04, 2.6, 4, seed + 3, ridge=True); ck = ss(.72, .86, cr) * crack; pit = ss(.35, .7, fbm(P, 28., 2, seed + 4)); b = np.broadcast_to(col, (c.n, 3)) * (1 + .22 * n + .22 * n2 + .12 * n3)[:, None]; h = n2 * .006 + n3 * .0015 - ck * .010 - pit * .004; b = mix(b, dark, np.clip(ck * .8 + pit * .4, 0, 1)); g = np.clip(-c.cv * 1.4 + np.maximum(c.cav, 0) * .9, 0, 1); b = mix(b, dark, g * .75); r = np.full(c.n, rough)
        if carve is not None: q = carve(c); b = mix(b, dark, q * .75); h -= q * .010
        b = mix(b, np.minimum(col * 1.5 + .04, 1), ss(.08, .4, c.cv + n2 * .08) * .55)
        li = ss(.34, .5, fbm(P, 7.5, 3, seed + 6)) * lichen; b = mix(b, (.45, .47, .38), li * .45)
        up = np.clip(c.N[:, 1] * .8 + .2, 0, 1); m = ss(.05, .32, n * .5 + n2 * .35 + up * .38 + g * .3 + moss - .55) * (moss > 0); b = mix(b, np.array(mosscol) * (1 + .5 * n3 + .3 * n2)[:, None], m * .9); h += m * .004 * (1 + n3); r = r + m * .08; b = b * (1 - .45 * (1 - ss(-.05, .35, c.P[:, 1] + n2 * .1)))[:, None]; o = dict(col=b, rough=np.clip(r, .3, 1), h=h)
        if ember: k = ss(.80, .92, cr) * ember; o['emi'] = np.array([1., .36, .06]) * k[:, None]; o['col'] = mix(b, (1, .5, .2), k)
        return o
    return MT.reg(name, f)
def wood(name, col=(.27, .20, .14), dark=(.075, .055, .042), seed=121, burn=0., paint=None, moss=.0, rough=.82, worn=.6):
    col = np.array(col, float)
    def f(c):
        g = np.stack([c.x['ga'], c.x['gb'], c.x['gl']], 1) if 'gl' in c.x else np.stack([c.uv[:, 0], c.uv[:, 0] * 0, c.uv[:, 1]], 1); idd = c.x.get('id', np.zeros(c.n)); g = g + idd[:, None] * 3.7; n = fbm(g * np.array([38, 38, 1.6]), 1., 4, seed); n2 = fbm(g * np.array([120, 120, 4.]), 1., 3, seed + 1); big = fbm(c.P, 3.2, 4, seed + 2); ck = ss(.50, .72, fbm(g * np.array([26, 26, .9]), 1., 3, seed + 3, ridge=True)); tone = .78 + .44 * ((np.sin(idd * 91.7) * 43758.5) % 1); b = np.broadcast_to(col, (c.n, 3)) * ((1 + .35 * n + .25 * n2 + .2 * big) * tone)[:, None]; h = n * .003 + n2 * .0012 - ck * .006; b = mix(b, dark, ck * .85); r = rough + .1 * n; 
        if paint is not None: q = ss(.05, .28, -big * .5 - n * .25 + .14 - np.clip(c.cv, 0, 1) * worn); b = mix(b, np.array(paint) * (1 + .2 * n + .15 * big)[:, None], q); r = r - q * .22; h += q * .0012
        e = np.clip(c.cv * 1.5, 0, 1); b = mix(b, np.minimum(col * 1.8 + .06, 1), e * .45 * (1 - burn)); b = mix(b, dark, np.clip(-c.cv * 1.8, 0, 1) * .7)
        if burn: q = ss(.1, .5, burn - .4 + big * .7 + n * .15); al = worley(c.P, 34., seed)[1] - worley(c.P, 34., seed)[0]; b = mix(b, np.array([.035, .031, .030]) * (1 + 1.6 * ss(.08, .4, al))[:, None], q); h -= q * ss(.12, 0., al) * .004; r += q * .1
        if moss: q = ss(.1, .4, big * .6 + c.N[:, 1] * .35 + moss - .4); b = mix(b, (.15, .19, .10), q * .8)
        b = b * (1 - .4 * (1 - ss(-.02, .3, c.P[:, 1])))[:, None]; return dict(col=b, rough=np.clip(r, .3, 1), h=h)
    return MT.reg(name, f)
def bark(name, col=(.25, .19, .15), dark=(.065, .05, .042), moss=.3, seed=141, red=.0, plate=1.):
    col = np.array(col, float)
    def f(c):
        q = c.P * np.array([1, .42, 1]); w = fbm(c.P, 5., 3, seed)[:, None] * .05; d1, d2, id_ = worley(q + w, 11. * plate, seed); e = ss(.02, .20, d2 - d1); n = fbm(c.P, 30., 3, seed + 1); big = fbm(c.P, 2.4, 3, seed + 2); b = np.broadcast_to(col, (c.n, 3)) * (.75 + .5 * id_ + .25 * n + .25 * big)[:, None]; b = mix(b, (.36, .19, .12), red * ss(1.5, 4., c.P[:, 1])); b = mix(np.broadcast_to(np.array(dark), b.shape), b, e); h = e * .014 + n * .003; mo = ss(.05, .35, big * .6 + n * .2 + moss - .25 + .25 * c.N[:, 1] - .10 * c.P[:, 1]) * (moss > 0); b = mix(b, np.array([.16, .20, .10]) * (1 + .5 * n)[:, None], mo * .85); b = b * (1 - .4 * (1 - ss(-.1, .5, c.P[:, 1])))[:, None]; return dict(col=b, rough=.9 - .05 * n, h=h)
    return MT.reg(name, f)
def tiles(name, col=(.16, .175, .19), seed=161, moss=.3, tw=.17, th=.15):
    def f(c):
        x = c.uv[:, 0] / tw; y = c.uv[:, 1] / th; fx = x - np.floor(x); fy = y - np.floor(y); rid = np.sin(np.floor(x) * 7.3 + np.floor(y) * 3.1) * 43758.5 % 1; cyl = np.where(fx < .42, np.sqrt(np.clip(1 - ((fx - .21) / .21) ** 2, 0, 1)), -.35 * np.sqrt(np.clip(1 - ((fx - .71) / .29) ** 2, 0, 1))); lip = ss(.86, .97, fy); n = fbm(c.P, 9., 4, seed); n2 = fbm(c.P, 40., 3, seed + 1); h = cyl * .030 + (1 - fy) * .000 + fy * .010 - lip * .006; b = np.array(col) * (.72 + .5 * rid + .3 * n + .15 * n2)[:, None] * (.62 + .45 * np.clip(cyl + .3, 0, 1))[:, None]; b = b * (1 - .55 * ss(0, .10, .10 - fy))[:, None]; mo = ss(.08, .36, n * .7 + n2 * .2 + moss - .28 - .2 * np.clip(cyl, 0, 1)); b = mix(b, np.array([.15, .19, .09]) * (1 + .5 * n2)[:, None], mo * .85); return dict(col=b, rough=np.clip(.72 + .1 * n2 + mo * .15, .3, 1), h=h)
    return MT.reg(name, f)
def plaster(name, col=(.52, .47, .38), brick=(.30, .22, .17), peel=.5, seed=181, soot=.3):
    def f(c):
        n = fbm(c.P, 2.4, 5, seed); n2 = fbm(c.P, 16., 4, seed + 1); q = ss(.02, .10, n * .8 + n2 * .22 + peel - .42); a = np.where(np.abs(c.N[:, 0]) > .7, c.P[:, 2], c.P[:, 0]); y = c.P[:, 1] / .085; ro = np.floor(y); x = a / .26 + .5 * (ro % 2); fx, fy = x - np.floor(x), y - ro; mo = np.maximum(ss(.44, .49, np.abs(fx - .5)), ss(.38, .47, np.abs(fy - .5))); rid = np.sin(np.floor(x) * 12.9 + ro * 78.2) * 43758.5 % 1; B = np.array(brick) * (.65 + .6 * rid + .3 * n2)[:, None]; B = mix(B, (.20, .18, .15), mo * .85); W = np.array(col) * (1 + .22 * n + .2 * n2)[:, None]; W = mix(W, (.20, .17, .13), ss(.0, .7, .55 - c.P[:, 1] + n * .5) * .75); b = mix(W, B, q); b = mix(b, (.05, .045, .042), ss(.15, .6, fbm(c.P, 1.6, 4, seed + 5) + soot - .2) * .8); ed = q * (1 - ss(.10, .22, n * .8 + n2 * .22 + peel - .42)); b = b * (1 - .5 * ed)[:, None]; b = mix(b, np.minimum(np.array(col) * 1.2, 1), np.clip(c.cv, 0, 1) * .2); return dict(col=b, rough=np.full(c.n, .92), h=-q * .014 + q * (1 - mo) * .008 + n2 * .002)
    return MT.reg(name, f)
def straw(name, col=(.40, .32, .18), seed=191, rot_=.4):
    def f(c):
        s = np.stack([c.uv[:, 0] * 150, c.uv[:, 1] * 7, c.uv[:, 0] * 0], 1); n = fbm(s, 1., 3, seed); n2 = fbm(s * np.array([.35, 1, 1]), 1., 3, seed + 1); big = fbm(c.P, 2.6, 4, seed + 2); st = c.uv[:, 1] / .34; fy = st - np.floor(st); b = np.array(col) * (1 + .6 * n + .35 * n2)[:, None]; b = b * (.55 + .55 * fy)[:, None]; b = mix(b, (.10, .085, .06), ss(-.1, .45, big + rot_ - .3) * .7); b = mix(b, (.13, .16, .08), ss(.2, .5, big + c.N[:, 1] * .15) * .5); return dict(col=b, rough=np.full(c.n, .95), h=n * .006 + n2 * .008 + fy * .02)
    return MT.reg(name, f)
def cards(name, draw, col, col2, tip=None, seed=201, rough=.96):
    """叶片卡：draw(u,v)->(alpha, 明度, 混色)"""
    def f(c):
        a, l, m = draw(c.u, c.v, c); n = fbm(c.P, 1.6, 3, seed); b = mix(np.broadcast_to(np.array(col, float), (c.n, 3)), col2, np.clip(m + n * .6, 0, 1)) * (.55 + .7 * l)[:, None]; 
        if tip is not None: b = mix(b, tip, np.clip(m - .5, 0, 1))
        return dict(col=np.clip(b, 0, 1), rough=np.full(c.n, rough), h=l * .001, a=a)
    return MT.reg(name, f)
def planks_attr(m, ax, idd):
    o = [i for i in range(3) if i != ax]; m.x['gl'] = m.P[:, ax].copy(); m.x['ga'] = m.P[:, o[0]].copy(); m.x['gb'] = m.P[:, o[1]].copy(); m.x['id'] = np.full(len(m.P), float(idd)); return m
_id = [0]
def beam(c, h, mat, R=None, b=None, dens=1., wear=0., n=None):
    """倒棱木料：八角截面柱(约 32 三角)；h 半长"""
    _id[0] += 1; h = np.asarray(h, float); ax = int(np.argmax(h)); o = [(ax + 1) % 3, (ax + 2) % 3]; a, e = h[o[0]], h[o[1]]; b = b if b else min(.02, min(a, e) * .35); L = h[ax]; n = n or (4 if wear else 2); rs = np.random.RandomState(_id[0]); k = rs.randn(3)
    sec = np.array([(a, -e + b), (a, e - b), (a - b, e), (-a + b, e), (-a, e - b), (-a, -e + b), (-a + b, -e), (a - b, -e)]); T = np.linspace(-1, 1, n); rows = []
    for t, s_ in [(-1, 0)] + [(t, 1) for t in T] + [(1, 0)]:
        q = np.zeros((8, 3)); q[:, ax] = t * L; q[:, o[0]] = sec[:, 0] * s_ + wear * L * (t * t * k[0] * .5 + t * k[1] * .3); q[:, o[1]] = sec[:, 1] * s_ + wear * L * t * t * k[2] * .5; rows.append(q)
    m = grid(np.array(rows), mat, dens, True, False, 30); planks_attr(m, ax, _id[0]); return m.tf(R, c)
def pole(a, b, r0, r1, mat, nu=7, wob=.0, dens=1., n=4):
    _id[0] += 1; a, b = np.asarray(a, float), np.asarray(b, float); r = np.random.RandomState(_id[0]); t = np.linspace(0, 1, n); p = a + (b - a) * t[:, None] + r.randn(n, 3) * wob * np.sin(t * np.pi)[:, None]; m = tube(p, lerp(r0, r1, t), nu, mat, dens); L = np.linalg.norm(b - a); m.x['gl'] = m.v * L; m.x['ga'] = np.sin(m.u * 6.283) * r0; m.x['gb'] = np.cos(m.u * 6.283) * r0; m.x['id'] = np.full(len(m.P), float(_id[0])); return m
def rough_box(c, h, r=.02, n=.02, f=3., seed=1, R=None, chip=.0):
    """返回做旧石块 SDF"""
    c = np.asarray(c, float); h = np.asarray(h, float)
    def g(P):
        d = box(P, c, h, r, R) - n * fbm(P, f, 3, seed) 
        if chip: d = smax(d, ss(0, 1, 1) * (chip * (fbm(P, f * .8, 3, seed + 9, ridge=True)) - chip * .55) + box(P, c, h - chip * .3, r, R) * .6, .01)
        return d
    return g
def sc(f, lo, hi, res, tris, mat, dens=1., detail=None, crease=180, angle=66): return sculpt(f, lo, hi, res, tris, mat, dens, None, detail, angle, crease)
def cnorm(m, N): m.x['cn'] = np.ones(len(m.P)); N = np.broadcast_to(N, m.P.shape); m.x['cx'], m.x['cy'], m.x['cz'] = N[:, 0].copy(), N[:, 1].copy(), N[:, 2].copy(); return m
def dbl(m, N=None):
    """卡片双面：并入反向面，共用同一自定义法线与 chart"""
    if N is not None: cnorm(m, N)
    n = len(m.P)
    for a in ('P', 'uv', 'u', 'v', 'mat', 'chart'): setattr(m, a, np.concatenate([getattr(m, a)] * 2))
    m.x = {k: np.concatenate([a, a]) for k, a in m.x.items()}; m.F = np.concatenate([m.F, m.F[:, ::-1] + n]); m.crease = np.concatenate([m.crease] * 2); return m
def inst(m, R=None, t=None, sc=None):
    """共用贴图的复制件"""
    k = m.copy().tf(R, t, sc); k.share = m; return k
def nosdf(m): m.x.pop('sdf', None); return m
def strokes(S, asp):
    """叶/针笔画图案。行 [x0,y0,x1,y1,半宽,形状(0针 1叶),明度,混色]，坐标 x∈[0,asp] y∈[0,1]"""
    S = np.array(S, float)
    def d(u, v, c):
        X = np.stack([u * asp, v], 1); A = np.zeros(len(X)); L = np.zeros(len(X)); Mx = np.zeros(len(X))
        for s in S:
            a = s[:2]; e = s[2:4] - a; l = np.hypot(*e) + 1e-9; q = X - a; t = (q @ e) / l / l; p = (q[:, 0] * e[1] - q[:, 1] * e[0]) / l; w = s[4] * np.where(s[5] > .5, np.sin(np.pi * np.clip(t, 0, 1) ** .75), (1 - np.clip(t, 0, 1)) ** .5); k = (t > 0) & (t < 1) & (np.abs(p) < w); A[k] = 1; L[k] = s[6] * (.88 + .14 * np.sign(p[k])) * (.8 + .3 * t[k]); Mx[k] = s[7]
        return A, L, Mx
    return d
def rockf(c, r, seed, n=13, rough=.05, lo=.5, hi=.88, k=.05, strata=.02):
    rs = np.random.RandomState(seed); nn = unit(rs.randn(n, 3)); dd = rs.uniform(lo, hi, n); c = np.asarray(c, float); r = np.broadcast_to(np.asarray(r, float), 3); sd = unit(np.array([.25, 1., .15]) + rs.randn(3) * .15)
    def g(P):
        q = (P - c) / r; d = np.linalg.norm(q, axis=-1) - 1
        for a, b in zip(nn, dd): d = smax(d, q @ a - b, k)
        d = d * r.min() + rough * r.min() * 2 * fbm(P, 1.6 / r.mean(), 4, seed)
        if strata: w = (P @ sd) / r.mean() * 5 + fbm(P, 2., 2, seed + 1); d = d + strata * r.min() * np.abs((w % 1) - .5)
        return d
    return g
def branchy(p, d, r, L, depth, mat, rs, out, tips, nu=7, up=.15, spread=.9, dens=.7):
    """递归枯枝"""
    n = 5; pts = [np.asarray(p, float)]; d = unit(np.asarray(d, float))
    for i in range(n - 1): d = unit(d + rs.randn(3) * .28 + V(0, up, 0)); pts.append(pts[-1] + d * L / (n - 1))
    out.append(tube(np.array(pts), np.linspace(r, r * .42, n), max(3, nu), mat, dens)); tips.append((pts[-1], d))
    if depth <= 0: return
    for i in range(2 + (rs.rand() > .5)):
        j = rs.randint(2, n); q = unit(d * .55 + rs.randn(3) * spread * np.array([1, .6, 1])); branchy(pts[j], q, r * (.62 if j < 3 else .45), L * rs.uniform(.5, .75), depth - 1, mat, rs, out, tips, nu - 2, up, spread, dens)
def rope(name='rope', col=(.34, .27, .17)): 
    def f(c): t = np.sin((c.uv[:, 0] * 160 + c.uv[:, 1] * 210)); n = fbm(c.P, 60, 3, 5); return dict(col=np.array(col) * (.75 + .3 * t + .3 * n)[:, None], rough=np.full(c.n, .92), h=t * .002)
    return MT.reg(name, f)
def paper(name, col=(.62, .56, .43), ink=None, inkc=(.45, .07, .04), emi=None, alpha=None, seed=211):
    def f(c):
        n = fbm(c.P, 7, 4, seed); n2 = fbm(c.P, 45, 3, seed + 1); b = np.array(col) * (1 + .22 * n + .14 * n2)[:, None]; b = mix(b, (.22, .17, .11), ss(.05, .5, n * .7 + n2 * .3 - .02) * .65)
        if ink is not None: q = ink(c); b = mix(b, inkc, np.clip(q * (1 - .3 * n2), 0, 1) * .92)
        o = dict(col=b, rough=np.full(c.n, .9), h=n2 * .001)
        if emi is not None: o['emi'] = emi(c, b)
        if alpha is not None: o['a'] = alpha(c)
        return o
    return MT.reg(name, f)
def soil(name, col=(.19, .15, .11), grass=.4, seed=221):
    def f(c):
        n = fbm(c.P, 4, 5, seed); n2 = fbm(c.P, 22, 4, seed + 1); d1, d2, i = worley(c.P, 16., seed); st = ss(.42, .30, d1) * (i > .72); b = np.array(col) * (1 + .4 * n + .45 * n2)[:, None]; b = mix(b, np.array([.33, .32, .29]) * (.7 + .5 * i)[:, None], st); g = ss(.0, .35, n * .8 + n2 * .3 + c.N[:, 1] * .5 + grass - .6) * (1 - st); fine = fbm(c.P * np.array([1, .5, 1]), 90, 2, seed + 3); b = mix(b, np.array([.17, .19, .10]) * (1 + .8 * fine)[:, None], g * .85); return dict(col=b, rough=np.full(c.n, .95), h=n2 * .012 + st * .012 + g * fine * .008)
    return MT.reg(name, f)
def flame(name, seed=231):
    """发光炭火/烛火"""
    def f(c): n = fbm(c.P, 18, 3, seed); k = np.clip(.75 + .6 * n, 0, 1); e = mix(np.broadcast_to(np.array([.75, .16, .02]), (c.n, 3)), (1., .62, .22), ss(.4, .95, k)); return dict(col=e * .6, rough=np.full(c.n, .9), emi=e * (.35 + .65 * k)[:, None])
    return MT.reg(name, f)
def tufts(centers, mat, rs, n=5, h=.35, w=.22, master=None, out=None, N=V(0, 1, 0)):
    """草簇卡片"""
    for c in centers:
        for i in range(n): a = rs.rand() * 6.283; d = V(np.sin(a), 0, np.cos(a)); k = rs.uniform(.65, 1.2); q = dbl(card(np.asarray(c, float) + d * rs.uniform(0, .06) - V(0, .05, 0), V(d[2], 0, -d[0]), V(0, 1, 0) + d * rs.uniform(.15, .6), w * k, h * k, mat, 3, .25, master), unit(N + d * .15)); master = master or q; out.append(q)
    return master
def blades(rs, n=16, asp=.7, w=.016, spread=.5, seedhead=0.):
    S = []
    for i in range(n):
        x = asp * (.5 + rs.uniform(-.22, .22)); h = rs.uniform(.45, .98); dx = (x / asp - .5) * asp * 1.6 + rs.uniform(-1, 1) * spread * asp * .45; X = np.clip(x + dx, .02, asp - .02); xm = lerp(x, X, .38); s = rs.uniform(.45, 1.); mx = rs.rand() ** 2; S += [[x, 0, xm + (xm - x) * .02, h * .56, w * 1.0, 0, s * .8, mx], [lerp(x, xm, .8), h * .42, X, h, w * .85, 0, s, mx]]; S[-2][4] *= 1.3
        if rs.rand() < seedhead: S += [[X + rs.uniform(-.02, .02), h - k * .028, X + rs.choice([-1, 1]) * .03, h - k * .028 + .035, .011, 1, .95, 1.2] for k in range(8)]
    return S
def card(c, r, up, w, h, mat, nv=2, bend=0., share=None, N=None, dens=1., nu=2):
    """c 根部中心; r 右向; up 生长向; bend 末端下垂"""
    r, up = unit(r), unit(up); t = np.linspace(0, 1, nv); x = np.linspace(-.5, .5, nu); Q = np.array([[np.asarray(c) + up * h * a * (1 - .25 * abs(bend) * a) + V(0, -bend * h * a * a, 0) + r * w * b for b in x] for a in t]); m = grid(Q, mat, dens)
    if share is not None: m.share = share; m.uv = share.uv[:len(m.P)].copy(); m.chart[:] = 0
    return m
def roof(w, d, y0, rise, mat, matin, x0=0., z0=0., side=1, nu=17, nv=7, up=.22, curve=.35, th=.07, dens=.6, sag=None):
    """单坡瓦面：脊在 z0，向 side*z 方向下坡；翼角起翘"""
    s = np.linspace(0, 1, nv); x = np.linspace(-1, 1, nu); Q = np.zeros((nv, nu, 3))
    for i, t in enumerate(s): y = y0 - rise * (t * (1 + curve) - curve * t * t) + up * np.abs(x) ** 4 * (.35 + .65 * t); q = np.stack([x0 + x * w / 2 * (1 + .03 * t), y, np.full(nu, z0 + side * d * t)], 1); Q[i] = q if sag is None else sag(q)
    return shell(Q, th, mat, matin, closed=False, dens=dens, densin=.25, flip=side > 0, crease=50)
def out_env(name, parts, size=512, radius=.5, q=82, aodist=.5, meta=None, ao=.6, ground=True, sub='env/'):
    m = finalize(join(parts)); a = Atlas(name, size, q=q, ao=ao); a.parts = [m]; a.bake(aodist=aodist, ground=ground); mm = dict(meta or {}); bb = [[round(float(x), 2) for x in m.P.min(0)], [round(float(x), 2) for x in m.P.max(0)]]; mm['bbox'] = bb; export(name, [(a, {name: m})], height=m.P[:, 1].max(), radius=radius, sub=sub, meta=mm)
def run_env(E_):
    import traceback; ids = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; bad = []
    for k, f in E_.items():
        if not ids or k in ids or k[5:] in ids:
            try: f()
            except Exception: traceback.print_exc(); bad.append(k)
    if bad: print('[FAILED]', bad); sys.exit(1)
