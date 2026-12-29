export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 归一到 (-π, π] */
export const wrap = (a: number) => { a = a % TAU; if (a > Math.PI) a -= TAU; else if (a <= -Math.PI) a += TAU; return a; };
export const angDiff = (from: number, to: number) => wrap(to - from);
export const angLerp = (a: number, b: number, t: number) => a + angDiff(a, b) * t;
export const turnTo = (a: number, b: number, max: number) => { const d = angDiff(a, b); return wrap(a + clamp(d, -max, max)); };
/** 朝向约定：dir=0 朝 +Z，dir=π/2 朝 +X（与 three 的 rotation.y 一致）。 */
export const dirOf = (dx: number, dz: number) => Math.atan2(dx, dz);
export const dx = (dir: number) => Math.sin(dir);
export const dz = (dir: number) => Math.cos(dir);
export const hyp = (x: number, z: number) => Math.sqrt(x * x + z * z);
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));

/** 2D 值噪声，[0,1]，种子化。 */
export function noise2(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (a: number, b: number) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(seed | 0, 974711); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
export function fbm2(x: number, y: number, seed = 0, oct = 4): number {
  let a = 0.5, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y, seed + i * 17); n += a; a *= 0.5; x = x * 2.03 + 11.3; y = y * 2.03 + 7.1; }
  return s / n;
}
