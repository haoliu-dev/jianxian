import * as THREE from 'three';
import { noise2, fbm2 } from '../core/math';

/** 全部自定义着色器共享的 uniform。材质用 Object.assign(shader.uniforms, U) 或直接引用同名项。 */
export const U = {
  uTime: { value: 0 },
  uWind: { value: 0.5 },
  uHero: { value: new THREE.Vector3() },
  uCam: { value: new THREE.Vector3() },
  uHeightTex: { value: null as THREE.Texture | null },
  /** xy = 世界偏移, zw = 1/尺寸 */
  uHeightXf: { value: new THREE.Vector4(0, 0, 1, 1) },
  uWet: { value: 0 },
  uRain: { value: 0 },
  uNoise: { value: null as THREE.Texture | null },
  uRim: { value: new THREE.Color(0x6f93b8) },
  /** 主角屏幕胶囊：脚底 xy、头顶 xy（像素） */
  uHS: { value: new THREE.Vector4(-1e4, 0, -1e4, 100) },
  uFlashLight: { value: 0 },
  /** 场景件增益；叶色 rgb + 靠拢程度 */
  uPropK: { value: 1 }, uLeaf: { value: new THREE.Vector4(1, 1, 1, 0) },
};
/** 顶点着色器里按世界 xz 取地形高度，使贴地特效自动贴合起伏。 */
export const GLSL_HEIGHT = /* glsl */ `
uniform sampler2D uHeightTex; uniform vec4 uHeightXf;
float groundY(vec2 p){ return texture2D(uHeightTex, (p + uHeightXf.xy) * uHeightXf.zw).r; }`;
/** 特效在主角身形处让开，保证主角任何时刻可辨。片元里乘到 rgb 与 a 上。 */
export const GLSL_CLEAR = /* glsl */ `
uniform vec4 uHS;
float heroClear(){ vec2 d = uHS.zw - uHS.xy, q = gl_FragCoord.xy - uHS.xy; float L = max(dot(d, d), 1.); float t = clamp(dot(q, d) / L, .08, .92); return mix(.12, 1., smoothstep(.2, .62, length(q - d * t) / sqrt(L))); }`;
export const GLSL_NOISE = /* glsl */ `
uniform sampler2D uNoise;
float nz(vec2 p){ return texture2D(uNoise, p).r; }
float ridge(vec2 p){ return texture2D(uNoise, p).g; }
float cell(vec2 p){ return texture2D(uNoise, p).b; }`;

/** 256² 可平铺噪声：R fbm, G 脊线(飞白/裂纹), B 细胞, A 白噪。 */
export function makeNoiseTexture(): THREE.DataTexture {
  const N = 256, d = new Uint8Array(N * N * 4);
  // 在 4D 环面近似：用两次错位混合保证平铺
  const tile = (f: (x: number, y: number) => number, x: number, y: number) => { const u = x / N, v = y / N; return f(x, y) * (1 - u) * (1 - v) + f(x - N, y) * u * (1 - v) + f(x, y - N) * (1 - u) * v + f(x - N, y - N) * u * v; };
  const pts: [number, number][] = []; for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) pts.push([(i + noise2(i * 7.3, j * 3.1, 5)) / 12, (j + noise2(i * 2.7, j * 9.1, 9)) / 12]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = (y * N + x) * 4; const a = tile((p, q) => fbm2(p * 0.03, q * 0.03, 3, 5), x, y), b = tile((p, q) => 1 - Math.abs(fbm2(p * 0.022, q * 0.022, 11, 5) * 2 - 1), x, y);
    let m = 9; const u = x / N, v = y / N, ci = Math.floor(u * 12), cj = Math.floor(v * 12); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gi = (ci + i + 12) % 12, gj = (cj + j + 12) % 12; const p = pts[gj * 12 + gi]!; let ax = Math.abs(p[0] - u), ay = Math.abs(p[1] - v); if (ax > 0.5) ax = 1 - ax; if (ay > 0.5) ay = 1 - ay; m = Math.min(m, Math.hypot(ax, ay) * 12); }
    const st = (n: number) => Math.max(0, Math.min(255, ((n - 0.5) * 2.1 + 0.5) * 255)); d[k] = st(a); d[k + 1] = Math.max(0, Math.min(255, Math.pow(b, 3) * 255)); d[k + 2] = Math.min(255, m * 255); d[k + 3] = noise2(x * 13.7, y * 17.3, 21) * 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/** phone：手机档，不给桌面选 */
export type Quality = 'phone' | 'low' | 'medium' | 'high';
export interface QualityConfig { shadow: number; lights: number; pixelRatio: number; msaa: number; ao: boolean; grass: number; particles: number; bloom: boolean; /** 内部渲染像素上限，4K 屏靠它保帧率（UI 是 DOM，不受影响） */ maxPixels: number }
export const QUALITY: Record<Quality, QualityConfig> = {
  /* 手机屏小而密：按 CSS 点数算的倍率给到 2，由像素上限兜住(约 1400×650)；省在影子、灯、草与粒子上 */ phone: { shadow: 768, lights: 3, pixelRatio: 2, msaa: 0, ao: false, grass: 0.35, particles: 0.45, bloom: true, maxPixels: 9e5 },
  low: { shadow: 1024, lights: 4, pixelRatio: 0.75, msaa: 0, ao: false, grass: 0.4, particles: 0.5, bloom: true, maxPixels: 1.1e6 },
  medium: { shadow: 1536, lights: 6, pixelRatio: 1, msaa: 0, ao: true, grass: 0.75, particles: 0.8, bloom: true, maxPixels: 1.7e6 },
  high: { shadow: 2048, lights: 8, pixelRatio: 1.25, msaa: 4, ao: true, grass: 1, particles: 1, bloom: true, maxPixels: 2.4e6 },
};
