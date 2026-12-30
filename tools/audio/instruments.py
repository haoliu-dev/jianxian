"""乐器合成。拨弦/钟磬/鼓返回单声道；弦乐/人声/号角为多声部立体声。输出电平大致统一为峰值约 1。"""
from functools import lru_cache
from dsp import *

# ---------- 拨弦：弦模态物理模型（拨弦点梳状、刚度非谐、双偏振两段衰减、琴体共振） ----------
STR = {  # pos 拨点, B 刚度, t1 基频T60@110Hz, damp 高频阻尼, dark 频谱斜率, body 琴体峰, noise 触弦声
    'guqin': dict(pos=.13, B=6e-5, t1=8.5, damp=.0011, dark=.95, body=[(105, 60, .9), (215, 90, 1.1), (430, 160, .8), (900, 400, .4)], noise=.35),
    'pipa': dict(pos=.09, B=1.4e-4, t1=2.6, damp=.0016, dark=.62, body=[(260, 120, .7), (480, 200, 1.3), (1100, 500, 1.1), (2400, 900, .7)], noise=.8),
    'zheng': dict(pos=.11, B=9e-5, t1=5.5, damp=.0012, dark=.7, body=[(180, 90, .7), (380, 160, 1.0), (850, 400, .8), (2100, 900, .4)], noise=.5),
    'bass': dict(pos=.2, B=3e-5, t1=5.0, damp=.003, dark=1.3, body=[(70, 40, .9), (140, 70, .9), (300, 150, .5)], noise=.25),
}
def pluck(m, dur, vel=.8, kind='guqin', flags='', seed=0):
    P = STR[kind]; f0 = hz(m); r = rng(seed * 7919 + int(m * 10)); D = min(dur, 9); N = n(D); t = np.arange(N) / SR
    st = np.zeros(N)
    if 's' in flags: st -= 2.0 * np.exp(-np.maximum(t - .05, 0) / .07) * 1.0          # 绰：自下滑上
    if 'f' in flags: st += 2.0 * np.exp(-np.maximum(t - .07, 0) / .09)                 # 注：自上滑下
    if 'v' in flags:                                                                   # 吟：渐强渐缓的揉弦
        d = np.clip((t - .25) / .5, 0, 1) * np.exp(-np.maximum(t - 1.2, 0) / 1.6)
        st += .38 * d * np.sin(2 * np.pi * np.cumsum(5.2 - 1.2 * np.clip(t / 3, 0, 1)) / SR)
    if 'd' in flags: st -= 2.0 * np.clip((t - dur * .45) / .12, 0, 1)                    # 余音下行到邻音
    st += .10 * vel * np.exp(-t / .06)                                                 # 张力引起的起音微高
    ph = 2 * np.pi * f0 * np.cumsum(2 ** (st / 12)) / SR
    har = 'h' in flags; out = np.zeros(N); K = int(min(56, SR * .42 / f0)); body = peaks(P['body'], .35)
    for k in range(1, K + 1):
        if har and k % 2: continue
        fk = f0 * k * np.sqrt(1 + P['B'] * k * k); a = abs(np.sin(np.pi * k * P['pos'])) / k ** P['dark']
        a *= np.exp(-(k - 1) * (.10 if not har else .22) * (1.25 - vel)) * body(np.array([fk]))[0]
        s = 6.91 / P['t1'] * (f0 / 110) ** .45 + P['damp'] * fk
        M = min(N, n(12.5 / s)); q = ph[:M] * (fk / f0)
        out[:M] += a * (.68 * np.exp(-s * 1.7 * t[:M]) * np.sin(q) + .32 * np.exp(-s * .55 * t[:M]) * np.sin(q * (1 + .0006 + .0004 / k) + .7))
    b = min(N, n(.12)); tb = t[:b]
    nz = eq(r.standard_normal(b).astype(f32), peaks(P['body'] + [(3000, 2500, .6)], .08))
    out *= np.minimum(1, t / (.0012 + .0025 * (1 - vel))); pk = np.abs(out).max() + 1e-9; out /= pk
    out[:b] += P['noise'] * .10 * nz * np.exp(-tb / .012) * vel
    if kind == 'guqin' and ('s' in flags or 'f' in flags):                              # 走手音摩擦
        L = min(N, n(.25)); out[:L] += .012 * bp(r.standard_normal(L).astype(f32), 1200, 5000) * np.sin(np.linspace(0, np.pi, L))
    return fade(out * (.35 + .65 * vel), 0, min(.35, D * .3))
