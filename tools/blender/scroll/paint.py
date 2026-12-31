"""每幅怎么落墨。"""
from ink import *
PAINT = {}
def paint(f): PAINT[f.__name__] = f; return f
def mist(y0, y1, seed, amp=.10): return ss(y1, y0, T + (fbm(320, 90, seed, 4) - .5) * amp * 2)   # y0 以上全在，y1 以下没入云气
@paint
def open_1(P):
    s = Scroll(7); cloud = fbm(520, 150, 91, 5); m = P['man'][0]
    r = np.hypot((X - m[0] * w) / 1.5, Y - m[1] * h) / h; s.wash((.34 + .30 * fbm(300, seed=92)) * ss(1.0, .52, T) * (1 - .55 * ss(.48, .7, cloud)) * (1 - .5 * np.exp(-(r / .2) ** 2)))
    veil = 1 - .8 * ss(.56, .74, cloud)
    L = Layer('open_1', 'far', 5, 11, 6); s.add(ink(L, (.16, .55), .3, line=.5, lw=1.4, cun=.2, fine=False), L.a, .8, veil * .75)
    L = Layer('open_1', 'isle', 3, 12, 4); s.add(ink(L, (.05, 1.05), .4, line=1.15, cun=.4, cun_dir=(8, 40)), L.a, .97, (1 - .6 * ss(.62, .8, cloud)) * mist(.60, .80, 112))
    L = Layer('open_1', 'stand', 3, 13, 4); s.add(ink(L, (.05, .9), .3, line=1.1, cun=.4), L.a, .95, mist(.70, .80, 105))
    L = Layer('open_1', 'man', 1, 14, 2); s.add(ink(L, (.9, 1.35), .3, line=.6, lw=.8, fine=False), L.a, 1.)
    inner = sorted(P['window'], key=lambda q: abs(q[0] - .5))
    for q in inner[:3]: s.lamp(q[0], q[1], 7, .85)
    s.lamp(P['hand'][0][0], P['hand'][0][1] + .012, 7, 1.); s.write('open_1')
@paint
def open_2(P):
    s = Scroll(8); cloud = fbm(760, 210, 93, 4); moon = np.hypot(X - .17 * w, Y - .20 * h) / (58 * SS)
    s.wash((.14 + .46 * ss(.62, .0, T)) * (1 - .55 * ss(.45, .72, cloud)) * (.88 + .24 * fbm(300, seed=92)) * ss(.98, 1.04, moon) * (1 - .45 * np.exp(-(moon / 2.4) ** 2)))
    L = Layer('open_2', 'peak', 7, 11, 9); s.add(ink(L, (.12, .42), .15, .55, line=.35, lw=2.2, cun=.22, fine=False), L.a, .75, mist(.22, .44, 101))
    L = Layer('open_2', 'gate', 2.4, 13, 3); s.add(ink(L, (.10, 1.0), .5, line=1.2, lw=1.3), L.a, .97, mist(.40, .52, 103))
    L = Layer('open_2', 'road', 2.4, 14, 4); s.add(ink(L, (.0, .72), .45, line=.95, lw=1.1, cun=.40, cun_dir=(9, 40)), L.a, .97, mist(.66, .90, 104))
    L = Layer('open_2', 'man', 1.6, 15, 3); s.add(ink(L, (.95, 1.6), .5, line=1.2, lw=1.1, pool=.1), L.a, 1.); s.write('open_2')
def ash(s, x, y, r, seed, n=130, dirn=(1., -.55)):
    """指尖化灰：几点余火，其余是飞起的灰白纸屑与淡墨点"""
    R = np.random.RandomState(seed)
    for i in range(n):
        t = R.rand() ** .7; px, py = x * w + dirn[0] * t * r * SS + R.normal() * 26 * SS * (.3 + t), y * h + dirn[1] * t * r * SS + R.normal() * 22 * SS * (.3 + t); k = R.uniform(1.2, 4.2) * SS * (1.1 - .7 * t); x0, x1, y0, y1 = int(px - 9 * SS), int(px + 9 * SS), int(py - 9 * SS), int(py + 9 * SS)
        if x0 < 0 or y0 < 0 or x1 >= w or y1 >= h: continue
        a = R.uniform(0, 3.14); u, v = X[y0:y1, x0:x1] - px, Y[y0:y1, x0:x1] - py; q = np.hypot((u * np.cos(a) + v * np.sin(a)) / k, (v * np.cos(a) - u * np.sin(a)) / (k * R.uniform(.3, .8))); m = ss(1.15, .8, q)
        if R.rand() < .22 * (1 - t): s.warm[y0:y1, x0:x1] = np.maximum(s.warm[y0:y1, x0:x1], m * .9); s.d[y0:y1, x0:x1] *= 1 - .8 * m
        else: s.d[y0:y1, x0:x1] = s.d[y0:y1, x0:x1] * (1 - m) + m * R.uniform(.10, .7)
def crumble(s, L, tips, r, seed):
    """指尖成灰：越靠近指尖越碎，断口一线余火。改写 L.a，返回余火"""
    q = np.full((h, w), 9., np.float32)
    for x, y, z in tips: q = np.minimum(q, np.hypot(X - x * w, Y - y * h) / (r * SS))
    e = q + (fbm(16, seed=seed, o=3) - .5) * 1.5 + (fbm(5, seed=seed + 3, o=2) - .5) * .5; keep = ss(.62, .70, e); em = ss(1.05, .72, e) * keep * L.a; L.a = L.a * keep; return em
@paint
def open_3(P):
    s = Scroll(9); f = P['fire'][0]; q = np.hypot(X - f[0] * w, Y - f[1] * h) / h; q = q * (1 + (fbm(160, seed=71) - .5) * .5)
    s.wash((.75 + .35 * fbm(280, seed=72)) * ss(.16, .62, q) * ss(1.05, .7, T) * ss(0, .12, U) * ss(1, .88, U) + .45 * ss(.62, .86, U) * ss(1., .9, U) * ss(.95, .6, T))
    L = Layer('open_3', 'hero', 2, 21, 4); s.add(ink(L, (.02, .75), .5, line=1.2, lw=1.6), L.a, .97, mist(.74, .95, 107))
    L = Layer('open_3', 'face', 1.4, 23, 3); fx, fy = 1268 / W * w, 212 / H * h; old = lambda x, y, a, b: np.exp(-((X - fx - x * SS) / (a * SS)) ** 2 - ((Y - fy - y * SS) / (b * SS)) ** 2); L.light = L.light * (1 - .95 * old(4, 0, 26, 17)) * (1 - .8 * old(48, 44, 26, 40)) * (1 - .75 * ss(24, 120, (X - fx) / SS))   # 眼窝、面颊凹下去，只留迎火的一线
    s.add(ink(L, (.12, 1.7), .35, line=1.0, lw=1.2, gamma=1.8), L.a, .97, ss(1.0, .86, U))
    L = Layer('open_3', 'hand', 1.0, 22, 2); em = crumble(s, L, P['tip'], 34, 41); s.add(ink(L, (.0, .95), .15, line=1.3, lw=1.2), L.a, 1.)
    L = Layer('open_3', 'sleeve', 2.2, 24, 5); s.add(ink(L, (.45, 1.7), .5, line=1.1, lw=1.8, cun=.55, cun_dir=(26, 260), fine=False), L.a, .97, ss(.90, .74, U + .1 * (fbm(120, seed=77) - .5)) * mist(.76, .97, 108))
    s.lamp(f[0], f[1], 34, 1.); s.warm = np.maximum(s.warm, em * 1.1); s.d *= 1 - .7 * em
    for i, t in enumerate(P['tip']): ash(s, t[0] + .012, t[1], 120, 5 + i, 46, (.15 + .1 * i, -1.))
    s.write('open_3')
@paint
def open_4(P):
    s = Scroll(10); cloud = fbm(620, 120, 81, 5); f = P['fire'][0]; s.wash(.20 * ss(.5, 0, T) * (1 - .85 * ss(.42, .62, cloud)))   # 雨停了，天是空的
    L = Layer('open_4', 'peak', 6, 31, 9); s.add(ink(L, (.05, .30), .15, .5, line=.3, lw=2.0, cun=.2, fine=False), L.a, .8, mist(.30, .50, 109))
    veil = 1 - .85 * ss(.44, .60, fbm(210, 46, 83, 4))   # 云从房子中间穿过去
    for n, d, k in (('town2', .28, .8), ('town', .50, .95)): L = Layer('open_4', n, 1.2, 32, 2); s.add(ink(L, (.04, d), .4, line=.55 * k, lw=.8), L.a, .9, veil * k)
    L = Layer('open_4', 'path', 2.4, 33, 4); s.add(ink(L, (.0, .62), .4, line=.95, cun=.3), L.a, .97, mist(.74, .98, 111))
    L = Layer('open_4', 'gate', 2.0, 34, 3); s.add(ink(L, (.06, 1.15), .55, line=1.2, lw=1.4), L.a, .98)
    L = Layer('open_4', 'hero', 1.4, 35, 3); s.add(ink(L, (.02, 1.0), .6, line=1.25, lw=1.3), L.a, 1.)
    front = sum(np.load(f'{D}/open_4/{n}.npy')[..., 6].astype(np.float32) for n in ('path', 'gate', 'hero'))
    for x, y, z in P['town']:
        if front[int(y * h), int(x * w)] < .1: s.lamp(x, y, 2.6, .95)
    s.lamp(f[0], f[1], 11, .9); s.write('open_4')
