import type { AreaMap } from '../../world';

/** 探索迷雾：2 米一格，进存档（行程编码）。UI 用 at() 取 0/1，version 变化即需重绘。 */
export class Fog {
  static readonly CELL = 2; readonly w: number; readonly h: number; readonly data: Uint8Array; version = 0; explored = 0; private lx = 1e9; private lz = 1e9;
  constructor(private map: AreaMap, saved?: string) { this.w = Math.ceil(map.width / Fog.CELL); this.h = Math.ceil(map.depth / Fog.CELL); this.data = new Uint8Array(this.w * this.h); if (saved) this.load(saved); }
  reveal(x: number, z: number, r = 19): void {
    if (Math.abs(x - this.lx) + Math.abs(z - this.lz) < 1) return; this.lx = x; this.lz = z; const C = Fog.CELL, ox = this.map.width / 2, oz = this.map.depth / 2; let ch = false;
    for (let j = Math.max(0, Math.floor((z - r + oz) / C)); j <= Math.min(this.h - 1, Math.floor((z + r + oz) / C)); j++) for (let i = Math.max(0, Math.floor((x - r + ox) / C)); i <= Math.min(this.w - 1, Math.floor((x + r + ox) / C)); i++) { const k = j * this.w + i; if (this.data[k]) continue; const ax = (i + 0.5) * C - ox - x, az = (j + 0.5) * C - oz - z; if (ax * ax + az * az < r * r) { this.data[k] = 1; this.explored++; ch = true; } }
    if (ch) this.version++;
  }
  at(x: number, z: number): boolean { const i = Math.floor((x + this.map.width / 2) / Fog.CELL), j = Math.floor((z + this.map.depth / 2) / Fog.CELL); return i >= 0 && j >= 0 && i < this.w && j < this.h && this.data[j * this.w + i] === 1; }
  save(): string { const out: string[] = []; let v = 0, n = 0; for (const b of this.data) { if (b === v) n++; else { out.push(n.toString(36)); v = b; n = 1; } } out.push(n.toString(36)); return out.join('.'); }
  private load(s: string): void { let k = 0, v = 0; for (const p of s.split('.')) { const n = parseInt(p, 36) || 0; if (v) { this.data.fill(1, k, k + n); this.explored += n; } k += n; v ^= 1; } this.version++; }
}