def tremolo(m, dur, vel=.7, kind='pipa', rate=13, seed=0):
    """轮指：连续重拨，力度起伏"""
    y = np.zeros(n(dur + .5), f32); r = rng(seed + int(m)); k = int(dur * rate)
    pool = [pluck(m + r.uniform(-.04, .04), .5, .6 + .1 * i, kind, seed=seed + i) for i in range(4)]
    for i in range(k):
        a = n(max(0, i / rate + r.normal(0, .004))); p = pool[i % 4]; g = vel * (.35 + .5 * np.sin(np.pi * (i + .5) / k)) * r.uniform(.85, 1.1)
        e = min(len(y), a + len(p)); y[a:e] += p[:e - a] * f32(g)
    return y

# ---------- 单声部连奏乐句（箫、埙、二胡）共用的控制曲线 ----------
def _line(notes, tail, glide, vib, r, trim=.0):
    """notes=[(t,dur,midi,vel,flags)] → 音高(半音)、力度、起音事件"""
    T = notes[-1][0] + notes[-1][1] + tail; N = n(T); t = np.arange(N) / SR
    kx, ky, ax, ay = [], [], [0], [0.]; vb = np.zeros(N); on = []
    for i, (s, d, m, v, fl) in enumerate(notes):
        e = s + d; prev = notes[i - 1] if i else None; nxt = notes[i + 1] if i + 1 < len(notes) else None
        leg = prev and s - (prev[0] + prev[1]) < .02
        g = glide * (2.6 if 's' in fl else 1)
        start = prev[2] if leg else m - (1.2 if 's' not in fl else 2)
        x0 = s if not leg else s - g * .4
        kx += [x0, x0 + g]; ky += [start, m]
        if 'g' in fl: kx += [s + g + .02, s + g + .05, s + g + .11, s + g + .14]; ky += [m, m + 2, m + 2, m]
        if 'f' in fl: kx += [e - .16, e]; ky += [m, m - 1.6]
        else: kx += [max(e - g * .45, x0 + g + (.15 if 'g' in fl else .001))]; ky += [m]
        at = .10 if not leg else .03
        if not leg: ax += [s, s + at]; ay += [0, v * .85]; on.append(s)
        else: ax += [s, s + .05]; ay += [ay[-1] * .72, v * .85]
        if d > .5: ax += [s + d * .45]; ay += [v]
        ln = nxt and nxt[0] - e < .02
        ax += [max(e - (.02 if ln else .10), ax[-1] + .01)]; ay += [v * (.85 if ln else .62)]
        if not ln: ax += [e + tail * .6]; ay += [0]
        dv = np.clip((t - s - .28) / .45, 0, 1) * (t >= s) * (t < e); vb += dv * vib * (1.8 if 'v' in fl else 1) * min(1, d / .7)
    o = np.argsort(kx, kind='stable'); p = np.interp(t, np.array(kx)[o], np.array(ky)[o])
    vr = 5.1 + .5 * np.interp(t, np.arange(0, T + 1, .7), r.standard_normal(len(np.arange(0, T + 1, .7))))
    dr = np.interp(t, np.arange(0, T + 1, .13), r.standard_normal(len(np.arange(0, T + 1, .13))) * .035)
    vs = np.sin(2 * np.pi * np.cumsum(vr) / SR)
    a = np.interp(t, np.maximum.accumulate(ax), ay); a = signal.sosfiltfilt(signal.butter(1, 14, fs=SR, output='sos'), a); a = np.maximum(a, 0)
    return t, p + vb * vs + dr, a * (1 + .5 * vb * np.sin(2 * np.pi * np.cumsum(vr) / SR + 1.2)), on
