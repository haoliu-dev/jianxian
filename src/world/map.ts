import type { AreaDef } from '../data/types';
import { clamp, lerp } from '../core/math';
import { NavGrid } from './grid';

export interface PropInstance { id: number; def: string; x: number; z: number; rot: number; scale: number }
export interface PackSpawn { pack: string; x: number; z: number; rank: 'normal' | 'blue' | 'gold' | 'miniboss' | 'boss'; monster?: string }
export type MarkerKind = 'start' | 'end' | 'chest' | 'shrine' | 'event' | 'checkpoint' | 'lore' | 'npc' | 'waypoint' | 'exit' | 'landmark';
export interface Marker { id: string; kind: MarkerKind; x: number; z: number; dir: number; data?: string }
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
  walkableArea = 0;
  constructor(readonly def: AreaDef, readonly seed: number, readonly width: number, readonly depth: number) {
    this.grid = new NavGrid(width, depth);
    this.hc = Math.floor(width) + 1; this.hr = Math.floor(depth) + 1;
    this.heights = new Float32Array(this.hc * this.hr); this.paint = new Uint8Array(this.hc * this.hr * 4);
  }
  height(x: number, z: number): number {
    const fx = clamp(x + this.width / 2, 0, this.hc - 1.001), fz = clamp(z + this.depth / 2, 0, this.hr - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * this.hc + i, h = this.heights;
    return lerp(lerp(h[k]!, h[k + 1]!, u), lerp(h[k + this.hc]!, h[k + this.hc + 1]!, u), v);
  }
  marker(kind: MarkerKind): Marker | undefined { return this.markers.find((m) => m.kind === kind); }
  paintAt(x: number, z: number, ch: 0 | 1 | 2 | 3): number { const i = clamp(Math.round(x + this.width / 2), 0, this.hc - 1), j = clamp(Math.round(z + this.depth / 2), 0, this.hr - 1); return this.paint[(j * this.hc + i) * 4 + ch]! / 255; }
}
export type Generator = (def: AreaDef, seed: number) => AreaMap;
