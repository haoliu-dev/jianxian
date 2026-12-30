"""幕二(光影节奏)：血竹海 bam_* / 沉水幽都 sunk_* / 蛊母巢 hive_*。 run.sh env_act2.py [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_lib import *
if __name__ == '__main__': bright(dict(TOWN, tis=((.20, .43, .53), .45), win_sk=None, pq_yd=None, plsk=((.80, .86, .90), .3)))
import env_vale as EV
from env_vale import step, foliage, canopy, tuft, cliffm, paintbark, G1, G2_, FW1, FW2, RKW
from env_town import WICK, CLAY
E_ = {}
def env(f): E_[f.__name__] = f; return f
CH_['幽'] = 'v1,3.2,1,9.4 v9,3.2,9,9.6 h1,9.4,9,9.4 v5,.4,5,9.4 p3.7,1.4,2.2,3.6,4,3.8,2,6.4,4.2,6.4 d3.4,5.4,4.3,7.2 p7.7,1.4,6.2,3.6,8,3.8,6,6.4,8.2,6.4 d7.4,5.4,8.3,7.2'
CH_['都'] = 'h1.2,1.8,5.2,1.8 v3.2,.4,3.2,4 h.4,3.8,6,3.8 d5.6,1,.6,6.6 v1.8,5.4,1.8,10 v5,5.4,5,10 h1.8,5.4,5,5.4 h1.8,7.5,5,7.5 h1.8,9.6,5,9.6 v6.8,1,6.8,10 p6.8,1,9.2,1,7.9,4,9.4,6.4,7.4,7.4'
A3 = lambda *a: np.array(a, float)
def ramp(t, pal, soft=.3):
    """多阶平涂：t∈[0,1] → 调色板，保留一点渐变"""
    pal = np.array(pal, float); n = len(pal); t = np.clip(t, 0, .999); q = lerp(step(t, n), t, soft) * (n - 1); i = np.clip(np.floor(q).astype(int), 0, n - 2); f = (q - i)[:, None]; return lerp(pal[i], pal[i + 1], f)
def faceup(g): k = g.P[g.F[len(g.F) // 2]]; g.F = g.F if np.cross(k[1] - k[0], k[2] - k[0])[1] > 0 else g.F[:, ::-1]; return g
def flat(name, pal, seed=1, f0=2., rough=.85, emi=None, metal=0., k=.5):
    """手绘平涂：噪声+朝向定色阶；emi=(颜色,强度)"""
    def f(c):
        t = .45 + k * fbm(c.P * f0, 1., 3, seed) + .20 * c.N[:, 1] + .12 * c.N[:, 0] - .3 * np.clip(c.cav, 0, 1); b = ramp(t, pal); o = dict(col=np.clip(b, 0, 1), rough=np.full(c.n, rough), h=c.u * 0, metal=np.full(c.n, metal))
        if emi: o['emi'] = A3(*emi[0]) * (emi[1] * np.clip(t, .2, 1))[:, None]
        return o
    return MT.reg('lf_' + name, f)
# ============================== 血竹海 ==============================
_om = EV._leafmask
def _lm(kind, x, y):
    if kind == 'blade': y2 = y * .5; return (np.abs(x) < .155 * np.sqrt(np.clip(1 - y * y, 0, 1)) * (1.15 - .45 * y)), np.abs(y)
    return _om(kind, x, y)
EV._leafmask = _lm
def _spray(seed, n=15, asp=.75):
    """一枝竹叶：细枝 + 两侧披垂的长叶"""
    r = RS(seed); S = [[asp * .5, 0, asp * .53, .45, .008, 0, .5, .3], [asp * .53, .43, asp * .5, .84, .006, 0, .5, .3]]
    for i in range(n): t = .06 + .80 * (i + r.rand() * .5) / n; x = asp * (.5 + .03 * np.sin(t * 5)); sg = (-1) ** i; an = sg * r.uniform(.45, .95); l = r.uniform(.30, .42) * (1.1 - .35 * t); S.append([x, t, np.clip(x + np.sin(an) * l, .012, asp - .012), min(.985, t + np.cos(an) * l * .8), r.uniform(.026, .036), 1, r.uniform(.45, 1.), r.rand() ** 1.6])
    return S
def leafset(nm, D, seed):
    """三档明度的枝叶卡"""
    K = []
    for i, (a, b, t) in enumerate(D): cards(f'lf_{nm}{i}', strokes(_spray(seed + i * 4), .75), a, b, t, seed + i, .95); K.append(M_(f'lf_{nm}{i}'))
    return K
BG = leafset('bgl', (((.12, .36, .20), (.20, .46, .24), (.36, .60, .28)), ((.24, .50, .24), (.38, .64, .28), (.62, .78, .36)), ((.40, .64, .28), (.60, .78, .36), (.88, .92, .52))), 3001)
BR = leafset('brl', (((.34, .06, .12), (.48, .09, .13), (.66, .15, .14)), ((.52, .09, .11), (.72, .15, .12), (.90, .32, .17)), ((.74, .18, .12), (.92, .36, .17), (1., .66, .32))), 3011)
def sprays(pf, a0, a1, n, F, r, m, st, s=1., up=.0):
    for i in range(n):
        a = lerp(a0, a1, (i + r.rand() * .6) / n); p = pf(a); y = i * 2.39996 + r.uniform(-.5, .5); d = V(np.sin(y), 0, np.cos(y)); L = s * r.uniform(.95, 1.4) * (1.1 - .35 * (a - a0) / (a1 - a0)); ax = unit(d + V(0, r.uniform(-.35, .30) + up + .4 * (a > .93), 0)); sd = np.cross(ax, V(0, 1, 0)); sd = unit(sd + V(0, r.uniform(-.35, .35), 0)); t = .15 + .55 * (a - a0) / (a1 - a0) + r.uniform(-.18, .30); mt = F[0 if t < .28 else 1 if t < .60 else 2]
        q = dbl(card(p - d * .06, sd, ax, L * .80, L * 1.08, mt, 3, r.uniform(.22, .5), st.get(mt)), unit(V(0, 1, 0) + d * .55)); st.setdefault(mt, q); m.append(q)
def litterm(nm, pal, seed):
    r = RS(seed); L = [(r.uniform(.12, .88), r.uniform(.12, .88), r.rand() * 6.283, r.uniform(.075, .115), pal[r.randint(len(pal))]) for _ in range(13)]
    def f(c):
        A = np.zeros(c.n); col = np.broadcast_to(A3(*pal[0]), (c.n, 3)).copy()
        for cx, cy, an, s, p in L: dx, dy = (c.u - cx) / s, (c.v - cy) / s; x = dx * np.cos(an) - dy * np.sin(an); y = dx * np.sin(an) + dy * np.cos(an); k = np.abs(x) < .20 * np.sqrt(np.clip(1 - y * y, 0, 1)); col[k] = A3(*p) * np.where(x[k] > 0, 1.08, .90)[:, None]; A[k] = 1
        return dict(col=np.clip(col, 0, 1), rough=np.full(c.n, .95), h=c.u * 0, a=A)
    return MT.reg('lf_' + nm, f)
LTG = litterm('ltg', ((.76, .74, .38), (.62, .70, .32), (.86, .82, .50)), 3017); LTR = litterm('ltr', ((.84, .22, .15), (.66, .13, .15), (.96, .48, .24)), 3018)
def culmm(name, pal, node, dark, seed, seg=.46, glow=0.):
    def f(c):
        y = c.x['gl'] / seg if 'gl' in c.x else c.P[:, 1] / seg; fy = y - np.floor(y); rid = (np.sin(np.floor(y) * 91.7 + c.x.get('id', y * 0) * 7.7) * 43758.5) % 1; n = fbm(c.P * V(3, .8, 3), 1., 3, seed); b = ramp(.30 + .30 * rid + .30 * n + .30 * c.N[:, 0] + .15 * c.N[:, 2], pal, .15); nd = np.maximum(ss(.05, .03, 1 - fy), ss(.05, .03, fy)); b = mix(b, node, ss(.80, .86, fy) * .75); b = mix(b, dark, ss(.030, .018, np.abs(fy - .03)) * .9); o = dict(col=np.clip(b, 0, 1), rough=np.full(c.n, .55), h=nd * .006)
        if glow: o['emi'] = A3(1., .22, .10) * (glow * ss(.80, .9, fy) * (.4 + .6 * rid))[:, None]
        return o
    return MT.reg('lf_' + name, f)
CG = culmm('cg', ((.17, .42, .22), (.29, .56, .27), (.44, .69, .33), (.63, .81, .42)), (.80, .88, .62), (.12, .28, .16), 3021); CR_ = culmm('crd', ((.34, .05, .10), (.56, .09, .11), (.76, .16, .12), (.92, .32, .17)), (1., .58, .34), (.22, .03, .07), 3023, glow=.35); CY = culmm('cyl', ((.52, .42, .18), (.68, .57, .26), (.80, .71, .36), (.90, .84, .50)), (.94, .90, .66), (.38, .29, .14), 3025)
CUTG = flat('cutf', ((.78, .74, .48), (.93, .90, .66), (1., .97, .80)), 3027); CUTR = flat('cutr', ((.95, .42, .20), (1., .66, .34), (1., .86, .58)), 3028, emi=((1., .34, .10), .5))
_cid = [900]
def culm(x, z, H, r0, lean, yaw, mat, nu=7, n=7, droop=.35, cap=False, y0=-.12, dens=.8):
    _cid[0] += 1; d = V(np.sin(yaw), 0, np.cos(yaw)); t = np.linspace(0, 1, n); P = np.array([V(x, y0, z) + d * (lean * a + droop * a ** 3.2 * H * .22) + V(0, (H - y0) * (a - .10 * droop * a ** 4), 0) for a in t]); R = r0 * (1 - .66 * t ** 1.5 * (not cap)); m = tube(P, R, nu, mat, dens, cap); L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); m.x.update(gl=m.v * L, id=np.full(len(m.P), float(_cid[0]))); return m, lambda a: catmull(P, [a])[0]
def grove(name, spec, seed, F, mat, use, col, n=24, extra=None, size=1024, nu=7):
    r = RS(seed); m = []; st = {}
    for i, (x, z, H, r0, lean, yaw) in enumerate(spec): g, pf = culm(x, z, H, r0, lean, yaw, mat, nu); m.append(g); sprays(pf, .46, 1.0, int(n * (r0 / .09) ** .7), F, r, m, st, .75 + 2.8 * r0)
    if extra: extra(r, m)
    out(name, m, size, col or .3, ao=.3, q=84, col=col, tall=True, sway=.10, use=use, aodist=.6)
def leaflit(r, m, L, R, n):
    """落叶：每片卡 13 叶"""
    st = None
    for i in range(n): a = r.rand() * 6.283; d = R * np.sqrt(r.rand()); k = r.uniform(.45, .6); q = quad((0, 0, 0), (1, 0, 0), (0, 0, -1), L, 1.3); st = st or q; q.share = None if q is st else st; q.tf(rot('y', r.uniform(0, 360)) @ np.diag([k, 1, k]), (np.sin(a) * d, .02 + .004 * i, np.cos(a) * d)); m.append(cnorm(q, V(0, 1, 0)))
@env
def bam_grove(): grove('bam_grove', [(0, 0, 6.6, .095, .3, .4), (.62, .22, 5.7, .080, .6, 1.3), (-.58, .30, 6.1, .088, .55, -1.1), (.12, -.62, 5.2, .070, .5, 3.0), (-.42, -.42, 4.4, .055, .5, -2.4)], 3111, BG, CG, '碧竹丛·大(5 竿，高 6.5)', .75, extra=lambda r, m: (tuft([(.7, 0, .7), (-.8, 0, .5), (0, 0, .9)], [G1, G2_], r, m, 4, .42, .5), leaflit(r, m, LTG, 1.7, 4)))
@env
def bam_pair(): grove('bam_pair', [(0, 0, 6.0, .085, .8, 1.2), (-.34, .22, 5.0, .068, .5, .4)], 3121, BG, CG, '碧竹·双竿斜(疏处/路边)', .35, size=512, extra=lambda r, m: tuft([(.25, 0, .2), (-.5, 0, .1)], [G1, G2_], r, m, 4, .36, .45))
@env
def bam_red(): grove('bam_red', [(0, 0, 6.4, .095, .4, 1.4), (.60, .26, 5.5, .080, .7, 2.1), (-.56, .30, 5.9, .088, .65, -1.9), (.12, -.62, 5.0, .070, .6, 2.6), (-.42, -.42, 4.2, .055, .6, -2.4)], 3131, BR, CR_, '赤竹丛(烬蚀)，与 bam_grove 同位替换', .75, extra=lambda r, m: leaflit(r, m, LTR, 1.8, 6))
SPC = [(-1.45, .05, 2.7, .075, .30, -1.2), (-1.0, -.12, 3.1, .085, .35, 1.5), (-.52, .10, 2.6, .075, .5, -1.4), (-.08, -.05, 3.3, .090, .25, 1.2), (.40, .12, 2.8, .078, .45, -1.7), (.86, -.10, 3.1, .085, .35, 1.7), (1.38, .06, 2.6, .072, .3, 1.1)]
@env
def bam_cut():
    """可斩赤竹障：宽 3.2，横绑荆藤，整态"""
    r = RS(3141); m = []; st = {}
    for i, s in enumerate(SPC): g, pf = culm(*s, CR_, 7, 5, .25); m.append(g); sprays(pf, .55, 1., 10, BR, r, m, st, .72)
    TH = flat('thorn', ((.30, .06, .16), (.48, .10, .20), (.66, .18, .24)), 3142)
    for y0, y1, ph in ((.75, 1.15, 0), (1.45, 1.0, 1.7)): P = np.array([V(x, lerp(y0, y1, (x + 1.7) / 3.4) + .08 * np.sin(x * 4 + ph), .13 * np.sin(x * 5.2 + ph)) for x in np.linspace(-1.7, 1.7, 11)]); m.append(tube(P, .034, 5, TH, .8)); m += [tube([P[i], P[i] + unit(V(r.uniform(-.4, .4), r.uniform(-.3, 1), r.uniform(-.2, 1))) * .17], [.022, .002], 3, TH, .6) for i in range(1, 10)]
    leaflit(r, m, LTR, 1.7, 5); out('bam_cut', m, 1024, 1.7, ao=.3, q=84, col=[1.65, .35], sway=.05, use='可斩竹障·整(宽 3.2，沿 X 挡路)；斩断后换 bam_cut_broken', aodist=.5)
@env
def bam_cut_broken():
    """可斩竹障·断态：斜切竹桩 + 倒伏断竿，可通行"""
    r = RS(3151); m = []; st = {}
    for i, (x, z, H, r0, ln, yw) in enumerate(SPC):
        h = .26 + .09 * (i % 3); g, _ = culm(x, z, h, r0, .02, yw, CR_, 8, 2, 0, False, dens=1.); g.P[:, 1] += np.where(g.P[:, 1] > h * .7, (g.P[:, 0] - x) * 1.1 * (-1) ** i, 0); e = np.array([(x + np.sin(a) * r0, h + np.sin(a) * r0 * 1.1 * (-1) ** i, z + np.cos(a) * r0) for a in np.linspace(0, 6.283, 9)]); m += [g, dbl(grid(np.array([e, e * 0 + e[:-1].mean(0)]), CUTR, 1.5), V(0, 1, 0))]
    for i, (x, z, L, a, y) in enumerate(((-1.7, -.75, 2.5, 6, .10), (-.2, -1.0, 2.7, -11, .11), (-1.9, .72, 1.7, -8, .09), (.45, .85, 1.9, 13, .10), (-.9, -.88, 2.2, 21, .24))):
        g, pf = culm(0, 0, L, .080 - .004 * i, 0, 0, CR_, 7, 4, .1, False, 0.); R = rot('y', a) @ rot('z', -88); m += [g.tf(R, (x, y, z)), dbl(lathe([(.078 - .004 * i, 0), (0, .001)], 7, CUTR, 1.5)).tf(R, (x, y, z))]
        if i < 4: sprays(lambda t: R @ pf(t) + V(x, y + .06, z), .62, 1., 7, BR, r, m, st, .62, .25)
    leaflit(r, m, LTR, 2.0, 10); out('bam_cut_broken', m, 512, 1.7, ao=.3, q=84, use='可斩竹障·断(可通行，与 bam_cut 同位)', aodist=.4)
@env
def bam_shoots():
    r = RS(3161); HU = MT.reg('lf_husk', lambda c: (lambda q: dict(col=ramp(q * .7 + .25 * c.N[:, 0] + .15, ((.36, .24, .14), (.58, .42, .22), (.70, .66, .32), (.62, .80, .40))), rough=np.full(c.n, .8), h=q * .02))((c.v * 6 + np.abs((c.u * 3) % 1 - .5) * 1.6) % 1)); m = []
    for x, z, h in ((0, 0, .95), (.34, .14, .62), (-.30, .22, .74), (.10, -.34, .46), (.46, -.18, .32)): p = r.uniform(-.06, .06, 2) * h; m.append(tube([(x, -.08, z), (x, h * .25, z), (x + p[0], h * .6, z + p[1]), (x + p[0] * 3, h, z + p[1] * 3)], [h * .13, h * .15, h * .09, .004], 8, HU, 1.2, sub=2))
    fs = [rockf((-.75, .12, -.25), (.42, .34, .36), 3162, 10, .03, .55, .85, .03, 0)]; m.append(sc(fs[0], (-1.3, -.1, -.7), (-.2, .6, .2), .045, 180, RKW, .8)); tuft([(.5, 0, .4), (-.4, 0, .5), (.1, 0, -.6), (-1.1, 0, .1)], [G1, G2_, FW1], r, m, 4, .34, .42); leaflit(r, m, LTG, 1.1, 4); out('bam_shoots', m, 512, .5, ao=.3, q=84, col=.45, use='竹笋与苔石(路边点缀/可采)')
@env
def bam_fence():
    """竹篱 4m：矮挡与引路"""
    r = RS(3171); m = [culm(x, 0, 1.15 + .1 * (i % 2), .055, 0, 0, CG, 7, 3, 0, True)[0] for i, x in enumerate((-1.95, -.65, .65, 1.95))]
    for a in (-1, 1): m += [pole((x, .10, .02 * a), (x + a * .62, .92, .02 * a), .020, .018, CY, 5, 0, .8, 2) for x in np.linspace(-1.6, 1.6, 9) if abs(x + a * .62) < 2.05]
    m += [pole((-2.0, y, z), (2.0, y, z), .030, .030, CY, 6, 0, .8, 2) for y, z in ((.94, .045), (.94, -.045), (.20, .045))]; RPx = flat('ropy', ((.62, .44, .22), (.80, .62, .34)), 3); m += [torus_mesh((x, y, 0), .072, .018, 9, 4, RPx) for x in (-1.95, -.65, .65, 1.95) for y in (.94, .22)]; tuft([(-1.5, 0, .2), (.2, 0, .18), (1.2, 0, -.2), (-.6, 0, -.2)], [G1, FW1, G2_], r, m, 4, .38, .42); out('bam_fence', m, 512, 2., ao=.35, q=84, col=[2., .16], use='竹篱 4m 模块(沿 X)，矮挡')
def glowbark(name, pal, vein, seed, k=.8, f0=1., thr=.80):
    """有色块、有发光脉络的根/壁"""
    def f(c):
        P = c.P * f0; n = fbm(P * V(1, .55, 1), 1.8, 4, seed); n2 = fbm(P, 6., 3, seed + 1); d1, d2, i = worley(P + n[:, None] * .12, 3.2, seed); ed = ss(.10, .0, d2 - d1); b = ramp(.42 + .42 * n + .20 * n2 + .22 * c.N[:, 1] + .14 * c.N[:, 0] + .22 * (i - .5) - .45 * np.clip(c.cav, 0, 1), pal, .25); b = mix(b, A3(*pal[0]) * .8, ed * .55); v = ss(thr, thr + .10, fbm(P + n2[:, None] * .03, 1.9, 3, seed + 2, ridge=True)) * ss(-.25, .15, fbm(P, .9, 2, seed + 3)); b = mix(b, vein, v * .9); return dict(col=np.clip(b, 0, 1), rough=np.full(c.n, .62), h=-ed * .02 + v * .015, emi=A3(*vein) * (v * k)[:, None])
    return MT.reg('lf_' + name, f)
@env
def bam_root():
    """赤竹母根：盘结根丘抱着一颗烬心，可击破(净化赤竹)"""
    r = RS(3181); RT = glowbark('rootr', ((.22, .06, .14), (.42, .10, .15), (.64, .17, .17), (.82, .34, .24)), (1., .46, .16), 3182, .9); ps = []; st = {}
    for i in range(6): a = i * 1.047 + .5; tw = .5; ps.append((np.array([V(np.sin(a) * 1.5, -.12, np.cos(a) * 1.4), V(np.sin(a + .2) * .98, .34, np.cos(a + .2) * .92), V(np.sin(a + .4) * .74, .95, np.cos(a + .4) * .70), V(np.sin(a + .75) * .46, 1.50, np.cos(a + .75) * .44), V(np.sin(a + 1.2) * .16, 1.84 + .12 * (i % 2), np.cos(a + 1.2) * .16)]), .15))
    for i in range(8): a = i * .785 + .1; L = r.uniform(1.7, 2.15); b = a + r.uniform(-.5, .5); ps.append((np.array([V(np.sin(a) * .5, .38, np.cos(a) * .5), V(np.sin(a) * 1.0, .30, np.cos(a) * .95), V(np.sin(b) * L * .80, .10, np.cos(b) * L * .74), V(np.sin(b) * L, -.10, np.cos(b) * L * .92)]), .12))
    def f(P):
        d = ell(P, (0, -.05, 0), (1.1, .52, 1.0))
        for q, w in ps: d = smin(d, path(P, catmull(q, np.linspace(0, 1, 8)), [w * 1.1, w * 1.1, w, w * .95, w * .85, w * .7, w * .5, w * .25], .03), .08)
        return d + .03 * fbm(P, 4, 3, 3183)
    HT = MT.reg('lf_heart', lambda c: (lambda n: dict(col=ramp(.5 + .6 * n + .2 * c.N[:, 1], ((.80, .16, .08), (1., .42, .12), (1., .74, .30), (1., .95, .70))), rough=np.full(c.n, .4), h=n * .02, emi=A3(1., .42, .12) * (.55 + .6 * np.clip(n, 0, 1))[:, None]))(fbm(c.P, 5, 3, 3184))); m = [sc(f, (-2.2, -.14, -2.), (2.2, 2.1, 2.), .06, 2300, RT, .75), sc(lambda P: ell(P, (0, .98, 0), (.44, .54, .44)) - .05 * fbm(P, 4, 2, 3185), (-.6, .3, -.6), (.6, 1.65, .6), .05, 300, HT, 1.)]
    for x, z, H, l, y in ((-.55, -.45, 4.6, .8, -1.6), (.50, -.55, 5.2, .7, 1.8), (.05, -.95, 4.0, .6, 3.1)): g, pf = culm(x * 1.3, z * 1.5, H, .085, l, y, CR_, 7, 6, .4, False, .2); m.append(g); sprays(pf, .46, 1., 22, BR, r, m, st, .95)
    leaflit(r, m, LTR, 2.4, 7); out('bam_root', m, 1024, 1.7, ao=.4, q=82, light=[0, 1.1, 1.0, '#ff6a2a', 14, 6], col=1.45, tall=True, aodist=.7, use='赤竹母根·烬心(可击破的侵蚀源/刷怪点)，正面 +Z')
@env
def bam_lodge():
    """竹寮：草顶敞棚，三面可入，内有茶案"""
    r = RS(3191); W, D, F = 2.5, 1.7, .36; THB = M_('thatch') if 'thatch' in MATS else thatchm('thatch'); m = [culm(x, z, 2.75 if z > 0 else 3.0, .085, 0, 0, CG, 8, 3, 0, False, -.3)[0] for x in (-W, 0, W) for z in (-D, D) if not (x == 0 and z > 0)]
    m += [bx((-W - .1 + (2 * W + .2) * (i + .5) / 13, F - .05, 0), ((W + .1) / 13 - .008, .05, D + .25), WD, ax=2, faces='xXYzZ', dens=.8) for i in range(13)] + [pole((-W - .3, F - .12, z), (W + .3, F - .12, z), .06, .06, CG, 6, 0, .8, 2) for z in (-D, D)]
    m += [pole((-W - .4, 2.72, D), (W + .4, 2.72, D), .06, .06, CG, 6, 0, .8, 2), pole((-W - .4, 2.96, -D), (W + .4, 2.96, -D), .06, .06, CG, 6, 0, .8, 2)] + [pole((-W + .06 + (2 * W - .12) * i / 15, F, -D), (-W + .06 + (2 * W - .12) * i / 15, 1.75, -D), .040, .038, CY if i % 5 else CG, 6, 0, .7, 2) for i in range(16)] + [pole((-W, y, -D + .06), (W, y, -D + .06), .032, .032, CG, 5, 0, .8, 2) for y in (.8, 1.55)]
    m += gable(W * 2 + 1.3, D + .85, 3.95, 1.55, up=.38, mat=THB, matin=WD, dens=.7, nu=13, nv=6, orn=False, rh=.17, rmat=THB, disc=False, th=.14) + [pole((s * (W + .30), 3.6, .5), (s * (W + .52), 4.55, -.5), .035, .025, CG, 5, 0, .8, 2) for s in (-1, 1)] + [pole((s * (W + .30), 3.6, -.5), (s * (W + .52), 4.55, .5), .035, .025, CG, 5, 0, .8, 2) for s in (-1, 1)]
    m += [bx((-1.1, F + .42, -.3), (.62, .035, .38), WD, ax=0)] + [bx((-1.1 + sx * .52, F + .2, -.3 + sz * .30), (.035, .2, .035), WD, ax=1, faces='xXzZ') for sx in (-1, 1) for sz in (-1, 1)] + [lathe([(0, 0), (.09, 0), (.13, .08), (.10, .17), (.04, .20), (.045, .23), (0, .24)], 9, CLAY, 1.3).tf(None, (-1.2, F + .455, -.35))] + [lathe([(.02, 0), (.04, .01), (.065, .06), (.055, .06), (0, .02)], 8, FSWH, 1.3).tf(None, (x, F + .455, z)) for x, z in ((-.85, -.2), (-.95, -.5))] + basket((1.6, F, -1.0), .30, .24, WICK, 9, TEAL) + basket((2.0, F, -.45), .22, .18, WICK, 9, TEAL) + [bx((0, .10, D + .45), (.7, .10, .18), SB, dens=.8)]
    m += grp(lampion((1.55, 2.25, D - .02), 1.25, lit_paper('lamp_lit'))) + [tube([(1.55, 2.68, D), (1.55, 2.52, D)], .012, 4, RP)] + lampion((-1.55, 2.25, D - .02), 1.25, M_('lamp_lit')) + [tube([(-1.55, 2.68, D), (-1.55, 2.52, D)], .012, 4, RP)]; tuft([(-2.7, 0, 1.9), (2.8, 0, 1.8), (-2.8, 0, -1.6), (2.8, 0, -.6)], [G1, FW1, G2_], r, m, 4, .42, .46); out('bam_lodge', m, 1024, 2.9, ao=.5, q=80, light=[0, 2.1, .9, '#ffb060', 9, 5], colliders=[[0, -1.7, 2.55, .15], [-1.1, -.3, .62, .4], [-2.5, 1.7, .12, .12], [2.5, 1.7, .12, .12]], walk=.36, tall=True, aodist=.8, use='竹寮·歇脚敞棚(NPC/宝箱/事件点)，台面 .36，正面 +Z')
FSWH = flat('cupw', ((.80, .86, .82), (.95, .97, .92)), 5); TEAL = flat('teal_', ((.24, .44, .20), (.40, .60, .28), (.60, .74, .38)), 7, 9.)
# ============================== 沉水幽都 ==============================
stone('sks0', (.50, .60, .70), dark=(.20, .30, .44), moss=.16, mosscol=(.20, .48, .46), seed=3201, carve=joints(.8, .36, .016), lichen=.10, crack=.35); stone('skp0', (.56, .66, .76), dark=(.22, .32, .46), moss=.12, mosscol=(.20, .48, .46), seed=3203, lichen=.10, crack=.35)
def tide(name, base, y0=.05):
    """水线：以下转青碧，水线一道亮藻"""
    b0 = MATS[base]
    def f(c): o = dict(b0(c)); y = c.P[:, 1] + .10 * fbm(c.P, 3, 2, 3205); w = ss(y0 + .06, y0 - .12, y); o['col'] = mix(mix(np.clip(o['col'], 0, 1), (.12, .42, .46), w * .75), (.40, .86, .78), ss(.05, .02, np.abs(y - y0)) * .7); o['h'] = np.broadcast_to(o['h'], c.n) * .6; return o
    return MT.reg('lf_' + name, f)
SK = tide('sks', 'sks0'); SKP = tide('skp', 'skp0'); TIS = rtiles('tis', (.12, .17, .19), seed=3207, moss=.15, loss=.02); PLS = plaster('plsk', (.52, .52, .50), brick=(.3, .3, .3), peel=.06, seed=3209, soot=.05)
GLD = flat('gldb', ((.36, .26, .16), (.66, .48, .22), (.90, .70, .32), (1., .88, .56)), 3211, 3., .42, None, .35); VRD = flat('vrdb', ((.14, .34, .36), (.24, .52, .50), (.42, .70, .62), (.80, .72, .42)), 3213, 2., .5, None, .25)
MOONP = MT.reg('lf_mpet', lambda c: (lambda t: dict(col=ramp(t, ((1., .97, .92), (1., .86, .90), (.96, .62, .80), (.74, .42, .74))), rough=np.full(c.n, .7), h=c.u * 0, emi=ramp(t, ((.70, .62, .50), (.62, .40, .48), (.40, .16, .32), (.16, .06, .18))) * .8))(np.clip(c.v * .92 + .04, 0, 1)))
LPET = MT.reg('lf_lpet', lambda c: (lambda t: dict(col=ramp(t, ((1., .92, .62), (1., .74, .44), (.98, .52, .46), (.90, .36, .50))), rough=np.full(c.n, .7), h=c.u * 0, emi=ramp(t, ((1., .72, .32), (1., .48, .20), (.55, .18, .12), (.25, .06, .10))) * .9))(np.clip(c.v * .92 + .04, 0, 1)))
def bloom(c, s, mat, r, m, rings=((8, 66), (7, 40), (5, 16)), pod=True, L=.30, W=.12, ref=None):
    """一朵莲：花瓣共用贴图"""
    c = np.asarray(c, float); P0 = ref; ya = r.uniform(0, 60)
    for j, (n, t) in enumerate(rings):
        for i in range(n):
            q = dbl(grid(np.array([[(w * e, v * L, -.055 * (1 - e * e) + .07 * v * v) for e in (-1, 0, 1)] for v, w in ((0, W * .3), (.35, W * .95), (.7, W), (.9, W * .55), (1, .004))]), mat, 1.4))
            if P0 is None: P0 = q
            else: q.share = P0
            a = (i + .5 * j) * 360 / n + ya; k = s * (1 - .08 * j); q.tf(rot('y', a) @ rot('x', t) * k, c + V(np.sin(np.radians(a)), 0, np.cos(np.radians(a))) * .05 * s); m.append(q)
    if pod: m.append(lathe([(.03, 0), (.07, .08), (.06, .10), (0, .10)], 7, PODG, 1.).tf(np.eye(3) * s, c + V(0, .02, 0)))
    return P0
PODG = flat('podg', ((1., .80, .34), (1., .93, .62)), 3, emi=((1., .78, .36), .9))
PADN = MT.reg('lf_padn', lambda c: (lambda x, y: (lambda R, a: dict(col=np.where((np.abs(np.sin(a * 5.5)) < .09 + .05 * R)[:, None], (.42, .86, .74), ramp(.30 + .45 * R + .25 * x, ((.07, .30, .36), (.12, .44, .44), (.22, .60, .52)))), rough=np.full(c.n, .5), h=R * 0, emi=A3(.20, .80, .66) * (.30 * (np.abs(np.sin(a * 5.5)) < .09 + .05 * R) + .5 * ss(.90, .95, R))[:, None], a=((R < .97 + .02 * np.sin(a * 9)) & ~((np.abs(a - 1.2) < .14) & (R > .06))).astype(float)))(np.hypot(x, y), np.arctan2(x, y)))(c.u * 2 - 1, c.v * 2 - 1))
def pad(x, z, s, y, ref, m, r, tilt=0.):
    X = np.linspace(-1, 1, 4); t = r.uniform(-1, 1, 2) * tilt; q = dbl(grid(np.array([[V(x + s * u, y + s * (t[0] * u + t[1] * v) + .10 * s * (u * u + v * v), z + s * v) for u in X] for v in X]), PADN, 1.1, False, True), V(0, 1, 0))
    if ref is not None: q.share = ref; q.uv = ref.uv.copy()
    m.append(q); return ref or q
@env
def sunk_lotus():
    """夜莲：大荷叶与发光莲花，水面 y=0"""
    r = RS(3221); m = []; ref = None
    for i in range(9): a = i * 2.4; R = .52 * np.sqrt(i); s = r.uniform(.36, .66); hi = i in (4, 7); ref = pad(np.sin(a) * R, np.cos(a) * R, s, .55 if hi else .03 + .004 * i, ref, m, r, .25 * hi); m += [tube([(np.sin(a) * R, .55, np.cos(a) * R), (np.sin(a) * R * .9, -.2, np.cos(a) * R * .9)], .016, 4, STM, .5)] if hi else []
    pr = None
    for x, z, h, s in ((.35, .30, .50, 1.35), (-.85, .25, .34, 1.0), (.30, -1.0, .36, .8)): m.append(tube([(x, -.2, z), (x + .02, h, z)], .018, 4, STM, .5)); pr = bloom((x, h, z), s, MOONP, r, m, ref=pr)
    out('sunk_lotus', m, 512, 1.4, ao=.2, q=86, light=[.2, .9, .2, '#ffb8e0', 6, 4], use='夜莲(发光)，y=水面')
STM = flat('stmn', ((.12, .40, .38), (.24, .58, .50)), 9)
@env
def sunk_lamp():
    """莲灯浮：三盏"""
    r = RS(3231); m = []; pr = None
    for x, z, s in ((0, 0, 1.25), (.62, .34, .85), (-.52, .46, .95)): pr = bloom((x, .03, z), s, LPET, r, m, ((8, 60), (6, 26)), False, .24, .11, pr); m += [lathe([(.15 * s, 0), (.16 * s, .035), (0, .04)], 8, WB, 1.).tf(None, (x, .0, z)), lathe([(.03 * s, 0), (.055 * s, .06 * s), (.04 * s, .14 * s), (0, .24 * s)], 6, PODG, 1.).tf(None, (x, .06, z))]
    out('sunk_lamp', m, 256, .8, ao=.2, q=86, light=[0, .5, .2, '#ffa050', 8, 4], use='莲灯浮·三盏(y=水面，宜随波轻晃)')
def GLYPHM(): return MT.reg('lf_daist', lambda c: (lambda x, z: (lambda R, a: (lambda q, b: dict(col=mix(b, (.70, 1., .92), q * .85), rough=np.full(c.n, .6), h=-q * .008, emi=A3(.30, .95, .82) * (q * .9)[:, None]))(np.clip(ss(.03, .015, np.abs(R - 1.86)) + ss(.03, .015, np.abs(R - .52)) + ss(.05, .03, np.abs(R - (1.08 + .42 * np.abs(np.cos(a * 4)) ** .8))) + ss(.04, .025, np.abs(R - (.70 + .26 * np.abs(np.sin(a * 4)) ** .8))) + (R > 1.62) * (R < 1.78) * (np.abs((a * 16 / 6.283) % 1 - .5) < .08), 0, 1), ramp(.5 + .4 * fbm(c.P, 1.4, 3, 3241) + .12 * np.cos(a * 8), ((.34, .46, .58), (.50, .62, .72), (.66, .77, .84), (.82, .90, .93)))))(np.hypot(x, z), np.arctan2(x, z)))(c.P[:, 0], c.P[:, 2]))
PETS = MT.reg('lf_pets', lambda c: (lambda t: dict(col=ramp(t, ((.30, .44, .58), (.48, .62, .74), (.72, .84, .90), (.94, .98, 1.))), rough=np.full(c.n, .6), h=c.u * 0, emi=A3(.45, .90, .95) * (.55 * ss(.72, 1., c.v))[:, None]))(.18 + .75 * c.v + .15 * fbm(c.P, 2.5, 3, 3243)))
@env
def sunk_dais():
    """发光莲台：R2.05 可站，台面 .30；水上落脚/机关/复苏点"""
    r = RS(3245); m = [lathe([(1.75, -1.4), (1.95, -.35), (2.05, .10), (2.05, .24), (1.98, .30)], 28, SK, .8, 40), grid(np.array([[(np.sin(a) * R, .30, np.cos(a) * R) for a in np.linspace(0, 6.2832, 29)] for R in (.02, .7, 1.4, 1.98)]), GLYPHM(), 1.1, False, False)]
    faceup(m[1])
    P0 = None
    for j, (n, R, t, s) in enumerate(((14, 1.98, 62, 1.), (14, 2.00, 38, .74))):
        for i in range(n):
            q = dbl(grid(np.array([[(w * e, v * .72, -.14 * (1 - e * e) + .16 * v * v) for e in (-1, -.4, .4, 1)] for v, w in ((0, .26), (.35, .40), (.7, .34), (.9, .16), (1, .01))]), PETS, 1.))
            if P0 is None: P0 = q
            else: q.share = P0
            a = (i + .5 * j) * 360 / n; q.tf(rot('y', a) @ rot('x', t) * s, (np.sin(np.radians(a)) * R, -.12 + .02 * j, np.cos(np.radians(a)) * R)); m.append(q)
    out('sunk_dais', m, 1024, 2.0, ao=.4, q=82, light=[0, 1.7, 0, '#7ff0e0', 5, 6], walk=.30, use='发光莲台 R2，台面 .30，与石桥同高(桥与桥的转折落脚点/机关/复苏)')
def rail(x0, x1, z, m, ref=None):
    xs = np.linspace(x0, x1, int(round((x1 - x0) / 1.33)) + 1); P_ = [bx((0, .30, 0), (.09, .32, .09), SKP, faces='xXzZY'), lathe([(.07, .60), (.13, .67), (.11, .78), (0, .86)], 6, SKP, 1.)]; ref = ref or {}
    for x in xs:
        if 'p' not in ref: ref['p'] = (grp(P_, None, (x, .30, z)), V(x, .30, z)); m += ref['p'][0]
        else: m += turn(ref['p'][0], None, V(x, .30, z) - ref['p'][1])
    for a, b in zip(xs[:-1], xs[1:]):
        c = V((a + b) / 2, .30, z)
        if 'b' not in ref: ref['b'] = ([bx(c + V(0, .44, 0), (.58, .06, .055), SKP, faces='yzZY'), bx(c + V(0, .12, 0), (.58, .10, .045), SKP, faces='zZY')], c); m += ref['b'][0]
        else: m += turn(ref['b'][0], None, c - ref['b'][1])
    return ref
@env
def sunk_bridge():
    """幽都石桥 4m 模块：沿 X，净宽 2.8，面高 .30，跨水"""
    m = [grid(np.array([[(x, .30, z) for x in np.linspace(-2, 2, 5)] for z in np.linspace(-1.6, 1.6, 4)]), SK, .9, False, True)]; arc = [(-2, -.30), (-1.2, -.05), (0, .05), (1.2, -.05), (2, -.30)]
    for s in (-1, 1): m += [grid(np.array([[(x, .30, s * 1.6) for x, _ in arc], [(x, y, s * 1.6) for x, y in arc]]), SK, .9, False, s < 0)]
    m += [grid(np.array([[(x, y, z) for x, y in arc] for z in (-1.6, 1.6)]), SK, .5)] + [k for s in (-1, 1) for k in ledge(.34, 1.45, -1.5, -.02, SK, s * 1.66, 0, seed=3251 + s, dens=.7, top=False)]; ref = rail(-1.95, 1.95 - 1.3, -1.45, m); m += ledge(2.0, .12, .28, .42, SKP, 0, 1.46, seed=3253, dens=.8)
    out('sunk_bridge', m, 512, 2.2, ao=.45, q=82, walk=.30, colliders=[[0, -1.45, 2., .14], [0, 1.47, 2., .12]], use='石桥 4m 模块(沿 X 首尾相接)，净宽 2.8，面高 .30；远侧 -Z 有栏，近侧矮缘')
@env
def sunk_bridge_end():
    """断桥端：断口朝 +X，散石入水"""
    r = RS(3261); xs, tops = stepped(np.linspace(-1.6, 1.6, 5), np.array([.1, .75, .35, .9, .2]), .24, 3262, .08); e = np.array([(1.9 - t * 1.9, z) for z, t in zip(xs, tops)]); m = [grid(np.array([[(-2.0, .30, z), (-.9, .30, z), (x, .28, z)] for x, z in e]), SK, .9, False, True), grid(np.array([[(x, .28, z) for x, z in e], [(x - .05, -.1, z) for x, z in e], [(x - .2, -.6, z) for x, z in e]]), SK, .9, False, False, 30)] + [quad((-.4, -.15, s * 1.6), (s * 1.6, 0, 0), (0, .45, 0), SK, .85, 3, 2) for s in (-1, 1)] + ledge(.34, 1.45, -1.5, -.02, SK, -1.66, 0, seed=3263, dens=.7, top=False)
    rail(-1.95, -.62, -1.45, m); m.append(rubble(r, 9, (.6, -1.3), (2.1, 1.4), (.20, .42), SKP, 460, 3264, y=-.25)); m += [grp([bx((0, 0, 0), (.11, .42, .11), SKP)], rot('z', 70) @ rot('x', 20), (1.4, -.02, -.9))]; out('sunk_bridge_end', m, 512, 2.2, ao=.45, q=82, walk=.30, use='断桥端头，断口朝 +X(死路/跳台/宝箱位)')
@env
def sunk_bell():
    """镇水铜钟：石架悬钟，撞木在右，可敲"""
    r = RS(3271); BM = MT.reg('lf_bellm', lambda c: (lambda t, ln, gl: dict(col=mix(mix(ramp(t, ((.12, .32, .36), (.22, .50, .48), (.62, .56, .30), (.94, .76, .40))), (.10, .22, .26), ln * .8), (.72, 1., .86), gl), rough=np.full(c.n, .45), metal=np.full(c.n, .25), h=-ln * .01, emi=A3(.30, .95, .80) * (gl * .9)[:, None]))(.50 + .5 * fbm(c.P, 1.6, 3, 3272) + .28 * c.N[:, 0] + .10 * c.N[:, 1], np.clip((np.abs(np.abs(c.v - .52) - .16) < .010) * 1. + (np.abs((c.u * 8) % 1 - .5) > .48) * (np.abs(c.v - .52) < .16), 0, 1), glyphs(c.u * 18, (c.v - .42) / .07, 3273) * (c.v > .42) * (c.v < .63) * .9)); pr = [(1.02, 0), (.92, .14), (.82, .50), (.77, 1.0), (.72, 1.32), (.55, 1.55), (.25, 1.66), (0, 1.68)]; b = [lathe(pr, 22, BM, 1.1, 60), lathe([(0, 1.45), (.60, 1.3), (.74, .5), (.94, .02)], 16, WB, .4), torus_mesh((0, .03, 0), .98, .055, 22, 5, GLD), torus_mesh((0, 1.74, 0), .15, .05, 10, 5, GLD, 1., rot('x', 90))]; m = grp(b, None, (0, .72, 0)); m += ledge(2.05, 1.2, -1.3, .18, SK, seed=3274) + ledge(1.75, .95, .16, .34, SKP, seed=3275)
    P1 = [bx((-1.42, 1.65, 0), (.17, 1.45, .17), SKP, faces='xXzZ'), bx((-1.42, .52, 0), (.26, .18, .26), SKP)]; m += P1 + turn(P1, None, (2.84, 0, 0)); m += [bx((0, 3.02, 0), (1.95, .15, .16), WR, ax=0), bx((0, 2.72, 0), (1.42, .07, .10), WR, ax=0)] + gable(4.7, .85, 3.85, .62, up=.42, mat=TIS, dens=.8, nu=11, nv=4, step=.5, rh=.17)
    m += [pole((.15, 1.25, 1.35), (.15, 1.25, 2.35), .10, .10, WD, 8, 0, .9, 2), torus_mesh((.15, 1.25, 1.42), .105, .02, 8, 4, GLD, 1., rot('x', 90)), pole((-.35, .1, 1.95), (.10, 2.1, 1.95), .05, .045, WR, 6, 0, .8, 2), pole((.65, .1, 1.95), (.20, 2.1, 1.95), .05, .045, WR, 6, 0, .8, 2), tube([(.15, 2.0, 1.95), (.15, 1.33, 1.95)], .018, 4, RP)]
    out('sunk_bell', m, 1024, 1.9, ao=.45, q=82, light=[0, 1.5, 1.4, '#7ff0e0', 9, 5], col=[1.75, 1.0], tall=True, aodist=.7, use='镇水铜钟(可敲：震慑/开水道)，正面与撞木 +Z')
@env
def sunk_tower():
    """半淹楼阁：底层只露窗楣，二层亮窗，重檐青瓦，微斜"""
    r = RS(3281); W, D = 3.1, 2.2; y1 = 1.15; GW = lattice('win_sk', 1.8, 5, 5, col=(.98, .80, .50), emi=(1., .62, .26), wood_=(.42, .16, .12)); m = []; xs = [-W, -1.05, 1.05, W]
    for (w, d, a0, a1, xs, zw) in ((W, D, -1.2, y1, [-W, -1.05, 1.05, W], .40), (W - .75, D - .65, y1 + .55, y1 + 2.95, [-W + .75, -.85, .85, W - .75], .80)):
        yc = (a0 + a1) / 2; hh = (a1 - a0) / 2
        for s in (-1, 1): m += [quad((0, yc, s * d), (s * w, 0, 0), (0, hh, 0), PLS, .7, 5, 3), quad((s * w, yc, 0), (0, 0, -s * d), (0, hh, 0), PLS, .7, 4, 3)]
        for a, b in zip(xs[:-1], xs[1:]): c = (a + b) / 2; hw = (b - a) / 2 - .16; m += [quad((c, a1 - .30 - zw, d + .03), (hw, 0, 0), (0, zw, 0), GW, 1.1)] + [bx((c, a1 - .30 - zw + q * (zw + .03), d + .04), (hw + .05, .045, .05), WR, faces='yYzZ', ax=0) for q in (-1, 1)]
        m += [quad((s * (w + .03), a1 - .30 - zw, 0), (0, 0, -s * (d - .5)), (0, zw, 0), GW, 1.1) for s in (-1, 1)] + [pole((x, a0, s * d), (x, a1, s * d), .12, .115, WR, 7, 0, .8, 2) for x in xs for s in (1, -1) if s > 0 or abs(x) > 1.2] + [bx((0, a1 - .08, d + .02), (w + .15, .11, .11), WR, ax=0)]
    m += hipskirt(W - .55, D - .45, y1 + .60, 1.05, .66, TIS, WD, .36, step=.6); y2 = y1 + 2.95; m += hipskirt(W - .75, D - .65, y2 + .36, .72, .40, TIS, WD, .40, step=.6); m += gable(W * 2 - 1.1, D - .35, y2 + 1.55, 1.15, up=.42, mat=TIS, dens=.7, nu=13, nv=6, step=.6, rh=.20) + [grid(np.array([[(s * (W - .80), lerp(y2 + .35, y2 + 1.5, t), a * (D - .65) * (1 - .95 * t)) for a in (-1, 0, 1)] for t in (0, 1)]), PLS, .7, False, s < 0) for s in (-1, 1)]
    m += [quad((0, y1 + 2.86, D - .52), (.62, 0, 0), (0, .24, .05), plaque('pq_yd', '幽都', base=(.10, .24, .34), ink=(1., .84, .44), worn=0.), 1.3)]; lm = lampion((-W - .35, y1 - .35, D + .45), 1.4, lit_paper('lamp_lit')); m += lm + turn(lm, None, (2 * W + .7, 0, 0)); m = grp(m, rot('z', 2.4) @ rot('x', 1.6), (0, -.05, 0)); out('sunk_tower', m, 1024, 3.8, ao=.5, q=80, light=[[0, 1.2, 3.2, '#ffb060', 14, 7], [0, 3.2, 2.6, '#ffb060', 6, 5]], col=[3.5, 2.6], tall=True, aodist=.9, use='半淹楼阁(地标/阻挡)，水面约 y=0，正面 +Z')
@env
def sunk_gate():
    """幽都石坊：半沉，净宽 3.6"""
    m = []; P1 = [bx((-2.1, 1.2, 0), (.24, 2.6, .24), SKP, faces='xXzZ', dens=.8)] + ledge(.46, .66, -1.4, .30, SK, -2.1, 0, seed=3291); m += P1 + turn(P1, None, (4.2, 0, 0)); m += [bx((0, 2.85, 0), (2.5, .20, .17), SKP), bx((0, 3.62, 0), (2.75, .16, .20), SKP), bx((0, 3.24, 0), (.85, .20, .09), SKP), quad((0, 3.24, .10), (.80, 0, 0), (0, .20, 0), plaque('pq_yd', '幽都', base=(.10, .24, .34), ink=(1., .84, .44), worn=0., marg=.08), 1.5)] + gable(6.2, .95, 4.42, .62, up=.46, mat=TIS, dens=.8, nu=11, nv=4, step=.5, rh=.2)
    lm = lampion((-1.35, 2.15, .1), 1.4, lit_paper('lamp_lit')) + [tube([(-1.35, 2.66, .1), (-1.35, 2.5, .1)], .012, 4, RP)]; m += lm + turn(lm, None, (2.7, 0, 0)); out('sunk_gate', m, 1024, 2.8, ao=.45, q=80, light=[0, 2.0, .7, '#ffb060', 10, 6], colliders=[[-2.1, 0, .46, .5], [2.1, 0, .46, .5]], tall=True, use='幽都石坊(区域入口)，净宽 3.6，匾朝 +Z')
@env
def sunk_moonwall():
    """月洞墙 4m：白墙青瓦，圆窗透光"""
    m = []; H = 2.35; R = .82; cy = 1.30; A = np.linspace(0, 2 * np.pi, 25); sq = lambda a: V(np.clip(np.cos(a) * 3, -1, 1) * 2., cy + np.clip(np.sin(a) * 3, -1, 1) * (H - cy if np.sin(a) > 0 else cy + 1.0), 0); X = np.array([sq(a) for a in A])
    for s in (-1, 1): m.append(grid(np.array([[V(lerp(np.cos(a) * R, x[0], t), lerp(cy + np.sin(a) * R, x[1], t), s * .16) for a, x in zip(A, X)] for t in (0, .5, 1)]), PLS, .9, False, s > 0)); 
    m += [quad((s * 2., (H - 1) / 2, 0), (0, 0, -s * .16), (0, (H + 1) / 2, 0), PLS, .6) for s in (-1, 1)] + [torus_mesh((0, cy, 0), R, .10, 24, 6, SKP, 1., rot('x', 90))] + ledge(2., .24, -1., .22, SK, seed=3301, dens=.8) + gable(4.0, .42, H + .28, .26, up=.0, mat=TIS, dens=.9, nu=9, nv=3, step=.4, orn=False, rh=.10)
    CB = flat('mwtw', ((.40, .16, .12), (.62, .26, .18), (.78, .40, .26)), 3302); m += [bx((x, cy, 0), (.022, np.sqrt(max(.01, R * R - x * x)) - .05, .022), CB, faces='xXzZ') for x in (-.5, -.2, .2, .5)] + [bx((0, cy + y, 0), (np.sqrt(R * R - y * y) - .05, .022, .022), CB, faces='yYzZ') for y in (-.35, .35)]; tuft([(-1.4, .18, .32), (1.3, .18, .3)], [G2_], RS(5), m, 4, .4, .4); out('sunk_moonwall', m, 512, 2.2, ao=.45, q=82, col=[2., .26], use='月窗墙 4m 模块(沿 X)，隔断视线与路线')
# ============================== 蛊母巢 ==============================
HV = glowbark('hv', ((.15, .08, .27), (.28, .15, .44), (.44, .26, .60), (.66, .46, .78)), (.42, 1., .52), 3401, .9, 1., .82); HVF = glowbark('hvf', ((.13, .08, .25), (.24, .14, .40), (.38, .24, .55)), (.42, 1., .52), 3403, .6, 1.2, .86)
def _egg(c):
    n = fbm(c.P, 3.0, 3, 3411); d1, d2, i = worley(c.P, 4.2, 3412); t = .50 + .35 * n + .30 * c.N[:, 1] - .15 * c.N[:, 2] + .1 * c.N[:, 0]; v = ss(.10, .03, d2 - d1); b = mix(ramp(t, ((.16, .42, .34), (.34, .70, .38), (.62, .92, .46), (.92, 1., .68))), (.36, .20, .52), v * .8); return dict(col=np.clip(b, 0, 1), rough=np.full(c.n, .30), h=-v * .012, emi=A3(.36, .95, .40) * ((1 - v) * np.clip(.20 + .55 * t, 0, .8))[:, None])
EGG = MT.reg('lf_egg', _egg); GOO = MT.reg('lf_goo', lambda c: (lambda t: dict(col=ramp(t, ((.12, .40, .30), (.26, .70, .34), (.56, .94, .42), (.90, 1., .66))), rough=np.full(c.n, .25), h=t * 0, emi=A3(.36, .95, .38) * (.25 + .6 * np.clip(t, 0, 1))[:, None]))(.42 + .75 * fbm(c.P + .25 * fbm(c.P, 2, 2, 3413)[:, None], 1.7, 3, 3414)))
CAPM = MT.reg('lf_capm', lambda c: (lambda d, t: (lambda sp: dict(col=mix(ramp(t, ((.34, .12, .46), (.56, .22, .62), (.80, .38, .74), (.98, .64, .84))), (.80, 1., .72), sp), rough=np.full(c.n, .55), h=sp * .02, emi=A3(.40, 1., .52) * (sp * .8)[:, None] + A3(.30, .08, .34) * (.25 * np.clip(t, 0, 1))[:, None]))(ss(.30, .26, d[0]) * (d[2] > .42) * (c.v > .10)))(worley(np.stack([(1.02 - c.v) * np.cos(c.u * 6.283), (1.02 - c.v) * np.sin(c.u * 6.283), c.u * 0], 1) * 3.6, 1., 3421), -.05 + .95 * c.v + .16 * np.cos(c.u * 6.283 * 9) * (1 - c.v) + .16 * fbm(np.stack([np.cos(c.u * 6.283), np.sin(c.u * 6.283), c.v * 2], 1), 1.6, 3, 3422))); GILL = MT.reg('lf_gill', lambda c: (lambda q: dict(col=ramp(.25 + .6 * q, ((.30, .62, .48), (.56, .92, .62), (.90, 1., .80))), rough=np.full(c.n, .7), h=q * .02, emi=A3(.36, 1., .52) * (.35 + .55 * q)[:, None]))(np.abs((c.u * 26) % 1 - .5) * 2)); STEM = flat('hstem', ((.44, .32, .58), (.66, .54, .76), (.88, .80, .92)), 3423, 2.5, .8, ((.30, .70, .60), .12))
def shroom(x, z, h, R, lean, yaw, m, ref):
    d = V(np.sin(yaw), 0, np.cos(yaw)) * lean; q = lathe([(.98, -.50), (1.05, -.40), (.92, -.17), (.55, -.03), (0, 0)], 16, CAPM, 1., 60); g = lathe([(.10, -.34), (.55, -.40), (.98, -.50)], 16, GILL, 1., 60); ks = [q, g]
    if ref: ks[0].share, ks[1].share = ref
    sc_ = np.diag([R, R * .85, R]); T = rot('y', np.degrees(yaw)) @ rot('x', lean * 14); [k.tf(sc_).tf(T, V(x, h, z) + d) for k in ks]; m += ks; m.append(tube([(x, -.1, z), (x + d[0] * .25, h * .4, z + d[2] * .25), (x + d[0], h - R * .30, z + d[2])], [R * .24, R * .15, R * .13], 8, STEM, .9, sub=2)); return ref or tuple(ks)
@env
def hive_mushroom():
    """巨菌伞：高 3.2，荧褶照明"""
    m = []; ref = shroom(0, 0, 3.2, 1.45, .35, .5, m, None); shroom(.95, .55, 1.75, .72, .2, 1.4, m, ref); shroom(-.75, .65, 1.15, .50, .2, -1., m, ref); shroom(.15, 1.1, .62, .30, .1, .2, m, ref); out('hive_mushroom', m, 1024, .9, ao=.35, q=84, light=[.1, 2.0, .6, '#7dff9a', 16, 7], col=.62, tall=True, sway=.02, aodist=.7, use='巨菌伞(主光源，高 3.2)')
@env
def hive_shrooms():
    r = RS(3431); m = []; ref = None
    for x, z, h, R in ((0, 0, .72, .34), (.36, .20, .46, .24), (-.34, .16, .54, .27), (.08, .42, .28, .16), (-.10, -.34, .36, .19), (.50, -.18, .24, .13)): ref = shroom(x, z, h, R, .08, r.rand() * 6.28, m, ref)
    out('hive_shrooms', m, 256, .5, ao=.3, q=86, light=[0, .7, .2, '#c77dff', 5, 3.5], use='小菌簇(铺路边，可实例化)')
def eggf(c, r, h, tilt=0., tr=0.):
    R = rot('x', tilt) @ rot('z', tr); c = np.asarray(c, float); return lambda P: (lambda Q: ell(Q, (0, h * .48, 0), (r, h * .52, r)) + .012 * np.cos(np.arctan2(Q[:, 0], Q[:, 2]) * 7) * ss(.5, 1., Q[:, 1] / h))((P - c) @ R)
def nestf(P, w, d, seed, h=.16): a = np.arctan2(P[:, 0] / w, P[:, 2] / d); k = 1 + .05 * np.sin(a * 5 + seed) + .045 * np.sin(a * 9 + seed * 2); return ell(P * np.stack([1 / k, k * 0 + 1, 1 / k], 1), (0, -.03, 0), (w, h, d)) - .03 * fbm(P, 3.5, 3, seed)
def tend(pts, r0, m, mat=None): m.append(tube(pts, [r0 * 1.5, r0, r0 * .7, r0 * .35][:len(pts)], 6, mat or HVF, .9, sub=2))
SPE = [(0, 0, .44, 1.20, 0, 0), (.66, .20, .32, .84, 8, -12), (-.60, .26, .35, .95, 10, 10), (.16, .70, .26, .62, 18, -4), (-.34, -.56, .28, .74, -14, 6)]
def nest(m, r, k=1.):
    m.append(sc(lambda P: nestf(P, 1.35, 1.15, 3, .18), (-1.8, -.05, -1.6), (1.8, .36, 1.6), .06, 380, HVF, .8))
    for i in range(7): a = i * .9 + .3; tend([(np.sin(a) * 1.4, .0, np.cos(a) * 1.25), (np.sin(a + .2) * .95, .16, np.cos(a + .2) * .9), (np.sin(a + .5) * .62, .28, np.cos(a + .5) * .58), (np.sin(a + .6) * .42, .52 * k, np.cos(a + .6) * .40)], .05, m)
@env
def hive_eggs(): r = RS(3441); m = [sc(eggf((x, .04, z), a, h, t, u), (x - a - .2, -.03, z - a - .25), (x + a + .2, h + .14, z + a + .25), .03 + .014 * a, int(150 + 260 * a), EGG, 1.1) for x, z, a, h, t, u in SPE]; nest(m, r); out('hive_eggs', m, 512, 1.0, ao=.3, q=84, light=[0, 1.7, .9, '#8dff7a', 6, 4.5], col=.95, use='卵囊簇·整(可击破/到时孵化)')
@env
def hive_eggs_burst():
    r = RS(3451); m = []; PH = lambda P, i: np.arctan2(P[:, 0], P[:, 2]) + i
    for i, (x, z, a, h, t, u) in enumerate(SPE):
        f0 = eggf((x, .04, z), a, h, t, u); cut = h * (.42 + .05 * (i % 3)); f = lambda P, f0=f0, a=a, x=x, z=z, cut=cut, i=i: (lambda an: np.maximum(np.maximum(f0(P), -(f0(P) + .045)), P[:, 1] - cut - .11 * np.abs(((an * 7 / 6.283 + .3 * np.sin(an * 2 + i)) % 1) * 2 - 1)))(np.arctan2(P[:, 0] - x, P[:, 2] - z)); m += [sc(f, (x - a - .15, -.03, z - a - .15), (x + a + .15, cut + .2, z + a + .15), .026, int(220 + 260 * a), EGG, 1.), lathe([(a * .88, .20), (0, .22)], 9, GOO, 1.).tf(None, (x, 0, z))]
    nest(m, r, .5); m.append(sc(lambda P: nestf(P - V(.35, 0, 1.25), .72, .50, 8, .10), (-.7, -.02, .5), (1.4, .16, 2.0), .045, 160, GOO, .8)); out('hive_eggs_burst', m, 512, 1.0, ao=.3, q=84, light=[0, .9, .8, '#8dff7a', 1.5, 3], use='卵囊簇·破(同位替换，可走)')
def _lobe(a, seed): return 1 + .05 * np.sin(a * 5 + seed) + .045 * np.sin(a * 9 + seed * 2) + .03 * np.sin(a * 3 - seed)
def _pool(c):
    """毒液：深处墨绿，近岸转亮，岸线一圈泡沫；弯弯的流纹"""
    x, z = c.P[:, 0] / 1.90, c.P[:, 2] / 1.70; a = np.arctan2(x, z); R = np.hypot(x, z) / _lobe(a, 5); w = fbm(c.P, 1.2, 3, 3465); t = np.clip(R ** 1.6 + .16 * w, 0, 1); b = ramp(t * .92, ((.05, .20, .20), (.08, .34, .26), (.18, .56, .30), (.46, .84, .38)), .45); sw = np.abs(((R * 3.2 + a / 3.1416 + w * 1.1) % 1) - .5); ln = ss(.05, .02, sw) * ss(.12, .35, R) * ss(-.15, .15, fbm(c.P, 2.6, 2, 3466)); foam = ss(.86, .90, R + .05 * fbm(c.P, 7, 2, 3467)); b = mix(b, (.62, .92, .46), ln * .6); b = mix(b, (.88, 1., .70), foam * .9); return dict(col=np.clip(b, 0, 1), rough=np.full(c.n, .12), h=ln * .004, emi=A3(.34, .92, .38) * (.10 + .34 * t + .20 * ln + .35 * foam)[:, None])
@env
def hive_pool():
    """毒潭 R1.7：凹在肉质唇沿里的毒液，踩入中毒"""
    r = RS(3461); POOL = MT.reg('lf_pool', _pool); BUB = MT.reg('lf_bub', lambda c: (lambda t: dict(col=ramp(t, ((.16, .50, .30), (.42, .84, .42), (.82, 1., .62), (1., 1., .92))), rough=np.full(c.n, .1), h=c.u * 0, emi=A3(.34, .92, .38) * (.5 * t)[:, None]))(np.clip(.25 + .45 * c.N[:, 1] - .35 * c.N[:, 0] - .2 * c.N[:, 2], 0, 1)))
    def rim(P): a = np.arctan2(P[:, 0] / 1.90, P[:, 2] / 1.70); k = _lobe(a, 5); q = np.hypot(P[:, 0] / 1.90, P[:, 2] / 1.70) / k; lip = np.hypot((q - 1.07) * 1.8 * .85, (P[:, 1] - .05 - .05 * np.sin(a * 7 + 1)) * 1.) - .17; return smin(lip, np.maximum(np.hypot((q - 1.22) * 1.8 * .55, P[:, 1] * 1.2) - .16, 0 - P[:, 1] - .1), .10) - .03 * fbm(P, 4., 3, 3462)
    m = [sc(rim, (-2.9, -.06, -2.7), (2.9, .42, 2.7), .062, 1100, HVF, .8)]; an = np.linspace(0, 6.2832, 41); m.append(faceup(grid(np.array([[(np.sin(q) * s * 1.98 * _lobe(q, 5), .10, np.cos(q) * s * 1.78 * _lobe(q, 5)) for q in an] for s in (.001, .45, .8, 1.)]), POOL, 1.2)))
    for x, z, s in ((.4, .3, .17), (.62, .42, .09), (-.6, .5, .12), (.1, -.6, .14), (-.05, -.42, .07), (-1.0, -.2, .09), (1.0, -.35, .10)): m.append(lathe([(s, 0), (s * .92, s * .42), (s * .55, s * .8), (0, s * .95)], 10, BUB, 1., 180).tf(None, (x, .10, z)))
    ref = None
    for x, z, h, R in ((-1.75, 1.15, .52, .22), (-2.0, .85, .34, .15), (-1.45, 1.5, .28, .12), (1.95, -.95, .44, .19), (1.7, -1.25, .28, .13)): ref = shroom(x, z, h, R, .06, r.rand() * 6.28, m, ref)
    for i in range(6): a = i * 1.05 + .5; k = _lobe(a, 5); tend([(np.sin(a) * 2.5 * k, -.03, np.cos(a) * 2.3 * k), (np.sin(a + .12) * 2.1 * k, .20, np.cos(a + .12) * 1.9 * k), (np.sin(a + .2) * 1.72 * k, .20, np.cos(a + .2) * 1.55 * k), (np.sin(a + .25) * 1.5 * k, .06, np.cos(a + .25) * 1.36 * k)], .055, m)
    out('hive_pool', m, 1024, 1.8, ao=.35, q=84, light=[0, .6, 0, '#8dff7a', 9, 5], trap='poison', use='毒潭 R1.7(地面危险区，逼走位)')
# ---------- 九婴祭池 ----------
NINE = ('w', 'p', 'f', 'f', 'p', 'w', 'p', 'w', 'f'); ELC = dict(w=((.06, .26, .44), (.12, .50, .70), (.40, .84, .94), (.86, 1., 1.)), f=((.40, .08, .10), (.74, .20, .08), (1., .50, .16), (1., .88, .48)), p=((.08, .26, .20), (.18, .52, .26), (.48, .84, .34), (.90, 1., .62))); ELE = dict(w=(.25, .75, 1.), f=(1., .42, .12), p=(.40, .95, .34))
def _liq(k, seed): return MT.reg(f'lf_liq{k}', lambda c: (lambda w: (lambda t, l: dict(col=mix(ramp(t, ELC[k], .4), ELC[k][3], l * .30), rough=np.full(c.n, .15), h=l * .004, emi=A3(*ELE[k]) * (.08 + .24 * np.clip(t, 0, 1) + .12 * l)[:, None]))(np.clip(.38 + .6 * w, 0, .99), ss(.05, .02, np.abs(((w * 3 + c.P[:, 0] * .4) % 1) - .5))))(fbm(c.P + .3 * fbm(c.P, 1.2, 2, seed)[:, None], 1.1, 3, seed + 1)))
def _altar(c):
    """祭台面(40° 一瓣)：骨白环纹、放射血槽，暗紫石底压低，不抢预警圈"""
    x, z = c.P[:, 0], c.P[:, 2]; R = np.hypot(x, z); a = np.degrees(np.arctan2(x, z)); a = (a + 20) % 40 - 20; n = fbm(c.P, 1.6, 3, 3502); b = ramp(.40 + .45 * n + .06 * np.sin(R * 9), ((.19, .13, .27), (.25, .18, .34), (.33, .25, .42), (.42, .34, .50)), .25); s = R * np.radians(a); g = np.maximum(ss(.10, .06, np.abs(s)) * (R > 1.9) * (R < 2.9), ss(.05, .03, np.abs(R - 2.05 - .05 * np.cos(np.radians(a) * 27)))); g = np.maximum(g, ss(.04, .02, np.abs(np.abs(s) - .55 * np.sin(np.clip((R - 2.05) / 2.5, 0, 1) * np.pi) ** .8)) * (R > 2.1) * (R < 4.5)); bone = np.maximum(ss(.05, .035, np.abs(R - 4.56)), ss(.05, .035, np.abs(R - 5.62))); jt = ss(.02, .01, np.abs(np.abs(a) - 20) * np.pi / 180 * R) * (R > 1.9); b = mix(b, (.10, .07, .16), np.maximum(g * .9, jt * .8)); b = mix(b, (.80, .72, .66), bone * .8); return dict(col=np.clip(b, 0, 1), rough=np.full(c.n, .6), h=-g * .02 - jt * .012 + bone * .01, emi=A3(.60, .24, .80) * (g * .30)[:, None])
@env
def hive_altar():
    """九首祭池：中央巢座，九口颈井按水/毒/火上色(与九婴九首方位一致)，外圈九弯新月弧对应九口井(压暗，不抢预警色)"""
    r = RS(3501); AM = MT.reg('lf_altar', _altar); Y = .10; L = {k: _liq(k, 3510 + i * 5) for i, k in enumerate('wpf')}; L.update({k + '2': MT.reg('lf_liqd' + k, (lambda b0: lambda c: (lambda o: dict(o, col=mix(o['col'] * .5, (.24, .16, .34), .55), emi=o['emi'] * 0))(b0(c)))(MATS['lf_liq' + k])) for k in 'wpf'}); A = np.radians(np.linspace(-20, 20, 9)); seg = lambda R0, R1, y0, y1, mt, d=1.: faceup(grid(np.array([[(np.sin(q) * R_, y_, np.cos(q) * R_) for q in A] for R_, y_ in zip(np.linspace(R0, R1, 3), np.linspace(y0, y1, 3))]), mt, d, False, False))
    S1_ = [seg(.02, 4.62, Y, Y, AM, 1.2), seg(4.60, 5.60, Y, Y, AM, 1.), seg(5.59, 5.9, Y, -.05, AM)]; W_ = lathe([(1.02, 0), (.98, .15), (.88, .17), (.80, .08), (.78, .02)], 20, flat('bone_', ((.42, .34, .44), (.62, .54, .58), (.82, .76, .72), (.94, .90, .82)), 3503, 3.), 1.); m = []; wl = {}
    for i, k in enumerate(NINE):
        T = rot('y', 40 * i); m += S1_ if i == 0 else turn(S1_, T); q = W_ if i == 0 else inst(W_, None, None); 
        if i == 0: W0 = W_; W_.tf(None, (0, Y, 3.7)); m.append(W_)
        else: m.append(inst(W0, T))
        d = faceup(grid(np.array([[(np.sin(a) * s, Y + .05, np.cos(a) * s) for a in np.linspace(0, 6.2832, 17)] for s in (.001, .5, .82)]), L[k], 1.1)).tf(T, T @ V(0, 0, 3.7))
        if k in wl: d.share = wl[k]
        else: wl[k] = d
        m.append(d)
    aw = np.radians(np.linspace(-17, 17, 25)); hw = .30 * np.cos(np.linspace(-1, 1, 25) * np.pi / 2) ** .6; ar = {}
    for i, k in enumerate(NINE):  # 每口井外一弯新月弧，两端收尖
        c_ = 5.02 + .12 * np.cos(np.linspace(-1, 1, 25) * np.pi / 2); q = faceup(grid(np.array([[(np.sin(a) * (c + e * h), Y + .03, np.cos(a) * (c + e * h)) for a, h, c in zip(aw, hw, c_)] for e in (-1, 0, 1)]), L[k + '2'], 1.1)).tf(rot('y', 40 * i))
        if k in ar: q.share = ar[k]
        else: ar[k] = q
        m.append(q)
    f = lambda P: (lambda R, a: np.minimum(torus(P * V(1, 1.2, 1), (0, .06, 0), 1.72, .20 + .05 * np.sin(a * 9 + P[:, 1] * 6)) , np.maximum(R - 1.7, np.abs(P[:, 1] - .06) - .12)))(np.hypot(P[:, 0], P[:, 2]), np.arctan2(P[:, 0], P[:, 2])) - .03 * fbm(P, 4, 3, 3505); m.append(sc(f, (-2.1, -.02, -2.1), (2.1, .50, 2.1), .06, 900, HVF, .9))
    out('hive_altar', m, 1024, 5.6, ao=.35, q=84, light=[[0, 6.5, .5, '#b99cff', 44, 15]], walk=.10, use='九首祭池 R5.6(九婴场中央，可走，几乎平)：中央巢座 R1.7；颈井在 R3.7、方位 i×40°，水/毒/火三色与九首一一对应')
@env
def hive_veins():
    """祭池菌脉：贴地的菌丝从祭池边向外放射、分叉、渐细。只有薄薄一层，不挡视线不绊脚"""
    r = RS(3551); VD = flat('veind_', ((.16, .09, .26), (.22, .13, .34), (.28, .17, .42)), 3552, 3.); VL = flat('veinl_', ((.36, .26, .58), (.46, .34, .70), (.58, .46, .80)), 3553, 5., emi=((.55, .42, .95), .10)); m = []
    def rib(a, R0, R1, w, bend, y, mt, n):
        t = np.linspace(0, 1, n); an = a + bend * t ** 1.4 + .035 * np.sin(t * 9 + a * 7) * t; R_ = R0 + (R1 - R0) * t; P = np.stack([np.sin(an) * R_, np.full(n, y), np.cos(an) * R_], 1); T = np.gradient(P, axis=0); N = np.stack([-T[:, 2], T[:, 0] * 0, T[:, 0]], 1); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9; h = (w * (1 - t) ** .8 + .008)[:, None]; m.append(faceup(grid(np.array([P - N * h, P + N * h]), mt, .8))); return an, R_
    for i in range(18):
        a = np.radians(i * 20 + 10 + r.uniform(-4, 4)); R1 = r.uniform(11.6, 14.4); b = r.uniform(-.30, .30); an, R_ = rib(a, 5.5, R1, r.uniform(.34, .52), b, .012, VD, 14); rib(a, 5.5, R1 - .6, r.uniform(.07, .11), b, .026, VL, 16)
        for q in range(r.randint(2, 4)):
            j = r.randint(3, 9); s_ = 1 if q % 2 else -1; L_ = r.uniform(2., 4.2); b2 = s_ * r.uniform(.14, .34); e = min(R_[j] + L_, 14.6); rib(an[j], R_[j], e, r.uniform(.14, .24), b2, .010, VD, 9); rib(an[j], R_[j], e - .3, r.uniform(.03, .055), b2, .024, VL, 10)
    out('hive_veins', m, 1024, 14.6, ao=0, q=80, ground=False, walk=.02, use='祭池菌脉 R5.5–14.6(九婴场贴地纹，厚 2cm，套在 hive_altar 外、同一原点)：暗纹打底、亮丝描线，不挡视线')
CLOTH = [flat(f'swad{i}', p, 3520 + i, 4., emi=(p[1], .28)) for i, p in enumerate((((.62, .16, .16), (.84, .28, .20), (.96, .50, .32)), ((.80, .56, .20), (.94, .74, .32), (1., .90, .56)), ((.24, .40, .60), (.40, .60, .78), (.68, .84, .92))))]
@env
def hive_cradle():
    """九摇篮母巢：拱起的巢肋下挂着九只旧摇篮，亮着人间的灯火。首领场北侧背景"""
    r = RS(3531); ribs = []
    for i, x in enumerate((-4.1, -2.5, -.9, .9, 2.5, 4.1)): h = 4.6 + 1.3 * np.cos(x * .32); ribs.append([(x * 1.05, -.2, -.2), (x * 1.15, h * .45, -.9), (x * .85, h * .85, -.5), (x * .55, h, .55), (x * .40, h * .93, 1.35)])
    def f(P):
        d = ell(P, (0, -.1, -.9), (5.0, 1.0, 1.1))
        for q in ribs: d = smin(d, path(P, catmull(np.array(q, float), np.linspace(0, 1, 9)), np.interp(np.linspace(0, 1, 9), (0, .5, 1), (.46, .27, .10)), .05), .28)
        d = smin(d, path(P, [(-4.4, 2.2, -.9), (-2., 2.9, -1.0), (0, 3.2, -1.1), (2., 2.9, -1.0), (4.4, 2.2, -.9)], [.22, .30, .34, .30, .22], .05), .25); return d - .05 * fbm(P, 2.2, 3, 3532)
    m = [sc(f, (-5.6, -.05, -2.3), (5.6, 6.4, 2.0), .10, 3000, HV, .7)]; WK = flat('wick_', ((.44, .28, .16), (.66, .46, .24), (.84, .66, .38)), 3533, 7., emi=((1., .55, .25), .16)); GLO = flat('glow_', ((1., .62, .24), (1., .84, .48)), 3, emi=((1., .55, .20), 1.0)); K = {}
    P_ = [(-3.4, 2.5, .55), (-2.35, 3.3, .95), (-1.45, 2.1, 1.15), (-.75, 3.6, 1.05), (.15, 2.6, 1.35), (.95, 3.7, 1.0), (1.75, 2.2, 1.15), (2.55, 3.2, .9), (3.5, 2.5, .55)]
    for i, (x, y, z) in enumerate(P_):
        ps = [lathe([(.10, -.26), (.30, -.22), (.42, -.02), (.44, .06), (.40, .06), (.34, -.08)], 10, WK, 1.).tf(None, None, V(1.45, 1, .85)), grid(np.array([[(-.60 + .34 * np.sin(t), .02 + .46 * np.sin(q) * np.cos(t * .5), .37 * np.cos(q)) for q in np.linspace(0, np.pi, 7)] for t in (0, .7, 1.3)]), WK, 1., False, True), lathe([(0, .0), (.10, .03), (.09, .10), (0, .13)], 7, GLO, 1.).tf(None, None, 1.7).tf(None, (-.34, .0, 0))]; cl = lathe([(.38, .02), (.30, .10), (0, .15)], 10, CLOTH[i % 3], 1.).tf(None, (.14, 0, 0), V(1.1, 1, .8)); ps = [dbl(q) if j == 1 else q for j, q in enumerate(ps)] + [cl]; T = rot('y', r.uniform(-30, 30)) @ rot('z', r.uniform(-9, 9))
        for j, q in enumerate(ps):
            key = j if j < 3 else 3 + i % 3
            if key in K: q.share = K[key]
            else: K[key] = q
            q.tf(T, (x, y, z)); m.append(q)
        top = 4.6 + 1.0 * np.cos(x * .32) - .1; m += [tube([T @ V(s * .55, .05, 0) + V(x, y, z), (x * .9, max(top, y + .8), z * .7)], .020, 4, WK, .5) for s in (-1, 1)]
    out('hive_cradle', m, 1024, 4.6, ao=.4, q=82, light=[[0, 2.6, 4.2, '#ffb060', 26, 11]], col=[4.4, 1.2], tall=True, aodist=.8, use='九摇篮母巢(九婴场北侧背景，宽 10 高 6)，正面 +Z')
@env
def hive_wall():
    """巢壁 4m：沿 X，高 3.3，正面 +Z，壁龛嵌荧卵"""
    H3 = ((-1.15, 1.75, .36), (.42, 2.25, .28), (1.22, 1.25, .38), (-.25, 1.0, .24))
    def f(P):
        top = 3.10 + .26 * np.sin(P[:, 0] * np.pi / 2 + 1) ; d = box(P, (0, 1.4, -.05), (2.05, 1.9, .34), .12); d = smax(d, P[:, 1] - top, .18); d = smin(d, ell(P, (0, .0, .25), (2.6, .45, .55)), .25); a = P[:, 0] / .8 + .18 * np.sin(P[:, 1] * 1.6); r_ = np.abs((a - np.floor(a)) - .5); d = d - .15 * ss(.36, .0, r_) * ss(-.6, .2, P[:, 2])
        for x, y, s in H3: d = smin(d, torus(P, (x, y, .42), s, .09, 2), .10); d = smax(d, -ell(P, (x, y, .52), (s * .85, s * .85, .30)), .05)
        return np.maximum(d - .04 * fbm(P, 2.2, 3, 3471), np.abs(P[:, 0]) - 2.0)
    m = [sc(f, (-2.06, -.05, -.7), (2.06, 3.7, 1.0), .066, 1700, HV, .8)] + [sc(eggf((x, y - s * .78, .34), s * .66, s * 1.55), (x - s, y - s * 1.2, .34 - s), (x + s, y + s * 1.1, .4 + s), .04, 130, EGG, 1.) for x, y, s in H3]; out('hive_wall', m, 1024, 2.1, ao=.4, q=80, light=[0, 1.6, 1.1, '#8dff7a', 5, 4], col=[2.0, .5], tall=True, aodist=.7, use='巢壁 4m 模块，双面可看，正面 +Z；与 dun 套件同网格')
@env
def hive_wall_low(): f = lambda P: np.maximum(smin(smin(ell(P, (-1.2, -.05, 0), (1.2, .85, .50)), ell(P, (.2, -.05, .05), (1.1, .66, .46)), .3), ell(P, (1.35, -.05, 0), (1.1, .90, .50)), .3) - .05 * fbm(P, 3, 3, 3475), np.abs(P[:, 0]) - 2.); m = [sc(f, (-2.06, -.05, -.8), (2.06, 1.1, .8), .062, 620, HV, .8)]; ref = shroom(-.45, .42, .62, .22, .1, .2, m, None); shroom(-.15, .50, .40, .15, .1, 1.2, m, ref); shroom(1.0, .55, .50, .18, .1, 0, m, ref); out('hive_wall_low', m, 512, 2.1, ao=.35, q=82, col=[2.0, .42], use='巢壁·近侧矮段(屏幕下方)')
def pier(name, H, use, tris, tall):
    def f(P): R = np.hypot(P[:, 0], P[:, 2]); a = np.arctan2(P[:, 0], P[:, 2]); y = P[:, 1] / H; w = .46 + .34 * ss(.35, -.05, y) ** 2 + .24 * ss(.6, 1.05, y) * tall; return smax((R - w * (1 + .14 * np.sin(a * 5 + P[:, 1] * 1.5))) * .8, P[:, 1] - H, .16) - .04 * fbm(P, 2.6, 3, 3481)
    m = [sc(f, (-1.05, -.05, -1.05), (1.05, H + .15, 1.05), .062, tris, HV, .8)]; out(name, m, 512, .7, ao=.4, q=82, col=[.5, .5], tall=tall, use=use)
@env
def hive_pier(): pier('hive_pier', 3.65, '巢柱：墙角/丁字接点(4m 网格顶点)，也可独立立柱', 800, True)
@env
def hive_pier_low(): pier('hive_pier_low', 1.15, '近侧矮墙接点', 320, False)
@env
def hive_arch():
    """巢门：净宽 2.4，跨 4m 格"""
    def f(P): Q = np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1); d = smin(ell(Q, (1.75, .1, 0), (.55, .9, .75)), path(Q, [(1.72, .5, 0), (1.85, 1.6, 0), (1.55, 2.7, 0), (.8, 3.4, 0), (0, 3.62, 0)], [.46, .36, .32, .30, .28], .05), .2); a = np.arctan2(Q[:, 0], Q[:, 1] - 1.2); return d - .07 * ss(.4, 0, np.abs((a * 3.2) % 1 - .5)) - .04 * fbm(P, 3, 3, 3491)
    m = [sc(f, (-2.4, -.05, -.95), (2.4, 4.1, .95), .075, 1700, HV, .8)]
    for i, (x, l) in enumerate(((-1.0, .7), (-.5, 1.05), (.1, .6), (.65, .95), (1.1, .5))): y = 3.35 - .42 * x * x; tend([(x, y, .0), (x + .03, y - l * .5, .04), (x - .02, y - l, .0), (x, y - l * 1.15, .02)], .05, m); m.append(lathe([(0, -.13), (.09, -.08), (.11, 0), (.07, .09), (0, .14)], 7, EGG, 1.).tf(None, (x, y - l * 1.2, .02)))
    out('hive_arch', m, 1024, 2.2, ao=.4, q=82, light=[0, 2.4, .5, '#8dff7a', 9, 5], colliders=[[-1.72, 0, .5, .55], [1.72, 0, .5, .55]], tall=True, use='巢门(4m 格)，净宽 2.4，垂挂荧卵')
if __name__ == '__main__': run(E_)