def blow(notes, kind='xiao', seed=0):
    """箫/埙：少量谐波 + 随音高走的气声带 + 起音吹息"""
    r = rng(seed + 11); t, p, a, on = _line(notes, .35, .055, .16 if kind != 'xun' else .12, r)
    f = 440 * 2 ** ((p - 69) / 12); ph = 2 * np.pi * np.cumsum(f) / SR
    H = {'xiao': [1, .42, .22, .07, .045, .015], 'xun': [1, .07, .16, .02, .03], 'dizi': [1, .62, .50, .34, .20, .14, .09, .05]}[kind]; br = {'xiao': .5, 'xun': .75, 'dizi': .34}[kind]
    y = np.zeros(len(t))
    for k, h in enumerate(H, 1): y += h * a ** (1 + .55 * (k - 1)) * np.sin(k * ph + k * .4)
    slow = lp(r.standard_normal(len(t)).astype(f32), 160 if kind != 'xun' else 90); slow /= slow.std()
    wide = lp(r.standard_normal(len(t)).astype(f32), 700); wide /= wide.std()
    y += br * .11 * a ** .7 * slow * np.sin(ph) + br * .05 * a ** .7 * slow * np.sin(2 * ph + 1) + br * .045 * a ** .6 * wide * np.sin(3 * ph)
    y += br * .035 * a * bp(r.standard_normal(len(t)).astype(f32), 1500, 6500)
    if kind == 'dizi':  # 笛膜：3~6 kHz 的蝉鸣般沙亮边音，随力度
        z = np.maximum(0, np.sin(ph + .6)) ** 5; y += .30 * a ** 1.6 * bp((z * (1 + .35 * wide)).astype(f32), 2600, 7000)
    for s in on:  # 吹口起音
        i = n(s); q = band_noise(.16, [(0, 900), (.16, 2200)], 1.6, r, [(0, 0), (.03, 1), (.16, 0)]); e = min(len(y), i + len(q)); y[i:e] += .05 * br * q[:e - i]
    return fade(.75 * y, .002, .05)

@lru_cache(64)
def _saw(oct_k, tilt, odd):
    K = int(min(400, SR * .45 / (27.5 * 2 ** oct_k))); T = 4096; k = np.arange(1, K + 1); a = k ** -float(tilt)
    if odd: a = a * np.where(k % 2, 1, odd)
    S = np.zeros(T // 2 + 1, complex); m = min(K, T // 2 - 1); S[1:m + 1] = -1j * a[:m] * np.exp(1j * .13 * k[:m] ** 1.3)
    w = irfft(S, T); w /= np.sqrt(np.mean(w ** 2)); return np.append(w, w[0]).astype(f32)
def osc(f, tilt=1.0, odd=0, p0=0.0):
    """带限波表振荡，f 为逐样本频率"""
    fm = float(np.max(f)); o = max(0, int(np.ceil(np.log2(fm / 27.5)))); w = _saw(min(o, 9), tilt, odd)
    ph = (np.cumsum(f, dtype=np.float64) / SR + p0) % 1.0 * 4096; i = ph.astype(np.int32); fr = (ph - i).astype(f32)
    return w[i] * (1 - fr) + w[i + 1] * fr

ERHU = peaks([(480, 160, 1.6), (950, 260, 1.0), (1500, 400, 1.3), (2700, 700, 1.1), (4200, 1200, .4)], .16)
CELLO = peaks([(110, 60, .8), (230, 100, 1.1), (460, 160, .9), (900, 350, .7), (2300, 900, .45)], .2, -.15)
VIOLINS = peaks([(290, 90, .9), (560, 200, 1.0), (1100, 500, .8), (2600, 1100, .6)], .22, -.2)
def bow(notes, kind='erhu', seed=0):
    """独奏弓弦：二胡(erhu)/低胡(cello)"""
    r = rng(seed + 5); t, p, a, on = _line(notes, .3, .09, .3 if kind == 'erhu' else .2, r)
    f = 440 * 2 ** ((p - 69) / 12); y = a * (a * osc(f, .95) + (1 - np.minimum(a, 1)) * osc(f, 1.7))
    y += .05 * a * bp(r.standard_normal(len(t)).astype(f32), 1800, 7000) * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(f) / SR))
    y = eq(y.astype(f32), ERHU if kind == 'erhu' else CELLO)
    return fade(.24 * lp(y, 7500), .004, .05)

