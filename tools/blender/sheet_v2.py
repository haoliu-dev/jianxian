"""造型定稿联系表(半卡通预览，与引擎 toon 参数一致)： run.sh sheet_v2.py <id> <weapon> <tier> <out> [draft]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from fx.view import *; from fx.toon import toon, stage
A = sys.argv[sys.argv.index('--') + 1:]; id, wp, t, out = A[:4]; dr = len(A) > 4
def frame(w, h, eye, at, fov, clip, tm, swords=0, mood='neutral', t=t, wp=wp):
    s = stage((w, h), mood); o = load(f'{MODELS}/{id}.glb'); a = arm(o); play(a, clip, tm); P = ['body', 'head', 'hair'] + [f'{p}_t{t}' for p in ('robe', 'shoulder', 'bracer', 'boots', 'crown')]; show(o, P); toon([x for x in o if x.type == 'MESH' and not x.hide_render])
    if wp != '-':
        g = load(f'{MODELS}/{wp}.glb'); attach(g, a, 'hand_r'); toon([x for x in g if x.type == 'MESH'])
        for k in range(swords):
            g = load(f'{MODELS}/{wp}.glb'); toon([x for x in g if x.type == 'MESH']); import math; from mathutils import Matrix, Euler
            for x in g:
                if x.parent is None: q = math.radians((k - (swords - 1) / 2) * 17); x.rotation_mode = 'XYZ'; x.matrix_world = Matrix.Translation((math.sin(q) * .62, .50, 1.02 + .52 * math.cos(q))) @ Euler((math.radians(6), q, 0)).to_matrix().to_4x4() @ Matrix.Scale(.80, 4)
    look(eye, at, fov); return shot()
r = lambda y, d, h: (d * np.sin(np.radians(y)), h, d * np.cos(np.radians(y)))
W, H = (330, 640) if dr else (420, 820); T = [frame(W, H, r(y, 5.2, 1.25), (0, .93, 0), 21.5, 'idle', .8) for y in (14, 184, 268)]; T.append(frame(W, H, r(20, 5.6 * .616, .95 + 5.6 * .788), (0, .95, 0), 21, 'idle', .8)); T += [frame(W, H, r(60, 5.6, 1.35), (0, .92, .0), 23, 'run', .12), frame(W, H, r(12, 6.2, 1.7), (-.10, .82, 0), 27, 'attack3', .46), frame(W, H, r(-22, 6.2, 1.3), (0, 1.14, 0), 26, 'cast_point', .34, 5), frame(W, H, r(12, 1.55, 1.63), (0, 1.60, 0), 22, 'idle', .8)]
g = lambda y, d=9.5: r(y, d * .616, .9 + d * .788)
T += [frame(W, H, r(24, 5.4, 1.5), (0, .93, 0), 22, 'idle', .8, 0, 'dawn'), frame(W, H, g(-150), (0, .8, 0), 21, 'run', .12, 0, 'dawn'), frame(W, H, r(24, 5.4, 1.5), (0, .93, 0), 22, 'idle', .8, 0, 'crypt'), frame(W, H, g(20), (0, .8, 0), 21, 'attack3', .46, 0, 'crypt')]
w1 = wp.replace('_t2', '_t1'); T += [frame(W, H, r(y, 5.4, 1.25), (0, .93, 0), 22, 'idle', .8, 0, 'dawn', 1, w1) for y in (18, 190)] + [frame(W, H, g(20), (0, .8, 0), 21, 'attack3', .46, 0, 'dawn'), frame(W, H, g(-150), (0, .8, 0), 21, 'run', .12, 0, 'crypt')]
sheet(T, 4, out)
