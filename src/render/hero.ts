import * as THREE from 'three';
import type { Actor, ActionRun } from '../sim/actor';
import type { Sim } from '../sim/sim';
import { lookOf } from '../data/gear';
import { assets, type Model } from './assets';
import { placeholderModel } from './placeholder';
import { HeartFire } from './heartfire';
import { FX_FRAG, GLSL_RIM_UNIFORMS } from './crowd';
import { U } from './globals';
import { DHARMA, GHOST, SUN, addDharma, dressHero, toonFrame, toonify } from './toon';
import type { Fx } from './fx/system';
import { HOVER } from './fx/recipes/forms';
import { angDiff, wrap } from '../core/math';

/** 动作时间 → 剪辑时间：第一条 timeline 对齐剪辑的 hit 事件，两侧各自线性拉伸。 */
export function clipTime(r: ActionRun, dur: number, hit: number | undefined): number {
  const D = r.def.duration, at = r.def.timeline[0]?.at ?? 0; if (hit === undefined || at < 0.04) return Math.min(dur, (r.t / D) * dur);
  return r.t < at ? (r.t / at) * hit : Math.min(dur, hit + ((r.t - at) / Math.max(0.05, D - at)) * (dur - hit));
}
interface Layer { actions: Map<string, THREE.AnimationAction>; cur: THREE.AnimationAction | null; loop: boolean; speed: number }

