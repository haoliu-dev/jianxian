"""体修(不动金刚寺外门)：魁梧半裸、巨念珠、缠布、灯笼裤。 run.sh hero_monk.py [--fast]"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np
from hero_geo import *
from hero_talisman import bar
from mon_geo import nudemesh, ball
from fx.mats import KEY, CLOUD, motif, band
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; FAST = '--fast' in A
C0 = V(0, 1.765, .018); HS = 1.10
def rig_m():
    sk, hu = humanoid(shw=.232, hipw=.112, arm=(.315, .285), leg=(.98, .52, .095), neck=1.60, handscale=1.22)
    a0 = 38; angs = R2(np.linspace(a0, 360 - a0, 8)); sk.angs = angs; prof = lambda a, t: skirt([a], (.195, .160), (.31, .33), 1.05, .34, nv=101, pleat=(1, 0), flare=1.0)[int(round(t * 100)), 0]
    for i, a in enumerate(angs): sk.chain(f'skirt{i}', 'hips', [prof(a, t) for t in (.05, .50, 1.)], stiff=(.22, .10), drag=.035, rad=.055, group=('sk', 'open'))
    sk.chain('tab', 'hips', [V(0, 1.02, .165), V(0, .78, .235), V(0, .55, .25), V(0, .34, .25)], stiff=(.22, .10, .06), drag=.035, rad=.03)
    sk.chain('sash', 'hips', [V(-.16, 1.03, .10), V(-.23, .86, .13), V(-.25, .68, .14), V(-.255, .48, .14)], stiff=(.2, .08, .04), drag=.06, rad=.02)
    for sd, sg in (('l', 1), ('r', -1)): sk.chain('pd_' + sd, 'chest', [V(sg * .20, 1.60, -.14), V(sg * .42, 1.66, -.27), V(sg * .58, 1.50, -.33), V(sg * .62, 1.26, -.34), V(sg * .60, 1.02, -.36)], stiff=(.35, .12, .06, .04), drag=.05, rad=.03, grav=.45)
    sk.chain('beads', 'chest', [V(0, 1.50, .175), V(0, 1.39, .190), V(0, 1.27, .185)], stiff=(.25, .10), drag=.03, rad=.045)
    for sd in 'lr': sk.caps += [('thigh_' + sd, None, sk.p('shin_' + sd), .125, .115), ('shin_' + sd, None, sk.p('foot_' + sd), .10, .06)]
    sk.caps += [('spine', None, V(0, 1.48, 0), .15, .165), ('hips', None, V(0, 1.10, 0), .155, .15)]
    sk.caps = [(b, e, r, r2) for b, _, e, r, r2 in sk.caps]; return sk, hu
def muscle(sk):
    U, E, W = sk.p('uparm_l'), sk.p('foarm_l'), sk.p('wrist_l'); H = [hand_sdf(sk, sd, 1.22, 0., 1.22) for sd in 'lr']; f0 = head_sdf(dict(jaw=1.06, chin=1.12, cheek=1.05, full=.75, nose=1.12, brow=1.35, lip=.95, eye=.0140, lid=.0012, smile=-.0018, neck=.066, ear=1.12))
    def torso(P, fine=False):
        Q = mirX(P); y = P[:, 1]; d = ell(Q, (0, 1.41, -.010), (.205, .19, .140)); d = smin(d, ell(Q, (.092, 1.460, .080), (.108, .080, .060)), .025); d = smin(d, ell(Q, (.135, 1.36, -.055), (.095, .19, .080)), .05); d = smin(d, ell(Q, (0, 1.17, .008), (.165, .17, .125)), .06); d = smin(d, ell(Q, (0, 1.02, -.004), (.172, .11, .130)), .05)
        d = smin(d, path(Q, [(.02, 1.665, -.030), (.11, 1.605, -.030), U + V(-.03, .045, 0)], [.062, .066, .060], .03), .045); d = smin(d, ell(Q, U + V(.012, .000, .0), (.090, .096, .092)), .035)
        up = unit(E - U); s = V(0, 0, 1); d = smin(d, path(Q, [U + up * .04, lerp(U, E, .50) + V(0, 0, .010), E], [.068, .068, .050], .02), .025); d = smin(d, path(Q, [E, lerp(E, W, .30) + V(.006, 0, 0), lerp(E, W, .62), W], [.050, .064, .052, .040], .02), .02)
        if fine:
            ax = np.abs(P[:, 0]); z = P[:, 2]; fr = ss(.03, .08, z); ab = ss(1.05, 1.10, y) * (1 - ss(1.33, 1.38, y)) * (1 - ss(.075, .10, ax)) * fr; g = np.exp(-(ax / .009) ** 2) + np.exp(-((ax - .078) / .010) ** 2) * .8 + np.maximum(0, np.cos((y - 1.105) * 2 * np.pi / .078)) ** 10 * .9; d = d + ab * np.clip(g, 0, 1.2) * .0075
            d = d + np.exp(-(ax / .010) ** 2) * ss(1.36, 1.42, y) * (1 - ss(1.53, 1.57, y)) * fr * .012; pl = 1.392 + .10 * np.clip(ax - .05, 0, 1) - .3 * np.clip(ax - .14, 0, 1) ** 1.; d = d + np.exp(-((y - pl) / .010) ** 2) * (ax < .20) * ss(.02, .05, z) * .0065; se = ss(1.22, 1.26, y) * (1 - ss(1.38, 1.41, y)) * ss(.115, .14, ax) * (1 - ss(.19, .21, ax)) * ss(-.02, .02, z); d = d + se * .004 * np.sin((y - ax * .7) * 2 * np.pi / .050)
            bk = ss(-.02, -.06, z); d = d + bk * np.exp(-(ax / .014) ** 2) * ss(1.05, 1.12, y) * (1 - ss(1.60, 1.66, y)) * .013; d = d + bk * np.exp(-((y - 1.50 + ax * .55) / .014) ** 2) * ss(.03, .05, ax) * (1 - ss(.17, .20, ax)) * .006
            t = (Q - U) @ unit(E - U); q = np.linalg.norm(Q - U - t[:, None] * up, axis=1); d = d + np.exp(-((t - .105) / .012) ** 2) * (q < .12) * (Q[:, 0] > .2) * .006      # 三角肌止点
        return d
    def body(P, fine):
        d = torso(P, fine)
        for h in H: d = smin(d, h(P), .014)
        return smin(d, f0((P - C0) / HS) * HS, .03)
    return torso, (lambda P: smax(body(P, False), .99 - P[:, 1], .01)), (lambda P: smax(body(P, True), .99 - P[:, 1], .01))
def paint(c, q, b):
    # 戒疤 + 肩背云龙刺青 + 旧刀疤
    P = c.P; n = fbm(P, 60., 2, 4)
    for i, x in enumerate((-.020, 0, .020)):
        for z in (.028, .048, .068): e = np.hypot(q[:, 0] - x, q[:, 2] - z); b = mix(b, (.93, .74, .60), ss(.0055, .0035, e) * (q[:, 1] > .08) * .9)
    sh = ss(.02, .10, fbm(P, 9., 3, 8) + .08); m = np.zeros(c.n); u = P[:, 0] / .15; v = P[:, 1] / .15; bk = P[:, 2] < -.02; m = np.where(bk, motif(CLOUD, u, v), 0) * ss(1.18, 1.26, P[:, 1]) * (1 - ss(1.60, 1.64, P[:, 1])); L = P[:, 0] > .19; m = np.maximum(m * (np.abs(P[:, 0]) < .3), motif(CLOUD, P[:, 2] / .12 + P[:, 0] * 2, P[:, 1] / .12) * L * ss(1.24, 1.30, P[:, 1])); b = mix(b, (.10, .13, .15), m * .62 * (1 - .5 * np.clip(n, 0, 1)))
    s = np.abs((P[:, 0] - .02) * .55 + (P[:, 1] - 1.42) * .8); sc = ss(.0045, .001, s) * (np.abs(P[:, 0] + .05) < .10) * (P[:, 2] > .06); b = mix(b, (.72, .42, .34), sc * .8)
    beard = ss(-.050, -.066, q[:, 1] - np.abs(q[:, 0]) * .28) * (q[:, 2] > -.005) * (np.linalg.norm(q, axis=1) < .16) * (np.abs(q[:, 1] + .0725) > .008 + (np.abs(q[:, 0]) > .022) * -.01) * (q[:, 1] > -.14); return mix(b, (.10, .075, .065), np.clip(beard, 0, 1) * (.55 + .4 * n))
def pants(sk, m, tris=760):
    def f(P):
        Q = mirX(P); H, K, A_ = sk.p('thigh_l'), sk.p('shin_l'), sk.p('foot_l'); d = ell(Q, (0, 1.00, 0), (.170, .10, .128)); d = smin(d, path(Q, [H, lerp(H, K, .45) + V(.012, 0, 0), K + V(.012, 0, .01), lerp(K, A_, .30), lerp(K, A_, .50)], [.090, .118, .112, .112, .062], .03), .03); w = .006 * np.sin(np.arctan2(Q[:, 2], Q[:, 0] - .13) * 7 + Q[:, 1] * 9) * ss(.9, .7, Q[:, 1]); return smax(d + w, .30 - Q[:, 1], .01)
    leg = sculpt(f, (-.36, .27, -.24), (.36, 1.13, .24), .015, tris, m, .8); leg.W = smoothW(leg, skin(sk, leg.P, [('hips', V(0, 1.02, 0), V(0, 1.08, 0), .16)] + [(b, a, e, r) for b, a, e, r in leg_segs(sk, 'l')[1:3] + leg_segs(sk, 'r')[1:3]], .10), 3); return leg
def necklace(sk, f, mat, r=.036, n=17, cord=None, low=1.335, big=None):
    """巨念珠：绕颈坠胸"""
    o = []; L = [V(0, low, .17), V(.075, low + .055, .16), V(.135, low + .165, .11), V(.150, 1.60, .02), V(.105, 1.635, -.08), V(0, 1.615, -.13)]; L = L + [p * V(-1, 1, 1) for p in L[-2:0:-1]]; C = onto(f, catmull(np.array(L + L[:1]), np.linspace(0, 1, 240)), r * .85, 8); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); n = int(d[-1] / (r * 1.98)); C = np.stack([np.interp(np.arange(n) / n * d[-1], d, C[:, i]) for i in range(3)], 1)
    for k, p in enumerate(C):
        g = k == 0 and big; m = ball(p - V(0, r * .4, 0) * bool(g), r * (1.35 if g else 1.), big if g else mat, 7, 3, dens=1.2); w = .55 * ss(1.50, 1.36, p[1]) * (p[2] > 0); m.W = np.zeros((len(m.P), sk.n)); m.W[:, sk.i('chest')] = 1 - w; m.W[:, sk.i('beads_0')] = w; o.append(m)
    return o
def rope(sk, f, mat, y=1.045, w=.05, off=.006, n=18, th=.016): s = strap(f, [V(np.sin(a) * .2, y, np.cos(a) * .16) for a in np.linspace(0, 2 * np.pi, 12, endpoint=False)], w, th, off, n, mat, cross=4, closed=True, dens=1.2); s.W = skin(sk, s.P, torso_segs(sk)[:3], .08); return s
def tails(sk, m, w=.07, name='sash'):
    p = chn_(sk, name)['pts']; o = []
    for dx, l in ((0, 1.), (.045, .8)): o.append(cw(sk, ribbon([p[0] + V(dx * .5, 0, .02), lerp(p[0], p[1], l) + V(dx, 0, .02), lerp(p[1], p[2], l) + V(dx * 1.3, 0, .015), lerp(p[2], p[3], l) + V(dx * 1.5, .0, .02)], w, 7, m, taper=(.6, 1, 1, 1.15), up=(.35, 0, 1), bow=.006), name, 'hips', .06))
    kn = tube([p[0] + V(-.02, .03, .015), p[0] + V(.01, .005, .045), p[0] + V(.05, -.01, .03)], [.016, .032, .016], 7, m); kn.W = sk.one(len(kn.P), 'hips'); return o + [kn]
def chn_(sk, n): return next(c for c in sk.chains if c['name'] == n)
def kasaya(sk, f, mo, mi, rich=False):
    """偏袒右肩：斜披宽帛，自左肩绕右肋"""
    pts = [V(.13, 1.62, .02), V(.10, 1.52, .13), V(-.02, 1.36, .16), V(-.16, 1.20, .10), V(-.20, 1.16, -.03), V(-.08, 1.28, -.16), V(.08, 1.48, -.16), V(.15, 1.61, -.07)]; s = strap(f, pts, .20, .016, .008, 26, mo, cross=6, closed=True, dens=1.1); s.W = body_w(sk, s.P); W_ = .2; s.x['hem'] = np.minimum(s.v, 1 - s.v) * W_; s.x['along'] = s.uv[:, 0]; return [s]
def shield(sk, mat, R=(.165, .135, .165), rows=3, **k): return pauldron(sk, mat, rows, R, k.pop('tilt', 34), flare=k.pop('flare', .02), c0=k.pop('c0', (.0, .015, 0)), **k)
def wraps(sk, m, k=1.): return both(sk, bracer(sk, .068 * k, .050 * k, m, a=.10, b=1.04, n=7, nu=10, bulge=[-.006, .004, .003, .005, .002, .003, -.002]), foarmw(sk))
def feet(sk, m, shaft, tris=420, r=.066): return boots(sk, m, tris=tris, shaft=shaft, r=r, s=1.16, curl=.006)
def shinwrap(sk, m, n=3):
    o = []; f2 = boot_sdf(sk, 'l', 1.16, .006, .36, .066)
    for y in np.linspace(.17, .33, n): c = lerp(sk.p('foot_l'), sk.p('shin_l'), (y - .095) / .425); o.append(strap(f2, [c + V(np.sin(a) * .08, .014 * np.sin(a + y * 30), np.cos(a) * .08) for a in np.linspace(0, 6.283, 8, endpoint=False)], .034, .008, .001, 9, m, closed=True, cross=3))
    return both(sk, join(o), lambda q, sd: sk.one(len(q.P), 'shin_' + sd))
def headband(m, y=.045, w=.030, th=.008, r=(.0835, .1035)): a = np.linspace(0, 2 * np.pi, 16, endpoint=False); Q = np.array([[C0 + V(np.sin(t) * (r[0] + e), y + dy + .016 * np.cos(t), np.cos(t) * (r[1] + e) - .012) * HS for t in a] for dy, e in ((-w * .5, -.004), (-w * .42, th), (w * .42, th * .8), (w * .5, -.004))]); return grid(Q, m, 1.4, True, False, 50)
def coatm(sk, mo, mi, hem, yh, **k): return coat(sk, mo, mi, hem, top=(.196, .160), y=1.06, yh=yh, a0=k.pop('a0', 40), nu=k.pop('nu', 32), nv=k.pop('nv', 6), flare=1.0, **k)
def tabm(sk, mo, mi, w, **k): return panel(sk, 'tab', 'hips', chn_(sk, 'tab')['pts'], w, mo, mi, nv=7, **k)
def tier1(sk, f):
    B = MT.cloth('n1_coat', (.36, .25, .13), dark=(.15, .10, .055), lite=(.55, .42, .26), trim=[(.0, .010)], trimcol=(.20, .13, .08), dirtk=.8, tat=.14, dy=(.2, .9), fold=1.3, weave=240, wv=1.8); Li = MT.cloth('n1_lin', (.17, .12, .08), dirtk=.5); Ro = MT.leather('n1_rope', (.44, .35, .22), wrap=.014, rough=.9); MT.leather('n1_wrap', (.50, .44, .35), seed=23, wrap=.022, rough=.88, dirtk=.25); WB = MT.flat('n1_bead', (.20, .085, .045), .42, 0., var=.5); Re = MT.cloth('n1_red', (.40, .085, .055), dirtk=.2, tat=.05); MT.leather('n1_straw', (.42, .33, .18), wrap=.012, rough=.9)
    rng = np.random.RandomState(5); rg = rng.rand(64); cut = lambda a: np.interp(a, np.linspace(0, 6.3, 64), rg) * .13 - .02
    r = [coatm(sk, B, Li, (.30, .32), .55, cut=cut, pl=(8, .024)), tabm(sk, B, Li, .20, taper=(.9, 1., .9)), rope(sk, f, Ro, 1.06, .075, th=.022)] + tails(sk, Re, .06)
    sh = necklace(sk, f, WB, .036, 17)
    br = wraps(sk, M_('n1_wrap')); bt = feet(sk, M_('n1_straw'), .12, 300) + shinwrap(sk, M_('n1_wrap'), 4); hb = headband(Re, .040, .032); hb.W = sk.one(len(hb.P), 'head')
    return dict(robe=join(r), shoulder=join(sh), bracer=join(br), boots=join(bt), crown=hb)
def tier2(sk, f):
    B = MT.cloth('n2_coat', (.42, .075, .05), dark=(.17, .025, .02), lite=(.62, .17, .10), grad=[(0, (.42, .075, .05)), (.6, (.34, .055, .04)), (1, (.14, .03, .03))], trim=[(0, .008), (.014, .062)], trimcol=(.62, .47, .24), artcol=(.13, .03, .025), dirtk=.35, dy=(.2, .7), weave=420); D = MT.cloth('n2_kas', (.42, .075, .05), dark=(.17, .025, .02), lite=(.62, .17, .10), trim=[(.004, .030)], trimcol=(.62, .47, .24), artcol=(.13, .03, .025), dirtk=.1, weave=420, stripes=(.12, (.20, .04, .03), .55)); Li = MT.cloth('n2_lin', (.12, .08, .065), dirtk=.3)
    I = MT.metal('n2_iron', (.24, .235, .24), rough=.42, wear=(.78, .73, .64), plate=(.05, .05, 1)); Br = MT.metal('n2_brass', (.62, .45, .20), rough=.38, art=CLOUD, arts=.05, artd=.0014, wear=(.98, .84, .52)); Le = MT.leather('n2_leath', (.105, .07, .055), wear=(.4, .28, .18)); Bd = MT.flat('n2_bead', (.055, .045, .045), .28, 0., var=.4); J = MT.flat('n2_amber', (.75, .30, .07), .25, 0., emi=(.35, .10, .015)); MT.leather('n2_wrap', (.15, .11, .095), seed=23, wrap=.020, rough=.8, dirtk=.2)
    r = [coatm(sk, B, Li, (.33, .36), .42, pl=(9, .028), nu=34), tabm(sk, B, Li, .23, taper=(.85, 1., 1.1), pointed=.06), rope(sk, f, Le, 1.06, .095, th=.014)] + kasaya(sk, f, D, Li); bk = lathe([(.056, -.010), (.060, .0), (.050, .014), (.030, .026), (0, .030)], 14, Br).tf(rot('x', 82)).tf(t=V(0, 1.065, .155)); bk.W = sk.one(len(bk.P), 'hips'); r += [bk] + tails(sk, Le, .05)
    p = shield(sk, I, (.150, .125, .150), 3, flare=.024, scal=.05, matin=Le); w = padw(sk, .5); q = p.mirror(); q.W = w(q, 'r'); st = strap(f, [V(-.17, 1.61, .0), V(-.08, 1.47, .15), V(.12, 1.30, .14), V(.20, 1.27, -.02), V(.06, 1.42, -.17), V(-.13, 1.58, -.12)], .036, .009, .012, 16, Le, cross=3, closed=True); st.W = body_w(sk, st.P); bs = ball(sk.p('uparm_r') + V(-.10, .10, 0), .032, Br, 9, 4); bs.W = w(bs, 'r'); sh = necklace(sk, f, Bd, .038, 16, big=J) + [q, bs, st]
    br = wraps(sk, M_('n2_wrap')) + both(sk, join([armplate(sk, I, .12, .56, .078, .068, flare=.006, arc=(-85, 85)), armplate(sk, Br, .50, .94, .070, .058, flare=.006, arc=(-80, 80))]), foarmw(sk)); f2 = boot_sdf(sk, 'l', 1.16, .006, .36, .066); from hero_sword import greave; bt = feet(sk, Le, .36, 420) + greavem(sk, I)
    a = [headband(Br, .042, .024, .010)]; hb = join(a + [ball(C0 + V(0, .062, .106) * HS, .014, J, 7, 3)]); hb.W = sk.one(len(hb.P), 'head'); return dict(robe=join(r), shoulder=join(sh), bracer=join(br), boots=join(bt), crown=hb)
def greavem(sk, m):
    A_, K_ = sk.p('foot_l'), sk.p('shin_l'); n, nu = 5, 7; Q = np.zeros((n, nu, 3)); g = R2(np.linspace(-80, 80, nu))
    for i, t in enumerate(np.linspace(.14, .96, n)): c = lerp(A_, K_, t) + V(0, .04 * (i == n - 1), .004); r = lerp(.066, .098, t) + .016 * (i == n - 1); Q[i] = c + np.stack([np.sin(g) * r, 0 * g, np.cos(g) * (r + .012 * np.exp(-(g / .25) ** 2))], 1)
    return both(sk, join(shell(Q, .009, m, m, densin=.3, dens=1.3)), lambda q, sd: sk.one(len(q.P), 'shin_' + sd))
def tier3(sk, f):
    B = MT.cloth('n3_coat', (.075, .06, .07), grad=[(0, (.075, .06, .07)), (.45, (.12, .05, .05)), (1, (.55, .15, .05))], trim=[(0, .010), (.016, .080)], trimcol=(.86, .64, .28), artcol=(.12, .035, .03), dirtk=0, weave=520, motifs=(.12, (.62, .42, .18), .5), rough=.7); Li = MT.cloth('n3_lin', (.50, .10, .05), dirtk=0); G = MT.metal('n3_gold', (.84, .56, .23), rough=.40, art=CLOUD, arts=.055, artd=.0022, wear=(1., .88, .56), dark=(.24, .07, .03), emi=(1., .34, .05)); P_ = MT.metal('n3_scale', (.78, .51, .20), rough=.38, plate=(.040, .046, 1), dark=(.16, .06, .035), wear=(1., .87, .56)); Le = MT.leather('n3_leath', (.085, .055, .05), wear=(.4, .26, .15)); J = MT.flat('n3_gem', (1., .50, .14), .25, 0., emi=(1., .40, .07)); Bd = MT.flat('n3_bead', (.78, .30, .07), .25, 0., var=.4, emi=(.55, .16, .02)); Rb = MT.cloth('n3_rib', (.60, .12, .05), lite=(.9, .34, .12), trim=[(.0, .012)], trimcol=(.9, .68, .3), dirtk=0); MT.leather('n3_wrap', (.42, .07, .045), seed=23, wrap=.020, rough=.7, dirtk=0)
    r = [coatm(sk, B, Li, (.36, .39), .33, pl=(9, .030), nu=36, nv=7), tabm(sk, B, Li, .25, taper=(.85, 1., 1.15), pointed=.08), rope(sk, f, P_, 1.07, .12, th=.018, n=20)]; bl = join([lathe([(.080, -.012), (.086, .0), (.078, .012), (.050, .022), (.028, .036), (0, .040)], 16, G).tf(rot('x', 82)).tf(t=V(0, 1.075, .165)), ball(V(0, 1.080, .205), .022, J, 8, 3)] + [bevelbox((sg * .125, 1.07, .125), (.030, .046, .012), .008, rot('y', sg * 38), G, 1.4) for sg in (1, -1)]); bl.W = sk.one(len(bl.P), 'hips'); r += [bl] + tails(sk, Li, .06)
    S = sk.p('uparm_l') + V(0, .02, 0); p = [shield(sk, P_, (.175, .145, .175), 4, flare=.040, scal=.06, matin=Le, arc=(-108, 108))]; hd = S + V(.095, .125, .02); R_ = rot('z', -34)        # 狮首吞肩
    p += [ball(hd, .066, G, 10, 5, .92), ball(hd + R_ @ V(.045, -.010, .045), .034, G, 7, 4)] + [ball(hd + R_ @ V(.030, .034, z), .0125, J, 6, 3) for z in (.052, .012)] + [tube([hd + R_ @ V(x0, .03, z0), hd + R_ @ V(x0 * 1.6 + .01, .085, z0 * 1.7), hd + R_ @ V(x0 * 1.5 + .03, .155, z0 * 2.3)], [.018, .013, .001], 5, G) for x0, z0 in ((.0, .055), (.0, -.055), (-.045, .022), (-.045, -.022))] + [tube([S + V(.19, -.02 - .02 * k, z), S + V(.255, .0 - .03 * k, z * 1.3), S + V(.30, .055 - .03 * k, z * 1.6)], [.020, .014, .001], 5, G) for k, z in enumerate((.07, 0, -.07))]
    sh = necklace(sk, f, Bd, .041, 15, big=J) + both(sk, join(p), padw(sk, .5)); st = strap(f, [V(.17, 1.61, .0), V(.08, 1.47, .15), V(-.12, 1.30, .14), V(-.20, 1.27, -.02), V(-.06, 1.42, -.17), V(.13, 1.58, -.12)], .045, .010, .010, 16, Le, cross=3, closed=True); st.W = body_w(sk, st.P); s2 = st.mirror(); s2.W = body_w(sk, s2.P); sh += [st, s2]
    for sd, sg in (('l', 1), ('r', -1)): p_ = chn_(sk, 'pd_' + sd)['pts']; m = ribbon([p_[0], *p_[1:]], .13, 12, Rb, taper=(.45, 1, 1, .9, .55), up=(0, .3, -1), bow=.012, cross=4); m.x['hem'] = np.minimum(m.u, 1 - m.u) * .13; m.x['along'] = m.uv[:, 1]; sh.append(cw(sk, m, 'pd_' + sd, 'chest', .05))
    br = wraps(sk, M_('n3_wrap')) + both(sk, join([armplate(sk, P_, .08, .50, .084, .072, flare=.010, arc=(-95, 95)), armplate(sk, G, .44, .95, .076, .062, flare=.010, arc=(-90, 90))]), foarmw(sk)); bt = feet(sk, Le, .36, 420) + greavem(sk, G)
    o = [headband(G, .042, .030, .010)]
    for k, a in enumerate(R2(np.array([0, 38, -38, 76, -76]))):        # 五佛冠叶
        h = .125 - .018 * abs(k // 2 + k % 2); n = 5; q = [[C0 + rot('y', np.degrees(a)) @ V(u * .034 * np.sin(np.pi * (.20 + .80 * t)) ** .7 * 1.05 if t < 1 else u * .002, .056 + h * t, .0) * HS + V(np.sin(a) * (.0935 + .022 * t), 0, np.cos(a) * (.112 + .022 * t) - .012) * HS for u in (-1, 0, 1)] for t in np.linspace(0, 1, n)]; o += shell(np.array(q), .007, G, G, dens=1.4)
        o.append(ball(C0 + V(np.sin(a) * .106, .095, np.cos(a) * .124 - .012) * HS, .011, J, 6, 3))
    m = join(o); m.W = sk.one(len(m.P), 'head'); return dict(robe=join(r), shoulder=join(sh), bracer=join(br), boots=join(bt), crown=m)
def build(fast=False):
    sk, hu = rig_m(); f, fc, fd = muscle(sk); MT.face('mskin', C0, HS, tone=(.66, .43, .30), brow=(.045, .035, .03), browk=1.45, browang=.34, lid=.0012, liner=1.1, lip=(.48, .24, .19), stubble=.1, cavk=.7, iris=(.12, .07, .04), paint=paint); MT.cloth('mpant', (.135, .125, .13), dark=(.05, .045, .05), lite=(.27, .25, .25), dirtk=.6, foldf=(22, 6, 22), fold=1.4, dy=(.1, .7))
    bd = nudemesh(sk, (fc, fd), 4900, M_('mskin'), .0105, 1.35, .075, C0, HS, lo=(-.98, .97, -.35), hi=(.98, 1.96, .35), sm=3); base = dict(body=join([bd, pants(sk, M_('mpant'))])); S = 512 if fast else 1024; at = []
    t = {1: tier1(sk, f), 2: tier2(sk, f), 3: tier3(sk, f)}; a0 = Atlas('hero_mbase', S); fin = {k: finalize(m) for k, m in base.items()}; a0.parts = list(fin.values()); T = {i: {f'{k}_t{i}': finalize(m) for k, m in t[i].items()} for i in t}
    a0.bake(occ=[T[1]['robe_t1']], aodist=.18); at.append((a0, fin))
    for i in t: a = Atlas(f'hero_monk_t{i}', S, ao=.5); a.parts = list(T[i].values()); a.bake(occ=[fin['body']], aodist=.25); at.append((a, T[i]))
    return sk, hu, at
if __name__ == '__main__':
    t0 = time.time(); sk, hu, at = build(FAST); import hero_monk_clips as NC; print('geo', time.time() - t0, flush=True)
    meta = dict(attach=dict(weapon='hand_r', offhand='hand_l', sheath='back'), tiers=dict(common=['body'], parts=['robe', 'shoulder', 'bracer', 'boots', 'crown'], pattern='{part}_t{1..3}'))
    export('hero_monk', at, sk, hu, NC.clips(), 1.93, .46, meta=meta, sockets=['hand_r', 'hand_l', 'head', 'back', 'chest', 'foot_l', 'foot_r']); print('total', time.time() - t0, flush=True)