# ---------- 合奏：弦乐、人声、号角 ----------
def _walk(N, r, rate, amt):
    k = int(N / SR * rate) + 3; return np.interp(np.arange(N), np.arange(k) * SR / rate, r.standard_normal(k) * amt)
def strings(ms, dur, vel=.6, att=.8, rel=1.2, bright=.5, voices=6, reg='mid', seed=0, trem=0):
    """弦乐群垫：每音多把琴，独立失谐/颤音/起弓时差；trem>0 为震弓(Hz)"""
    D = dur + rel; N = n(D); t = np.arange(N) / SR; out = np.zeros((2, N), f32); r = rng(seed + 3)
    for m in ms:
        for v in range(voices):
            jt = r.uniform(0, .12) * min(1, att); e = np.clip((t - jt) / att, 0, 1) ** 1.3 * np.clip((D - t) / rel, 0, 1) ** 1.6
            det = r.normal(0, .07) + _walk(N, r, 2.5, .03); vib = .10 * np.sin(2 * np.pi * r.uniform(4.6, 5.8) * t + r.uniform(0, 6)) * np.clip((t - .5), 0, 1)
            f = 440 * 2 ** ((m + det + vib - 69) / 12); s = osc(f, 1.25 - .35 * bright, 0, r.random())
            if trem: s = s * (.45 + .55 * np.abs(np.sin(np.pi * trem * t * r.uniform(.94, 1.06) + r.uniform(0, 3))))
            s = s * e; pa = r.uniform(-.75, .75) if voices > 1 else 0; an = (pa + 1) * np.pi / 4
            out[0] += (s * np.cos(an)).astype(f32); out[1] += (s * np.sin(an)).astype(f32)
    out = eq(out, VIOLINS if reg != 'low' else CELLO); out = lp(out, 1800 + 5200 * bright, 1)
    return fade(out * f32(vel * .16 / np.sqrt(voices * len(ms)) * 1.6), .004, .03)
def spicc(m, vel=.7, dur=.28, reg='low', seed=0, voices=4):
    """短弓低弦，战斗固定音型的骨架"""
    r = rng(seed + int(m * 3)); N = n(dur + .12); t = np.arange(N) / SR; y = np.zeros((2, N), f32)
    for v in range(voices):
        j = r.uniform(0, .012); e = np.clip((t - j) / .008, 0, 1) * np.exp(-np.maximum(t - j, 0) / (dur * .42)); f = np.full(N, hz(m + r.normal(0, .06)))
        s = osc(f, .85 + .4 * (1 - vel), 0, r.random()) * e + .25 * r.standard_normal(N) * np.exp(-t / .012) * (t > j)
        an = (r.uniform(-.6, .6) + 1) * np.pi / 4; y[0] += (s * np.cos(an)).astype(f32); y[1] += (s * np.sin(an)).astype(f32)
    y = eq(y, CELLO if reg == 'low' else VIOLINS); return fade(y * f32(vel * .32 / np.sqrt(voices)), .001, .04)

VOW = {'o': [(400, 90, 1.0), (760, 110, .45), (2400, 200, .05), (2900, 250, .04)], 'a': [(660, 110, 1.0), (1080, 130, .6), (2500, 200, .14), (3200, 300, .08)],
       'u': [(320, 80, 1.0), (640, 100, .22), (2300, 220, .02)], 'm': [(250, 90, 1.0), (1000, 200, .06), (2100, 260, .02)], 'e': [(480, 90, 1.0), (1750, 170, .3), (2500, 220, .2)]}
