import * as THREE from 'three';
import { damp } from '../core/math';
import { U } from './globals';

const PITCH = (48.5 * Math.PI) / 180;
/** 俯视镜头：跟随惯性 + 瞄准前瞻 + 创伤式震动。 */
export class CameraRig {
  readonly cam = new THREE.PerspectiveCamera(32, 16 / 9, 2, 120);
  dist = 14.4; wantDist = 14.4; shakeScale = 1;
  readonly focus = new THREE.Vector3(); private look = new THREE.Vector2(); private trauma = 0; private kick = new THREE.Vector2(); private t = 0; private punch = 0;
  private ray = new THREE.Raycaster(); private ndc = new THREE.Vector2();
  /** 过场镜头：非空时缓移到该点并推近 */
  cine: { x: number; z: number; dist: number } | null = null; private back = 1;
  /** 首领战：镜头拉远，画面重心往首领偏，免得它的头顶到血条后面 */
  foe: { x: number; z: number; height: number; radius: number } | null = null; private duel = 0; /** 占地大的首领再退一截，四面的头都看得见 */ private wide = 0; private lean = new THREE.Vector2();
  /** 立即对准（传送/换区） */
  snap(x: number, y: number, z: number): void { this.focus.set(x, y, z); this.look.set(0, 0); this.apply(); }
  shake(strength: number, dir?: number): void { const s = strength * this.shakeScale; this.trauma = Math.min(1, this.trauma + s * 0.75); if (dir !== undefined) { this.kick.x += Math.sin(dir) * s * 0.35; this.kick.y += Math.cos(dir) * s * 0.35; } }
  /** 大招瞬间推近 */
  zoomPunch(k: number): void { this.punch = Math.max(this.punch, k); }
  zoom(delta: number): void { this.wantDist = Math.min(19, Math.max(11.5, this.wantDist + delta)); }
  update(x: number, y: number, z: number, aimX: number, aimZ: number, dt: number): void {
    if (this.cine) { x = aimX = this.cine.x; z = aimZ = this.cine.z; this.back = 0; } else this.back = Math.min(1, this.back + dt * 0.9); const fk = this.cine ? 3.2 : 3.2 + 7.8 * this.back * this.back;
    this.duel = damp(this.duel, this.foe && !this.cine ? 1 : 0, 2.2, dt); if (this.foe) { const ex = this.foe.x - x, ez = this.foe.z - z, L = Math.hypot(ex, ez) || 1, big = this.foe.radius > 1.2, k = (big ? Math.min(3.8, L * 0.46) : Math.min(3, L * 0.32)) / L; this.wide = damp(this.wide, big ? 4.2 : 0, 2, dt); this.lean.x = damp(this.lean.x, ex * k, 2.5, dt); this.lean.y = damp(this.lean.y, ez * k - (big ? 0.8 : this.foe.height > 2.4 ? 0.7 : 0), 2.5, dt); } x += this.lean.x * this.duel; z += this.lean.y * this.duel; aimX += this.lean.x * this.duel; aimZ += this.lean.y * this.duel;
    this.t += dt; const lx = THREE.MathUtils.clamp((aimX - x) * 0.1, -1.1, 1.1), lz = THREE.MathUtils.clamp((aimZ - z) * 0.1, -0.9, 0.9);
    this.look.x = damp(this.look.x, lx, 3.5, dt); this.look.y = damp(this.look.y, lz, 3.5, dt);
    this.focus.x = damp(this.focus.x, x + this.look.x, fk, dt); this.focus.z = damp(this.focus.z, z + this.look.y, fk, dt); this.focus.y = damp(this.focus.y, y, 6, dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.9); this.kick.multiplyScalar(Math.exp(-dt * 16)); this.punch = Math.max(0, this.punch - dt * 2.2); this.dist = damp(this.dist, this.cine ? this.cine.dist : this.wantDist + this.duel * (3 + this.wide), this.cine || this.back < 1 ? 3 : 8, dt); this.apply();
  }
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
