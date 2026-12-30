import { clamp, hyp } from '../core/math';

/**
 * 导航/碰撞网格：0.5m 单元 + 有符号距离场。
 * sdf>0 = 到最近障碍的距离；角色半径 r 的圆能站立 ⇔ sdf>=r。碰撞沿梯度推出，天然贴墙滑动。
 */
export class NavGrid {
  readonly cell = 0.5;
  readonly cols: number; readonly rows: number;
  readonly ox: number; readonly oz: number;     // 左上角世界坐标
  readonly walk: Uint8Array;
  readonly sdf: Float32Array;

  constructor(readonly width: number, readonly depth: number) {
    this.cols = Math.ceil(width / this.cell); this.rows = Math.ceil(depth / this.cell);
    this.ox = -width / 2; this.oz = -depth / 2;
    this.walk = new Uint8Array(this.cols * this.rows);
    this.sdf = new Float32Array(this.cols * this.rows);
  }
  cx(x: number): number { return Math.floor((x - this.ox) / this.cell); }
  cz(z: number): number { return Math.floor((z - this.oz) / this.cell); }
  wx(c: number): number { return this.ox + (c + 0.5) * this.cell; }
  wz(r: number): number { return this.oz + (r + 0.5) * this.cell; }
  inside(c: number, r: number): boolean { return c >= 0 && r >= 0 && c < this.cols && r < this.rows; }