CUT = (512, 360)
@paint
def clue_paper_a(P):
    s = Scroll(21); L = Layer('clue_paper_a', 'dark', 3, 40, 4); s.add(ink(L, (1.1, 1.4), line=0, pool=.2), L.a, 1.)
    for k, sd in (('leaf', 45), ('wood', 41)): L = Layer('clue_paper_a', k, 3, sd, 4); s.add(ink(L, (.34, 1.25), .45, line=1.4, lw=2.4), L.a, 1.)
    u, v = plane(P['face']); on = (u > 0) & (u < 1) & (v > 0) & (v < 1); g = np.sin(u * 46 + 5 * (fbm(260, seed=8) - .5) + 2.2 * np.sin(v * 3 + 1)); s.d += on * .30 * ss(.72, .98, g) * ss(.35, .6, fbm(90, seed=9))
    for i, ch in enumerate('一二三'):
        x = .19 + .31 * i; s.d = np.maximum(s.d, zi(ch, (u - x + .10) / .20, (v - .30) / .10, .9) * on * 1.9); du = np.clip(np.abs(u - x) / .135, 0, 1); y = v - .47 - .006 * (u - x) / .135; hw = .0095 * np.sqrt(1 - du ** 1.6); m = ss(hw + .004, hw - .003, np.abs(y)) * (du < 1) * on; lip = ss(hw + .009, hw + .003, np.abs(y + .004)) * (du < 1) * on; s.d = np.maximum(s.d, 1.35 * lip * (1 - m)); s.d *= 1 - .92 * m; s.red = np.maximum(s.red, m * 1.5)
    f = ss(0, .13, Y / h) * ss(1, .90, Y / h); s.d *= f; s.cov *= f; s.red *= f
    s.write('clue_paper_a', cut=CUT)
@paint
def clue_paper_b(P):
    s = Scroll(22); L = Layer('clue_paper_b', 'page', 2.4, 42, 4); s.add(ink(L, (.0, .85), .6, line=1.4, lw=2.0), L.a, 1.); R = np.random.RandomState(6); pool_ = '马两五六四三日月纸钱文木李王家'
    for k in 'RL':   # 别的行都洇成了看不清的墨，只剩一笔读得出
        u, v = plane(P[k]); on = (u > 0) & (u < 1) & (v > 0) & (v < 1); cols = 6; s.d += on * .16 * ss(.010, .004, np.abs((u * cols) % 1 - .02) / cols); m = np.zeros_like(s.d)
        for c in range(cols):
            if k == 'L' and c in (1, 2, 3, 4): continue
            for i in range(R.randint(5, 8)): m = np.maximum(m, zi(pool_[R.randint(len(pool_))], (u - (c + .5) / cols + .05) / .10, (v - .05 - .112 * i) / .095, 1.15) * on * R.uniform(.6, 1.))
        b = blur(m, 6.5) * 1.25; s.d = np.maximum(s.d, np.clip(b * (.6 + .8 * fbm(26, 60, 47)), 0, .62) * ss(0, .05, b)); s.d += .10 * ss(.55, .72, fbm(150, seed=48)) * on
        if k == 'L':
            for c, t in ((3, '眼睛一双'), (1, '不收钱')):
                for i, ch in enumerate(t): z = zi(ch, (u - (c + 1.) / cols + .150) / .30, (v - .045 - .230 * i) / .215, .98) * on; s.d *= 1 - .5 * blur(z, 3); s.red = np.maximum(s.red, z * 1.3)
    s.write('clue_paper_b', cut=CUT)
@paint
def clue_paper_c(P):
    s = Scroll(23); L = Layer('clue_paper_c', 'bowls', 2.6, 43, 4); s.add(ink(L, (.0, .75), .3, line=1.5, lw=2.2), L.a, 1.)
    L = Layer('clue_paper_c', 'dog', 2.6, 44, 4); s.add(ink(L, (.10, 1.05), .5, line=1.5, lw=2.2, cun=.2), L.a, 1.); u, v = plane(P['dog']); on = (u > 0) & (u < 1) & (v > 0) & (v < 1); m = zi('犬', (u - .30) / .40, (v - .02) / .94, 1.15) * on; s.red = np.maximum(s.red, m * 1.3); s.d *= 1 - .85 * m; s.write('clue_paper_c', cut=CUT)
# ---------- 卷2 ----------
@paint
def corpse_1(P):
    s = Scroll(31); s.wash((.62 + .35 * fbm(300, seed=311)) * ss(.10, .75, np.hypot((X - .5 * w) / 1.5, Y - .42 * h) / h) * ss(1.02, .62, T))
    L = Layer('corpse_1', 'hoop', 2.4, 51, 3); s.add(ink(L, (.12, .95), .4, line=1.2, lw=1.6), L.a, 1.)
    L = Layer('corpse_1', 'floor', 1.4, 52, 4); u, v = plane(P['floor']); n = 52; i, j = np.floor(u * n), np.floor(v * n / 2); fu, fv = u * n - i, v * n / 2 - j; over = (i + j) % 2 < 1
    ch = np.zeros_like(u); jx, jy = (fbm(26, seed=314) - .5) * .012, (fbm(26, seed=315) - .5) * .012
    for k, c in enumerate('沉水'): ch = np.maximum(ch, zi(c, (u + jx - .5 * k) / .5 * 1.04 - .02, v + jy, 1.0))
    e = np.where(over, np.maximum(np.abs(fv - .5), .82 * np.abs(fu - .5)), np.maximum(np.abs(fu - .5), .82 * np.abs(fv - .5))) * 2; d = .10 + .16 * (~over) + .55 * ss(.70, .98, e) + .10 * fbm(60, seed=313)
    ch = blur(ch.astype(np.float32), 1.2); on = ss(.35, .62, ch); rim = on * ss(.98, .70, ch); tuck = ((i + 3 * j) % 7 == 0) * ss(.98, .80, e) * ss(.7, .95, ch); st = (u * n * 3 + v * n * 1.4) % 1   # 深篾：边上一道浓墨，身上顺着走的细丝；隔几格从浅篾底下穿过去
    dk = 1.02 + .55 * rim + .28 * ss(.30, .08, np.abs(st - .5)) + .18 * fbm(14, seed=316); d = d * (1 - on) + on * (dk * (1 - .72 * tuck) + .10 * tuck); d = d + .55 * ss(.75, .25, L.light); s.add(blur(d.astype(np.float32), 1.0) * L.a, L.a, 1.)
    L = Layer('corpse_1', 'wall', 1.6, 53, 2); s.add(ink(L, (.10, 1.25), .3, line=.9, lw=1.1), L.a, 1.)
    L = Layer('corpse_1', 'rim', 1.6, 54, 2); s.add(ink(L, (.05, .95), .5, line=1.3, lw=1.5), L.a, 1.); s.write('corpse_1')
@paint
def corpse_2(P):
    s = Scroll(32); cloud = fbm(640, 170, 321, 5); s.wash((.10 + .34 * ss(.6, 0, T)) * (1 - .6 * ss(.45, .7, cloud))); b = P['bug'][0]; s.d *= 1 - .7 * np.exp(-(np.hypot(X - b[0] * w, Y - b[1] * h) / h / .34) ** 2)
    L = Layer('corpse_2', 'hill', 4, 61, 6); s.add(ink(L, (.05, .50), .3, line=.7, lw=1.6, cun=.3), L.a, .95, mist(.66, .84, 322))
    L = Layer('corpse_2', 'boy', 1.2, 62, 2); s.add(ink(L, (.20, 1.15), .5, line=1.1, lw=1.1), L.a, 1.)
    L = Layer('corpse_2', 'tree', 3.4, 63, 5); s.add(ink(L, (.34, 1.25), .3, line=1.2, lw=2.6, cun=.6, cun_dir=(12, 150)), L.a, 1., mist(.78, 1.0, 323))
    L = Layer('corpse_2', 'husk', 1.8, 64, 4); s.add(ink(L, (.35, 1.25), .3, line=1.3, lw=2.2), L.a, 1.)
    L = Layer('corpse_2', 'wing', 1.4, 66, 5); s.add(.04 * L.a, L.a, .80); L = Layer('corpse_2', 'vein', 1.4, 67, 2); s.d = np.maximum(s.d, .95 * blur(L.a, .8))
    L = Layer('corpse_2', 'bug', 1.6, 65, 4); s.add(ink(L, (.0, .62), .3, line=1.4, lw=2.4), L.a, 1.)
    for n in ('ring', 'eye'): L = Layer('corpse_2', n, 1.2, 68, 2); s.d = np.maximum(s.d, 1.3 * blur(L.a, .8))
    s.write('corpse_2')
@paint
def corpse_3(P):
    s = Scroll(33); s.wash((.30 + .30 * fbm(420, 160, 331)) * ss(.02, .9, U) * ss(.80, .30, T)); L = Layer('corpse_3', 'ground', 3, 71, 6); s.wash(.55 * ss(.62, .25, L.light) * L.a * ss(.95, .7, T))
    for i in range(9):   # 空壳：只留一圈线、一层薄墨；越往后越浓，最后一个是实的
        k = i / 8; L = Layer('corpse_3', f'h{i}', 1.6, 72 + i, 3); s.add(ink(L, (.0, .38 + .30 * k) if i < 8 else (.55, 1.6), .35, line=1.1 + .2 * k, lw=1.3), L.a, .97)
    s.write('corpse_3')
