"""绘卷布景。每幅一个函数，收到 stage 模块；画面要求见 narrative 的台本，下方三成留给字。"""
import numpy as np
SHOTS = {}
def shot(f): SHOTS[f.__name__] = f; return f
def stairs(S, layer, heads, x, y, z, s=1., run=2.15, rise=1.08):
    """一段段石阶首尾相接，返回每段的位置与朝向。"""
    P = []
    for h in heads:
        S.put(layer, 'env/act1_steps', x, y, z, h, s); P.append((x, y, z, h)); r = np.radians(h); x -= np.sin(r) * run * s; z -= np.cos(r) * run * s; y += rise * s
    return P, (x, y, z)
@shot
def open_1(S):
    """夜空里的天宫，灯从外往里一盏盏灭；底下浮石上站着提灯的小人(无目)。"""
    S.begin(sun=(48, 0, -50)); rng = np.random.RandomState(2)
    I = [(0, 17.2, 0, 1.75, 1.22, 'isle'), (-15.5, 15.0, -6, 1.15, .92, 'isle'), (15.5, 15.6, -7, 1.2, .95, 'isle'), (-28, 20.5, -26, 1.0, .85, 'far'), (28, 21.5, -28, 1.05, .9, 'far')]
    for x, y, z, si, sh, l in I: S.put(l, 'env/sky_isle', x, y, z, rng.uniform(0, 360), si); S.put(l, 'env/sky_hall', x, y, z - .6, rng.uniform(-12, 12), sh); S.mark('window', (x, y + 1.8 * sh, z + 3 * sh))
    for x, z in ((-7.2, 3), (7.2, 3)): S.put('isle', 'env/sky_pillar', x, 17.2, z, 0, .9); S.mark('window', (x, 17.2 + 6.1 * .9, z))
    S.put('stand', 'env/sky_isle', 8.6, 9.6, 6, 30, .55); a = S.actor('man', 'npc_wumu', 'idle', .6, 8.3, 9.62, 6.6, -20, 1.45); S.mark('man', (8.3, 11, 6.6)); S.mark('hand', S.bone(a, 'hand_r')); S.mark('hand', S.bone(a, 'hand_l'))
    S.look((0, 12.5, 58), (0, 15.6, 0), 27.5); S.finish('open_1', ['far', 'isle', 'stand', 'man'])
def curve(pts, n=24):
    """过点的光滑曲线 -> 等距取样"""
    P = np.array(pts, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); O = []
    for a, b, c, d in zip(P, P[1:], P[2:], P[3:]):
        for t in np.linspace(0, 1, n, endpoint=False): O.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(O + [P[-2]])
def road(S, layer, pts, width=3.6, run=.42):
    """一条不断的石阶路：踏面、立面、两侧垂带"""
    C = curve(pts, 60); L = np.r_[0, np.cumsum(np.hypot(*(np.diff(C[:, [0, 2]], axis=0).T)))]; m = int(L[-1] / run); at = lambda q: np.array([np.interp(q, L, C[:, k]) for k in range(3)]); vs, fs, bs = [], [], []
    def quad(a, b, c, d, k): n = len(vs); vs.extend([a, b, c, d]); fs.append((n, n + 1, n + 2, n + 3)); bs.append(k)
    for i in range(m):
        a, b = at(i * run), at((i + 1) * run); t = (b - a) * [1, 0, 1]; t /= np.linalg.norm(t); r = np.array([-t[2], 0, t[0]]) * width / 2; y0, y1 = a[1], b[1]; A, B = a * [1, 0, 1], b * [1, 0, 1]; up = lambda q, y: tuple(q + np.array([0, y, 0]))
        quad(up(A - r, y0), up(A + r, y0), up(A + r, y1), up(A - r, y1), .10); quad(up(A - r, y1), up(A + r, y1), up(B + r, y1), up(B - r, y1), .85)
        for k in (-1, 1):
            e0, e1, f0, f1 = A + r * k, B + r * k, A + r * k * 1.14, B + r * k * 1.14; quad(up(e0, y0 + .28), up(e1, y1 + .28), up(f1, y1 + .28), up(f0, y0 + .28), .7); quad(up(e0, y0 - .3), up(e1, y1 - .3), up(e1, y1 + .28), up(e0, y0 + .28), .3); quad(up(f0, y0 - 1.5), up(f1, y1 - 1.5), up(f1, y1 + .28), up(f0, y0 + .28), .35)
    S.mesh(layer, 'road', vs, fs, smooth=False, bases=bs); return C
def slope(S, layer, C, x0, x1, z0, z1, half=2.1, fall=.75, amp=1.5, seed=4, n=150):
    """路下的山坡：离路越远越低，带一点岩棱"""
    R = np.random.RandomState(seed); gx, gz = np.meshgrid(np.linspace(x0, x1, n), np.linspace(z0, z1, n)); d = np.full(gx.shape, 1e9); y = np.zeros(gx.shape)
    for p in C[::3]: q = np.hypot(gx - p[0], gz - p[2]); k = q < d; d = np.where(k, q, d); y = np.where(k, p[1], y)
    e = np.clip(d - half, 0, None); ns = 0
    for k in range(5): a = R.uniform(0, 6.28); f = .35 * 1.8 ** k; ns = ns + np.abs(np.sin(gx * f * np.cos(a) + gz * f * np.sin(a) + R.uniform(0, 6) + 1.5 * np.sin(gz * f * .6 + k))) / 1.6 ** k
    h = y - .35 - fall * e - .035 * e ** 2 + (ns - 1.2) * amp * np.clip(e / 3, 0, 1); vs = np.stack([gx, h, gz], -1).reshape(-1, 3); fs = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(n - 1) for j in range(n - 1)]; S.mesh(layer, 'slope', [tuple(v) for v in vs], fs, .55)
@shot
def open_2(S):
    """葛玄同拄杖上青冥山：他是最大最黑的一个影子，一条石阶从他脚下连到山门。"""
    S.begin(sun=(48, 0, 50))
    C = road(S, 'road', [(-4.2, .3, 9), (-1.5, 1.98, 2), (2.0, 3.6, -6), (3.0, 5.2, -15), (5.6, 6.9, -25), (8.4, 8.2, -32.5)]); slope(S, 'road', np.vstack([C] + [[[x, 8.0, z]] * 3 for x in (1.5, 4, 6.5, 9, 11.5, 14, 16) for z in (-34, -37)]), -26, 38, -46, 9)
    S.put('gate', 'env/act1_gate', 8.6, 7.9, -34, -10, 1.12); S.put('gate', 'env/vale_pine', -1.2, 5.6, -33, 20, 1.5)
    for i, k in ((165, -1), (235, 1)):
        p, q = C[i], C[i + 2]; t = (q - p) * [1, 0, 1]; t /= np.linalg.norm(t); r = np.array([-t[2], 0, t[0]]) * 2.75 * k; S.put('road', 'env/act1_stone_lantern_unlit', p[0] + r[0], p[1] - .1, p[2] + r[2], 0, 1.15); S.mark('lamp', (p[0] + r[0], p[1] + 2.2, p[2] + r[2]))
    for q in ((-30, -16, -80, 1.15, 'a'), (30, -20, -110, 1.7, 'b')): S.put('peak', f'env/vale_peak_{q[4]}', *q[:3], 40, q[3])
    S.actor('man', 'boss_corpse_immortal', 'idle', .6, -1.5, 2.1, 2, 128, 1.0); S.mark('man', (-1.5, 3.6, 2))
    S.look((0, 2, 12), (0, 2 + np.tan(np.radians(6)), 11), 30); S.finish('open_2', ['peak', 'gate', 'road', 'man'])
@shot
def open_3(S, cls='sword'):
    """特写：枯手伸向她胸口，火亮起，指尖先成了灰。右边只有一只手、一条宽袖、一张侧脸。"""
    S.begin(sun=(50, 0, 60)); a = S.actor('hero', 'hero_' + cls, 'hit', .15, 0, 0, 0, 58, parts=S.HERO); S.only(S.a_objs[a.name], drop=['rb_*']); c = S.bone(a, 'chest'); S.mark('fire', (c[0] + .16, c[1] + .06, c[2] + .10))
    # 手：掌在右，五指朝左张开。先在平面里摆，再给每指一点前后弯
    W = np.array([c[0] + 1.02, c[1] + .10, c[2] + .25]); k = 1.75; at = lambda x, y, z, r: (W[0] - x * k, W[1] + y * k, W[2] + z * k, r * k); lines = []
    for ang, base, seg, bend, dz in ((50, (.045, .035), (.055, .05, .04), -16, .035), (20, (.105, .034), (.062, .045, .038), -13, .02), (4, (.112, .012), (.070, .050, .040), -12, 0), (-12, (.106, -.012), (.064, .046, .038), -12, -.012), (-30, (.094, -.034), (.050, .036, .032), -14, -.03)):
        x, y = base; z = dz; L = [at(0, base[1] * .35, 0, .015), at(x * .55, y * .72, dz * .5, .0095), at(x, y, z, .0135)]; t = ang + 6
        for i, s in enumerate(seg):
            t += bend * (.3 if i == 0 else 1); cx, cy = np.cos(np.radians(t)), np.sin(np.radians(t)); L.append(at(x + cx * s * .5, y + cy * s * .5, z, .0072 - .0008 * i)); x += cx * s; y += cy * s; z += .004; L.append(at(x, y, z, (.0108, .0088, .0052)[i]))
        x += cx * .016; y += cy * .016; L.append(at(x, y, z, .0016)); S.mark('tip', L[-1][:3]); lines.append(L)
    lines += [[at(.0, 0, 0, .019), at(-.05, -.002, 0, .0165), at(-.16, -.012, 0, .020), at(-.30, -.03, 0, .024)], [at(.03, .006, .0, .016), at(.075, .004, 0, .016)]]; S.beads('hand', 'hand', lines, .7, .0045)
    # 宽袖：口在腕后，下摆垂得很长，往右没进黑里
    nu, nv = 90, 72; vs, fs, bs = [], [], []
    for i in range(nu):
        u = i / (nu - 1); ax, ay, az = W[0] + .20 + u * 1.45, W[1] - .02 - .10 * u + .16 * u * u, W[2] - .02; hang = .98 * (1 - u) ** .8 + .42; wide = .10 + .22 * u
        for j in range(nv):
            v = j / nv * 2 * np.pi; s, co = np.sin(v), np.cos(v); low = (1 - co) / 2; fold = 1 + .20 * np.sin(low * 9 + u * 5 + 2 * np.sin(u * 7)) * low
            vs.append((ax + .30 * low ** 1.5 * (1 - u) + .015 * np.sin(low * 14), ay + .075 + .20 * u ** 1.6 - low * hang, az + .06 + s * wide * fold * (.55 + .8 * low)))
    for i in range(nu - 1):
        for j in range(nv): fs.append((i * nv + j, i * nv + (j + 1) % nv, (i + 1) * nv + (j + 1) % nv, (i + 1) * nv + j)); bs.append(.75 if 2 <= i < 6 else .10)
    S.mesh('sleeve', 'sleeve', vs, fs, bases=bs)
    g = S.actor('face', 'boss_corpse_immortal', 'idle', .6, 0, 0, 0, -97, 1.15); S.only(S.a_objs[g.name], keep=['head', 'neck', 'hr_*', 'bd_*']); h = S.bone(g, 'head'); e = g.parent; e.location += S.V(c[0] + 1.80 - h[0], c[1] + .27 - h[1], c[2] - .1 - h[2]); S.bpy.context.view_layer.update(); S.mark('face', S.bone(g, 'head'))
    S.look((c[0] + .75, c[1] + .05, c[2] + 4.2), (c[0] + .75, c[1] - .12, c[2]), 24); FL = (0, -72, 28); S.finish('open_3', ['hero', 'face', 'hand', 'sleeve'], suns=dict(face=FL, sleeve=FL, hand=(0, -60, 38)))
@shot
def open_4(S, cls='sword'):
    """天亮雨停，背影独自站在山门前；远处小镇亮着灯。机位靠近开局视角。"""
    S.begin(sun=(52, 0, 35)); rng = np.random.RandomState(9)
    road(S, 'path', [(0, -3.6, 17), (0, -1.9, 11.6), (0, -.02, 6.6)], 5.6); T_ = np.array([[0, 0, 6.2], [0, 0, 4], [0, 0, 1], [0, 0, -1]] + [[x, 0, z] for x in (-5.5, -2.5, 2.5, 5.5) for z in (3, .5)], float); slope(S, 'path', np.repeat(T_, 3, 0), -16, 16, -6, 8.5, half=2.6, fall=.5, amp=.8, seed=6)
    S.put('gate', 'env/act1_gate', 0, -.05, 1, 180, .86); a = S.actor('hero', 'hero_' + cls, 'idle', .8, 0, 0, 6.0, 174, 1.22, parts=S.HERO); S.mark('fire', S.bone(a, 'chest')); S.put('gate', 'env/vale_pine', -8.6, -1., -1, 30, 1.0)
    for i in range(15):   # 山下很远的小镇：三层高低，越远越高越淡
        row = i % 3; z = -100 - 16 * row; x = -34 + 68 * ((i * .382) % 1) + rng.uniform(-3, 3); y = -14.5 + 5.2 * row + rng.uniform(-1.6, 1.6); S.put('town' if row < 2 else 'town2', f"env/town_house_{'abc'[i % 3]}", x, y, z, rng.uniform(-35, 35), 1.15); S.mark('town', (x + rng.uniform(-1, 1), y + 2.0, z + 3))
    for q in ((-52, -34, -190, 1.3, 'a'), (46, -30, -210, 1.5, 'b')): S.put('peak', f'env/vale_peak_{q[4]}', *q[:3], rng.uniform(0, 360), q[3])
    S.look((0, 1.35, 15), (0, 1.42, 6), 41); S.finish('open_4', ['peak', 'town2', 'town', 'gate', 'path', 'hero'])
# ---------- 物证小图：一张一件，居中占满 ----------
def BOWL(r, h, t=.035): return [(0, .02), (r * .42, .02), (r * .44, 0), (r * .50, 0), (r * .50, .05), (r * .72, h * .30), (r * .90, h * .62), (r, h), (r - t, h), (r * .86, h * .60), (r * .66, h * .32), (r * .40, .11), (0, .10)]
@shot
def clue_paper_a(S):
    """门框：三道刻痕，一样高。"""
    S.begin(sun=(52, 0, 35)); L = 'wood'
    S.slab(L, 'jamb', (-.62, 1.0, 0), (.40, 1.25, .12), .40); S.slab(L, 'jamb2', (.86, 1.0, 0), (.13, 1.25, .12), .34); S.slab(L, 'lintel', (.05, 2.05, .02), (1.50, .10, .20), .26); S.slab(L, 'sill', (.05, .12, .08), (1.34, .12, .22), .28); S.slab('leaf', 'door', (.56, 1.05, -.16), (.20, .92, .03), .30, 62); S.slab('dark', 'dark', (.25, 1.03, -.6), (.60, .97, .01), .02)
    for p in ((-1.02, 1.95, .121), (-.22, 1.95, .121), (-.22, .24, .121), (-1.02, .24, .121)): S.mark('face', p)
    S.look((-.9, 1.35, 6.2), (.08, 1.08, 0), 21.5); S.finish('clue_paper_a', ['dark', 'leaf', 'wood'])
@shot
def clue_paper_b(S):
    """摊开的账页：别的都洇了，只读得出一笔“眼睛一双，不收钱”。"""
    S.begin(sun=(50, 0, 50)); n, m = 26, 14
    for s, k in ((-1, 'L'), (1, 'R')):
        f = lambda t: .035 + .13 * np.sin(np.clip(t * 1.25, 0, 1) * np.pi) ** .8 * (1 - .45 * t); vs = [(s * t * 1.0, f(t), -.66 + 1.32 * j / m) for t in np.linspace(0, 1, n) for j in range(m + 1)]; fs = [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(n - 1) for j in range(m)]; S.mesh('page', 'page' + k, vs, fs, .92)
        for q in range(5): S.slab('page', f'p{k}{q}', (s * .53, .010 + q * .012 - .03, 0), (.50 + .012 * (4 - q), .005, .672 + .004 * (q % 2)), .8, 0, .002)
        for t, z in (((.10, -.60), (.94, -.60), (.94, .60), (.10, .60)) if s > 0 else ((.94, -.60), (.10, -.60), (.10, .60), (.94, .60))): S.mark(k, (s * t, f(t) + .002, z))
    S.slab('page', 'cover', (0, -.055, 0), (1.08, .012, .72), .12, 0, .006); S.look((.25, 3.3, 2.75), (0, .0, .03), 23); S.finish('clue_paper_b', ['page'])
@shot
def clue_paper_c(S):
    """一摞空碗，旁边一只狗碗。"""
    S.begin(sun=(50, 0, 45)); rng = np.random.RandomState(4)
    for i in range(7): S.lathe('bowls', f'b{i}', BOWL(.50, .34), (-.52 + rng.uniform(-.025, .025), i * .165, rng.uniform(-.02, .02)), base=.9, wob=.004)
    S.lathe('dog', 'dogbowl', [(0, .03), (.50, .03), (.56, 0), (.60, .02), (.56, .16), (.50, .27), (.44, .27), (.43, .20), (.40, .12), (0, .10)], (.78, 0, .30), base=.30, wob=.012)
    B = lambda x, z, y=.0: [[(x - .20, y + .06, z, .035), (x + .20, y + .09, z + .10, .035)], [(x - .22, y + .06, z - .045, .052), (x - .22, y + .06, z - .05, .052)], [(x - .235, y + .06, z + .045, .050), (x - .235, y + .06, z + .05, .050)], [(x + .23, y + .09, z + .06, .050), (x + .23, y + .09, z + .065, .050)], [(x + .20, y + .09, z + .15, .052), (x + .20, y + .09, z + .155, .052)]]; S.beads('dog', 'bone', B(.80, .30, .12), .85, .012, 4)
    a = np.radians(8); 
    for u, y in ((-.36, .235), (.36, .235), (.36, .02), (-.36, .02)): q = a + u; rr = .515 if y > .1 else .60; S.mark('dog', (.78 + rr * np.sin(q), y, .30 + rr * np.cos(q)))
    S.look((.0, 1.75, 5.6), (.10, .55, .05), 21.5); S.finish('clue_paper_c', ['bowls', 'dog'])