  /** 由 walk 掩码重建距离场（精确欧氏变换，两遍一维下包络）。 */
  rebuild(): void {
    const { cols, rows, walk, sdf } = this; const n = cols * rows; const INF = 1e9;
    const f = new Float32Array(n), g = new Float32Array(n);
    for (let i = 0; i < n; i++) { f[i] = walk[i] ? INF : 0; g[i] = walk[i] ? 0 : INF; }
    edt(f, cols, rows); edt(g, cols, rows);
    for (let i = 0; i < n; i++) sdf[i] = walk[i] ? (Math.sqrt(f[i]!) - 0.5) * this.cell : -(Math.sqrt(g[i]!) - 0.5) * this.cell;
  }
  /** 叠加一个静态圆形障碍。 */
  stampCircle(x: number, z: number, r: number): void {
    const reach = r + 3; const c0 = Math.max(0, this.cx(x - reach)), c1 = Math.min(this.cols - 1, this.cx(x + reach));
    const r0 = Math.max(0, this.cz(z - reach)), r1 = Math.min(this.rows - 1, this.cz(z + reach));
    for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) {
      const d = hyp(this.wx(i) - x, this.wz(j) - z) - r; const k = j * this.cols + i;
      if (d < this.sdf[k]!) this.sdf[k] = d;
    }
  }
  /** 叠加旋转盒障碍；rot 与 three 的 rotation.y 同向。undo 记录可还原（活动门）。 */
  stampBox(x: number, z: number, rot: number, hx: number, hz: number, undo?: Map<number, number>): void {
    const reach = hyp(hx, hz) + 2; const c0 = Math.max(0, this.cx(x - reach)), c1 = Math.min(this.cols - 1, this.cx(x + reach)), r0 = Math.max(0, this.cz(z - reach)), r1 = Math.min(this.rows - 1, this.cz(z + reach)); const c = Math.cos(rot), s = Math.sin(rot);
    for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) {
      const wx = this.wx(i) - x, wz = this.wz(j) - z; const qx = Math.abs(wx * c - wz * s) - hx, qz = Math.abs(wx * s + wz * c) - hz; const d = hyp(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0); const k = j * this.cols + i;
      if (d < this.sdf[k]!) { if (undo && !undo.has(k)) undo.set(k, this.sdf[k]!); this.sdf[k] = d; }
    }
  }
  dist(x: number, z: number): number {
    const fx = (x - this.ox) / this.cell - 0.5, fz = (z - this.oz) / this.cell - 0.5;
    const i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= this.cols - 1 || j >= this.rows - 1) return -5;
    const u = fx - i, v = fz - j, k = j * this.cols + i, s = this.sdf;
    return (s[k]! * (1 - u) + s[k + 1]! * u) * (1 - v) + (s[k + this.cols]! * (1 - u) + s[k + this.cols + 1]! * u) * v;
  }
  /** 把点推到合法位置；写回 out。返回是否发生碰撞。 */
  resolve(out: { x: number; z: number }, radius: number): boolean {
    let hit = false;
    for (let it = 0; it < 4; it++) {
      const d = this.dist(out.x, out.z);
      if (d >= radius) return hit;
      hit = true; const e = 0.3;
      let gx = this.dist(out.x + e, out.z) - this.dist(out.x - e, out.z), gz = this.dist(out.x, out.z + e) - this.dist(out.x, out.z - e);
      const l = hyp(gx, gz);
      if (l < 1e-4) { gx = -out.x; gz = -out.z; const m = hyp(gx, gz) || 1; gx /= m; gz /= m; } else { gx /= l; gz /= l; }
      const push = Math.min(radius - d + 0.005, 1); out.x += gx * push; out.z += gz * push;
    }
    return hit;
  }
  free(x: number, z: number, radius: number): boolean { return this.dist(x, z) >= radius; }
  /** 球追踪视线/通行检查。 */
  clear(x0: number, z0: number, x1: number, z1: number, radius: number): boolean {
    const L = hyp(x1 - x0, z1 - z0); if (L < 1e-3) return true;
    const ux = (x1 - x0) / L, uz = (z1 - z0) / L; let t = 0;
    while (t < L) { const d = this.dist(x0 + ux * t, z0 + uz * t) - radius; if (d < 0) return false; t += Math.max(d, 0.2); }
    return this.dist(x1, z1) >= radius;
  }
  /** 沿方向走到障碍前的最远距离。 */
  castDist(x: number, z: number, ux: number, uz: number, max: number, radius: number): number {
    let t = 0;
    while (t < max) { const d = this.dist(x + ux * t, z + uz * t) - radius; if (d < 0) return Math.max(0, t - 0.1); t += Math.max(d, 0.12); }
    return max;
  }
  /** 最近的可站立点（螺旋搜索）。 */
  nearest(x: number, z: number, radius: number, max = 12): { x: number; z: number } | null {
    if (this.free(x, z, radius)) return { x, z };
    for (let r = 0.5; r <= max; r += 0.5) {
      const n = Math.ceil(r * 8); let best: { x: number; z: number } | null = null, bd = -1;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; const d = this.dist(px, pz); if (d >= radius && d > bd) { bd = d; best = { x: px, z: pz }; } }
      if (best) return best;
    }
    return null;
  }

  // ───── A*（玩家点地、召唤物、护送） ─────
  private aG: Float32Array | null = null; private aP!: Int32Array; private aS!: Uint32Array; private stamp = 0;
  /** 靠不住的格子(坠台)：自动寻路宁可绕远，除非只此一条。 */
  risk: Uint8Array | null = null;
  /** 箱子、祭坛、坛罐这类可推开视线但会挡脚的物件：到其接触圈的有符号距离(米)。只管寻路，不管视线与弹道。 */
  solid: Float32Array | null = null;
  setSolids(list: readonly { x: number; z: number; radius: number }[], body: number): void {
    const s = this.solid ??= new Float32Array(this.cols * this.rows); s.fill(9);
    for (const o of list) { const R = o.radius + body, reach = R + 1; const c0 = Math.max(0, this.cx(o.x - reach)), c1 = Math.min(this.cols - 1, this.cx(o.x + reach)), r0 = Math.max(0, this.cz(o.z - reach)), r1 = Math.min(this.rows - 1, this.cz(o.z + reach)); for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) { const d = hyp(this.wx(i) - o.x, this.wz(j) - o.z) - R, k = j * this.cols + i; if (d < s[k]!) s[k] = d; } }
  }
  private solidAt(x: number, z: number): number { const s = this.solid!, fx = (x - this.ox) / this.cell - 0.5, fz = (z - this.oz) / this.cell - 0.5, i = Math.floor(fx), j = Math.floor(fz); if (i < 0 || j < 0 || i >= this.cols - 1 || j >= this.rows - 1) return 9; const u = fx - i, v = fz - j, k = j * this.cols + i; return (s[k]! * (1 - u) + s[k + 1]! * u) * (1 - v) + (s[k + this.cols]! * (1 - u) + s[k + this.cols + 1]! * u) * v; }
  /** 直线上没有挡脚的物件；已贴着一件时只要不往里顶就算通。 */
  open(x0: number, z0: number, x1: number, z1: number): boolean { if (!this.solid) return true; const L = hyp(x1 - x0, z1 - z0), lim = Math.min(0, this.solidAt(x0, z0)) - 0.03; for (let t = 0.12; t < L; t += 0.12) if (this.solidAt(x0 + ((x1 - x0) * t) / L, z0 + ((z1 - z0) * t) / L) < lim) return false; return true; }
  findPath(x0: number, z0: number, x1: number, z1: number, radius: number, maxExpand = 24000): { x: number; z: number }[] | null {
    const goal = this.nearest(x1, z1, radius); if (!goal) return null;
    if (!this.risk && this.clear(x0, z0, goal.x, goal.z, radius) && this.open(x0, z0, goal.x, goal.z)) return [goal];
    const { cols, rows } = this; const n = cols * rows;
    if (!this.aG) { this.aG = new Float32Array(n); this.aP = new Int32Array(n); this.aS = new Uint32Array(n); }
    const G = this.aG, P = this.aP, S = this.aS; const st = (this.stamp += 2); // st=open, st+1=closed
    const s = this.nearest(x0, z0, Math.min(radius, 0.3), 3) ?? { x: x0, z: z0 };
    const sc = clamp(this.cx(s.x), 0, cols - 1), sr = clamp(this.cz(s.z), 0, rows - 1), gc = this.cx(goal.x), gr = this.cz(goal.z);
    const start = sr * cols + sc, end = gr * cols + gc;
    const hq: number[] = [], hf: number[] = [];
    const push = (k: number, f: number) => { let i = hq.length; hq.push(k); hf.push(f); while (i > 0) { const p = (i - 1) >> 1; if (hf[p]! <= f) break; hq[i] = hq[p]!; hf[i] = hf[p]!; i = p; } hq[i] = k; hf[i] = f; };
    const pop = () => { const top = hq[0]!; const k = hq.pop()!, f = hf.pop()!; const m = hq.length; if (m) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= m) break; if (c + 1 < m && hf[c + 1]! < hf[c]!) c++; if (hf[c]! >= f) break; hq[i] = hq[c]!; hf[i] = hf[c]!; i = c; } hq[i] = k; hf[i] = f; } return top; };
    const H = (k: number) => { const a = Math.abs((k % cols) - gc), b = Math.abs(Math.floor(k / cols) - gr); return Math.max(a, b) + 0.414 * Math.min(a, b); };
    G[start] = 0; P[start] = -1; S[start] = st; push(start, H(start));
    let best = start, bh = H(start), expanded = 0, found = false;
    while (hq.length && expanded++ < maxExpand) {
      const k = pop(); if (S[k] === st + 1) continue; S[k] = st + 1;
      if (k === end) { found = true; break; }
      const h = H(k); if (h < bh) { bh = h; best = k; }
      const c = k % cols, r = (k - c) / cols;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        if (!i && !j) continue; const nc = c + i, nr = r + j; if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const nk = nr * cols + nc; if (S[nk] === st + 1) continue; const d = this.sdf[nk]!; if (d < radius * 0.92) continue;
        const g = G[k]! + (i && j ? 1.414 : 1) * (d < radius + 0.5 ? 1.6 : 1) * (this.risk?.[nk] ? 9 : 1) * (this.solid && this.solid[nk]! < 0 ? 14 : 1);
        if (S[nk] === st && G[nk]! <= g) continue;
        G[nk] = g; P[nk] = k; S[nk] = st; push(nk, g + H(nk));
      }
    }
    // 走不到就去最接近处
    const raw: { x: number; z: number }[] = [];
    for (let k = found ? end : best; k !== -1; k = P[k]!) { const c = k % cols; raw.push({ x: this.wx(c), z: this.wz((k - c) / cols) }); }
    raw.reverse(); if (found) raw[raw.length - 1] = goal;
    // 拉直
    const out: { x: number; z: number }[] = []; let ax = x0, az = z0, i = 0;
    while (i < raw.length) { let j = Math.min(raw.length - 1, i + 60); while (j > i && !(this.clear(ax, az, raw[j]!.x, raw[j]!.z, radius * 0.95) && this.open(ax, az, raw[j]!.x, raw[j]!.z))) j--; const p = raw[j]!; out.push(p); ax = p.x; az = p.z; i = j + 1; }
    return out.length ? out : null;
  }
}

