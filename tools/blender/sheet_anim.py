"""动作联系表： run.sh sheet_anim.py <id> <out> <clips逗号> [cam=near|game|side] [n帧] [武器id]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from fx.view import *; import json
A = sys.argv[sys.argv.index('--') + 1:]; id, out, clips = A[0], A[1], A[2].split(','); cam = A[3] if len(A) > 3 else 'near'; n = int(A[4]) if len(A) > 4 else 8; wp = A[5] if len(A) > 5 else None; T0 = A[6] if len(A) > 6 else '2'
s = reset((250, 290)); o = load(f'{MODELS}/{id}.glb'); a = arm(o); man = json.load(open(f'{ROOT}/public/assets/manifest.json'))['models'][id]; D = {c['name']: c for c in man['clips']}
if id.startswith('hero'): show(o, ['body', 'head', 'hair'] + [f'{p}_t{T0}' for p in ('robe', 'shoulder', 'bracer', 'boots', 'crown')])
if wp and wp != '-': attach(load(f'{MODELS}/{wp}.glb'), a, 'hand_r')
H = man['height']; T = []
for c in clips:
    d = D[c]['duration']; up = .45 if c in ('leap', 'breakthrough') else 0
    for k in range(n):
        t = d * k / (n if D[c]['loop'] else n - 1); play(a, c, t); z = H / 1.8
        if cam == 'near': e = np.radians(38); r = 4.4 * z; look((r * np.sin(e), 2.0 * z + up, r * np.cos(e)), (0, .95 * z + up, .1), 30 + up * 26)
        elif cam == 'side': look((-6 * z, 1.1 * z + up, .2), (0, .92 * z + up, .1), 26 + up * 22)
        elif cam == 'front': look((0, 1.1 * z + up, 6 * z), (0, .92 * z + up, 0), 26 + up * 22)
        else: gamecam((0, .8 * z + up, .1), 5.0 * z * (1 + up * .8), 30)
        T.append(shot())
sheet(T, n, out if out.startswith('/') else f'{TMP}/{out}')
