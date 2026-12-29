"""音效质检：瞬时响度、峰值、直流、起音时间(到峰值 50%)、频谱重心、低频占比、变体间差异；输出超标项与频谱图。"""
import glob, re, zlib
from dsp import *
from plot import sheet
def stats(x):
    a = np.abs(x); pk = a.max(); on = np.argmax(a > .5 * pk) / SR * 1000; P = np.abs(rfft(x)) ** 2; f = np.linspace(0, SR / 2, len(P)); c = np.exp(np.sum(np.log(np.maximum(f, 20)) * P) / P.sum())
    return dict(L=max_momentary(x), pk=20 * np.log10(pk), dc=abs(x.mean()), on=on, cen=c, low=P[f < 120].sum() / P.sum(), hi=P[f > 6000].sum() / P.sum(), dur=len(x) / SR)
def feat(x):
    P = np.abs(rfft(x, 1 << 15)) ** 2; f = np.linspace(0, SR / 2, len(P)); e = np.geomspace(60, 16000, 25); return np.log10([P[(f >= a) & (f < b)].mean() + 1e-9 for a, b in zip(e[:-1], e[1:])])
FAST = re.compile(r'^(hit_|crit|block|step_|land_(common|magic|rare)|sword_(slash|thrust|fly_hit|burst|ult_impact)|bolt|fire_hit|seal_impact|fist|palm|fissure|ui_(click|hover|denied)|mob_(explode|slam))')
def run(which):
    bad = []; n_ = 0
    for p in sorted(glob.glob(f'{TMP}/sfx_*.npz')):
        pack = p.split('sfx_')[1][:-4]
        if which and pack not in which: continue
        Z = np.load(p); by = {}; print(f'== {pack}')
        for k in Z.files: by.setdefault(k.split('#')[0], []).append(Z[k])
        for id, v in by.items():
            S = [stats(x) for x in v]; n_ += len(v); m = {k: np.mean([s[k] for s in S]) for k in S[0]}; F = [feat(x) for x in v]; dv = np.mean([np.abs(F[i] - F[0]).mean() for i in range(1, len(F))]) if len(F) > 1 else 9
            print(f"{id:26s}x{len(v)} {m['dur']:.2f}s L{m['L']:6.1f} pk{m['pk']:6.1f} on{m['on']:5.0f}ms cen{m['cen']:6.0f}Hz low{m['low']:.2f} hi{m['hi']:.2f} var{dv:.2f}")
            if m['dc'] > 1e-3: bad.append((id, 'DC', m['dc']))
            if FAST.match(id) and m['on'] > 70: bad.append((id, '起音慢', m['on']))
            if dv < .12: bad.append((id, '变体过近', dv))
            if m['pk'] < -20 and m['L'] > -26: bad.append((id, '峰值异常低', m['pk']))
            if m['hi'] > .6: bad.append((id, '过亮刺耳', m['hi']))
        items = [(f'{id}', v[0]) for id, v in by.items()]
        for i in range(0, len(items), 48): sheet(items[i:i + 48], f'{TMP}/sfx_{pack}_{i // 48}.png', cols=8, h=1.9, nfft=1024, fmax=16000)
    print('总数', n_, '异常:'); [print('  ', b) for b in bad]
