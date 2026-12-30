"""音效原子：风声、金属、撞击、碎裂、电、火、冰、纸、水泡、生物喉音。均返回单声道。"""
from instruments import *

def J(r, x, a=.06): return x * r.uniform(1 - a, 1 + a)
def whoosh(r, dur, lo, hi, end=None, bw=1.1, at=.45, power=1.6):
    """挥动：带通噪声滑动 + 平方上升包络"""
    d = J(r, dur); p = d * J(r, at); e = np.interp(tt(d), [0, p, d], [0, 1, 0]) ** power
    return norm(band_noise(d, [(0, J(r, lo)), (p, J(r, hi)), (d, end or lo)], bw, r, amp=e.astype(f32)))
def blade(r, f=2600, dur=.7, bright=1.):
    """剑身鸣响：自由梁弯曲模态 (1,2.756,5.404,8.933)/高次成对失谐"""
    f = J(r, f, .05); q = np.array([1, 1.43, 2.756, 3.31, 4.2, 5.404]); y = modes(f * q, np.array([1, .5, .7, .35, .3, .25]) * bright ** np.arange(6), dur * np.array([1, .8, .55, .5, .35, .3]), dur * 1.1, r, detune=J(r, 7, .4)); return norm(y)
def shing(r, dur=.45, f=3200):
    """出鞘/刃擦：上滑金属噪声 + 刃鸣"""
    return norm(mix((band_noise(dur, [(0, f * .6), (dur * .5, f * 1.7), (dur, f * 1.4)], .5, r, [(0, 0), (dur * .25, 1), (dur, 0)]), 0, .8), (blade(r, f, dur * 1.5), dur * .2, .5)))
def thump(r, f=60, drop=2.5, dur=.35, click=.4, drive=2.):
    d = dur; t = tt(d); fr = J(r, f) * (1 + drop * np.exp(-t / .022)); y = np.sin(phase(fr)) * np.exp(-6.91 * t / d); k = n(.012)
    y[:k] += click * r.standard_normal(k) * np.linspace(1, 0, k); return fade(norm(sat(y.astype(f32), drive)), .0004, .02)
def crack(r, lo=800, hi=7000, dur=.05): return norm(bp(white(dur * 3, r), lo, hi) * decay(dur * 3, dur * 2, .0005))
def grains(r, dur, cnt, lo, hi, gd=.012, amp=None, tonal=0):
    """颗粒：碎石/骨屑/火星/冰碴"""
    y = np.zeros(n(dur + .1), f32); ts = np.sort(r.random(cnt) ** 1.5 * dur) if amp is None else np.sort(r.random(cnt) * dur)
    for t in ts:
        f = np.exp(r.uniform(np.log(lo), np.log(hi))); d = gd * r.uniform(.5, 1.8); k = n(d * 4); tk = np.arange(k) / SR
        c = r.standard_normal(k) * (1 - tonal) + tonal * 2 * np.sin(2 * np.pi * f * tk + r.uniform(0, 6)); g = c * np.exp(-tk / d) * r.uniform(.2, 1) ** 2
        g = signal.lfilter(*signal.butter(1, [f * .7, min(f * 1.5, 22000)], 'band', fs=SR), g) if tonal < .9 else g
        a = n(t); v = 1 if amp is None else np.interp(t, *zip(*amp)); y[a:a + k] += (g * v).astype(f32)[:len(y) - a]
    return norm(y)
def zap(r, dur, hum=110, dens=90, bright=1.):
    """电弧：随机脉冲串激发高通噪声 + 粗糙工频谐波"""
    N = n(dur); t = np.arange(N) / SR; g = np.zeros(N); k = r.integers(0, N, int(dens * dur) + 3); g[k] = r.uniform(.3, 1, len(k)); g = signal.lfilter([1], [1, -np.exp(-1 / (.0022 * SR))], g)
    y = hp(r.standard_normal(N).astype(f32), 1800 * bright) * g; f = hum * (1 + .4 * _w(r, N, 45)); z = np.sign(np.sin(phase(f))) * np.abs(np.sin(phase(f * 3.03))) ** .5
    return norm((y * .5 + .25 * bp((z * (.4 + g)).astype(f32), 300, 6000)).astype(f32))
