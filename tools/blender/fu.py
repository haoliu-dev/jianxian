"""符修·清俊文士（与女剑仙同一着色语言）：半束长发玉冠、月白交领、竹青大袖外衫前开、六符绕身、背负卷轴。 run.sh fu.py [--fast]"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from yao_lib import *
import jian as J_, hero_talisman as HT
from jian import silk, gold, flat, lock, cust
HS0 = J_.headsdf; J_.headsdf = lambda P: smin(smin(HS0(P), cap(mirX(P), (.0400, -.056, .010), (.0125, -.0945, .0560), .0195, .0125), .016), cap(mirX(P), (.030, -.10, -.030), (.036, -.20, -.034), .022, .030), .02)      # 男相：下颌方、颈粗
C0 = J_.C0; FAST = '--fast' in ARGV; NS = 7
CREAM = (.985, .965, .90); CSH = (.80, .76, .80); JD = (.32, .74, .60); JDS = (.16, .52, .50); DEEP = (.07, .36, .36); DEEPS = (.04, .22, .27); MINT = (.74, .94, .85); MINTS = (.50, .77, .76); YEL = (.99, .80, .32); RED = (.85, .19, .10)
YT, YH = 1.045, .13
def hem(a, t): return V(np.sin(a) * lerp(.128, .34, t ** 1.1), lerp(YT, YH, t), np.cos(a) * lerp(.104, .30, t ** 1.1) - .07 * t * (1 - np.cos(a)) * .5)
def rig_f():
    sk, hu = humanoid(shw=.168, hipw=.082, arm=(.280, .262), leg=(.945, .515, .088), neck=1.482, handscale=.95); J = sk.p; an = R2(np.linspace(34, 326, NS)); sk.fan = an
    for i, a in enumerate(an): sk.chain(f'sk{i}', 'hips', [hem(a, t) for t in (0, .34, .68, 1.)], stiff=(.22, .09, .05), drag=.07, rad=.02, grav=.65, group=('sk', 'open'))
    sk.chain('tab', 'hips', [V(0, 1.03, .108), V(0, .80, .155), V(0, .56, .19), V(0, .33, .21)], stiff=(.24, .10, .06), drag=.05, rad=.02, grav=.7)
    for sd, sg in (('l', 1), ('r', -1)): E, W = J('foarm_' + sd), J('wrist_' + sd); p = lerp(E, W, .5); sk.chain('sv_' + sd, 'foarm_' + sd, [p, p + V(sg * .01, -.16, -.03), p + V(sg * .02, -.33, -.05), p + V(sg * .03, -.50, -.06)], stiff=(.14, .06, .04), drag=.07, rad=.02, grav=.65)
    sk.chain('hr', 'head', [C0 + V(0, .03, -.10), C0 + V(0, -.15, -.165), C0 + V(0, -.36, -.19), C0 + V(0, -.60, -.23)], stiff=(.28, .13, .08), drag=.10, rad=.03, grav=.55)
    for sd, sg in (('l', 1), ('r', -1)): sk.chain('rb_' + sd, 'head', [C0 + V(sg * .012, .12, -.10), C0 + V(sg * .06, .05, -.21), C0 + V(sg * .11, -.18, -.28), C0 + V(sg * .14, -.42, -.31), C0 + V(sg * .15, -.66, -.32)], stiff=(.18, .11, .08, .06), drag=.15, rad=.02, grav=.5)
    sk.chain('sash', 'hips', [V(-.09, 1.02, .09), V(-.125, .87, .13), V(-.14, .70, .15), V(-.145, .50, .16)], stiff=(.24, .13, .08), drag=.12, rad=.015, grav=.7)
    for sd in 'lr': sk.caps += [('thigh_' + sd, J('shin_' + sd), .075, .055), ('shin_' + sd, J('foot_' + sd), .055, .045)]
    sk.caps += [('spine', V(0, 1.36, -.01), .092, .098), ('hips', V(0, 1.03, 0), .11, .10)]; N = HT.NORB
    for k in range(N): a = 2 * np.pi * k / N; o = V(np.sin(a), 0, np.cos(a)); sk.add(f'orb{k}', 'root', V(0, HT.ORB_Y, 0) + o * HT.ORB_R, (0, 1, 0), o)
    ids = [sk.i(f'orb{k}') for k in range(N)]; ich, ihp = sk.i('chest'), sk.i('hips')
    def extra(o, D, X):
        r, dy, ph, tilt, bob = o['ob']; c = X[ihp] * .5 + X[ich] * .5; C = V(c[0], c[1] - 1.13, c[2])
        for k, i in enumerate(ids): R = rot('y', ph); d = unit(V(np.sin(2 * np.pi * k / N), 0, np.cos(2 * np.pi * k / N))); tn = V(d[2], 0, -d[0]); w = np.sin(np.radians(bob) + k * 2 * np.pi / N * 2); D[i] = R @ rot(tn, tilt + 5 * w); X[i] = C + R @ (d * r) + V(0, HT.ORB_Y + dy + .035 * w, 0)
        return ids
    hu.extra = extra; return sk, hu
def torso(sk):
    J = sk.p
    def f(P):
        Q = mirX(P); d = ell(Q, (0, 1.275, -.010), (.134, .160, .092)); d = smin(d, ell(Q, (0, 1.10, 0), (.100, .14, .080)), .05); d = smin(d, ell(Q, (0, .99, -.004), (.126, .10, .100)), .06); return smin(d, path(Q, [(0, 1.44, -.022), (.078, 1.420, -.018), J('uparm_l'), lerp(J('uparm_l'), J('foarm_l'), .6)], [.046, .043, .044, .040], .03), .04)
    return f
def hairs(sk, H):
    c = C0; L = lambda *p: [c + V(*q) for q in p]; o = []
    def hs(P): q = P - c; a = mirX(q); d = ell(a, (0, .031, -.017), (.0875, .0980, .1035)); d = smax(d, -ell(a, (0, -.046, .110), (.0785, .128, .100)), .010); return smax(d, -(a[:, 1] + .070 - .42 * (a[:, 2] + .09)), .006)
    m = sculpt(hs, c + V(-.12, -.13, -.16), c + V(.12, .17, .12), .0062, 900, H, 1.1); m.x['ht'] = np.zeros(len(m.P)); cust(m, c + V(0, .01, -.015), k=.6); o.append(on(sk, m, 'head'))
    B = [(L((-.010, .124, .012), (-.034, .110, .078), (-.060, .060, .098), (-.076, .010, .086), (-.080, -.030, .074)), .044, (-.4, .3, 1)), (L((-.012, .124, -.005), (-.050, .108, .056), (-.082, .050, .068), (-.092, -.020, .056), (-.088, -.085, .052)), .040, (-.7, .3, 1)), (L((-.008, .124, .016), (.012, .112, .086), (.030, .078, .108), (.040, .040, .106), (.040, .012, .100)), .034, (.1, .2, 1)), (L((-.006, .124, .010), (.036, .110, .074), (.066, .064, .092), (.082, .010, .080), (.084, -.030, .070)), .042, (.4, .3, 1)), (L((-.006, .124, -.005), (.050, .108, .050), (.086, .050, .062), (.094, -.020, .052), (.090, -.090, .048)), .040, (.7, .3, 1)), (L((-.012, .124, .015), (-.010, .114, .086), (-.020, .088, .106), (-.034, .058, .108)), .020, (0, .2, 1))]
    for p, w, up in B: o.append(on(sk, lock(p, w, H, .36, 8, 3, (.30, .95, 1., .80, .45, .02), up), 'head'))
    q = chn(sk, 'hr')['pts']; rg = np.random.RandomState(4)
    for x, l, w, z in ((0, 1., .115, -.012), (-.050, .95, .090, 0), (.050, .97, .090, 0), (-.085, .80, .062, .02), (.085, .78, .062, .02), (.02, .88, .07, -.03)):
        e = V(.015 * rg.randn(), 0, 0); m = lock([q[0] + V(x * .7, .03, z), q[1] + V(x, 0, z), lerp(q[1], q[2], l) + V(x * 1.15, 0, z) + e, lerp(q[1], q[3], l * .85) + V(x * 1.1, 0, z) + e, lerp(q[1], q[3], l) + V(x * .7, 0, z - .02) + e * 2], w, H, .42, 9, 3, (.6, 1., 1.05, .95, .60, .03), (0, 0, -1), 0., 1., .35, c + V(0, -.3, -.05)); o.append(cw(sk, m, 'hr', 'head', .10))
    for sg in (1, -1):     # 半束：两鬓向后拢入冠
        m = lock(L((sg * .070, .070, .040), (sg * .092, .050, -.020), (sg * .062, .085, -.090), (sg * .015, .112, -.112)), .036, H, .40, 7, 3, (.4, 1., .9, .6), (sg, .3, 0)); o.append(on(sk, m, 'head'))
    k = lathe([(0, -.02), (.030, -.004), (.036, .024), (.026, .050), (0, .062)], 9, H, 1.2).tf(rot('x', -32)).tf(t=c + V(0, .118, -.095)); k.x['ht'] = np.zeros(len(k.P)); o.append(on(sk, k, 'head')); return o
def outfit(sk, t):
    p = f'f{t}_'; rich = t == 2; f = torso(sk); J = sk.p; G = gold(p + 'gold', (.96, .74, .34), (.62, .34, .14)) if rich else gold(p + 'gold', (.70, .56, .36), (.40, .28, .20)); g_ = (GOLD, .7) if rich else ((.62, .50, .32), .2)
    W_ = silk(p + 'inner', CREAM, CSH, (1., 1., 1.), fold=.45); K = silk(p + 'deep', DEEP, DEEPS, (.20, .56, .52), fold=.6, trims=[(0, .0045, *g_)]); R = silk(p + 'red', RED, (.60, .08, .08), (.98, .38, .22), fold=.5)
    base = [(0, MINT, MINTS), (.35, (.58, .88, .76), (.36, .68, .68)), (.72, JD, JDS), (1., (.10, .46, .44), (.05, .30, .36))] if rich else [(0, (.90, .92, .84), (.66, .70, .74)), (.6, (.74, .84, .74), (.50, .62, .64)), (1., (.44, .64, .56), (.26, .44, .46))]
    CT = silk(p + 'coat', JD, grad=base, trims=[(0, .006, *g_), (.014, .040, DEEP, 0), (.046, .049, *g_)] if rich else [(0, .026, (.22, .44, .42), 0)], mot=(.17, (.96, 1., .86), .55, .45) if rich else None, vfold=6., fold=.8); LN = silk(p + 'lin', (.97, .84, .50) if rich else (.70, .76, .70), (.82, .60, .38) if rich else (.48, .55, .60), fold=.5)
    b0 = MT.MATS[p + 'inner']; ac = MINT if rich else (.88, .91, .83); as_ = MINTS if rich else (.64, .69, .73)
    def bdy(c): o = b0(c); k = ss(.095, .105, np.abs(c.P[:, 0])) * (c.P[:, 1] > 1.18); n = fbm(c.P, (13, 3, 13), 2, 1); o['col'] = mix(o['col'], mix(np.broadcast_to(np.array(ac), (c.n, 3)), as_, ss(.02, .16, n) * .5), k); return o
    MT.reg(p + 'bdy', bdy)
    bd = sculpt(lambda P: smax(smax(f(P) - .003, P[:, 1] - 1.478, .006), .985 - P[:, 1], .005), (-.42, .95, -.18), (.42, 1.50, .18), .0115, 1000, M_(p + 'bdy'), 1.); r = [rigid(sk, bd, torso_segs(sk)[:4] + arm_segs(sk, 'l')[:2] + arm_segs(sk, 'r')[:2], .07)]; ts = torso_segs(sk)[:4]
    nk = tube([V(0, 1.462, -.031), V(0, 1.486, -.029), V(0, 1.508, -.0265)], [.062, .052, .048], 14, W_, 1.4); r.append(rigid(sk, nk, [('chest', V(0, 1.40, -.02), V(0, 1.45, -.02), .05), ('neck', J('neck'), J('neck') + V(0, .05, 0), .05)], .04))
    for off, sg, m_ in ((.004, -1, R), (.009, 1, K)): s = strap(f, [V(0, 1.492, -.068), V(sg * .040, 1.488, -.042), V(sg * .054, 1.45, .012), V(sg * .038, 1.37, .078), V(-sg * .014, 1.23, .095), V(-sg * .070, 1.09, .078)], .036, .006, off, 14, m_, cross=4); s.x['hem'] = np.maximum(np.minimum(s.v, 1 - s.v) * .036, 1e-4); r.append(rigid(sk, s, ts, .08))
    ring = lambda y, a=.15: [V(np.sin(q) * a, y, np.cos(q) * a * .82) for q in np.linspace(0, 2 * np.pi, 12, endpoint=False)]
    for y, w, off, m_ in ((1.060, .100, .006, K), (1.062, .022, .016, R)): s = strap(f, ring(y), w, .007, off, 20, m_, cross=4, closed=True); s.x['hem'] = np.maximum(np.minimum(s.v, 1 - s.v) * w, 1e-4) if w > .05 else np.full(len(s.P), 9.); r.append(rigid(sk, s, ts[:3], .08))
    r.append(rigid(sk, lathe([(.026, -.004), (.027, .004), (.018, .010), (0, .012)], 10, flat(p + 'jade', (.52, .90, .74), .25, (.05, .13, .09)) if rich else G, 1.6).tf(rot('x', 90)).tf(t=V(0, 1.062, .112)), ts[:3], .08))
    # 内裳前摆 + 外衫(前开)
    q = chn(sk, 'tab')['pts']; m = ribbon([q[0], q[1], q[2], q[3] + V(0, -.05, 0)], .21, 9, W_, up=(0, 0, 1), th=.005, taper=(.80, 1., 1.12, 1.18), cross=6, bow=-.03); r.append(cw(sk, m, 'tab', 'hips', .1)); m = ribbon([q[0] + V(0, 0, .014), q[1] + V(0, 0, .018), q[2] + V(0, 0, .020)], .085, 7, K, up=(0, 0, 1), th=.005, taper=(.9, 1., 1.05, .1), cross=4, bow=-.006); m.x['hem'] = np.maximum(np.minimum(np.minimum(m.u, 1 - m.u) * .085, (1 - m.v) * .4), 1e-4); r.append(cw(sk, m, 'tab', 'hips', .1))
    a = R2(np.linspace(28, 332, 31)); n = 10; vv = np.linspace(0, 1, n); Q = np.zeros((n, len(a), 3)); lk = 1. if rich else .88
    for i, v in enumerate(vv): pl = 1 + .10 * v * np.cos(a * 11); tail = .10 * v ** 3 * np.maximum(0, -np.cos(a)) + .10 * v ** 3 * np.exp(-((np.abs(np.degrees(a) - 180) - 145) / 18) ** 2); Q[i] = np.array([hem(x, v * lk) for x in a]) * np.stack([pl, 0 * pl + 1, pl], 1) + V(0, .006, 0); Q[i, :, 1] -= tail * .55; o = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); Q[i] += o * (.006 + .012 * np.sin(v * np.pi * 2 - .6) * v)
    ids = [chn(sk, f'sk{i}')['ids'] for i in range(NS)]
    for i, m in enumerate(shell(Q, .006, CT, LN, densin=.55, flip=True)):
        if i < 2: m.x['hem'] = np.maximum(np.minimum((1 - m.v) * .92, np.minimum(m.u, 1 - m.u) * 1.7), 1e-4)
        v = np.clip((YT - m.P[:, 1]) / (YT - YH), 0, 1); u = (np.arctan2(m.P[:, 0], m.P[:, 2] + .035 * v) % (2 * np.pi) - sk.fan[0]) / (sk.fan[-1] - sk.fan[0]) * (NS - 1); m.W = cols(sk, m.P, ids, 'hips', v, .10, np.clip(u, 0, NS - 1 - 1e-4)); r.append(m)
    # 外衫上身：两襟斜垂至腰
    for sg in (1, -1): s = strap(f, [V(sg * .02, 1.478, -.085), V(sg * .062, 1.470, -.035), V(sg * .088, 1.42, .03), V(sg * .090, 1.30, .075), V(sg * .078, 1.17, .072), V(sg * .078, 1.04, .085)], .074, .007, .011, 12, CT, cross=5); s.x['hem'] = np.maximum(np.minimum(s.v, 1 - s.v) * .15, .05); r.append(rigid(sk, s, ts, .08))
    bk = sculpt(lambda P: smax(smax(smax(f(P) - .012, -(f(P) + .010), .003), P[:, 2] + .028 + .02 * (np.abs(P[:, 0]) > .11), .004), smax(P[:, 1] - 1.476, 1.03 - P[:, 1], .004), .004), (-.24, 1.0, -.18), (.24, 1.50, .02), .0115, 420, CT, .7); bk.v = np.clip((1.48 - bk.P[:, 1]) * .7, 0, 1); bk.x['hem'] = np.full(len(bk.P), 9.); r.append(rigid(sk, bk, ts + arm_segs(sk, 'l')[:1] + arm_segs(sk, 'r')[:1], .08))
    S, E, W = J('uparm_l'), J('foarm_l'), J('wrist_l'); Q, D = bellsleeve(S, E, W, .052, .080, .46 if rich else .36, .10, .82, 10, 14, 1, pleat=.004); Q[-1, :, 1] -= 0; ms = shell(Q, .005, CT, LN, closed=True, densin=.6)
    for m in ms[:2]: m.x['hem'] = np.maximum((1 - m.v) * .55, 1e-4)
    m = join(ms)
    for mm, sd in ((m, 'l'), (m.mirror(), 'r')): ch = chn(sk, 'sv_' + sd); p0 = ch['pts'][0]; W1 = skin(sk, mm.P, arm_segs(sk, sd), .06); v = np.clip((p0[1] - .02 - mm.P[:, 1]) / .46, 0, 1); k = ss(.0, .25, v) * ss(.35, .7, mm.v); W2 = cols(sk, mm.P, [ch['ids']], 'foarm_' + sd, v, .05, np.zeros(len(mm.P))); mm.W = W1 * (1 - k)[:, None] + W2 * k[:, None]; r.append(mm)
    # 系带、符囊、书卷
    q = chn(sk, 'sash')['pts']; r += [cw(sk, ribbon([q[0] + V(d, 0, .016), q[1] + V(d * 1.6, 0, .018), q[2] + V(d * 2.2, 0, .014), q[3] + V(d * 2.6, l, .012)], .028, 8, R, taper=(.6, 1, 1, 1.15), up=(-.4, 0, 1), bow=.003, th=.003), 'sash', 'hips', .06) for d, l in ((0, 0), (-.022, .10))]
    PP = HT.paper(p + 'paper', (1., .86, .42), (.80, .10, .05), emi=(.55, .16, .04) if rich else None); PB = HT.paper(p + 'pap2', (1., .84, .38), (.82, .10, .05), emi=(.85, .32, .08) if rich else (.25, .07, .02))
    for a_, y in ((62, 1.0), (80, 1.0)): m = HT.slip(.066, .20, PP, bow=.004); d = V(np.sin(R2(a_)), 0, np.cos(R2(a_))); m.P = m.P + V(0, -.10, 0); m.tf(rot('y', a_) @ rot('x', -9), V(d[0] * .172, y, d[2] * .15)); v = np.clip((YT - m.P[:, 1]) / (YT - YH), 0, 1); m.W = cols(sk, m.P, ids, 'hips', v, .10, np.full(len(m.P), (R2(a_) - sk.fan[0]) / (sk.fan[-1] - sk.fan[0]) * (NS - 1))); r.append(m)
    sh = HT.orbs(sk, .092, .25, PB, G if rich else None); B_ = pm(p + 'bam', (.80, .62, .34), (.52, .34, .22), None, None); A_, Z_ = V(.17, 1.47, -.165), V(-.15, 1.08, -.175)      # 背负卷轴筒
    sc = [tube([lerp(A_, Z_, x) for x in (0, .03, .5, .97, 1.)], [.028, .036, .036, .036, .028], 9, W_ if rich else B_, 1.), *[tube([lerp(A_, Z_, x), lerp(A_, Z_, x + .05)], [.041, .041], 9, K, 1.2) for x in (.06, .88)], tube([lerp(A_, Z_, -.06), lerp(A_, Z_, 1.06)], [.012, .012], 6, G), tube([lerp(A_, Z_, .47), lerp(A_, Z_, .53)], [.039, .039], 9, R, 1.)]; sh.append(on(sk, join(sc), 'chest')); s = strap(f, [V(.13, 1.452, -.02), V(.07, 1.38, .08), V(-.05, 1.22, .10), V(-.12, 1.12, .02), V(-.04, 1.24, -.11), V(.09, 1.41, -.09)], .022, .006, .017, 16, R if rich else B_, cross=3, closed=True); sh.append(rigid(sk, s, ts, .08))
    if rich:        # 云肩：四瓣如意
        YN = silk(p + 'yun', DEEP, DEEPS, (.16, .54, .50), trims=[(0, .006, *g_), (.012, .0145, *g_)], fold=.4)
        for a0 in (38, 142, 218, 322): d = V(np.sin(R2(a0)), 0, np.cos(R2(a0))); pts = [V(0, 1.476, -.022) + d * .048, V(0, 1.445, -.02) + d * .110, V(0, 1.385, -.015) + d * .178]; pts = [onto(f, np.array([x]), .022)[0] for x in pts]; m = ribbon(pts, .150, 6, YN, up=d + V(0, .4, 0), th=.005, taper=(.50, .95, 1., .12), cross=5, bow=-.012); m.x['hem'] = np.maximum(np.minimum(np.minimum(m.u, 1 - m.u) * .14, (1 - m.v) * .16), 1e-4); sh.append(rigid(sk, m, ts[2:4] + arm_segs(sk, 'l')[:1] + arm_segs(sk, 'r')[:1], .08))
    mk = lambda a, b, r0, r1, m, n=4: tube([lerp(E, W, x) for x in np.linspace(a, b, n)], np.linspace(r0, r1, n), 10, m, 1.3, True, up=(0, 0, 1)); b = join([mk(.30, .98, .036, .030, W_), mk(.88, .99, .034, .032, K, 3)]); br = [on(sk, b, 'foarm_l'), on(sk, b.mirror(), 'foarm_r')]; br.append(HT.heldslip(sk, PP))
    c = C0 + V(0, .118, -.095); ax = rot('x', -32); JD_ = flat(p + 'crj', (.56, .92, .76) if rich else (.80, .86, .78), .25, (.05, .13, .09) if rich else None); cr = [lathe([(.036, -.012), (.043, -.006), (.041, .020), (.045, .036), (.034, .040)], 14, JD_, 1.5).tf(ax, c), lathe([(.044, -.013), (.047, -.008), (.044, -.002)], 14, G, 1.5).tf(ax, c), tube([c + ax @ V(-.115, .018, 0), c + ax @ V(.105, .018, 0)], [.0035, .0045], 5, G), ball_(c + ax @ V(.108, .018, 0), .009, JD_)]
    if rich: cr += [strand([c + ax @ V(0, .000, .046), c + ax @ V(0, .040, .056), c + ax @ V(0, .082, .034)], .052, .25, 3, 5, G, taper=(.7, 1., .75, .05), up=(0, 0, 1))]
    cr = [on(sk, join(cr), 'head')]
    for sd in 'lr': q = chn(sk, 'rb_' + sd)['pts']; k_ = 1. if rich else .75; cr.append(cw(sk, ribbon([q[0], q[1], lerp(q[1], q[2], k_), lerp(q[1], q[3], k_), lerp(q[1], q[4], k_)], .028, 12, silk(p + 'rib', YEL, (.86, .50, .20), (1., .94, .6), fold=.3), taper=(.45, .9, 1, 1, 1.1), up=(0, .2, -1), bow=.004, th=.0028), 'rb_' + sd, 'head', .04))
    bt = J_.bootj(sk, J_.bootm(p + 'boot', (.92, .93, .88), (.68, .72, .80), DEEP, GOLD if rich else (.6, .62, .5), .7 if rich else 0.), K, G); return dict(robe=join(r), shoulder=join(sh), bracer=join(br), boots=join(bt), crown=join(cr))
def ball_(c, r, m): return lathe([(0, -r), (r * .8, -r * .6), (r, 0), (r * .8, r * .6), (0, r)], 7, m, 1.2).tf(t=c)
def build(fast=False, tiers=(1, 2)):
    sk, hu = rig_f(); J_.facemat('fskin', (.965, .825, .735), (.84, .60, .54), iris=((.04, .16, .13), (.12, .50, .38), (.62, .95, .70)), lip=(.80, .52, .46), mark=False, es=.88, ey=-.0105, male=1.); H = J_.hairm('fhair', False); hd = J_.head(sk, M_('fskin')); hands = [hand_mesh(sk, sd, 400, M_('fskin'), s=.95, dens=1., thick=.92) for sd in 'lr']; LG = silk('fleg', (.90, .92, .88), (.66, .70, .80), fold=.4)
    base = dict(head=hd, body=join(hands + [J_.legs(sk, LG, 700)]), hair=join(hairs(sk, H))); S = 512 if fast else 1024; at = []
    a = Atlas('fu_head', S, q=90, ao=.0); fh = finalize(base['head']); a.parts = [fh]; a.bake(ground=False, aores=128); at.append((a, dict(head=fh)))
    fin = {k: finalize(base[k]) for k in ('body', 'hair')}; a = Atlas('fu_base', S, ao=.25); a.parts = list(fin.values()); a.bake(occ=[fh], aodist=.10, ground=False); at.append((a, fin))
    for t in tiers: T = {f'{k}_t{t}': finalize(m) for k, m in outfit(sk, t).items()}; a = Atlas(f'fu_t{t}', S, ao=.35); a.parts = list(T.values()); a.bake(occ=[fin['body']], aodist=.14, ground=False); at.append((a, T))
    return sk, hu, at
if __name__ == '__main__':
    t0 = time.time(); sk, hu, at = build(FAST); import hero_talisman_clips as TC; print('geo', time.time() - t0, flush=True)
    meta = dict(attach=dict(weapon='hand_r', sheath='back'), shade='toon', tiers=dict(common=['body', 'head', 'hair'], parts=['robe', 'shoulder', 'bracer', 'boots', 'crown'], pattern='{part}_t{1..2}'))
    export('hero_talisman', at, sk, hu, TC.clips(), 1.80, .34, meta=meta, sockets=SOCK); print('total', time.time() - t0, flush=True)
