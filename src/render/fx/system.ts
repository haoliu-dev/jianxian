import * as THREE from 'three';
import type { AreaMap } from '../../world';
import type { EventMap } from '../../core/events';
import type { Projectile, Telegraph, Zone } from '../../sim/projectiles';
import type { Sim } from '../../sim/sim';
import type { Actor } from '../../sim/actor';
import type { Lights } from '../lights';
import { GLSL_CLEAR, GLSL_HEIGHT, GLSL_NOISE, U } from '../globals';
import { markLife } from '../clear';
import { DEC, SPR, decalAtlas, spriteAtlas, type Dec, type Spr } from './atlas';
import { fallbackGeometry } from '../fallback';
import { SHAPES, type FxShape } from './shapes';

/**
 * 亮地面也不发白：发光处按亮度遮住背景。边缘遮挡先于发光抬起，自然形成一圈深色墨边；暗地面上背景本来就黑，看不出差别。
 * uDay 0 暗地牢..1 正午：越亮越加深核心色、墨边越实，由 Fx.frame 按当前主光/天光推算，不需要环境预设另给参数。
 * 全部特效着色器都走预乘混合并在最后调用它，配方里 add 仍只表示「发光 / 墨色」。
 */
const DAY = { value: 0 };
const GLSL_COVER = `uniform float uDay; vec4 cover(vec4 c, float k){ float L = max(c.r, max(c.g, c.b)); if (L > .0001) { vec3 h = c.rgb / L; float pale = smoothstep(.02, .4, min(h.r, min(h.g, h.b))), hot = smoothstep(1.4, 3.2, L); c.rgb *= mix(vec3(1.), pow(h, vec3(1.6 * pale * (1. - hot * .8))) * .9, uDay * .85); } return vec4(c.rgb, max(c.a, mix(k, min(1., k * 1.35), uDay) * smoothstep(0., mix(.42, .24, uDay), L))); }`;
export interface EmitOpts {
  tex: Spr; n?: number; x: number; y: number; z: number; spread?: number;               // 出生点抖动半径
  dir?: number; cone?: number; pitch?: number;                                        // 水平方向弧度、锥角(6.28=全向)、仰角
  speed?: [number, number]; up?: [number, number]; gravity?: number; drag?: number;
  size: [number, number]; grow?: number; life: [number, number]; color: number; color2?: number; alpha?: number;
  add?: number;                                                                       // 1=发光 0=墨/烟(遮挡)
  bright?: number; stretch?: number; spin?: number; bounce?: boolean; fadeIn?: number;
  vel?: [number, number, number];                                                     // 直接给定初速，覆盖 dir/speed/up
}
/** CPU 粒子池：一次 draw call，预乘混合同时支持发光与墨色。 */
class Particles {
  readonly mesh: THREE.Mesh; private n = 0; private readonly cap: number; private d: Float32Array; private a: THREE.InstancedBufferAttribute[]; private geo = new THREE.InstancedBufferGeometry(); map: AreaMap | null = null; private static F = 24;
  constructor(cap: number, tex: THREE.Texture) {
    this.cap = cap; this.d = new Float32Array(cap * Particles.F); this.geo.setIndex([0, 1, 2, 2, 1, 3]); this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); this.a = [4, 4, 4, 4].map((s) => { const q = new THREE.InstancedBufferAttribute(new Float32Array((cap + 1200) * s), s); q.setUsage(THREE.DynamicDrawUsage); return q; }); ['iPos', 'iVel', 'iCol', 'iMisc'].forEach((k, i) => this.geo.setAttribute(k, this.a[i]!)); this.geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({ uniforms: { t: { value: tex }, uHS: U.uHS, uDay: DAY }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `attribute vec4 iPos; attribute vec4 iVel; attribute vec4 iCol; attribute vec4 iMisc; varying vec2 vU; varying vec4 vC; varying float vA; void main(){ vec4 mv = viewMatrix * vec4(iPos.xyz, 1.); vec2 c = position.xy; float s = sin(iVel.w), k = cos(iVel.w); vec2 r = vec2(c.x * k - c.y * s, c.x * s + c.y * k) * iPos.w; if (iMisc.z > 0.) { vec3 v = (viewMatrix * vec4(iVel.xyz, 0.)).xyz; float L = length(v.xy); vec2 d = L > .001 ? v.xy / L : vec2(0., 1.); vec2 p = vec2(d.y, -d.x); r = p * c.x * iPos.w + d * c.y * (iPos.w + L * iMisc.z); } mv.xy += r; gl_Position = projectionMatrix * mv; float f = iMisc.x; vU = (vec2(mod(f, 4.), floor(f / 4.)) + vec2(c.x, -c.y) * .49 + .5) * .25; vC = iCol; vA = iMisc.y; }`, fragmentShader: `uniform sampler2D t; varying vec2 vU; varying vec4 vC; varying float vA; ${GLSL_CLEAR} ${GLSL_COVER} void main(){ float a = texture2D(t, vU).a * vC.a * heroClear(); if (a < .004) discard; gl_FragColor = cover(vec4(vC.rgb * a, a * (1. - vA)), .6); }` });
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
  }
  private c1 = new THREE.Color(); private c2 = new THREE.Color(); private extra = 0;
  emit(o: EmitOpts, k: number): void {
    const F = Particles.F, d = this.d; const R = Math.random; this.c1.set(o.color); this.c2.set(o.color2 ?? o.color); const cnt = (o.n ?? 1) * (o.n && o.n > 2 ? k : 1); let n = Math.floor(cnt); if (R() < cnt - n) n++;
    for (let i = 0; i < n; i++) {
      if (this.n >= this.cap) return; const p = this.n++ * F; const sp = o.spread ?? 0, a0 = R() * 6.283, r0 = Math.sqrt(R()) * sp; d[p] = o.x + Math.sin(a0) * r0; d[p + 1] = o.y + (R() - 0.5) * sp * 0.6; d[p + 2] = o.z + Math.cos(a0) * r0; const a = (o.dir ?? 0) + (R() - 0.5) * (o.cone ?? 6.283), s = o.speed ? o.speed[0] + R() * (o.speed[1] - o.speed[0]) : 0, pt = o.pitch ?? 0, h = Math.cos(pt); d[p + 3] = Math.sin(a) * s * h; d[p + 4] = Math.sin(pt) * s + (o.up ? o.up[0] + R() * (o.up[1] - o.up[0]) : 0); d[p + 5] = Math.cos(a) * s * h; if (o.vel) { d[p + 3] = o.vel[0]; d[p + 4] = o.vel[1]; d[p + 5] = o.vel[2]; }
      const life = o.life[0] + R() * (o.life[1] - o.life[0]); d[p + 6] = 0; d[p + 7] = life; d[p + 8] = o.size[0] + R() * (o.size[1] - o.size[0]); d[p + 9] = o.grow ?? 0; const m = R(), b = o.bright ?? 1; d[p + 10] = (this.c1.r + (this.c2.r - this.c1.r) * m) * b; d[p + 11] = (this.c1.g + (this.c2.g - this.c1.g) * m) * b; d[p + 12] = (this.c1.b + (this.c2.b - this.c1.b) * m) * b; d[p + 13] = o.alpha ?? 1; d[p + 14] = o.gravity ?? 0; d[p + 15] = o.drag ?? 0; d[p + 16] = SPR[o.tex]; d[p + 17] = o.add ?? 1; d[p + 18] = o.stretch ?? 0; d[p + 19] = o.stretch ? 0 : R() * 6.283; d[p + 20] = (R() - 0.5) * 2 * (o.spin ?? 0); d[p + 21] = o.bounce ? 1 : 0; d[p + 22] = o.fadeIn ?? 0.05;
    }
  }
  /** 仅本帧显示的精灵（投射物核心、常驻火焰等） */
  sprite(tex: Spr, x: number, y: number, z: number, size: number, color: number, alpha = 1, bright = 1, add = 1, rot = 0): void { if (this.extra >= 1200) return; const i = this.cap + this.extra++; this.c1.set(color); const [p, v, c, m] = this.a as [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute]; p.setXYZW(i, x, y, z, size); v.setXYZW(i, 0, 0, 0, rot); c.setXYZW(i, this.c1.r * bright, this.c1.g * bright, this.c1.b * bright, alpha); m.setXYZW(i, SPR[tex], add, 0, 0); }
  update(dt: number): void {
    const F = Particles.F, d = this.d; for (let i = this.n - 1; i >= 0; i--) { const p = i * F; d[p + 6]! += dt; if (d[p + 6]! >= d[p + 7]!) { this.n--; if (i !== this.n) d.copyWithin(p, this.n * F, this.n * F + F); continue; } const dr = Math.exp(-d[p + 15]! * dt); d[p + 3]! *= dr; d[p + 4] = d[p + 4]! * dr - d[p + 14]! * dt; d[p + 5]! *= dr; d[p]! += d[p + 3]! * dt; d[p + 1]! += d[p + 4]! * dt; d[p + 2]! += d[p + 5]! * dt; d[p + 8]! += d[p + 9]! * dt; d[p + 19]! += d[p + 20]! * dt; if (d[p + 21] && this.map && d[p + 4]! < 0) { const g = this.map.height(d[p]!, d[p + 2]!) + 0.04; if (d[p + 1]! < g) { d[p + 1] = g; d[p + 4]! *= -0.35; d[p + 3]! *= 0.5; d[p + 5]! *= 0.5; d[p + 20]! *= 0.4; } } }
    const [P, V, C, M] = this.a.map((q) => q.array as Float32Array) as [Float32Array, Float32Array, Float32Array, Float32Array]; let o = 0; for (let i = 0; i < this.n; i++, o++) { const p = i * F, k = o * 4, t = d[p + 6]! / d[p + 7]!; const fi = d[p + 22]!; const al = d[p + 13]! * (t < fi ? t / fi : Math.min(1, (1 - t) * 1.8)); P[k] = d[p]!; P[k + 1] = d[p + 1]!; P[k + 2] = d[p + 2]!; P[k + 3] = Math.max(0, d[p + 8]!); V[k] = d[p + 3]!; V[k + 1] = d[p + 4]!; V[k + 2] = d[p + 5]!; V[k + 3] = d[p + 19]!; C[k] = d[p + 10]!; C[k + 1] = d[p + 11]!; C[k + 2] = d[p + 12]!; C[k + 3] = al; M[k] = d[p + 16]!; M[k + 1] = d[p + 17]!; M[k + 2] = d[p + 18]!; }
    if (this.extra) { const s = this.cap * 4, e = s + this.extra * 4; for (const A of [P, V, C, M]) A.copyWithin(o * 4, s, e); o += this.extra; this.extra = 0; } this.geo.instanceCount = o; for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(0, o * 4); a.needsUpdate = true; }
  }
  clear(): void { this.n = 0; }
  get count(): number { return this.n; }
}

