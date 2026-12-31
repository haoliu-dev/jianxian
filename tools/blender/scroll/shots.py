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
def official(S, layer, clip, t, x, y, z, ry, s=1., **k):
    """官差：乌纱帽两翅一挑就认得出"""
    a = S.actor(layer, 'npc_villager', clip, t, x, y, z, ry, s, **k); h = np.array(S.bone(a, 'head')); q = np.radians(ry); f, r = np.array([np.sin(q), 0, np.cos(q)]), np.array([np.cos(q), 0, -np.sin(q)]); at = lambda u, v, w_: tuple(h + s * (r * u + f * w_ + np.array([0, v, 0])))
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
@shot
def leave_2(S):
    """同一张凳子上端端正正坐着一个人，只见背影，身形和你一样；坐得太端正了，像在学人坐。"""
    S.begin(sun=(50, 0, 50)); teahouse(S); R_ = 158; a = S.actor('man', 'hero_sword', 'idle', .6, -.12, 0, .30, R_, 1., parts=[p for p in S.HERO if p != 'crown_t2']); O = S.a_objs[a.name]; S.only(O, drop=['sf_*', 'rb_*', 'cp*', 'pf*', 'ps*', 'pbl_2', 'pbl_3', 'pbr_2', 'pbr_3', 'pbc_2', 'pbc_3'])
    q = np.radians(R_); f, r = np.array([np.sin(q), 0, np.cos(q)]), np.array([np.cos(q), 0, -np.sin(q)]); up = np.array([0, 1., 0]); B = lambda n: np.array(S.bone(a, n)); E_ = [o for o in S.bpy.data.objects if o.name.startswith('A') and o.type == 'EMPTY'][-1]; y0 = B('hips')[1]; E_.location = S.V(-.12 - f[0] * .02, .55 - y0, .30 - f[2] * .02); S.bpy.context.view_layer.update()
    for n in ('spine', 'chest', 'neck', 'head'): S.aim(a, n, up + f * (.02 if n != 'head' else .10))
    for k, d in (('l', .13), ('r', -.13)):
        h_, kn, ft, to = (B(f'{n}_{k}') for n in ('thigh', 'shin', 'foot', 'toe')); tl, sl = np.linalg.norm(kn - h_), np.linalg.norm(ft - kn); dy = np.clip((sl + .085 - h_[1]) / tl, -.6, .25); S.aim(a, f'thigh_{k}', (f + r * d) / np.linalg.norm(f + r * d) * np.sqrt(1 - dy * dy) + up * dy); S.aim(a, f'shin_{k}', -up); S.aim(a, f'foot_{k}', f - up * .45); print('[腿]', k, B(f'shin_{k}').round(2), B(f'foot_{k}').round(2), B(f'toe_{k}').round(2))
    for k in 'lr': S.grab(a, f'hand_{k}', B(f'shin_{k}') + up * .085 - f * .05)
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
