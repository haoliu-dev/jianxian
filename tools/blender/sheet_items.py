"""场景件联系表：run.sh sheet_items.py <out.jpg> <cols> [px=N] 前缀|id... (前缀以 _ 结尾)；游戏俯角 45°"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from fx.view import *; import json, bpy
A = sys.argv[sys.argv.index('--') + 1:]; M = json.load(open(f'{ROOT}/public/assets/manifest.json'))['models']; T = []; px = 480; ids = []
for a in A[2:]:
    if a.startswith('px='): px = int(a[3:])
    elif a.endswith('_'): ids += [k for k in M if k.startswith(a) and '/env/' in M[k]['file']]
    else: ids.append(a)
for it in [i for i in ids if i.split('@')[0] in M]:
    id, yaw = (it.split('@') + ['28'])[:2]; reset((px, px)); load(f'{ROOT}/public/assets/{M[id]["file"]}'); b = np.array(M[id]['bbox']); c = b.mean(0); r = np.linalg.norm(b[1] - b[0]) / 2; gamecam(c, r * 3.2 + .1, float(yaw), 42); T.append(shot())
sheet(T, int(A[1]), A[0] if A[0].startswith('/') else f'{TMP}/{A[0]}', 86)
