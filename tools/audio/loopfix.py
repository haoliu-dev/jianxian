"""编码后微调循环点：在首尾环绕余量内平移(±0.15 秒)，选两侧波形值与斜率最接近处，消掉 AAC 编码噪声留下的微小台阶。manifest.py 之后运行；同组分层共用同一平移。"""
import json, re
from dsp import *
P = f'{OUT}/audio.json'; J = json.load(open(P)); A = J['audio']; groups = {}
for k, v in A.items():
    if v.get('loop') and v.get('region'): groups.setdefault(re.sub('_(explore|combat)$', '', k), []).append(k)
for g, ks in groups.items():
    cost = 0; w = 6; R = n(.15); step = []
    for k in ks:
        a, L = n(.25), n(A[k]['region'][1]); x = read_audio('public/assets/' + A[k]['file']); d = x[:, a - R - w:a + R + w] - x[:, a + L - R - w:a + L + R + w]
        c = np.abs(d).max(0); c = np.convolve(c, np.ones(2 * w), 'same')[w:-w] / (2 * w); cost = cost + c / (np.sqrt(np.mean(x ** 2)) + 1e-9); step.append(c)
    i = int(np.argmin(cost)); print(g, f'平移 {(i - R) / SR * 1000:.1f} ms 台阶', ' '.join(f'{s[R]:.4f}→{s[i]:.4f}' for s in step))
    for k in ks: A[k]['region'][0] = round(.25 + (i - R) / SR, 6)
json.dump(J, open(P, 'w'), ensure_ascii=False, separators=(',', ':'))
