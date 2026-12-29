"""乐谱记号与编排：Track 负责把乐器写入循环缓冲（越界部分自动折回开头）、循环混响与母带。
记号： D4:1.5 A4,D5:.5sv r:2 |   时值单位为拍；标记 s绰 f注 v深吟 g装饰 h泛音 t轮指 d余音下行 >重 p轻 .短"""
import re
from instruments import *

def parse(s, tr=0):
    out, t = [], 0.
    for k in s.replace('|', ' ').split():
        a, b = k.split(':'); d, fl = re.match(r'([\d.]*\d)(.*)', b).groups(); d = float(d)
        if a != 'r': out.append((t, d, [midi(q) + tr for q in a.split(',')], fl))
        t += d
    return out, t
CH = {'m': (0, 7, 12, 15), 'M': (0, 7, 12, 16), '5': (0, 7, 12, 19), 's4': (0, 7, 12, 17), 's2': (0, 7, 12, 14), 'm7': (0, 7, 10, 15), 'm9': (0, 7, 14, 15), 'M7': (0, 7, 11, 16), 'dim': (0, 6, 12, 15), 'b2': (0, 7, 12, 13)}
def chords(s):
    """'D2m:4 Bb1M:4' → [(拍, 时值, 根音, 音列)]"""
    out, t = [], 0.
    for k in s.replace('|', ' ').split():
        a, d = k.split(':'); g = re.match(r'([A-G][#b]?\d)(.*)', a); r = midi(g[1]); out.append((t, float(d), r, [r + i for i in CH[g[2] or '5']])); t += float(d)
    return out, t