@paint
def corpse_4(P):
    s = Scroll(34); cloud = fbm(700, 170, 341, 5); s.wash((.25 + .55 * ss(.75, 0, T)) * (1 - .45 * ss(.45, .7, cloud)) * ss(1., .8, T) * (.85 + .3 * fbm(300, seed=342)))
    g = P['gate'][0]; L = Layer('corpse_4', 'gate', 2.2, 81, 3); s.add(ink(L, (.02, .80), .5, line=1.1, lw=1.4), L.a, .95, 1 - ss(g[1] - .05, g[1] + .02, T + .05 * (fbm(200, 60, 343) - .5)))
    L = Layer('corpse_4', 'ridge', 4, 82, 6); s.add(ink(L, (.10, .70), .2, line=.8, lw=1.6, cun=.35), L.a, .95, mist(.62, .82, 344)); L = Layer('corpse_4', 'lamps', 1.2, 83, 2); s.add(ink(L, (.75, 1.3), .3, line=1., lw=.9), L.a, 1., mist(.66, .84, 344))
    for i, (x, y, z) in enumerate(P['lamp']):   # 灯刚灭，各剩一缕烟
        t = (y * h - Y) / (.10 * h); c = x * w + (np.sin(t * 5 + i) * 9 * t + 14 * t) * SS; s.d = np.maximum(s.d * 1., s.d * (1 - .55 * ss(3.4 * SS * (1 + 1.5 * t), 0, np.abs(X - c)) * ss(0, .1, t) * ss(1, .3, t)))
        s.d *= 1 - .55 * ss(3.4 * SS * (1 + 1.5 * np.clip(t, 0, 1)), 0, np.abs(X - c)) * ss(0, .1, t) * ss(1, .3, t)
    L = Layer('corpse_4', 'cliff', 3, 84, 5); s.add(ink(L, (.05, 1.0), .3, line=1.1, lw=1.8, cun=.5), L.a, .97, mist(.76, .98, 345))
    L = Layer('corpse_4', 'book', 1.2, 85, 2); s.add(ink(L, (.0, .5), .6, line=1.4, lw=1.4), L.a, 1.)
    L = Layer('corpse_4', 'man', 1.6, 86, 3); s.add(ink(L, (.70, 1.6), .5, line=1.2, lw=1.2, pool=.1), L.a, 1.); s.write('corpse_4')
# ---------- 谜案一 ----------
@paint
def paper_1(P):
    s = Scroll(41); l = P['lamp'][0]; q = np.hypot((X - l[0] * w) / 1.35, Y - (l[1] - .12) * h) / h; q = q * (1 + (fbm(200, seed=411) - .5) * .4); s.wash((.85 + .35 * fbm(280, seed=412)) * ss(.22, .72, q) * ss(1.03, .72, T))
    for n, a, k in (('mother', (.06, 1.05), 0), ('girl', (.0, .42), 1), ('table', (.05, 1.0), 2)): L = Layer('paper_1', n, 1.6, 91 + k, 3 if k else 4); s.add(ink(L, a, .6, line=1.2, lw=1.5), L.a, .98, mist(.72, .88, 413))
    L = Layer('paper_1', 'brush', .8, 95, 1); s.add(ink(L, (.8, 1.5), .4, line=1.2, lw=1.1), L.a, 1.); s.lamp(l[0], l[1], 17, 1.); e = P['eye'][0]; s.lamp(e[0], e[1], 6, 1.); s.write('paper_1')
def rain(s, seed, n=420, k=.5):
    """雨：斜着的淡笔飞白，近的长、远的短"""
    R = np.random.RandomState(seed); m = np.zeros((h, w), np.float32)
    for _ in range(n):
        t = R.rand(); L_ = int((40 + 130 * t * t) * SS); x, y = R.uniform(0, w + 80), R.uniform(-.1, .85) * h; i = np.arange(L_); a, b = (x - i * .16).astype(int), (y + i).astype(int); ok = (a > 1) & (a < w - 2) & (b > 0) & (b < h); v = np.sin(np.pi * i / L_)[ok] * (.35 + .65 * t); m[b[ok], a[ok]] = np.maximum(m[b[ok], a[ok]], v)
    m = np.clip(blur(m, .9) * 2.2, 0, 1) * k; s.d = s.d * (1 - .75 * m) + .10 * m
@paint
def paper_2(P):
    s = Scroll(42); cloud = fbm(700, 150, 421, 5); s.wash((.55 + .45 * ss(.55, 0, T)) * (1 - .4 * ss(.45, .7, cloud)) * (.85 + .3 * fbm(260, seed=422)) * ss(1.02, .8, T)); veil = 1 - .6 * ss(.52, .72, fbm(420, 90, 423, 4))
    L = Layer('paper_2', 'road', 3, 101, 5); s.add(ink(L, (.12, .95), .3, line=.8, lw=1.4, cun=.45), L.a, .95, mist(.66, .92, 424) * veil)
    L = Layer('paper_2', 'crowd', 1, 102, 2); s.add(ink(L, (.75, 1.5), .3, line=1., lw=.9, fine=False), L.a, 1.)
    L = Layer('paper_2', 'wing', 1.4, 106, 3); s.add(.42 * L.a, L.a, .62); L = Layer('paper_2', 'vein', 1.2, 107, 2); s.d = np.maximum(s.d, 1.2 * blur(L.a, .8))
    L = Layer('paper_2', 'shade', 1.6, 108, 3); s.add(1.6 * L.a, L.a, 1.); f = P['fire'][0]; s.lamp(f[0], f[1], 13, 1.)
    rain(s, 425)
    L = Layer('paper_2', 'eave', 2, 103, 3); s.add(ink(L, (.55, 1.6), .3, line=1.2, lw=1.6), L.a, 1., mist(.78, 1.0, 426))
    L = Layer('paper_2', 'girl', 1.4, 104, 3); s.add(ink(L, (.0, .85), .6, line=1.3, lw=1.6), L.a, 1.)
    L = Layer('paper_2', 'brolly', 1.6, 105, 3); s.add(ink(L, (.05, .95), .35, line=1.4, lw=1.8), L.a, 1.); s.write('paper_2')
# ---------- 幕二 ----------
def lay(s, shot, seed, *rows):
    """一层层落墨：(层, (亮墨,暗墨), 其余 ink 参数)；k/wob/a/cover 另取"""
    for i, (n, w_, o) in enumerate(rows): o = dict(o); f = o.pop('a', 1.); L = Layer(shot, n, o.pop('wob', 1.6), seed + i, o.pop('k', 3)); hide(L, shot, o.pop('hid', ())); s.add(ink(L, w_, o.pop('base', .45), **o) * getattr(L, 'keep', 1.), L.a, o.pop('cover', .98), f)
def hide(L, shot, names):
    """被别层挡住的地方不画(浸在水下的墙、屋后的灯)"""
    for n in names: q = Layer(shot, n, 1.6, L.seed, 1); b = q.a * (q.z < L.z - .02); L.keep = getattr(L, 'keep', 1.) * (lambda v, o: (v + 1e-4) / (v + o + 1e-4))(blur(L.a * (1 - b), 3), blur(L.a * b, 3))
    if names: L.a = L.a * L.keep
    return L
def night(s, seed, k=(.35, .5), hole=None):
    c = fbm(700, 170, seed, 5); m = (k[0] + k[1] * ss(.7, 0, T)) * (1 - .45 * ss(.45, .7, c)) * (.85 + .3 * fbm(280, seed=seed + 1)) * ss(1.02, .74, T)
    if hole: m = m * ss(hole[2] * .35, hole[2], np.hypot((X - hole[0] * w) / 1.35, Y - hole[1] * h) / h * (1 + (fbm(200, seed=seed + 2) - .5) * .4))
    s.wash(m)
def flow(s, L, k=.35, seed=9, cx=7, cy=150):
    """水纹：顺着法线走的长条干笔"""
    q = Y + L.n[..., 1] * 60 + (fbm(200, seed=seed + 4) - .5) * 40; st = samp(fbm(cy, cx, seed, 3), X + L.n[..., 0] * 60, h - 1 - np.abs(h - 1 - np.abs(q))); s.d = s.d + k * ss(.55, .72, st) * L.a
