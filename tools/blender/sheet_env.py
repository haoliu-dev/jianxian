"""场景件联系表(每件一格 3/4 近景)： run.sh sheet_env.py <out> <cols> id... ；id 可带 @yaw"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from fx.view import *; import json, bpy
A = sys.argv[sys.argv.index('--') + 1:]; M = json.load(open(f'{ROOT}/public/assets/manifest.json'))['models']; T = []
for it in A[2:]:
    id, yaw = (it.split('@') + ['28'])[:2]; id = id if id in M else 'act1_' + id; reset((480, 480)); load(f'{ROOT}/public/assets/{M[id]["file"]}'); b = np.array(M[id]['bbox']); c = b.mean(0); r = np.linalg.norm(b[1] - b[0]) / 2; gamecam(c, r * 3.35 + .15, float(yaw), 33); T.append(shot())
sheet(T, int(A[1]), A[0] if A[0].startswith('/') else f'{TMP}/{A[0]}')
