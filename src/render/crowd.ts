import * as THREE from 'three';
import type { Model, ClipInfo } from './assets';
import { GLSL_VEIL } from './clear';
import { GLSL_NOISE, U } from './globals';
import { GLSL_LINE, LINE, SUN, toonify } from './toon';

/**
 * 实例化骨骼动画：把所有剪辑按 30fps 烘成骨骼矩阵浮点纹理，每种怪每个图元 1 个 draw call。
 * 每实例：帧 A(插值)、帧 B(淡出姿势)、混合、闪白、溶解、染色。
 */
export const ANIM_FPS = 30;
export interface BakedClip { start: number; frames: number; info: ClipInfo }
interface Prim { mesh: THREE.InstancedMesh; line: THREE.InstancedMesh }
const HEAD = /* glsl */ `
attribute vec4 skinIndex; attribute vec4 skinWeight; attribute vec4 iAnim; attribute vec4 iFx; attribute vec4 iTint; uniform sampler2D uBones; uniform float uBoneW;
varying vec4 vFx; varying vec4 vTint; varying vec3 vLocal;
mat4 boneAt(float idx, float frame){ int x = int(idx) * 3; int y = int(frame); vec4 a = texelFetch(uBones, ivec2(x, y), 0), b = texelFetch(uBones, ivec2(x + 1, y), 0), c = texelFetch(uBones, ivec2(x + 2, y), 0); return mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.); }
mat4 poseAt(float f){ return boneAt(skinIndex.x, f) * skinWeight.x + boneAt(skinIndex.y, f) * skinWeight.y + boneAt(skinIndex.z, f) * skinWeight.z + boneAt(skinIndex.w, f) * skinWeight.w; }
mat4 crowdPose(){ float f = floor(iAnim.x), t = iAnim.x - f; mat4 m = poseAt(f); if (t > .02) m = m * (1. - t) + poseAt(iAnim.y) * t; if (iAnim.w > .01) m = m * (1. - iAnim.w) + poseAt(iAnim.z) * iAnim.w; return m; }`;
/** iFx: x 闪白, y 溶解 0..1(负数为挡住主角时隐去几成), z 轮廓光强, w 随机种子。iTint: rgb 染色, a 强度。 */
export const FX_FRAG_HEAD = /* glsl */ `varying vec4 vFx; varying vec4 vTint; varying vec3 vLocal; uniform vec3 uRim; ${GLSL_NOISE}`;
export const GLSL_RIM_UNIFORMS = /* glsl */ `uniform vec4 vFx; uniform vec4 vTint; uniform vec3 uRim;`;
export const DISSOLVE = /* glsl */ `float dn = nz(vLocal.xy * .55 + vLocal.zy * .4 + vFx.w); if (vFx.y > 0. && dn < vFx.y * 1.05) discard;`;
const THIN = `{ float k = -vFx.y; ${GLSL_VEIL} }\n`;
export const FX_FRAG = /* glsl */ `
{ float edge = vFx.y > 0. ? 1. - smoothstep(0., .1, dn - vFx.y * 1.05) : 0.; vec3 vd = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, vd), 0., 1.), 2.6); float up = clamp(normal.y * .6 + .55, 0., 1.);
 float rk = 1.;
#ifdef TOON_RIM
 rk = mix(1., .12, smoothstep(.7, 1.8, uSun)); // 日光下边缘光贴着墨线会成一圈脏白边；暗处仍要靠它分离轮廓
#endif
 totalEmissiveRadiance += uRim * fr * up * vFx.z * rk; totalEmissiveRadiance += vTint.rgb * vTint.a * (.05 + fr * 2.4 * max(rk, smoothstep(.5, .6, vTint.a))); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (vTint.rgb * 1.6 + .25), min(vTint.a, .6) * .55);
 totalEmissiveRadiance += vec3(1.0, .93, .82) * vFx.x * (.22 + fr * 1.9); totalEmissiveRadiance += vec3(1.6, .5, .12) * edge * 2.2; }`;

