"""符修(太乙符箓门)：清瘦宽袍、高冠、六符绕身。 run.sh hero_talisman.py [--fast]"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np
from hero_geo import *
import hero_sword as HS
from hero_sword import fixcoat, belt
from fx.mats import KEY, CLOUD, motif, band
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; FAST = '--fast' in A
NORB = 6; ORB_R = .52; ORB_Y = 1.12
GLY = ["0000000000000", "0000001000000", "0011111111100", "0000001000000", "0001111111000", "0001000001000", "0001111111000", "0001000001000", "0011111111100", "0000101010000", "0001101011000", "0011001001100", "0000001000000", "0011111111100", "0010000000000", "0011111111100", "0000000000100", "0011111111100", "0010000000000", "0001111110000", "0000001000000", "0001010100000", "0010010010000", "0000010001000", "0000001110000", "0000000000000"]
def paper(name, col, ink, emi=None, edge=None):
    def f(c):
        n = fbm(c.P, 30., 3, 3); b = np.broadcast_to(np.array(col, float), (c.n, 3)) * (1 + .16 * n)[:, None]; u = np.clip(c.u, .001, .999); v = np.clip(c.v, .001, .999); g = motif(GLY, u, v); bd = np.maximum(ss(.06, .03, np.abs(np.minimum(u, 1 - u) - .07)), ss(.022, .012, np.abs(np.minimum(v, 1 - v) - .035))) * .8; k = np.clip(g + bd, 0, 1); b = mix(b, ink, k); b = b * (1 - .3 * ss(.05, .0, np.minimum(v, 1 - v)))[:, None]
        o = dict(col=b, rough=np.full(c.n, .8), h=n * .0003)
        if emi is not None: o['emi'] = np.array(emi, float) * k[:, None] + np.array(emi, float) * .05
        return o
    return MT.reg(name, f)
def rig_t():
    sk, hu = rig(dict(shw=.165, hipw=.085, arm=(.285, .27)), slv=1.75, hem=(.39, .44), yl=.10, top=(.150, .124))
    for k in range(NORB): a = 2 * np.pi * k / NORB; o = V(np.sin(a), 0, np.cos(a)); sk.add(f'orb{k}', 'root', V(0, ORB_Y, 0) + o * ORB_R, (0, 1, 0), o)
    ids = [sk.i(f'orb{k}') for k in range(NORB)]; ich = sk.i('chest'); ihp = sk.i('hips')
    def extra(o, D, X):
        r, dy, ph, tilt, bob = o['ob']; c = X[ihp] * .5 + X[ich] * .5; C = V(c[0], c[1] - 1.13, c[2])
        for k, i in enumerate(ids):
            R = rot('y', ph); d = unit(V(np.sin(2 * np.pi * k / NORB), 0, np.cos(2 * np.pi * k / NORB))); tn = V(d[2], 0, -d[0]); w = np.sin(np.radians(bob) + k * 2 * np.pi / NORB * 2); D[i] = R @ rot(tn, tilt + 5 * w); X[i] = C + R @ (d * r) + V(0, ORB_Y + dy + .035 * w, 0)
        return ids
    hu.extra = extra; sk.chain('beard', 'head', [V(0, 1.575, .105), V(0, 1.525, .118), V(0, 1.465, .118)], stiff=(.4, .2), drag=.06, rad=.01, coll=False); return sk, hu
def slip(w, h, mat, bow=.010, nv=3, nu=3, dens=3., th=.004):
    """符纸：原点为中心，面朝 +Z"""
    x = np.linspace(-1, 1, nu); y = np.linspace(1, -1, nv); Q = np.array([[(a * w / 2, b * h / 2, bow * (1 - a * a) + .014 * np.sin(b * 2.4)) for a in x] for b in y]); return join(shell(Q, th, mat, mat, densin=dens, dens=dens, edges='', flip=True))
def orbs(sk, w, h, mat, frame=None):
    P = []
    for k in range(NORB):
        i = sk.i(f'orb{k}'); m = [slip(w, h, mat, nv=5)]
        if frame: m += [tube([V(-w * .58, s * h * .5, .004), V(w * .58, s * h * .5, .004)], [.0095] * 2, 5, frame, 1.5) for s in (1, -1)]
        m = join(m); a = 2 * np.pi * k / NORB; m.tf(rot('y', np.degrees(a)), sk.pos[i]); m.W = sk.one(len(m.P), f'orb{k}'); P.append(m)
    return P
def heldslip(sk, mat, w=.055, h=.15):
    W = sk.p('wrist_l'); i = sk.i('hand_l'); T, Fd = sk.R[i][:, 1], sk.R[i][:, 2]; N = unit(np.cross(T, Fd)); R = np.stack([T, Fd, N], 1)
    m = slip(w, h, mat, bow=.004); m.tf(R, W + Fd * .235 + T * .02); m.W = sk.one(len(m.P), 'fa1_l'); return m
def hung(sk, f, mat, angs, w, h, y=1.0, base='hips', off=.035, dens=3.):
    """腰间垂挂的符纸，随裙链摆"""
    out = []
    for a in angs:
        a = np.radians(a); m = slip(w, h, mat, bow=.004); d = V(np.sin(a), 0, np.cos(a)); top = V(np.sin(a) * (.158 + off), y, np.cos(a) * (.132 + off)); m.P = m.P + V(0, -h / 2, 0); tl = rot('y', np.degrees(a)) @ rot('x', -13); m.tf(tl, top); an = a % (2 * np.pi); A0, A1 = sk.angs[0], sk.angs[-1]; u = np.clip((an - A0) / (A1 - A0), 0, 1) * 7; vv = np.clip((1.05 - m.P[:, 1]) / .85, 0, 1)
        m.W = cols(sk, m.P, [c['ids'] for c in sk.chains[:8]], 'hips', vv, .10, np.full(len(m.P), u)); out.append(m)
    return out
def mantle(sk, f, mo, mi, layers, nu=30, n=5, th=.007, scal=None, off=.012, smooth=3):
    """披领/云肩：layers [(y0, 长, 外rx, 外rz)]；scal(a)->下缘增量"""
    sh = []
    for j, (y0, ln, X_, Z_) in enumerate(layers):
        a = np.linspace(0, 2 * np.pi, nu, endpoint=False); Q = np.zeros((n, nu, 3)); e = scal(a, j) if scal else 0 * a
        for i in range(n): t = i / (n - 1); wx = lerp(.072, X_, t ** .8); wz = lerp(.066, Z_, t ** .75); Q[i] = np.stack([np.sin(a) * wx * (1 + e * t ** 3 * .25), y0 - ln * t ** 1.35 * (1 + .22 * np.abs(np.cos(a))) - e * t ** 3 * ln, np.cos(a) * wz * (1 + e * t ** 3 * .25) - .012], 1)
        P = Q.reshape(-1, 3); d = f(P); P = P + sgrad(f, P, .004) * np.maximum(off + .020 * j - d, 0)[:, None]; ms = shell(P.reshape(Q.shape), th, mo[j], mi, closed=True, densin=.3, flip=True); L = ln * 1.3
        for m in ms[:2]: m.x['hem'] = (1 - m.v) * L; m.x['along'] = m.uv[:, 0]
        sh += ms
    m = join(sh); segs = [('chest', V(0, 1.30, 0), V(0, 1.47, -.01), .11)] + [('clav_' + s, sk.p('clav_' + s), lerp(sk.p('clav_' + s), sk.p('uparm_' + s), .9), .06) for s in 'lr'] + [('uparm_' + s, sk.p('uparm_' + s), sk.p('foarm_' + s), .06) for s in 'lr']; m.W = smoothW(m, skin(sk, m.P, segs, .12), smooth); return m
def hat(sk, rows, mat, nu=16, pw=2.8, dens=1.4, crease=45, lean=0.):
    """冠：rows[(y, rx, rz, cz)] 超椭圆环(颅心局部)，自动封顶"""
    c, s = HC(sk); a = np.linspace(0, 2 * np.pi, nu, endpoint=False) + np.pi / nu; Q = []; sp = lambda x: np.sign(x) * np.abs(x) ** (2 / pw)
    for y, rx, rz, cz in rows + [(rows[-1][0] + .003, rows[-1][1] * .55, rows[-1][2] * .55, rows[-1][3]), (rows[-1][0] + .004, 1e-4, 1e-4, rows[-1][3])]: Q.append(np.stack([sp(np.sin(a)) * rx, np.full(nu, y), sp(np.cos(a)) * rz + cz], 1) * s + c)
    return grid(np.array(Q), mat, dens, True, False, crease)
def ribs(sk, mat, w=.045, x0=.03, ln=1., nv=9):
    p = next(c for c in sk.chains if c['name'] == 'rib')['pts']; r = []
    for sg in (-1, 1): r.append(cw(sk, ribbon([p[0] + V(sg * x0, 0, .01), lerp(p[0], p[1], ln) + V(sg * (x0 + .02), 0, 0), lerp(p[1], p[2], ln) + V(sg * (x0 + .035), 0, 0), lerp(p[2], p[3], ln) + V(sg * (x0 + .055), -.02 * sg, 0)], w, nv, mat, taper=(.7, 1, 1, 1.15), up=(0, 0, -1), bow=.004), 'rib', 'head', .05))
    return r
SLEEVE = {1: dict(r0=.066, r1=.150, drop=.36, b=.80), 2: dict(r0=.067, r1=.165, drop=.44, b=.82), 3: dict(r0=.068, r1=.180, drop=.50, b=.84)}
def crown1(sk):
    m = hat(sk, [(.052, .098, .112, -.012), (.075, .101, .114, -.014), (.155, .092, .100, -.022), (.225, .100, .092, -.040), (.232, .094, .086, -.040)], M_('p1_hat'), pw=3.4); b = hat(sk, [(.040, .100, .115, -.010), (.050, .106, .120, -.011), (.078, .106, .120, -.013), (.084, .100, .114, -.014)], M_('p1_trim'), dens=1.); c, s = HC(sk); j = bevelbox(c + V(0, .066, .108) * s, (.018, .014, .007), .004, None, M_('p1_brass'), 2.); m = join([m, b, j]); m.W = sk.one(len(m.P), 'head'); return join([m] + ribs(sk, M_('p1_hat'), .05, .035, .62))
def crown2(sk):
    c, s = HC(sk); m = hat(sk, [(.050, .098, .112, -.012), (.090, .100, .112, -.016), (.13, .076, .092, -.030), (.24, .070, .076, -.050), (.355, .092, .052, -.082), (.372, .088, .046, -.085)], M_('p2_hat'), pw=3.0, nu=18); b = [hat(sk, [(.040, .101, .115, -.010), (.050, .108, .122, -.011), (.082, .108, .122, -.014), (.092, .100, .113, -.016)], M_('p2_silver'), dens=1.3)]
    b += [tube([c + V(-.165, .150, -.030) * s, c + V(0, .150, -.028) * s, c + V(.165, .150, -.030) * s], [.004, .006, .004], 6, M_('p2_silver'))] + [ball(c + V(x, .150, -.030) * s, .013, M_('p2_jade')) for x in (.165, -.165)]
    n = 6; tt = np.linspace(0, 1, n); q = [[c + V(u * (.030 + .016 * t) * (1 - .55 * t ** 3), .085 + .20 * t, .105 - .055 * t - .10 * t * t + .010 * (1 - u * u)) * s for u in np.linspace(-1, 1, 3)] for t in tt]; b += shell(np.array(q), .006, M_('p2_silver'), M_('p2_silver')); m = join([m] + b); m.W = sk.one(len(m.P), 'head'); return join([m] + ribs(sk, M_('p2_rib'), .045, .03, .9))
def crown3(sk):
    c, s = HC(sk); G = M_('p3_gold'); o = [hat(sk, [(.040, .101, .115, -.010), (.052, .110, .124, -.011), (.086, .110, .124, -.014), (.098, .100, .113, -.016)], M_('p3_art'), dens=1.5), hat(sk, [(.085, .092, .104, -.016), (.13, .070, .084, -.030), (.25, .058, .064, -.048), (.40, .070, .044, -.080), (.425, .050, .034, -.086)], M_('p3_hat'), pw=2.8, nu=16)]
    for x, h, w, tw in ((0, .36, .036, 0.), (.050, .27, .030, .7), (-.050, .27, .030, -.7), (.082, .20, .026, 1.35), (-.082, .20, .026, -1.35)):     # 鹤羽/莲瓣叶
        n = 6; q = []
        for t in np.linspace(0, 1, n): ww = w * np.sin(np.pi * min(1, .22 + .78 * t) ) ** .8 * (1.05 - .2 * t) + .002; z = np.cos(tw) * (.112 + .018 * np.sin(t * 2.4) - .10 * t * t) ; xx = x * (1 + .9 * t) + np.sin(tw) * .035; q.append([c + V(xx + u * ww * np.cos(tw * .7), .082 + h * t, z - u * ww * np.sin(tw * .7) + .012 * (1 - u * u) - .015) * s for u in (-1, 0, 1)])
        o += shell(np.array(q), .006, G, G, dens=1.3)
    o += [ball(c + V(0, .115, .128) * s, .018, M_('p3_gem')), tube([c + V(-.20, .16, -.035) * s, c + V(0, .15, -.03) * s, c + V(.20, .16, -.035) * s], [.004, .007, .004], 6, G)]
    m = join(o); m.W = sk.one(len(m.P), 'head'); return join([m] + ribs(sk, M_('p3_rib'), .05, .03, 1.))
from mon_geo import ball
def bandolier(sk, f, ml, mp, n=5, w=.055, h=.13):
    pts = [V(.105, 1.50, .03), V(.04, 1.37, .13), V(-.10, 1.20, .10), V(-.14, 1.12, -.03), V(0, 1.30, -.13), V(.10, 1.48, -.06)]; st = strap(f, pts, .030, .007, .010, 16, ml, cross=3, closed=True); st.W = body_w(sk, st.P); C = catmull(pts[:4], np.linspace(.18, .86, n)); o = [st]
    for k, p in enumerate(C): m = slip(w, h, mp, bow=.004); q = onto(f, p[None], .030)[0]; g = sgrad(f, q[None], .004)[0]; y = np.degrees(np.arctan2(g[0], g[2])); m.P = m.P + V(0, -h * .42, 0); m.tf(rot('y', y) @ rot('x', -6) @ rot('z', (k - 2) * 4), q); m.W = sk.one(len(m.P), 'chest'); o.append(m)
    return o
def bar(c, hx, B, mat, hy=.011, hz=.007): e = B[:, 0] * hx; return tube([c - e, c + e], [hy, hy], 4, mat, 1.4, up=B[:, 2], ell2=hz / hy)
def disc(sk, m1, m2, r=.30, c=None):
    """背后八卦法轮，固定于胸骨"""
    c = V(0, 1.50, -.24) if c is None else c; R = rot('x', 90 - 8); o = [lathe([(r * .80, -.006), (r * .86, -.014), (r * .97, -.014), (r, 0), (r * .97, .014), (r * .86, .014), (r * .80, .006), (r * .80, -.006)], 24, m1, 1.2)]
    for k in range(8):
        a = np.pi / 4 * k; d = V(np.sin(a), 0, np.cos(a)); t = V(d[2], 0, -d[0]); B = np.stack([t, d, np.cross(t, d)], 1)
        for j in range(3): o.append(bar(d * r * (.44 + .115 * j), r * (.115 + .035 * j), B, m2) if (k * 3 + j * 5) % 4 else join([bar(d * r * (.44 + .115 * j) + t * sg * r * .075, r * (.045 + .015 * j), B, m2) for sg in (1, -1)]))
        o.append(tube([d * r * .99, d * r * 1.10, d * r * 1.24], [.020, .013, .001], 5, m1, 1.2))
    m = join(o).tf(R, c); m.W = sk.one(len(m.P), 'chest'); return m
def common(sk, t, f, mats, mst, mrope, hemk):
    C, D, Li, Co, Sa = mats; r = robe(sk, t, f, D, Li, Co, Li, Sa, hemk[0], dict(w=hemk[1], mo=C, mi=Li, taper=(.8, 1., 1.15), pointed=hemk[2]), SLEEVE[t], sashw=.13); fixcoat(r, C); return r
def shoes(sk, mat, curl): return join(boots(sk, mat, tris=380, shaft=.26, r=.052, curl=curl, s=1.02))
def tier1(sk):
    f = torso_sdf(sk, .004, wx=.92); Y = (.55, .47, .32)
    C = MT.cloth('p1_coat', Y, dark=(.24, .19, .125), lite=(.72, .64, .48), grad=[(0, Y), (.55, (.50, .42, .28)), (1, (.26, .21, .15))], trim=[(0, .012), (.012, .075)], trimcol=(.085, .075, .07), art=['1'], artcol=(.085, .075, .07), dirtk=.6, dy=(.0, .5), fold=1.2); D = MT.cloth('p1_body', Y, dark=(.24, .19, .125), lite=(.72, .64, .48), trim=[(0, .06)], trimcol=(.085, .075, .07), art=['1'], artcol=(.085, .075, .07), dirtk=0, fold=1.2); Li = MT.cloth('p1_lin', (.12, .10, .095), dirtk=.3); Co = MT.cloth('p1_col', (.085, .075, .07), dirtk=0); Sa = MT.cloth('p1_sash', (.10, .085, .08), dark=(.03, .03, .03), dirtk=.1, foldf=(8, 40, 8)); MT.cloth('p1_hat', (.075, .07, .072), dark=(.03, .03, .03), lite=(.17, .155, .15), dirtk=.05, foldf=(12, 24, 12)); MT.cloth('p1_trim', (.42, .35, .23), dirtk=0); MT.metal('p1_brass', (.52, .39, .20)); MT.leather('p1_leath', (.13, .10, .08)); P = paper('p1_paper', (.80, .60, .20), (.52, .055, .03)); 
    r = common(sk, 1, f, (C, D, Li, Co, Sa), None, None, (dict(hem=(.40, .45), yh=.09, pl=(9, .030), nv=9, top=(.150, .124)), .20, .0)); r += hung(sk, f, P, (62, 100, 262, 300), .075, .21)
    bt = tube([V(-.17, .99, .10), V(-.18, .93, .10), V(-.18, .87, .11)], [.018, .040, .030], 8, M_('p1_leath')); bt.W = sk.one(len(bt.P), 'hips'); r.append(bt)          # 朱砂葫芦囊
    sh = bandolier(sk, f, M_('p1_leath'), P) + orbs(sk, .075, .22, P)
    br = both(sk, bracer(sk, .040, .033, M_('p1_lin')), foarmw(sk)) + [heldslip(sk, P)]
    return dict(robe=join(r), shoulder=join(sh), bracer=join(br), boots=shoes(sk, M_('p1_lin'), .03), crown=crown1(sk))
def tier2(sk):
    f = torso_sdf(sk, .005, wx=.92); a, b, c = (.075, .235, .225), (.055, .19, .19), (.03, .075, .095)
    C = MT.cloth('p2_coat', a, grad=[(0, a), (.5, b), (1, c)], trim=[(0, .008), (.014, .078)], trimcol=(.66, .69, .66), artcol=(.035, .075, .085), dirtk=.15, dy=(0, .3), weave=520, motifs=(.12, (.30, .52, .47), .32), rough=.74); D = MT.cloth('p2_body', a, dark=(.03, .10, .10), lite=(.20, .42, .38), trim=[(0, .008), (.014, .078)], trimcol=(.66, .69, .66), artcol=(.035, .075, .085), dirtk=0, weave=520, motifs=(.12, (.30, .52, .47), .32), rough=.74); Li = MT.cloth('p2_lin', (.58, .58, .53), dirtk=.15); Co = MT.cloth('p2_col', (.60, .60, .55), dirtk=0); Sa = MT.cloth('p2_sash', (.05, .075, .085), dark=(.02, .03, .035), dirtk=0, foldf=(8, 40, 8))
    MT.metal('p2_silver', (.60, .63, .62), rough=.33, art=CLOUD, arts=.045, wear=(.93, .96, .94)); MT.flat('p2_jade', (.36, .68, .57), .22, 0., var=.35, emi=(.05, .14, .11)); MT.cloth('p2_hat', (.045, .055, .062), lite=(.12, .16, .17), dirtk=0, weave=300, rough=.5); MT.cloth('p2_rib', (.30, .55, .50), dirtk=0); MT.leather('p2_leath', (.055, .065, .07)); P = paper('p2_paper', (.60, .72, .60), (.03, .22, .20), emi=(.16, .52, .42)); CC = MT.cloth('p2_cape', (.052, .075, .088), dark=(.02, .03, .035), lite=(.15, .2, .21), trim=[(0, .007), (.012, .048)], trimcol=(.66, .69, .66), artcol=(.03, .12, .12), dirtk=0, weave=520)
    r = common(sk, 2, f, (C, D, Li, Co, Sa), None, None, (dict(hem=(.43, .49), yh=.07, pl=(9, .034), nv=9, top=(.150, .124)), .20, .06)); r += hung(sk, f, P, (55, 80, 280, 305), .075, .24); r += belt(sk, f, M_('p2_leath'), M_('p2_silver'))
    sc = lambda a, j: .42 * np.sin(a * 2 + j * np.pi / 2) ** 2
    sh = [mantle(sk, f, (CC, CC), M_('p2_lin'), [(1.505, .19, .285, .195), (1.55, .09, .165, .130)], nu=36, n=6, scal=sc)] + orbs(sk, .085, .25, P, M_('p2_silver'))
    br = both(sk, bracer(sk, .042, .034, M_('p2_leath')), foarmw(sk)) + [heldslip(sk, P)]
    return dict(robe=join(r), shoulder=join(sh), bracer=join(br), boots=shoes(sk, M_('p2_leath'), .035), crown=crown2(sk))
def tier3(sk):
    f = torso_sdf(sk, .006, wx=.92); a, b, c, d = (.74, .70, .60), (.70, .63, .52), (.56, .18, .10), (.36, .045, .035)
    C = MT.cloth('p3_coat', a, grad=[(0, a), (.45, b), (.78, c), (1, d)], trim=[(0, .010), (.016, .085)], trimcol=(.86, .65, .30), artcol=(.30, .04, .03), dirtk=0, weave=560, motifs=(.125, (.83, .62, .32), .42), rough=.66); D = MT.cloth('p3_body', a, dark=(.40, .34, .27), lite=(.90, .87, .78), trim=[(0, .010), (.016, .085)], trimcol=(.86, .65, .30), artcol=(.30, .04, .03), dirtk=0, weave=560, motifs=(.125, (.83, .62, .32), .42), rough=.66); Li = MT.cloth('p3_lin', (.46, .065, .045), dirtk=0, dark=(.2, .02, .02)); Co = MT.cloth('p3_col', (.44, .06, .045), trim=[(.003, .010)], trimcol=(.86, .65, .30), dirtk=0); Sa = MT.cloth('p3_sash', (.42, .055, .04), dark=(.18, .02, .02), dirtk=0, foldf=(8, 40, 8))
    MT.metal('p3_gold', (.86, .56, .24), rough=.46, wear=(1., .84, .52), dark=(.2, .07, .03)); MT.metal('p3_art', (.86, .55, .22), rough=.46, art=CLOUD, arts=.05, artd=.002, dark=(.24, .06, .03), wear=(1., .9, .62)); MT.flat('p3_gem', (.75, .10, .05), .2, 0., emi=(.8, .12, .03)); MT.flat('p3_sig', (1., .62, .22), .4, 0., emi=(1., .50, .13)); MT.cloth('p3_hat', (.40, .05, .04), lite=(.62, .12, .08), dirtk=0, rough=.6); MT.cloth('p3_rib', (.80, .74, .62), dirtk=0); MT.leather('p3_leath', (.20, .035, .03)); P = paper('p3_paper', (.86, .60, .20), (.62, .06, .02), emi=(1., .40, .08)); CC = MT.cloth('p3_cape', (.40, .05, .04), dark=(.18, .02, .02), lite=(.6, .12, .08), trim=[(0, .009), (.014, .060)], trimcol=(.86, .65, .30), artcol=(.24, .03, .03), dirtk=0, weave=520)
    r = common(sk, 3, f, (C, D, Li, Co, Sa), None, None, (dict(hem=(.46, .53), yh=.055, pl=(10, .038), nv=9, top=(.150, .124)), .22, .08)); r += hung(sk, f, P, (55, 80, 280, 305), .08, .26); r += belt(sk, f, M_('p3_leath'), M_('p3_gold'), big=True)
    sc = lambda a, j: .55 * np.sin(a * 2 + j * np.pi / 2) ** 2
    sh = [mantle(sk, f, (M_('p3_cape'), M_('p3_cape')), M_('p3_lin'), [(1.505, .20, .31, .205), (1.553, .095, .175, .135)], nu=36, n=6, scal=sc), disc(sk, M_('p3_art'), M_('p3_sig'))] + orbs(sk, .095, .28, P, M_('p3_gold'))
    br = both(sk, bracer(sk, .043, .035, M_('p3_leath')), foarmw(sk)) + both(sk, armplate(sk, M_('p3_art'), .45, .92, .052, .043, flare=.005), foarmw(sk)) + [heldslip(sk, P)]
    return dict(robe=join(r), shoulder=join(sh), bracer=join(br), boots=shoes(sk, M_('p3_leath'), .045), crown=crown3(sk))
def beard(sk):
    c, s = HC(sk); o = []
    for x, w, l in ((0, .026, 1.), (.010, .016, .8), (-.010, .016, .8)): o.append(cw(sk, strand([c + V(x, -.100, .078) * s, c + V(x * 1.2, -.125, .092) * s, c + V(x * .8, -.125 - .085 * l, .092) * s], w, .55, 3, 6, M_('hair_str'), taper=(.5, 1., .8, .04), up=(0, 0, 1)), 'beard', 'head', .15))
    for sg in (1, -1): m = strand([c + V(sg * .003, -.060, .0985) * s, c + V(sg * .018, -.062, .092) * s, c + V(sg * .030, -.074, .080) * s, c + V(sg * .034, -.100, .074) * s], .0075, .6, 2, 6, M_('hair_str'), taper=(.6, 1, .8, .05), up=(0, 0, 1)); m.W = sk.one(len(m.P), 'head'); o.append(m)
    return o
def build(fast=False):
    sk, hu = rig_t(); base = base_parts(sk, dict(jaw=.83, chin=.80, cheek=.80, full=.35, nose=.90, brow=.75, lip=.78, lid=.0012, smile=.0008, eye=.0148, neck=.043), 640, dict(tone=(.77, .61, .50), browk=.62, browang=.12, lid=.0012, iris=(.10, .07, .05), cavk=.55), longhair=False); base['hair'] = join([base['hair']] + beard(sk)); S = 512 if fast else 1024; at = []
    t = {1: tier1(sk), 2: tier2(sk), 3: tier3(sk)}; a0 = Atlas('hero_tbase', S); fin = {k: finalize(m) for k, m in base.items()}; a0.parts = list(fin.values()); T = {i: {f'{k}_t{i}': finalize(m) for k, m in t[i].items()} for i in t}
    a0.bake(occ=[T[1]['robe_t1']], aodist=.18); at.append((a0, fin))
    for i in t: a = Atlas(f'hero_talisman_t{i}', S, ao=.5); a.parts = list(T[i].values()); a.bake(occ=[fin['body'], fin['head']], aodist=.22); at.append((a, T[i]))
    return sk, hu, at
if __name__ == '__main__':
    t0 = time.time(); sk, hu, at = build(FAST); import hero_talisman_clips as TC; print('geo', time.time() - t0, flush=True)
    meta = dict(attach=dict(weapon='hand_r', sheath='back'), tiers=dict(common=['body', 'head', 'hair'], parts=['robe', 'shoulder', 'bracer', 'boots', 'crown'], pattern='{part}_t{1..3}'))
    export('hero_talisman', at, sk, hu, TC.clips(), 1.82, .36, meta=meta, sockets=['hand_r', 'hand_l', 'head', 'back', 'chest', 'foot_l', 'foot_r']); print('total', time.time() - t0, flush=True)
