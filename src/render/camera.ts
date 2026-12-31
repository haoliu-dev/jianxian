import * as THREE from 'three';
import { damp } from '../core/math';
import { U } from './globals';

const PITCH = (48.5 * Math.PI) / 180;
/** 首领战机距上限(占地大的另算)与左右安全边 */
const FAR = 30, FAR_BIG = 33, SIDE = 0.84;
export interface Framed { x: number; z: number; height: number; radius: number }
/** 俯视镜头：跟随惯性 + 瞄准前瞻 + 创伤式震动。 */
export class CameraRig {
  readonly cam = new THREE.PerspectiveCamera(32, 16 / 9, 2, 120);
  dist = 14.4; wantDist = 14.4; shakeScale = 1;
  readonly focus = new THREE.Vector3(); private look = new THREE.Vector2(); private trauma = 0; private kick = new THREE.Vector2(); private t = 0; private punch = 0;
  private ray = new THREE.Raycaster(); private ndc = new THREE.Vector2();
  /** 过场镜头：非空时缓移到该点并推近 */
  cine: { x: number; z: number; dist: number } | null = null; private back = 1;
  /** 首领战取景：首领(及它的头颅)全身与主角都要落在血条以下、技能栏以上；离得越远退得越远，到顶了先保主角。 */
  foes: readonly Framed[] = []; /** 安全区(NDC)：上沿=血条下，下沿=技能栏上 */ safe = { top: 0.72, bottom: -0.56 }; private duel = 0; private far = 0; private lean = new THREE.Vector2();
  /** 立即对准（传送/换区） */
  snap(x: number, y: number, z: number): void { this.focus.set(x, y, z); this.look.set(0, 0); this.apply(); }
  shake(strength: number, dir?: number): void { const s = strength * this.shakeScale; this.trauma = Math.min(1, this.trauma + s * 0.75); if (dir !== undefined) { this.kick.x += Math.sin(dir) * s * 0.35; this.kick.y += Math.cos(dir) * s * 0.35; } }
  /** 大招瞬间推近 */
  zoomPunch(k: number): void { this.punch = Math.max(this.punch, k); }
  zoom(delta: number): void { this.wantDist = Math.min(19, Math.max(11.5, this.wantDist + delta)); }
  update(x: number, y: number, z: number, aimX: number, aimZ: number, dt: number): void {
    let far = 0; if (this.cine) { x = aimX = this.cine.x; z = aimZ = this.cine.z; this.back = 0; const f = this.foes[0]; far = this.cine.dist; if (f && Math.hypot(f.x - x, f.z - z) < 3) { far = this.bust(f, far); z = aimZ = this.fz; } } else this.back = Math.min(1, this.back + dt * 0.9); const fk = this.cine ? 3.2 : 3.2 + 7.8 * this.back * this.back;
    const on = this.foes.length > 0 && !this.cine; this.duel = damp(this.duel, on ? 1 : 0, on ? 2.6 : 1.6, dt); if (on) { const need = this.reach(x, z); if (this.duel < 0.05) this.far = this.dist; this.far = damp(this.far, need, need > this.far ? 3 : 0.8, dt); this.frame(this.dist, x, z); const m = this.duel < 0.05 ? 1 : 1 - Math.exp(-6 * dt); this.lean.x += (this.fx - x - this.lean.x) * m; this.lean.y += (this.fz - z - this.lean.y) * m; }
    const E = this.duel * this.duel * (3 - 2 * this.duel), lx0 = aimX - x, lz0 = aimZ - z; x += this.lean.x * E; z += this.lean.y * E;
    this.t += dt; const lx = THREE.MathUtils.clamp(lx0 * 0.1, -1.1, 1.1) * (1 - E), lz = THREE.MathUtils.clamp(lz0 * 0.1, -0.9, 0.9) * (1 - E); // 取景时不再随准星晃
    this.look.x = damp(this.look.x, lx, 3.5, dt); this.look.y = damp(this.look.y, lz, 3.5, dt);
    this.focus.x = damp(this.focus.x, x + this.look.x, fk, dt); this.focus.z = damp(this.focus.z, z + this.look.y, fk, dt); this.focus.y = damp(this.focus.y, y, 6, dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.9); this.kick.multiplyScalar(Math.exp(-dt * 16)); this.punch = Math.max(0, this.punch - dt * 2.2); this.dist = damp(this.dist, this.cine ? far : this.wantDist + (Math.max(this.far, this.wantDist) - this.wantDist) * E, this.cine || this.back < 1 ? 3 : 8, dt); this.apply();
  }
  private fx = 0; private fz = 0;
  /** 对焦纵深 f 的界：让高 y、纵深 z 的一点落在 v = k 上 */
  private bound(d: number, k: number, y: number, z: number): number { const s = Math.sin(PITCH), c = Math.cos(PITCH), t = Math.tan((this.cam.fov * Math.PI) / 360), Y = y - 0.9; return (k * t * (d - Y * s - z * c) - Y * c + z * s) / (s - k * t * c); }
  /** 头目登场特写：头顶连冠冕落在画面上方四分之一以下，脚在字幕之上；个子高的自动退远。返回机距，对焦写入 fz */
  private bust(f: Framed, d: number): number { for (; ; d += 0.5) { const hi = this.bound(d, 0.55, f.height * 1.1 + 0.5, f.z), lo = this.bound(d, -0.5, 0, f.z); if (hi >= lo || d >= 22) { this.fz = Math.min(Math.max(f.z, lo), hi); return d; } } }
  /** 机距 d 时最合适的对焦点(写入 fx/fz)；返回能否把首领与主角都装下。装不下时主角优先。
   *  竖向：点(高 Y、纵深 Pz)投到 v ≤ k·深度，对焦纵深 f 是它的一次式，于是每个点给出 f 的一个上界或下界，取交集即可。 */
  private frame(d: number, hx: number, hz: number): boolean {
    const c = Math.cos(PITCH), t = Math.tan((this.cam.fov * Math.PI) / 360), bound = (k: number, y: number, z: number): number => this.bound(d, k, y, z);
    const hi = bound(this.safe.top, 2.1, hz), lo = bound(this.safe.bottom, 0, hz + 0.4); let U = hi, L = lo, px = 0, pz = 0; for (const f of this.foes) { U = Math.min(U, bound(this.safe.top, f.height * 1.1 + 0.5 /* 冠冕、光轮高出身量 */, f.z)); L = Math.max(L, bound(this.safe.bottom, 0, f.z + f.radius)); } const a = this.foes[0]; if (a) { px = a.x - hx; pz = a.z - hz; }
    const clamp = THREE.MathUtils.clamp, z = Math.min(Math.max(hz + pz * 0.4, L), U); this.fz = clamp(z, lo, Math.max(lo, hi)); const w = (x: number, z0: number, r: number, side: number): number => x + side * (SIDE * t * this.cam.aspect * (d - (z0 - this.fz) * c) - r);
    const xl = w(hx, hz, 0.8, -1), xh = w(hx, hz, 0.8, 1); let l = xl, h = xh; for (const f of this.foes) { l = Math.max(l, w(f.x, f.z, f.radius + 0.6, -1)); h = Math.min(h, w(f.x, f.z, f.radius + 0.6, 1)); } this.fx = clamp(Math.min(Math.max(hx + px * 0.4, l), h), xl, xh); return U >= L && h >= l;
  }
  /** 装得下全员的最近机距 */
  private reach(hx: number, hz: number): number { const near = this.wantDist + 2, far = (this.foes[0]?.radius ?? 0) > 1.2 ? FAR_BIG : FAR; if (this.frame(near, hx, hz)) return near; if (!this.frame(far, hx, hz)) return far; let a = near, b = far; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (this.frame(m, hx, hz)) b = m; else a = m; } return b; }
  private apply(): void {
    const d = this.dist * (1 - this.punch * 0.07), s = this.trauma * this.trauma, n = (k: number) => Math.sin(this.t * 47 + k * 13.1) * 0.6 + Math.sin(this.t * 31.7 + k * 5.7) * 0.4;
    const ox = n(1) * s * 0.42 + this.kick.x, oz = n(2) * s * 0.34 + this.kick.y, f = this.focus;
    this.cam.position.set(f.x + ox, f.y + 0.9 + Math.sin(PITCH) * d, f.z + oz + Math.cos(PITCH) * d); this.cam.rotation.set(-PITCH, 0, n(3) * s * 0.012, 'YXZ'); this.cam.updateMatrixWorld(); U.uCam.value.copy(this.cam.position);
  }
  resize(aspect: number): void { this.cam.aspect = aspect; this.cam.updateProjectionMatrix(); }
  /** 屏幕归一坐标(-1..1) → 射线 */
  screenRay(nx: number, ny: number): THREE.Ray { this.ray.setFromCamera(this.ndc.set(nx, ny), this.cam); return this.ray.ray; }
  /** 射线与地形求交（逐次逼近高度） */
  ground(ray: THREE.Ray, height: (x: number, z: number) => number, out: { x: number; z: number }): void { let y = this.focus.y; for (let i = 0; i < 4; i++) { const t = (y - ray.origin.y) / ray.direction.y; out.x = ray.origin.x + ray.direction.x * t; out.z = ray.origin.z + ray.direction.z * t; y = height(out.x, out.z); } }
  project(x: number, y: number, z: number, w: number, h: number, out: { x: number; y: number }): void { V.set(x, y, z).project(this.cam); out.x = (V.x * 0.5 + 0.5) * w; out.y = (0.5 - V.y * 0.5) * h; }
}
const V = new THREE.Vector3();
