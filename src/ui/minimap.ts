import type { Sim } from '../sim/sim';
import { guides, TONE, type Guide, type Tone } from './guides';
import { restOf, way } from './way';
/** 地图标记，小图/大图共用；screen 坐标由 view() 换算。 */
type Mark = [x: number, z: number, col: string, shape: 'dia' | 'sq' | 'dot' | 'gate' | 'tri' | 'ring' | 'bang', r: number, edge?: boolean];
/** 小地图：可走区域底图 + 探索迷雾；右上角小图、Tab 覆盖图与全屏图共用。 */
export class Minimap {
  readonly small = document.createElement('canvas'); readonly big = document.createElement('canvas'); readonly over = document.createElement('canvas'); private base = document.createElement('canvas'); private fog = document.createElement('canvas'); private comp = document.createElement('canvas'); private key = ''; private readonly K = 2; private t = 0; private seenPx: Uint8ClampedArray | null = null; private seenT = 0;
  /** 大图视野：偏移(图像素)与缩放 */
  pan = { x: 0, y: 0 }; zoom = 1;
  constructor() { this.small.width = this.small.height = 360; this.big.width = 1520; this.big.height = 820; this.over.width = 1200; this.over.height = 760; }
  private openT = 0;
  /** 打开大图：自己与追踪目标整圈框进来（只在打开时取一次景，之后听玩家拖），圆环随即跳动一次 */
  resetView(sim?: Sim): void {
    this.pan.x = this.pan.y = 0; this.zoom = 1.5; this.t = 0; this.openT = performance.now(); const g = sim?.map && guides(sim).find((q) => q.tracked); if (!sim || !g) return; const p = sim.player, dx = (g.x - p.x) * this.K, dz = (g.z - p.z) * this.K, r = g.r * this.K; const x0 = Math.min(0, dx - r), x1 = Math.max(0, dx + r), z0 = Math.min(0, dz - r), z1 = Math.max(0, dz + r);
    /* 自己与整圈都进画面，四边留白：左右让出字宽，下边让出名字与米数 */ this.zoom = Math.max(0.35, Math.min(2.2, (this.big.width - 340) / (x1 - x0 + 1) / 3.4, (this.big.height - 220) / (z1 - z0 + 1) / 3.4)); this.pan.x = -(x0 + x1) / 2; this.pan.y = -(z0 + z1) / 2 - 24 / (3.4 * this.zoom);
  }
  private build(sim: Sim): void {
    const m = sim.map, K = this.K, W = Math.ceil(m.width * K), H = Math.ceil(m.depth * K); for (const c of [this.base, this.fog, this.comp]) { c.width = W; c.height = H; } this.seenPx = null; const c = this.base.getContext('2d')!, im = c.createImageData(W, H), g = m.grid;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const wx = x / K - m.width / 2, wz = y / K - m.depth / 2, d = g.dist(wx, wz), k = (y * W + x) * 4, road = m.paintAt(wx, wz, 0); let r = 0, gg = 0, b = 0, a = 0; if (d > 0) { r = 96 + road * 62; gg = 106 + road * 46; b = 108 + road * 16; a = 158; } if (d > -0.4 && d < 0.75) { r = 220; gg = 196; b = 146; a = 235; } im.data[k] = r; im.data[k + 1] = gg; im.data[k + 2] = b; im.data[k + 3] = a; }
    c.putImageData(im, 0, 0); this.fog.getContext('2d', { willReadFrequently: true })!.clearRect(0, 0, W, H);
  }
  update(sim: Sim, dt: number, big: boolean, over: boolean): void {
    if (!sim.map) return; const k = sim.map.def.id + sim.map.seed; if (k !== this.key) { this.key = k; this.build(sim); this.resetView(); } if ((this.t -= dt) > 0) return; this.t = big ? 0.03 : 0.07; const m = sim.map, K = this.K, p = sim.player, px = (p.x + m.width / 2) * K, pz = (p.z + m.depth / 2) * K; const f = this.fog.getContext('2d', { willReadFrequently: true })!, g = f.createRadialGradient(px, pz, 0, px, pz, 21 * K); g.addColorStop(0, '#fff'); g.addColorStop(0.7, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); f.fillStyle = g; f.fillRect(px - 50, pz - 50, 100, 100);
    if (!this.seenPx || (this.seenT -= 1) < 0) { this.seenT = 8; this.seenPx = f.getImageData(0, 0, this.fog.width, this.fog.height).data; }
    const c = this.comp.getContext('2d')!; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, this.comp.width, this.comp.height); c.drawImage(this.base, 0, 0); c.globalCompositeOperation = 'destination-in'; c.drawImage(this.fog, 0, 0); this.view(this.small, sim, px, pz, 2.6, 1, true); if (big) this.view(this.big, sim, px - this.pan.x, pz - this.pan.y, 3.4 * this.zoom, 1.15, false); if (over) this.view(this.over, sim, px, pz, 2.7, 1, false);
  }
  private seen(sim: Sim, x: number, z: number): boolean { const i = (Math.floor((z + sim.map.depth / 2) * this.K) * this.fog.width + Math.floor((x + sim.map.width / 2) * this.K)) * 4; return (this.seenPx?.[i + 3] ?? 0) > 60; }
  private marks(sim: Sim): Mark[] {
    const o: Mark[] = []; const W = sim.world; for (const q of sim.objects) { if (q.kind === 'breakable' || (q.used && q.kind !== 'checkpoint') || !this.seen(sim, q.x, q.z)) continue; if (q.kind === 'chest') o.push([q.x, q.z, '#e0a040', 'sq', 7]); else if (q.kind === 'shrine') o.push([q.x, q.z, '#5fd8b8', 'dia', 8]); else if (q.kind === 'checkpoint') o.push([q.x, q.z, q.used ? '#ffb050' : '#7088a0', 'dot', 7]); else if (q.kind === 'exit') o.push([q.x, q.z, '#8fffe0', 'gate', 9]); else if (q.kind === 'waypoint') o.push([q.x, q.z, '#7fc8ff', 'ring', 9]); else if (q.kind === 'lore') o.push([q.x, q.z, '#b8b0a0', 'dot', 4]); else if (q.kind === 'npc') o.push([q.x, q.z, W.hasNews(q.def) ? '#ffd860' : '#d8cfba', W.hasNews(q.def) ? 'bang' : 'dot', W.hasNews(q.def) ? 10 : 6]); }
    for (const d of sim.drops) if (d.quality === 'legendary' || d.quality === 'set') o.push([d.x, d.z, d.quality === 'set' ? '#4fd08a' : '#ff8a2a', 'dia', 9, true]); for (const a of sim.actors) if (!a.dead && !a.good && (a.tier === 'boss' || a.tier === 'miniboss' || (a.elite && Math.hypot(a.x - sim.player.x, a.z - sim.player.z) < 24))) o.push([a.x, a.z, a.tier === 'blue' ? '#6fa8ff' : a.tier === 'boss' ? '#ff2a10' : '#ff5030', 'dia', a.tier === 'boss' ? 12 : 8]);
    return o;
  }
  private view(cv: HTMLCanvasElement, sim: Sim, px: number, pz: number, s: number, mk: number, round: boolean): void {
    const c = cv.getContext('2d')!, W = cv.width, H = cv.height, m = sim.map; c.clearRect(0, 0, W, H); const ox = W / 2 - px * s, oy = H / 2 - pz * s; c.imageSmoothingEnabled = true; c.drawImage(this.comp, ox, oy, this.comp.width * s, this.comp.height * s);
    for (const [wx, wz, col, sh, rr, edge] of this.marks(sim)) { let a = (wx + m.width / 2) * this.K * s + ox, b = (wz + m.depth / 2) * this.K * s + oy; const r = rr * mk; let out = false; if (round) { const dx = a - W / 2, dy = b - H / 2, d = Math.hypot(dx, dy), R = W / 2 - 16; if (d > R) { if (!edge) continue; a = W / 2 + (dx / d) * R; b = H / 2 + (dy / d) * R; out = true; } } else if (a < 8 || b < 8 || a > W - 8 || b > H - 8) { if (!edge) continue; a = Math.max(14, Math.min(W - 14, a)); b = Math.max(14, Math.min(H - 14, b)); } this.mark(c, a, b, col, out ? 'dia' : sh, r); }
    this.road(c, sim, s, ox, oy, round); this.goals(c, cv, sim, s, ox, oy, round);
    const a = (sim.player.x + m.width / 2) * this.K * s + ox, b = (sim.player.z + m.depth / 2) * this.K * s + oy; c.save(); c.translate(a, b); c.rotate(-sim.player.facing + Math.PI); c.scale(mk, mk); c.fillStyle = '#fff4dc'; c.strokeStyle = '#1a1208'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 4); c.lineTo(-9, 10); c.closePath(); c.stroke(); c.fill(); c.restore();
  }
  /** 去追踪目标的路：一串金点，与地上的引路光是同一条 */
  private road(c: CanvasRenderingContext2D, sim: Sim, s: number, ox: number, oy: number, round: boolean): void {
    const w = way(sim), R = w?.path; if (!w || !R || R.length < 2 || w.stale || w.g.what === 'stay') return; const m = sim.map, K = this.K * s; c.save(); c.beginPath(); R.forEach((p, i) => { const a = (p.x + m.width / 2) * K + ox, b = (p.z + m.depth / 2) * K + oy; if (i) c.lineTo(a, b); else c.moveTo(a, b); }); c.lineCap = c.lineJoin = 'round'; c.setLineDash([0.1, round ? 13 : 16]); c.lineWidth = round ? 9 : 11; c.strokeStyle = '#0a0b0dc0'; c.stroke(); c.lineWidth = round ? 5.5 : 7; c.strokeStyle = TONE[w.g.tone].css; c.stroke(); c.restore();
  }
  /** 任务去处：脉动彩环，环心按类别分形（主线圆、支线三角、可交还对勾）；看不见时贴边给箭头与距离。追踪中的那条最大最亮。 */
  private goals(c: CanvasRenderingContext2D, cv: HTMLCanvasElement, sim: Sim, s: number, ox: number, oy: number, round: boolean): void {
    const W = cv.width, H = cv.height, m = sim.map, now = performance.now() / 1000, big = !round, since = (performance.now() - this.openT) / 1000, G = guides(sim); const list: Guide[] = [...G.filter((g) => !g.tracked).slice(0, 3), ...G.filter((g) => g.tracked)];
    for (const g of list) {
      const col = TONE[g.tone].css, main = g.tracked, R = (main ? 17 : 11) * (big ? 1.45 : 1); let a = (g.x + m.width / 2) * this.K * s + ox, b = (g.z + m.depth / 2) * this.K * s + oy; const dx = a - W / 2, dy = b - H / 2, d = Math.hypot(dx, dy); let out = false, ang = Math.atan2(dy, dx);
      if (round) { const L = W / 2 - 30; if (d > L) { out = true; const w = main ? way(sim) : null, ux = w ? w.dx : dx / d, uy = w ? w.dz : dy / d; /* 追踪中的那条指可走的路，与屏幕标记同向 */ ang = Math.atan2(uy, ux); a = W / 2 + ux * L; b = H / 2 + uy * L; } } else if (a < 40 || b < 40 || a > W - 40 || b > H - 40) { out = true; const x0 = a, y0 = b; a = Math.max(46, Math.min(W - 46, a)); b = Math.max(46, Math.min(H - 46, b)); ang = Math.atan2(y0 - b, x0 - a); }
      c.save(); c.globalAlpha = main ? 1 : 0.8; c.translate(a, b); const dark = '#0a0b0dd8';
      if (out) {
        c.save(); c.rotate(ang); const k = R * (1 + 0.1 * Math.sin(now * 5)); c.beginPath(); c.moveTo(k * 1.25, 0); c.lineTo(-k * 0.7, -k * 0.95); c.lineTo(-k * 0.25, 0); c.lineTo(-k * 0.7, k * 0.95); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = dark; c.stroke(); c.fillStyle = col; c.fill(); c.restore();
        if (main) this.word(c, `${restOf(sim)}米`, -Math.cos(ang) * R * 2.7, -Math.sin(ang) * R * 2.2, big ? 30 : 29, col);
      } else {
        const q = (now * 0.75) % 1, jump = big && since < 0.9 ? 1 + (g.r > 0 ? 0.12 : 2.2) * Math.pow(1 - since / 0.9, 2) * Math.abs(Math.cos(since * 9)) : 1, rr = Math.max(R, g.r * this.K * s) * jump;
        if (g.r > 0) { c.beginPath(); c.arc(0, 0, rr, 0, 7); c.fillStyle = col + '22'; c.fill(); } c.beginPath(); c.arc(0, 0, rr, 0, 7); c.lineWidth = main ? 9 : 7; c.strokeStyle = dark; c.stroke(); c.lineWidth = main ? 5 : 3.5; c.strokeStyle = col; c.stroke(); if (main) { c.beginPath(); c.arc(0, 0, rr + R * 0.95 * q, 0, 7); c.lineWidth = 4 * (1 - q) + 0.5; c.globalAlpha = 1 - q; c.stroke(); c.globalAlpha = 1; }
        core(c, g.tone, R * 0.5, col); if (big && main) this.word(c, `${g.label ? g.label + '　' : ''}${restOf(sim)}米`, 0, rr + 34, 30, col);
      }
      c.restore();
    }
  }
  private word(c: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, col: string): void { c.font = `700 ${size}px "JXL Serif",serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 7; c.lineJoin = 'round'; c.strokeStyle = '#0a0b0dee'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }
  private mark(c: CanvasRenderingContext2D, a: number, b: number, col: string, sh: Mark[3], r: number): void {
    c.fillStyle = col; c.strokeStyle = '#0a0b0d'; c.lineWidth = 2; c.beginPath(); if (sh === 'bang') { c.font = `700 ${r * 2.4}px "JXL Serif",serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeText('！', a, b); c.fillText('！', a, b); return; } if (sh === 'dia') { c.moveTo(a, b - r); c.lineTo(a + r, b); c.lineTo(a, b + r); c.lineTo(a - r, b); c.closePath(); } else if (sh === 'tri') { c.moveTo(a, b + r); c.lineTo(a - r * 0.85, b - r * 0.7); c.lineTo(a + r * 0.85, b - r * 0.7); c.closePath(); } else if (sh === 'sq') c.rect(a - r, b - r * 0.7, r * 2, r * 1.4); else if (sh === 'gate') { c.moveTo(a - r, b + r); c.lineTo(a - r, b - r * 0.4); c.arc(a, b - r * 0.4, r, Math.PI, 0); c.lineTo(a + r, b + r); c.closePath(); } else if (sh === 'ring') { c.arc(a, b, r, 0, 7); c.moveTo(a + r * 0.45, b); c.arc(a, b, r * 0.45, 0, 7, true); } else c.arc(a, b, r, 0, 7); c.fill(); c.stroke();
  }
}
/** 环心：主线实心圆、支线三角、可交还对勾 */
function core(c: CanvasRenderingContext2D, t: Tone, r: number, col: string): void {
  c.beginPath(); if (t === 'main') c.arc(0, 0, r * 0.9, 0, 7); else if (t === 'side') { c.moveTo(0, -r * 1.1); c.lineTo(r, r * 0.75); c.lineTo(-r, r * 0.75); c.closePath(); } else { c.moveTo(-r * 1.05, 0); c.lineTo(-r * 0.25, r * 0.85); c.lineTo(r * 1.15, -r * 0.85); }
  c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#0a0b0dd8'; c.lineWidth = t === 'turnin' ? 10 : 5; c.stroke(); if (t === 'turnin') { c.strokeStyle = col; c.lineWidth = 5; c.stroke(); } else { c.fillStyle = col; c.fill(); }
}
