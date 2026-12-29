"""独立武器 GLB：握把原点、刃 +Y、刃面法线 X(刃口 ±Z)。 run.sh weapons.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np
from fx.core import *; from fx.rig import *; from fx.build import *; from fx.parts import *; from fx import mats as MT; from fx.mats import M_, CLOUD, KEY
def blade(y0, y1, w0, w1, th, mat, n=12, tip=.10, fuller=0., curve=0., jag=None, dens=1.):
    """双刃剑身：菱形截面。截面 8 点"""
    ys = np.concatenate([np.linspace(y0, y1 - tip, n), y1 - tip * (1 - np.array([.35, .65, .88, 1.]))]); Q = []
    for i, y in enumerate(ys):
        t = (y - y0) / (y1 - y0); w = lerp(w0, w1, t) / 2 * (1 if y <= y1 - tip else np.sqrt(max(0, 1 - ((y - y1 + tip) / tip) ** 1.7))) + 1e-4; d = th / 2 * (1 - .45 * t) * min(1, w / (w1 / 2) + .15); cz = curve * t * t; j = 0 if jag is None else jag(t)
        Q.append([(0, y, cz + w - j), (d * .55, y, cz + w * .62), (d, y, cz + w * .18), (d * (1 - fuller), y, cz), (d, y, cz - w * .18), (d * .55, y, cz - w * .62), (0, y, cz - w), (-d * .55, y, cz - w * .62), (-d, y, cz - w * .18), (-d * (1 - fuller), y, cz), (-d, y, cz + w * .18), (-d * .55, y, cz + w * .62)])
    g = grid(np.array(Q), mat, dens, True, False, 28); return g
def tassel(y, mat, l=.20): c = V(0, y, 0); return join([tube([c, c + V(.004, -.02, .02), c + V(.0, -.05, .035)], [.0025] * 3, 5, mat), strand([c + V(0, -.045, .035), c + V(0, -.09, .04), c + V(0, -.05 - l, .042)], .026, .8, 4, 7, mat, taper=(.35, .8, .9, 1., .75)), tube([c + V(0, -.045, .035), c + V(0, -.062, .037)], [.011, .009], 7, mat)])
def steel(name, col, dark, wear, emi=None, pat=0., pit=.4, seed=71):
    def f(c):
        ed = np.abs(c.P[:, 2]); n = fbm(c.P, (30, 12, 30), 4, seed); fold = np.sin((c.P[:, 1] * 60 + 5 * fbm(c.P, (20, 9, 20), 3, seed + 1) + ed * 160)) * pat; b = np.broadcast_to(np.array(col, float), (c.n, 3)) * (1 + .15 * n + .22 * fold)[:, None]; w = ss(.06, .35, c.cv) ; sh = ss(.60, .75, np.abs(c.N[:, 0]) < .93); g = ss(.25, .6, fbm(c.P, 24, 4, seed + 4)) * pit; b = mix(b, dark, g); b = mix(b, wear, np.clip(w * .9, 0, 1)); o = dict(col=b, rough=np.clip(.30 + .12 * n + g * .4 - w * .1, .14, 1), metal=1 - g * .5, h=n * .0003 - g * .0012)
        if emi is not None:
            d1, d2, _ = worley(c.P + fbm(c.P, 30, 3, 5)[:, None] * .015, (34, 11, 34), seed + 7); k = ss(.10, .02, d2 - d1) * ss(.0, .25, fbm(c.P, 7, 3, 9) + .22) + ss(.0045, .001, ed) * 0; ru = np.zeros(c.n); o['emi'] = np.array(emi) * k[:, None] + np.array([.55, .10, .02]) * (ss(.35, .0, d2 - d1) * .16)[:, None]; o['col'] = mix(b, (1, .55, .2), k); o['h'] = o['h'] - k * .0025
        return o
    return MT.reg(name, f)
def build(t):
    if t == 1:
        B = steel('w1_steel', (.42, .43, .44), (.16, .11, .08), (.86, .87, .88), pit=.65); G = MT.metal('w1_brass', (.42, .33, .19), wear=(.80, .66, .40), patina=(.16, .24, .20)); L = MT.leather('w1_grip', (.17, .11, .07), wrap=.016); T = MT.cloth('w1_tas', (.42, .10, .07), weave=0, dirtk=0)
        m = [blade(.10, 1.02, .050, .036, .013, B), join(shellbox(.085, .066, .020, .016, G)), tube([V(0, y, 0) for y in (-.11, -.05, .0, .05, .085)], [.0135, .0155, .0145, .0155, .0145], 10, L, 1.5, ell2=1.25), lathe([(0, -.150), (.014, -.148), (.020, -.135), (.020, -.122), (.013, -.110)], 10, G, 1.5)]
    elif t == 2:
        B = steel('w2_steel', (.56, .60, .63), (.20, .25, .28), (.93, .96, .97), pat=.3, pit=.15); G = MT.metal('w2_silver', (.60, .58, .50), art=CLOUD, arts=.034, artd=.001, wear=(.95, .92, .80)); J = MT.flat('w2_jade', (.33, .62, .52), .22, 0., var=.35); L = MT.leather('w2_grip', (.07, .10, .13), wrap=.013); T = MT.cloth('w2_tas', (.30, .52, .46), weave=0, dirtk=0)
        m = [blade(.115, 1.10, .056, .038, .015, B, fuller=.35), join(shellbox(.095, .085, .026, .018, G, wing=.030)), tube([V(0, y, 0) for y in (-.12, -.05, .0, .05, .09)], [.0135, .0155, .0145, .0155, .0145], 10, L, 1.5, ell2=1.25), lathe([(0, -.166), (.012, -.164), (.021, -.150), (.021, -.134), (.013, -.120)], 12, G, 1.5), bevelbox((0, .100, 0), (.0165, .013, .013), .006, None, J, 2.), tassel(-.150, T, .13)]
    else:
        B = steel('w3_steel', (.13, .115, .12), (.05, .035, .035), (.72, .58, .42), emi=(1., .40, .08), pit=.35); G = MT.metal('w3_gold', (.78, .56, .26), art=CLOUD, arts=.036, artd=.0014, wear=(1., .88, .6), dark=(.16, .06, .03), emi=None); L = MT.leather('w3_grip', (.16, .035, .03), wrap=.013); T = MT.cloth('w3_tas', (.62, .13, .06), weave=0, dirtk=0); rg = np.random.RandomState(3).rand(40)
        jag = lambda t: np.interp(t, np.linspace(0, 1, 40), rg) ** 3 * .016
        wing = []
        for sg in (1, -1):
            q = [];
            for i, t_ in enumerate(np.linspace(0, 1, 8)): z = sg * (.018 + .080 * t_); y = .100 + .055 * np.sin(t_ * 2.2) - .02 * t_ + .05 * t_ ** 3; w = .020 * (1 - t_) ** .6 + .0015; q.append([(x * .011 * (1 - .7 * t_), y + u * w, z) for x, u in ((1, 0), (.6, .7), (0, 1), (-.6, .7), (-1, 0), (-.6, -.7), (0, -1), (.6, -.7))])
            g = grid(np.array(q), G, 1.3, True, sg > 0, 40); wing.append(g)
        m = [blade(.12, 1.20, .066, .046, .018, B, n=20, fuller=.3, jag=jag, tip=.14)] + wing + [bevelbox((0, .108, 0), (.020, .026, .024), .008, None, G, 1.5), tube([V(0, y, 0) for y in (-.13, -.05, .0, .05, .09)], [.0135, .016, .0148, .016, .0148], 10, L, 1.5, ell2=1.25), lathe([(0, -.186), (.010, -.178), (.024, -.160), (.022, -.142), (.013, -.130)], 8, G, 1.5), tassel(-.160, T, .16)]
    return join(m)
def shellbox(y, w, h, d, mat, wing=0.):
    q = []; 
    for t in np.linspace(-1, 1, 9): z = t * w; k = 1 - .35 * t * t; yy = y + wing * t * t; q.append([(d * k * c, yy + h * k * (.62 + .38 * abs(t)) * s, z) for c, s in ((1, 0), (.7, .8), (0, 1), (-.7, .8), (-1, 0), (-.7, -.8), (0, -1), (.7, -.8))])
    q = [[(0, q[0][0][1], q[0][0][2])] * 8] + q + [[(0, q[-1][0][1], q[-1][0][2])] * 8]; return [grid(np.array(q), mat, 1.4, True, True, 45)]
NAMES = {1: 'weapon_sword_t1', 2: 'weapon_sword_t2', 3: 'weapon_sword_t3'}
if __name__ == '__main__':
    for t, n in NAMES.items():
        m = finalize(build(t)); a = Atlas(n, 512, q=88); a.parts = [m]; a.bake(aodist=.05, ground=False, aores=256); export(n, [(a, {n: m})], height=1.1, radius=.1, meta=dict(kind='weapon', tier=t, tip=[0, round(float(m.P[:, 1].max()), 3), 0], base=[0, .14, 0]))
