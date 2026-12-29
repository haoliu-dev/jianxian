"""程序化材质工厂(纹素空间，按世界坐标/局部 uv 求值)。返回 dict(col,rough,metal,h,emi)。颜色为 sRGB。"""
import numpy as np
from .core import *
from .build import MATS
def reg(name, f): f.__name__ = name; f.id = MATS[name].id if name in MATS else len(MATS) + 1; MATS[name] = f; return f.id
def M_(name): return MATS[name].id
KEY = ["11111111111111110", "10000000000000010", "10111111111111010", "10100000000001010", "10101111111101010", "10101000000101010", "10101011110101010", "10101010010101010", "10101010000101010", "10101011111101010", "10101000000001010", "10101111111111010", "10100000000000010", "10111111111111111", "10000000000000000", "11111111111111111"]
CLOUD = ["0000001111100000", "0000110000011000", "0001000000000100", "0010001111000010", "0010010000100010", "0010100110010001", "0010100101010001", "0001000001010001", "0000111110010010", "1100000000100011", "0011000001000100", "0000111110001000", "0000000001110000", "1110000000000011", "0001111000111100", "0000000111000000"]
def motif(art, u, v, soft=.06):
    """u,v 周期 1 的字符画图案，双线性抗锯齿"""
    A = np.array([[int(c) for c in r] for r in art], float); h, w = A.shape; x = (u % 1) * w - .5; y = (v % 1) * h - .5; i = np.floor(x).astype(int); j = np.floor(y).astype(int); fx = ss(.2, .8, x - i); fy = ss(.2, .8, y - j)
    g = lambda a, b: A[b % h, a % w]; return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy
def band(x, a, b, s=.003): return ss(a - s, a + s, x) * (1 - ss(b - s, b + s, x))
def dirt(c, col, amt=.5, tint=(.13, .10, .075), f=7., seed=3, y0=0., y1=.6):
    """自下而上的泥污 + 斑驳"""
    n = fbm(c.P, f, 4, seed); g = 1 - ss(y0, y1, c.P[:, 1] + n * .18); return mix(col, tint, np.clip(g * amt * (.7 + .6 * n), 0, 1))
def cloth(name, col, dark=None, lite=None, weave=420., wv=1.0, fold=1.0, foldf=(16, 3.2, 16), hem=None, trim=None, trimcol=(.72, .55, .27), art=None, artcol=None, arts=.05, grad=None, rough=.86, dirtk=.35, tat=0., edge=.35, seed=1, stripes=None, dy=(0., .6), motifs=None):
    """布：经纬 + 皱褶(高度+着色) + 边饰(hem: v 从 trim[0] 到 trim[1] 米) + 渐变(grad:[(v,色)...])"""
    col = np.array(col, float); dark = col * .45 if dark is None else np.array(dark); lite = np.minimum(col * 1.35 + .03, 1) if lite is None else np.array(lite)
    def f(c):
        n1 = fbm(c.P, foldf, 4, seed); n2 = fbm(c.P, 30., 3, seed + 5); rg = fbm(c.P + n1[:, None] * .03, np.array(foldf) * 1.7, 3, seed + 9, ridge=True); fd = (n1 * .6 + rg * .4) * fold
        wx, wy = c.uv[:, 0] * weave, c.uv[:, 1] * weave; w = np.sin(wx * 2 * np.pi) * np.sin(wy * 2 * np.pi) * .5 + .3 * fbm(np.stack([wx * .08, wy * .9, wx * 0], 1), 1., 2, 7); fade = np.clip(1.5 - weave * c.px * 2.2, 0, 1); b = np.broadcast_to(col, (c.n, 3)).copy()
        if grad is not None:
            vs = np.array([g[0] for g in grad]); cs = np.array([g[1] for g in grad], float); vv = np.clip(c.v + n1 * .05 + n2 * .03, 0, 1); b = np.stack([np.interp(vv, vs, cs[:, k]) for k in range(3)], 1); dk = b * .42; lt = np.minimum(b * 1.35 + .03, 1)
        else: dk = np.broadcast_to(dark, b.shape); lt = np.broadcast_to(lite, b.shape)
        s = np.clip(fd * .9, -1, 1); b = np.where((s < 0)[:, None], b + (dk - b) * (-s * .75)[:, None], b + (lt - b) * (s * .55)[:, None]); b = b * (1 + .10 * w * fade * wv)[:, None] * (1 + .16 * n2)[:, None]
        h = fd * .0045 + w * .00035 * fade * wv + n2 * .0006; r = np.full(c.n, rough) - .06 * s; m = np.zeros(c.n)
        if stripes: q = ss(.35, .65, np.abs((c.uv[:, 0] / stripes[0]) % 1 - .5) * 2); b = mix(b, stripes[1], q * stripes[2])
        if motifs:                                       # 暗纹团花
            sz, mc, k = motifs; row = np.floor(c.uv[:, 1] / sz); q = motif(CLOUD, c.uv[:, 0] / sz + .5 * (row % 2), c.uv[:, 1] / sz); b = mix(b, mc, q * k); h = h + q * .0004; r -= q * .12
        cvx = np.clip(c.cv * 2.2, 0, 1); b = mix(b, lt[0] if lt.ndim > 1 and grad is None else lt, cvx * edge) if grad is None else b + (lt - b) * (cvx * edge)[:, None]
        if trim is not None:                              # trim: [(离末端米数 a, b)]，用 x['hem'](到布边距离)
            d = c.x['hem'] if 'hem' in c.x else (1 - c.v) * 1.0
            for k, (a, z) in enumerate(trim):
                t = band(d, a, z, .0025); tc = np.array(trimcol, float)
                if z - a > .02:
                    base2 = np.array(artcol if artcol is not None else col * .5); w2 = z - a; q = motif(art or KEY, c.x.get('along', c.uv[:, 0]) / (w2 * .92), (d - a) / w2); bb = mix(np.broadcast_to(base2, b.shape), tc, q * .92); b = b + (bb - b) * t[:, None]; h += t * (.0015 + q * .0008); r = r - t * q * .3; m = np.maximum(m, t * q * .55)
                else: b = mix(b, tc * (1 + .25 * n2)[:, None], t); h += t * .0022; r -= t * .28; m = np.maximum(m, t * .55)
        if tat > 0: q = ss(.15, .5, fbm(c.P, 24, 4, seed + 30) + tat - 1); b = mix(b, dk, q); h -= q * .002
        b = dirt(c, b, dirtk, seed=seed + 2, y0=dy[0], y1=dy[1]); return dict(col=b, rough=np.clip(r, .3, 1), metal=m, h=h)
    return reg(name, f)
