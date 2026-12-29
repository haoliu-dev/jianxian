import * as THREE from 'three';
import type { AreaTheme } from '../data/types';
import { U } from './globals';

interface Req { x: number; y: number; z: number; color: number; intensity: number; radius: number; score: number }
interface Temp { x: number; y: number; z: number; color: number; intensity: number; radius: number; t: number; life: number }
const STORM = new THREE.Color(0x8f94d8);
/** 光照：投影主光 + 半球 + 主角随身光 + 固定数量点光池(按重要度分配，数量恒定避免重编译)。 */
export class Lights {
  readonly sun = new THREE.DirectionalLight(0xffffff, 1); readonly hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1); readonly hero = new THREE.PointLight(0xffffff, 10, 12, 1.6); private pool: THREE.PointLight[] = []; private reqs: Req[] = []; private temps: Temp[] = []; readonly dir = new THREE.Vector3(); private baseSun = 1; flash = 0; private baseHemi = 1; private sunColor = new THREE.Color(); /** 0..1 乌云压顶：天劫等时刻把整片天光压暗转冷 */ gloom = 0;
  constructor(private scene: THREE.Scene, n: number, shadow: number) { this.sun.castShadow = true; this.setShadow(shadow); const c = this.sun.shadow.camera; c.left = -24; c.right = 24; c.top = 22; c.bottom = -22; c.near = 1; c.far = 90; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.035; this.sun.shadow.radius = 2.5; scene.add(this.sun, this.sun.target, this.hemi, this.hero); this.setCount(n); }
  setShadow(n: number): void { if (this.sun.shadow.mapSize.x === n) return; this.sun.shadow.mapSize.set(n, n); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
  setCount(n: number): void { while (this.pool.length < n) { const l = new THREE.PointLight(0, 0, 10, 1.7); this.scene.add(l); this.pool.push(l); } while (this.pool.length > n) { const l = this.pool.pop()!; l.removeFromParent(); l.dispose(); } }
  setTheme(t: AreaTheme): void { this.sunColor.set(t.sun.color); this.gloom = 0; this.baseSun = t.sun.intensity; this.dir.set(Math.sin(t.sun.azimuth) * Math.cos(t.sun.elevation), Math.sin(t.sun.elevation), Math.cos(t.sun.azimuth) * Math.cos(t.sun.elevation)); if (!t.sky && this.dir.z > 0) this.dir.z *= -0.6; this.dir.normalize(); this.hemi.color.set(t.hemi.sky); this.hemi.groundColor.set(t.hemi.ground); this.baseHemi = t.hemi.intensity; this.hero.color.set(t.heroLight.color); this.hero.intensity = t.heroLight.intensity; this.hero.distance = t.heroLight.radius; U.uRim.value.set(t.sun.color).multiplyScalar(0.85); }
  /** 本帧点光请求（投射物、常驻火源）。 */
  /** 场景固定灯火的倍率：大白天的灯不该把石板照穿。 */
  dim = 1;
  add(x: number, y: number, z: number, color: number, intensity: number, radius: number): void { this.reqs.push({ x, y, z, color, intensity: intensity * this.dim, radius, score: 0 }); }
  /** 瞬时闪光，自动衰减。 */
  burst(x: number, y: number, z: number, color: number, intensity: number, radius: number, life = 0.25): void { this.temps.push({ x, y, z, color, intensity, radius, t: 0, life }); if (this.temps.length > 24) this.temps.shift(); }
  update(fx: number, fy: number, fz: number, dt: number): void {
    const texel = 48 / this.sun.shadow.mapSize.x; const sx = Math.round(fx / texel) * texel, sz = Math.round((fz - 3) / texel) * texel; this.sun.target.position.set(sx, fy, sz); this.sun.position.set(sx + this.dir.x * 45, fy + this.dir.y * 45, sz + this.dir.z * 45); if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 3.2); const f = this.flash > 0.55 || (this.flash > 0.2 && this.flash < 0.4) ? this.flash : this.flash * 0.3; const G = this.gloom; this.sun.color.copy(this.sunColor).lerp(STORM, G * 0.8); this.sun.intensity = this.baseSun * (1 - G * 0.84) * (1 + f * 3.4); this.hemi.intensity = this.baseHemi * (1 - G * 0.68) * (1 + f * 2.2);
    this.hero.position.set(fx - 0.6, fy + 5, fz + 1.6); for (let i = this.temps.length - 1; i >= 0; i--) { const t = this.temps[i]!; t.t += dt; if (t.t >= t.life) { this.temps.splice(i, 1); continue; } const k = 1 - t.t / t.life; this.add(t.x, t.y, t.z, t.color, t.intensity * k * k, t.radius); }
    for (const r of this.reqs) { const d = Math.hypot(r.x - fx, r.z - fz); r.intensity *= 1 - THREE.MathUtils.smoothstep(d, 16, 24); r.score = r.intensity * r.radius / (6 + d); } this.reqs.sort((a, b) => b.score - a.score); this.pool.forEach((l, i) => { const r = this.reqs[i]; if (r && r.intensity > 0.01) { l.position.set(r.x, r.y, r.z); l.color.set(r.color); l.intensity = r.intensity; l.distance = r.radius; } else l.intensity = 0; }); this.reqs.length = 0;
  }
}
