"""幕一三位小头目：大当家·过山响(虎头帽、赤髯、双斧、寨旗) / 纸扎匠·裘三(白高帽、大剪、背纸马) / 陶俑将军(雉翎金甲、方天戟、赤披风)。
在杂兵底模上换装：钩住底模的骨架/材质/导出三处，不复制代码。"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from yao_lib import *
import yao_b, yao_c, npc as N_, jian as J_
C0 = J_.C0
def derive(mod, fn, pre, post, recol={}, hk={}):
    """mod.fn 照常制作；pre(sk) 加骨链，post(sk,hu,P,C)->(参数) 改件与动作后导出；recol 改色"""
    H, O, Q = mod.humanoid, mod.out, mod.pm
    def h(**k): k.update(hk); sk, hu = H(**k); pre(sk); return sk, hu
    def q(name, col, shade=None, *a, **k): c = recol.get(name); return Q(name, *(c if c else (col, shade)), *a, **k)
    mod.humanoid = h; mod.pm = q; mod.out = lambda id, sk, hu, P, C, *a, **k: post(sk, hu, P, C)
    try: fn()
    finally: mod.humanoid, mod.pm, mod.out = H, Q, O
def cape(sk, names, a0, a1, top, hem, y0, y1, mat, lin, cz=0., seed=0, cut=None, base='chest', pleat=(7, .03)):
    a = R2(np.linspace(a0, a1, 15)); Q = skirt(a, top, hem, y0, y1, 9, pleat, 1.1, seed, cut=cut, cz=cz); ids = [chn(sk, n)['ids'] for n in names]; o = []
    for m in shell(Q, .012, mat, lin, densin=.4, flip=True): vv = np.clip((y0 - m.P[:, 1]) / (y0 - y1), 0, 1); an = np.degrees(np.arctan2(m.P[:, 0], m.P[:, 2] - cz)) % 360; m.W = cols(sk, m.P, ids, base, vv, .12, np.clip((an - a0) / (a1 - a0), 0, 1) * (len(ids) - 1)); o.append(m)
    return o
def capechain(sk, names, angs, top, hem, y0, y1, cz=0.):
    for n, a in zip(names, angs): d = V(np.sin(R2(a)), 0, np.cos(R2(a))); f = lambda t: V(d[0] * lerp(top[0], hem[0], t), lerp(y0, y1, t), d[2] * lerp(top[1], hem[1], t) + cz); sk.chain(n, 'chest', [f(0), f(.34), f(.67), f(1.)], stiff=(.22, .12, .07), drag=.06, grav=.75, rad=.03, group=('cp', 'open'))
def put(sk, m, b): i = sk.i(b); return on(sk, m.tf(sk.R[i], sk.pos[i]), b)
STN = lambda B_, T=1.6, **k: Clip('stun', T, [(0, {})], True, base=dict(B_, hp=(0, -.10, -.03), hr=(6, 0, 0), sp=(12, 0, 0), hd=(16, 0, 0), **k), proc=lambda t, o: (o.__setitem__('hp', o['hp'] + V(.05 * sin(t, T), 0, .03 * sin(t, T, .25))), o.__setitem__('sp', o['sp'] + V(5 * sin(t, T, .25), 0, 8 * sin(t, T))), o.__setitem__('hd', o['hd'] + V(8 * sin(t, T, .25), 16 * sin(t, T), 14 * sin(t, T)))))
# ============ 大当家·过山响 ============
def mb_bandit():
    TP, HM_ = (.27, .20), (.46, .42); NM = ['cp0', 'cp1', 'cp2', 'cp3']
    def pre(sk):
        capechain(sk, NM, (105, 155, 205, 255), TP, HM_, 1.40, .34, -.02); sk.chain('fl', 'chest', [V(-.10, 2.28, -.24), V(.10, 2.25, -.27), V(.32, 2.22, -.30), V(.56, 2.18, -.32)], stiff=(.34, .22, .14), drag=.09, grav=.22, rad=.01, coll=False)
        for sd in 'lr': sk.caps += [('thigh_' + sd, sk.p('shin_' + sd), .10, .08)]
    def post(sk, hu, P, C):
        J = sk.p; del P[14], P[6:10]                                     # 去刀、去头巾
        OR, OS, OL = (.97, .62, .22), (.66, .32, .18), (1., .84, .48); IK = (.17, .11, .13); CR_ = (1., .95, .82)
        def tig(c, b, o): P_ = c.P; an = np.arctan2(P_[:, 0], -(P_[:, 2])); st = np.sin((P_[:, 1] + .10 * np.abs(np.sin(an * 2.5))) * 46 + fbm(P_, 7, 2, 3) * 3.5); return mix(b, IK, ss(.42, .62, st) * ss(.02, .10, np.abs(np.sin(an * 2.5))))
        pm('mc_pelt', OR, OS, OL, tig, stroke=((40, 12, 40), .06)); pm('mc_lin', (.62, .16, .14), (.36, .07, .11))
        P += cape(sk, NM, 88, 272, TP, HM_, 1.42, .34, M_('mc_pelt'), M_('mc_lin'), -.02, 4, lambda x: -.07 * np.abs(np.sin(x * 3.5)))
        P.append(tufts(sk, [(V(np.sin(a) * .20, 1.44 - .02 * abs(np.sin(a)), np.cos(a) * .13 - .03), V(np.sin(a) * .09, -.05, np.cos(a) * .09), .11, (0, 1, 0)) for a in R2(np.linspace(60, 300, 11))], pm('mc_fur', CR_, (.80, .62, .48)), 'chest'))
        # 虎头帽
        hc = C0 + V(0, .055, -.010)
        def hs(P_):
            q = mirX(P_ - hc); d = ell(q, (0, .010, -.012), (.142, .125, .148)); d = smax(d, -ell(q, (0, -.105, .10), (.094, .125, .16)), .012); d = smax(d, -.105 - q[:, 1] - .3 * np.clip(-q[:, 2], 0, 1), .01); m = box(q, (0, .012, .160), (.058, .034, .058), .032); m = smin(m, ell(q, (.034, -.002, .200), (.034, .028, .030)), .015); d = smin(d, m, .03); d = smin(d, ell(q, (.052, .070, .115), (.034, .022, .030)), .02); return smin(d, smax(ell(q, (.102, .118, -.02), (.042, .046, .024)), -ell(q, (.104, .118, .012), (.026, .030, .020)), .006), .014)
        def hp_(c, b, o):
            q = c.P - hc; x, y, z = q.T; ax = np.abs(x); st = np.sin((ax * .9 + np.abs(z) * .5 + y * .25) * 62); b = mix(b, IK, ss(.35, .6, st) * (y > .045) * (ax > .022) * (z < .12)); b = mix(b, IK, (Sx(np.abs(y - .118 - .12 * ax) - .0055, .003) + Sx(np.abs(y - .096 - .10 * ax) - .005, .003)) * (ax < .034) * (z > .02) * (z < .14)); b = mix(b, CR_, ss(.004, -.004, ell(mirX(q), (.034, -.004, .195), (.044, .036, .050)))); b = eyes(b, o, q, .054, .058, .020, .017, .35, (1., .78, .16), CR_, (.4, .8), (0, 0), .22, zmin=.08, glow=.4); b = mix(b, (.80, .30, .28), Sx(np.hypot(ax / 1.3, y - .030) - .013, .003) * (z > .19)); return mix(b, (.96, .72, .66), ss(.003, -.003, ell(mirX(q), (.104, .118, .010), (.024, .028, .020))))
        pm('mc_hood', OR, OS, OL, hp_, stroke=((40, 40, 20), .05)); P.append(on(sk, sculpt(hs, hc + V(-.18, -.16, -.19), hc + V(.18, .20, .26), .0085, 1000, M_('mc_hood'), 1.6, imp=lambda p: ss(.05, .12, (p - hc)[:, 2])), 'head'))
        P.append(on(sk, join([strand([hc + V(s * .040, -.018, .205), hc + V(s * .044, -.052, .208), hc + V(s * .040, -.082, .196)], .026, .9, 3, 4, M_('mc_fur'), taper=(.9, .8, .1)) for s in (1, -1)]), 'head'))
        # 赤髯
        pm('mc_beard', (.86, .32, .14), (.54, .14, .12), (1., .58, .26), stroke=((60, 6, 60), .2)); L = lambda *p: [C0 + V(*q) for q in p]
        P.append(on(sk, join([strand(L((np.sin(a) * .068, -.058 - .012 * np.cos(a), np.cos(a) * .070 + .010), (np.sin(a) * .105, -.120, np.cos(a) * .104 + .014), (np.sin(a) * .075, -.175 - .08 * np.cos(a), np.cos(a) * .100 + .02)), .070, .6, 3, 5, M_('mc_beard'), taper=(.8, 1., .85, .05), up=(np.sin(a), 0, np.cos(a))) for a in R2(np.array([0, 34, -34, 68, -68, 98, -98]))] + [strand(L((sg * .004, -.050, .102), (sg * .040, -.054, .098), (sg * .092, -.030, .072), (sg * .118, .004, .060)), .030, .7, 3, 5, M_('mc_beard'), taper=(.7, 1., .7, .05)) for sg in (1, -1)]), 'head'))
        # 左肩虎皮(右肩底模已有)、铜护心镜
        U = J('uparm_l'); pm('mc_brz', (.96, .74, .34), (.62, .36, .18), (1., .94, .66), metal=.4, rough=.4); P.append(on(sk, lathe([(.128, -.085), (.134, -.06), (.108, .015), (.055, .060), (0, .068)], 9, M_('mc_pelt'), 1., 80).tf(rot('z', -26)).tf(t=U + V(.005, .012, 0)), 'clav_l'))
        P.append(on(sk, lathe([(0, .030), (.030, .026), (.058, .012), (.064, 0), (.058, -.006)][::-1], 12, M_('mc_brz'), 1.).tf(rot('x', 78)).tf(t=V(-.02, 1.235, .160)), 'chest'))
        # 双斧
        pm('mc_wood', (.50, .30, .20), (.30, .16, .14)); pm('mc_iron', (.34, .36, .46), (.20, .20, .30), (.62, .66, .76), metal=.2, rough=.5); pm('mc_edge', (.92, .95, .98), (.66, .72, .82), metal=.1, rough=.4)
        def axe():
            m = [tube([V(0, -.20, 0), V(0, .2, 0), V(0, .62, 0)], [.018, .018, .019], 6, M_('mc_wood'), .8), lathe([(.024, -.02), (.030, 0), (.024, .02)], 7, M_('mc_brz')).tf(t=V(0, -.20, 0)), lathe([(.028, -.07), (.034, 0), (.028, .07), (0, .10)], 7, M_('mc_iron')).tf(t=V(0, .52, 0))]
            for k, (z0, z1, w, mt) in enumerate(((.0, .155, (.30, .42, .78), 'mc_iron'), (.150, .205, (.86, 1.0, .98), 'mc_edge'))): m.append(strand([V(0, .52, z0), V(0, .515, (z0 + z1) / 2), V(0, .505, z1)], .44, .085 if not k else .045, 3, 4, M_(mt), taper=w, up=(1, 0, 0)))
            m.append(strand([V(0, .52, -.01), V(0, .52, -.08), V(0, .50, -.15)], .10, .5, 3, 4, M_('mc_iron'), taper=(1., .7, .08), up=(1, 0, 0))); return join(m)
        P += [put(sk, axe(), 'hand_r'), put(sk, axe(), 'hand_l')]
        # 寨旗
        SH = ["000010000", "000010000", "010010010", "010010010", "010010010", "010010010", "010010010", "011111110", "000000000"]
        def fg(c, b, o): u, v = c.v, c.u; e = np.minimum(np.minimum(v, 1 - v) * .46, np.minimum(u, 1 - u) * .66); b = mix(b, (1., .80, .36), Sx(np.abs(e - .030) - .010, .003)); return mix(b, (1., .90, .62), motif(SH, (u - .22) / .56, (2.42 - .10 * u - c.P[:, 1]) / .32) * (u > .22) * (u < .78) * (np.abs(2.26 - .10 * u - c.P[:, 1]) < .16))
        q = chn(sk, 'fl')['pts']; pm('mc_flag', (.86, .20, .15), (.54, .08, .12), None, fg); P.append(on(sk, join([tube([V(-.11, 1.0, -.20), V(-.11, 1.7, -.22), V(-.10, 2.56, -.24)], [.017, .016, .013], 6, M_('mc_wood')), strand([V(-.10, 2.54, -.24), V(-.10, 2.62, -.24), V(-.10, 2.74, -.24)], .055, .35, 2, 4, M_('mc_edge'), taper=(.5, 1., .05), up=(1, 0, 0))]), 'chest')); P.append(cw(sk, ribbon([*q], .46, 8, M_('mc_flag'), up=(0, 0, 1), th=.006, taper=(1., 1., .95), wave=.012, cross=4), 'fl', 'chest', .03))
        # ---- 动作 ----
        B = dict(hp=(0, -.05, 0), hr=(4, -10, 0), sp=(6, -4, 0), hd=(-2, 6, 0), cr=(6, 0), cl=(6, 0), R=(-.40, -.20, .22), B=(-.30, .86, .40), E=(.3, -.2, .9), L=(.40, -.24, .20), Lt=(.30, .86, .40), Lf=(-.3, -.2, .9), Lw=1., gl=1., Rs=.8, Ls=.8, fr=(-.20, 0, -.06), rr=(0, -30, 0), fl=(.20, 0, .10), rl=(0, 24, 0), er=(-.9, -.4, -.3), el=(.9, -.4, -.3))
        def idle(t, o): a = sin(t, 2.4); o['hp'] += V(.012 * sin(t, 2.4, .2), -.012 * a, 0); o['sp'] += V(3 * a, 0, 0); o['hd'] += V(-3 * a, 8 * sin(t, 4.8), 0); o['R'] += V(0, .02 * a, 0); o['L'] += V(0, .02 * sin(t, 2.4, .1), 0)
        O = [Clip('idle', 4.8, [(0, {})], True, base=B, proc=idle, fps=20, wind=(1.6, 0, -.6))]; S = 3.3; g = gait(.60, S, duty=.38, zf=.36, lift=.20, kick=64, wid=.13, yaw=12, rise=.04, crouch=.06, hipyaw=9, tw=14); g.arm = lambda t, o, c, up: (o.__setitem__('L', o['L'] + V(0, .04 * up, .14 * c)), o.__setitem__('R', o['R'] + V(0, .04 * up, -.14 * c)))
        O.append(Clip('run', .60, [(0, {})], True, base=dict(B, hr=(14, 0, 0), sp=(10, 0, 0), hd=(-10, 0, 0)), proc=g, speed=S, vel=lambda t: V(0, 0, S), ev=dict(step=[.02, .32])))
        sp = dict(B, hp=(0, -.12, 0), hr=(6, 0, 0), sp=(4, 0, 0), hd=(0, 0, 0), R=(-.52, .02, .10), B=(-.95, .10, .10), E=(.1, 0, 1), L=(.52, .02, -.10), Lt=(.95, .10, -.10), Lf=(-.1, 0, -1), fr=(-.20, 0, 0), fl=(.20, 0, 0)); TS = .40
        def spin(t, o): p = t / TS; o['ry'] = np.array([-360. * p]); o['hp'] += V(0, .02 * np.cos(4 * np.pi * p), 0); o['fr'] += V(0, .06 * max(0, np.sin(2 * np.pi * p)), 0); o['fl'] += V(0, .06 * max(0, -np.sin(2 * np.pi * p)), 0)
        O.append(Clip('spin', TS, [(0, {})], True, base=sp, proc=spin, fps=60, vel=lambda t: V(6 * np.cos(-2 * np.pi * t / TS), 0, 6 * np.sin(2 * np.pi * t / TS)))); 
        A0 = dict(hp=(0, .02, -.10), hr=(-10, 0, 0), sp=(-18, 0, 0), hd=(-6, 0, 0), R=(-.24, .40, -.06), B=(-.10, .45, -.88), E=(0, .9, .4), L=(.24, .40, -.06), Lt=(.10, .45, -.88), Lf=(0, .9, .4)); A1 = dict(hp=(0, -.20, .16), hr=(22, 0, 0), sp=(26, 0, 0), hd=(-14, 0, 0), R=(-.20, -.26, .46), B=(.10, -.10, 1.), E=(0, -1, .0), L=(.20, -.26, .46), Lt=(-.10, -.10, 1.), Lf=(0, -1, 0), fr=(-.18, 0, .26), fl=(.20, 0, -.16), rl=(20, 24, 0))
        X0 = dict(hp=(0, -.08, -.08), hr=(0, -36, 0), sp=(0, -26, 0), hd=(0, 44, 0), R=(-.52, .16, -.12), B=(-.7, .5, -.5), E=(-.5, 0, .8), L=(.10, .10, .40), Lt=(-.3, .9, .2), Lf=(-.8, 0, .4)); X1 = dict(hp=(0, -.14, .14), hr=(12, 34, 0), sp=(12, 28, 0), hd=(0, -44, 0), R=(.10, -.10, .48), B=(.7, .1, .7), E=(.7, -.2, -.6), L=(.54, .0, -.06), Lt=(.9, .2, -.3), Lf=(.3, 0, -.9), fr=(-.18, 0, .28), fl=(.20, 0, -.18), rl=(20, 24, 0))
        O += [Clip('attack1', .75, [K(0), K(.26, X0), K(.46, X0, sp=(0, -30, 0)), K(.60, X1), K(.66, X1), K(.75, X1, hp=(0, -.12, .12))], base=B, ev=dict(hit=[.60]), lag=1.), Clip('attack2', 1.75, [K(0), K(.35, A0), K(.70, A0, hp=(0, .04, -.12)), K(.85, A1), K(1.2, A1, hp=(0, -.21, .16)), K(1.75, B)], base=B, ev=dict(hit=[.85]), lag=1.)]
        CR = dict(hp=(0, -.26, -.06), hr=(26, 0, 0), sp=(20, 0, 0), hd=(-20, 0, 0), R=(-.44, -.24, -.10), B=(-.5, .3, -.8), L=(.44, -.24, -.10), Lt=(.5, .3, -.8)); AR = dict(A0, hp=(0, .06, 0), hr=(-4, 0, 0), fr=(-.17, .30, -.20), rr=(60, -10, 0), fl=(.17, .40, .16), rl=(30, 10, 0)); O.append(Clip('leap', 1.9, [K(0), K(.28, CR), K(.40, CR, hp=(0, -.10, .02)), K(.58, AR), K(.98, AR, sp=(-22, 0, 0)), K(1.20, A1, hp=(0, -.28, .10)), K(1.50, A1, hp=(0, -.26, .10)), K(1.9, B)], base=B, ev=dict(hit=[.40], step=[1.2]), lag=1.))
        RO = dict(hp=(0, .0, -.02), hr=(-6, 0, 0), sp=(-16, 0, 0), hd=(-26, 0, 0), R=(-.46, .34, .08), B=(-.35, .92, .1), E=(.2, 0, 1), L=(.46, .34, .08), Lt=(.35, .92, .1), Lf=(-.2, 0, 1)); CL = dict(RO, hp=(0, -.06, .02), sp=(4, 0, 0), hd=(-4, 0, 0), R=(-.10, .30, .34), B=(.45, .85, .2), L=(.10, .30, .34), Lt=(-.45, .85, .2)); O.append(Clip('special', 1.3, [K(0), K(.22, CL), K(.34, CL, R=(-.22, .30, .30), L=(.22, .30, .30)), K(.46, CL), K(.80, RO), K(1.0, RO, sp=(-19, 0, 0)), K(1.3, B)], base=B, ev=dict(hit=[.80]), wind=(2, 0, -1)))
        HT = dict(hp=(0, -.07, -.10), hr=(-8, 14, 0), sp=(-12, 14, 0), hd=(-18, 10, 8)); O.append(Clip('hit', .38, [K(0), K(.06, HT), K(.14, HT, sp=(-7, 10, 0)), K(.38, B)], base=B, lag=.7)); O.append(STN(B, R=(-.42, -.42, .10), B=(-.3, -.75, .6), L=(.42, -.42, .10), Lt=(.3, -.75, .6)))
        D1 = dict(hp=(0, -.44, .02), hr=(10, 0, 0), sp=(16, 0, 0), hd=(20, 0, 0), R=(-.44, -.42, .10), B=(-.3, -.75, .6), L=(.44, -.42, .10), Lt=(.3, -.75, .6), fr=(-.20, .03, -.30), rr=(76, -10, 0), fl=(.20, .03, -.28), rl=(76, 10, 0)); D2 = dict(hp=(0, -.80, .42), hr=(84, 8, 0), sp=(2, 0, 0), hd=(30, 50, 0), R=(-.56, .10, .10), B=(-.8, .02, .5), L=(.56, .10, .10), Lt=(.8, .02, .5), fr=(-.20, .05, -.40), rr=(84, -20, 0), fl=(.20, .05, -.36), rl=(84, 20, 0)); O.append(Clip('death', 1.7, [K(0), K(.10, HT), K(.50, D1), K(.95, D1, sp=(20, 0, 6)), K(1.25, D2), K(1.7, D2)], base=B, ev=dict(step=[.5, 1.25]), lag=.9)); O.append(Clip('spawn', .7, [K(0, CR), K(.3, RO), K(.7, B)], base=B, ev=dict(burst=[.05])))
        out('mb_bandit', sk, hu, P, O, 1024, 1.80, .55, scale=1.02)
    derive(yao_c, lambda: yao_c.bandit(False, 1.), pre, post, {'bm_vest': ((.26, .22, .32), (.14, .11, .20)), 'bm_red': ((.86, .24, .16), (.52, .10, .13)), 'bm_body': ((.30, .28, .38), (.17, .15, .24))}, dict(shw=.215, hipw=.115, handscale=1.25))
# ============ 陶俑将军 ============
def mb_terracotta():
    TP, HM_ = (.23, .17), (.44, .42); NM = ['cp0', 'cp1', 'cp2', 'cp3']; hc = V(0, 1.665, .010)
    def pre(sk):
        capechain(sk, NM, (105, 155, 205, 255), TP, HM_, 1.40, .26, -.03)
        for sd, sg in (('l', 1), ('r', -1)): sk.chain('pl_' + sd, 'head', [hc + V(sg * .040, .165, .03), hc + V(sg * .13, .46, -.02), hc + V(sg * .24, .66, -.22), hc + V(sg * .32, .66, -.50), hc + V(sg * .36, .48, -.74)], stiff=(.6, .42, .28, .2), drag=.05, grav=.12, rad=.01, coll=False)
        for sd in 'lr': sk.caps += [('thigh_' + sd, sk.p('shin_' + sd), .10, .08)]
    def post(sk, hu, P, C):
        J = sk.p; P.pop(-1); P.pop(2); clay = yao_b.clay; clay('gn_gold', (.98, .76, .34), (.66, .40, .20), (1., .94, .62)); clay('gn_red', (.86, .22, .17), (.52, .09, .14)); clay('gn_blue', (.20, .44, .60), (.10, .24, .42)); G = M_('gn_gold')
        def cp_(c, b, o): u, v = (c.u * 5) % 1, c.v; b = mix(b, (1., .80, .38), Sx(np.abs(v - .93) - .025, .006)); q = np.hypot((c.u - .5) * 1.0, (v - .52) * .95); return mix(b, (1., .80, .38), Sx(np.abs(q - .22) - .014, .004) + Sx(np.abs(q - .13) - .010, .004))
        clay('gn_cape', (.84, .22, .17), (.50, .08, .14), None, cp_); P += cape(sk, NM, 92, 268, TP, HM_, 1.42, .26, M_('gn_cape'), M_('gn_red'), -.03, 6)
        # 金盔、面甲耳、顶缨、雉翎
        def hl(P_): q = mirX(P_ - hc); d = ell(q, (0, .045, -.008), (.112, .125, .122)); d = smax(d, -(q[:, 1] - .030 - .10 * np.clip(q[:, 2], 0, 1) + .75 * np.clip(-q[:, 2] + .02, 0, .12)), .006); d = smax(d, -ell(q, (0, .0, .0), (.095, .125, .102)), .004); return smin(d, box(q, (.106, -.030, -.020), (.010, .070, .045), .010, rot('z', -8)), .012)
        def hh(c, b, o): q = c.P - hc; x, y, z = q.T; b = mix(b, (.20, .44, .60), Sx(np.abs(np.abs(np.arctan2(x, z) / .52) % 1 - .5) - .16, .03) * (y > .075)); return mix(b, (.90, .22, .16), Sx(np.hypot(x, y - .095) - .017, .003) * (z > .05))
        clay('gn_helm', (.98, .76, .34), (.66, .40, .20), (1., .94, .62), hh); P.append(on(sk, sculpt(hl, hc + V(-.15, -.13, -.16), hc + V(.15, .20, .16), .0095, 620, M_('gn_helm'), 1.4), 'head'))
        P.append(on(sk, join([lathe([(.022, .160), (.040, .172), (.020, .195), (.014, .24), (0, .26)], 8, G, 1.).tf(t=hc)] + [strand([hc + V(0, .245, -.008), hc + V(np.sin(a) * .06, .275, np.cos(a) * .06 - .01), hc + V(np.sin(a) * .095, .20, np.cos(a) * .095 - .01)], .045, .5, 2, 4, M_('gn_red'), taper=(.4, 1., .1), up=(np.sin(a), .3, np.cos(a))) for a in R2(np.arange(7) * 51.4)] + [strand([hc + V(sg * .012, .070, .120), hc + V(sg * .070, .110, .125), hc + V(sg * .105, .195, .100)], .045, .4, 2, 5, G, taper=(.6, 1., .06), up=(0, 0, 1)) for sg in (1, -1)]), 'head'))
        def pl(c, b, o): s = (c.v * 11) % 1; b = mix(b, (.30, .16, .12), ss(.62, .70, s)); return mix(b, (.95, .30, .20), ss(.90, .96, c.v))
        clay('gn_pl', (.98, .84, .56), (.72, .48, .30), None, pl)
        for sd in 'lr': q = chn(sk, 'pl_' + sd)['pts']; P.append(cw(sk, strand([*q], .052, .30, 2, 12, M_('gn_pl'), taper=(.45, 1., 1., .8, .05), up=(0, .4, 1)), 'pl_' + sd, 'head', .03))
        # 兽吞肩
        def sh(c, b, o): return b
        for sg, sd in ((1, 'l'), (-1, 'r')):
            U = J('uparm_' + sd); m = [lathe([(.150, -.120), (.162, -.095), (.140, -.01), (.085, .060), (0, .078)], 11, G, 1., 50).tf(rot('z', -sg * 26))]; m += [strand([V(sg * .10, .035, z), V(sg * .17, .085, z * 1.2), V(sg * .19, .17, z * 1.5)], .050, .6, 2, 4, G, taper=(.9, .7, .06), up=(0, 0, 1)) for z in (-.055, .055)]; m.append(lathe([(.165, -.135), (.172, -.125), (.160, -.105)], 11, M_('gn_red'), .8).tf(rot('z', -sg * 26))); P.append(on(sk, join(m).tf(t=U + V(sg * .012, .012, 0)), 'uparm_' + sd))
        P.append(on(sk, lathe([(0, .034), (.034, .028), (.066, .012), (.074, 0), (.066, -.008)][::-1], 12, G, 1.).tf(rot('x', 82)).tf(t=V(0, 1.255, .150)), 'chest'))
        # 方天画戟
        clay('gn_steel', (.72, .90, .84), (.42, .62, .62), (.94, 1., .96)); ST = M_('gn_steel'); ji = [tube([V(0, -.95, 0), V(0, .3, 0), V(0, 1.22, 0)], [.022, .022, .020], 7, M_('gn_red'), .7), lathe([(0, -1.06), (.030, -1.0), (.026, -.94), (.030, -.90)], 7, G), lathe([(.024, 1.16), (.040, 1.20), (.040, 1.25), (.022, 1.29)], 8, G), strand([V(0, 1.27, 0), V(0, 1.42, 0), V(0, 1.68, 0)], .12, .22, 3, 6, ST, taper=(.35, 1., .75, .04), up=(1, 0, 0))]
        for z in (1, -1): ji.append(strand([V(0, 1.18, z * .10), V(0, 1.32, z * .175), V(0, 1.50, z * .13)], .11, .20, 3, 7, ST, taper=(.12, .9, 1., .7, .05), up=(1, 0, 0))); ji.append(tube([V(0, 1.30, 0), V(0, 1.32, z * .16)], [.013, .012], 5, G))
        ji += [strand([V(0, 1.16, 0), V(np.sin(a) * .05, 1.06, np.cos(a) * .05), V(np.sin(a) * .03, .90, np.cos(a) * .03)], .07, .7, 2, 4, M_('gn_red'), taper=(.4, 1., .5)) for a in (0, 2.1, 4.2)]; P.append(put(sk, join(ji), 'hand_r'))
        # ---- 动作：沿用持盾步态，另加横扫/突刺/顿戟 ----
        O = [c for c in C if c.name in ('idle', 'run', 'hit', 'death', 'spawn')]
        for c in O:
            if c.name in ('idle', 'run'): c.wind = V(.8, 0, -.8)
        B = dict(hp=(0, -.05, 0), hr=(4, -22, 0), sp=(4, -8, 0), hd=(0, 0, 0), R=(-.36, -.16, .10), B=(.10, .30, .95), E=(0, -.95, .3), L=(.10, -.20, .36), Lw=0., Rs=.2, Ls=.2, gl=1., fr=(-.16, 0, -.18), rr=(0, -44, 0), fl=(.13, 0, .18), rl=(0, 6, 0), er=(-.8, -.4, -.5), el=(.95, -.15, .1))
        W0 = dict(hp=(-.02, -.12, -.12), hr=(0, -56, 0), sp=(-4, -30, 0), hd=(0, 24, 0), R=(-.44, .02, -.20), B=(-.86, .16, -.48), E=(-.5, 0, .86), L=(.10, -.12, .38), Rs=.6); W1 = dict(hp=(.03, -.16, .14), hr=(10, 40, 0), sp=(8, 30, 0), hd=(0, -20, 0), R=(-.02, -.10, .46), B=(.92, .02, .40), E=(.4, 0, -.92), L=(.42, -.14, .02), Rs=.6, fr=(-.16, 0, .24), rr=(0, -10, 0), fl=(.16, 0, -.20), rl=(16, 34, 0))
        O.append(Clip('attack1', .95, [K(0), K(.34, W0), K(.60, W0, hp=(-.02, -.14, -.14)), K(.68, hr=(4, -10, 0), sp=(2, 0, 0), R=(-.36, -.06, .40), B=(-.30, .04, .95), E=(.95, 0, .3), Rs=.6), K(.76, W1), K(.95, W1, hp=(.03, -.15, .12))], base=B, ev=dict(hit=[.75]), lag=.7))
        PB = dict(hp=(-.02, -.13, -.14), hr=(2, -52, 0), sp=(0, -28, 0), hd=(0, 22, 0), R=(-.42, -.02, -.24), B=(.16, .06, 1.), L=(.16, -.16, .36)); TH = dict(hp=(.03, -.22, .20), hr=(14, 20, 0), sp=(12, 24, 0), hd=(0, -10, 0), cr=(0, 22), R=(-.10, -.08, .54), B=(.02, .0, 1.), L=(.40, -.18, .10), fr=(-.14, 0, -.34), rr=(18, -36, 0), fl=(.13, 0, .46)); O.append(Clip('thrust', 1.6, [K(0), K(.30, PB), K(.62, PB, hp=(-.02, -.15, -.16)), K(.70, TH), K(1.05, TH), K(1.6, B)], base=B, ev=dict(hit=[.70]), lag=.6))
        U0 = dict(hp=(0, .02, -.04), hr=(0, -10, 0), sp=(-10, 0, 0), hd=(-6, 0, 0), R=(-.24, .30, .20), B=(0, 1., -.05), E=(0, 0, 1), L=(.36, -.10, .24), Rs=.8); U1 = dict(hp=(0, -.18, .04), hr=(12, 6, 0), sp=(16, 4, 0), hd=(8, 0, 0), R=(-.24, -.14, .34), B=(0, 1., -.02), E=(0, 0, 1), L=(.40, -.24, .14), Rs=.8, fl=(.20, 0, .24)); O.append(Clip('cast_slam', 2.45, [K(0), K(.30, U0), K(.46, U0, R=(-.24, .36, .20)), K(.55, U1), K(1.05, U1), K(1.18, U0, R=(-.24, .14, .24)), K(1.30, U1), K(1.9, U1), K(2.45, B)], base=B, ev=dict(hit=[.55], step=[.55, 1.30]), lag=.6))
        SP = dict(hp=(0, -.01, 0), hr=(0, -10, 0), sp=(-12, -6, 0), hd=(-14, 0, 0), R=(-.40, .36, .10), B=(-.10, .98, .15), E=(0, 0, 1), L=(.44, -.02, .20), Rs=.8); O.append(Clip('special', 1.6, [K(0), K(.30, hp=(0, -.10, 0), sp=(10, 0, 0)), K(.74, SP), K(.9, SP, R=(-.40, .42, .10)), K(1.2, SP), K(1.6, B)], base=B, ev=dict(hit=[.90]), lag=.7)); O.append(STN(B, R=(-.38, -.36, .14), B=(-.1, .6, .8), L=(.30, -.40, .20)))
        out('mb_terracotta', sk, hu, P, O, 1024, 1.96, .62, scale=1.06)
    derive(yao_b, yao_b.terracotta_guard, pre, post, {'tg_arm': ((.92, .66, .30), (.58, .34, .20)), 'tg_robe': ((.22, .46, .60), (.10, .24, .40)), 'tg_blue': ((.92, .66, .30), (.58, .34, .20))})
# ============ 纸扎匠·裘三 ============
def mb_papermaker():
    N_.S['qiusan'] = dict(robe=(.96, .94, .90), inner=(.20, .17, .24), sash=(.20, .17, .24), hem_=(.56, .50, .66), hair=BLK_, style='tail', prop=None, slv=.24, skin=(.97, .77, .62), beard=3, rouge=1)
    def pre(sk):
        sk.chain('hs', 'chest', [V(.0, 1.30, -.20), V(.0, 1.12, -.36), V(.0, .90, -.42)], stiff=(.7, .5), drag=.05, grav=.3, rad=.02, coll=False)
        for sd, sg in (('l', 1), ('r', -1)): sk.chain('ht_' + sd, 'head', [C0 + V(sg * .085, .10, -.06), C0 + V(sg * .125, -.06, -.11), C0 + V(sg * .13, -.26, -.12)], stiff=(.2, .1), drag=.10, grav=.5, rad=.01, coll=False)
    def post(sk, hu, P, C):
        J = sk.p; IK = (.18, .15, .22); RD = (.92, .24, .18); paper_col = ((1., .98, .92), (.80, .76, .84)); L = lambda *p: [C0 + V(*q) for q in p]
        # 白高帽：黑箍、朱印“千”字与折痕
        QN = ["0000110", "0111000", "0001000", "1111111", "0001000", "0001000", "0001000", "0001000"]
        def ht(c, b, o): q = c.P - C0; x, y, z = q.T; b = mix(b, IK, Sx(np.abs(y - .108) - .016, .003)); b = mix(b, RD, motif(QN, (x + .045) / .09, (.30 - y) / .13) * (np.abs(x) < .045) * (y > .17) * (y < .30) * (z > 0)); an = np.arctan2(x, z); return b * (1 - .10 * ss(.90, .98, np.abs(((an / .785) + .5) % 1 - .5) * 2))[:, None]
        pm('pm_hat', *paper_col, None, ht, fold=.2, rough=.9); m = lathe([(.108, .078), (.104, .13), (.094, .25), (.100, .43), (.086, .455), (0, .44)], 8, M_('pm_hat'), 1.4, 30).tf(rot('y', 22.5)); P.append(on(sk, m, 'head')); m.P = (m.P - V(0, .08, 0)) @ rot('x', -10).T + V(0, .08, 0) + C0 + V(0, -.012, -.012)
        pm('pm_blk', IK, (.10, .08, .14)); pm('pm_red', RD, (.58, .10, .14)); pm('pm_gold', (.96, .76, .36), (.64, .40, .20))
        for sd in 'lr': q = chn(sk, 'ht_' + sd)['pts']; P.append(cw(sk, ribbon([*q], .040, 5, M_('pm_hat'), up=(0, 0, 1), th=.004, taper=(.8, 1., 1.2)), 'ht_' + sd, 'head', .05))
        # 圆墨镜、下垂长须
        g = [];  
        for sg in (1, -1): g.append(tube([C0 + V(sg * .037 + .023 * np.cos(a), -.030 + .017 * np.sin(a), .106 - .10 * max(0., abs(.037 + .023 * np.cos(a) * sg) - .03)) for a in np.linspace(0, 6.283, 11)], [.0030] * 11, 4, M_('pm_gold'))); g.append(tube(L((sg * .060, -.028, .096), (sg * .078, -.015, .070), (sg * .088, .0, .02)), [.0028] * 3, 4, M_('pm_gold'))); g.append(strand(L((sg * .022, -.055, .094), (sg * .058, -.075, .088), (sg * .070, -.170, .080), (sg * .064, -.250, .075)), .015, .7, 2, 6, M_('pm_blk'), taper=(.6, 1., .7, .08)))
        g.append(tube(L((-.015, -.026, .110), (.015, -.026, .110)), [.0028] * 2, 4, M_('pm_gold'))); P.append(on(sk, join(g), 'head'))
        # 大剪(双手可开合的剪以单手扛持)：两片刃+环柄
        pm('pm_steel', (.90, .94, .98), (.62, .68, .80), metal=.1, rough=.4); s_ = [lathe([(0, -.016), (.024, -.012), (.024, .012), (0, .016)], 8, M_('pm_gold')).tf(rot('z', 90)).tf(t=V(0, .20, 0))]
        for k in (1, -1):
            s_.append(strand([V(.007 * k, .16, -.012 * k), V(.007 * k, .50, .075 * k), V(.007 * k, .98, .115 * k)], .085, .16, 2, 6, M_('pm_steel'), taper=(.7, 1., .85, .04), up=(1, 0, 0))); s_.append(tube([V(.007 * k, .18, 0), V(.006 * k, .08, -.050 * k)], [.013, .012], 5, M_('pm_red'))); s_.append(tube([V(.006 * k, .0 + .085 * np.cos(a), -.062 * k + .052 * np.sin(a)) for a in np.linspace(0, 6.283, 11)], [.012] * 11, 5, M_('pm_red')))
        P.append(put(sk, join(s_), 'hand_r'))
        # 背上的纸马：头颈从右肩探出，身子伏在背后
        def hp2(c, b, o):
            P_ = c.P; h = V(-.20, 1.70, -.02); q = P_ - h; b = mix(b, IK, Sx(np.hypot(q[:, 1] - .015, q[:, 2] - .035) - .013, .003) * (np.abs(q[:, 0]) > .015)); return mix(b, (.96, .46, .42), Sx(np.hypot(q[:, 1] + .035, q[:, 2] - .060) - .016, .003) * (np.abs(q[:, 0]) > .012))
        pm('pm_horse', *paper_col, None, hp2, fold=.25, rough=.9); hz = lambda P_: smin(smin(smin(path(P_, [V(-.10, 1.18, -.30), V(-.17, 1.42, -.24), V(-.20, 1.66, -.10)], [.095, .070, .055], .03), path(P_, [V(-.20, 1.70, -.05), V(-.20, 1.62, .13)], [.056, .036], .02), .02), ell(P_, (0, 1.02, -.36), (.17, .24, .13)), .06), smin(cap(P_, V(-.175, 1.74, -.07), V(-.170, 1.81, -.08), .016, .006), cap(P_, V(-.225, 1.74, -.07), V(-.232, 1.81, -.08), .016, .006), .004), .006)
        m = sculpt(hz, (-.36, .74, -.54), (.24, 1.86, .22), .0125, 760, M_('pm_horse'), 1.1); P.append(on(sk, m, 'chest')); mn = []
        for t in np.linspace(0, 1, 6): p = catmull(np.array([V(-.20, 1.76, -.09), V(-.20, 1.62, -.18), V(-.17, 1.44, -.31), V(-.10, 1.24, -.40)]), np.array([t]))[0]; mn.append(strand([p, p + V(-.02, .05, -.06), p + V(-.03, -.02, -.13)], .085, .25, 2, 4, M_('pm_red'), taper=(.7, 1., .1), up=(1, 0, 0)))
        mn.append(tube([V(-.215, 1.665, .085), V(-.165, 1.655, .075)], [.010, .010], 5, M_('pm_red'))); mn += [tube([V(sg * .12, 1.10, -.36), V(sg * .20, .88, -.34), V(sg * .16, .66, -.36)], [.036, .030, .026], 6, M_('pm_horse')) for sg in (1, -1)]; mn += [lathe([(.030, -.03), (.034, .0), (.028, .03)], 6, M_('pm_blk')).tf(t=V(sg * .16, .65, -.36)) for sg in (1, -1)]; P.append(on(sk, join(mn), 'chest')); q = chn(sk, 'hs')['pts']; P.append(cw(sk, strand([V(0, .92, -.44), V(.02, .86, -.56), V(.04, .60, -.58)], .10, .6, 3, 6, M_('pm_red'), taper=(.4, 1., .9, .1), up=(1, 0, 0)), 'hs', 'chest', .3))
        # ---- 动作 ----
        B = dict(hp=(0, -.02, 0), hr=(0, -10, 0), sp=(14, 4, 0), hd=(-6, 6, 6), R=(-.26, -.10, .20), B=(-.40, .86, -.30), E=(0, .3, .95), L=(.12, -.22, .34), Lw=0., gl=.35, Rs=.8, Ls=.8, fr=(-.09, 0, -.02), rr=(0, -18, 0), fl=(.09, 0, .10), rl=(0, 16, 0), er=(-.9, -.3, -.3), el=(.9, -.3, -.3))
        def idle(t, o): a = sin(t, 3.); o['sp'] += V(2 * a, 0, 3 * sin(t, 3., .1)); o['hd'] += V(-2 * a, 12 * np.tanh(2 * sin(t, 3., .2)), 6 * sin(t, 3.)); o['L'] += V(0, .02 * sin(t, .75), .01 * a); o['hp'] += V(.02 * a, -.006, 0)
        O = [Clip('idle', 3., [(0, {})], True, base=B, proc=idle, fps=20)]; S = 2.7; g = gait(.62, S, duty=.50, zf=.34, lift=.12, kick=40, wid=.07, yaw=6, rise=.02, crouch=.05, hipyaw=6, tw=8); g.arm = lambda t, o, c, up: o.__setitem__('L', o['L'] + V(0, .02 * up, .06 * c)); O.append(Clip('run', .62, [(0, {})], True, base=dict(B, hr=(10, 0, 0), sp=(20, 0, 0), hd=(-18, 0, 0)), proc=g, speed=S, vel=lambda t: V(0, 0, S), ev=dict(step=[.03, .33])))
        T0 = dict(hp=(0, -.04, -.06), hr=(0, -30, 0), sp=(2, -20, 0), hd=(0, 40, 0), R=(-.40, .22, -.04), B=(-.6, .6, -.5), E=(-.2, .6, .7), L=(.20, .0, .40)); T1 = dict(hp=(0, -.08, .10), hr=(8, 24, 0), sp=(18, 22, 0), hd=(0, -30, 0), R=(.02, -.04, .50), B=(.45, .20, .87), E=(.5, -.8, -.1), L=(.34, -.16, .02), fr=(-.09, 0, .20), fl=(.10, 0, -.12), rl=(18, 14, 0))
        O.append(Clip('attack1', .70, [K(0), K(.22, T0), K(.42, T0, sp=(0, -24, 0)), K(.55, T1), K(.70, T1)], base=B, ev=dict(hit=[.55]), lag=1.1)); S0 = dict(hp=(0, -.04, -.08), hr=(0, 0, 0), sp=(-8, 0, 0), hd=(6, 0, 0), R=(-.18, .16, .10), B=(-.2, .95, .1), E=(0, 0, 1), L=(.16, .10, .18), Lw=0.); S1 = dict(hp=(0, -.12, .16), hr=(14, 0, 0), sp=(26, 0, 0), hd=(-22, 0, 0), R=(-.06, -.12, .48), B=(.0, .10, 1.), E=(1, 0, 0), L=(.06, -.14, .50), fr=(-.10, 0, .24), fl=(.10, 0, -.12), rl=(20, 14, 0)); O.append(Clip('attack2', 1.2, [K(0), K(.24, S0), K(.44, S0), K(.54, S1), K(.75, S1), K(1.2, B)], base=B, ev=dict(hit=[.54]), lag=1.))
        U0 = dict(hp=(0, -.10, 0), hr=(8, 0, 0), sp=(30, 0, 0), hd=(-6, 0, 0), R=(-.14, -.28, .26), B=(-.2, .7, .6), L=(.10, -.26, .30)); U1 = dict(hp=(0, .0, 0), sp=(-14, 0, 0), hd=(-20, 0, 10), R=(-.46, .24, .06), B=(-.6, .75, .1), L=(.50, .26, .08), gl=0.); O.append(Clip('special', 1.5, [K(0), K(.34, U0), K(.56, U0, sp=(34, 0, 0)), K(.70, U1), K(1.0, U1, sp=(-16, 0, 0)), K(1.5, B)], base=B, ev=dict(hit=[.70]), lag=1.1)); PT = dict(hp=(0, -.03, .06), hr=(4, 24, 0), sp=(6, 16, 0), hd=(0, -34, 0), L=(.12, .06, .52), gl=.6, sf=1., R=(-.36, -.10, .0)); O.append(Clip('cast_point', 1.9, [K(0), K(.20, hp=(0, -.05, -.05), sp=(4, -20, 0), L=(.14, .06, .14)), K(.40, PT), K(1.4, PT, hp=(0, -.05, .06)), K(1.9, B)], base=B, ev=dict(hit=[.40]), lag=1.))
        HT = dict(hp=(0, -.05, -.10), hr=(-8, 12, 0), sp=(-10, 12, 0), hd=(-16, 12, 14), L=(.34, .0, .24)); O.append(Clip('hit', .40, [K(0), K(.06, HT), K(.16, HT), K(.40, B)], base=B, lag=.9)); O.append(STN(B)); D1 = dict(hp=(0, -.46, -.04), hr=(10, 20, 0), sp=(36, 0, 10), hd=(24, 0, 20), R=(-.30, -.36, .16), B=(-.5, -.1, .8), L=(.26, -.36, .20), fr=(-.10, .03, -.30), rr=(76, -8, 0), fl=(.12, 0, .16)); D2 = dict(D1, hp=(-.10, -.82, .10), hr=(70, 40, 20), sp=(20, 0, 10), hd=(60, 40, 0), R=(-.40, .02, .20), L=(.36, .0, .26), fl=(.12, .03, -.30), rl=(70, 20, 0)); O.append(Clip('death', 1.6, [K(0), K(.10, HT), K(.55, D1), K(.85, D1, sp=(40, 0, 14)), K(1.15, D2), K(1.6, D2)], base=B, ev=dict(step=[.55, 1.15])))
        O.append(Clip('spawn', .8, [K(0, U0, hp=(0, -.40, 0)), K(.4, U1), K(.8, B)], base=B, ev=dict(burst=[.05]))); out('mb_papermaker', sk, hu, P, O, 1024, 1.80, .45, scale=1.0)
    derive(N_, lambda: N_.npc('qiusan'), pre, post, {}, dict(shw=.150, arm=(.31, .30), leg=(1.01, .55, .088), handscale=1.15) if 0 else {})
BLK_ = (.17, .15, .19)
ALL = dict(mb_bandit=mb_bandit, mb_papermaker=mb_papermaker, mb_terracotta=mb_terracotta)
if __name__ == '__main__':
    for k in (ARGV or ALL): ALL[k]()
