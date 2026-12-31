"""画稿数据 -> 宣纸水墨。纯 numpy，不进 Blender，几秒一张，调笔墨不必重渲。
用法: /Applications/Blender.app/Contents/Resources/4.3/python/bin/python3.11 -B tools/blender/scroll/ink.py <镜头...>
笔法四步：淡墨铺底(按明暗分五色) → 皴(顺坡的干笔) → 勾线(粗细随手抖、有飞白) → 破墨晕边。只有火用暖色。"""
import numpy as np, os, sys, json, zlib, struct, subprocess
ROOT = os.path.abspath(os.path.dirname(__file__) + '/../../..'); D = f'{ROOT}/.tmp/scroll'; OUT = os.environ.get('SCROLL_OUT') or f'{ROOT}/public/assets/scroll'; W, H, SS = 1600, 900, 1.5; w, h = int(W * SS), int(H * SS)
Y, X = np.mgrid[0:h, 0:w].astype(np.float32); U, T = X / w, Y / h
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a + 1e-9), 0, 1))
def box(a, r):
    if r < 1: return a
    for ax in (0, 1):
        p = [(0, 0)] * a.ndim; p[ax] = (r + 1, r); c = np.cumsum(np.pad(a, p, 'edge'), ax, dtype=np.float64); n = a.shape[ax]; a = ((c[2 * r + 1:n + 2 * r + 1] - c[:n] if ax == 0 else c[:, 2 * r + 1:n + 2 * r + 1] - c[:, :n]) / (2 * r + 1)).astype(np.float32)
    return a
def blur(a, s): r = max(1, int(round(s * .98))); return box(box(box(a, r), r), r) if s > .5 else a
def _grid(cx, cy, seed):
    g = np.random.RandomState(seed).rand(int(h / cy) + 4, int(w / cx) + 4).astype(np.float32); y, x = Y / cy, X / cx; i, j = y.astype(np.int32), x.astype(np.int32); fy, fx = (y - i).astype(np.float32), (x - j).astype(np.float32); fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    return (g[i, j] * (1 - fx) + g[i, j + 1] * fx) * (1 - fy) + (g[i + 1, j] * (1 - fx) + g[i + 1, j + 1] * fx) * fy
def fbm(cx, cy=None, seed=0, o=4):
    cy = cy or cx; r, a, t = 0, 1., 0
    for k in range(o): r = r + _grid(max(cx / 2 ** k, 1.5), max(cy / 2 ** k, 1.5), seed + k * 17) * a; t += a; a *= .55
    return np.clip((r / t - .5) * 1.7 + .5, 0, 1)
def samp(a, x, y):
    x, y = np.clip(x, 0, w - 1.01), np.clip(y, 0, h - 1.01); i, j = y.astype(np.int32), x.astype(np.int32); fy, fx = (y - i).astype(np.float32), (x - j).astype(np.float32)
    return (a[i, j] * (1 - fx) + a[i, j + 1] * fx) * (1 - fy) + (a[i + 1, j] * (1 - fx) + a[i + 1, j + 1] * fx) * fy
def kuwahara(a, r):
    """把模型的细碎质感并成一笔一笔的块面，边仍是利的"""
    c = max(1, int(r * .55)); f = lambda x: box(box(x, c), c); m, q = f(a), f(a * a); s = q - m * m; num, den = 0, 0
    for k in range(8):
        t = k * np.pi / 4; o = (int(round(np.sin(t) * r)), int(round(np.cos(t) * r))); v = 1 / (1e-5 + np.clip(np.roll(s, o, (0, 1)), 0, None)) ** 3; num = num + np.roll(m, o, (0, 1)) * v; den = den + v
    best = (num / den).astype(np.float32)
    return best
