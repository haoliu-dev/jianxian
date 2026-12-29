"""主角联系表： run.sh sheet_hero.py <mode> """
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from fx.view import *; from fx.core import V
A = sys.argv[sys.argv.index('--') + 1:]; id = A[0]; mode = A[1]; out = A[2] if len(A) > 2 else f'{TMP}/{id}_{mode}.jpg'
P = lambda t: ['body', 'head', 'hair'] + [f'{p}_t{t}' for p in ('robe', 'shoulder', 'bracer', 'boots', 'crown')]
if mode == 'turn':      # 三档 × 转台近景 + 游戏机位
    s = reset((420, 560)); o = load(f'{MODELS}/{id}.glb'); a = arm(o); play(a, 'idle', .3); T = []
    for t in (1, 2, 3):
        show(o, P(t))
        for y in (25, 150, 270): e = np.radians(y); look((3.6 * np.sin(e), 1.7, 3.6 * np.cos(e)), (0, .93, 0), 32); T.append(shot())
        gamecam((0, .85, 0), 4.2, 25); T.append(shot())
    sheet(T, 4, out)
elif mode == 'face':
    s = reset((560, 560)); o = load(f'{MODELS}/{id}.glb'); a = arm(o); play(a, 'idle', .3); T = []
    for t, y, d in ((1, 20, 1.1), (2, -35, 1.1), (3, 5, 1.1), (3, 160, 1.4)): show(o, P(t)); e = np.radians(y); look((d * np.sin(e), 1.72, d * np.cos(e)), (0, 1.62, 0), 32); T.append(shot())
    sheet(T, 2, out)
