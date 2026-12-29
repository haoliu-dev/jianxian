"""体修·豪迈壮汉（与女剑仙同一着色语言）：披散狮鬃大胡子、赤膊云纹、巨念珠、虎皮围腰、朱红长带、腰挂酒葫芦。 run.sh wu.py [--fast]"""
import sys, os, time, copy; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from yao_lib import *
import jian as J_, hero_monk as HM
from hero_geo import *
from jian import silk, gold, flat, lock, cust
from yao_lib import cw, chn, rigid, on, GOLD
FAST = '--fast' in ARGV; C0 = J_.C0; CM = HM.C0; HS = 1.13
RED = (.90, .22, .12); REDS = (.58, .08, .12); REDL = (1., .46, .24); TAN = (.90, .62, .44); TANS = (.66, .36, .32); NAVY = (.17, .22, .36); NAVYS = (.09, .11, .22); CRM = (.96, .92, .82); CRMS = (.72, .66, .70); TIG = (1., .66, .22); TIGS = (.84, .38, .12)
up = lambda P: (P - C0) * HS + CM
def tohead(mat, f0):
    def g(c): d = copy.copy(c); d.P = (c.P - CM) / HS + C0; return f0(d)
    return MT.reg(mat, g)
def lift(m): m.P = up(m.P); return m
def skinm(name):
    def f(c, b, o):
        P = c.P; u, v = P[:, 0], P[:, 1]; bk = P[:, 2] < -.02; cl = motif(CLOUD, u / .17, v / .17) * bk * ss(1.18, 1.26, v) * (1 - ss(1.58, 1.62, v)) * (np.abs(u) < .24); ar = motif(CLOUD, P[:, 2] / .14 + u * 1.5, v / .14) * (u > .215) * ss(1.27, 1.32, v); b = mix(b, (.16, .24, .40), np.clip(cl + ar, 0, 1) * .85)
        b = mix(b, (1., .50, .40), np.exp(-(((np.abs(u) - .105) / .011) ** 2 + ((v - 1.425) / .011) ** 2)) * (P[:, 2] > .05) * .7); s = np.abs((u - .02) * .55 + (v - 1.40) * .8); return mix(b, (.98, .80, .70), ss(.005, .002, s) * (np.abs(u + .05) < .10) * (P[:, 2] > .06) * .8)
    return pm(name, TAN, TANS, (1., .78, .58), f, fold=.12, edge=.7)
def tiger(name):
    def f(c, b, o): u = np.arctan2(c.P[:, 0], c.P[:, 2]); s = np.sin(c.P[:, 1] * 62 + 2.2 * np.sin(u * 5) + 6 * fbm(c.P, 7., 2, 3)); w = np.abs(np.sin(u * 5 + 1.2 * np.sin(c.P[:, 1] * 11))); b = mix(b, (.99, .93, .80), ss(.75, 1., c.v) * .9); return mix(b, (.17, .11, .12), ss(.50, .62, s) * ss(.25, .45, w))
    return pm(name, TIG, TIGS, (1., .84, .50), f, stroke=((40, 9, 40), .10))