class Layer:
    def __init__(s, shot, name, wob=3., seed=1, k=5):
        d = np.load(f'{D}/{shot}/{name}.npy', mmap_mode='r'); wx = (fbm(70, seed=seed) - .5) * wob * 2.4 + (fbm(14, seed=seed + 5) - .5) * wob; wy = (fbm(70, seed=seed + 9) - .5) * wob * 2.4 + (fbm(14, seed=seed + 13) - .5) * wob
        d = np.stack([samp(np.array(d[..., c], np.float32), X + wx, Y + wy) for c in range(7)], -1); s.a = d[..., 6]; s.seed = seed; m = s.a > .5; s.light = kuwahara(np.where(m, d[..., 0], .6), k); s.base = kuwahara(np.where(m, d[..., 1], .5), k); s.n = np.where(m[..., None], d[..., 2:5], 0); s.z = np.where(m, d[..., 5], 1e4)
    def edges(s, fine=True):
        e = np.zeros((h, w), np.float32); lz = np.log(s.z)
        for dy, dx in ((0, 1), (1, 0)):
            q = lambda a: np.roll(a, (-dy, -dx), (0, 1)); e = np.maximum(e, (np.abs(q(lz) - lz) > .012 + .02).astype(np.float32))
            if fine: e = np.maximum(e, ss(.5, 1.1, np.abs(q(s.n) - s.n).sum(-1)) * .8)
        return e
def ink(L, wash=(.05, .62), base=.45, five=.75, line=1., lw=1.3, dry=.35, cun=0., cun_dir=(9, 60), pool=.35, fine=True, gamma=1.):
    """返回墨量图(0 纸白 … 约 1.6 焦墨)"""
    sd = L.seed; v = np.clip(L.light, 0, 1) * (1 - base) + np.clip(np.sqrt(np.clip(L.base, 0, 1)) * 1.25, 0, 1) * base; v = v + (fbm(90, seed=sd + 21) - .5) * .28 + (fbm(9, seed=sd + 22) - .5) * .07; q = 0; wet = .02 + .15 * ss(.35, .75, fbm(130, seed=sd + 25))  # 有的边干利，有的边洇开
    for t in (.22, .4, .58, .78): q = q + ss(t - wet, t + wet, v) / 4
    v = np.clip(q * five + v * (1 - five), 0, 1) ** gamma; d = wash[1] + (wash[0] - wash[1]) * v
    if cun:  # 皴：顺坡往下拖的干笔
        st = fbm(cun_dir[0], cun_dir[1], sd + 31, 3); st = samp(st, X + L.n[..., 0] * 40 + (fbm(120, seed=sd + 33) - .5) * 60, Y + L.n[..., 1] * 26); g = fbm(3, 7, sd + 35, 2); d = d + cun * ss(.53, .70, st) * ss(.25, .6, g + (1 - v) * .35) * ss(1.05, .25, v)
    if pool: b = blur(L.a, 7); d = d * (1 + pool * ss(1., .45, b)) ; d = d + .10 * pool * ss(.98, .6, b)
    d = d * L.a
    if line:  # 勾：细线与粗线按手劲交错
        e = L.edges(fine); p = fbm(60, seed=sd + 41); thin, fat = np.clip(blur(e, lw * .55) * 2.6, 0, 1), np.clip(blur(e, lw * 1.5) * 3.4, 0, 1); p = ss(.35, .75, p); ln = ss(.35, .75, thin) * (1 - p) + ss(.42, .8, fat) * p; br = 1 - dry * ss(.52, .66, fbm(22, 5, sd + 43, 3)) * ss(.4, .6, fbm(80, seed=sd + 47)); d = np.maximum(d, ln * br * line * (.7 + .5 * fbm(110, seed=sd + 49)))
    d[:, -12:] = d[:, -13:-12]; d[-12:] = d[-13:-12]; d[:, :8] = d[:, 8:9]; d[:8] = d[8:9]   # 画边不许有卷回来的墨渍
    return d