# ---------- 卷2：篮底“沉水” ----------
@shot
def corpse_1(S):
    """俯看一只旧竹篮，空的；篮底用深色篾条编着“沉水”。"""
    S.begin(sun=(38, 0, 40)); n, rows, q = 432, 13, 8; vs, fs = [], []; T_ = np.linspace(0, 2 * np.pi, n, endpoint=False)
    for i in range(rows * q + 1):
        t = i / (rows * q); r0, y = .74 + .34 * t ** .7, .62 * t; k = int(min(i // q, rows - 1)); b = np.sin((i / q % 1) * np.pi)
        for a in T_: r = r0 + .022 * b * np.sin(27 * a + k * np.pi) + .012 * b; vs.append((r * 1.12 * np.sin(a), y, r * np.cos(a)))
    m = len(vs); vs += [(x * .955, y + .001, z * .955) for x, y, z in vs]
    for i in range(rows * q):
        for j in range(n): p = [i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j]; fs.append(p); fs.append([v + m for v in p[::-1]])
    S.mesh('wall', 'wall', vs, fs, .55); R = [(1.075 * 1.12 * np.sin(a), .635, 1.075 * np.cos(a)) for a in np.linspace(0, 2 * np.pi, 97)]; S.beads('rim', 'rim', [[(x, y, z, .048) for x, y, z in R]], .7, .012, 2)
    S.beads('rim', 'wrap', [[(x * 1.045, y + .045, z * 1.045, .013), (x * .955, y + .045, z * .955, .013), (x * .945, y - .05, z * .945, .013)] for x, y, z in R[::3]], .3, .008, 1)
    S.beads('hoop', 'hoop', [[(1.17 * np.cos(a), .66 + .62 * np.sin(a) + .02 * d, -1.02 * np.sin(a) + d * .035, .034) for a in np.linspace(0, np.pi, 40)] for d in (-1, 1)], .6, .012, 2)
    S.lathe('floor', 'floor', [(0, .02), (.75, .02)], sy=1, base=.6); [setattr(o, 'scale', (1.12, 1, 1)) for o in S.LAY['floor']]
    for x, z in ((-.62, -.31), (.62, -.31), (.62, .31), (-.62, .31)): S.mark('floor', (x, .02, z))
    S.look((0, 4.1, 2.75), (0, .02, .22), 34); S.finish('corpse_1', ['floor', 'wall', 'rim', 'hoop'], shadow_from={'floor': ['wall', 'rim']})
@shot
def corpse_2(S):
    """近处树干上一只蝉正从壳里挣出来，翅膀刚展开；远处坡上站着个少年，仰头看它。"""
    S.begin(sun=(50, 0, 60)); rng = np.random.RandomState(3)
    S.beads('tree', 'tree', [[(2.0 + .08 * np.sin(y * 1.3), y, 0, .80 - .03 * y) for y in np.linspace(-2.4, 5, 24)], [(1.7, 3.1, 0, .30), (.8, 3.85, .1, .18), (-.4, 4.15, .1, .10), (-1.6, 4.2, .1, .05)]], .3, .035, 3)
    ca, sa = np.cos(np.radians(16)), np.sin(np.radians(16)); k = .92; Z = .84; at = lambda u, v, d=0.: (1.62 + k * (u * ca - v * sa), 1.42 + k * (u * sa + v * ca), Z + k * d); C = lambda L: [(*at(u, v, d), r_ * k) for u, v, d, r_ in L]; B = lambda n_, L, b, v=.012, q=4: S.beads(n_, n_ + str(len(S.LAY.get(n_, []))), [C(l) for l in L], b, v, q)
    # 成虫：背对我们，宽头、鼓眼、厚胸、一节节的腹，尾尖还留在壳里
    B('bug', [[(-.17, .98, 0, .12), (.17, .98, 0, .12)], [(0, .84, 0, .24), (0, .66, .02, .29), (0, .46, .02, .26), (0, .30, 0, .235)], [(0, .30, 0, .235), (0, .02, 0, .215), (0, -.24, 0, .16), (0, -.46, -.02, .07)]] + [[(s * .22, .8 - .16 * i, -.05, .035), (s * (.42 + .02 * i), .95 - .28 * i, .0, .028), (s * (.50 + .04 * i), 1.12 - .40 * i, -.06, .016)] for s in (-1, 1) for i in (0,)], .92)
    B('eye', [[(s * .31, 1.0, .03, .085), (s * .315, 1.0, .03, .085)] for s in (-1, 1)], .05, .012, 1); B('ring', [[(r_ * np.sin(a), v - .03 * np.cos(a), r_ * np.cos(a), .011) for a in np.linspace(-1.5, 1.5, 24)] for v, r_ in ((.27, .238), (.16, .232), (.05, .222), (-.06, .205), (-.17, .18), (-.28, .15))] + [[(-.12, .82, .22, .012), (-.05, .62, .30, .012), (-.13, .44, .24, .012)], [(.12, .82, .22, .012), (.05, .62, .30, .012), (.13, .44, .24, .012)], [(-.20, .90, .10, .012), (0, .87, .22, .012), (.20, .90, .10, .012)]], .1, .008, 1)
    # 壳：头胸裂开一道口，腿还抠着树皮
    B('husk', [[(-.13, -.56, -.10, .105), (.13, -.56, -.10, .105)], [(0, -.68, -.08, .19), (0, -.86, -.08, .21), (0, -1.10, -.10, .18), (0, -1.36, -.14, .08)], [(-.23, -.55, -.08, .055), (-.232, -.55, -.08, .055)], [(.23, -.55, -.08, .055), (.232, -.55, -.08, .055)]] + [[(s * .16, -.62 - .15 * i, -.10, .045), (s * (.40 + .03 * i), -.44 - .22 * i, -.08, .036), (s * (.47 + .03 * i), -.30 - .30 * i, -.14, .018)] for s in (-1, 1) for i in range(3)], .22); B('ring', [[(-.02, -.50, .04, .016), (.03, -.70, .15, .022), (-.02, -.92, .16, .012)]] + [[(r_ * np.sin(a), v, -.10 + r_ * np.cos(a), .010) for a in np.linspace(-1.4, 1.4, 20)] for v, r_ in ((-.98, .20), (-1.10, .185), (-1.20, .155))], .02, .008, 1)
    F = [(.22, .76), (.62, .70), (1.05, .42), (1.38, .02), (1.50, -.34), (1.38, -.52), (1.05, -.42), (.68, -.12), (.40, .22), (.22, .52)]; Hn = [(.22, .46), (.55, .22), (.80, -.14), (.78, -.42), (.56, -.50), (.36, -.30), (.22, .10)]
    for s in (-1, 1):
        for q, (pl, c0, d) in enumerate(((Hn, (.42, -.05), .02), (F, (.75, .20), .10))):
            O = curve([(u, v, 0) for u, v in pl + pl[:1]], 10)[:, :2]; S.mesh('wing', f'w{s}{q}', [at(s * c0[0], c0[1], d)] + [at(s * u, v, d + .06 * np.hypot(u, v - .7)) for u, v in O], [(0, i + 1, i + 2) for i in range(len(O) - 1)], .95)
            V_ = [[(s * u, v, d + .02 + .06 * np.hypot(u, v - .7), .013) for u, v in O]]; b0 = np.array([.22, .66 if q else .34]); n_ = len(O); J = [int(n_ * f) for f in ((.24, .33, .41, .49, .57, .66) if q else (.3, .42, .54, .66))]
            for i_, j_ in enumerate(J): e = O[j_]; c_ = (b0 + e) / 2 + [.05, .05 - .02 * i_]; V_.append([(s * (b0[0] * (1 - t) ** 2 + 2 * t * (1 - t) * c_[0] + e[0] * t * t), b0[1] * (1 - t) ** 2 + 2 * t * (1 - t) * c_[1] + e[1] * t * t, d + .06, .0075) for t in np.linspace(0, 1, 16)])
            for a_, b_ in zip(V_[1:], V_[2:]):
                for t in (7, 11, 13): V_.append([(a_[t][0], a_[t][1], a_[t][2], .006), (b_[min(t + 1, 15)][0], b_[min(t + 1, 15)][1], b_[t][2], .006)])
            S.beads('vein', f'v{s}{q}', [C(l) for l in V_], .1, .007, 1)
    P = np.array([[x, -1.05 + .20 * np.sin(x * .35 + 1), -4.] for x in np.linspace(-12, 8, 60)]); slope(S, 'hill', np.repeat(P, 3, 0), -13, 9, -9, -1.5, half=1.4, fall=.5, amp=.35)
    a = S.actor('boy', 'npc_villager', 'idle', .5, -2.7, -1.16, -4, 78, .98, bend=dict(neck=(-16, 0, 0), head=(-22, 0, 0), spine=(-6, 0, 0))); S.mark('boy', S.bone(a, 'head')); S.mark('bug', at(0, .3))
    S.look((0, 1.35, 8.2), (0, .55, 0), 31); S.finish('corpse_2', ['hill', 'boy', 'tree', 'husk', 'wing', 'vein', 'bug', 'ring', 'eye'])
@shot
def corpse_3(S):
    """九只空壳站成一排：头一只还是个人，越往后越弯、颈越长、手越长，末尾那只背上生翅，是他自己。"""
    S.begin(sun=(48, 0, -45)); L = []
    for i in range(9):
        k = i / 8; x = -5.9 + 1.4 * i + .55 * (i == 8); l = f'h{i}'; L.append(l); last = i == 8; c = max(0, k - .35) / .53; n = lambda q, a=1.: (1 - .3 * k, 1 + q * k, 1 - .3 * k)
        a = S.actor(l, 'boss_corpse_immortal_c' if last else 'ge_husk', 'idle', .3 + .37 * i, x, 0, .5 - 1.0 * k, 72, 1.12 if last else 1 - .06 * k, rx=0 if last else 22 * c,
            bend={} if last else dict(spine=(26 * k, 0, 0), chest=(38 * k, 0, 6 * np.sin(i * 2.1)), neck=(-12 * k, 0, 0), head=(-34 * k, 0, 10 * np.sin(i * 1.7))), grow=None if last else dict(neck=n(1.9), uparm_l=n(.7), uparm_r=n(.7)),
            reach=dict(hand_l=(x + .55 + .75 * c, .85 - .8 * c, .75 - 1.0 * k), hand_r=(x + .35 + .9 * c, .9 - .8 * c, .1 - 1.0 * k)) if 3 <= i < 8 else None); [S.near(S.a_objs[a.name], a, q_, 0 if 3 <= i < 8 else .16) for q_ in ('hand_r', 'hand_l')]
    S.mesh('ground', 'g', [(-14, 0, -5), (14, 0, -5), (14, 0, 6), (-14, 0, 6)], [(0, 1, 2, 3)], .9); S.look((.1, 2.6, 22), (.1, .95, 0), 21.4); S.finish('corpse_3', ['ground'] + L, shadow_from={'ground': L})
@shot
def corpse_4(S):
    """崖边，生着残翅的老人背对我们，仰头望云里关着的天门；手边摊着名册。远山一路石灯全灭了。"""
    S.begin(sun=(42, 0, 40)); S.put('gate', 'env/sky_gate', 5.6, 6.6, -34, -16, 1.18); S.mark('gate', (5.6, 6.6, -34))
    q = np.radians(-16); g = lambda u, v: (5.6 + .674 * u * np.cos(q) + .1, 6.6 + .674 * v, -34 - .674 * u * np.sin(q)); 
    for d in (-1, 1): S.mesh('gate', f'leaf{d}', [g(d * .05, .1), g(d * 4.3, .1), g(d * 4.3, 8.4), g(d * .05, 8.4)], [(0, 1, 2, 3)], .12)
    S.beads('gate', 'nail', [[(*np.add(g(d * (.8 + i * .85), 1.6 + j * 1.35), (0, 0, .12)), .10)] * 2 for d in (-1, 1) for i in range(4) for j in range(5)], .9, .05, 1); S.beads('gate', 'bar', [[(*np.add(g(-1.5, 4.0), (0, 0, .3)), .16), (*np.add(g(1.5, 4.0), (0, 0, .3)), .16)]], .7, .06, 1)
    C = curve([(-5, -.0, 3), (-3.4, 0, 1.5), (-2.4, 0, 0), (-.6, -.05, -1.0)]); slope(S, 'cliff', C, -14, 3.2, -5, 6, half=2.4, fall=1.5, amp=.9, seed=9)
    a = S.actor('man', 'boss_corpse_immortal_c', 'idle', .6, -2.7, -.33, .3, 152, .95, bend=dict(spine=(-4, 0, 0), neck=(-18, 0, 0), head=(-20, 0, 0))); S.only(S.a_objs[a.name], drop=['wg1_l_1', 'wg0_r_1']); S.mark('man', S.bone(a, 'head'))
    for s_, r in ((-1, 14), (1, -8)): S.slab('book', f'b{s_}', (-.95 + s_ * .27, -.24, 1.35), (.27, .035, .36), .95, r)
    for x, z, w_ in ((-13, -26, 4.6), (1, -30, 3.6)):
        P = curve([(x - 8, -5.0, z + 6), (x - 2, -2.6, z), (x + 4, -1.4, z - 3), (x + 9, -4, z - 4)]); slope(S, 'ridge', P, x - 14, x + 14, z - 11, z + 9, half=.8, fall=.9, amp=1.6, seed=int(x + 20))
        for p in P[8:-8:9]: S.put('lamps', 'env/act1_stone_lantern_unlit', p[0], p[1] - .3, p[2], 0, .95); S.mark('lamp', (p[0], p[1] + 1.7, p[2]))
    S.look((0, 2.6, 13), (0, 2.75, 0), 33); S.finish('corpse_4', ['gate', 'ridge', 'lamps', 'cliff', 'book', 'man'])
# ---------- 谜案一 ----------
@shot
def paper_1(S):
    """灯下，沈三娘俯身，笔尖一点余火，正点在纸扎女童的眼睛上。"""
    S.begin(sun=(58, 0, 8)); k = .66; b = S.actor('girl', 'npc_xiaoman', 'idle', .5, .52, .52, 0, -62, k); h = S.bone(b, 'head'); f = np.radians(-62); eye = np.array([h[0] + .095 * np.sin(f) * 1.0, h[1] + .055, h[2] + .095 * np.cos(f) + .012]); S.mark('eye', eye); g = eye + [-.25, .055, .07]
    a = S.actor('mother', 'npc_aheng', 'idle', .5, -.52, .06, 0, 74, 1., bend=dict(spine=(12, 0, 0), neck=(8, 0, 0), head=(6, 0, 0)), reach=dict(hand_r=tuple(g))); q = np.array(S.bone(a, 'hand_r')); d = (eye - q) / np.linalg.norm(eye - q); S.near(S.a_objs[a.name], a, 'hand_r', .065); S.near(S.a_objs[b.name], b, 'hand_l', 0); S.near(S.a_objs[b.name], b, 'hand_r', 0)
    S.beads('brush', 'brush', [[(*(q - d * .07), .0085), (*(eye - d * .055), .0085)], [(*(eye - d * .055), .013), (*(eye - d * .03), .012), (*(eye - d * .004), .003)]], .2, .003, 1)
    S.slab('table', 'table', (.55, .48, .1), (.95, .035, .42), .3); S.slab('table', 'apron', (.55, .16, .40), (.86, .30, .02), .12); S.lathe('table', 'lamp', [(0, .02), (.07, .02), (.08, 0), (.03, .05), (.022, .20), (.03, .22), (.085, .245), (.10, .275), (.085, .27), (0, .25)], (-.02, .515, .30), base=.35); S.mark('lamp', (-.02, .83, .30))
    for i, (x, y) in enumerate(((1.02, .515), (1.10, .53), (1.0, .545))): S.slab('table', f'pp{i}', (x, y, .28), (.16, .006, .12), .95, 12 * i, .002)
    S.look((0, 1.2, 4.2), (.02, .98, 0), 25.5); S.finish('paper_1', ['mother', 'girl', 'table', 'brush'])
@shot
def paper_2(S):
    """雨夜，阿娘提着灯走在前头，一个背生残翅的瘦长黑影跟着她上山；近处檐下，小满背对我们，撑着一把大油伞望着。"""
    S.begin(sun=(50, 0, -40)); C = road(S, 'road', [(1.5, -.9, -5), (-1.0, .1, -10), (-4.6, 1.5, -15), (-4.4, 3.2, -21), (-.6, 5.0, -27), (3.0, 6.6, -34)], 2.6, .5); slope(S, 'road', C, -26, 22, -46, 0, half=1.7, fall=.55, amp=1.3, seed=12)
    # 前头：阿娘提灯领路；后头跟着个瘦长黑影，背上两片残翅。都背对我们往山上走
    m_ = (-3.35, 1.02, -13.2); a = S.actor('crowd', 'npc_aheng', 'run', .1, *m_, 205, 1.75, reach=dict(hand_l=(m_[0] - .95, m_[1] + 1.95, m_[2] + .2))); q = S.bone(a, 'hand_l'); tip = (q[0] - .75, q[1] + .50, q[2] + .1); S.beads('crowd', 'rod', [[(*q, .035), (*tip, .028)], [(*tip, .012), (tip[0], tip[1] - .45, tip[2], .012)]], .2, .012, 1); S.beads('crowd', 'lan', [[(tip[0], tip[1] - .58, tip[2], .13), (tip[0], tip[1] - .74, tip[2], .17), (tip[0], tip[1] - .90, tip[2], .13)]], .95, .02, 2); S.mark('fire', (tip[0], tip[1] - .74, tip[2]))
    x, y, z = -.95, .02, -10.0; L = lambda *P: [(x + u, y + v, z + d, r) for u, v, d, r in P]
    S.beads('shade', 'body', [L((-.03, .02, 0, .30), (-.02, .7, 0, .25), (.0, 1.5, 0, .19), (-.03, 2.15, 0, .17), (-.05, 2.62, 0, .21), (-.08, 2.86, 0, .12)), L((-.10, 2.95, 0, .10), (-.15, 3.20, 0, .165), (-.17, 3.36, 0, .15)), L((-.30, 2.72, 0, .10), (-.42, 2.1, .02, .075), (-.44, 1.45, .06, .065), (-.52, .98, .05, .035)), L((.18, 2.72, 0, .10), (.29, 2.1, .02, .075), (.27, 1.45, .06, .065), (.33, .98, .05, .035))], .04, .022, 3)
    W = [[(.05, 2.60), (.42, 2.98), (.95, 3.02), (1.42, 2.72), (1.62, 2.30), (1.40, 2.22), (1.46, 1.88), (1.14, 2.02), (1.08, 1.60), (.84, 1.86), (.66, 1.52), (.40, 1.92), (.10, 2.20)], [(.05, 2.55), (.42, 2.62), (.82, 2.36), (1.00, 1.92), (.80, 1.98), (.84, 1.50), (.60, 1.72), (.52, 1.10), (.36, 1.62), (.08, 2.05)]]   # 右翅还展着，左翅只剩半截；边都破成丝
    for s_, pl in ((1, W[0]), (-1, W[1])):
        S.mesh('wing', f'w{s_}', [(x + s_ * u - .05, y + v, z + .24 + .10 * u) for u, v in pl], [tuple(range(len(pl)))], .5)
        S.beads('vein', f'v{s_}', [[(x + s_ * u - .05, y + v, z + .27 + .10 * u, .020) for u, v in pl[:5]]] + [[(x + s_ * .06 - .05, y + 2.45, z + .27, .018), (x + s_ * pl[k][0] - .05, y + pl[k][1], z + .28 + .1 * pl[k][0], .010)] for k in range(3, len(pl) - 1)], .05, .008, 1)
    a = S.actor('girl', 'npc_xiaoman', 'idle', .5, 1.55, 0, 2.6, 196, .72, reach=dict(hand_r=(1.78, .98, 2.42))); q = S.bone(a, 'hand_r'); U_ = (1.70, 1.62, 2.55); m = 16
    vs = [(*U_,)] ; vs = [(U_[0], U_[1] + .02, U_[2])]; rr = [.12, .35, .6, .85, 1.02]; [vs.append((U_[0] + r * np.sin(2 * np.pi * j / 64), U_[1] - .30 * (r / 1.02) ** 1.35 - .022 * np.abs(np.sin(m * np.pi * j / 64)) * r, U_[2] + r * np.cos(2 * np.pi * j / 64))) for r in rr for j in range(64)]
    fs = [(0, 1 + j, 1 + (j + 1) % 64) for j in range(64)] + [(1 + 64 * i + j, 1 + 64 * i + (j + 1) % 64, 65 + 64 * i + (j + 1) % 64, 65 + 64 * i + j) for i in range(4) for j in range(64)]; S.mesh('brolly', 'top', vs, fs, .55); S.beads('girl', 'stick', [[(q[0], q[1] - .16, q[2], .014), (*U_, .014)]], .25, .006, 1); S.beads('brolly', 'cap', [[(U_[0], U_[1], U_[2], .04), (U_[0], U_[1] + .09, U_[2], .025)]], .2, .01, 1)
    S.slab('eave', 'post', (3.15, 1.2, 2.2), (.10, 2.2, .10), .22); S.slab('eave', 'beam', (3.0, 2.62, 2.2), (2.2, .10, .12), .22); S.slab('eave', 'sill', (3.0, -.10, 2.9), (2.7, .10, 1.2), .5)
    for i in range(16): S.beads('eave', f'e{i}', [[(1.0 + i * .24, 2.86, 2.75, .10), (1.0 + i * .24, 3.35, 1.6, .10)]], .15, .03, 1); S.mark('drip', (1.0 + i * .24, 2.78, 2.78))
    S.look((.2, 1.75, 8.2), (.1, 1.42, 0), 33); S.finish('paper_2', ['road', 'crowd', 'shade', 'wing', 'vein', 'eave', 'girl', 'brolly'])
# ---------- 幕二：共用的小物 ----------
def basket(S, layer, c, k=.30, ry=0, baby=False, gold=False):
    """那只竹篮(卷2 同款)：斜纹篾壁、缠边、立起来的提梁；baby=里头有个襁褓"""
    q = np.radians(ry); at = lambda x, y, z: (c[0] + k * (x * np.cos(q) + z * np.sin(q)), c[1] + k * y, c[2] + k * (z * np.cos(q) - x * np.sin(q))); n, rows, m = 168, 8, 4; T_ = np.linspace(0, 2 * np.pi, n, endpoint=False); vs, fs = [], []; H_ = .95
    for i in range(rows * m + 1):
        t = i / (rows * m); b = np.sin((i / m % 1) * np.pi); j = min(i // m, rows - 1); r0 = .78 + .32 * t ** .7
        for a in T_: r = r0 + .035 * b * np.sin(14 * a + j * np.pi) + .015 * b; vs.append(at(r * 1.12 * np.sin(a), H_ * t, r * np.cos(a)))
    fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(rows * m) for j in range(n)]; name = f'bk{len(S.LAY.get(layer, []))}'; S.mesh(layer, name, vs, fs, .5); S.beads(layer, name + 'r', [[(*at(1.13 * 1.12 * np.sin(a), H_, 1.13 * np.cos(a)), .055 * k) for a in np.linspace(0, 2 * np.pi, 49)], [(*at(1.24 * np.cos(a), H_ + 1.25 * np.sin(a), 0), .045 * k) for a in np.linspace(0, np.pi, 30)]], .65, .03 * k, 1)
    if baby:
        S.beads(layer + '_b', name + 'b', [[(*at(-.45, .75, 0), .42 * k), (*at(.30, .80, 0), .46 * k)]], .95, .04 * k, 3); S.beads(layer + '_b', name + 'h', [[(*at(.62, 1.02, .05), .30 * k), (*at(.63, 1.02, .05), .30 * k)]], .8, .03 * k, 3)
    return at
def lantern(S, layer, p, r=.11, up=.0):
    """纸灯笼一盏，中心在 p"""
    x, y, z = p; S.lathe(layer, f'ln{len(S.LAY.get(layer, []))}', [(0, y - r * 1.15), (r * .55, y - r * 1.15), (r * .9, y - r * .7), (r, y), (r * .9, y + r * .7), (r * .55, y + r * 1.15), (0, y + r * 1.15)], (x, 0, z), 24, .95); S.beads(layer, f'lc{len(S.LAY[layer])}', [[(x, y + r * 1.1, z, r * .12), (x, y + r * 1.5 + up, z, r * .10)]], .1, r * .06, 1); S.mark('lamp', p)
def afloat(S, p, r, tilt, pitch):
    """漂在水上的灯笼：歪着、半浸在水里；竹骨和上下木圈看得见"""
    a, b = np.radians(tilt), np.radians(pitch); R = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]]); at = lambda q: np.add(p, R @ (np.array(q, float) * r)); n = 40; pr = [(1.16 * np.sin(u) ** .8, -.92 * np.cos(u)) for u in np.linspace(.42, np.pi - .42, 13)]; i_ = len(S.LAY.get('lamp', []))
    vs = [at((q * np.sin(t), y, q * np.cos(t))) for q, y in pr for t in np.linspace(0, 2 * np.pi, n, endpoint=False)]; S.mesh('lamp', f'l{i_}', vs, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(12) for j in range(n)], .95)
    L = [[(*at((1.01 * q * np.sin(t), y, 1.01 * q * np.cos(t))), .0095 * r / .3) for q, y in pr] for t in np.linspace(0, 2 * np.pi, 14, endpoint=False)]; S.beads('rib', f'r{i_}', L, .05, .0055, 1)
    q, y = pr[-1]; S.beads('rib', f'c{i_}', [[(*at((q * np.sin(t), d * (y + .03), q * np.cos(t))), .075 * r) for t in np.linspace(0, 2 * np.pi, 21)] for d in (-1, 1)] + [[(*at((q * np.cos(t), y + .85 * np.sin(t), 0)), .022 * r) for t in np.linspace(0, np.pi, 15)]], .02, .010, 1); S.mark('lamp', tuple(p))