# 全局配器修正：按首轮质检(鼓能量占比 >75%、人声/弦乐被埋、镲锣过弱)调整
TRIM = dict(drum=.66, choir=1.9, strings=1.55, theme=1.7, chant=2.0, nine=1.6, erhu=1.25, cello=1.1, horn=1.1, cym=3.0, gong=1.7, riser=4.0, qing=1.6, zhong=1.5, bell=1.6, bowl=1.6, drip=1.6, wood=2.0, spicc=1.1, xun=.85)
class Track:
    def __init__(s, name, bpm, bpb, bars, rev='hall', lufs=-19, wet=1., seed=1, loop=True, tail=0, air=None):
        s.air = air
        s.name, s.spb, s.bpb, s.bars, s.rev, s.target, s.wet, s.loop = name, 60 / bpm, bpb, bars, rev, lufs, wet, loop
        s.L = n(bars * bpb * s.spb + tail); s.dry = np.zeros((2, s.L), f32); s.send = np.zeros((2, s.L), f32); s.r = rng(seed); s.en = {}; s.k = 0; s.mel_log = []; s.ch_log = []
    def put(s, x, beat, g=1., pan=0., send=.3, tag='', sec=0):
        a = int(round((beat * s.spb + sec) * SR)); x = np.asarray(x, f32)
        if x.ndim == 1: an = (pan + 1) * np.pi / 4; x = np.stack([x * f32(np.cos(an) * 1.2), x * f32(np.sin(an) * 1.2)])
        if s.loop: a %= s.L
        elif a < 0: x = x[:, -a:]; a = 0
        i = 0; g = f32(g * TRIM.get(tag, 1))
        while i < x.shape[1]:
            m = min(x.shape[1] - i, s.L - a); q = x[:, i:i + m] * g; s.dry[:, a:a + m] += q; s.send[:, a:a + m] += q * f32(send); i += m; a = 0
            if not s.loop: break
        if tag: s.en[tag] = s.en.get(tag, 0) + float(np.sum((x * g) ** 2))
    def hum(s, ms=7): s.k += 1; return s.r.normal(0, ms / 1000)
    def pl(s, score, bar=0, kind='guqin', g=.5, pan=0, send=.35, vel=.75, tr=0, ring=2.5, tag=None, strum=.03):
        ev, T = parse(score, tr)
        for t, d, ms, fl in ev:
            v = vel * (1.25 if '>' in fl else .65 if 'p' in fl else 1) * s.r.uniform(.9, 1.06)
            for i, m in enumerate(ms):
                D = d * s.spb; y = tremolo(m, D, v, kind, seed=s.k) if 't' in fl else pluck(m, (.2 if '.' in fl else D + ring), min(v, 1), kind, fl, s.k)
                s.put(y, bar * s.bpb + t, g, pan, send, tag or kind, s.hum() + i * strum)
        return T
    def mel(s, score, bar=0, inst='xiao', g=.4, pan=0, send=.5, vel=.8, tr=0, swell=True):
        """连奏旋律：按休止分句，句内力度呈弧线"""
        ev, T = parse(score, tr); ph = []
        for e in ev:
            if ph and abs(ph[-1][-1][0] + ph[-1][-1][1] - e[0]) < 1e-6 and ',' not in ph[-1][-1][3]: ph[-1].append(e)
            else: ph.append([e])
        for p in ph:
            t0 = p[0][0]; tot = p[-1][0] + p[-1][1] - t0; ns = []
            for t, d, ms, fl in p:
                x = (t - t0) / max(tot, 1); v = vel * ((.78 + .3 * np.sin(np.pi * min(1, x * 1.1 + .1))) if swell else 1) * (1.18 if '>' in fl else .75 if 'p' in fl else 1)
                ns.append(((t - t0) * s.spb, d * s.spb, ms[0], min(v, 1.1), fl)); s.mel_log.append((inst, (bar * s.bpb + t) * s.spb, d * s.spb, ms[0]))
            s.k += 1; y = blow(ns, inst, s.k) if inst in ('xiao', 'xun', 'dizi') else bow(ns, inst, s.k)
            s.put(y, bar * s.bpb + t0, g, pan, send, inst, s.hum(10))
        return T
    def pad(s, ch, bar=0, inst=strings, g=.5, send=.4, tr=0, low=False, pick=None, tag=None, over=.12, **kw):
        ev, T = chords(ch) if isinstance(ch, str) else (ch, 0)
        for t, d, r, ms in ev:
            q = [ms[i] for i in pick] if pick else ms; s.k += 1
            if inst is not horn: s.ch_log.append(((bar * s.bpb + t) * s.spb, d * s.spb, [m + tr for m in q]))
            s.put(inst([m + tr for m in q], d * s.spb * (1 + over), seed=s.k, **kw), bar * s.bpb + t, g, 0, send, tag or inst.__name__)
        return T
    def pat(s, p, fn, bar=0, step=.25, g=.5, pan=0, send=.2, rep=1, tag='drum', ms=5):
        """x 弱 X 强 o 中 . 空"""
        p = p.replace(' ', '').replace('|', '')
        for k in range(rep):
            for i, c in enumerate(p):
                if c in 'xoXO':
                    v = {'x': .45, 'o': .7, 'X': .95, 'O': 1.}[c] * s.r.uniform(.9, 1.05); s.put(fn(v, s.r.integers(6)), bar * s.bpb + (k * len(p) + i) * step, g, pan, send, tag, s.hum(ms))
        return len(p) * step * rep
    def ost(s, ch, degs, bar=0, step=.5, g=.5, pan=0, send=.2, accent=None, tr=0, dur=.26, reg='low', vel=.7, tag='spicc', kind=None):
        """按和弦根音移动的固定音型。degs 为相对根音半音列(None 休止)"""
        ev, _ = chords(ch) if isinstance(ch, str) else (ch, 0)
        for t, d, r, ms in ev:
            for i in range(int(round(d / step))):
                q = degs[i % len(degs)]
                if q is None: continue
                a = accent[i % len(accent)] if accent else (1 if i % 4 == 0 else .7); v = min(1, vel * a * s.r.uniform(.92, 1.06)); m = r + q + tr
                y = pluck(m, .9, v, kind, '', s.k) if kind else spicc(m, v, dur, reg, int(s.r.integers(4)))
                s.put(y, bar * s.bpb + t + i * step, g, pan, send, tag, s.hum(5))
    def finish(s, low=1., air=2.2, comp=(-22, 1.8)):
        air = s.air or air
        wet = circ_conv(s.send, s.rev) if s.loop else conv(s.send, s.rev)[:, :s.L]
        wet = eq(wet, lambda f: 1 / (1 + (140 / np.maximum(f, 1)) ** 2)); x = s.dry + wet * f32(s.wet); P = n(3)
        if s.loop: x = np.concatenate([x[:, -P:], x, x[:, :P]], 1)
        x = hp(x, 27); x = eq(x, lambda f: (1 + (low - 1) / (1 + (f / 130) ** 2)) * (1 + (air - 1) / (1 + (4500 / np.maximum(f, 1)) ** 2)))
        x = x * f32(db(-20 - lufs(x))); x = compress(x, *comp); x = x * f32(db(s.target - lufs(x))); x = limiter(x, db(-2))
        if s.loop: x = x[:, P:-P]
        else: x = fade(x, 0, 1.2)
        return x
