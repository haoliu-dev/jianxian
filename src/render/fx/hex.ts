import * as THREE from 'three';
import type { Actor } from '../../sim/actor';

/** 头顶符印：四种咒各一枚小黄符，横排、永远正对镜头、压在草木之上。同屏最多给八个敌人画。 */
export const HEX_COLOR = [0xff4a26, 0x8a5cff, 0x35c8f0, 0x5a5348] as const;
const CAP = 40, FOES = 8, W = 0.42, GAP = 0.47;
type C = CanvasRenderingContext2D;
/** 赤火、紫电、冰花、折断的箭。笔画粗，缩到十来个像素仍分得出 */
const GLYPH: ((c: C) => void)[] = [
  (c) => { c.beginPath(); c.moveTo(4, -38); c.bezierCurveTo(8, -14, 32, -8, 26, 16); c.bezierCurveTo(22, 36, -22, 36, -26, 16); c.bezierCurveTo(-29, 0, -14, -4, -12, -18); c.bezierCurveTo(-4, -14, 0, -22, 4, -38); c.fill(); },
  (c) => { c.beginPath(); for (const [x, y] of [[10, -40], [-24, 6], [-3, 6], [-12, 38], [25, -9], [4, -9]] as const) c.lineTo(x, y); c.closePath(); c.fill(); },
  (c) => { c.lineWidth = 9; for (let i = 0; i < 3; i++) { c.save(); c.rotate((i * Math.PI) / 3); c.beginPath(); c.moveTo(0, -34); c.lineTo(0, 34); c.stroke(); c.restore(); } },
  (c) => { c.lineWidth = 11; c.beginPath(); c.moveTo(0, -36); c.lineTo(0, 26); c.moveTo(-22, 4); c.lineTo(0, 30); c.lineTo(22, 4); c.stroke(); },
];
function sheet(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const c = cv.getContext('2d')!; c.lineCap = c.lineJoin = 'round';
  GLYPH.forEach((g, i) => {
    const col = '#' + HEX_COLOR[i]!.toString(16).padStart(6, '0'); c.save(); c.translate(i * 128 + 64, 96);
    c.fillStyle = '#1a1208'; c.fillRect(-56, -88, 112, 176); c.fillStyle = i === 3 ? '#e8b84a' : '#ffe9a0'; c.fillRect(-49, -81, 98, 162); // 深边托住，亮地暗地都有轮廓
    c.fillStyle = col; c.fillRect(-49, -81, 98, 26); c.fillRect(-49, 55, 98, 26); c.fillStyle = c.strokeStyle = i === 3 ? '#2a2620' : col; c.scale(1.12, 1.12); g(c); c.restore();
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
interface Seen { mask: number; at: number[]; last: number; x: number; y: number; z: number }
export class HexSeals {
  readonly mesh: THREE.Mesh; private n = 0; private geo = new THREE.InstancedBufferGeometry(); private P: THREE.InstancedBufferAttribute; private Q: THREE.InstancedBufferAttribute; private foes: { a: Actor; s: Seen }[] = []; private seen = new Map<number, Seen>();
  constructor() {
    const g = this.geo, at = (): THREE.InstancedBufferAttribute => { const q = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); q.setUsage(THREE.DynamicDrawUsage); return q; };
    g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); this.P = at(); this.Q = at(); g.setAttribute('iPos', this.P); g.setAttribute('iMisc', this.Q); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { t: { value: sheet() } }, transparent: true, depthWrite: false, depthTest: false, vertexShader: `attribute vec4 iPos; attribute vec4 iMisc; varying vec2 vU; varying float vF; void main(){ vec4 m = viewMatrix * vec4(iPos.xyz, 1.); float s = abs(iMisc.y); m.xy += vec2(iPos.w + position.x * ${(W / 2).toFixed(3)} * s, position.y * ${(W * 0.75).toFixed(3)} * s); gl_Position = projectionMatrix * m; vU = vec2((iMisc.x + position.x * .5 + .5) * .25, position.y * .5 + .5); vF = iMisc.z; }`, fragmentShader: `uniform sampler2D t; varying vec2 vU; varying float vF; void main(){ vec4 c = texture2D(t, vU); if (c.a < .02) discard; gl_FragColor = vec4(mix(c.rgb, vec3(1.6, 1.5, 1.2), vF), c.a); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 26; this.mesh.visible = false;
  }
  begin(): void { this.n = 0; this.foes.length = 0; }
  /** 画一枚：off 为横向偏移(米)，size 放大，flash 0..1 泛白 */
  put(kind: number, x: number, y: number, z: number, off: number, size = 1, flash = 0): void { if (this.n >= CAP) return; /* 牌子大小与泛白都有上限，不许挡住数字和怪 */ size = Math.min(1.25, size); flash = Math.min(0.4, flash); this.P.setXYZW(this.n, x, y, z, off); this.Q.setXYZW(this.n, kind, size, flash, 0); this.n++; }
  /** 本帧有咒的敌人报个到；新亮的那枚记下时刻，好弹一下 */
  mark(a: Actor, mask: number, x: number, y: number, z: number, now: number): void {
    let s = this.seen.get(a.id); if (!s || now - s.last > 0.5) this.seen.set(a.id, (s = { mask: 0, at: [-9, -9, -9, -9], last: now, x, y, z })); for (let i = 0; i < 4; i++) if (mask & (1 << i) && !(s.mask & (1 << i))) s.at[i] = now;
    s.mask = mask; s.last = now; s.x = x; s.y = y; s.z = z; if (mask) this.foes.push({ a, s });
  }
  /** 引爆那一刻头顶亮着哪几枚、在哪；取走后不再画 */
  take(id: number, now: number): Seen | null { const s = this.seen.get(id); this.seen.delete(id); return s && s.mask && now - s.last < 0.4 ? s : null; }
  /** 头目、精英先画，其余近的先画 */
  draw(px: number, pz: number, now: number): void {
    const F = this.foes; if (F.length > FOES) { const w = (a: Actor): number => (a.boss || a.tier === 'boss' ? -2000 : a.elite ? -1000 : 0) + Math.hypot(a.x - px, a.z - pz); F.sort((p, q) => w(p.a) - w(q.a)); F.length = FOES; }
    for (const { s } of F) { const on = [0, 1, 2, 3].filter((i) => s.mask & (1 << i)); on.forEach((k, j) => { const t = now - s.at[k]!, pop = 1 + 0.25 * Math.exp(-t * 11) * Math.cos(t * 19); this.put(k, s.x, s.y, s.z, (j - (on.length - 1) / 2) * GAP, pop, Math.max(0, 0.4 - t * 4)); }); }
    if (this.seen.size > 60) for (const [id, s] of this.seen) if (now - s.last > 2) this.seen.delete(id);
  }
  clear(): void { this.seen.clear(); this.foes.length = 0; }
  end(): void { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) this.P.needsUpdate = this.Q.needsUpdate = true; }
}
export const HEX_GAP = GAP;