def _w(r, N, rate): k = int(N / SR * rate) + 3; return np.interp(np.arange(N), np.arange(k) * SR / rate, r.uniform(-1, 1, k))
def thunder(r, dur=3., near=1.):
    """雷：撕裂主击(近) + 多次反射叠成的滚雷"""
    y = np.zeros(n(dur), f32)
    if near > .3: c = np.sign(x := hp(white(.22, r), 700)) * np.abs(x) ** 1.6 * decay(.22, .2, .0005) * (1 + .9 * _w(r, n(.22), 160)); y[:len(c)] += (near * norm(c)).astype(f32)
    for i in range(9):
        a = r.uniform(0, dur * .5) if i > 1 else i * .03; d = r.uniform(.5, 1.6); b = lp(white(d, r), J(r, 140 + 900 * near * np.exp(-a * 2.5), .4), 2) * env([(0, 0), (.04 + (1 - near) * .15, 1), (d, 0)], d); m = min(len(b), len(y) - n(a)); y[n(a):n(a) + m] += norm(b)[:m] * f32(r.uniform(.3, .8) * np.exp(-a / dur * 1.8))
    return fade(norm(sat(norm(y), 1.5)), .001, dur * .4)
def flame(r, dur, base=420, crackle=30, at=.15):
    """火：低频湍流调制的噪声轰鸣 + 爆裂火星"""
    N = n(dur); m = np.clip(.65 + .6 * _w(r, N, 14), .1, 2); y = band_noise(dur, [(0, base * .6), (at, base * 1.8), (dur, base * .7)], 2.6, r, amp=(m * np.interp(np.arange(N) / SR, [0, at, dur], [0, 1, 0])).astype(f32)); return norm(mix((norm(y), 0, 1), (grains(r, dur, int(crackle * dur) + 1, 1500, 7000, .003), 0, .35)))
def icy(r, dur=.8, cnt=16, lo=2200, hi=9000):
    """冰晶：高频玻璃模态错落"""
    y = np.zeros(n(dur + .4), f32)
    for i in range(cnt):
        f = np.exp(r.uniform(np.log(lo), np.log(hi))); a = n(r.random() ** 2 * dur * .6); g = modes([f, f * 1.52, f * 2.31], [1, .5, .3], [r.uniform(.08, .5)] * 3, .5, r); m = min(len(g), len(y) - a); y[a:a + m] += g[:m] * f32(r.uniform(.2, 1))
    return norm(y)
def paper(r, dur=.3, flutter=0, hi=5200):
    N = n(dur); y = bp(white(dur, r), 900, hi) * np.abs(_w(r, N, 90)) ** 1.5; t = np.arange(N) / SR
    if flutter: y = y * (.25 + .75 * np.abs(np.sin(np.pi * flutter * t)) ** 3)
    return norm((y * np.interp(t, [0, dur * .15, dur], [0, 1, 0])).astype(f32))
def bubbles(r, dur, cnt, lo=250, hi=1100):
    y = np.zeros(n(dur + .2), f32)
    for t0 in np.sort(r.random(cnt)) * dur:
        d = r.uniform(.03, .11); t = tt(d); f = np.exp(r.uniform(np.log(lo), np.log(hi))) * (1 + 1.2 * t / d); g = np.sin(phase(f)) * np.sin(np.pi * t / d) ** 2; a = n(t0); y[a:a + len(g)] += (g * r.uniform(.3, 1)).astype(f32)[:len(y) - a]
    return norm(y)
