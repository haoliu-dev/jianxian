import * as THREE from 'three';
import { GLSL_NOISE, U } from './globals';
import { GLSL_LINE, LINE, SUN, toonify } from './toon';

/**
 * 九婴的九条长颈：一根沿三次贝塞尔弯曲的锥形管，全部颈子合成 1 个实例化 draw call(另加描边)。
 * 根粗端细、近身暗色到颈端亮色；背脊一列鳞刺，腹部浅色横褶。水=湿亮叠鳞，火=焦皮裂纹透烬光，毒=疣与菌丝。
 * 控制点带弹簧，头扑出去时颈子被甩着跟上；行波让它像蛇一样游。
 */
export const EL: Record<string, number> = { water: 0, fire: 1, poison: 2, stump: 3 };
/** 齐噬时头真的扑出去：fx 配方登记，monsters 取位移 */
interface Lunge { x: number; z: number; dir: number; t: number }
const lunges: Lunge[] = []; const OUT = 0.16, HOLD = 0.12, BACK = 0.5;
export function lunge(x: number, z: number, dir: number): void { lunges.push({ x, z, dir, t: 0 }); }
export function lungeOf(x: number, z: number, dir: number): number { for (const l of lunges) if (Math.abs(l.x - x) + Math.abs(l.z - z) < 2 && Math.abs(Math.sin((l.dir - dir) / 2)) < 0.12) { const t = l.t; return t < OUT ? Math.sqrt(t / OUT) : t < OUT + HOLD ? 1 : Math.max(0, 1 - ((t - OUT - HOLD) / BACK) ** 1.6); } return 0; }

const N = 12, R = 14, SEG = 44, SPIKE = 17, UP = new THREE.Vector3(0, 1, 0);
const VERT = /* glsl */ `
attribute vec4 aN; attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD; attribute vec4 iE; uniform float uTime; varying vec4 vN; varying vec4 vE; varying vec3 vK;
vec3 nSide; float nAmp;
vec3 nCurve(float t){ float u = 1. - t; vec3 p = iA.xyz * u * u * u + iB.xyz * 3. * u * u * t + iC.xyz * 3. * u * t * t + iD.xyz * t * t * t; float w = sin(3.1416 * clamp(t, 0., 1.)), ph = uTime * 2.1 + iD.w - t * 6.2; p += nSide * sin(ph) * w * nAmp; p.y += cos(ph * 1.0 + .8) * w * nAmp * .32; return p; }
void neck(out vec3 p, out vec3 n){ // aN: x 环角 y 沿颈 z 径向外伸 w 法线侧向(鳍)
  vec3 h = iD.xyz - iA.xyz; h.y = 0.; h = normalize(h + vec3(1e-4)); nSide = cross(vec3(0., 1., 0.), h); nAmp = iE.z; float t = aN.y; vec3 c = nCurve(t), T = normalize(nCurve(t + .02) - nCurve(t - .02)), S = normalize(nSide - T * dot(nSide, T)), B = cross(T, S);
  float r = mix(iA.w, iB.w, pow(t, .85)), g = fract(uTime * .22 + iD.w * .37), q = (t - g * 1.3 + .15) * 8.; r *= 1. + .13 * exp(-q * q); r *= 1. + .035 * sin(t * 150.) * step(iC.w, 1.5) + (iC.w > 1.5 && iC.w < 2.5 ? .07 * sin(t * 47. + aN.x * 3.) : 0.);
  float ca = cos(aN.x), sa = sin(aN.x); vec3 rad = B * ca + S * sa; float el = iC.w, sp = aN.z > 0. ? (el < .5 ? 1.25 : el < 1.5 ? .85 : el < 2.5 ? .5 : .6) : 1.; p = c + rad * r * (1. + aN.z * sp) - T * max(aN.z, 0.) * r * .55; n = abs(aN.w) > .5 ? normalize(S * aN.w + rad * .5) : rad; vN = vec4(aN.x, t, aN.z, el); vE = iE; vK = vec3(iD.w, 0., 0.); }`;
