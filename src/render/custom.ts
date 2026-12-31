import * as THREE from 'three';
import { DB } from '../data/registry';
import type { Sim, WorldObject } from '../sim/sim';
import { assets } from './assets';
import { objectScale } from './clear';
import { fallbackGeometry } from './fallback';
import { fire } from './objects';
import { patchProp } from './props';
import type { Fx } from './fx/system';

interface Look { model?: string; /** 还没轮到时的模型 */ off?: string; /** 灯光: 高度、颜色 */ light?: [y: number, color: number]; /** 总把正脸朝向镜头 */ front?: boolean; /** 现画的痕迹，朝 dir 指向下一处 */ trace?: 'prints' | 'thread'; scale?: number; /** 未触碰时的符光颜色 */ mark?: number; fire?: [y: number, color: number, size: number]; rot?: number }
/** 任务/事件物件外观。未列者按 PropDef 同名件画；两处都没有则只画地上的符印。 */
const LOOK: Record<string, Look> = {
  quest_mark: { mark: 0xffc46a }, rabbit_lantern: { model: 'rabbit_lantern', off: 'rabbit_lantern_off', scale: 1.25, mark: 0xffc46a, light: [2.4, 0xffc070], front: true }, red_thread: { model: 'bam_pair', scale: 0.5, mark: 0xff5a48, trace: 'thread' }, boot_prints: { mark: 0x9fe8ff, trace: 'prints' }, lantern: { model: 'act1_lantern', mark: 0xffc46a, fire: [2.1, 0xff8a3c, 0.8] }, village_bell: { model: 'burnt_bell', mark: 0xffc46a }, gate: { model: 'dun_lever', mark: 0x5fe0b0 }, village_door: { mark: 0xffc46a },
  ev_incense: { model: 'act1_altar', mark: 0xffc46a, fire: [1.3, 0xffa040, 0.7] }, chest_cursed: { model: 'act1_chest', scale: 1.5, mark: 0xff4030 }, altar_blood: { model: 'act1_altar', scale: 1.1, mark: 0xd02018, fire: [1.35, 0xff2a18, 1.2] }, event_mark: { mark: 0xffc46a }, rift_altar: {}, fate_lamp: { fire: [2.3, 0xffa850, 0.8] },
};
/** 靴印：前掌一块、后跟一块，深蓝压进雪里，外头翻起一圈雪沿。脚尖朝 +Z。 */
function printGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color();
  // 轮廓各为 [z, 半宽] 自后向前：前掌脚尖收窄，后跟短而平，中间留一道缝；雪沿是整只靴子一圈
  const sole = [[-0.05, 0.1], [0.03, 0.125], [0.14, 0.158], [0.26, 0.165], [0.36, 0.135], [0.43, 0.085], [0.47, 0.03]], heel = [[-0.35, 0.05], [-0.32, 0.095], [-0.24, 0.112], [-0.15, 0.106], [-0.11, 0.1]], rim = [[-0.44, 0.05], [-0.41, 0.14], [-0.29, 0.195], [-0.1, 0.18], [0.1, 0.235], [0.27, 0.245], [0.41, 0.19], [0.51, 0.11], [0.56, 0.03]];
  const fan = (l: number[][], grow: number, y: number, hex: number, wob = 0): void => { c.set(hex); const mid = (l[0]![0]! + l.at(-1)![0]!) / 2, ring = [...l.map(([z, w], i) => [w! + grow + Math.sin(i * 2.3) * wob, z! + Math.sign(z! - mid) * grow]), ...[...l].reverse().map(([z, w], i) => [-w! - grow - Math.sin(i * 1.7) * wob, z! + Math.sign(z! - mid) * grow])], b = pos.length / 3; pos.push(0, y, mid); col.push(c.r, c.g, c.b); for (const [x, z] of ring) { pos.push(x!, y, z!); col.push(c.r, c.g, c.b); } for (let i = 0; i < ring.length; i++) idx.push(b, b + 1 + ((i + 1) % ring.length), b + 1 + i); };
  fan(rim, 0, 0.02, 0xeef6ff, 0.018); for (const l of [sole, heel]) { fan(l, 0.014, 0.03, 0x8fb0d2); fan(l, -0.008, 0.036, 0x2b4a72); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
class Prints {
  readonly mesh = new THREE.InstancedMesh(printGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 60); private n = 0; private m = new THREE.Matrix4(); private k = new THREE.Vector3(1.15, 1, 1.15); private c = new THREE.Color();
  constructor() { this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.count = 0; this.mesh.visible = false; this.mesh.setColorAt(0, this.c.set(0xffffff)); }
  begin(): void { this.n = 0; }
  /** 一串七个，左右交替，步子拉开，脚尖略外撇。 */
  put(o: WorldObject, fx: Fx, dim: boolean): void { const sx = Math.sin(o.dir), cz = Math.cos(o.dir); for (let i = 0; i < 7 && this.n < 60; i++) { const f = i * 0.95 - 1.9, s = i % 2 ? 0.27 : -0.27, x = o.x + sx * f + cz * s, z = o.z + cz * f - sx * s; this.m.makeRotationY(o.dir + (i % 2 ? 0.14 : -0.14)).scale(this.k).setPosition(x, fx.groundY(x, z) + 0.03, z); this.mesh.setMatrixAt(this.n, this.m); this.mesh.setColorAt(this.n++, this.c.set(dim ? 0xb4c0d0 : 0xffffff)); } }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
}
function thread(fx: Fx, o: WorldObject, y: number, dim: boolean): void {
  const sx = Math.sin(o.dir), cz = Math.cos(o.dir), a = dim ? 0.45 : 0.85;
  // 竹上缠三圈，线头往下一处飘
  for (let i = 0; i < 18; i++) { const u = i * 1.05; fx.sprite('glow', o.x + Math.sin(u) * 0.24, y + 0.95 + i * 0.012, o.z + Math.cos(u) * 0.24, 0.13, 0xe01818, a, 1, 0); }
  for (let i = 0; i < 26; i++) { const k = i / 25, d = 0.25 + k * 3.4, w = Math.sin(fx.time * 2 + k * 6) * 0.09 * k; fx.sprite('glow', o.x + sx * d + cz * w, y + 1.05 - Math.sin(k * Math.PI) * 0.3 - k * 0.45, o.z + cz * d - sx * w, 0.12, 0xe01818, a * (1 - k * 0.5), 1, 0); }
}
class Pool {
  readonly group = new THREE.Group(); private meshes: THREE.InstancedMesh[] = []; private n = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private U = new THREE.Vector3(0, 1, 0); private c = new THREE.Color();
  readonly ready: Promise<void>; constructor(id: string, private cap: number) { this.ready = this.load(id); }
  private async load(id: string): Promise<void> {
    const model = assets.has('env/' + id) ? await assets.model('env/' + id) : await assets.model(id); const add = (g: THREE.BufferGeometry, mt: THREE.Material): void => { const im = new THREE.InstancedMesh(g, patchProp(mt, 0, false), this.cap); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.count = 0; im.setColorAt(0, this.c.set(0xffffff)); this.meshes.push(im); this.group.add(im); };
    if (!model) { add(fallbackGeometry('small_shrine'), new THREE.MeshStandardMaterial({ vertexColors: true })); return; } model.scene.updateMatrixWorld(true); model.scene.traverse((o) => { const k = o as THREE.Mesh; if (k.isMesh) add(k.geometry.clone().applyMatrix4(k.matrixWorld), Array.isArray(k.material) ? k.material[0]! : k.material); });
  }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, rot: number, scale: number, color: number): void { if (this.n >= this.cap) return; this.m.compose(this.p.set(x, y, z), this.q.setFromAxisAngle(this.U, rot), this.s.setScalar(scale)); for (const i of this.meshes) { i.setMatrixAt(this.n, this.m); i.setColorAt(this.n, this.c.set(color)); } this.n++; }
  end(): void { for (const i of this.meshes) { i.count = this.n; i.visible = this.n > 0; i.instanceMatrix.needsUpdate = true; if (i.instanceColor) i.instanceColor.needsUpdate = true; } }
}
/** 台面上塌出的坑：碎沿、对面的断壁、底下的云。镜头从南往下看，云那一片就往南挪、露出北壁。 */
function pitGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color(), N = 40; const disc = (y: number, pt: (u: number, i: number) => [number, number], mid: [number, number], a: number, b: number): void => { const k = pos.length / 3; pos.push(mid[0], y, mid[1]); c.set(a); col.push(c.r, c.g, c.b); for (let i = 0; i < N; i++) { const [x, z] = pt((i / N) * 6.2832, i); pos.push(x, y, z); c.set(b); col.push(c.r, c.g, c.b); } for (let i = 0; i < N; i++) idx.push(k, k + 1 + i, k + 1 + ((i + 1) % N)); };
  const jag = (i: number): number => 0.97 + Math.sin(i * 2.7) * 0.035 + Math.sin(i * 5.1) * 0.025; disc(0.03, (u, i) => [Math.sin(u) * (jag(i) + 0.07), Math.cos(u) * (jag(i) + 0.07)], [0, 0], 0xfff2dc, 0xc8b4c8); disc(0.036, (u, i) => [Math.sin(u) * jag(i), Math.cos(u) * jag(i)], [0, -0.6], 0x8a78a8, 0x5a4a80);
  disc(0.042, (u, i) => { let x = Math.sin(u) * 0.9, z = Math.cos(u) * 0.9 + 0.42; const L = Math.hypot(x, z), m = jag(i) - 0.01; if (L > m) { x *= m / L; z *= m / L; } return [x, z]; }, [0, 0.35], 0xd8d0ff, 0x7f86d8);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** 任务件、事件件、封门、渡石、回城门、机关，以及 NPC 头顶的话头。 */
