"""纸扎人：白纸圆脸、两团胭脂、丫髻绢花、红纸袄绿裤，竹骨支棱，手里一只风车。成群蹦跳，笑得一模一样。"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from yao_lib import *
def paper(name, col, shade=None, paint=None):
    """彩纸：折痕亮线 + 边缘淡墨，平涂"""
    def p(c, b, o):
        if paint: r = paint(c, b, o); b = b if r is None else r
        n = np.abs(fbm(c.P + V(.3, .7, .2), 4.2, 2, 31)); return mix(b, np.minimum(b * 1.10 + .05, 1), Sx(n - .010, .008) * .8)
    return pm(name, col, shade, None, p, rough=.9, fold=.30, edge=.7, f=6)
def paper_doll():
    sk, hu = humanoid(arm=(.17, .16), leg=(.49, .27, .06), neck=.90, shw=.140, hipw=.080, fingers=False, handscale=.8); J = sk.p; hc = V(0, 1.10, .01); P = []
    for sd, sg in (('l', 1), ('r', -1)): sk.chain('rb_' + sd, 'head', [hc + V(sg * .165, .135, -.02), hc + V(sg * .215, .03, -.03), hc + V(sg * .225, -.10, -.03)], stiff=(.25, .12), drag=.10, grav=.45, rad=.01, coll=False)
    sk.chain('ap', 'hips', [V(0, .56, .10), V(0, .43, .13), V(0, .31, .14)], stiff=(.3, .15), drag=.08, grav=.6, rad=.02)
    WH = (.99, .97, .90); WS = (.80, .76, .82); RD = (.93, .27, .20); RS = (.62, .13, .20); GN = (.24, .66, .54); GS = (.12, .40, .42); YL = (1., .82, .36); IK = (.17, .14, .20)
    def fp(c, b, o):
        q = c.P - hc; x, y, z = q.T; ax = np.abs(x); f = z > .02
        b = mix(b, (.97, .38, .34), Sx(np.hypot(ax - .092, y + .040) - .032, .003) * f); u = ax - .062; e = np.abs(y - .012 + 7.5 * u * u) - .0075 * np.clip(1.2 - np.abs(u) / .042, 0, 1); b = mix(b, IK, Sx(e, .002) * (np.abs(u) < .045) * f)          # 弯弯笑眼
        br = np.abs(y - .060 + 3. * (ax - .060) ** 2 - .10 * (ax - .06)) - .0045 * np.clip(1.2 - np.abs(ax - .062) / .032, 0, 1); b = mix(b, IK, Sx(br, .002) * f); mo = np.abs(y + .070 - 6. * x * x + .004) - .0085 * np.clip(1.15 - ax / .040, 0, 1); b = mix(b, (.86, .14, .14), Sx(mo, .002) * f * (ax < .045)); b = mix(b, (.93, .25, .20), Sx(np.abs(x) + np.abs(y - .096) * .7 - .012, .002) * f)
        return b
    paper('pd_face', WH, WS, fp); hs = lambda P_: (lambda Q: smin(smax(ell(Q, (0, 0, 0), (.178, .168, .115)), np.abs(Q[:, 2]) - .082, .025), box(Q, (.176, -.01, -.005), (.014, .030, .012), .008), .01))(mirX(P_ - hc)); P.append(on(sk, sculpt(hs, hc + V(-.22, -.20, -.14), hc + V(.22, .20, .14), .010, 520, M_('pd_face'), 2., imp=lambda p: ss(.02, .07, (p - hc)[:, 2])), 'head')); P.append(on(sk, tube([hc + V(0, -.12, -.01), V(0, .86, -.01)], [.030, .032], 6, M_('pd_face')), 'neck'))
    # 发片、丫髻、绢花、飘带
    paper('pd_hair', IK, (.09, .07, .13)); hr = lambda P_: (lambda Q: smax(smax(ell(Q, (0, .012, -.012), (.192, .180, .126)), np.abs(Q[:, 2] + .01) - .094, .02), -smax(ell(Q, (0, -.040, .12), (.150, .128, .16)), -(Q[:, 2] - .0), .01), .006))(mirX(P_ - hc)); P.append(on(sk, sculpt(lambda q: smax(hr(q), hc[1] - .05 - .35 * np.clip(-(q[:, 2]), -1, .2) - q[:, 1], .006), hc + V(-.23, -.16, -.16), hc + V(.23, .22, .14), .011, 420, M_('pd_hair'), 1.), 'head'))
    paper('pd_red', RD, RS); paper('pd_yel', YL, (.82, .50, .24)); paper('pd_pink', (1., .62, .62), (.80, .34, .42))
    for sg, sd in ((1, 'l'), (-1, 'r')):
        c0 = hc + V(sg * .130, .175, -.02); P.append(on(sk, lathe([(0, -.052), (.046, -.032), (.060, .006), (.040, .044), (0, .056)], 8, M_('pd_hair'), 1., 50).tf(rot('z', -sg * 28)).tf(t=c0), 'head')); P.append(on(sk, lathe([(.040, -.012), (.047, 0), (.040, .012)], 8, M_('pd_red'), 1.).tf(rot('z', -sg * 28)).tf(t=c0 + V(-sg * .018, -.034, 0)), 'head')); q = chn(sk, 'rb_' + sd)['pts']; P.append(cw(sk, ribbon([*q], .034, 5, M_('pd_red'), up=(0, 0, 1), th=.003, taper=(.6, 1., 1.3)), 'rb_' + sd, 'head', .05))
    fl = [strand([hc + V(0, .178, .055), hc + V(np.sin(a) * .042, .180 + np.cos(a) * .042, .080), hc + V(np.sin(a) * .066, .180 + np.cos(a) * .066, .070)], .050, .25, 1, 4, M_('pd_pink'), taper=(.4, 1., .6), up=(0, 0, 1)) for a in R2(np.arange(5) * 72.)]; P.append(on(sk, join(fl + [lathe([(0, -.016), (.018, 0), (0, .014)], 6, M_('pd_yel')).tf(rot('x', 90)).tf(t=hc + V(0, .180, .084))]), 'head'))
    # 纸袄：上窄下阔的折纸筒，硬棱
    def jp(c, b, o): x, y, z = c.P.T; b = mix(b, YL, Sx(np.abs(y - .500) - .016, .003)); b = mix(b, YL, Sx(np.abs(x - .030 - .16 * np.clip(y - .70, 0, 1)) - .009, .002) * (z > 0) * (y > .52)); d = np.hypot(np.abs(x) - .085, y - .635); b = mix(b, YL, (Sx(np.abs(d - .026) - .0045, .002) + Sx(np.maximum(np.abs(np.abs(x) - .085), np.abs(y - .635)) - .009, .002)) * (z > 0)); return mix(b, (.98, .93, .80), Sx(.832 - y, .004))
    paper('pd_coat', RD, RS, jp); L = [(.158, .470), (.150, .56), (.128, .72), (.120, .80), (.060, .862), (0, .868)]; co = lathe(L, 8, M_('pd_coat'), 1.2, 30).tf(rot('y', 22.5)); co.P = co.P * V(1.14, 1, .80); P.append(rigid(sk, co, torso_segs(sk)[:3], .08))
    q = chn(sk, 'ap')['pts']; paper('pd_ap', GN, GS, lambda c, b, o: mix(b, YL, Sx(np.abs(np.abs(c.u - .5) - .40) - .035, .01) + Sx(np.abs(c.v - .90) - .04, .02) > .5)); P.append(cw(sk, ribbon([*q], .125, 5, M_('pd_ap'), up=(0, 0, 1), th=.004, taper=(1., 1.05, 1.15)), 'ap', 'hips', .05))
    paper('pd_leg', GN, GS); pm('pd_bam', (.86, .74, .42), (.56, .42, .28), None, lambda c, b, o: mix(b, (.55, .40, .26), Sx(np.abs((c.v * 5) % 1 - .5) - .04, .03)))
    for sg, sd in ((1, 'l'), (-1, 'r')):
        U, E, W, H = (J(k + sd) for k in ('uparm_', 'foarm_', 'wrist_', 'hand_')); T, K_, A, B_ = (J(k + sd) for k in ('thigh_', 'shin_', 'foot_', 'toe_'))
        sl = tube([U + V(-sg * .02, .01, 0), E, lerp(E, W, .92)], [.052, .062, .084], 6, M_('pd_coat'), 1.2); P.append(rigid(sk, sl, arm_segs(sk, sd), .03)); P.append(on(sk, lathe([(.074, -.010), (.088, 0), (.084, .012)], 6, M_('pd_yel')).tf(swing(V(0, 1, 0), unit(W - E))).tf(t=lerp(E, W, .92)), 'foarm_' + sd))
        P.append(on(sk, ell_m(H, (.034, .038, .022), 'pd_face'), 'hand_' + sd)); P.append(on(sk, tube([lerp(E, W, .6), W + (H - W) * .4], [.011, .011], 5, M_('pd_bam')), 'foarm_' + sd))
        P.append(rigid(sk, tube([T + V(0, .02, 0), K_, lerp(K_, A, .72)], [.058, .056, .066], 6, M_('pd_leg'), 1.), leg_segs(sk, sd), .03)); P.append(on(sk, tube([lerp(K_, A, .6), A], [.012, .012], 5, M_('pd_bam')), 'shin_' + sd)); P.append(on(sk, strand([V(A[0], .040, A[2] - .045), V(A[0], .046, A[2] + .02), V(B_[0], .030, B_[2] + .04)], .078, .75, 2, 6, M_('pd_hair'), taper=(.7, 1., .5)), 'foot_' + sd))
    P.append(on(sk, tube([V(-.11, .872, -.045), V(.13, .876, -.050)], [.010, .010], 5, M_('pd_bam')), 'chest'))      # 肩后露出的竹骨
    # 风车
    wh = []; c0 = V(0, .40, .035)
    for i, a in enumerate(R2(np.arange(4) * 90. + 20)): d = V(np.sin(a), np.cos(a), 0); s = V(np.cos(a), -np.sin(a), 0); wh.append(strand([c0, c0 + d * .075 + s * .030, c0 + d * .135 + s * .004 + V(0, 0, .012)], .085, .22, 2, 4, M_(('pd_red', 'pd_yel', 'pd_pink', 'pd_leg')[i]), taper=(.25, 1., .15), up=(0, 0, 1)))
    m = join([tube([V(0, -.10, 0), V(0, .41, 0)], [.010, .008], 5, M_('pd_bam')), lathe([(0, -.012), (.016, 0), (0, .012)], 6, M_('pd_yel')).tf(rot('x', 90)).tf(t=c0 + V(0, 0, .022)), *wh]); i = sk.i('hand_r'); m.tf(sk.R[i], sk.pos[i]); P.append(on(sk, m, 'hand_r'))
    # ---- 动作：僵直蹦跳、歪头、折腰扑打；倒下时像被戳破的灯笼一样瘪下去 ----
    B = dict(hp=(0, -.015, 0), sp=(0, 0, 0), R=(-.17, -.08, .20), B=(-.12, .92, .32), E=(0, .3, 1), L=(.24, -.13, .10), Lw=0., gl=0., Rs=.9, Ls=.9, fr=(-.085, 0, .0), rr=(0, -12, 0), fl=(.085, 0, .02), rl=(0, 12, 0), er=(-.9, -.4, -.2), el=(.9, -.3, -.4)); st = lambda t, T, n=6: np.floor(t / T * n) / n
    def idle(t, o): a = sin(t, 2.4); k = ss(.0, .12, (t % 1.2)) if 0 else 0; o['hd'] += V(0, 14 * np.tanh(3 * sin(t, 2.4)), 13 * np.tanh(4 * sin(t, 2.4, .25))); o['hp'] += V(.008 * a, .010 * np.abs(sin(t, 1.2)), 0); o['hr'] += V(0, 0, 3 * a); o['L'] += V(0, .03 * np.abs(sin(t, 1.2)), 0)
    C = [Clip('idle', 2.4, [(0, {})], True, base=B, proc=idle)]; S = 3.0
    def run(t, o):       # 两脚并跳
        f = (t % .44) / .44; h = np.sin(np.pi * np.clip((f - .18) / .72, 0, 1)); cr = np.exp(-((f - .06) / .10) ** 2) + np.exp(-((f - 1.06) / .10) ** 2); o['hp'] += V(0, .13 * h - .075 * cr, 0); z = lambda u: .10 - .20 * np.clip(u / .20, 0, 1) if u < .20 else -.10 + .20 * ss(.20, .92, u)
        for k, s_, u in (('fr', -.09, 0.), ('fl', .09, .03)): o[k] = V(s_, .13 * np.sin(np.pi * np.clip((f - .20 + u) / .72, 0, 1)), z(f))
        o['rr'] = V(28 * h, -8, 0); o['rl'] = V(28 * h, 8, 0); o['sp'] += V(10 * cr - 6 * h, 0, 0); o['hd'] += V(-8 * h, 0, 9 * np.sin(2 * np.pi * f)); o['R'] += V(-.03 * h, .10 * h, .02); o['L'] += V(.04 * h, .16 * h, 0)
    C.append(Clip('run', .44, [(0, {})], True, base=dict(B, hr=(8, 0, 0)), proc=run, speed=S, vel=lambda t: V(0, 0, S), ev=dict(step=[.04])))
    A0 = dict(hp=(0, -.05, -.06), hr=(-10, -24, 0), sp=(-14, -14, 0), hd=(6, 24, 14), R=(-.16, .26, -.06), B=(-.2, .5, -.85), L=(.20, .06, .18)); A1 = dict(hp=(0, -.08, .15), hr=(26, 16, 0), sp=(34, 14, 0), hd=(-16, -14, -10), R=(.02, -.10, .30), B=(.1, -.25, .96), L=(.28, .02, -.12), fr=(-.09, 0, .22), fl=(.10, 0, -.10), rl=(20, 12, 0))
    C.append(Clip('attack1', .7, [K(0), K(.18, A0), K(.27, A0, hd=(6, 26, 20)), K(.34, A1), K(.45, A1), K(.7, B)], base=B, ev=dict(hit=[.34]), lag=1.1))
    A2 = dict(hp=(0, -.05, -.03), hr=(0, 34, 0), sp=(-8, 22, 0), hd=(0, -40, -14), R=(.02, .04, .22), B=(.5, .8, .2), L=(.24, .16, -.08)); A3 = dict(hp=(0, -.07, .12), hr=(14, -34, 0), sp=(18, -26, 0), hd=(0, 40, 12), R=(-.26, .02, .12), B=(-.9, .3, .1), L=(.04, .02, .30), fl=(.09, 0, .20), fr=(-.10, 0, -.08), rr=(20, -12, 0))
    C.append(Clip('attack2', .62, [K(0), K(.15, A2), K(.22, A2), K(.29, A3), K(.40, A3), K(.62, B)], base=B, ev=dict(hit=[.29]), lag=1.1))
    SP = dict(hp=(0, .02, 0), sp=(-10, 0, 0), hd=(-14, 0, 0), R=(-.20, .30, .04), B=(0, .95, .1), L=(.20, .30, .04)); C.append(Clip('special', 1.0, [K(0), K(.2, hp=(0, -.10, 0), sp=(16, 0, 0)), K(.42, SP), K(.56, SP, hr=(0, 20, 0)), K(.70, SP, hr=(0, -20, 0)), K(1., B)], base=B, ev=dict(hit=[.44])))
    HT = dict(hp=(0, -.02, -.08), hr=(-18, 16, 0), sp=(-26, 12, 0), hd=(20, 10, 18), R=(-.24, .10, .10), B=(-.6, .7, .3), L=(.26, .12, .10)); C.append(Clip('hit', .34, [K(0), K(.05, HT), K(.16, HT, sp=(-10, 6, 0)), K(.34, B)], base=B, lag=.7))
    D1 = dict(hp=(0, -.30, -.06), hr=(-20, 10, 0), sp=(50, 0, 8), hd=(40, 0, 20), R=(-.24, -.20, .16), B=(-.6, .2, .7), L=(.26, -.20, .14), fr=(-.16, 0, .16), fl=(.17, 0, .14)); D2 = dict(D1, hp=(0, -.44, -.12), hr=(-84, 12, 0), sp=(0, 0, 0), hd=(-70, 24, 0), R=(-.26, .05, .10), B=(-.9, 0, .3), L=(.27, .05, .08), fr=(-.14, .05, .30), rr=(-60, -30, 0), fl=(.15, .05, .26), rl=(-60, 30, 0)); C.append(Clip('death', .95, [K(0), K(.08, HT), K(.32, D1), K(.52, D2), K(.95, D2)], base=B, ev=dict(step=[.5])))
    F = dict(hp=(0, -.42, .02), hr=(60, 0, 0), sp=(60, 0, 0), hd=(50, 0, 0), R=(-.12, -.20, .20), L=(.12, -.20, .20)); C.append(Clip('spawn', 1.1, [K(0, F), K(.25, F), K(.45, hp=(0, -.16, 0), hr=(20, 0, 0), sp=(30, 0, 0), hd=(40, 0, 0)), K(.62, hp=(0, .10, 0), sp=(-14, 0, 0), hd=(-10, 0, 0), R=(-.24, .16, .06), L=(.24, .16, .06), fr=(-.09, .10, 0), fl=(.09, .10, 0)), K(.80, hp=(0, -.06, 0)), K(1.1, B)], base=B, ev=dict(burst=[.05])))
    out('paper_doll', sk, hu, P, C, 512, 1.42, .32)
def ell_m(c, r, mat): return lathe([(0, -1), (.75, -.62), (1, 0), (.75, .62), (0, 1)], 7, M_(mat), 1.).tf(sc=r).tf(t=c)
ALL = dict(paper_doll=paper_doll)
if __name__ == '__main__':
    for k in (ARGV or ALL): ALL[k]()
