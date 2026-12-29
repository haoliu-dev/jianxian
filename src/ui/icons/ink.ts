/** 图标的笔法层：在 100×100 坐标里用毛笔线、晕染、敷彩画形。所有随机都由图标 id 播种，同一图标每次一致。 */
export type RGB = [number, number, number];
export const rgb = (c: number | string): RGB => { const n = typeof c === 'number' ? c : parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const css = (c: RGB, a = 1): string => `rgba(${c.map((v) => Math.round(v)).join()},${a})`;
export const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const WHITE: RGB = [255, 250, 238], INK: RGB = [9, 8, 9];
export const tone = (c: number | string, k: number): string => css(mix(rgb(c), k > 0 ? WHITE : INK, Math.abs(k)));
export const alpha = (c: number | string, a: number): string => css(rgb(c), a);
function seedOf(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

export interface LineOpt { p?: 'taper' | 'even' | 'press' | 'tail'; dry?: number; glow?: string; blur?: number; a?: number; add?: boolean }
export interface SolidOpt { ang?: number; edge?: number; line?: string; sheen?: number; glow?: string }

export class Ink {
  private h: number; readonly S: number;
  constructor(readonly c: CanvasRenderingContext2D, size: number, seed: string) { this.S = size; this.h = seedOf(seed) || 1; c.setTransform(size / 100, 0, 0, size / 100, 0, 0); c.lineCap = c.lineJoin = 'round'; }
  /** 0..1 */
  r(): number { let t = (this.h += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  j(a: number): number { return (this.r() - 0.5) * 2 * a; }
  /** 局部坐标系：移到 (x,y)、转 deg、缩放 s */
  at(x: number, y: number, deg: number, s: number, f: () => void): void { const c = this.c; c.save(); c.translate(x, y); c.rotate((deg * Math.PI) / 180); c.scale(s, s); f(); c.restore(); }
  spline(p: number[], n = 28): [number, number][] {
    const P: [number, number][] = []; for (let i = 0; i < p.length; i += 2) P.push([p[i]!, p[i + 1]!]); if (P.length === 2) return Array.from({ length: n + 1 }, (_, i) => [P[0]![0] + ((P[1]![0] - P[0]![0]) * i) / n, P[0]![1] + ((P[1]![1] - P[0]![1]) * i) / n]);
    const out: [number, number][] = [], g = P.length - 1, per = Math.max(6, Math.ceil(n / g)); for (let i = 0; i < g; i++) { const a = P[i - 1] ?? P[i]!, b = P[i]!, c = P[i + 1]!, d = P[i + 2] ?? c; for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((m) => 0.5 * (2 * b[m]! + (c[m]! - a[m]!) * t + (2 * a[m]! - 5 * b[m]! + 4 * c[m]! - d[m]!) * t2 + (3 * b[m]! - a[m]! - 3 * c[m]! + d[m]!) * t3)) as [number, number]); } } out.push(P[g]!); return out;
  }
  /** 毛笔线：粗细随行笔变化，dry>0 时尾部飞白。 */
  line(p: number[], w: number, col: string, o: LineOpt = {}): void {
    const c = this.c, q = this.spline(p), n = q.length - 1, L: [number, number][] = [], R: [number, number][] = []; const prof = (t: number): number => o.p === 'even' ? Math.min(1, t * 14, (1 - t) * 14) ** 0.5 : o.p === 'press' ? Math.min(1, t * 9) ** 0.5 * (1 - t * 0.35) * Math.min(1, (1 - t) * 8) ** 0.5 : o.p === 'tail' ? Math.min(1, t * 7) ** 0.6 * Math.pow(1 - t, 0.75) : Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.96 + 0.02))), 0.72);
    for (let i = 0; i <= n; i++) { const a = q[Math.max(0, i - 1)]!, b = q[Math.min(n, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, k = (w / 2) * prof(i / n) * (1 + this.j(0.07)); L.push([q[i]![0] + nx * k, q[i]![1] + ny * k]); R.push([q[i]![0] - nx * k, q[i]![1] - ny * k]); }
    c.save(); c.globalAlpha *= o.a ?? 1; if (o.add) c.globalCompositeOperation = 'lighter'; if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = ((o.blur ?? 7) * this.S) / 100; } c.fillStyle = col; c.beginPath(); L.forEach((v, i) => (i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1]))); for (let i = n; i >= 0; i--) c.lineTo(R[i]![0], R[i]![1]); c.closePath(); c.fill(); c.shadowBlur = 0;
    if (o.dry) { c.globalCompositeOperation = 'destination-out'; const m = Math.ceil(w * 0.9); for (let k = 0; k < m; k++) { const u = (k + this.r()) / m, s = Math.floor(n * (1 - o.dry * (0.35 + this.r() * 0.65))); c.globalAlpha = 0.35 + this.r() * 0.5; c.lineWidth = 0.35 + this.r() * w * 0.05; c.beginPath(); for (let i = s; i <= n; i++) { const x = L[i]![0] + (R[i]![0] - L[i]![0]) * u, y = L[i]![1] + (R[i]![1] - L[i]![1]) * u; if (i === s) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke(); } } c.restore();
  }
  /** 发光笔：外晕 + 主色 + 亮芯 */
  lit(p: number[], w: number, col: number | string, o: LineOpt = {}): void { this.line(p, w, tone(col, -0.05), { glow: alpha(col, 0.9), blur: 8, ...o }); this.line(p, w * 0.42, tone(col, 0.78), { ...o, dry: 0 }); }
  /** 晕染墨团 */
  blot(x: number, y: number, r: number, col: string, a = 0.5, rough = 0.18): void { const c = this.c; c.save(); for (let k = 0; k < 5; k++) { const R = r * (1 - k * 0.13); c.globalAlpha = a * 0.34; c.fillStyle = col; c.beginPath(); const n = 26, ph = this.r() * 9; for (let i = 0; i <= n; i++) { const t = (i / n) * 6.2832, q = R * (1 + Math.sin(t * 3 + ph) * rough * 0.5 + Math.sin(t * 7 + ph * 2) * rough * 0.3 + (i % n ? this.j(rough * 0.35) : 0)); c.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); } c.closePath(); c.fill(); } c.restore(); }
  glow(x: number, y: number, r: number, col: number | string, a = 0.6): void { const c = this.c, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, alpha(col, a)); g.addColorStop(0.5, alpha(col, a * 0.35)); g.addColorStop(1, alpha(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  splat(x: number, y: number, r: number, n: number, col: string): void { const c = this.c; c.fillStyle = col; for (let i = 0; i < n; i++) { const a = this.r() * 6.28, d = r * Math.sqrt(this.r()); c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.4 + this.r() * 1.5, 0, 7); c.fill(); } }
  /** 四角星芒 */
  spark(x: number, y: number, r: number, col: number | string): void { this.glow(x, y, r * 1.3, col, 0.9); const c = this.c; c.fillStyle = tone(col, 0.85); c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, q = i % 2 ? r * 0.16 : r; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } c.fill(); }
  arc(x: number, y: number, r: number, a0: number, a1: number, n = 9, ry = r): number[] { const p: number[] = []; for (let i = 0; i <= n; i++) { const t = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; p.push(x + Math.cos(t) * r, y + Math.sin(t) * ry); } return p; }
  /** 敷彩实体：明暗渐变 + 墨边 + 左上受光 + 右下背光。d 为 SVG 路径或 Path2D。 */
  solid(d: string | Path2D, col: number | string, o: SolidOpt = {}): Path2D {
    const c = this.c, p = typeof d === 'string' ? new Path2D(d) : d, t = ((o.ang ?? 45) * Math.PI) / 180, dx = Math.cos(t) * 50, dy = Math.sin(t) * 50; const g = c.createLinearGradient(50 - dx, 50 - dy, 50 + dx, 50 + dy); g.addColorStop(0, tone(col, 0.42)); g.addColorStop(0.38, tone(col, 0.02)); g.addColorStop(0.62, tone(col, -0.3)); g.addColorStop(1, tone(col, -0.66));
    c.save(); if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = (9 * this.S) / 100; } const e = o.edge ?? 2.2; c.strokeStyle = o.line ?? '#0b090a'; c.lineWidth = e * 2; c.stroke(p); c.shadowBlur = 0; c.fillStyle = g; c.fill(p); c.clip(p); c.translate(1.3, 1.5); c.strokeStyle = tone(col, 0.72); c.globalAlpha = o.sheen ?? 0.6; c.lineWidth = 1.5; c.stroke(p); c.translate(-2.9, -3.2); c.strokeStyle = '#050406'; c.globalAlpha = 0.42; c.lineWidth = 3.4; c.stroke(p); c.restore(); return p;
  }
  /** 在路径内作画 */
  inside(p: Path2D, f: () => void): void { this.c.save(); this.c.clip(p); f(); this.c.restore(); }
  thin(d: string, col: string, w = 1.4, a = 1): void { const c = this.c; c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w; c.stroke(new Path2D(d)); c.restore(); }
  fill(d: string, col: string, a = 1): void { const c = this.c; c.save(); c.globalAlpha *= a; c.fillStyle = col; c.fill(new Path2D(d)); c.restore(); }
  dot(x: number, y: number, r: number, col: number | string): void { const c = this.c, g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, tone(col, 0.7)); g.addColorStop(0.45, tone(col, 0)); g.addColorStop(1, tone(col, -0.62)); c.fillStyle = '#0b090a'; c.beginPath(); c.arc(x, y, r + 1.3, 0, 7); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  char(s: string, x: number, y: number, size: number, col: string, font = 'brush'): void { const c = this.c; c.save(); c.fillStyle = col; c.font = `${font === 'brush' ? 400 : 700} ${size}px ${font === 'brush' ? '"JXL Brush"' : '"JXL Serif"'},serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); c.restore(); }
}
