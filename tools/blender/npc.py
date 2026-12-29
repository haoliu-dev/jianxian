"""栖霞镇众人：一副骨架一套基座，换脸、发、衣、道具。待机/说话/行走/受击/倒地。 run.sh npc.py [id...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from yao_lib import *
import jian as J_
C0 = J_.C0; T3 = lambda c, k=(.60, .60, .74): tuple(np.array(c) * np.array(k))
WHITE = (.95, .94, .90); BLK = (.17, .15, .19); GRY = (.70, .70, .74)
S = dict(
  wumu=dict(robe=(.36, .46, .62), inner=WHITE, sash=(.76, .60, .34), hair=GRY, style='top', beard=1, blind=1, prop='fan', slv=.20, skin=(.92, .77, .66)),
  ouyecan=dict(big=1.24, work=(.52, .36, .28), pants=(.34, .32, .40), sash=(.80, .30, .16), hair=(.62, .58, .58), style='bald', beard=2, prop='hammer', apron=(.60, .38, .24), bare=1, skin=(.86, .58, .43)),
  baizhi=dict(fem=1, robe=(.90, .95, .88), inner=(.99, .98, .94), sash=(.44, .66, .50), hem_=(.52, .76, .62), hair=BLK, style='bun', prop='herb', slv=.16, skin=(.96, .82, .73), pin=(.50, .78, .58)),
  qianbanxian=dict(belly=.09, robe=(.56, .32, .60), inner=(.98, .90, .66), sash=GOLD, hem_=(.92, .72, .34), hair=BLK, style='cap', beard=3, prop='abacus', slv=.17, skin=(.95, .76, .62), flag=1),
  weidu=dict(beard=1, work=(.32, .50, .56), pants=(.42, .42, .48), sash=(.78, .68, .48), hair=(.46, .45, .50), style='tail', prop='pole', hat='straw', cape=(.80, .66, .38), skin=(.88, .68, .55)),
  hanshiqi=dict(fem=1, work=(.70, .18, .16), pants=(.20, .21, .30), sash=(.16, .16, .22), hair=BLK, style='tail', prop='sabre', hat='yamen', skin=(.95, .79, .69), long=1, trim=GOLD),
  xiaoman=dict(fem=1, kid=1, robe=(.98, .94, .82), inner=(.92, .30, .22), sash=(.90, .24, .18), hem_=(.92, .34, .24), hair=BLK, style='twin', prop=None, slv=.08, skin=(.99, .93, .84), paper=1),
  villager=dict(beard=4, work=(.84, .70, .44), pants=(.36, .42, .52), sash=(.76, .32, .22), hair=BLK, style='top', prop=None, belly=.05, skin=(.88, .66, .52)),
  villager_old=dict(fem=1, robe=(.54, .55, .76), inner=(.98, .92, .82), sash=(.86, .62, .36), hair=(.84, .84, .87), style='bun', prop='cane', slv=.08, skin=(.88, .71, .60), old=1),
  aheng=dict(fem=1, robe=(.94, .66, .56), inner=(.99, .95, .88), sash=(.62, .30, .34), hem_=(.80, .42, .42), hair=BLK, style='bun', prop='lantern', slv=.13, skin=(.96, .81, .72), pin=CIN))
def npc(name):
    s = S[name]; g = s.get; fem, kid, old = g('fem'), g('kid'), g('old'); B = g('big', 1.); bl = g('belly', 0.); n_ = 'n_' + name + '_'; robe = 'robe' in s
    sk, hu = humanoid(shw=(.142 if fem else .166) * (1.18 if B > 1 else 1), hipw=.082 * (1.1 if B > 1 else 1), arm=(.265, .25), leg=(.945, .515, .088), neck=1.482, fingers=False, handscale=(.92 if fem else 1.05) * min(B, 1.15)); J = sk.p; N = 6
    if robe:
        for i, a in enumerate(R2(np.arange(N) * 360. / N)): sk.chain(f'sk{i}', 'hips', [V(np.sin(a) * lerp(.13, .25, t), lerp(1.02, .11, t), np.cos(a) * lerp(.11, .23, t)) for t in (0, .5, 1.)], stiff=(.24, .12), drag=.05, rad=.02, grav=.75, group=('sk', 'loop'))
        for sd, sg in (('l', 1), ('r', -1)): p = lerp(J('foarm_' + sd), J('wrist_' + sd), .55); sk.chain('sv_' + sd, 'foarm_' + sd, [p, p + V(0, -.12, -.02), p + V(sg * .01, -.12 - g('slv', .1), -.03)], stiff=(.2, .1), drag=.06, rad=.02, grav=.7)
    sk.chain('sash', 'hips', [V(.08, 1.0, .105 + bl), V(.10, .82, .15 + bl * .7), V(.10, .62, .17 + bl * .3)], stiff=(.24, .12), drag=.07, grav=.75, rad=.02); sk.chain('hr', 'head', [C0 + V(0, .03, -.10), C0 + V(0, -.13, -.16), C0 + V(0, -.33, -.18)], stiff=(.26, .12), drag=.08, grav=.6, rad=.02)
    for sd in 'lr': sk.caps += [('thigh_' + sd, J('shin_' + sd), .08, .06)]
    if g('prop') == 'lantern': sk.chain('lan', 'hand_r', [J('hand_r') + V(0, .0, .04), J('hand_r') + V(0, -.16, .05), J('hand_r') + V(0, -.34, .05)], stiff=(.05, .02), drag=.06, grav=1., rad=.02, coll=False)
    # 脸
    TN = g('skin'); SH = T3(TN, (.80, .66, .66)); J_.facemat(n_ + 'f0', TN, SH, iris=((.10, .06, .05), (.40, .24, .13), (.76, .50, .26)), lip=(.78, .36, .32), browc=g('hair') if g('style') != 'bald' else (.5, .46, .46), mark=False, es=1.22 if kid else .98 if fem else .86, ey=-.018 if kid else -.012, male=0. if fem else .9); f0 = MT.MATS[n_ + 'f0']
    def face(c):
        o = f0(c); b = o['col']; x, y, z = (c.P - C0).T; ax = np.abs(x)
        if kid: b = mix(b, (.96, .36, .28), Sx(np.hypot(ax - .040, y + .044) - .0125, .002) * (z > .03) * .85)
        if g('rouge'):      # 给纸人描脸的手，也给自己描了一张：红腮、细长眉、朱唇、单眼皮
            b = mix(b, (.94, .26, .20), Sx(np.hypot(ax - .048, y + .046) - .0155, .004) * (z > .02) * .85); b = mix(b, (.86, .14, .14), Sx(np.hypot(ax / 1.7, y + .070) - .0068, .0015) * (z > .03)); b = mix(b, (.88, .16, .14), Sx(np.hypot(x, (y - .040) * .7) - .0075, .0015) * (z > .03))
        if old or B > 1 or name == 'wumu': b = mix(b, SH, (Sx(np.abs(y + .036 + .5 * (ax - .034)) - .0009, .0012) * (ax > .020) * (ax < .052) + Sx(np.abs(y - .050 - .003 * np.cos(ax * 120)) - .0008, .001) * (ax < .034)) * (z > .03) * .8)
        if g('blind'): w = np.abs(y + .010 + .05 * np.clip(-z, 0, 1)) - .0175; b = mix(b, (.96, .94, .88), Sx(w, .0012)); b = mix(b, (.70, .70, .78), Sx(w, .0012) * ss(.4, .9, np.sin(y * 500 + x * 60)) * .5)
        if name == 'ouyecan': b = mix(b, (.28, .20, .20), ss(.02, .10, fbm(c.P, 30, 2, 5)) * .28)
        o['col'] = b; return o
    MT.reg(n_ + 'face', face); hsd = (lambda q: J_.headsdf(q - C0)) if fem else (lambda q: smin(J_.headsdf(q - C0), cap(mirX(q - C0), (.036, -.062, .016), (.010, -.092, .054), .023 + .05 * bl, .013), .02)); m = sculpt(lambda q: smax(hsd(q), (C0[1] - .185) - q[:, 1], .003), C0 + V(-.12, -.20, -.13), C0 + V(.12, .14, .14), .0065, 900, M_(n_ + 'face'), 1.9, imp=lambda p: ss(.02, .06, (p - C0)[:, 2])); J_.cust(m, C0 + V(0, 0, -.01), k=.6); m.W = skin(sk, m.P, [('head', C0 + V(0, -.02, 0), C0 + V(0, .05, 0), .085), ('neck', J('neck'), J('neck') + V(0, .045, 0), .045)], .05); P = [m]
    # 发
    hc = g('hair'); HM = pm(n_ + 'hair', hc, T3(hc, (.6, .6, .75)), tuple(np.minimum(np.array(hc) * 1.3 + .12, 1)), stroke=((60, 5, 60), .14), fold=.4); L = lambda *p: [C0 + V(*q) for q in p]; H = []
    if g('style') != 'bald':
        cf = lambda q_: (lambda q: smax(smax(ell(mirX(q), (0, .031, -.017), (.089, .099, .104)), -ell(mirX(q), (0, -.046, .112), (.079, .130, .099)), .01), -(q[:, 1] + .058 - .42 * (q[:, 2] + .09)), .006))(q_ - C0); H.append(sculpt(cf, C0 + V(-.12, -.13, -.15), C0 + V(.12, .16, .12), .0085, 380, HM, .9)); lk = lambda p, w, up: H.append(J_.lock(L(*p), w, HM, .4, 5, 2, (.35, 1., .8, .05), up))
        if fem and not old: lk(((.010, .124, .012), (-.040, .104, .092), (-.074, .020, .084), (-.082, -.040, .066)), .046, (-.4, .3, 1)); lk(((.012, .124, .012), (.046, .104, .088), (.078, .020, .080), (.084, -.050, .062)), .046, (.4, .3, 1)); lk(((.010, .124, .016), (.004, .106, .102), (-.010, .046, .110)), .030 if not kid else .055, (0, .2, 1))
        if g('style') in ('top', 'bun'): z_, y_ = (-.040, .118) if g('style') == 'top' else (-.095, .085); r_ = .036 if g('style') == 'top' else .050; H.append(lathe([(0, -r_), (r_ * .8, -r_ * .5), (r_, 0), (r_ * .8, r_ * .7), (0, r_)], 9, HM, 1.).tf(t=C0 + V(0, y_ + r_ * .5, z_)))
        if kid: [lk(((x * .5, .126, .010), (x, .112, .084), (x * 1.12, .040, .112 - abs(x) * .30)), .034, (0, .25, 1)) for x in (-.062, -.034, -.006, .022, .050)]
        if g('style') == 'twin': H += [lathe([(0, -.036), (.032, -.018), (.040, .004), (.030, .028), (0, .038)], 9, HM, 1.).tf(t=C0 + V(sg * .078, .112, -.030)) for sg in (1, -1)]
        if g('style') == 'tail': q = chn(sk, 'hr')['pts']; P.append(cw(sk, strand([C0 + V(0, .08, -.10), q[0] + V(0, .02, -.05), q[1], q[2]], .085, .6, 3, 6, HM, taper=(.4, 1., .9, .05), up=(0, .1, -1)), 'hr', 'head', .12))
    b_ = g('beard', 0)
    if b_ == 1: H.append(strand(L((0, -.080, .078), (0, -.125, .092), (0, -.200, .086)), .036, .5, 3, 5, HM, taper=(.7, 1., .5, .04)))
    if b_ == 2: H += [strand(L((np.sin(a) * .066, -.062 - .014 * np.cos(a), np.cos(a) * .066 + .008), (np.sin(a) * .090, -.110, np.cos(a) * .088 + .008), (np.sin(a) * .060, -.150 - .06 * np.cos(a), np.cos(a) * .080 + .01)), .052, .55, 3, 4, HM, taper=(.8, 1., .8, .05), up=(np.sin(a), 0, np.cos(a))) for a in R2(np.array([0, 32, -32, 66, -66]))]
    if b_: H += [strand(L((sg * .003, -.053, .0975), (sg * .022, -.054 + .004 * (b_ == 3), .093), (sg * (.046 if b_ != 3 else .058), -.070 + .040 * (b_ == 3), .080)), .016 if b_ != 3 else .010, .6, 2, 4, HM, taper=(.6, 1., .1)) for sg in (1, -1)]
    if H: P.append(on(sk, join(H), 'head'))
    # 身
    rc = g('robe') or g('work'); pt = g('pants', (.8, .8, .8)); slim = 1. if fem else 1.14; w0 = B * slim
    tor = lambda Q: smin(smin(smin(ell(Q, (0, 1.275, -.010), (.128 * w0, .165, .092 * w0)), ell(Q, (0, 1.10, bl * .5), (.100 * w0 + bl, .14, .080 * w0 + bl)), .05), ell(Q, (0, .985, -.004), (.135 * w0, .105, .108 * w0)), .06), path(Q, [(0, 1.44, -.022), (.07, 1.418, -.018), J('uparm_l')], [.045, .042, .040 * w0], .03), .035)
    if fem and not kid: t0 = tor; tor = lambda Q: smin(t0(Q), ell(Q, (.049, 1.285, .050), (.054, .052, .044)), .03)
    ar, lg = limbs(sk, (.040 * w0, .035 * w0, .036 * w0, .026 * w0), (.088 * B, .078 * B, .054 * B, .040), (.040, .038, .026), .042 * min(w0, 1.2), toe=.02); bare = g('bare'); tr = g('trim') or g('hem_') or T3(rc)
    def bp(c, b, o):
        P_ = c.P; x, y, z = P_.T; Q = mirX(P_); E, W = J('foarm_l'), J('wrist_l'); t = ((Q - E) @ (W - E)) / ((W - E) @ (W - E)); arm_ = Q[:, 0] > .20; hand = arm_ * (t > .97); b = mix(b, TN, np.clip(hand + (arm_ * (t > -.75 if bare else t > 9)), 0, 1) * (y > .3)); col = ss(.012, .004, np.abs(x) - .022 - .16 * np.clip(y - 1.30, 0, 1)) * (z > 0) * (y > 1.30); b = mix(b, g('inner', WHITE), col * (1 - arm_)); lo = y < .985
        if not robe: b = np.where((lo * (1 - arm_) > 0)[:, None], mix(np.broadcast_to(np.array(pt, float), b.shape), T3(pt), ss(.03, .16, fbm(P_, (12, 4, 12), 2, 3)) * .5), b); b = mix(b, WHITE, (y < .33) * (y > .11) * .9); cu = arm_ * (t > .55) * (t < .98) * (0 if bare else 1); b = mix(b, g('sash'), cu); b = mix(b, tr, cu * ss(.05, .02, np.abs(t - .58)))
        return mix(b, (.20, .17, .20), (y < .105) * (1 - arm_))
    pm(n_ + 'body', rc, None, None, bp, fold=.7, f=(12, 4, 12)); f = lambda q: (lambda Q: smin(smin(tor(Q), ar(Q), .025), lg(Q), .03))(mirX(q)); P.append(pw(sk, sculpt(f, (-.80, 0, -.26), (.80, 1.50, .34), .0125, 1500, M_(n_ + 'body'), .9), blend=.075)); tq = lambda q: tor(mirX(q)); ts = torso_segs(sk)[:4]
    pm(n_ + 'trim', tr); pm(n_ + 'sash', g('sash')); SM = M_(n_ + 'sash'); hm = g('hem_')
    def rp(c, b, o):
        v = c.x.get('hv', np.zeros(c.n)); u = np.arctan2(c.P[:, 0], c.P[:, 2]); b = b * (1 - .12 * ss(.3, .9, np.sin(u * 12)) * ss(.1, .4, v))[:, None]
        if hm: b = mix(b, hm, ss(.45, 1., v) * .85)
        if g('paper'): b = mix(b, (.86, .72, .52), (np.abs((c.P[:, 1] / .16) % 1 - .5) > .485) * .6)
        return mix(b, tr if hm else T3(rc), band(np.where(v > 0, (1 - v) * .9, 9.), 0, .022, .002))
    pm(n_ + 'robe', rc, None, None, rp, fold=.6, f=(12, 3, 12)); RM = M_(n_ + 'robe')
    if robe:
        ids = [chn(sk, f'sk{i}')['ids'] for i in range(N)]; a = R2(np.linspace(0, 360, 24, endpoint=False)); Q = skirt(a, (.146 * w0 + bl, .120 * w0 + bl), (.27 + bl * .5, .25 + bl * .5), 1.04, .10, 7, (8, .014), 1.15, 2)
        for i, m in enumerate(shell(Q, .008, RM, M_(n_ + 'trim'), closed=True, densin=.4, flip=True)): v = np.clip((1.04 - m.P[:, 1]) / .94, 0, 1); m.x['hv'] = v * (i < 1) + 1e-5; m.W = cols(sk, m.P, ids, 'hips', v, .12, np.clip((np.arctan2(m.P[:, 0], m.P[:, 2]) % (2 * np.pi)) / (2 * np.pi) * N, 0, N - 1e-4), True); P.append(m)
        Q, D = bellsleeve(J('uparm_l'), J('foarm_l'), J('wrist_l'), .050 * w0, .062 * w0, g('slv'), .30, .86, 7, 11, 1); ms = shell(Q, .006, RM, M_(n_ + 'trim'), closed=True, densin=.5)
        for i, m in enumerate(ms): m.x['hv'] = np.clip(m.v, 0, 1) * (i < 1) + 1e-5
        m = join(ms)
        for mm, sd in ((m, 'l'), (m.mirror(), 'r')): ch = chn(sk, 'sv_' + sd); p0 = ch['pts'][0]; W1 = skin(sk, mm.P, arm_segs(sk, sd), .06); v = np.clip((p0[1] - .02 - mm.P[:, 1]) / (.10 + g('slv')), 0, 1); k = ss(0, .3, v) * ss(.35, .7, mm.v); mm.W = W1 * (1 - k)[:, None] + cols(sk, mm.P, [ch['ids']], 'foarm_' + sd, v, .05, np.zeros(len(mm.P))) * k[:, None]; P.append(mm)
    else:       # 短褐下摆
        ln = .56 if g('long') else .78; a = R2(np.linspace(8, 352, 21)); Q = skirt(a, (.150 * w0 + bl, .124 * w0 + bl), (.205 * w0 + bl * .6, .185 * w0 + bl * .6), 1.03, ln, 4, (7, .008), 1.1, 1)
        for i, m in enumerate(shell(Q, .008, RM, M_(n_ + 'trim'), densin=.4, flip=True)): m.x['hv'] = np.clip((1.03 - m.P[:, 1]) / (1.03 - ln), 0, 1) * (i < 1) + 1e-5; m.W = skin(sk, m.P, [('hips', V(0, .98, 0), V(0, .85, 0), .15), ('thigh_l', J('thigh_l'), J('shin_l'), .09), ('thigh_r', J('thigh_r'), J('shin_r'), .09)], .12); P.append(m)
    if g('apron'):
        AP = pm(n_ + 'apr', g('apron'), None, None, lambda c, b, o: mix(b, (.90, .70, .42), Sx(np.abs(np.minimum(np.minimum(c.u, 1 - c.u) * .3, c.v * .8) - .018) - .004, .002))); pts = [onto(tq, np.array([p]), .018)[0] for p in (V(0, 1.38, .15), V(0, 1.20, .17), V(0, 1.03, .17))] + [V(0, .82, .20), V(0, .60, .205)]; m = ribbon(pts, .30, 9, AP, up=(0, 0, 1), th=.008, taper=(.62, 1., 1.05, 1.1, 1.05), cross=5, bow=-.035); P.append(rigid(sk, m, ts, .12))
    ss_ = strap(tq, [V(np.sin(a) * .18, 1.03, np.cos(a) * .16) for a in np.linspace(0, 6.283, 12, endpoint=False)], .070, .012, .012, 16, SM, closed=True, cross=4); P.append(rigid(sk, ss_, ts[:2], .1)); q = chn(sk, 'sash')['pts']; P.append(cw(sk, ribbon([q[0] + V(0, .02, .02), *q[1:]], .050, 5, SM, up=(.3, 0, 1), th=.006, taper=(.6, 1., 1.15), bow=.004), 'sash', 'hips', .06))
    if g('inner'):
        IM = pm(n_ + 'inn', g('inner'))
        for off, sg, mm in ((.004, -1, IM), (.010, 1, M_(n_ + 'trim'))): m = strap(tq, [V(0, 1.492, -.066), V(sg * .040, 1.486, -.042), V(sg * .054, 1.45, .012), V(sg * .036, 1.37, .078), V(-sg * .016, 1.22, .10 + bl), V(-sg * .070, 1.08, .09 + bl)], .036, .007, off, 11, mm, cross=3); P.append(rigid(sk, m, ts, .08))
    # 帽、披
    pm(n_ + 'gold', GOLD, metal=.6, rough=.35); GM = M_(n_ + 'gold'); pm(n_ + 'wood', (.56, .36, .22)); WM = M_(n_ + 'wood'); pm(n_ + 'dark', (.17, .17, .24)); DM = M_(n_ + 'dark'); ht = []
    if g('hat') == 'straw': SW = pm(n_ + 'straw', (.92, .76, .44), (.66, .46, .26), None, lambda c, b, o: b * (1 - .16 * (np.sin(np.hypot(c.P[:, 0], c.P[:, 2] + .01) * 330) > .2))[:, None]); ht = [lathe([(.250, -.020), (.262, -.012), (.150, .062), (.060, .128), (0, .146)], 16, SW, .9).tf(rot('x', -7)).tf(t=C0 + V(0, .070, -.02)), lathe([(0, .130), (.060, .112), (.150, .046), (.250, -.022)], 16, SW, .5).tf(rot('x', -7)).tf(t=C0 + V(0, .070, -.02))]
    if g('hat') == 'yamen': ht = [lathe([(.098, .030), (.104, .038), (.106, .062), (.100, .066), (.092, .130), (.080, .165), (0, .172)], 12, DM, 1.1).tf(sc=(1, 1, 1.12)).tf(t=C0 + V(0, .012, -.015)), lathe([(.107, .040), (.1095, .050), (.107, .060)], 12, SM if 0 else pm(n_ + 'rd', CIN), 1.).tf(sc=(1, 1, 1.12)).tf(t=C0 + V(0, .012, -.015)), lathe([(.018, -.003), (.018, .005), (0, .009)], 8, GM, 1.4).tf(rot('x', 80)).tf(t=C0 + V(0, .092, .098))] + [strand(L((sg * .10, .070, -.03), (sg * .17, .085, -.04), (sg * .23, .070, -.05)), .040, .2, 2, 4, DM, taper=(.4, 1., .8, .2), up=(0, 1, 0)) for sg in (1, -1)]
    if g('style') == 'cap': ht = [lathe([(.098, .030), (.104, .036), (.103, .056), (.092, .110), (.050, .142), (0, .148)], 12, M_(n_ + 'robe'), 1.1).tf(sc=(1, 1, 1.1)).tf(t=C0 + V(0, .010, -.018)), lathe([(.105, .036), (.1065, .046), (.1045, .055)], 12, GM, 1.).tf(sc=(1, 1, 1.1)).tf(t=C0 + V(0, .010, -.018)), lathe([(0, .144), (.014, .152), (.014, .164), (0, .172)], 7, pm(n_ + 'rd', CIN), 1.2).tf(t=C0 + V(0, .010, -.018))]
    if g('pin'): pn = pm(n_ + 'pin', g('pin')); ht = [tube(L((-.10, .125, -.10), (.10, .115, -.10)), [.0045, .0045], 5, GM), lathe([(0, -.014), (.015, 0), (0, .014)], 7, pn, 1.4).tf(t=C0 + V(.108, .115, -.10))] + [strand(L((.05, .115, -.055), (.075, .135, -.050), (.085, .110, -.040)), .022, .4, 2, 4, pn, taper=(.6, 1., .1))]
    if g('style') == 'twin': ht = [lathe([(.034, -.006), (.038, 0), (.034, .006)], 9, SM, 1.4).tf(t=C0 + V(sg * .078, .086, -.030)) for sg in (1, -1)] + [strand(L((sg * .100, .088, -.03), (sg * .130, .03, -.03), (sg * .125, -.05, -.02)), .020, .2, 2, 4, SM, taper=(.4, 1., 1., .8)) for sg in (1, -1)]
    if g('style') == 'bald': ht = [tube(L(*[(np.sin(a) * .088, .046 + .012 * np.cos(a), np.cos(a) * .103 - .014) for a in np.linspace(0, 6.283, 13)]), [.011] * 13, 5, SM)]
    if ht: P.append(on(sk, join(ht), 'head'))
    if g('cape'):
        CM = pm(n_ + 'cape', g('cape'), (.54, .40, .24), (1., .88, .58), stroke=((70, 6, 70), .28)); 
        for y0, r1, dr in ((1.485, .235, .24), (1.475, .275, .42)): a = R2(np.linspace(22, 338, 21)); Q = np.array([[V(np.sin(x) * lerp(.062, r1, t ** .7), y0 - dr * t ** 1.3 - .02 * (i % 2) * (t == 1), np.cos(x) * lerp(.058, r1 * .80, t ** .7) - .02) for i, x in enumerate(a)] for t in (0, .35, .7, 1.)]); m = join(shell(Q, .010, CM, CM, densin=.4, flip=True)); P.append(rigid(sk, m, ts[1:4] + arm_segs(sk, 'l')[:2] + arm_segs(sk, 'r')[:2], .12))
    if g('flag'): FL = pm(n_ + 'flag', (.98, .92, .74), None, None, lambda c, b, o: mix(b, CIN, np.maximum(Sx(np.abs(np.minimum(np.minimum(c.u, 1 - c.u) * .24, np.minimum(c.v, 1 - c.v) * .5) - .016) - .004, .002), Sx(np.abs(np.hypot((c.u - .5) * .24, (c.v - .45) * .5) - .060) - .010, .002) + Sx(np.hypot((c.u - .5) * .24, (c.v - .45) * .5) - .022, .002)))); m = join([tube([V(-.12, 1.0, -.17 - bl), V(-.16, 2.02, -.21 - bl)], [.012, .010], 6, WM), tube([V(-.30, 1.97, -.20 - bl), V(-.02, 1.99, -.20 - bl)], [.007, .007], 5, WM), ribbon([V(-.16, 1.965, -.20 - bl), V(-.16, 1.72, -.22 - bl), V(-.155, 1.46, -.25 - bl)], .24, 5, FL, up=(0, 0, -1), th=.004)]); P.append(on(sk, m, 'chest'))
    # 道具(手中，原点握柄，+Y 朝上)
    pr = g('prop'); i = sk.i('hand_r'); m = None
    if pr == 'fan': PF = pm(n_ + 'fan', (.98, .95, .86), None, None, lambda c, b, o: mix(b, (.80, .26, .18), Sx(np.hypot(c.P[:, 0] * 0 + (c.u - .5) * .3, (c.v - .6) * .22) - .030, .002))); an = R2(np.linspace(-62, 62, 11)); Q = np.array([[V(0, np.cos(a) * r, np.sin(a) * r) + V(.004 * (k % 2), 0, 0) for k, a in enumerate(an)] for r in (.03, .12, .26)]); m = join(shell(Q, .004, PF, PF, densin=1.) + [tube([V(0, -.05, 0), V(0, .10, 0)], [.010, .010], 5, WM)])
    if pr == 'hammer': IR = pm(n_ + 'iron', (.44, .46, .54), metal=.6, rough=.4); m = join([tube([V(0, -.14, 0), V(0, .36, 0)], [.016, .015], 6, WM), bevelbox(V(0, .40, 0), (.050, .050, .105), .014, None, IR, 1.), tube([V(0, .345, 0), V(0, .36, 0)], [.024, .024], 6, GM)])
    if pr == 'pole': BM = pm(n_ + 'bam', (.66, .74, .40), (.42, .52, .30)); m = join([tube([V(0, y, 0) for y in np.linspace(-1.0, 1.25, 8)], [.019] * 8, 6, BM, .7)] + [lathe([(.019, -.008), (.024, 0), (.019, .008)], 6, BM, .8).tf(t=V(0, y, 0)) for y in np.linspace(-.8, 1.1, 6)])
    if pr == 'cane': m = join([tube([V(0, -.88, 0), V(.01, -.3, 0), V(0, .10, 0), V(0, .20, .03), V(0, .22, .10)], [.014, .017, .018, .020, .016], 6, WM, .8)])
    if pr == 'lantern':
        LP = pm(n_ + 'lamp', (1., .80, .42), (.96, .56, .22), None, lambda c, b, o: o.__setitem__('emi', np.array([1.1, .55, .14])[None] * np.ones((c.n, 1)) * .9)); q = chn(sk, 'lan')['pts']; P.append(cw(sk, join([tube([q[0], q[1] + V(0, .02, 0)], [.004, .004], 4, WM), lathe([(0, .13), (.050, .115), (.052, .100), (.085, .055), (.090, 0), (.075, -.055), (.045, -.085), (0, -.09)], 10, LP, 1.).tf(t=lerp(q[1], q[2], .55)), lathe([(.030, .110), (.056, .118), (.050, .132), (0, .136)], 10, WM, 1.).tf(t=lerp(q[1], q[2], .55)), strand([q[2] + V(0, -.01, 0), q[2] + V(0, -.07, 0), q[2] + V(0, -.13, 0)], .030, .8, 2, 4, SM, taper=(.4, 1., .9, .5))]), 'lan', 'hand_r', .02))
    if pr == 'sabre': SH_ = join([tube([V(.20, 1.02, .10), V(.24, .84, -.12), V(.25, .66, -.38)], [.022, .021, .015], 6, DM), tube([V(.195, 1.04, .13), V(.185, 1.09, .22)], [.015, .015], 6, pm(n_ + 'rd', CIN)), lathe([(.014, -.006), (.040, 0), (.014, .006)], 8, GM, 1.).tf(rot('x', 62)).tf(t=V(.196, 1.035, .12))]); P.append(on(sk, SH_, 'hips'))
    if pr == 'abacus': m = join([bevelbox(V(0, .06, .06), (.012, .012, .15), .004, None, WM, 1.), bevelbox(V(0, .20, .06), (.012, .012, .15), .004, None, WM, 1.)] + [bevelbox(V(0, .13, .06 + z), (.012, .070, .008), .003, None, WM, 1.) for z in (-.145, .145)] + [lathe([(0, -.012), (.016, 0), (0, .012)], 6, GM, 1.).tf(t=V(0, y, .06 + z)) for z in (-.10, -.05, 0, .05, .10) for y in (.09, .115, .165)])
    if pr == 'herb': GRN = pm(n_ + 'leaf', (.46, .74, .40), (.26, .52, .34)); m = join([strand([V(0, -.03, 0), V(.02 * np.sin(k * 2), .08, .02 * np.cos(k * 2)), V(.07 * np.sin(k * 2), .19 + .02 * (k % 2), .07 * np.cos(k * 2))], .034, .3, 2, 4, GRN, taper=(.3, .6, 1., .1)) for k in range(6)] + [lathe([(.016, -.01), (.018, 0), (.016, .01)], 6, SM, 1.).tf(t=V(0, .02, 0))]); bk = lathe([(.0, -.10), (.075, -.10), (.095, -.02), (.110, .07), (.100, .07), (.085, -.01), (0, -.02)], 10, pm(n_ + 'bask', (.86, .68, .40), None, None, lambda c, b, o: b * (1 - .2 * (np.sin(np.arctan2(c.P[:, 0] + .2, c.P[:, 2]) * 14) * np.sin(c.P[:, 1] * 160) > .1))[:, None]), 1.).tf(t=V(.215, .92, .05)); P.append(on(sk, bk, 'hips')); P.append(on(sk, join([strand([V(.215 + .05 * np.sin(k * 1.6), .97, .05 + .05 * np.cos(k * 1.6)), V(.215 + .08 * np.sin(k * 1.6), 1.03, .05 + .08 * np.cos(k * 1.6)), V(.215 + .12 * np.sin(k * 1.6), 1.06, .05 + .12 * np.cos(k * 1.6))], .035, .3, 2, 3, GRN, taper=(.4, 1., .1)) for k in range(4)]), 'hips'))
    if m is not None: m.tf(sk.R[i], sk.pos[i]); P.append(on(sk, m, 'hand_r'))
    # ---- 动作 ----
    hold = {'pole': dict(R=(-.26, -.12, .20), B=(.02, 1., .04), E=(.1, 0, 1)), 'cane': dict(R=(-.20, -.42, .28), B=(.0, 1., .05), E=(0, 0, 1)), 'fan': dict(R=(-.10, -.22, .30), B=(.25, .90, .30), E=(-1, 0, .2)), 'hammer': dict(R=(-.34, -.42, .12), B=(-.05, -.55, .83), E=(-1, 0, 0)), 'abacus': dict(R=(-.12, -.24, .32), B=(.1, .95, .25), E=(-1, 0, .2)), 'herb': dict(R=(-.14, -.20, .30), B=(.1, .95, .2), E=(-1, 0, .2)), 'lantern': dict(R=(-.20, -.20, .34), B=(.9, .3, .3), E=(.2, 0, 1))}.get(pr, dict(R=(-.20, -.46, .06), B=(.1, .3, .95), E=(-1, 0, 0)))
    left = {'sabre': dict(L=(.17, -.36, .20), Lf=(-.2, -.4, .9)), 'hammer': dict(L=(.24, -.34, -.02), Lf=(-.6, -.3, .4), Lw=.5), 'cane': dict(L=(.06, -.40, .26)), 'fan': dict(L=(.10, -.34, .24))}.get(pr, dict(L=(.10, -.30, .26) if fem else (.22, -.46, .04)))
    BA = dict(hp=(.01, -.018, 0), hr=(0, -6, 0), sp=(3 + 20 * bool(old), 4, 0), hd=(2 - 12 * bool(old), 4, 2), Lw=0., gl=.5, sf=0., Rs=.8, Ls=.8, fr=(-.085, 0, 0), rr=(0, -16, 0), fl=(.09, 0, .04), rl=(0, 18, 0), er=(-.8, -.5, -.3), el=(.8, -.5, -.3)); BA.update(hold); BA.update(left)
    if old: BA['hp'] = (0, -.07, -.03)
    T = 4. if not kid else 2.4
    def idle(t, o): a = sin(t, T); o['sp'] += V(1.4 * a, 0, 0); o['hp'] += V((.006 if not kid else .018) * sin(t, T, .2), -.006 * a, 0); o['hd'] += V(-1.5 * a, 9 * sin(t, T, .35), (3 if not kid else 8) * sin(t, T, .1)); o['R'] += V(0, .008 * a, 0); o['L'] += V(0, .008 * a, 0)
    C = [Clip('idle', T, [(0, {})], True, base=BA, proc=idle, fps=20)]
    def talk(t, o): idle(t, o); a = np.abs(sin(t, 2.)); o['L'] = lerp(o['L'], V(.20, -.10, .34), .5 + .5 * sin(t, 2.)) ; o['hd'] += V(5 * a, 0, 4 * sin(t, 1.)); o['sp'] += V(0, 5 * sin(t, 2.), 0); o['gl'] = np.array([.1])
    if kid or T == 2.4: T = 4.
    C.append(Clip('talk', 4., [(0, {})], True, base=BA, proc=talk, fps=20)); SP = 1.9 if not kid else 1.6; gt = gait(.86 if not kid else .62, SP, duty=.60, zf=.34 if not kid else .24, lift=.09, kick=30, wid=.075, yaw=6, rise=.014, crouch=.03, hipyaw=6, tw=6); gt.arm = lambda t, o, c, up: o.__setitem__('L', o['L'] + V(0, .02 * up, .09 * c)); D = .86 if not kid else .62; C.append(Clip('run', D, [(0, {})], True, base=dict(BA, hr=(3, 0, 0)), proc=gt, speed=SP, vel=lambda t: V(0, 0, SP), ev=dict(step=[.03, D * .53])))
    HT = dict(hp=(0, -.05, -.06), sp=(-10, 12, 0), hd=(-14, 8, 8)); C.append(Clip('hit', .4, [K(0), K(.06, HT), K(.4, BA)], base=BA)); DN = dict(hp=(0, -.60, -.04), hr=(16, 0, 0), sp=(34, 0, 0), hd=(26, 0, 6), fr=(-.12, .02, -.36), rr=(80, -6, 0), fl=(.12, .02, -.34), rl=(80, 6, 0), R=(-.20, -.44, .24), L=(.18, -.44, .26)); C.append(Clip('death', 1.4, [K(0), K(.12, HT), K(.6, DN), K(1.4, DN)], base=BA, ev=dict(step=[.6])))
    sc = .90 if kid else .95 if old else .97 if fem else 1.02 if B > 1 else 1.
    def big(m):      # 大头身比例(下巴处权重混了颈骨：按高度补满)
        w = m.W[:, sk.i('head')]; q = (np.abs(m.P[:, 0]) < .16) * (np.abs(m.P[:, 2]) < .2); w = np.maximum(w, ss(1.475, 1.515, m.P[:, 1]) * q); m.P = m.P + (m.P - V(0, 1.50, -.02)) * .78 * w[:, None]
    out('npc_' + name, sk, hu, P, C, 512, 1.8 * sc, .38, scale=sc, post=big if kid else None)
if __name__ == '__main__':
    for k in (ARGV or S): npc(k.replace('npc_', ''))
