"""怪物共用：裸体雕刻、破布、动作基元。"""
import numpy as np
from fx.core import *; from fx.rig import *; from fx.build import *; from fx.parts import *; from fx import mats as MT
from fx.mats import M_, KEY, CLOUD
import hero_clips as HC_
from hero_clips import gait, K, sin
R2 = np.radians
def nude(sk, hc, hs, hp=None, arm=(.045, .036, .032, .026), leg=(.075, .05, .045, .034), chest=(.15, .17, .10), waist=(.095, .09, .075), belly=None, hips=(.115, .085, .095), knob=1.1, ribs=1., hand=1., nails=.03, shw=.055, foot=1., asym=None, neck=.04, spine=1., thick=1., nohands=False, nofeet=False):
    """整体焊接的枯瘦人体 SDF。返回 (粗形 f, 细节 fd)"""
    J = sk.p; sy = J('uparm_l')[1]; f0 = head_sdf(dict(hp or {}, neck=neck)); hc = np.asarray(hc); H = [None if nohands else hand_sdf(sk, sd, hand, nails, thick) for sd in 'lr']; cy = J('chest')[1]
    def body(P, fine):
        Q = mirX(P); d = ell(Q, (0, cy + .05, -.005), chest); d = smin(d, ell(Q, (0, lerp(J('hips')[1], cy, .45), -.005), waist), .06); d = smin(d, ell(Q, (0, J('hips')[1] - .02, -.005), hips), .05)
        if belly: d = smin(d, ell(Q, belly[0], belly[1]), .04)
        U, E, W = J('uparm_l'), J('foarm_l'), J('wrist_l'); d = smin(d, path(Q, [(0, sy + .035, -.02), (.10, sy + .025, -.02), U], [.04, shw * .85, shw], .02), .04); a = arm; d = smin(d, path(Q, [U, lerp(U, E, .45), E, lerp(E, W, .3), W], [shw, a[0], a[1] * knob, a[2] * 1.12, a[3]], .02), .025)
        T, K_, A = J('thigh_l'), J('shin_l'), J('foot_l'); l = leg; d = smin(d, path(Q, [T, lerp(T, K_, .4), K_, lerp(K_, A, .3), A], [l[0], l[0] * .95, l[1] * knob, l[2] * 1.1, l[3]], .02), .03)
        if not nofeet: F_ = J('toe_l') - A; F_[1] = 0; F_ = unit(F_); d = smin(d, path(Q, [A + V(0, -.02, 0) - F_ * .035, A + F_ * .05 - V(0, .035, 0), J('toe_l') + F_ * .04 - V(0, .004, 0)], np.array([.034, .033, .020]) * foot, .02), .02)
        for h in H:
            if h is not None: d = smin(d, h(P), .012)
        if fine:
            if ribs: y = P[:, 1] - cy; m = ss(-.13, -.06, y) * (1 - ss(.10, .17, y)) * ss(.02, .06, np.abs(P[:, 0])) * (1 - ss(chest[0] * .9, chest[0] * 1.05, np.abs(P[:, 0]))); d = d + m * ribs * .0055 * np.sin((y - np.abs(P[:, 0]) * .35 * np.sign(P[:, 2])) * 2 * np.pi / .037)
            if spine: m = ss(-.02, -.06, P[:, 2]) * np.exp(-(P[:, 0] / .016) ** 2); d = d - m * .009 * spine * (.55 + .45 * np.sin(P[:, 1] * 2 * np.pi / .045))
        hd = f0((P - hc) / hs) * hs; d = smin(d, hd, .02); d = np.maximum(d, -P[:, 1] + .002); return asym(P, d) if asym else d
    return (lambda P: body(P, False)), (lambda P: body(P, True))
def nudemesh(sk, fs, tris, mat, res=.012, dens=1., blend=.07, hc=None, hs=1., lo=(-.85, 0, -.35), hi=(.85, 1.95, .4), segr=1., jaw=False, sm=2):
    imp = (lambda P: .55 * (np.linalg.norm(P - hc, axis=1) < .16 * hs) + .35 * (np.abs(P[:, 0]) > .5)) if hc is not None else None
    m = sculpt(fs[0], lo, hi, res, tris, mat, dens, imp, detail=fs[1]); segs = torso_segs(sk) + arm_segs(sk, 'l') + arm_segs(sk, 'r') + leg_segs(sk, 'l')[1:] + leg_segs(sk, 'r')[1:]; W = skin(sk, m.P, segs, blend); W = smoothW(m, W, sm)
    for sd in 'lr':
        w0 = sk.p('wrist_' + sd); i = sk.i('hand_' + sd); q = (m.P - w0) @ sk.R[i][:, 2] > -.03; near = np.linalg.norm(m.P - w0, axis=1) < .30; q &= near; W[q] = hand_w(sk, sd, m.P[q])
    if hc is not None:
        r = np.linalg.norm((m.P - hc) * np.array([1, .85, 1]), axis=1) / hs; w = 1 - ss(.115, .15, r); H = sk.one(len(m.P), 'head'); W = W * (1 - w)[:, None] + H * w[:, None]
        if jaw: q = (m.P - hc) / hs; w = ss(-.060, -.078, q[:, 1] + .25 * np.clip(.02 - q[:, 2], 0, 1)) * ss(-.02, .02, q[:, 2]) * (r < .17); W = W * (1 - w)[:, None] + sk.one(len(m.P), 'jaw') * w[:, None]
    m.W = W; return m
