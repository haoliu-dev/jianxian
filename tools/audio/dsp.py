"""离线 DSP 基础：滤波、混响、响度、限幅、谱域噪声、编码。全部 48 kHz float32。"""
import glob, os, subprocess, wave
import numpy as np
from scipy import signal
from scipy.fft import rfft, irfft, next_fast_len

SR = 48000
f32 = np.float32
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
TMP = os.path.join(ROOT, '.tmp', 'audio')
OUT = os.path.join(ROOT, 'public', 'assets', 'audio')

def n(sec): return max(1, int(round(sec * SR)))
def tt(dur): return np.arange(n(dur), dtype=f32) / SR
def db(x): return 10 ** (x / 20)
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def rng(seed): return np.random.default_rng(seed)
def white(dur, r): return r.standard_normal(n(dur)).astype(f32)
def norm(x, peak=1.0):
    m = np.max(np.abs(x)) if x.size else 0
    return x * f32(peak / m) if m > 1e-9 else x

NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(s):
    v = NAMES[s[0]]; i = 1
    while s[i] in '#b': v += 1 if s[i] == '#' else -1; i += 1
    return v + 12 * (int(s[i:]) + 1)

def env(points, dur, curve=None):
    """折线包络 [(t, v)...]；curve='exp' 时在对数域插值。"""
    t = tt(dur); xs, ys = zip(*points)
    if curve == 'exp': return np.exp(np.interp(t, xs, np.log(np.maximum(ys, 1e-5)))).astype(f32)
    return np.interp(t, xs, ys).astype(f32)
def decay(dur, t60, attack=.001):
    t = tt(dur); return (np.exp(-6.91 * t / t60) * np.minimum(1, t / max(attack, 1e-5))).astype(f32)