/** 贴地贴花：环形缓冲，自动贴合地形高度，淡入淡出在着色器里算。 */
class Decals {
  readonly mesh: THREE.Mesh; private geo = new THREE.InstancedBufferGeometry(); private i = 0; private n = 0; private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private C: THREE.InstancedBufferAttribute; private c = new THREE.Color();
  constructor(readonly cap: number, tex: THREE.Texture, order: number) { const g = new THREE.PlaneGeometry(2, 2, 5, 5); this.geo.index = g.index; this.geo.setAttribute('position', g.attributes.position!); const mk = (s: number) => new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s); this.A = mk(4); this.B = mk(4); this.C = mk(4); this.geo.setAttribute('iA', this.A); this.geo.setAttribute('iB', this.B); this.geo.setAttribute('iC', this.C); this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ uniforms: { uDay: DAY, uNoise: U.uNoise, t: { value: tex }, uTime: U.uTime, uHeightTex: U.uHeightTex, uHeightXf: U.uHeightXf }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; uniform float uTime; varying vec2 vU; varying vec4 vC; varying float vG; ${GLSL_HEIGHT} void main(){ float s = sin(iA.w), k = cos(iA.w); vec2 c = position.xy; float age = uTime - iB.x; float sz = iA.z * (1. - .35 * exp(-age * 16.)); vec2 p = iA.xy + vec2(c.x * k + c.y * s, -c.x * s + c.y * k) * sz; float a = smoothstep(0., .06, age) * (1. - smoothstep(iB.y * .7, iB.y, age)); vec4 w = vec4(p.x, groundY(p) + .035, p.y, 1.); gl_Position = projectionMatrix * viewMatrix * w; if (a <= 0.) gl_Position = vec4(2.); float f = iB.z; vU = (vec2(mod(f, 4.), floor(f / 4.)) + c * .49 + .5) * .25; vC = vec4(iC.rgb, iC.a * a); vG = iB.w; }`, fragmentShader: `uniform sampler2D t; varying vec2 vU; varying vec4 vC; varying float vG; ${GLSL_NOISE} ${GLSL_COVER} void main(){ float a = texture2D(t, vU).a * vC.a; if (vG > .5) a *= .22 + smoothstep(.3, .72, nz(vU * 5.3) * .6 + nz(vU * 17.) * .45) * .85; if (a < .005) discard; gl_FragColor = cover(vec4(vC.rgb * a, a * (1. - vG)), .6); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; }
  add(d: Dec, x: number, z: number, size: number, rot: number, color: number, alpha: number, life: number, add = 0, bright = 1): void { const i = this.i; this.i = (this.i + 1) % this.cap; this.n = Math.max(this.n, i + 1); this.c.set(color); this.A.setXYZW(i, x, z, size, rot); this.B.setXYZW(i, U.uTime.value, life, DEC[d], add); this.C.setXYZW(i, this.c.r * bright, this.c.g * bright, this.c.b * bright, alpha); this.A.needsUpdate = this.B.needsUpdate = this.C.needsUpdate = true; this.geo.instanceCount = this.n; }
  /** 立即模式：每帧重写（角色脚下阴影等） */
  begin(): void { this.i = 0; this.n = 0; } put(d: Dec, x: number, z: number, size: number, rot: number, color: number, alpha: number, add = 0): void { if (this.i >= this.cap) return; this.add(d, x, z, size, rot, color, alpha, 1e6, add); this.B.setX(this.i ? this.i - 1 : this.cap - 1, U.uTime.value - 5); } end(): void { this.geo.instanceCount = this.n; }
  clear(): void { this.i = this.n = 0; this.geo.instanceCount = 0; }
}