def official(S, layer, clip, t, x, y, z, ry, s=1., nod=0, **k):
    """官差：乌纱帽两翅一挑就认得出"""
    a = S.actor(layer, 'npc_villager', clip, t, x, y, z, ry, s, **k); h = np.array(S.bone(a, 'head')); q = np.radians(ry); f, r = np.array([np.sin(q), 0, np.cos(q)]), np.array([np.cos(q), 0, -np.sin(q)]); n_ = np.radians(nod); U = np.array([0, 1., 0]) * np.cos(n_) + f * np.sin(n_); F = f * np.cos(n_) - np.array([0, 1., 0]) * np.sin(n_); at = lambda u, v, w_: tuple(h + s * (r * u + F * w_ + U * v))
    S.beads(layer, f'hat{len(S.LAY[layer])}', [[(*at(0, .12, 0), .105 * s), (*at(0, .20, -.01), .10 * s)], [(*at(0, .26, -.04), .07 * s), (*at(0, .29, -.05), .06 * s)], [(*at(.08, .16, -.07), .020 * s), (*at(.24, .17, -.08), .022 * s), (*at(.33, .165, -.08), .030 * s)], [(*at(-.08, .16, -.07), .020 * s), (*at(-.24, .17, -.08), .022 * s), (*at(-.33, .165, -.08), .030 * s)]], .04, .012, 2); return a
def blind(S, layer, x, y, z, ry, s=1., lamp=True, **k):
    """无目：背身或侧身；去掉扇子，手里提一盏灯"""
    a = S.actor(layer, 'npc_wumu', 'idle', .6, x, y, z, ry, s, **k); S.near(S.a_objs[a.name], a, 'hand_r', .065); S.near(S.a_objs[a.name], a, 'hand_l', 0); h = np.array(S.bone(a, 'head')); q = np.radians(ry); f, r = np.array([np.sin(q), 0, np.cos(q)]), np.array([np.cos(q), 0, -np.sin(q)])
    for d in (0, 1): S.beads('tail', f'tl{d}', [[(*(h + s * (-f * (.10 + .30 * t) + r * (.02 + .10 * d * t) + np.array([0, .045 + .05 * np.sin(5 * t + d) * t - .10 * t * (1 + d), 0]))), .013 * s) for t in np.linspace(0, 1, 14)]], .95, .006, 1)
    if lamp: p = np.array(S.bone(a, 'hand_r')); e = p + s * f * .42 + [0, .10 * s, 0]; S.beads(layer, 'pole', [[(*(p - s * f * .16 - [0, .04 * s, 0]), .012 * s), (*e, .010 * s)]], .2, .006, 1); lantern(S, 'lamp', tuple(e - [0, .26 * s, 0]), .12 * s, .10 * s)
    return a
@shot
def sunk_1(S):
    """夜里俯看一座睡着的城：河本该绕城而过(空河床在左边拐走)，如今一道黑水直直对着城门进来，前锋已进了第一条街。"""
    S.begin(sun=(50, 0, -48)); rng = np.random.RandomState(4); ZG = -14.
    for x, y, z, s, n in ((-62, -9, -150, 1.5, 'a'), (-20, -12, -165, 1.5, 'b'), (52, -12, -165, 1.6, 'a'), (92, -10, -150, 1.4, 'b')): S.put('peak', f'env/vale_peak_{n}', x, y, z, 30 + x, s)
    S.mesh('ground', 'g', [(-700, 0, -400), (700, 0, -400), (700, 0, 24), (-700, 0, 24)], [(0, 1, 2, 3)], .8)
    def band(layer, C, hw, y, base=.6, c=0.):   # 贴地的一条带：C=中线，hw=半宽，c=往一侧挪多少(按半宽算)
        C = np.array(C, float); t = np.gradient(C, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; nx = np.stack([-t[:, 2], 0 * t[:, 0], t[:, 0]], -1); hw = np.broadcast_to(np.array(hw, float), len(C)); c = np.broadcast_to(np.array(c, float), len(C)); hb = HB if layer == 'line' else hw; M = C + nx * (c * hb)[:, None]; vs = []
        for a, n_, h in zip(M, nx, hw): vs += [tuple(a - n_ * h + [0, y, 0]), tuple(a + n_ * h + [0, y, 0])]
        S.mesh(layer, f'{layer}{len(S.LAY.get(layer, []))}', vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(C) - 1)], base, False)
    O = curve([(1, 0, -52), (-9, 0, -42), (-22, 0, -36), (-38, 0, -34), (-56, 0, -30), (-80, 0, -22), (-110, 0, -14)], 16); band('bed', O, 4.2 + .8 * np.sin(np.linspace(0, 20, len(O))), .02, .9)
    C = curve([(9, 0, -330), (5, 0, -130), (3.5, 0, -100), (2, 0, -74), (1, 0, -50), (.2, 0, -30), (0, 0, -18), (0, 0, -12), (.1, 0, -8), (0, 0, -4), (.2, 0, -1)], 18); z = C[:, 2]
    HB = np.interp(z, [-330, -74, -40, -20, -16, -12.5, -10, -6, -3.6, -2.2, -1.3, -1], [9., 5., 4.2, 3.2, 1.7, 1.8, 2.7, 3.1, 3.0, 2.5, 1.5, .3]) + .16 * np.sin(z * 1.7) * (z > -11); band('water', C, HB, .05, .3)
    for x, z0, z1, r in ((-2.5, -7.5, .6, .95), (-1.6, -4.5, -1.0, 1.3), (1.6, -4.5, -.2, 1.6), (.1, -3.8, -1.2, 1.3), (-3.0, -8, -.6, .7)): Q = curve([(x, 0, z0), (x + .3, 0, (z0 + z1) / 2), (x + .1, 0, z1)], 14); band('water', Q, r * np.sqrt(np.clip(1.01 - np.linspace(0, 1, len(Q)) ** 5, 0, 1)), .05, .3)   # 探在最前头的几道水舌
    for sx, z0 in ((-1, -5.9), (1, -5.9)): Q = curve([(sx * 1.8, 0, z0), (sx * 4.5, 0, z0 + .15), (sx * 7.5, 0, z0 - .1)], 14); band('water', Q, .55 * np.sqrt(np.clip(1.02 - np.linspace(0, 1, len(Q)) ** 3, 0, 1)), .05, .3)
    n = len(C)
    for k, u in enumerate(np.linspace(-.92, .92, 15)):   # 细水纹：顺着河走，断断续续
        a = int(rng.randint(0, 10))
        while a < n - 6: b = min(n, a + int(rng.randint(14, 46))); q = np.arange(a, b); keep = HB; HB = keep[a:b]; w_ = np.interp(C[q, 2], [-160, -60, -14, 2], [.12, .08, .030, .024]) * np.sin(np.linspace(.15, np.pi - .15, len(q))) ** .5; band('line', C[q], w_, .08, .95, u + .05 * np.sin(C[q, 2] * .55 + k * 1.3) + .03 * np.sin(C[q, 2] * 1.4 + k)); HB = keep; a = b + int(rng.randint(2, 7))
    S.put('gate', 'env/town_gate', 0, 0, ZG, 0, 1.)
    for s_ in (-1, 1):
        S.slab('wall', f'w{s_}', (s_ * 26.6, 1.9, ZG), (23., 1.9, .8), .6)
        for i in range(32): S.slab('wall', f'c{s_}{i}', (s_ * (4.3 + 1.42 * i), 4.1, ZG + .6), (.45, .35, .18), .6)
    H = [('a', -6.3, -8.2, 90), ('c', -6.0, -.4, 90), ('b', -6.4, 7.4, 90), ('b', 6.4, -8.4, -90), ('a', 6.3, -.2, -90)]; H += [('abc'[(i + j) % 3], x + rng.uniform(-.7, .7), z_ + rng.uniform(-.8, .8), 90 * rng.randint(-1, 2) if x > 0 else 90) for i, x in enumerate((-14.2, -22, -30, -38, -46, 14.6, 22.5, 30, 38)) for j, z_ in enumerate((-9, -1, 7))]
    for k, x, z_, ry in H: S.put('town', f'env/town_house_{k}', x, 0, z_, ry, 1.)
    for x, y, z_ in ((-3.35, 1.55, -.4), (-3.3, 1.5, 7.4), (-11.2, 1.5, -1.), (-19, 1.5, 7.), (-27, 1.5, -9.), (-35, 1.5, -1.), (-3.5, 4.9, 6.2), (-3.5, 4.9, 8.6), (-11.2, 4.9, -1.), (-19, 4.9, -9.), (5.5, 1.5, 3.5)): S.mark('lamp', (x, y, z_))
    S.mark('out', (-3.3, 1.7, -8.2)); S.look((10.5, 15.5, 21), (-3.0, .7, -14), 46); S.finish('sunk_1', ['peak', 'ground', 'bed', 'water', 'line', 'wall', 'gate', 'town'], shadow_from={'ground': ['town', 'wall', 'gate']})
@shot
def sunk_2(S):
    """水漫过一排排屋檐，只露出屋脊；水面上漂着灯笼。"""
    S.begin(sun=(46, 0, -50)); rng = np.random.RandomState(6)
    for i, (x, z, ry, d, s) in enumerate(((-5.6, 0, 8, 3.0, 1.), (4.8, -1.5, -14, 3.1, 1.05), (-.6, -8, 0, 3.0, 1.), (-9.5, -10, 20, 3.4, 1.), (9.5, -10, -25, 3.0, 1.), (-4.5, -18, -8, 3.3, 1.05), (4.6, -19, 12, 3.0, 1.), (13.5, -21, 0, 3.4, 1.), (-13.5, -22, 12, 3.1, 1.))): S.put('far' if z < -9 else 'near', f'env/town_house_{"abc"[i % 3]}', x, -((3.3, 5.5, 2.7)[i % 3] + d - 3) * s, z, ry, s)
    S.mesh('water', 'w', [(-70, 0, -90), (70, 0, -90), (70, 0, 14), (-70, 0, 14)], [(0, 1, 2, 3)], .8)
    for x, z in ((-1.2, 3.8), (1.9, 2.0), (.5, .3), (-3.4, 5.6), (3.6, 5.4), (.3, -5.6), (1.0, 6.6), (-2.6, -2.5), (.9, -3.4), (3.4, -7.5), (-5.6, -7), (7.3, -5.2), (-.6, -13), (7.0, -14), (-8, -14.5)): afloat(S, (x, .10, z), .36, rng.uniform(-38, 38), rng.uniform(-25, 25))
    S.look((0, 4.6, 14.5), (0, .3, -2), 32); S.finish('sunk_2', ['far', 'water', 'near', 'lamp', 'rib'], shadow_from={'water': ['near']})
@shot
def sunk_3(S):
    """井边，提灯的瞎子背对我们站着；大水到他脚前就分开，绕成一圈。"""
    S.begin(sun=(48, 0, 55)); rng = np.random.RandomState(2); n, m = 220, 60; vs = []
    for i in range(m):
        t = i / (m - 1); r = 2.05 + (.75 * (t / .22) if t < .22 else .75 + 42 * ((t - .22) / .78) ** 2.2)
        for j in range(n): a = 2 * np.pi * j / n; lip = np.clip((r - 2.05) / .75, 0, 1); q = r + (.10 * np.sin(7 * a + 1) + .06 * np.sin(17 * a)) * (1 - .5 * lip); b_ = (.5 - .5 * np.cos(a)) ** 1.4; H_ = .34 + (1.55 * b_ + .10 * np.sin(5 * a) * b_) * np.exp(-max(0, r - 2.8) / 1.6); vs.append((q * np.sin(a) * 1.25, H_ * lip ** .5 + (.04 * np.sin(r * 2.2 + 3 * a) + .03 * np.sin(q * np.cos(a) * 1.7)) * lip, q * np.cos(a)))
    S.mesh('water', 'w', vs, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)], .85)
    S.mesh('dry', 'd', [(3 * np.sin(a), 0, 3 * np.cos(a)) for a in np.linspace(0, 2 * np.pi, 64, endpoint=False)], [tuple(range(64))], .6); S.put('dry', 'env/act1_well', .75, 0, -.55, 20, .72)
    blind(S, 'man', -.45, 0, .25, 152, 1.12, bend=dict(neck=(6, 0, 0)), reach=dict(hand_r=(-1.05, 1.18, -.05)))
    for x, z, s, d in ((-9, -14, 1., 2.0), (0, -20, 1., 2.2), (9, -15, 1., 1.9), (-17, -25, 1., 2.4), (17, -26, 1., 2.2)): S.put('far', f'env/town_house_{"ac"[int(abs(x)) % 2]}', x, -d - .2, z, x * 3, s)
    S.look((0, 3.1, 10.5), (0, .78, 0), 28); S.finish('sunk_3', ['far', 'dry', 'water', 'man', 'tail', 'lamp'])
@shot
def infant_1(S):
    """九只篮子排开，每只里一个襁褓；戴乌纱的官差正把金块往婴孩嘴里放，阿蘅跪在一旁。"""
    S.begin(sun=(50, 0, 40))
    for i in range(9): r, c = divmod(i, 5); basket(S, 'bk' if r else 'bk0', (-1.9 + c * .98 + (.49 if r else 0), 0, -.9 + r * 1.05), .36, 0, True)
    p = (-1.9 + 1.47 + .36 * .66 + .98, .52, .28); a = official(S, 'man', 'idle', .4, 1.25, 0, -.12, -62, 1., bend=dict(spine=(30, 0, 0), chest=(14, 0, 0), head=(10, 0, 0)), reach=dict(hand_r=tuple(np.add(p, (.06, .16, 0))))); g = S.bone(a, 'hand_r'); S.slab('gold', 'gold', (g[0] - .07, g[1] - .08, g[2] + .06), (.085, .035, .05), .95, 20, .008); S.mark('gold', (g[0] - .07, g[1] - .06, g[2] + .05))
    official(S, 'back', 'idle', 1.1, 2.0, 0, -1.9, -40, 1.); official(S, 'back', 'idle', .2, 2.85, 0, -1.6, -50, 1.)
    b = S.actor('woman', 'npc_aheng', 'idle', .5, -2.30, -.56, .95, 134, 1., bend=dict(spine=(20, 0, 0), chest=(8, 0, 0), neck=(10, 0, 0), head=(8, 0, 0))); S.near(S.a_objs[b.name], b, 'hand_r', .065); S.slab('floor', 'floor', (0, -.6, 0), (9, .6, 4), .8)
    S.look((-.05, 2.7, 7.2), (-.05, .40, 0), 28.5); S.finish('infant_1', ['back', 'bk0', 'bk0_b', 'floor', 'bk', 'bk_b', 'man', 'gold', 'woman'], shadow_from={'floor': ['bk', 'man']})
@shot
def infant_2(S):
    """阿蘅背抵着门，把金块往自己嘴里塞；门缝底下、门缝中间都是官差的火光。"""
    S.begin(sun=(40, 0, 25)); D = 'door'
    for s in (-1, 1):
        S.slab(D, f'leaf{s}', (s * .66, 1.32, -.40), (.64, 1.22, .04), .30); S.slab(D, f'post{s}', (s * 1.46, 1.35, -.36), (.13, 1.5, .11), .22)
        for y in (.35, 1.35, 2.35): S.slab(D, f'rail{s}{y}', (s * .66, y, -.34), (.60, .05, .03), .2)
        S.slab('wall', f'w{s}', (s * 4.6, 1.35, -.45), (3.02, 1.5, .05), .55)
    S.slab(D, 'lintel', (0, 2.72, -.34), (1.75, .13, .14), .2); S.slab(D, 'bar', (0, 1.02, -.26), (.95, .055, .04), .5); S.mesh('floor', 'f', [(-9, 0, -.4), (9, 0, -.4), (9, 0, 5), (-9, 0, 5)], [(0, 1, 2, 3)], .8)
    a = S.actor('woman', 'npc_aheng', 'idle', .5, -.10, 0, -.02, 58, 1.12, bend=dict(neck=(-6, 0, 0), head=(-12, 0, 0))); h = np.array(S.bone(a, 'head')); S.a_objs.clear()
    for o in S.LAY.pop('woman'): S.bpy.data.objects.remove(o)
    f = np.array([np.sin(np.radians(58)), 0, np.cos(np.radians(58))]); m = h + f * .175 + [0, -.005, 0]; a = S.actor('woman', 'npc_aheng', 'idle', .5, -.10, 0, -.02, 58, 1.12, bend=dict(neck=(-6, 0, 0), head=(-12, 0, 0)), reach=dict(hand_r=tuple(m + f * .10 + [0, -.05, 0]), hand_l=(-.42, .92, -.20))); S.near(S.a_objs[a.name], a, 'hand_r', 0); S.near(S.a_objs[a.name], a, 'hand_l', 0); g = m + f * .02 + [0, .005, 0]; S.slab('gold', 'gold', tuple(g), (.062, .026, .034), .95, 58 - 90, .006)
    r = np.array([f[2], 0, -f[0]]); at = lambda q, u, v, w_, rr: (*(q + f * u + r * w_ + np.array([0, v, 0])), rr); W = np.array(S.bone(a, 'hand_r')); E = np.array(S.bone(a, 'foarm_r')); L = [[(*(E * .45 + W * .55), .036), at(g, .085, -.085, 0, .030), at(g, .075, -.050, 0, .034)]]
    for i in range(4): w_ = -.036 + .023 * i; L.append([at(g, .085, -.055, w_ * .8, .017), at(g, .098, .005, w_, .0145), at(g, .066, .042, w_, .013), at(g, .030, .040, w_, .012)])   # 四指扣在金块上头
    L.append([at(g, .075, -.055, .02, .018), at(g, .040, -.044, .01, .014), at(g, .012, -.040, .005, .012)]); S.beads('fist', 'hr', L, .95, .005, 3); W = np.array(S.bone(a, 'hand_l')); E = np.array(S.bone(a, 'foarm_l'))
    d = (W - E) / np.linalg.norm(W - E); S.beads('woman', 'hl', [[(*(E * .4 + W * .6), .034), (*(W + d * .05), .032)]] + [[(*(W + d * .04 + r * o * .6), .018), (*(W + d * .15 + r * o * 1.6 - [0, .01, 0]), .011)] for o in (-.03, -.01, .012, .032)], .95, .005, 3)
    for i, (x, z) in enumerate(((.62, .75), (.92, .95), (.50, 1.12))): S.slab('gold', f'g{i}', (x, .035, z), (.09, .035, .055), .95, 25 * i, .01)
    for x in np.linspace(-1.2, 1.2, 9): S.mark('seam', (x, .05, -.38))
    for y in np.linspace(.3, 2.4, 9): S.mark('slit', (0, y, -.36))
    S.look((0, 1.5, 6.6), (.05, .62, 0), 27); S.finish('infant_2', ['wall', 'floor', 'door', 'woman', 'gold', 'fist'], shadow_from={'floor': ['woman']})