/** 主角视图：SkinnedMesh + 双层交叉淡化、装备外观、武器拖尾、受击闪白。 */
export class HeroView {
  readonly root = new THREE.Group(); private tilt = new THREE.Group(); private model: Model | null = null; private mixer: THREE.AnimationMixer | null = null; private layers: [Layer, Layer] = [mk(), mk()]; private li = 0; private key = ''; private fade = 1; private fadeT = 0.1; private stepIdx = 0; private runT = 0;
  private fxU = { value: new THREE.Vector4(0, 0, 1, 0) }; private tint = { value: new THREE.Vector4(0, 0, 0, 0) }; private flash = 0; private lastFlash = 0; private weapon: THREE.Object3D | null = null; private weaponId = ''; private tip = new THREE.Vector3(); private base = new THREE.Vector3(); private wTip = new THREE.Vector3(0, 1.02, 0); private wBase = new THREE.Vector3(0, 0.14, 0); private lookKey = ''; private lean = 0; private cls = ''; private toon = false; private sun: THREE.Light | null = null; /** 每个部件实际存在的最高外观档 */ private tierMax: Record<string, number> = {};
  readonly pos = new THREE.Vector3(); facing = 0; private dodgeSmoke = 0; private dip = 0; private rushId = 0; private markId = 0; private markK = 0; private readonly ember = new HeartFire(); /** 法相天地：真的长高 */ private big = 1; /** 雷火天师：离地悬着 */ private hover = 0; ready: Promise<void> = Promise.resolve(); onStep: (x: number, z: number) => void = () => {};
  constructor() { this.root.add(this.tilt); }
  setClass(cls: string): void { if (cls === this.cls) return; this.cls = cls; this.ready = this.load(cls); }
  private async load(cls: string): Promise<void> {
    const m = (await assets.model('hero_' + cls)) ?? placeholderModel('hero_' + cls, 0x6f8f9a, 1.82); if (cls !== this.cls) return; this.tilt.clear(); this.model = m; this.toon = m.info.shade === 'toon'; this.tierMax = {}; this.layers = [mk(), mk()]; this.weaponId = ''; this.lookKey = ''; this.key = '';
    m.scene.traverse((o) => { const p = /^(robe|shoulder|bracer|boots|crown)_t([123])/.exec(o.name); if (p) this.tierMax[p[1]!] = Math.max(this.tierMax[p[1]!] ?? 0, Number(p[2])); }); dressHero(m.scene, this.toon, (x) => this.patch(x)); if (cls === 'monk') addDharma(m.scene); this.tilt.add(m.scene); this.mixer = new THREE.AnimationMixer(m.scene);
    // 本门各档兵器先备在暗处，随加载预热一并送进显卡：战斗中自动换上好兵器时不现载
    const rack = new THREE.Group(); rack.visible = false; this.tilt.add(rack); await Promise.all([1, 2, 3].map(async (t) => { const id = `weapon_${cls}_t${t}`, w = assets.has(id) ? await assets.model(id) : null; if (!w) return; w.scene.traverse((o) => { const k = o as THREE.Mesh; if (k.isMesh) { k.castShadow = true; k.material = this.patch(Array.isArray(k.material) ? k.material[0]! : k.material); } }); rack.add(w.scene); }));
  }
  private patch(src: THREE.Material): THREE.Material { const m = src.clone(), toon = this.toon; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { vFx: this.fxU, vTint: this.tint, uRim: U.uRim, uSun: SUN }); if (toon) s.fragmentShader = toonify(s.fragmentShader); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_RIM_UNIFORMS).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat dn = 1.;' + FX_FRAG); }; m.customProgramCacheKey = () => (toon ? 'herotoon' : 'hero'); return m; }
  private action(l: Layer, name: string): THREE.AnimationAction | null { let a = l.actions.get(name); if (a) return a; const c = this.model!.clips.get(name); if (!c || !this.mixer) return null; a = this.mixer.clipAction(c.clip.clone()); a.setLoop(c.info.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; l.actions.set(name, a); return a; }
  private play(name: string, key: string, fade: number): void {
    if (key === this.key) return; const old = this.layers[this.li]!; const nl = this.layers[1 - this.li]!; const a = this.action(nl, name) ?? this.action(nl, 'attack1') ?? this.action(nl, 'idle'); if (!a) return; nl.cur?.stop(); this.li = 1 - this.li; nl.cur = a; a.reset(); a.play(); a.paused = true; nl.loop = a.loop === THREE.LoopRepeat; nl.speed = 1; this.key = key; this.fade = old.cur ? 0 : 1; this.fadeT = fade;
  }
  /** 依据境界换的外观档切换可见网格与武器。 */
  private async gear(sim: Sim): Promise<void> {
    const w = lookOf(sim.hero.realm), L = { robe: w, shoulder: w, bracer: w, boots: w, crown: w }; const k = JSON.stringify(L) + w; if (k === this.lookKey || !this.model) return; this.lookKey = k;
    this.model.scene.traverse((o) => { const m = /^(robe|shoulder|bracer|boots|crown)_t([123])/.exec(o.name); if (m) o.visible = Math.min(L[m[1] as keyof typeof L], this.tierMax[m[1]!] ?? 3) === Number(m[2]); });
    let wt = w; while (wt > 1 && !assets.has(`weapon_${this.cls}_t${wt}`)) wt--; const id = `weapon_${this.cls}_t${wt}`; if (id === this.weaponId) return; this.weaponId = id; const wm = await assets.model(id); if (this.weaponId !== id || !this.model) return; const hand = this.model.scene.getObjectByName('hand_r'); if (!hand) return; this.weapon?.removeFromParent();
    if (wm) { this.weapon = wm.scene; if (wm.info.tip) this.wTip.set(...wm.info.tip); if (wm.info.base) this.wBase.set(...wm.info.base); wm.scene.traverse((o) => { const s = o as THREE.Mesh; if (s.isMesh && !s.userData.fx) { s.userData.fx = true; s.castShadow = true; s.frustumCulled = false; s.renderOrder = GHOST.hero; s.material = this.patch(Array.isArray(s.material) ? s.material[0]! : s.material); } }); hand.add(wm.scene); }
  }
  update(sim: Sim, al: number, dt: number, fx: Fx): void {
    const a = sim.player, map = sim.map; this.setClass(a.defId); if (!this.sun) this.sun = (this.root.parent?.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.Light) ?? null; toonFrame(this.sun?.intensity ?? 0); const x = a.px + (a.x - a.px) * al, z = a.pz + (a.z - a.pz) * al, y = map.height(x, z); this.pos.set(x, y, z); if (!this.model || !this.mixer) return; void this.gear(sim);
    this.facing = wrap(a.pfacing + angDiff(a.pfacing, a.facing) * al); const speed = Math.hypot(a.vx, a.vz), stop = a.hitstop > 0 ? 0 : 1, r = a.action; const clips = this.model.clips; let t = -1; const cur = (): Layer => this.layers[this.li]!;
    if (a.dead) { this.play('death', 'death', 0.08); cur().speed = 1; }
    else if (a.dash?.visual === 'dodge') { this.play('dodge', 'dodge' + Math.round((sim.time - a.dash.t) * 10), 0.04); t = Math.min(1, a.dash.t / a.dash.time) * (clips.get('dodge')?.info.duration ?? 0.4) * 0.9; }
    else if (r?.rush) { this.play('run', 'rush' + r.uid, 0.05); cur().speed = 2.2; }
    else if (r) { const c = clips.get(r.def.anim); this.play(r.def.anim, 'act' + r.uid, r.stage ? 0.06 : 0.07); if (c?.info.loop && r.def.anim !== 'charge') cur().speed = r.def.anim === 'spin' ? 1.4 : 1; else if (r.def.anim === 'charge') { if (r.charging || !r.released) cur().speed = 1; else { this.play('thrust', 'chg' + r.uid, 0.04); t = clipTime(r, clips.get('thrust')?.info.duration ?? 0.5, clips.get('thrust')?.info.events.hit?.[0]); } } else if (c) t = clipTime(r, c.info.duration, c.info.events.hit?.[0]); }
    else if (a.stunned) { this.play('stun', 'stun', 0.12); cur().speed = 1; } else if (a.staggerT > 0) { this.play('hit', 'hit' + a.flash, 0.05); cur().speed = 1; }
    else if (speed > 0.6 && !a.status('form_talisman')) { this.play('run', 'run', 0.09); const c = clips.get('run')!; cur().speed = speed / (c.info.speed ?? 5.4); this.runT += dt * cur().speed; const ev = c.info.events.step ?? [0.1, 0.4], D = c.info.duration, ph = this.runT % D, i = ph < ev[0]! ? 0 : ph < (ev[1] ?? D) ? 1 : 0; if (i !== this.stepIdx) { this.stepIdx = i; this.onStep(x, z); } }
    else { const n = sim.combatT > 0 ? 'idle_combat' : 'idle'; this.play(n, n, 0.16); cur().speed = 1; }
    const L = cur(), O = this.layers[1 - this.li]!; this.fade = Math.min(1, this.fade + dt / this.fadeT); const k = this.fade * this.fade * (3 - 2 * this.fade); if (L.cur) { const D = L.cur.getClip().duration; if (t >= 0) L.cur.time = t; else { const n = L.cur.time + dt * L.speed * stop; L.cur.time = L.loop ? n % D : Math.min(D, n); } L.cur.setEffectiveWeight(k); if (this.key === 'run') this.runT = L.cur.time; } if (O.cur) { if (k >= 1) { O.cur.stop(); O.cur = null; } else { if (O.loop) O.cur.time = (O.cur.time + dt * O.speed) % O.cur.getClip().duration; O.cur.setEffectiveWeight(1 - k); } } this.mixer.update(0);
    const ay = (a.py + (a.y - a.py) * al) * (a.dash?.visual === 'leap' || r?.def.anim === 'leap' ? 0.76 : 1); this.hover += ((a.status('form_talisman') ? 1 : 0) - this.hover) * Math.min(1, dt * 6); this.root.position.set(x, y + ay + this.hover * (HOVER + Math.sin(fx.time * 2.2) * 0.07), z); this.big += ((a.status('form_avatar') ? 1.8 : 1) - this.big) * Math.min(1, dt * 7); const gut = !!a.flags.swallowed; this.root.scale.setScalar(this.big * (gut ? 0.62 : 1)); /* 被吞在肚里：人缩着，只透出剪影，好知道自己在哪 */ DHARMA.foot.value.set(x, y + ay, z - 1.1, Math.max(0, (this.big - 1) / 0.8)); DHARMA.from.value.set(x, y + ay, z); DHARMA.mat.visible = this.cls === 'monk' && this.big > 1.02; this.root.rotation.y = this.facing; const turn = angDiff(a.pfacing, a.facing) * 60; this.lean += (THREE.MathUtils.clamp(-turn * 0.03, -0.16, 0.16) * Math.min(1, speed / 5) - this.lean) * Math.min(1, dt * 9); this.tilt.rotation.z = this.lean; this.dip += ((r?.rush ? 0.34 : speed > 0.6 && this.hover > 0.5 ? 0.26 : 0) - this.dip) * Math.min(1, dt * 22); this.tilt.rotation.x = this.dip;
    if (a.flash !== this.lastFlash) { this.lastFlash = a.flash; this.flash = 0.6; } this.flash = Math.max(0, this.flash - dt * 5); const inv = a.dash?.visual === 'dodge' ? 0.4 : a.dash?.iframe || (a.invuln > 0.2 && !a.dead) ? 0.12 : 0; this.fxU.value.set(this.flash * 0.6, 0, 1.35 + inv, 0); this.tint.value.set(0.45, 0.75, 1, 0.04 + inv * 0.35);
    // 剑身拖尾
    if (this.weapon) { this.weapon.updateWorldMatrix(true, false); this.base.copy(this.wBase).applyMatrix4(this.weapon.matrixWorld); this.tip.copy(this.wTip).applyMatrix4(this.weapon.matrixWorld); const at = r?.def.timeline[0]?.at ?? 0; fx.ribbon.on = !!r && r.def.anim !== 'channel' && r.t > at - 0.12 && r.t < at + 0.16; const hot = sim.player.status('sw_riposte'); fx.ribbon.color = hot ? 0xffd070 : r?.skill?.color ?? 0x9fdcff; if (hot && !a.hidden) { /* 回锋可出：整条剑身亮成金白，快灭时闪两下 */ const k = hot.t < 0.6 ? 0.55 + 0.45 * Math.cos(hot.t * 21) : 1; for (let i = 0; i <= 9; i++) { const u = i / 9, X = this.base.x + (this.tip.x - this.base.x) * u, Y = this.base.y + (this.tip.y - this.base.y) * u, Z = this.base.z + (this.tip.z - this.base.z) * u; fx.sprite('glow', X, Y, Z, 0.5, 0xffb030, 0.75 * k, 1.9, 1); fx.sprite('glow', X, Y, Z, 0.18, 0xfffbe6, k, 2.4, 1); } fx.sprite('flare', this.tip.x, this.tip.y, this.tip.z, 0.75 + 0.15 * Math.sin(hot.t * 14), 0xffe08a, k, 2, 0.8, hot.t * 2); /* 剑收在身后也看得见：脚下换金圈，身侧起金星 */ fx.footRing(x, z, 0.95, 0xffc23c, 0.95 * k); if (Math.random() < dt * 45) { const g = Math.random() * 6.283; fx.emit({ tex: 'ember', x: x + Math.sin(g) * 0.75, y: y + 0.1 + Math.random() * 0.8, z: z + Math.cos(g) * 0.75, up: [1.4, 2.6], size: [0.05, 0.09], life: [0.35, 0.6], color: 0xffc040, bright: 2.6 }); } } } else fx.ribbon.on = false; fx.ribbon.update(this.base, this.tip, dt);
    if (a.dash && a.dash.visual !== 'leap' && (this.dodgeSmoke -= dt) < 0) { this.dodgeSmoke = 0.018; fx.emit({ tex: 'ink', n: 1, x, y: y + 0.9, z, spread: 0.35, size: [0.35, 0.7], life: [0.2, 0.42], color: 0x0b1117, add: 0, alpha: 0.75, grow: 0.5 }); fx.emit({ tex: 'glow', n: 1, x, y: y + 0.9, z, spread: 0.3, size: [0.3, 0.5], life: [0.12, 0.25], color: 0x4f9fd8, alpha: 0.4 }); }
    // 冲近：起步一脚扬尘，身后两缕淡风，比身法轻得多
    if (r?.rush) { const d = this.facing, sx = -Math.sin(d), sz = -Math.cos(d); if (this.rushId !== r.uid) { this.rushId = r.uid; fx.emit({ tex: 'smoke', n: 5, x, y: y + 0.12, z, spread: 0.2, dir: d + Math.PI, cone: 0.9, speed: [1.5, 3.5], drag: 3, size: [0.2, 0.4], grow: 0.8, life: [0.25, 0.45], color: 0xd2cdbd, add: 0.2, alpha: 0.5 }); }
      if ((this.dodgeSmoke -= dt) < 0) { this.dodgeSmoke = 0.02; for (const [h, k] of [[1.2, 0.3], [0.8, -0.34], [0.35, 0.12]] as const) fx.emit({ tex: 'glow', x: x + sx * 0.8 + sz * k, y: y + h, z: z + sz * 0.8 - sx * k, spread: 0.08, dir: d + Math.PI, cone: 0.06, speed: [3, 5], size: [0.09, 0.15], stretch: 0.14, life: [0.18, 0.28], color: 0x4f8f92, add: 0, alpha: 0.6 }); } }
    // 当前目标脚下的淡圈，换人时轻轻收一下
    const T = sim.byId.get(sim.control.mark), M = T && !T.dead && !T.hidden && !T.good ? T : null; if ((M?.id ?? 0) !== this.markId) { this.markId = M?.id ?? 0; this.markK = 0; } if (M) { this.markK = Math.min(1, this.markK + dt * 6); const k = 1 - (1 - this.markK) ** 2; fx.footRing(M.px + (M.x - M.px) * al, M.pz + (M.z - M.pz) * al, Math.max(0.6, M.radius * 1.35) * (1.45 - 0.45 * k), 0xffe9b8, 0.5 * k); }
    if (!a.dead) fx.footRing(x, z, 0.62, 0x86c4e8, 0.3); fx.shadow(x, z, 0.62, 0.5 / (1 + ay * 0.5)); this.root.visible = !a.hidden; if (this.root.visible && !gut && !a.dead) this.ember.draw(fx, sim, x, y, z, dt);
  }
}
const mk = (): Layer => ({ actions: new Map(), cur: null, loop: false, speed: 1 });
