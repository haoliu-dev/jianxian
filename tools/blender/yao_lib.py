"""东方志怪共用件：大色块手绘材质、带神态的画眼、软雕刻四肢、动作基元。与女剑仙同一着色语言。"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np
from fx.core import *; from fx.rig import *; from fx.build import *; from fx.parts import *; from fx import mats as MT
from fx.mats import M_, CLOUD, KEY, motif, band
from hero_clips import gait, K, sin
from fx import build as _B; _B.HARD = True
R2 = np.radians; ARGV = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SOCK = ['hand_r', 'hand_l', 'head', 'back', 'chest', 'foot_l', 'foot_r']
GOLD = (.95, .78, .42); CIN = (.84, .19, .12); INK = (.13, .15, .21)
PCH = ('hp', 'R', 'L', 'Rg', 'Lg', 'fr', 'fl')
def upscale(sk, hu, clips, s):
    """按 1.8m 体型制作，导出前整体放大(骨架/碰撞/姿势位移/速度)"""
    sk.pos = [p * s for p in sk.pos]; sk.caps = [(b, np.asarray(e, float) * s, r * s, r2 * s) for b, e, r, r2 in sk.caps]; hu.balloff *= s
    for c in sk.chains: c['pts'] = c['pts'] * s; c['rad'] = c['rad'] * s
    for c in clips:
        f0, v0 = c.pose, c.vel; c.pose = (lambda f0: lambda t: {k: (v * s if k in PCH else v) for k, v in f0(t).items()})(f0); c.vel = (lambda v0: lambda t: v0(t) * s)(v0); c.speed = c.speed * s if c.speed else None
WARM = ('bamboo_fiend', 'snow_ape', 'boar_brute', 'moth_spirit', 'bandit_blade', 'bandit_blade_f', 'paper_doll', 'fallen_immortal', 'snake_archer', 'stone_guardian', 'crane_swordsman', 'weasel_spirit', 'koi_spirit', 'mirror_spirit', 'heaven_remnant')   # 换成高饱和毛色后贴图变大，压缩率压回原来的体积
def out(id, sk, hu, parts, clips, size=512, height=1.8, radius=.4, ao=.35, meta=None, scale=1., post=None):
    print('  parts', sorted([len(p.F) for p in parts], reverse=True)[:14]); m = finalize(join(parts)); a = Atlas(id, size, q=84 if id in WARM else 88, ao=ao); a.parts = [m]; a.bake(aodist=.25)
    if post: post(m)      # 改比例必须在烘焙之后：手绘材质按顶点坐标上色
    if scale != 1: m.P = m.P * scale; upscale(sk, hu, clips, scale)
    export(id, [(a, {id: m})], sk, hu, clips, height, radius, sockets=SOCK, meta=dict(shade='toon', **(meta or {})))
def pm(name, col, shade=None, lite=None, paint=None, rough=.7, metal=0., f=9., fold=.6, edge=.5, seed=1, stroke=None):
    """手绘色块：两阶大笔触影 + 凹处压色 + 棱上提亮；paint(c, b, o) 再画细节。stroke=(频率xyz, 强度) 毛/木/石的笔触"""
    col = np.array(col, float); shade = col * V(.58, .56, .68) if shade is None else np.array(shade, float); lite = np.minimum(col * 1.16 + .04, 1) if lite is None else np.array(lite, float)
    def g(c):
        n = fbm(c.P, f, 2, seed); b = np.broadcast_to(col, (c.n, 3)).copy(); k = ss(.03, .15, n) * .55 * fold; cvv = np.clip(-c.cv * 1.3, 0, 1); b = mix(b, shade, np.clip(k + cvv * .6, 0, .9)); b = mix(b, lite, np.clip(ss(.08, .45, c.cv) * edge + ss(-.08, -.22, n) * .4 * fold, 0, .8))
        if stroke: s = fbm(c.P, stroke[0], 2, seed + 4); b = b * (1 + stroke[1] * np.clip(s * 2.2, -1, 1))[:, None]
        o = dict(col=b, rough=np.full(c.n, rough), metal=np.full(c.n, metal), h=np.zeros(c.n), emi=np.zeros((c.n, 3)))
        if paint: r = paint(c, b, o); o['col'] = r if r is not None else b
        return o
    return MT.reg(name, g)
def Sx(d, w=.0022): return ss(w, -w, d)
def eyes(b, o, q, ex, ey, rx, ry, slant=0., iris=(.95, .62, .12), white=(.98, .95, .86), pup=(.42, .8), look=(0, 0), lid=0., rim=(.09, .05, .06), glow=0., zmin=0., lidc=None, w=.0022):
    """画眼：q 头局部坐标(+Z 正面)。lid 0..1 上睑压低(眼神狡黠/困倦)"""
    x, y, z = q.T; ax = np.abs(x); u = ax - ex; v = y - ey - slant * u; f = z > zmin; e = (np.hypot(u / rx, v / ry) - 1) * min(rx, ry); top = v - ry * (1 - 2 * lid) - (-.25 * u if lid else 0); ins = Sx(e, w) * Sx(top, w) * f; b = mix(b, rim, Sx(e - min(rx, ry) * .34, w) * f)
    if lidc is not None: b = mix(b, lidc, Sx(e, w) * (1 - Sx(top, w)) * f)
    b = mix(b, rim, Sx(np.abs(top) - ry * .13, w) * Sx(e, w) * f * (lid > 0)); iu = x - np.sign(x) * ex - look[0]; iv = v - look[1]; r = ry * .92; ir = Sx(np.hypot(iu, iv) - r, w); wh = mix(np.broadcast_to(np.array(white, float), b.shape), iris, ir); wh = mix(wh, (.05, .03, .04), Sx(np.hypot(iu / pup[0], iv / pup[1]) - r, w)); wh = mix(wh, (1, 1, 1), Sx(np.hypot(iu + r * .32, iv - r * .36) - r * .24, w)); b = mix(b, wh, ins)
    if glow: o['emi'] = o['emi'] + np.array(iris)[None] * (ins * ir * glow)[:, None]
    return b
def chn(sk, n): return next(c for c in sk.chains if c['name'] == n)
def cw(sk, m, name, base, top=.12):
    c = chn(sk, name); p = c['pts']; n = len(p) - 1; best = np.full(len(m.P), 9.); v = np.zeros(len(m.P))
    for k in range(n): d = p[k + 1] - p[k]; t = np.clip((m.P - p[k]) @ d / (d @ d), 0, 1); e = np.linalg.norm(m.P - p[k] - t[:, None] * d, axis=1); q = e < best - 1e-9; v[q] = (k + t[q]) / n; best[q] = e[q]
    m.W = cols(sk, m.P, [c['ids']], base, v, top, np.zeros(len(m.P))); return m
def on(sk, m, b): m.W = sk.one(len(m.P), b); return m
def rigid(sk, m, segs, bl=.05): m.W = skin(sk, m.P, segs, bl); return m
def limbs(sk, ra, rl, foot=(.05, .045, .03), paw=.0, hipx=1., toe=.0):
    """软雕四肢 SDF：ra 臂四径 / rl 腿四径"""
    J = sk.p; U, E, W, H = J('uparm_l'), J('foarm_l'), J('wrist_l'), J('hand_l'); T, K_, A, B = J('thigh_l'), J('shin_l'), J('foot_l'), J('toe_l')
    def arm(Q): d = path(Q, [U, lerp(U, E, .5), E, lerp(E, W, .4), W], [ra[0], ra[0] * .95, ra[1], ra[2], ra[3]], .02); return smin(d, ell(Q, H + (H - W) * .10, (paw * .95, paw, paw)), .03) if paw else d
    def leg(Q): d = path(Q, [T, lerp(T, K_, .45), K_, lerp(K_, A, .4), A], [rl[0], rl[0] * .92, rl[1], rl[2], rl[3]], .02); return smin(d, path(Q, [V(A[0], foot[0], A[2] - .02), V(B[0], foot[1], B[2]), V(B[0], foot[2], B[2] + toe)], foot, .02), .03)
    return arm, leg
def pw(sk, m, hands=True, blend=.07, it=2):
    """全身蒙皮；爪掌刚性跟手"""
    s = torso_segs(sk)[:4] + arm_segs(sk, 'l') + arm_segs(sk, 'r') + leg_segs(sk, 'l')[1:] + leg_segs(sk, 'r')[1:]
    if hands: s += [('hand_' + d, sk.p('wrist_' + d), sk.p('hand_' + d) * 2 - sk.p('wrist_' + d), .05) for d in 'lr']
    m.W = smoothW(m, skin(sk, m.P, s, blend), it); return m
def tufts(sk, spec, mat, bone=None, dens=1.):
    """毛尖簇：[(根, 方向*长, 宽, up)]"""
    o = []
    for p, d, w, up in spec: p = np.asarray(p, float); d = np.asarray(d, float); m = strand([p, p + d * .5 + np.asarray(up) * np.linalg.norm(d) * .10, p + d], w, .45, 2, 4, mat, dens, taper=(.8, 1., .55, .04), up=up); o.append(m)
    m = join(o); return on(sk, m, bone) if bone else m
def lying(h, back=True): return dict(hp=(0, -h, -.10 if back else .10))