export interface ShaderFxOpts { x: number; y?: number; z: number; dir?: number; scale?: number; life: number; color: number; color2?: number; bright?: number; params?: [number, number, number, number]; follow?: Actor | undefined; grow?: number; tilt?: number }
interface Live { mesh: THREE.Mesh; t: number; life: number; o: ShaderFxOpts; kind: ShaderKind }
export type ShaderKind = 'slash' | 'ring' | 'beam' | 'column' | 'dome' | 'burst';
const FS_HEAD = `varying vec2 vU; varying vec3 vP; uniform float k; uniform float age; uniform vec3 cA; uniform vec3 cB; uniform vec4 pr; uniform float br; uniform float uTime; ${GLSL_NOISE} ${GLSL_CLEAR} ${GLSL_COVER}`;
/** 着色器面片：u=沿弧/长度, v=径向/宽度, k=0..1 进度。输出预乘色：rgb 发光 + a 墨色遮挡。 */
const KINDS: Record<ShaderKind, { geo: () => THREE.BufferGeometry; vs: string; fs: string; order: number }> = {
  // pr: 弧长rad, 内径比, flip, heavy
  slash: { order: 22, geo: () => new THREE.PlaneGeometry(1, 1, 40, 4), vs: `vec2 q = position.xy + .5; float a = (q.x - .5) * pr.x * (pr.z > .5 ? -1. : 1.); float r = mix(pr.y, 1., q.y); vU = q; vec3 p = vec3(sin(a) * r, 0., cos(a) * r);`, fs: `float head = min(1.12, .8 + k * 4.); float tail = smoothstep(.12, 1., k) * 1.05; float u = vU.x; float in1 = smoothstep(head, head - .05, u) * smoothstep(tail - .12, tail + .22, u); float fly = nz(vec2(u * .55 + pr.w * .3, vU.y * 1.9 + .13)); float st = nz(vec2(u * .22, vU.y * 5.)); float ends = smoothstep(0., .16, u) * smoothstep(1., .8, u); float body = in1 * ends; float dry = smoothstep(.15 + k * .75, .55 + k * .55, st * .6 + fly * .55); float edge = pow(vU.y, 5.) * smoothstep(1., .965, vU.y); float mid = pow(vU.y, 3.4) * smoothstep(1., .9, vU.y); vec3 col = cB * edge * 2. * (.45 + dry * .55) + cA * (mid * 1.5 + edge * 1.2) * dry * dry; float al = mid * dry * .4 + smoothstep(.35, .8, vU.y) * dry * .22 * smoothstep(1., .85, vU.y); float f = body * (1. - smoothstep(.3, 1., k)) * (1. + .5 * smoothstep(.3, 0., k)); gl_FragColor = vec4(col * br * f, min(1., al * f));` },
  // pr.x 厚度 pr.y 墨边
  ring: { order: 21, geo: () => new THREE.RingGeometry(0.02, 1, 56, 8), vs: `vec3 p = vec3(position.x, 0., position.y); vU = vec2(atan(position.y, position.x) / 6.2832 + .5, length(position.xy));`, fs: `float e = 1. - pow(1. - k, 2.6); float r = vU.y; float w = pr.x * (.24 - e * .13); float n = nz(vec2(vU.x * 3., r * .8 - age * .4)); float gap = smoothstep(.3, .62, nz(vec2(vU.x * 2. + br * .37, r * 5.)) * .7 + nz(vec2(vU.x * 9., r * 2.3)) * .4); float b = smoothstep(e, e - .015 - n * .03, r) * smoothstep(e - w, e, r + (n - .5) * .05); float f = b * gap * (1. - smoothstep(.35, 1., k)); float inkb = smoothstep(e - w * 5., e - w * .4, r) * smoothstep(e, e - w * .5, r) * (1. - k) * pr.y; vec3 c = mix(cA, cB, pow(b, 3.)); gl_FragColor = vec4(c * f * br * 1.05, clamp(inkb * n * 1.2, 0., .7));` },
  // 单位长 +Z, 宽 pr.x
  beam: { order: 22, geo: () => { const g = new THREE.PlaneGeometry(1, 1, 1, 1); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.5); return g; }, vs: `vec3 p = vec3(position.x * pr.x, 0., position.z); vU = vec2(position.z, position.x + .5);`, fs: `float c = abs(vU.y - .5) * 2.; float n = nz(vec2(vU.x * .7 - age * 2.5, vU.y * 1.7)); float core = exp(-c * c * 60. / max(.05, 1. - k)); float halo = pow(1. - c, 2.) * n; float go = smoothstep(k * 6., k * 6. - .3, vU.x) ; float tail = smoothstep(k * 1.5 - .7, k * 1.5 - .1, vU.x + .15); float f = go * tail * (1. - smoothstep(.45, 1., k)) * smoothstep(0., .06, vU.x) * smoothstep(1., .86, vU.x); gl_FragColor = vec4((cB * core * 3. + cA * halo * 1.6) * f * br, halo * f * .4);` },
  column: { order: 21, geo: () => { const g = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true); g.translate(0, 0.5, 0); return g; }, vs: `vec3 p = position * vec3(1. + position.y * pr.y, pr.x, 1. + position.y * pr.y); vU = vec2(uv.x, position.y);`, fs: `float g = 0., ink = 0.; for (int j = 0; j < 2; j++) { float N = j == 0 ? 13. : 21.; float s = vU.x * N, id = floor(s), h = fract(sin(id * 12.99 + float(j) * 7.7) * 43758.5), q = fract(s) - .5; q += (nz(vec2(id * .37 + vU.y * .25, vU.y * .5 - age * .3)) - .5) * .28; float t = clamp(k * (1.5 + h) - h * .45, 0., 1.); float head = t * (.45 + h * .55), tl = head - .28 - h * .3; float seg = smoothstep(head, head - .04, vU.y) * smoothstep(tl, head - .06, vU.y); g += exp(-q * q * (j == 0 ? 900. : 420.)) * seg * step(.3, h); ink += exp(-q * q * 26.) * seg * step(h, .45); } float fade = smoothstep(0., .06, k) * (1. - smoothstep(.6, 1., k)); gl_FragColor = vec4(mix(cA, cB, .22) * g * br * .85, clamp(ink * .3, 0., .5)) * fade;` },
  dome: { order: 21, geo: () => new THREE.SphereGeometry(1, 24, 12, 0, 6.2832, 0, 1.5708), vs: `vec3 p = position; vU = uv; vP = normalize((viewMatrix * vec4(position, 0.)).xyz);`, fs: `float fr = pow(1. - abs(vP.z), 2.2); float n = nz(vU * vec2(3., 1.5) + age * .1); float f = fr * (.5 + n) * smoothstep(0., .1, k) * (1. - smoothstep(.8, 1., k)); gl_FragColor = vec4(mix(cA, cB, n) * f * br, f * .15);` },
  // 地面放射爆裂(墨花)  pr: 墨度, 种子, 中心留空半径(0..1)
  burst: { order: 21, geo: () => new THREE.PlaneGeometry(2, 2, 14, 14), vs: `vec3 p = vec3(position.x, 0., position.y); vU = position.xy;`, fs: `float r = length(vU), a = atan(vU.y, vU.x) / 6.2832; float e = 1. - pow(1. - k, 3.); float sp = ridge(vec2(a * 2. + pr.y, r * .14 - e * .1)) * .7 + nz(vec2(a * 4., r * .4)) * .5; float reach = e * (.45 + sp * .6); float b = smoothstep(reach, reach - .22, r) * smoothstep(k * .75 - .2, k * .75 + .25, r + .1) * mix(1., smoothstep(pr.z, pr.z + .22, r), step(.01, pr.z)); float hot = smoothstep(.5, 1., sp) * b; float f = 1. - smoothstep(.35, 1., k); gl_FragColor = vec4((cA * b * .6 + cB * hot * 2.4) * f * br, b * f * pr.x);` },
};
class ShaderFx {
  readonly group = new THREE.Group(); private live: Live[] = []; private free = new Map<ShaderKind, THREE.Mesh[]>(); private geo = new Map<ShaderKind, THREE.BufferGeometry>(); map: AreaMap | null = null; private proto = new Map<ShaderKind, THREE.ShaderMaterial>();
  private make(kind: ShaderKind): THREE.Mesh { const K = KINDS[kind]; let g = this.geo.get(kind); if (!g) this.geo.set(kind, (g = K.geo())); let p = this.proto.get(kind); if (!p) { const ground = kind === 'ring' || kind === 'burst'; p = new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, age: { value: 0 }, cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() }, pr: { value: new THREE.Vector4() }, br: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `varying vec2 vU; varying vec3 vP; uniform float k; uniform vec4 pr; ${ground ? GLSL_HEIGHT : ''} void main(){ ${K.vs} vec4 w = modelMatrix * vec4(p, 1.); ${ground ? 'w.y += groundY(w.xz);' : ''} gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `${FS_HEAD} void main(){ vec2 uu = clamp(vU, ${kind === 'burst' ? '-1.' : '0.'}, 1.);
#define vU uu
${K.fs} gl_FragColor = cover(gl_FragColor, .85) * heroClear(); }` }); this.proto.set(kind, p); } const m = p.clone(); Object.assign(m.uniforms, { uDay: DAY, uHS: U.uHS, uNoise: U.uNoise, uTime: U.uTime, uHeightTex: U.uHeightTex, uHeightXf: U.uHeightXf }); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = K.order; this.group.add(mesh); return mesh; }
  play(kind: ShaderKind, o: ShaderFxOpts): void { if (this.live.length > 90) return; const mesh = this.free.get(kind)?.pop() ?? this.make(kind); const u = (mesh.material as THREE.ShaderMaterial).uniforms; (u.cA!.value as THREE.Color).set(o.color); (u.cB!.value as THREE.Color).set(o.color2 ?? 0xffffff); (u.pr!.value as THREE.Vector4).set(...(o.params ?? [0, 0, 0, 0])); u.br!.value = o.bright ?? 1; mesh.visible = true; const l: Live = { mesh, t: 0, life: o.life, o, kind }; this.live.push(l); this.pose(l); }
  private pose(l: Live): void { const o = l.o, x = o.follow ? o.follow.x : o.x, z = o.follow ? o.follow.z : o.z; const ground = l.kind === 'ring' || l.kind === 'burst'; const s = (o.scale ?? 1) * (1 + (o.grow ?? 0) * (l.t / l.life)); l.mesh.position.set(x, (ground ? 0.06 : (this.map?.height(x, z) ?? 0)) + (o.y ?? 0), z); l.mesh.rotation.set(0, o.dir ?? 0, 0); if (o.tilt) l.mesh.rotateZ(o.tilt); l.mesh.scale.setScalar(s); const u = (l.mesh.material as THREE.ShaderMaterial).uniforms; u.k!.value = Math.min(1, l.t / l.life); u.age!.value = l.t; }
  update(dt: number): void { for (let i = this.live.length - 1; i >= 0; i--) { const l = this.live[i]!; l.t += dt; if (l.t >= l.life) { l.mesh.visible = false; const f = this.free.get(l.kind); if (f) f.push(l.mesh); else this.free.set(l.kind, [l.mesh]); this.live.splice(i, 1); } else this.pose(l); } }
  warm(): void { for (const k of Object.keys(KINDS) as ShaderKind[]) for (let i = 0; i < 2; i++) this.play(k, { x: U.uHero.value.x, z: U.uHero.value.z, y: -40, life: 0.15, color: 0, params: [1, 0.5, 0, 0] }); }
  clear(): void { for (const l of this.live) l.t = l.life; this.update(0); }
}

/** 敌方预警圈：着色器按形状画填充进度。形状: 0圆 1扇 2线 3环 */
/** 生路：冷青色的地面提示，告诉玩家该站哪 */
export interface SafeHint { shape: Telegraph['shape']; x: number; z: number; dir: number; t: number; time: number; safe?: boolean }
class Telegraphs {
  readonly group = new THREE.Group(); private pool: THREE.Mesh[] = []; /** 同一个圈被身子、屋顶、草叶挡住的那部分：淡淡透出来 */ private under: THREE.Mesh[] = []; private geo = new THREE.PlaneGeometry(2, 2, 16, 16);
  update(list: readonly Telegraph[], hints: readonly SafeHint[]): void {
    let i = 0; const all: (SafeHint & { lethal?: boolean; skill?: string; holes?: Telegraph['holes'] })[] = [...hints]; for (const t of list) if (!t.src.good && !t.quiet) all.push(t); for (const t of all) { let m = this.pool[i]; if (!m) { m = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uNoise: U.uNoise, uHeightTex: U.uHeightTex, uHeightXf: U.uHeightXf, s: { value: new THREE.Vector4() }, k: { value: 0 }, L: { value: 0 }, inw: { value: 0 }, fire: { value: 0 }, ext: { value: 1 }, h: { value: [0, 1, 2].map(() => new THREE.Vector3()) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `uniform float ext; varying vec2 p; ${GLSL_HEIGHT} void main(){ p = vec2(position.x, position.y) * ext; vec4 w = modelMatrix * vec4(p.x, 0., p.y, 1.); w.y = groundY(w.xz) + .05; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `uniform vec4 s; uniform vec3 h[3]; uniform float k; uniform float L; uniform float inw; uniform float fire; uniform float uTime; varying vec2 p; ${GLSL_NOISE} void main(){ float d, q; float r = length(p); if (s.x < .5) { d = r - s.y; q = r / s.y; } else if (s.x < 1.5) { float a = abs(atan(p.x, p.y)); d = max(r - s.y, (a - s.z) * r); q = r / s.y; } else if (s.x < 2.5) { d = max(abs(p.x) - s.z, max(-p.y, p.y - s.y)); q = p.y / s.y; } else { d = abs(r - s.y) - s.z; q = 1. - abs(r - s.y) / s.z; } if (d > .12) discard; for (int i = 0; i < 3; i++) if (length(p - h[i].xy) < h[i].z) discard; float n = nz(p * .23 + uTime * .03); float ed = smoothstep(.11 + n * .05, 0., abs(d)); if (L > .5) ed = max(ed, smoothstep(.07, .02, abs(d + .3)) * .8); float inn = smoothstep(.02, -.05, d); if (inw > .5) q = 1. - q; float fill = inn * smoothstep(k + .02, k - .05, q); float front = inw * inn * smoothstep(.07, 0., abs(q - k)); float pulse = .8 + .2 * sin(uTime * (L > .5 ? 22. : 12.)); vec3 c = L < -.5 ? vec3(.12, .85, 1.) : mix(vec3(1.05, .06, .022), vec3(.36, .0, .012), max(L, 0.)); if (L < -.5) { float g = inn * (.03 + .015 * pulse) + ed * .5; gl_FragColor = vec4(c * g, g * .5); return; } /* 平时只描边+淡底(线性 .03 上屏约合两成)，一道细线报时；落招前 0.3 秒才烧实 */ float hot = fire * inn; float sweep = (1. - inw) * inn * smoothstep(.035, 0., abs(q - k)) * .4; float al = ed * (.55 + n * .5) + inn * (.022 + n * .018) + sweep + hot * .3 + inw * (fill * (.02 + k * .1) + front * .9 - ed * .25 * (1. - k)); gl_FragColor = vec4(c * al * pulse * (L > .5 ? 1.7 : 1.15), clamp(inn * .1 + sweep * .8 + hot * .42 + ed * .78, 0., .82)); /* 圈边盖住地面：朱红叠在绿草上会发黄，和任务金圈分不开 */; }` })); m.frustumCulled = false; /* 排在一切特效之上：满屏火雨里也看得见落点 */ m.renderOrder = 890; this.pool.push(m); const a = m.material as THREE.ShaderMaterial, b = new THREE.ShaderMaterial({ uniforms: { ...a.uniforms, uHS: U.uHS }, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: a.vertexShader, fragmentShader: a.fragmentShader.replace('void main(){', `${GLSL_CLEAR} void main(){`).replace(/\}$/, ' gl_FragColor *= .5 * heroClear(); }') }), u = new THREE.Mesh(this.geo, b); u.frustumCulled = false; u.renderOrder = 889; this.under.push(u); this.group.add(m, u); }
      const u = (m.material as THREE.ShaderMaterial).uniforms, v = u.s!.value as THREE.Vector4, s = t.shape; let ext = 1; if (s.kind === 'circle') { v.set(0, s.r, 0, 0); ext = s.r; } else if (s.kind === 'arc') { v.set(1, s.r, (s.angle * Math.PI) / 360, 0); ext = s.r; } else if (s.kind === 'line') { v.set(2, s.len, s.width / 2, 0); ext = s.len; } else { v.set(3, s.r, s.width / 2, 0); ext = s.r + s.width; } u.k!.value = Math.min(1, t.t / t.time); u.L!.value = t.safe ? -1 : t.lethal ? 1 : 0; u.fire!.value = Math.max(0, 1 - Math.max(0, t.time - t.t - 0.08) / 0.22); u.inw!.value = t.skill === 'trial_bolt' ? 1 : 0; u.ext!.value = ext + 0.2; const H = u.h!.value as THREE.Vector3[]; for (let j = 0; j < 3; j++) { const q = t.holes?.[j]; if (!q) { H[j]!.set(0, 0, 0); continue; } const X = q.x - t.x, Z = q.z - t.z, c = Math.cos(t.dir), n = Math.sin(t.dir); H[j]!.set(X * c - Z * n, X * n + Z * c, q.r); } m.position.set(t.x, 0, t.z); m.rotation.y = t.dir; m.visible = true; const b = this.under[i]!; b.position.copy(m.position); b.rotation.y = t.dir; b.visible = !t.safe; i++; }
    for (; i < this.pool.length; i++) this.pool[i]!.visible = this.under[i]!.visible = false;
  }
}

