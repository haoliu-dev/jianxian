"""幕一补件：能敲的门(关/开)、出殡的红纸轿(整/散)。 run.sh env_mb1.py [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from env_lib import *
from env_town import BB
from env_dungeon import IR
from env_burnt import PLB, TIB, CH, ruinwall
E_ = {}
def env(f): E_[f.__name__] = f; return f
CH_.update({'庚': 'v5,0,5,1.4 h1.6,1.5,9.2,1.5 p1.6,1.5,1.6,6,.5,9.6 h3,3.1,8,3.1 v8,3.1,8,6.3 h2.4,4.7,9.5,4.7 h3,6.3,8,6.3 v5.3,2.1,5.3,6.3 p5.3,6.3,4.6,8.2,2.2,9.8 d5.4,6.7,9.3,9.8', '甲': 'h2,1,8,1 v2,1,2,6 v8,1,8,6 h2,3.5,8,3.5 h2,6,8,6 v5,1,5,10', '子': 'h2,1,8,1 d8,1,5,3.4 p5,3.4,5,9.4,3.6,8.8 h.6,5.2,9.4,5.2', '丙': 'h.8,1,9.2,1 v1.6,3.2,1.6,10 h1.6,3.2,8.4,3.2 v8.4,3.2,8.4,9.8 p5,1,4.8,5,2.8,7.4 d5,4.8,7.2,7',
            '午': 'd3.6,.2,1.8,3 h3,2.2,8.6,2.2 h.6,5.4,9.4,5.4 v5,2.2,5,10', '壬': 'd7.6,.4,2,1.8 h1,5,9,5 v5,1.2,5,9.4 h2,9.4,8,9.4', '申': 'h2,2.4,8,2.4 v2,2.4,2,7.4 v8,2.4,8,7.4 h2,5,8,5 h2,7.4,8,7.4 v5,.2,5,10'})
# ---------- 门 ----------
DW = wood('mbdoor', (.30, .215, .14), dark=(.07, .05, .035), seed=1301, worn=.5); DW = M_('mbdoor'); DF = wood('mbframe', (.20, .145, .10), dark=(.05, .035, .025), seed=1303, worn=.4); DF = M_('mbframe'); DARK = MT.flat('mbdark', (.012, .010, .010), .97, 0.)
RING = MT.metal('mbring', (.46, .34, .15), wear=(.75, .58, .28), patina=(.12, .16, .11), rough=.45)
def _god(flip, torn):
    """门神：盔、脸、长须、袍、一柄长斧；掉色、缺角"""
    def ink(c):
        x = (c.u - .5) * (-1 if flip else 1); y = c.v; S = lambda d, w=.012: ss(w, w * .35, np.abs(d)); el = lambda a, b, r, q: np.hypot((x - a) / r, (y - b) / q) - 1; face = el(0, .27, .13, .085); robe = np.maximum(np.abs(x) - (.13 + .42 * (y - .36)), np.maximum(.36 - y, y - .93)); helm = np.maximum(el(0, .22, .16, .11), y - .235)
        r = np.maximum.reduce([S(face, .10), ss(.02, -.02, helm) * .9, S(robe), ss(.02, .012, np.abs(np.abs(x) - .05)) * ss(.018, .010, np.abs(y - .262)), ss(.075, .05, np.abs(x) + (y - .33) * .25) * (y > .31) * (y < .47) * (.55 + .45 * np.sin(x * 260)), S(np.hypot(x, y - .58) - .085, .014), S(np.abs(x) - .10 - .2 * (y - .4), .010) * (y > .5) * (y < .93), ss(.016, .009, np.abs(x + .30)) * (y > .10) * (y < .95), ss(.02, -.01, np.hypot((x + .36) / .09, (y - .20) / .085) - 1) * (x < -.29)])
        e = np.minimum(np.minimum(c.u, 1 - c.u), np.minimum(c.v, 1 - c.v) * 1.5); return np.maximum(r, ss(.045, .036, e) * ss(.022, .030, e)) * ss(-.45, .0, fbm(c.P, 7, 3, 1311))
    def alpha(c): n = fbm(c.P, 5, 4, 1312 + torn) * .16; k = (c.v - .55) * .9 + (c.u - .4) * (.9 if not flip else -.9) if torn else -np.ones(c.n); return ((k + n < .18) & (np.minimum(np.minimum(c.u, 1 - c.u), np.minimum(c.v, 1 - c.v)) > .012 + np.abs(n) * .10)).astype(float)
    return paper(f'mbgod{int(flip)}', (.66, .25, .15), ink, (.06, .035, .03), alpha=alpha, seed=1313 + flip)
SLIP = paper('mbslip', (.74, .71, .62), lambda c: words('平安', c.u, (c.v - .1) / .8, True, .10) * .95, (.45, .05, .03), alpha=lambda c: (c.v < .95 + .05 * np.sin(c.u * 17)).astype(float), seed=1317)
def leaf(s, paper_=True):
    """一扇门：合页在 x=s*.93，门板朝里伸到中缝；原点在合页"""
    m = []; W = .92; n = 4
    for i in range(n): x = -s * (W * (i + .5) / n); m.append(bx((x, 1.19, 0), (W / n / 2 - .004, 1.055 - .012 * (i % 2), .028), DW, ax=1, dens=1.1))
    m += [bx((-s * W / 2, y, .040), (W / 2 - .05, .045, .018), DF, ax=0, dens=.8) for y in (.38, 2.02)] + [bx((-s * W / 2, y, -.040), (W / 2 - .05, .05, .018), DF, ax=0, dens=.7) for y in (.38, 1.2, 2.02)]
    x = -s * (W - .13); m += [lathe([(0, .03), (.030, .026), (.055, .010), (.062, 0)], 10, RING, 1.6).tf(rot('x', 90), (x, 1.16, .030)), torus_mesh((x, 1.085, .070), .070, .010, 14, 5, RING, 1.6)] + [lathe([(0, .012), (.016, .006), (.018, 0)], 6, IR, 1.).tf(rot('x', 90), (-s * (W * (i + .5) / n), y, .058)) for i in range(n) for y in (.38, 2.02)]
    if paper_: g = quad((-s * .52, 1.60, .036), (.225, 0, 0), (0, .36, 0), _god(s < 0, s < 0), 2.2); m.append(g)
    return m
def frame():
    m = [bx((s * 1.02, 1.22, 0), (.085, 1.22, .12), DF, ax=1, dens=.8) for s in (-1, 1)] + [beam((0, 2.34, .01), (1.16, .10, .14), DF, dens=.8, n=4), bx((0, .06, .0), (.93, .06, .10), DF, ax=0, dens=.8), bx((0, 2.50, .06), (1.10, .025, .20), DF, rot('x', 8), dens=.7, ax=0)]
    m += [bx((x, 2.34, .16), (.05, .05, .03), DW, rot('z', 45), 1.) for x in (-.45, .45)] + [bx((0, .03, .30), (.62, .05, .19), S3, rot('y', 1.5), .8)]
    m += [strip((s * 1.02, 2.10, .165), 1.15, .15, SLIP, 1 if s > 0 else 2, wind=.012, n=5) for s in (-1, 1)]; return m
def bay():
    """门斗：熏黑的土墙、残瓦单坡顶。废屋没了正墙，门得有东西靠；屋前那根檐檩正好架在坡顶底下"""
    m = [k for s in (-1, 1) for k in ruinwall([-1.04, -.7, -.35, -.05], [2.86, 2.76, 2.64, 2.54], 0, .075, PLB, 1351 + s, rot('y', -90), (s * 1.03, 0, 0))] + ruinwall(np.linspace(-1.08, 1.08, 4), [2.84, 2.88, 2.80, 2.86], -1.05, .075, PLB, 1354)
    Q = np.array([[(-1.34 + 2.68 * u + .03 * np.sin(v * 7), 3.02 - .50 * v - .05 * np.sin(u * 5 + 1) * v - .05 * np.sin(np.pi * u), -1.22 + (1.68 + .05 * np.sin(u * 11)) * v) for u in np.linspace(0, 1, 9)] for v in np.linspace(0, 1, 5)]); return m + [shell(Q, .07, TIB, CH, False, .85, .3, True, 55)]
@env
def village_door():
    out('village_door', frame() + grp(leaf(1), None, (.93, 0, .02)) + grp(leaf(-1), None, (-.93, 0, .02)) + bay(), 1024, .5, aodist=.35, use='荒祠村民居双扇门(关)，正面 +Z，贴屋正面立；无碰撞')
@env
def village_door_open():
    d = .95; m = frame() + bay() + [quad((0, 1.18, -d), (.93, 0, 0), (0, 1.12, 0), DARK, .2), quad((0, 2.27, -d / 2), (.93, 0, 0), (0, 0, d / 2), DARK, .2), quad((0, .012, -d / 2), (.93, 0, 0), (0, 0, -d / 2), DARK, .2)] + [quad((s * .935, 1.18, -d / 2), (0, 0, s * d / 2), (0, 1.12, 0), DARK, .2) for s in (-1, 1)]
    m += grp(leaf(1), rot('y', -68), (.90, 0, -.06)) + grp(leaf(-1), rot('y', 61), (-.90, 0, -.06)); out('village_door_open', m, 1024, .5, aodist=.35, use='荒祠村民居双扇门(朝里开)，里头暗；无碰撞')
# ---------- 纸轿 ----------
GOLD = (.80, .56, .16)
def redp(name, ink=None, k=.34, col=(.56, .035, .030), inkc=GOLD, seed=1331, alpha=None): return paper(name, col, ink, inkc, emi=lambda c, b: b * np.array([1., .45, .35]) * k, alpha=alpha, seed=seed)   # 自带一点暗红，墓里灯照不到也认得出
def panel(c):
    """糊纸轿帮：回字边、当中团花"""
    x, y = c.u - .5, c.v - .5; e = np.minimum(.5 - np.abs(x), .5 - np.abs(y)); r = np.hypot(x, y); a = np.arctan2(y, x); return np.maximum.reduce([ss(.012, .007, np.abs(e - .06)), ss(.008, .004, np.abs(e - .095)), ss(.014, .008, np.abs(r - .20 - .035 * np.cos(a * 8))), ss(.012, .007, np.abs(r - .10 - .03 * np.cos(a * 5))), ss(.03, .022, r)])
RP1 = redp('sedan_side', panel); RP2 = redp('sedan_roof', lambda c: np.maximum(ss(.07, .05, 1 - c.v) , ss(.012, .007, np.abs(c.v - .86))) + ss(.03, .02, np.abs((c.u * 6) % 1 - .5) * .3) * .0, .30, (.47, .028, .028), seed=1333)
def bazi(c):
    q = 0
    for k, t in enumerate(('甲子庚午', '壬申丙午')): q = np.maximum(q, words(t, (c.u - (.53 - k * .36)) / .30, (c.v - .33) / .64, True, .07, 1.25))
    return q
CURT = redp('sedan_curtain', None, .42, (.66, .055, .04), seed=1335); CURTI = redp('sedan_bazi', bazi, .42, (.66, .055, .04), (.012, .010, .012), seed=1335); WP = paper('sedan_white', (.80, .77, .68), emi=lambda c, b: b * .22, seed=1337); GP = paper('sedan_gold', GOLD, emi=lambda c, b: b * .30, seed=1339); PL = wood('sedpole', (.26, .16, .09), dark=(.07, .04, .025), seed=1341, worn=.4); PL = M_('sedpole')
def flower(p, r, mat, seed=0, n=9):
    """纸花：两圈花瓣"""
    m = [];
    for k, (q, a0, t) in enumerate(((1., 0, .30), (.62, .35, .75))):
        for i in range(n - 2 * k): a = a0 + i * 2 * np.pi / (n - 2 * k); d = np.array([np.cos(a), np.sin(a), 0]); s = np.array([-np.sin(a), np.cos(a), 0]); Q = np.array([[np.asarray(p, float) + d * r * q * v + s * r * q * .36 * u * np.sin(np.pi * min(v + .22, 1) * .9) + V(0, 0, 1) * r * (t * v * v + .10 * k + .04 * u * u) for u in (-1, 0, 1)] for v in (.05, .55, 1.)]); m.append(dbl_(Q, mat))
    return m
from env_town import dbl_sheet as dbl_
HX, HZ, Y0, Y1 = .72, .66, .36, 1.72
def roof(y=Y1, R=None, t=None):
    """四角攒尖纸顶：檐角翘、四条金脊、宝顶"""
    m = []; f = lambda u, v: V(u * lerp(1.0, .07, v), y + .50 * v ** 1.5 + .16 * np.abs(u) ** 4 * (1 - v) ** 3, lerp(.94, .07, v)); G = np.array([[f(u, v) for u in np.linspace(-1, 1, 9)] for v in np.linspace(0, 1, 6)])
    S = lambda Q, a: Q @ rot('y', a).T
    for a in (0, 90, 180, 270): m += [dbl_(S(G[::-1], a), RP2, .9), tube(S(np.array([f(1, v) + V(0, .012, 0) for v in np.linspace(0, 1, 5)]), a), [.022, .020, .018, .018, .02], 5, GP, .7), dbl_(S(np.array([[f(u, 0) + V(0, -h * (.6 + .4 * np.abs(np.sin(u * np.pi * 3))), -.006) for u in np.linspace(-1, 1, 13)] for h in (0, .13)]), a), GP, .8)]
    m += [lathe([(.075, 0), (.10, .04), (.045, .08), (.085, .14), (.07, .20), (0, .25)], 9, GP, 1.).tf(None, (0, y + .49, 0))]
    for a in (45, 135, 225, 315): c = rot('y', a - 45) @ V(1., y + .14, .94); m += [tube([c, c + V(0, -.10, 0)], .008, 4, GP)] + [strip(c + V(0, -.10, 0), .42, .09, WP, a, wind=.05, n=5)]
    return grp(m, R, t) if R is not None or t is not None else m
def body(R=None, t=None):
    m = [bx((sx * HX, (Y0 + Y1) / 2 + .02, sz * HZ), (.030, (Y1 - Y0) / 2 + .06, .030), BB, dens=.8, ax=1) for sx in (-1, 1) for sz in (-1, 1)] + [beam((0, y, s * HZ), (HX + .04, .035, .04), PL, dens=.7) for y in (Y0, Y1) for s in (-1, 1)] + [beam((s * HX, y, 0), (.04, .035, HZ + .04), PL, dens=.7) for y in (Y0, Y1) for s in (-1, 1)]
    yc, hy = (Y0 + Y1) / 2, (Y1 - Y0) / 2 - .02; m += [quad((s * (HX + .004), yc, 0), (0, 0, -s * (HZ - .02)), (0, hy, 0), RP1, 1.4, 3, 3) for s in (-1, 1)] + [quad((0, yc, -HZ - .004), (-HX + .02, 0, 0), (0, hy, 0), RP1, 1.2, 3, 3), quad((0, Y0 + .02, 0), (HX, 0, 0), (0, 0, -HZ), RP1, .5)]
    m += [quad((s * .60, yc, HZ + .004), (.115, 0, 0), (0, hy, 0), RP1, 1., 2, 3) for s in (-1, 1)] + [bx((s * HX, .17, z * HZ), (.04, .19, .04), PL, ax=1, dens=.7) for s in (-1, 1) for z in (-1, 1)]; return grp(m, R, t) if R is not None or t is not None else m
def curtain(z=HZ + .03, R=None, t=None, sway=.045):
    X = np.linspace(-1, 1, 13); Q = np.array([[(x * .50, Y1 - .05 - v * 1.27 + .02 * np.abs(np.sin(x * 9)) * v, z + sway * np.sin(x * 7.5) * (.25 + v) * .6 + .06 * v * v) for x in X] for v in np.linspace(0, 1, 6)]); m = [grid(Q, CURTI, 2.4, False, True), grid(Q - V(0, 0, .006), CURT, .5)]; return grp(m, R, t) if R is not None or t is not None else m
@env
def paper_sedan():
    m = body() + roof() + curtain(); m += [pole((s * .84, .86, -2.05), (s * .84, .86, 2.05), .038, .034, PL, 7, .012, .7, 5) for s in (-1, 1)] + [pole((-1.0, .86, z), (1.0, .86, z), .026, .026, PL, 6, .006, .7) for z in (-1.75, 1.75)] + [beam((s * .78, .86, z), (.07, .03, .03), PL, dens=.6) for s in (-1, 1) for z in (-.5, .5)]
    m += flower((0, Y1 + .27, .93), .19, WP) + flower((-.58, Y1 + .17, .95), .12, WP, n=8) + flower((.58, Y1 + .17, .95), .12, WP, n=8); m += [strip((s * .72, Y1 - .02, 1.0), .62, .10, WP, s, wind=.03, n=6) for s in (-1, 1)]
    out('paper_sedan', m, 1024, 1., light=[0, 1.35, 1.15, '#ff4a2c', 7, 4.5], col=[.95, .95], tall=True, sway=.02, aodist=.45, use='出殡的红纸轿，轿帘朝 +Z，帘上墨写八字；抬杠前后各伸到 z=±2.05')
@env
def paper_sedan_broken():
    r = RS(1361); m = []; T = lambda x, z: .10 * np.sin(x * 3.1 + 1) + .08 * np.cos(z * 4.3)
    m += roof(0, rot('z', 23) @ rot('x', -14) @ rot('y', 20), (.55, .20, -.35))
    m += curtain(0, rot('y', -24) @ rot('x', -76), (-.55, .06, 1.75), .09)
    m += grp([quad((0, 0, 0), (.62, 0, 0), (0, .62, 0), RP1, 1.3, 4, 4)], rot('y', 38) @ rot('x', -58), (-.95, .46, -.30)) + grp([quad((0, 0, 0), (.62, 0, 0), (0, .62, 0), RP1, 1.3, 4, 4)], rot('y', 158) @ rot('x', -40), (-.62, .42, -.72))
    for i in range(13):   # 揉碎的红纸
        a, d, w_ = r.uniform(0, 6.28), r.uniform(.25, 1.35), r.uniform(.18, .38); c = V(np.cos(a) * d, .05 + .30 * max(0, 1 - d), np.sin(a) * d * .85); q = np.linspace(-1, 1, 4); ph = r.uniform(0, 6); Q = np.array([[V(u * w_, .10 * np.sin(u * 2.4 + ph) * np.cos(v * 2.1 + ph) + .08, v * w_ * .8) for u in q] for v in q]); m.append(dbl_(Q @ (rot('y', r.uniform(0, 360)) @ rot('x', r.uniform(-28, 28))).T + c, (RP1, RP2, CURT)[i % 3], .9))
    for i in range(16): a = r.uniform(0, 3.14); L = r.uniform(.45, .95); c = V(r.uniform(-.9, .9), r.uniform(.08, .30), r.uniform(-.7, .8)); d = V(np.cos(a), r.uniform(-.05, .75), np.sin(a)); d = d / np.linalg.norm(d); on = any(-1.35 < q[0] < .15 and q[2] > .25 for q in (c - d * L * .35, c, c + d * L * .5, c + d * L)); on or m.append(pole(c - d * L * .35, c + d * L, .014, .009, BB, 4, .02, .8, 3))   # 支棱出来的竹篾
    m += [pole((-1.55, .05, 1.0), (.75, .16, -1.35), .038, .034, PL, 7, .012, .7, 4), pole((.35, .06, 1.75), (1.55, .10, .35), .038, .030, PL, 7, .012, .7, 3), pole((.9, .10, -1.2), (1.75, .42, -.55), .036, .022, PL, 6, .01, .7, 3)]
    m += grp(flower((0, 0, 0), .20, WP), rot('x', -78), (.95, .05, 1.15)) + grp(flower((0, 0, 0), .12, WP, n=8), rot('x', -70), (-1.25, .05, .55)); m = [k for k in flat_(m)]
    for k in m: k.P[:, 1] = np.maximum(k.P[:, 1], .012 + .004 * np.sin(k.P[:, 0] * 9 + k.P[:, 2] * 7))
    out('paper_sedan_broken', m, 1024, 1.2, light=[0, .7, .3, '#ff4a2c', 4, 3.5], aodist=.4, use='散了架的红纸轿：红纸、竹篾、断杠；无碰撞')
if __name__ == '__main__': run(E_)
