import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { ClassId } from '../data/types';
import { assets } from './assets';

export interface Look { robe: number; bracer: number; boots: number; crown: number; weapon: number }
interface Figure { root: THREE.Group; mixer: THREE.AnimationMixer; idle: THREE.AnimationAction | null; act: THREE.AnimationAction | null; hand: THREE.Object3D | null; weapon: THREE.Object3D | null; wid: string }
const SHOW: Look = { robe: 3, bracer: 3, boots: 3, crown: 3, weapon: 3 };
const TINT: Record<ClassId, number> = { sword: 0x7fc0ff, talisman: 0x6fe0b8, monk: 0xff8a50 };
/** 水墨远山 + 流雾 + 残月 + 飞烬。全屏一个片元着色器。 */
const BG = `uniform float t,asp,pg; uniform vec3 tint; varying vec2 v;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
void main(){vec2 p=vec2((v.x-.5)*asp,v.y);float sky=smoothstep(.1,1.,p.y);vec3 c=mix(vec3(.62,.47,.36),vec3(.10,.17,.235),pow(sky,.62));
 vec2 mp=p-vec2(.42*asp*.62,.74);float md=length(mp);float moon=smoothstep(.092,.088,md);c+=vec3(.55,.48,.38)*moon*(.62+.38*fbm(p*9.))+vec3(.30,.20,.12)*exp(-md*5.5);c+=vec3(.42,.17,.06)*exp(-length((p-vec2(.2,.36))*vec2(.7,3.))*2.2)*(.8+.2*sin(t*.35));
 float cl=fbm(vec2(p.x*1.5-t*.012,p.y*4.2+fbm(p*2.+t*.01)*1.3));c=mix(c,vec3(.30,.31,.33),smoothstep(.48,.8,cl)*.6*smoothstep(.35,.8,p.y));
 for(int i=0;i<4;i++){float k=float(i);float sc=1.+k*.55;float x=p.x*sc+k*7.3+t*.0022*(k+1.);float r=.50-k*.115+(fbm(vec2(x*1.55,k*3.))-.5)*(.62-k*.08)+(fbm(vec2(x*7.,k))-.5)*.05;float e=r-p.y;float m=smoothstep(0.,.006+.01*fbm(p*30.),e);float dry=smoothstep(.0,.30,e+.13*fbm(vec2(x*5.,p.y*13.)));
  vec3 ink=mix(vec3(.30,.38,.42),vec3(.035,.055,.065),(k+1.)/4.);vec3 mist=vec3(.52,.47,.41)*(1.-k*.17);c=mix(c,mix(ink,mist,dry*.8),m*.97);}
 float fg=fbm(vec2(p.x*1.3+t*.03,p.y*3.-t*.008));c=mix(c,vec3(.46,.43,.38),smoothstep(.42,.05,p.y)*fg*.7);c=mix(c,vec3(.03,.04,.048),smoothstep(.17,-.05,p.y));
 for(int i=0;i<3;i++){float k=float(i);vec2 q=vec2(p.x*(5.+k*3.)+sin(p.y*5.+t*.4+k)*.5+k*3.1,p.y*(5.+k*3.)-t*(.32+k*.13));vec2 g=floor(q),f=fract(q)-.5;float r=h(g+k*19.);if(r>.86){vec2 o=(vec2(h(g+3.),h(g+7.))-.5)*.6;float d=length((f-o)*vec2(1.,.75));float b=.5+.5*sin(t*(2.+r*5.)+r*40.);c+=vec3(1.,.42,.12)*smoothstep(.055,.0,d)*b*(.95-p.y*.7);c+=vec3(.5,.14,.03)*smoothstep(.22,.0,d)*b*.22;}}
 c=mix(c,c*.62+tint*.06*exp(-length((p-vec2(0.,.45))*vec2(1.6,1.))*2.4),pg);c*=1.-.55*smoothstep(.45,1.1,length((v-.5)*vec2(1.15,1.)));c+=(h(v*917.+t)-.5)*.014;gl_FragColor=vec4(c*c*1.05,1.);}`;
const OUT = `uniform sampler2D m; varying vec2 v; void main(){vec4 s=texture2D(m,v);vec3 c=s.rgb;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),s.a);}`;
const VS = 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}';