class Scroll:
    def __init__(s, seed=7): s.d = np.zeros((h, w), np.float32); s.warm = np.zeros((h, w), np.float32); s.glow = np.zeros((h, w), np.float32); s.seed = seed; s.red = np.zeros((h, w), np.float32); s.cov = np.zeros((h, w), np.float32)
    def add(s, d, a, cover=.9, fade=1.): a = blur(a, .8) * fade; s.cov = np.maximum(s.cov, a); s.d = s.d * (1 - a * cover) + d * fade
    def wash(s, m): s.d = s.d + m
    def lamp(s, x, y, r, k=1.):
        """火：芯留纸白，外一圈藤黄，再化进夜色"""
        q = np.hypot(X - x * w, (Y - y * h)) / (r * SS); q = q * (1 + (fbm(30, seed=int(abs(x) * 999)) - .5) * .25); s.glow = np.maximum(s.glow, np.exp(-(q / 3.2) ** 2) * k); s.warm = np.maximum(s.warm, (np.exp(-(q / 1.5) ** 2) * .95 + np.exp(-(q / 3.6) ** 2) * .35) * k * (1 - .75 * np.exp(-(q / .45) ** 2)))
    def write(s, name, q0=82, lim=200_000, cut=None):
        """cut=(宽,高)：物证小图，透明底，取画面正中同比例的一块缩下来"""
        sd = s.seed; fib = np.zeros((h, w), np.float32)
        for k in range(3): n = samp(fbm(90, 2.4, sd + 60 + k, 2), X, Y + (fbm(160, seed=sd + 65 + k) - .5) * 220); fib += ss(.64, .8, n) * .16
        gr = fbm(2.4, seed=sd + 71, o=2); cl = fbm(420, seed=sd + 72, o=3); d = s.d * (1 - .8 * s.glow); d = np.clip(d, 0, None) * (.88 + .26 * gr) * (.93 + .14 * fib); d = d + .012 * fib
        paper = np.stack([.955 - .035 * cl, .935 - .045 * cl, .885 - .060 * cl], -1) * (1 - .022 * (gr - .5))[..., None]; T_ = np.exp(-d[..., None] * np.array([2.05, 1.95, 1.78], np.float32)); wm = np.exp(-s.warm[..., None] * np.array([.03, .62, 2.1], np.float32) - s.red[..., None] * np.array([.22, 1.75, 2.0], np.float32)); im = paper * T_ * wm
        im = down(im); f = np.clip(im * 255 + .5 + (np.random.RandomState(1).rand(H, W, 1) - .5), 0, 255).astype(np.uint8); os.makedirs(OUT, exist_ok=True); p = f'{D}/{name}.png'; png(p, f); o = f'{OUT}/{name}.webp'; ex = []
        if cut: a = down(np.clip(np.maximum(s.cov, 1 - np.exp(-2.2 * d)) * 1.0, 0, 1)[..., None]); f = np.concatenate([f, (a * 255 + .5).astype(np.uint8)], -1); cw = int(H * cut[0] / cut[1]); f = f[:, (W - cw) // 2:(W + cw) // 2]; png(p, f); ex = ['-resize', str(cut[0]), str(cut[1]), '-alpha_q', '90']
        for q in range(q0, 40, -6):
            subprocess.run(['cwebp', '-quiet', '-m', '6', '-sharp_yuv', '-q', str(q), *ex, p, '-o', o], check=True)
            if os.path.getsize(o) <= lim: break
        print('[绘卷]', name, f'q{q}', os.path.getsize(o) // 1024, 'KB', flush=True)
def down(a):  # 2400x1350 -> 1600x900，3 取 2 的面积平均
    for ax in (0, 1): n = a.shape[ax] // 3; a = np.moveaxis(a, ax, 0); g = [a[i::3][:n] for i in range(3)]; b = np.empty((n * 2,) + a.shape[1:], np.float32); b[0::2] = (g[0] * 2 + g[1]) / 3; b[1::2] = (g[1] + g[2] * 2) / 3; a = np.moveaxis(b, 0, ax)
    return a
def png(p, a):
    H_, W_, C_ = a.shape; raw = np.concatenate([np.zeros((H_, 1), np.uint8), a.reshape(H_, -1)], 1).tobytes(); c = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d)); open(p, 'wb').write(b'\x89PNG\r\n\x1a\n' + c(b'IHDR', struct.pack('>IIBBBBB', W_, H_, 8, 2 if C_ == 3 else 6, 0, 0, 0)) + c(b'IDAT', zlib.compress(raw, 6)) + c(b'IEND', b''))