const FRAG_HEAD = /* glsl */ `varying vec4 vN; varying vec4 vE; varying vec3 vK; uniform float uTime; uniform vec3 uRim; ${GLSL_NOISE}
vec3 nBump(vec3 pos, vec3 n, float h, float k){ vec3 a = dFdx(pos), b = dFdy(pos), r1 = cross(b, n), r2 = cross(n, a); float d = dot(a, r1); vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(d) * n - g * k); }`;
const PAINT = /* glsl */ `
float el = vN.w, t = vN.y, an = vN.x / 6.28318, ab = abs(vN.x), fin = smoothstep(.02, .3, vN.z); vec3 nEmi = vec3(0.); float nH = 0.; bool W = el < .5, F = el > .5 && el < 1.5, P = el > 1.5 && el < 2.5;
{ vec3 deep = W ? vec3(.10, .17, .42) : F ? vec3(.26, .07, .13) : P ? vec3(.13, .22, .17) : vec3(.24, .12, .26), mid = W ? vec3(.16, .50, .78) : F ? vec3(.72, .17, .13) : P ? vec3(.40, .60, .22) : vec3(.52, .30, .50), lite = W ? vec3(.60, .92, 1.) : F ? vec3(1., .62, .24) : P ? vec3(.78, .92, .42) : vec3(.72, .48, .62), bel = W ? vec3(.80, .95, 1.) : F ? vec3(1., .84, .58) : P ? vec3(.94, .96, .74) : vec3(.86, .68, .72);
  vec2 q = vec2(an, t * 1.1 + vK.x * .13); float g = clamp(t + (nz(q * vec2(2., 2.4)) - .5) * .22, 0., 1.); vec3 c = mix(mix(deep, mid, smoothstep(.02, .48, g)), lite, smoothstep(.55, 1., g)); float belly = smoothstep(1.95, 2.25, ab);
  if (W || el > 2.5) { float v = t * 25., row = floor(v), u = an * 12. + .5 * mod(row, 2.); vec2 f = vec2(fract(u) - .5, fract(v)); float e = f.y + 1.5 * f.x * f.x, k = smoothstep(.98, 1.08, e) + smoothstep(.10, .0, f.y) * smoothstep(.25, .45, abs(f.x)); nH = (1. - e) * .0 + e * .5 * (1. - belly); c *= mix(1., .62, k * (1. - belly)); c = mix(c, lite, smoothstep(.55, .95, e) * (1. - k) * .40 * (1. - belly) * smoothstep(.1, .5, t)); }
  if (F) { float r = ridge(q * vec2(2., 3.)), cr = smoothstep(.52, .80, r) * (1. - belly * .7); c = mix(c, vec3(.16, .05, .09), smoothstep(.30, .52, r) * .65 * (1. - belly)); float b = .55 + .45 * sin(uTime * 3. - t * 11. + vK.x); nEmi += mix(vec3(1.5, .28, .04), vec3(2., 1.05, .28), smoothstep(.75, .95, r)) * cr * (.45 + b); nH = -r * .7; }
  if (P) { float w = cell(q * vec2(1., 1.5)), d = 1. - smoothstep(.20, .30, w), rg = smoothstep(.42, .32, w) * (1. - d); c = mix(c, deep, rg * .75); c = mix(c, vec3(.98, .92, .42), d * (1. - belly)); nH = (1. - smoothstep(.0, .45, w)) * 1.3; float m = smoothstep(.60, .86, ridge(q * vec2(3., 4.) + .3)); c = mix(c, vec3(.94, .98, .84), m * .75 * (1. - d)); nEmi += vec3(.35, .7, .12) * (d * .30 + m * .22) * (.6 + .4 * sin(uTime * 2. - t * 9.)); }
  float pl = fract(t * 19.), pk = smoothstep(.80, .95, pl) + smoothstep(.12, .0, pl); c = mix(c, bel * mix(.55, 1., smoothstep(.0, .6, t)) * (1. - pk * .42), belly); nH = mix(nH, -pk * .4, belly);
  c = mix(c, mix(mid, lite, clamp(vN.z * 1.2, 0., 1.)) * mix(.75, 1.1, t), fin); if (F) nEmi += vec3(1.3, .42, .08) * fin * smoothstep(.3, 1., vN.z) * .6;
  float heat = vE.x; if (heat > 0.) { float k = smoothstep(.70, 1., t + (nz(q * vec2(3., 5.)) - .5) * .30); c = mix(c, vec3(.10, .05, .08), smoothstep(.0, .5, k) * .9); nEmi += mix(vec3(1.5, .30, .05), vec3(2.2, 1.3, .5), smoothstep(.6, 1., k)) * smoothstep(.35, .9, k) * heat * (.8 + .3 * sin(uTime * 9. + t * 30.)); }
  diffuseColor.rgb = c * c; }`;