def metal(name, col, dark=(.08, .075, .07), rough=.38, wear=(.85, .78, .62), art=None, arts=.05, artd=.0015, patina=None, scr=1., seed=11, emi=None, plate=None, dmg=.5, hammer=1.):
    """金属：锤纹 + 划痕 + 凹处包浆/铜锈 + 边缘亮磨；plate=(du,dv) 甲片阵列；emi: 凹槽发光色"""
    col = np.array(col, float)
    def f(c):
        n = fbm(c.P, 26., 4, seed); hm = worley(c.P, 70., seed + 1)[0]; big = fbm(c.P, 7., 3, seed + 2); b = np.broadcast_to(col, (c.n, 3)) * (1 + .22 * n + .15 * big)[:, None]; h = -hm * .0006 * hammer + n * .0004; g = np.zeros(c.n); r = np.full(c.n, rough) + .12 * n
        if plate:
            du, dv, ov = plate; row = c.uv[:, 1] / dv; ri = np.floor(row); x = c.uv[:, 0] / du + .5 * (ri % 2) * ov; fx = x - np.floor(x) - .5; fy = row - ri; id_ = np.sin(ri * 12.9 + np.floor(x) * 78.2) * 43758.5; id_ -= np.floor(id_); edge = np.maximum(np.abs(fx) * 2, np.sqrt(np.clip(fx * fx * 4 + np.clip(fy - .45, 0, 1) ** 2 * 3.3, 0, 9)) if ov else np.abs(fy - .5) * 2); gp = ss(.86, .97, edge); h += (1 - gp) * .0035 * (1 - .35 * fy) + ss(.7, .84, edge) * (1 - gp) * .0008; b = b * (.82 + .36 * id_)[:, None]; g = np.maximum(g, gp); hol = np.hypot(fx * du, (fy - .16) * dv); q = 1 - ss(.0022, .0036, hol); h -= q * .002; g = np.maximum(g, q)
        if art is not None: q = motif(art, c.uv[:, 0] / arts, c.uv[:, 1] / arts); h += q * artd; g = np.maximum(g, (1 - q) * .55); 
        sc = ss(.55, .9, noise(np.stack([c.P[:, 0] * 30 + c.P[:, 1] * 160, c.P[:, 1] * 30 - c.P[:, 0] * 160, c.P[:, 2] * 120], 1), 1., seed + 6)) * scr; cavt = np.clip(-c.cv * 2.5 + c.cav * .8 + big * .25, 0, 1); g = np.maximum(g, cavt * .9)
        b = mix(b, dark, g * .85); r = r + g * .35; m = 1 - g * .55
        if patina is not None: q = ss(.1, .5, big * .7 + n * .5 + g * .45 + .02); b = mix(b, np.array(patina) * (1 + .4 * n)[:, None], q * .75); m = m * (1 - q * .7); r += q * .3
        e = np.clip(ss(.10, .45, c.cv * 1.6 + n * .12) + sc * .5, 0, 1) * (1 - g); b = mix(b, wear, e * .7); r -= e * .12; h -= sc * .0003; o = dict(col=b, rough=np.clip(r, .18, 1), metal=np.clip(m, 0, 1), h=h)
        if emi is not None: q = g * ss(.2, .6, 1 - c.v if False else np.ones(c.n)); o['emi'] = np.array(emi) * (q * ss(.45, .8, g) * .9)[:, None]
        return o
    return reg(name, f)