@paint
def sunk_1(P):
    s = Scroll(51); night(s, 511, (.55, .5)); far = .9 * mist(.80, .99, 514)
    lay(s, 'sunk_1', 511, ('peak', (.25, .9), dict(k=7, wob=5, line=.6, lw=1.6, cun=.3, a=.55)), ('ground', (.20, .80), dict(k=7, line=0, a=.35 + .65 * ss(.07, .30, T + .05 * (fbm(260, 60, 515) - .5)))), ('bed', (.0, .08), dict(line=.6, lw=1.0, k=5, a=.7)), ('water', (1.05, 1.5), dict(line=1., lw=1.3, k=4, a=ss(.09, .26, T + .05 * (fbm(200, 60, 516) - .5)))))
    L = Layer('sunk_1', 'line', 1., 520, 1); s.d *= 1 - .62 * blur(L.a, .5) * ss(.10, .24, T)
    lay(s, 'sunk_1', 522, ('wall', (.30, 1.05), dict(line=1., lw=1.2)), ('gate', (.12, 1.15), dict(line=1.2, lw=1.4)), ('town', (.20, 1.25), dict(line=1., lw=1.1, a=far)))
    B = Layer('sunk_1', 'town', 0, 1, 1)
    for i, (x, y, z) in enumerate(P['lamp']):   # 直棂窗：只有竖棂，不画十字
        j_, i_ = int(np.clip(y, 0, .99) * h), int(np.clip(x, 0, .999) * w)
        if B.z[j_, i_] > z - .7: f = 1.18 * w / z; k = -.22 if i == len(P['lamp']) - 1 else .35; y += .42 * f / h * (6 <= i <= 9); du, dv = (X - x * w) / f, (Y - y * h) / f + k * (X - x * w) / f; m = ss(.32, .28, np.abs(du)) * ss(.27, .23, np.abs(dv)) * (1 - .7 * ss(.022, .012, np.abs((du / .105 + .5) % 1 - .5) * .105)); s.d *= 1 - .92 * m; g = np.exp(-(du ** 2 + dv ** 2) / .62 ** 2); s.warm = np.maximum(s.warm, np.maximum(.95 * m, .42 * g)); s.d *= 1 - .25 * g
    o = P['out'][0]; steam(s, o[0], o[1], .35); s.write('sunk_1')
@paint
def sunk_2(P):
    s = Scroll(52); night(s, 521, (.40, .55)); lay(s, 'sunk_2', 521, ('far', (.16, .75), dict(line=.8, lw=1.1, a=.8, hid=['water'])))
    L = Layer('sunk_2', 'water', 2, 522, 6); f = ss(.36, .46, T); s.add((.34 + .30 * ss(.6, .3, L.light)) * L.a * (1 - .5 * ss(.65, .95, T)), L.a, .9, f); r = fbm(260, 6, 523, 3); s.d += .22 * ss(.55, .7, r) * L.a * f * ss(1., .7, T); s.d *= 1 - .4 * ss(.60, .72, fbm(300, 5, 524, 3)) * L.a * f
    lay(s, 'sunk_2', 525, ('near', (.10, 1.25), dict(line=1.2, lw=1.7, cun=.25, hid=['water'])), ('lamp', (.0, .30), dict(line=1.1, lw=1.2, hid=['near', 'far', 'water'])))
    G = hide(Layer('sunk_2', 'lamp', 1.6, 526, 3), 'sunk_2', ('near', 'far', 'water')); s.warm = np.maximum(s.warm, .62 * G.a * (.8 + .4 * fbm(40, seed=528))); lay(s, 'sunk_2', 529, ('rib', (.75, 1.25), dict(line=.4, lw=.8, k=1, hid=['near', 'far', 'water', 'lamp'])))
    B = [Layer('sunk_2', n, 0, 1, 1) for n in ('near', 'far')]
    for x, y, z in P['lamp']:
        j_, i_ = int(y * h), int(np.clip(x, 0, .999) * w)
        if any(b.a[j_, i_] > .5 and b.z[j_, i_] < z - .1 for b in B): continue
        k = 60 / max(z, 1); s.lamp(x, y, 4.2 * k, .62); s.warm = np.maximum(s.warm, .5 * np.exp(-((X - x * w) / (3.4 * k * SS)) ** 2) * ss(y, y + .015, T) * ss(y + .013 * k, y + .01, T) * ss(.35, .6, fbm(60, 5, 527, 2)))
    s.write('sunk_2')
@paint
def sunk_3(P):
    s = Scroll(53); m = P['lamp'][0]; night(s, 531, (.50, .5), (m[0], m[1], .5)); lay(s, 'sunk_3', 531, ('far', (.25, .8), dict(line=.7, lw=1.2, a=.7 * ss(.45, .35, T), hid=['water'])), ('dry', (.04, .80), dict(line=1.1, lw=1.5, hid=['water'])))
    L = Layer('sunk_3', 'water', 2.4, 534, 5); s.add(ink(L, (.10, 1.0), .2, line=1.3, lw=2.), L.a, .97, mist(.84, 1., 535)); flow(s, L, .5 * ss(26, 9, L.z), 536, 6, 170)
    lay(s, 'sunk_3', 537, ('man', (.55, 1.5), dict(line=1.2, lw=1.4)), ('tail', (.0, .25), dict(line=1.2, lw=1.2)), ('lamp', (.0, .3), dict(line=1.2, lw=1.1))); s.lamp(m[0], m[1], 15, 1.); s.write('sunk_3')
@paint
def infant_1(P):
    s = Scroll(54); s.wash((.5 + .5 * fbm(300, seed=541)) * ss(.62, .1, T) * ss(.05, .75, np.hypot((X - .45 * w) / 1.6, Y - .5 * h) / h + .3)); lay(s, 'infant_1', 541, ('floor', (.02, .55), dict(line=0, k=6, a=mist(.70, .9, 542))), ('back', (.70, 1.35), dict(line=1., lw=1.2)), ('bk0', (.05, 1.0), dict(line=1., lw=1.1)), ('bk0_b', (.0, .35), dict(line=1.2, lw=1.4)), ('bk', (.05, 1.0), dict(line=1.1, lw=1.2)), ('bk_b', (.0, .35), dict(line=1.2, lw=1.4)), ('man', (.45, 1.5), dict(line=1.2, lw=1.5)), ('woman', (.0, .70), dict(line=1.3, lw=1.6, hid=['floor'])))
    lay(s, 'infant_1', 549, ('gold', (.0, .5), dict(line=1.4, lw=1.5, wob=.8, k=1))); s.write('infant_1')
@paint
def infant_2(P):
    s = Scroll(55); g = P['slit'][4]; s.wash(.55 + .4 * fbm(300, seed=551)); lay(s, 'infant_2', 551, ('wall', (.75, 1.1), dict(line=.6, k=6)), ('floor', (.30, .95), dict(line=0, k=6)), ('door', (.60, 1.5), dict(line=1.2, lw=1.6, cun=.4, cun_dir=(8, 160))))
    s.d *= 1 - .0 * T; s0 = P['seam']; y0 = s0[4][1]; x0, x1 = s0[0][0], s0[-1][0]; j = (fbm(60, seed=553) - .5) * .02; m = ss(x0 - .02, x0 + .01, U) * ss(x1 + .02, x1 - .01, U); band = np.exp(-(np.clip(np.abs(T - y0 + j * .2) - .004, 0, 1) / .010) ** 2) * m; spill = ss(y0 - .005, y0 + .01, T) * np.exp(-np.clip(T - y0, 0, 1) / .085) * m * (.7 + .6 * (fbm(50, 260, 554) - .5)); xs = P['slit'][4][0]; ya, yb = P['slit'][-1][1], P['slit'][0][1]; sl = np.exp(-((U - xs + j * .1) / .0035) ** 2) * ss(ya, ya + .03, T) * ss(yb + .02, yb, T); gl = np.exp(-((U - xs) / .03) ** 2) * ss(ya, ya + .1, T) * .35
    f = np.clip(band + .75 * spill + sl, 0, 1); s.d *= 1 - .92 * f; s.warm = np.maximum(s.warm, np.clip(.95 * (band + sl) + .8 * spill + gl, 0, 1.05))
    k = dict(line=1.3, lw=1.6); W0 = Layer('infant_2', 'woman', 1.6, 555, 3); s.warm *= (1 - blur(W0.a, .8)) * (1 - blur(Layer('infant_2', 'fist', .6, 555, 1).a, .8)); lay(s, 'infant_2', 555, ('woman', (.0, .80), k), ('gold', (.0, .5), dict(line=1.4, lw=1.4, wob=.8, k=1)), ('fist', (.0, .55), dict(line=1.2, lw=1.2, wob=.6, k=1))); s.d = s.d * ss(1.02, .86, T); s.warm *= ss(1.0, .84, T); s.write('infant_2')
@paint
def infant_3(P):
    s = Scroll(56); m = P['lamp'][0]; night(s, 561, (.55, .35), (m[0] - .08, m[1], .75)); lay(s, 'infant_3', 561, ('nine', (.08, .95), dict(line=1., lw=1.1, a=.9)), ('woman', (.0, .75), dict(line=1.3, lw=1.6, a=mist(.80, .95, 562))), ('man', (.45, 1.45), dict(line=1.2, lw=1.5, a=mist(.80, .95, 562))), ('tail', (.0, .25), dict(line=1.2, lw=1.2)), ('give', (.0, .85), dict(line=1.3, lw=1.5)), ('lamp', (.0, .3), dict(line=1.2, lw=1.1))); s.lamp(m[0], m[1], 14, 1.); s.write('infant_3')
