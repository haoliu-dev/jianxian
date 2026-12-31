import type { AreaDef } from '../data/types';
import { clamp, hyp, lerp } from '../core/math';
import { NavGrid } from './grid';

/** y：绝对底高；缺省贴地。 */
export interface PropInstance { id: number; def: string; x: number; z: number; rot: number; scale: number; y?: number }
export interface PackSpawn { pack: string; x: number; z: number; rank: 'normal' | 'blue' | 'gold' | 'miniboss' | 'boss'; monster?: string }
/** branch 支路尽头；landmark 主路上的开阔地标；boss Boss 场中心；gate 可封的门洞；trap 机关(data=spikes|fire)。 */
export type MarkerKind = 'start' | 'end' | 'chest' | 'shrine' | 'event' | 'checkpoint' | 'lore' | 'npc' | 'waypoint' | 'exit' | 'landmark' | 'branch' | 'boss' | 'gate' | 'trap' | 'stroll' | 'lamp';
export interface Marker { id: string; kind: MarkerKind; x: number; z: number; dir: number; data?: string }
/** 靠不住的落脚处：ice 冰面 / lift 会坠的踏台。st 0 完好 1 示警 2 已塌；随地图保留。 */
export interface Hazard { id: number; kind: 'ice' | 'lift'; x: number; z: number; r: number; rot: number; st: 0 | 1 | 2; t: number; load: number; /** 台面上临时裂开的一块：坠下去，过一会儿浮回来就没这回事了 */ slab?: true }
export interface DecalSpot { id: string; x: number; z: number; rot: number; scale: number }

/** 生成器的产物；sim 用 grid/packs/markers，render 用 height/paint/props/decals。 */
export class AreaMap {
  readonly grid: NavGrid;
  /** 1m 采样 */
  readonly hc: number; readonly hr: number;
  readonly heights: Float32Array;
  /** 每 1m 顶点四通道权重：道路, 次地面, 岩壁, 湿洼 (0..255)。主地面=剩余。 */
  readonly paint: Uint8Array;
  props: PropInstance[] = [];
  packs: PackSpawn[] = [];
  markers: Marker[] = [];
  decals: DecalSpot[] = [];
  /** 主路折线（小地图、生成、怪包沿路）。 */
  spine: { x: number; z: number; w: number }[] = [];
  /** 桥面/台基：站上去抬高，地形网格不变。arch=拱高(沿本地 X)；hz=0 为圆台，半径 hx。 */
  decks: { x: number; z: number; rot: number; hx: number; hz: number; y: number; arch: number }[] = [];
  /** 溪流折线（水面高 y，半宽 w）；render 沿它铺水带。 */
  streams: { x: number; z: number; w: number; y: number }[][] = [];
  /** 车辙折线：render 沿它压两道深痕。 */
  ruts: { x: number; z: number; w: number }[][] = [];
  /** 浅水：可走但拖脚，锦鲤能潜。1m 网格，1=水。莲叶与桥面上不算。 */
  shallow: Uint8Array | null = null; pads: { id: number; x: number; z: number }[] = [];
  /** 还立着的竹障压出的通行图改动，随地图保留。 */
  walls: Map<number, Map<number, number>> | null = null;
  hazards: Hazard[] = [];
  /** 台外是虚空：打飞出沿的就掉下去。 */
  abyss = false;
  walkableArea = 0;
  /** 支路折线；怪包与 bot 用。 */
  branches: { x: number; z: number; w: number }[][] = [];
  constructor(readonly def: AreaDef, readonly seed: number, readonly width: number, readonly depth: number) {
    this.grid = new NavGrid(width, depth);
    this.hc = Math.floor(width) + 1; this.hr = Math.floor(depth) + 1;
    this.heights = new Float32Array(this.hc * this.hr); this.paint = new Uint8Array(this.hc * this.hr * 4);
  }
  height(x: number, z: number): number {
    for (const d of this.decks) { const dx = x - d.x, dz = z - d.z; if (Math.abs(dx) + Math.abs(dz) > d.hx + d.hz + 3) continue; const c = Math.cos(d.rot), s = Math.sin(d.rot), lx = dx * c - dz * s, lz = dx * s + dz * c; if (d.hz ? Math.abs(lx) <= d.hx && Math.abs(lz) <= d.hz : dx * dx + dz * dz <= d.hx * d.hx) return d.y + (d.arch ? d.arch * Math.pow(Math.max(0, Math.cos((Math.PI * lx) / (2 * d.hx))), 1.15) : 0); }
    const fx = clamp(x + this.width / 2, 0, this.hc - 1.001), fz = clamp(z + this.depth / 2, 0, this.hr - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * this.hc + i, h = this.heights;
    return lerp(lerp(h[k]!, h[k + 1]!, u), lerp(h[k + this.hc]!, h[k + this.hc + 1]!, u), v);
  }
  get hasWater(): boolean { return !!this.shallow; }
  water(x: number, z: number): boolean {
    if (!this.shallow) return false; const i = Math.round(x + this.width / 2), j = Math.round(z + this.depth / 2); if (i < 0 || j < 0 || i >= this.hc || j >= this.hr || !this.shallow[j * this.hc + i]) return false;
    return !this.decks.some((d) => { const a = x - d.x, b = z - d.z; if (Math.abs(a) + Math.abs(b) > d.hx + d.hz + 3) return false; const c = Math.cos(d.rot), s = Math.sin(d.rot); return d.hz ? Math.abs(a * c - b * s) <= d.hx && Math.abs(a * s + b * c) <= d.hz : hyp(a, b) <= d.hx; });
  }
  marker(kind: MarkerKind): Marker | undefined { return this.markers.find((m) => m.kind === kind); }
  markersOf(kind: MarkerKind): Marker[] { return this.markers.filter((m) => m.kind === kind); }
  paintAt(x: number, z: number, ch: 0 | 1 | 2 | 3): number { const i = clamp(Math.round(x + this.width / 2), 0, this.hc - 1), j = clamp(Math.round(z + this.depth / 2), 0, this.hr - 1); return this.paint[(j * this.hc + i) * 4 + ch]! / 255; }
}
export type Generator = (def: AreaDef, seed: number) => AreaMap;
