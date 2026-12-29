import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PropDef } from '../data/types';
import { DB, need } from '../data/registry';
import type { AreaMap, PropInstance } from '../world';
import { Rng } from '../core/rng';
import { fbm2 } from '../core/math';
import { assets } from './assets';
import { fallbackGeometry } from './fallback';
import { GLSL_HEIGHT, U } from './globals';

/** 遮挡主角的像素抖动剔除：以「镜头→主角」射线为轴的软洞。 */
const HOLE = /* glsl */ `{ vec3 rd = uHero - uCam; float L = length(rd); rd /= L; vec3 q = vWp - uCam; float t = dot(q, rd); if (t < L - 1.1) { float dist = length(q - rd * t); float a = smoothstep(1.3, 2.7, dist); float ign = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); if (ign > a * .92 + .08) discard; } }`;
export function patchProp(src: THREE.Material, sway: number, tall: boolean): THREE.Material {
  const m = src.clone() as THREE.MeshStandardMaterial; const T = tall ? 1 : 0; const leaf = m.alphaTest > 0; if (m.isMeshStandardMaterial && m.map) { m.color.multiplyScalar(leaf ? 2.4 : 1.35); m.aoMapIntensity = leaf ? 0.35 : 0.7; m.metalness = Math.min(m.metalness, 0.4); } m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: U.uTime, uWind: U.uWind, uHero: U.uHero, uCam: U.uCam });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; uniform vec3 uHero; varying vec3 vWp;').replace('#include <begin_vertex>', `#include <begin_vertex>\n vec3 ip = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz; float sw = ${sway.toFixed(3)} * max(0., position.y) * uWind; float ph = uTime * 1.7 + ip.x * .35 + ip.z * .27; transformed.x += (sin(ph) * .035 + sin(ph * 2.7 + position.y) * .015) * sw; transformed.z += cos(ph * .8) * .025 * sw; ${!tall && sway > 0.8 ? 'vec3 hd = ip - uHero; float hl = length(hd.xz); transformed.xz += (hd.xz / (hl + .1)) * smoothstep(1.1, .2, hl) * position.y * .8;' : ''}`).replace('#include <project_vertex>', '#include <project_vertex>\n vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHero; uniform vec3 uCam; varying vec3 vWp;').replace('#include <map_fragment>', (tall ? HOLE : '') + '\n#include <map_fragment>').replace('#include <normal_fragment_maps>', src.side === THREE.DoubleSide || leaf ? '#include <normal_fragment_maps>\n{ vec3 uv3 = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); normal -= 2. * min(0., dot(normal, uv3)) * uv3; normal = normalize(mix(normal, uv3, .5)); }' : '#include <normal_fragment_maps>');
  }; m.customProgramCacheKey = () => `prop${sway.toFixed(2)}${T}${src.side}${leaf ? 'L' : ''}`; return m;
}
const smoothstep = (v: number, a: number, b: number) => THREE.MathUtils.smoothstep(v, a, b);
interface Batch { def: PropDef; list: PropInstance[]; meshes: THREE.InstancedMesh[]; locals: THREE.Matrix4[]; cast: boolean }

