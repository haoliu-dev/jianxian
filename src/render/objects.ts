import * as THREE from 'three';
import type { ItemBaseDef, ItemQuality } from '../data/types';
import type { Sim } from '../sim/sim';
import { assets } from './assets';
import { DB } from '../data/registry';
import { fallbackGeometry } from './fallback';
import { GLSL_NOISE, U } from './globals';
import { InstancePool, type Fx } from './fx/system';

export const QUALITY_COLOR: Record<ItemQuality, number> = { common: 0xb9b4a8, magic: 0x6fa8ff, rare: 0xffd257, legendary: 0xff8a2a, set: 0x4fd08a };
const BEAM: Record<ItemQuality, [number, number]> = { common: [0, 0], magic: [0, 0], rare: [2.6, 0.5], legendary: [7.5, 1], set: [7.5, 1] };
const DROPS = ['chest', 'head', 'bracer', 'belt', 'boots', 'amulet', 'ring', 'offhand', 'talisman', 'fist', 'gold', 'gem'].map((k) => k === 'chest' ? 'robe' : k);
/** 底材 → 掉落模型 */
const dropModel = (b: ItemBaseDef | undefined): string => !b ? 'gem' : b.slot === 'weapon' ? (b.cls === 'sword' ? 'sword' : b.cls === 'monk' ? 'fist' : 'talisman') : b.slot === 'chest' ? 'robe' : b.slot;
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
    if (this.loaded) return; this.loaded = true; const M: Record<string, string> = { chest: 'act1_chest', shrine: 'act1_altar', stele: 'act1_stele', checkpoint: 'act1_stone_lantern_lit', checkpoint0: 'act1_stone_lantern_unlit', gate: 'act1_waypoint' };
    await Promise.all(Object.entries(M).map(async ([k, id]) => { const m = await assets.model(id); if (!m) return; m.scene.updateMatrixWorld(true); m.scene.traverse((o) => { const s = o as THREE.Mesh; if (s.isMesh) { const p = this.pools[k]!; p.mesh.geometry = s.geometry.clone().applyMatrix4(s.matrixWorld); p.mesh.material = (Array.isArray(s.material) ? s.material[0]! : s.material); } }); this.glb.add(k); }));
  }
  private glb = new Set<string>();
  reset(): void { this.opened.clear(); }
  update(sim: Sim, dt: number, fx: Fx): void {
    const P = this.pools, H = sim.player, t = fx.time; for (const p of Object.values(P)) p.begin(); this.nb = 0;
    for (const d of sim.drops) {
      if (Math.abs(d.x - H.x) > 22 || Math.abs(d.z - H.z) > 19) continue; const k = d.landed ? 1 : Math.min(1, d.t / d.fly), x = d.fx + (d.x - d.fx) * k, z = d.fz + (d.z - d.fz) * k; const after = Math.max(0, d.t - d.fly), b = after < 0.22 ? Math.sin((after / 0.22) * Math.PI) * 0.22 : 0; const g = fx.groundY(x, z), y = g + (d.landed ? b : Math.sin(k * Math.PI) * 1.7 + (1 - k) * 0.8), spin = (1 - k) * 14 + d.id;
      if (d.kind === 'orb') { const s = 1 + Math.sin(t * 6 + d.id) * 0.08; fx.sprite('glow', x, y + 0.4, z, 0.55 * s, 0xc81e14, 0.8, 1.4); fx.sprite('glow', x, y + 0.4, z, 0.22, 0xffb090, 1, 3.5); if (Math.random() < dt * 8) fx.emit({ tex: 'ember', x, y: y + 0.4, z, spread: 0.2, up: [0.4, 1], size: [0.03, 0.05], life: [0.4, 0.8], color: 0xff5030, bright: 3 }); continue; }
      if (d.kind === 'gold') { P.gold!.put(x, y, z, 0, spin, 0, 1, 0xffffff, 1); fx.sprite('glow', x, y + 0.25, z, 0.32, 0x5fd8b8, 0.45, 1.1); continue; } if (d.kind !== 'item') { P.gem!.put(x, y, z, 0, spin, 0, 1, 0xc8a8ff, 1); fx.sprite('glow', x, y + 0.25, z, 0.4, 0x9a70ff, 0.5, 1.4); continue; }
      const q = d.quality ?? 'common', col = QUALITY_COLOR[q], mdl = dropModel(d.item ? DB.itemBases.get(d.item.base) : undefined), hue = this.c2.set(0xffffff).lerp(this.c.set(col), q === 'common' ? 0 : 0.35).getHex(); if (mdl === 'sword') P.sword!.put(x, y + 0.08, z, 1.5, spin, 0, 0.95, hue, 1.1); else P[mdl]!.put(x, y + 0.02, z, 0, k < 1 ? spin : d.id * 2.4, 0, 1.25, hue, 1.25); if (q !== 'common' && d.landed) fx.footRing(x, z, 0.5, col, 0.4);
      const [h, w] = BEAM[q]; const gr = Math.min(1, after * 5); if (h) { this.light(x, g, z, 0.75 * w, h * gr, col, d.item?.ancient ? 1.7 : 1); if (d.landed) fx.sprite('glow', x, g + 0.25, z, 0.6 * w + 0.2, col, 0.5, 1.2); } else if (q === 'magic') fx.sprite('glow', x, y + 0.2, z, 0.45, col, 0.45, 1);
      if (w >= 1) { fx.lights.add(x, g + 0.9, z, col, 20, 6); if (Math.random() < dt * 16) fx.emit({ tex: 'ember', x, y: g + 0.1, z, spread: 0.45, up: [1.2, 3.2], size: [0.025, 0.06], life: [0.6, 1.4], color: col, bright: 5 }); if (Math.random() < dt * 1.2) fx.decal('ring', x, z, 0.9, col, 0.7, 1, 0, 1); }
    }
    for (const o of sim.objects) {
      if (o.kind === 'breakable' || Math.abs(o.x - H.x) > 24 || Math.abs(o.z - H.z) > 21) continue; const y = fx.groundY(o.x, o.z);
      if (o.kind === 'chest') { let u = 0; if (o.used) { u = Math.min(1, (this.opened.get(o.id) ?? 0) + dt * 3); this.opened.set(o.id, u); } const rich = o.data === 'rich', s = (rich ? 1.35 : 1) * (1 + Math.sin(u * Math.PI) * 0.22); P.chest!.put(o.x, y, o.z, 0, o.dir, 0, s, o.used ? 0x3a3632 : rich ? 0xffd890 : 0xffffff, 1); if (!o.used) { fx.sprite('glow', o.x, y + 0.7, o.z, rich ? 1.5 : 0.9, 0xffb050, 0.22 + Math.sin(t * 2 + o.id) * 0.06, 1); if (rich) this.light(o.x, y, o.z, 0.8, 3, 0xffb050, 0.6); } }
      else if (o.kind === 'shrine') { const col = DB.shrines.get(o.data)?.color ?? 0xffc46a; P.shrine!.put(o.x, y, o.z, 0, o.dir, 0, 0.9, o.used ? 0x55504a : 0xffffff, 1); if (!o.used) { fire(fx, o.x, y + (this.glb.has('shrine') ? 1.22 : 1.45), o.z, col, dt, 1.3); fx.lights.add(o.x, y + 1.9, o.z, col, 26, 8); if (Math.random() < dt) fx.decal('array', o.x, o.z, 1.9, 0xc9a35a, 0.3, 1.8, 0, 1); } }
      else if (o.kind === 'lore') { P.stele!.put(o.x, y, o.z, 0, o.dir, 0, 0.8, o.used ? 0x99958c : 0xffffff, 1); if (!sim.hero.seen['lore:' + o.data]) fx.sprite('rune', o.x, y + 1.1, o.z + 0.2, 0.42, 0x7fe0c0, 0.5 + Math.sin(t * 2.4) * 0.25, 2); }
      else if (o.kind === 'checkpoint') { (o.used ? P.checkpoint! : P.checkpoint0!).put(o.x, y, o.z, 0, o.dir, 0, 1.1, 0xffffff, 1); const col = o.used ? 0xffa040 : 0x4f7a90; fire(fx, o.x, y + (this.glb.has('checkpoint') ? 1.58 : 1.62), o.z, col, dt, o.used ? 0.8 : 0.4); fx.lights.add(o.x, y + 1.9, o.z, col, o.used ? 24 : 7, 8); }
      else if (o.kind === 'exit') { P.gate!.put(o.x, y, o.z, 0, 0, 0, 1, 0xffffff, 1); if (Math.random() < dt * 1.1) fx.shader('column', { x: o.x, z: o.z, scale: 1.3, life: 2.2, color: 0x5fd8b8, color2: 0xd8fff0, bright: 0.9, params: [3.6, 0.05, 0, 0] }); if (Math.random() < dt * 5) fx.emit({ tex: 'smoke', x: o.x, y: y + 0.1, z: o.z, spread: 1.4, up: [0.6, 1.6], size: [0.2, 0.4], grow: 0.4, life: [0.8, 1.5], color: 0x0b1014, add: 0, alpha: 0.4 }); fx.lights.add(o.x, y + 1.5, o.z, 0x5fd8b8, 22, 8); if (Math.random() < dt * 14) fx.emit({ tex: 'ember', x: o.x, y: y + 0.1, z: o.z, spread: 1.3, up: [0.8, 2.6], size: [0.03, 0.06], life: [0.8, 1.6], color: 0x8fffe0, bright: 3 }); if (Math.random() < dt * 0.9) fx.decal('array', o.x, o.z, 1.7, 0x5fd8b8, 0.6, 2.2, t * 0.3, 1); }
    }
    for (const p of Object.values(P)) p.end(); this.beam.count = this.nb; this.beam.visible = this.nb > 0; this.beam.instanceMatrix.needsUpdate = true; if (this.beam.instanceColor) this.beam.instanceColor.needsUpdate = true;
  }
}
/** 明火：灯笼、供盆、引魂灯共用 */
export function fire(fx: Fx, x: number, y: number, z: number, color: number, dt: number, s: number): void { fx.sprite('glow', x, y + 0.08, z, 0.42 * s, color, 0.4, 0.9); fx.sprite('glow', x, y, z, 0.13 * s, 0xfff0d0, 0.9, 2.2); if (Math.random() < dt * 26 * s) fx.emit({ tex: 'glow', x, y, z, spread: 0.1 * s, up: [0.7, 1.5], size: [0.14 * s, 0.24 * s], grow: -0.25, life: [0.25, 0.5], color, bright: 1.8 }); if (Math.random() < dt * 4) fx.emit({ tex: 'ember', x, y, z, spread: 0.1, up: [1, 2.4], speed: [0, 0.4], size: [0.018, 0.035], life: [0.6, 1.3], color, bright: 5 }); }
