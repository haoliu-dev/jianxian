"""对局混音质检：python tools/audio/mix_qa.py  读取 combat_mix.mjs 录下的 mix_*.webm，输出频段平衡、削波、起伏、命中瞬态突出度与频谱图。"""
import glob, json
from dsp import *
from qa import bands
from plot import sheet
def clip_of(J, id):
    A = J[id]; f, *c = A['clips'][0] if isinstance(A['clips'][0][0], str) else [A['file'], *A['clips'][0]]; return read_audio('public/assets/' + f).mean(0)[n(c[0]):n(c[0] + c[1])]
def lift3(clip, before, after):
    """取警声自身最响的三个三分之一倍频程，比较响起前(中位)与响起后(90 分位)的短时电平"""
    fs = [100 * 2 ** (i / 3) for i in range(20)]; rms = lambda y, f: (lambda b: np.sqrt(np.mean(b[:len(b) // 960 * 960].reshape(-1, 960) ** 2, 1)) + 1e-7)(lp(hp(y, f / 1.12, 4), f * 1.12, 4))
    best = sorted(fs, key=lambda f: -rms(clip, f).max())[:3]; return float(np.median([20 * np.log10(np.percentile(rms(after, f), 90) / np.median(rms(before, f))) for f in best]))
ims = []
for p in sorted(glob.glob(f'{TMP}/mix_*.webm')):
    x = read_audio(p); k = os.path.basename(p)[4:-5]; log = json.load(open(p[:-5] + '.json')); m = x.mean(0); body = x[:, n(5):n(19)]
    w = n(.02); e = 20 * np.log10(np.sqrt(np.mean(m[:len(m) // w * w].reshape(-1, w) ** 2, 1)) + 1e-6)
    hv = sorted({round(t, 2) for t, id, wt, *_ in log if id == 'hit' and wt in ('heavy', 'massive')}); lift = [e[i:i + 6].max() - np.median(e[max(0, i - 25):i]) for t in hv if 10 < (i := int(t / .02)) < len(e) - 8]
    c = np.array([np.sum(P * f) / (P.sum() + 1e-12) for i in range(0, body.shape[1] - 8192, 4096) for P, f in [(np.abs(rfft(body.mean(0)[i:i + 8192])) ** 2, np.linspace(0, SR / 2, 4097))]])
    crest = 20 * np.log10(np.abs(body).max()) - lufs(body); cnt = {q: sum(1 for l in log if l[1] == q) for q in ('hit', 'actor:death', 'drop:land', 'drop:pickup')}
    print(f"{k}: LUFS 前奏{lufs(x[:, :n(3.5)]):.1f} 混战{lufs(body):.1f} 峰值{20 * np.log10(np.abs(x).max()):.1f}dB 削波样点{int((np.abs(x) > .999).sum())} 波峰因数{crest:.1f}dB 频段{bands(body)} 重击突出中位{np.median(lift) if lift else 0:.1f}dB(n={len(lift)}) 事件{cnt}")
    J = json.load(open(f'{OUT}/audio.json'))['audio']; rnk = {}  # 警声：总能量抬升，外加它自己最亮三个三分之一倍频程里的抬升(配乐同时让路，总能量会低估)
    for t, id, w, *_ in log:
        if id != 'warn': continue
        i = int(t / .02); a = np.percentile(e[i:i + 50], 90) - np.median(e[max(0, i - 75):i]); q = {'nine_bite': 'nine_devour', 'wx_lamp': 'wx_ember'}.get(w, next((k for k in ('wx_borrow', 'wx_decree') if w.startswith(k)), w)); band = lift3(clip_of(J, q), m[max(0, n(t - 1.5)):n(t)], m[n(t):n(t + 1.6)]) if q in J else float('nan')
        rnk.setdefault(w, []).append((a, band)); print(f'   {t:6.2f}s 警声 {w:10s} 峰段 {a:+.1f} dB  自身频带 {band:+.1f} dB')
    for w, v in rnk.items(): v = np.array(v); print(f'   = {w:10s} ×{len(v)} 峰段中位 {np.median(v[:, 0]):+.1f} 最低 {v[:, 0].min():+.1f}；频带中位 {np.median(v[:, 1]):+.1f} 最低 {v[:, 1].min():+.1f}')
    ims.append((k + ' 60-mob combat mix', x))
if ims: sheet(ims, f'{TMP}/mix.png', cols=1, h=3.6, nfft=2048, fmax=16000)