@paint
def infant_4(P):
    s = Scroll(57); f = P['fire'][0]; night(s, 571, (.60, .45), (f[0], f[1], .55)); lay(s, 'infant_4', 571, ('gate', (.30, 1.0), dict(line=.9, lw=1.4, a=.8)), ('snow', (.0, .42), dict(line=.8, lw=1.6, k=6, a=mist(.86, 1., 572))), ('bk', (.05, 1.0), dict(line=1.2, lw=1.4)), ('bk_b', (.0, .30), dict(line=1.3, lw=1.5)), ('man', (.45, 1.45), dict(line=1.2, lw=1.5)), ('tail', (.0, .25), dict(line=1.2, lw=1.2))); s.lamp(f[0], f[1], 17, 1.)
    R = np.random.RandomState(573); m = np.zeros((h, w), np.float32)
    for _ in range(520):
        x, y, r = R.randint(10, w - 10), int(R.uniform(0, .86) * h) + 8, R.uniform(1.2, 4.4) ** 1.; k = int(r * 2) + 2; yy, xx = np.mgrid[-k:k + 1, -k:k + 1]; y0 = max(k, min(h - k - 1, y)); x0 = max(k, min(w - k - 1, x)); m[y0 - k:y0 + k + 1, x0 - k:x0 + k + 1] = np.maximum(m[y0 - k:y0 + k + 1, x0 - k:x0 + k + 1], ss(r + .8, r - .8, np.hypot(xx, yy)))
    s.d *= 1 - .85 * m * (1 - np.exp(-(np.hypot(X - f[0] * w, Y - f[1] * h) / h / .06) ** 2)); s.write('infant_4')
