import type { NavGrid } from '../world/grid';

const NX = [1, -1, 0, 0, 1, 1, -1, -1], NZ = [0, 0, 1, -1, 1, -1, 1, -1], B = 256, /** 主角的身宽：她站得住的地方都得查得到路，否则贴着墙时箭头会指进岩壁 */ R = 0.42, /** 比这窄的能过但尽量不走 */ SNUG = 0.5, INF = 4e9;
/**
 * 从目标往外铺的整区路程场：铺一次，主角走到哪都能立刻读出剩余路程与走法。
 * 分摊到多帧（每帧最多 budget 毫秒），铺新场期间沿用旧场，不会卡也不会断。
 */
export class RouteField {
  private cost: Uint32Array | null = null; private next: Uint32Array | null = null; private buckets: number[][] = Array.from({ length: B }, () => []); private cur = 0; private left = 0; private grid: NavGrid | null = null;
  ready = false; get busy(): boolean { return this.left > 0; }
  start(g: NavGrid, x: number, z: number, keep: boolean): void {
    if (g !== this.grid || !keep) this.ready = false; const n = g.cols * g.rows; if (this.cost?.length !== n) { this.cost = new Uint32Array(n); this.next = new Uint32Array(n); } this.grid = g; this.next!.fill(INF); for (const b of this.buckets) b.length = 0; this.cur = 0; this.left = 0;
    const p = g.nearest(x, z, R, 12); if (!p) return; const k = g.cz(p.z) * g.cols + g.cx(p.x); this.next![k] = 0; this.buckets[0]!.push(k); this.left = 1;
  }
  step(budget: number): void {
    if (!this.left) return; const g = this.grid!, C = this.next!, t0 = performance.now(), cols = g.cols; let n = 0;
    while (this.left) {
      const b = this.buckets[this.cur & (B - 1)]!; if (!b.length) { this.cur++; continue; } const k = b.pop()!; this.left--; const c = C[k]!; if (c !== this.cur) continue; const i = k % cols, j = (k - i) / cols;
      for (let d = 0; d < 8; d++) {
        const ni = i + NX[d]!, nj = j + NZ[d]!; if (!g.inside(ni, nj)) continue; const q = nj * cols + ni, s = g.sdf[q]!; if (s < R) continue; if (d > 3 && (g.sdf[j * cols + ni]! < R || g.sdf[nj * cols + i]! < R)) continue;
        const w = c + Math.min(B - 1, Math.floor((d < 4 ? 10 : 14) * (g.risk?.[q] ? 9 : g.solid && g.solid[q]! < 0 ? 12 : s < SNUG ? 6 : s < 1.2 ? 1.5 : 1))); if (w < C[q]!) { C[q] = w; this.buckets[w & (B - 1)]!.push(q); this.left++; }
      }
      if ((++n & 255) === 0 && this.left && performance.now() - t0 > budget) return; // 最后一格铺完时额度恰好用尽，也得往下走把新场换上，否则一直用着旧目标的路
    }
    const o = this.cost!; this.cost = C; this.next = o; this.ready = true;
  }
  /** 脚下从哪一格上路：先用自己这格，不行就用直着走得到的邻格；隔着墙、隔着窄缝的只在别无选择时用，否则箭头会指向钻不过去的缝。 */
  private cell(x: number, z: number): number {
    const g = this.grid!, C = this.cost!, i = g.cx(x), j = g.cz(z); if (g.inside(i, j) && C[j * g.cols + i]! < INF) return j * g.cols + i; let b = -1, bc = INF, far = -1, fc = INF;
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { if (!g.inside(i + u, j + v)) continue; const k = (j + v) * g.cols + i + u, c = C[k]!; if (c === INF) continue; const w = c + (Math.abs(u) + Math.abs(v)) * 40; if (w < fc) { fc = w; far = k; } if (w < bc && g.clear(x, z, g.wx(i + u), g.wz(j + v), 0.4)) { bc = w; b = k; } }
    return b < 0 ? far : b;
  }
  /** 剩余路程(米)，走不到为 Infinity */
  distance(x: number, z: number): number { if (!this.ready) return Infinity; const k = this.cell(x, z); return k < 0 ? Infinity : this.cost![k]! * 0.05; }
  /** 自此处起沿路走 len 米的折线，已抹圆拐角且不进墙 */
  path(x: number, z: number, len: number): { x: number; z: number }[] {
    if (!this.ready) return []; const g = this.grid!, C = this.cost!; let k = this.cell(x, z); if (k < 0) return []; const raw = [{ x, z }]; let L = 0; const at = (q: number): { x: number; z: number } => ({ x: g.wx(q % g.cols), z: g.wz(Math.floor(q / g.cols)) }); raw.push(at(k));
    while (L < len && C[k]! > 0) { const i = k % g.cols, j = (k - i) / g.cols; let b = -1, bc = C[k]!, diag = false; for (let d = 0; d < 8; d++) { const ni = i + NX[d]!, nj = j + NZ[d]!; if (!g.inside(ni, nj)) continue; const q = nj * g.cols + ni; if (C[q]! < bc && !(d > 3 && (g.sdf[j * g.cols + ni]! < R || g.sdf[nj * g.cols + i]! < R))) { bc = C[q]!; b = q; diag = d > 3; } } if (b < 0) break; L += diag ? 0.707 : 0.5; k = b; raw.push(at(k)); }
    return raw.map((p, i) => { if (!i) return p; let sx = 0, sz = 0, n = 0; for (let q = Math.max(0, i - 3); q <= Math.min(raw.length - 1, i + 3); q++) { sx += raw[q]!.x; sz += raw[q]!.z; n++; } const s = { x: sx / n, z: sz / n }; return g.dist(s.x, s.z) > 0.25 ? s : p; });
  }
}
