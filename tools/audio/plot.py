"""频谱图/波形图渲染：python plot.py out.png a.wav b.m4a ..."""
import os, sys
os.environ.setdefault('MPLCONFIGDIR', '/tmp/claude-501/mpl')
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from dsp import *
def sheet(items, path, cols=4, fmax=12000, h=2.6, wave_h=.35, nfft=2048):
    """items=[(标题, 信号)]"""
    rows = -(-len(items) // cols); fig, ax = plt.subplots(rows * 2, cols, figsize=(cols * 4.6, rows * h), squeeze=False, gridspec_kw={'height_ratios': [1, wave_h] * rows})
    for a in ax.ravel(): a.axis('off')
    for i, (name, x) in enumerate(items):
        x = np.atleast_2d(x).mean(0); r, c = divmod(i, cols); a, b = ax[2 * r, c], ax[2 * r + 1, c]; hop = max(nfft // 8, len(x) // 1400)
        if len(x) < nfft: x = np.pad(x, (0, nfft))
        f, t, S = signal.spectrogram(x, SR, nperseg=nfft, noverlap=max(0, nfft - hop)); d = 10 * np.log10(S + 1e-14); mx = d.max(); k = (f <= fmax) & (f > 20)
        a.axis('on'); a.pcolormesh(t, f[k], d[k], vmin=mx - 75, vmax=mx, cmap='magma', rasterized=True); a.set_yscale('symlog', linthresh=200); a.set_ylim(25, fmax); a.set_title(name, fontsize=8); a.tick_params(labelsize=5)
        s = max(1, len(x) // 1200); y = np.pad(x, (0, -len(x) % s)).reshape(-1, s); b.fill_between(np.arange(len(y)) * s / SR, y.min(1), y.max(1), lw=.2); b.set_ylim(-1, 1); b.set_xlim(0, len(x) / SR)
    plt.tight_layout(pad=.4); fig.savefig(path, dpi=75); plt.close(fig)
if __name__ == '__main__': sheet([(os.path.basename(p), read_audio(p)) for p in sys.argv[2:]], sys.argv[1], cols=min(4, len(sys.argv) - 2))