# ---------- 字：按笔画写，贴到布景里标出的四角上 ----------
def _chars():
    import re; t = open(f'{ROOT}/tools/blender/env_lib.py').read(); C = dict(re.findall(r"^ '(.)': '([^']+)'", t, re.M)); C.update({
        '童': 'd5,.2,5.4,1 h1.6,1.2,8.4,1.2 d3.4,1.6,3.9,2.8 d6.8,1.6,6.2,2.8 h.8,3,9.2,3 v2.4,4,2.4,7 v7.6,4,7.6,7 h2.4,4,7.6,4 h2.4,5.5,7.6,5.5 h2.4,6.9,7.6,6.9 v5,4,5,9.6 h1.8,8.3,8.2,8.3 h.8,9.7,9.2,9.7',
        '女': 'p4.6,.4,2.6,5.6,8,9.8 p7.4,3.4,6,7,1.4,9.8 h.6,3.4,9.4,3.4', '犬': 'h1,3.6,9,3.6 p5,.6,4.6,4.6,1,9.8 d5.2,4,9.2,9.8 d6.8,1,8,2.4', '一': 'h.8,5,9.2,5', '二': 'h2,2.6,8,2.6 h.8,8,9.2,8', '三': 'h1.6,1.6,8.4,1.6 h2.2,5,7.8,5 h.8,8.8,9.2,8.8', '十': 'h.8,4.4,9.2,4.4 v5,.6,5,9.8', '人': 'p5,.6,4.4,5,.8,9.8 d5,4,9.4,9.8',
        '不': 'h.8,1.6,9.2,1.6 p5.4,1.7,3.8,4.6,.8,7.2 v5.1,3.4,5.1,9.8 d6,4.2,9,6.8', '收': 'v1.4,1.8,1.4,6.6 p1.4,6.6,3.6,5.8 v3.6,.6,3.6,9.8 p6.2,.4,5.6,3,4.4,5 h5.6,2.8,9.4,2.8 p8,2.8,7,6.6,4.4,9.8 d5.4,4.4,7.2,7.4,9.6,9.8', '钱': 'p2.4,.4,1.8,2,.6,3.6 h1.8,2,4.2,2 h1.2,4,4,4 h.8,6,4.2,6 p2.6,4,2.6,9.4,4.4,7.8 h5,2.7,9.1,2.2 h4.8,5,9.5,4.4 p6.4,.4,6.8,5,8,8,9.5,9.6,9.7,7.8 p9,5.8,7.4,8,4.8,9.6 d8,.7,9,1.6',
        '月': 'p2.6,1,2.6,6,1,9.8 h2.6,1,7.8,1 p7.8,1,7.8,9.6,6.6,9 h2.7,3.8,7.7,3.8 h2.7,6.4,7.7,6.4', '日': 'v2.4,1,2.4,9.4 h2.4,1,7.6,1 v7.6,1,7.6,9.4 h2.4,5.2,7.6,5.2 h2.4,9.4,7.6,9.4', '纸': 'p2.6,.6,1,3.4,3.6,3.4,1,6.4,4,5.8 h.8,9,4.2,8 p8.8,1,6.8,1.8,5,2 v5,2,5,9.4 h5,5.4,9.4,5 p5,9.4,6.6,8.2 p7,1.8,7.4,6.4,9.6,9.6,9.8,7.8', '马': 'p2.2,1,7.4,1,7,5 p2.8,1.4,2.4,5,8.6,5,8.2,9.6,6.8,9 h.8,7.4,6.6,7.4',
        '两': 'h.8,1.4,9.2,1.4 v1.6,3.4,1.6,9.8 p1.6,3.4,8.6,3.4,8.6,9.6,7.4,9.2 p4,1.4,3.8,5,2.6,7.4 d3.8,4.8,4.8,6.6 p6.4,1.4,6.2,5,5,7.4 d6.2,4.8,7.4,6.8', '五': 'h1.4,1.2,8.6,1.2 p4.6,1.2,3.6,9 p2,4.6,7.4,4.6,7,9 h.8,9.2,9.2,9.2', '六': 'd4.6,.6,5.4,1.8 h.8,3.4,9.2,3.4 p3.8,5,1.2,9.6 d6,5,8.8,9.6', '四': 'v1.2,1.6,1.2,9.2 h1.2,1.6,8.8,1.6 v8.8,1.6,8.8,9.2 h1.2,9,8.8,9 p3.8,1.8,3.6,4.6,2.2,6.4 p6.2,1.8,6.2,5.6,8.2,5.6',
        '沉': 'd1,1,2.2,2.2 d.5,4,1.8,5 d.6,9.5,2.4,6.4 v3.6,1.6,3.4,3.4 h3.6,1.8,9.4,1.8 d9.4,1.8,8.9,3.2 p5,3.8,4.9,6.6,3.2,9.8 h5,3.8,7.8,3.8 p7.8,3.8,7.8,9.2,9.6,9.2,9.6,7.8', '水': 'p5,.4,5,9.6,3.8,9 h1,3.2,3.8,3.2 p3.8,3.2,3,6,.6,8.4 d8.6,2.2,5.6,4.6 d5.4,4.2,9.6,8.8'})
    C.update({'眼': 'v.9,1.4,.9,8.6 h.9,1.4,3.6,1.4 v3.6,1.4,3.6,8.6 h.9,3.8,3.6,3.8 h.9,6.2,3.6,6.2 h.9,8.6,3.6,8.6 h5,.9,8.6,.9 v8.6,.9,8.6,4.8 h5,2.8,8.6,2.8 h5,4.8,8.6,4.8 v5,.9,5,9.3 p5,9.3,6.8,8 p9.2,5.6,8,6.8,6.8,7 d6.4,5,9.7,9.6',
        '睛': 'v.7,1.4,.7,8.6 h.7,1.4,3.3,1.4 v3.3,1.4,3.3,8.6 h.7,3.8,3.3,3.8 h.7,6.2,3.3,6.2 h.7,8.6,3.3,8.6 h4.8,1.4,9.2,1.4 h5.2,2.8,8.8,2.8 h4.5,4.2,9.6,4.2 v7,.4,7,4.2 v5.6,5.4,5.6,9.7 h5.6,5.4,8.6,5.4 p8.6,5.4,8.6,9.6,7.8,9.2 h5.7,6.8,8.5,6.8 h5.7,8.2,8.5,8.2',
        '双': 'h.8,1.8,4.4,1.8 p4.4,1.8,3.4,5.6,.7,9.4 d1.2,3.6,4.6,8.8 h5.2,1.8,9,1.8 p9,1.8,7.8,5.8,4.8,9.6 d5.6,3.4,9.6,9.6'})
    C.update({'九': 'p4.2,.6,4,4.6,.9,9.6 p.9,3.4,6.6,3,6.6,8.8,7.6,9.5,9.5,9.4,9.6,7.4'})
    C.update({'赵': 'h1,2.2,5,2.2 v3,.4,3,4.2 h.6,4.2,5.4,4.2 v3.2,4.4,3.2,8 h3.2,6,5,6 p1.6,5.4,1.4,7.4,.5,9.4 d1.5,7.4,3.4,8.8 d3.4,8.8,9.6,9.4 p9,1.2,7.8,4.4,5.8,7 d5.9,1.6,9.4,6.8', '大': 'h.8,3.6,9.2,3.6 p5,.6,4.6,4.4,.9,9.7 d5,4,9.4,9.7', '李': 'h1,1.9,9,1.9 v5,.4,5,5 p4.8,2,3.2,3.8,.8,5.2 d5.2,2,9.2,5 h2.4,5.6,7.4,5.6 p7.4,5.6,5.2,6.8 v5.1,6.8,5.1,9.6 p5.1,9.6,3.8,9.2 h.8,7.8,9.2,7.8',
        '孙': 'h.8,1.4,4,1.4 p4,1.4,2.6,3.4 v2.6,3.4,2.6,9.4 p2.6,9.4,1.4,8.8 p4.4,5,2.6,5.8,.6,6.6 v7,.8,7,9.5 p7,9.5,6,9 p5.8,3,5.2,5,4.4,6.6 d8.2,3,9.5,6.4', '家': 'd4.8,.2,5.4,1.2 v1,1.8,1,3 h1,1.8,9,1.8 p9,1.8,8.4,3 h2.4,3.4,7.6,3.4 p5,3.4,3.4,4.6,1.2,5.6 p4.2,4.4,5.6,6.6,5.2,9.6,4,9 p5,5.8,3.2,7,1,7.8 p5.4,7.2,3.4,8.6,1,9.6 p8.2,4.6,5.9,6.2 d5.8,6,9.4,9', '嫂': 'p2.4,.6,1.2,5.6,3.6,9 p3.4,3,2.8,6.4,.6,9.6 h.4,3,4,3 p6.4,1,5,1.4 v5,1.2,5,5 h5,3,6.4,3 p7.6,1.2,9,1.2,9,5 h7.6,3,9,3 h5,5,9,5 v7,.4,7,5.6 h4.8,6.4,8.8,6.4 p8.8,6.4,7.4,8.4,4.4,9.8 d5.4,7,9.6,9.8',
        '王': 'h1.4,1.4,8.6,1.4 h2,5,8,5 h.8,9,9.2,9 v5,1.4,5,9', '木': 'h.8,3,9.2,3 v5,.4,5,9.8 p4.8,3.2,3.4,6,.8,8.4 d5.2,3.2,9.4,8.2', '匠': 'h1,1,9.2,1 v1.4,1,1.4,9.2 h1.4,9.2,9.4,9.2 p7,2,5.4,2.6,4,3 p4,2.6,3.8,5.6,2.6,8 h4,4.8,8.6,4.8 v6.6,4.8,6.6,8.4',
        '吴': 'v2.6,.8,2.6,3.6 h2.6,.8,7.4,.8 v7.4,.8,7.4,3.6 h2.6,3.6,7.4,3.6 h1.8,5,8.2,5 h.8,6.6,9.2,6.6 p5,5,4.6,7,1,9.8 d5.1,6.8,9.4,9.8', '文': 'd4.6,.4,5.4,1.8 h.8,2.8,9.2,2.8 p7.2,3,5.4,6.6,.8,9.8 d2.8,3.2,9.4,9.8'}); return C