@shot
def infant_3(S):
    """阿蘅双手把一只空篮子递给提灯的瞎子；另外九只在她身后排着。"""
    S.begin(sun=(50, 0, 40)); at = basket(S, 'give', (.02, .86, .10), .25, 20); b = S.actor('woman', 'npc_aheng', 'idle', .5, -.74, 0, 0, 82, 1., bend=dict(neck=(6, 0, 0)), reach=dict(hand_r=(-.24, .98, .20), hand_l=(-.24, .98, -.06))); S.near(S.a_objs[b.name], b, 'hand_r', .065)
    blind(S, 'man', .98, 0, .05, -108, 1.04, bend=dict(neck=(10, 0, 0), spine=(8, 0, 0)), reach=dict(hand_l=(.36, 1.02, .02), hand_r=(1.10, .98, -.58)))
    for i in range(9): basket(S, 'nine', (-1.62 - .60 * (i % 3) - .16 * (i // 3), 0, -1.35 + .78 * (i // 3)), .25, 15 * i)
    S.look((0, 1.7, 6.4), (-.55, .72, 0), 27); S.finish('infant_3', ['nine', 'woman', 'give', 'man', 'tail', 'lamp'])
@shot
def infant_4(S):
    """雪夜的山门外，瞎子弯着腰，把一簇火放到篮中婴孩的胸口；脸背着我们。"""
    S.begin(sun=(48, 0, 50)); S.put('gate', 'env/act1_gate', .9, -1.55, -16, 0, .60); S.put('gate', 'env/vale_pine', -9.5, -.2, -10, 0, 1.2); P = np.array([[x, 0., -1.] for x in np.linspace(-14, 14, 60)]); slope(S, 'snow', np.repeat(P, 3, 0), -16, 16, -11, 5, half=9, fall=.1, amp=.2)
    at = basket(S, 'bk', (.72, -.30, .45), .42, 12, True); f = at(-.10, 1.32, .15); S.mark('fire', f); blind(S, 'man', -.42, -.33, .10, 68, 1.12, lamp=False, bend=dict(spine=(40, 0, 0), chest=(22, 0, 0), neck=(8, 0, 0)), reach=dict(hand_r=tuple(np.add(f, (-.16, .16, .05))), hand_l=tuple(np.add(f, (-.20, .10, -.10)))))
    S.look((0, 1.9, 8.2), (.1, .92, 0), 29); S.finish('infant_4', ['gate', 'snow', 'bk', 'bk_b', 'man', 'tail'], shadow_from={'snow': ['man', 'bk']})
# ---------- 幕间：无目走了 / 谜案二：船牌 ----------
def rope(S, layer, pts, r=.03, base=.55, fray=False, tw=.55):
    """两股拧成的缆绳；fray=断头散开"""
    C = curve(pts, 26); L = [[], []]; s_ = 0.
    for i, p in enumerate(C):
        s_ += np.linalg.norm(p - C[i - 1]) if i else 0; t = C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]; t = t / np.linalg.norm(t); a = np.cross(t, [0, 0, 1.]); a = a / (np.linalg.norm(a) + 1e-6); b = np.cross(t, a)
        for k in (0, 1): f = s_ / r * tw + np.pi * k; q = p + (a * np.cos(f) + b * np.sin(f)) * r * .55; L[k].append((*q, r * .72))
    if fray:
        R = np.random.RandomState(3); e = C[-1]; d = C[-1] - C[-4]; d = d / np.linalg.norm(d)
        for _ in range(26): v = d * R.uniform(.7, 1.2) + R.normal(0, .26, 3); o = R.normal(0, .35, 3) * r; L.append([(*(e - d * r + o), r * .22), (*(e + o + v * r * 2.2), r * .19), (*(e + o + v * r * 3.6 + [0, -r * .5, 0]), r * .14)])
    S.beads(layer, f'rope{len(S.LAY.get(layer, []))}', L, base, r * .28, 1); return C
def wife(S, layer, x, y, z, ry, s=1., **k):
    """魏渡的妻子：同一副身形，包头巾、垂一条长辫，不像阿蘅"""
    a = S.actor(layer, 'npc_aheng', 'idle', .5, x, y, z, ry, s, **k); h = np.array(S.bone(a, 'head')); q = np.radians(ry); f, r = np.array([np.sin(q), 0, np.cos(q)]), np.array([np.cos(q), 0, -np.sin(q)]); b_ = a.pose.bones['head']; Q = (a.matrix_world @ b_.matrix).to_3x3().normalized() @ (a.matrix_world @ b_.bone.matrix_local).to_3x3().normalized().inverted()   # 头低下去，头巾跟着低
    def tilt(v): b = Q @ S.V(*v); return np.array([b[0], b[2], -b[1]])
    at = lambda u, v, w_, rr: (*(h + s * tilt(r * u + f * w_ + np.array([0, v, 0]))), rr * s); kn = tilt(-f * .13); dn = lambda u, v, w_, rr: (*(h + s * (kn + r * u + f * w_ + np.array([0, v, 0]))), rr * s)
    S.beads('scarf', f'sc{len(S.LAY.get("scarf", []))}', [[at(0, .13, .01, .108), at(0, .15, -.05, .115), at(0, .10, -.08, .10)], [at(0, .19, -.10, .06), at(0, .24, -.12, .055)], [at(.0, .06, -.15, .035), at(.05, .0, -.20, .030), at(.08, -.07, -.20, .012)], [at(.0, .06, -.15, .035), at(-.05, .01, -.20, .030), at(-.07, -.05, -.21, .012)]], .25, .010, 3)
    S.beads('scarf', f'br{len(S.LAY["scarf"])}', [[dn(.012 * (-1) ** i, .02 - .055 * i, -.012 * np.sin(i), .032 - .0012 * i), dn(-.012 * (-1) ** i, -.02 - .055 * i, -.005, .032 - .0012 * i)] for i in range(9)], .08, .006, 1); return a
def palms(S, layer, a):
    """把圆球手换成张开的手指：刚松开东西的样子"""
    L = []
    for k in 'lr':
        S.near(S.a_objs[a.name], a, f'hand_{k}', 0); W, E = np.array(S.bone(a, f'hand_{k}')), np.array(S.bone(a, f'foarm_{k}')); d = (W - E) / np.linalg.norm(W - E); u = np.cross(d, [0, 1., 0]); u /= np.linalg.norm(u); v = np.cross(u, d); L.append([(*(E * .35 + W * .65), .030), (*(W + d * .055), .033)])
        for i, o in enumerate((-.033, -.011, .011, .033)): L.append([(*(W + d * .05 + v * o * .7), .014), (*(W + d * .125 + v * o * 1.5 + u * .008), .012), (*(W + d * (.175 - .02 * (i in (0, 3))) + v * o * 2.1 - u * .012), .009)])
        L.append([(*(W + d * .03 + v * .02), .015), (*(W + d * .09 + v * .085), .011)])
    S.beads(layer, f'pm{len(S.LAY[layer])}', L, .95, .005, 2)
def stool(S, layer, x, z, h=.46, r=.22):
    S.lathe(layer, 'seat' + str(len(S.LAY.get(layer, []))), [(0, h), (r, h), (r * 1.04, h - .02), (r, h - .055), (0, h - .055)], (x, 0, z), 40, .6)
    S.beads(layer, 'legs' + str(len(S.LAY[layer])), [[(x + sx * r * .6, h - .05, z + sz * r * .6, .020), (x + sx * r * .95, .0, z + sz * r * .95, .022)] for sx in (-1, 1) for sz in (-1, 1)] + [[(x - r * .8, h * .4, z + sz * r * .8, .014), (x + r * .8, h * .4, z + sz * r * .8, .014)] for sz in (-1, 1)], .35, .008, 1)
def teahouse(S):
    """老槐树下：矮桌、一盏茶。两幅同一个机位，只差凳子上有没有人"""
    S.put('tree', 'env/town_prayer_tree', -3.4, -.1, -3.6, 25, .80); S.put('gate', 'env/town_gate', 3.6, 0, -15, -10, .85); S.put('gate', 'env/town_house_c', 9.6, 0, -13, -20, .8); S.put('gate', 'env/town_house_a', -10.5, 0, -14, 25, .8)
    S.mesh('floor', 'f', [(-30, 0, -40), (30, 0, -40), (30, 0, 8), (-30, 0, 8)], [(0, 1, 2, 3)], .8)
    S.slab('table', 'top', (.72, .52, .35), (.36, .025, .28), .45); S.beads('table', 'tl', [[(.72 + sx * .3, .5, .35 + sz * .22, .022), (.72 + sx * .32, 0, .35 + sz * .24, .024)] for sx in (-1, 1) for sz in (-1, 1)], .3, .009, 1)
    S.lathe('table', 'saucer', [(0, .552), (.09, .552), (.13, .575), (.125, .58), (0, .565)], (.72, 0, .42), 40, .9); S.lathe('table', 'cup', [(0, .57), (.04, .57), (.045, .585), (.075, .62), (.088, .675), (.080, .675), (.066, .625), (0, .60)], (.72, 0, .42), 40, .95); S.mark('cup', (.72, .67, .42)); stool(S, 'stool', -.12, .30)
@shot
def leave_1(S):
    """空凳子、一盏还冒热气的茶；远处镇口，一个没提灯的背影往北走。"""
    S.begin(sun=(50, 0, 50)); teahouse(S); blind(S, 'man', 3.15, 0, -10.6, 172, 1.05, lamp=False); S.look((.2, 1.35, 5.6), (.35, .78, 0), 29); S.finish('leave_1', ['gate', 'tree', 'floor', 'stool', 'table', 'man', 'tail'], shadow_from={'floor': ['stool', 'table', 'man', 'tree']})
def seated(S, R_=158, x=-.12, z=.30):
    """坐在凳上的「你」：主角的身形和衣裳，去掉冠、剑、飘带这些一派才有的东西"""
    a = S.actor('man', 'hero_sword', 'idle', .6, x, 0, z, R_, 1., parts=[p for p in S.HERO if p != 'crown_t2']); O = S.a_objs[a.name]; S.only(O, drop=['sf_*', 'rb_*', 'cp*', 'pf*', 'ps*', 'pbl_2', 'pbl_3', 'pbr_2', 'pbr_3', 'pbc_2', 'pbc_3'])
    q = np.radians(R_); f, r = np.array([np.sin(q), 0, np.cos(q)]), np.array([np.cos(q), 0, -np.sin(q)]); up = np.array([0, 1., 0]); B = lambda n: np.array(S.bone(a, n)); E_ = [o for o in S.bpy.data.objects if o.name.startswith('A') and o.type == 'EMPTY'][-1]; y0 = B('hips')[1]; E_.location = S.V(x - f[0] * .02, .55 - y0, z - f[2] * .02); S.bpy.context.view_layer.update()
    for n in ('spine', 'chest', 'neck', 'head'): S.aim(a, n, up + f * (.02 if n != 'head' else .10))
    for k, d in (('l', .13), ('r', -.13)):
        h_, kn, ft, to = (B(f'{n}_{k}') for n in ('thigh', 'shin', 'foot', 'toe')); tl, sl = np.linalg.norm(kn - h_), np.linalg.norm(ft - kn); dy = np.clip((sl + .085 - h_[1]) / tl, -.6, .25); S.aim(a, f'thigh_{k}', (f + r * d) / np.linalg.norm(f + r * d) * np.sqrt(1 - dy * dy) + up * dy); S.aim(a, f'shin_{k}', -up); S.aim(a, f'foot_{k}', f - up * .45); print('[腿]', k, B(f'shin_{k}').round(2), B(f'foot_{k}').round(2), B(f'toe_{k}').round(2))
    for k in 'lr': S.grab(a, f'hand_{k}', B(f'shin_{k}') + up * .085 - f * .05)
    return a, B, f, r
@shot
def leave_2(S):
    """同一张凳子上端端正正坐着一个人，只见背影，身形和你一样；坐得太端正了，像在学人坐。"""
    S.begin(sun=(50, 0, 50)); teahouse(S); seated(S)
    S.look((.2, 1.35, 5.6), (.35, .78, 0), 29); S.finish('leave_2', ['gate', 'tree', 'floor', 'stool', 'table', 'man'], shadow_from={'floor': ['stool', 'table', 'man', 'tree']})
@shot
def tag_1(S):
    """大水的码头：她站在板沿上，身子还往前倾，双手刚离开船尾；船和码头之间已经隔开一道水。缆绳断成两截。船上只见挤挤挨挨的头和肩。"""
    S.begin(sun=(48, 0, 45)); S.mesh('water', 'w', [(-60, 0, -80), (60, 0, -80), (60, 0, 12), (-60, 0, 12)], [(0, 1, 2, 3)], .8); rng = np.random.RandomState(2); X0 = -.72
    for i in range(30): S.slab('dock', f'p{i}', (X0 - .15 - .30 * i, .33 + rng.uniform(-.008, .008), .15), (.138, .035, 1.25 + rng.uniform(-.06, .06)), .45 + .2 * rng.rand(), 0, .01)
    for z in (-.85, 1.1): S.slab('dock', f'b{z}', (X0 - 4.5, .22, z), (4.4, .07, .07), .3)
    for x, z in ((X0 - .35, -1.15), (X0 - 1.02, 1.54), (X0 - 2.6, -1.15), (X0 - 5.2, 1.54), (X0 - 5.2, -1.15)): S.lathe('dock', f'q{x}{z}', [(.105, -.6), (.10, .5), (.105, 1.02), (.085, 1.06), (0, 1.06)], (x, 0, z), 28, .35, .02)
    wx = X0 - .30; S.put('boat', 'env/town_boat', 2.75, -.12, .2, 90, 1.05); a = wife(S, 'woman', wx, .36, .25, 118, 1., bend=dict(spine=(40, 0, 0), chest=(20, 0, 0), neck=(8, 0, 0), head=(12, 0, 0)), reach=dict(hand_r=(-.02, 1.00, .34), hand_l=(.0, 1.02, -.12))); palms(S, 'woman', a)
    F_ = lambda x, y, z=.46, r=.04: (x + wx, y, z, r); S.beads('foot', 'calf', [[F_(-.10, .74, r=.075), F_(-.26, .62, r=.064), F_(-.40, .50, r=.044), F_(-.42, .46, r=.045)], [F_(-.42, .46, r=.044), F_(-.36, .43, r=.040), F_(-.27, .405, r=.036)]] + [[F_(-.27, .405, .425 + .018 * i, .015), F_(-.225, .385, .42 + .020 * i, .012)] for i in range(5)], .95, .006, 3)   # 蹬在后头的那只脚光着，脚尖着地
    P_ = [(x, z) for x in (.44, .66, .88, 1.10, 1.32) for z in (-.02, .40)] + [(x, z) for x in (3.72, 3.94, 4.16, 4.38, 4.62) for z in (-.02, .40)]
    for i, (x, z) in enumerate(P_): S.actor('crowd', ('npc_villager', 'npc_villager_old', 'npc_villager')[i % 3], 'idle', .3 * i, x + rng.uniform(-.05, .05), -.15 + rng.uniform(-.09, .06) + (.10 if z < .1 else 0), z, 90 + rng.uniform(-30, 80), .84 if i % 5 else .72)
    S.only(S.LAY['crowd'], drop=['shin_*', 'foot_*', 'toe_*', 'thigh_*', 'sk*'])
    S.actor('man', 'npc_weidu', 'idle', .5, 5.30, .22, .2, 108, 1.05); px, pz = X0 - 1.02, 1.54
    rope(S, 'rope', [(px + .13 * np.cos(t), .78 + .012 * t, pz + .13 * np.sin(t)) for t in np.linspace(0, 12, 26)], .032, .6); rope(S, 'rope', [(px + .12, .84, pz + .06), (px + .27, .62, pz + .12), (px + .36, .36, pz + .16), (px + .42, .10, pz + .16)], .034, .6, True, .9)
    rope(S, 'rope', [(.02, .86, .42), (.02, .62, .62), (-.04, .36, .68), (-.10, .12, .70)], .034, .6, True, .9); S.mark('drop', (2, 0, 0)); S.look((1.35, 2.3, 9.4), (1.35, .72, 0), 31); S.finish('tag_1', ['water', 'boat', 'crowd', 'man', 'dock', 'rope', 'foot', 'woman', 'scarf'])
@shot
def tag_2(S):
    """水没到她膝头，她在木桩上刻最后一道浅痕；船已经远成一点灯。"""
    S.begin(sun=(48, 0, 45)); S.mesh('water', 'w', [(-90, 0, -140), (90, 0, -140), (90, 0, 12), (-90, 0, 12)], [(0, 1, 2, 3)], .8)
    S.lathe('post', 'post', [(.235, -.6), (.232, .4), (.234, 1.2), (.228, 1.86), (.205, 1.90), (0, 1.90)], (.615, 0, 0), 48, .3, .006); rope(S, 'post', [(.615 + .255 * np.cos(t), 1.62 + .011 * t, .255 * np.sin(t)) for t in np.linspace(0, 18, 40)], .028, .75); S.put('post', 'env/town_dock', 4.6, -.75, -1.6, 80, 1.)
    n = 0
    for r_ in range(4):
        for g in range(2):
            for k in range(5):
                a = np.radians(-44 + 46 * g + 7.2 * k); y = 1.50 - .20 * r_; R_ = .236; f = lambda q, yy: (.615 + R_ * np.sin(q), yy, R_ * np.cos(q), .0085)
                S.beads('cut', f'c{r_}{g}{k}', [[f(a, y + .004 * (k % 2)), f(a + .02 * ((k * 7 + g) % 3 - 1), y - .11 - .008 * (k % 3))]], .95, .004, 1); n += 1
    m = (.615 + .245 * np.sin(np.radians(-40)), .66, .245 * np.cos(np.radians(-40))); S.beads('cut', 'last', [[(*m, .009), (m[0] + .005, m[1] - .11, m[2], .009)]], .95, .004, 1); S.mark('last', m); g = np.array([m[0] - .13, m[1] + .02, m[2] + .10])
    a = wife(S, 'woman', -.16, -.86, .62, 128, 1.12, bend=dict(spine=(8, 0, 0), neck=(8, 0, 0), head=(10, 0, 0)), reach=dict(hand_r=tuple(g))); S.near(S.a_objs[a.name], a, 'hand_l', 0); S.beads('knife', 'k', [[(g[0] - .05, g[1] + .01, g[2] + .03, .016), (g[0] + .02, g[1], g[2] - .02, .015)], [(g[0] + .02, g[1], g[2] - .02, .012), (*np.add(m, (-.004, 0, .012)), .003)]], .6, .004, 1)
    S.put('boat', 'env/town_boat', -13, -.2, -46, 120, 1.); S.mark('lamp', (-13.6, 2.2, -45)); S.look((-.1, 1.28, 5.4), (-.05, .78, 0), 28.5); S.finish('tag_2', ['water', 'boat', 'post', 'cut', 'woman', 'scarf', 'knife'])
@shot
def clue_tag_a(S):
    """旧船桨，桨柄上四十道刀痕。"""
    S.begin(sun=(50, 0, 40)); q = np.radians(33); at = lambda u, v=0., d=0.: (u * np.cos(q) - v * np.sin(q), u * np.sin(q) + v * np.cos(q), d)
    S.beads('oar', 'shaft', [[(*at(-.55), .088), (*at(1.60), .080)], [(*at(1.60), .080), (*at(1.68), .105), (*at(1.80), .098)]], .5, .010, 2); U_ = np.linspace(0, 1, 30); wd = lambda t: .06 + .19 * np.clip(t / .25, 0, 1) ** .8 * (1 - .12 * np.clip((t - .85) / .15, 0, 1) ** 2); vs, fs = [], []
    for t in U_:
        for v in np.linspace(-1, 1, 11): vs.append(at(-.45 - 1.25 * t, v * wd(t), .045 * (1 - v * v) * (1 - .5 * t) + .004))
    S.mesh('oar', 'blade', vs, [(i * 11 + j, i * 11 + j + 1, (i + 1) * 11 + j + 1, (i + 1) * 11 + j) for i in range(29) for j in range(10)], .55, mods=[('SOLIDIFY', dict(thickness=.03))])
    for i in range(40): u = 1.50 - i * .040 - .045 * (i // 5); S.beads('cut' if i < 39 else 'last', f'c{i}', [[(*at(u + .012, r_ * np.sin(a), r_ * np.cos(a)), .011) for a in np.linspace(-.25, 1.25, 9) for r_ in (.0855,)]], .02, .005, 1)
    S.look((0, .2, 6), (.03, .02, 0), 23); S.finish('clue_tag_a', ['oar', 'cut', 'last'])
@shot
def clue_tag_b(S):
    """泡皱的乘船册，摊着末一页：一列列人名，末行没有名字，只批“不收钱”。"""
    S.begin(sun=(44, 0, 50)); n, m = 60, 60; rng = np.random.RandomState(5); ph = rng.uniform(0, 6.28, 8); vs = []
    H_ = lambda u, v: .05 + .020 * np.sin(u * 13 + 4 * np.sin(v * 3 + ph[0]) + ph[1]) + .014 * np.sin(v * 17 + 3 * np.sin(u * 4) + ph[2]) + .10 * np.clip(-u - .72, 0, 1) ** 1.2 * np.clip(v + .2, 0, 1.2) * 4 + .008 * np.sin(u * 31 + v * 9)
    for u in np.linspace(-1, 1, n):
        for v in np.linspace(-1, 1, m): vs.append((u * .98 + .016 * np.sin(v * 9 + 1), H_(u, v), v * .74 + .014 * np.sin(u * 11)))
    S.mesh('page', 'p', vs, [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)], .9)
    for q in range(4): S.slab('page', f's{q}', (.012 * (q % 2), .012 - .022 * q, 0), (1.0 + .008 * q, .006, .755), .75, .6 * q, .003)
    S.beads('sew', 'sew', [[(.93, .06, z, .012), (1.015, .03, z, .012), (1.02, -.07, z, .012)] for z in np.linspace(-.6, .6, 5)] + [[(.93, .068, z, .012) for z in np.linspace(-.7, .7, 14)]], .05, .006, 1)
    for u, v in ((-.92, -.90), (.84, -.90), (.84, .90), (-.92, .90)): S.mark('p', (u * .98, H_(u, v) * .5 + .03, v * .74))
    S.look((-.2, 3.3, 2.6), (0, .0, .02), 23.5); S.finish('clue_tag_b', ['page', 'sew'])
@shot
def clue_tag_c(S):
    """一只女人的旧布鞋，挂在断了的缆绳上。"""
    S.begin(sun=(48, 0, 35)); rope(S, 'rope', [(-1.75, .92, 0), (-1.0, .66, 0), (-.25, .50, 0), (.45, .60, 0), (.82, .77, 0), (1.00, .70, 0)], .080, .22, True, 1.05)
    q = np.radians(-24); O = np.array([-.10, -.32, .10]); at = lambda x, y, z: tuple(O + np.array([x * np.cos(q) - y * np.sin(q), x * np.sin(q) + y * np.cos(q), z])); n, m = 46, 30; vs, fs = [], []; T_ = np.linspace(0, 1, n)
    wd = lambda t: (.17 + .10 * np.sin(np.pi * np.clip((t - .30) / .62, 0, 1)) - .03 * np.sin(np.pi * np.clip(t / .5, 0, 1))) * (1 - np.clip((t - .80) / .20, 0, 1) ** 2.2) ** .5 * np.clip(t / .06 + .25, 0, 1) ** .5; ht = lambda t: .30 - .05 * np.sin(np.pi * np.clip(t / .5, 0, 1)) if t < .45 else .27 * (1 - ((t - .45) / .55) ** 1.7) + .04; up = lambda t: .16 * np.clip((t - .72) / .28, 0, 1) ** 2
    for t in T_:
        for j in range(m): a = np.pi * j / (m - 1); w_, h_ = wd(t), ht(t); vs.append(at(-.78 + 1.56 * t, up(t) + h_ * np.sin(a) ** (.55 if t > .45 else .30), -w_ * np.cos(a)))
    for i in range(n - 1):
        for j in range(m - 1):
            if T_[i] < .52 and .30 < j / (m - 1) < .70 and T_[i] > .035: continue   # 鞋口
            fs.append((i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j))
    S.mesh('shoe', 'upper', vs, fs, .45, mods=[('SOLIDIFY', dict(thickness=.022))]); vs = []; [vs.extend([at(-.80 + 1.60 * t, up(t) + dy, sg * (wd(t) + .028)) for dy, sg in ((-.055, -1), (-.055, 1), (.012, 1), (.012, -1))]) for t in T_]
    S.mesh('shoe', 'sole', vs, [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(n - 1) for j in range(4)] + [(0, 1, 2, 3)], .95, False); S.beads('flower', 'fl', [[(*at(.42 + .075 * np.cos(a), .205 + .055 * np.sin(a), .195 + .012 * np.sin(a) * -1), .030), (*at(.42 + .078 * np.cos(a), .205 + .058 * np.sin(a), .195), .030)] for a in np.linspace(0, 6.28, 5, endpoint=False) + .3] + [[(*at(.42, .205, .215), .020), (*at(.421, .205, .215), .020)]], .9, .008, 1)
    S.beads('rope', 'loop', [[(*at(-.74, .24, .05), .026), (*at(-.70, .62, .06), .024), (*at(-.58, .92, .02), .024), (*at(-.52, .95, -.10), .024)], [(*at(-.74, .24, -.05), .026), (*at(-.74, .60, -.10), .024), (*at(-.60, .90, -.12), .024)]], .5, .010, 1)
    S.look((.5, .6, 6), (-.20, .14, 0), 22.5); S.finish('clue_tag_c', ['shoe', 'flower', 'rope'])
# ---------- 幕三结局 ----------
def along(P, n):
    """整条曲线上取 n 点"""
    Q = np.array(curve(P, 40), float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; return np.stack([np.interp(np.linspace(0, d[-1], n), d, Q[:, i]) for i in range(3)], -1)
def twist(S, a, n, deg):
    """骨头绕竖直轴转过去(骨根不动)：扭身、回头"""
    b = a.pose.bones[n]; M = a.matrix_world @ b.matrix; T_ = S.Matrix.Translation(M.translation); b.matrix = a.matrix_world.inverted() @ T_ @ S.Matrix.Rotation(np.radians(deg), 4, 'Z') @ T_.inverted() @ M; S.bpy.context.view_layer.update()
def low_hair(S, a, B, f, r, yaw, layer='hair'):
    """「你」的头发：不用哪一派的发式。从额前鬓边往后拢，脑后低低一束，贴着背垂到腰。脸另成一层"""
    for o in list(S.LAY['man']):
        t = o.name.split('.')[0]
        if t in ('head', 'hair'): S.LAY['man'].remove(o)
        if t == 'head': S.LAY.setdefault('face', []).append(o); sk = o
        if t == 'hair': o.hide_render = True
    e = sk.evaluated_get(S.bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); V = np.array([e.matrix_world @ v.co for v in me.vertices]); e.to_mesh_clear(); V = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)
    g = np.radians(yaw); g = np.array([np.sin(g), 0, np.cos(g)]); s_ = np.array([g[2], 0, -g[0]]); up = np.array([0, 1., 0]); top = V[:, 1].max(); U = V[V[:, 1] > top - .13]; b0, b1 = np.percentile(U @ g, [1, 99]); w0, w1 = np.percentile(U @ s_, [1, 99]); rb, rs, ru = (b1 - b0) / 2, (w1 - w0) / 2, (b1 - b0) / 2 * .98; C = g * (b0 + b1) / 2 + s_ * (w0 + w1) / 2 + up * (top - ru); print('[头]', V.shape, 'top', round(top, 3), 'rb rs', round(rb, 3), round(rs, 3), 'C', C.round(3), 'head', B('head').round(3), 'min', V[:, 1].min().round(3))
    on = lambda d, k=1.06: C + (g * d[0] * rb + s_ * d[1] * rs + up * d[2] * ru) * k; un = lambda d: d / np.linalg.norm(d); kd = un(np.array([-1., 0, -.42])); L = []
    for m_, t in enumerate(np.linspace(-1, 1, 41)):   # 发际：额上高、鬓边低、耳后更低
        p = t * 3.0; el = np.interp(abs(p), [0, .7, 1.25, 1.6, 2.45, 3.0], [.80, .66, .12, -.30, -.50, -.70]); d0 = np.array([np.cos(p) * np.cos(el), np.sin(p) * np.cos(el), np.sin(el)]); mid = un(d0 + kd + np.array([0, 0, .55 * max(0, np.cos(p))]))
        L.append([(*on(un((1 - q) ** 2 * d0 + 2 * q * (1 - q) * mid * 1.3 + q * q * kd), 1.02 + .07 * np.sin(np.pi * min(1, q * 1.3)) ** .5), (.011 + .011 * min(1, q * 4)) * (1 - .28 * (m_ % 2))) for q in np.linspace(0, 1, 22)])
    L += [[(*on(un(np.array([np.cos(p), np.sin(p), e])), 1.0), .024) for p in np.linspace(2.1, 4.18, 16)] for e in (.45, .22, 0, -.22, -.42)]   # 后脑补满
    [S.mark(n, on(un(np.array([np.cos(q), np.sin(q), e + b * (q - .55)])), 1.)) for n, e, b in (('eye', -.60, .16), ('brow', -.20, .10)) for q in np.linspace(.42, 1.12, 7)]; K = on(kd, 1.16)
    S.beads(layer, 'cap', L, .06, .0035, 1); L = []
    for d in (-1, 1):   # 耳前两绺散发
        for u, l_ in ((.10, .15), (-.04, .11)): p0 = on(un(np.array([u, d * .95, .05])), 1.05); L.append([(*(p0 + up * -l_ * q + g * .014 * np.sin(q * 3.4) - g * .012 * q), .0085 * (1 - .8 * q)) for q in np.linspace(0, 1, 14)])
    S.beads(layer, 'wisp', L, .06, .0025, 1); C_, W_ = B('chest'), B('hips'); L = []
    for i in range(11):
        o = (i - 5) / 5; q = r * o; P = along([tuple(on(kd, 1.02)), tuple(K + q * .016), tuple(K - g * .02 - up * .07 + q * .026), tuple(C_ + up * .10 - f * .155 + q * .045), tuple(C_ - up * .07 - f * .170 + q * .058 + r * .010 * np.sin(i * 2.)), tuple(W_ + up * (.07 + .05 * (i * 7 % 4)) - f * .180 + q * .046 + r * .03 * np.sin(i * 1.7))], 50); L.append([(*c, .020 if t < .5 else .020 * (1 - ((t - .5) / .5) ** 1.5 * .88)) for t, c in zip(np.linspace(0, 1, 50), P)])
    S.beads(layer, 'tail', L, .05, .004, 1); S.beads('tie', 'tie', [[(*(K - up * .012 - g * .004 + (r * np.cos(t) + un(np.cross(r, up)) * np.sin(t)) * .034 + up * dy), .006) for t in np.linspace(0, 6.28, 20)] for dy in (-.006, .006)], .9, .003, 1)
def coat(S, a, B, f, r):
    """「你」的上衣：素色一整块料，交领、肩线、宽袖口。哪一派的衣裳都不是"""
    for o in list(S.LAY['man']):
        if o.name.split('.')[0] in ('shoulder_t2', 'bracer_t2'): S.LAY['man'].remove(o); o.hide_render = True
    S.only(S.LAY['man'], drop=['spine', 'chest', 'neck', 'back', 'clav*', 'uparm*', 'foarm*', 'wrist*', 'slv*', 'sash*'])
    up = np.array([0, 1., 0]); un = lambda d: d / np.linalg.norm(d); fl = lambda d: un(np.array([d[0], 0, d[2]])); sl, sr = B('uparm_l'), B('uparm_r'); s1 = fl(sl - sr); hw = np.linalg.norm(sl - sr) / 2; s0 = r if r @ s1 > 0 else -r; n = 72; T_ = np.linspace(0, 2 * np.pi, n, endpoint=False); H, C_, N = B('hips'), B('chest'), B('neck'); S0 = (sl + sr) / 2; print('[肩]', round(hw, 3), 'hips', H.round(3), 'spine', B('spine').round(3), 'chest', C_.round(3), 'neck', N.round(3), 'uparm', sl.round(3), 'foarm', B('foarm_l').round(3), 'hand', B('hand_l').round(3))
    cen = along([tuple(H + up * .02), tuple(B('spine') + up * .02), tuple(C_), tuple(N - up * .01), tuple(N + up * .035)], 60); yy = cen[:, 1]; sh = S0[1]; ring = {}
    def at(y, k, w_, d, grow=0.):
        c = np.array([np.interp(y, yy, cen[:, i]) for i in range(3)]); u = np.clip((y - yy[0]) / (sh - yy[0]), 0, 1); s_ = fl(s0 * (1 - u) + s1 * u); g = np.cross(s_, up); g = g if g @ f > 0 else -g; c = c + g * .006; return c + s_ * (w_ + grow) * np.sin(k) + g * (d + grow) * np.cos(k)
    y0 = yy[0]; W = hw + .030; PR = [(y0, .132, .108), (y0 + (sh - y0) * .22, .126, .104), (y0 + (sh - y0) * .50, .140, .116), (y0 + (sh - y0) * .76, .156, .122), (sh - .015, W * .98, .112), (sh + .030, W * .80, .094), (N[1] - .012, .078, .074), (N[1] + .030, .056, .060)]
    yq = np.linspace(PR[0][0], PR[-1][0], 34); P_ = np.array(PR); wq, dq = np.interp(yq, P_[:, 0], P_[:, 1]), np.interp(yq, P_[:, 0], P_[:, 2]); vs = [tuple(at(y, k, w_ * (1 + .02 * np.sin(5 * k + 20 * y)), d * (1 + .03 * np.sin(4 * k - 14 * y)))) for y, w_, d in zip(yq, wq, dq) for k in T_]; S.mesh('coat', 'coat', vs, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(33) for j in range(n)], .30)
    size = lambda y: (np.interp(y, yq, wq), np.interp(y, yq, dq))
    for k_, S_ in (('l', sl), ('r', sr)):   # 袖子：肩上合身，往下渐宽，袖口垂一截
        E_, W_ = B(f'foarm_{k_}'), B(f'hand_{k_}'); O = un(S_ - S0); P = along([tuple(S_ - O * .035 + up * .004), tuple(S_ + (E_ - S_) * .25 + O * .006), tuple(E_ + (E_ - (S_ + W_) / 2) * .10), tuple(W_ + (E_ - W_) * .16)], 30); vs = []; last = []
        for i, c in enumerate(P):
            u = i / 29; t = un(P[min(i + 1, 29)] - P[max(i - 1, 0)]); a_ = up - t * (up @ t); a_ = un(a_) if np.linalg.norm(a_) > .15 else un(-f + t * (f @ t)); b_ = np.cross(t, a_); R_ = np.interp(u, [0, .15, .5, .8, 1], [.062, .060, .056, .060, .070]); dr = .075 * max(0, (u - .5) / .5) ** 1.4; row = [c + b_ * R_ * np.cos(k) * (1 + .05 * np.sin(3 * k + 14 * u)) + a_ * (R_ * np.sin(k) if np.sin(k) > 0 else (R_ + dr) * np.sin(k)) * (1 + .04 * np.sin(2 * k + 19 * u)) for k in np.linspace(0, 2 * np.pi, 32, endpoint=False)]; vs += [tuple(q) for q in row]; last = row
        S.mesh('coat', f'sl{k_}', vs, [(i * 32 + j, i * 32 + (j + 1) % 32, (i + 1) * 32 + (j + 1) % 32, (i + 1) * 32 + j) for i in range(29) for j in range(32)], .30, mods=[('SOLIDIFY', dict(thickness=.008))]); S.beads('edge', f'cuff{k_}', [[(*q, .010) for q in last + last[:1]]], .9, .004, 1)
        S.beads('seam', f'seam{k_}', [[(*vs[4 * 32 + j], .0035) for j in list(range(32)) + [0]]], .05, .002, 0)   # 肩袖相接的一道缝
    L = []   # 交领：颈后一圈，前头斜着交到腰侧
    for d in (-1, 1):
        L.append([(*at(y, d * k, *size(y), .008), .015) for k, y in zip(np.linspace(np.pi, .5, 26), np.linspace(N[1] + .022, N[1] - .012, 26))] + [(*at(y, d * k, *size(y), .006), .014) for k, y in zip(np.linspace(.5, -.75, 22), np.linspace(N[1] - .012, y0 + (sh - y0) * .34, 22))])
    S.beads('edge', 'collar', L, .9, .005, 1); S.beads('edge', 'belt', [[(*at(y0 + .012 + dy, k, .132, .108, .006), .013) for k in np.linspace(0, 2 * np.pi, 60)] for dy in (0, .018, .036)], .75, .005, 1)
def stool_end(S):
    """最后一幅：夜里的镇口，灯都亮着。还是那张凳子，这回坐的是你；一碗热面，有人喊，头回到一半。"""
    S.begin(sun=(46, 0, 62)); teahouse(S); S.LAY['table'] = [o for o in S.LAY['table'] if not o.name.startswith(('saucer', 'cup'))]; S.PT.pop('cup', None); a, B, f, r = seated(S); S.only(S.a_objs[a.name], drop=['lk_*'])
    for n, d in (('spine', 10), ('chest', 18), ('neck', 28), ('head', 48)): twist(S, a, n, d)   # 面在右边，喊声在左后：整个上身跟着拧过来
    low_hair(S, a, B, f, r, 262)
    k = max('lr', key=lambda q: B(f'hand_{q}')[0]); S.grab(a, f'hand_{k}', (.50, .585, .44)); coat(S, a, B, f, r)
    c = (.76, .545, .40); S.lathe('bowl', 'bowl', [(q * .46, y * .46) for q, y in BOWL(.36, .28)], c, 56, .95); S.lathe('bowl', 'soup', [(0, .100), (.140, .100)], c, 40, .75)
    R = np.random.RandomState(5); L = []
    for i in range(16): t0, q = R.uniform(0, 6.28), R.uniform(.02, .10); L.append([(c[0] + q * np.cos(t) + .02 * np.sin(3 * t), c[1] + .106 + .008 * np.sin(4 * t + i), c[2] + q * np.sin(t), .0055) for t in np.linspace(t0, t0 + 3.6, 16)])
    S.beads('noodle', 'noodle', L, .95, .003, 1); S.beads('noodle', 'chop', [[(c[0] - .19, c[1] + .138, c[2] + .10 + d, .006), (c[0] + .22, c[1] + .142, c[2] - .03 + d * .4, .0045)] for d in (0, .028)], .25, .003, 1); S.mark('cup', (c[0], c[1] + .13, c[2]))
    P = along([(-3.0, 1.92, -1.4), (-1.6, 1.70, -1.1), (.3, 1.66, -1.0), (2.0, 1.70, -1.0), (3.2, 1.92, -1.2)], 60); S.beads('cord', 'cord', [[(*p, .007) for p in P]], .1, .006, 1)
    for x in (-1.42, -.82, .62, 1.18, 1.72): i = int(np.argmin(np.abs(P[:, 0] - x))); lantern(S, 'lamp', (P[i][0], P[i][1] - .21, P[i][2]), .105, .05)
    [S.mark('far', p) for p in ((2.05, 2.75, -13.6), (5.0, 2.75, -13.2), (8.8, 1.5, -11.2), (-9.4, 1.6, -12.2))]; S.mark('me', B('chest'))
    S.look((.30, 1.06, 3.55), (.29, .95, 0), 27.5); S.finish('stool', ['gate', 'tree', 'cord', 'lamp', 'floor', 'stool', 'table', 'man', 'coat', 'seam', 'edge', 'face', 'hair', 'tie', 'bowl', 'noodle'], shadow_from={'floor': ['stool', 'table', 'man', 'coat', 'bowl'], 'table': ['bowl', 'man', 'coat']})
SHOTS['stool'] = stool_end
def sheep(S, layer, x, y, z, ry, s=1., graze=False):
    """羊：一团卷毛、黑脸黑腿、弯角"""
    q = np.radians(ry); at = lambda u, v, w_, rr: (x + s * (u * np.cos(q) + w_ * np.sin(q)), y + s * v, z + s * (w_ * np.cos(q) - u * np.sin(q)), rr * s); R = np.random.RandomState(int(abs(x * 97 + z * 13)) + 1); n = len(S.LAY.get(layer, [])); L = [[at(0, .52, -.26, .20), at(0, .54, .22, .20)], [at(0, .56, .28, .14), at(0, .34 if graze else .66, .46 if graze else .42, .105)]]
    for i in range(46): t, p = R.uniform(0, 6.28), R.uniform(-.34, .32); w_ = .175 * np.sqrt(max(.2, 1 - (p / .42) ** 2)); c = at(w_ * np.cos(t), .53 + w_ * np.sin(t), p, .066); L.append([c, (c[0] + .002, *c[1:])])
    S.beads(layer, f'wool{n}', L, .97, .016 * s, 1); h, g = (.20, .56) if graze else (.74, .52)
    S.beads(layer + '_d', f'face{n}', ([[at(0, h + .06, g - .05, .080), at(0, h - .10, g + .05, .050)]] if graze else [[at(0, .62, .36, .09), at(0, h + .04, g - .06, .075), at(0, h - .07, g + .08, .050)]]) + [[at(d * .06, h + .07, g - .08, .026), at(d * .15, h + .06, g - .10, .018)] for d in (-1, 1)] + [[at(d * .10, .40, p, .036), at(d * .10, .02, p, .024)] for d in (-1, 1) for p in (-.24, .20)], .06, .010 * s, 1)
    S.beads(layer, f'horn{n}', [[at(d * (.045 + .075 * np.sin(t * .5)), h + .10 + .055 * np.sin(t), g - .10 - .06 * (1 - np.cos(t)), .021 - .004 * t) for t in np.linspace(0, 3.6, 12)] for d in (-1, 1)], .5, .006 * s, 1)
@shot
def names_3(S):
    """春天的草坡，天帝的冠冕歪在草里；放羊的少年背着我们往坡上走，羊在前头。"""
    S.begin(sun=(50, 0, 40)); ss_ = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); H_ = lambda x, z: .07 * x + .16 * np.sin(.45 * x + .5) + .07 * np.sin(.9 * z + .3 * x) + 1.5 * ss_(-4.5, -13, z) * (.75 + .25 * np.sin(.22 * x + .9)) - .9 * ss_(-14, -22, z)
    X_, Z_ = np.linspace(-15, 15, 130), np.linspace(-24, 7, 120); vs = [(x, float(H_(x, z)), z) for z in Z_ for x in X_]; n = len(X_); S.mesh('hill', 'hill', vs, [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(len(Z_) - 1) for j in range(n - 1)], .93)
    R = np.random.RandomState(8); vs, fs = [], []
    def tuft(x, z, k, m=8):
        for _ in range(m): a, l, d = R.uniform(0, 6.28), k * R.uniform(.6, 1.2), R.uniform(0, .05); bx, bz = x + d * np.cos(a), z + d * np.sin(a); y = float(H_(bx, bz)) - .02; e = R.uniform(.15, .55); c, s_ = np.cos(a), np.sin(a); w_ = .0065 + .012 * k; i = len(vs); vs.extend([(bx - w_, y, bz), (bx + w_, y, bz), (bx + c * l * e * .35 + w_ * .6, y + l * .6, bz + s_ * l * e * .35), (bx + c * l * e + .10 * l, y + l, bz + s_ * l * e), (bx + c * l * e * .35 - w_ * .6, y + l * .6, bz + s_ * l * e * .35)]); fs.append((i, i + 1, i + 2, i + 3, i + 4))
    [tuft(R.uniform(-6, 6), R.uniform(-4, 4.6), R.uniform(.09, .22)) for _ in range(150)]; [tuft(R.uniform(-9, 9), R.uniform(-13, -4), R.uniform(.10, .20), 5) for _ in range(120)]; C = np.array([-1.45, 0, 1.9]); C[1] = H_(C[0], C[2])
    [tuft(C[0] + .70 * np.cos(t) * R.uniform(.85, 1.5), C[2] + .40 * np.sin(t) * R.uniform(.85, 1.6), R.uniform(.12, .22), 7) for t in np.linspace(-.6, 3.8, 22)]; S.mesh('grass', 'grass', vs, fs, .35, False)
    # 冠冕：黑胎金箍的冠、前低后高的冕板、前后各一排珠串，歪在草窝里
    from mathutils import Euler
    M = Euler((np.radians(10), np.radians(-13), np.radians(34))).to_matrix(); K = 1.75; at = lambda u, v, w_: (lambda p: (C[0] + p[0], C[1] + .02 + p[2], C[2] - p[1]))(M @ S.V(u * K, v * K, w_ * K)); T_ = np.linspace(0, 2 * np.pi, 48, endpoint=False)
    pr = [(.205, .0), (.205, .05), (.195, .055), (.19, .20), (.17, .27), (.10, .29), (0, .295)]; vs = [at(q * np.sin(t), y, q * np.cos(t) * 1.08) for q, y in pr for t in T_]; S.mesh('crown', 'cap', vs, [(i * 48 + j, i * 48 + (j + 1) % 48, (i + 1) * 48 + (j + 1) % 48, (i + 1) * 48 + j) for i in range(6) for j in range(48)], .07)
    bd = [at(u, .305 + .02 * (w_ < 0) + o - .035 * (w_ / .42) ** 2 * (w_ > 0), w_) for o in (0, .022) for u in (-.20, .20) for w_ in np.linspace(-.42, .42, 9)]; fs = []
    for o in (0, 18): fs += [(o + i, o + i + 1, o + 10 + i, o + 9 + i) for i in range(8)]
    for i in range(8): fs += [(i, i + 1, 19 + i, 18 + i), (9 + i, 10 + i, 28 + i, 27 + i)]
    fs += [(0, 9, 27, 18), (8, 17, 35, 26)]; S.mesh('crown', 'board', bd, fs, .10, False)
    S.beads('trim', 'band', [[(*at(.21 * np.sin(t), y, .227 * np.cos(t)), .014 * K) for t in np.linspace(0, 2 * np.pi, 49)] for y in (.012, .055)] + [[(*at(-.30, .13, 0), .012 * K), (*at(.30, .13, 0), .012 * K)], [(*at(.30, .13, 0), .026 * K), (*at(.315, .13, 0), .026 * K)]] + [[(*at(u, .316, w_), .010 * K) for u, w_ in ((-.2, -.42), (.2, -.42), (.2, .40), (-.2, .40), (-.2, -.42))]], .8, .008, 1)
    L = []
    for e in (-1, 1):
        for i in range(9):
            u = -.18 + .045 * i; p = np.array(at(u, .29, .42 * e)); d = np.array([.05 * R.uniform(-1, 1), -1, .10 * e]); l = .17
            for q in range(7): c = p + d * (l * (q + .5) / 7) * K; y = H_(c[0], c[2]) + .02; c[1] = max(c[1], y); L.append([(*c, .0125 * K), (c[0] + .001, c[1], c[2], .0125 * K)])
    S.beads('trim', 'beads', L, .95, .006, 1); S.mark('gold', at(0, .055, .23)); S.mark('gold', at(.31, .13, 0))
    bx_, bz_ = 1.15, -2.6; y = float(H_(bx_, bz_)); a = S.actor('boy', 'npc_villager', 'idle', .5, bx_, y - .02, bz_, 172, .92, reach=dict(hand_r=(bx_ + .42, y + 1.02, bz_ + .02))); q = S.bone(a, 'hand_r')
    S.beads('whip', 'whip', [[(q[0] - .10, q[1] - .34, q[2], .016), (*q, .016), (q[0] + .30, q[1] + .92, q[2] - .05, .011)], [(*p, .006) for p in curve([(q[0] + .30, q[1] + .92, q[2] - .05), (q[0] + .52, q[1] + .86, q[2] - .05), (q[0] + .66, q[1] + .52, q[2] - .05), (q[0] + .60, q[1] + .28, q[2] - .05), (q[0] + .74, q[1] + .10, q[2] - .05)], 40)]], .15, .006, 1)
    for x, z, ry, k, g in ((-.75, -6.4, 150, 1.0, 0), (.35, -7.6, 120, 1.0, 1), (2.9, -7.0, 215, 1.05, 0), (-2.3, -9.6, 95, 1., 1), (4.3, -10.0, 200, 1., 0), (1.6, -11.2, 170, 1., 0), (-.6, -11.8, 60, 1., 1)): sheep(S, 'flock', x, float(H_(x, z)) - .02, z, ry, k, g)
    S.look((0, 1.75, 8.2), (0, 1.02, 0), 30); S.finish('names_3', ['hill', 'flock', 'flock_d', 'boy', 'whip', 'crown', 'trim', 'grass'], shadow_from={'hill': ['flock', 'boy', 'crown']})
