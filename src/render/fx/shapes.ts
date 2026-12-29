import * as THREE from 'three';

/** 特效用的实体小件：受光感直接烘进顶点色，由 InstancePool 实例化，每种一次 draw call。 */
export type FxShape = 'paper' | 'spike' | 'seal' | 'coin' | 'arm';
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
export const SHAPES: Record<FxShape, () => THREE.BufferGeometry> = { paper: () => paper().done(), spike: () => spike().done(), seal: () => seal().done(), coin: () => coin().done(), arm: () => arm().done() };