def leather(name, col, seed=21, rough=.62, wear=None, stitch=None, wrap=None, dirtk=.4):
    col = np.array(col, float); wear = np.minimum(col * 2.1 + .05, 1) if wear is None else np.array(wear)
    def f(c):
        n = fbm(c.P, 14., 4, seed); w, w2, _ = worley(c.P, 190., seed); cr = fbm(c.P, (60, 22, 60), 3, seed + 3, ridge=True); b = np.broadcast_to(col, (c.n, 3)) * (1 + .4 * n)[:, None]; h = (w2 - w) * .0004 - ss(.35, .8, cr) * .0009; b = b * (1 - .35 * ss(.4, .85, cr))[:, None]
        if wrap: x = c.uv[:, 1] / wrap + c.u * 1.0; q = np.abs(x - np.floor(x) - .5) * 2; gp = ss(.72, 1., q); h += np.sqrt(np.clip(1 - q * q, 0, 1)) * .0035; b = b * (1 - .65 * gp)[:, None] * (1 + .18 * np.sin(np.floor(x) * 7.1))[:, None]
        if stitch: d = np.minimum(c.v, 1 - c.v) * stitch[0]; q = band(d, .006, .009, .001) * (np.sin(c.uv[:, 0] * 520) > -.2); b = mix(b, stitch[1], q); h += q * .001
        e = np.clip(ss(.12, .5, c.cv * 1.7 + n * .15), 0, 1); b = mix(b, wear, e * .55); b = mix(b, col * .25, np.clip(-c.cv * 2 + c.cav * .6, 0, 1) * .6); b = dirt(c, b, dirtk, seed=seed); return dict(col=b, rough=np.clip(rough + .15 * n + .1 * ss(.4, .8, cr) - e * .1, .25, 1), h=h)
    return reg(name, f)
def hair(name, col=(.055, .05, .055), tip=(.12, .09, .08), seed=31, ax=None, freq=90, sheen=(.17, .155, .175)):
    """ax=(中心xz) 时按方位角生成发束，否则用 uv.x"""
    def f(c):
        if ax is not None:
            d = c.P - np.array(ax); a = np.arctan2(d[:, 0], d[:, 2]) * .11; l = d[:, 1]
            q = np.stack([a, l * .08, l * 0], 1)
        else: q = np.stack([c.uv[:, 0], c.uv[:, 1] * .045, c.uv[:, 0] * 0 + c.chart0 if hasattr(c, 'chart0') else c.uv[:, 0] * 0], 1)
        n = fbm(q, freq, 3, seed); n2 = fbm(q, freq * 4, 2, seed + 1); s = n * .65 + n2 * .35; b = mix(np.broadcast_to(np.array(col), (c.n, 3)), tip, np.clip(c.v if ax is None else 0 * c.v, 0, 1) ** 2 * .8); b = mix(b, sheen, ss(.05, .7, s) * .75); b = b * (1 - .6 * ss(.1, .8, -s))[:, None]; return dict(col=b, rough=np.clip((.58 - .12 * s), .38, 1), h=s * .0022)
    return reg(name, f)
def flat(name, col, rough=.7, metal=0., seed=41, var=.2, emi=None):
    def f(c): n = fbm(c.P, 40., 3, seed); b = np.broadcast_to(np.array(col, float), (c.n, 3)) * (1 + var * n)[:, None]; o = dict(col=b, rough=np.full(c.n, rough), metal=np.full(c.n, metal), h=n * .0004); o.update(dict(emi=np.broadcast_to(np.array(emi, float), (c.n, 3))) if emi is not None else {}); return o
    return reg(name, f)