/** 标题与选角舞台，以及人物页人像快照。借用主渲染器的 WebGL 上下文，不另开画布。 */
export class TitleStage {
  active = false; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50); private bg = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: BG, uniforms: { t: { value: 0 }, asp: { value: 1.6 }, pg: { value: 0 }, tint: { value: new THREE.Color() } } }); private bgQ: THREE.Mesh; private out: THREE.ShaderMaterial; private outS = new THREE.Scene(); private rt: THREE.WebGLRenderTarget | null = null; private old = new THREE.Vector2(); private figs = new Map<ClassId, Promise<Figure | null>>(); private cur: Figure | null = null; private want: ClassId | null = null; private t = 0; private fade = 0; private key: THREE.DirectionalLight; private rim: THREE.DirectionalLight; private spin = 0; private dollUrl = ''; private dollKey = ''; private busy = false;
  constructor(private gl: THREE.WebGLRenderer) {
    const q = new THREE.PlaneGeometry(2, 2); this.bgQ = new THREE.Mesh(q, this.bg); this.bgQ.frustumCulled = false; this.bgQ.renderOrder = -10; this.out = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: OUT, uniforms: { m: { value: null } } }); const o = new THREE.Mesh(q, this.out); o.frustumCulled = false; this.outS.add(o);
    this.key = new THREE.DirectionalLight(0xffe6c8, 2.6); this.key.position.set(-2.2, 3.4, 3.6); this.rim = new THREE.DirectionalLight(0x7fc0ff, 5); this.rim.position.set(1.8, 2.6, -3); this.scene.add(this.bgQ, new THREE.HemisphereLight(0xbfd0e0, 0x3a2a20, 1.5), this.key, this.rim);
  }
  private figure(cls: ClassId): Promise<Figure | null> {
    let p = this.figs.get(cls); if (p) return p; p = assets.model('hero_' + cls).then((m) => { if (!m) return null; const root = SkeletonUtils.clone(m.scene) as THREE.Group; root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.traverse((o) => { const s = o as THREE.Mesh; if (s.isMesh) { s.frustumCulled = false; s.castShadow = false; } }); const mixer = new THREE.AnimationMixer(root), a = (n: string): THREE.AnimationAction | null => { const c = m.clips.get(n); return c ? mixer.clipAction(c.clip.clone()) : null; }; const idle = a('idle') ?? a('idle_combat'), act = a('attack3') ?? a('attack1'); idle?.play(); if (act) { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; } mixer.addEventListener('finished', () => { if (act && idle) { idle.reset().play(); act.crossFadeTo(idle, 0.35, false); } }); return { root, mixer, idle, act, hand: root.getObjectByName('hand_r') ?? null, weapon: null, wid: '' }; });
    this.figs.set(cls, p); return p;
  }
  private async dress(f: Figure, cls: ClassId, L: Look): Promise<void> {
    const parts: [THREE.Object3D, string, number][] = [], top: Record<string, number> = {}; f.root.traverse((o) => { const m = /^(robe|shoulder|bracer|boots|crown)_t([123])/.exec(o.name); if (m) { parts.push([o, m[1]!, Number(m[2])]); top[m[1]!] = Math.max(top[m[1]!] ?? 0, Number(m[2])); } });
    for (const [o, k, n] of parts) o.visible = Math.min(L[(k === 'shoulder' ? 'robe' : k) as keyof Look], top[k]!) === n; // 该派没有那一档外观时，用它最高的一档
    const id = `weapon_${cls}_t${L.weapon}`; if (f.wid === id) return; f.wid = id; let w = null; for (let n = L.weapon; n > 0 && !w; n--) w = await assets.model(`weapon_${cls}_t${n}`); if (f.wid !== id) return; f.weapon?.removeFromParent(); f.weapon = w && f.hand ? w.scene.clone(true) : null; if (f.weapon) { f.weapon.position.set(0, 0, 0); f.hand!.add(f.weapon); }
  }
  enter(): void { if (this.active) return; this.active = true; this.gl.getSize(this.old); this.t = this.t || Math.random() * 60; }
  leave(): void { if (!this.active) return; this.active = false; if (this.old.x) this.gl.setSize(this.old.x, this.old.y, false); this.rt?.dispose(); this.rt = null; if (this.cur) { this.cur.root.removeFromParent(); this.cur = null; } this.want = null; }
  /** 选角时展示该派主角；null 只留山水 */
  show(cls: ClassId | null): void { if (this.want === cls) return; this.want = cls; void (async () => { const f = cls ? await this.figure(cls) : null; if (this.want !== cls) return; this.cur?.root.removeFromParent(); this.cur = f; this.fade = 0; this.spin = -0.5; if (f && cls) { await this.dress(f, cls, SHOW); if (this.want !== cls) return; f.root.scale.setScalar(1); this.scene.add(f.root); this.rim.color.setHex(TINT[cls]); (this.bg.uniforms.tint!.value as THREE.Color).setHex(TINT[cls]); if (f.act && f.idle) { f.act.reset().play(); f.idle.crossFadeTo(f.act, 0.01, false); } } })(); }
  frame(dt: number): void {
    const c = this.gl.domElement, W = c.clientWidth || innerWidth, H = c.clientHeight || innerHeight, k = Math.min(1.5, devicePixelRatio, Math.sqrt(2.6e6 / (W * H))), w = Math.round(W * k), h = Math.round(H * k); if (!this.rt || this.rt.width !== w || this.rt.height !== h) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); this.gl.setPixelRatio(1); this.gl.setSize(w, h, false); }
    this.t += dt; this.fade = Math.min(1, this.fade + dt * 2.2); const U = this.bg.uniforms; U.t!.value = this.t; U.asp!.value = w / h; U.pg!.value += ((this.want ? 1 : 0) - U.pg!.value) * Math.min(1, dt * 3); this.cam.aspect = w / h; this.cam.position.set(0, 1.18, 6.4); this.cam.lookAt(0, 0.98, 0); this.cam.updateProjectionMatrix();
    if (this.cur) { this.spin += (0.12 - this.spin) * Math.min(1, dt * 2.4); this.cur.root.rotation.y = this.spin + Math.sin(this.t * 0.35) * 0.1; const e = 1 - (1 - this.fade) ** 3; this.key.intensity = 2.6 * e; this.rim.intensity = 5 * (0.4 + 0.6 * e); this.cur.mixer.update(dt); }
    const g = this.gl; g.info.reset(); g.setRenderTarget(this.rt); g.clear(); g.render(this.scene, this.cam); g.setRenderTarget(null); this.out.uniforms.m!.value = this.rt.texture; g.render(this.outS, this.cam);
  }
  /** 人物页人像：按当前穿戴画一张透明底立绘。装备外观变了才重画；画好后回调。 */
  doll(cls: ClassId, L: Look, done: () => void): string {
    const key = cls + JSON.stringify(L); if (key !== this.dollKey && !this.busy) { this.busy = true; void (async () => { try { const f = await this.figure(cls); if (!f) return; await this.dress(f, cls, L); this.dollUrl = this.shoot(f); this.dollKey = key; } finally { this.busy = false; } if (this.dollKey === key) done(); })(); } return this.dollUrl;
  }
  private shoot(f: Figure): string {
    const W = 440, H = 760, g = this.gl, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }), o = new THREE.WebGLRenderTarget(W, H), cam = new THREE.PerspectiveCamera(20, W / H, 0.1, 50); cam.position.set(0, 1.12, 6.2); cam.lookAt(0, 0.97, 0); const par = f.root.parent, keep = this.bgQ.visible, clear = new THREE.Color(), al = g.getClearAlpha(), prev = g.getRenderTarget(); g.getClearColor(clear);
    this.bgQ.visible = false; f.root.rotation.y = 0.22; f.act?.stop(); f.idle?.reset().play(); f.mixer.update(0.4); this.key.intensity = 2.6; this.rim.intensity = 5; this.scene.add(f.root); g.setClearColor(0x000000, 0); g.setRenderTarget(rt); g.clear(); g.render(this.scene, cam); this.out.uniforms.m!.value = rt.texture; g.setRenderTarget(o); g.clear(); g.render(this.outS, cam);
    const px = new Uint8Array(W * H * 4); g.readRenderTargetPixels(o, 0, 0, W, H, px); g.setRenderTarget(prev); g.setClearColor(clear, al); this.bgQ.visible = keep; if (!par) f.root.removeFromParent(); rt.dispose(); o.dispose(); const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d')!, im = c.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); c.putImageData(im, 0, 0); return cv.toDataURL('image/webp', 0.92);
  }
}
