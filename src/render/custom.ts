import * as THREE from 'three';
import { DB } from '../data/registry';
import type { Sim, WorldObject } from '../sim/sim';
import { assets } from './assets';
import { fallbackGeometry } from './fallback';
import { fire } from './objects';
import { patchProp } from './props';
import type { Fx } from './fx/system';

interface Look { model?: string; /** 还没轮到时的模型 */ off?: string; /** 灯光: 高度、颜色 */ light?: [y: number, color: number]; /** 总把正脸朝向镜头 */ front?: boolean; /** 现画的痕迹，朝 dir 指向下一处 */ trace?: 'prints' | 'thread'; scale?: number; /** 未触碰时的符光颜色 */ mark?: number; fire?: [y: number, color: number, size: number]; rot?: number }
/** 任务/事件物件外观。未列者按 PropDef 同名件画；两处都没有则只画地上的符印。 */
const LOOK: Record<string, Look> = {
  quest_mark: { mark: 0xffc46a }, rabbit_lantern: { model: 'rabbit_lantern', off: 'rabbit_lantern_off', scale: 1.25, mark: 0xffc46a, light: [2.4, 0xffc070], front: true }, red_thread: { model: 'bam_pair', scale: 0.5, mark: 0xff5a48, trace: 'thread' }, boot_prints: { mark: 0x9fe8ff, trace: 'prints' }, lantern: { model: 'act1_lantern', mark: 0xffc46a, fire: [2.1, 0xff8a3c, 0.8] }, village_bell: { model: 'burnt_bell', mark: 0xffc46a }, gate: { model: 'dun_lever', mark: 0x5fe0b0 },
  ev_incense: { model: 'act1_altar', mark: 0xffc46a, fire: [1.3, 0xffa040, 0.7] }, chest_cursed: { model: 'act1_chest', scale: 1.5, mark: 0xff4030 }, altar_blood: { model: 'act1_altar', scale: 1.1, mark: 0xd02018, fire: [1.35, 0xff2a18, 1.2] }, event_mark: { mark: 0xffc46a }, rift_altar: {}, fate_lamp: { fire: [2.3, 0xffa850, 0.8] },
};
function trace(fx: Fx, kind: 'prints' | 'thread', o: WorldObject, y: number, dim: boolean): void {
  const sx = Math.sin(o.dir), cz = Math.cos(o.dir), a = dim ? 0.45 : 0.85;
  if (kind === 'prints') { for (let i = 0; i < 9; i++) { const f = i * 0.66 - 1.6, s = i % 2 ? 0.24 : -0.24, x = o.x + sx * f + cz * s, z = o.z + cz * f - sx * s; fx.ground('shadow', x + sx * 0.13, z + cz * 0.13, 0.36, o.dir, 0x07142c, a + 0.15, 0); fx.ground('shadow', x - sx * 0.16, z - cz * 0.16, 0.26, o.dir, 0x07142c, a + 0.15, 0); } return; }
  // 竹上缠三圈，线头往下一处飘
  for (let i = 0; i < 18; i++) { const u = i * 1.05; fx.sprite('glow', o.x + Math.sin(u) * 0.24, y + 0.95 + i * 0.012, o.z + Math.cos(u) * 0.24, 0.13, 0xe01818, a, 1, 0); }
  for (let i = 0; i < 26; i++) { const k = i / 25, d = 0.25 + k * 3.4, w = Math.sin(fx.time * 2 + k * 6) * 0.09 * k; fx.sprite('glow', o.x + sx * d + cz * w, y + 1.05 - Math.sin(k * Math.PI) * 0.3 - k * 0.45, o.z + cz * d - sx * w, 0.12, 0xe01818, a * (1 - k * 0.5), 1, 0); }
}
class Pool {
  readonly group = new THREE.Group(); private meshes: THREE.InstancedMesh[] = []; private n = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private U = new THREE.Vector3(0, 1, 0); private c = new THREE.Color();
  constructor(id: string, private cap: number) { void this.load(id); }
  private async load(id: string): Promise<void> {
    const model = assets.has('env/' + id) ? await assets.model('env/' + id) : await assets.model(id); const add = (g: THREE.BufferGeometry, mt: THREE.Material): void => { const im = new THREE.InstancedMesh(g, patchProp(mt, 0, false), this.cap); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.count = 0; im.setColorAt(0, this.c.set(0xffffff)); this.meshes.push(im); this.group.add(im); };
    if (!model) { add(fallbackGeometry('small_shrine'), new THREE.MeshStandardMaterial({ vertexColors: true })); return; } model.scene.updateMatrixWorld(true); model.scene.traverse((o) => { const k = o as THREE.Mesh; if (k.isMesh) add(k.geometry.clone().applyMatrix4(k.matrixWorld), Array.isArray(k.material) ? k.material[0]! : k.material); });
  }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, rot: number, scale: number, color: number): void { if (this.n >= this.cap) return; this.m.compose(this.p.set(x, y, z), this.q.setFromAxisAngle(this.U, rot), this.s.setScalar(scale)); for (const i of this.meshes) { i.setMatrixAt(this.n, this.m); i.setColorAt(this.n, this.c.set(color)); } this.n++; }
  end(): void { for (const i of this.meshes) { i.count = this.n; i.visible = this.n > 0; i.instanceMatrix.needsUpdate = true; if (i.instanceColor) i.instanceColor.needsUpdate = true; } }
}
/** 任务件、事件件、封门、渡石、回城门、机关，以及 NPC 头顶的话头。 */
export class Customs {
  readonly group = new THREE.Group(); private pools = new Map<string, Pool>(); private open = new Map<number, number>();
  private pool(id: string, cap = 16): Pool { let p = this.pools.get(id); if (!p) { this.pools.set(id, (p = new Pool(id, cap))); this.group.add(p.group); } return p; }
  update(sim: Sim, dt: number, fx: Fx): void {
    const H = sim.player, t = fx.time; for (const p of this.pools.values()) p.begin(); const far = (x: number, z: number): boolean => Math.abs(x - H.x) > 26 || Math.abs(z - H.z) > 23;
    for (const o of sim.objects) {
      if (far(o.x, o.z)) continue; const y = fx.groundY(o.x, o.z);
      if (o.kind === 'npc') { if (sim.world.hasNews(o.def)) { const h = o.def === 'xiaoman' ? 1.75 : 2.35; fx.sprite('glow', o.x, y + h, o.z, 0.5, 0xffb84a, 0.4, 1.2); fx.sprite('rune', o.x, y + h + Math.sin(t * 2.6) * 0.06, o.z, 0.34, 0xffd890, 0.95, 2.4); } continue; }
      if (o.kind === 'waypoint') { this.pool('act1_waypoint', 4).put(o.x, y, o.z, o.dir, 1, 0xffffff); const on = !!sim.hero.seen['wp:' + sim.map.def.id]; fx.lights.add(o.x, y + 1.2, o.z, 0x5fd8b8, on ? 22 : 8, 8); if (on) { fx.sprite('glow', o.x, y + 1.35, o.z, 0.8 + Math.sin(t * 2) * 0.08, 0x5fd8b8, 0.4, 1.2); if (Math.random() < dt * 6) fx.emit({ tex: 'ember', x: o.x, y: y + 0.2, z: o.z, spread: 1.1, up: [0.6, 1.8], size: [0.025, 0.05], life: [0.8, 1.6], color: 0x8fffe0, bright: 3 }); } continue; }
      if (o.kind === 'exit' && o.def === 'portal') { this.portal(o, y, dt, fx); continue; } if (o.kind !== 'custom') continue;
      const dim = o.life <= 0 && o.data.startsWith('q:'), L = LOOK[o.def] ?? {}, pd = DB.props.get(o.def), model = (dim ? L.off : undefined) ?? L.model ?? pd?.model; if (L.trace) trace(fx, L.trace, o, y, dim); if (model) this.pool(model).put(o.x, y - 0.03, o.z, L.front ? Math.sin(o.id * 1.7) * 0.4 : o.dir, (L.scale ?? 1) * o.scale, dim && !L.off ? 0x6f7078 : o.used && L.mark ? 0x8a8680 : 0xffffff); if (dim) { if (!model && !L.trace) fx.sprite('glow', o.x, y + 0.4, o.z, 0.5, L.mark ?? 0xffc46a, 0.16, 0.8); continue; } if (o.def === 'dun_tomb_door') { if (Math.random() < dt * 2) fx.emit({ tex: 'glow', x: o.x, y: y + 1.6, z: o.z, spread: 1.2, up: [0.1, 0.5], size: [0.08, 0.16], life: [0.6, 1.2], color: 0x5fd8a0, bright: 1.4 }); fx.lights.add(o.x, y + 2, o.z + 1.4, 0x4fd89a, 14, 6); }
      if (L.light) { fx.lights.add(o.x, y + L.light[0], o.z, L.light[1], 5, 5); }
      if (L.fire && !(o.used && o.def === 'altar_blood')) { fire(fx, o.x, y + L.fire[0], o.z, L.fire[1], dt, L.fire[2]); fx.lights.add(o.x, y + L.fire[0] + 0.4, o.z, L.fire[1], 24, 8); }
      if (L.mark !== undefined || !model) { if (o.used) continue; const col = L.mark ?? 0xffc46a; fx.footRing(o.x, o.z, 1.05 + Math.sin(t * 2.4) * 0.05, col, 0.5); fx.sprite('rune', o.x, y + 0.9 + (model ? 1 : 0) + Math.sin(t * 2 + o.id) * 0.07, o.z, 0.42, col, 0.85, 2.2); if (!L.light && L.trace !== 'prints') fx.sprite('glow', o.x, y + 0.5, o.z, 0.9, col, 0.25, 1); if (Math.random() < dt * 8) fx.emit({ tex: 'ember', x: o.x, y: y + 0.1, z: o.z, spread: 0.7, up: [0.6, 1.8], size: [0.02, 0.05], life: [0.6, 1.3], color: col, bright: 4 }); if (!model && !L.trace) fx.lights.add(o.x, y + 1.2, o.z, col, 14, 6); }
    }
    // 冰面与坠台：三态同位替换；坠台先抖后落，复原时从云里浮上来
    for (const h of sim.map.hazards) {
      if (far(h.x, h.z)) continue; const y = fx.groundY(h.x, h.z), k = h.st === 1 ? Math.sin(t * 60) * 0.03 : 0; if (h.kind === 'ice') { this.pool(h.st === 2 ? 'snow_ice_hole' : h.st === 1 || h.load > 0.5 ? 'snow_ice_crack' : 'snow_ice', 24).put(h.x + k, y - 0.02, h.z, h.rot, h.r / 2.1, 0xffffff); continue; }
      const dy = h.st === 2 ? (h.t > 3.3 ? -Math.pow((4 - h.t) / 0.7, 2) * 3 : -9 * h.t * h.t) : h.st === 1 ? k - 0.06 : 0; if (dy < -14) continue; this.pool('sky_lift_fall', 24).put(h.x + k, y + 0.02 + dy, h.z, h.rot, h.r / 1.6, 0xffffff); if (h.st < 2) fx.lights.add(h.x, y + 0.5, h.z, 0xff9a40, 9, 5);
    }
    for (const g of sim.world.traps) {
      if (far(g.x, g.z)) continue; const y = fx.groundY(g.x, g.z); if (g.kind === 'spikes') { this.pool('dun_trap_plate', 24).put(g.x, y + 0.01, g.z, g.dir, 1, g.up > 0 && g.up < 0.4 ? 0xffb0a0 : 0xffffff); if (g.up > 0) this.pool('dun_trap_spikes', 24).put(g.x + (g.up < 0.4 ? Math.sin(t * 70) * 0.02 : 0), y - 0.8 * (1 - g.up), g.z, g.dir, 1, 0xffffff); continue; }
      const sx = Math.sin(g.dir), sz = Math.cos(g.dir), mx = g.x + sx * 0.6, mz = g.z + sz * 0.6; if (g.up > 0 && g.up < 0.4) fx.sprite('glow', mx, y + 0.94, mz, 0.3 + g.up, 0xff7a20, 0.8, 2); if (g.up > 0.8) { fx.lights.add(mx + sx * 2.5, y + 1.1, mz + sz * 2.5, 0xff6a20, 40, 8); const n = dt * 90; for (let i = 0; i < n; i++) if (Math.random() < n - i) { const q = Math.random() * 5.6; fx.emit({ tex: 'glow', x: mx + sx * q, y: y + 0.9 - q * 0.05, z: mz + sz * q, spread: 0.1 + q * 0.09, up: [0.2, 1], size: [0.25 + q * 0.05, 0.4 + q * 0.09], grow: -0.3, life: [0.12, 0.3], color: 0xff8a30, color2: 0xd02a08, bright: 1.7 }); } }
    }
    const c = sim.world.channeling; if (c !== null) { const y = fx.groundY(H.x, H.z); fx.ground('array', H.x, H.z, 1.5 * Math.min(1, c * 3), t * 0.8, 0x5fd8b8, 0.8); if (Math.random() < dt * 40) { const a = Math.random() * 6.28; fx.emit({ tex: 'streak', x: H.x + Math.sin(a) * 1.3, y: y + 0.1, z: H.z + Math.cos(a) * 1.3, up: [2 + c * 4, 4 + c * 5], size: [0.1, 0.25], life: [0.3, 0.6], color: 0x8fffe0, bright: 2.5 }); } fx.lights.add(H.x, y + 1, H.z, 0x5fd8b8, 30 * c, 8); }
    for (const p of this.pools.values()) p.end();
  }
  private portal(o: WorldObject, y: number, dt: number, fx: Fx): void { const u = Math.min(1, (this.open.get(o.id) ?? 0) + dt * 1.6); this.open.set(o.id, u); const t = fx.time; for (let i = 0; i < 3; i++) fx.ground('array', o.x, o.z, (1.5 - i * 0.35) * u, t * (i % 2 ? -0.7 : 0.5), i ? 0x8fffe0 : 0x2f9a80, 0.55); fx.sprite('glow', o.x, y + 1.1, o.z, 1.7 * u, 0x2fc8a0, 0.5, 1.1); fx.sprite('glow', o.x, y + 1.1, o.z, 0.8 * u, 0xd8fff0, 0.55, 1.6); fx.lights.add(o.x, y + 1.4, o.z, 0x5fd8b8, 34 * u, 10); const n = dt * 34; for (let i = 0; i < n; i++) if (Math.random() < n - i) { const a = t * 3 + Math.random() * 6.28, r = 0.95 * u; fx.emit({ tex: 'streak', x: o.x + Math.sin(a) * r, y: y + 0.1 + Math.random() * 1.7, z: o.z + Math.cos(a) * r, up: [0.8, 2.2], size: [0.1, 0.24], life: [0.3, 0.7], color: 0x7fffdc, bright: 2.2 }); } }
}