def hair(sk, H):
    """在女剑仙标准头坐标里建，再整体搬到体修头上"""
    c = C0; L = lambda *p: [c + V(*q) for q in p]; o = []; rg = np.random.RandomState(8)
    def hs(P): q = P - c; a = mirX(q); d = ell(a, (0, .031, -.017), (.0885, .0990, .1045)); d = smax(d, -ell(a, (0, -.052, .112), (.0800, .128, .098)), .010); return smax(d, -(a[:, 1] + .075 - .42 * (a[:, 2] + .09)), .006)
    m = sculpt(hs, c + V(-.12, -.13, -.16), c + V(.12, .17, .12), .0062, 700, H, 1.); m.x['ht'] = np.zeros(len(m.P)); o.append(cust(m, c + V(0, .01, -.015), k=.6)); mane = []
    for a, h, l, w in ((-28, .115, .15, .046), (6, .125, .16, .050), (36, .112, .15, .044), (-66, .085, .18, .052), (68, .085, .18, .052), (-104, .050, .20, .056), (104, .050, .20, .056)):      # 额上后掠短鬃
        d = V(np.sin(R2(a)), 0, np.cos(R2(a))); p0 = c + d * V(.070, 0, .078) + V(0, h - .035, -.010); o.append(lock([p0, p0 + d * .030 + V(0, .034, -.012), p0 + d * .030 + V(0, .040, -.065), p0 + d * .038 + V(0, .012, -.065 - l * .5)], w, H, .5, 6, 3, (.45, 1., .85, .04), d + V(0, .5, 0), 0., .5))
    for i, x in enumerate((-.085, -.05, -.015, .022, .056, .088)): l = .30 + .07 * rg.rand() + .05 * (i in (2, 3)); mane.append(lock([c + V(x * .9, .055, -.075), c + V(x * 1.3, .01, -.145), c + V(x * 1.7, -.12, -.175), c + V(x * 2.0 + .02 * rg.randn(), -l, -.20 - .04 * rg.rand())], .072, H, .5, 7, 3, (.6, 1.1, 1., .04), (0, .1, -1), 0., .9, .35, c + V(0, -.2, -.05)))
    for sg in (1, -1): o.append(lock(L((sg * .078, .050, .030), (sg * .098, .0, .026), (sg * .098, -.055, .030), (sg * .080, -.100, .042)), .042, H, .5, 5, 3, (.6, 1., .95, .5), (sg, 0, .3), 0., .2))      # 连鬓
    for a, l, w in ((0, .150, .050), (24, .130, .044), (-24, .130, .044), (50, .105, .044), (-50, .105, .044), (76, .080, .040), (-76, .080, .040)):       # 络腮虬髯
        d = V(np.sin(R2(a)), 0, np.cos(R2(a))); p0 = c + V(d[0] * .070, -.066 - .012 * np.cos(R2(a)), d[2] * .068 + .008); mane.append(lock([p0, p0 + d * .026 + V(0, -.030, 0), p0 + d * .034 + V(.012 * rg.randn(), -l * .65, 0), p0 + d * .016 + V(.02 * rg.randn(), -l, .006)], w, H, .55, 5, 3, (.7, 1.1, .85, .04), d, 0., .5, .5))
    for sg in (1, -1): o.append(lock(L((sg * .003, -.052, .0985), (sg * .026, -.054, .094), (sg * .050, -.076, .080), (sg * .066, -.105, .070)), .024, H, .6, 5, 3, (.6, 1., .8, .05), (0, 0, 1), 0., .3)); o.append(lock(L((sg * .014, .010, .090), (sg * .034, .022, .090), (sg * .058, .028, .078), (sg * .076, .014, .062)), .017, H, .5, 5, 2, (.7, 1., .7, .05), (0, .2, 1), 0., 0.))     # 八字胡、浓眉
    k = lathe([(0, -.02), (.034, 0), (.042, .030), (.026, .058), (0, .068)], 9, H, 1.).tf(rot('x', -24)).tf(t=c + V(0, .122, -.055)); k.x['ht'] = np.zeros(len(k.P)); o.append(k)
    return [on(sk, lift(join(o)), 'head'), on(sk, lift(join(mane)), 'head')]
def gourd(sk, r, G, R):
    c = V(.245, .90, .06); m = join([lathe([(0, -.085), (.045, -.075), (.066, -.035), (.055, .005), (.028, .030), (.036, .055), (.034, .078), (.014, .098), (.013, .118), (0, .120)], 12, r, 1.2), lathe([(.018, .112), (.019, .130), (0, .136)], 8, R), tube([V(.030, .030, 0), V(.034, .028, .02), V(0, .028, .034), V(-.030, .030, .01)], [.006] * 4, 5, R), tube([V(0, .03, -.02), V(-.04, .13, -.02), V(-.05, .17, -.02)], [.004] * 3, 4, R)]).tf(rot('z', -8)).tf(t=c); return on(sk, m, 'hips')
