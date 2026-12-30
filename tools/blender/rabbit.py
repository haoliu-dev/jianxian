"""小满的兔子灯：白纸扎小兔，红眼长耳，竹签提手，歪倒在草里。rabbit_lantern 亮 / rabbit_lantern_off 灭。 run.sh rabbit.py [id...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from yao_lib import *
from env_kit import out_env
def scr(f, c, r, res, tris, mat, dens=1.): c = np.asarray(c, float); r = np.asarray(r, float); return sculpt(f, c - r, c + r, res, tris, mat, dens)
def rabbit(lit):
    n_ = 'rl' + str(int(lit)); W, WS, WL = ((1., .97, .90), (.95, .82, .62), (1., 1., .97)) if lit else ((.60, .63, .68), (.34, .38, .48), (.72, .76, .82)); HC = V(0, .40, .20); BC = V(0, .235, -.10); P = []
    def glow(c, b, o, k=1.):
        if lit: h = np.exp(-np.sum((c.P - V(0, .28, -.02)) ** 2, 1) / .16); o['emi'] = b * V(1., .84, .58) * (k * (.20 + .26 * h))[:, None]
        return b
    def ribs(c, b, a): return mix(b, (.80, .52, .28) if lit else (.42, .40, .42), Sx(a, .003) * .75)   # 竹篾骨透出来
    def bp(c, b, o): q = c.P - BC; return glow(c, ribs(c, b, np.minimum(np.abs((q[:, 2] / .105 + 100.5) % 1 - .5) * .105 - .003, np.abs(q[:, 0]) - .003)), o)
    def hp(c, b, o):
        q = c.P - HC; x, y, z = q.T; ax = np.abs(x); b = mix(b, (1., .60, .56), np.exp(-((ax - .105) ** 2 + (y + .045) ** 2) / .0011) * (z > 0) * (.85 if lit else .5)); b = glow(c, b * (V(.74, .70, .64) if lit else 1.), o, .30)
        e = np.hypot((ax - .076) / .88, y - .022) - .042; m = Sx(e, .004) * (z > .02); b = mix(b, (.55, .0, .02) if lit else (.55, .10, .14), m); hl = Sx(np.hypot(ax - .064, y - .040) - .013, .003) * (z > .02); b = mix(b, (1, .95, .92), hl); ns = Sx(np.hypot(x / 1.4, y + .030) - .013, .003) * (z > .05); mo = Sx(np.abs(np.hypot(ax - .020, y + .052) - .020) - .0045, .003) * (y < -.050) * (z > .05); b = mix(b, (.90, .20, .28), np.maximum(ns, mo)); s = np.maximum.reduce([m, ns, mo])
        o['emi'] = o['emi'] * (1 - s)[:, None] + (np.array([.30, .0, .01])[None] * m[:, None] if lit else 0); return b
    pm(n_ + 'body', W, WS, WL, bp, fold=.15, edge=.2); pm(n_ + 'head', W, WS, WL, hp, fold=.1, edge=.2); pm(n_ + 'ear', W, WS, WL, lambda c, b, o: glow(c, mix(b, (1., .56, .54) if lit else (.70, .50, .56), Sx(np.abs(c.u - .25) - .11, .03) * ss(.06, .16, c.v) * ss(.95, .82, c.v)), o, 1.1), fold=.1, edge=.2)
    P.append(scr(lambda p: smin(ell(p, BC, (.180, .185, .250)), ell(p, BC + V(0, .03, -.265), (.062, .062, .062)), .012), BC + V(0, 0, -.03), (.21, .21, .33), .022, 190, M_(n_ + 'body'), 1.3)); P.append(scr(lambda p: smin(ell(p, HC, (.165, .150, .150)), ell(p, HC + V(0, -.040, .085), (.085, .062, .080)), .04), HC, (.19, .18, .20), .019, 220, M_(n_ + 'head'), 2.))
    for s in (1, -1):   # 长耳：V 字张开、略向后仰，正对俯视镜头；右耳尖折一下
        b0 = HC + V(s * .065, .105, -.02); q = [b0, b0 + V(s * .075, .15, -.06), b0 + V(s * .130, .29, -.14), b0 + V(s * .150, .41, -.23)] if s > 0 else [b0, b0 + V(s * .085, .15, -.06), b0 + V(s * .165, .27, -.13), b0 + V(s * .255, .28, -.10)]; P.append(strand(q, .125, .35, 5, 7, M_(n_ + 'ear'), 1.4, taper=(.62, 1., 1.05, .85, .16), up=(0, .62, .79)))
    for m in P[1:]: m.tf(None, -HC).tf(rot('x', -40)).tf(None, HC)   # 仰脸看人
    P += [scr(lambda p, c=V(s * .090, .085, .085): ell(p, c, (.052, .042, .075)), V(s * .090, .085, .085), (.07, .06, .09), .022, 36, M_(n_ + 'body'), .8) for s in (1, -1)]
    # 朱红领结、背上的系绳与斜搭着的竹签
    k = 1. if lit else .62; pm(n_ + 'red', tuple(np.array((.90, .16, .12)) * k), None); pm(n_ + 'bam', tuple(np.array((.74, .62, .30)) * k), None, None, lambda c, b, o: mix(b, b * .5, Sx(np.abs((c.v * 6) % 1 - .5) - .03, .02))); RD = M_(n_ + 'red')
    P += [strand([V(0, .275, .235), V(s * .070, .300, .235), V(s * .125, .270, .215)], .075, .4, 2, 3, RD, taper=(.35, 1., .8), up=(0, .3, 1)) for s in (1, -1)]; P.append(tube([BC + V(0, .175, 0), V(-.02, .52, -.16), V(-.17, .46, -.30)], [.007, .007, .007], 3, RD)); tip = V(-.17, .46, -.30)
    A = rot('z', 13) @ rot('x', -6); P = [m.tf(A) for m in P]; tip = A @ tip; P.append(tube([tip + V(.03, .015, -.02), V(-.46, .20, -.06), V(-.66, .035, .16)], [.013, .015, .017], 5, M_(n_ + 'bam'))); P.append(strand([V(-.60, .09, .10), V(-.66, .05, .20), V(-.70, .02, .30)], .055, .8, 2, 3, RD, taper=(.5, 1., .7)))
    m = join(P); m.tf(None, V(0, -m.P[:, 1].min() - .015, 0)); meta = dict(use='任务件·小满的兔子灯' + ('(亮)' if lit else '(灭)') + '，正面 +Z'); meta.update(dict(light=[[0, .45, .25, '#ffe2b0', 12, 5]]) if lit else {}); out_env('rabbit_lantern' + ('' if lit else '_off'), [m], 512, .4, meta=meta, ao=.3)
ALL = dict(rabbit_lantern=lambda: rabbit(True), rabbit_lantern_off=lambda: rabbit(False))
if __name__ == '__main__':
    for k in (ARGV or ALL): ALL[k]()
