import * as THREE from 'three';
import type { AreaTheme } from '../data/types';
import type { AreaMap } from '../world';
import { GLSL_NOISE, U } from './globals';

/** 水面：依地形高度图取水深，岸边透明起沫，两层流动波纹，天光与灯火高光。 */
export class Water {
  readonly mesh: THREE.Mesh;
  /** 溪流水带：沿折线铺，岸线由水深自己切出来。 */
  static ribbon(pts: { x: number; z: number; w: number; y: number }[]): THREE.BufferGeometry { const p: number[] = [], ix: number[] = []; pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, w = q.w + 1.4; for (const s of [-1, 0, 1]) p.push(q.x + (dz / l) * w * s, q.y, q.z - (dx / l) * w * s); if (i) { const k = i * 3; for (const e of [0, 1]) ix.push(k - 3 + e, k + e, k - 2 + e, k - 2 + e, k + e, k + 1 + e); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; }
  constructor(map: AreaMap, w: NonNullable<AreaTheme['water']>, ribbon?: THREE.BufferGeometry) {
    const g = ribbon ?? new THREE.PlaneGeometry(map.width + 90, map.depth + 90); if (!ribbon) g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uNoise: U.uNoise, uHeightTex: U.uHeightTex, uHeightXf: U.uHeightXf, uCam: U.uCam, uHero: U.uHero, cA: { value: new THREE.Color(w.color) }, cB: { value: new THREE.Color(w.deep) }, uSky: { value: new THREE.Color(map.def.theme.sky?.horizon ?? 0) }, uK: { value: map.def.theme.sky ? 0.7 : 0 }, uFlow: { value: ribbon ? 1.1 : 0 }, uStill: { value: w.still ? 1 : 0 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 p = modelMatrix * vec4(position, 1.); vW = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: /* glsl */ `varying vec3 vW; uniform float uTime; uniform sampler2D uHeightTex; uniform vec4 uHeightXf; uniform vec3 uCam; uniform vec3 uHero; uniform vec3 cA; uniform vec3 cB; uniform vec3 uSky; uniform float uK; uniform float uFlow; uniform float uStill; ${GLSL_NOISE}
        void main(){ vec2 uv = (vW.xz + uHeightXf.xy) * uHeightXf.zw; float inside = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.); float d = mix(3., vW.y - texture2D(uHeightTex, clamp(uv, 0., 1.)).r, inside); if (d < 0.) discard; vec2 p = vW.xz - vec2(0., uTime * uFlow);
          vec2 a = p * .055 + vec2(uTime * .012, uTime * .02), b = p * .13 - vec2(uTime * .021, -uTime * .009); float e = .012; float h = nz(a) + nz(b) * .5; vec2 n = vec2(nz(a + vec2(e, 0.)) + nz(b + vec2(e, 0.)) * .5 - h, nz(a + vec2(0., e)) + nz(b + vec2(0., e)) * .5 - h) * mix(7., 3., uK); vec3 N = normalize(vec3(-n.x, 1., -n.y)), V = normalize(uCam - vW);
          float fr = pow(1. - max(dot(N, V), 0.), 3.); vec3 c = mix(cA, cB, smoothstep(.1, 1.7, d)); vec3 R = reflect(-V, N); float sky = smoothstep(.2, 1., R.y); c += mix(vec3(.10, .15, .2), uSky, uK) * fr * (0.6 + sky); c += vec3(.75, .85, 1.) * pow(max(dot(R, normalize(vec3(-.45, .75, -.5))), 0.), 90.) * .5;
          float hd = length(uHero.xz - vW.xz); c += vec3(1., .55, .22) * pow(max(dot(R, normalize(uHero + vec3(0., 3., 0.) - vW)), 0.), 24.) * .35 * smoothstep(16., 3., hd) * (1. - uK);
          float foam = smoothstep(.34, .0, d + (nz(p * .35 + uTime * .03) - .5) * .5) * smoothstep(.35, .7, nz(p * .5 - uTime * .04)); foam *= 1. - .9 * uStill; if (uStill > 0.) { float w1 = nz(vec2(vW.x * .16 + n.x * .5, vW.z * .035 - uTime * .006)), w2 = nz(vec2(vW.x * .9, vW.z * .12 + uTime * .02)); c += uSky * smoothstep(.5, .85, w1) * (.16 + .22 * smoothstep(.55, .8, w2)); } c += foam * mix(vec3(.16, .19, .2), vec3(.7), uK); gl_FragColor = vec4(c, clamp(smoothstep(0., .55, d) * .93 + foam * .4, 0., .96)); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.position.y = ribbon ? 0 : w.y; this.mesh.renderOrder = 2; this.mesh.frustumCulled = false;
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
/** 云海的底：只负责给雾一个深度，云的明暗由后处理的深处雾画。 */
export class CloudSea {
  readonly mesh: THREE.Mesh;
  constructor(map: AreaMap, c: NonNullable<AreaTheme['cloudsea']>) { const g = new THREE.PlaneGeometry(map.width + 160, map.depth + 160); g.rotateX(-Math.PI / 2); this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c.color })); this.mesh.position.y = c.y; this.mesh.frustumCulled = false; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
