import * as THREE from 'three';
import type { ItemBaseDef, ItemQuality } from '../data/types';
import type { Sim } from '../sim/sim';
import { homeEase } from '../sim/loot';
import { assets } from './assets';
import { GLSL_VEIL, objectScale } from './clear';
import { DB, need } from '../data/registry';
import { fallbackGeometry } from './fallback';
import { GLSL_NOISE, U } from './globals';
import { tidyUv } from './props';
import { InstancePool, type Fx } from './fx/system';

export const QUALITY_COLOR: Record<ItemQuality, number> = { magic: 0x6fa8ff, rare: 0xffd257, legendary: 0xff8a2a, set: 0x4fd08a };
const BEAM: Record<ItemQuality, [number, number]> = { magic: [0, 0], rare: [2.6, 0.5], legendary: [8, 1.5], set: [8, 1.5] };
const DROPS = ['chest', 'head', 'bracer', 'belt', 'boots', 'amulet', 'ring', 'offhand', 'talisman', 'fist'].map((k) => k === 'chest' ? 'robe' : k);
/** 底材 → 掉落模型 */
const dropModel = (b: ItemBaseDef): string => b.slot === 'weapon' ? (b.cls === 'sword' ? 'sword' : b.cls === 'monk' ? 'fist' : 'talisman') : b.slot === 'chest' ? 'robe' : b.slot;
/** 掉落物、宝箱、供灯、碑、还魂灯、出口。全部实例化。 */
export class Objects {
  readonly group = new THREE.Group(); private pools: Record<string, InstancePool>; private beam: THREE.InstancedMesh; private nb = 0; private m = new THREE.Matrix4(); private c = new THREE.Color(); private c2 = new THREE.Color(); private opened = new Map<number, number>();
  constructor() {
    const mat = (): THREE.Material => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }); const mk = (g: string, n: number) => { const p = new InstancePool(fallbackGeometry(g), mat(), n, true); p.mesh.receiveShadow = true; this.group.add(p.mesh); return p; }; this.pools = { pouch: mk('pouch', 90), chest: mk('chest', 24), shrine: mk('shrine', 12), stele: mk('stele', 12), checkpoint: mk('checkpoint', 8), checkpoint0: mk('checkpoint', 8), gate: mk('pad', 4), sword: mk('sword', 60) }; for (const k of DROPS) this.pools[k] = mk(k === 'robe' ? 'd_chest' : 'd_' + k, 40);
    const g = new THREE.PlaneGeometry(1, 1, 1, 1); g.translate(0, 0.5, 0); this.beam = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uNoise: U.uNoise }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `varying vec2 v; varying vec3 vc; void main(){ v = uv; vc = instanceColor; vec3 o = instanceMatrix[3].xyz; float w = instanceMatrix[0].x, h = instanceMatrix[1].y; vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); gl_Position = projectionMatrix * viewMatrix * vec4(o + r * position.x * w + vec3(0., position.y * h, 0.), 1.); }`, fragmentShader: `varying vec2 v; varying vec3 vc; uniform float uTime; ${GLSL_NOISE} void main(){ float x = clamp(abs(v.x - .5) * 2., 0., 1.), vy = clamp(v.y, 0., 1.); float n = nz(vec2(v.x * .3, v.y * .5 - uTime * .35)); float core = exp(-x * x * 90.); float halo = pow(1. - x, 2.5) * (.25 + n * .5); float f = pow(1. - vy, 1.4); gl_FragColor = vec4((vc * halo * .75 + mix(vc, vec3(1.), .25) * core * 1.1) * f, 1.); }` }), 120); this.beam.setColorAt(0, this.c); this.beam.frustumCulled = false; this.beam.renderOrder = 19; this.beam.count = 0; this.group.add(this.beam);
  }
  private light(x: number, y: number, z: number, w: number, h: number, color: number, k = 1): void { if (this.nb >= 120) return; this.m.makeScale(w, h, w).setPosition(x, y, z); this.beam.setMatrixAt(this.nb, this.m); this.beam.setColorAt(this.nb++, this.c.set(color).multiplyScalar(k)); }
  private loaded = false;
  /** 有 GLB 就换掉程序体（单网格单材质）。 */
  async load(): Promise<void> {
    if (this.loaded) return; this.loaded = true; const M: Record<string, string> = { chest: 'act1_chest', shrine: 'act1_altar', stele: 'act1_stele', checkpoint: 'act1_stone_lantern_lit', checkpoint0: 'act1_stone_lantern_unlit', gate: 'exit_gate' };
    await Promise.all(Object.entries(M).map(async ([k, id]) => { const m = await assets.model(id); if (!m) return; m.scene.updateMatrixWorld(true); m.scene.traverse((o) => { const s = o as THREE.Mesh; if (s.isMesh) { const p = this.pools[k]!; p.mesh.geometry = s.geometry.clone().applyMatrix4(s.matrixWorld); p.mesh.material = (Array.isArray(s.material) ? s.material[0]! : s.material); p.mesh.material.onBeforeCompile = k === 'gate' ? (c) => { tidyUv(c); c.uniforms.uVeil = this.veiled; c.fragmentShader = c.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uVeil;').replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\n{ float k = uVeil; ${GLSL_VEIL} }`); } : tidyUv; p.mesh.material.alphaTest = Math.min(p.mesh.material.alphaTest, 0.1); /* 石身接缝处透明度偏低，阈值高了会漏白点 */ } }); this.glb.add(k); }));
  }
  private glb = new Set<string>();
  /** 出口牌坊挡住主角或红圈时隐去几成。一屏至多一座，整件共用一个数 */
  private veiled = { value: 0 }; private gates: number[] = []; private box = new THREE.Box3(); private ray = new THREE.Ray(); private hit = new THREE.Vector3();
  occlude(cam: THREE.Vector3, hero: THREE.Vector3, dt: number, rings: readonly number[]): void {
    const g = this.gates, geo = this.pools.gate!.mesh.geometry; let on = false; if (g.length && this.glb.has('gate')) { if (!geo.boundingBox) geo.computeBoundingBox(); const over = (x: number, y: number, z: number): boolean => { const len = this.ray.origin.copy(cam).distanceTo(this.hit.set(x, y, z)); this.ray.direction.copy(this.hit).sub(cam).divideScalar(len); const h = this.ray.intersectBox(this.box, this.hit); return !!h && h.distanceTo(cam) < len - 0.3; };
      for (let i = 0; i < g.length && !on; i += 3) { this.box.copy(geo.boundingBox!).translate(this.hit.set(g[i]!, g[i + 1]!, g[i + 2]!)).expandByScalar(this.veiled.value > 0 ? 0.5 : 0.15); on = over(hero.x, hero.y, hero.z) || over(hero.x, hero.y - 0.85, hero.z); for (let j = 0; j < rings.length && !on; j += 2) on = over(rings[j]!, g[i + 1]! + 0.1, rings[j + 1]!); } }
    this.veiled.value = on ? Math.min(0.8, this.veiled.value + dt * 4) : Math.max(0, this.veiled.value - dt * 3);
  }
  reset(): void { this.opened.clear(); }
  update(sim: Sim, dt: number, fx: Fx): void {
    const P = this.pools, H = sim.player, t = fx.time; for (const p of Object.values(P)) p.begin(); this.nb = 0; this.gates.length = 0;
    for (const d of sim.drops) {
      const x = d.x, z = d.z; if (Math.abs(x - H.x) > 22 || Math.abs(z - H.z) > 19) continue; const u = Math.min(1, d.t / d.dur), toss = d.phase === 'toss', home = d.phase === 'home', g = fx.groundY(x, z), high = d.quality === 'legendary' || d.quality === 'set';
      // 抛物线 → 落地小弹 → 被吸起：先浮高，再加速扎进胸口
      let y = g + (toss ? Math.sin(u * Math.PI) * 1.7 + (1 - u) * 0.8 : d.phase === 'rest' && d.t < 0.22 ? Math.sin((d.t / 0.22) * Math.PI) * 0.22 : 0); if (home) y = g + 1.1 * u + Math.sin(u * Math.PI) * (0.5 + (d.id % 5) * 0.16);
      const spin = toss ? (1 - u) * 14 + d.id : home ? d.id + u * u * 16 : d.id, shrink = home ? 1 - u * u * 0.55 : 1, col = d.kind === 'item' ? QUALITY_COLOR[d.quality ?? 'magic'] : d.kind === 'ember' ? 0xff8a3a : 0xe0301c;
      // 彗尾：沿已飞过的轨迹密排、向尾端收细，飞得再快也是一条连续的光带
      if (home) { const w = high ? 1.8 : 1, v0 = u * 0.72, e0 = homeEase(v0), e1 = homeEase(u), n = Math.min(30, Math.ceil(Math.hypot(H.x - d.fx, H.z - d.fz) * (e1 - e0) / 0.07) + 2); for (let j = 0; j < n; j++) { const k = j / n, e = e0 + (e1 - e0) * k, v = v0 + (u - v0) * k; fx.sprite('glow', d.fx + (H.x - d.fx) * e, g + 0.25 + 1.1 * v + Math.sin(v * Math.PI) * (0.5 + (d.id % 5) * 0.16), d.fz + (H.z - d.fz) * e, (0.03 + k * 0.13) * w, col, k * 0.8, 1 + k * 1.6); } fx.sprite('glow', x, y + 0.25, z, (0.22 + u * 0.16) * w, col, 0.95, 2.5 + u * 2); if (d.kind === 'item') fx.emit({ tex: 'ember', n: high ? 2 : 1, x, y: y + 0.25, z, spread: 0.12, speed: [0.3, 1], size: [0.03, 0.06], life: [0.25, 0.5], color: col, bright: 5 }); }
      if (d.kind === 'orb') { const s = 1 + Math.sin(t * 6 + d.id) * 0.08; fx.sprite('glow', x, y + 0.4, z, 0.55 * s, 0xc81e14, 0.8, 1.4); fx.sprite('glow', x, y + 0.4, z, 0.22, 0xffb090, 1, 3.5); if (Math.random() < dt * 8) fx.emit({ tex: 'ember', x, y: y + 0.4, z, spread: 0.2, up: [0.4, 1], size: [0.03, 0.05], life: [0.4, 0.8], color: 0xff5030, bright: 3 }); continue; }
      if (d.kind === 'ember') { const s = 1 + Math.sin(t * 9 + d.id) * 0.12; fx.sprite('glow', x, y + 0.18, z, 0.42 * s, 0xff6a20, 0.8, 1.5); fx.sprite('glow', x, y + 0.18, z, 0.15, 0xffe0b0, 1, 4); if (Math.random() < dt * 10) fx.emit({ tex: 'ember', x, y: y + 0.2, z, spread: 0.12, up: [0.5, 1.4], size: [0.025, 0.045], life: [0.3, 0.7], color: 0xff8a3a, bright: 4 }); continue; }
      const q = d.quality ?? 'magic', mdl = dropModel(need(DB.itemBases, d.item!.base)), hue = this.c2.set(0xffffff).lerp(this.c.set(col), 0.35).getHex(); if (mdl === 'sword') P.sword!.put(x, y + 0.08, z, 1.5, spin, 0, 0.95 * shrink, hue, 1.1); else P[mdl]!.put(x, y + 0.02, z, 0, toss || home ? spin : d.id * 2.4, 0, 1.25 * shrink, hue, 1.25); if (toss) continue;
      const [h, w] = BEAM[q], gr = home ? Math.max(0, 1 - u * 2.5) : Math.min(1, d.t * 6); if (!home) fx.footRing(x, z, 0.5, col, 0.4); if (h && gr > 0) { this.light(x, g, z, 0.75 * w, h * (home ? 1 : gr), col, (d.item?.ancient ? 1.7 : 1) * gr); fx.sprite('glow', x, g + 0.25, z, 0.6 * w + 0.2, col, 0.5 * gr, 1.2); } else if (!home) fx.sprite('glow', x, y + 0.2, z, 0.45, col, 0.45, 1);
      if (high) { fx.lights.add(x, y + 0.9, z, col, 5, 6); if (!home && Math.random() < dt * 26) fx.emit({ tex: 'ember', x, y: g + 0.1, z, spread: 0.45, up: [1.6, 4], size: [0.025, 0.06], life: [0.6, 1.4], color: col, bright: 5 }); }
    }
    for (const o of sim.objects) {
      if (o.kind === 'breakable' || Math.abs(o.x - H.x) > 24 || Math.abs(o.z - H.z) > 21) continue; const y = fx.groundY(o.x, o.z);
      if (o.kind === 'chest') { let u = 0; if (o.used) { u = Math.min(1, (this.opened.get(o.id) ?? 0) + dt * 3); this.opened.set(o.id, u); } const k = objectScale(o, sim.time); if (k <= 0) continue; if (k < 1 && Math.random() < dt * 60) fx.emit({ tex: 'ember', x: o.x, y: y + 0.3, z: o.z, spread: 0.5, up: [1, 2.6], size: [0.03, 0.06], life: [0.3, 0.6], color: 0xffd070, bright: 4 }); const rich = o.data === 'rich', s = (rich ? 1.35 : 1) * (1 + Math.sin(u * Math.PI) * 0.22) * k; P.chest!.put(o.x, y, o.z, 0, o.dir, 0, s, o.used ? 0x3a3632 : rich ? 0xffd890 : 0xffffff, 1); if (!o.used) { fx.sprite('glow', o.x, y + 0.7, o.z, rich ? 1.5 : 0.9, 0xffb050, 0.22 + Math.sin(t * 2 + o.id) * 0.06, 1); if (rich) this.light(o.x, y, o.z, 0.8, 3, 0xffb050, 0.6); } }
      else if (o.kind === 'shrine') { const col = DB.shrines.get(o.data)?.color ?? 0xffc46a; P.shrine!.put(o.x, y, o.z, 0, o.dir, 0, 0.9, o.used ? 0x55504a : 0xffffff, 1); if (!o.used) { fire(fx, o.x, y + (this.glb.has('shrine') ? 1.22 : 1.45), o.z, col, dt, 1.3); fx.lights.add(o.x, y + 1.9, o.z, col, 26, 8); if (Math.random() < dt) fx.decal('array', o.x, o.z, 1.9, 0xc9a35a, 0.3, 1.8, 0, 1); } }
      else if (o.kind === 'lore') { P.stele!.put(o.x, y, o.z, 0, o.dir, 0, 0.8, o.used ? 0x99958c : 0xffffff, 1); if (!sim.hero.seen['lore:' + o.data]) fx.sprite('rune', o.x, y + 1.08, o.z + 0.2, 0.26, 0xe8dcb8, 0.2 + Math.sin(t * 2) * 0.08, 0.7); }
      else if (o.kind === 'checkpoint') { (o.used ? P.checkpoint! : P.checkpoint0!).put(o.x, y, o.z, 0, o.dir, 0, 1.1, 0xffffff, 1); const col = o.used ? 0xffa040 : 0x4f7a90; fire(fx, o.x, y + (this.glb.has('checkpoint') ? 1.58 : 1.62), o.z, col, dt, o.used ? 0.8 : 0.4); fx.lights.add(o.x, y + 1.9, o.z, col, o.used ? 24 : 7, 8); }
      else if (o.kind === 'exit' && o.def !== 'portal') { // 出口是一道小牌坊，立在踩点北侧；渡石才是圆阵石碑
        this.gates.push(o.x, y, o.z - 1.3); P.gate!.put(o.x, y, o.z - 1.3, 0, 0, 0, 1, 0xffffff, 1); fx.lights.add(o.x, y + 1.6, o.z, 0xfff0dc, 9, 6); if (Math.random() < dt * 5) fx.emit({ tex: 'smoke', x: o.x, y: y + 0.1, z: o.z - 0.4, spread: 1.1, up: [0.3, 0.8], size: [0.25, 0.5], grow: 0.5, life: [1, 1.8], color: 0xeef4ff, add: 0, alpha: 0.16 }); }
    }
    for (const p of Object.values(P)) p.end(); this.beam.count = this.nb; this.beam.visible = this.nb > 0; this.beam.instanceMatrix.needsUpdate = true; if (this.beam.instanceColor) this.beam.instanceColor.needsUpdate = true;
  }
}
/** 明火：灯笼、供盆、引魂灯共用 */
export function fire(fx: Fx, x: number, y: number, z: number, color: number, dt: number, s: number): void { fx.sprite('glow', x, y + 0.08, z, 0.24 * s, color, 0.3, 0.8); fx.sprite('glow', x, y, z, 0.09 * s, 0xfff0d0, 0.9, 1.6); if (Math.random() < dt * 26 * s) fx.emit({ tex: 'glow', x, y, z, spread: 0.1 * s, up: [0.7, 1.5], size: [0.09 * s, 0.16 * s], grow: -0.2, life: [0.25, 0.5], color, bright: 1.8 }); if (Math.random() < dt * 4) fx.emit({ tex: 'ember', x, y, z, spread: 0.1, up: [1, 2.4], speed: [0, 0.4], size: [0.018, 0.035], life: [0.6, 1.3], color, bright: 5 }); }
