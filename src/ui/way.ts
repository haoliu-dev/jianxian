import type { CameraRig } from '../render/camera';
import { RouteField } from '../render/route';
import type { Sim } from '../sim/sim';
import type { NavGrid } from '../world/grid';
import { mainGuide, NEAR, type Guide } from './guides';

/** 追踪中的任务此刻怎么走。屏幕标记、小地图、追踪栏、引路光共用这一份，所以不会互相矛盾。 */
export interface Way {
  g: Guide; /** 直着走就能到 */ direct: boolean; /** 剩余路程(米) */ rest: number; /** 该往哪边走：路线前方约 12 米、直着走得到的那一点。单位向量，已抹平 */ dx: number; dz: number;
  /** 还没到，需要指 */ on: boolean; /** 刚换目标，新路线还在铺，暂用旧值 */ stale: boolean; /** 从脚下到目标的整条路 */ path: { x: number; z: number }[];
}
const AHEAD = 12, BODY = 0.42, HYST = 0.3;
type P2 = { x: number; z: number };
let S: { sim: Sim; grid: NavGrid; at: number; key: string; tx: number; tz: number; age: number; pathT: number; flipT: number; angle: number; aim: number; w: Way | null } | null = null; const route = new RouteField();

/** 直着走得到：不撞墙、不顶上箱子祭坛、不过坠台。目标自身挡脚不算。 */
export function straight(g: NavGrid, a: P2, b: P2): boolean {
  if (!g.clear(a.x, a.z, b.x, b.z, BODY)) return false; const L = Math.hypot(b.x - a.x, b.z - a.z), k = L > 1.8 ? (L - 1.8) / L : 0; if (k && !g.open(a.x, a.z, a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k)) return false;
  if (g.risk) for (let t = 0; t < L; t += 0.5) { const u = t / L; if (g.risk[g.cz(a.z + (b.z - a.z) * u) * g.cols + g.cx(a.x + (b.x - a.x) * u)]) return false; } return true;
}
/** 每帧随便谁先问都行：时间没走就直接给上次的结果；路线场分摊着铺，不重复算。没有去处、或刚进区还没铺好时为 null。 */
export function way(sim: Sim): Way | null {
  const g = sim.trial || !sim.map ? null : mainGuide(sim); if (!g) { S = null; return null; } const P = sim.player, grid = sim.map.grid, key = `${sim.map.def.id}${sim.map.seed}${g.quest}${g.what}`;
  if (!S || S.sim !== sim || S.grid !== grid) { S = { sim, grid, at: -1, key: '', tx: 1e9, tz: 1e9, age: 0, pathT: 0, flipT: 0, angle: 0, aim: 0, w: null }; route.ready = false; }
  const s = S, moved = Math.hypot(g.x - s.tx, g.z - s.tz), dt = s.at < 0 ? 0 : Math.max(0, Math.min(0.1, sim.time - s.at)); if (sim.time === s.at && key === s.key && moved < 0.01 && !route.busy) return s.w; s.at = sim.time; s.age += dt; s.pathT -= dt;
  const swap = key !== s.key || moved > 6; if (swap || moved > 3 || (!route.busy && s.age > 8)) { /* 碑、箱子、祭坛先登记上：用手柄的人从不点地，不登记箭头就穿碑而过 */ sim.refreshSolids(); route.start(grid, g.x, g.z, true); s.key = key; s.tx = g.x; s.tz = g.z; s.age = 0; if (swap) { if (s.w) s.w.stale = true; else route.ready = false; } }
  const busy = route.busy; route.step(1.2); if (!route.busy) { if (busy) s.pathT = 0; if (s.w) s.w.stale = false; }
  const line = Math.hypot(g.x - P.x, g.z - P.z), can = straight(grid, P, g); let w = s.w; if (!w) { if (!route.ready && !can) return null; w = s.w = { g, direct: can, rest: line, dx: 0, dz: 0, on: false, stale: false, path: [] }; s.pathT = 0; s.angle = NaN; }
  w.g = g; if (can === w.direct) s.flipT = 0; else if ((s.flipT += dt) > HYST) { w.direct = can; s.flipT = 0; s.pathT = 0; }
  if (s.pathT <= 0 && !w.stale) {
    s.pathT = 0.15; w.path = route.path(P.x, P.z, 1e4); const R = w.path; let L = 0, best: P2 = g; if (R.length > 1 && !w.direct) { best = R[1]!; for (let i = 1; i < R.length; i++) { L += Math.hypot(R[i]!.x - R[i - 1]!.x, R[i]!.z - R[i - 1]!.z); if (L < AHEAD && (L < 1.2 || straight(grid, P, R[i]!))) best = R[i]!; } w.rest = L; } s.aim = Math.atan2(best.x - P.x, best.z - P.z);
  }
  if (w.direct) { w.rest = line; s.aim = Math.atan2(g.x - P.x, g.z - P.z); }
  if (Number.isNaN(s.angle)) s.angle = s.aim; let d = s.aim - s.angle; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; s.angle += d * Math.min(1, dt * 9); w.dx = Math.sin(s.angle); w.dz = Math.cos(s.angle);
  /* 该守在原处的：走远了才指回去 */ w.on = g.what === 'stay' ? w.rest > Math.max(10, g.r) : w.direct ? line > Math.max(NEAR, g.r) : w.rest > (g.kind === 'search' ? g.r * 1.4 : 2.5); return w;
}
/** 任务还有几米路；没到需要写的时候为 0。 */
export const restOf = (sim: Sim): number => { const w = way(sim); return w && (w.on || w.g.what !== 'stay') ? Math.round(w.rest) : 0; };

