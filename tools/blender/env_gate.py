"""青冥山门：三间四柱三楼的木牌坊。明间高、次间低，瓦顶正脊、斗拱、匾额，柱脚抱鼓石。 run.sh env_gate.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_lib import *
if __name__ == '__main__': bright(TOWN)
X1, X2 = 3.3, 5.75   # 明柱、边柱(游戏碰撞按这两个数，见 mountain_path.ts)
def dougong(xs, y, k=1.):
    """一排斗拱：坐斗、十字拱、升、挑檐小斗"""
    out_, mst = [], None
    for x in xs:
        if mst is None:
            c = lambda a, b, d: (a * k, b * k, d * k)
            mst = [bx((0, y + .06 * k, 0), c(.11, .07, .15), WB, dens=.6, ax=0), bx((0, y + .17 * k, 0), c(.30, .05, .055), WR, dens=.6, ax=0), bx((0, y + .17 * k, 0), c(.055, .05, .42), WR, dens=.6, ax=0)] + [bx((sx * .25 * k, y + .27 * k, 0), c(.065, .05, .08), WB, dens=.6, ax=0) for sx in (-1, 1)] + [bx((0, y + .27 * k, s * .36 * k), c(.08, .05, .065), WB, dens=.6, ax=0) for s in (-1, 1)] + [bx((0, y + .37 * k, s * .36 * k), c(.40, .045, .05), WR, dens=.6, ax=0) for s in (-1, 1)]
            x0 = x; mst = [m.tf(None, (x, 0, 0)) for m in mst]; out_ += mst
        else: out_ += [inst(m, None, (x - x0, 0, 0)) for m in mst]
    return out_
@env
def act1_gate():
    m = []; r = RS(101); drum = None
    for x, h, rr in ((-X1, 5.25, .215), (X1, 5.25, .215), (-X2, 3.75, .175), (X2, 3.75, .175)):
        m.append(tube([(x, .3, 0), (x, h * .4, 0), (x, h * .75, 0), (x, h, 0)], [rr, rr * .99, rr * .96, rr * .9], 10, WR, .55)); q = m[-1]; q.x.update(gl=q.P[:, 1].copy(), ga=np.sin(q.u * 6.283) * .2, gb=np.cos(q.u * 6.283) * .2)
        if drum is None:   # 抱鼓石：须弥座上前后各一面鼓
            f = lambda P: np.minimum.reduce([box(P, (x, .14, 0), (.36, .24, .74), .03), box(P, (x, .44, 0), (.27, .10, .66), .03), np.maximum(np.abs(P[:, 0] - x) - .115, np.hypot(np.abs(P[:, 2]) - .43, P[:, 1] - .88) - .34), np.maximum(np.abs(P[:, 0] - x) - .15, np.hypot(np.abs(P[:, 2]) - .43, P[:, 1] - .88) - .17), box(P, (x, .70, 0), (.13, .25, .40), .03)]) + .010 * fbm(P, 5, 3, 102)
            drum = sc(f, (x - .5, -.1, -.9), (x + .5, 1.32, .9), .032, 1100, S3, .7); m.append(drum); xd = x
        else: m.append(inst(drum, None, (x - xd, 0, 0)))
    # 明间：大额枋、花板嵌匾、小额枋、平板枋
    m += [beam((0, 3.78, 0), (X1 - .1, .16, .11), WR, dens=.6, n=4), beam((0, 5.02, 0), (X1 + .30, .15, .13), WR, dens=.6, n=4), beam((0, 5.21, 0), (X1 + .42, .05, .24), WB, dens=.5)]
    m += [bx((s * 2.42, 4.40, 0), (.70, .46, .045), WB, dens=.6) for s in (-1, 1)] + [beam((s * 1.66, 4.40, 0), (.06, .47, .08), WR, dens=.6) for s in (-1, 1)]
    PQ = plaque('pq_qingming', '青冥', base=(.035, .05, .07), ink=(.95, .72, .28), worn=.25, marg=.12)
    for s in (1, -1): m += [quad((0, 4.42, s * .17), (s * 1.42, 0, 0), (0, .50, s * .045), PQ, 1.5)]
    m += [bx((0, 4.42, 0), (1.52, .57, .13), WR, dens=.6)]
    # 次间
    xc, hw = (X1 + X2) / 2, (X2 - X1) / 2
    for s in (-1, 1): m += [beam((s * xc, 2.80, 0), (hw - .1, .13, .09), WR, dens=.6), beam((s * (xc + .08), 3.58, 0), (hw + .16, .12, .10), WR, dens=.6), beam((s * (xc + .10), 3.73, 0), (hw + .22, .04, .20), WB, dens=.5), bx((s * xc, 3.19, 0), (hw - .15, .27, .04), WB, dens=.6), bx((s * xc, 3.19, 0), (hw - .42, .15, .06), WR, dens=.6)]
    # 雀替：柱与枋的夹角
    for x, y, d in ((-X1, 3.62, 1), (X1, 3.62, -1), (-X1, 2.67, -1), (X1, 2.67, 1), (-X2, 2.67, 1), (X2, 2.67, -1)): m += [bx((x + d * .42, y - .06, 0), (.26, .06, .05), WB, dens=.6), bx((x + d * .32, y - .18, 0), (.15, .06, .05), WB, dens=.6)]
    m += dougong(np.linspace(-X1 - .1, X1 + .1, 7), 5.26, 1.05); m += dougong(np.linspace(xc - .75, xc + 1.0, 3), 3.77, .8); m += dougong(-np.linspace(xc - .75, xc + 1.0, 3), 3.77, .8)
    # 三座瓦顶：檐角微翘，正脊平直，脊端吻兽
    m += gable(8.5, 1.25, 6.62, .86, up=.34, mat=TI, th=.10, rh=.36, rmat=S3, rup=.05, nu=15)
    A = gable(3.05, 1.0, 4.86, .66, x0=xc + .22, up=.28, mat=TI, th=.09, rh=.28, rmat=S3, rup=.05, nu=11); A = list(flat_(A)); m += A + turn(A, None, (-2 * (xc + .22), 0, 0))
    m += [beam((0, 5.74, s * .40), (X1 + .5, .05, .05), WR, dens=.4) for s in (-1, 1)]
    for s in (-1, 1): m += lantern_paper((s * 2.1, 3.02, 0), 1.15, False) + [tube([(s * 2.1, 3.62, 0), (s * 2.1, 3.32, 0)], .01, 4, RP)]
    tufts([(-3.2, 0, .85), (3.75, 0, .3), (5.6, 0, -.8), (-6.1, 0, .2)], LG, r, 4, .4, .3, None, m)
    out('act1_gate', m, 1024, 6., aodist=.6, tall=True, use='青冥山门·三间四柱牌坊，明间净宽 6.1；柱脚 x=±3.3/±5.75')
if __name__ == '__main__': run({'act1_gate': act1_gate})