def splash(r, dur=.4, lo=700): return norm(mix((band_noise(dur, [(0, 2600), (dur, lo)], 2.2, r, [(0, 0), (.015, 1), (dur * .4, .35), (dur, 0)]), 0, 1), (bubbles(r, dur * .8, 7), .03, .5)))
def stonegrind(r, dur, f=240): N = n(dur); return norm((band_noise(dur, f, 1.6, r) * (np.abs(_w(r, N, 38)) ** 2 + .1) * np.interp(np.arange(N), [0, N * .1, N * .8, N], [0, 1, .7, 0])).astype(f32))
def creak(r, dur, f=180):
    """木/竹扭曲：粘滑脉冲激发体共振"""
    N = n(dur); rate = J(r, 60, .3) * (1 + .7 * _w(r, N, 5)); p = np.diff(np.floor(np.cumsum(rate) / SR), prepend=0) * r.uniform(.4, 1, N); y = np.zeros(N)
    for q, a in ((1, 1), (2.3, .7), (3.9, .6), (6.1, .3)): c = f * q; bw = c * .05; R = np.exp(-np.pi * bw / SR); y += a * signal.lfilter([1 - R], [1, -2 * R * np.cos(2 * np.pi * c / SR), R * R], p)
    return norm((y * np.sin(np.linspace(0, np.pi, N)) ** .5).astype(f32))
def clang(r, f=520, dur=.6, damp=1.):
    q = [1, 1.61, 2.24, 2.92, 3.67, 4.41, 5.83, 7.1]; return norm(mix((modes([J(r, f) * x * r.uniform(.98, 1.02) for x in q], [1, .9, .8, .7, .6, .5, .35, .25], [dur / (1 + .35 * i * damp) for i in range(8)], dur * 1.2, r, detune=5), 0, 1), (crack(r, 1500, 9000, .012), 0, .7)))

FORM = {'a': (720, 1150, 2600), 'o': (430, 780, 2400), 'u': (330, 640, 2250), 'e': (500, 1800, 2550), 'i': (290, 2150, 2950), 'r': (420, 1100, 1650), 'n': (260, 950, 2300)}
def voice(r, dur, f0, vow='ao', size=1., rough=.4, breath=.25, sub=.3, drive=2., am=None, attack=.04, chorus=1, trem=0):
    """生物喉音：带抖动/次谐波的声门源 + 时变共振峰(size<1=体型更大) + 湍流 + 失真。f0=[(相对时间,Hz)]"""
    d = J(r, dur, .1); N = n(d); t = np.arange(N) / SR; k = J(r, 1, .05); xs, ys = zip(*f0); base = np.exp(np.interp(t / d, xs, np.log(np.array(ys) * k))); src = np.zeros(N)
    for c in range(chorus):
        f = base * (1 + .012 * c * (-1) ** c) * (1 + (.02 + .09 * rough) * _w(r, N, 55) + .02 * _w(r, N, 9)); f = np.minimum(f, 5000)
        s = osc(f, .75, 0, r.random()); s = s * (1 + rough * _w(r, N, 70)) ; s += sub * osc(f / 2, .8, 0, r.random()) * (.5 + .5 * _w(r, N, 12)); src += s
    src = src / np.sqrt(chorus) + breath * 2.2 * r.standard_normal(N)
    if trem: src *= .35 + .65 * np.abs(np.sin(np.pi * trem * t + .8 * _w(r, N, 8)))
    V = [np.array(FORM[c]) * size for c in vow]; xv = np.linspace(0, 1, len(V)) if len(V) > 1 else [0]; F = np.array(V)
    def G(fr, tm):
        g = .03 / (1 + (fr / 1500) ** 2)
        for j, (bw, a) in enumerate(((.16, 1), (.11, .65), (.09, .35))): c = np.interp(tm / d, xv, F[:, j]); g = g + a / (1 + ((fr - c) / (c * bw)) ** 2)
        return g
    y = stft_shape(src.astype(f32), G); e = np.interp(t / d, *zip(*(am or [(0, 0), (.0, .0), (attack / d, 1), (.6, .8), (1, 0)]))); y = norm(hp(y, max(45, .55 * min(ys)))) * e
    return fade(norm(sat(y.astype(f32), drive)), .003, .03)
