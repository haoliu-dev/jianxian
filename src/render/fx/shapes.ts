import * as THREE from 'three';

/** 特效用的实体小件：受光感直接烘进顶点色，由 InstancePool 实例化，每种一次 draw call。 */
export type FxShape = 'paper' | 'spike' | 'seal' | 'coin' | 'arm' | 'bamboo' | 'neck' | 'cup' | 'nail' | 'palm' | 'zap' | 'zaplet' | 'rail';
type V = [number, number, number];
class B {
  p: number[] = []; c: number[] = [];
  private col = new THREE.Color();
  tri(a: V, b: V, c: V, color: number, k = 1): void { this.col.set(color).multiplyScalar(k); for (const v of [a, b, c]) { this.p.push(...v); this.c.push(this.col.r, this.col.g, this.col.b); } }
  quad(a: V, b: V, c: V, d: V, color: number, k = 1): void { this.tri(a, b, c, color, k); this.tri(a, c, d, color, k); }
  /** 上下可不同半宽的方台，侧面与顶面按朝向给明暗 */
  frustum(y0: number, y1: number, w0: number, w1: number, color: number, k = 1): void {
    const q = (y: number, w: number): [V, V, V, V] => [[-w, y, -w], [w, y, -w], [w, y, w], [-w, y, w]]; const a = q(y0, w0), b = q(y1, w1);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(a[i]!, a[j]!, b[j]!, b[i]!, color, k * [0.45, 0.75, 0.95, 0.6][i]!); } this.quad(b[0], b[1], b[2], b[3], color, k * 1.25); this.quad(a[0], a[1], a[2], a[3], color, k * 0.3);
  }
  done(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}