def choir(ms, dur, vel=.6, att=.9, rel=1.4, vow='o', to=None, voices=5, seed=0, breath=.05):
    """人声吟唱：声门源 + 元音共振峰，可在两元音间过渡"""
    D = dur + rel; N = n(D); t = np.arange(N) / SR; src = np.zeros((2, N), f32); r = rng(seed + 9)
    for m in ms:
        for v in range(voices):
            jt = r.uniform(0, .18) * min(1, att); e = np.clip((t - jt) / att, 0, 1) ** 1.4 * np.clip((D - t) / rel, 0, 1) ** 1.8
            vib = .16 * np.sin(2 * np.pi * r.uniform(4.5, 5.6) * t + r.uniform(0, 6)) * np.clip((t - .6), 0, 1); sc = -.5 * np.exp(-t / .12)
            f = 440 * 2 ** ((m + sc + r.normal(0, .08) + _walk(N, r, 4, .05) + vib - 69) / 12)
            s = (osc(f, 1.35, 0, r.random()) + breath * 2 * r.standard_normal(N)) * e
            an = (r.uniform(-.85, .85) + 1) * np.pi / 4; src[0] += (s * np.cos(an)).astype(f32); src[1] += (s * np.sin(an)).astype(f32)
    A = eq(src, peaks(VOW[vow], .012))
    if to: x = np.clip((t - dur * .15) / (dur * .5), 0, 1).astype(f32); A = A * (1 - x) + eq(src, peaks(VOW[to], .012)) * x
    return fade(A * f32(vel * .24 / np.sqrt(voices * len(ms)) * 1.5), .004, .03)
def horn(ms, dur, vel=.8, att=.12, rel=.4, voices=3, seed=0, growl=0):
    """号角/低铜：亮度随力度增长；growl 加喉音粗糙度"""
    D = dur + rel; N = n(D); t = np.arange(N) / SR; out = np.zeros((2, N), f32); r = rng(seed + 21)
    e0 = np.interp(t, [0, att, att + .15, dur, D], [0, 1, .82, .9, 0])
    for m in ms:
        for v in range(voices):
            e = np.interp(t - r.uniform(0, .03), t, e0); f = 440 * 2 ** ((m + r.normal(0, .06) - .6 * np.exp(-t / .05) + _walk(N, r, 6, .03) - 69) / 12); p0 = r.random()
            b = np.clip(e * vel, 0, 1) ** 1.5; s = e * (b * osc(f, .8, 0, p0) + (1 - b) * osc(f, 2.0, 0, p0))
            if growl: s = s * (1 + growl * np.sin(2 * np.pi * r.uniform(24, 33) * t))
            an = (r.uniform(-.5, .5) + 1) * np.pi / 4; out[0] += (s * np.cos(an)).astype(f32); out[1] += (s * np.sin(an)).astype(f32)
    out = eq(out, peaks([(300, 250, 1), (620, 400, .9), (1300, 900, .5)], .15)); return fade(out * f32(vel * .22 / np.sqrt(voices * len(ms))), .002, .03)
def drone(m, dur, vel=.5, seed=0, bright=.3):
    """缓慢漂移的低音底：首尾可循环折叠（带起落）"""
    m = m[0] if isinstance(m, list) else m; return strings([m, m + 12.03], dur, vel, 2.5, 2.5, bright, 3, 'low', seed)

