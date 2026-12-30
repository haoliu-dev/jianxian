import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import { mainGuide, NEAR, TONE } from '../ui/guides';
import type { Fx } from './fx/system';
import { U } from './globals';
import { RouteField } from './route';

const N = 7, FAR = 20, AHEAD = 15, RUN = 34, HOLD = 4.5;
/**
 * 世界里的指路：目标处一道淡光柱；离得远、或六秒没走近，便有一串灵蝶从脚边沿可走的路飞向目标。
 * 战斗中整套隐去，不与预警争眼。只读 sim。
 */
export class GuideView {
  readonly group = new THREE.Group(); private fly: THREE.InstancedMesh; private beam: THREE.Mesh; private bm: THREE.ShaderMaterial; private fm: THREE.ShaderMaterial; private route = new RouteField(); private key = ''; private tx = 0; private tz = 0; private age = 0; private best = Infinity; private idle = 0; private lost = false; private k = 0; private bk = 0; private calm = 0; private path: { x: number; z: number }[] = []; private pathT = 0; private t = 0; private at = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, u: 2, dir: 0 })); private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private trail = 0;
  /** 此刻是否在引路（测试用） */
  get active(): boolean { return this.k > 0.5; }
  constructor() {
    const v: number[] = [], w: number[] = [], uv: number[] = []; for (const sgn of [-1, 1]) for (const [a, b] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]] as const) { v.push(sgn * a, 0, b); w.push(sgn); uv.push(a, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const col = (): Record<string, THREE.IUniform> => ({ uTime: U.uTime, uCol: { value: new THREE.Color() }, uK: { value: 0 } });
    this.fm = new THREE.ShaderMaterial({ uniforms: col(), transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `uniform float uTime; varying vec2 v; void main(){ v = uv; float id = float(gl_InstanceID); float a = .25 + .75 * abs(sin(uTime * 9. + id * 1.7)); vec3 p = position; p.y = abs(p.x) * sin(a * 1.25); p.x *= cos(a * 1.25); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(p, 1.); }`, fragmentShader: `uniform vec3 uCol; uniform float uK; varying vec2 v; void main(){ vec2 a = (v - vec2(.46, .34)) * vec2(1., .82), b = (v - vec2(.34, -.42)) * vec2(1.15, 1.); float d = min(length(a) - .43, length(b) - .31); d = min(d, max(abs(v.x) - .05, abs(v.y) - .62)); float m = smoothstep(.03, -.03, d), rim = smoothstep(-.16, -.02, d); if (m < .02) discard; gl_FragColor = vec4(mix(mix(vec3(1.), uCol, .6) * 1.05, uCol * vec3(.95, .8, .8), rim), m * uK); }` });
    this.fly = new THREE.InstancedMesh(g, this.fm, N); this.fly.frustumCulled = false; this.fly.renderOrder = 22;
    const c = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true); c.translate(0, 0.5, 0);
    this.bm = new THREE.ShaderMaterial({ uniforms: col(), transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `varying vec2 v; varying float f; void main(){ v = uv; vec4 w = modelMatrix * vec4(position, 1.); vec3 n = normalize(vec3(normal.x, 0., normal.z)); vec3 e = cameraPosition - w.xyz; f = abs(dot(n, normalize(vec3(e.x, 0., e.z)))); gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `uniform vec3 uCol; uniform float uK, uTime; varying vec2 v; varying float f; void main(){ float up = pow(1. - v.y, 1.8) * smoothstep(0., .1, v.y); float s = .75 + .25 * sin(v.x * 37.7 + uTime * .8) * sin(v.y * 9. - uTime * 1.6); gl_FragColor = vec4(mix(uCol, vec3(1., .97, .88), f * f * .35) * 1.35, up * s * f * f * .42 * uK); }` });
    this.beam = new THREE.Mesh(c, this.bm); this.beam.frustumCulled = false; this.beam.renderOrder = 18; this.group.add(this.fly, this.beam); this.group.name = 'guide';
  }
  private pingT = -1; private ink = 0; private road: { x: number; z: number }[] = []; private pinned = false; private last: Sim | null = null;
  /** 一键引路：立刻把脚下到目标的一段路照亮。没有去处时返回 false。 */
  ping(): boolean { const s = this.last; if (!s || s.trial || !mainGuide(s)) return false; this.pingT = 0; this.pinned = true; this.road = []; return true; }
  private light(fx: Fx, P: { x: number; z: number }, col: number, dt: number): void {
    if (this.pingT < 0) return; if (!this.road.length) { this.road = this.route.path(P.x, P.z, RUN); if (this.road.length < 2) { this.road = []; if ((this.pingT += dt) > 1) this.pingT = -1; return; } this.pingT = 0; this.ink = 0; }
    this.pingT += dt; const T = this.pingT, R = this.road, front = T * 32, fade = Math.min(1, (HOLD - T) * 1.6); if (T > HOLD) { this.pingT = -1; return; } let L = 0; this.ink += dt * 30; const puff = this.ink > 1; if (puff) this.ink = 0;
    for (let i = 1; i < R.length; i++) { const a = R[i - 1]!, b = R[i]!; L += Math.hypot(b.x - a.x, b.z - a.z); if (L > front) break; if (i < 3) continue; const y = fx.groundY(b.x, b.z), w = 0.8 + 0.2 * Math.sin(L * 1.3 - T * 9), hot = Math.max(0, 1 - (front - L) / 3), end = Math.min(1, (R.length - i) / 5); for (const h of [0, 0.5]) { const X = b.x + (a.x - b.x) * h, Z = b.z + (a.z - b.z) * h; fx.sprite('glow', X, y + 0.1, Z, 0.5 + hot * 0.3, col, (0.75 * w + hot * 0.25) * fade * end, 1.2 + hot * 1.6); fx.sprite('glow', X, y + 0.12, Z, 0.17, 0xfff6d8, w * fade * end, 2.4); } if (puff && Math.random() < 0.18) fx.emit({ tex: 'ember', x: b.x, y: y + 0.1, z: b.z, spread: 0.3, up: [0.5, 1.4], size: [0.03, 0.06], life: [0.5, 1], color: col, bright: 4 }); }
  }
  update(sim: Sim, dt: number, fx: Fx): void { this.last = sim;
    const g = sim.trial ? null : mainGuide(sim), P = sim.player, fight = sim.combatT > 0 || P.dead || !!sim.cine; this.calm = fight ? 0 : this.calm + dt; this.t += dt; this.age += dt;
    if (g) {
      const key = sim.map.def.id + sim.map.seed + g.quest + g.what, moved = Math.hypot(g.x - this.tx, g.z - this.tz); // 换了目标：立刻重铺并重新计时
      if (key !== this.key || moved > 3 || (!this.route.busy && this.age > 8)) { const fresh = key !== this.key || moved > 6; if (fresh) { this.best = Infinity; this.idle = 0; this.lost = false; } this.route.start(sim.map.grid, g.x, g.z, !fresh); this.key = key; this.tx = g.x; this.tz = g.z; this.age = 0; }
      this.route.step(1.2); const d = this.route.distance(P.x, P.z), line = Math.hypot(g.x - P.x, g.z - P.z), near = line < Math.max(NEAR, g.r); if (near || fight) this.pinned = false;
      if (!fight && d < Infinity) { if (d < this.best - 2) { this.best = d; this.idle = 0; } else this.idle += dt; if (this.idle > 6) this.lost = true; if (near) { this.lost = false; this.idle = 0; this.best = d; } }
      const show = this.calm > 1 && !near && g.what !== 'stay' && d < Infinity && (d > FAR || this.lost || this.pinned); this.k += ((show ? 1 : 0) - this.k) * Math.min(1, dt * (fight ? 14 : 4));
      // 近前淡下去不挡人；目标是怪时走近便收，免得光柱追着怪晃
      const lit = this.calm > 0.6 && g.what !== 'stay' && !(g.what === 'kill' && line < 9) && !(g.r > 0 && line < g.r); this.bk += ((lit ? 0.35 + 0.65 * Math.min(1, Math.max(0, (line - 3) / 6)) : 0) - this.bk) * Math.min(1, dt * (fight ? 14 : 4));
      const c = TONE[g.tone].hex; (this.fm.uniforms.uCol!.value as THREE.Color).set(c); (this.bm.uniforms.uCol!.value as THREE.Color).set(c); this.beam.position.set(g.x, fx.groundY(g.x, g.z), g.z); this.beam.scale.set(0.5, 11, 0.5); this.flies(fx, P.x, P.z, c, dt); this.light(fx, P, c, dt);
      // 近前换成目标自己发光；搜寻圈用一圈浮起的光点勾出来，与地面预警分得开
      if (this.calm > 0.6 && !g.r && line < 14 && g.what !== 'stay') { const w = Math.sin(this.t * 4) * 0.5 + 0.5; fx.footRing(g.x, g.z, 0.8 + w * 0.25, c, 0.85); fx.sprite('glow', g.x, fx.groundY(g.x, g.z) + 0.9, g.z, 0.9 + w * 0.25, c, 0.22 + w * 0.12, 1); if (Math.random() < dt * 9) fx.emit({ tex: 'ember', x: g.x, y: fx.groundY(g.x, g.z) + 0.2, z: g.z, spread: 0.7, up: [0.8, 1.8], size: [0.03, 0.06], life: [0.6, 1.2], color: c, bright: 3 }); }
      if (this.calm > 0.6 && g.kind === 'search' && g.r > 0 && line < g.r + 16) for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) { const a = Math.random() * 6.283, x = g.x + Math.sin(a) * g.r, z = g.z + Math.cos(a) * g.r; fx.emit({ tex: 'glow', x, y: fx.groundY(x, z) + 0.1, z, up: [0.25, 0.7], size: [0.07, 0.12], life: [1, 1.8], color: c, bright: 2.2, alpha: 0.9 }); }
    } else { this.k = this.bk = 0; this.key = ''; this.route.ready = false; }
    this.bm.uniforms.uK!.value = this.bk; this.beam.visible = this.bk > 0.01; this.fm.uniforms.uK!.value = this.k; this.fly.visible = this.k > 0.02;
  }
  private flies(fx: Fx, px: number, pz: number, col: number, dt: number): void {
    if (this.k < 0.02) return; if ((this.pathT -= dt) <= 0) { this.pathT = 0.25; this.path = this.route.path(px, pz, AHEAD); } const P = this.path; if (P.length < 2) return; let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i]!.x - P[i - 1]!.x, P[i]!.z - P[i - 1]!.z);
    this.trail += dt * 60; const puff = this.trail > 3; if (puff) this.trail = 0;
    for (let i = 0; i < N; i++) {
      const o = this.at[i]!, u = (this.t / 2.6 + i / N) % 1, s = 1.2 + u * Math.max(0, L - 1.2), born = u < o.u; o.u = u; let a = s, j = 1; while (j < P.length - 1) { const l = Math.hypot(P[j]!.x - P[j - 1]!.x, P[j]!.z - P[j - 1]!.z); if (a <= l) break; a -= l; j++; }
      const A = P[j - 1]!, B = P[j]!, l = Math.hypot(B.x - A.x, B.z - A.z) || 1, e = Math.min(1, a / l), dx = (B.x - A.x) / l, dz = (B.z - A.z) / l, w = Math.sin(this.t * 2.3 + i * 2.1) * 0.28, X = A.x + (B.x - A.x) * e - dz * w, Z = A.z + (B.z - A.z) * e + dx * w, m = born ? 1 : Math.min(1, dt * 9); o.x += (X - o.x) * m; o.z += (Z - o.z) * m; const Y = fx.groundY(o.x, o.z) + 0.8 + Math.sin(this.t * 3.1 + i * 1.3) * 0.18; o.y += (Y - o.y) * m; const f = Math.atan2(dx, dz); let df = f - o.dir; df -= Math.round(df / 6.2832) * 6.2832; o.dir += df * (born ? 1 : Math.min(1, dt * 7));
      const k = Math.min(1, u * 7, (1 - u) * 5), sz = 0.46 * k; this.fly.setMatrixAt(i, this.m.compose(this.p.set(o.x, o.y, o.z), this.q.setFromEuler(this.e.set(-0.35, o.dir, 0, 'YXZ')), this.s.set(sz, sz, sz))); fx.sprite('glow', o.x, o.y, o.z, 0.6 * k, col, 0.2 * k * this.k, 0.8);
      if (puff && k > 0.5 && this.k > 0.5) fx.emit({ tex: 'glow', x: o.x, y: o.y - 0.1, z: o.z, spread: 0.1, up: [-0.25, 0.05], size: [0.05, 0.09], life: [0.6, 1.1], color: col, bright: 2.2, alpha: 0.8 });
    }
    this.fly.instanceMatrix.needsUpdate = true;
  }
}