def outfit(sk, f, t):
    p = f'w{t}_'; rich = t == 2; G = gold(p + 'gold', (.95, .69, .28), (.60, .30, .12)) if rich else gold(p + 'gold', (.66, .54, .40), (.36, .26, .22)); g_ = (GOLD, .7) if rich else ((.94, .80, .56), 0); LN = silk(p + 'lin', (.99, .76, .40) if rich else (.70, .58, .50), (.80, .44, .26) if rich else (.44, .32, .34), fold=.5)
    CT = silk(p + 'coat', RED, grad=[(0, RED, REDS), (.6, (.86, .17, .12), (.50, .06, .12)), (1., (.50, .07, .14), (.28, .04, .12))] if rich else [(0, (.78, .48, .28), (.48, .26, .24)), (1., (.52, .28, .22), (.30, .15, .18))], trims=[(0, .010, *g_), (.018, .040, (.36, .05, .10), 0), (.046, .052, *g_)] if rich else [(0, .02, (.40, .20, .18), 0)], mot=(.19, (1., .60, .28), .5, .35) if rich else None, vfold=5.); R = silk(p + 'red', RED, REDS, REDL, fold=.5); K = silk(p + 'dark', NAVY, NAVYS, (.32, .40, .58), fold=.6, trims=[(0, .006, *g_)]); WR = pm(p + 'wrap', CRM, CRMS, None, lambda c, b, o: mix(b, CRMS, ss(.35, .75, np.sin((c.P[:, 1] + .5 * c.P[:, 0] + .3 * c.P[:, 2]) * 170)) * .6), fold=.3); TG = tiger(p + 'tiger') if rich else silk(p + 'tigc', (.86, .72, .52), (.56, .40, .40), fold=.7); BD = pm(p + 'bead', (.80, .20, .10) if rich else (.54, .28, .18), None, (1., .56, .30), rough=.3, fold=.1); J = flat(p + 'amber', (1., .70, .22), .25, (.5, .22, .03))
    r = [HM.coatm(sk, CT, LN, (.33, .35), .40 if rich else .52, pl=(8, .028), nu=32), HM.tabm(sk, CT, LN, .21, taper=(.85, 1., 1.1), pointed=.07)]
    a = R2(np.linspace(58, 322, 25)); Q = skirt(a, (.214, .176), (.285, .27), 1.09, .80, 5, (7, .014), 1., 1); rg = np.random.RandomState(3); Q[-1, :, 1] += .10 * np.abs(np.sin(np.arange(25) * 1.9)) * (.5 + rg.rand(25)) - .05     # 虎皮围腰(锯齿下缘)
    for m in shell(Q, .012, TG, LN, densin=.5, flip=True): uu = np.clip((np.arctan2(m.P[:, 0], m.P[:, 2]) % (2 * np.pi) - sk.angs[0]) / (sk.angs[-1] - sk.angs[0]) * 7, 0, 6.999); m.W = cols(sk, m.P, [chn(sk, f'skirt{i}')['ids'] for i in range(8)], 'hips', np.clip((1.05 - m.P[:, 1]) / .71, 0, 1), .06, uu); r.append(m)
    r += [HM.rope(sk, f, K, 1.075, .085, th=.018), HM.rope(sk, f, R, 1.075, .030, off=.020, th=.012)] + HM.tails(sk, R, .075); bk = lathe([(.060, -.010), (.064, .0), (.052, .014), (.030, .026), (0, .030)], 14, G).tf(rot('x', 82)).tf(t=V(0, 1.075, .172)); r += [on(sk, bk, 'hips'), gourd(sk, pm(p + 'gourd', (.95, .66, .26), (.70, .34, .16), (1., .90, .60), rough=.35, fold=.3), G, R)]
    if rich: r += HM.kasaya(sk, f, CT, LN)
    sh = HM.necklace(sk, f, BD, .040 if rich else .036, 16, big=J)
    if rich:
        S = sk.p('uparm_r') + V(0, .02, 0); mx = V(-1, 1, 1); pq = HM.shield(sk, G, (.160, .135, .160), 3, flare=.034, scal=.06, matin=K).mirror(); w = padw(sk, .5); pq.W = w(pq, 'r'); hd = S + V(-.085, .125, .02); R_ = rot('z', 34); from mon_geo import ball
        lh = join([ball(hd, .064, G, 10, 5, .92), ball(hd + R_ @ V(-.045, -.010, .045), .034, G, 7, 4)] + [ball(hd + R_ @ V(-.030, .034, z), .0125, J, 6, 3) for z in (.052, .012)] + [strand([hd + R_ @ V(-.01, .02, z), hd + R_ @ V(.0, .085, z * 1.8), hd + R_ @ V(.06, .13, z * 2.4)], .040, .5, 2, 5, R, taper=(.8, 1., .6, .04), up=(0, 1, 0)) for z in (.05, 0, -.05)]); lh.W = w(lh, 'r'); sh += [pq, lh]
        FL = silk(p + 'ribb', RED, grad=[(0, RED, REDS), (.6, (.98, .40, .18), (.76, .16, .12)), (1., (1., .76, .34), (.90, .44, .18))], trims=[(0, .006, *g_)], fold=.4)
        for sd in 'lr': q = chn(sk, 'pd_' + sd)['pts']; m = ribbon([*q], .15, 13, FL, taper=(.40, .9, 1.05, .95, .25), up=(0, .3, -1), bow=.012, cross=5); m.x['hem'] = np.maximum(np.minimum(m.u, 1 - m.u) * .14, 1e-4); sh.append(cw(sk, m, 'pd_' + sd, 'chest', .05))
    br = HM.wraps(sk, WR); bt = HM.feet(sk, K, .20, 420)
    if rich: br += both(sk, armplate(sk, G, .30, .92, .076, .062, flare=.008, arc=(-95, 95)), foarmw(sk)); bt += HM.shinwrap(sk, WR, 4)[:0] + HM.shinwrap(sk, G, 2)
    else: bt += HM.shinwrap(sk, WR, 4)
    hb = lift(tube([C0 + V(np.sin(a) * .0935, .044 + .018 * np.cos(a), np.cos(a) * .110 - .015) for a in np.linspace(0, 2 * np.pi, 17)], [.0135] * 17, 6, R, 1., up=(0, 1, 0), ell2=.45)); cr = [hb]
    if rich: cr.append(lift(join([lathe([(.020, -.003), (.021, .005), (.010, .011), (0, .012)], 10, G, 1.6).tf(rot('x', 80)).tf(t=C0 + V(0, .062, .097)), lathe([(.044, -.008), (.048, 0), (.044, .012)], 12, G).tf(rot('x', -24)).tf(t=C0 + V(0, .126, -.056))])))
    kn = lift(join([ribbon([C0 + V(sg * .01, .025, -.120), C0 + V(sg * .05, -.01, -.165), C0 + V(sg * .085, -.12, -.215), C0 + V(sg * .07, -.23, -.235)], .034, 6, R, taper=(.5, 1., 1., 1.1), up=(0, .1, -1), th=.004) for sg in (1, -1)])); cr.append(kn); return dict(robe=join(r), shoulder=join(sh), bracer=join(br), boots=join(bt), crown=on(sk, join(cr), 'head'))
