"""女剑仙佩剑：修长秀美。 run.sh jian_sword.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from jian import *
from weapons import blade
def steelt(name, col, core, emi):
    def f(c): z = np.abs(c.P[:, 2]); y = c.P[:, 1]; n = fbm(c.P, (30, 6, 30), 2, 3); b = np.broadcast_to(np.array(col, float), (c.n, 3)) * (1 + .06 * n)[:, None]; k = ss(.0042, .0026, z) * (y > .13) * (y < .92); b = mix(b, core, k); b = mix(b, (1, 1, 1), ss(.010, .0145, z) * .6); return dict(col=b, rough=np.full(c.n, .22), metal=np.full(c.n, .6), emi=np.array(emi)[None] * k[:, None])
    return MT.reg(name, f)
def sword(t):
    r = t == 2; B = steelt(f'js{t}', (.80, .87, .93), (.95, .42, .14) if r else (.45, .52, .60), (.8, .22, .04) if r else (0, 0, 0)); G = gold(f'js{t}g') if r else gold(f'js{t}g', (.62, .60, .55), (.3, .28, .26)); L = silk(f'js{t}l', (.10, .13, .19), fold=.2); R = silk(f'js{t}r', CIN, (.38, .04, .045), (.93, .27, .15)); J = flat(f'js{t}j', (.45, .80, .68), .25, (.06, .15, .11))
    o = [blade(.075, 1.02, .034, .024, .0085, B, n=6, tip=.13)]
    for sg in (1, -1):       # 鹤翼格
        q = []
        for u in np.linspace(0, 1, 6): z = sg * (.004 + .060 * u); y = .068 + .034 * u ** 1.6 - .012 * np.sin(u * 3); w = .0115 * (1 - u) ** .6 + .0008; q.append([(a * .0075 * (1 - .6 * u), y + b * w, z) for a, b in ((1, 0), (0, 1), (-1, 0), (0, -1))])
        o.append(grid(np.array(q), G, 1.4, True, sg > 0, 40))
    o += [lathe([(.0095, .050), (.0125, .060), (.0115, .078), (.006, .086)], 8, G, 1.4), tube([V(0, y, 0) for y in (-.105, -.03, .05)], [.0100, .0112, .0100], 8, L, 1.4, ell2=1.15), lathe([(0, -.140), (.008, -.134), (.0145, -.122), (.0125, -.108), (.0095, -.102)], 8, G, 1.4)]
    if r: o.append(lathe([(0, .0), (.006, .002), (.0075, .006), (.004, .010), (0, .011)], 6, J, 1.4).tf(rot('z', -90)).tf(t=V(.0085, .068, 0)))
    c = V(0, -.136, 0); o += [tube([c, c + V(0, -.018, .012), c + V(0, -.035, .018)], [.0018] * 3, 4, R), tube([c + V(0, -.035, .018), c + V(0, -.050, .019)], [.0075, .0060], 6, J if r else G), strand([c + V(0, -.048, .019), c + V(0, -.10, .024), c + V(0, -.25, .030)], .022, .7, 3, 6, R, taper=(.4, .9, 1., .8))]; return join(o)
if __name__ == '__main__':
    for t in (1, 2):
        n = f'weapon_sword_v2_t{t}'; m = finalize(sword(t)); a = Atlas(n, 512, q=90, ao=.2); a.parts = [m]; a.bake(aodist=.05, ground=False, aores=256); export(n, [(a, {n: m})], height=1.1, radius=.1, meta=dict(kind='weapon', tier=t, shade='toon', tip=[0, 1.02, 0], base=[0, .12, 0]))
