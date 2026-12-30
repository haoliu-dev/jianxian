"""对局混音质检：python tools/audio/mix_qa.py  读取 combat_mix.mjs 录下的 mix_*.webm，输出频段平衡、削波、起伏、命中瞬态突出度与频谱图。"""
import glob, json
from dsp import *
from qa import bands
from plot import sheet
ims = []
for p in sorted(glob.glob(f'{TMP}/mix_*.webm')):
    x = read_audio(p); k = os.path.basename(p)[4:-5]; log = json.load(open(p[:-5] + '.json')); m = x.mean(0); body = x[:, n(5):n(19)]
    w = n(.02); e = 20 * np.log10(np.sqrt(np.mean(m[:len(m) // w * w].reshape(-1, w) ** 2, 1)) + 1e-6)
    hv = sorted({round(t, 2) for t, id, wt, *_ in log if id == 'hit' and wt in ('heavy', 'massive')}); lift = [e[i:i + 6].max() - np.median(e[max(0, i - 25):i]) for t in hv if 10 < (i := int(t / .02)) < len(e) - 8]
    c = np.array([np.sum(P * f) / (P.sum() + 1e-12) for i in range(0, body.shape[1] - 8192, 4096) for P, f in [(np.abs(rfft(body.mean(0)[i:i + 8192])) ** 2, np.linspace(0, SR / 2, 4097))]])
    crest = 20 * np.log10(np.abs(body).max()) - lufs(body); cnt = {q: sum(1 for l in log if l[1] == q) for q in ('hit', 'actor:death', 'drop:land', 'drop:pickup')}
    print(f"{k}: LUFS 前奏{lufs(x[:, :n(3.5)]):.1f} 混战{lufs(body):.1f} 峰值{20 * np.log10(np.abs(x).max()):.1f}dB 削波样点{int((np.abs(x) > .999).sum())} 波峰因数{crest:.1f}dB 频段{bands(body)} 重击突出中位{np.median(lift) if lift else 0:.1f}dB(n={len(lift)}) 事件{cnt}")
    for t, id, w, *_ in log:  # 警声：响起后 1 秒内的能量相对前 1.5 秒混战底噪
        if id == 'warn': i = int(t / .02); print(f'   警声 {w:10s} 峰段 +{np.percentile(e[i:i + 50], 90) - np.median(e[max(0, i - 75):i]):.1f} dB')
    ims.append((k + ' 60-mob combat mix', x))
if ims: sheet(ims, f'{TMP}/mix.png', cols=1, h=3.6, nfft=2048, fmax=16000)