# ---------- 幕间、谜案二 ----------
def stroke(s, p, r, d=1.2):
    """一笔：眉、眼、嘴"""
    for a, b in zip(p, p[1:]): ax, ay, bx, by = a[0] * w, a[1] * h, b[0] * w, b[1] * h; t = np.clip(((X - ax) * (bx - ax) + (Y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 + 1e-6), 0, 1); s.d = np.maximum(s.d, d * ss(r + 1, r - 1, np.hypot(X - ax - (bx - ax) * t, Y - ay - (by - ay) * t)))
def steam(s, x, y, k=1., seed=5):
    """一盏热茶的白气：两股，越往上越散"""
    for i in (0, 1): t = (y * h - Y) / (.17 * h * k); c = x * w + (np.sin(t * 6 + i * 2.4 + seed) * 13 * t + (i - .5) * 10) * SS * k; m = ss(8 * SS * k * (.45 + 1.4 * np.clip(t, 0, 1)), 0, np.abs(X - c)) * ss(0, .12, t) * ss(1, .35, t); s.d *= 1 - .8 * m
def water(s, shot, seed, tone=(.30, .30), far=.36, k=.3, near=1.):
    """平水：近淡远浓，几道横笔"""
    L = Layer(shot, 'water', 2, seed, 6); f = ss(far, far + .10, T); s.add((tone[0] + tone[1] * ss(.6, .3, L.light)) * L.a * (1 - .5 * ss(.65, .95, T)), L.a, .92, f); r = fbm(260, 6, seed + 1, 3); s.d += k * ss(.55, .7, r) * L.a * f * ss(near, .7, T); s.d *= 1 - .45 * ss(.60, .72, fbm(300, 5, seed + 2, 3)) * L.a * f
def leave(s, shot, seed):
    night(s, seed, (.42, .5)); lay(s, shot, seed, ('gate', (.22, .85), dict(line=.8, lw=1.2, a=.8 * mist(.52, .66, seed + 1))), ('tree', (.30, 1.35), dict(line=1.1, lw=1.7, cun=.35, a=mist(.66, .86, seed + 2))), ('floor', (.10, .75), dict(line=0, k=6, a=ss(.50, .62, T) * mist(.80, 1., seed + 3))), ('stool', (.05, 1.0), dict(line=1.3, lw=1.6)), ('table', (.05, 1.0), dict(line=1.3, lw=1.6)))
@paint
def leave_1(P):
    s = Scroll(61); leave(s, 'leave_1', 611); lay(s, 'leave_1', 617, ('man', (.85, 1.5), dict(line=1., lw=1.)), ('tail', (.0, .25), dict(line=.8, lw=.8))); c = P['cup'][0]; steam(s, c[0], c[1]); s.write('leave_1')
@paint
def leave_2(P):
    s = Scroll(62); leave(s, 'leave_2', 611); r = ss(.60, .74, fbm(240, 14, 625, 3)) * ss(.58, .68, T) * ss(.86, .76, T); s.d *= 1 - .75 * r; lay(s, 'leave_2', 627, ('man', (.50, 1.55), dict(line=1.2, lw=1.5, hid=['floor']))); c = P['cup'][0]; steam(s, c[0], c[1], .6); s.write('leave_2')
@paint
def tag_1(P):
    s = Scroll(63); night(s, 631, (.45, .45)); water(s, 'tag_1', 632, (.30, .35), .40, .42); g = ['water']
    lay(s, 'tag_1', 635, ('boat', (.15, 1.25), dict(line=1.2, lw=1.6, hid=g)), ('crowd', (.25, 1.2), dict(line=1., lw=1.2, hid=['boat', 'water'])), ('man', (.70, 1.5), dict(line=1.2, lw=1.4, hid=['boat'])), ('dock', (.10, 1.1), dict(line=1.1, lw=1.5, cun=.3, hid=g)), ('rope', (.05, .9), dict(line=1.3, lw=1.3)), ('foot', (.0, .25), dict(line=1.4, lw=1.4, wob=1.)), ('woman', (.0, .70), dict(line=1.3, lw=1.6)), ('scarf', (.40, 1.3), dict(line=1.2, lw=1.3)))
    s.d *= ss(1.03, .88, T); s.write('tag_1')
@paint
def tag_2(P):
    s = Scroll(64); night(s, 641, (.50, .45)); water(s, 'tag_2', 642, (.32, .35), .29, .42); g = ['water']; lay(s, 'tag_2', 645, ('boat', (.7, 1.3), dict(line=.8, lw=.9, hid=g)), ('post', (.30, 1.35), dict(line=1.2, lw=1.8, cun=.5, cun_dir=(10, 160), hid=g))); L = Layer('tag_2', 'cut', .8, 647, 1); s.d *= 1 - .92 * np.clip(blur(L.a, .8) * 1.3, 0, 1); lay(s, 'tag_2', 648, ('woman', (.0, .75), dict(line=1.3, lw=1.7, hid=g)), ('scarf', (.40, 1.3), dict(line=1.2, lw=1.4)), ('knife', (.0, .6), dict(line=1.3, lw=1.2, wob=.8, k=1)))
    l = P['lamp'][0]; s.lamp(l[0], l[1], 6, 1.); s.warm = np.maximum(s.warm, .6 * np.exp(-((X - l[0] * w) / (5 * SS)) ** 2) * ss(l[1] + .02, l[1] + .03, T) * ss(l[1] + .12, l[1] + .05, T) * ss(.4, .6, fbm(60, 5, 649, 2))); s.d *= ss(1.03, .88, T); s.write('tag_2')
@paint
def clue_tag_a(P):
    s = Scroll(65); lay(s, 'clue_tag_a', 651, ('oar', (.10, .95), dict(line=1.5, lw=2.2, wob=2.2, cun=.35, cun_dir=(60, 8)))); L = Layer('clue_tag_a', 'cut', 1., 652, 1); s.d = np.maximum(s.d, 1.6 * np.clip(blur(L.a, .8) * 1.4, 0, 1)); L = Layer('clue_tag_a', 'last', 1., 652, 1); m = np.clip(blur(L.a, 1.6) * 2.2, 0, 1); s.d *= 1 - .9 * m; s.red = np.maximum(s.red, m * 1.4); s.write('clue_tag_a', cut=CUT)
@paint
def clue_tag_b(P):
    s = Scroll(66); lay(s, 'clue_tag_b', 661, ('page', (.0, .75), dict(line=1.4, lw=2.0, wob=2.4, k=4, base=.25))); a = Layer('clue_tag_b', 'page', 2.4, 661, 4).a; st = fbm(210, seed=664); s.d += (.13 * ss(.60, .64, st) * ss(.85, .64, st) + .20 * ss(.022, .0, np.abs(st - .63))) * a   # 水渍
    u, v = plane(P['p']); on = (u > 0) & (u < 1) & (v > 0) & (v < 1); R = np.random.RandomState(8); n = 6; s.d += on * .20 * ss(.009, .004, np.abs((u * n) % 1 - .02) / n)
    for c, who in enumerate(('吴三', '王木匠', '李二', '孙家嫂', '赵大')):   # 自右往左：人人两文，只末行没名字、不收钱
        for i, ch in enumerate(who + ' ' * (4 - len(who)) + '两文'):
            if ch != ' ': s.d = np.maximum(s.d, zi(ch, (u - (c + 1.5) / n + .058) / .120, (v - .045 - .155 * i) / .140, .92) * on * R.uniform(.75, .95) * (1 - .3 * ss(.5, .62, st)))
    for i, ch in enumerate('不收钱'): s.red = np.maximum(s.red, zi(ch, (u + .015) / .165, (v - .30 - .22 * i) / .20, 1.05) * (v > 0) * (v < 1) * (u > -.03) * 1.3)
    lay(s, 'clue_tag_b', 668, ('sew', (.7, 1.3), dict(line=1., lw=1.))); s.write('clue_tag_b', cut=CUT)
@paint
def clue_tag_c(P):
    s = Scroll(67); lay(s, 'clue_tag_c', 671, ('rope', (.32, 1.2), dict(line=1.2, lw=1.2)), ('shoe', (.12, 1.05), dict(line=1.5, lw=2.0))); L = Layer('clue_tag_c', 'flower', 1.2, 673, 2); m = blur(L.a, .8); s.d *= 1 - .85 * m; s.red = np.maximum(s.red, m * 1.2); s.d = np.maximum(s.d, .5 * blur(L.edges(), 1.) * m); s.write('clue_tag_c', cut=CUT)
# ---------- 幕三结局 ----------
def stool_end(P):
    s = Scroll(91); me, c = P['me'][0], P['cup'][0]; night(s, 911, (.46, .50), (me[0] + .05, .62, .60)); lay(s, 'stool', 912, ('gate', (.10, .60), dict(line=1.1, lw=1.3, a=.95)), ('tree', (.30, 1.0), dict(line=1., lw=1.5)))
    q = np.hypot((X / w - me[0] - .06) * 1.25, (Y / h - .74) * 1.5); L = Layer('stool', 'floor', 2, 915, 6); s.add(.05 + .34 * ss(.75, .35, L.light) + .62 * ss(.20, .78, q) * (.8 + .4 * fbm(260, 60, 916)), L.a, .95)   # 灯只照这一小圈，再外头是夜
    lay(s, 'stool', 917, ('cord', (1., 1.4), dict(line=.5, lw=.8, wob=1., k=1)), ('lamp', (.0, .35), dict(line=1.1, lw=1.2, wob=1.))); s.warm += .13 * ss(.62, .05, q) + .10 * ss(.30, .0, np.hypot((X / w - me[0]) * 1.3, Y / h - .30)); [s.lamp(x, y, 17, .95) for x, y, _ in P['lamp']]; [s.lamp(x, y, 7, .75) for x, y, _ in P['far']]
    b = sum(Layer('stool', n, 1.2, 921, 1).a for n in ('man', 'coat', 'face', 'hair')); s.glow *= 1 - np.clip(b, 0, 1); s.warm *= 1 - .75 * np.clip(b, 0, 1)   # 灯在身后
    lay(s, 'stool', 921, ('stool', (.05, .9), dict(line=1.2, lw=1.4)), ('table', (.0, .85), dict(line=1.2, lw=1.5)), ('man', (.12, 1.35), dict(line=1.2, lw=1.5, wob=1.2, hid=['table'])), ('coat', (.56, 1.05), dict(line=1.4, lw=1.7, wob=1.2, k=6, five=.35, dry=0, base=.25, hid=['man', 'table', 'face'])), ('seam', (1.3, 1.6), dict(line=0, k=1, hid=['coat', 'man'])), ('edge', (.0, .32), dict(line=1.1, lw=1.1, wob=.8, k=1, hid=['man', 'coat', 'face'])), ('face', (.0, .30), dict(line=1.3, lw=1.3, wob=.8, k=2, hid=['man', 'hair', 'coat', 'edge'])), ('hair', (.62, 1.55), dict(line=1.1, lw=1.4, wob=1., k=3, hid=['man', 'face'])), ('tie', (.0, .3), dict(line=1.1, lw=1., wob=.8, k=1, hid=['man', 'hair'])), ('bowl', (.0, .75), dict(line=1.3, lw=1.4, wob=1.)), ('noodle', (.0, .55), dict(line=1.1, lw=.9, wob=.6, k=1)))
    stroke(s, P['eye'], 3.4, 1.25); stroke(s, P['brow'], 2.2, .85); steam(s, c[0], c[1], 1.9); s.write('stool')
PAINT['stool'] = stool_end
@paint
def names_3(P):
    s = Scroll(93); cl = fbm(640, 130, 931, 5); s.wash(.16 * ss(.42, 0, T) * (1 - .9 * ss(.42, .60, cl))); [s.add(k * (np.exp(-(Y / h - y - e * (fbm(c, seed=932 + i)[600] - .5)) / .13) * ss(-.004, .004, Y / h - y - e * (fbm(c, seed=932 + i)[600] - .5))), ss(-.004, .004, Y / h - y - e * (fbm(c, seed=932 + i)[600] - .5)), .8) for i, (y, e, c, k) in enumerate(((.24, .20, 760, .16), (.33, .14, 520, .24)))]   # 两道远山，只有淡墨
    L = Layer('names_3', 'hill', 3, 934, 7); s.add(ink(L, (.0, .30), .3, line=.55, lw=1.6, cun=.10, fine=False) + .10 * ss(.5, .7, fbm(300, 40, 935)) * L.a, L.a, 1., 1 - .45 * ss(.86, 1., T))
    lay(s, 'names_3', 936, ('flock', (.0, .38), dict(line=1.1, lw=1.1, wob=1.2, k=2)), ('flock_d', (.95, 1.4), dict(line=.4, lw=.8, wob=1.2, k=1)), ('boy', (.10, 1.05), dict(line=1.2, lw=1.4)), ('whip', (.9, 1.3), dict(line=.6, lw=.9, wob=1., k=1)), ('crown', (.55, 1.45), dict(line=1.1, lw=1.5)), ('trim', (.0, .55), dict(line=1.1, lw=1.1, wob=1., k=1)), ('grass', (.22, .55), dict(line=.4, lw=.8, wob=1., k=1, a=1 - .7 * ss(.80, .98, T))))
    [s.lamp(x, y, 7, .5) for x, y, _ in P['gold']]; s.write('names_3')
def dots(s, pts, r=(1.6, 3.4), k=.9, seed=1):
    """名字：一粒粒小光点"""
    R = np.random.RandomState(seed); [s.lamp(x, y, R.uniform(*r), k * R.uniform(.6, 1.)) for x, y, _ in pts if .01 < x < .99 and .01 < y < .97]
@paint
def names_1(P):
    s = Scroll(94); night(s, 941, (.72, .45), (.60, .36, .62)); lay(s, 'names_1', 942, ('floor', (.30, .80), dict(line=0, k=6, a=ss(.52, .66, T) * mist(.80, 1., 943))), ('hall', (.55, 1.25), dict(line=.6, lw=1.2, a=.8)), ('throne', (.40, 1.15), dict(line=.9, lw=1.3, a=mist(.66, .84, 946))), ('mass', (.95, 1.55), dict(line=1.1, lw=1.6, a=mist(.62, .80, 944))), ('mask', (.0, .55), dict(line=1.1, lw=1.1, wob=1., k=2, hid=['mass'], a=mist(.62, .78, 944))), ('hole', (1.2, 1.5), dict(line=0, wob=1., k=1, a=mist(.62, .78, 944))), ('peel', (.0, .45), dict(line=1.1, lw=1.1, wob=1., k=2)), ('peel_h', (1.2, 1.5), dict(line=0, wob=1., k=1)), ('desk', (.40, 1.3), dict(line=1.1, lw=1.5)), ('book', (.0, .85), dict(line=1.2, lw=1.4)), ('paper', (.0, .45), dict(line=1.2, lw=1.3, wob=1.2)), ('man', (.50, 1.55), dict(line=1.2, lw=1.6)))
    s.d *= ss(1.04, .86, T); dots(s, P['dot'], seed=945); s.write('names_1')
@paint
def names_2(P):
    s = Scroll(95); m = P['me'][0]; night(s, 951, (.80, .5), (.44, .46, .70)); lay(s, 'names_2', 952, ('hall', (.65, 1.25), dict(line=.5, lw=1.2, a=.7)), ('floor', (.10, .70), dict(line=0, k=6, a=ss(.55, .68, T) * mist(.82, 1., 953))), ('book', (.0, .95), dict(line=1.2, lw=1.4)), ('paper', (.0, .40), dict(line=1.1, lw=1.2)), ('man', (.30, 1.35), dict(line=1.2, lw=1.5, hid=['robe'])), ('robe', (.12, 1.10), dict(line=1.3, lw=1.7, k=4, fine=True)), ('hand', (.0, .30), dict(line=1.3, lw=1.3, wob=1., hid=['robe'])), ('collar', (.0, .30), dict(line=1.2, lw=1.2, wob=1., hid=['robe', 'man'])), ('tail', (.0, .25), dict(line=1.2, lw=1.2)))
    pool_ = '赵大李二孙嫂王木匠吴三文家马五六四月十女'; R = np.random.RandomState(955); g = np.zeros((h, w), np.float32)   # 一个个名字：越高越淡、越歪
    for i, (x, y, _) in enumerate(P['zi']):
        e = (i % 14) / 13; z_ = (15.5 + 5 * e) * SS; a = R.normal(0, .55) * e ** 1.4; dx, dy = X - x * w, Y - y * h; k = (np.abs(dx) < z_ * 1.5) & (np.abs(dy) < z_ * 1.5)
        if not k.any(): continue
        q_, r_ = (dx[k] * np.cos(a) + dy[k] * np.sin(a)) / z_ / 1.9 + .5, (-dx[k] * np.sin(a) + dy[k] * np.cos(a)) / z_ / 1.9 + .5; g[k] = np.maximum(g[k], zi(pool_[R.randint(len(pool_))], q_, r_, 1.15) * (q_ > 0) * (q_ < 1) * (r_ > 0) * (r_ < 1) * (1.05 - .45 * e))
    b = Layer('names_2', 'robe', 1.6, 957, 1).a; b = np.maximum(b, Layer('names_2', 'man', 1.6, 957, 1).a); g *= 1 - b; s.d = s.d * (1 - .8 * blur(g, 3)) + .35 * g; s.warm = np.maximum(s.warm, 1.25 * g + .35 * blur(g, 7)); dots(s, P['zi'][13::14], (1.6, 3.0), .9, 958); s.write('names_2')
@paint
def names_4(P):
    s = Scroll(96); f = P['face'][0]; night(s, 961, (.85, .45), (f[0], f[1], .80)); lay(s, 'names_4', 962, ('floor', (.18, .85), dict(line=0, k=6, a=ss(.60, .72, T) * mist(.84, 1., 963))), ('throne', (.60, 1.42), dict(line=1.1, lw=1.7, a=mist(.82, 1.0, 964))), ('trim', (.10, .95), dict(line=1.1, lw=1.3, wob=1.2, k=2, hid=['throne'], a=mist(.82, 1.0, 964))), ('plaque', (1.0, 1.4), dict(line=1., lw=1.3)))
    u, v = plane(P['zi']); on = (u > 0) & (u < 1) & (v > 0) & (v < 1); s.d *= 1 - .85 * np.maximum(zi('司', u / .44, v), zi('命', (u - .56) / .44, v)) * on
    L = Layer('names_4', 'mask', 1.2, 966, 3); s.add(ink(L, (.0, .62), .15, .55, line=1.5, lw=1.8), L.a, 1.); lay(s, 'names_4', 967, ('paper', (.02, .50), dict(line=1.1, lw=1.2, hid=['throne']))); s.write('names_4')
@paint
def cradle(P):
    s = Scroll(97); l = P['lamp'][0]; q = np.hypot((X - l[0] * w) / 1.5, Y - l[1] * h) / h * (1 + (fbm(220, seed=971) - .5) * .4); s.wash((.80 + .3 * fbm(280, seed=972)) * ss(.28, 1.05, q)); lay(s, 'cradle', 973, ('win', (1.15, 1.35), dict(line=.4)), ('frame', (.35, 1.0), dict(line=1., lw=1.3)), ('table', (.10, .95), dict(line=1.1, lw=1.5, a=mist(.86, 1., 974))), ('lampst', (.25, 1.1), dict(line=1.2, lw=1.4)), ('bk', (.08, 1.05), dict(line=1., lw=1.3)))
    L = Layer('cradle', 'bk', 1.6, 990, 1); u, v = plane(P['nine']); c = ss(.35, .62, blur(zi('九', u, v, 1.15).astype(np.float32), 1.2)) * L.a; st = (u * 34 + v * 9) % 1; s.d = s.d * (1 - c) + c * (1.12 + .35 * ss(.30, .08, np.abs(st - .5)) - .30 * (((v * 11) % 1) < .10))
    lay(s, 'cradle', 991, ('rim', (.0, .95), dict(line=1.2, lw=1.4))); f = ['bk', 'rim']; lay(s, 'cradle', 992, ('pillow', (.08, .55), dict(line=1.1, lw=1.3, hid=f)), ('quilt', (.0, .42), dict(line=1.2, lw=1.5, hid=f)), ('baby', (.0, .22), dict(line=1.3, lw=1.5, wob=1., hid=f)), ('hair', (.85, 1.35), dict(line=.8, lw=1.2, wob=1., hid=f + ['baby'])), ('hand', (.0, .22), dict(line=1.3, lw=1.3, wob=1., hid=f)))   # 娃在篮里：篮前沿挡着
    stroke(s, P['eyel'], 2.6); stroke(s, P['eyer'], 2.6); stroke(s, P['mouth'], 2.4, .9)
    for x, y, _ in P['cheek']: s.red = np.maximum(s.red, .16 * np.exp(-(np.hypot(X - x * w, Y - y * h) / (15 * SS)) ** 2))
    s.warm += .16 * ss(.95, .1, q); s.lamp(l[0], l[1], 20, 1.); s.write('cradle')
# ---------- 谜案三、四 ----------
def rows(s, on, u, v, cols, seed, skip=(), k=.62, bl=6.5):
    """洇开的字行：看得出是账，认不出一个字"""
    R = np.random.RandomState(seed); m = np.zeros((h, w), np.float32); pool_ = '马两五六四三日月纸钱文木李王家'; s.d += on * .16 * ss(.010, .004, np.abs((u * cols) % 1 - .02) / cols)
    for c in range(cols):
        if c in skip: continue
        for i in range(R.randint(4, 8)): m = np.maximum(m, zi(pool_[R.randint(len(pool_))], (u - (c + .5) / cols + .05) / .10, (v - .05 - .112 * i) / .095, 1.15) * on * R.uniform(.6, 1.))
    b = blur(m, bl) * 1.25; s.d = np.maximum(s.d, np.clip(b * (.6 + .8 * fbm(26, 60, seed + 3)), 0, k) * ss(0, .05, b))
inside = lambda u, v: (u > 0) & (u < 1) & (v > 0) & (v < 1)
@paint
def clue_lu_a(P):
    s = Scroll(101); lay(s, 'clue_lu_a', 1011, ('snow', (.02, .55), dict(line=.8, lw=1.6, wob=2., k=6))); u, v = plane(P['p']); x, y = (u - .5) * 2.4, (v - .5) * 1.8; L_ = .74
    for i, (cx, cy, sd) in enumerate(((-.64, .24, -1), (.03, -.26, 1), (.68, .18, -1))):   # 三只靴印，走向右上；左脚那两只后跟有铁掌
        a = np.radians(66); a_, b_ = (x - cx) / L_, (y - cy) / L_; f = a_ * np.sin(a) - b_ * np.cos(a); g = (a_ * np.cos(a) + b_ * np.sin(a)) * -sd; f = f + (fbm(60, seed=1013 + i) - .5) * .012
        c = np.interp(f, [-.5, -.1, .2, .5], [.0, .012, -.012, -.035]); w_ = np.interp(f, [-.5, -.47, -.40, -.25, -.05, .15, .30, .42, .48, .5], [.0, .075, .115, .118, .088, .125, .140, .110, .060, .0]); e = np.maximum(np.abs(g - c) - w_, np.abs(f) - .47); e = np.where(np.abs(f) > .47, np.hypot(np.maximum(np.abs(g - c) - .07, 0), np.abs(f) - .47), e)
        rim = ss(.055, .0, e) * ss(-.004, .006, e); s.d *= 1 - .9 * rim; s.d += .16 * ss(.09, .05, e) * ss(.035, .06, e); m = ss(.006, -.006, e); d = .50 + .30 * ss(-.045, 0., e) + .16 * (fbm(50, seed=1016 + i) - .5) + .16 * ss(.03, .012, np.abs((f * 11) % 1 - .5) * .1) * ss(-.03, -.045, e) * (np.abs(f - .24) < .17)
        s.d = s.d * (1 - m) + d * m; s.d = np.maximum(s.d, 1.1 * ss(.007, .003, np.abs(e)) * (.6 + .6 * fbm(40, seed=1019 + i)))
        if sd < 0:
            t = np.arctan2(g - c, -(f + .335)); q = np.hypot(g - c, (f + .335) * .92); ir = ss(.026, .021, np.abs(q - .078)) * (np.abs(t) < 2.2); s.d = s.d * (1 - ir) + 1.5 * ir
            for k in (-1.6, -.8, 0, .8, 1.6): n = ss(.013, .008, np.hypot(g - c - .078 * np.sin(k), f + .335 + .078 * np.cos(k) / .92)); s.d *= 1 - .95 * n
    s.write('clue_lu_a', cut=CUT)
@paint
def clue_lu_b(P):
    s = Scroll(102); lay(s, 'clue_lu_b', 1021, ('page', (.0, .75), dict(line=1.4, lw=2.0, wob=2.2, k=4))); u, v = plane(P['p']); rows(s, inside(u, v), u, v, 9, 1024); st = np.abs(np.hypot((u - .40) * 1.8, v - .66) - .20); s.d += .30 * ss(.022, .006, st) * inside(u, v) * ss(.3, .55, fbm(90, seed=1025))   # 壶底留的一圈酒渍
    lay(s, 'clue_lu_b', 1026, ('jar', (.10, 1.25), dict(line=1.4, lw=1.9, wob=2.)), ('cord', (.0, .6), dict(line=1.2, lw=1.2))); s.write('clue_lu_b', cut=CUT)
@paint
def clue_lu_c(P):
    s = Scroll(103); lay(s, 'clue_lu_c', 1031, ('page', (.0, .75), dict(line=1.4, lw=2.0, wob=2.2, k=4))); u, v = plane(P['p']); on = inside(u, v); m = np.zeros_like(s.d)
    C = [(.88, .93), (.80, .82)] + [(.46 + .30 * np.sin(k + 1.6), .46 + .32 * np.cos(k + 1.6)) for k in np.linspace(-.9, 5.0, 15)]
    for i in range(len(C) - 1):
        a, b = np.array(C[i]), np.array(C[i + 1]); f = (b - a) * [1.33, 1.]; f = f / np.linalg.norm(f); n = np.array([-f[1], f[0]]) * .030 * (-1) ** i; x, y = (u - a[0]) * 1.33 - n[0], v - a[1] - n[1]; p, q = x * f[0] + y * f[1], -x * f[1] + y * f[0]; m = np.maximum(m, np.maximum(ss(1.12, .9, np.hypot((p - .014) / .030, q / .017)), ss(1.12, .9, np.hypot((p + .034) / .015, q / .013))))
    s.d = np.maximum(s.d, 1.05 * m * on * (.75 + .4 * fbm(30, seed=1034))); s.d *= 1 - .3 * ss(.60, .75, fbm(120, 40, 1035)) * on; lay(s, 'clue_lu_c', 1036, ('sew', (.7, 1.3), dict(line=1., lw=1.)), ('ice', (.0, .42), dict(line=1.2, lw=1.3, wob=1.2, k=2))); s.write('clue_lu_c', cut=CUT)
@paint
def clue_extra_a(P):
    s = Scroll(104); lay(s, 'clue_extra_a', 1041, ('door', (.30, 1.20), dict(line=1.3, lw=1.9, wob=2., cun=.45, cun_dir=(7, 130)))); R = np.random.RandomState(6)
    for x, y, _ in P['tip']:   # 湿指印：深一块，里头几圈纹，底下淌一道
        dx, dy = X - x * w, Y - y * h; a = R.uniform(-.25, .25); p, q = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a); r = np.hypot(p / (30 * SS), q / (42 * SS)); e = ss(1.06, .92, r); s.d = s.d * (1 - .72 * e) + e * (.10 + .95 * ss(.25, .6, np.abs(np.sin((np.hypot(p / (30 * SS) + .10 * np.sin(q / (14 * SS)), (q - 12 * SS) / (46 * SS)) + .30 * fbm(46, seed=1043)) * 13)))); l = R.uniform(80, 170) * SS; t = dy - 36 * SS; c = ss(6.5 * SS, 4 * SS, np.abs(dx + 3 * np.sin(t / 40))) * (t > 0) * ss(l + 6, l - 6, t); s.d = s.d * (1 - .5 * c)
    lay(s, 'clue_extra_a', 1046, ('ring', (.08, 1.15), dict(line=1.4, lw=1.9))); s.write('clue_extra_a', cut=CUT)