function edt(f: Float32Array, w: number, h: number): void {
  const m = Math.max(w, h); const d = new Float32Array(m), v = new Int32Array(m), z = new Float32Array(m + 1), line = new Float32Array(m);
  const pass = (n: number) => {
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < n; q++) {
      let s = (line[q]! + q * q - (line[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!);
      while (s <= z[k]!) { k--; s = (line[q]! + q * q - (line[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!); }
      k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1]! < q) k++; const e = q - v[k]!; d[q] = Math.min(1e9, e * e + line[v[k]!]!); }
  };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) line[y] = f[y * w + x]!; pass(h); for (let y = 0; y < h; y++) f[y * w + x] = d[y]!; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) line[x] = f[y * w + x]!; pass(w); for (let x = 0; x < w; x++) f[y * w + x] = d[x]!; }
}

/** 以玩家为目标的流场：窗口 SIZE×SIZE 单元，桶队列 Dijkstra。供全体怪物共享。 */
export class FlowField {
  static readonly SIZE = 144;
  private cost = new Uint16Array(FlowField.SIZE * FlowField.SIZE);
  private c0 = 0; private r0 = 0; private valid = false;
  private buckets: number[][] = Array.from({ length: 64 }, () => []);
  constructor(private grid: NavGrid, private radius = 0.45) {}
  compute(x: number, z: number): void {
    const S = FlowField.SIZE, g = this.grid, cost = this.cost; cost.fill(65535);
    this.c0 = g.cx(x) - S / 2; this.r0 = g.cz(z) - S / 2; this.valid = true;
    for (const b of this.buckets) b.length = 0;
    const start = (S / 2) * S + S / 2; cost[start] = 0; this.buckets[0]!.push(start);
    let empty = 0, cur = 0;
    while (empty < 64) {
      const b = this.buckets[cur & 63]!;
      if (!b.length) { empty++; cur++; continue; } empty = 0;
      while (b.length) {
        const k = b.pop()!; const c = cost[k]!; if (c !== cur) continue;
        const i = k % S, j = (k - i) / S;
        for (let n = 0; n < 8; n++) {
          const ni = i + NX[n]!, nj = j + NZ[n]!; if (ni < 0 || nj < 0 || ni >= S || nj >= S) continue;
          const gc = this.c0 + ni, gr = this.r0 + nj; if (!g.inside(gc, gr)) continue;
          const d = g.sdf[gr * g.cols + gc]!; if (d < this.radius) continue;
          const nk = nj * S + ni, nc = c + (n < 4 ? 10 : 14) + (d < this.radius + 0.6 ? 6 : 0);
          if (nc < cost[nk]!) { cost[nk] = nc; this.buckets[nc & 63]!.push(nk); }
        }
      }
      cur++;
    }
  }
  /** 写入方向到 out；不可达返回 false。 */
  sample(x: number, z: number, out: { x: number; z: number }): boolean {
    if (!this.valid) return false; const S = FlowField.SIZE;
    const i = this.grid.cx(x) - this.c0, j = this.grid.cz(z) - this.r0; if (i < 1 || j < 1 || i >= S - 1 || j >= S - 1) return false;
    let best = this.cost[j * S + i]!, bn = -1;
    for (let n = 0; n < 8; n++) { const c = this.cost[(j + NZ[n]!) * S + i + NX[n]!]!; if (c < best) { best = c; bn = n; } }
    if (bn < 0) return false; const l = bn < 4 ? 1 : 0.7071; out.x = NX[bn]! * l; out.z = NZ[bn]! * l; return true;
  }
  /** 路径距离(米)，不可达返回 Infinity。 */
  distance(x: number, z: number): number { const S = FlowField.SIZE; const i = this.grid.cx(x) - this.c0, j = this.grid.cz(z) - this.r0; if (!this.valid || i < 0 || j < 0 || i >= S || j >= S) return Infinity; const c = this.cost[j * S + i]!; return c === 65535 ? Infinity : c * 0.05; }
}
const NX = [1, -1, 0, 0, 1, 1, -1, -1], NZ = [0, 0, 1, -1, 1, -1, 1, -1];
