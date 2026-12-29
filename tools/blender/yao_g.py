"""幕二妖怪(二)：蟹将军 / 灯蛾妖 / 锦鲤妖。 run.sh yao_g.py [id...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from yao_f import *
def fin(root, tips, mat, th=.005, nv=4, sag=0.):
    """鳍/翼膜：root(u) 根线, tips(u) 外缘；u 0..1 列"""
    n = len(tips); Q = np.array([[lerp(np.asarray(root[i], float), np.asarray(tips[i], float), v) + V(0, -sag * v * v, 0) for i in range(n)] for v in np.linspace(0, 1, nv)]); return join(shell(Q, th, mat, mat, densin=.6))
def ball(P, c, r): return np.linalg.norm(P - np.asarray(c, float), axis=1) - r
# ============ 蟹将军：横阔甲壳、左手一面大钳盾、背插靠旗、给自己升了三回官 ============
def crab_general():
    sk, hu = humanoid(arm=(.32, .30), leg=(.40, .22, .06), neck=.92, shw=.44, hipw=.20, fingers=False, handscale=1.); J = sk.p; bc = V(0, .70, 0); br = V(.60, .33, .44)
    HP = []; LG = []
    for i in range(6):
        sg = 1 if i < 3 else -1; k = i % 3; z = (.20, -.04, -.26)[k]; h = V(sg * .44, .56, z); kn = V(sg * (.80, .88, .78)[k], .74, z * 1.7 + .02); ft = V(sg * (.98, 1.08, .94)[k], .0, z * 2.4 + .04); HP.append((h, kn, ft)); sk.add(f'lg{i}a', 'hips', h, unit(kn - h)); sk.add(f'lg{i}b', f'lg{i}a', kn, unit(ft - kn)); LG += [sk.i(f'lg{i}a'), sk.i(f'lg{i}b')]
    hl = J('hand_l'); Hl = sk.R[sk.i('hand_l')]; pv = V(-.02, .10, .20); sk.add('pinch', 'hand_l', hl + Hl @ pv); ip, il, ih, ic = sk.i('pinch'), sk.i('hand_l'), sk.i('hips'), sk.i('chest')
    for k in range(4): x = (-.27, -.10, .10, .27)[k]; sk.chain(f'fg{k}', 'chest', [bc + V(x * 1.5, .62 + .10 * (1 - abs(x) * 3), -.36), bc + V(x * 1.5 + np.sign(x) * .15, .60 + .10 * (1 - abs(x) * 3), -.42), bc + V(x * 1.5 + np.sign(x) * .30, .55 + .10 * (1 - abs(x) * 3), -.47)], stiff=(.3, .15), drag=.12, grav=.25, rad=.01, coll=False)
    for sd, sg in (('l', 1), ('r', -1)): sk.chain('mu_' + sd, 'chest', [bc + V(sg * .05, -.05, .44), bc + V(sg * .20, -.10, .56), bc + V(sg * .30, -.30, .56), bc + V(sg * .31, -.50, .52)], stiff=(.4, .2, .12), drag=.08, grav=.4, rad=.01, coll=False)
    def extra(o, D, X):
        amp, ph, lift, cu = o['lg']; R = D[ih]
        for i, (h, kn, ft) in enumerate(HP):
            a = np.radians(ph + 180 * (i % 2) + 40 * (i // 3)); H = X[ih] + R @ (h - sk.pos[ih]); g = ft + V(amp * np.cos(a), lift * max(0, np.sin(a)), 0); sg = np.sign(h[0]); w = X[ih] + R @ (V(sg * (.78 + .10 * np.sin(a)), .98 + .12 * np.cos(a * 1.0), h[2] * 2.0) - sk.pos[ih]); T = lerp(g, w, cu); pole = unit(R @ V(sg * .3, 1., 0)); K_, E_, _ = hu.ik(h, kn, ft, (H, T, pole), pole)
            for b, p0, p1, q0, q1 in ((2 * i, h, kn, H, K_), (2 * i + 1, kn, ft, K_, E_)): D[LG[b]] = swing(R @ (p1 - p0), q1 - q0) @ R; X[LG[b]] = q0
        D[ip] = D[il] @ (Hl @ rot('x', -float(o['pc'][0])) @ Hl.T); X[ip] = X[il] + D[il] @ (Hl @ pv); return LG + [ip]
    hu.extra = extra; RD, RS, RL = (.92, .32, .20), (.56, .12, .18), (1., .58, .34); CRM = (.99, .90, .72); NV = (.16, .20, .36); P = []
    def bp(c, b, o):
        q = c.P - bc; x, y, z = q.T; ax = np.abs(x); b = mix(b, CRM, ss(-.02, -.08, y + .10 * (z < .2))); rim = Sx(np.abs(y + .015 + .02 * np.cos(ax * 40) * (z > .1)) - .016, .004); b = mix(b, GOLD, rim)
        up = y > .02; b = mix(b, NV, Sx(np.abs(np.hypot(ax - .24, (z - .02) * 1.1) - .115) - .017, .004) * up); b = mix(b, GOLD, Sx(np.hypot(ax - .24, (z - .02) * 1.1) - .055, .004) * up); b = mix(b, NV, Sx(np.abs(ax - .06 - .5 * np.abs(z + .02)) - .013, .004) * up * (z > -.30) * (z < .28))
        m = Sx(np.abs(y + .115 - 2.0 * np.clip(.13 - ax, 0, 1) ** 2) - .013, .003) * (ax < .13) * (z > .2); return mix(b, (.26, .06, .10), m)
    pm('cg_shell', RD, RS, RL, bp, fold=.35, rough=.42); pm('cg_red', RD, RS, RL, None, fold=.4, rough=.42)
    def f(P_): Q = mirX(P_); e = (Q - bc) / br; r = (np.abs(e[:, 0]) ** 2.3 + np.abs(e[:, 1]) ** 2.0 + np.abs(e[:, 2]) ** 2.3) ** (1 / 2.3); d = (r - 1) * .33; return smin(smin(d, ell(Q, (.54, .74, .14), (.16, .055, .09)), .05), ell(Q, (.24, .96, .02), (.13, .07, .13)), .08)
    m = sculpt(f, (-.80, .34, -.52), (.80, 1.12, .52), .022, 1500, M_('cg_shell'), 1.1, imp=lambda p: ss(.0, .3, p[:, 2])); P.append(on(sk, m, 'chest'))
    # 柄眼：耷着眼皮、官威十足
    for sg in (1, -1):
        e = bc + V(sg * .17, .40, .34); P.append(on(sk, tube([bc + V(sg * .13, .10, .34), bc + V(sg * .15, .26, .37), e], [.040, .032, .036], 7, M_('cg_red')), 'head')); nm = 'cg_eye' + ('l' if sg > 0 else 'r')
        def ep(c, b, o, e=e, sg=sg):
            q = c.P - e; x, y, z = q.T; f_ = z > 0; b = mix(b, (1., .84, .30), Sx(np.hypot(x + sg * .012, y + .006) - .058, .003) * f_); b = mix(b, (.07, .04, .06), Sx(np.hypot((x + sg * .016) / .42, y + .006) - .050, .003) * f_); b = mix(b, (1, 1, 1), Sx(np.hypot(x + sg * .016 + .022, y - .018) - .012, .003) * f_); ld = y > .030 - sg * .32 * x * -1 - .0; return mix(b, RS, ld * f_ + (~f_) * 1.)
        pm(nm, (1., .97, .88), (.86, .74, .66), None, ep, fold=.1, rough=.3); P.append(on(sk, sculpt(lambda p, e=e: ell(p, e, (.088, .088, .082)), e - .11, e + .11, .013, 190, M_(nm), 2.4), 'head'))
    # 将盔(小一号，红绳系着)、红缨
    G = pm('cg_gold', (.98, .76, .34), (.64, .40, .20), (1., .95, .66), metal=.35, rough=.38); pm('cg_iron', (.36, .42, .58), (.18, .20, .36), (.70, .78, .90), metal=.3, rough=.4); hc = bc + V(0, .32, .04)
    P.append(on(sk, join([lathe([(.175, .0), (.185, .015), (.160, .05), (.125, .12), (.070, .18), (.028, .21), (0, .215)], 14, M_('cg_iron'), 1.3).tf(t=hc), lathe([(.178, -.006), (.196, .004), (.196, .030), (.172, .036)], 14, G, 1.3).tf(t=hc), lathe([(.030, .20), (.040, .215), (.020, .24), (.012, .30), (0, .34)], 8, G, 1.).tf(t=hc), strand([hc + V(-.05, .06, .162), hc + V(0, .13, .150), hc + V(.05, .06, .162)], .05, .3, 2, 5, G, up=(0, 0, 1))]).tf(t=-hc).tf(rot('z', -9)).tf(t=hc), 'chest'))
    pm('cg_tas', (.96, .24, .20), (.58, .06, .16)); P.append(on(sk, join([strand([hc + V(.04, .29, 0), hc + V(np.sin(a) * .09 + .03, .30, np.cos(a) * .09), hc + V(np.sin(a) * .13 + .03, .18, np.cos(a) * .13)], .055, .6, 2, 5, M_('cg_tas'), taper=(.5, 1., .3), up=(0, 1, 0)) for a in R2(np.arange(6) * 60.)]), 'chest'))
    # 靠旗
    FM = (pm('cg_flag', (.20, .42, .58), (.10, .20, .40), None, lambda c, b, o: mix(mix(b, GOLD, ss(.80, .84, np.abs(c.v * 2 - 1)) + ss(.0, .06, .06 - c.u) + ss(.86, .90, c.u)), (.98, .92, .76), Sx(np.hypot((c.u - .38) * 1.1, c.v - .5) - .14, .01)))); 
    for k in range(4):
        x = (-.27, -.10, .10, .27)[k]; b0 = bc + V(x * .7, .16, -.30); tp = bc + V(x * 1.62, .74 + .10 * (1 - abs(x) * 3), -.37); P.append(on(sk, join([tube([b0, tp], [.014, .010], 5, G), lathe([(0, 0), (.022, .02), (0, .10)], 5, G, 1.).tf(t=tp)]), 'chest')); q = chn(sk, f'fg{k}')['pts']; s = unit(q[2] - q[0]); up = unit(tp - b0); n = 5
        Q = np.array([[q[0] - V(0, .02, 0) + s * u * .40 * (1 if 1 else 1) + up * lerp(-.13, .13, v) * (1 - u * .82) - up * .06 * u for v in np.linspace(0, 1, 4)] for u in np.linspace(0, 1, n)]); Q = Q.transpose(1, 0, 2); mm = join(shell(Q, .006, FM, FM, densin=.8)); P.append(cw(sk, mm, f'fg{k}', 'chest', .03))
    # 三枚自封的官牌
    P.append(on(sk, join([lathe([(0, -.008), (.046, -.008), (.052, 0), (.046, .008), (0, .008)], 10, G, 1.4).tf(rot('x', 80)).tf(t=bc + V(x, -.19 - abs(x) * .10 * -1, .385 - abs(x) * .3)) for x in (-.13, 0, .13)] + [strand([bc + V(x, -.10, .43 - abs(x) * .3), bc + V(x, -.17, .40 - abs(x) * .3)], .05, .3, 2, 4, M_('cg_tas'), up=(0, 0, 1)) for x in (-.13, 0, .13)]), 'chest'))
    pm('cg_mus', (.18, .12, .20), (.09, .05, .12), (.40, .30, .44))
    for sd in 'lr': q = chn(sk, 'mu_' + sd)['pts']; P.append(cw(sk, strand([*q], .085, .5, 5, 6, M_('cg_mus'), taper=(.5, 1., .8, .05), up=(0, .3, 1)), 'mu_' + sd, 'chest', .05))
    # 步足
    def lp(c, b, o): return mix(b, CRM, ss(.80, .86, c.v) * 0 + ss(.12, .04, c.P[:, 1]) * .9)
    pm('cg_leg', RD, RS, RL, lp, fold=.3, rough=.42)
    for i, (h, kn, ft) in enumerate(HP): P.append(on(sk, tube([h, lerp(h, kn, .5) + V(0, .02, 0), kn], [.062, .070, .046], 6, M_('cg_leg'), up=(0, 0, 1)), f'lg{i}a')); P.append(on(sk, tube([kn - unit(ft - kn) * .02, lerp(kn, ft, .25), lerp(kn, ft, .7), ft], [.050, .054, .030, .003], 6, M_('cg_leg'), up=(0, 0, 1)), f'lg{i}b'))
    # 双臂与钳
    def claw(L, W, T, tag, seed):
        def cp(c, b, o): b = mix(b, CRM, ss(.62, .85, c.P[:, 2] / L)); n = fbm(c.P * V(1, 1, 1), 9 / max(L, .3) * .5, 2, seed); return mix(b, RL, Sx(np.abs(n - .10) - .03, .02) * .6)
        pm('cg_cl' + tag, RD, RS, RL, cp, fold=.35, rough=.4); fx_ = lambda P_: smax(smin(ell(P_, (0, -.02 * W, L * .36), (T, W * .52, L * .37)), path(P_, [(0, -W * .30, L * .50), (0, -W * .40, L * .78), (0, -W * .10, L * 1.02)], [T * .85, T * .65, T * .16], .02), .05), -(ell(P_, (0, W * .10, L * .80), (T * 3, W * .24, L * .24))), .015)
        a = sculpt(fx_, (-T * 1.4, -W * .8, -.05), (T * 1.4, W * .7, L * 1.1), L * .036, 520 if L > .5 else 260, M_('cg_cl' + tag), 1.2); fm = lambda P_: smin(path(P_, [(0, W * .28, L * .34), (0, W * .50, L * .62), (0, W * .34, L * .92), (0, W * .08, L * 1.03)], [T * .75, T * .72, T * .46, T * .10], .02), smin(ball(P_, (0, W * .20, L * .56), T * .30), ball(P_, (0, W * .20, L * .72), T * .24), .01), .02)
        b = sculpt(fm, (-T * 1.4, -W * .2, L * .1), (T * 1.4, W * .85, L * 1.12), L * .036, 300 if L > .5 else 160, M_('cg_cl' + tag), 1.2); return a, b
    a, b = claw(.66, .56, .125, 'L', 5); P.append(put(sk, a, 'hand_l')); P.append(on(sk, b.tf(Hl, hl), 'pinch')); a, b = claw(.36, .27, .070, 'S', 6); P.append(put(sk, join([a, b]), 'hand_r'))
    for sd, k in (('l', 1.25), ('r', 1.)): U, E, W = (J(q + sd) for q in ('uparm_', 'foarm_', 'wrist_')); P.append(on(sk, tube([lerp(U, V(0, U[1], 0), .25), lerp(U, E, .5), E], [.070 * k, .078 * k, .055 * k], 7, M_('cg_red')), 'uparm_' + sd)); P.append(on(sk, tube([lerp(E, U, .08), lerp(E, W, .5), W + unit(W - E) * .05], [.062 * k, .080 * k, .060 * k], 7, M_('cg_red')), 'foarm_' + sd))
    # 动作
    B = dict(hp=(0, 0, 0), hr=(0, 0, 0), sp=(0, 0, 0), hd=(0, 0, 0), hdw=0., L=(.40, -.20, .58), Lt=(-.95, .10, .25), Lf=(.10, 1., .10), Lw=1., R=(-.62, -.02, .34), B=(-.3, .8, .2), E=(.5, -.2, .8), Rw=1., slip=0., er=(-1, .2, -.4), el=(1, .0, -.4), fr=(-.2, 0, 0), fl=(.2, 0, 0), lg=(0., 0., 0., 0.), pc=(8., 0.))
    def idle(t, o): a = sin(t, 2.); o['hp'] += V(0, .018 * a, 0); o['sp'] += V(2 * a, 0, 2 * sin(t, 4.)); o['R'] += V(0, .04 * sin(t, 1.0), 0); o['pc'] = np.array([8 + 8 * max(0, sin(t, 1.)), 0]); o['L'] += V(0, .015 * a, 0)
    C = [Clip('idle', 4., [(0, {})], True, base=B, proc=idle, fps=20)]; S = 3.; TR = .44
    def run(t, o): o['lg'] = np.array([.17, 360 * t / TR, .16, 0]); o['hp'] += V(.02 * sin(t, TR), .025 * np.abs(sin(t, TR)), 0); o['hr'] += V(0, 0, 4 * sin(t, TR)); o['pc'] = np.array([10 + 8 * sin(t, TR), 0])
    C.append(Clip('run', TR, [(0, {})], True, base=B, proc=run, vel=lambda t: V(0, 0, S), ev=dict(step=[.05, .27]))); C[-1].speed = S
    A0 = dict(hp=(0, .02, -.14), hr=(-6, 34, 0), sp=(-6, 16, 0), L=(.62, .30, .20), Lt=(-.3, 1., -.1), Lf=(.8, .3, .6), pc=(52., 0)); A1 = dict(hp=(0, -.06, .24), hr=(8, -30, 0), sp=(6, -14, 0), L=(-.05, -.02, .66), Lt=(-.2, 1., .1), Lf=(-.35, -.05, 1.), pc=(50., 0)); A2 = dict(A1, pc=(-6., 0), hp=(0, -.06, .20)); C.append(Clip('attack1', 1.5, [K(0), K(.38, A0), K(.60, A0, hp=(0, .03, -.17)), K(.69, A1), K(.74, A2), K(1.05, A2), K(1.5, B)], base=B, ev=dict(hit=[.70])))
    def ch(t, o): k = ss(.80, .84, t) * (1 - ss(1.28, 1.36, t)); w = ss(.1, .3, t) * (1 - ss(.72, .80, t)); o['lg'] = np.array([.22 * k + .05 * w, 360 * t / .16, .14 * k + .06 * w, 0]); o['hp'] += V(.012 * np.sin(t * 60) * w, 0, 0)
    C0_ = dict(hp=(0, -.10, -.18), hr=(12, 70, 0), L=(.40, .02, .50), R=(-.50, .10, .40), pc=(20., 0)); C1_ = dict(hp=(0, -.06, .10), hr=(6, 78, 10), L=(.70, .02, .16), Lf=(.5, 1., .1), Lt=(-.3, .1, -1.), R=(-.40, .16, .44), pc=(4., 0)); C.append(Clip('special', 1.6, [K(0), K(.35, C0_), K(.78, C0_), K(.86, C1_), K(1.3, C1_), K(1.6, B)], base=B, ev=dict(hit=[.80]), proc=ch))
    HT = dict(hp=(0, .02, -.10), hr=(-9, 6, 4), L=(.26, .04, .50), pc=(30., 0)); C.append(Clip('hit', .40, [K(0), K(.06, HT), K(.40, B)], base=B))
    st = lambda t, o: (o.__setitem__('lg', np.array([.0, 360 * t / .5, 0, 1.])), o.__setitem__('pc', np.array([26 + 24 * sin(t, .5), 0])), o.__setitem__('L', V(.66, .20 + .10 * sin(t, .5), .24)), o.__setitem__('R', V(-.66, .20 - .10 * sin(t, .5), .24)))
    C.append(Clip('stun', 1., [(0, {})], True, base=dict(B, Lt=(-.2, .2, 1.), Lf=(.7, .8, .1), Lw=1., E=(-.7, .8, .1), B=(0, -.2, 1.)), proc=st))
    D1 = dict(hp=(0, .34, -.10), hr=(-60, 0, 20), L=(.62, .30, .2), R=(-.62, .30, .2), pc=(50., 0), lg=(0, 0, 0, 1.)); D2 = dict(hp=(0, -.02, -.10), hr=(-176, 0, 10), L=(.66, .20, .20), R=(-.66, .20, .20), Lf=(.8, -.6, .1), Lt=(-.1, .1, 1.), pc=(30., 0), lg=(0, 0, 0, 1.)); C.append(Clip('death', 1.4, [K(0), K(.08, HT), K(.38, D1), K(.68, D2), K(.80, D2, hp=(0, .05, -.10)), K(.90, D2), K(1.4, D2)], base=B, ev=dict(step=[.68]), proc=lambda t, o: o.__setitem__('lg', np.array([o['lg'][0], 360 * min(t, 1.15) / .45, 0, o['lg'][3]]))))
    C.append(Clip('spawn', .8, [K(0, hp=(0, -.55, 0), lg=(0, 0, 0, .8)), K(.4, hp=(0, .10, 0), lg=(0, 0, 0, .0), pc=(50., 0)), K(.55, pc=(0., 0)), K(.8, B)], base=B, ev=dict(burst=[.05]))); out('crab_general', sk, hu, P, C, 1024, 1.5, .75)
# ============ 灯蛾妖：毛茸茸的领子、四片眼斑大翼、抱着一截熄了的蜡烛 ============
def moth_spirit():
    sk, hu = humanoid(arm=(.13, .12), leg=(.14, .08, .03), neck=.60, shw=.075, hipw=.035, fingers=False, handscale=.4); J = sk.p; hc = V(0, .725, .02); cc = V(0, .50, 0); WB = {}
    for sd, sg in (('l', 1), ('r', -1)):
        for w, y in (('u', .56), ('d', .47)): sk.add(f'w{w}_{sd}', 'chest', V(sg * .05, y, -.06)); WB[f'w{w}_{sd}'] = sk.i(f'w{w}_{sd}')
        sk.chain('an_' + sd, 'head', [hc + V(sg * .045, .13, .03), hc + V(sg * .11, .24, .07), hc + V(sg * .20, .30, .08), hc + V(sg * .29, .29, .06)], stiff=(.5, .3, .2), drag=.08, grav=.1, rad=.01, coll=False)
    sk.chain('ab', 'hips', [V(0, .42, -.02), V(0, .30, -.03), V(0, .17, .0), V(0, .07, .05)], stiff=(.5, .35, .25), drag=.08, grav=.4, rad=.02, coll=False); ic = sk.i('chest')
    def extra(o, D, X):
        fl, sw = o['wg'][:2]
        for n, i in WB.items(): sg = 1 if n[-1] == 'l' else -1; k = 1. if n[1] == 'u' else .8; D[i] = D[ic] @ rot('y', -sg * (sw + fl * k * .9)) @ rot('z', sg * fl * k * .35); X[i] = X[ic] + D[ic] @ (sk.pos[i] - sk.pos[ic])
        return list(WB.values())
    hu.extra = extra; LV, LS, LL = (.80, .66, .92), (.46, .34, .68), (.97, .90, 1.); FZ, FS = (1., .95, .84), (.80, .70, .76); P = []
    def hp_(c, b, o):
        q = c.P - hc; x, y, z = q.T; ax = np.abs(x); b = mix(b, (.99, .66, .58), np.exp(-((ax - .085) ** 2 + (y + .045) ** 2) / .0006) * (z > .03) * .7); b = eyes(b, o, q, .058, .0, .040, .048, .10, (.30, .12, .38), (.30, .12, .38), (.75, .9), (0, 0), 0., zmin=.03, w=.0025, rim=(.16, .06, .20), glow=.0); it = np.hypot(ax - .058, y + .022) - .018; b = mix(b, (.86, .52, .96), Sx(it, .004) * (z > .03) * .8); return mix(b, (.55, .18, .26), Sx(np.hypot(x, y + .066) - .010, .002) * (z > .03))
    pm('mt_face', (.99, .90, .84), (.82, .64, .72), None, hp_, fold=.15); pm('mt_fur', FZ, FS, (1, 1, .97), stroke=((40, 12, 40), .14), fold=.6); pm('mt_dark', (.40, .28, .52), (.22, .14, .34), (.66, .50, .78))
    P.append(on(sk, sculpt(lambda p: ell(p, hc + V(0, -.005, 0), (.132, .125, .118)), hc - .17, hc + .17, .014, 420, M_('mt_face'), 2.2), 'head')); tf_ = lambda a, r0, r1, y0, y1, w, base: strand([base + V(np.sin(a) * r0, y0, np.cos(a) * r0), base + V(np.sin(a) * r1, lerp(y0, y1, .3), np.cos(a) * r1), base + V(np.sin(a) * r1 * 1.12, y1, np.cos(a) * r1 * 1.12)], w, .5, 2, 5, M_('mt_fur'), taper=(.7, 1., .06), up=(np.sin(a), .4, np.cos(a)))
    P.append(on(sk, join([sculpt(lambda p: smin(ell(p, hc + V(0, .05, -.03), (.135, .095, .125)), ell(p, hc + V(0, .13, -.02), (.06, .05, .06)), .04), hc + V(-.18, -.08, -.20), hc + V(.18, .22, .06), .015, 260, M_('mt_fur'), 1.)] + [strand([hc + V(x * .4, .135, .05), hc + V(x * .9, .11, .115), hc + V(x * 1.3, .055, .128)], .055, .5, 2, 4, M_('mt_fur'), taper=(.8, 1., .05), up=(0, .3, 1)) for x in (-.07, 0, .07)]), 'head'))
    P.append(on(sk, sculpt(lambda p: ell(p, cc, (.105, .12, .095)), cc - .15, cc + .15, .016, 220, M_('mt_fur'), 1.), 'chest')); P.append(on(sk, join([tf_(a, .07, .16, .12, .0, .115, cc) for a in R2(np.arange(8) * 45.)] + [tf_(a, .05, .125, .15, .07, .09, cc) for a in R2(np.arange(7) * 51.4 + 20)]), 'chest'))
    def ab(c, b, o): return mix(mix(b, FZ, Sx(np.abs((c.v * 5) % 1 - .5) - .22, .05)), (1., .72, .36), ss(.80, 1., c.v))
    pm('mt_ab', LV, LS, LL, ab, fold=.3); q = chn(sk, 'ab')['pts']; P.append(cw(sk, tube(catmull(np.array([q[0] + V(0, .04, 0), *q]), np.linspace(0, 1, 9)), [.05, .072, .082, .084, .078, .066, .05, .03, .006], 9, M_('mt_ab')), 'ab', 'hips', .05))
    def wg(cx, cy, r, sc):
        def f(c, b, o):
            x, y = c.x['wx'], c.x['wy']; v = c.v; d = np.hypot(x - cx, y - cy); ang = np.arctan2(y, x); b = mix(b, LS, Sx(np.abs(np.sin(ang * 7)) - .10, .05) * .5 * ss(.1, .25, np.hypot(x, y))); e1 = np.hypot(x, y) / sc; b = mix(b, (1., .80, .56), ss(.50, .15, e1) * .85); b = mix(b, FZ, Sx(d - r * 1.35, .004)); b = mix(b, (.36, .16, .46), Sx(d - r, .004)); b = mix(b, (1., .74, .30), Sx(d - r * .68, .004)); b = mix(b, (.12, .05, .16), Sx(np.hypot((x - cx) / .55, y - cy) - r * .52, .004)); b = mix(b, (1, 1, 1), Sx(np.hypot(x - cx + r * .25, y - cy - r * .3) - r * .15, .003)); o['emi'] = np.array([1., .55, .20])[None] * (Sx(d - r * .68, .004) * .5)[:, None]; return b
        return f
    pm('mt_wU', LV, LS, LL, wg(.38, .24, .085, .6), fold=.3); pm('mt_wD', (.92, .70, .82), (.58, .34, .60), LL, wg(.27, -.17, .070, .5), fold=.3)
    for sd, sg in (('l', 1), ('r', -1)):
        q = chn(sk, 'an_' + sd)['pts']; ms = [tube([*q], [.010, .008, .006, .003], 5, M_('mt_dark'))]
        for t in np.linspace(.35, .98, 6):
            p = catmull(q, np.array([t]))[0]; ms += [strand([p, p + V(sg * .025, s * .045, .0), p + V(sg * .055, s * .075, 0)], .018, .4, 2, 3, M_('mt_fur'), taper=(1., .9, .1), up=(0, 0, 1)) for s in (1, -1)]
        P.append(cw(sk, join(ms), 'an_' + sd, 'head', .02)); U, E, W = (J(k + sd) for k in ('uparm_', 'foarm_', 'wrist_')); P.append(rigid(sk, tube([U, E, W], [.024, .021, .024], 6, M_('mt_dark')), arm_segs(sk, sd)[1:], .02)); P += [on(sk, tube([J(a + sd), J(b + sd)], [.018, .012], 5, M_('mt_dark')), a + sd) for a, b in (('thigh_', 'shin_'), ('shin_', 'foot_'))]
        # 翼：轮廓扇形 + 眼斑
        for w, y, tag in (('u', .56, 'U'), ('d', .47, 'D')):
            r0 = V(sg * .05, y, -.06); O = [(.10, .30), (.30, .44), (.52, .50), (.64, .40), (.60, .22), (.50, .06), (.34, -.03), (.12, -.05)] if w == 'u' else [(.08, .02), (.30, .04), (.44, -.06), (.46, -.22), (.36, -.36), (.26, -.33), (.22, -.44), (.10, -.36), (.04, -.14)]; O = np.array(O); O = catmull(np.c_[O, O[:, 0] * 0], np.linspace(0, 1, 15))
            Q = np.array([[r0 + V(sg * x * v, yy * v, -.05 * v + .05 * np.sin(v * 3) - .03 * abs(yy) * v) for x, yy, _ in O] for v in (0.04, .35, .68, 1.)]); m = join(shell(Q if sg > 0 else Q[:, ::-1], .006, M_('mt_w' + tag), M_('mt_w' + tag), densin=1.)); m.x['wx'] = np.abs(m.P[:, 0]) - .05; m.x['wy'] = m.P[:, 1] - y; m.x['wr'] = np.array([0.]).repeat(len(m.P)); P.append(on(sk, m, f'w{w}_{sd}'))
    pm('mt_wax', (.98, .90, .74), (.78, .58, .50)); pm('mt_wick', (.16, .10, .12)); cd = join([lathe([(0, -.05), (.026, -.05), (.026, .04), (.030, .05), (.020, .055), (0, .048)], 9, M_('mt_wax'), 1.5), tube([(0, .05, 0), (.004, .085, 0)], [.004, .003], 4, M_('mt_wick'))]); P.append(put(sk, cd.tf(t=V(.05, 0, .02)), 'hand_l'))
    B = dict(hp=(0, 0, 0), hr=(12, 0, 0), hd=(0, 0, 0), L=(.035, -.07, .14), R=(-.035, -.07, .14), Rw=0., Lw=1., Lt=(.1, 1, .1), Lf=(-1, 0, .3), fr=(-.03, .12, -.06), fl=(.03, .12, -.03), rr=(40, 0, 0), rl=(40, 0, 0), wg=(0., 14.))
    def fly(T, a=1., am=46): return lambda t, o: (o.__setitem__('wg', o['wg'] + np.array([am * sin(t, T), 0.])), o.__setitem__('hp', o['hp'] + V(0, -.022 * sin(t, T, -.12), 0) * a), o.__setitem__('fr', o['fr'] + V(0, o['hp'][1], 0)), o.__setitem__('fl', o['fl'] + V(0, o['hp'][1], 0)))
    def idle(t, o): fly(.40)(t, o); o['hp'] += V(.04 * sin(t, 2.), .03 * sin(t, 1.), 0); o['hd'] += V(5 * sin(t, 2.), 12 * sin(t, 2., .2), 10 * sin(t, 1., .1))
    C = [Clip('idle', 2., [(0, {})], True, base=B, proc=idle), Clip('run', .60, [(0, {})], True, base=dict(B, hr=(34, 0, 0), hd=(-6, 0, 0)), proc=lambda t, o: (fly(.30)(t, o), o.__setitem__('hr', o['hr'] + V(0, 0, 8 * sin(t, .6)))), speed=4.4, vel=lambda t: V(0, 0, 4.4))]
    C.append(Clip('attack1', .9, [K(0), K(.30, hp=(0, .14, -.18), hr=(-26, 0, 0), wg=(0., 58.)), K(.42, hp=(0, .15, -.20), hr=(-30, 0, 0), wg=(0., 64.)), K(.50, hp=(0, -.12, .12), hr=(78, 0, 0), hd=(20, 0, 0), wg=(0., -20.)), K(.70, hp=(0, -.10, .10), hr=(66, 0, 0), wg=(0., 0.)), K(.9, B)], base=B, ev=dict(hit=[.45]), proc=fly(.18, .4, 14)))
    HT = dict(hp=(0, .04, -.12), hr=(-34, 24, 20), wg=(0., 50.)); C.append(Clip('hit', .34, [K(0), K(.05, HT), K(.34, B)], base=B)); C.append(Clip('stun', .8, [(0, {})], True, base=dict(B, hr=(30, 0, 0)), proc=lambda t, o: (fly(.2, 1, 20)(t, o), o.__setitem__('hr', o['hr'] + V(0, 0, 20 * sin(t, .8))))))
    C.append(Clip('death', .7, [K(0), K(.08, HT), K(.7, hp=(0, -.45, -.1), hr=(-70, 160, 40), wg=(0., 80.))], base=B, proc=fly(.14, 0, 12))); C.append(Clip('spawn', .6, [K(0, hp=(0, -.3, 0), wg=(0., 84.), hr=(50, 0, 0)), K(.4, hp=(0, .08, 0), wg=(0., -4.)), K(.6, B)], base=B, proc=fly(.2, .5, 20), ev=dict(burst=[.05]))); out('moth_spirit', sk, hu, P, C, 1024, 1.0, .34, meta=dict(kind='float'))
# ============ 锦鲤妖：年画里走出来的少年 —— 丹顶、鳍耳、红肚兜，腰下一条锦鲤尾 ============
def koi_spirit():
    sk, hu = humanoid(shw=.158, hipw=.06, arm=(.265, .25), leg=(.945, .515, .088), neck=1.482, fingers=False, handscale=1.); J = sk.p; TL = [V(0, .98, 0), V(0, .62, .09), V(0, .27, .08), V(.03, .17, -.24), V(.0, .28, -.56), V(-.03, .58, -.78)]
    sk.chain('tl', 'hips', TL, stiff=(.85, .75, .60, .48, .40), drag=.10, grav=.30, rad=.05, coll=False)
    for sd, sg in (('l', 1), ('r', -1)):
        p = lerp(J('foarm_' + sd), J('wrist_' + sd), .3); sk.chain('fn_' + sd, 'foarm_' + sd, [p, p + V(sg * .06, -.12, -.12), p + V(sg * .09, -.26, -.24)], stiff=(.35, .2), drag=.08, grav=.25, rad=.01, coll=False); sk.chain('wk_' + sd, 'head', [C0 + V(sg * .030, -.045, .095), C0 + V(sg * .13, -.06, .14), C0 + V(sg * .21, -.13, .12), C0 + V(sg * .25, -.24, .08)], stiff=(.35, .2, .1), drag=.08, grav=.3, rad=.005, coll=False)
    sk.chain('hr', 'head', [C0 + V(0, .13, -.07), C0 + V(0, .16, -.19), C0 + V(0, .03, -.30), C0 + V(0, -.18, -.34)], stiff=(.35, .18, .1), drag=.08, grav=.4, rad=.02, coll=False)
    OR, OS, OL = (.98, .42, .16), (.70, .16, .16), (1., .70, .34); WH = (.99, .96, .90); WS = (.76, .72, .82); BK = (.15, .13, .22)
    def koi(b, P_, k=1., s1=3, s2=12):
        n = fbm(P_, 4.2, 2, s1); m2 = fbm(P_, 5.0, 2, s2); b = mix(b, OR, Sx(-n + .02, .015) * k); return mix(b, BK, Sx(-m2 + .20, .012) * k)
    mk = lambda c, b, o: mix(b, (.93, .20, .12), Sx(np.hypot(c.P[:, 0], (c.P[:, 1] - C0[1] - .062) * .9) - .030, .003) * (c.P[:, 2] > C0[2] + .02))
    P, tor = lady(sk, 'ko_', (.985, .885, .82), (.82, .60, .62), ((.30, .10, .02), (.96, .56, .10), (1., .90, .46)), OR, OS, (.40, .16, .10), (.86, .34, .30), male=.6, mark=mk); fb = MT.MATS['ko_body']
    def body(c):
        o = fb(c); b = o['col']; P_ = c.P; x, y, z = P_.T; ax = np.abs(x); b = np.where((ax > .17)[:, None], koi(b, P_, .95 * ss(.17, .20, ax)[:, None][:, 0]), b); top = 1.36 - .0 * ax; f = (z > .0) * (y < 1.375 - .35 * np.clip(ax - .045, 0, 1) * 1.6) * (y > .96) * (ax < .135 - .0 * y); b = mix(b, (.90, .18, .14), f * 1.); ed = (z > 0) * (Sx(np.abs(y - (1.368 - .56 * np.clip(ax - .045, 0, 1))) - .007, .002) * (ax < .14) + Sx(np.abs(ax - .131) - .006, .002) * (y < 1.32)); b = mix(b, GOLD, np.clip(ed, 0, 1)); g = motif(["0100111", "1110101", "0010111", "0110000", "1110111", "0100101", "0100111"], (x + .050) / .100, (1.285 - y) / .105) * (ax < .050) * (np.abs(y - 1.2325) < .0525) * (z > 0); o['col'] = mix(b, (1., .84, .36), g); return o
    MT.reg('ko_body', body); pm('ko_red', (.90, .18, .14), (.56, .06, .14)); P.append(on(sk, join([tube([V(sg * .045, 1.362, .083), V(sg * .062, 1.45, .045), V(sg * .045, 1.488, -.03)], [.006] * 3, 4, M_('ko_red')) for sg in (1, -1)]), 'chest'))
    def sc(c, b, o):
        P_ = c.P; b = koi(b, P_ * V(1.1, 1, 1), 1., 3, 15); s1 = (c.v * 40) % 1; s2 = (c.u * 14 + .5 * (np.floor(c.v * 40) % 2)) % 1; d = np.hypot((s2 - .5), (s1 - .9) * .9); return mix(b, b * V(.72, .62, .72), ss(.50, .60, d) * .8)
    pm('ko_tail', WH, WS, (1, 1, 1), sc, rough=.4, fold=.2); P.append(tailmesh(sk, 'tl', TL, (.142, .152, .160, .150, .128, .092, .058, .040), 'ko_tail', nu=12, nv=18, flat=.92))
    def fp(c, b, o): b = mix(b, OR, ss(.55, .1, c.v)); return mix(b, OS, Sx(np.abs((c.u * 7) % 1 - .5) - .10, .05) * .4)
    pm('ko_fin', (1., .90, .80), (.98, .66, .50), (1, 1, .96), fp, fold=.2); FN = M_('ko_fin'); e = TL[-1]; d = unit(TL[-1] - TL[-2]); up = unit(np.cross(d, V(1, 0, 0)))
    # 纱尾
    ms = []
    for s in (1, -1):
        n = 6; tips = [e + d * r * np.cos(R2(a)) + (V(s, 0, 0) * .72 + up * -.35) * r * np.sin(R2(a)) for a, r in zip(np.linspace(4, 86, n), (.26, .40, .52, .56, .46, .26))]; root = [e - d * .06 + V(s * .012, 0, 0) for _ in range(n)]; m = fin(root, tips, FN, nv=5, sag=.07); ms.append(m)
    P.append(cw(sk, join(ms), 'tl', 'hips', .05)); x = np.linspace(.22, .74, 6); c_ = catmull(np.array(TL), x); bk = []
    T_ = np.gradient(c_, axis=0); nn = [unit(np.cross(unit(t), V(1, 0, 0))) for t in T_]; nn = [q if q[2] < .3 and (q[1] > 0 or q[2] < 0) else -q for q in nn]; hh = (.06, .17, .21, .18, .13, .05); P.append(cw(sk, fin([p + q * .08 for p, q in zip(c_, nn)], [p + q * (.12 + h) - unit(t) * -.06 for p, q, h, t in zip(c_, nn, hh, T_)], FN, nv=3), 'tl', 'hips', .05))
    a = R2(np.linspace(-180, 180, 17)); Q = skirt(a, (.150, .128), (.250, .225), 1.0, .74, 4, (5, .014), .9, 5, cut=lambda x: -.09 * np.abs(np.sin(x * 3)));
    for m in shell(Q, .007, FN, FN, densin=.6, flip=True): P.append(on(sk, m, 'hips'))
    P.append(rigid(sk, tube([V(np.sin(q) * .150, .995, np.cos(q) * .128) for q in np.linspace(0, 6.283, 15)], [.017] * 15, 6, M_('ko_red')), torso_segs(sk)[:2], .1))
    for sd, sg in (('l', 1), ('r', -1)):
        q = chn(sk, 'fn_' + sd)['pts']; E, W = J('foarm_' + sd), J('wrist_' + sd); rt = [lerp(E, W, u) for u in np.linspace(-.05, .85, 6)]; tp = [r + (q[2] - q[0]) * k + (W - E) * kk for r, k, kk in zip(rt, (.45, .85, 1., .85, .6, .3), (-.3, -.1, .05, .15, .2, .2))]; P.append(cw(sk, fin(rt, tp, FN, nv=4), 'fn_' + sd, 'foarm_' + sd, .06)); er = C0 + V(sg * .084, .005, -.02); P.append(on(sk, fin([er + V(0, .03 - .012 * i, 0) for i in range(5)], [er + V(sg * x_, y_, -.06) for x_, y_ in ((.06, .13), (.13, .11), (.155, .04), (.12, -.02), (.05, -.055))], FN, nv=3), 'head')); q = chn(sk, 'wk_' + sd)['pts']; P.append(cw(sk, tube([*q], [.006, .005, .004, .002], 4, pm('ko_wk', (1., .72, .30))), 'wk_' + sd, 'head', .02))
    HM = pm('ko_hair', OR, OS, OL, lambda c, b, o: mix(b, WH, ss(.62, .70, c.v) * (c.P[:, 1] < C0[1] + .02) * .9), stroke=((60, 5, 60), .14)); cf = lambda q_: (lambda q: smax(smax(ell(mirX(q), (0, .031, -.017), (.090, .100, .105)), -ell(mirX(q), (0, -.046, .112), (.079, .128, .099)), .01), -(q[:, 1] + .058 - .42 * (q[:, 2] + .09)), .006))(q_ - C0); L = lambda *p: [C0 + V(*q) for q in p]; H = [sculpt(cf, C0 + V(-.12, -.13, -.15), C0 + V(.12, .16, .12), .0085, 360, HM, .9)]
    H += [J_.lock(L(*p), w, HM, .4, 6, 2, (.35, 1., .8, .05), up_) for p, w, up_ in ((((.012, .126, .012), (-.055, .112, .092), (-.092, .03, .076), (-.100, -.060, .050)), .052, (-.4, .3, 1)), (((.010, .126, .012), (.050, .112, .096), (.080, .060, .092), (.100, -.020, .060)), .046, (.4, .3, 1)), (((.0, .126, .012), (.02, .118, .10), (.024, .085, .110), (.020, .070, .112)), .024, (0, .3, 1)))]; P.append(on(sk, join(H), 'head')); q = chn(sk, 'hr')['pts']; P.append(cw(sk, strand([q[0] - V(0, .01, -.04), q[0], q[1], q[2], q[3]], .125, .6, 3, 8, HM, taper=(.4, .7, 1., .85, .05), up=(0, 1, -.4)), 'hr', 'head', .04)); G = pm('ko_gold', (.98, .78, .36), (.66, .42, .20), (1., .95, .68), metal=.3, rough=.4); P.append(on(sk, lathe([(.030, -.02), (.044, -.012), (.044, .012), (.030, .02)], 10, G, 1.).tf(rot('x', -60)).tf(t=q[0]), 'head'))
    P.append(on(sk, fin(L((0, .10, .08), (0, .135, .04), (0, .145, .0), (0, .135, -.04), (0, .11, -.07)), L((0, .14, .10), (0, .25, .05), (0, .29, -.03), (0, .27, -.11), (0, .19, -.14)), FN, nv=3), 'head'))
    # 一串许愿铜钱(右手)
    cs = [];
    for k in range(6): cs.append(lathe([(.012, -.007), (.045, -.007), (.049, 0), (.045, .007), (.012, .007)], 10, G, 1.).tf(rot('z', 12 * (-1) ** k)).tf(t=V(0, -.06 - .036 * k, 0)))
    cs += [tube([(0, .05, 0), (0, -.30, 0)], [.006, .006], 4, M_('ko_red')), strand([(0, -.27, 0), (0, -.34, 0), (0, -.44, 0)], .05, .8, 3, 5, M_('ko_red'), taper=(.4, 1., 1.2))]; P.append(put(sk, join(cs), 'hand_r'))
    F = dict(fr=(-.10, .55, 0), fl=(.10, .55, 0)); B = dict(hp=(0, 0, 0), hr=(0, 10, 0), sp=(4, 6, -4), hd=(0, -10, 6), R=(-.34, -.18, .26), L=(.40, -.24, .16), B=(0, 1, .1), E=(.3, 0, 1), Rw=1., Lw=0., Rs=.6, Ls=.6, er=(-.8, -.5, -.3), el=(.8, -.5, -.3), **F)
    def sway(T, a=1.): return lambda t, o: (o.__setitem__('hp', o['hp'] + V(.03 * sin(t, T), .025 * sin(t, T / 2), 0) * a), o.__setitem__('hr', o['hr'] + V(4 * sin(t, T / 2), 8 * sin(t, T, .2), 5 * sin(t, T)) * a), o.__setitem__('sp', o['sp'] + V(0, -6 * sin(t, T, .15), -6 * sin(t, T, .05)) * a), o.__setitem__('L', o['L'] + V(0, .04 * sin(t, T / 2, .2), 0) * a))
    C = [Clip('idle', 2.6, [(0, {})], True, base=B, proc=sway(2.6), fps=20)]; S = 4.2; C.append(Clip('run', .8, [(0, {})], True, base=dict(B, hp=(0, -.14, .10), hr=(26, 0, 0), sp=(10, 0, 0), hd=(-6, 0, 0), L=(.46, -.14, -.12), R=(-.46, -.14, -.12)), proc=sway(.8, 2.0), speed=S, vel=lambda t: V(0, 0, S)))
    A0 = dict(hp=(0, -.10, 0), hr=(0, -50, 0), sp=(12, -30, 0), hd=(0, 40, 0)); C.append(Clip('attack1', .95, [K(0), K(.34, A0), K(.50, hp=(0, .06, 0), sp=(-8, 30, 0)), K(.95, B)], base=B, ev=dict(hit=[.50]), proc=lambda t, o: o.__setitem__('ry', np.array([-360. * ss(.32, .78, t)]))))
    # 跃水：反弓蓄力 -> 腾空鱼跃弧 -> 头下尾上砸落
    L0 = dict(hp=(0, -.34, -.10), hr=(-8, 0, 0), sp=(36, 0, 0), hd=(-30, 0, 0), R=(-.40, -.26, -.20), L=(.40, -.26, -.20)); L1 = dict(hp=(0, .20, .05), hr=(-24, 0, 0), sp=(-26, 0, 0), hd=(-26, 0, 0), R=(-.34, .46, .12), L=(.34, .46, .12)); L2 = dict(hp=(0, .25, 0), hr=(64, 0, 0), sp=(-18, 0, 0), hd=(20, 0, 0), R=(-.40, .40, .06), L=(.40, .40, .06)); L3 = dict(hp=(0, -.10, .10), hr=(112, 0, 0), sp=(10, 0, 0), hd=(70, 0, 0), R=(-.30, .50, .16), L=(.30, .50, .16)); C.append(Clip('leap', 1.35, [K(0), K(.30, L0), K(.45, L1), K(.72, L1, hr=(-6, 0, 0)), K(.98, L2), K(1.28, L3), K(1.35, L3)], base=B, ev=dict(hit=[.45]), lag=.6))
    HT = dict(hp=(0, -.03, -.10), hr=(-14, 12, 0), sp=(-14, 8, 8), hd=(-14, 0, 14), R=(-.46, .0, .10), L=(.46, .0, .10)); C.append(Clip('hit', .40, [K(0), K(.06, HT), K(.40, B)], base=B, lag=1.)); C.append(Clip('stun', .6, [(0, {})], True, base=dict(B, R=(-.44, .24, .10), L=(.44, .24, .10), hp=(0, -.30, 0)), proc=lambda t, o: (o.__setitem__('hr', o['hr'] + V(26 * sin(t, .3), 0, 14 * sin(t, .6))), o.__setitem__('sp', o['sp'] + V(-34 * sin(t, .3), 0, 0)), o.__setitem__('hd', o['hd'] + V(20 * sin(t, .3, .2), 0, 10 * sin(t, .6)))))
    ); D1 = dict(hp=(0, .10, -.20), hr=(-50, 0, 30), sp=(-20, 0, 0), hd=(-40, 0, 0), R=(-.46, .30, .06), L=(.46, .30, .06)); D2 = dict(hp=(0, -.82, -.20), hr=(-84, 0, 60), sp=(-10, 0, 10), hd=(-70, 0, 60), R=(-.44, .10, .06), L=(.40, .20, .16)); C.append(Clip('death', 1.4, [K(0), K(.08, HT), K(.35, D1), K(.62, D2), K(.76, D2, hp=(0, -.68, -.20), hr=(-84, 0, 40)), K(.88, D2), K(1.4, D2)], base=B, lag=.8, ev=dict(step=[.62]))); C.append(Clip('spawn', .8, [K(0, hp=(0, -1.3, 0), hr=(-20, 0, 0), R=(-.30, .46, .10), L=(.30, .46, .10)), K(.42, hp=(0, .22, 0), hr=(-14, 0, 0), sp=(-14, 0, 0), R=(-.36, .44, .10), L=(.36, .44, .10)), K(.8, B)], base=B, ev=dict(burst=[.05]))); out('koi_spirit', sk, hu, P, C, 1024, 1.5, .5, scale=.80)
ALL = dict(crab_general=crab_general, moth_spirit=moth_spirit, koi_spirit=koi_spirit)
if __name__ == '__main__':
    for k in (ARGV or ALL): ALL[k]()