def build(fast=False, tiers=(1, 2)):
    sk, hu = HM.rig_m(); f, _, _ = HM.muscle(sk); J_.facemat('wface0', TAN, TANS, iris=((.10, .05, .03), (.55, .28, .08), (1., .74, .30)), lip=(.70, .32, .28), browc=(.10, .08, .10), mark=False, es=.92, male=1.); tohead('wface', MT.MATS['wface0']); J_.hairm('whair0', False); tohead('whair', MT.MATS['whair0']); SK = skinm('wskin'); from hero_monk import hand_sdf
    hf = lambda P: smax(smin(J_.headsdf(P - C0), cap(mirX(P - C0), (.040, -.060, .012), (.012, -.096, .052), .024, .014), .022), (C0[1] - .150) - P[:, 1], .003); m = sculpt(hf, C0 + V(-.11, -.17, -.12), C0 + V(.11, .13, .12), .0044, 2000, M_('wface'), 1.8, lambda P: ss(.02, .06, P[:, 2] - C0[2]), angle=80); cust(m, C0 + V(0, 0, -.01), k=.55); lift(m); m.W = skin(sk, m.P, [('head', CM + V(0, -.02, 0), CM + V(0, .05, 0), .10), ('neck', sk.p('neck') + V(0, .01, 0), sk.p('neck') + V(0, .05, 0), .06)], .05); hd = m
    tf = lambda P: smax(smax(smin(f(P, True), cap(P, (0, 1.56, -.03), (0, 1.70, .0), .080, .070), .03), P[:, 1] - 1.690, .004), .99 - P[:, 1], .006); bd = sculpt(tf, (-.98, .97, -.35), (.98, 1.72, .35), .0125, 3000, SK, 1.2); bd.W = smoothW(bd, skin(sk, bd.P, torso_segs(sk)[:4] + arm_segs(sk, 'l') + arm_segs(sk, 'r') + [('neck', sk.p('neck'), sk.p('neck') + V(0, .05, 0), .06)], .07), 2); hands = [hand_mesh(sk, sd, 520, SK, s=1.22, dens=1., thick=1.22) for sd in 'lr']
    PT = silk('wpant', (.26, .33, .52), (.15, .18, .34), (.42, .52, .72), fold=1.); base = dict(head=hd, body=join([bd, HM.pants(sk, PT, 700)] + hands), hair=join(hair(sk, M_('whair')))); S = 512 if fast else 1024; at = []
    a = Atlas('wu_head', S, q=90, ao=.0); fh = finalize(base['head']); a.parts = [fh]; a.bake(ground=False, aores=128); at.append((a, dict(head=fh)))
    fin = {k: finalize(base[k]) for k in ('body', 'hair')}; a = Atlas('wu_base', S, ao=.3); a.parts = list(fin.values()); a.bake(occ=[fh], aodist=.12, ground=False); at.append((a, fin))
    for t in tiers: T = {f'{k}_t{t}': finalize(m) for k, m in outfit(sk, f, t).items()}; a = Atlas(f'wu_t{t}', S, ao=.35); a.parts = list(T.values()); a.bake(occ=[fin['body']], aodist=.16, ground=False); at.append((a, T))
    return sk, hu, at
if __name__ == '__main__':
    t0 = time.time(); sk, hu, at = build(FAST); import hero_monk_clips as NC; print('geo', time.time() - t0, flush=True)
    meta = dict(attach=dict(weapon='hand_r', offhand='hand_l', sheath='back'), shade='toon', tiers=dict(common=['body', 'head', 'hair'], parts=['robe', 'shoulder', 'bracer', 'boots', 'crown'], pattern='{part}_t{1..2}'))
    export('hero_monk', at, sk, hu, NC.clips(), 1.93, .46, meta=meta, sockets=SOCK); print('total', time.time() - t0, flush=True)
