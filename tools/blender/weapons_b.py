"""符修/体修武器：握把原点，刃 +Y，刃口/指向 +Z，面法线 X。 run.sh weapons_b.py [id 子串]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np
from fx.core import *; from fx.rig import *; from fx.build import *; from fx.parts import *; from fx import mats as MT; from fx.mats import M_, CLOUD, KEY
from weapons import tassel, blade
from hero_talisman import paper, slip
R2 = np.radians
def bristle(name, col, tip, y0, y1, emi=None):
    def f(c):
        n = fbm(c.P, (220, 9, 220), 3, 5); t = np.clip((c.P[:, 1] - y0) / (y1 - y0), 0, 1); b = mix(np.broadcast_to(np.array(col, float), (c.n, 3)), tip, ss(.35, .7, t + .12 * n)) * (1 + .4 * n)[:, None]; o = dict(col=b, rough=np.full(c.n, .6), h=n * .0008)
        if emi is not None: o['emi'] = np.array(emi) * (ss(.45, .9, t + .1 * n) ** 1.5)[:, None]
        return o
    return MT.reg(name, f)
def wood(name, col, dark, ring=0., emi=None, emis=None, node=None):
    def f(c):
        n = fbm(c.P, (60, 5, 60), 4, 9); g = fbm(c.P, (180, 7, 180), 2, 4); b = mix(np.broadcast_to(np.array(col, float), (c.n, 3)), dark, ss(-.1, .5, n + g * .4)); b = b * (1 + .35 * np.clip(c.cv, -1, 1))[:, None] * (1 - .5 * np.clip(c.cav, 0, 1))[:, None]; o = dict(col=b, rough=.55 + .15 * n, h=n * .0006)
        if node: q = np.abs((c.P[:, 1] / node) % 1 - .5) * 2; k = ss(.90, .98, q); o['col'] = mix(b, np.array(dark) * .5, k * .8); o['h'] = o['h'] - k * .001
        if emi is not None: k = emis(c); o['emi'] = np.array(emi) * k[:, None]; o['col'] = mix(o['col'], (.65, .08, .04), k)
        return o
    return MT.reg(name, f)
from hero_talisman import GLY
from fx.mats import motif
# ---- 符修 ----
def tali(t):
    if t == 1:      # 狼毫符笔(大笔)
        S = wood('q1_bam', (.46, .34, .17), (.24, .16, .08), node=.17); F_ = MT.metal('q1_horn', (.20, .15, .11), wear=(.6, .5, .38)); B = bristle('q1_hair', (.62, .54, .42), (.50, .05, .03), .56, .84); T = MT.cloth('q1_tas', (.50, .10, .06), weave=0, dirtk=0)
        return [tube([V(0, y, 0) for y in (-.26, -.1, .1, .3, .50)], [.0125, .0135, .0140, .0140, .0135], 9, S, 1.5), lathe([(.013, .47), (.020, .485), (.022, .52), (.030, .555), (.031, .575)], 12, F_, 1.5), lathe([(.028, .565), (.040, .61), (.043, .65), (.036, .70), (.022, .755), (.009, .80), (.0005, .84)], 12, B, 1.6, 80), lathe([(0, -.285), (.010, -.28), (.015, -.265), (.013, -.25)], 8, F_), tassel(-.27, T, .14)]
    if t == 2:      # 桃木符剑：贯符，朱砂篆
        def em(c): return motif(GLY, np.clip(.5 + c.P[:, 2] / .062, .01, .99), ((c.P[:, 1] - .16) / .42) % 1) * ((c.P[:, 1] > .16) & (c.P[:, 1] < .98) & (np.abs(c.P[:, 2]) < .024))
        W = wood('q2_wood', (.50, .22, .11), (.27, .10, .055), emi=(.55, .13, .035), emis=em); G = MT.metal('q2_coin', (.52, .43, .22), patina=(.16, .30, .24), wear=(.85, .72, .42)); L = MT.leather('q2_grip', (.36, .07, .045), wrap=.013); P = paper('q2_paper', (.84, .63, .22), (.55, .05, .03), emi=(.35, .10, .02)); T = MT.cloth('q2_tas', (.55, .09, .05), weave=0, dirtk=0)
        o = [blade(.10, 1.04, .066, .048, .020, W, n=8, tip=.13), tube([V(0, y, 0) for y in (-.13, -.05, 0, .05, .085)], [.0135, .016, .0145, .016, .0145], 9, L, 1.5, ell2=1.25), bevelbox((0, .098, 0), (.018, .016, .082), .008, None, W, 1.4), lathe([(0, -.165), (.014, -.160), (.021, -.145), (.013, -.128)], 10, G), tassel(-.150, T, .17)]
        for z in (-.055, .055): o.append(lathe([(.007, -.004), (.021, -.004), (.024, 0), (.021, .004), (.007, .004), (.007, -.004)], 10, G, 1.5).tf(rot('z', 90)).tf(t=V(.020, .098, z)))
        s = slip(.085, .24, P, nv=5, dens=2.4); s.tf(rot('y', 90) @ rot('z', 8)); s.tf(t=V(.010, .30, 0)); o.append(s); s = slip(.085, .24, P, nv=5, dens=2.4); s.tf(rot('y', -90) @ rot('z', 8)); s.tf(t=V(-.010, .30, 0)); o.append(s); return o
    # 敕天罗盘
    G = MT.metal('q3_gold', (.80, .58, .27), art=CLOUD, arts=.036, artd=.0012, wear=(1., .9, .6), dark=(.18, .07, .03)); Z = MT.metal('q3_blk', (.10, .095, .10), rough=.4, wear=(.55, .42, .25)); E = MT.flat('q3_sig', (1., .66, .25), .4, 0., emi=(1., .50, .13)); J = MT.flat('q3_gem', (.8, .16, .06), .2, 0., emi=(1., .22, .05)); L = MT.leather('q3_grip', (.34, .05, .04), wrap=.013); T = MT.cloth('q3_tas', (.62, .10, .06), weave=0, dirtk=0); C = V(0, .44, 0); R = rot('z', 90); r = .185
    o = [tube([V(0, y, 0) for y in (-.24, -.1, 0, .1, .22)], [.0135, .016, .0148, .016, .015], 9, L, 1.5), lathe([(0, -.29), (.012, -.28), (.024, -.262), (.020, -.245), (.013, -.235)], 8, G), lathe([(.015, .20), (.026, .215), (.030, .235), (.020, .262)], 10, G), tassel(-.27, T, .15)]
    o.append(lathe([(0, -.012), (r * .60, -.012), (r * .63, -.016), (r * .72, -.016), (r * .74, -.010), (r * .80, -.010), (r * .84, -.018), (r * .97, -.016), (r, 0), (r * .97, .016), (r * .84, .018), (r * .80, .010), (r * .74, .010), (r * .72, .016), (r * .63, .016), (r * .60, .012), (0, .012)], 28, G, 1.4).tf(R, C)); o.append(lathe([(0, -.0135), (r * .58, -.0135), (r * .58, .0135), (0, .0135)], 20, Z, 1.2).tf(R, C)); o.append(ball(C, .030, J, 8, 5))
    for k in range(8):
        a = np.pi / 4 * k; d = V(0, np.cos(a), np.sin(a)); t_ = V(0, -np.sin(a), np.cos(a)); B = np.stack([V(1, 0, 0), d, t_], 1)
        for j in range(3): o.append(bevelbox(C + d * r * (.30 + .10 * j), (.0165, .006, r * (.055 + .03 * j)), .003, B, E, 1.4) if (k + j * 3) % 4 else join([bevelbox(C + d * r * (.30 + .10 * j) + t_ * sg * r * (.034 + .018 * j), (.0165, .006, r * (.018 + .012 * j)), .003, B, E, 1.4) for sg in (1, -1)]))
        l = .30 if k == 0 else .10 if k % 2 == 0 else .055
        if k != 4: o.append(tube([C + d * r * .97, C + d * (r + l * .35), C + d * (r + l)], [.020, .017 if k == 0 else .012, .001], 5, G, 1.3))
    return o
def ball(c, r, mat, nu=8, nv=5): a = np.linspace(-np.pi / 2, np.pi / 2, nv + 2); return lathe([(np.cos(x) * r, np.sin(x) * r) for x in a], nu, mat, 1.2, 80).tf(t=np.asarray(c, float))
# ---- 体修：杖 ----
def shaft(y0, y1, r, mat, n=9, wob=0., nu=9): ys = np.linspace(y0, y1, n); rg = np.random.RandomState(4); return tube([V(wob * rg.randn(), y, wob * rg.randn()) for y in ys], [r * (1 + .06 * np.sin(i * 2.1)) for i in range(n)], nu, mat, 1.1)
def band_(y, h, r, mat, nu=12): return lathe([(r * .9, y - h), (r * 1.12, y - h * .8), (r * 1.12, y + h * .8), (r * .9, y + h)], nu, mat, 1.3)
def staff(t):
    if t == 1:      # 枣木棍：铁箍、缠布
        W = wood('m1_wood', (.24, .115, .065), (.11, .05, .03)); I = MT.metal('m1_iron', (.24, .23, .23), wear=(.66, .64, .60)); C = MT.leather('m1_wrap', (.46, .40, .31), wrap=.024, rough=.85)
        return [shaft(-.80, 1.00, .0215, W, 10, .003), shaft(-.13, .15, .0245, C, 4)] + [band_(y, h, .0235, I) for y, h in ((-.78, .035), (-.62, .012), (.98, .045), (.84, .012), (.42, .012))] + [lathe([(0, 1.04), (.018, 1.035), (.026, 1.02), (.026, .99)], 10, I), lathe([(0, -.83), (.018, -.825), (.025, -.81), (.025, -.79)], 10, I)]
    if t == 2:      # 九环锡杖
        W = wood('m2_wood', (.095, .06, .05), (.045, .03, .028)); B = MT.metal('m2_brass', (.60, .44, .22), art=CLOUD, arts=.04, artd=.001, wear=(.96, .82, .52), patina=(.14, .24, .19)); R_ = MT.metal('m2_ring', (.66, .56, .36), wear=(1., .9, .66)); o = [shaft(-.82, .92, .0205, W, 8), band_(-.80, .05, .023, B), band_(-.5, .012, .022, B), band_(.40, .012, .022, B), band_(.86, .07, .024, B), lathe([(0, -.90), (.008, -.88), (.022, -.845), (.022, -.82)], 8, B)]
        hp = lambda a: V(0, 1.16 + .20 * np.cos(a) * (1.18 if np.cos(a) > 0 else 1), .150 * np.sin(a) * (1 - .12 * np.cos(a))); n = 22; q = [hp(a) for a in np.linspace(R2(180), R2(540), n)]; o.append(tube(q, [.0125] * n, 7, B, 1.3)); o.append(tube([V(0, .92, 0), V(0, 1.10, 0), V(0, 1.24, 0), V(0, 1.42, 0), V(0, 1.53, 0)], [.018, .022, .012, .020, .001], 7, B, 1.3)); o += [ball(V(0, 1.10, 0), .034, B), ball(V(0, 1.24, 0), .022, B)]
        for k, a in enumerate(R2(np.array([42, 72, 104, 136, -42, -72, -104, -136]))): c = hp(a); s = np.sign(a); m = lathe([(.030, -.005), (.040, -.005), (.040, .005), (.030, .005), (.030, -.005)], 10, R_, 1.3); m.tf(rot('x', 90) @ rot('y', 0)); m.tf(rot('y', 60 + 25 * (k % 3)), c + V(0, -.036, .006 * s)); o.append(m)
        return o
    # 须弥月牙铲：月牙 + 铲
    W = MT.metal('m3_shaft', (.11, .085, .085), rough=.42, wear=(.62, .45, .24), art=None); G = MT.metal('m3_gold', (.80, .57, .25), art=CLOUD, arts=.045, artd=.0016, wear=(1., .9, .6), dark=(.20, .07, .03), emi=(1., .30, .05)); S = MT.metal('m3_steel', (.52, .50, .48), rough=.32, wear=(.96, .93, .88)); J = MT.flat('m3_gem', (1., .45, .12), .25, 0., emi=(1., .42, .09))
    o = [shaft(-.80, .92, .0225, W, 8), band_(-.76, .06, .026, G), band_(.30, .014, .024, G), band_(-.34, .014, .024, G), band_(.86, .08, .027, G), ball(V(0, 1.00, 0), .060, G, 10, 6), ball(V(0, 1.00, 0), .066, J, 6, 3) if False else ball(V(.045, 1.00, 0), .028, J), ball(V(-.045, 1.00, 0), .028, J)]
    n = 15; q = []
    for a in np.linspace(R2(-118), R2(118), n):     # 月牙，开口朝上
        k = 1 - (abs(a) / R2(118)) ** 2.2; w = .010 + .075 * k; d = V(0, -np.cos(a), np.sin(a)); c = V(0, 1.265, 0) + d * .185; q.append([c + V(x, 0, 0) - d * y * w for x, y in ((0, -.5), (.010, -.1), (.010, .2), (0, .55), (-.010, .2), (-.010, -.1))])
    o.append(grid(np.array(q), S, 1.1, True, True, 30)); q = []
    for y, w in ((-.80, .028), (-.86, .070), (-.95, .098), (-1.06, .118), (-1.12, .120)): q.append([V(x * (1 if y > -1.1 else .15), y + z * z * (.0 if y > -1. else .035), z * w) for x, z in ((.012, 0), (.009, .6), (0, 1), (-.009, .6), (-.012, 0), (-.009, -.6), (0, -1), (.009, -.6))])
    o.append(grid(np.array(q), S, 1.1, True, True, 30)); o += [tube([V(0, .99, sg * .04), V(0, 1.02, sg * .10), V(0, 1.09, sg * .115)], [.018, .013, .002], 6, G) for sg in (1, -1)]; return o
# ---- 体修：拳甲（指向 +Z，拇指侧 +Y，手背朝 ±X：右手手背 = -X） ----
def fist(t, side):
    M1 = {1: MT.leather('g1_wrap', (.46, .40, .32), wrap=.020, rough=.85), 2: MT.metal('g2_iron', (.34, .33, .34), rough=.42, wear=(.82, .78, .70), art=None), 3: MT.metal('g3_gold', (.80, .57, .25), art=CLOUD, arts=.05, artd=.0016, wear=(1., .9, .6), dark=(.22, .07, .03), emi=(1., .32, .05))}[t]; M2 = {1: MT.metal('g1_stud', (.30, .28, .27), wear=(.72, .68, .60)), 2: MT.metal('g2_brass', (.62, .46, .22), wear=(.98, .84, .54)), 3: MT.flat('g3_gem', (1., .46, .13), .25, 0., emi=(1., .42, .09))}[t]
    k = {1: 1., 2: 1.12, 3: 1.26}[t]; o = []; x = lambda v: side * v; ex = .058 * k; ey = .062 * k
    secs = [(-.185, 1.0, 1.0), (-.12, .86, .86), (-.055, .92, .98), (.00, 1.02, 1.08), (.036, 1.0, 1.06), (.056, .72, .84)]; q = []
    for z, a, b in secs: q.append([V(side * .004 + np.sign(np.cos(g)) * abs(np.cos(g)) ** .75 * ex * a, np.sign(np.sin(g)) * abs(np.sin(g)) ** .75 * ey * b, z) for g in np.linspace(0, 2 * np.pi, 12, endpoint=False)])
    q.append([V(0, 0, .058)] * 12); g_ = grid(np.array(q), M1, 1.4, True, False, 45); o.append(g_)
    for j in range(4):
        y = (.040 - .027 * j) * k
        if t == 1: o.append(ball(V(x(.018), y, .056), .013, M2, 6, 3))
        elif t == 2: o.append(tube([V(x(.050), y, .010), V(x(.052), y, .062), V(x(.040), y, .11), V(x(.012), y, .150)], [.012, .011, .008, .001], 5, M2, 1.3))       # 虎爪
        else: o.append(bevelbox((x(.014), y, .072), (.024, .0125, .020), .007, None, M1, 1.4))
    if t >= 2:
        for z0, w in ((-.15, 1.18), (-.09, 1.08)) if t == 2 else ((-.20, 1.42), (-.13, 1.26), (-.06, 1.12)):          # 臂套叠甲
            Q = np.array([[V(x(np.cos(a) * ex * w * (1 + .18 * u)), np.sin(a) * ey * w * (1 + .10 * u), z0 - .055 * u * (1 + .4 * np.cos(a))) for a in R2(np.linspace(-105, 105, 9))] for u in (-.6, .2, 1.)]); o += shell(Q, .008, M1, M1, flip=side < 0, dens=1.2)
    if t == 3:
        o.append(ball(V(x(ex * 1.02), 0, -.01), .024, M2, 8, 4))
        for sg in (-1, 0, 1): o.append(tube([V(x(ex * 1.2), sg * .035, -.17), V(x(ex * 1.7), sg * .055, -.235), V(x(ex * 1.75), sg * .075, -.32)], [.018, .014, .001], 5, M1, 1.2))
    return o
SET = {}
for t in (1, 2, 3): SET[f'weapon_talisman_t{t}'] = (lambda t=t: tali(t), dict(kind='weapon', tier=t, base=[0, .10 if t == 2 else .30, 0]))
for t in (1, 2, 3): SET[f'weapon_monk_t{t}'] = (lambda t=t: staff(t), dict(kind='weapon', weaponKind='staff', tier=t, base=[0, .45, 0]))
for t in (1, 2, 3):
    for s, sfx in ((-1, ''), (1, '_l')): SET[f'weapon_monk_fist_t{t}{sfx}'] = (lambda t=t, s=s: fist(t, s), dict(kind='weapon', weaponKind='gauntlet', tier=t, socket='hand_l' if s > 0 else 'hand_r', base=[0, 0, 0], tip=[0, 0, .16]))
if __name__ == '__main__':
    A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n, (fn, meta) in SET.items():
        if A and not any(a in n for a in A): continue
        m = finalize(join(fn())); a = Atlas(n, 512 if 'fist' not in n else 256, q=88); a.parts = [m]; a.bake(aodist=.05, ground=False, aores=256); meta.setdefault('tip', [0, round(float(m.P[:, 1].max()), 3), 0]); export(n, [(a, {n: m})], height=round(float(np.ptp(m.P[:, 1])), 2), radius=.1, meta=meta)