def ragskirt(sk, chains, a0, a1, top, hem, y0, y1, nu, nv, mo, mi, seed=0, rag=.12, pl=(7, .02), base='hips', closed=False, th=.006, flare=1.1, ylow=None, dens=1., cz=0., topw=.12):
    """破边裙，绑定到 chains(名字列表, 均匀分布在 a0..a1)"""
    rng = np.random.RandomState(seed); a = np.linspace(a0, a1, nu, endpoint=not closed); ph = rng.rand(3) * 6; zig = np.abs(((a * 3.3 + ph[0]) % 1) - .5) * 2 * .5 + np.abs(((a * 7.7 + ph[1]) % 1) - .5) * .8 + .3 * rng.rand(len(a)); Q = skirt(a, top, hem, y0, y1, nv, pl, flare, seed, cz=cz); k = np.linspace(0, 1, nv) ** 3; Q[:, :, 1] += (k[:, None] * zig[None] * rag); ms = shell(Q, th, mo, mi, closed=closed, densin=.5, flip=True, dens=dens); ids = [next(c for c in sk.chains if c['name'] == n)['ids'] for n in chains]; yl = ylow or y1
    for m in ms:
        vv = np.clip((y0 - m.P[:, 1]) / (y0 - yl), 0, 1); an = np.arctan2(m.P[:, 0], m.P[:, 2] - cz) % (2 * np.pi); u = ((an - a0) % (2 * np.pi)) / (a1 - a0) * (len(ids) if closed else len(ids) - 1); u = np.where(u > (len(ids) - .5 if closed else len(ids) - 1 + .5 * (2 * np.pi - (a1 - a0)) / (a1 - a0) * (len(ids) - 1)), 0, u) if not closed else u; m.W = cols(sk, m.P, ids, base, vv, topw, np.clip(u, 0, len(ids) - (0.0001 if closed else 1)), closed)
    return join(ms)
def flesh(name, col, dark, vein=(.25, .16, .22), gore=(.30, .05, .04), gm=.25, seed=61, wet=.0, hc=None, hs=1., eye=None, brow=None, paint=None, rough=.62):
    """腐皮；含五官发光眼"""
    col = np.array(col, float); hc = None if hc is None else np.asarray(hc)
    def f(c):
        n = fbm(c.P, 11., 4, seed); n2 = fbm(c.P, 42., 3, seed + 1); vr = fbm(c.P + n[:, None] * .02, 17., 3, seed + 2, ridge=True); b = mix(np.broadcast_to(col, (c.n, 3)), dark, ss(-.1, .5, n) * .55) * (1 + .18 * n2)[:, None]; b = mix(b, vein, ss(.45, .8, vr) * .55); cv = np.clip(-c.cv * 1.6 + np.maximum(c.cav, 0) * 1.1, 0, 1); b = mix(b, np.array(dark) * .45, cv * .85); b = mix(b, np.minimum(col * 1.55 + .05, 1), np.clip(c.cv * 1.6 - c.cav, 0, 1) * .55); r = rough + .12 * n2; h = n2 * .0010 + ss(.45, .8, vr) * .0010
        g = ss(.16, .34, fbm(c.P, 6.5, 4, seed + 7) + gm - .25); b = mix(b, np.array(gore) * (1 + .5 * n2)[:, None], g * .9); r = r - g * .28; h -= g * .003; o = dict(emi=np.zeros((c.n, 3)))
        if hc is not None:
            q = (c.P - hc) / hs; ax = np.abs(q[:, 0]); e = np.hypot(ax - .0315, (q[:, 1] + .003) * 1.25); fr = (q[:, 2] > .035) & (np.linalg.norm(q, axis=1) < .17); s = np.exp(-(e / .021) ** 2) * fr; b = mix(b, (.02, .012, .012), s * .92)
            mo = np.exp(-((ax / .024) ** 4 + ((q[:, 1] + .080) / .017) ** 4)) * fr; b = mix(b, (.06, .012, .012), mo * .9); 
            if eye is not None: g2 = np.exp(-(e / .0075) ** 2) * fr; o['emi'] = np.array(eye) * g2[:, None]; b = mix(b, eye, np.clip(g2 * 1.3, 0, 1))
            if paint: b = paint(c, q, b)
        b = b * (1 - .35 * (1 - ss(.0, .5, c.P[:, 1])))[:, None]; o.update(col=b, rough=np.clip(r - wet, .2, 1), h=h); return o
    return MT.reg(name, f)
def onbone(sk, m, bone):
    i = sk.i(bone); m.tf(sk.R[i], sk.pos[i]); m.W = sk.one(len(m.P), bone); return m
def ball(c, r, mat, nu=8, nv=5, sq=1., dens=1.): a = np.linspace(-np.pi / 2, np.pi / 2, nv + 2); return lathe([(np.cos(x) * r, np.sin(x) * r * sq) for x in a], nu, mat, dens, 80).tf(t=c)
def chn(sk, n): return next(c for c in sk.chains if c['name'] == n)
