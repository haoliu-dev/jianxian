"""幕一怪(首批)： run.sh monsters_a.py [id...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from mon_geo import *
ARGV = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SOCK = ['hand_r', 'hand_l', 'head', 'back', 'chest', 'foot_l', 'foot_r']
def out(id, sk, hu, parts, clips, size=512, height=1.8, radius=.4, ao=.5, meta=None, sc=None):
    m = finalize(join(parts)); a = Atlas(id, size, q=84, ao=ao); a.parts = [m]; a.bake(aodist=.3); export(id, [(a, {id: m})], sk, hu, clips, height, radius, sockets=SOCK, meta=meta)

# ============ 行尸：驼背、歪颈、背负裹尸草席 ============
def walking_corpse():
    sk, hu = humanoid(arm=(.30, .29), fingers=False, shw=.17); angs = R2(np.linspace(30, 330, 6))
    for i, a in enumerate(angs): p = lambda t: V(np.sin(a) * lerp(.14, .25, t), lerp(1.02, .42, t), np.cos(a) * lerp(.115, .24, t)); sk.chain(f'sk{i}', 'hips', [p(0), p(.5), p(1)], stiff=(.2, .08), drag=.03, rad=.03, group=('s', 'open'))
    for sd, sg in (('l', 1), ('r', -1)): sk.chain('hr_' + sd, 'head', [V(sg * .06, 1.74, -.05), V(sg * .085, 1.60, -.05), V(sg * .085, 1.44, -.03)], stiff=(.25, .1), drag=.05, grav=.9, rad=.015)
    for sd in 'lr': sk.caps += [('thigh_' + sd, sk.p('shin_' + sd), .085, .06)]
    hc = V(0, 1.685, .012); hs = 1.02
    def asym(P, d): d = smin(d, sphere(P, V(.07, 1.30, .075), .045), .03); return smax(d, -sphere(P, V(.10, 1.23, .115), .045), .015)      # 右肋开膛
    fs = nude(sk, hc, hs, dict(gaunt=.8, mouth=.8, sockd=.004, nose=.8, jaw=.92), arm=(.043, .040, .036, .028), chest=(.15, .18, .108), waist=(.105, .10, .085), ribs=1.1, hand=1.12, nails=.012, asym=asym)
    SK = flesh('wc_skin', (.40, .42, .33), (.17, .19, .16), gore=(.24, .05, .035), gm=.24, hc=hc, hs=hs, eye=(.75, .80, .55)); CL = MT.cloth('wc_cloth', (.33, .29, .22), dark=(.12, .10, .075), lite=(.50, .46, .36), dirtk=.8, tat=.28, weave=200, wv=1.6, dy=(.1, 1.0), fold=1.2); LI = MT.cloth('wc_lin', (.15, .12, .095), dirtk=.5); RO = MT.leather('wc_rope', (.36, .28, .17), wrap=.014, seed=25, rough=.9); MT.hair('wc_hair', (.10, .095, .085), (.22, .20, .17), sheen=(.24, .23, .20), freq=60)
    MAT = mat_straw('wc_mat')
    b = nudemesh(sk, fs, 2300, SK, res=.0125, dens=1.0, hc=hc, hs=hs)
    P = [b]; tf = lambda P_: ell(mirX(P_), (0, 1.17, 0), (.16, .30, .122))
    # 残破短褐：斜襟半边
    bs = lambda P_: smax(smax(fs[0](P_) - .012, P_[:, 1] - 1.44 - .25 * P_[:, 0] + .02 * np.sin(P_[:, 0] * 60), .01), .98 - P_[:, 1], .01); top = sculpt(lambda P_: smax(smax(bs(P_), np.abs(P_[:, 0]) - .30 - .02 * np.sin(P_[:, 1] * 90), .01), -sphere(P_, V(.11, 1.26, .13), .10 + .012 * 1), .006), (-.36, .9, -.2), (.36, 1.52, .22), .014, 620, CL, .9); top.W = body_w(sk, top.P, top, .08); P.append(top)
    P.append(ragskirt(sk, [f'sk{i}' for i in range(6)], angs[0], angs[-1], (.150, .122), (.25, .24), 1.04, .36, 30, 7, CL, LI, 3, .26, ylow=.42))
    s = strap(fs[0], [V(np.sin(a) * .15, 1.03, np.cos(a) * .12) for a in np.linspace(0, 6.283, 10, endpoint=False)], .035, .014, .012, 16, RO, closed=True, cross=4); s.W = skin(sk, s.P, torso_segs(sk)[:2], .08); P.append(s)
    # 草席：背上半卷，绳捆
    n, nu = 8, 13; Q = np.zeros((n, nu, 3)); g = np.linspace(-1.9, 1.9, nu)
    for i, t in enumerate(np.linspace(0, 1, n)): r = .185 + .02 * np.sin(t * 5); fr = .02 * np.sin(np.arange(nu) * 2.7 + i) * (t in (0, 1)); Q[i] = np.stack([np.sin(g) * r * 1.18 + .03 * (t - .5), 1.53 + .05 * np.cos(g * 1.5) - t * .78 + fr, -.015 - np.cos(g) * r * .98 - .035 * np.sin(t * np.pi)], 1)
    sm = join(shell(Q, .014, MAT, MAT, densin=.5, flip=False)); sm.W = skin(sk, sm.P, torso_segs(sk)[:3], .16); P.append(sm); full = lambda P_: np.minimum(fs[0](P_), ell(P_, (0, 1.17, -.03), (.222, .46, .195)))
    for y in (1.12, 1.40): r = strap(full, [V(np.sin(a) * .22, y + .05 * np.cos(a), np.cos(a) * .19) for a in np.linspace(0, 6.283, 12, endpoint=False)], .020, .012, .004, 20, RO, closed=True, cross=4, dens=.8); r.W = skin(sk, r.P, torso_segs(sk)[:3], .16); P.append(r)
    rng = np.random.RandomState(7)
    for x in (-1, -.5, .1, .55, 1): sd = 'l' if x > 0 else 'r'; L = [hc + V(x * .035, .105, -.02), hc + V(x * .088, .05, -.02 + .05 * (1 - abs(x))), hc + V(x * .098, -.08, .0 + .03 * (1 - abs(x))), hc + V(x * .092 + .02 * rng.randn(), -.24 - .06 * rng.rand(), .02)]; P.append(cwc(sk, strand(L, .050, .35, 3, 7, M_('wc_hair'), taper=(.6, 1., .7, .08), up=(x + .01, 0, -.4), dens=.7), 'hr_' + sd))
    c_ = sculpt(lambda q: smax(fs[0](q) - .010, .02 - (q[:, 1] - hc[1]) * .9 + (q[:, 2] - hc[2]) * .75, .01), hc + V(-.12, -.02, -.14), hc + V(.12, .14, .12), .011, 200, M_('wc_hair'), .7); c_.W = sk.one(len(c_.P), 'head'); P.append(c_)
    # ---- 动作 ----
    B = dict(hp=(0, -.07, -.02), hr=(12, 0, 4), sp=(30, 4, -6), hd=(20, 8, 24), cr=(-6, 16), cl=(2, 12), R=(-.24, -.50, .24), L=(.26, -.44, .32), Rw=0., Lw=0., Rs=.6, Ls=.6, gr=.4, gl=.35, fr=(-.13, 0, -.06), rr=(0, -22, 0), fl=(.14, 0, .10), rl=(0, 30, 0), er=(-.7, -.2, -.6), el=(.7, -.2, -.5), kl=.03)
    def sway(T=3.2, a=1.):
        def f(t, o): o['hp'] += V(.022 * sin(t, T), -.010 * sin(t, T / 2), 0) * a; o['hr'] += V(0, 0, 2.5 * sin(t, T)) * a; o['sp'] += V(3 * sin(t, T, .15), 4 * sin(t, T, .1), -3 * sin(t, T, -.05)) * a; o['hd'] += V(5 * sin(t, T, .3), 6 * sin(t, T, -.1), 7 * sin(t, T, -.18)) * a; o['R'] += V(.02 * sin(t, T, -.15), .01, .035 * sin(t, T, -.1)) * a; o['L'] += V(.02 * sin(t, T, -.1), 0, .03 * sin(t, T, -.2)) * a
        return f
    S = 1.35; g = gait(1.05, S, duty=.60, zf=.36, lift=.10, kick=34, wid=.10, yaw=16, rise=.018, crouch=.085, hipyaw=9, tw=9)
    def arms(t, o, c, up): o['L'] = o['L'] + V(0, .05 * up, .07 * c); o['R'] = o['R'] + V(0, -.02 * up, -.09 * c)
    g.arm = arms
    def walk(t, o): g(t, o); f = o['fl']; o['fl'] = V(f[0] + .03, f[1] * .22, f[2]); r = o['rl']; o['rl'] = V(8 + r[0] * .35, 34, 0); lp = np.cos(2 * np.pi * (t / 1.05 - .22)); o['hr'] += V(3 * lp, 0, 6 * lp); o['hd'] += V(4 * lp, 0, 9 * np.cos(2 * np.pi * (t / 1.05 - .34))); o['hp'] += V(0, -.02 * lp, 0)
    C = [Clip('idle', 3.2, [(0, {})], True, base=B, proc=sway()), Clip('run', 1.05, [(0, {})], True, base=dict(B, R=(-.20, -.32, .42), L=(.22, -.18, .50), hr=(12, 0, 0), sp=(22, 0, 0)), proc=walk, speed=S, vel=lambda t: V(0, 0, S), ev=dict(step=[.03, .55]))]
    UP = dict(hp=(0, -.02, -.08), hr=(-8, -14, 0), sp=(-20, -16, 0), hd=(-12, 0, 20), cr=(24, 0), cl=(24, 0), R=(-.24, .30, .10), L=(.20, .34, .14), er=(-.9, 0, .1), el=(.9, 0, .1)); DN = dict(hp=(0, -.20, .16), hr=(30, 14, 0), sp=(38, 10, 0), hd=(30, 0, 14), cr=(-4, 20), cl=(-4, 20), R=(-.12, -.42, .38), L=(.16, -.44, .36), fr=(-.13, 0, .24), rr=(0, -10, 0), fl=(.15, 0, -.16), rl=(24, 34, 0))
    C.append(Clip('attack1', 1.05, [K(0), K(.34, UP), K(.44, UP, sp=(-24, -18, 0), R=(-.25, .32, .06)), K(.56, DN), K(.70, DN, sp=(42, 12, 0), R=(-.10, -.46, .34)), K(1.05, B)], base=B, ev=dict(hit=[.54]), lag=1.3))
    C.append(Clip('attack2', .95, [K(0), K(.28, hp=(0, -.14, -.14), hr=(4, 30, 0), sp=(6, 30, 0), hd=(0, 10, 10), R=(-.40, -.10, -.24), L=(.20, -.30, .30), cr=(6, -14)), K(.36, hr=(8, 30, 0)), K(.47, hp=(.02, -.16, .16), hr=(20, -26, 0), sp=(26, -30, 6), hd=(16, -6, 20), R=(.10, -.18, .52), cr=(0, 24), L=(.36, -.30, -.10), fr=(-.12, 0, .30), rr=(0, 0, 0), fl=(.15, 0, -.18), rl=(22, 36, 0)), K(.60, hp=(.02, -.17, .15), hr=(20, -32, 0), sp=(26, -36, 8), R=(.26, -.30, .34), hd=(16, -6, 24)), K(.95, B)], base=dict(B, hr=(12, 0, 4)), ev=dict(hit=[.46]), lag=1.2))
    C.append(Clip('hit', .42, [K(0), K(.07, hp=(0, -.06, -.12), hr=(-10, 16, -4), sp=(-8, 26, 8), hd=(-24, 30, -16), R=(-.40, -.28, .22), L=(.42, -.24, .20)), K(.16, hp=(0, -.08, -.12), sp=(6, 18, 4), hd=(4, 20, 30)), K(.42, B)], base=B, lag=.8))
    BK = dict(hp=(0, -.85, -.42), hr=(-86, 8, 0), sp=(-4, 0, 4), hd=(-80, 34, 0), R=(-.50, -.10, .06), L=(.42, .20, .02), cr=(0, 0), cl=(10, 0), fr=(-.20, .03, .36), rr=(-50, -40, 0), fl=(.16, .02, .30), rl=(-40, 38, 0), Rs=1., Ls=1.)
    C.append(Clip('death', 1.3, [K(0), K(.10, hp=(0, -.05, -.14), hr=(-16, 20, 0), sp=(-20, 24, 6), hd=(-30, 26, -10), R=(-.46, -.02, .10), L=(.46, .02, .14)), K(.40, hp=(0, -.42, -.24), hr=(-34, 12, 0), sp=(-6, 10, 0), hd=(-20, 10, 0), fl=(.15, 0, .26), fr=(-.16, 0, .24)), K(.60, BK, hp=(0, -.80, -.40)), K(.68, BK, hp=(0, -.80, -.42), hr=(-80, 8, 0), R=(-.50, 0, .10)), K(.78, BK), K(1.3, BK)], base=B, ev=dict(step=[.6]), lag=1.))
    U0 = dict(hp=(0, -1.75, -.05), hr=(6, 0, 0), sp=(10, 0, 0), hd=(-20, 0, 10), R=(-.16, .50, .10), L=(.18, .40, .06), fr=(-.13, -1.7, -.06), fl=(.14, -1.7, .10), Rs=0., Ls=0.)
    C.append(Clip('spawn', 1.7, [K(0, U0), K(.30, U0, hp=(0, -1.35, -.05), fr=(-.13, -1.3, -.06), fl=(.14, -1.3, .1)), K(.55, U0, hp=(0, -1.15, -.05), fr=(-.13, -1.1, -.06), fl=(.14, -1.1, .1), R=(-.24, .02, .46), L=(.26, .02, .42), sp=(24, 0, 0)), K(1.0, hp=(0, -.60, -.02), hr=(28, 0, 0), sp=(46, 6, 0), hd=(10, 0, 14), R=(-.24, -.36, .38), L=(.26, -.38, .36), fr=(-.13, -.45, -.10), fl=(.15, -.25, .20)), K(1.3, hp=(0, -.36, .0), hr=(30, 0, 0), sp=(44, 0, 0), fr=(-.13, 0, -.10), fl=(.15, 0, .16)), K(1.7, B)], base=B, ev=dict(burst=[.05]), lag=1.2))
    out('walking_corpse', sk, hu, P, C, 1024, 1.75, .4)
def cwc(sk, m, name, base='head', top=.1):
    c = next(c for c in sk.chains if c['name'] == name); p = c['pts']; n = len(p) - 1; best = np.full(len(m.P), 9.); v = np.zeros(len(m.P))
    for k in range(n): d = p[k + 1] - p[k]; t = np.clip((m.P - p[k]) @ d / (d @ d), 0, 1); e = np.linalg.norm(m.P - p[k] - t[:, None] * d, axis=1); q = e < best - 1e-9; v[q] = (k + t[q]) / n; best[q] = e[q]
    m.W = cols(sk, m.P, [c['ids']], base, v, top, np.zeros(len(m.P))); return m
def mat_straw(name, col=(.56, .47, .28), step=.022, seed=81):
    def f(c):
        x = c.uv[:, 0] / .0065; r = c.uv[:, 1] / step; st = np.abs(np.sin(x * np.pi)); br = fbm(np.stack([c.uv[:, 0] * 120, c.uv[:, 1] * 5, c.uv[:, 0] * 0], 1), 1., 3, seed); wv = np.abs((c.uv[:, 1] / .11) % 1 - .5) * 2; cord = ss(.90, .96, wv); n = fbm(c.P, 9., 4, seed + 1); b = np.array(col) * (.62 + .55 * st + .35 * br)[:, None]; b = mix(b, (.13, .10, .06), ss(-.1, .5, n) * .7); b = mix(b, (.20, .13, .08), cord * .8); h = st * .0016 + br * .001 + cord * .002; return dict(col=b, rough=np.full(c.n, .9), h=h)
    return MT.reg(name, f)

# ============ 饿鬼：针颈巨腹、四肢着地 ============
def hungry_ghost():
    sk, hu = humanoid(arm=(.35, .36), leg=(.86, .46, .09), neck=1.41, shw=.155, hipw=.10, fingers=True); hc = V(0, 1.575, .03); hs = 1.18; sk.add('jaw', 'head', hc + V(0, -.045, .0) * hs)
    angs = R2(np.array([-28, 28, 152, 208])); 
    for i, a in enumerate(angs): p = lambda t: V(np.sin(a) * lerp(.10, .15, t), lerp(.87, .42, t), np.cos(a) * lerp(.105, .15, t)); sk.chain(f'sk{i}', 'hips', [p(0), p(.5), p(1)], stiff=(.12, .05), drag=.04, rad=.02)
    for i, x in enumerate((-1, 0, 1)): sk.chain(f'hr{i}', 'head', [hc + V(x * .05, .10, -.05), hc + V(x * .085, .06, -.17), hc + V(x * .10, -.05, -.29)], stiff=(.2, .08), drag=.07, grav=.5, rad=.01, coll=False)
    for sd in 'lr': sk.caps += [('thigh_' + sd, sk.p('shin_' + sd), .07, .05)]
    fs = nude(sk, hc, hs, dict(gaunt=1.2, mouth=2.3, sockd=.006, nose=.55, jaw=1.12, brow=1.5, ear=1.5, cheek=1.2), arm=(.030, .034, .032, .023), leg=(.058, .044, .034, .026), chest=(.125, .145, .095), waist=(.07, .10, .06), belly=((0, 1.00, .075), (.150, .150, .145)), hips=(.105, .075, .085), knob=1.25, ribs=1.5, hand=1.35, nails=.055, shw=.042, foot=1.15, neck=.022, spine=1.8)
    def belly(c, q, b): return b
    SK = flesh('hg_skin', (.37, .23, .20), (.13, .075, .07), vein=(.16, .07, .07), gore=(.20, .04, .03), gm=.12, hc=hc, hs=hs, eye=(1., .50, .10), rough=.66); f0 = MT.MATS['hg_skin']
    def skin2(c):
        o = f0(c); d = np.linalg.norm((c.P - V(0, 1.00, .10)) / V(.15, .15, .15), axis=1); w3 = np.stack([fbm(c.P, 16, 3, 40 + i) for i in range(3)], 1); d1, d2, _ = worley(c.P + w3 * .055, (11., 7., 11.), 9); k = ss(.12, .015, d2 - d1 + .10 * np.clip(fbm(c.P, 9, 2, 77) + .25, 0, 1)) * (1 - ss(.70, 1.15, d + .3 * fbm(c.P, 8, 3, 5))) * (c.P[:, 2] > -.02) * (np.abs(c.P[:, 0]) < .2); g = (1 - ss(.3, 1.2, d)) * (c.P[:, 2] > 0); o['emi'] = o['emi'] + np.array([1., .36, .05]) * k[:, None] + np.array([.5, .10, .01]) * (g * .30)[:, None]; o['col'] = mix(o['col'], (1., .5, .15), k * .8); o['h'] = o['h'] - k * .003
        sp = np.exp(-(c.P[:, 0] / .011) ** 2) * (c.P[:, 2] < -.02) * ss(.86, .95, c.P[:, 1]) * (1 - ss(1.36, 1.46, c.P[:, 1])) * (.35 + .65 * ss(-.2, .6, np.sin(c.P[:, 1] * 2 * np.pi / .045))); o['emi'] = o['emi'] + np.array([1., .34, .05]) * sp[:, None]; o['col'] = mix(o['col'], (1., .45, .12), np.clip(sp, 0, 1) * .8)
        ex = ss(.44, .62, np.abs(c.P[:, 0])); o['col'] = mix(o['col'], (.07, .045, .045), ex * .65); return o
    MT.MATS['hg_skin'] = skin2; skin2.id = f0.id
    CL = MT.cloth('hg_cloth', (.20, .13, .10), dark=(.07, .045, .04), dirtk=.5, tat=.3, dy=(.2, .8)); MT.hair('hg_hair', (.10, .085, .08), (.25, .20, .17), sheen=(.22, .18, .16)); BO = MT.flat('hg_bone', (.62, .54, .40), .5)
    b = nudemesh(sk, fs, 3000, SK, res=.0125, hc=hc, hs=hs, jaw=True, lo=(-.95, 0, -.3), hi=(.95, 1.8, .4)); P = [b]
    P.append(ragskirt(sk, ['sk0', 'sk1'], angs[0], angs[1], (.108, .11), (.15, .16), .88, .44, 7, 5, CL, CL, 2, .16, ylow=.42)); P.append(ragskirt(sk, ['sk2', 'sk3'], angs[2], angs[3], (.108, .11), (.15, .16), .88, .40, 7, 5, CL, CL, 5, .16, ylow=.42))
    s = strap(fs[0], [V(np.sin(a) * .13, .875 - .03 * np.cos(a), np.cos(a) * .12) for a in np.linspace(0, 6.283, 10, endpoint=False)], .026, .012, .005, 14, CL, closed=True, cross=4); s.W = sk.one(len(s.P), 'hips'); P.append(s)
    for x in (-1, 1):                                       # 獠牙
        for z, l, up, y in ((.020, .034, -1, -.052), (.010, .020, -1, -.054), (.018, .036, 1, -.105)): p = hc + V(x * z, y, .088) * hs; t = tube([p, p + V(x * .002, up * l * .6, .006), p + V(0, up * l, .001)], [.0055, .004, .0006], 5, BO); t.W = sk.one(len(t.P), 'jaw' if up > 0 else 'head'); P.append(t)
    rng = np.random.RandomState(3)
    for i, x in enumerate((-1, 0, 1)):
        for j in range(2): c = chn(sk, f'hr{i}')['pts']; d = V(rng.randn() * .015, rng.randn() * .012, 0); P.append(cwc(sk, strand([c[0] - V(0, .02, -.05), c[0] + d + V(0, .01, 0), c[1] + d * 2, c[2] + d * 3], .045, .3, 3, 7, M_('hg_hair'), taper=(.4, 1., .7, .05), up=(0, 1, -.3), dens=.6), f'hr{i}'))
    # ---- 伏地姿势：双手支地 ----
    B = dict(hp=(0, -.40, -.16), hr=(52, 0, 0), sp=(26, 0, 0), hd=(6, 0, 0), jaw=8, cr=(8, 22), cl=(8, 22), Rgw=1., Lgw=1., Rg=(-.26, .065, .42), Lg=(.24, .065, .50), Rw=1., B=(.35, -.1, .8), E=(-.2, -.5, .8), Lw=1., Lt=(-.35, -.1, .8), Lf=(.2, -.5, .8), gr=.15, gl=.15, fr=(-.20, 0, -.20), rr=(28, -34, 0), fl=(.20, 0, -.06), rl=(14, 34, 0), kr=.35, kl=.35, er=(-.9, .3, -.5), el=(.9, .3, -.5))
    def tw(t, o):
        T = 2.4; j = np.exp(-((t - 1.5) / .05) ** 2) - .7 * np.exp(-((t - 1.62) / .05) ** 2); o['hp'] += V(.012 * sin(t, T), -.016 * sin(t, T / 2), 0); o['sp'] += V(3 * sin(t, T / 2, .1), 4 * sin(t, T), 0); o['hd'] += V(4 * sin(t, T / 2, -.1) + 8 * j, 16 * sin(t, T, -.1) + 22 * j, 14 * sin(t, T, .2) + 16 * j); o['jaw'] = o['jaw'] + 6 + 6 * sin(t, T / 2) + 14 * abs(j)
    S = 6.0; T = .44
    def gallop(t, o):
        p = t / T; c = np.cos(2 * np.pi * p); s1 = np.sin(2 * np.pi * p)
        def lim(ph, zf, duty, lift):
            ph %= 1.; zb = zf - S * T * duty
            if ph < duty: return zf - S * T * ph, 0.
            k = (ph - duty) / (1 - duty); return interp([0, .15, .6, .9, 1], [zb, zb - .06, lerp(zb, zf, .7), zf + .06, zf], np.array(k)).item(), lift * np.sin(np.pi * k) ** .8
        for sd, sg, ph in (('r', -1, p), ('l', 1, p - .10)): z, y = lim(ph, .10, .22, .20); o['f' + sd] = V(sg * .15, y, z - .10); o['r' + sd] = V(20 + 60 * (y / .2) + (25 if (ph % 1) > .15 and (ph % 1) < .4 else 0), sg * 10, 0)
        for sd, sg, ph in (('R', -1, p - .50), ('L', 1, p - .60)): z, y = lim(ph, .78, .20, .26); o[sd + 'g'] = V(sg * .19, .065 + y, z)
        o['hp'] += V(0, .05 * np.cos(2 * np.pi * (p - .38)), .02 * c); o['hr'] += V(15 * np.cos(2 * np.pi * (p - .05)), 0, 3 * s1); o['sp'] += V(-20 * np.cos(2 * np.pi * (p - .10)), 0, -3 * s1); o['hd'] += V(5 * c, 0, 4 * s1); o['jaw'] = o['jaw'] + 6 * s1
    C = [Clip('idle', 2.4, [(0, {})], True, base=B, proc=tw), Clip('run', T, [(0, {})], True, base=dict(B, hp=(0, -.32, -.08), hr=(58, 0, 0), jaw=20), proc=gallop, speed=S, vel=lambda t: V(0, 0, S), ev=dict(step=[.02, .23]), fps=60)]
    P1 = dict(hp=(0, -.10, .30), hr=(24, 14, 0), sp=(4, 16, 0), hd=(-6, 0, 0), jaw=40, Rgw=0., Lgw=0., Rw=0., Lw=0., R=(-.20, .22, .46), L=(.34, .0, .30), gr=.5, gl=.4, fr=(-.13, .16, -.40), rr=(78, -10, 0), fl=(.13, .10, -.10), rl=(54, 10, 0), Rs=.3, Ls=.3)
    P2 = dict(P1, hp=(0, -.36, .34), hr=(44, -18, 0), sp=(30, -22, 0), hd=(8, 0, 0), jaw=12, R=(.16, -.44, .40), L=(.26, -.44, .30), fr=(-.17, 0, .32), rr=(0, -20, 0), fl=(.20, 0, -.14), rl=(26, 30, 0))
    C.append(Clip('attack1', .74, [K(0), K(.20, hp=(0, -.52, -.34), hr=(46, -14, 0), sp=(34, -10, 0), jaw=4, hd=(-8, 0, 0)), K(.31, P1), K(.385, P2), K(.46, P2, R=(.20, -.46, .32)), K(.74, B)], base=B, ev=dict(hit=[.37]), vel=lambda t: V(0, 0, 7 * ss(.2, .26, t) * (1 - ss(.36, .42, t)))))
    C.append(Clip('attack2', .70, [K(0), K(.20, hp=(0, -.40, -.26), hr=(34, 0, 0), sp=(6, 0, 0), hd=(-34, 0, 14), jaw=48), K(.29, hp=(0, -.44, .06), hr=(58, 0, 0), sp=(30, 0, 0), hd=(24, 0, -10), jaw=-2), K(.37, hd=(10, 30, 26), jaw=0), K(.44, hd=(18, -28, -24), jaw=0), K(.52, hd=(8, 10, 10), jaw=10), K(.70, B)], base=B, ev=dict(hit=[.28])))
    C.append(Clip('hit', .34, [K(0), K(.06, hp=(0, -.34, -.32), hr=(30, 18, 0), sp=(2, 20, 0), hd=(-30, 30, 20), jaw=36, Rgw=.3, R=(-.4, -.1, .2)), K(.34, B)], base=B))
    BK = dict(hp=(0, -.76, -.30), hr=(-84, 20, 0), sp=(26, 0, 0), hd=(-64, 40, 0), jaw=34, Rgw=0., Lgw=0., Rw=0., Lw=0., R=(-.20, -.06, .34), L=(.24, -.02, .30), gr=.9, gl=.9, fr=(-.17, .26, .20), rr=(20, -30, 0), fl=(.16, .34, .12), rl=(30, 26, 0), Rs=1., Ls=1.)
    C.append(Clip('death', 1.1, [K(0), K(.12, hp=(0, -.12, -.24), hr=(-16, 20, 0), sp=(-14, 10, 0), hd=(-30, 20, 0), jaw=46, Rgw=0., Lgw=0., Rw=0., Lw=0., R=(-.46, .12, .2), L=(.46, .16, .16), fr=(-.17, .06, .06), fl=(.17, .10, .12)), K(.34, BK), K(.42, BK, hp=(0, -.72, -.30)), K(.50, BK, R=(-.26, -.10, .24), L=(.30, -.04, .2)), K(.62, BK, R=(-.17, -.04, .36)), K(.72, BK, fr=(-.18, .14, .28), fl=(.17, .16, .22)), K(1.1, BK, fr=(-.20, .02, .30), rr=(-30, -40, 0), fl=(.18, .02, .26), rl=(-30, 36, 0), R=(-.30, -.10, .20), L=(.34, -.08, .16))], base=B, ev=dict(step=[.34]), lag=.7))
    C.append(Clip('spawn', .95, [K(0, hp=(0, -1.45, -.05), hr=(10, 0, 0), sp=(30, 0, 0), hd=(-20, 0, 0), Rgw=0., Lgw=0., R=(-.14, .5, .2), L=(.14, .5, .2), fr=(-.1, -1.2, -.1), fl=(.1, -1.2, 0.), rr=(60, 0, 0), rl=(60, 0, 0)), K(.22, hp=(0, .10, 0), hr=(0, 0, 0), sp=(-24, 0, 0), hd=(-34, 0, 0), jaw=52, Rgw=0., Lgw=0., Rw=0., Lw=0., R=(-.50, .30, .1), L=(.50, .34, .1), fr=(-.16, .22, -.2), rr=(76, 0, 0), fl=(.16, .30, -.05), rl=(70, 0, 0)), K(.46, B, hp=(0, -.60, -.12), jaw=6), K(.62, B, hp=(0, -.36, -.16), hd=(-10, 0, 0), jaw=40), K(.95, B)], base=B, ev=dict(burst=[.03], step=[.44])))
    out('hungry_ghost', sk, hu, P, C, 1024, 1.15, .42)

# ============ 纸扎人：折纸棱面、一顿一顿的傀儡步 ============
def paper(name, col, col2=None, seed=91, foil=0., stripe=None, holes=.3, deco=None):
    col = np.array(col, float)
    def f(c):
        n = fbm(c.P, 9., 4, seed); fi = fbm(np.stack([c.P[:, 0] * 30, c.P[:, 1] * 260, c.P[:, 2] * 30], 1), 1., 3, seed + 1); b = np.broadcast_to(col, (c.n, 3)) * (1 + .10 * n + .06 * fi)[:, None]; cr = np.minimum(np.abs((c.u * 6) % 1 - .5), .5); h = fi * .0002; r = np.full(c.n, .80); m = np.zeros(c.n)
        if deco: b, m = deco(c, b)
        if foil: sz = .052; x, y = c.uv[:, 0] / sz, c.uv[:, 1] / sz; q = (np.maximum(np.abs(x % 1 - .5), np.abs(y % 1 - .5)) < .30) & ((np.floor(x) + np.floor(y)) % 2 == 0); q = q * ss(-.45, -.2, n); b = mix(b, (.80, .62, .28), q * foil); m = np.maximum(m, q * .6 * foil); r -= q * .4
        b = mix(b, (.36, .27, .16), ss(-.1, .6, -n + .1) * .7); wt = ss(.10, .5, .42 - c.P[:, 1] + n * .25); b = mix(b, (.16, .12, .09), wt * .7); s_ = ss(.22, .26, fbm(c.P, 5.5, 4, seed + 5) + holes - .3); ed = s_ * (1 - ss(.27, .31, fbm(c.P, 5.5, 4, seed + 5) + holes - .3)); lat = (np.abs((c.uv[:, 0] / .035) % 1 - .5) > .42) | (np.abs((c.uv[:, 1] / .05) % 1 - .5) > .44); b = mix(b, (.030, .022, .018), s_); b = np.where((s_ > .6)[:, None] & lat[:, None], (.42, .33, .17), b); b = mix(b, (.10, .06, .03), ed * .8); h = h - s_ * .004 + (s_ > .6) * lat * .003; return dict(col=b, rough=r, metal=m * (1 - s_), h=h)
    return MT.reg(name, f)
def paper_doll():
    sk, hu = humanoid(arm=(.21, .21), leg=(.60, .33, .06), neck=1.08, shw=.125, hipw=.058, fingers=False); sk.pos[sk.i('back')] = V(0, .95, -.12); hc = V(0, 1.265, .0)
    R_ = paper('pd_red', (.47, .10, .08), foil=.75, holes=.22); G_ = paper('pd_green', (.10, .26, .20), foil=.0, seed=95, holes=.28); W_ = paper('pd_white', (.68, .64, .53), seed=97, holes=.10); BK = paper('pd_black', (.055, .05, .055), seed=99, holes=.12); BA = MT.flat('pd_bam', (.46, .36, .19), .7, var=.5); GO = MT.metal('pd_gold', (.78, .58, .25), rough=.45, hammer=.3)
    def face(c, b):
        q = c.P - hc; ax = np.abs(q[:, 0]); y = q[:, 1]; fr = q[:, 2] > .02; ch = (1 - ss(.026, .030, np.hypot(ax - .062, y + .035))) * fr; b = mix(b, (.72, .10, .08), ch * .9); ey = (np.abs(y - .004 + (ax - .042) ** 2 * 14) < .0075) & (np.abs(ax - .042) < .026) & fr; b = np.where(ey[:, None], (.02, .015, .015), b); pu = (np.hypot(ax - .040, y - .002) < .0095) & fr; b = np.where(pu[:, None], (.02, .015, .015), b); br = (np.abs(y - .042 - .010 * np.cos((ax - .045) * 60)) < .0042) & (np.abs(ax - .045) < .026) & fr; b = np.where(br[:, None], (.05, .03, .03), b); mo = (np.hypot(ax * .8, y + .066) < .0125) & fr; b = np.where(mo[:, None], (.60, .05, .04), b); smi = (np.abs(y + .072 - ax * ax * 5) < .003) & (ax < .055) & fr; b = np.where(smi[:, None], (.35, .03, .03), b); dt = (np.hypot(ax, y - .058) < .010) & fr; b = np.where(dt[:, None], (.65, .06, .05), b); rn = (np.abs(ax - .040) < .0028) & (y < -.004) & (y > -.075 - .02 * np.sign(q[:, 0])) & fr; b = np.where(rn[:, None], (.12, .06, .06), b); return b, np.zeros(c.n)
    FA = paper('pd_face', (.78, .74, .64), seed=98, holes=-.2, deco=face); P = []
    def poly(rings, mat, n=6, ph=0., cap=True, cr=20, dens=1.):       # rings: (y, rx, rz, cz)
        a = np.linspace(0, 2 * np.pi, n, endpoint=False) + ph; Q = np.array([[(np.sin(t) * rx, y, np.cos(t) * rz + cz) for t in a] for y, rx, rz, cz in rings]); 
        if cap: Q = np.concatenate([np.broadcast_to(Q[0].mean(0), Q[:1].shape), Q, np.broadcast_to(Q[-1].mean(0), Q[:1].shape)])
        return grid(Q, mat, dens, True, False, cr)
    hd = poly([(hc[1] - .120, .040, .040, .01), (hc[1] - .085, .095, .088, .008), (hc[1] - .02, .118, .108, 0), (hc[1] + .05, .115, .105, 0), (hc[1] + .105, .08, .075, -.005), (hc[1] + .125, .03, .03, -.01)], FA, 10, np.pi / 10, cr=24, dens=1.6); hd.W = sk.one(len(hd.P), 'head'); P.append(hd)
    hr = [poly([(hc[1] - .10, .118, .055, -.075), (hc[1] - .02, .134, .080, -.050), (hc[1] + .06, .130, .100, -.030), (hc[1] + .125, .085, .085, -.015), (hc[1] + .142, .03, .035, -.01)], BK, 9, 0, cr=22)]
    for sg in (1, -1): hr.append(ball(hc + V(sg * .108, .125, -.02), .058, BK, 7, 3).tf()); hr.append(lathe([(.030, -.008), (.043, 0), (.030, .008)], 7, R_).tf(rot('z', -sg * 40), hc + V(sg * .080, .096, -.02))); hr.append(tube([hc + V(sg * .118, .04, .055), hc + V(sg * .126, -.05, .062), hc + V(sg * .118, -.10, .058)], [.016, .020, .006], 4, BK))
    for h in hr[1:]: h.crease[:] = 25
    b = join(hr); b.W = sk.one(len(b.P), 'head'); P.append(b)
    t = poly([(.62, .135, .10, 0), (.80, .115, .085, 0), (.96, .150, .095, 0), (1.045, .130, .075, -.005), (1.085, .05, .045, -.005), (1.15, .035, .035, 0)], G_, 6, np.pi / 6); t.W = skin(sk, t.P, [('hips', V(0, .6, 0), V(0, .72, 0), .11), ('chest', V(0, .90, 0), V(0, 1.03, 0), .13), ('neck', V(0, 1.10, 0), V(0, 1.14, 0), .04)], .10); P.append(t)
    sl = grid(np.array([[(np.sin(a) * rx, y, np.cos(a) * rz) for a in np.linspace(0, 2 * np.pi, 8, endpoint=False)] for y, rx, rz in ((.76, .125, .095), (.66, .165, .135), (.50, .215, .185), (.30, .275, .240))]), R_, 1., True, True, 20); sk_ = join(shell(sl.P.reshape(4, 9, 3)[:, :8], .006, R_, W_, closed=True, crease=20, flip=True)); sk_.W = skin(sk, sk_.P, [('hips', V(0, .62, 0), V(0, .76, 0), .12), ('thigh_l', V(.12, .52, 0), V(.17, .28, 0), .10), ('thigh_r', V(-.12, .52, 0), V(-.17, .28, 0), .10)], .22); P.append(sk_)
    P.append(join([strap(lambda q: ell(q, (0, .8, 0), (.118, .5, .088)), [V(np.sin(a) * .12, .775, np.cos(a) * .09) for a in np.linspace(0, 6.283, 8, endpoint=False)], .055, .010, .004, 12, GO, closed=True, cross=3, crease=25)])); P[-1].W = skin(sk, P[-1].P, [('hips', V(0, .6, 0), V(0, .72, 0), .11), ('chest', V(0, .90, 0), V(0, 1.03, 0), .13)], .10)
    col = strap(lambda q: ell(q, (0, .98, 0), (.150, .19, .098)), [V(0, 1.10, -.05), V(.06, 1.06, .02), V(.03, .98, .09), V(-.05, .85, .09)], .036, .006, .006, 9, W_, cross=3, crease=25); col.W = sk.one(len(col.P), 'chest'); P.append(col)
    for sd, sg in (('l', 1), ('r', -1)):
        S, E, W = sk.p('uparm_' + sd), sk.p('foarm_' + sd), sk.p('wrist_' + sd); Q = []
        for k, (c, w, h) in enumerate(((lerp(S, E, -.12), .040, .050), (lerp(S, E, .6), .046, .062), (E, .05, .085), (lerp(E, W, .55), .052, .13), (lerp(E, W, 1.02), .050, .19))): d = unit(W - S); dn = unit(V(0, -1, 0) + d * d[1]); s_ = np.cross(d, dn); Q.append([c + dn * y * h + s_ * x * w for x, y in ((1, -.35), (1, 1), (-1, 1), (-1, -.35))])
        Q = np.array(Q); m = join(shell(Q, .005, G_, W_, closed=True, crease=20, flip=False)); m.W = skin(sk, m.P, arm_segs(sk, sd)[1:], .06); P.append(m)
        T, F_ = sk.R[sk.i('hand_' + sd)][:, 1], sk.R[sk.i('hand_' + sd)][:, 2]; N = np.cross(T, F_); q = np.array([[W + F_ * f + T * (u * w) for u in (-1, -.3, .3, 1)] for f, w in ((-.03, .016), (.03, .030), (.075, .036), (.115, .022), (.15, .004))]); m = join(shell(q, .006, W_, W_, crease=20)); m.W = sk.one(len(m.P), 'wrist_' + sd); P.append(m)
        H, K_, A_ = sk.p('thigh_' + sd), sk.p('shin_' + sd), sk.p('foot_' + sd); m = tube([H, K_, A_], [.020, .016, .015], 5, BA, 1., crease=60); m.W = skin(sk, m.P, leg_segs(sk, sd)[1:3], .04); P.append(m); To = sk.p('toe_' + sd); fd = unit((To - A_) * V(1, 0, 1)); q = [];
        for f, w, h in ((-.055, .028, .055), (.03, .040, .060), (.10, .036, .038), (.155, .012, .040)): c = V(A_[0], 0, A_[2]) + fd * f; s_ = V(fd[2], 0, -fd[0]); q.append([c + s_ * w + V(0, .003, 0), c + s_ * w * .8 + V(0, h, 0), c - s_ * w * .8 + V(0, h, 0), c - s_ * w + V(0, .003, 0)])
        q = np.array(q); q = np.concatenate([np.broadcast_to(q[0].mean(0), q[:1].shape), q, np.broadcast_to(q[-1].mean(0), q[:1].shape)]); m = grid(q, BK, 1., True, False, 20); m.W = skin(sk, m.P, [('foot_' + sd, A_, lerp(A_, To, .6), .03), ('toe_' + sd, To, To + V(0, 0, .05), .03)], .04); P.append(m)
    B = dict(hp=(0, -.015, 0), hr=(0, 0, 5), sp=(0, 0, -7), hd=(4, 0, 16), R=(-.24, -.14, .20), L=(.24, -.18, .18), Rw=0., Lw=0., Rs=1., Ls=1., gr=0, gl=0, fr=(-.065, 0, .02), rr=(0, -4, 0), fl=(.065, 0, .02), rl=(0, 4, 0), er=(-.8, -.5, -.3), el=(.8, -.5, -.3))
    def idle(t, o): T = 2.4; o['hr'] += V(0, 0, 5 * sin(t, T)); o['sp'] += V(2 * sin(t, T / 2), 5 * sin(t, T, .2), -7 * sin(t, T, -.1)); o['hd'] += V(3 * sin(t, T, .3), 24 * sin(t, T, .05), -13 + 26 * (sin(t, T, .4) > 0)); o['R'] += V(0, .03 * sin(t, T, .1), 0); o['L'] += V(0, .03 * sin(t, T, .6), 0)
    S = 3.4; T = .44; g = gait(T, S, duty=.34, zf=.25, lift=.16, kick=40, wid=.06, yaw=2, rise=.045, crouch=.02, hipyaw=14, tw=30); g.arm = lambda t, o, c, up: (o.__setitem__('R', o['R'] + V(0, .06 * up, -.07 * c)), o.__setitem__('L', o['L'] + V(0, .06 * up, .07 * c)), o.__setitem__('hd', o['hd'] + V(0, 0, 15 * c)))
    Bk = dict(B, step=0); C = [Clip('idle', 2.4, [(0, {})], True, base=B, proc=idle, step=.20), Clip('run', T, [(0, {})], True, base=dict(B, hr=(9, 0, 0), sp=(4, 0, 0), hd=(0, 0, 0), R=(-.31, .02, .10), L=(.31, .02, .10)), proc=g, speed=S, ev=dict(step=[.02, .24]), fps=60)]
    def sp1(t, o): k = ss(.22, .44, t); o['ry'] = np.array([-40 * ss(.02, .2, t) + 400 * k]); 
    AR = dict(R=(-.40, .04, .06), L=(.40, .04, .06), sp=(0, 0, 0))
    C.append(Clip('attack1', .70, [K(0), K(.18, hp=(0, -.12, 0), hr=(6, 0, 0), sp=(8, -10, 0), hd=(0, 30, 0), R=(-.18, -.14, .22), L=(.18, -.14, .22), fr=(-.09, 0, .06), fl=(.09, 0, -.05)), K(.27, AR, hp=(0, .05, 0), fr=(-.06, .05, .03), rr=(40, 0, 0), fl=(.06, .09, .0), rl=(50, 0, 0)), K(.44, AR, hp=(0, .03, 0), hd=(0, 0, 0), fr=(-.08, .0, .05), rr=(0, 0, 0), fl=(.07, .05, .0), rl=(40, 0, 0)), K(.54, B, hp=(0, -.08, 0), hr=(6, 0, 10), hd=(10, 0, -20)), K(.70, B)], base=B, proc=sp1, ev=dict(hit=[.34])))
    C.append(Clip('attack2', .62, [K(0), K(.20, hp=(0, -.05, -.05), hr=(-24, 0, 0), sp=(-20, 0, 0), hd=(-30, 0, 0), R=(-.16, .26, -.02), L=(.16, .28, -.02), er=(-1, 0, 0), el=(1, 0, 0)), K(.30, hp=(0, -.10, .06), hr=(44, 0, 0), sp=(34, 0, 0), hd=(50, 0, 0), R=(-.10, -.16, .34), L=(.10, -.16, .34), fr=(-.07, 0, .14), fl=(.07, 0, -.06)), K(.40, hr=(38, 0, 0), sp=(30, 0, 0), hp=(0, -.10, .05)), K(.62, B)], base=B, ev=dict(hit=[.29])))
    C.append(Clip('hit', .34, [K(0), K(.06, hp=(0, -.05, -.10), hr=(-26, 20, 8), sp=(-30, 24, 10), hd=(-40, 40, 26), R=(-.34, .12, .1), L=(.34, .16, .1)), K(.15, hr=(12, 0, -8), sp=(14, 0, -10), hd=(20, 0, -20)), K(.34, B)], base=B, lag=.5))
    FD = dict(hp=(0, -.52, .02), hr=(8, 30, 0), sp=(96, 0, 6), hd=(140, 20, 30), R=(-.24, .05, .26), L=(.26, .0, .22), fr=(-.16, 0, .22), rr=(-30, -40, 0), fl=(.16, 0, .20), rl=(-30, 44, 0), Rs=1., Ls=1.)
    C.append(Clip('death', .95, [K(0), K(.09, hr=(-20, 0, 10), sp=(-26, 10, 0), hd=(-30, 0, 30), R=(-.32, .22, 0), L=(.32, .24, 0)), K(.20, hp=(0, -.10, 0), sp=(50, 0, 0), hd=(70, 0, 0)), K(.30, hp=(0, -.12, 0), sp=(46, 0, 8)), K(.42, hp=(0, -.42, 0), hr=(10, 14, 0), sp=(70, 0, 6), hd=(100, 10, 10), fr=(-.12, 0, .14), fl=(.12, 0, .12)), K(.58, FD), K(.66, FD, hp=(0, -.50, .02), sp=(88, 0, 4)), K(.74, FD), K(.95, FD)], base=B, ev=dict(step=[.5]), lag=.6))
    C.append(Clip('spawn', 1.1, [K(0, FD), K(.20, FD), K(.32, FD, hp=(0, -.40, 0), sp=(60, 0, 0), hd=(80, 0, 0)), K(.44, FD, hp=(0, -.38, 0), sp=(56, 0, 0), hd=(76, 0, 0), fr=(-.1, 0, .06), fl=(.1, 0, .05)), K(.56, hp=(0, -.05, 0), hr=(0, 0, 0), sp=(30, 0, 0), hd=(60, 0, 0), R=(-.14, -.3, .06), L=(.14, -.3, .06)), K(.74, sp=(26, 0, 0), hd=(56, 0, 0), hp=(0, 0, 0), R=(-.14, -.3, .06), L=(.14, -.3, .06)), K(.82, sp=(-6, 0, 0), hd=(-6, 0, -30)), K(1.1, B)], base=B, ev=dict(burst=[.05]), lag=.4))
    out('paper_doll', sk, hu, P, C, 1024, 1.42, .32)

# ============ 磷火僧：斗笠、锡杖挂磷灯、悬浮长袍 ============
def foxfire_monk():
    sk, hu = humanoid(arm=(.31, .30), fingers=False, neck=1.60, shw=.18, leg=(.98, .53, .09)); hc = V(0, 1.765, .02); G_ = (.35, 1., .30)
    n = 8; 
    for i in range(n): a = 2 * np.pi * i / n; p = lambda t: V(np.sin(a) * lerp(.15, .33, t ** 1.1), lerp(1.06, .06, t), np.cos(a) * lerp(.12, .33, t ** 1.1)); sk.chain(f'rb{i}', 'hips', [p(0), p(.34), p(.67), p(1)], stiff=(.18, .08, .04), drag=.045, rad=.03, grav=.55, group=('r', 'loop'), coll=False)
    for sd, sg in (('l', 1), ('r', -1)): p = lerp(sk.p('foarm_' + sd), sk.p('wrist_' + sd), .3); sk.chain('slv_' + sd, 'foarm_' + sd, [p + V(0, -.05, 0), p + V(sg * .01, -.24, -.03), p + V(sg * .02, -.44, -.05)], stiff=(.08, .04), drag=.05, rad=.02, coll=False)
    CL = MT.cloth('fm_robe', (.40, .345, .30), dark=(.16, .13, .125), lite=(.58, .51, .43), grad=[(0, (.43, .37, .32)), (.55, (.34, .29, .265)), (1, (.10, .17, .115))], dirtk=0, tat=.20, weave=260, wv=1.5, fold=1.25); f0 = MT.MATS['fm_robe']
    def rob(c): o = f0(c); k = ss(.42, .04, c.P[:, 1]) ; d1, d2, _ = worley(c.P, 16., 3); o['emi'] = np.array([.10, .50, .12]) * (k * ss(.25, .0, d2 - d1) * .8 + ss(.14, .02, c.P[:, 1]) * .5)[:, None]; return o
    MT.MATS['fm_robe'] = rob; rob.id = f0.id; KA = MT.cloth('fm_kasa', (.52, .235, .08), dark=(.20, .08, .035), lite=(.58, .34, .15), dirtk=.3, tat=.15, trim=[(0, .012)], trimcol=(.20, .11, .06), weave=240, dy=(.8, 1.4)); LI = MT.cloth('fm_lin', (.07, .075, .07), dirtk=0); BE = MT.flat('fm_bead', (.36, .30, .22), .4, var=.6); IR = MT.metal('fm_iron', (.34, .28, .20), patina=(.14, .26, .19), rough=.5); WO = MT.leather('fm_wood', (.20, .14, .09), rough=.8); GL = MT.flat('fm_glow', (.55, 1., .45), .5, emi=(.45, 1., .35), var=.1); SK = flesh('fm_skin', (.30, .33, .27), (.10, .13, .11), gm=.05, hc=hc, hs=1., eye=(.5, 1., .4)); HAT = mat_hat('fm_hat', hc)
    fh = head_sdf(dict(gaunt=1.2, mouth=1., nose=.5, sockd=.006, neck=.045)); hm = sculpt(lambda P_: smax(fh(P_ - hc), hc[1] - .16 - P_[:, 1], .004), hc - V(.11, .17, .13), hc + V(.11, .14, .13), .009, 420, SK, .8); hm.W = sk.one(len(hm.P), 'head'); P = [hm]
    f = torso_sdf_big(sk); bd = sculpt(f, (-.42, .98, -.2), (.42, 1.66, .2), .0145, 800, CL, .9); bd.v[:] = 0; bd.W = body_w(sk, bd.P, bd); P.append(bd)
    rng = np.random.RandomState(2); a = np.linspace(0, 2 * np.pi, 34, endpoint=False); P.append(ragskirt(sk, [f'rb{i}' for i in range(n)], 0, 2 * np.pi, (.155, .125), (.34, .35), 1.08, .03, 40, 9, CL, LI, 4, .22, pl=(9, .050), closed=True, ylow=.06))
    S, E, W = sk.p('uparm_l'), sk.p('foarm_l'), sk.p('wrist_l'); Q, D = bellsleeve(S, E, W, .078, .115, .36, .25, .80, 8, 14, 1); Q[-1, :, 1] += .06 * np.abs(np.sin(np.arange(14) * 2.3)); m0 = join(shell(Q, .006, CL, LI, closed=True, densin=.4)); m0.v = m0.v * .8
    for sd in 'lr':
        k = m0 if sd == 'l' else m0.mirror(); c = chn(sk, 'slv_' + sd); vv = np.clip((c['pts'][0][1] - k.P[:, 1]) / (c['pts'][0][1] - c['pts'][-1][1]), 0, 1); q = ss(0, .35, vv) * ss(.35, .75, k.v / .8); k.W = skin(sk, k.P, arm_segs(sk, sd)[1:], .10) * (1 - q)[:, None] + cols(sk, k.P, [c['ids']], 'foarm_' + sd, vv, .05, np.zeros(len(k.P))) * q[:, None]; P.append(k)
    ks = strap(lambda q: f(q) - .010, [V(.12, 1.56, .0), V(.05, 1.42, .13), V(-.11, 1.16, .11), V(-.16, 1.10, -.02), V(-.05, 1.22, -.13), V(.10, 1.50, -.10)], .20, .010, .002, 24, KA, closed=True, cross=5, dens=.9); ks.W = body_w(sk, ks.P); P.append(ks)
    for i in range(15): t = i / 15 * 2 * np.pi; p = onto(f, [V(np.sin(t) * .13, 1.60 - .10 * (1 + np.cos(t)) , np.cos(t) * .12)], .024)[0]; b = ball(p, .030 if i else .042, BE, 6, 3, dens=.8); b.W = sk.one(len(b.P), 'chest'); P.append(b)
    ha = lathe([(.385, -.075), (.395, -.068), (.27, .015), (.14, .095), (.035, .165), (0, .172)], 18, HAT, 1.0, 50); hi = lathe([(0, .150), (.14, .080), (.27, .002), (.385, -.075)], 18, HAT, .4, 60); hat = join([ha, hi]).tf(rot('x', 8), hc + V(0, .055, 0)); hat.W = sk.one(len(hat.P), 'head'); P.append(hat)
    for sg in (1, -1): r = ribbon([hc + V(sg * .085, .03, .03), hc + V(sg * .078, -.06, .05), hc + V(sg * .01, -.135, .06)], .014, 5, KA, up=(0, 0, 1), cross=2); r.W = sk.one(len(r.P), 'head'); P.append(r)
    for sd in 'lr': h = sculpt(hand_sdf(sk, sd, 1.1, .02, .9), sk.p('wrist_' + sd) - .1 + V(0, -.08, .0), sk.p('wrist_' + sd) + V(.2, .1, .15) if sd == 'l' else sk.p('wrist_' + sd) + .14, .010, 240, SK, .8) if False else None
    for sd in 'lr':
        W_ = sk.p('wrist_' + sd); F_ = sk.R[sk.i('hand_' + sd)][:, 2]; h = sculpt(hand_sdf(sk, sd, 1.1, .02, .9), W_ + F_ * .08 - .16, W_ + F_ * .08 + .16, .010, 260, SK, .8); h.W = hand_w(sk, sd, h.P, 1.1); P.append(h)
    st = [tube([V(0, y, 0) for y in (-.95, -.4, .1, .62, .70)], [.014, .016, .015, .016, .018], 6, WO), lathe([(0, .68), (.030, .70), (.022, .74), (.012, .76)], 8, IR)]; a = np.linspace(-.35 * np.pi, 1.35 * np.pi, 13); st.append(tube([V(0, .885 + np.sin(x) * .125, np.cos(x) * .115) for x in a], np.full(13, .012), 5, IR)); st.append(tube([V(0, 1.0, 0), V(0, 1.05, 0), V(0, 1.11, 0)], [.016, .020, .001], 6, IR))
    for s_ in (1, -1): a = np.linspace(0, 2 * np.pi, 9); st.append(tube([V(np.sin(x) * .04, .80 + np.cos(x) * .042, s_ * .105) for x in a], np.full(9, .0055), 4, IR))
    L = V(0, .83, .20); st += [tube([V(0, .93, .10), V(0, .96, .15), V(0, .92, .20)], [.007] * 3, 4, IR), lathe([(0, .075), (.050, .055), (.058, .045), (.035, .045)], 6, IR, 1., 30).tf(t=L), lathe([(.036, -.045), (.046, -.01), (.042, .035), (.036, .045)], 6, GL, 1., 30).tf(t=L), lathe([(.0, -.075), (.040, -.060), (.050, -.045), (.036, -.045)], 6, IR, 1., 30).tf(t=L)]
    P.append(onbone(sk, join(st), 'hand_r'))
    B = dict(hp=(0, .14, 0), hr=(5, -10, 0), sp=(6, -4, 0), hd=(8, 0, 0), R=(-.30, -.20, .30), B=(-.05, 1., .10), E=(.1, -.10, 1.), Rw=1., gr=1., slip=1., L=(.09, -.13, .33), Lw=1., Lf=(-.15, 1., .15), Lt=(-.75, .1, -.65), gl=.05, Rs=.5, Ls=.5, fr=(-.10, .22, -.12), rr=(50, -10, 0), fl=(.10, .20, -.02), rl=(46, 10, 0), er=(-.9, -.4, -.2), el=(.9, -.4, -.1))
    def hov(T, a=1.):
        def f_(t, o): y = .035 * sin(t, T) * a; o['hp'] += V(.012 * sin(t, T, .2), y, 0); o['fr'] += V(0, y, 0); o['fl'] += V(0, y, 0); o['sp'] += V(-2 * sin(t, T, -.08), 2 * sin(t, T, .2), 0); o['hd'] += V(3 * sin(t, T, -.2), 5 * sin(t, T, .1), 3 * sin(t, T, .3)); o['R'] += V(0, .012 * sin(t, T, -.12), 0); o['L'] += V(0, .012 * sin(t, T, -.18), 0); o['B'] += V(.03 * sin(t, T, .1), 0, .05 * sin(t, T, .3))
        return f_
    S = 2.4; C = [Clip('idle', 3.0, [(0, {})], True, base=B, proc=hov(3.0), wind=(.5, 1.6, .3)), Clip('run', 1.2, [(0, {})], True, base=dict(B, hr=(20, -8, 0), sp=(8, -2, 0), hd=(6, 0, 0), B=(-.12, 1., -.38), E=(.1, .38, 1.), fr=(-.10, .26, -.34), fl=(.10, .24, -.26), rr=(66, -8, 0), rl=(64, 8, 0)), proc=hov(1.2, .8), vel=lambda t: V(0, 0, 3.4), speed=S, wind=(0, 1., 0))]
    W1 = dict(hp=(0, .22, -.08), hr=(-6, -34, 0), sp=(-10, -24, 0), hd=(-2, 0, 0), cr=(14, -10), R=(-.36, .10, -.06), B=(-.10, .95, -.45), E=(.0, .45, .95), L=(.12, -.05, .46), Lf=(0, .9, .5)); W2 = dict(hp=(0, .06, .12), hr=(16, 26, 0), sp=(18, 18, 0), hd=(6, 0, 0), cr=(2, 20), R=(-.10, -.10, .50), B=(.0, .42, .95), E=(.0, -.95, .42), L=(.34, -.24, -.02), Lf=(.5, -.2, .4), Lt=(0, .6, .6))
    C.append(Clip('attack1', 1.10, [K(0), K(.40, W1), K(.50, W1, hp=(0, .23, -.09)), K(.60, W2), K(.76, W2, R=(-.10, -.12, .49)), K(1.10, B)], base=B, ev=dict(hit=[.59]), lag=1.4, wind=(0, 1.6, 0)))
    U = dict(hp=(0, .34, 0), hr=(-6, 0, 0), sp=(-16, 0, 0), hd=(-20, 0, 0), cr=(20, 0), cl=(20, 0), R=(-.20, .36, .16), B=(.05, 1., .1), E=(0, -.1, 1.), L=(.30, .26, .14), Lf=(.4, .9, .1), Lt=(-.6, .3, .6))
    C.append(Clip('attack2', 1.40, [K(0), K(.34, hp=(0, .04, 0), hr=(12, 0, 0), sp=(20, 0, 0), hd=(20, 0, 0)), K(.62, U), K(.95, U, hp=(0, .37, 0)), K(1.40, B)], base=B, ev=dict(hit=[.66]), lag=1.4, wind=(0, 4., 0)))
    C.append(Clip('hit', .42, [K(0), K(.07, hp=(0, .12, -.12), hr=(-14, 18, 0), sp=(-14, 22, 0), hd=(-20, 24, 14), R=(-.40, -.16, .20), B=(-.4, 1., .1), L=(.36, -.10, .24), Lw=.3), K(.42, B)], base=B))
    X = dict(hp=(0, -.80, .04), hr=(20, 0, 0), sp=(66, 0, 10), hd=(80, 0, 20), cr=(-10, 10), cl=(-10, 10), R=(-.34, -.44, .24), B=(-.55, .08, .85), E=(0, -1, .1), L=(.26, -.46, .20), Lw=0., gl=.4, fr=(-.12, .02, -.36), rr=(88, -10, 0), fl=(.12, .02, -.30), rl=(88, 10, 0))
    C.append(Clip('death', 1.5, [K(0), K(.12, hp=(0, .20, -.10), hr=(-16, 0, 0), sp=(-26, 0, 0), hd=(-36, 0, 0), cr=(16, 0), R=(-.44, .02, .16), L=(.44, .06, .14), Lw=.2), K(.42, hp=(0, .16, -.08), sp=(-20, 0, 0)), K(.80, X, hp=(0, -.62, .02), sp=(40, 0, 4), hd=(50, 0, 6)), K(1.0, X), K(1.5, X, hp=(0, -.82, .04))], base=B, ev=dict(step=[.8]), lag=1.2))
    C.append(Clip('spawn', 1.4, [K(0, X), K(.3, X), K(.85, hp=(0, .30, 0), hr=(-4, 0, 0), sp=(-12, 0, 0), hd=(-10, 0, 0), R=(-.36, .0, .2), L=(.36, .0, .2)), K(1.4, B)], base=B, ev=dict(burst=[.05]), lag=1.4, wind=(0, 5., 0)))
    out('foxfire_monk', sk, hu, P, C, 1024, 2.1, .42)
def torso_sdf_big(sk):
    from hero_geo import torso_sdf
    S, E = sk.p('uparm_l'), sk.p('foarm_l')
    def f(Q): P = mirX(Q); d = ell(P, (0, 1.38, .0), (.165, .21, .12)); d = smin(d, ell(P, (0, 1.12, 0), (.145, .19, .115)), .06); d = smin(d, path(P, [(0, 1.565, -.02), (.10, 1.550, -.015), S], [.062, .060, .066], .03), .035); return smin(d, cap(P, S, lerp(S, E, .5), .070, .070), .03)
    return f
def mat_hat(name, hc, seed=85):
    def f(c):
        q = c.P - hc; a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2]); x = r / .016; w = np.sin(a * 60) * np.sign(np.sin(x * np.pi)); st = np.abs(np.sin(x * np.pi)); n = fbm(c.P, 8., 4, seed); b = np.array([.50, .39, .22]) * (.62 + .30 * st + .16 * w)[:, None]; b = mix(b, (.17, .13, .08), ss(-.15, .6, n) * .45); ry = np.abs(((a / (2 * np.pi) * 11) % 1) - .5) * 2; b = b * (1 - .28 * ss(.90, .97, ry))[:, None]; b = b * (1.12 - .5 * ss(.05, .38, r))[:, None]; tr = ss(.38, .44, fbm(np.stack([a * 2.6, r * 5, r * 0], 1), 1.6, 4, seed + 4) + .35 * ss(.25, .38, r)); b = mix(b, (.045, .035, .03), tr); rim = ss(.355, .37, r); b = mix(b, (.22, .13, .07), rim); return dict(col=b, rough=np.full(c.n, .88), h=st * .0015 + w * .0008 - tr * .003)
    return MT.reg(name, f)
ALL = dict(walking_corpse=walking_corpse, hungry_ghost=hungry_ghost, paper_doll=paper_doll, foxfire_monk=foxfire_monk)