/** 全图场景件：每种一个(或每材质一个)实例化网格，镜头移动时在 CPU 侧重新压实可见实例。 */
export class Props {
  readonly group = new THREE.Group(); private batches: Batch[] = []; private hidden = new Set<number>(); private lastX = 1e9; private lastZ = 1e9; private dirty = true; private alive = true;
  readonly lights: { x: number; y: number; z: number; color: number; intensity: number; radius: number; flicker: number }[] = []; private grass: Grass | null = null; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private UP = new THREE.Vector3(0, 1, 0); radius = 27;
  constructor(readonly map: AreaMap, grassK: number) {
    const by = new Map<string, PropInstance[]>(); for (const p of map.props) (by.get(p.def) ?? by.set(p.def, []).get(p.def)!).push(p);
    for (const [id, list] of by) { const def = need(DB.props, id); if (def.light) for (const p of list) this.lights.push({ x: p.x, y: map.height(p.x, p.z) + def.light.y, z: p.z, color: def.light.color, intensity: def.light.intensity, radius: def.light.radius, flicker: def.light.flicker }); const b: Batch = { def, list, meshes: [], locals: [], cast: def.radius > 0 || !!def.tall || (def.sway ?? 0) > 0.8 && def.id === 'bush' }; this.batches.push(b); void this.build(b); }
    if (map.def.theme.grass && grassK > 0) { this.grass = new Grass(map, grassK); this.group.add(this.grass.mesh); }
  }
  private async build(b: Batch): Promise<void> {
    const mesh = (g: THREE.BufferGeometry, mat: THREE.Material, local: THREE.Matrix4) => { const im = new THREE.InstancedMesh(g, patchProp(mat, b.def.sway ?? 0, b.def.tall ?? false), Math.min(b.list.length, 420)); im.frustumCulled = false; im.castShadow = b.cast; im.receiveShadow = true; im.count = 0; b.meshes.push(im); b.locals.push(local); this.group.add(im); };
    const model = assets.has('env/' + b.def.model) ? await assets.model('env/' + b.def.model) : await assets.model(b.def.model); if (!this.alive) return;
    if (model) { model.scene.updateMatrixWorld(true); const by = new Map<THREE.Material, THREE.BufferGeometry[]>(); model.scene.traverse((o) => { const k = o as THREE.Mesh; if (!k.isMesh) return; const mt = (Array.isArray(k.material) ? k.material[0]! : k.material); (by.get(mt) ?? by.set(mt, []).get(mt)!).push(k.geometry.clone().applyMatrix4(k.matrixWorld)); }); for (const [mt, gs] of by) mesh(gs.length > 1 ? (mergeGeometries(gs) ?? gs[0]!) : gs[0]!, mt, new THREE.Matrix4()); }
    else mesh(fallbackGeometry(b.def.fallback), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: /bush|fern|stalks|paper/.test(b.def.fallback) ? THREE.DoubleSide : THREE.FrontSide }), new THREE.Matrix4()); this.dirty = true;
  }
  hide(prop: number): void { this.hidden.add(prop); this.dirty = true; }
  update(x: number, z: number): void {
    if (!this.dirty && Math.abs(x - this.lastX) + Math.abs(z - this.lastZ) < 1.5) return; this.lastX = x; this.lastZ = z; this.dirty = false; const R = this.radius; const cz = z - 3;
    for (const b of this.batches) { if (!b.meshes.length) continue; let n = 0; const cap = b.meshes[0]!.instanceMatrix.count, a = b.meshes[0]!.instanceMatrix.array, r = R + (b.def.tall ? 5 : 0); for (const p of b.list) { const dx = p.x - x, dz = p.z - cz; if (dx * dx + dz * dz > r * r || this.hidden.has(p.id) || n >= cap) continue; const k = p.scale * (b.def.scale ?? 1); this.m.compose(this.p.set(p.x, this.map.height(p.x, p.z) - 0.04, p.z), this.q.setFromAxisAngle(this.UP, p.rot), this.s.set(k, k, k)); this.m.toArray(a, n * 16); n++; } b.meshes.forEach((m, i) => { if (i) (m.instanceMatrix.array as Float32Array).set((a as Float32Array).subarray(0, n * 16)); m.count = n; m.visible = n > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; }); }
    this.grass?.update(x, cz, R);
  }
  dispose(): void { this.alive = false; this.group.removeFromParent(); for (const b of this.batches) for (const m of b.meshes) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); } this.grass?.dispose(); }
}