def rev(x, kind='yard', wet=.25, keep=1.2):
    """烘焙少量空间感，截到有用长度"""
    w = conv(norm(x), kind).mean(0); L = min(len(w), len(x) + n(keep)); w = w[:L] * wet / (np.abs(w).max() + 1e-9); w[:len(x)] += norm(x); return fade(norm(w), 0, keep * .8)
def suck(r, dur, lo=200, hi=3000): return norm(band_noise(dur, [(0, lo), (dur, hi)], 1.3, r, amp=(tt(dur) / dur) ** 3))
def tone(m, dur, t60=None, seed=0): return modes([hz(m), hz(m) * 2.01, hz(m) * 3.02], [1, .3, .1], [t60 or dur, dur * .5, dur * .3], dur)
def st(x, w=.0): return np.atleast_2d(x)
# ---------- 打击三要素：瞬态(先听见) + 体(材质) + 低频尾(分量) ----------
def dong(r, f=50, tail=.4, drop=2.6, body=1., slap=.7, drive=2.2):
    """咚：掌拍瞬态 + 大鼓皮 130~400 Hz 体 + 快速下潜的低频尾。奇次谐波让小音箱也听得出分量"""
    d = tail * 1.3; t = tt(d); fr = J(r, f, .04) * (1 + drop * np.exp(-t / .028)); y = np.tanh(drive * np.sin(phase(fr)) * np.exp(-5.2 * t / tail)) / np.tanh(drive)
    b = modes([J(r, f * q, .03) for q in (2.6, 3.9, 5.4, 7.3)], [1, .7, .45, .3], [.13, .10, .07, .05], .2, r, glide=lambda t: 1 + .5 * np.exp(-t / .02))
    k = norm(bp(white(.03, r), 700, 4200) * decay(.03, .018, .0003)); return fade(norm(mix((norm(y.astype(f32)), 0, 1), (norm(b), 0, .55 * body), (k, 0, .5 * slap))), .0003, .04)
def zheng(r, f=2700, ring=.45, cutn=.8):
    """铮：极短刃擦(6 kHz 上滑) + 一个主导的干净刃鸣(带拍频) + 短促低中频托底"""
    f = J(r, f, .03); y = modes(f * np.array([1, 1.0045, 1.504, 2.76, 3.9]), [1, .55, .38, .4, .16], np.array([1, .95, .5, .38, .2]) * ring, ring * 1.15, r)
    s = band_noise(.07, [(0, 4200), (.03, 8200), (.07, 6000)], .9, r, [(0, 0), (.004, 1), (.07, 0)]); return norm(mix((norm(s), 0, cutn), (norm(y), .003, .75), (thump(r, 170, 1.4, .06, .2), .001, .28)))
def zha(r, near=1., tail=.45):
    """炸：毫秒级全频撕裂 + 两三次紧跟的二次炸响 + 电弧碎屑 + 下潜低频"""
    y = [(norm(np.sign(x := hp(white(.05, r), 900)) * np.abs(x) ** 1.5 * decay(.05, .045, .0002)), 0, 1.)]
    y += [(crack(r, 900, 11000, .02), a, g) for a, g in ((J(r, .022, .3), .7), (J(r, .055, .3), .5), (J(r, .10, .3), .32))]
    return norm(mix(*y, (zap(r, tail * .6, 95, 120), .01, .45), (norm(lp(white(tail, r), 420) * decay(tail, tail * .8, .002)), .004, .55 * near), (dong(r, 52, tail * .7, 3.2, .4, 0), 0, .8 * near)))
def cicada(r, dur, f=4300, chirp=6., amp=None):
    """蝉：鼓膜约 190 Hz 脉冲列激发腹腔共振(4~5 kHz 窄带)，整体按每秒几声起伏"""
    N = n(dur); t = np.arange(N) / SR; p = np.maximum(0, np.sin(phase(np.full(N, J(r, 190))))) ** 3; g = .35 + .65 * np.abs(np.sin(np.pi * chirp * t + _w(r, N, 3))) ** .7
    x = bp(r.standard_normal(N).astype(f32), f * .82, f * 1.2) * p + .5 * p * np.sin(phase(f * (1 + .012 * _w(r, N, 20)))); return norm((x * g * np.interp(t / dur, *zip(*(amp or [(0, 0), (.15, 1), (.8, .9), (1, 0)])))).astype(f32))
