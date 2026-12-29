"""地牢套件(镇魂古墓/秘境共用)。网格 4m；墙段沿 X、厚 .8、高 3.4；接点用 dun_pier。 run.sh env_dungeon.py [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_lib import *
from env_town import chain, COAL, WICK, WATER
E_ = {}
def env(f): E_[f.__name__] = f; return f
IR = MT.metal('ironr', (.115, .105, .10), wear=(.30, .27, .24), patina=(.17, .075, .04), rough=.62); H, T = 3.4, .40; TS = (.215, .222, .232)
TW = stone('tw', TS, moss=.10, mosscol=(.10, .13, .09), seed=701, carve=joints(.95, .46, .016, .95), lichen=.18, crack=.9); TB = stone('tb', (.25, .255, .26), moss=.06, seed=703, lichen=.15, scale=1.3); TK = stone('tk', (.085, .088, .095), moss=.0, seed=705, lichen=.05); CL_ = MT.metal('dbronze', (.24, .20, .12), wear=(.56, .45, .26), patina=(.13, .27, .22), art=CLOUD, arts=.07, artd=.003)
BONE = MT.reg('bone', lambda c: (lambda n, n2: dict(col=mix(np.array([.43, .40, .325]) * (1 + .3 * n + .2 * n2)[:, None], (.10, .08, .06), np.clip(ss(.11, .05, c.P[:, 1] - .05 * n2) * .85 + np.maximum(c.cav, 0) * .9 + ss(.1, .5, n) * .5 - np.clip(c.cv, 0, 1) * .3, 0, .9)), rough=np.full(c.n, .75), h=n2 * .002))(fbm(c.P, 7, 4, 711), fbm(c.P, 40, 3, 712)))
def coflid(y, w, rows, mat):
    """棺顶盖板：略出檐的平板"""
    Q = np.array([[(a * w * k * 1.06, y + .05, z * 1.06) for a in (-1, -.33, .33, 1)] for z, k in rows]); t = grid(Q, mat, 1.1, False, True, 20); planks_attr(t, 0, 9); e = np.concatenate([Q[0][::-1], Q[1:, 0], Q[-1][1:], Q[1:-1][::-1, -1]]); e = np.concatenate([e, e[:1]]); r = grid(np.array([e, e - V(0, .09, 0)]), mat, .9, False, True, 20); planks_attr(r, 0, 9); return join([t, r])
def skull(c, s=1., R=None):
    def f(P):
        q = (P - np.asarray(c, float)) / s; q = q if R is None else q @ R; q = mirX(q); d = ell(q, (0, .02, -.02), (.075, .075, .095)); d = smin(d, box(q, (0, -.055, .045), (.035, .035, .035), .015), .02); d = smax(d, -ell(q, (.030, -.005, .080), (.020, .018, .035)), .008); d = smax(d, -ell(q, (0, -.035, .088), (.009, .014, .02)), .004); return d * s
    return f
def carve_band(y0, y1, seed=1, art=KEY, sz=None):
    def f(c): sz_ = sz or (y1 - y0); q = motif(art, np.where(np.abs(c.N[:, 0]) > .7, c.P[:, 2], c.P[:, 0]) / sz_, (y1 - c.P[:, 1]) / sz_); return q * (c.P[:, 1] > y0) * (c.P[:, 1] < y1) * (np.abs(c.N[:, 1]) < .5)
    return f
BD = stone('bandst', (.26, .265, .27), moss=.04, seed=707, lichen=.1, carve=carve_band(2.52, 2.86)); BD2 = stone('bandst2', (.26, .265, .27), moss=.04, seed=708, lichen=.1, carve=carve_band(.62, .86))
def wallface(xs, ys, z, mat, dens=.8, f=None):
    Q = np.array([[(x, y, z + (f(x, y) if f else 0)) for x in xs] for y in ys]); return grid(Q, mat, dens)
def mirr(m): return R180(m)
def wall_std(mat=None, L=2., band=True, both=True, seed=1):
    X = np.linspace(-L, L, 5); mat = mat or TW; r = RS(seed); A = [wallface(X, (.36, 1.4, 2.5), T, mat), wallface(X, (2.5, 2.52, 2.86, 2.88), T, BD if band else TW, .9, lambda x, y: .05 if 2.51 < y < 2.87 else 0), wallface(X, (2.88, 3.12), T, TW, .8), wallface(X, (3.12, 3.14, H - .03, H), T, TB, .8, lambda x, y: .07 if 3.13 < y < H - .01 else .0), wallface(X, (-.08, .30, .36), T, TB, .8, lambda x, y: .09 if y < .33 else 0.)]
    A += [bx((x, 1.43, T + .03), (.17, 1.09, .06), TB, faces='xXZ', dens=.8) for x in (-L + .02 + .15, L - .17)] if L > 1 else []
    m = A + (mirr(A) if both else []); m.append(quad((0, H, 0), (L, 0, 0), (0, 0, -T - .07), TK, .5, 5, 3)); m += [quad((s * L, H / 2, 0), (0, 0, -s * T), (0, H / 2, 0), TW, .5) for s in (-1, 1)]; return m
def cap_edge(L=2.): return []
@env
def dun_wall():
    m = wall_std(seed=1); out('dun_wall', m, 512, 2., col=[2., .45], use='墓墙直段 4m，双面')
def mural(c):
    """剥落壁画：飞天飘带、莲花、烬日，敦煌配色"""
    x = c.P[:, 0]; y = c.P[:, 1]; n = fbm(c.P, 2.2, 5, 721); n2 = fbm(c.P, 14, 4, 722); n3 = fbm(c.P, 60, 2, 723); b = np.array([.40, .33, .245]) * (1 + .25 * n + .15 * n2)[:, None]; oc, gn, bl, rd, bk_ = (.36, .20, .115), (.17, .285, .23), (.115, .175, .235), (.34, .085, .055), (.075, .06, .055)
    sun = np.hypot(x - .85, y - 1.92); b = mix(b, rd, ss(.33, .30, sun)); ray = (np.sin(np.arctan2(y - 1.92, x - .85) * 16) > .1) * (sun > .37) * (sun < .52 + .05 * np.sin(np.arctan2(y - 1.92, x - .85) * 8)); b = mix(b, oc, ray * .9)
    for k, (cx, cy, s, col) in enumerate(((-.95, 1.72, 1., gn), (.0, 1.15, -.8, bl))):       # 飞天：身+飘带
        for j in range(5): t = (x - cx) * np.sign(s); yy = cy + .16 * np.sin(t * 3.2 + j * .55 + k) + (j - 2) * .085 * (1 + t * .8) + .10 * t; w = .030 * np.clip(1.2 - np.abs(t) * .75, 0, 1); d = np.abs(y - yy) / np.maximum(w, 1e-3); b = mix(b, (col, oc, gn, rd, (.45, .38, .27))[j] if k == 0 else (bl, rd, oc, gn, (.45, .38, .27))[j], ss(1., .75, d) * (np.abs(t) < 1.1)); b = mix(b, bk_, ss(.3, .1, np.abs(d - 1)) * (np.abs(t) < 1.1) * .7)
        p = np.hypot((x - cx + .05) / .10, (y - cy - .20) / .12); b = mix(b, (.50, .40, .30), ss(1., .9, p)); hl = np.hypot(x - cx + .05, y - cy - .22); b = mix(b, (gn, rd)[k], ss(.02, .012, np.abs(hl - .20))); b = mix(b, bk_, ss(1., .85, np.hypot((x - cx + .05) / .085, (y - cy - .31) / .075))); tr = np.hypot((x - cx - .02 * s) / .11, (y - cy) / .15); b = mix(b, oc, ss(1., .9, tr)); b = mix(b, bk_, ss(.12, .04, np.abs(tr - 1)) * .7)
    for i in range(5): lx = -1.5 + i * .75; q = np.hypot((x - lx) / .30, (y - .62) / .22); a = np.arctan2(x - lx, y - .55); pt = ss(1., .93, q / (.72 + .28 * np.abs(np.cos(a * 4)))); b = mix(b, (rd, bl)[i % 2], pt * (y > .50)); b = mix(b, bk_, ss(.10, .03, np.abs(q / (.72 + .28 * np.abs(np.cos(a * 4))) - 1)) * (y > .5) * .8)
    b = mix(b, bk_, ss(.02, .012, np.minimum(np.abs(y - .46), np.abs(y - 2.42)))); b = b * (1 + .25 * n2 + .1 * n3)[:, None]; pe = ss(.10, .16, n * .9 + n2 * .22 - .10 + .35 * ss(.9, .3, y)); st = MATS['tw'](c); b2 = mix(b, st['col'], pe); ed = pe * (1 - ss(.16, .26, n * .9 + n2 * .22 - .10 + .35 * ss(.9, .3, y))); b2 = b2 * (1 - .55 * ed)[:, None]; b2 = mix(b2, (.05, .045, .04), ss(.2, .6, fbm(c.P, 1.4, 4, 724)) * .6); return dict(col=b2, rough=np.full(c.n, .9), h=lerp(n2 * .002, st['h'] - .012, pe))
@env
def dun_wall_mural(): m = wall_std(MT.reg('mural', mural), seed=2); out('dun_wall_mural', m, 1024, 2., q=78, col=[2., .45], use='壁画墙 4m，双面同画')
@env
def dun_wall_broken():
    """塌墙：中段塌落可见后方，下留半墙与碎石"""
    r = RS(731); X, top = stepped(np.linspace(-2, 2, 9), np.array([3.4, 3.4, 2.7, 1.75, 1.1, .95, 1.45, 2.35, 2.55]), .46, 733, .08); top[:2] = 3.4; Z = lambda s: np.array([[(x, lerp(-.08, tp, t), s * (T + (.09 if t < .1 else 0) - .10 * t ** 6)) for x, tp in zip(X, top)] for t in (0, .1, .12, .45, .8, 1)]); A = grid(Z(1), TW, .8); B = grid(Z(-1), TW, .5, False, True); cp = np.array([[(x, tp + (.0 if z else .03), z * (T - .10)) for x, tp in zip(X, top)] for z in (1, 0, -1)]); m = [A, B, grid(cp, TB, .8)] + [quad((s * 2, top[0 if s < 0 else -1] / 2, 0), (0, 0, -s * T), (0, top[0 if s < 0 else -1] / 2, 0), TW, .4) for s in (-1, 1)]
    q = [rockf((r.uniform(-1.4, 1.6), .08 + .10 * r.rand(), T + .15 + .8 * r.rand() ** 1.5), (r.uniform(.14, .34), r.uniform(.12, .22), r.uniform(.14, .28)), 732 + i, 9, lo=.45, hi=.75) for i in range(15)] + [rockf((r.uniform(-1, 1), .06, -T - .1 - .5 * r.rand()), (.2, .14, .18), 752 + i, 9) for i in range(5)]; m.append(sc(lambda P: np.minimum.reduce([k(P) for k in q]), (-1.9, -.08, -1.2), (2.1, .55, 1.7), .045, 720, TB, .8)); m += [bx((-.2, 1.1, .75), (.42, .16, .15), TW, rot('z', 38) @ rot('y', 15), .8)] if False else []; out('dun_wall_broken', m, 512, 2., col=[2., .6], use='破墙段 4m，仍阻挡')
@env
def dun_wall_low():
    """近侧矮墙：与直段同模数，高 .9"""
    r = RS(741); X, tp = stepped(np.linspace(-2, 2, 7), .80 + r.uniform(-.16, .16, 7), .20, 744, .05); A = [grid(np.array([[(x, y if y is not None else h, T + z) for x, h in zip(X, tp)] for y, z in ((-.08, .09), (.28, .09), (.32, 0), (None, 0))]), TW, .9)]; m = A + [grid(np.array([[(x, h, z) for x, h in zip(X, tp)] for z in (T, 0, -T)]), TB, .8)] + [grid(np.array([[(x, y if y is not None else h, -T - z) for x, h in zip(X, tp)] for y, z in ((-.08, .09), (.28, .09), (.32, 0), (None, 0))]), TW, .5, False, True)] + [quad((s * 2, .4, 0), (0, 0, -s * T), (0, .44, 0), TW, .4) for s in (-1, 1)]; q = [rockf((r.uniform(-1.8, 1.8), .92, r.uniform(-.2, .2)), (.16, .10, .14), 742 + i, 8) for i in range(6)]; m.append(sc(lambda P: np.minimum.reduce([k(P) for k in q]), (-2, .7, -.45), (2, 1.1, .45), .035, 220, TB, .9)); out('dun_wall_low', m, 512, 2., col=[2., .45], use='近侧(屏幕下方)矮墙 4m，不挡视线')
def pier(h, name, cap=True):
    P_ = [bx((0, h * .5, .55), (.55, h * .5 + .04, 0.0001), TW, faces='Z', dens=.8)]; A = [grid(np.array([[(x, y, .52 + z) for x in np.linspace(-.52 - z, .52 + z, 3)] for y, z in ((-.08, .10), (.36, .10), (.42, 0), (h * .55, 0), (h - .34, 0), (h - .28, .08), (h - .04, .08), (h, .03))]), TW, .85)]; m = A + [k for a in (90, 180, 270) for k in turn(A, rot('y', a))] + [quad((0, h, 0), (.55, 0, 0), (0, 0, -.55), TK if cap else TB, .8)]
    return m
@env
def dun_pier():
    b = MT.reg('beast', lambda c: MATS['tb'](c)); m = pier(H + .15, 'p'); f = lambda P: smin(smax(ell(mirX(P), (0, 2.25, .55), (.24, .28, .16)), -ell(mirX(P), (.09, 2.30, .72), (.05, .035, .05)), .02), np.minimum(torus(P, (0, 2.08, .66), .11, .025, 2), ell(mirX(P), (.17, 2.47, .55), (.06, .11, .06))), .02) + .010 * fbm(P, 12, 3, 751)
    k = [sc(f, (-.35, 1.85, .45), (.35, 2.7, .85), .022, 300, TB, 1.2)]; m += k; [m.extend(turn(k, rot('y', a))) for a in (90, 180, 270)]; out('dun_pier', m, 512, .62, col=[.62, .62], use='墙角/丁字/十字接点，放在 4m 网格顶点')
@env
def dun_pier_low(): m = pier(1.05, 'pl', False); m += [lathe([(.36, 0), (.36, .05), (.22, .10), (.30, .26), (.31, .42), (.20, .55), (.06, .62), (0, .62)], 10, TB, .9).tf(None, (0, 1.04, 0))]; out('dun_pier_low', m, 256, .62, col=[.62, .62], use='近侧矮墙的接点')
@env
def dun_wall_door():
    """门洞段：净宽 2.0 高 2.5"""
    a = 1.02; yo = 2.52; m = []; X1 = np.linspace(a, 2, 3); A = [wallface(X1, (.36, 1.4, 2.5), T, TW), wallface(X1, (-.08, .30, .36), T, TB, .8, lambda x, y: .09 if y < .33 else 0.), wallface(np.linspace(-2, 2, 5), (yo, 2.55, 2.86, 2.88, H), T, BD, .8, lambda x, y: .05 if 2.53 < y < 2.87 else .0), quad((a, 1.25, 0), (0, 0, T), (0, 1.33, 0), TW, .6)]; A.append(wallface(np.linspace(-2, -a, 3), (.36, 1.4, 2.5), T, TW)); A.append(wallface(np.linspace(-2, -a, 3), (-.08, .30, .36), T, TB, .8, lambda x, y: .09 if y < .33 else 0.))
    A += [bx((s * (a + .11), 1.26, T + .06), (.12, 1.34, .10), TB, faces='xXYZ') for s in (-1, 1)] + [bx((0, yo + .12, T + .08), (a + .36, .16, .12), TB, dens=.9), quad((0, yo + .13, T + .205), (.62, 0, 0), (0, .13, 0), plaque('pq_ding', '令', base=(.17, .175, .18), ink=(.05, .05, .05), metal=0.) if False else TB, .8)]; m = A + R180(A) + [quad((0, yo - .02, 0), (a, 0, 0), (0, 0, T), TK, .5), quad((0, H, 0), (2, 0, 0), (0, 0, -T - .02), TK, .5, 5, 3), quad((0, .012, 0), (a, 0, 0), (0, 0, -T - .1), TB, .8)] + [quad((s * 2, H / 2, 0), (0, 0, -s * T), (0, H / 2, 0), TW, .4) for s in (-1, 1)]; m += [strip((x, 2.5, T + .16), l, .11, TL, i, wind=.03) for i, (x, l) in enumerate(((-.5, .5), (-.12, .32), (.38, .56), (.72, .36)))]; out('dun_wall_door', m, 512, 2., colliders=[[-1.55, 0, .5, .45], [1.55, 0, .5, .45]], use='门洞段 4m，净宽 2.0')
@env
def dun_tomb_door():
    """墓门(封闭)：4m 宽双扇石门，铺首衔环，贴满镇符；开门时整体下沉或换门洞"""
    def f(P):
        q = mirX(P); d = box(P, (0, 1.6, 0), (1.72, 1.72, .26), .02); d = np.maximum(d, -(np.maximum(np.abs(P[:, 0]) - .012, .16 - P[:, 2]))); pn = np.minimum(box(q, (.86, 2.45, .30), (.64, .52, .07), .02), box(q, (.86, .82, .30), (.64, .62, .07), .02)); d = smax(d, -pn, .01); hd = smin(ell(q, (.86, 2.42, .24), (.33, .34, .20)), np.minimum(ell(q, (1.02, 2.72, .24), (.07, .14, .08)), ell(q, (.70, 2.72, .24), (.07, .14, .08))), .05); hd = smax(hd, -np.minimum(ell(q, (.98, 2.50, .46), (.07, .045, .08)), ell(q, (.74, 2.50, .46), (.07, .045, .08))), .02); hd = smin(hd, ell(q, (.86, 2.33, .42), (.08, .07, .08)), .03); d = smin(d, hd, .03); return d + .010 * fbm(P, 6, 4, 761)
    DS = stone('dst', (.235, .24, .25), moss=.05, seed=763, lichen=.12, carve=lambda c: (c.N[:, 2] > .5) * (motif(CLOUD, (np.abs(c.P[:, 0]) - .2) / .33, c.P[:, 1] / .33) * (c.P[:, 1] < 1.36) * (c.P[:, 1] > .26) * (np.abs(np.abs(c.P[:, 0]) - .86) < .56)))
    m = [sc(f, (-1.8, -.08, -.32), (1.8, 3.4, .62), .042, 2200, DS, .9)]; m += [torus_mesh((s * .86, 2.10, .40), .20, .028, 14, 5, CL_, 1.2, rot('x', 78)) for s in (-1, 1)]; ch = chain([(-1.0, 1.92, .46), (0, 1.62, .50), (1.0, 1.92, .46)], .05, IR); m += ch + [bevelbox((0, 1.62, .52), (.13, .15, .06), .02, None, CL_, 1.4)]
    m += [bx((s * 1.84, 1.7, 0), (.16, 1.78, .46), TB, faces='xXYzZ') for s in (-1, 1)] + [bx((0, 3.56, 0), (2.0, .20, .48), BD if False else TB), bx((0, 3.80, 0), (1.85, .07, .40), TK)] + [quad((0, 3.56, .485), (.60, 0, 0), (0, .17, 0), plaque('pq_mu', '安命', base=(.10, .10, .105), ink=(.55, .42, .20)), 1.4)]; m += [quad((x, y, .37), (.10 * np.cos(np.radians(a)), .10 * np.sin(np.radians(a)), 0), (-.24 * np.sin(np.radians(a)), .24 * np.cos(np.radians(a)), .01), TL, 1.7) for x, y, a in ((-.02, 2.2, 4), (.03, 1.15, -5), (-.30, 1.4, 12), (.34, 1.3, -9), (-.05, 2.75, 2))]; out('dun_tomb_door', m, 1024, 2., col=[2., .5], use='墓门(关)，4m 段；任务件 tomb_gate')
@env
def dun_pillar():
    DR_ = stone('drgp', (.235, .24, .245), moss=.06, seed=771, lichen=.12)
    def f(P):
        y = P[:, 1]; R = np.hypot(P[:, 0], P[:, 2]); a = np.arctan2(P[:, 0], P[:, 2]); d = np.maximum(R - .34 - .02 * np.cos(a * 12) * (y > .6) * (y < 3.5), np.abs(y - 2.0) - 2.05); d = np.minimum(d, box(P, (0, .10, 0), (.56, .20, .56), .02)); d = smin(d, np.maximum(R - .52 + .8 * np.clip(y - .36, 0, 1), np.abs(y - .42) - .14), .02); d = np.minimum(d, box(P, (0, 3.90, 0), (.52, .15, .52), .02)); d = smin(d, np.maximum(R - .34 - .5 * np.clip(y - 3.5, 0, .3), np.abs(y - 3.62) - .16), .02)
        th = y * 2.6; cx = np.sin(th) * .40; cz = np.cos(th) * .40; dr = np.sqrt((P[:, 0] - cx) ** 2 + (P[:, 2] - cz) ** 2) * .80 - .105 + .018 * np.abs(np.sin(y * 22)); dr = np.maximum(dr, np.abs(y - 1.95) - 1.15); return smin(d, dr, .04) + .008 * fbm(P, 8, 3, 772)
    m = [sc(f, (-.68, -.08, -.68), (.68, 4.1, .68), .036, 1500, DR_, .9), quad((0, 4.06, 0), (.5, 0, 0), (0, 0, -.5), TK, .5)]; out('dun_pillar', m, 512, .5, col=.55, tall=True, use='盘龙石柱 高 4')
@env
def dun_arch():
    """拱：跨 4m，立于过道，柱脚在 ±1.8"""
    def f(P):
        q = mirX(P); d = box(q, (1.80, 1.0, 0), (.26, 1.08, .34), .02); d = np.minimum(d, box(q, (1.80, .16, 0), (.36, .26, .44), .02)); d = np.minimum(d, box(q, (1.80, 2.08, 0), (.34, .10, .42), .02)); y = P[:, 1] - 2.10; R = np.hypot(P[:, 0], y * 1.10); a = np.arctan2(P[:, 0], y); s = np.abs(((a * 13 / np.pi) % 1) - .5); ar = np.maximum(np.maximum(np.abs(R - 1.80) - .25, np.abs(P[:, 2]) - .33), -y) + .022 * ss(.42, .49, s); ke = box(P, (0, 3.78, 0), (.20, .32, .42), .03); return np.minimum(np.minimum(d, ar), ke) + .014 * fbm(P, 5, 4, 781)
    m = [sc(f, (-2.25, -.1, -.5), (2.25, 4.2, .5), .055, 1500, TB, .85)]; m += [strip((-.9, 3.45, .34), .8, .12, CR, 1, wind=.05), strip((.7, 3.55, .34), .5, .11, TL, 2, wind=.03)] + chain([(1.5, 2.9, .30), (1.52, 2.2, .40), (1.45, 1.55, .36)], .045, IR); out('dun_arch', m, 512, 1.9, colliders=[[-1.8, 0, .36, .44], [1.8, 0, .36, .44]], tall=True, use='过道石拱 跨 4m 高 4.1')
def clayman(P, c=(0, 0, 0), head=True, lean=0., arm=True):
    q = P - np.asarray(c, float); q = q @ rot('z', lean); Q = mirX(q); d = path(q, [(0, .28, 0), (0, .60, .0), (0, .92, .02)], [.25, .20, .165], .05); d = smin(d, box(Q, (.08, .1, 0), (.075, .16, .09), .03), .04); d = smin(d, ell(q, (0, 1.12, .0), (.215, .20, .145)), .05); d = smin(d, ell(Q, (.20, 1.24, 0), (.10, .085, .10)), .03)
    if arm: d = smin(d, path(Q, [(.25, 1.20, 0), (.29, .98, .03), (.16, .92, .19)], [.068, .06, .05], .02), .02)
    if head: d = smin(d, cap(q, (0, 1.28, 0), (0, 1.38, .01), .062), .02); d = smin(d, ell(q, (0, 1.50, .015), (.082, .115, .095)), .02); d = smin(d, ell(q, (.03, 1.65, -.02), (.05, .055, .05)), .02); d = smin(d, box(q, (0, 1.485, .108), (.013, .028, .02), .008), .015); d = smax(d, -ell(Q, (.033, 1.505, .118), (.022, .010, .022)), .006); d = smax(d, -box(q, (0, 1.437, .112), (.028, .004, .02), .002), .004)
    return d
TC = MT.reg('terra', lambda c: (lambda n, n2, pl: dict(col=mix(mix(np.array([.29, .225, .18]) * (1 + .3 * n + .25 * n2)[:, None], (.21, .30, .26), ss(.12, .3, n + .12) * (c.P[:, 1] > .75) * (c.P[:, 1] < 1.22) * .6), (.09, .07, .058), np.clip(np.maximum(c.cav, 0) * .9 + pl * .7 + ss(.5, 0., c.P[:, 1]) * .35, 0, .9)), rough=np.full(c.n, .9), h=n2 * .002 - pl * .004))(fbm(c.P, 4, 4, 791), fbm(c.P, 22, 3, 792), (ss(.06, .02, np.abs((c.P[:, 1] / .075) % 1 - .5) * .4) * (c.P[:, 1] > .78) * (c.P[:, 1] < 1.24))))
@env
def dun_figurine():
    f = lambda P: np.minimum(clayman(P, (0, .10, 0)), box(P, (0, .04, 0), (.30, .08, .24), .015)) + .005 * fbm(P, 12, 3, 793); m = [sc(f, (-.45, -.06, -.35), (.45, 1.85, .40), .021, 1250, TC, 1.2), pole((.17, .10, .27), (.19, 2.05, .25), .022, .018, WD, 5, .004), beam((.19, 2.12, .25), (.012, .16, .045), CL_, dens=1.4)]; out('dun_figurine', m, 512, .35, col=.35, use='陪葬陶俑(持戈) 高 1.8')
@env
def dun_figurine_broken():
    r = RS(801); f = lambda P: np.minimum.reduce([smax(clayman(P, (0, .10, 0), head=False), (P[:, 1] - 1.16 - .5 * P[:, 0] - .06 * fbm(P, 8, 2, 802)), .01), box(P, (0, .04, 0), (.30, .08, .24), .015), clayman((P - V(.62, .10, .42)) @ rot('x', -90) @ rot('z', 0) * 1. + V(0, 1.5, 0), (0, 0, 0)) * 0 + ell(P, (.52, .10, .42), (.10, .10, .115))]) + .005 * fbm(P, 12, 3, 803)
    q = [rockf((r.uniform(-.6, .7), .04, r.uniform(.2, .75)), (.10, .06, .08), 804 + i, 8) for i in range(9)]; m = [sc(f, (-.45, -.06, -.35), (.8, 1.35, .62), .022, 900, TC, 1.2), sc(lambda P: np.minimum.reduce([k(P) for k in q]), (-.8, -.05, .0), (.95, .16, .95), .022, 260, TC, 1.)]; out('dun_figurine_broken', m, 512, .35, col=.35, use='残俑')
@env
def dun_sarcophagus():
    """石椁：盖被从内推开，透出冷绿光"""
    CV = stone('sarc', (.27, .275, .28), moss=.06, seed=811, lichen=.15, carve=lambda c: np.maximum(motif(CLOUD, np.where(np.abs(c.N[:, 0]) > .7, c.P[:, 2], c.P[:, 0]) / .34, c.P[:, 1] / .34) * (np.abs(c.N[:, 1]) < .4) * (c.P[:, 1] > .26) * (c.P[:, 1] < .74), 0) * .9)
    def body(P): d = box(P, (0, .48, 0), (.62, .42, 1.25), .03); d = np.maximum(d, -box(P, (0, .85, 0), (.44, .62, 1.06), .02)); return np.minimum(d, box(P, (0, .08, 0), (.74, .14, 1.37), .02)) + .010 * fbm(P, 6, 4, 812)
    Rl = rot('y', 17) @ rot('z', -7); 
    def lid(P): q = (P - V(.30, 1.02, .10)) @ Rl; d = box(q, (0, 0, 0), (.68, .10, 1.32), .03); d = smin(d, ell(q, (0, .04, .85), (.17, .15, .20)), .04); d = smin(d, ell(q, (0, .06, .15), (.26, .12, .62)), .06); d = smin(d, ell(q, (0, .05, -.85), (.15, .11, .22)), .04); return d + .010 * fbm(P, 6, 4, 813)
    GL = MT.reg('soulg', lambda c: (lambda n: dict(col=np.array([.03, .06, .04]) * (1 + n)[:, None], rough=np.full(c.n, .9), emi=np.array([.25, .75, .42]) * np.clip(.35 + .8 * n - .6 * np.abs(c.u - .5), 0, .9)[:, None]))(fbm(c.P, 4, 4, 814))); m = [sc(body, (-.85, -.1, -1.5), (.85, 1.0, 1.5), .042, 1000, CV, 1.), sc(lid, (-.75, .75, -1.45), (1.35, 1.35, 1.65), .04, 700, TB, 1.05), quad((0, .55, 0), (.45, 0, 0), (0, 0, -1.07), GL, .6, 3, 5)]; r = RS(815)
    fi = [path_f for path_f in ()]; hd = lambda P: np.minimum.reduce([path(P, [(-.50 + .06 * i, .93, .30 + .05 * i), (-.62 + .03 * i, .93, .33 + .055 * i), (-.67, .84, .35 + .06 * i)], [.018, .016, .010], .004) for i in range(4)] + [path(P, [(-.30, .80, .42), (-.46, .92, .40)], [.05, .045], .01)]); m.append(sc(hd, (-.78, .7, .2), (-.2, 1.02, .62), .014, 260, BONE, 1.6)); m += [strip((.95, 1.02, .55), .5, .13, TL, 1, V(0, 0, 1), .03), strip((-.63, .80, -.5), .4, .13, TL, 2, V(0, 0, 1), -.02)]; out('dun_sarcophagus', m, 512, .95, light=[0, 1.0, 0, '#5fe08a', 8, 4], col=[.8, 1.4], use='开盖石椁，长轴 Z')
@env
def dun_coffin_upright():
    """立棺：靠墙竖放，锁链缠身"""
    CB = wood('cofu', (.17, .12, .09), paint=(.10, .025, .022), seed=821, worn=.9); w = lambda y: lerp(.34, .46, ss(.2, 1.6, y)) - .10 * ss(1.7, 2.25, y); Y = (0.06, .5, 1.1, 1.7, 2.1, 2.3); Q = np.array([[(np.sign(a) * w(y) * (1 if abs(a) > .5 else 0) if False else a * w(y), y, z) for a, z in ((1, -.22), (1, .16), (.72, .27), (-.72, .27), (-1, .16), (-1, -.22))] for y in Y]); g = grid(Q, CB, 1.1, True, True, 35); planks_attr(g, 1, 3); m = [g, coflid(2.3, w(2.3), ((-.22, 1), (.16, 1), (.27, .72)), CB), bx((0, .02, 0), (.52, .08, .36), TB), quad((0, 1.75, .275), (.17, 0, 0), (0, .20, 0), paper('dian', (.09, .03, .025), lambda c: zi('奠', (c.u - .1) / .8, (c.v - .1) / .8), (.62, .46, .20)), 1.6)]
    m += chain([(-.50, 1.45, -.2), (-.47, 1.38, .22), (0, 1.25, .33), (.47, 1.12, .22), (.50, 1.05, -.2)], .05, IR); b = m[-1]; m += turn(m[-len(chain([(0, 0, 0), (1, 0, 0)], .05, IR)):], None, (0, 0, 0)) if False else chain([(.49, 1.5, -.2), (.45, 1.42, .22), (0, 1.22, .36), (-.43, .95, .22), (-.45, .88, -.2)], .05, IR); m += [strip((-.24, 2.1, .29), .36, .11, TL, 1, wind=.02), strip((.22, .95, .29), .34, .11, TL, 2, wind=.02)]; out('dun_coffin_upright', m, 512, .5, col=[.52, .36], use='立棺，背靠墙放')
@env
def dun_chains():
    """锁链：两根石桩间垂链，桩距 3.6"""
    f = lambda P: np.minimum(box(P, (-1.8, .45, 0), (.17, .55, .17), .03), box(P, (-1.8, .08, 0), (.26, .14, .26), .03)) + .012 * fbm(P, 7, 3, 831); k = [sc(f, (-2.15, -.08, -.35), (-1.45, 1.08, .35), .035, 260, TB, 1.), torus_mesh((-1.62, .78, 0), .085, .018, 10, 4, IR, 1., rot('z', 90) @ rot('x', 0))]; m = k + turn(k, rot('y', 180)) + chain([(-1.6, .72, 0), (-.8, .28, .02), (0, .12, 0), (.8, .28, -.02), (1.6, .72, 0)], .07, IR); out('dun_chains', m, 256, .3, colliders=[[-1.8, 0, .26, .26], [1.8, 0, .26, .26]], use='石桩铁链围栏，桩距 3.6m')
@env
def dun_brazier():
    """青铜方鼎火盆"""
    def f(P): q = mirX(P); q[:, 2] = np.abs(q[:, 2]); d = np.maximum(box(P, (0, .80, 0), (.34, .24, .27), .03), -box(P, (0, 1.0, 0), (.28, .22, .21), .02)); d = np.minimum(d, box(P, (0, 1.05, 0), (.38, .03, .31), .01) if False else np.maximum(box(P, (0, 1.05, 0), (.38, .03, .31), .01), -box(P, (0, 1.05, 0), (.28, .1, .21), .01))); d = smin(d, path(q, [(.26, .62, .19), (.28, .34, .21), (.25, .02, .20)], [.06, .04, .055], .02), .03); ear = np.maximum(box(q, (.36, 1.19, 0), (.03, .13, .13), .02), -box(q, (.36, 1.17, 0), (.1, .08, .075), .02)); return np.minimum(d, ear)
    m = [sc(f, (-.45, -.03, -.4), (.45, 1.36, .4), .024, 900, CL_, 1.2)]; r = RS(841); ck = [rockf((r.uniform(-.2, .2), 1.02, r.uniform(-.14, .14)), (.10, .07, .09), 842 + i, 8) for i in range(9)]; m.append(sc(lambda P: np.minimum(np.minimum.reduce([q(P) for q in ck]), box(P, (0, .93, 0), (.28, .06, .21))), (-.32, .85, -.26), (.32, 1.18, .26), .024, 300, COAL, 1.4)); out('dun_brazier', m, 512, .42, light=[0, 1.45, 0, '#ff7a2a', 30, 10], col=.42, use='青铜鼎火盆，火焰特效挂 y=1.1')
@env
def dun_candles():
    r = RS(851); m = []; WX = MT.flat('wax', (.33, .275, .20), .55, 0., var=.35); WR_ = MT.flat('waxr', (.34, .07, .05), .5, 0., var=.35); md = lambda P: ell(P, (0, -.02, 0), (.42, .07, .34)) + .03 * fbm(P, 6, 3, 852); m.append(sc(md, (-.5, -.04, -.45), (.5, .12, .45), .03, 160, WX, 1.))
    for i in range(13): a = i * 2.4; R = .36 * np.sqrt(i / 13); h = r.uniform(.08, .36) * (1.1 - R); p = (np.sin(a) * R, .02, np.cos(a) * R * .8); q = r.uniform(.028, .042); m += [lathe([(q * 1.25, 0), (q, .03), (q * .95, h), (0, h - .008)], 7, WX if i % 3 else WR_, 1.2).tf(None, p), lathe([(.004, 0), (.015, .022), (.009, .05), (0, .078)], 5, FL).tf(None, (p[0], .02 + h, p[2]))]
    m.append(sc(skull((.30, .13, .28), 1.05, rot('y', 25)), (.15, .0, .1), (.46, .26, .45), .014, 260, BONE, 1.4)); out('dun_candles', m, 256, .4, light=[0, .5, 0, '#ffa04a', 12, 5], use='长明烛簇与头骨')
@env
def dun_lever():
    """机关：龟座铜轮枢"""
    f = lambda P: np.minimum(box(P, (0, .34, 0), (.30, .42, .24), .04), box(P, (0, .06, 0), (.46, .12, .40), .03)) + .012 * fbm(P, 6, 3, 861); m = [sc(f, (-.55, -.08, -.5), (.55, .85, .5), .036, 420, TB, 1.)]; WH = [torus_mesh((0, 1.0, .30), .36, .035, 18, 5, CL_, 1.2, rot('x', 72))] + [beam((0, 0, 0), (.028, .34, .022), CL_, dens=1.2).tf(rot('x', 72 - 90) @ rot('z', a), (0, 1.0, .30)) for a in (0, 60, 120)] + [lathe([(.10, -.05), (.12, .02), (.07, .08), (0, .09)], 10, CL_, 1.3).tf(rot('x', 72), (0, 1.0, .30))]; m += WH + [pole((0, .7, .05), (0, 1.0, .30), .06, .05, CL_, 7)]; m += [lathe([(.03, -.02), (.045, .03), (.03, .07), (0, .08)], 6, CL_, 1.3).tf(rot('x', 72) , V(0, 1., .30) + rot('x', 72) @ V(np.sin(a) * .38, 0, np.cos(a) * .38)) for a in np.arange(6) * np.pi / 3]
    GM = MT.reg('eyeg', lambda c: dict(col=np.full((c.n, 3), .3) * np.array([.4, 1, .7]), rough=np.full(c.n, .3), emi=np.full((c.n, 3), 1.) * np.array([.25, .85, .55]))); m += [lathe([(0, -.03), (.035, 0), (0, .035)], 6, GM).tf(None, (s * .13, .55, .245)) for s in (-1, 1)] + [strip((.34, .66, .1), .3, .1, TL, 1, V(0, 0, 1), .03)]; out('dun_lever', m, 512, .5, light=[0, .7, .5, '#5fe0b0', 5, 3], col=.5, use='机关轮枢(可交互)，轮面朝 +Z')
@env
def dun_steps():
    r = RS(871); m = []; n = 6
    for i in range(n): m += ledge(1.98, .21, -.08, .17 * (n - i), TB if False else TW, 0, 1.05 - i * .42, seed=872 + i, dens=.9) if i == 0 or True else []
    A = [bx((2.12, .60, .05), (.13, .26, 1.46), TB, rot('x', 22.2), .8, 'xXYzZ'), bx((2.12, .30, 1.36), (.19, .40, .19), TB), bx((2.12, .80, -1.18), (.19, .90, .19), TB, faces='xXYzZ')]; m += A + turn(A, None, (-4.24, 0, 0)); out('dun_steps', m, 512, 2., rise=1.02, use='墓阶 宽 4，自 +Z 向 -Z 升 1.02m，进深 2.5')
@env
def dun_trap_spikes():
    """地刺板 2×2，刺出态；收起态用 dun_trap_plate"""
    m = trapplate(True); out('dun_trap_spikes', m, 512, 1., trap=True, use='地刺(伸出态)，与 plate 同位切换')
@env
def dun_trap_plate(): out('dun_trap_plate', trapplate(False), 512, 1., trap=True, use='地刺板(收起态)，2×2m，贴地 .05')
def trapplate(up):
    holes = [(x, z) for x in (-.6, -.2, .2, .6) for z in (-.6, -.2, .2, .6)]; base = MATS['tb']
    def pf(c): o = base(c); d = np.min([np.hypot(c.P[:, 0] - x, c.P[:, 2] - z) for x, z in holes], 0); u = c.N[:, 1] > .5; q = ss(.075, .06, d) * u; rim = ss(.03, .015, np.abs(d - .095)) * u; m_ = np.maximum(np.abs(c.P[:, 0]), np.abs(c.P[:, 2])); fr = (m_ > .84) * u; o['col'] = mix(o['col'], (.012, .010, .010), q); o['col'] = mix(o['col'], (.20, .055, .035), np.clip(ss(.30, .08, d + .12 * fbm(c.P, 7, 4, 881)) * u * .85 - q, 0, 1)); o['col'] = mix(o['col'], (.30, .22, .12), fr * .7); o['metal'] = fr * .5; o['rough'] = o['rough'] - fr * .25 - rim * .2; o['h'] = o['h'] - q * .02 + rim * .004 + fr * .006; return o
    PL_ = MT.reg('trapp', pf); m = ledge(1., 1., -.06, .05, PL_, seed=882, dens=1.1, chip=.01); SP = MT.metal('spike', (.20, .19, .18), wear=(.55, .52, .48), patina=(.22, .06, .04))
    if up: k = [lathe([(.045, 0), (.04, .35), (.0, .82)], 5, SP, 1.4).tf(None, (holes[0][0], .02, holes[0][1]))]; m += k + [q for x, z in holes[1:] for q in turn(k, rot('y', x * 90) @ rot('x', 4 * np.sin(x * 9 + z * 5)), (x - holes[0][0], 0, z - holes[0][1]), (holes[0][0], 0, holes[0][1]))]
    return m
@env
def dun_trap_firehead():
    """墙龛喷火兽首：背靠墙，口高 1.0"""
    def f(P): Q = mirX(P); d = box(P, (0, .75, -.12), (.46, .82, .14), .03); d = smin(d, ell(Q, (0, 1.02, .16), (.27, .28, .30)), .05); d = smin(d, cap(Q, (.13, 1.24, .12), (.30, 1.52, -.02), .065, .02), .03); d = smin(d, ell(Q, (.10, 1.17, .34), (.08, .05, .10)), .03); d = smin(d, box(P, (0, 1.05, .46), (.13, .07, .10), .05), .05); d = smin(d, box(P, (0, .82, .38), (.12, .05, .14), .04), .04); d = smax(d, -ell(P, (0, .94, .50), (.12, .07, .30)), .02); d = smax(d, -ell(Q, (.115, 1.13, .42), (.03, .025, .05)), .01); return d + .010 * fbm(P, 9, 3, 891)
    s0 = MATS['tb']
    def bf(c): o = s0(c); q = ss(.26, .10, np.linalg.norm((c.P - V(0, .94, .44)) * V(1, 1.4, .7), axis=1)); o['col'] = mix(o['col'], (.02, .016, .014), ss(.6, .15, np.linalg.norm(c.P - V(0, .94, .5), axis=1)) * .8); o['emi'] = np.array([1., .38, .08]) * (q * ss(-.2, .5, fbm(c.P, 14, 3, 892)) * .9)[:, None]; return o
    m = [sc(f, (-.55, -.08, -.3), (.55, 1.62, .75), .032, 1000, MT.reg('fireh', bf), 1.1)]; out('dun_trap_firehead', m, 512, .5, light=[0, 1.0, .8, '#ff6a1e', 8, 4], col=[.46, .3], trap=True, use='喷火兽首，喷口 (0,.94,.6) 朝 +Z')
@env
def dun_urns():
    r = RS(901); GZ = MT.reg('urng', lambda c: (lambda n, y: dict(col=mix(np.array([.20, .165, .13]) * (1 + .4 * n)[:, None], (.085, .115, .10), ss(-.03, .03, y - .35 + .10 * n)), rough=np.clip(.85 - .45 * ss(-.03, .03, y - .35 + .1 * n), .3, 1), h=np.sin(y * 160) * .001 + motif(CLOUD, np.arctan2(c.N[:, 0], c.N[:, 2]) * .6, y / .22) * .004 * (y > .38) * (y < .55)))(fbm(c.P, 6, 4, 902), c.P[:, 1])); a = lathe([(0, 0), (.13, 0), (.24, .20), (.27, .40), (.21, .56), (.12, .62), (.15, .70), (.10, .70), (0, .60)], 12, GZ, 1.2); m = [a] + turn([a], rot('y', 100), (.52, 0, .12)) + turn([a], rot('x', 82) @ rot('z', 30), (-.42, .22, .45)); b = lathe([(0, 0), (.10, 0), (.17, .14), (.17, .26), (.10, .34), (.12, .40), (.07, .40), (0, .34)], 10, GZ, 1.2).tf(None, (.16, 0, .48)); m.append(b); q = [rockf((-.5 + r.uniform(-.2, .3), .03, .0 + r.uniform(-.3, .2)), (.10, .04, .08), 903 + i, 7) for i in range(6)]; m.append(sc(lambda P: np.minimum.reduce([k(P) for k in q]), (-.9, -.04, -.5), (.0, .12, .35), .022, 150, GZ, 1.)); out('dun_urns', m, 256, .6, col=.6, use='冥器陶瓮(可破坏)')
@env
def dun_bones():
    r = RS(911); bs = [];
    for i in range(16): a = r.rand() * 6.28; c = V(r.uniform(-.45, .45), .04 + .10 * r.rand(), r.uniform(-.35, .35)); d = V(np.sin(a), r.uniform(-.2, .2), np.cos(a)) * r.uniform(.12, .22); bs.append((c - d, c + d))
    sk = [skull((-.22, .16, .20), 1.15, rot('y', 20)), skull((.28, .13, .05), 1.1, rot('y', -50) @ rot('x', 20)), skull((.0, .22, -.12), 1.1, rot('y', 5) @ rot('x', -15))]
    def f(P):
        d = ell(P, (0, -.03, 0), (.55, .12, .42)) + .05 * fbm(P, 7, 3, 912)
        for a, b in bs: d = np.minimum(d, np.minimum(cap(P, a, b, .022), np.minimum(sphere(P, a, .034), sphere(P, b, .034))))
        return np.minimum.reduce([d] + [k(P) for k in sk])
    out('dun_bones', [sc(f, (-.85, -.04, -.7), (.85, .36, .7), .019, 1400, BONE, 1.1)], 512, .5, use='骨堆(无碰撞)')
@env
def dun_rubble(): r = RS(921); m = [rubble(r, 17, (-.9, -.7), (.9, .7), (.10, .32), TB, 760, 922, flat=.62, res=.04)] + [bx((.35, .18, -.2), (.42, .15, .17), TW, rot('z', 18) @ rot('y', 30), .9), bx((-.5, .14, .3), (.30, .13, .15), TW, rot('y', -35) @ rot('z', -6), .9)]; out('dun_rubble', m, 512, .9, col=.8, use='坠石堆')
@env
def dun_boss_seal():
    """幕一 Boss 场地中央：九钉镇尸坛。圆坛 R3.4 高 .36，立棺被九根镇魂钉与铁链锁在中央"""
    base = MATS['tb']; NA = [i * 2 * np.pi / 9 + .15 for i in range(9)]
    def cf(c):
        o = base(c); x, z = c.P[:, 0], c.P[:, 2]; R = np.hypot(x, z); a = np.arctan2(x, z); up = (c.N[:, 1] > .7) * (c.P[:, 1] > .1); n = fbm(c.P, 2.5, 4, 931); L = lambda r0, w=.02: ss(w, w * .5, np.abs(R - r0)); g = np.maximum.reduce([L(3.02), L(2.42), L(2.34, .012), L(1.42)]); g = np.maximum(g, glyphs(a / 6.2832 * 27 + .5, (2.98 - R) / .52, 71) * (R > 2.46) * (R < 2.98)); st_ = np.min([np.abs(x * np.cos(k * np.pi * 2 / 9 + .15) - z * np.sin(k * np.pi * 2 / 9 + .15) - 0) + (0) for k in range(9)], 0); g = np.maximum(g, ss(.018, .010, st_) * (R > 1.42) * (R < 2.34)); g = g * up * ss(-.6, -.1, n); bl = ss(-.1, .35, fbm(c.P * V(1, 0, 1), 1.3, 5, 932) - .10 * R + .16) * up; o['col'] = mix(o['col'], (.13, .022, .018), np.clip(g * .9 + bl * .55, 0, 1)); o['rough'] = o['rough'] - bl * .35; o['h'] = o['h'] - g * .008; o['emi'] = np.array([.85, .10, .04]) * (g * np.clip(.45 + 1.0 * n, .1, 1.))[:, None]; return o
    SE = MT.reg('sealf', cf); a = np.linspace(0, 2 * np.pi, 37)[:-1]; rg = lambda prof, mat, dens, n=36: [grid(np.array([[(np.sin(q) * R, y, np.cos(q) * R) for q in a[i:i + 10] if True] if False else [(np.sin(q) * R, y, np.cos(q) * R) for q in np.linspace(i * np.pi / 2, (i + 1) * np.pi / 2, n // 4 + 1)] for R, y in prof]), mat, dens, False, False, 30) for i in range(4)]
    m = rg(((3.42, -.08), (3.40, .13), (3.36, .17), (3.06, .175)), TW, .7) + rg(((3.06, .17), (3.05, .32), (3.02, .36)), TW, .7); X = np.linspace(-1, 1, 9); Q = np.array([[(lambda s, t: (s * np.sqrt(1 - t * t / 2) * 3.03, .36 + .006 * np.sin(s * 9 + t * 7), t * np.sqrt(1 - s * s / 2) * 3.03))(x, z) for x in X] for z in X]); m.append(grid(Q, SE, 1.15, False, True))
    cw = lambda y: lerp(.42, .60, ss(.6, 2.1, y)) - .12 * ss(2.2, 2.9, y); CB = wood('sealcof', (.15, .10, .08), paint=(.16, .025, .02), seed=933, worn=.9); Y = (.36, .9, 1.6, 2.2, 2.75, 2.95); Rc = rot('x', -5) @ np.diag([1.3, 1.22, 1.3]); sec = ((1, -.34), (1, .20), (.72, .36), (-.72, .36), (-1, .20), (-1, -.34)); Q = np.array([[(b * cw(y), y, z) for b, z in sec] for y in Y]); g = grid(Q, CB, 1.1, False, True, 35); planks_attr(g, 1, 3); m += grp([g, grid(np.array([[(-b * cw(y), y, -.34) for b in (-1, 0, 1)] for y in Y]), CB, .6, False, True), coflid(2.95, cw(2.95), ((-.34, 1), (.20, 1), (.36, .72)), CB)], Rc, (0, -.08, .05)); m += [quad((0, 2.62, .30), (.30, 0, 0), (0, .34, -.03), paper('dian2', (.10, .02, .018), lambda c: zi('奠', (c.u - .1) / .8, (c.v - .1) / .8), (.66, .48, .20)), 1.6)] + ledge(1.05, .80, .36, .52, TB, seed=934)
    NL = MT.metal('nailm', (.095, .088, .085), rough=.6, wear=(.33, .28, .24), patina=(.23, .08, .045)); q0 = None
    for i, an in enumerate(NA):
        c = V(np.sin(an) * 1.9, .36, np.cos(an) * 1.9); Rn = rot('y', np.degrees(an)) @ rot('x', 11)
        if q0 is None: q0 = [lathe([(.11, -.2), (.14, .9), (.17, 1.38), (.30, 1.44), (.31, 1.54), (.16, 1.64), (0, 1.66)], 4, NL, 1.1, 30)]; m += grp(q0, Rn, c); R0, c0 = Rn, c
        else: m += turn(q0, Rn @ R0.T, c - c0, c0)
        top = c + Rn @ V(0, 1.18, 0); e = V(np.sin(an) * .60, 1.1 + 1.6 * ((i * 4) % 9) / 9, np.cos(an) * .46 + .0); m += chain([top, lerp(top, e, .5) - V(0, .20, 0), e], .062, IR, dens=1.) if i % 9 != 4 else chain([top, top + V(.1, -.8, .2) * 1., V(c[0] * 1.2 + .1, .42, c[2] * 1.2), V(c[0] * .75, .42, c[2] * 1.15)], .062, IR)
    m += [strip((x, y, z), l, .15, TL, i, wind=.03) for i, (x, y, z, l) in enumerate(((-.48, 3.0, .30, .6), (.46, 2.85, .30, .7), (-.25, 1.75, .56, .55), (.3, 1.4, .58, .5)))]; r = RS(935)
    for i in range(12): an = r.rand() * 6.28; R = r.uniform(2.2, 2.9); h = r.uniform(.08, .22); p = V(np.sin(an) * R, .36, np.cos(an) * R); m += [lathe([(.04, 0), (.034, h), (0, h - .006)], 6, CR, 1.).tf(None, p), lathe([(.004, 0), (.016, .022), (.009, .05), (0, .08)], 5, FL).tf(None, p + V(0, h, 0))]
    out('dun_boss_seal', m, 1024, .9, light=[[0, 1.6, 1.4, '#ff3a1e', 26, 9], [0, 1.6, -1.4, '#ff3a1e', 14, 7]], col=1.0, walk=.36, aodist=.7, tall=True, use='幕一 Boss 场地中央·九钉镇尸坛 R3.4，坛面可走；棺碰撞半径 1.0')
if __name__ == '__main__': run(E_)