def book(S, layer, c, k=.45, ry=0, rx=0, torn=False):
    """摊开的簿子；torn=当中几页撕得只剩毛茬。返回 局部->世界"""
    from mathutils import Euler
    M = Euler((np.radians(rx), 0, np.radians(ry))).to_matrix(); at = lambda u, v, w_: (lambda p: (c[0] + p[0], c[1] + p[2], c[2] - p[1]))(M @ S.V(u * k, v * k, w_ * k)); f = lambda t: .035 + .13 * np.sin(np.clip(t * 1.25, 0, 1) * np.pi) ** .8 * (1 - .45 * t); n, m = 22, 12; N = len(S.LAY.get(layer, []))
    for s in (-1, 1): S.mesh(layer, f'pg{N}{s}', [at(s * t, f(t), -.66 + 1.32 * j / m) for t in np.linspace(0, 1, n) for j in range(m + 1)], [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(n - 1) for j in range(m)], .95)
    for s in (-1, 1): S.mesh(layer, f'cv{N}{s}', [at(s * a, b, d) for a in (0, 1.06) for b in (-.07, .005) for d in (-.71, .71)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], .10, False)
    if torn:
        R = np.random.RandomState(4)
        for q in range(4): z = np.linspace(-.64, .64, 30); r_ = .14 + .08 * q + .05 * R.rand(30) + .03 * np.sin(z * 9 + q); vs = [at(.02 + .03 * q, .06 + .02 * q, a) for a in z] + [at(.02 + .03 * q + b * .7, .10 + .03 * q + b * .75, a) for a, b in zip(z, r_)]; S.mesh(layer, f'tn{N}{q}', vs, [(i, i + 1, 31 + i, 30 + i) for i in range(29)], .9)
    return at
