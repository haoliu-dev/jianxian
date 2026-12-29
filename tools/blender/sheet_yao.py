"""妖怪联系表(半卡通)： run.sh sheet_yao.py <id> <out> [clips逗号] [n帧]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from fx.view import *; from fx.toon import toon, stage; import json
A = sys.argv[sys.argv.index('--') + 1:]; id, out = A[:2]; man = json.load(open(f'{ROOT}/public/assets/manifest.json'))['models'][id]; D = {c['name']: c for c in man['clips']}; clips = A[2].split(',') if len(A) > 2 else [c for c in D if c != 'spawn']; n = int(A[3]) if len(A) > 3 else 8; H = man['height']; z = H / 1.8; T = []; W = 230
s = stage((W, W), 'dawn'); s.eevee.taa_render_samples = 12; o = load(f'{ROOT}/public/assets/{man["file"]}'); a = arm(o); ms = [x for x in o if x.type == 'MESH']; toon(ms)
r = lambda y, d, h: (d * np.sin(np.radians(y)), h, d * np.cos(np.radians(y)))
play(a, 'idle', .3)
for y in (15, 60, 105, 180, 290): look(r(y, 6 * z, 1.25 * H * .8), (0, .52 * H, 0), 21); T.append(shot())
look(r(20, 3.2 * z, .95 * H), (0, .80 * H, .05), 15); T.append(shot())
for y in (20, 200): e = 5.6 * z; look(r(y, e * .62, .5 * H + e * .79), (0, .5 * H, 0), 23); T.append(shot())
for c in clips:
    d = D[c]['duration']
    for k in range(n): t = d * k / (n if D[c]['loop'] else n - 1); play(a, c, t); e = 6.4 * z; look(r(38, e * .86, .5 * H + e * .5), (0, .5 * H, .1), 25); T.append(shot())
sheet(T, 8, out if out.startswith('/') else f'{TMP}/{out}')
