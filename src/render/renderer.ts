import { PHONE } from '../input/device';
import * as THREE from 'three';
import type { EventBus } from '../core/events';
import type { Sim } from '../sim/sim';
import type { AreaTheme } from '../data/types';
import './shading';
import { assets } from './assets';
import { CameraRig, type Framed } from './camera';
import { Customs } from './custom';
import { GuideView } from './guide';
import { CloudSea, Water } from './water';
import { bindCombat } from './combat';
import { Fx } from './fx/system';
import { makeNoiseTexture, QUALITY, U, type Quality } from './globals';
import { HeroView } from './hero';
import { Lights } from './lights';
import { Monsters } from './monsters';
import { Numbers } from './numbers';
import { Objects, fire } from './objects';
import type { MonsterDef } from '../data/types/monsters';
import { castOf } from './cast';
import { CLASS_IDS } from '../data/types';
import { switchOpen } from '../sim/switch';
import { Post } from './post';
import { Props } from './props';
import { Terrain, loadGround } from './terrain';
import { Weather } from './weather';

const NOBODY: readonly Framed[] = [];
/** 吃紧时的退让次序 [抗锯齿, 分辨率]：实测单降抗锯齿几乎不省时，省在分辨率上，所以一起让。只重建离屏缓冲，画布尺寸不动(改画布要等显卡把活干完，混战里会顿 0.1 秒) */
const LADDER: readonly (readonly [number, number])[] = [[4, 1], [2, 0.85], [0, 0.8], [0, 0.65]];
/** 渲染总装：订阅事件 + 每帧读 sim 插值绘制，绝不回写 sim。 */
export class Renderer {
  readonly gl: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly rig = new CameraRig(); readonly lights: Lights; readonly fx: Fx; readonly post: Post; /** 眼下这位 */ hero!: HeroView; readonly monsters = new Monsters(); readonly objects = new Objects(); readonly customs = new Customs(); readonly guide = new GuideView(); private water: (Water | CloudSea)[] = []; readonly numbers = new Numbers(); readonly weather = new Weather();
  terrain: Terrain | null = null; props: Props | null = null; quality: Quality; private resK = 1; private slow = 0; private miss = 0; private ema = 1 / 60; private fast = 0; dynamicRes = true; private thunderT = 9; private hurt = 0; private low = 0; private dead = 0; private sim!: Sim; drawCalls = 0; triangles = 0; private rainy = false; /** 晴天小雨的浓淡；beatRain：小满走进雨里那场的余时，-1 为整趟都下 */ private drizzle = 0; private beatRain = -1; /** 离屏画面的实际分辨率 */ w = 0; h = 0; private dir = new THREE.Vector3();
  constructor(canvas: HTMLCanvasElement, private bus: EventBus, q: Quality) {
    this.quality = q; /* 手机上哪怕手选更高的画质，贴图也只下半幅，免得显存撑爆 */ assets.slim = PHONE || q === 'phone'; const Q = QUALITY[q]; this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.toneMapping = THREE.NoToneMapping; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.info.autoReset = false; U.uNoise.value = makeNoiseTexture();
    this.box = { w: canvas.clientWidth, h: canvas.clientHeight }; new ResizeObserver(() => { this.box = { w: canvas.clientWidth, h: canvas.clientHeight }; }).observe(canvas);
    this.lights = new Lights(this.scene, Q.lights, Q.shadow); this.fx = new Fx(this.lights); this.fx.density = Q.particles; this.post = new Post(this.gl, Q.msaa); this.post.useAO = Q.ao; this.post.useBloom = Q.bloom; this.scene.add(this.monsters.group, this.objects.group, this.customs.group, this.guide.group, this.fx.group, this.weather.group); 
    bindCombat(bus, this.fx, this.rig, this.numbers, () => this.sim, (k) => { this.hurt = Math.max(this.hurt, k); }); bus.on('story:beat', (e) => { if (e.id === 'xiaoman_rain') this.beatRain = 40; }); bus.on('object:break', (e) => { const o = this.sim.objects.find((x) => x.id === e.id); if (o?.prop) this.props?.hide(o.prop); }); bus.on('player:lowlife', (e) => { this.low = e.on ? 1 : 0; });
  }
  /** 三派各一具身子，备好的都留着：换人那一帧只是换谁露面 */
  private bodies = new Map<string, HeroView>();
  private body(cls: string): HeroView {
    const had = this.bodies.get(cls); if (had) return had; const v = new HeroView(); v.root.visible = false; this.scene.add(v.root); this.bodies.set(cls, v); v.setClass(cls);
    v.onStep = (x, z) => { const m = this.sim.map, road = m.paintAt(x, z, 0) > 0.5; this.bus.emit('step', { actor: this.sim.player.id, kind: 'player', def: this.sim.player.defId, x, z, ground: m.def.theme.ground[road ? 1 : m.paintAt(x, z, 1) > 0.5 ? 2 : 0], wet: m.def.theme.wetness * (0.5 + m.paintAt(x, z, 3)) }); }; return v;
  }
  /** 边打边备：载入另一派的身子兵器，编好着色器，贴图一张张送进显卡。备过的立刻返回。 */
  private stood = new Map<string, Promise<void>>();
  standby(cls: string): Promise<void> {
    let p = this.stood.get(cls); if (p) return p; const go = async (): Promise<void> => { const v = this.body(cls), gl = this.gl; await v.ready; gl.setRenderTarget(this.post.rt); const ok = gl.compileAsync(v.root, this.rig.cam, this.scene); gl.setRenderTarget(null); const tex = new Set<THREE.Texture>(); v.root.traverse((o) => { const m = (o as THREE.Mesh).material; for (const x of Array.isArray(m) ? m : m ? [m] : []) for (const t of Object.values(x)) if ((t as THREE.Texture | null)?.isTexture) tex.add(t as THREE.Texture); }); for (const t of tex) { gl.initTexture(t); await new Promise((r) => requestAnimationFrame(r)); } await ok; }; this.stood.set(cls, (p = go())); return p;
  }
  /** 极简天光环境：冷天顶 + 暖地平线，给湿地与金属一点反射。 */
  private environment(t: AreaTheme): void { const k = t.sky ?? { top: 0x81a0b8, horizon: 0x404042, glow: 0xffc890, intensity: 0.5 }, C = (c: number) => ({ value: new THREE.Color(c) }), old = this.scene.environment;  const s = new THREE.Scene(), ball = new THREE.SphereGeometry(10, 24, 12); s.add(new THREE.Mesh(ball, new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: C(k.top), b: C(k.horizon), g: C(k.glow), s: { value: this.lights.dir } }, vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 d; uniform vec3 a; uniform vec3 b; uniform vec3 g; uniform vec3 s; void main(){ vec3 c = mix(b * .75, mix(b, a, smoothstep(0., .7, d.y)), smoothstep(-.35, .05, d.y)); float m = dot(normalize(d), s); c += g * (smoothstep(.93, 1., m) * 2.2 + smoothstep(.3, 1., m) * .35); gl_FragColor = vec4(c, 1.); }' }))); const g = new THREE.PMREMGenerator(this.gl); this.scene.environment = g.fromScene(s, 0.02).texture; this.scene.environmentIntensity = k.intensity; this.scene.background = new THREE.Color(t.fog.high); old?.dispose(); g.dispose(); ball.dispose(); }
  /** 换区：重建地形/场景件/主题，预载怪物，并预热着色器避免首战卡顿。 */
  async load(sim: Sim, onProgress: (k: number, text: string) => void, sounds: (cast: readonly MonsterDef[]) => Promise<void> = async () => {}): Promise<void> {
    this.sim = sim; const m = sim.map, t = m.def.theme; onProgress(0.1, '铺展山河'); await loadGround(t.ground); await this.objects.load(); this.terrain?.dispose(); const past = this.props?.models ?? []; this.props?.dispose(); this.numbers.clear(); this.objects.reset(); this.drizzle = 0; this.beatRain = -1; this.terrain = new Terrain(this.gl, m); this.scene.add(this.terrain.group); this.terrain.group.visible = !t.cloudsea; for (const w of this.water) w.dispose(); this.water = [...(t.water ? [new Water(m, t.water)] : []), ...(t.cloudsea ? [new CloudSea(m, t.cloudsea)] : []), ...m.streams.map((s) => new Water(m, { y: 0, color: 0x74c4bc, deep: 0x2f8a92 }, Water.ribbon(s)))]; for (const w of this.water) this.scene.add(w.mesh); this.props = new Props(m, QUALITY[this.quality].grass); this.scene.add(this.props.group); for (const o of sim.objects) if (o.used && o.prop) this.props.hide(o.prop); this.fx.setMap(m); this.setTheme(t);
    onProgress(0.3, '点灯'); const cast = castOf(sim); this.monsters.retain(cast); /* 能换人了就三派一起备；手机只备眼前这一派，换人时现载 */ this.hero = this.body(sim.player.defId); for (const c of CLASS_IDS) if (c === sim.player.defId || (switchOpen(sim.hero) && !assets.slim)) this.stood.set(c, this.body(c).ready); for (const v of this.bodies.values()) v.root.visible = v === this.hero; await Promise.all([...[...this.bodies.values()].map((v) => v.ready), this.props.ready, this.customs.preload(sim), this.monsters.preload(cast), sounds(cast)]); for (const id of past) if (!this.props.models.has(id)) assets.release(id); /* 上一区独有的场景贴图放掉，否则走完全程要占一个多 G 显存 */ onProgress(0.75, '招魂');
    const p = sim.player, y = m.height(p.x, p.z); U.uHero.value.set(p.x, y + 1, p.z); this.rig.snap(p.x, y, p.z); this.props.update(p.x, p.z); this.fx.warm(); await new Promise((r) => setTimeout(r, 0)); this.resize(); this.numbers.add(p.x, y, p.z, '0123456789', 0xffffff, 0.01, { life: 0.02 }); const top = QUALITY[this.quality].msaa, aa = Math.min(top, LADDER[this.rung]![0]); /* 每档抗锯齿各画一遍全部物件：显卡按档位各备一份管线，换档时就不必现编 */ await this.prepare((k) => onProgress(0.75 + k * 0.2, '招魂')); for (const n of [...new Set(LADDER.map((l) => Math.min(top, l[0])))].filter((n) => n !== aa).concat(aa)) { this.post.setMsaa(n); this.warming = true; this.frame(sim, 1, 1 / 60, p.x, p.z); this.warming = false; await new Promise((r) => setTimeout(r, 0)); } this.frame(sim, 1, 1 / 60, p.x, p.z); await this.settled(); onProgress(0.98, '');
  }
  private held = new WeakSet<THREE.WebGLProgram>();
  /** 画第一帧之前备好着色器与贴图。着色器交给显卡驱动并行编译，编译期间一张张传贴图，每攒 20 毫秒就让出一次：载入画面不会一秒多纹丝不动。 */
  private async prepare(step: (k: number) => void): Promise<void> {
    const gl = this.gl, idle = (): Promise<void> => new Promise((r) => setTimeout(r, 0)), undo = this.showAll(); gl.setRenderTarget(this.post.rt); /* 着色器随输出目标而异，要在真正画场景的缓冲上编 */ const ready = gl.compileAsync(this.scene, this.rig.cam); gl.setRenderTarget(null); undo();
    const tex = new Set<THREE.Texture>(), take = (v: unknown): void => { const t = v as THREE.Texture | null; if (t?.isTexture && !t.isRenderTargetTexture && t.image && t.version) tex.add(t); };
    this.scene.traverse((o) => { const m = (o as THREE.Mesh).material; for (const x of Array.isArray(m) ? m : m ? [m] : []) { for (const v of Object.values(x)) take(v); for (const u of Object.values((x as THREE.ShaderMaterial).uniforms ?? {})) take(u.value); } });
    let t0 = performance.now(), i = 0; for (const t of tex) { gl.initTexture(t); i++; if (performance.now() - t0 > 20) { step(i / tex.size); await idle(); t0 = performance.now(); } }
    await ready; /* 编好的留着不放：换区会丢掉旧材质，回来时同一份着色器又要重编，每次切区白等半秒 */ for (const p of gl.info.programs ?? []) if ((p as unknown as { type: string }).type !== 'ShaderMaterial' && !this.held.has(p)) { this.held.add(p); p.usedTimes++; }
  }
  /** 等显卡把已交的活干完；轮询，不堵主线程 */
  private async settled(): Promise<void> { const c = this.gl.getContext() as WebGL2RenderingContext, s = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; c.flush(); for (let i = 0; i < 400 && c.clientWaitSync(s, 0, 0) === c.TIMEOUT_EXPIRED; i++) await new Promise((r) => setTimeout(r, 4)); c.deleteSync(s); }
  /** 环境预设热切换：灯光、天光、雾、云影、光束、天气、调色一次换齐（剧情变天也走这里）。 */
  setTheme(t: AreaTheme): void { this.lights.setTheme(t); this.environment(t); this.post.setTheme(t); (this.post.mix.uniforms.sunD!.value as THREE.Vector3).copy(this.lights.dir); this.weather.set(t); U.uWet.value = t.wetness; this.rainy = t.weather === 'rain' || t.weather === 'storm'; U.uRain.value = this.rainy ? t.weatherIntensity : 0; U.uWind.value = t.wind; U.uPropK.value = t.propGain ?? 1; const l = t.leaf, c = new THREE.Color(l?.color ?? 0xffffff); U.uLeaf.value.set(c.r, c.g, c.b, l?.mix ?? 0); }
  setQuality(q: Quality): void { this.quality = q; const Q = QUALITY[q]; this.lights.setCount(Q.lights); this.lights.setShadow(Q.shadow); this.fx.density = Q.particles; this.post.setMsaa(Q.msaa); this.post.useAO = Q.ao; this.post.useBloom = Q.bloom; this.lean = false; this.crawl = 0; this.resK = 1; this.rung = 0; this.hold = 12; this.rose = false; this.w = 0; if (this.props) { this.props.dispose(); this.props = new Props(this.sim.map, Q.grass); this.scene.add(this.props.group); for (const o of this.sim.objects) if (o.used && o.prop) this.props.hide(o.prop); } }
  /** 画布的页面尺寸：由观察者送来。每帧去读会逼浏览器当场重排界面(混战里 5–25ms) */ private box = { w: 0, h: 0 };
  private resize(): void { const c = this.gl.domElement, w = this.box.w || innerWidth, h = this.box.h || innerHeight; const Q = QUALITY[this.quality]; const pr = Math.min(devicePixelRatio, 2, Q.pixelRatio, Math.sqrt(Q.maxPixels / (w * h))); const cw = Math.round(w * pr), ch = Math.round(h * pr), pw = Math.round(cw * this.resK), ph = Math.round(ch * this.resK); if (c.width !== cw || c.height !== ch) { this.gl.setPixelRatio(1); this.gl.setSize(cw, ch, false); this.rig.resize(w / h); } if (pw === this.w && ph === this.h) return; this.w = pw; this.h = ph; this.post.setSize(pw, ph); }
  /** 触屏拖着瞄时的地上指示：点射程圈与落点，或一串点指方向；拖进取消区变红 */
  aim: { kind: 'dir' | 'point'; dx: number; dz: number; range: number; r: number; off: boolean } | null = null;
  private aimMark(x: number, z: number): void { const A = this.aim; if (!A) return; const c = A.off ? 0xff5038 : 0x9fe0ff, f = this.fx; if (A.kind === 'point') { f.footRing(x, z, A.range, c, 0.35); f.footRing(x + A.dx, z + A.dz, A.r, c, 1); f.footRing(x + A.dx, z + A.dz, 0.35, c, 1); return; } const n = Math.max(4, Math.min(12, Math.round(A.range / 1.1))); for (let i = 1; i <= n; i++) f.footRing(x + (A.dx * i) / n, z + (A.dz * i) / n, i === n ? 0.62 : 0.26, c, 1); }
  private warming = false;
  /** 预热帧：把眼下藏着的、裁掉的、数目为零的统统画一遍，让显卡把管线与贴图都备好。返回复原函数。 */
  private showAll(): () => void {
    const h = U.uHero.value, back: (() => void)[] = []; this.monsters.warm(h.x, h.y - 1, h.z);
    this.scene.traverse((o) => { const v = o.visible, f = o.frustumCulled; o.frustumCulled = false; const k = o as THREE.InstancedMesh, g = k.geometry as THREE.InstancedBufferGeometry | undefined; if (!(o as THREE.Light).isLight) o.visible = true; if (k.isInstancedMesh && k.count === 0) { k.count = 1; back.push(() => { k.count = 0; }); } else if (g?.isInstancedBufferGeometry && g.instanceCount === 0) { g.instanceCount = 1; back.push(() => { g.instanceCount = 0; }); } back.push(() => { o.visible = v; o.frustumCulled = f; }); });
    return () => back.forEach((f) => f());
  }
  /** 帧时间持续超标就降分辨率，宽裕再升回。 */
  private adapt(real: number): void { if (!this.dynamicRes || real > 0.2) return; this.ema += (Math.min(real, 1 / 30) - this.ema) * 0.05; /* 偶尔顿一帧不算吃紧 */ this.miss = Math.max(0, this.miss - real * 0.5) + (real > 0.024 ? 1 : 0); /* 平均还够、但两三秒内漏了几拍，说明贴着上限，也让一档 */ if (this.ema > 1 / 57) { this.slow += real; this.fast = 0; } else { this.fast += real; this.slow = 0; } if ((this.slow > 0.7 || this.miss > 3) && this.rung < LADDER.length - 1) { if (this.rose) { this.hold = Math.min(120, this.hold * 3); this.rose = false; } this.step(this.rung + 1); this.slow = 0; this.miss = 0; } else if (this.fast > this.hold && this.rung) { this.rose = true; this.step(this.rung - 1); this.fast = 0; } }
  /** 升回去又撑不住，下次就多等三倍再试，免得在两档之间来回顿 */
  private rung = 0; private hold = 12; private rose = false;
  /** 分辨率让到底还不到四十帧：手机上再关泛光、砍半粒子与影子。一局只退不进，免得来回闪 */
  private lean = false; private crawl = 0;
  private thin(real: number): void { if (this.lean || this.quality !== 'phone' || !this.dynamicRes || real > 0.2 || this.rung < LADDER.length - 1) return; this.crawl = real > 1 / 40 ? this.crawl + real : Math.max(0, this.crawl - real); if (this.crawl < 4) return; this.lean = true; this.post.useBloom = false; this.fx.density = QUALITY.phone.particles / 2; this.lights.setShadow(512); }
  private step(i: number): void { this.rung = i; const [aa, k] = LADDER[i]!; this.resK = k; this.post.setMsaa(Math.min(QUALITY[this.quality].msaa, aa)); }
  /** al: 插值系数；dt: 受慢动作影响的表现时间；real: 真实帧时间 */
  frame(sim: Sim, al: number, dt: number, aimX: number, aimZ: number, real = dt): void {
    this.adapt(real); this.thin(real); this.resize(); U.uTime.value += dt; const fx = this.fx, p = sim.player; fx.begin(); if (this.hero !== this.bodies.get(p.defId)) { this.hero.root.visible = false; this.hero = this.body(p.defId); void this.monsters.fill(castOf(sim)); } this.hero.update(sim, al, dt, fx); const h = this.hero.pos; U.uHero.value.set(h.x, h.y + 1, h.z); this.monsters.eye.copy(this.rig.cam.position); this.monsters.update(sim, al, dt, fx); this.monsters.attach(fx, p, h.x, h.y, h.z, dt); this.lights.dim = sim.map.def.theme.lampK ?? 1; this.objects.update(sim, dt, fx); this.customs.update(sim, dt, fx); this.lights.dim = 1; this.guide.update(sim, dt, fx); this.aimMark(h.x, h.z); fx.frame(sim, al, dt);
    const t = fx.time, lk = sim.map.def.theme.lampK ?? 1; for (const l of this.props?.lights ?? []) { if (Math.abs(l.x - h.x) > 26 || Math.abs(l.z - h.z) > 24) continue; const f = 1 - l.flicker * (0.5 + 0.5 * Math.sin(t * 9 + l.x * 3) * Math.sin(t * 5.3 + l.z)); this.lights.add(l.x, l.y, l.z, l.color, l.intensity * f * lk, l.radius); if (l.flame) fire(fx, l.x, l.y, l.z, l.color, dt, 0.9); }
    if (dt > 0) { if (this.beatRain > 0) this.beatRain = Math.max(0, this.beatRain - dt); const on = sim.world.drizzle() && this.beatRain !== 0 ? 1 : 0; this.drizzle += Math.max(-dt / 5, Math.min(dt / 4, on - this.drizzle)); this.weather.drizzle(this.drizzle, sim.map); if (!this.rainy) U.uRain.value = this.drizzle * 0.7; const t = sim.map.def.theme; U.uWet.value = Math.max(t.wetness, this.drizzle * 0.5); (this.post.mix.uniforms.gr!.value as THREE.Vector4).z = t.grade.exposure * (1 - 0.23 * this.drizzle); }
    this.rig.cine = sim.cine; this.rig.foes = p.dead ? NOBODY : this.framed(sim); this.rig.update(h.x, h.y, h.z, p.dead ? h.x : aimX, p.dead ? h.z : aimZ, real); { const c = this.rig.cam; c.updateMatrixWorld(); const big = this.hero.root.scale.y, gold = sim.hero.cls === 'monk', Y = this.hero.root.position.y, a = this.dir.set(h.x, Y - (gold ? 0.4 : 0) * big, h.z).project(c); /* 体修一身金光：特效在他身上挖空的那块开得更大，化境长高了也跟着长 */ U.uHS.value.x = (a.x * 0.5 + 0.5) * this.w; U.uHS.value.y = (a.y * 0.5 + 0.5) * this.h; a.set(h.x, Y + (gold ? 2.3 : 1.85) * big, h.z).project(c); U.uHS.value.z = (a.x * 0.5 + 0.5) * this.w; U.uHS.value.w = (a.y * 0.5 + 0.5) * this.h; a.set(h.x, Y, h.z).project(c); const foot = a.y; a.set(h.x, Y + 1.85 * big, h.z).project(c); const tall = a.y - foot, half = (tall * 0.46 * this.h) / this.w; this.numbers.self = p.dead ? null : { l: a.x - half, r: a.x + half, b: foot + tall * 0.3, t: a.y }; } this.lights.update(h.x, h.y, h.z, dt); { const spots = this.rings(sim, h.x, h.z); this.props?.occlude(this.rig.cam.position, U.uHero.value, real, spots); this.objects.occlude(this.rig.cam.position, U.uHero.value, real, spots); } this.props?.update(h.x, h.z); fx.end(dt);
    if (this.rainy && (this.thunderT -= dt) < 0) { this.thunderT = 14 + Math.random() * 22; const k = 0.5 + Math.random() * 0.5; this.lights.flash = k; this.bus.emit('thunder', { x: h.x + (Math.random() - 0.5) * 60, z: h.z - 40, delay: 0.5 + Math.random() * 1.6, intensity: k }); }
    const M = this.post.mix.uniforms; this.hurt = Math.max(0, this.hurt - real * 1.7); this.dead += ((p.dead ? 0.85 : 0) - this.dead) * Math.min(1, real * 2); M.hurt!.value = this.hurt; M.low!.value = this.low && !p.dead ? 0.45 : 0; M.dead!.value = this.dead;
    const undo = this.warming ? this.showAll() : null; this.gl.info.reset(); this.post.render(this.scene, this.rig.cam); undo?.(); this.numbers.render(this.gl, this.rig.cam, real, this.w / this.h); this.drawCalls = this.gl.info.render.calls; this.triangles = this.gl.info.render.triangles;
  }
  private spots: number[] = [];
  /** 主角跟前的红圈：圈心与四边，挡着它们的屋顶、树也要淡开。[x, z, …] */
  private rings(sim: Sim, x: number, z: number): readonly number[] { const l = this.spots; l.length = 0; for (const t of sim.telegraphs) { if (t.src.good || t.quiet || t.dead || l.length >= 40) continue; const s = t.shape, R = s.kind === 'line' ? s.len : s.r, far = Math.hypot(t.x - x, t.z - z) - R; if (far > 5) continue; const r = Math.min(R, 6) * 0.8, a = Math.sin(t.dir), c = Math.cos(t.dir); if (s.kind === 'line' || s.kind === 'arc') l.push(t.x + a * r * 0.5, t.z + c * r * 0.5, t.x + a * r, t.z + c * r); else l.push(t.x, t.z, t.x + r, t.z, t.x - r, t.z, t.x, t.z + r, t.x, t.z - r); } return l; }
  /** 首领战要装进画面的：首领自己，外加长在它身边的头颅。隐身换形时沿用上一刻的位置，镜头不来回收放。 */
  private framed(sim: Sim): readonly Framed[] { const C = sim.cine; if (C) { const b = sim.actors.find((a) => !a.dead && !a.good && !a.hidden && (a.boss || a.tier === 'miniboss') && Math.hypot(a.x - C.x, a.z - C.z) < 2); if (b) return [b]; } const b = sim.actors.find((a) => a.boss?.started && !a.dead); if (!b) return NOBODY; if (b.hidden) return this.rig.foes; const parts = b.def?.radius && b.def.radius > 1.2 ? sim.actors.filter((a) => !a.good && !a.dead && !a.hidden && a !== b && a.def?.id.startsWith('nine_head') && Math.hypot(a.x - b.x, a.z - b.z) < 9) : NOBODY; return [b, ...parts]; }
  /** 屏幕像素 → 地面点与悬停敌人。 */
  pick(sim: Sim, px: number, py: number, out: { x: number; z: number; hover: number }): void {
    const ray = this.rig.screenRay((px / (this.box.w || innerWidth)) * 2 - 1, 1 - (py / (this.box.h || innerHeight)) * 2); this.rig.ground(ray, (x, z) => sim.map.height(x, z), out); let best = 0, bs = 1; const o = ray.origin, d = ray.direction;
    for (const a of sim.actors) { if (a.dead || a.good || a.hidden || Math.abs(a.x - out.x) > 5 || Math.abs(a.z - out.z) > 6) continue; const gy = sim.map.height(a.x, a.z) + a.y; for (let i = 0; i < 4; i++) { this.dir.set(a.x - o.x, gy + a.height * (0.12 + i * 0.27) - o.y, a.z - o.z); const t = this.dir.dot(d); const dist = Math.sqrt(Math.max(0, this.dir.lengthSq() - t * t)) / (a.radius + 0.28); if (dist < bs) { bs = dist; best = a.id; } } } out.hover = best;
  }
}
export { assets };