def sheet_(S, layer, c, e, w_=.30, l=.42, bend=.12):
    """一页飞着的纸"""
    from mathutils import Euler
    M = Euler(np.radians(e)).to_matrix(); U = np.linspace(-1, 1, 7); vs = [(lambda p: (c[0] + p[0], c[1] + p[2], c[2] - p[1]))(M @ S.V(u * w_ / 2, bend * w_ * (u * u * 1.6 + .8 * u * v), v * l / 2)) for u in U for v in U]; S.mesh(layer, f'sh{len(S.LAY.get(layer, []))}', vs, [(i * 7 + j, i * 7 + j + 1, i * 7 + j + 8, i * 7 + j + 7) for i in range(6) for j in range(6)], .95)
def mask(S, c, e, k=.2, face='mask', hole='hole', skew=0., blank=0.):
    """一张脸：只有壳，眼是两道缝，嘴微张。谁也不像"""
    from mathutils import Euler
    M = Euler(np.radians(e), 'ZXY').to_matrix(); at = lambda u, v, d: (lambda p: (c[0] + p[0], c[1] + p[2], c[2] - p[1]))(M @ S.V(u * k, v * k, d * k)); g = lambda x, y, sx, sy: np.exp(-(x / sx) ** 2 - (y / sy) ** 2)
    prof = lambda u, v: .62 * np.sqrt(np.clip(1 - u * u * .92 - (v / 1.32) ** 2 * .92, 0, 1)) + .20 * g(u, v + .08, .13, .30) + .06 * g(u, v + .24, .17, .10) - (.11 + blank) * (g(u - .36, v - .16, .20, .13) + g(u + .36, v - .16, .20, .13)) + .05 * (g(u - .40, v + .14, .22, .18) + g(u + .40, v + .14, .22, .18)) + .07 * g(u, v + .55, .20, .09) + .05 * g(u, v + .92, .22, .16)
    n = 34; A_ = np.linspace(-np.pi, np.pi, n, endpoint=False); Q = [(r * np.cos(a) * (1 - .16 * max(0, -np.sin(a)) * r), r * 1.30 * np.sin(a)) for r in np.linspace(0, .985, 16) for a in A_]; i_ = len(S.LAY.get(face, [])); S.mesh(face, f'mk{i_}', [at(u, v, prof(u, v)) for u, v in Q], [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(15) for j in range(n)], .97)
    L = [[(*at(d * (.36 + .19 * t), .13 - .05 * (1 - t * t) + skew * t * .04, prof(d * (.36 + .19 * t), .13) + .012), (.030 - .014 * abs(t)) * k) for t in np.linspace(-1, 1, 9)] for d in (-1, 1)] + [[(*at(.17 * t, -.535 - .02 * t * t, prof(.17 * t, -.535) + .010), (.034 - .016 * abs(t)) * k) for t in np.linspace(-1, 1, 9)]]
    if not blank: S.beads(hole, f'ho{i_}', L, .02, .008 * k / .2, 1)
    return at
def back_(S, layer, x, y, z, R_, s=1., **k):
    """站着的「你」，只给背影：主角身形，去掉冠、剑、飘带"""
    a = S.actor(layer, 'hero_sword', 'idle', .6, x, y, z, R_, s, parts=[p for p in S.HERO if p != 'crown_t2'], **k); S.only(S.a_objs[a.name], drop=['sf_*', 'rb_*', 'cp*', 'pf*', 'ps*', 'pbl_2', 'pbl_3', 'pbr_2', 'pbr_3', 'pbc_2', 'pbc_3']); return a
def drop_(S, layer, x, z, top=9.):
    """从上往下量：这儿的面有多高"""
    from mathutils.bvhtree import BVHTree
    best = -9; o_ = S.V(x, top, z)
    for o in S.LAY[layer]:
        i = o.matrix_world.inverted(); p = i @ o_; d = (i.to_3x3() @ S.V(0, -1, 0)); b = BVHTree.FromPolygons([v.co for v in o.data.vertices], [q.vertices for q in o.data.polygons]).ray_cast(p, d)
        if b[0] is not None: best = max(best, (o.matrix_world @ b[0])[2])
    return best
def hall(S, z=0., n=4):
    """司命殿：两排墨柱退进暗里"""
    for i in range(4 - n, 4):
        for d in (-1, 1): S.put('hall', 'env/fate_column', d * (4.6 + .25 * i), 0, z - 1.5 - 4.2 * i, 0, 1.)
    S.mesh('floor', 'f', [(-30, 0, -40), (30, 0, -40), (30, 0, 9), (-30, 0, 9)], [(0, 1, 2, 3)], .6)
@shot
def names_1(S):
    """大殿里，你背对着我们翻开司命簿，纸页一张张飞起；座上那一大团身上挤满了脸，正一张张剥落，化成光点往外飘。"""
    S.begin(sun=(48, 0, 40)); hall(S, 0, 3); R = np.random.RandomState(12); S.put('throne', 'env/fate_throne', 1.5, 0, -8.2, 0, 1.12); O = np.array([1.5, 2.9, -6.6])
    B_ = lambda y, dx=0., dz=0., rr=1.: (O[0] + dx, y, O[2] + dz, rr); S.beads('mass', 'mass', [[B_(1.3, 0, .3, 1.15), B_(1.9, 0, .1, 1.10), B_(2.8, .1, -.1, .98), B_(3.7, .22, 0, .72), B_(4.25, .34, .25, .52)], [B_(3.2, -.7, 0, .42), B_(2.3, -1.45, .5, .30), B_(1.75, -1.25, 1.1, .22), B_(1.2, -1.15, 1.35, .15)], [B_(3.2, .85, 0, .42), B_(2.3, 1.55, .5, .30), B_(1.75, 1.35, 1.1, .22), B_(1.2, 1.25, 1.35, .15)], [B_(1.1, -.6, 1.0, .48), B_(.5, -.75, 1.3, .40)], [B_(1.1, .6, 1.0, .48), B_(.5, .75, 1.3, .40)]], .10, .05, 4)
    n = 0; seat = []
    for _ in range(900):   # 挤在身上的脸：互不相压
        y, q = R.uniform(1.5, 4.5), R.uniform(-1.15, 1.15); r = np.interp(y, [1.3, 1.9, 2.8, 3.7, 4.3, 4.7], [1.20, 1.14, 1.0, .75, .55, .32]); k = R.uniform(.19, .29); p = np.array([O[0] + np.interp(y, [2, 4.3], [0, .34]) + r * np.sin(q), y, O[2] + np.interp(y, [1.3, 2.8, 4.3], [.3, -.1, .25]) + r * np.cos(q) - .03])
        if all(np.linalg.norm(p - b) > (k + j) * 1.12 for b, j in seat) and len(seat) < 30: seat.append((p, k))
    for p, k in seat: q = np.degrees(np.arctan2(p[0] - O[0], p[2] - O[2])); mask(S, tuple(p - [np.sin(np.radians(q)) * k * .25, 0, np.cos(np.radians(q)) * k * .25]), (R.uniform(-12, 8), R.uniform(-22, 22), q), k)
    W = along([(O[0] - 1.2, 3.5, -5.2), (O[0] - 2.2, 4.0, -4.6), (O[0] - 3.7, 4.0, -4.0), (O[0] - 6.2, 4.7, -3.4)], 100)
    for i, t in enumerate((3, 21, 39, 56, 72)): p = W[t] + R.uniform(-.12, .12, 3); mask(S, tuple(p), (R.uniform(-30, 5), R.uniform(-45, 45), R.uniform(-45, 5)), .29 - .035 * i, 'peel', 'peel_h')
    [S.mark('dot', tuple(W[min(99, int(t))] + R.normal(0, .10 + t * .006, 3))) for t in 100 * R.uniform(.25, 1, 80) ** .7]
    [S.mark('dot', (O[0] + R.uniform(-1.7, 1.7), R.uniform(3.6, 6.0), O[2] + 1.)) for _ in range(16)]
    back_(S, 'man', -1.75, 0, 2.2, 160, 1., reach=dict(hand_r=(-1.06, 1.16, 1.72))); S.slab('desk', 'desk', (-.55, .92, 1.45), (.62, .035, .40), .3, 12); S.slab('desk', 'leg', (-.55, .45, 1.45), (.16, .45, .14), .2, 12); book(S, 'book', (-.55, .985, 1.45), .46, 12, 8)
    for i in range(7): t = i / 6; sheet_(S, 'paper', (-.75 - .25 * np.sin(t * 4) + .15 * t, 1.26 + 1.10 * t, 1.3 - .7 * t), (R.uniform(-60, 60), R.uniform(-60, 60), R.uniform(0, 360)), .27, .38, .28)
    S.look((-.25, 1.75, 6.6), (.05, 1.98, 0), 33); S.finish('names_1', ['floor', 'hall', 'throne', 'mass', 'mask', 'hole', 'peel', 'peel_h', 'desk', 'book', 'paper', 'man'])