# ---------- 膜鸣 ----------
def drum(kind='da', vel=1.0, seed=0):
    r = rng(seed * 31 + len(kind)); D, f0, t60, drop, nz, bw = {'da': (2.2, 56, 1.3, .55, .5, (90, 2200)), 'tang': (1.1, 118, .55, .35, .6, (200, 4200)), 'hua': (.7, 190, .3, .25, .8, (400, 6000)),
        'sub': (3.0, 34, 2.4, .9, .12, (40, 400)), 'tom': (1.4, 82, .75, .45, .55, (140, 3000))}[kind]
    rat = [1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.5, 3.6, 4.06]; am = [1, .55, .38, .2, .26, .15, .16, .1, .1, .08]; j = r.uniform(.96, 1.04)
    y = modes([f0 * j * q for q in rat], [a * (vel ** (.5 * i ** .5)) for i, a in enumerate(am)], [t60 / (1 + .55 * i) for i in range(10)], D, r, glide=lambda t: 1 + drop * vel * np.exp(-t / .035))
    k = n(.16); x = bp(r.standard_normal(k).astype(f32), *bw) * np.exp(-np.arange(k) / n(.018 + .012 * (1 - vel)))
    y[:k] += nz * vel * norm(x); c = n(.006); y[:c] += .5 * vel * r.standard_normal(c).astype(f32) * np.linspace(1, 0, c, dtype=f32)
    return fade(norm(sat(norm(y), 1.6)) * (.25 + .75 * vel), .0004, .08)
def rim(vel=.7, seed=0):
    r = rng(seed + 77); y = modes([410, 1180, 1720, 2660, 3900], [.6, 1, .7, .4, .2], [.09, .07, .05, .04, .03], .25, r); y[:200] += .3 * r.standard_normal(200).astype(f32); return norm(y) * vel
def wood(f=780, vel=.7, seed=0):
    """木鱼/梆子"""
    r = rng(seed + int(f)); return norm(modes([f, f * 2.41, f * 4.1], [1, .35, .12], [.13, .06, .03], .3, r, glide=lambda t: 1 + .06 * np.exp(-t / .01))) * vel
def rattle(vel=.6, seed=0, f=430):
    """拨浪鼓：两粒坠珠先后打在小鼓皮上，一轻一重"""
    r = rng(seed + 211); y = np.zeros(n(.34), f32)
    for a, q, g in ((0, 1., .75), (.062 + r.uniform(-.006, .006), 1.13, 1.)):
        z = modes([f * q * h for h in (1, 1.59, 2.14, 2.65)], [1, .6, .35, .2], [.11, .07, .05, .03], .22, r, glide=lambda t: 1 + .22 * np.exp(-t / .012)); z = norm(z); z[:n(.004)] += .5 * r.standard_normal(n(.004)).astype(f32); i = n(a); y[i:i + len(z)] += z * f32(g)
    return fade(norm(y), .0003, .03) * f32(vel)
def shaker(vel=.4, dur=.09, seed=0):
    r = rng(seed); return bp(white(dur, r), 4500, 11000) * env([(0, 0), (dur * .3, 1), (dur, 0)], dur) * f32(vel * .5)

# ---------- 金石 ----------
def gong(size='da', vel=.8, seed=0, dur=None):
    """锣：稠密非谐模态 + 能量向高频迁移的延迟绽放；小锣带京锣式滑音"""
    r = rng(seed * 13 + len(size) * 101); y = 0
    if size == 'xiao': D = dur or 1.6; f0, cnt, top, t60, blo = 560, 42, 7500, 1.1, .004
    elif size == 'tam': D = dur or 9.; f0, cnt, top, t60, blo = 62, 170, 9000, 7.5, .55
    else: D = dur or 5.; f0, cnt, top, t60, blo = 118, 110, 7000, 3.8, .12
    N = n(D); t = np.arange(N) / SR; y = np.zeros(N, f32); u = np.sort(r.random(cnt)); fs = f0 * (top / f0) ** u; fs[:4] = f0 * np.array([1, 1.47, 2.09, 2.56])
    gl = 1 + (.09 * (1 - np.exp(-t / .12)) if size == 'xiao' else -.012 * np.exp(-t / .3)); q = np.cumsum(gl) / SR
    for f in fs:
        h = np.log2(f / f0) / np.log2(top / f0); a = (f / f0) ** (-.62) * r.uniform(.4, 1.2) * vel ** (1 + 2 * h); d = t60 * (1 - .72 * h)
        s = np.sin(2 * np.pi * f * q + r.uniform(0, 6.28)) * np.exp(-6.91 * t / d); bl = 1 - np.exp(-t / (.002 + blo * h * 1.6))
        y += (a * s * bl).astype(f32)
    y[:n(.03)] += (.4 * vel * lp(r.standard_normal(n(.03)).astype(f32), 900) * np.linspace(1, 0, n(.03))).astype(f32)
    return fade(norm(y) * (.3 + .7 * vel), .001, .4)