/** 标记画在屏幕哪里、箭头朝哪。只算不画，测试里的机器人读的就是它。 */
export class MarkSpot {
  x = 0; y = 0; /** 贴边带箭头；否则悬在目标头顶 */ edge = false; /** 屏幕上该往哪个方向走(弧度，右为 0、下为正) */ angle = 0; private a = { x: 0, y: 0 }; private b = { x: 0, y: 0 };
  /** 避开舆图、任务追踪(比舆图宽)、技能栏和顶部血条 */
  /** 手指操作：舆图在左上、四键在右下、摇杆在左下，另有一套避让(尺寸同 touch.css) */
  static hand = false;
  private static clear(x: number, y: number, W: number, H: number, u: number): boolean { const k = Math.max(0.9, Math.min(1.25, H * 0.00256)); return x > 3.4 * u && y > 3.6 * u && x < W - 3.4 * u && y < H - 4.6 * u && !(x < 21 * u && y < 20 * u) && !(x > W - 245 * k && y > H - 262 * k) && !(x > W - 25 * u && y < 12 * u) && !(x < 180 * k && y > H - 180 * k) && !(Math.abs(x - W / 2) < 18 * u && y > H - 11 * u) && !(Math.abs(x - W / 2) < 18 * u && y < 6 * u); }
  static free(x: number, y: number, W: number, H: number, u: number): boolean { if (MarkSpot.hand) return MarkSpot.clear(x, y, W, H, u); return x > 3.4 * u && y > 3.6 * u && x < W - 3.4 * u && y < H - 4.6 * u && !(x > W - (y > 13 * u ? 22.8 : 17) * u && y < 25 * u) && !(Math.abs(x - W / 2) < 28 * u && y > H - 18.5 * u) && !(Math.abs(x - W / 2) < 21 * u && y < 7.5 * u); }
  /** 从主角朝某个方向走到画面边缘的那一点 */
  toward(s: Sim, cam: CameraRig, dx: number, dz: number, W: number, H: number, u: number): void {
    const p = s.player, h = s.map.height(p.x, p.z) + 1; cam.project(p.x, h, p.z, W, H, this.a); cam.project(p.x + dx * 5, h, p.z + dz * 5, W, H, this.b); const ex = this.b.x - this.a.x, ey = this.b.y - this.a.y, l = Math.hypot(ex, ey) || 1, sx = (ex / l) * 6, sy = (ey / l) * 6; let x = this.a.x, y = this.a.y;
    /* 主角贴着技能栏时先走出来，免得箭头盖在她身上 */ for (let i = 0; i < 60 && !MarkSpot.free(x, y, W, H, u); i++) { x += sx; y += sy; } if (!MarkSpot.free(x, y, W, H, u)) { x = this.a.x; y = this.a.y; } for (let i = 0; i < 400 && MarkSpot.free(x + sx, y + sy, W, H, u); i++) { x += sx; y += sy; } this.x = x; this.y = y; this.angle = Math.atan2(ey, ex); this.edge = true;
  }
  aim(s: Sim, cam: CameraRig, w: Way, W: number, H: number, u: number): void {
    const g = w.g; if (w.direct && w.rest < 30) { const h = tall(g), p = s.player; cam.project(g.x, s.map.height(g.x, g.z) + h, g.z, W, H, this.b); if (MarkSpot.free(this.b.x, this.b.y, W, H, u)) { cam.project(p.x, s.map.height(p.x, p.z) + h, p.z, W, H, this.a); this.x = this.b.x; this.y = this.b.y; this.angle = Math.atan2(this.y - this.a.y, this.x - this.a.x); this.edge = false; return; } }
    this.toward(s, cam, w.dx, w.dz, W, H, u);
  }
}
const tall = (g: Guide): number => (g.kind === 'boss' ? 3.4 : g.what === 'exit' ? 3 : g.kind === 'kill' || g.kind === 'npc' || g.kind === 'escort' ? 2.7 : 2.1);