/** 草：8m 块按种子确定性撒点并缓存，合并成单个实例缓冲。 */
class Grass {
  readonly mesh: THREE.InstancedMesh; private cache = new Map<number, Float32Array>(); private key = ''; private readonly cap = 12000; private tint: THREE.InstancedBufferAttribute;
  constructor(private map: AreaMap, private k: number) {
    const r = new Rng('grass'), pos: number[] = [], nor: number[] = [], h: number[] = []; for (let i = 0; i < 7; i++) { const a = (r.next() - 0.5) * 2.2, L = r.range(0.05, 0.42), H = r.range(0.45, 1), w = r.range(0.013, 0.024); const dx = Math.sin(a), dz = Math.cos(a), px = dz * w, pz = -dx * w, x = r.range(-0.17, 0.17), z = r.range(-0.17, 0.17), mx = x + dx * L * 0.35, mz = z + dz * L * 0.35; pos.push(x - px, 0, z - pz, x + px, 0, z + pz, mx + px * 0.7, H * 0.55, mz + pz * 0.7, x - px, 0, z - pz, mx + px * 0.7, H * 0.55, mz + pz * 0.7, mx - px * 0.7, H * 0.55, mz - pz * 0.7, mx - px * 0.7, H * 0.55, mz - pz * 0.7, mx + px * 0.7, H * 0.55, mz + pz * 0.7, x + dx * L, H, z + dz * L); h.push(0, 0, 0.55, 0, 0.55, 0.55, 0.55, 0.55, 1); for (let q = 0; q < 9; q++) nor.push(dx * 0.25, 1, dz * 0.25); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(h, 1)); this.tint = new THREE.InstancedBufferAttribute(new Float32Array(this.cap), 1); g.setAttribute('iT', this.tint); const t = map.def.theme.grass!; const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uNoise: U.uNoise, uTime: U.uTime, uWind: U.uWind, uHero: U.uHero, cA: { value: new THREE.Color(t.color) }, cB: { value: new THREE.Color(t.color2) } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; uniform vec3 uHero; attribute float aH; attribute float iT; varying float vH; varying float vT; uniform sampler2D uNoise; float nz2(vec2 p){ return texture2D(uNoise, p).r; }').replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 ip = instanceMatrix[3].xyz; float g = sin(uTime * 1.3 + ip.x * .22 + ip.z * .3) * .5 + sin(uTime * 3.1 + ip.x * 1.1) * .2; transformed.x += g * aH * aH * .28 * uWind; vec2 hd = ip.xz - uHero.xz; float hl = length(hd); transformed.xz += hd / (hl + .1) * smoothstep(1.25, .2, hl) * aH * .8; transformed.y *= 1. - smoothstep(1.15, .15, hl) * .68; float lod = nz2(ip.xz * .021); transformed.xz += vec2(.8, .45) * aH * aH * smoothstep(.6, .8, lod) * .5; transformed.y *= 1. - smoothstep(.6, .8, lod) * .45; vH = aH; vT = iT;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 cA; uniform vec3 cB; varying float vH; varying float vT;').replace('#include <map_fragment>', 'diffuseColor.rgb = mix(cA, cB, clamp(vT + (vH - .5) * .35, 0., 1.)) * (.35 + vH * 1.25);').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
    this.mesh = new THREE.InstancedMesh(g, mat, this.cap); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.count = 0; void GLSL_HEIGHT;
  }
  private chunk(cx: number, cz: number): Float32Array { const key = (cx + 512) * 1024 + cz + 512; let c = this.cache.get(key); if (c) return c; const r = new Rng(`g${cx},${cz},${this.map.seed}`), o: number[] = [], t = this.map.def.theme.grass!; const N = Math.round(64 * 7 * this.k * t.density); for (let i = 0; i < N; i++) { const x = cx * 8 + r.next() * 8, z = cz * 8 + r.next() * 8; const veg = this.map.paintAt(x, z, 1), road = this.map.paintAt(x, z, 0), rock = this.map.paintAt(x, z, 2); const pt = fbm2(x * 0.24, z * 0.24, 77, 2); if (r.next() > (veg * 1.25 - road * 1.6 - rock * 0.9 + 0.03) * smoothstep(pt, 0.4, 0.6)) continue; o.push(x, this.map.height(x, z) - 0.02, z, r.next() * 6.28, t.height * r.range(0.45, 1.3) * (0.4 + pt * 1.1), r.next()); } c = new Float32Array(o); if (this.cache.size > 400) this.cache.clear(); this.cache.set(key, c); return c; }
  update(x: number, z: number, R: number): void {
    const c0 = Math.floor((x - R) / 8), c1 = Math.floor((x + R) / 8), r0 = Math.floor((z - R * 0.8) / 8), r1 = Math.floor((z + R * 0.75) / 8); const key = `${c0},${c1},${r0},${r1}`; if (key === this.key) return; this.key = key; const a = this.mesh.instanceMatrix.array; let n = 0; for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) { const c = this.chunk(i, j); for (let k = 0; k < c.length && n < this.cap; k += 6) { const s = Math.sin(c[k + 3]!), q = Math.cos(c[k + 3]!), h = c[k + 4]!, o = n * 16; a[o] = q; a[o + 1] = 0; a[o + 2] = -s; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = h; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = s; a[o + 9] = 0; a[o + 10] = q; a[o + 11] = 0; a[o + 12] = c[k]!; a[o + 13] = c[k + 1]!; a[o + 14] = c[k + 2]!; a[o + 15] = 1; this.tint.array[n] = c[k + 5]!; n++; } }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.tint.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