@paint
def clue_extra_b(P):
    s = Scroll(105); lay(s, 'clue_extra_b', 1051, ('snow', (.02, .55), dict(line=.8, lw=1.6, wob=2., k=6))); u, v = plane(P['p']); x, y = (u - .5) * 2.4 + (fbm(120, seed=1056) - .5) * .05, (v - .5) * 1.8 + (fbm(120, seed=1057) - .5) * .05
    sm = lambda a, b, k=.07: -k * np.log(np.exp(-a / k) + np.exp(-b / k)); leg = lambda d: np.hypot(x - d * .20 - d * .05 * ss(.3, -.3, y), y - np.clip(y, -.12, .30)) - .085; e = sm(np.hypot(x / 1.35, y - .36) - .235, sm(leg(-1), leg(1), .03), .05)   # 坐出来的窝：圆的是臀，朝镜子伸着两条腿印
    m = ss(.008, -.008, e); dep = ss(0., -.16, e); s.d *= 1 - .85 * ss(.07, 0, e) * (1 - m); s.d = np.maximum(s.d, .20 * ss(.11, .07, e) * ss(.045, .075, e)); lit = ss(-.25, .30, x * .7 + (y - .2) * .9); s.d = s.d * (1 - m) + m * (.10 + .34 * (1 - lit) + .26 * (1 - dep) * (1 - lit) + .08 * dep + .12 * (fbm(60, seed=1058) - .5)); s.d = np.maximum(s.d, (.35 + .5 * (1 - lit)) * ss(.008, .003, np.abs(e)) * (.55 + .6 * fbm(50, seed=1059)))
    lay(s, 'clue_extra_b', 1051, ('rock', (.25, 1.25), dict(line=1.2, lw=1.8, cun=.4)), ('glass', (.0, .10), dict(line=0)), ('mirror', (.55, 1.35), dict(line=1.1, lw=1.5, wob=1.2, k=2))); s.write('clue_extra_b', cut=CUT)