@shot
def names_2(S):
    """无目盘腿坐着，宽袍铺开，双手搁在膝上，背着我们仰脸在念；身前摊着缺了页的簿子，一行行小字从纸上浮起来，越升越散。"""
    S.begin(sun=(50, 0, 50)); hall(S, -3.); x, z, ry = .74, 0, 238; a = blind(S, 'man', x, -.84, z, ry, 1.08, lamp=False, bend=dict(neck=(-16, 0, 0), head=(-24, 0, 0))); O = S.a_objs[a.name]; S.only(O, drop=['thigh_*', 'shin_*', 'foot_*', 'toe_*', 'sk*', 'sv*', 'sash*', 'uparm*', 'foarm*', 'wrist*', 'hand*'])
    q = np.radians(ry); f, r = np.array([np.sin(q), 0, np.cos(q)]), np.array([np.cos(q), 0, -np.sin(q)]); B = lambda n: np.array(S.bone(a, n)); at = lambda u, v, w_: np.array([x, 0, z]) + r * u + f * w_ + [0, v, 0]; y0, y1 = B('hips')[1], B('neck')[1]; print('[胯颈]', round(y0, 2), round(y1, 2)); t = np.linspace(0, 2 * np.pi, 96, endpoint=False); n = 96
    PR = [(.0, .60, .50, .10), (.05, .62, .52, .10), (.13, .56, .46, .11), (.20, .42, .35, .08), (.27, .27, .24, .04), (y0 + .16, .195, .165, .015), (y0 + .30, .205, .160, .02), (y1 - .20, .235, .165, .02), (y1 - .10, .225, .145, .012), (y1 - .03, .115, .105, 0), (y1 + .035, .085, .090, 0)]   # 袍子：从领口到铺在地上的下摆，褶子往外放
    vs = [tuple(at(w_ * np.sin(k) * (1 + fd * np.sin(9 * k + 1.3 * np.sin(2 * k))), v, d_ * np.cos(k) * (1 + fd * np.sin(9 * k + 1.3 * np.sin(2 * k))) + (.10 if v < .25 else .02 if v < .4 else 0))) for v, w_, d_, fd in PR for k in t]; S.mesh('robe', 'gown', vs, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(PR) - 1) for j in range(n)], .42, mods=[('SUBSURF', dict(levels=1, render_levels=1))])
    for d in (-1, 1):   # 宽袖：肩上窄、腕上阔，袖口垂到膝边；手搁在膝上
        S_, E_, W_ = at(d * .19, y1 - .12, .0), at(d * .37, .40, .04), at(d * .38, .30, .36); P = along([tuple(S_), tuple(S_ * .45 + E_ * .55 + r * d * .04), tuple(E_), tuple(W_)], 22); vs = []
        for i, c in enumerate(P):
            u_ = i / 21; T_ = P[min(i + 1, 21)] - P[max(i - 1, 0)]; T_ /= np.linalg.norm(T_); s_ = np.cross(T_, [0, 1., 0]); s_ /= np.linalg.norm(s_) + 1e-6; w_ = np.cross(s_, T_); R_ = .085 + .035 * u_; dr = .05 + .17 * u_ ** 1.5
            for k in np.linspace(0, 2 * np.pi, 28, endpoint=False): h_ = np.sin(k); p_ = c + s_ * R_ * np.cos(k) * (1 + .06 * np.sin(5 * k + 4 * u_)) + w_ * (R_ * h_ if h_ > 0 else (R_ + dr) * h_); p_[1] = max(p_[1], .03); vs.append(tuple(p_))
        S.mesh('robe', f'slv{d}', vs, [(i * 28 + j, i * 28 + (j + 1) % 28, (i + 1) * 28 + (j + 1) % 28, (i + 1) * 28 + j) for i in range(21) for j in range(28)], .48, mods=[('SOLIDIFY', dict(thickness=.012))])
        S.beads('hand', f'h{d}', [[(*(W_ - f * .03), .036), (*(W_ + f * .06), .040)]] + [[(*(W_ + f * .07 + r * o), .017), (*(W_ + f * .145 + r * o * 1.3 - [0, .03, 0]), .015), (*(W_ + f * .165 + r * o * 1.3 - [0, .07, 0]), .012)] for o in (-.033, -.011, .011, .033)], .95, .005, 2)
    S.beads('collar', 'collar', [[(*at(.088 * np.sin(k), y1 + .030 - .02 * np.cos(k), .092 * np.cos(k)), .017) for k in np.linspace(0, 6.28, 40)], [(*at(.208 * np.sin(k), y0 + .17, .178 * np.cos(k)), .020) for k in np.linspace(0, 6.28, 48)]], .9, .008, 1)
    at_ = book(S, 'book', (-.62, .05, .30), .60, 20, 6, True); f_ = lambda u: .035 + .13 * np.sin(np.clip(u * 1.25, 0, 1) * np.pi) ** .8 * (1 - .45 * u); R = np.random.RandomState(3)
    for i, (u, v) in enumerate(((-1.65, .75), (-1.25, 1.10), (.05, 1.15), (-1.75, -.15))): sheet_(S, 'paper', (u, .02, v), (0, 0, R.uniform(0, 360)), .30, .42, .05)
    for c in range(8):   # 八行字：起处还排在纸面上，升到半空便散
        u = (c % 4 + .7) / 4.6 * (1 if c < 4 else -1); o = np.array(at_(u, f_(abs(u)), .0)); w_ = (c - 3.5) if c < 4 else -(c - 3.5) + 1; bx = u * .9
        for k in range(14): e = k / 13; j = e ** 1.6; S.mark('zi', tuple(o + [bx * j * 2.0 - .10 * j + R.normal(0, .07) * j, .10 + 1.58 * e + ((c * 5) % 3 - 1) * .05 * j + R.normal(0, .03) * j, -.5 * e])); S.mark('zr', (o[0], 0, 0))
    S.mark('me', tuple(B('head'))); S.look((-.05, 1.35, 5.4), (-.05, .78, 0), 29); S.finish('names_2', ['hall', 'floor', 'book', 'paper', 'man', 'robe', 'hand', 'collar', 'tail'], shadow_from={'floor': ['robe', 'book']})
@shot
def names_4(S):
    """空荡荡的御座：屏风靠背、云头、扶手，匾上「司命」；座上只搁着一张脸，空白的，眉眼只剩两汪浅影。没人来领。"""
    S.begin(sun=(50, 0, 38)); T = 'throne'; S.mesh('floor', 'f', [(-30, 0, -9), (30, 0, -9), (30, 0, 12), (-30, 0, 12)], [(0, 3, 2, 1)], .6)
    for i in range(3): S.slab(T, f'st{i}', (0, .11 + .22 * i, .55 - .30 * i), (3.6 - .45 * i, .11, 1.9 - .30 * i), .35, 0, .03)
    S.slab(T, 'seat', (0, 1.08, -.15), (1.55, .10, .85), .22, 0, .03); S.slab(T, 'skirt', (0, .84, -.15), (1.42, .16, .76), .10); S.slab(T, 'cushion', (0, 1.22, -.10), (1.30, .06, .72), .55, 0, .05)
    def panel(n, x, w_, y1, yaw):
        q = np.radians(yaw); at = lambda u, v, d=0.: (x + u * np.cos(q) + d * np.sin(q), v, -.98 + abs(x) * .10 - u * np.sin(q) + d * np.cos(q)); S.slab(T, 'p' + n, at(0, (1.1 + y1) / 2), (w_, (y1 - 1.1) / 2, .05), .13, yaw)
        S.beads('trim', 'f' + n, [[(*at(-w_, 1.2, .05), .055), (*at(-w_, y1, .05), .055), (*at(w_, y1, .05), .055), (*at(w_, 1.2, .05), .055)], [(*at(-w_ * .80, 1.75, .06), .018), (*at(-w_ * .80, y1 - .20, .06), .018), (*at(w_ * .80, y1 - .20, .06), .018), (*at(w_ * .80, 1.75, .06), .018), (*at(-w_ * .80, 1.75, .06), .018)]], .5, .014, 1)
        k = min(.42, w_ * .62); sp = lambda cx, cy, r0, d, a0: [(*at(cx + d * r0 * (1 - .80 * t) * np.cos(a0 + t * 8.2), cy + r0 * (1 - .80 * t) * np.sin(a0 + t * 8.2), .07), .034 * k / .42) for t in np.linspace(0, 1, 40)]   # 如意头：两朵对卷的云托着中间一瓣
        y = y1 + .02; S.beads('trim', 'ry' + n, [sp(-k * .72, y + k * .34, k * .34, 1, 0), sp(k * .72, y + k * .34, k * .34, -1, 0), [(*at(k * .52 * np.cos(t), y + k * (.46 + .46 * np.sin(t)), .07), .040 * k / .42) for t in np.linspace(-.35, np.pi + .35, 26)], [(*at(k * .20 * np.cos(t), y + k * (.46 + .20 * np.sin(t)), .07), .026 * k / .42) for t in np.linspace(0, 6.3, 20)], [(*at(-k * 1.15, y - .03, .07), .035), (*at(k * 1.15, y - .03, .07), .035)]], .55, .012, 1)
        if n != 'c': d = 1 if x < 0 else -1; S.beads('trim', f'yun{n}', [sp(d * .06, y1 - .82, .19, d, 0)], .45, .010, 1)
        return at
    c = panel('c', 0, .95, 3.35, 0); [panel('lr'[d > 0], d * 1.42, .44, 2.75, -d * 16) for d in (-1, 1)]
    for d in (-1, 1): S.slab(T, f'arm{d}', (d * 1.50, 1.62, -.25), (.075, .06, .66), .2, 0, .02); S.slab(T, f'ap{d}', (d * 1.50, 1.36, -.25), (.045, .22, .60), .12); q = [(d * 1.50, 1.70 + .13 * np.sin(t * 7.) * (1 - .6 * t), .44 + .15 * (1 - np.cos(t * 7.)) * (1 - .6 * t), .055) for t in np.linspace(0, 1, 30)]; S.beads('trim', f'vol{d}', [q, [(d * 1.50, 1.18, .42, .06), (d * 1.50, 1.70, .44, .06)]], .5, .014, 1)
    S.slab('plaque', 'pl', (0, 3.02, -.90), (.50, .19, .035), .12, 0, .02); S.beads('trim', 'plf', [[(-.50, 2.83, -.86, .028), (.50, 2.83, -.86, .028), (.50, 3.21, -.86, .028), (-.50, 3.21, -.86, .028), (-.50, 2.83, -.86, .028)]], .6, .010, 1); [S.mark('zi', (u, v, -.865)) for u, v in ((-.40, 3.17), (.40, 3.17), (.40, 2.87), (-.40, 2.87))]
    mask(S, (0, 1.98, -.28), (-13, 6, 4), .62, blank=.10); S.mark('face', (0, 1.95, 0)); R = np.random.RandomState(21)
    for x, y, z in ((-1.0, 1.31, .15), (.95, 1.31, .30), (-1.9, .69, .9), (1.75, .69, 1.05), (.35, .69, 1.10)): sheet_(S, 'paper', (x, y, z), (R.uniform(-5, 5), R.uniform(-5, 5), R.uniform(0, 360)), .36, .50, .07)
    S.look((.0, 2.75, 8.0), (0, 1.96, 0), 28); S.finish('names_4', ['floor', 'throne', 'trim', 'plaque', 'mask', 'paper'], shadow_from={'floor': ['throne'], 'throne': ['mask']})
@shot
def cradle(S):
    """夜里屋内，一灯如豆；旧竹篮里睡着个女婴，篮身上编着一个“九”。"""
    S.begin(sun=(46, 0, 48)); S.mesh('wall', 'w', [(-7, -1, -1.9), (7, -1, -1.9), (7, 5, -1.9), (-7, 5, -1.9)], [(0, 1, 2, 3)], .8); S.slab('win', 'sky', (1.45, 1.30, -1.86), (.62, .50, .02), .05)
    for u in np.linspace(-.62, .62, 8): S.slab('frame', f'b{u:.2f}', (1.45 + u, 1.30, -1.80), (.026 if abs(u) < .6 else .06, .52, .03), .35)
    for v in (-.52, .52): S.slab('frame', f'h{v}', (1.45, 1.30 + v, -1.79), (.70, .06, .04), .35)
    S.slab('table', 'bed', (0, -.06, .1), (2.6, .06, 1.0), .35); S.slab('table', 'apron', (0, -.42, 1.02), (2.5, .30, .03), .15)
    n, rows, q, k = 336, 7, 6, .74; T_ = np.linspace(0, 2 * np.pi, n, endpoint=False); vs = []; H_ = .62; A = lambda x, y, z: (x * k, y * k, .12 + z * k)
    rr = lambda t: .93 + .13 * t ** .7
    for i in range(rows * q + 1):
        t = i / (rows * q); b = np.sin((i / q % 1) * np.pi); j = min(i // q, rows - 1); r0 = rr(t)
        for a in T_: r = r0 + .024 * b * np.sin(21 * a + j * np.pi) + .010 * b; vs.append(A(r * 1.42 * np.sin(a), H_ * t, r * .92 * np.cos(a)))
    S.mesh('bk', 'wall', vs, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(rows * q) for j in range(n)], .55); rim = [(1.06 * 1.42 * np.sin(a), H_ + .01, 1.06 * .92 * np.cos(a)) for a in np.linspace(0, 2 * np.pi, 97)]
    S.beads('rim', 'rim', [[(*A(*p), .036) for p in rim]], .75, .009, 2); S.beads('rim', 'wrap', [[(*A(x + x / np.hypot(x, z) * .054 * np.cos(g), y + .054 * np.sin(g), z + z / np.hypot(x, z) * .054 * np.cos(g)), .008) for g in np.linspace(0, 6.28, 14)] for x, y, z in rim[::3]], .35, .006, 1)
    for u, t in ((-.20, .84), (.20, .84), (.20, .20), (-.20, .20)): a = u; r = rr(t) + .035; S.mark('nine', A(r * 1.42 * np.sin(a), H_ * t, r * .92 * np.cos(a)))
    # 娃整个躺在篮里：头枕在左边，脸朝上朝着我们，小布盖到胸口
    N = np.array([.06, .76, .65]); N /= np.linalg.norm(N); U_ = np.array([-.42, .30, -.60]); U_ -= N * (U_ @ N); U_ /= np.linalg.norm(U_); R_ = np.cross(U_, N); hd = np.array(A(-.60, .50, .02)); r_ = .200; on = lambda a, b, c=1.: tuple(hd + r_ * (R_ * a + U_ * b + N * np.sqrt(max(0, 1 - a * a - b * b)) * c)); bl = lambda p, r: [(*p, r), (p[0] + .002, p[1], p[2], r)]
    S.beads('pillow', 'p', [[(*(hd - N * .13 - R_ * .16), .15), (*(hd - N * .13 + R_ * .16), .15)], [(*(hd - N * .15 + U_ * .10 - R_ * .1), .15), (*(hd - N * .15 + U_ * .10 + R_ * .1), .15)]], .85, .014, 5)
    S.beads('baby', 'head', [bl(tuple(hd), r_), bl(on(-.42, -.32, .72), .092), bl(on(.42, -.32, .72), .092), bl(on(0, -.60, .75), .078), bl(on(0, -.13, 1.02), .017), bl(tuple(hd - R_ * r_ * .98 - U_ * .03), .040), bl(tuple(hd + R_ * r_ * .98 - U_ * .03), .040)], .97, .008, 3)
    S.beads('hair', 'h', [bl(tuple(hd + U_ * .100 - N * .020), .187), [(*on(-.10, .74, 1.), .034), (*on(.02, .60, 1.06), .024), (*on(.10, .46, 1.05), .008)], [(*on(.05, .78, 1.), .034), (*on(.16, .62, 1.05), .020), (*on(.20, .50, 1.04), .008)]], .06, .007, 2)
    Q0 = hd - U_ * .30; S.beads('quilt', 'q', [[(*(Q0 + [.04, -.10, .04]), .19), A(-.02, .40, .12) + (.23,), A(.42, .38, .10) + (.24,), A(.86, .34, .04) + (.19,), A(1.08, .32, 0) + (.12,)], [A(-.10, .26, .55) + (.12,), A(.5, .24, .55) + (.13,), A(.95, .24, .30) + (.12,)], [A(-.05, .26, -.45) + (.12,), A(.5, .24, -.5) + (.13,), A(.95, .24, -.3) + (.12,)]], .92, .014, 7)
    W = np.array(A(-.10, .66, .22)); S.beads('hand', 'fist', [bl(tuple(W), .046), bl(tuple(W + R_ * .02 + N * .012), .042)] + [bl(tuple(W + R_ * (-.045 + .028 * i) + N * .036 + U_ * .012), .018) for i in range(4)], .97, .006, 2)
    for d in (-1, 1):
        for t in np.linspace(-1, 1, 7): S.mark('eye' + 'lr'[d > 0], on(d * .40 + .17 * t, .02 - .07 * (1 - t * t), 1.03))
        S.mark('cheek', on(d * .60, -.28, 1.))
    for t in np.linspace(-1, 1, 5): S.mark('mouth', on(.10 * t, -.40 - .03 * (1 - t * t), 1.1))
    S.lathe('lampst', 'st', [(0, .02), (.13, .02), (.14, 0), (.05, .04), (.03, .34), (.045, .37), (.13, .40), (.16, .45), (.14, .45), (0, .41)], (-1.62, 0, .05), base=.3); S.mark('lamp', (-1.62, .55, .05))
    S.look((-.02, 3.35, 4.28), (-.10, .24, .06), 24); S.finish('cradle', ['wall', 'win', 'frame', 'table', 'lampst', 'pillow', 'quilt', 'baby', 'hair', 'hand', 'bk', 'rim'], shadow_from={'table': ['bk', 'lampst']})
# ---------- 谜案三、四：雪地里的脚印 / 多出来的一个 ----------
def sole(u, v):
    """靴底：u 横 v 纵(前为正)，里头为负。前掌、腰、后跟"""
    w_ = np.interp(v, [-.5, -.42, -.22, -.02, .25, .42, .5], [.09, .135, .13, .095, .155, .12, .05]); return np.maximum(np.abs(u) - w_, np.abs(v) - .5)