def fade(x, a=.002, b=.01):
    x = np.array(x, dtype=f32); N = x.shape[-1]; a = min(n(a), N // 2); b = min(n(b), N // 2)
    x[..., :a] *= np.sin(np.linspace(0, np.pi / 2, a, dtype=f32)) ** 2
    x[..., N - b:] *= np.cos(np.linspace(0, np.pi / 2, b, dtype=f32)) ** 2
    return x
def phase(f, dur=None):
    if np.isscalar(f): f = np.full(n(dur), f)
    return 2 * np.pi * np.cumsum(f, dtype=np.float64) / SR

def filt(x, kind, fc, order=2):
    return signal.sosfilt(signal.butter(order, fc, kind, fs=SR, output='sos'), x, axis=-1).astype(f32)
def hp(x, fc, o=2): return filt(x, 'highpass', fc, o)
def lp(x, fc, o=2): return filt(x, 'lowpass', fc, o)
def bp(x, a, b, o=2): return filt(x, 'bandpass', (a, b), o)

def eq(x, gfun):
    """零相位频域 EQ：gfun(freqs)->线性增益。"""
    N = x.shape[-1]; L = next_fast_len(N + 4096, real=True)
    X = rfft(x, L, axis=-1); X *= gfun(np.fft.rfftfreq(L, 1 / SR)).astype(f32)
    return irfft(X, L, axis=-1)[..., :N].astype(f32)
def peaks(ps, base=1.0, tilt=0.0):
    """共振峰曲线：ps=[(频率, 带宽, 增益)]"""
    def g(f):
        y = np.full_like(f, base)
        for c, bw, a in ps: y += a / (1 + ((f - c) / (bw / 2)) ** 2)
        if tilt: y *= (np.maximum(f, 40) / 1000) ** tilt
        return y
    return g

def stft_shape(x, G, nfft=1024, hop=256):
    """时变谱整形：G(f[:,None], t[None,:])->增益矩阵。"""
    N = x.shape[-1]; w = np.hanning(nfft + 1)[:-1].astype(f32)
    pad = np.concatenate([np.zeros(nfft, f32), x, np.zeros(nfft * 2, f32)])
    m = (len(pad) - nfft) // hop
    idx = np.arange(nfft)[None] + hop * np.arange(m)[:, None]
    F = rfft(pad[idx] * w, axis=1)
    f = np.fft.rfftfreq(nfft, 1 / SR)[None, :]
    t = ((np.arange(m) * hop - nfft / 2) / SR)[:, None]
    F *= G(f, np.clip(t, 0, N / SR)).astype(f32)
    fr = irfft(F, nfft, axis=1).astype(f32) * w
    y = np.zeros(len(pad), f32)
    for k in range(nfft // hop):  # 每组互不重叠，可向量化累加
        g = fr[k::nfft // hop]; s = k * hop
        y[s:s + g.size] += g.ravel()
    return (y[nfft:nfft + N] / (.375 * nfft / hop)).astype(f32)

def band_noise(dur, fc, bw, r, amp=None, tilt=0.0, nfft=1024):
    """中心频率/带宽(倍频程)随时间变化的噪声。fc,bw: 标量或 [(t,v)]"""
    def c(p):
        if np.isscalar(p): return lambda t: np.full_like(t, p)
        xs, ys = np.array(p, float).T
        return lambda t: np.exp(np.interp(t, xs, np.log(np.maximum(ys, 1e-6))))
    cf, cb = c(fc), c(bw)
    def G(f, t):
        o = np.log2(np.maximum(f, 10) / cf(t))
        g = np.exp(-.5 * (o / (cb(t) / 2)) ** 2) / np.sqrt(cf(t) * cb(t) / 1000)
        return g * (np.maximum(f, 20) / 1000) ** tilt if tilt else g
    y = stft_shape(white(dur, r), G, nfft, nfft // 4)
    return y if amp is None else y * (env(amp, dur) if isinstance(amp, list) else amp)

def modes(fs, amps, t60s, dur, r=None, glide=None, detune=0):
    """衰减正弦模态组；glide(t)->频率倍率"""
    N = n(dur); out = np.zeros(N, np.float32); t = np.arange(N) / SR
    base = t if glide is None else np.cumsum(glide(t)) / SR
    for f, a, d in zip(fs, amps, t60s):
        if f > SR * .45 or a == 0: continue
        m = min(N, n(d * 1.2)); p0 = 0 if r is None else r.uniform(0, 6.28)
        e = np.exp(-6.91 * t[:m] / d); s = np.sin(2 * np.pi * f * base[:m] + p0)
        if detune: s = .6 * s + .4 * np.sin(2 * np.pi * f * (1 + detune / f) * base[:m] + p0)
        out[:m] += (a * e * s).astype(f32)
    return out

def mix(*parts):
    """parts: (信号, 起始秒, 增益)；返回单声道叠加"""
    L = max(n(t) + len(s) for s, t, g in parts); y = np.zeros(L, f32)
    for s, t, g in parts: a = n(t) if t > 0 else 0; y[a:a + len(s)] += s * f32(g)
    return y
def sat(x, drive): return (np.tanh(x * drive) / np.tanh(drive)).astype(f32)
def pitchwarp(x, ratio):
    """按比率曲线变速读取"""
    pos = np.cumsum(np.broadcast_to(ratio, x.shape)); return np.interp(pos, np.arange(len(x)), x, right=0).astype(f32)

_ir = {}
def ir(kind):
    """程序化混响脉冲：kind -> (rt低, rt中, rt高, 预延迟, 早期反射)"""
    P = {'hall': (3.6, 2.8, 1.1, .022, .5), 'valley': (4.5, 3.2, .9, .05, .35), 'cave': (5.5, 4.0, 1.3, .03, .7),
         'temple': (4.2, 3.4, 1.8, .018, .6), 'room': (.7, .55, .35, .006, .9), 'yard': (1.3, .9, .5, .014, .7), 'void': (8, 6, 2.6, .04, .2)}[kind]
    if kind in _ir: return _ir[kind]
    lo, mi, hi, pre, er = P; r = rng(sum(map(ord, kind))); D = max(lo, mi) * 1.05; N = n(D)
    t = np.arange(N) / SR; y = np.zeros((2, N), f32); ed = np.geomspace(60, 16000, 10); W = r.standard_normal((2, N))
    L = next_fast_len(N, real=True); F = rfft(W, L, axis=1); f = np.fft.rfftfreq(L, 1 / SR)
    for a, b in zip(ed[:-1], ed[1:]):
        c = np.sqrt(a * b); rt = np.interp(np.log(c), np.log([120, 900, 9000]), [lo, mi, hi])
        g = np.exp(-.5 * (np.log2(np.maximum(f, 5) / c) / .45) ** 2)
        amp = (c / 700) ** (-.18)
        y += (irfft(F * g, L, axis=1)[:, :N] * np.exp(-6.91 * t / rt) * amp).astype(f32)
    y *= np.minimum(1, t / .03).astype(f32)
    y /= np.sqrt(np.sum(y ** 2, axis=1, keepdims=True))
    for i in range(9):
        k = n(r.uniform(.004, .055)); y[i % 2, k] += er * .25 * r.choice([-1, 1]) * np.exp(-k / n(.04))
    y = np.concatenate([np.zeros((2, n(pre)), f32), y], axis=1); _ir[kind] = y
    return y

def conv(x, kind, wet=1.0):
    """线性卷积；x 单声道或立体声 → 立体声"""
    h = ir(kind); x2 = np.broadcast_to(x, (2, x.shape[-1])); N = x.shape[-1] + h.shape[1] - 1
    L = next_fast_len(N, real=True)
    return (irfft(rfft(x2, L, axis=1) * rfft(h, L, axis=1), L, axis=1)[:, :N] * wet).astype(f32)
def circ_conv(x, kind):
    """循环卷积：循环音乐的混响尾自然绕回开头"""
    h = ir(kind); N = x.shape[1]; H = np.zeros((2, N), f32); H[:, :h.shape[1]] = h[:, :N]
    return np.stack([irfft(rfft(x[c]) * rfft(H[c]), N) for c in (0, 1)]).astype(f32)

def _kw(x):
    b = [1.53512485958697, -2.69169618940638, 1.19839281085285]; a = [1, -1.69065929318241, .73248077421585]
    x = signal.lfilter(b, a, x, axis=-1)
    return signal.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], x, axis=-1)
def lufs(x):
    """ITU-R BS.1770-4 门限综合响度；短于 400 ms 用整段"""
    x = np.atleast_2d(x); y = _kw(x); w = n(.4); h = n(.1); P = np.sum(y ** 2, axis=0)
    if x.shape[0] == 1: P = P * 2  # 单声道在两只扬声器播放
    if len(P) < w: return -.691 + 10 * np.log10(np.sum(P) / w + 1e-12)
    c = np.concatenate([[0], np.cumsum(P)]); s = np.arange(0, len(P) - w + 1, h); z = (c[s + w] - c[s]) / w
    L = -.691 + 10 * np.log10(z + 1e-12); z = z[L > -70]
    if not len(z): return -99.
    th = -.691 + 10 * np.log10(z.mean()) - 10
    z = z[-.691 + 10 * np.log10(z) > th]; return float(-.691 + 10 * np.log10(z.mean()))
def max_momentary(x):
    x = np.atleast_2d(x); P = np.sum(_kw(x) ** 2, axis=0) * (2 if x.shape[0] == 1 else 1); w = n(.4)
    c = np.concatenate([[0], np.cumsum(P)])
    return float(-.691 + 10 * np.log10((c[w:] - c[:-w]).max() / w + 1e-12)) if len(P) > w else float(-.691 + 10 * np.log10(c[-1] / w + 1e-12))
def true_peak(x):
    return float(20 * np.log10(max(np.abs(signal.resample_poly(c, 4, 1)).max() for c in np.atleast_2d(x)) + 1e-9))

def limiter(x, ceil=.84, look=.004, rel=.12):
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    x = np.atleast_2d(x); a = np.abs(x).max(axis=0); L = n(look)
    g = np.minimum(1, ceil / np.maximum(maximum_filter1d(a, 2 * L + 1), 1e-9))
    gr = -np.log(g); k = np.exp(-1 / (rel * SR))  # 指数释放（峰值保持衰减）
    st = max(1, n(.001)); m = len(gr) // st + 1; b = np.pad(gr, (0, m * st - len(gr))).reshape(m, st).max(1); kk = k ** st
    for i in range(1, m): b[i] = max(b[i], b[i - 1] * kk)
    gr = np.maximum(gr, np.interp(np.arange(len(gr)), np.arange(m) * st, np.minimum(b, np.append(b[1:], b[-1]))))
    g = np.exp(-uniform_filter1d(gr, 2 * L + 1))
    return np.clip(x * g, -ceil, ceil).astype(f32)
def compress(x, th=-20, ratio=2.0, att=.015, rel=.2, knee=6):
    x = np.atleast_2d(x); st = n(.002); m = x.shape[1] // st + 1
    P = np.pad((x ** 2).mean(0), (0, m * st - x.shape[1])).reshape(m, st).mean(1); e = np.zeros(m); s = P[0]
    ka, kr = np.exp(-.002 / att), np.exp(-.002 / rel)
    for i in range(m): k = ka if P[i] > s else kr; s = k * s + (1 - k) * P[i]; e[i] = s
    L = 10 * np.log10(e + 1e-10); o = L - th; o = np.where(o < -knee / 2, 0, np.where(o > knee / 2, o, (o + knee / 2) ** 2 / (2 * knee)))
    g = 10 ** (-o * (1 - 1 / ratio) / 20)
    return (x * np.interp(np.arange(x.shape[1]), np.arange(m) * st, g)).astype(f32)

def write_wav(path, x):
    x = np.atleast_2d(x); r = np.random.default_rng(1); d = (r.random(x.shape) - r.random(x.shape)) * .5
    p = np.clip(np.round(x * 32767 + d), -32768, 32767).astype('<i2').T
    with wave.open(path, 'wb') as w: w.setnchannels(x.shape[0]); w.setsampwidth(2); w.setframerate(SR); w.writeframes(p.tobytes())
def read_audio(path):
    ch = int(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', path]).split()[0])
    b = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ar', str(SR), '-'])
    return np.frombuffer(b, '<f4').reshape(-1, ch).T.copy()
def encode(x, path, kbps):
    """写入待编码队列；由 encode.py 统一转 AAC-LC m4a(Chrome/Safari/Firefox 的 decodeAudioData 均支持)"""
    q = os.path.join(TMP, 'queue', os.path.relpath(path, OUT))[:-4] + f'@{kbps}.wav'
    os.makedirs(os.path.dirname(q), exist_ok=True)
    for old in glob.glob(q.rsplit('@', 1)[0] + '@*.wav'): os.unlink(old)
    write_wav(q + '.part', x); os.replace(q + '.part', q)