@paint
def clue_extra_c(P):
    s = Scroll(106); lay(s, 'clue_extra_c', 1061, ('step', (.05, .95), dict(line=1.3, lw=1.9, wob=2., cun=.3)), ('crack', (1.4, 1.7), dict(line=1., lw=1.4, wob=2., k=1)), ('book', (.0, .80), dict(line=1.4, lw=1.8)))
    for k, n in (('R', ()), ('L', (0, 1, 2, 3))): u, v = plane(P[k]); rows(s, inside(u, v), u, v, 6, 1064, n, bl=4.5)
    s.write('clue_extra_c', cut=CUT)
def snowfall(s, seed, n=420, keep=1.):
    R = np.random.RandomState(seed); m = np.zeros((h, w), np.float32)
    for _ in range(n):
        x, y, r = R.randint(12, w - 12), int(R.uniform(0, .9) * h) + 10, R.uniform(1.2, 4.4); k = int(r * 2) + 2; yy, xx = np.mgrid[-k:k + 1, -k:k + 1]; y0, x0 = max(k, min(h - k - 1, y)), max(k, min(w - k - 1, x)); m[y0 - k:y0 + k + 1, x0 - k:x0 + k + 1] = np.maximum(m[y0 - k:y0 + k + 1, x0 - k:x0 + k + 1], ss(r + .8, r - .8, np.hypot(xx, yy)))
    s.d *= 1 - .85 * m * keep
@paint
def lu_1(P):
    s = Scroll(107); lay(s, 'lu_1', 1071, ('snow', (.02, .55), dict(line=.3, lw=1.6, k=7, wob=3., cun=.08)), ('print', (.62, .95), dict(line=.6, lw=1., wob=1.2, k=1, base=.9)), ('rock', (.2, 1.2), dict(line=1.1, lw=1.5, cun=.4)), ('pine', (.35, 1.30), dict(line=1., lw=1.4)), ('man', (.55, 1.55), dict(line=1.2, lw=1.3, wob=1.2, k=2))); s.d += .34 * ss(.55, 1.05, np.hypot((X / w - .5) * 1.1, Y / h - .46) * 1.5) * (.7 + .6 * fbm(300, seed=1074)); s.d *= ss(1.05, .84, T); s.write('lu_1')
@paint
def lu_2(P):
    s = Scroll(108); m = P['me'][0]; night(s, 1081, (.50, .45), (m[0], m[1] - .1, .55)); lay(s, 'lu_2', 1082, ('pine', (.45, 1.10), dict(line=.8, lw=1.4, a=.75)), ('snow', (.0, .48), dict(line=.4, lw=1.6, k=6, a=mist(.88, 1.02, 1083))), ('print', (.55, .85), dict(line=.4, lw=1., wob=1.2, k=1, base=.9)), ('man', (.28, 1.40), dict(line=1.3, lw=1.6, hid=['snow'])), ('held', (.10, .62), dict(line=1.4, lw=1.4, wob=1., k=2, hid=['man'])), ('grip', (.0, .22), dict(line=1.5, lw=1.5, wob=1., k=2, hid=['man']))); q = np.hypot(X - m[0] * w, Y - m[1] * h) / h; snowfall(s, 1085, 420, 1 - np.exp(-(q / .10) ** 2)); s.write('lu_2')
YOU = lambda *o: (('coat', (.56, 1.05), dict(line=1.4, lw=1.6, wob=1.2, k=6, five=.35, dry=0, base=.25, hid=['man', 'face', *o])), ('edge', (.0, .32), dict(line=1.1, lw=1.1, wob=.8, k=1, hid=['man', 'coat', 'face', *o])), ('face', (.0, .30), dict(line=1.2, lw=1.2, wob=.8, k=2, hid=['hair', 'coat', 'edge'])), ('hair', (.62, 1.55), dict(line=1.1, lw=1.4, wob=1., k=3, hid=['man', 'face', 'coat'])), ('tie', (.0, .3), dict(line=1.1, lw=1., wob=.8, k=1, hid=['hair', 'man'])))
@paint
def extra_1(P):
    s = Scroll(109); m = P['mirror'][0]; night(s, 1091, (.72, .45), (m[0], m[1] - .05, .45)); lay(s, 'extra_1', 1092, ('pine', (.50, 1.15), dict(line=.8, lw=1.4, a=.75)), ('snow', (.02, .52), dict(line=.4, lw=1.6, k=6, a=mist(.88, 1.02, 1093))), ('rock', (.30, 1.25), dict(line=1.1, lw=1.6, cun=.4, hid=['snow'])), ('glass', (.0, .06), dict(line=0)), ('mirror', (.75, 1.45), dict(line=1.2, lw=1.4, wob=1.2, k=2)), ('man', (.25, 1.35), dict(line=1.2, lw=1.5, hid=['snow'])), *YOU('snow')); r = np.hypot(X - m[0] * w, Y - m[1] * h) / h; s.d *= 1 - .22 * ss(.22, .07, r) * ss(.06, .075, r); s.write('extra_1')
@paint
def extra_2(P):
    s = Scroll(110); night(s, 1101, (.95, .35)); m = P['me'][0]; lay(s, 'extra_2', 1102, ('floor', (.10, .85), dict(line=0, k=6, a=mist(.90, 1.04, 1103))), ('far', (.42, .95), dict(line=.6, lw=1., a=.85)), ('mid', (.08, 1.20), dict(line=1.1, lw=1.3, base=.7)), ('man', (.25, 1.35), dict(line=1.1, lw=1.2, wob=1.1, k=2)), *YOU(), ('near', (.16, 1.40), dict(line=1.2, lw=1.7, base=.7))); s.d *= 1 - .35 * ss(.30, .04, np.hypot((X / w - m[0]) * 1.3, Y / h - m[1])) * (1 - np.clip(sum(Layer('extra_2', n, 1.1, 1105, 1).a for n in ('man', 'coat', 'hair')), 0, 1)); s.d *= ss(1.06, .88, T); s.write('extra_2')