def wings(r, dur, rate=46, amp=None, f=1100):
    """膜翅振动：基频拍打 + 膜质噪声随拍开合"""
    N = n(dur); t = np.arange(N) / SR; fr = rate * (1 + .12 * _w(r, N, 6)); a = np.abs(np.sin(phase(fr) / 2)) ** 2.5; y = bp(r.standard_normal(N).astype(f32), f * .4, f * 3.2) * a + .8 * lp(osc(fr * 2, .8), 900)
    return norm((y * np.interp(t / dur, *zip(*(amp or [(0, 0), (.2, 1), (.7, .9), (1, 0)])))).astype(f32))
def clay(r, f=520, dur=.12, cnt=5):
    """陶：空腔低 Q 共振，闷而脆"""
    return norm(mix((modes([J(r, f, .08) * q for q in (1, 1.72, 2.6, 3.9)], [1, .75, .5, .3], [dur, dur * .7, dur * .45, dur * .3], dur * 1.4, r), 0, 1), (crack(r, 700, 4500, .014), 0, .6), (grains(r, dur, cnt, 900, 4200, .007, tonal=.55), .01, .4)))
# ---------- 幕二材质 ----------
def zhu(r, f=360, d=.11):
    """竹筒：一端开口的空管(奇次谐波)，脆、空、短"""
    return norm(mix((modes([J(r, f, .06) * q for q in (1, 2.92, 4.8, 6.9)], [1, .75, .4, .2], [d, d * .55, d * .35, d * .2], d * 1.7, r, glide=lambda t: 1 + .05 * np.exp(-t / .006)), 0, 1), (crack(r, 1200, 6500, .008), 0, .45)))
def split(r, cnt=6, dur=.3, f=420):
    """劈竹：一节一节爆开，越来越密"""
    return norm(mix(*[(zhu(r, f * r.uniform(.8, 1.35), .07), dur * (1 - (1 - j / cnt) ** 1.6), .6 + .5 * (j == cnt - 1)) for j in range(cnt)], *[(crack(r, 900, 8000, .03), dur * (1 - (1 - j / cnt) ** 1.6), .55) for j in range(cnt)]))
def coins(r, dur=.4, cnt=9, f=2900):
    """铜钱：方孔钱互相磕碰，成串哗啦"""
    return norm(mix(*[(modes([J(r, f, .16) * q for q in (1, 1.47, 2.13, 2.9)], [1, .75, .45, .3], [.17, .11, .08, .05], .24, r), a, r.uniform(.35, 1)) for a in np.sort(r.random(cnt)) ** 1.3 * dur]))
def shell(r, f=205, d=.13):
    """蟹壳：厚而空，闷响里夹一点硬边"""
    return norm(mix((modes([J(r, f, .06) * q for q in (1, 1.83, 2.7, 4.4)], [1, .7, .4, .16], [d, d * .6, d * .4, d * .15], d * 1.5, r), 0, 1), (thump(r, 92, 1.2, .13), 0, .7), (crack(r, 900, 3600, .012), 0, .4)))
def hiss(r, dur, f=5200): return norm(band_noise(dur, [(0, f * .8), (dur * .4, f * 1.15), (dur, f * .7)], .9, r, [(0, 0), (dur * .2, 1), (dur * .7, .7), (dur, 0)]))
def icecrack(r, f=1500, d=.22):
    """冰裂：薄板弯曲波，高频先到低频后到，听起来是一声下滑的“啾”，再接硬裂"""
    return norm(mix((modes([J(r, f, .15) * q for q in (1, 1.31, 1.83)], [1, .6, .4], [d, d * .7, d * .5], d * 1.6, r, glide=lambda t: .45 + 2.6 * np.exp(-t / .018)), 0, 1), (crack(r, 1100, 9000, .035), 0, .8)))