def snowbed(S, layer, name, dent, ax=1.15, az=.80, n=230, amp=.03):
    """一块雪：边上不齐，dent(x,z)=往下陷多少"""
    R = np.random.RandomState(7); ph = R.uniform(0, 6.28, 6); m = n; q, a = np.meshgrid(np.linspace(0, 1, n // 2) ** .8, np.linspace(0, 2 * np.pi, m, endpoint=False), indexing='ij'); e = .95 + .035 * np.sin(5 * a + ph[0]) + .025 * np.sin(11 * a + ph[1]); x, z = ax * e * q * np.cos(a), az * e * q * np.sin(a)
    y = amp * (np.sin(3.1 * x + ph[3]) * np.sin(2.7 * z + ph[4]) + .5 * np.sin(7 * x + 5 * z)) * (1 - q ** 4) - dent(x, z) + .02 - .16 * np.clip((q - .90) / .10, 0, 1) ** 2
    S.mesh(layer, name, np.stack([x, y, z], -1).reshape(-1, 3), [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n // 2 - 1) for j in range(m)], .95)
@shot
def clue_lu_a(S):
    """雪地里一行官靴脚印；左脚那只，后跟印着一枚铁掌。"""
    S.begin(sun=(58, 0, 55), amb=.18); snowbed(S, 'snow', 'snow', lambda x, z: 0 * x, 1.2, .86, amp=.006); [S.mark('p', (u, .02, v)) for u, v in ((-1.2, -.9), (1.2, -.9), (1.2, .9), (-1.2, .9))]
    S.look((0, 3.1, 1.75), (0, -.02, .02), 28); S.finish('clue_lu_a', ['snow'])
def page_(S, seed=5, name='page'):
    """一摞装订的册子，摊着一面；四角记在 p 上"""
    n, m = 40, 40; ph = np.random.RandomState(seed).uniform(0, 6.28, 4); H_ = lambda u, v: .05 + .018 * np.sin(u * 5 + ph[0]) + .010 * np.sin(v * 7 + 2 * u + ph[1]); S.mesh(name, 'p', [(u * .98, H_(u, v), v * .74) for u in np.linspace(-1, 1, n) for v in np.linspace(-1, 1, m)], [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)], .92)
    for q in range(5): S.slab(name, f's{q}', (.010 * (q % 2), .010 - .022 * q, 0), (1.0 + .008 * q, .006, .75), .75, .5 * q, .003)
    S.beads('sew', 'sew', [[(.93, .075, z, .012), (1.015, .03, z, .012), (1.02, -.09, z, .012)] for z in np.linspace(-.6, .6, 5)] + [[(.93, .080, z, .012) for z in np.linspace(-.7, .7, 14)]], .05, .006, 1)
    for u, v in ((-.90, -.88), (.84, -.88), (.84, .88), (-.90, .88)): S.mark('p', (u * .98, H_(u, v) + .004, v * .74))
JAR = [(0, .0), (.17, .0), (.20, .03), (.30, .22), (.32, .36), (.27, .50), (.13, .60), (.095, .66), (.10, .74), (.135, .78), (.12, .79), (.08, .74), (.075, .66), (0, .64)]
@shot
def clue_lu_b(S):
    """一张欠账单，压着两只喝空的酒壶：一只立着，一只倒了，口朝外，一滴也没剩。"""
    S.begin(sun=(48, 0, 45)); n, m = 40, 30; H_ = lambda u, v: .015 + .06 * np.clip(np.abs(u) - .72, 0, 1) ** 1.3 * 2.2 + .010 * np.sin(u * 6 + v * 3); S.mesh('page', 'p', [(-.15 + u * 1.02, H_(u, v), .22 + v * .56) for u in np.linspace(-1, 1, n) for v in np.linspace(-1, 1, m)], [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)], .93)
    for u, v in ((-.93, -.86), (.93, -.86), (.93, .86), (-.93, .86)): S.mark('p', (-.15 + u * 1.02, H_(u, v), .22 + v * .56))
    S.lathe('jar', 'j0', JAR, (.42, .02, -.12), base=.32, wob=.006); t = np.linspace(0, 2 * np.pi, 64, endpoint=False); a = np.radians(28); vs = []
    for r, y in JAR:
        for k in t: u, d, v = r * np.sin(k), r * np.cos(k), y - .36; vs.append((-.42 - v * np.cos(a) + d * np.sin(a), .33 + u, -.18 + v * np.sin(a) + d * np.cos(a)))
    S.mesh('jar', 'j1', vs, [(i * 64 + j, i * 64 + (j + 1) % 64, (i + 1) * 64 + (j + 1) % 64, (i + 1) * 64 + j) for i in range(len(JAR) - 1) for j in range(64)], .24); S.beads('cord', 'cord', [[(.42 + .125 * np.sin(k), .67 + .01 * np.sin(3 * k), -.12 + .125 * np.cos(k), .018) for k in np.linspace(0, 6.28, 30)], [(.50, .67, -.02, .016), (.56, .55, .10, .014), (.55, .44, .17, .012)]], .8, .008, 1)
    S.look((-.10, 2.05, 3.25), (-.12, .20, .05), 26.5); S.finish('clue_lu_b', ['page', 'jar', 'cord'], shadow_from={'page': ['jar']})
@shot
def clue_lu_c(S):
    """冻硬的追捕簿：边上挂着冰凌，摊着末页，页上画着一行脚印，绕了个圈。"""
    S.begin(sun=(46, 0, 48)); page_(S, 9); R = np.random.RandomState(3); L = []
    for x in np.arange(-.98, .98, .062): l = R.uniform(.03, .20) * (1.2 if R.rand() < .3 else .8); L.append([(x, .0, .745, .032), (x + .004, -.06 - l * .5, .765, .020), (x + .006, -.08 - l, .77, .005)])
    S.beads('ice', 'ice', L + [[(x, -.01 + .014 * np.sin(x * 9), .750, .036) for x in np.linspace(-1.0, 1.0, 40)]], .97, .009, 2)
    S.look((-.1, 2.9, 2.9), (0, -.05, .06), 24); S.finish('clue_lu_c', ['page', 'sew', 'ice'])
@shot
def clue_extra_a(S):
    """半扇旧门，一只铜门环；门环上头的木头上留着几枚湿指印，水还在往下淌。"""
    S.begin(sun=(42, 0, 42)); [S.slab('door', f'd{i}', (-.62 + .31 * i, .02 * (-1) ** i, 0), (.150, .92 + .03 * ((i * 7) % 3), .05), .30, 0, .01) for i in range(5)]; [S.slab('door', f'r{y}', (0, y, .07), (.80, .075, .03), .22, 0, .01) for y in (.62, -.66)]
    O = (0, -.05); t = np.linspace(0, 2 * np.pi, 49); S.beads('ring', 'plate', [[(O[0] + .20 * np.cos(k), O[1] + .20 * np.sin(k), .065, .030) for k in t], [(O[0], O[1], .06, .16), (O[0] + .001, O[1], .06, .16)], [(O[0], O[1] - .03, .20, .055), (O[0], O[1] - .05, .24, .045)]], .5, .010, 2); S.beads('ring', 'ring', [[(O[0] + .235 * np.sin(k), O[1] - .29 + .235 * np.cos(k), .235 - .02 * np.cos(k), .032) for k in t]], .55, .009, 2)
    for x, y in ((-.27, .36), (-.10, .43), (.08, .44), (.25, .37)): S.mark('tip', (x, y, .055))
    S.look((0, .06, 4.2), (0, .02, 0), 26); S.finish('clue_extra_a', ['door', 'ring'], shadow_from={'door': ['ring']})
def mirror(S, c, r, yaw, tilt, layer='mirror'):
    """小铜镜：圆，厚边，镜面朝 +Z(转 yaw、仰 tilt)；照不出东西，一片白"""
    a, b = np.radians(yaw), np.radians(tilt); M = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]) @ np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]]); at = lambda q: tuple(np.add(c, M @ np.array(q, float))); t = np.linspace(0, 2 * np.pi, 72, endpoint=False)
    vs = [at((q * np.cos(k), q * np.sin(k), d)) for q, d in ((0, .0), (r * .9, .0), (r * .9, -.03), (0, -.03)) for k in t]; S.mesh('glass', 'glass', vs, [(i * 72 + j, i * 72 + (j + 1) % 72, (i + 1) * 72 + (j + 1) % 72, (i + 1) * 72 + j) for i in range(3) for j in range(72)], .99); S.beads(layer, 'rim', [[(*at((r * .96 * np.cos(k), r * .96 * np.sin(k), .0)), r * .075) for k in np.r_[t, 0]]], .25, r * .025, 1); S.mark('mirror', at((0, 0, .01)))
def boulder(S, layer, c, s, seed=1, base=.45):
    R = np.random.RandomState(seed); S.beads(layer, f'bo{seed}', [[(c[0] + s[0] * p[0], c[1] + s[1] * p[1], c[2] + s[2] * p[2], q), (c[0] + s[0] * p[0] + .001, c[1] + s[1] * p[1], c[2] + s[2] * p[2], q)] for p, q in ((R.uniform(-1, 1, 3) * [.62, .5, .55], R.uniform(.45, .62) * min(s)) for _ in range(26))], base, min(s) * .07, 3)
@shot
def clue_extra_b(S):
    """石头上立着一面小铜镜，镜前的雪被人坐出一个窝。"""
    S.begin(sun=(58, 0, 55), amb=.18); snowbed(S, 'snow', 'snow', lambda x, z: 0 * x, 1.2, .84, amp=.008); [S.mark('p', (u, .02, v)) for u, v in ((-1.2, -.9), (1.2, -.9), (1.2, .9), (-1.2, .9))]
    boulder(S, 'rock', (0, .06, -.66), (.42, .24, .24), 3, .4); mirror(S, (0, .52, -.60), .27, 0, -10); S.look((.25, 2.35, 2.95), (0, .13, -.03), 28.5); S.finish('clue_extra_b', ['snow', 'rock', 'mirror', 'glass'], shadow_from={'snow': ['rock', 'mirror']})
@shot
def clue_extra_c(S):
    """迎客簿搁在石阶上；底下那级石阶裂了一道。"""
    S.begin(sun=(46, 0, 45)); [S.slab('step', f's{i}', (0, -.13 - .24 * i, -.10 + .34 * i), (1.15 + .04 * i, .115, .62), .62, 0, .02) for i in range(3)]
    Z_ = [(.62, -.012, -.60), (.70, -.012, -.30), (.58, -.012, .0), (.68, -.012, .30), (.62, -.02, .522), (.68, -.13, .523), (.60, -.24, .523), (.66, -.252, .60), (.56, -.252, .74), (.64, -.258, .862), (.58, -.37, .863), (.65, -.48, .863)]; S.beads('crack', 'c', [[(*p, .012 + .005 * np.sin(i * 1.7)) for i, p in enumerate(Z_)], [(*Z_[2], .009), (.40, -.012, .10, .008), (.30, -.012, .22, .004)], [(*Z_[8], .010), (.38, -.252, .78, .007), (.26, -.252, .84, .004)]], .02, .006, 1)
    at = book(S, 'book', (-.34, .03, -.12), .46, 14, 0); f = lambda t: .035 + .13 * np.sin(np.clip(t * 1.25, 0, 1) * np.pi) ** .8 * (1 - .45 * t)
    for s, k in ((-1, 'L'), (1, 'R')): [S.mark(k, at(s * t, f(t) + .004, z)) for t, z in (((.10, -.60), (.94, -.60), (.94, .60), (.10, .60)) if s > 0 else ((.94, -.60), (.10, -.60), (.10, .60), (.94, .60)))]
    S.look((.2, 2.3, 3.6), (0, -.20, .30), 26); S.finish('clue_extra_c', ['step', 'crack', 'book'], shadow_from={'step': ['book']})
def prints(S, layer, P, step=.62, wide=.17, s=.30, h=lambda x, z: 0.):
    """顺着路踩出来的一行脚印(平躺的靴底)"""
    Q = along([(p[0], 0, p[1]) for p in P], 2000); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; N = int(d[-1] / step); vs, fs = [], []; V_ = np.linspace(-.5, .5, 12)
    for i in range(N):
        j = min(int(np.searchsorted(d, (i + .5) * step)), 1998); f = Q[j + 1] - Q[j]; f = f / np.linalg.norm(f); r = np.array([f[2], 0, -f[0]]); c = Q[j] + r * wide * (-1) ** i; b = len(vs)
        for v in V_:
            w_ = .05 + float(np.interp(v, [-.5, -.42, -.22, -.02, .25, .42, .5], [.05, .11, .11, .07, .13, .10, .03]))
            for e in (-1, 1): p = c + f * v * s * 1.5 + r * e * w_ * s * 1.5; vs.append((p[0], h(p[0], p[2]) + .012, p[2]))
        fs += [(b + 2 * k, b + 2 * k + 1, b + 2 * k + 3, b + 2 * k + 2) for k in range(11)]
    S.mesh(layer, f'pr{len(S.LAY.get(layer, []))}', vs, fs, .3, False)
def snowfield(S, H_, x0, x1, z0, z1, n=160):
    X_, Z_ = np.linspace(x0, x1, n), np.linspace(z0, z1, n); S.mesh('snow', 'snow', [(x, float(H_(x, z)), z) for z in Z_ for x in X_], [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for i in range(n - 1) for j in range(n - 1)], .95)
@shot
def lu_1(S):
    """俯看雪坡：一行脚印从坡下上来，兜了一个大圈；戴官帽的人正踩进自己踩过的脚印。"""
    S.begin(sun=(50, 0, 55)); H_ = lambda x, z: -.05 * z + .18 * np.sin(.35 * x + .4) * np.sin(.3 * z); snowfield(S, H_, -26, 26, -30, 14)
    C = [(5.3 * np.sin(k) * (1 + .05 * np.sin(3 * k)), -1.0 + 3.9 * np.cos(k)) for k in np.linspace(np.radians(60), np.radians(398), 22)]; prints(S, 'print', [(11.5, 6.6), (9.0, 4.4), (6.6, 2.4)] + C, .74, .19, .36, H_)
    e, b = C[-1], C[-2]; ry = np.degrees(np.arctan2(e[0] - b[0], e[1] - b[1])); official(S, 'man', 'run', .10, e[0], float(H_(*e)), e[1], ry, 1.35, bend=dict(spine=(14, 0, 0), neck=(16, 0, 0), head=(14, 0, 0)))
    for x, z, k, a in ((-10.5, -7.5, 1.0, 20), (-8.2, -11.5, .85, 80), (9.5, -10.5, 1.0, 140), (12.0, -6.5, .8, 200), (-12.5, 2.5, .9, 260)): S.put('pine', 'env/vale_pine', x, float(H_(x, z)) - .1, z, a, k)
    for i, (x, z) in enumerate(((-7.6, 3.2), (.4, -1.2), (7.4, -4.6))): boulder(S, 'rock', (x, float(H_(x, z)), z), (.55, .32, .42), 11 + i, .4)
    S.look((0, 13.0, 15.5), (.3, 0, .6), 34); S.finish('lu_1', ['snow', 'print', 'rock', 'pine', 'man'], shadow_from={'snow': ['man', 'pine', 'rock']})
@shot
def lu_2(S):
    """雪埋到膝。戴官帽的人低着头，一只手死死攥着自己另一只手腕；身后一圈脚印绕回他脚下。"""
    S.begin(sun=(50, 0, 48)); H_ = lambda x, z: .06 * np.sin(.8 * x + 1) * np.sin(.6 * z) + .015 * x + .10 * np.exp(-(np.hypot(x, z) - .42) ** 2 / .02); snowfield(S, H_, -16, 16, -24, 5, 220)
    ry = 14; q = np.radians(ry); f, r = np.array([np.sin(q), 0, np.cos(q)]), np.array([np.cos(q), 0, -np.sin(q)]); W = np.array([0, .62, 0]) + f * .36; a = official(S, 'man', 'idle', .4, 0, -.48, 0, ry, 1.12, bend=dict(spine=(12, 0, 0), chest=(8, 0, 0), neck=(30, 0, 0), head=(26, 0, 0)), nod=66, reach=dict(hand_l=tuple(W - r * .10 + [0, .08, 0]), hand_r=tuple(W + r * .10))); O = S.a_objs[a.name]; B = lambda k: np.array(S.bone(a, k)); [S.near(O, a, f'hand_{k}', 0) for k in 'lr']
    wl, el, wr, er = B('hand_l'), B('foarm_l'), B('hand_r'), B('foarm_r'); d = (wl - el) / np.linalg.norm(wl - el); u = np.cross(d, [0, 1., 0]); u /= np.linalg.norm(u); v = np.cross(u, d); L = [[(*(el * .3 + wl * .7), .034), (*(wl + d * .06), .036)]]
    for i in range(4): o = (-1.5 + i) * .029; L.append([(*(wl + d * .06 + u * o * .8), .0145), (*(wl + d * .125 + u * o * 1.15 - v * .012), .0125), (*(wl + d * .15 + u * o * 1.2 - v * .040), .011)])   # 被攥住的那只手，指头松着
    g = el * .22 + wl * .78; k = (wr - g) / np.linalg.norm(wr - g); A_, L = L, []; L.append([(*(er * .3 + wr * .7), .034), (*(g + (wr - g) * .35), .036), (*(g + v * .03), .034)])
    for i in range(4): o = (-1.5 + i) * .031; L.append([(*(g + d * o + (wr - g) * .15 + v * .040), .017), (*(g + d * o + v * .052 - k * .035), .016), (*(g + d * o - k * .055 - v * .01), .015), (*(g + d * o - k * .035 - v * .042), .014)])
    big = lambda L: [[(*(wl + (np.array(c[:3]) - wl) * 1.45), c[3] * 1.35) for c in l] for l in L]; S.beads('held', 'held', big(A_), .8, .004, 1); S.beads('grip', 'grip', big(L), .95, .004, 1); prints(S, 'print', [(4.6 * np.sin(k_) - .2, -4.6 + 4.2 * np.cos(k_)) for k_ in np.linspace(-.35, 5.9, 22)], .66, .17, .32, H_); S.put('pine', 'env/vale_pine', -8.6, -.2, -13, 40, 1.0); S.put('pine', 'env/vale_pine', 7.2, -.2, -16, 200, 1.2)
    S.mark('me', W); S.look((-.1, 1.55, 5.0), (.04, .53, 0), 22); S.finish('lu_2', ['pine', 'snow', 'print', 'man', 'held', 'grip'], shadow_from={'snow': ['man']})
@shot
def extra_1(S):
    """月夜雪地：它坐在雪里，背着我们，对着石头上一面小铜镜；镜里什么也没有，只一团白。"""
    S.begin(sun=(50, 0, 50)); snowfield(S, lambda x, z: .05 * np.sin(1.1 * x + .6) * np.sin(.9 * z) + .02, -14, 14, -20, 5)
    a, B, f, r = seated(S, 150, -.55, .55); E_ = [o for o in S.bpy.data.objects if o.name.startswith('A') and o.type == 'EMPTY'][-1]; E_.location = E_.location + S.V(0, -.40, 0); S.bpy.context.view_layer.update(); S.aim(a, 'neck', np.array([0, 1, 0]) + f * .18); S.aim(a, 'head', np.array([0, 1, 0]) + f * .30); S.only(S.a_objs[a.name], drop=['lk_*']); [S.grab(a, f'hand_{k}', B(f'shin_{k}') + np.array([0, .085, 0]) - f * .05) for k in 'lr']; low_hair(S, a, B, f, r, 150); coat(S, a, B, f, r)
    c = np.array([-.55, 0, .55]) + f * 1.45; boulder(S, 'rock', (c[0] + .05, .10, c[2] - .05), (.46, .30, .34), 5, .4); mirror(S, (c[0], .66, c[2] + .06), .27, -28, -10)
    [S.put('pine', 'env/vale_pine', x, -.2, z, k * 57, 1.1) for k, (x, z) in enumerate(((-7.5, -13), (8.0, -14), (5.0, -17)))]; S.look((.10, 1.45, 4.9), (.05, .50, 0), 28); S.finish('extra_1', ['pine', 'snow', 'rock', 'mirror', 'glass', 'man', 'coat', 'seam', 'edge', 'face', 'hair', 'tie'], shadow_from={'snow': ['man', 'coat', 'face', 'hair', 'rock', 'mirror']})
@shot
def extra_2(S):
    """夜里长街，两边一扇扇门全关着；它站在尽头最末一扇前，手还抬着。"""
    S.begin(sun=(44, 0, -50)); S.mesh('floor', 'f', [(-9, 0, -60), (9, 0, -60), (9, 0, 9), (-9, 0, 9)], [(0, 3, 2, 1)], .8); w_ = 3.1
    for i in range(5):
        z = 2.6 - w_ * i
        for d in (-1, 1):
            x = d * (2.35 + .06 * np.sin(i * 2.1)); L = 'near' if i < 3 else 'mid'; h = 2.75 + .25 * np.sin(i * 1.7 + d)
            S.slab(L, f'w{i}{d}', (x + d * .20, h / 2, z), (.12, h / 2, w_ / 2), .85); [S.slab(L, f'p{i}{d}{e}', (x + d * .05, h / 2, z + e * .80), (.08, h / 2, .07), .22) for e in (-1, 1)]; S.slab(L, f'li{i}{d}', (x + d * .05, 2.22, z), (.10, .09, .90), .2); [S.slab(L, f'le{i}{d}{e}', (x + d * .08, 1.08, z + e * .37), (.035, 1.04, .335), .20) for e in (-1, 1)]; S.slab(L, f'st{i}{d}', (x - d * .22, .06, z), (.22, .06, .75), .7)
            S.beads(L, f'kn{i}{d}', [[(x + d * .03, 1.12 + .085 * np.cos(k), z + e * .14 + .085 * np.sin(k), .018) for k in np.linspace(0, 6.28, 14)] for e in (-1, 1)], .95, .008, 1)
            S.mesh(L, f'rf{i}{d}', [(x - d * .55, h - .02, z - w_ / 2 - .03), (x - d * .55, h - .02, z + w_ / 2 + .03), (x + d * 1.3, h + .95, z + w_ / 2 + .03), (x + d * 1.3, h + .95, z - w_ / 2 - .03)], [(0, 1, 2, 3)], .28, False, [('SOLIDIFY', dict(thickness=.10))]); S.beads(L, f'ti{i}{d}', [[(x - d * .55, h + .02, z - w_ / 2 + .17 * k, .055), (x + d * .60, h + .62, z - w_ / 2 + .17 * k, .055)] for k in range(19)], .3, .022, 1)
    z = 2.6 - w_ * 4; px, pz = -2.35 + .82, z + .05; a = back_(S, 'man', px, .0, pz, 250, 1.12, reach=dict(hand_r=(px - .50, 1.44, pz + .16))); B = lambda n: np.array(S.bone(a, n)); k = np.radians(250); S.only(S.a_objs[a.name], drop=['lk_*']); f, r = np.array([np.sin(k), 0, np.cos(k)]), np.array([np.cos(k), 0, -np.sin(k)]); low_hair(S, a, B, f, r, 250); coat(S, a, B, f, r); S.mark('me', (px, 1.2, pz)); S.slab('far', 'end', (0, 1.6, -12.2), (6, 1.6, .2), .6)
    S.look((.55, 1.75, 5.4), (-.50, 1.25, -8), 27); S.finish('extra_2', ['floor', 'far', 'mid', 'man', 'coat', 'seam', 'edge', 'face', 'hair', 'tie', 'near'], shadow_from={'floor': ['near', 'mid', 'far', 'man']})
