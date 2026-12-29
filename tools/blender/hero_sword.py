"""剑修：三档外观 + 剪辑 + 导出。 用法 run.sh hero_sword.py [--fast]"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np
from hero_geo import *
from fx.mats import KEY, CLOUD
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; FAST = '--fast' in A
GOLD = (.78, .58, .28); INK = (.075, .085, .10); PAPER = (.70, .67, .60); CIN = (.56, .13, .085); EMB = (1., .42, .10)

def crown(sk, t):
    c, s = HC(sk); k = c + V(0, .138, -.058) * s; J = M_(f't{t}_metal'); o = []
    if t == 1:
        o.append(strap(lambda P: sphere(P, k, .030), [k + V(np.sin(a) * .034, -.012, np.cos(a) * .034) for a in np.linspace(0, 6.283, 8, endpoint=False)], .022, .007, .002, 12, M_('t1_sash'), closed=True, cross=4)); o.append(tube([k + V(-.085, .010, .004), k + V(0, .002, 0), k + V(.075, -.006, -.004), k + V(.092, -.004, -.004)], [.003, .0042, .005, .008], 6, J))
    elif t == 2:
        o.append(lathe([(.030, -.018), (.041, -.016), (.043, .004), (.038, .010), (.036, .022), (.020, .040), (0, .043)], 12, J).tf(t=k)); o.append(tube([k + V(-.10, .004, 0), k + V(.10, .004, 0)], [.0042, .0042], 6, J)); o += [tube([k + V(x, .004, 0), k + V(x * 1.13, .004, 0)], [.009, .004], 6, J) for x in (.10, -.10)]
        q = []; 
        for i in range(4): w = [.022, .024, .015, .003][i]; q.append([k + V(x * w, .005 + i * .022, .043 + .006 * np.sin(i * 1.1) - .004 * x * x) for x in np.linspace(-1, 1, 5)])
        o += shell(np.array(q), .005, J, J)
    else:
        o.append(lathe([(.030, -.020), (.046, -.018), (.049, .000), (.042, .010), (.040, .024), (.022, .046), (.006, .060), (0, .066)], 14, J).tf(t=k)); o.append(tube([k + V(-.125, .012, -.004), k + V(0, .004, 0), k + V(.125, .012, -.004)], [.003, .005, .003], 6, J))
        for x, h, y0, tw in ((0, .115, .0, 0), (.026, .090, .0, .4), (-.026, .090, 0, -.4), (.044, .062, -.004, .8), (-.044, .062, -.004, -.8)):   # 焰羽
            n = 7; tt = np.linspace(0, 1, n); q = [[k + V(x * (1 + tt[i] * .9) + (u * .013 * np.sin(np.pi * min(1, tt[i] * .85 + .15)) * (1 - tt[i] * .6)), y0 + h * tt[i], .042 * np.cos(tw) + .018 * np.sin(tt[i] * 2.6) - .045 * tt[i] - .003 * u * u) for u in np.linspace(-1, 1, 5)] for i in range(n)]; o += shell(np.array(q), .005, J, J, dens=1.6)
    m = join(o); m.W = sk.one(len(m.P), 'head'); r = [m]
    if t == 3:
        p = next(c for c in sk.chains if c['name'] == 'rib')['pts']
        for sg in (-1, 1): r.append(cw(sk, ribbon([p[0] + V(sg * .02, 0, .01), p[1] + V(sg * .05, 0, 0), p[2] + V(sg * .075, 0, 0), p[3] + V(sg * .10, -.02 * sg, 0)], .032, 11, M_('t3_rib'), taper=(.5, 1, 1, .7), up=(0, 0, -1), bow=.004), 'rib', 'head', .05))
    return join(r)

def tier1(sk):
    f = torso_sdf(sk); B, Li, Tr, Sa = (MT.cloth('t1_coat', (.215, .265, .31), dark=(.075, .095, .12), lite=(.40, .45, .48), trim=[(0, .006), (.012, .042)], trimcol=(.52, .49, .42), art=['1'], artcol=(.13, .16, .19), dirtk=.75, edge=.5, tat=.10, dy=(.05, .85), fold=1.15), MT.cloth('t1_lin', (.36, .16, .12), dirtk=.5), MT.cloth('t1_col', (.60, .57, .49), dirtk=0, edge=.3), MT.cloth('t1_sash', CIN, dark=(.22, .04, .03), dirtk=.1, foldf=(8, 40, 8), weave=300))
    MT.leather('t1_leath', (.20, .135, .09), seed=22); MT.leather('t1_wrap', (.44, .40, .33), seed=23, wrap=.026, rough=.85, dirtk=.2); MT.metal('t1_metal', (.45, .40, .32)); MT.cloth('t1_hemp', (.42, .35, .25), dark=(.17, .13, .085), weave=190, wv=2.4, foldf=(22, 6, 22), dirtk=.15, edge=.5, tat=.12, seed=9)
    rng = np.random.RandomState(5); rg = rng.rand(64); cut = lambda a: (np.interp(a, np.linspace(0, 6.3, 64), rg)) * .085 - .02
    r = robe(sk, 1, f, B, Li, Tr, Li, Sa, dict(hem=(.33, .37), yh=.40, cut=cut, pl=(8, .030)), dict(w=.21, mo=B, mi=Li, taper=(.75, 1., 1.08)), dict(r0=.074, r1=.092, drop=.13, b=.42), sashw=.10) + sashtails(sk, Sa)
    # 肩：麻布披肩(双层破边)
    sh = []
    for j, (r0, y0, ln, sd_) in enumerate(((.115, 1.50, .175, 3), (.085, 1.545, .125, 8))):
        a = np.linspace(0, 2 * np.pi, 40, endpoint=False); n = 7; Q = np.zeros((n, 40, 3)); e = np.interp(a, np.linspace(0, 6.3, 40), np.random.RandomState(sd_).rand(40)) * .055
        for i in range(n):
            t = i / (n - 1); wx = lerp(.078, .268 if j == 0 else .20, t ** .8); wz = lerp(.072, .185 if j == 0 else .145, t ** .75); Q[i] = np.stack([np.sin(a) * (wx + .012 * t * np.sin(a * 9 + j)), y0 + .02 * np.cos(a) * 0 - ln * t ** 1.35 * (1 + .22 * np.abs(np.cos(a))) - e * t ** 3 + 0 * a, np.cos(a) * (wz + .010 * t * np.sin(a * 7)) - .012], 1)
        P = Q.reshape(-1, 3); d = f(P); g = sgrad(f, P, .004); P = P + g * np.maximum(.012 + .008 * j - d, 0)[:, None]; Q = P.reshape(Q.shape); sh += shell(Q, .008, M_('t1_hemp'), M_('t1_hemp'), closed=True, densin=.3, flip=True)
    m = join(sh); segs = [('chest', V(0, 1.30, 0), V(0, 1.47, -.01), .11)] + [('clav_' + s, sk.p('clav_' + s), lerp(sk.p('clav_' + s), sk.p('uparm_' + s), .9), .06) for s in 'lr'] + [('uparm_' + s, sk.p('uparm_' + s), sk.p('foarm_' + s), .06) for s in 'lr']; m.W = smoothW(m, skin(sk, m.P, segs, .12), 3)
    kn = join([tube([V(-.022, 1.452, .118), V(0, 1.446, .126), V(.022, 1.453, .118)], [.007, .013, .007], 7, M_('t1_wrap'))] + [ribbon([V(x * .3, 1.446, .126), V(x, 1.40, .142), V(x * 1.5, 1.335, .140)], .020, 6, M_('t1_wrap'), taper=(.6, 1, 1.1), up=(0, 0, -1)) for x in (-.02, .024)]); kn.W = sk.one(len(kn.P), 'chest')
    br = both(sk, bracer(sk, .046, .037, M_('t1_wrap'), bulge=[0, .003, .001, .003, 0, .002, .001, 0]), foarmw(sk))
    bt = boots(sk, M_('t1_leath'), shaft=.40, r=.056)
    bw = []; f2 = boot_sdf(sk, 'l', 1.04, .012, .40, .056)
    for y in (.17, .245, .32): c = lerp(sk.p('foot_l'), sk.p('shin_l'), (y - .09) / .42); bw.append(strap(f2, [c + V(np.sin(a) * .07, .012 * np.sin(a + y * 30), np.cos(a) * .07) for a in np.linspace(0, 6.283, 8, endpoint=False)], .028, .006, .001, 14, M_('t1_wrap'), closed=True, cross=4))
    bt += both(sk, join(bw), lambda q, sd: sk.one(len(q.P), 'shin_' + sd))
    return dict(robe=join(r), shoulder=join([m, kn]), bracer=join(br), boots=join(bt), crown=crown(sk, 1))

def tier2(sk):
    f = torso_sdf(sk, .003); gr = [(0, (.64, .62, .57)), (.42, (.60, .585, .55)), (.72, (.30, .33, .37)), (1, (.075, .095, .125))]
    C = MT.cloth('t2_coat', (.64, .62, .57), dark=(.30, .31, .33), lite=(.80, .78, .72), grad=gr, trim=[(0, .008), (.014, .056)], trimcol=(.62, .60, .55), artcol=(.05, .07, .10), dirtk=.45, dy=(.05, .5), fold=1.05, weave=520, motifs=(.10, (.42, .47, .52), .25)); D = MT.cloth('t2_body', (.60, .585, .54), dark=(.28, .29, .31), lite=(.80, .78, .72), dirtk=.0, weave=520, motifs=(.10, (.42, .47, .52), .25)); Li = MT.cloth('t2_lin', (.10, .16, .23), dirtk=.3); Co = MT.cloth('t2_col', (.07, .10, .15), trim=[(.004, .009)], trimcol=(.66, .66, .62), dirtk=0); MT.MATS['t2_col']
    Sa = MT.cloth('t2_sash', (.09, .14, .20), dark=(.03, .05, .08), dirtk=.1, foldf=(8, 36, 8)); MT.leather('t2_leath', (.095, .085, .085), wear=(.34, .29, .24)); MT.metal('t2_metal', (.52, .55, .58), rough=.36, wear=(.86, .88, .88)); MT.metal('t2_lam', (.42, .46, .50), rough=.40, plate=(.030, .046, 1), wear=(.84, .87, .88)); MT.metal('t2_trim', (.62, .50, .29), art=CLOUD, arts=.05, wear=(.95, .84, .58))
    r = robe(sk, 2, f, D, Li, Co, Li, Sa, dict(hem=(.38, .43), yh=.20, pl=(9, .034), nv=12), dict(w=.21, mo=C, mi=Li, taper=(.8, 1., 1.1), pointed=.05), dict(r0=.076, r1=.105, drop=.20, b=.5)); fixcoat(r, C); r += sashtails(sk, Sa); r += belt(sk, f, M_('t2_leath'), M_('t2_metal'))
    p = join([pauldron(sk, M_('t2_lam'), 4, (.118, .100, .118), 36, flare=.018, matin=M_('t2_leath'), scal=.0)]); rim = strap(lambda P: f(P) - .012, [V(.075, 1.52, -.06), V(.13, 1.51, -.01), V(.085, 1.49, .065)], .035, .01, 0, 8, M_('t2_trim')); sh = both(sk, p, padw(sk)) + both(sk, rim, lambda q, sd: sk.one(len(q.P), 'clav_' + sd))
    st = strap(f, [V(.10, 1.505, .02), V(.02, 1.38, .13), V(-.12, 1.22, .09), V(-.13, 1.18, -.05), V(0, 1.30, -.13), V(.10, 1.47, -.07)], .034, .008, .006, 28, M_('t2_leath'), cross=4, closed=True); st.W = body_w(sk, st.P); bk = tube([V(.0, 1.342, .128), V(.0, 1.342, .150)], [.022, .015], 10, M_('t2_metal')); bk.W = sk.one(len(bk.P), 'chest'); sh += [st, bk]
    br = both(sk, bracer(sk, .044, .036, M_('t2_leath')), foarmw(sk)) + both(sk, join([armplate(sk, M_('t2_metal'), .16, .52, .053, .049, flare=.004), armplate(sk, M_('t2_metal'), .46, .90, .052, .043, flare=.005)]), foarmw(sk))
    f2 = boot_sdf(sk, 'l', 1.04, .016, .44, .057); bt = boots(sk, M_('t2_leath'), shaft=.44) + greave(sk, f2, M_('t2_metal'), None)
    return dict(robe=join(r), shoulder=join(sh), bracer=join(br), boots=join(bt), crown=crown(sk, 2))

def tier3(sk):
    f = torso_sdf(sk, .005); gr = [(0, (.095, .085, .095)), (.45, (.10, .08, .085)), (.75, (.24, .075, .055)), (1, (.60, .20, .075))]
    C = MT.cloth('t3_coat', (.10, .085, .095), grad=gr, trim=[(0, .010), (.016, .070)], trimcol=(.84, .63, .30), artcol=(.10, .045, .04), dirtk=.12, weave=560, motifs=(.115, (.52, .37, .17), .55), rough=.72); D = MT.cloth('t3_body', (.105, .09, .10), dark=(.035, .03, .04), lite=(.22, .18, .17), dirtk=0, weave=560, motifs=(.095, (.52, .37, .17), .55), rough=.72); Li = MT.cloth('t3_lin', (.50, .115, .07), dirtk=.1, dark=(.22, .04, .03)); Co = MT.cloth('t3_col', (.46, .10, .065), trim=[(.003, .010)], trimcol=(.84, .63, .30), dirtk=0)
    Sa = MT.cloth('t3_sash', (.58, .53, .44), dark=(.27, .22, .17), dirtk=.1, foldf=(8, 36, 8)); MT.cloth('t3_rib', (.60, .15, .08), dirtk=0, lite=(.85, .32, .14)); MT.leather('t3_leath', (.085, .06, .055), wear=(.35, .24, .15)); MT.metal('t3_metal', (.80, .58, .27), rough=.32, wear=(1., .88, .60), dark=(.16, .07, .04)); MT.metal('t3_scale', (.72, .51, .23), rough=.34, plate=(.034, .040, 1), dark=(.14, .06, .035), wear=(1., .87, .58)); MT.metal('t3_art', (.76, .55, .25), rough=.32, art=CLOUD, arts=.062, artd=.0022, dark=(.20, .07, .035), wear=(1., .88, .60), emi=(1., .36, .07))
    r = robe(sk, 3, f, D, Li, Co, Li, Sa, dict(hem=(.41, .47), yh=.15, pl=(9, .038), nv=13), dict(w=.23, mo=C, mi=Li, taper=(.8, 1., 1.2), pointed=.07), dict(r0=.078, r1=.120, drop=.25, b=.52)); fixcoat(r, C); r += sashtails(sk, Li); r += belt(sk, f, M_('t3_leath'), M_('t3_metal'), big=True)
    # 护心甲
    cu = []; 
    for sg in (1, -1): cu.append(strap(lambda P: f(P) - .004, [V(sg * .125, 1.42, .06), V(sg * .085, 1.33, .12), V(sg * .045, 1.24, .12), V(0, 1.17, .115)], .075, .012, .008, 12, M_('t3_art'), taper=(.7, 1.1, .9, .35), cross=6))
    cu.append(lathe([(0, .020), (.018, .018), (.030, .010), (.036, .002), (.040, -.006)], 14, M_('t3_metal')).tf(rot('x', 90)).tf(t=V(0, 1.335, .137)))
    cm = join(cu); cm.W = body_w(sk, cm.P); r.append(cm)
    p = [pauldron(sk, M_('t3_scale'), 4, (.150, .112, .142), 30, flare=.034, matin=M_('t3_leath'), scal=.06, arc=(-108, 108), c0=(.004, .030, 0))]
    S = sk.p('uparm_l') + V(.004, .030, 0)
    for z0, k, dens in ((0, 1., 1.5), (.060, .66, 1.2), (-.060, .66, 1.2)):           # 火云脊：沿肩弧的锯焰鳍
        n = 15; q = []
        for i, t in enumerate(np.linspace(0, 1, n)):
            th_ = R2(-28 + 100 * t); rd = lerp(.112, .150, ss(-.3, 1, np.sin(th_))); c = S + rot('z', -30) @ V(np.sin(th_) * rd, np.cos(th_) * .114, 0) + V(0, 0, z0 * (1 - .15 * t)); out = unit(rot('z', -30) @ V(np.sin(th_), np.cos(th_), 0)); f_ = (t * 4.0) % 1; h = k * (.030 + .085 * t ** 1.1 * (.45 + .75 * f_ ** 1.5)) * (1 if t < .97 else .5); tip = c + (out + V(.25, .55, 0) * t) * h
            q.append([c + V(0, 0, .013), lerp(c, tip, .5) + V(0, 0, .010), tip, lerp(c, tip, .5) - V(0, 0, .010), c - V(0, 0, .013)])
        p.append(grid(np.array(q), M_('t3_art') if k == 1. else M_('t3_metal'), dens, False, True, 40))
    pj = join(p); sh = both(sk, pj, padw(sk, .55)); rim = strap(lambda P: f(P) - .012, [V(.07, 1.53, -.07), V(.13, 1.515, -.01), V(.08, 1.49, .07)], .05, .012, 0, 8, M_('t3_metal')); sh += both(sk, rim, lambda q, sd: sk.one(len(q.P), 'clav_' + sd))
    br = both(sk, bracer(sk, .046, .037, M_('t3_leath')), foarmw(sk)) + both(sk, join([armplate(sk, M_('t3_art'), .10, .50, .060, .054, flare=.007, arc=(-88, 88)), armplate(sk, M_('t3_metal'), .44, .92, .056, .046, flare=.007, arc=(-80, 80))]), foarmw(sk))
    f2 = boot_sdf(sk, 'l', 1.05, .035, .44, .058); bt = boots(sk, M_('t3_leath'), shaft=.44, curl=.035, r=.058, s=1.05) + greave(sk, f2, M_('t3_art'), M_('t3_metal'))
    return dict(robe=join(r), shoulder=join(sh), bracer=join(br), boots=join(bt), crown=crown(sk, 3))
def fixcoat(r, C):
    """裙片换成带渐变的料子：robe() 里第 5 个件是 coat"""
    m = r[4]; q = m.mat == m.mat[0]; m.mat = np.where(q, C, m.mat)
    for k in (6, 7): z = r[k]; z.mat = np.where(z.mat == z.mat[0], C, z.mat); z.v = np.where(z.v < 1, .10 + z.v * .52, 1)
def belt(sk, f, ml, mm, big=False):
    ring = [V(np.sin(a) * .16, 1.045, np.cos(a) * .13) for a in np.linspace(0, 6.283, 12, endpoint=False)]; b = strap(f, ring, .038, .008, .017, 24, ml, closed=True, cross=4); c = V(0, 1.045, .150); k = .034 if big else .026
    bk = join([bevelbox(c, (k * 1.15, k, .007), .006, None, mm, 1.6), lathe([(0, .013), (k * .35, .012), (k * .6, .006), (k * .7, .0)], 12, mm).tf(rot('x', 90)).tf(t=c)] + [tube([V(sg * .115, 1.047, .105), V(sg * .122, 1.047, .118)], [.017, .011], 8, mm) for sg in (1, -1)]); b.W = skin(sk, b.P, torso_segs(sk)[:3], .08); bk.W = sk.one(len(bk.P), 'hips'); return [b, bk]
def greave(sk, f2, mp, mt):
    A_, K_ = sk.p('foot_l'), sk.p('shin_l'); n, nu = 7, 9; Q = np.zeros((n, nu, 3)); g = R2(np.linspace(-78, 78, nu))
    for i, t in enumerate(np.linspace(.16, .98, n)): c = lerp(A_, K_, t) + V(0, .035 * (1 if i == n - 1 else 0), .004); r = lerp(.056, .074, t) + .012 * (i == n - 1); q = c + np.stack([np.sin(g) * r, .030 * (np.cos(g) - .5) * (t - .3), np.cos(g) * (r + .010 * np.exp(-(g / .25) ** 2))], 1); Q[i] = q
    m = join(shell(Q, .008, mp, mp, densin=.3, dens=1.3)); o = both(sk, m, lambda q, sd: sk.one(len(q.P), 'shin_' + sd)); T = sk.p('toe_l'); return o

def build(fast=False):
    sk, hu = rig(); base = base_parts(sk); t = {1: tier1(sk), 2: tier2(sk), 3: tier3(sk)}; at = []; S = 512 if fast else 1024
    a0 = Atlas('hero_base', S); fin = {k: finalize(m) for k, m in base.items()}; a0.parts = list(fin.values()); T = {}
    for i in (1, 2, 3): T[i] = {f'{k}_t{i}': finalize(m) for k, m in t[i].items()}
    a0.bake(occ=[T[1]['robe_t1']], aodist=.18); at.append((a0, fin))
    for i in (1, 2, 3): a = Atlas(f'hero_sword_t{i}', S, ao=.5); a.parts = list(T[i].values()); a.bake(occ=[fin['body'], fin['head']], aodist=.25); at.append((a, T[i]))
    return sk, hu, at
if __name__ == '__main__':
    t0 = time.time(); sk, hu, at = build(FAST); import hero_clips; print('geo', time.time() - t0, flush=True)
    meta = dict(attach=dict(weapon='hand_r', sheath='back'), tiers=dict(common=['body', 'head', 'hair'], parts=['robe', 'shoulder', 'bracer', 'boots', 'crown'], pattern='{part}_t{1..3}'))
    export('hero_sword', at, sk, hu, hero_clips.sword(FAST), 1.82, .38, meta=meta, sockets=['hand_r', 'hand_l', 'head', 'back', 'chest', 'foot_l', 'foot_r']); print('total', time.time() - t0, flush=True)