export class Customs {
  readonly group = new THREE.Group(); private prints = new Prints(); private pools = new Map<string, Pool>(); private open = new Map<number, number>(); private pits = new THREE.InstancedMesh(pitGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 12); private pm = new THREE.Matrix4();
  constructor() { this.pits.frustumCulled = false; this.pits.count = 0; this.group.add(this.prints.mesh, this.pits); }
  private pool(id: string, cap = 16): Pool { let p = this.pools.get(id); if (!p) { this.pools.set(id, (p = new Pool(id, cap))); this.group.add(p.group); } return p; }
  /** 本区可能用到的件进区时就备好：在场的、机关与冰面、任务与奇遇要摆出来的。否则走近才现载，正打着顿一下。 */
  async preload(sim: Sim): Promise<void> {
    const area = sim.map.def, want = new Map<string, number>(), look = (def: string): void => { const L = LOOK[def] ?? {}, m = L.model ?? DB.props.get(def)?.model; if (m) want.set(m, 16); if (L.off) want.set(L.off, 16); };
    for (const o of sim.objects) if (o.kind === 'waypoint') want.set('act1_waypoint', 4); else if (o.kind === 'custom') look(o.def);
    for (const h of sim.map.hazards) for (const m of h.kind === 'ice' ? ['snow_ice', 'snow_ice_crack', 'snow_ice_hole'] : ['sky_lift_fall']) want.set(m, 24); if (sim.world.traps.length) for (const m of ['dun_trap_plate', 'dun_trap_spikes']) want.set(m, 24);
    if (area.events?.length) for (const d of ['ev_incense', 'chest_cursed', 'altar_blood']) look(d); if (sim.map.markers.some((k) => k.kind === 'lamp')) for (const d of ['fate_lamp', 'fate_lamp_off', 'fate_chain_cut']) look(d); for (const g of area.gates ?? []) look(g.prop);
    for (const q of DB.quests.values()) if (!sim.hero.quests[q.id]?.done) for (const s of q.steps) if (s.area === area.id && s.prop) for (const d of [s.prop, s.prop + '_open', s.wreck ?? '']) look(d);
    await Promise.all([...want].map(([id, cap]) => this.pool(id, cap).ready));
  }
  update(sim: Sim, dt: number, fx: Fx): void {
    const H = sim.player, t = fx.time; for (const p of this.pools.values()) p.begin(); this.prints.begin(); const far = (x: number, z: number): boolean => Math.abs(x - H.x) > 26 || Math.abs(z - H.z) > 23;
    for (const o of sim.objects) {
      if (far(o.x, o.z)) continue; const y = fx.groundY(o.x, o.z);
      if (o.kind === 'npc') { if (sim.world.hasNews(o.def)) { const h = o.def === 'xiaoman' ? 1.75 : 2.35; fx.sprite('glow', o.x, y + h, o.z, 0.5, 0xffb84a, 0.4, 1.2); fx.sprite('rune', o.x, y + h + Math.sin(t * 2.6) * 0.06, o.z, 0.34, 0xffd890, 0.95, 2.4); } continue; }
      if (o.kind === 'breakable') { if (o.data === 'grown' && !o.used) { const u = Math.min(1, (this.open.get(o.id) ?? 0) + dt * 4); this.open.set(o.id, u); this.pool('bam_cut').put(o.x, y - 2.2 * (1 - u), o.z, o.dir, 1.08, 0xffffff); } continue; }
      if (o.kind === 'waypoint') { this.pool('act1_waypoint', 4).put(o.x, y, o.z, o.dir, 1, 0xffffff); const on = !!sim.hero.seen['wp:' + sim.map.def.id]; fx.lights.add(o.x, y + 1.2, o.z, 0x5fd8b8, on ? 22 : 8, 8); if (on) { fx.sprite('glow', o.x, y + 1.35, o.z, 0.8 + Math.sin(t * 2) * 0.08, 0x5fd8b8, 0.4, 1.2); if (Math.random() < dt * 6) fx.emit({ tex: 'ember', x: o.x, y: y + 0.2, z: o.z, spread: 1.1, up: [0.6, 1.8], size: [0.025, 0.05], life: [0.8, 1.6], color: 0x8fffe0, bright: 3 }); } continue; }
      if (o.kind === 'exit' && o.def === 'portal') { this.portal(o, y, dt, fx); continue; } if (o.kind !== 'custom') continue;
      const dim = o.life <= 0 && o.data.startsWith('q:'), L = LOOK[o.def] ?? {}, pd = DB.props.get(o.def), model = (dim ? L.off : undefined) ?? L.model ?? pd?.model; if (L.trace === 'prints') this.prints.put(o, fx, dim); else if (L.trace) thread(fx, o, y, dim); if (model) this.pool(model).put(o.x, y - 0.03, o.z, L.front ? Math.sin(o.id * 1.7) * 0.4 : o.dir, (L.scale ?? 1) * o.scale * objectScale(o, sim.time), dim && !L.off ? 0x6f7078 : o.used && L.mark ? 0x8a8680 : 0xffffff); if (dim) { if (!model && !L.trace) fx.sprite('glow', o.x, y + 0.4, o.z, 0.5, L.mark ?? 0xffc46a, 0.16, 0.8); continue; } if (o.def === 'dun_tomb_door') { if (Math.random() < dt * 2) fx.emit({ tex: 'glow', x: o.x, y: y + 1.6, z: o.z, spread: 1.2, up: [0.1, 0.5], size: [0.08, 0.16], life: [0.6, 1.2], color: 0x5fd8a0, bright: 1.4 }); fx.lights.add(o.x, y + 2, o.z + 1.4, 0x4fd89a, 14, 6); }
      if (L.light) { fx.lights.add(o.x, y + L.light[0], o.z, L.light[1], 5, 5); }
      if (L.fire && !(o.used && o.def === 'altar_blood')) { fire(fx, o.x, y + L.fire[0], o.z, L.fire[1], dt, L.fire[2]); fx.lights.add(o.x, y + L.fire[0] + 0.4, o.z, L.fire[1], 24, 8); }
      if (L.mark !== undefined || !model) { if (o.used) continue; const col = L.mark ?? 0xffc46a; fx.footRing(o.x, o.z, 1.05 + Math.sin(t * 2.4) * 0.05, col, 0.5); fx.sprite('rune', o.x, y + 0.9 + (model ? 1 : 0) + Math.sin(t * 2 + o.id) * 0.07, o.z, 0.42, col, 0.85, 2.2); if (!L.light && L.trace !== 'prints') fx.sprite('glow', o.x, y + 0.5, o.z, 0.9, col, 0.25, 1); if (Math.random() < dt * 8) fx.emit({ tex: 'ember', x: o.x, y: y + 0.1, z: o.z, spread: 0.7, up: [0.6, 1.8], size: [0.02, 0.05], life: [0.6, 1.3], color: col, bright: 4 }); if (!model && !L.trace) fx.lights.add(o.x, y + 1.2, o.z, col, 14, 6); }
    }
    // 冰面与坠台：三态同位替换；坠台先抖后落，复原时从云里浮上来
    let np = 0; for (const h of sim.map.hazards) {
      if (far(h.x, h.z)) continue; const y = fx.groundY(h.x, h.z), k = h.st === 1 ? Math.sin(t * 60) * 0.03 : 0; if (h.kind === 'ice') { this.pool(h.st === 2 ? 'snow_ice_hole' : h.st === 1 || h.load > 0.5 ? 'snow_ice_crack' : 'snow_ice', 24).put(h.x + k, y - 0.02, h.z, h.rot, h.r / 2.1, 0xffffff); continue; }
      const dy = h.st === 2 ? (h.t > 3.3 ? -Math.pow((4 - h.t) / 0.7, 2) * 3 : -9 * h.t * h.t) : h.st === 1 ? k - 0.06 : 0; if (h.slab && h.st === 2 && np < 12) this.pits.setMatrixAt(np++, this.pm.makeScale(h.r, 1, h.r).setPosition(h.x, y + 0.06, h.z)); if (dy < -14 || (h.slab && h.st === 2 && h.t > 0.35 && h.t < 3.3)) continue; this.pool('sky_lift_fall', 24).put(h.x + k, y + (h.slab ? 0.1 : 0.02) + dy, h.z, h.rot, h.r / 1.6, 0xffffff); if (h.st < 2) fx.lights.add(h.x, y + 0.5, h.z, 0xff9a40, 9, 5);
    }
    this.pits.count = np; this.pits.visible = np > 0; this.pits.instanceMatrix.needsUpdate = true;
    for (const g of sim.world.traps) {
      if (far(g.x, g.z)) continue; const y = fx.groundY(g.x, g.z); if (g.kind === 'spikes') { this.pool('dun_trap_plate', 24).put(g.x, y + 0.01, g.z, g.dir, 1, g.up > 0 && g.up < 0.4 ? 0xffb0a0 : 0xffffff); if (g.up > 0) this.pool('dun_trap_spikes', 24).put(g.x + (g.up < 0.4 ? Math.sin(t * 70) * 0.02 : 0), y - 0.8 * (1 - g.up), g.z, g.dir, 1, 0xffffff); continue; }
      const sx = Math.sin(g.dir), sz = Math.cos(g.dir), mx = g.x + sx * 0.6, mz = g.z + sz * 0.6; if (g.up > 0 && g.up < 0.4) fx.sprite('glow', mx, y + 0.94, mz, 0.3 + g.up, 0xff7a20, 0.8, 2); if (g.up > 0.8) { fx.lights.add(mx + sx * 2.5, y + 1.1, mz + sz * 2.5, 0xff6a20, 40, 8); const n = dt * 90; for (let i = 0; i < n; i++) if (Math.random() < n - i) { const q = Math.random() * 5.6; fx.emit({ tex: 'glow', x: mx + sx * q, y: y + 0.9 - q * 0.05, z: mz + sz * q, spread: 0.1 + q * 0.09, up: [0.2, 1], size: [0.25 + q * 0.05, 0.4 + q * 0.09], grow: -0.3, life: [0.12, 0.3], color: 0xff8a30, color2: 0xd02a08, bright: 1.7 }); } }
    }
    // 守护圈：沿边一圈浮火，走近才亮；出了圈转红急闪
    const G = sim.world.hold(); if (G) { const d = Math.hypot(H.x - G.x, H.z - G.z), out = G.left !== null, a = out ? 0.7 + 0.3 * Math.sin(t * 12) : Math.min(0.9, Math.max(0.25, (d - G.r + 12) / 10)), col = out ? 0xff3a20 : 0xffc46a, n = 252; for (let i = 0; i < n; i++) { const u = (i / n) * Math.PI * 2, x = G.x + Math.sin(u) * G.r, z = G.z + Math.cos(u) * G.r; if (far(x, z)) continue; const y = fx.groundY(x, z), w = Math.sin(t * 3 + i * 1.7) * 0.05; fx.sprite('glow', x, y + 0.2, z, 0.3, col, a, 2.2); if (i % 7 === 0) fx.sprite('rune', x, y + 0.85 + w, z, 0.34, col, a, 2.2); } }
    const c = sim.world.channeling; if (c !== null) { const y = fx.groundY(H.x, H.z); fx.ground('array', H.x, H.z, 1.5 * Math.min(1, c * 3), t * 0.8, 0x5fd8b8, 0.8); if (Math.random() < dt * 40) { const a = Math.random() * 6.28; fx.emit({ tex: 'streak', x: H.x + Math.sin(a) * 1.3, y: y + 0.1, z: H.z + Math.cos(a) * 1.3, up: [2 + c * 4, 4 + c * 5], size: [0.1, 0.25], life: [0.3, 0.6], color: 0x8fffe0, bright: 2.5 }); } fx.lights.add(H.x, y + 1, H.z, 0x5fd8b8, 30 * c, 8); }
    for (const p of this.pools.values()) p.end(); this.prints.end();
  }
  private portal(o: WorldObject, y: number, dt: number, fx: Fx): void { const u = Math.min(1, (this.open.get(o.id) ?? 0) + dt * 1.6); this.open.set(o.id, u); const t = fx.time; for (let i = 0; i < 3; i++) fx.ground('array', o.x, o.z, (1.5 - i * 0.35) * u, t * (i % 2 ? -0.7 : 0.5), i ? 0x8fffe0 : 0x2f9a80, 0.55); fx.sprite('glow', o.x, y + 1.1, o.z, 1.7 * u, 0x2fc8a0, 0.5, 1.1); fx.sprite('glow', o.x, y + 1.1, o.z, 0.8 * u, 0xd8fff0, 0.55, 1.6); fx.lights.add(o.x, y + 1.4, o.z, 0x5fd8b8, 34 * u, 10); const n = dt * 34; for (let i = 0; i < n; i++) if (Math.random() < n - i) { const a = t * 3 + Math.random() * 6.28, r = 0.95 * u; fx.emit({ tex: 'streak', x: o.x + Math.sin(a) * r, y: y + 0.1 + Math.random() * 1.7, z: o.z + Math.cos(a) * r, up: [0.8, 2.2], size: [0.1, 0.24], life: [0.3, 0.7], color: 0x7fffdc, bright: 2.2 }); } }
}
