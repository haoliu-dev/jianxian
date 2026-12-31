"""区域场景件公共库(在 env_kit/env_b 之上)：建筑构件、共享 UV 复制、真字、纸窗、肉质/冰雪/玉/金瓦等材质。"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_b import *
import env_b as _EB, time
# ---------- 明亮基调：把旧材质重映射到干净的目标色(保留 keep 比例的明暗细节)，加大笔触色块 ----------
TONES = {}; BRIGHT = [False]
def _tone(nm):
    if not BRIGHT[0] or nm.startswith('lf_') or '#' in nm: return
    t = TONES.get(nm, 'lift')
    if t is None: return
    f0 = MATS[nm]
    def f(c):
        o = dict(f0(c)); col = np.broadcast_to(o['col'], (c.n, 3)).astype(float); W3 = np.array([.3, .59, .11]); P = c.P; b = .6 * fbm(P, .9, 2, 77) + .4 * fbm(P, 2.6, 2, 78); b = (np.round(b * 7) / 7 * .6 + b * .4)
        if t == 'lift': l = col @ W3; o['col'] = np.clip((l[:, None] + (col - l[:, None]) * 1.25), 0, 1) ** .74 * (1 + .10 * b)[:, None]
        else:
            tg = np.array(t[0], float); keep = t[1] if len(t) > 1 else .4; l = col @ W3; lm = np.median(l) + 1e-4; mc = np.median(col, 0); L = np.clip(l / lm, .3, 1.9); D = col / (l[:, None] + 1e-4) - mc / lm; warm = np.array([1.04, 1., .93]) if True else 1
            o['col'] = np.clip(tg * (1 + keep * (L - 1))[:, None] + D * keep * .8 * (tg @ W3) + tg * (.13 * b)[:, None] * np.where(b > 0, 1, .8)[:, None] * warm, 0, 1)
            if len(t) > 2 and 'emi' in o: o['emi'] = o['emi'] * t[2]
        o['h'] = np.broadcast_to(o.get('h', 0.), c.n) * .7; o['rough'] = np.clip(np.broadcast_to(o.get('rough', .8), c.n) + .05, 0, 1); return o
    f.id = f0.id; f.__name__ = nm; MATS[nm] = f
def bright(d):
    TONES.update(d); BRIGHT[0] = True
    for k in list(MATS): _tone(k)
TOWN = dict(tio=((.30, .43, .47), .45), ti=((.30, .43, .47), .45), plw=((.90, .84, .72), .28), plg=((.80, .71, .57), .32), pl=((.88, .82, .70), .3), pl2=((.80, .72, .58), .3), wd1=((.60, .42, .26), .45), wd2=((.64, .49, .32), .45), wr=((.64, .20, .12), .42), wb=((.19, .28, .30), .4), stb=((.70, .67, .60), .4), stbd=((.60, .58, .53), .4), st1=((.66, .64, .58), .4), st2=((.70, .66, .58), .4), st3=((.40, .49, .50), .4), thk=((.76, .61, .34), .5), thatch=((.76, .61, .34), .5), wick=((.72, .54, .30), .6), bam=((.70, .66, .30), .5), redc=((.78, .14, .09), .4), ccloth=((.78, .15, .09), .4), indigo=((.17, .33, .50), .4), linen=((.88, .80, .64), .35), citybrick=((.64, .60, .53), .45), hull=((.46, .30, .19), .5), bk3=((.50, .36, .25), .5), bk3e=None, sack=((.72, .57, .36), .5), stashw=((.52, .29, .16), .45), rope=((.70, .55, .34), .5), lan0d=((.80, .22, .12), .4), gatedoor=None, win_lit=((.90, .78, .56), .7, .30), win_lit2=((.90, .78, .56), .7, .30), door_lit=((.86, .72, .50), .7, .30), win_dark=((.74, .66, .50), .7), lamp_lit=((.92, .30, .14), .5, .75), lamp_word=((.92, .30, .14), .5, .75), clay=((.68, .37, .22), .5), tali=((.90, .72, .32), .6))
_mid = [1000]
def _reg(name, f):
    if name in MATS: MATS[f'{name}#{MATS[name].id}'] = MATS[name]     # 旧网格仍引用旧 id
    f.__name__ = name; MATS[name] = f; _mid[0] += 1; f.id = _mid[0]; _tone(name); return f.id     # 同名重注册也给新 id
MT.reg = _reg
def stepped(xs, tops, unit_=.23, seed=1, jag=.06):
    """把平滑残墙轮廓变成砖石阶梯状：返回加密后的 xs,tops(含重复 x 的竖直断口)"""
    r = np.random.RandomState(seed); L = xs[-1] - xs[0]; n = max(4, int(L / .38)); e = np.sort(np.concatenate([[0, 1], (np.arange(1, n) + r.uniform(-.3, .3, n - 1)) / n])) * L + xs[0]; X, T_ = [], []
    for a, b in zip(e[:-1], e[1:]): h = np.interp((a + b) / 2, xs, tops); h = max(.12, np.round(h / unit_) * unit_ + r.uniform(-jag, jag) * .5); X += [a, b]; T_ += [h, h + r.uniform(-jag, jag) * .6]
    return np.array(X), np.array(T_)
E_ = {}
def env(f): E_[f.__name__] = f; return f
def flat_(ms):
    for m in ms:
        if isinstance(m, (list, tuple)): yield from flat_(m)
        elif m is not None: yield m
def turn(ms, R=None, t=None, piv=(0, 0, 0)):
    """整组复制(共用贴图)：绕 piv 旋转 R 再平移 t"""
    piv = np.asarray(piv, float); t = np.zeros(3) if t is None else np.asarray(t, float); return [inst(m, R, piv - (piv if R is None else R @ piv) + t) for m in flat_(ms)]
def R180(ms, x0=0., z0=0.): return turn(ms, rot('y', 180), None, (x0, 0, z0))
def grp(ms, R=None, t=None):
    ms = list(flat_(ms))
    for m in ms: nosdf(m).tf(R, t) if R is not None or t is not None else None
    return ms
def bx(c, h, mat, R=None, dens=1., faces='xXyYzZ', idd=None, ax=None):
    """6 面素盒(12 三角)，可省面；ax 给定时按木料纹理写入木纹坐标"""
    h = np.asarray(h, float); ms = []
    for a in range(3):
        for s in (-1, 1):
            if 'xXyYzZ'[a * 2 + (s > 0)] not in faces: continue
            u, v = (a + 1) % 3, (a + 2) % 3; nu, nv = (max(2, min(9, int(np.ceil(h[k] / .7)) + 1)) for k in (u, v)); q = np.zeros((nv, nu, 3)); q[..., u] = np.linspace(-h[u], h[u], nu)[None]; q[..., v] = np.linspace(-h[v], h[v], nv)[:, None]; q[..., a] = s * h[a]; ms.append(grid(q, mat, dens, False, s < 0, 30))
    m = join(ms)
    if ax is not None: _B_ID[0] += 1; planks_attr(m, ax, _B_ID[0])
    return m.tf(R, c)
_B_ID = [500]
def quad(c, r, up, mat, dens=1., nu=2, nv=2):
    """单面片：中心 c，半宽向量 r，半高向量 up；法线 r×up；v 自上而下"""
    c, r, up = (np.asarray(a, float) for a in (c, r, up)); return grid(np.array([[c + r * x - up * y for x in np.linspace(-1, 1, nu)] for y in np.linspace(-1, 1, nv)]), mat, dens, False, True)
# ---------- 真字（10×10 格笔画，全部手工描定） ----------
CH_ = {
 '書': 'h2,1,8,1 h1,2.4,9,2.4 h2,3.8,8,3.8 h1,5.1,9,5.1 v5,0,5,6 v8,1,8,3.8 h2.4,6.4,7.6,6.4 v2.4,6.4,2.4,10 v7.6,6.4,7.6,10 h2.4,8.1,7.6,8.1 h2.4,9.8,7.6,9.8',
 '丹': 'p3,1,3,6,1.5,10 h3,1,8,1 p8,1,8,9.6,6.6,9 h.6,5.4,9.6,5.4 d4.8,2.4,5.8,4',
 '冶': 'd1,1.5,2.4,3 d.8,8.6,2.6,5.6 p6,.4,4.2,3.8,8.4,3.4 d7.4,2,9,4.6 h4.4,5.6,8.6,5.6 v4.4,5.6,4.4,9.8 v8.6,5.6,8.6,9.8 h4.4,9.4,8.6,9.4',
 '酒': 'd1,1,2.2,2.2 d.5,4,1.8,5 d.6,9.5,2.4,6.4 h3.2,1,9.6,1 v5.4,1,5.4,3.4 v7.4,1,7.4,3.4 h3.8,3.4,9.2,3.4 v3.8,3.4,3.8,9.8 v9.2,3.4,9.2,9.8 h3.8,7.4,9.2,7.4 h3.8,9.6,9.2,9.6 d5.4,3.4,4.8,5.8 d7.4,3.4,8.2,5.6',
 '栖': 'h.4,3,4.4,3 v2.4,.4,2.4,10 d2.2,3.4,.4,7 d2.6,3.6,4.2,5.4 h5,1.2,9.8,1.2 v6.6,1.2,6.6,4 v8.2,1.2,8.2,4 h5.2,3.8,9.6,3.8 v5.2,3.8,5.2,9.8 v9.6,3.8,9.6,9.8 h5.2,9.4,9.6,9.4 d6.6,4,6.2,6.6 p8.2,4,8.3,6.4,9.2,6.4',
 '霞': 'h2,.6,8,.6 h.8,1.9,9.2,1.9 v5,.6,5,4.4 v.8,1.9,.8,3 v9.2,1.9,9.2,3 h2.2,3,3.8,3 h6.2,3,7.8,3 h2.2,4,3.8,4 h6.2,4,7.8,4 v1.4,5,1.4,10 h1.4,5,4.4,5 v4.4,5,4.4,6.6 h1.4,6.6,4.4,6.6 h1.4,8.1,4.6,8.1 h1.4,9.4,4.4,9.2 h5.6,5,8.8,5 v8.8,5,8.8,6.8 h5.6,6.8,8.8,6.8 p5.4,8,8.6,8,5.4,10 d6,8.4,9.4,10',
 '司': 'h1.4,1,8.6,1 p8.6,1,8.6,9.6,7.2,9 h1.4,3.2,6.6,3.2 h2,5.2,6.2,5.2 v2,5.2,2,8.4 v6.2,5.2,6.2,8.4 h2,8.2,6.2,8.2',
 '命': 'd5,.2,.6,4 d5,.2,9.6,4 h3,3.6,7,3.6 h1.6,5.2,4.4,5.2 v1.6,5.2,1.6,8.8 v4.4,5.2,4.4,8.8 h1.6,8.4,4.4,8.4 h5.8,5.2,8.6,5.2 p8.6,5.2,8.6,8.4,7.6,8 v5.8,5.2,5.8,10',
 '天': 'h1.8,1.6,8.2,1.6 h.8,4.6,9.2,4.6 p5,1.6,4.8,5,1,9.8 d5.2,4.8,9.4,9.8',
 '門': 'v1,.6,1,10 h1,.6,4.2,.6 v4.2,.6,4.2,4.4 h1,2.4,4.2,2.4 h1,4.2,4.2,4.2 v9,.6,9,9.8 h5.8,.6,9,.6 v5.8,.6,5.8,4.4 h5.8,2.4,9,2.4 h5.8,4.2,9,4.2',
 '祠': 'd2.2,.4,2.8,1.6 h.4,2.6,4,2.6 d4,2.6,.4,6.4 v2.4,4.6,2.4,10 d2.8,5,4,6.4 h4.8,1,9.4,1 p9.4,1,9.4,9.6,8.2,9 h5,3.2,8.2,3.2 h5.2,5.2,8,5.2 v5.2,5.2,5.2,8.4 v8,5.2,8,8.4 h5.2,8.2,8,8.2',
 '奠': 'd3.4,.2,4.2,1.4 d6.8,.2,6,1.4 h1.6,1.8,8.4,1.8 v1.8,3,1.8,6.6 v8.2,3,8.2,6.6 h1.8,3,8.2,3 v4,1.8,3.4,4.8 v6,1.8,6.2,4.6 h1.8,5,8.2,5 h1.8,6.5,8.2,6.5 h.6,7.6,9.4,7.6 d5,7.6,1.4,10 d5,7.6,8.8,10',
 '福': 'd2.2,.4,2.8,1.6 h.4,2.6,4,2.6 d4,2.6,.4,6.4 v2.4,4.6,2.4,10 d2.8,5,4,6.4 h4.8,.8,9.6,.8 h5.6,2.2,8.8,2.2 v5.6,2.2,5.6,4.4 v8.8,2.2,8.8,4.4 h5.6,4.2,8.8,4.2 h5,5.6,9.4,5.6 v5,5.6,5,10 v9.4,5.6,9.4,10 v7.2,5.6,7.2,9.6 h5,7.6,9.4,7.6 h5,9.6,9.4,9.6',
 '令': 'd5,.2,.6,4.2 d5,.2,9.6,4.2 h3.6,3.6,6.4,3.6 h2,5.6,8,5.6 d8,5.6,5.4,8.4 d3.8,7.6,6.2,10',
 '平': 'h1.6,1.2,8.4,1.2 d3,2.6,3.8,4.6 d7,2.6,6.2,4.6 h.6,5.6,9.4,5.6 v5,1.2,5,10',
 '安': 'd4.6,.2,5.4,1.4 h1,2.2,9,2.2 v1,2.2,.8,3.8 d9,2.2,8.4,3.8 p4.6,3,2.8,7,7.8,10 h.6,5.4,9.4,5.4 d7.2,5.4,2,10',
 '死': 'h1,1.2,9,1.2 p3.8,1.2,3,4,.8,6.4 h2.8,3.8,4.6,3.8 p4.6,3.8,3.8,7,.8,10 d2,5.6,3,6.8 d8.8,3,6,5 p6,2.4,6,9.2,9.4,9.2,9.4,7.6',
 '名': 'd4.8,.2,1.4,4.4 h3.6,1.8,7.6,1.8 p7.6,1.8,5.2,5.6,.8,8 d3.4,3.4,4.8,4.6 h3.8,6.2,8.6,6.2 v3.8,6.2,3.8,10 v8.6,6.2,8.6,10 h3.8,9.6,8.6,9.6',
 '青': 'h1.5,1.2,8.5,1.2 h2.2,2.6,7.8,2.6 h.6,4,9.4,4 v5,0,5,4 v2.4,5.2,2.4,10 h2.4,5.2,7.6,5.2 p7.6,5.2,7.6,9.8,6.6,9.4 h2.4,6.7,7.6,6.7 h2.4,8.1,7.6,8.1',
 '冥': 'v1,.8,.8,2.6 h1,.9,9,.9 d9,.9,8.6,2.4 v3,2.4,3,6 v7,2.4,7,6 h3,2.5,7,2.5 h3,4.2,7,4.2 h3,5.9,7,5.9 d4.8,6.3,5.3,7.2 h.8,7.6,9.2,7.6 d3.8,8,1.6,10 d6.2,8,8.6,10',
 '出': 'v5,.4,5,9.4 v2,1.6,2,4.8 h2,4.8,8,4.8 v8,1.6,8,4.8 v1,5.8,1,9.4 h1,9.4,9,9.4 v9,5.8,9,9.4',
}
_CT = {}
def _segs(ch):
    if ch in _CT: return _CT[ch]
    S = []
    for t in CH_[ch].split():
        k = t[0]; a = [float(x) for x in t[1:].split(',')]; p = [(a[i], a[i + 1]) for i in range(0, len(a), 2)]
        for i in range(len(p) - 1): S.append((*p[i], *p[i + 1], {'h': .42, 'v': .58, 'd': .60, 'p': .52}[k], k))
    _CT[ch] = S; return S
def zi(ch, x, y, w=1.):
    """真字蒙版：x∈[0,1] 左→右，y∈[0,1] 上→下"""
    x, y = np.asarray(x) * 10.8 - .4, np.asarray(y) * 10.8 - .4; r = np.zeros(np.shape(x)); 
    for x0, y0, x1, y1, hw, k in _segs(ch):
        d = np.array([x1 - x0, y1 - y0]); L = d @ d + 1e-9; t = ((x - x0) * d[0] + (y - y0) * d[1]) / L; tc = np.clip(t, 0, 1); q = np.hypot(x - x0 - d[0] * tc, y - y0 - d[1] * tc); ww = hw * w * ((1.05 - .55 * tc) if k == 'd' else (.85 + .3 * np.abs(tc - .5) * 2)); r = np.maximum(r, ss(ww + .12, ww - .12, q))
    return r * ((x > -.4) & (x < 10.4) & (y > -.4) & (y < 10.4))
def words(s, u, v, vert=False, gap=.06, w=1.):
    """一行/一列字，u,v 为整块 [0,1]"""
    n = len(s); a = v if vert else u; i = np.clip(np.floor(a * n).astype(int), 0, n - 1); f = (a * n - i - gap) / (1 - 2 * gap); r = np.zeros(np.shape(u))
    for k, ch in enumerate(s): r = np.maximum(r, (i == k) * (zi(ch, u if vert else f, f if vert else v, w)))
    return r * (u > 0) * (u < 1) * (v > 0) * (v < 1)
def plaque(name, text, vert=False, base=(.05, .055, .058), ink=(.68, .50, .20), metal=.6, worn=.5, marg=.10):
    """匾：用于 quad()，u 左→右 v 上→下"""
    def f(c): u = (c.u - marg) / (1 - 2 * marg); v = (c.v - marg) / (1 - 2 * marg); n = fbm(c.P, 9, 4, 103); q = words(text, u, v, vert) * ss(-.5, .0, n + .5 - worn * .6); e = np.maximum(ss(.5 - marg * .30, .5 - marg * .24, np.abs(c.u - .5)), ss(.5 - marg * .5, .5 - marg * .4, np.abs(c.v - .5))); b = np.array(base) * (1 + .5 * n)[:, None]; b = mix(b, (.17, .13, .10), ss(.15, .5, n) * worn); b = mix(b, ink, np.maximum(q, e * .55)); return dict(col=b, rough=.72 - .3 * q, metal=np.maximum(q, e * .5) * metal, h=q * .006 + e * .006 + n * .002)
    return MT.reg(name, f)
def lattice(name, lit=.9, nx=6, ny=6, wood_=(.12, .075, .05), kind=0, torn=.0, col=(.62, .50, .34), emi=(1., .52, .20)):
    """纸窗/隔扇：木棂 + 透光纸。u,v 覆盖整片"""
    def f(c):
        u, v = c.u, c.v; e = np.minimum(np.minimum(u, 1 - u) * nx, np.minimum(v, 1 - v) * ny); x, y = u * nx, v * ny
        if kind == 0: d = np.minimum(np.abs(x - np.round(x)), np.abs(y - np.round(y)))
        elif kind == 1: r = np.floor(y); d = np.minimum(np.abs(y - np.round(y)), np.abs(x + .5 * (r % 2) - np.round(x + .5 * (r % 2))))
        else: d = np.minimum(np.abs((x + y) / 1.414 - np.round((x + y) / 1.414)), np.abs((x - y) / 1.414 - np.round((x - y) / 1.414)))
        n = fbm(c.P, 5, 4, 321); n2 = fbm(c.P, 40, 3, 322); b_ = ss(.10, .06, d) + (e < .22); b_ = np.clip(b_, 0, 1); hole = ss(.12, .2, n + torn - .5) * (1 - b_) * (torn > 0); p = np.array(col) * (1 + .25 * n + .1 * n2)[:, None]; p = mix(p, (.02, .017, .015), hole); W = np.array(wood_) * (1 + .4 * n2 + .3 * n)[:, None]; gl = lit * (1 - .55 * np.clip(np.hypot(u - .5, (v - .62) * .8) * 1.5, 0, 1)) * (.85 + .5 * n) * (1 - hole); return dict(col=mix(p, W, b_), rough=np.full(c.n, .85), h=b_ * .012, emi=np.array(emi) * np.clip(gl * (1 - b_), 0, 1)[:, None])
    return MT.reg(name, f)
def lit_paper(name, col=(.85, .55, .30), emi=(1., .5, .16), k=1.1, ink=None, inkc=(.25, .03, .02)):
    return paper(name, col, ink, inkc, emi=lambda c_, b: b * np.array(emi) * (k * (1 - .45 * np.abs(c_.v * 2 - 1) ** 2))[:, None] * (.75 + .25 * np.cos(c_.v * np.pi * 16))[:, None])
def lampion(c, s, mat, cap=None, nu=10, nv=7, tas=True, asp=1.):
    """低模灯笼(约 130 三角)"""
    cap = cap or WB; t = np.linspace(-1, 1, nv); m = [lathe([(s * .20 * np.sqrt(max(.16, 1 - a * a * .84)), s * .25 * a * asp) for a in t], nu, mat, 1.6, 80).tf(None, c), lathe([(s * .09, s * .24 * asp), (s * .09, s * .30 * asp), (0, s * .30 * asp)], 6, cap, .6).tf(None, c), lathe([(0, -s * .29 * asp), (s * .08, -s * .29 * asp), (s * .08, -s * .24 * asp)], 6, cap, .6).tf(None, c)]
    if tas: m.append(tube([V(*c) + V(0, -s * .29 * asp, 0), V(*c) + V(0, -s * (.29 * asp + .26), .01)], [s * .018, s * .035], 4, CR, .7))
    return m
def discs(w, d, y0, rise, z0, side, up, mat, step=.45, x0=0.):
    """檐口瓦当(每枚 24 三角)"""
    m = []; mst = None; n = max(2, int(w / step))
    for x in (np.arange(n) + .5) / n * 2 - 1:
        p = np.array((x0 + x * w / 2 * 1.03, y0 - rise + up * abs(x) ** 4 - .02, z0 + side * (d + .01)))
        if mst is None: mst = lathe([(.062, -.08), (.062, .0), (0, .02)], 6, mat, 1.2).tf(rot('x', 90 * side)).tf(None, p); m.append(mst); p0 = p
        else: m.append(inst(mst, None, p - p0))
    return m
def gable(w, d, y0, rise, x0=0., z0=0., up=.25, mat=None, matin=None, th=.08, dens=.7, nu=13, nv=6, step=.45, orn=True, rh=.18, rmat=None, curve=.35, disc=True, rup=None):
    """双坡瓦顶：两坡共用贴图"""
    mat = mat or TIO; sg = lambda q: q + V(0, 1, 0) * (.09 * fbm(q * V(1, 0, 1), .7, 3, int(w * 37)) * 1.)[:, None]; A = [roof(w, d, y0, rise, mat, matin or WD, x0, z0, 1, nu, nv, up, curve, th, dens, sag=sg)] + (discs(w, d, y0, rise, z0, 1, up, mat, step, x0) if disc else []); A = list(flat_(A)); return A + R180(A, x0, z0) + ridge(w - .15, y0 - .06, z0, rmat or S3, rh, x0, orn, up=(up if rup is None else rup) * .95)
def hipskirt(w, d, y, out, drop, mat=None, matin=None, up=.2, th=.07, dens=.7, x0=0., z0=0., n=9, step=.45, ridges=True):
    """四面腰檐/庑殿下檐：围绕 w×d(半长) 矩形向外 out 下坡 drop"""
    mat = mat or TIO; ms = []
    def side(hw, hd, first):
        t = np.linspace(0, 1, 4); x = np.linspace(-1, 1, n); Q = np.array([[(a * (hw + out * s), y - drop * (s * 1.25 - .25 * s * s) + up * abs(a) ** 5 * s, hd + out * s) for a in x] for s in t]); g = shell(Q, th, mat, matin or WD, False, dens, .25, True, 50, edges='v'); k = []
        mst = None; nn = max(2, int((hw + out) * 2 / step))
        for a in (np.arange(nn) + .5) / nn * 2 - 1:
            p = np.array((a * (hw + out), y - drop + up * abs(a) ** 5 - .02, hd + out + .01))
            if mst is None: mst = lathe([(.062, -.08), (.062, 0), (0, .02)], 6, mat, 1.2).tf(rot('x', 90)).tf(None, p); p0 = p; k.append(mst)
            else: k.append(inst(mst, None, p - p0))
        return list(flat_([g, k]))
    A = side(w, d, 1); B = side(d, w, 0); C_ = [m.tf(rot('y', 90)) for m in B]; ms = A + R180(A) + C_ + R180(C_)
    if ridges:
        e = V(w, y + .03, d); f = V(w + out, y - drop + up + .05, d + out); r0 = tube([e, lerp(e, f, .5) - V(0, .05 * out, 0), f, f + V(.10, .10, .10)], [.075, .07, .06, .03], 5, S3, .7, sub=2); ms.append(r0); R2 = np.diag([-1., 1, 1]); 
        for S_ in ((-1, 1, 1), (1, 1, -1), (-1, 1, -1)): k = r0.copy().tf(None, None, np.array(S_, float)); k.share = r0; ms.append(k)
    return [m.tf(None, (x0, 0, z0)) for m in ms]
def joints(bw=.62, bh=.28, w=.012, top=.8):
    """石作缝：侧面错缝条石，顶面铺石"""
    def f(c):
        up = np.abs(c.N[:, 1]) > .6; a = np.where(np.abs(c.N[:, 0]) > np.abs(c.N[:, 2]), c.P[:, 2], c.P[:, 0]); y = np.where(up, c.P[:, 2], c.P[:, 1]); W_ = np.where(up, top, bw); H_ = np.where(up, top * .62, bh); n = .02 * fbm(c.P, 4, 3, 77); r = np.floor((y + n) / H_); q = np.sin(r * 12.9) * .5 + .5; x = (a + n) / W_ + .5 * (r % 2) + .3 * q; d = np.minimum((.5 - np.abs(x - np.floor(x) - .5)) * W_, (.5 - np.abs((y + n) / H_ - r - .5)) * H_); return ss(w, w * .35, d)
    return f
SB = stone('stb', (.315, .315, .30), moss=.16, seed=131, carve=joints(), lichen=.25, crack=.6); SBD = stone('stbd', (.235, .24, .235), moss=.10, seed=133, carve=joints(.9, .42, .014), lichen=.2)
def ledge(w, d, y0, y1, mat, x0=0., z0=0., jit=.014, seed=1, dens=.8, top=True, chip=.03):
    """低模条石台(半长 w,d)：侧壁+倒棱+台面，边角带崩口"""
    rs = np.random.RandomState(seed); nx = max(3, int(w * 2 / .55)); nz = max(3, int(d * 2 / .55)); per = [(lerp(-w, w, i / nx), d) for i in range(nx)] + [(w, lerp(d, -d, i / nz)) for i in range(nz)] + [(lerp(w, -w, i / nx), -d) for i in range(nx)] + [(-w, lerp(-d, d, i / nz)) for i in range(nz)]; per = np.array(per); n = len(per); k = rs.rand(n) ** 5 * chip * 3 + rs.rand(n) * jit; cen = unit(per) ; sg = np.stack([np.where(np.abs(per[:, 0]) > w - 1e-6, np.sign(per[:, 0]), 0), np.where(np.abs(per[:, 1]) > d - 1e-6, np.sign(per[:, 1]), 0)], 1); b = .035
    def ring(o, y): p = per - sg * np.asarray(o)[..., None]; return np.stack([p[:, 0] + x0, np.broadcast_to(y, n), p[:, 1] + z0], 1)
    Q = np.array([ring(k * 0, y0), ring(k * .4, y1 - b), ring(b + k, y1 - k * .6)]); Q = np.concatenate([Q, Q[:, :1]], 1); cs = [0, nx, nx + nz, 2 * nx + nz, n]; m = [grid(Q[:, a:b_ + 1], mat, dens, False, False, 34) for a, b_ in zip(cs[:-1], cs[1:])]
    if top: X = np.linspace(-1, 1, max(2, nx // 2)); Z = np.linspace(-1, 1, max(2, nz // 2)); m.append(grid(np.array([[(x0 + x * (w - b * .8), y1 - .004 + .012 * np.sin(x * 9 + z * 7), z0 + z * (d - b * .8)) for x in X] for z in Z]), mat, dens * .8, False, True))
    return m
def plinth(w, d, h, mat=None, res=0, tris=0, seed=1, jag=0, steps=None, x0=0., z0=0., dens=.75, lay=0, low=-.08):
    """条石台基，steps=(x,宽半,级数) 正面台阶"""
    mat = SB if mat is None or mat == S2 else mat; m = ledge(w, d, low, h, mat, x0, z0, seed=seed, dens=dens)
    if steps:
        sx, sw, n = steps
        for i in range(n): m += ledge(sw, .17, low, h * (n - i) / (n + 1), mat, sx, z0 + d + .14 + .30 * i, seed=seed + 5 + i, dens=dens)
    return m
def rtiles(name, col=(.15, .165, .18), seed=161, moss=.28, tw=.17, th=.15, gold=None, snow=0., loss=.03):
    """旧瓦：大块色差、换补的新瓦、缺瓦、苔、积雪；gold=残金瓦"""
    def f(c):
        x = c.uv[:, 0] / tw; y = c.uv[:, 1] / th; ix, iy = np.floor(x), np.floor(y); fx = x - ix; fy = y - iy; H = lambda k: (np.sin(ix * 12.9898 + iy * 78.233 + k) * 43758.5453) % 1; rid = H(1); r2 = H(5); hx = (np.sin(ix * 7.7) * 4375.5) % 1; cyl = np.where(fx < .42, np.sqrt(np.clip(1 - ((fx - .21) / .21) ** 2, 0, 1)), -.35 * np.sqrt(np.clip(1 - ((fx - .71) / .29) ** 2, 0, 1))); lip = ss(.84, .97, fy); n = fbm(c.P, 1.3, 5, seed); n2 = fbm(c.P, 38., 3, seed + 1); n3 = fbm(c.P, 6., 3, seed + 2); gone = (r2 < loss * (1 + 3 * ss(.1, .5, n))) * 1.
        base = np.broadcast_to(np.array(col, float), (c.n, 3)); 
        if gold is not None: base = mix(np.broadcast_to(np.array(gold, float), (c.n, 3)), (.07, .06, .055), ss(-.05, .35, n + n3 * .5 + .25 * (rid - .5)))
        b = base * (.62 + .55 * rid ** 1.5 + .45 * n + .22 * n2 + .15 * (hx - .5))[:, None]; b = mix(b, b * np.array([1.25, 1.05, .85]), ss(.55, .9, H(9)) * .7); b = b * (.55 + .5 * np.clip(cyl + .35, 0, 1))[:, None] * (1 - .6 * ss(.14, 0, fy))[:, None]; b = mix(b, (.045, .04, .036), gone * .85); h = cyl * .030 + fy * .012 - lip * .008 - gone * .02 + .004 * rid
        mo = ss(.10, .34, n * .8 + n3 * .35 + moss - .30 - .22 * np.clip(cyl, 0, 1)) * (moss > 0); b = mix(b, np.array([.135, .165, .085]) * (1 + .6 * n2)[:, None], mo * .85); r = .74 + .1 * n2 + mo * .15; me = np.zeros(c.n)
        if gold is not None: g = 1 - ss(-.05, .35, n + n3 * .5); me = g * .75 * (1 - gone); r = r - g * .34
        if snow: s_ = ss(.0, .22, n * .5 + n3 * .4 + snow - .4 - .25 * np.clip(cyl, 0, 1)); b = mix(b, np.array([.66, .71, .78]) * (1 + .08 * n2)[:, None], s_ * .95); h = lerp(h, .02 + .01 * n3, s_ * .8); r = lerp(r, .8, s_); me = me * (1 - s_)
        return dict(col=np.clip(b, 0, 1), rough=np.clip(r, .25, 1), h=h, metal=me)
    return MT.reg(name, f)
TIO = rtiles('tio')
def thatchm(name, col=(.30, .255, .17), seed=191, moss=.25):
    def f(c):
        s = np.stack([c.uv[:, 0] * 130, c.uv[:, 1] * 5, c.uv[:, 0] * 0], 1); n = fbm(s, 1., 3, seed); n2 = fbm(s * np.array([.3, 1, 1]), 1., 3, seed + 1); big = fbm(c.P, 1.8, 4, seed + 2); w = .10 * n2 + .05 * n; st = c.uv[:, 1] / .42 + w; fy = st - np.floor(st); b = np.array(col) * (1 + .55 * n + .4 * n2 + .3 * big)[:, None] * (.50 + .62 * fy)[:, None]; b = mix(b, (.10, .085, .062), ss(.0, .5, big + n2 * .3) * .55); b = mix(b, np.array([.12, .145, .075]) * (1 + .5 * n)[:, None], ss(.05, .3, big * .8 + n2 * .2 + moss - .35) * .75); return dict(col=b, rough=np.full(c.n, .95), h=n * .006 + n2 * .010 + fy * .03)
    return MT.reg(name, f)
def rubble(rs, n, lo, hi, s, mat, tris, seed, y=.03, flat=.6, res=.035, dens=.8):
    """碎石堆 SDF：n 块散布在 lo..hi(x,z)"""
    fs = [];
    for i in range(n): r = rs.uniform(*s); fs.append(rockf((rs.uniform(lo[0], hi[0]), y + r * .15, rs.uniform(lo[1], hi[1])), (r, r * flat, r * rs.uniform(.7, 1.1)), seed + i, 9))
    return sc(lambda P: np.minimum.reduce([q(P) for q in fs]), (lo[0] - s[1] - .1, -.08, lo[1] - s[1] - .1), (hi[0] + s[1] + .1, y + s[1] * 1.5, hi[1] + s[1] + .1), res, tris, mat, dens)
def basket(c, r, h, mat, nu=10, fill=None, dens=1.): m = [lathe([(0, 0), (r * .75, 0), (r, h), (r * .93, h), (r * .72, h * .25 if fill is None else h * .8), (0, h * .25 if fill is None else h * .8)], nu, mat, dens).tf(None, c)]; return m + ([lathe([(r * .95, h * .82), (r * .6, h * 1.05), (0, h * 1.16)], nu, fill, dens).tf(None, c)] if fill else [])
def out(name, parts, size=512, radius=.5, q=80, aodist=.5, ao=.6, light=None, col=None, use='', tall=False, sway=0., ground=None, **meta):
    """导出；light=[x,y,z,'#rrggbb',强度,半径] 建议点光；col 建议碰撞(半径或 [半宽x,半宽z])"""
    t0 = time.time(); m = finalize(join(list(flat_(parts)))); a = Atlas(name, size, q=q, ao=ao * (.62 if BRIGHT[0] else 1)); a.half = ('orm', 'emi'); a.parts = [m]; bb = [[round(float(x), 2) for x in m.P.min(0)], [round(float(x), 2) for x in m.P.max(0)]]; R = float(np.abs(np.array(bb))[:, [0, 2]].max()); a.bake(aodist=aodist, ground=False if ground is False else ground or max(3., R * 1.3)); mm = dict(bbox=bb, use=use); mm.update(meta)
    if light: mm['light'] = light if isinstance(light[0], (list, tuple)) else [light]
    if col is not None: mm['box'] = col
    if tall: mm['tall'] = True
    if sway: mm['sway'] = sway
    export(name, [(a, {name: m})], height=m.P[:, 1].max(), radius=radius, sub='env/', meta=mm); print(f'  {name} bbox {bb} {time.time() - t0:.0f}s', flush=True)
def run(E):
    import traceback; ids = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; bad = []
    for k, f in E.items():
        if not ids or k in ids or k.split('_', 1)[1] in ids:
            try: f()
            except Exception: traceback.print_exc(); bad.append(k)
            for b in (bpy.data.meshes, bpy.data.images, bpy.data.materials):
                for x in list(b): b.remove(x) if x.users == 0 else None
            del SDFS[1:]
    if bad: print('[FAILED]', bad); sys.exit(1)
import bpy; from fx.build import SDFS
# ---------- 建筑立面 ----------
PLW = plaster('plw', (.44, .40, .325), peel=.20, seed=189, soot=.12); PLG = plaster('plg', (.30, .27, .225), peel=.36, seed=190, soot=.35)
WIN = lattice('win_lit', .95, 6, 5); WIN0 = lattice('win_dark', 0., 6, 5, torn=.18, col=(.36, .32, .25)); WIN2 = lattice('win_lit2', .85, 7, 6, kind=2); DOOR = lattice('door_lit', .55, 4, 9, kind=1)
def facade(xs, kinds, z, y0, y1, pl, post=None, post_r=.075, beam_=None, sill=.95, extra=True):
    """正立面(+Z)：xs 柱位，kinds 每间：wall/win/win0/win2/door/lat/open/plank"""
    post = post or WR; beam_ = beam_ or WR; m = [bx((x, (y0 + y1) / 2, z), (post_r, (y1 - y0) / 2, post_r), post, ax=1, faces='xXzZ', dens=.8) for x in xs]
    m += [beam(((xs[0] + xs[-1]) / 2, y1 - .07, z + .02), ((xs[-1] - xs[0]) / 2 + .16, .09, post_r + .015), beam_, dens=.7)]
    for a, b, k in zip(xs[:-1], xs[1:], kinds):
        c = (a + b) / 2; w = (b - a) / 2 - post_r; h = (y1 - y0) / 2 - .06; yc = y0 + h
        if k == 'wall': m.append(quad((c, yc, z), (w, 0, 0), (0, h, 0), pl, .9, 3, 3))
        elif k == 'plank': m += [bx((a + post_r + (i + .5) * 2 * w / 5, yc, z), (w / 5 - .008, h, .025), WD, ax=1, faces='xXZ') for i in range(5)]
        elif k.startswith('win'):
            wy1 = y1 - .32; t = {'win': WIN, 'win0': WIN0, 'win2': WIN2}[k]; m += [quad((c, (y0 + sill) / 2, z), (w, 0, 0), (0, (sill - y0) / 2, 0), pl, .9, 3, 2), quad((c, (sill + wy1) / 2, z + .02), (w - .05, 0, 0), (0, (wy1 - sill) / 2, 0), t, 1.3), beam((c, sill, z + .05), (w + .02, .045, .075), beam_, dens=.8), beam((c, wy1, z + .04), (w + .02, .045, .05), beam_, dens=.8)] + [bx((c + s * (w - .04), (sill + wy1) / 2, z + .04), (.035, (wy1 - sill) / 2, .035), beam_, ax=1, faces='xXZ') for s in (-1, 1)] + [quad((c, wy1 + .13, z), (w, 0, 0), (0, .10, 0), pl, .8)]
        elif k in ('door', 'lat'):
            n = max(2, int(round(w * 2 / .62))); dy = y1 - .30; q = w / n
            for i in range(n): p = V(a + post_r + (2 * i + 1) * q, 0, z); m += [quad(p + V(0, y0 + .30 + (dy - y0 - .30) / 2, .0), (q - .015, 0, 0), (0, (dy - y0 - .30) / 2, 0), DOOR, 1.2), bx(p + V(0, y0 + .16, .0), (q - .015, .14, .02), beam_, ax=0, faces='YZ')] + [bx(p + V(s * (q - .03), (y0 + dy) / 2, .015), (.028, (dy - y0) / 2, .028), beam_, ax=1, faces='xXZ') for s in (-1, 1)]
            m += [beam((c, dy + .02, z + .03), (w + .02, .05, .055), beam_, dens=.8), quad((c, dy + .14, z), (w, 0, 0), (0, .08, 0), pl, .8)]
    return m
def endwall(D, y0, y1, x, side, pl, peak=None, zc=0., cols=True, post=None, win=None):
    """山墙(法线 side*X)；peak=(脊高) 则带三角山尖"""
    post = post or WR; R = rot('y', 90 * side); m = [quad((side * x, (y0 + y1) / 2, zc), R @ V(D, 0, 0), (0, (y1 - y0) / 2, 0), pl, .8, 5, 3)]
    if peak: Q = np.array([[(side * x, lerp(y1, peak, t), zc + a * D * 1.12 * (1 - t * .97)) for a in np.linspace(-1, 1, 5)] for t in (0, .5, 1)]); m.append(grid(Q, pl, .8, False, side < 0))
    if cols: m += [bx((side * (x + .02), (y0 + y1) / 2, zc), (.05, (y1 - y0) / 2, .07), post, ax=1, faces=('x' if side < 0 else 'X') + 'zZ', dens=.7), beam((side * (x + .02), y1, zc), (.06, .07, D), post, dens=.6)]
    if win: m += [quad((side * (x + .03), 1.5, zc + win), R @ V(.38, 0, 0), (0, .36, 0), WIN, 1.2), beam((side * (x + .05), 1.13, zc + win), (.06, .04, .44), post, dens=.7), beam((side * (x + .05), 1.88, zc + win), (.05, .04, .44), post, dens=.7)]
    return m
def cottage(W, D, h, pl, xs, kinds, plh=.28, roofw=None, eav=.85, rise=1.75, up=.28, tris=500, seed=1, dens=.7, back='wall', swin=.0, rmat=None, back_kinds=None, plm=None, steps=True, step=.5):
    """单层双坡屋：W,D 半长；返回件列表与檐高"""
    y1 = plh + h; peak = y1 + rise * D / (D + eav) + .0; m = [plinth(W + .35, D + .35, plh, plm or S2, .075, tris, seed, steps=((xs[kinds.index('door')] + xs[kinds.index('door') + 1]) / 2, .75, 1) if steps and 'door' in kinds else None)]
    F_ = facade(xs, kinds, D, plh, y1, pl); m += F_; m += R180(facade(xs, back_kinds, D, plh, y1, pl)) if back_kinds else [quad((0, (plh + y1) / 2, -D), (-W, 0, 0), (0, (y1 - plh) / 2, 0), pl, .5, 5, 3)]
    for s in (-1, 1): m += endwall(D, plh, y1, W, s, pl, peak + .25, win=swin if s > 0 and swin else None)
    y0 = y1 + rise + .12; m += gable(roofw or (W * 2 + 1.1), D + eav, y0, rise + .02, up=up, mat=rmat, dens=dens, step=step); m += [beam((s * (W + .28), y1 + .02, z), (.32, .06, .06), WR, dens=.5) for s in (-1, 1) for z in (-D, D)]
    return m, y1, y0