def face(name, center, scale=1., tone=(.74, .55, .43), brow=(.07, .055, .05), iris=(.16, .10, .06), lip=(.58, .30, .26), eyeglow=None, sallow=0., paint=None, old=0., seed=51, stubble=.25, browang=.18, lid=0., browk=1., liner=1., smile=0., cavk=1.):
    """皮肤+五官彩绘(颅心局部坐标)，也用于手(离头远处自动只剩皮肤)"""
    ce = np.array(center, float); tone = np.array(tone, float)
    def f(c):
        q = (c.P - ce) / scale; ax = np.abs(q[:, 0]); y = q[:, 1]; z = q[:, 2]; hd = (np.linalg.norm(q, axis=1) < .2); n = fbm(c.P, 45., 4, seed); n2 = fbm(c.P, 14., 3, seed + 1); w = worley(c.P, 520., seed)[0]
        b = np.broadcast_to(tone, (c.n, 3)) * (1 + .10 * n + .06 * n2)[:, None]; red = np.exp(-((ax - .042) ** 2 / .0005 + (y + .035) ** 2 / .0005)) * .5 + np.exp(-(ax ** 2 / .0001 + (y + .036) ** 2 / .0002)) * .5 + ss(.07, .08, ax) * .5; b = mix(b, tone * np.array([1.0, .62, .55]), np.clip(red * hd, 0, 1) * .55)
        b = mix(b, tone * np.array([.42, .30, .30]), np.clip(-c.cv * 1.2 + np.clip(c.cav, 0, 1) * .9, 0, 1) * .75 * cavk); b = mix(b, np.minimum(tone * 1.22, 1), np.clip(c.cv, 0, 1) * .5); r = .56 + .08 * n; h = (w - .4) * .00018 + n * .00015
        if old: cr = fbm(c.P, (90, 40, 90), 3, seed + 2, ridge=True); q2 = ss(.3, .8, cr) * old; b = b * (1 - .4 * q2)[:, None]; h -= q2 * .0012
        fr = hd & (z > .03)
        bl = ss(.0072 * browk, .0035 * browk, np.abs(y - .0185 - (.055 - np.abs(ax - .055)) * browang * .9 + .004)) * ss(.008, .014, ax) * (1 - ss(.050, .060, ax)) * fr; b = mix(b, brow, bl * (.75 + .25 * noise(c.P, 900., seed)))
        e = np.hypot((ax - .0315), (y + .003)); rr = np.linalg.norm(np.stack([ax - .0315, y + .003, z - .0725], 1), axis=1); eye = fr & (rr < .0155) & (y < .0022 - lid + .16 * (ax - .031)) & (y > -.0090 + lid * .8 + .12 * (ax - .031)) & (np.abs(ax - .0315) < .0135)
        b = np.where(eye[:, None], np.array([.80, .77, .72]), b); ir = eye * (1 - ss(.0058, .0066, e)); b = mix(b, iris, ir); b = mix(b, (.02, .015, .015), eye * (1 - ss(.0024, .0032, e))); r = np.where(eye, .15, r); h = np.where(eye, 0, h)
        ln = fr * ss(.0026 * liner, .0008, np.abs(y - .0030 + lid + .12 * np.abs(ax - .031) - .16 * (ax - .031))) * (np.abs(ax - .0315) < .0165); b = mix(b, (.05, .035, .03), ln * .9)
        lp = fr * np.exp(-(np.maximum(ax - .012, 0) ** 2 / .00008 + (y + .0725) ** 2 / .00005)) * (z > .07); b = mix(b, lip, np.clip(lp * 1.1, 0, 1) * .8); mt = fr * ss(.0016, .0005, np.abs(y + .0715 + ax * .05 - smile * (ax / .02) ** 2)) * (ax < .022) * (z > .07); b = mix(b, np.array(lip) * .25, mt * .85)
        if stubble: s = hd * ss(-.05, -.075, y) * (1 - ss(.055, .065, ax)) * (1 - np.clip(lp, 0, 1)) * (z > -.01); b = mix(b, tone * np.array([.62, .60, .62]), s * stubble)
        if sallow: b = mix(b, (.45, .48, .36), sallow)
        if paint: b = paint(c, q, b)
        o = dict(col=b, rough=np.clip(r, .12, 1) if np.ndim(r) else np.full(c.n, r), h=h)
        if eyeglow is not None: g = (np.exp(-(e / .008) ** 2) * fr * (rr < .02)); o['emi'] = np.array(eyeglow, float) * g[:, None]; o['col'] = mix(b, eyeglow, np.clip(g, 0, 1))
        return o
    return reg(name, f)