def zi(ch, x, y, k=1.):
    """x 左→右、y 上→下，都是 0–1；返回笔画浓淡。笔有起收，不是等宽"""
    global _C; _C = globals().get('_C') or _chars(); x, y = x * 10.8 - .4, y * 10.8 - .4; r = np.zeros_like(x)
    for t in _C[ch].split():
        a = [float(q) for q in t[1:].split(',')]; p = list(zip(a[::2], a[1::2])); hw = {'h': .40, 'v': .56, 'd': .60, 'p': .52}[t[0]] * k
        for (x0, y0), (x1, y1) in zip(p, p[1:]): dx, dy = x1 - x0, y1 - y0; u = np.clip(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1); q = np.hypot(x - x0 - dx * u, y - y0 - dy * u); ww = hw * ((1.1 - .6 * u) if t[0] == 'd' else (.82 + .5 * np.abs(u - .5) * 1.2)); r = np.maximum(r, ss(ww + .16, ww - .10, q))
    return r
def plane(P4):
    """四角(左上、右上、右下、左下，屏幕 0–1) -> 每个像素在这张面上的 (u,v)"""
    A, b = [], []
    for (x, y, *_), (u, v) in zip(P4, ((0, 0), (1, 0), (1, 1), (0, 1))): x, y = x * w, y * h; A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; b += [u, v]
    m = np.append(np.linalg.solve(np.array(A), np.array(b)), 1); xx, yy = X + (fbm(40, seed=3) - .5) * 5, Y + (fbm(40, seed=4) - .5) * 5; q = m[6] * xx + m[7] * yy + 1; return ((m[0] * xx + m[1] * yy + m[2]) / q).astype(np.float32), ((m[3] * xx + m[4] * yy + m[5]) / q).astype(np.float32)
if __name__ == '__main__':
    sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.modules['ink'] = sys.modules['__main__']; import paint
    for k in sys.argv[1:] or paint.PAINT: paint.PAINT[k](json.load(open(f'{D}/{k}/meta.json'))['points'])