export class Crowd {
  readonly clips = new Map<string, BakedClip>(); readonly group = new THREE.Group(); private prims: Prim[] = []; private boneTex!: THREE.DataTexture;
  private iAnim!: THREE.InstancedBufferAttribute; private iFx!: THREE.InstancedBufferAttribute; private iTint!: THREE.InstancedBufferAttribute; private mat!: THREE.InstancedBufferAttribute; count = 0; /** 每帧 head 骨相对静止姿势的 3×4 矩阵：把东西接到头上用 */ private headM: Float32Array | null = null; private lined = false; readonly height: number; private toon: boolean;
  private work: Generator<void, void>;
  /** later=true 时动作不当场烘完，由 settle() 分摊到多帧 */
  constructor(readonly model: Model, private cap = 80, later = false) { this.height = model.info.height ?? 1.8; this.toon = model.info.shade === 'toon'; this.work = this.bake(); if (!later) while (!this.work.next().done); }
  /** 每次最多占 ms 毫秒，烘完为止 */
  async settle(ms = 4): Promise<void> { for (;;) { const t = performance.now(); while (performance.now() - t < ms) if (this.work.next().done) return; await new Promise((r) => setTimeout(r, 12)); } }
  private *bake(): Generator<void, void> {
    const root = this.model.scene; root.updateMatrixWorld(true); const skinned: THREE.SkinnedMesh[] = [], rigid: THREE.Mesh[] = []; root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.visible) return; if (m.isSkinnedMesh) skinned.push(m); else if ((o as THREE.Mesh).isMesh) rigid.push(o as THREE.Mesh); });
    // 骨骼合表（多个 skin 可能各带一份同名骨骼）
    const bones: THREE.Object3D[] = [], inv: THREE.Matrix4[] = []; const maps = skinned.map((m) => m.skeleton.bones.map((b, i) => { const bi = new THREE.Matrix4().multiplyMatrices(m.skeleton.boneInverses[i]!, m.bindMatrix); let k = bones.findIndex((x, q) => x === b && inv[q]!.equals(bi)); if (k < 0) { k = bones.length; bones.push(b); inv.push(bi); } return k; }));
    const rid = rigid.map((m) => { bones.push(m); inv.push(new THREE.Matrix4()); return bones.length - 1; });
    let frames = 0; const list = [...this.model.clips.entries()]; for (const [n, c] of list) { const f = Math.max(2, Math.ceil(c.info.duration * ANIM_FPS) + 1); this.clips.set(n, { start: frames, frames: f, info: c.info }); frames += f; } if (!frames) { this.clips.set('idle', { start: 0, frames: 1, info: { name: 'idle', duration: 1, loop: true, events: {} } }); frames = 1; }
    const hb = root.getObjectByName('head'), hr = hb ? hb.matrixWorld.clone().invert() : null; if (hb) this.headM = new Float32Array(frames * 12); const W = bones.length * 3, data = new Float32Array(W * frames * 4), mixer = new THREE.AnimationMixer(root), m = new THREE.Matrix4();
    const snap = (row: number) => { root.updateMatrixWorld(true); bones.forEach((b, i) => { m.multiplyMatrices(b.matrixWorld, inv[i]!); const e = m.elements, k = (row * W + i * 3) * 4; data.set([e[0]!, e[4]!, e[8]!, e[12]!, e[1]!, e[5]!, e[9]!, e[13]!, e[2]!, e[6]!, e[10]!, e[14]!], k); }); if (hb && hr) { m.multiplyMatrices(hb.matrixWorld, hr); const e = m.elements; this.headM!.set([e[0]!, e[4]!, e[8]!, e[12]!, e[1]!, e[5]!, e[9]!, e[13]!, e[2]!, e[6]!, e[10]!, e[14]!], row * 12); } };
    if (list.length) for (const [n, c] of list) { const b = this.clips.get(n)!; const a = mixer.clipAction(c.clip); a.reset().setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play(); for (let f = 0; f < b.frames; f++) { a.time = Math.min(c.info.duration, f / ANIM_FPS); mixer.update(0); snap(b.start + f); yield; } a.stop(); } else snap(0);
    this.boneTex = new THREE.DataTexture(data, W, frames, THREE.RGBAFormat, THREE.FloatType); this.boneTex.needsUpdate = true;
    const n = this.cap; const dyn = (s: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); return a; }; this.iAnim = dyn(4); this.iFx = dyn(4); this.iTint = dyn(4); this.mat = dyn(16);
    const add = (src: THREE.Mesh, fix: (g: THREE.BufferGeometry) => void) => { const g = src.geometry.clone(); fix(g); g.setAttribute('iAnim', this.iAnim); g.setAttribute('iFx', this.iFx); g.setAttribute('iTint', this.iTint); const mat = this.patch((Array.isArray(src.material) ? src.material[0]! : src.material) as THREE.MeshStandardMaterial); const im = new THREE.InstancedMesh(g, mat, n); im.instanceMatrix = this.mat; im.customDepthMaterial = this.depth(mat); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; const ln = new THREE.InstancedMesh(g, this.outline(), n); ln.instanceMatrix = this.mat; ln.frustumCulled = false; ln.count = 0; ln.visible = false; ln.renderOrder = 1; this.prims.push({ mesh: im, line: ln }); this.group.add(im, ln); };
    skinned.forEach((s, i) => add(s, (g) => { const si = g.attributes.skinIndex!, mp = maps[i]!, o = new Uint16Array(si.count * 4); for (let k = 0; k < si.count; k++) for (let c = 0; c < 4; c++) o[k * 4 + c] = mp[si.getComponent(k, c)] ?? 0; g.setAttribute('skinIndex', new THREE.BufferAttribute(o, 4)); }));
    rigid.forEach((r, i) => add(r, (g) => { const c = g.attributes.position!.count, si = new Uint16Array(c * 4), sw = new Float32Array(c * 4); for (let k = 0; k < c; k++) { si[k * 4] = rid[i]!; sw[k * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }));
  }
  private patch(src: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
    const m = src.clone(), toon = this.toon, basic = !!(src as unknown as THREE.MeshBasicMaterial).isMeshBasicMaterial; m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uBones: { value: this.boneTex }, uNoise: U.uNoise, uRim: U.uRim, uSun: SUN }); if (toon) s.fragmentShader = toonify(s.fragmentShader); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <skinnormal_vertex>', 'mat4 cp = crowdPose(); objectNormal = mat3(cp) * objectNormal;\n#ifdef USE_TANGENT\nobjectTangent = mat3(cp) * objectTangent;\n#endif').replace('#include <skinning_vertex>', 'vLocal = transformed; transformed = (' + (basic ? 'crowdPose()' : 'cp') + ' * vec4(transformed, 1.)).xyz; vFx = iFx; vTint = vec4(iTint.rgb, mod(iTint.a, 2.));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FX_FRAG_HEAD).replace('#include <map_fragment>', THIN + DISSOLVE + '\n#include <map_fragment>').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FX_FRAG);
    }; m.customProgramCacheKey = () => 'crowd' + toon + basic; return m;
  }
  /** 描边：背面外扩。被指向的实例(iTint.a ≥ 2)画亮橙粗线；半卡通模型其余实例画墨色细轮廓。 */
  private outline(): THREE.ShaderMaterial {
    const cull = this.toon ? '' : 'if (iTint.a < 2.) { gl_Position = vec4(2., 2., 2., 1.); return; } ';
    return new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uBones: { value: this.boneTex }, uNoise: U.uNoise, uLine: LINE }, vertexShader: `${HEAD} ${GLSL_LINE} varying float vHot; void main(){ ${cull}vHot = step(2., iTint.a); mat4 cp = crowdPose(); vLocal = position; vFx = iFx; vec3 p = (modelViewMatrix * instanceMatrix * cp * vec4(position, 1.)).xyz; vec3 n = normalize((modelViewMatrix * instanceMatrix * vec4(mat3(cp) * normal, 0.)).xyz); gl_Position = lineClip(p, n, 1. + vHot * 1.6, .10); }`, fragmentShader: `varying vec4 vFx; varying vec3 vLocal; varying float vHot; ${GLSL_NOISE} void main(){ ${THIN} ${DISSOLVE} gl_FragColor = vec4(mix(vec3(.010, .014, .034), vec3(1.5, .42, .2), vHot), 1.); }` });
  }
  private depth(src: THREE.MeshStandardMaterial): THREE.MeshDepthMaterial {
    const m = new THREE.MeshDepthMaterial(); m.side = src.side; if (src.alphaTest > 0 && src.map) { m.map = src.map; m.alphaTest = src.alphaTest; }
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uBones: { value: this.boneTex }, uNoise: U.uNoise }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <skinning_vertex>', 'vLocal = transformed; transformed = (crowdPose() * vec4(transformed, 1.)).xyz; vFx = iFx; vTint = iTint;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFx; varying vec4 vTint; varying vec3 vLocal;' + GLSL_NOISE).replace('#include <map_fragment>', DISSOLVE + '\n#include <map_fragment>'); }; m.customProgramCacheKey = () => 'crowdDepth'; return m;
  }
  /** 静止姿势下的模型点 p 跟着 head 骨走到哪(模型空间)；与顶点着色器同样混合新旧姿势 */
  onHead(p: THREE.Vector3, frame: number, old: number, blend: number, out: THREE.Vector3): THREE.Vector3 { const h = this.headM; if (!h) return out.copy(p); const at = (f: number, r: number): number => { const k = Math.floor(f) * 12 + r * 4; return h[k]! * p.x + h[k + 1]! * p.y + h[k + 2]! * p.z + h[k + 3]!; }; const f = Math.floor(frame), w = frame - f, g = Math.min(f + 1, h.length / 12 - 1), v = (r: number): number => { const a = at(f, r) * (1 - w) + at(g, r) * w; return blend > 0.01 ? a * (1 - blend) + at(old, r) * blend : a; }; return out.set(v(0), v(1), v(2)); }
  begin(): void { this.count = 0; this.lined = false; }
  /** 剪辑时间 → 帧号 */
  frame(clip: BakedClip, t: number): number { const f = t * ANIM_FPS; const last = clip.frames - 1; return clip.start + (clip.info.loop ? ((f % last) + last) % last : Math.min(last, Math.max(0, f))); }
  push(m: THREE.Matrix4, frame: number, old: number, blend: number, flash: number, dissolve: number, rim: number, seed: number, tint: THREE.Color | null, ta: number, outline = false): void {
    if (this.count >= this.cap) return; const i = this.count++; m.toArray(this.mat.array, i * 16); const a = this.iAnim.array, f = this.iFx.array, t = this.iTint.array, k = i * 4; a[k] = frame; a[k + 1] = Math.floor(frame) + 1; a[k + 2] = Math.floor(old); a[k + 3] = blend; f[k] = flash; f[k + 1] = dissolve; f[k + 2] = rim; f[k + 3] = seed; t[k] = tint?.r ?? 0; t[k + 1] = tint?.g ?? 0; t[k + 2] = tint?.b ?? 0; t[k + 3] = outline ? ta + 2 : ta; if (outline) this.lined = true;
  }
  end(): void { for (const p of this.prims) { p.mesh.count = this.count; p.mesh.visible = this.count > 0; p.line.count = this.count; p.line.visible = this.count > 0 && (this.lined || this.toon); } for (const a of [this.mat, this.iAnim, this.iFx, this.iTint]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.count * a.itemSize); a.needsUpdate = true; } }
  get full(): boolean { return this.count >= this.cap; }
  dispose(): void { this.group.removeFromParent(); this.boneTex.dispose(); for (const p of this.prims) { p.mesh.geometry.dispose(); (p.mesh.material as THREE.Material).dispose(); p.mesh.customDepthMaterial?.dispose(); p.mesh.dispose(); (p.line.material as THREE.Material).dispose(); p.line.dispose(); } }
}