const EMIT = /* glsl */ `
{ vec3 vd = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, vd), 0., 1.), 2.4); totalEmissiveRadiance += nEmi + uRim * fr * clamp(normal.y * .6 + .55, 0., 1.) * 1.3; totalEmissiveRadiance += vec3(1., .93, .82) * vE.y * (.22 + fr * 1.6);
  if (el < .5) { float h = dot(normal, normalize(vec3(-.30, .80, .52))); totalEmissiveRadiance += vec3(.75, .92, 1.) * smoothstep(.90, .97, h + (nz(vec2(an * 4., t * 9.)) - .5) * .10) * .55 + vec3(.04, .22, .42) * (fr * 1.2 + .22 * smoothstep(.45, .7, nz(vec2(an * 2. + uTime * .03, t * 2.5 - uTime * .07)))); } }`;

interface State { b: THREE.Vector3; c: THREE.Vector3; vb: THREE.Vector3; vc: THREE.Vector3; seen: number }
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), F = new THREE.Vector3();
export class Necks {
  readonly group = new THREE.Group(); private at: THREE.InstancedBufferAttribute[]; private geo = new THREE.InstancedBufferGeometry(); private n = 0; private tick = 0; private st = new Map<number, State>();
  constructor() {
    const v: number[] = [], ix: number[] = []; for (let i = 0; i <= SEG; i++) for (let j = 0; j <= R; j++) v.push((j / R) * Math.PI * 2 - Math.PI, i / SEG, 0, 0); const cap = v.length / 4; for (let j = 0; j <= R; j++) v.push((j / R) * Math.PI * 2 - Math.PI, 1, -0.99, 0);
    for (let i = 0; i < SEG + 1; i++) for (let j = 0; j < R; j++) { const a = i < SEG ? i * (R + 1) + j : SEG * (R + 1) + j, b = i < SEG ? a + R + 1 : cap + j; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    // 背脊鳞刺：左右两片合成的薄楔，中段最高、向颈端渐低
    for (let i = 0; i < SPIKE; i++) { const t = 0.05 + (i / SPIKE) * 0.88, w = 0.030, h = 0.55 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.25)); for (const s of [1, -1]) { const k = v.length / 4; v.push(0.24 * s, t - w, -0.06, s, 0.24 * s, t + w, -0.06, s, 0, t - w * 0.4, h, s); if (s > 0) ix.push(k, k + 1, k + 2); else ix.push(k, k + 2, k + 1); } }
    const g = this.geo, cnt = v.length / 4; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cnt * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(cnt * 3).fill(0.577), 3)); g.setAttribute('aN', new THREE.BufferAttribute(new Float32Array(v), 4)); g.setIndex(ix); g.instanceCount = 0;
    this.at = ['iA', 'iB', 'iC', 'iD', 'iE'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
    const un = { uTime: U.uTime, uNoise: U.uNoise, uRim: U.uRim, uSun: SUN }, vs = (s: string): string => s.replace('#include <common>', '#include <common>\n' + VERT);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.6 }); mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, un); s.vertexShader = vs(s.vertexShader).replace('#include <beginnormal_vertex>', 'vec3 nP, objectNormal; neck(nP, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = nP;'); s.fragmentShader = toonify(s.fragmentShader).replace('#include <common>', '#include <common>\n' + FRAG_HEAD).replace('#include <map_fragment>', PAINT).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = nBump(-vViewPosition, normal, nH, .045);').replace('#include <emissivemap_fragment>', EMIT); }; mat.customProgramCacheKey = () => 'necks';
    const dep = new THREE.MeshDepthMaterial(); dep.onBeforeCompile = (s) => { Object.assign(s.uniforms, un); s.vertexShader = vs(s.vertexShader).replace('#include <begin_vertex>', 'vec3 transformed, nN; neck(transformed, nN);'); }; dep.customProgramCacheKey = () => 'neckDepth';
    const m = new THREE.Mesh(g, mat); m.customDepthMaterial = dep; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const ln = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uTime: U.uTime, uLine: LINE }, vertexShader: `${VERT} ${GLSL_LINE} void main(){ vec3 p, n; neck(p, n); gl_Position = lineClip((modelViewMatrix * vec4(p, 1.)).xyz, normalize((modelViewMatrix * vec4(n, 0.)).xyz), 1., .10); }`, fragmentShader: 'void main(){ gl_FragColor = vec4(.010, .014, .034, 1.); }' })); ln.frustumCulled = false; ln.renderOrder = 1; this.group.add(m, ln); this.group.visible = false;
  }
  begin(dt: number): void { this.n = 0; this.tick++; for (let i = lunges.length; i--;) if ((lunges[i]!.t += dt) > OUT + HOLD + BACK) lunges.splice(i, 1); }
  /** root 颈根(摇篮沿内)；tip 颈端；back 头的后方单位向量。sag>0 时为断颈：瘫在地上 */
  put(id: number, el: number, root: THREE.Vector3, tip: THREE.Vector3, back: THREE.Vector3, flash: number, heat: number, spasm: number, down: number, dt: number): void {
    if (this.n >= N) return; const i = this.n++; F.copy(tip).sub(root).setY(0); const L = F.length() || 1; F.divideScalar(L);
    B.copy(root).addScaledVector(UP, 2.5 - down * 0.9).addScaledVector(F, 0.35 + L * 0.10); C.copy(tip).addScaledVector(back, 0.9 + L * 0.14).addScaledVector(UP, (1 - down) * 1.0 + down * 0.25); A.copy(root);
    let s = this.st.get(id); if (!s) this.st.set(id, (s = { b: B.clone(), c: C.clone(), vb: new THREE.Vector3(), vc: new THREE.Vector3(), seen: 0 })); const h = Math.min(dt, 0.033); s.seen = this.tick; for (const [p, v, g, k, d] of [[s.b, s.vb, B, 46, 6], [s.c, s.vc, C, 90, 9]] as const) { v.addScaledVector(F.copy(g).sub(p), k * h).multiplyScalar(Math.exp(-d * h)); p.addScaledVector(v, h); if (p.distanceToSquared(g) > 60) p.copy(g); }
    const w = [s.b, s.c]; const put = (a: number, p: THREE.Vector3, x: number): void => { this.at[a]!.setXYZW(i, p.x, p.y, p.z, x); }; put(0, A, 0.56); put(1, w[0]!, 0.34); put(2, w[1]!, el); put(3, tip, (id * 1.618) % 6.28); this.at[4]!.setXYZW(i, heat, flash, 0.26 + spasm * 0.5 - down * 0.10, 0);
  }
  end(): void { this.geo.instanceCount = this.n; this.group.visible = this.n > 0; if (!this.n) { this.st.clear(); return; } for (const a of this.at) a.needsUpdate = true; for (const [k, s] of this.st) if (s.seen !== this.tick) this.st.delete(k); }
}
