"""客观质检：响度/峰值/直流/频段平衡/循环接缝/旋律可闻度/段落动态 + 频谱图。
python qa.py music   检查编码后的音乐；python qa.py sfx 检查音效包；图片输出 .tmp/audio/"""
import sys, json, glob
from dsp import *
from plot import sheet
BANDS = [(20, 60), (60, 120), (120, 300), (300, 800), (800, 2500), (2500, 6000), (6000, 16000)]
def bands(x):
    P = np.abs(rfft(np.atleast_2d(x).mean(0))) ** 2; f = np.linspace(0, SR / 2, len(P)); T = P.sum() + 1e-12
    return [round(10 * np.log10(P[(f >= a) & (f < b)].sum() / T + 1e-9)) for a, b in BANDS]
def seam(x, a, L):
    """接缝评分：循环点处样点跳变与 2 kHz 以上瞬态能量，相对全曲同类统计的分位数（<0.999 即不突出）"""
    y = np.concatenate([x[:, a + L - n(.5):a + L], x[:, a:a + n(.5)]], 1).mean(0); d = np.abs(np.diff(x[:, a:a + L].mean(0))); j = np.abs(np.diff(y))[n(.5) - 1]
    h = hp(x[:, a:a + L].mean(0), 2000, 4); w = 96; e = np.sqrt(np.mean(h[:len(h) // w * w].reshape(-1, w) ** 2, 1)); hh = hp(y, 2000, 4)[n(.5) - 48:n(.5) + 48]
    return float((d < j).mean()), float((e < np.sqrt(np.mean(hh ** 2))).mean())
def salience(x, mel, a):
    """旋律在混音中的突出度：音高处谱峰相对两侧半音谷值的 dB；返回中位数与 >6 dB 的比例"""
    y = x.mean(0); out = []
    for i, t, d, m in mel:
        if d < .25: continue
        s = a + n(t + min(.12, d * .3)); w = y[s:s + n(min(d * .8, .5))]
        if len(w) < n(.12): continue
        F = np.abs(rfft(w * np.hanning(len(w)), 1 << 17)); g = lambda c: F[int(round(hz(m) * 2 ** (c / 12) * (1 << 17) / SR))]
        k = max(g(c / 100) for c in range(-35, 36, 5)); out.append(20 * np.log10(k / (np.mean([g(-1.5), g(-1.2), g(1.2), g(1.5)]) + 1e-9) + 1e-9))
    return (round(float(np.median(out)), 1), round(float(np.mean(np.array(out) > 6)), 2)) if out else None
def music(which):
    info = {}
    for p in glob.glob(f'{TMP}/music_*.json'): info.update(json.load(open(p)))
    ims = []; tot = 0
    for k, I in info.items():
        if which and k not in which: continue
        f = f'{OUT}/music/{k}.m4a'; src = os.path.exists(f); x = read_audio(f) if src else np.load(f'{TMP}/{k}.npy').astype(f32); a, L = (n(I['start']) if src else 0), n(I['length']); sz = os.path.getsize(f) if src else 0; tot += sz
        body = x[:, a:a + L]; st = [round(lufs(body[:, i:i + n(5)])) for i in range(0, L - n(4.9), n(5))]
        print(f"{k:14s}{L / SR:6.1f}s {sz // 1024}KB LUFS{lufs(body):6.1f} TP{true_peak(body):5.1f} DC{abs(body.mean()) * 1e4:.1f}e-4 bands{bands(body)} seam{seam(x, a, L) if I['loop'] else '-'} mel{salience(x, I['mel'], a)}\n   5s响度{st}\n   乐器{I['energy']}")
        ims.append((f'{k}', body))
    for i in range(0, len(ims), 6): sheet(ims[i:i + 6], f'{TMP}/music_{i // 6}.png', cols=2, h=3.4, nfft=4096)
    print('合计 MB', tot / 1e6)
if __name__ == '__main__':
    if sys.argv[1] == 'music': music(sys.argv[2:])
    else: import qa_sfx; qa_sfx.run(sys.argv[2:])