def cymbal(vel=.6, dur=2.2, seed=0, swell=0):
    r = rng(seed + 401); y = stft_shape(white(dur, r), lambda f, t: (1 / (1 + (1500 / np.maximum(f, 9)) ** 6) * np.exp(-np.maximum(t - swell, 0) / (.75 * (5000 / np.maximum(f, 1800)) ** .6)) * np.exp(-.5 * (np.log2(np.maximum(f, 9) / 6500) / 1.1) ** 2)))
    fs = 2300 * 4 ** np.sort(r.random(50)); y = norm(y) + .6 * norm(modes(fs, r.uniform(.3, 1, 50), r.uniform(.5, dur, 50), dur, r))
    if swell: y *= np.interp(np.arange(len(y)) / SR, [0, swell, dur], [0, 1, 1]) ** 2
    return fade(norm(y) * vel, .0005, .2)
def zhong(m, vel=.7, dur=5, seed=0):
    """编钟：扁钟短余音、双音(大/小三度)残响与低频合瓦"""
    f = hz(m); r = rng(seed + int(m)); y = modes([f * q for q in (.5, 1, 1.19, 1.505, 2.0, 2.53, 2.97, 3.76, 4.6, 5.9)], [.3, 1, .22, .28, .42, .3, .2, .16, .1, .06], [x * (300 / f) ** .3 for x in (3.5, 3.4, 2.2, 1.6, 1.9, 1.1, .9, .6, .4, .25)], dur, r, detune=.9)
    y[:n(.02)] += (.10 * vel * bp(r.standard_normal(n(.02)).astype(f32), 900, 5000) * np.linspace(1, 0, n(.02))).astype(f32); return fade(norm(y) * (.3 + .7 * vel), .0008, .4)
def qing(m, vel=.6, dur=3.5, seed=0):
    """石磬：清冷短促的石质非谐泛音"""
    f = hz(m); r = rng(seed + int(m)); y = modes([f * q for q in (1, 1.51, 2.37, 3.03, 4.12, 5.4)], [1, .5, .34, .2, .12, .08], [2.4, 1.3, .8, .5, .3, .2], dur, r, detune=.5)
    y[:n(.008)] += (.18 * vel * r.standard_normal(n(.008))).astype(f32); return fade(norm(y) * (.3 + .7 * vel), .0005, .3)
def bowl(m, vel=.5, dur=8, seed=0):
    """颂钵：拍频缓慢的长鸣"""
    f = hz(m); y = modes([f, f * 1.003, f * 2.77, f * 2.785, f * 5.2], [1, .8, .35, .3, .08], [dur, dur, dur * .5, dur * .5, dur * .2], dur, rng(seed)); return fade(norm(y) * vel, .02, .8)
def boom(vel=1., dur=3.5, seed=0):
    """低频撞击：段落落点"""
    r = rng(seed + 60); y = modes([31, 47, 68, 95], [1, .7, .5, .25], [2.6, 1.7, 1.0, .6], dur, r, glide=lambda t: 1 + 1.1 * np.exp(-t / .05)); y += .5 * norm(lp(white(dur, r), 260)) * decay(dur, .7); return fade(norm(sat(norm(y), 2)) * vel, .001, .3)
def riser(dur, r, lo=300, hi=5000):
    return band_noise(dur, [(0, lo), (dur, hi)], 1.2, r, [(0, 0), (dur * .6, .25), (dur * .96, 1), (dur, 0)]) * .4