/** 黄纸朱砂符，长轴 +Z，正面朝上；背面同画，翻飞时两面都看得见。 */
function paper(): B {
  const b = new B(), r = 0xb02214; for (const s of [1, -1]) {
    const y = 0.004 * s, z = 0.009 * s; b.quad([-0.13, y, -0.32], [0.13, y, -0.32], [0.13, y, 0.32], [-0.13, y, 0.32], 0xe9c977); const ln = (x0: number, z0: number, x1: number, z1: number, w: number) => { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * w, nz = (dx / L) * w; b.quad([x0 - nx, z, z0 - nz], [x0 + nx, z, z0 + nz], [x1 + nx, z, z1 + nz], [x1 - nx, z, z1 - nz], r); };
    ln(-0.1, 0.27, 0.1, 0.27, 0.012); ln(-0.1, -0.27, 0.1, -0.27, 0.012); ln(0, 0.24, 0, -0.22, 0.014); ln(-0.07, 0.17, 0.07, 0.17, 0.013); ln(-0.08, 0.08, 0.08, 0.03, 0.013); ln(0.08, 0.03, -0.07, -0.05, 0.013); ln(-0.07, -0.05, 0.07, -0.13, 0.013);
  } return b;
}
/** 六棱冰锥，尖端 +Z */
function spike(): B { const b = new B(), n = 6; const ring = (z: number, r: number): V[] => Array.from({ length: n }, (_, i) => [Math.sin((i / n) * 6.283) * r, Math.cos((i / n) * 6.283) * r, z]); const A = ring(-0.45, 0.03), M = ring(-0.1, 0.12); for (let i = 0; i < n; i++) { const j = (i + 1) % n, k = 0.55 + 0.5 * Math.max(0, Math.cos(((i + 0.5) / n) * 6.283)) + (i % 2) * 0.15; b.quad(A[i]!, A[j]!, M[j]!, M[i]!, 0x5a9fd8, k); b.tri(M[i]!, M[j]!, [0, 0, 0.62], 0xd8f2ff, k); } return b; }
/** 山岳大印：青铜方台、鎏金棱线、龟钮；底面 y=0，边长 2 */
function seal(): B { const b = new B(); b.frustum(0, 0.16, 1, 1, 0xc99a48); b.frustum(0.16, 0.95, 0.95, 0.9, 0x3e4642); b.frustum(0.5, 0.6, 0.955, 0.945, 0xb8893c); b.frustum(0.95, 1.08, 0.97, 0.93, 0xc99a48); b.frustum(1.08, 1.34, 0.62, 0.5, 0x4a524c); b.frustum(1.34, 1.75, 0.34, 0.16, 0xc99a48); return b; }
function coin(): B { const b = new B(), n = 10; for (const s of [1, -1]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, c = ((i + 1) / n) * 6.283, q = (t: number, r: number): V => [Math.sin(t) * r, 0.01 * s, Math.cos(t) * r]; b.quad(q(a, 0.06), q(c, 0.06), q(c, 0.18), q(a, 0.18), i % 2 ? 0xf0e0b0 : 0xd8c080); } return b; }
/** 法相手臂：拳朝 +Z，根在原点 */
function arm(): B { const b = new B(); const seg = (z0: number, z1: number, r0: number, r1: number, c: number) => { const n = 6; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, d = ((i + 1) / n) * 6.283, k = 0.5 + 0.6 * Math.max(0, Math.cos((a + d) / 2)); b.quad([Math.sin(a) * r0, Math.cos(a) * r0, z0], [Math.sin(d) * r0, Math.cos(d) * r0, z0], [Math.sin(d) * r1, Math.cos(d) * r1, z1], [Math.sin(a) * r1, Math.cos(a) * r1, z1], c, k); } }; seg(0, 0.42, 0.07, 0.1, 0xffc860); seg(0.42, 0.5, 0.12, 0.12, 0xffe8b0); seg(0.5, 0.78, 0.09, 0.075, 0xffc860); seg(0.78, 0.86, 0.075, 0.14, 0xffd888); seg(0.86, 1.04, 0.14, 0.12, 0xffe0a0); seg(1.04, 1.06, 0.12, 0.01, 0xffe0a0); return b; }
/** 摊开的金掌：掌心朝下，指头朝 +Z，掌宽约一米 */
function palm(): B {
  const b = new B(); const ball = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, c: number, yaw = 0): void => {
    const n = 16, m = 10, at = (i: number, j: number): [V, number] => { const a = (i / n) * 6.283, t = (j / m) * Math.PI, nx = Math.sin(t) * Math.sin(a), ny = Math.cos(t), nz = Math.sin(t) * Math.cos(a), x = nx * rx, z = nz * rz; return [[cx + x * Math.cos(yaw) + z * Math.sin(yaw), cy + ny * ry, cz - x * Math.sin(yaw) + z * Math.cos(yaw)], ny]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const [p, q, r, s] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], k = 0.3 + 0.75 * Math.max(0, (p[1] + r[1]) / 2 + 0.2); b.quad(p[0], q[0], r[0], s[0], c, k); }
  };
  ball(0, 0, 0, 0.47, 0.15, 0.46, 0xd08a20); ball(0, 0.03, -0.3, 0.38, 0.14, 0.4, 0xd08a20); ball(0, 0.02, -0.7, 0.3, 0.13, 0.08, 0xb87418);
  [[-0.33, 0.44, -0.16], [-0.11, 0.56, -0.05], [0.11, 0.53, 0.05], [0.33, 0.4, 0.16]].forEach(([x, L, w]) => { const sx = Math.sin(w!), c = Math.cos(w!), u = 0.28 + L! * 0.5, v = 0.28 + L! * 1.15; ball(x! + sx * u, 0, c * u, 0.115, 0.1, L! * 0.62, 0xd89428, w!); ball(x! + sx * v, -0.01, c * v, 0.095, 0.085, L! * 0.5, 0xe2a034, w!); ball(x! * 1.02 + sx * 0.3, 0.09, 0.34, 0.07, 0.05, 0.07, 0xf0b850); });
  ball(0.46, 0, 0.06, 0.13, 0.11, 0.3, 0xd89428, 0.7); ball(0.66, -0.01, 0.28, 0.1, 0.09, 0.22, 0xe2a034, 0.6); return b;
}
/** 一道细直光索：长 1，沿 +Z */
function rail(): B { const b = new B(), w = 0.013; for (const ax of [0, 1]) { const o = (d: number, z: number): V => (ax ? [0, d, z] : [d, 0, z]); b.quad(o(-w, 0), o(w, 0), o(w, 1), o(-w, 1), 0xffffff); } return b; }
/** 一道带折角的闪电：长 1，从原点劈到 +Z，白芯紫边。n 折几下，jag 折多开，w 半宽；整件等比缩放，长的用细的、短的用粗的 */
function zap(n: number, jag: number, w: number, forks: number): B {
  const b = new B(); let s = 7; const r = (): number => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const line = (from: V, to: V, k: number, wide: number): V[] => { const P: V[] = [from]; for (let i = 1; i <= k; i++) { const u = i / k, j = i === k ? 0 : jag * (i % 2 ? 1 : -1) * (0.55 + 0.45 * Math.abs(r())); P.push([from[0] + (to[0] - from[0]) * u + j, from[1] + (to[1] - from[1]) * u + j * r(), from[2] + (to[2] - from[2]) * u + (i === k ? 0 : r() * 0.3 / k)]); }
    for (let i = 0; i < k; i++) { const p = P[i]!, q = P[i + 1]!, a = wide * (1 - 0.35 * i / k), c = wide * (1 - 0.35 * (i + 1) / k); for (const ax of [0, 1]) { const o = (v: V, d: number): V => (ax ? [v[0], v[1] + d, v[2]] : [v[0] + d, v[1], v[2]]); for (const [u, v, col] of [[-1, -0.42, 0x6a2cff], [-0.42, 0.42, 0xffffff], [0.42, 1, 0x6a2cff]] as const) b.quad(o(p, a * u), o(q, c * u), o(q, c * v), o(p, a * v), col); } } return P; };
  const P = line([0, 0, 0], [0, 0, 1], n, w); for (let i = 0; i < forks; i++) { const p = P[2 + i * 3] ?? P[1]!, d = i % 2 ? -1 : 1; line(p, [p[0] + d * 0.14, p[1] + r() * 0.08, p[2] + 0.17], 3, w * 0.6); } return b;
}
/** 圆筒：z0→z1，半径 r0→r1，光从上来 */
function tube(b: B, n: number, z0: number, z1: number, r0: number, r1: number, c: number): void { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, d = ((i + 1) / n) * 6.283, k = 0.5 + 0.6 * Math.max(0, Math.cos((a + d) / 2)); b.quad([Math.sin(a) * r0, Math.cos(a) * r0, z0], [Math.sin(d) * r0, Math.cos(d) * r0, z0], [Math.sin(d) * r1, Math.cos(d) * r1, z1], [Math.sin(a) * r1, Math.cos(a) * r1, z1], c, k); } }
/** 一竿竹：长 1，根在原点，梢朝 +Z，带节与梢头几片叶 */
function bamboo(): B { const b = new B(), n = 9; for (let i = 0; i < n; i++) { const z = i / n, r = 0.024 * (1 - z * 0.62); tube(b, 6, z, z + 1 / n - 0.008, r, r * 0.95, i % 2 ? 0x6f9c3c : 0x86b04a); tube(b, 6, z + 1 / n - 0.008, z + 1 / n, r * 1.28, r * 1.28, 0xd8dc98); } for (let i = 0; i < 16; i++) { const z = 0.42 + (i / 16) * 0.58, u = i * 2.4, L = 0.1 + (i % 3) * 0.03, x = Math.sin(u), y = Math.cos(u); b.tri([x * 0.01 - y * 0.012, y * 0.01 + x * 0.012, z], [x * 0.01 + y * 0.012, y * 0.01 - x * 0.012, z + 0.02], [x * L, y * L, z + 0.07], i % 2 ? 0x5a8a30 : 0x9cc458, 0.95); } return b; }
/** 蛇颈一节：白底靠实例色上色，腹面有横鳞 */
function neck(): B { const b = new B(); for (let i = 0; i < 4; i++) { const z = i / 4; tube(b, 8, z, z + 0.2, 0.3, 0.33, 0xffffff); tube(b, 8, z + 0.2, z + 0.25, 0.33, 0.3, 0xb8b0b0); } return b; }
/** 白玉酒盏：高足敞口，里头一汪琥珀酒 */
function cup(): B { const b = new B(), n = 12, P: [number, number][] = [[0, 0.2], [0.04, 0.17], [0.09, 0.055], [0.2, 0.05], [0.26, 0.14], [0.4, 0.29], [0.52, 0.34]], q = (r: number, y: number, i: number): V => [Math.sin((i / n) * 6.283) * r, y, Math.cos((i / n) * 6.283) * r]; for (let i = 0; i < n; i++) { const k = 0.62 + 0.42 * Math.max(0, Math.sin(((i + 0.5) / n) * 6.283 + 0.8)); for (let j = 1; j < P.length; j++) { const [y0, r0] = P[j - 1]!, [y1, r1] = P[j]!; b.quad(q(r0, y0, i), q(r0, y0, i + 1), q(r1, y1, i + 1), q(r1, y1, i), j === P.length - 1 ? 0xe0b050 : 0xeef4e8, k); } const u = P[6]!; b.quad(q(u[1] * 0.93, u[0], i), q(u[1] * 0.93, u[0], i + 1), q(0.2, 0.38, i + 1), q(0.2, 0.38, i), 0xf4f8ee, 0.8 + 0.3 * Math.sin((i / n) * 6.283 + 3)); b.tri([0, 0.38, 0], q(0.2, 0.38, i), q(0.2, 0.38, i + 1), i % 2 ? 0xe07818 : 0xc85a10, 1); } return b; }
/** 镇魂钉：四棱青铜长钉，尖朝 +Z、长 1，方帽在后 */
function nail(): B { const b = new B(), q = (z: number, w: number): V[] => [[-w, -w, z], [w, -w, z], [w, w, z], [-w, w, z]]; const box = (z0: number, z1: number, w0: number, w1: number, c: number): void => { const p = q(z0, w0), o = q(z1, w1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad(p[i]!, p[j]!, o[j]!, o[i]!, c, [0.5, 0.8, 1.2, 0.95][i]!); } b.quad(p[3]!, p[2]!, p[1]!, p[0]!, c, 1.1); b.quad(o[0]!, o[1]!, o[2]!, o[3]!, c, 0.6); }; box(-1, -0.97, 0.04, 0.054, 0x4a3a20); box(-0.97, -0.94, 0.054, 0.034, 0x5a4826); box(-0.94, -0.25, 0.03, 0.026, 0x3a3630); box(-0.7, -0.6, 0.034, 0.033, 0x7a1a10); box(-0.25, 0, 0.026, 0.003, 0x6c685e); return b; }
export const SHAPES: Record<FxShape, () => THREE.BufferGeometry> = { paper: () => paper().done(), spike: () => spike().done(), seal: () => seal().done(), coin: () => coin().done(), arm: () => arm().done(), bamboo: () => bamboo().done(), neck: () => neck().done(), cup: () => cup().done(), nail: () => nail().done(), palm: () => palm().done(), zap: () => zap(10, 0.035, 0.0052, 2).done(), rail: () => rail().done(), zaplet: () => zap(5, 0.07, 0.022, 0).done() };