/** 立即模式实例池：每帧 begin → put... → end。飞剑/掉落物等用。 */
export class InstancePool {
  readonly mesh: THREE.InstancedMesh; private n = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private c = new THREE.Color(); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, readonly cap: number, shadow = false) { this.mesh = new THREE.InstancedMesh(geo, mat, cap); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0; this.mesh.setColorAt(0, this.c.set(0xffffff)); }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, rx: number, ry: number, rz: number, scale: number, color: number, bright = 1): void { if (this.n >= this.cap) return; this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz, 'YXZ')), this.s.setScalar(scale)); this.mesh.setMatrixAt(this.n, this.m); this.mesh.setColorAt(this.n, this.c.set(color).multiplyScalar(bright)); this.n++; }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
}

/** 刀光缎带：跟随武器根/尖世界坐标。 */
export class Ribbon {
  readonly mesh: THREE.Mesh; private readonly N = 48; private pos: Float32Array; private age: Float32Array; private geo = new THREE.BufferGeometry(); on = false; private mat: THREE.ShaderMaterial;
  constructor() { const N = this.N; this.pos = new Float32Array(N * 6); this.age = new Float32Array(N * 4); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('aA', new THREE.BufferAttribute(this.age, 2)); const ix: number[] = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); this.geo.setIndex(ix); this.mat = new THREE.ShaderMaterial({ uniforms: { uHS: U.uHS, uNoise: U.uNoise, c: { value: new THREE.Color(0x9fdcff) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec2 aA; varying vec2 v; void main(){ v = aA; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 v; uniform vec3 c; ${GLSL_NOISE} ${GLSL_CLEAR} void main(){ float n = nz(vec2(v.x * .5, v.y * 2.)); float f = pow(clamp(1. - v.x, 0., 1.), 1.5); float e = pow(clamp(v.y, 0., 1.), 3.); float st = smoothstep(.35, .75, nz(vec2(v.x * .12, v.y * 3.1)) * .75 + n * .35 - v.x * .25); float rim = smoothstep(1., .9, v.y); float a = f * st * smoothstep(.45, 1., v.y) * rim; gl_FragColor = vec4(c * (a * .55 + e * f * f * st * rim * 1.6), a * .3) * heroClear(); }` }); this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; }
  set color(c: number) { (this.mat.uniforms.c!.value as THREE.Color).set(c); }
  private hist = new Float32Array(12 * 7); private hn = 0;
  /** 采样最近 12 帧根/尖位置，用 Catmull-Rom 细分成平滑弧面。 */
  update(base: THREE.Vector3, tip: THREE.Vector3, dt: number): void {
    const H = this.hist, P = this.pos, A = this.age, K = 4; if (this.on) { H.copyWithin(7, 0, 11 * 7); base.toArray(H, 0); tip.toArray(H, 3); H[6] = 0; this.hn = Math.min(12, this.hn + 1); }
    for (let i = 0; i < this.hn; i++) if ((H[i * 7 + 6]! += dt * 6.5) > 1) { this.hn = i; break; }
    let n = 0; const at = (i: number, k: number) => H[Math.max(0, Math.min(this.hn - 1, i)) * 7 + k]!; for (let i = 0; i < this.hn - 1; i++) for (let j = 0; j < K; j++, n++) { const t = j / K, t2 = t * t, t3 = t2 * t; const f = (k: number) => 0.5 * (2 * at(i, k) + (at(i + 1, k) - at(i - 1, k)) * t + (2 * at(i - 1, k) - 5 * at(i, k) + 4 * at(i + 1, k) - at(i + 2, k)) * t2 + (3 * at(i, k) - at(i - 1, k) - 3 * at(i + 1, k) + at(i + 2, k)) * t3); for (let k = 0; k < 6; k++) P[n * 6 + k] = f(k); const g = at(i, 6) + (at(i + 1, 6) - at(i, 6)) * t; A[n * 4] = A[n * 4 + 2] = g; A[n * 4 + 1] = 0; A[n * 4 + 3] = 1; }
    this.geo.setDrawRange(0, Math.max(0, n - 1) * 6); this.mesh.visible = n > 1; this.geo.attributes.position!.needsUpdate = true; this.geo.attributes.aA!.needsUpdate = true;
  }
}

// ───── 对外接口与注册表 ─────
export type FxEvent = EventMap['fx'];
export type Recipe = (fx: Fx, e: FxEvent) => void;
export interface ProjectileVisual { draw?: (fx: Fx, p: Projectile, x: number, y: number, z: number, dt: number) => void; hit?: (fx: Fx, x: number, y: number, z: number, wall: boolean) => void }
const VEIL = 0.4;
export interface ZoneVisual { spawn?: (fx: Fx, z: Zone) => void; draw?: (fx: Fx, z: Zone, x: number, y: number, zz: number, dt: number) => void; end?: (fx: Fx, x: number, y: number, z: number) => void }
/** 附着在角色身上的常驻特效(状态/精英词缀)。h=身高 */
export type AttachVisual = (fx: Fx, a: Actor, x: number, y: number, z: number, h: number, dt: number) => void;
export interface FxModule { recipes?: Record<string, Recipe>; projectiles?: Record<string, ProjectileVisual>; zones?: Record<string, ZoneVisual>; attach?: Record<string, AttachVisual> }
/** src/render/fx/recipes/*.ts 导出 `fx: FxModule` 即自动注册。 */
/** 用到时才取，免得打包后拿到空的 */
const mods = () => import.meta.glob<{ fx?: FxModule }>('./recipes/*.ts', { eager: true });

export class Fx {
  readonly group = new THREE.Group(); private particles: Particles; private dec: Decals; private shadows: Decals; private sh = new ShaderFx(); private tele = new Telegraphs(); readonly swords: InstancePool; private ghosts: InstancePool; private solids = new Map<FxShape, InstancePool>(); map: AreaMap | null = null; density = 1; readonly ribbon = new Ribbon(); /** 头顶符印 */ 
  readonly recipes = new Map<string, Recipe>(); readonly projectiles = new Map<string, ProjectileVisual>(); readonly zones = new Map<string, ZoneVisual>(); readonly attach = new Map<string, AttachVisual>(); private missing = new Set<string>(); time = 0;
  constructor(readonly lights: Lights) {
    const s = spriteAtlas(), d = decalAtlas(); this.particles = new Particles(4200, s); this.dec = new Decals(420, d, 4); this.shadows = new Decals(160, d, 3); const sm = new THREE.MeshBasicMaterial({ vertexColors: true }); this.swords = new InstancePool(fallbackGeometry('sword'), sm, 260); this.ghosts = new InstancePool(fallbackGeometry('sword'), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: VEIL + 0.05, depthWrite: false }), 120); this.ghosts.mesh.renderOrder = 19; this.group.add(this.dec.mesh, this.shadows.mesh, this.tele.group, this.sh.group, this.swords.mesh, this.ghosts.mesh, this.ribbon.mesh, this.particles.mesh); const solidMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), veilMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55 }); for (const k of Object.keys(SHAPES) as FxShape[]) { const q = new InstancePool(SHAPES[k](), k === 'palm' ? veilMat : solidMat, 160); if (k === 'palm') q.mesh.renderOrder = 18; this.solids.set(k, q); this.group.add(q.mesh); }
    for (const [f, m] of Object.entries(mods())) { if (!m.fx) throw new Error(`特效文件缺少导出 fx: ${f}`); const add = <T>(t: Map<string, T>, r?: Record<string, T>) => { for (const [k, v] of Object.entries(r ?? {})) { if (t.has(k)) throw new Error(`重复特效 id ${k}`); t.set(k, v); } }; add(this.recipes, m.fx.recipes); add(this.projectiles, m.fx.projectiles); add(this.zones, m.fx.zones); add(this.attach, m.fx.attach); }
  }
  setMap(m: AreaMap): void { this.map = m; this.hints.length = 0; this.lingers.length = 0; this.particles.map = m; this.sh.map = m; this.particles.clear(); this.dec.clear(); this.sh.clear(); const C: Record<string, [Dec, number, number]> = { leaves: ['leaves', 0x5a4326, 0.8], crack: ['crack', 0x0a0806, 0.75], stain: ['stain', 0x0c0a08, 0.8], scorch: ['scorch', 0x070605, 0.85] }; for (const p of m.decals.slice(0, 200)) { const k = C[p.id] ?? C.stain!; this.dec.add(k[0], p.x, p.z, p.scale, p.rot, k[1], k[2], 1e6); } }
  groundY(x: number, z: number): number { return this.map?.height(x, z) ?? 0; }
  /** 己方常驻特效（剑轮、阵、雷池……）的不透明度：画它们时降到 VEIL，让怪、主角和预警透出来 */
  veil = 1;
  veiled(on: boolean, fn: () => void): void { const v = this.veil; if (on) this.veil = VEIL; fn(); this.veil = v; }
  spawnZone(z: Zone): void { this.veiled(z.ctx.src.good, () => this.lasting(() => this.zones.get(z.def.visual)?.spawn?.(this, z))); }
  private stay = false;
  /** 这段里画的地面纹是在告诉玩家范围或状态，不按痕迹 2 秒清掉 */
  lasting(f: () => void): void { this.stay = true; try { f(); } finally { this.stay = false; } }
  emit(o: EmitOpts): void { this.particles.emit(this.veil < 1 ? { ...o, alpha: (o.alpha ?? 1) * this.veil } : o, this.density); }
  sprite(tex: Spr, x: number, y: number, z: number, size: number, color: number, alpha = 1, bright = 1, add = 1, rot = 0): void { this.particles.sprite(tex, x, y, z, size, color, alpha * this.veil, bright, add, rot); }
  /** 敌方弹丸：深色描边 + 实色球芯 + 一点高光。亮底暗底都看得清，不靠过曝 */
  orb(x: number, y: number, z: number, size: number, color: number, rim: number): void { this.sprite('ember', x, y, z, size * 1.3, rim, 1, 1, 0); this.sprite('ember', x, y, z, size, color, 1, 1, 0); this.sprite('ember', x, y + size * 0.14, z, size * 0.36, 0xffffff, 0.7, 1, 0); }
  shader(kind: ShaderKind, o: ShaderFxOpts): void { this.sh.play(kind, this.veil < 1 ? { ...o, bright: (o.bright ?? 1) * this.veil } : o); }
  decal(d: Dec, x: number, z: number, size: number, color: number, alpha = 0.8, life = 14, rot = Math.random() * 6.28, glow = 0, bright = 1): void { this.dec.add(d, x, z, size, rot, color, alpha * this.veil, markLife(life, glow, this.stay), glow, bright); }
  /** 立即模式贴地环：每帧调用（主角脚下标识等） */
  footRing(x: number, z: number, r: number, color: number, a: number): void { this.shadows.put('ring', x, z, r, 0, color, a * this.veil, 0.75); }
  /** 立即模式贴花：会移动的区域用它画地面纹，不留残印 */
  ground(d: Dec, x: number, z: number, r: number, rot: number, color: number, a: number, add = 1): void { this.shadows.put(d, x, z, r, rot, color, a * this.veil, add); }
  shadow(x: number, z: number, r: number, a: number): void { this.shadows.put('shadow', x, z, r, 0, 0x000000, a); }
  /** 亮天里点光只留一点染色，否则地面会被照成一片白 */
  private get dim(): number { return 1 - DAY.value * 0.82; }
  /** 贴着主角的光压低，否则人物会被自己的招式照成白影 */
  private near(x: number, z: number): number { const p = this.sim?.player; return p ? Math.min(1, 0.1 + 0.9 * (Math.hypot(p.x - x, p.z - z) / 4) ** 2) : 1; }
  light(x: number, y: number, z: number, color: number, intensity: number, radius: number, life = 0.25): void { this.lights.burst(x, y, z, color, intensity * this.dim * this.near(x, z), radius, life); }
  /** 逐帧点光（投射物、区域），配方里用它而不是直接 lights.add */
  glow(x: number, y: number, z: number, color: number, intensity: number, radius: number): void { this.lights.add(x, y, z, color, intensity * this.veil * this.dim * this.near(x, z), radius); }
  sword(x: number, y: number, z: number, pitch: number, yaw: number, roll: number, scale: number, color = 0xbfe0ff, bright = 1.6): void { (this.veil < 1 ? this.ghosts : this.swords).put(x, y, z, pitch, yaw, roll, scale, color, bright); }
  /** 立即模式实体：符纸/冰锥/大印/铜钱/法相臂，长轴 +Z，欧拉序 YXZ */
  solid(k: FxShape, x: number, y: number, z: number, pitch: number, yaw: number, roll: number, scale: number, color = 0xffffff, bright = 1): void { this.solids.get(k)!.put(x, y, z, pitch, yaw, roll, scale, color, bright); }
  private lingers: { t: number; life: number; fn: (k: number, dt: number) => void }[] = [];
  /** 事件特效需要逐帧画一小段时间时用；fn 收到 0..1 进度 */
  private hints: SafeHint[] = [];
  /** 亮一块安全地面 time 秒 */
  safe(shape: SafeHint['shape'], x: number, z: number, dir: number, time: number): void { const h: SafeHint = { shape, x, z, dir, t: 0, time, safe: true }; this.hints.push(h); }
  linger(life: number, fn: (k: number, dt: number) => void): void { if (this.lingers.length < 60) this.lingers.push({ t: 0, life, fn }); }
  get demon(): Actor | null { const d = this.sim?.trial?.demon; return d && !d.dead ? d : null; }
  /** 主角当前境界 */
  get realm(): number { return this.sim?.hero.realm ?? 0; }
  private sim: Sim | null = null;
  /** 按 id 找角色（跟随型特效用） */
  actor(id: number): Actor | undefined { return this.sim?.byId.get(id); }
  play(e: FxEvent): void { const r = this.recipes.get(e.id); if (r) r(this, e); else this.warn('recipe', e.id); }
  private warn(k: string, id: string): void { const q = k + ':' + id; if (this.missing.has(q)) return; this.missing.add(q); console.warn(`[fx] 未注册 ${q}`); }
  begin(): void { this.swords.begin(); this.ghosts.begin(); for (const q of this.solids.values()) q.begin(); this.shadows.begin(); }
  /** 投射物/区域/预警的逐帧绘制 */
  frame(sim: Sim, al: number, dt: number): void {
    this.sim = sim; this.time += dt; this.lights.gloom += ((sim.trial ? 1 : 0) - this.lights.gloom) * Math.min(1, dt * 1.6); DAY.value = Math.max(0, Math.min(1, (this.lights.sun.intensity * 0.6 + this.lights.hemi.intensity - 1.7) / 1.4)); for (const p of sim.projectiles) { const v = this.projectiles.get(p.def.visual); if (!v) { this.warn('projectile', p.def.visual); continue; } const x = p.px + (p.x - p.px) * al, z = p.pz + (p.z - p.pz) * al; v.draw?.(this, p, x, this.groundY(x, z) + p.py + (p.y - p.py) * al, z, dt); }
    const P = sim.player; if (sim.hero.realm > 0 && !P.dead && !P.hidden) { const x = P.px + (P.x - P.px) * al, z = P.pz + (P.z - P.pz) * al; this.attach.get('realm_aura')?.(this, P, x, this.groundY(x, z), z, P.height, dt); }
    for (const q of sim.zones) { const v = this.zones.get(q.def.visual); if (!v) { this.warn('zone', q.def.visual); continue; } const x = q.px + (q.x - q.px) * al, z = q.pz + (q.z - q.pz) * al; this.veiled(q.ctx.src.good, () => v.draw?.(this, q, x, this.groundY(x, z), z, dt)); }
    for (let i = this.lingers.length - 1; i >= 0; i--) { const q = this.lingers[i]!; q.t += dt; if (q.t >= q.life) this.lingers.splice(i, 1); else q.fn(q.t / q.life, dt); }
    this.tele.update(sim.telegraphs, this.hints);
  }
  end(dt: number): void { for (const h of this.hints) h.t += dt; if (this.hints.some((h) => h.t >= h.time)) this.hints = this.hints.filter((h) => h.t < h.time); this.swords.end(); this.ghosts.end(); for (const q of this.solids.values()) q.end(); this.shadows.end(); this.sh.update(dt); this.particles.update(dt); }
  /** 预热：每种面片与预警圈各亮一下，首次见到时不再现编着色器 */
  warm(): void { this.sh.warm(); const P = U.uHero.value; this.tele.update([], [{ shape: { kind: 'circle', r: 1 }, x: P.x, z: P.z, dir: 0, t: 0, time: 1 }]); }
  get particleCount(): number { return this.particles.count; }
}
