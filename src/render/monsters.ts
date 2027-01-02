import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { Actor } from '../sim/actor';
import type { Sim } from '../sim/sim';
import { DB } from '../data/registry';
import type { MonsterDef } from '../data/types/monsters';
import { angDiff, wrap } from '../core/math';
import { assets } from './assets';
import { U } from './globals';
import { placeholderModel } from './placeholder';
import { Crowd, type BakedClip } from './crowd';
import { clipTime } from './hero';
import { corpseFade, inWay, VEIL } from './clear';
import type { Fx } from './fx/system';
import { drawLinks } from './fx/recipes/monsters';
import { drawAct2 } from './fx/recipes/act2';
import { EL, Necks, lungeOf } from './necks';

interface Anim { key: string; clip: BakedClip | null; t: number; old: number; blend: number; fade: number; frame: number; flash: number; seen: number; alt: number; spawn: number; seed: number; push: number; bump: number; fly: number; /** 挡着主角，隐去几成 */ veil: number }
/** 小头目的专属模型还没到位时，借原怪的身子（个头由 tier 放大），不露占位体 */
/** 一区至多预载的怪种，平板显存有限；名单按登场把握排序，排在后面的临场再载 */
const CAST_MAX = 16;
/** 冒牌的你：model 写 hero_self，照主角这一派的模样与穿戴画，衣裳染成暗红。小头目、镇民都能用 */
let self = 'sword'; const DYE = new THREE.Color(0xd86a72);
const bodyOf = (id: string): string => (id.startsWith('self_') ? 'hero_' + id.slice(5) : id);
/** 主角的模子要留着自己用：另拷一具，带上眼下的穿戴 */
const copyOf = (id: string, src: THREE.Object3D): THREE.Group => { const g = SkeletonUtils.clone(src) as THREE.Group, shells: THREE.Object3D[] = []; g.traverse((o) => { if (/_(line|ghost)$/.test(o.name)) shells.push(o); }); for (const o of shells) o.removeFromParent(); /* 主角自带的描边壳与剪影壳不是衣裳，一起拷来会糊成一片白 */ if (id.startsWith('self_')) g.traverse((o) => { const k = o as THREE.Mesh; if (!k.isMesh) return; const dye = (m: THREE.Material): THREE.Material => { const c = m.clone() as THREE.MeshStandardMaterial; c.color?.multiply(DYE); return c; }; k.material = Array.isArray(k.material) ? k.material.map(dye) : dye(k.material); }); return g; };
const modelId = (d: MonsterDef): string => { if (d.model === 'hero_self') return 'self_' + self; const id = d.model ?? d.id; if (id.startsWith('self_')) return id; return d.base && !assets.has(id) && assets.has(d.base) ? d.base : id; };
const FORMS: Record<string, string[]> = { boss_corpse_immortal: ['_b', '_c'], boss_wuxiang: ['_b', '_c'], bandit_blade: ['_f'], nine_head_water: ['_b', '_c'], nine_head_fire: ['_b', '_c'], nine_head_poison: ['_b', '_c'] };
/** 模型没有该剪辑时的近义动作，再没有才退到 attack1 */
const ALT: Record<string, string> = { thrust: 'attack2', cast_slam: 'attack1', cast_up: 'special', channel: 'special', cast_point: 'attack2', leap: 'special', charge: 'special', spin: 'attack2' };
const HEART = new THREE.Color(0x5a2a90), SELF = new THREE.Color(0xe02c3c), RANGE = 25, BLUE = new THREE.Color(0x4f8cff), GOLD = new THREE.Color(0xffa63a), GOOD = new THREE.Color(0x6fd8c0), STONE = new THREE.Color(0x77756c), tmp = new THREE.Color(), VARY = [0x2a2018, 0x8a6a48, 0x3c4a58, 0x6a7058].map((c) => new THREE.Color(c));
/** 所有非主角角色：按模型归入 Crowd，每种 1–2 个 draw call。 */
export class Monsters {
  readonly group = new THREE.Group(); private crowds = new Map<string, Crowd>(); private loading = new Map<string, Promise<void>>(); private anims = new Map<number, Anim>(); private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private UP = new THREE.Vector3(0, 1, 0); private FWD = new THREE.Vector3(0, 0, 1); private ax = new THREE.Vector3(); hover = 0; visible = 0; /** 镜头在哪：看谁挡着主角 */ readonly eye = new THREE.Vector3(0, 1e6, 0);
  /** 进区前预载；缺模型用占位体，保证不出现空气怪。 */
  async preload(cast: readonly MonsterDef[]): Promise<void> { await Promise.all(cast.slice(0, CAST_MAX).map(async (d) => { const id = modelId(d); await this.load(d.id, d, id); await Promise.all((FORMS[id] ?? []).filter((x) => assets.has(id + x)).map((x) => this.load(d.id, d, id + x))); })); }
  /** 换了人，这一派的随从、心魔与冒牌货补进来：分帧烘好再放上场 */
  async fill(cast: readonly MonsterDef[]): Promise<void> { this.mirrored = ''; for (const d of cast.slice(0, CAST_MAX)) { const id = modelId(d); if (this.crowds.has(id) || this.loading.has(id)) continue; const m = await assets.model(bodyOf(id), !bodyOf(id).startsWith('hero_')); if (!m || this.crowds.has(id)) continue; const mine = bodyOf(id).startsWith('hero_'), c = new Crowd(mine ? { ...m, scene: copyOf(id, m.scene) } : m, d.role === 'boss' || mine ? 4 : 110, true); await c.settle(); if (this.crowds.has(id)) { c.dispose(); continue; } this.crowds.set(id, c); this.group.add(c.group); } }
  /** 进区预热：每种怪(含描边、投影)在载入画面底下真画一只，着色器与贴图从此就绪，刷出来时不再顿 */
  warm(x: number, y: number, z: number): void { this.m.makeTranslation(x, y, z); for (const c of this.crowds.values()) { if (!c.count) c.push(this.m, 0, 0, 0, 0, 0, 0, 0, null, 0, true); c.end(); } }
  /** 同一定义的多副面孔：Boss 逐阶段蜕壳换形，山贼有男有女 */
  private modelOf(a: Actor, d: MonsterDef): string { const id = modelId(d), F = FORMS[id]; if (!F) return id; if (id.startsWith('nine_head_')) { const x = this.nineForm(a, F); return x && assets.has(id + x) ? id + x : id; } const x = id === 'boss_wuxiang' ? (a.boss?.phase ? F[Math.min(a.boss.phase, 2) - 1]! : '') : F.length > 1 ? (a.status('cicada_wings') ? F[1]! : a.boss?.phase ? F[0]! : '') : a.id & 1 ? F[0]! : ''; return x && assets.has(id + x) ? id + x : id; }
  /** 九婴同属性的三颗头各戴一顶帽子：按长在哪个方位认（40° 一格） */
  private necks = new Necks(); private heads = new Map<number, { c: Crowd; m: THREE.Matrix4; frame: number; el: number; owner: number; seen: number }>(); private falls: { c: Crowd; m: THREE.Matrix4; frame: number; el: number; t: number; vx: number; vz: number; g: number }[] = []; private tickN = 0;
  private byId: ReadonlyMap<number, Actor> | null = null;
  private nineForm(a: Actor, F: string[]): string { const o = this.byId?.get(a.owner); if (!o) return ''; const i = (Math.round(Math.atan2(a.x - o.x, a.z - o.z) / 0.69813) + 9) % 9; return ['', ...F][[0, 0, 0, 1, 1, 1, 2, 2, 2][i]!]!; }
  private load(defId: string, d = DB.monsters.get(defId), id = d ? modelId(d) : defId): Promise<void> { if (!d || this.crowds.has(id)) return Promise.resolve(); let p = this.loading.get(id); if (!p) this.loading.set(id, (p = this.make(id, d).finally(() => this.loading.delete(id)))); return p; }
  private async make(id: string, d: MonsterDef): Promise<void> { const b = bodyOf(id), mine = b.startsWith('hero_'); let m = await assets.model(b, true); if (m && mine) m = { ...m, scene: copyOf(id, m.scene) }; /* 心魔：连同主角眼下的穿戴一起照出来 */ m ??= placeholderModel(id, d.tint ?? 0x777777, d.height, d.mass > 2 ? 1.5 : 1); const c = new Crowd(m, d.role === 'boss' || mine ? 4 : 110); this.crowds.set(id, c); this.group.add(c.group); }
  /** 天劫一起（或冒牌的你醒过来），照主角眼下的穿戴重铸心魔；分帧烘动作，烘好再换上。旧身留着，着色器才不会被回收重编。 */
  private mirrored = ''; private husk: Crowd | null = null;
  private async reflect(defId: string): Promise<void> { const d = DB.monsters.get(defId); if (!d) return; const id = modelId(d), m = await assets.model(bodyOf(id)); if (!m) return this.load(defId); const c = new Crowd({ ...m, scene: copyOf(id, m.scene) }, 4, true); await c.settle(); if (this.mirrored !== defId) { c.dispose(); return; } this.husk?.dispose(); this.husk = this.crowds.get(id) ?? null; if (this.husk) this.husk.group.visible = false; this.crowds.set(id, c); this.group.add(c.group); }
  /** 离区：不在新名单里的怪连同贴图一起放掉，显存才不会越走越满 */
  retain(cast: readonly MonsterDef[]): void { this.husk?.dispose(); this.husk = null; const keep = new Set(cast.slice(0, CAST_MAX).map(modelId)); for (const [k, c] of this.crowds) if (!keep.has(k) && ![...keep].some((b) => FORMS[b]?.some((x) => b + x === k))) { c.dispose(); this.crowds.delete(k); assets.release(k); } this.anims.clear(); }
  update(sim: Sim, al: number, dt: number, fx: Fx): void {
    this.byId = sim.byId; if (!this.necks.group.parent) this.group.add(this.necks.group); this.necks.begin(dt); this.tickN++;
    self = sim.hero.cls; if (this.tickN % 15 === 1) { const m = sim.trial ? 'heart_' + self : sim.actors.some((a) => a.def?.model === 'hero_self' && !a.dead && a.ai?.mode !== 'idle') ? 'mb_double' : ''; if (m !== this.mirrored) { this.mirrored = m; if (m) void this.reflect(m); } } for (const c of this.crowds.values()) c.begin(); this.visible = 0; const P = sim.player; const list = sim.actors; for (let pass = 0; pass < 2; pass++) for (const a of list) if (a !== P && a.dead === (pass === 1)) this.one(sim, a, al, dt, fx);
    drawLinks(fx, sim, dt); drawAct2(fx, sim, dt); this.severed(sim, dt, fx); this.necks.end(); for (const c of this.crowds.values()) c.end(); if (this.anims.size > 400) for (const k of this.anims.keys()) if (!sim.byId.has(k)) this.anims.delete(k);
  }
  /** 九婴：颈子从摇篮沿里钻出来接到头后；断颈先抽搐再砸到地上 */
  private neck(sim: Sim, a: Actor, c: Crowd, n: Anim, dt: number): void {
    const b = sim.byId.get(a.owner); if (!b || b.dead) return; const dir = Math.atan2(a.x - b.x, a.z - b.z), sx = Math.sin(dir), cz = Math.cos(dir), stump = a.defId === 'nine_stump', R = ROOT.set(b.x + sx * 1.62, sim.map.height(b.x, b.z) + 1.0, b.z + cz * 1.38);
    if (stump) { const t = (a.ai?.mem.regrow ?? 0) * 7.5, d = DROP(t); TIP.set(this.p.x, this.p.y + 0.55, this.p.z); BK.set(-sx, d < 1 ? 0.6 * (1 - d) : 0.1, -cz); this.necks.put(a.id, 3, R, TIP, BK, n.flash, 0.75 + Math.max(0, t / 7.5 - 0.6), Math.exp(-t * 2.2) * 1.6 + (t > 5 ? (t - 5) * 0.14 : 0), Math.min(1, d), dt); return; }
    c.onHead(AT, n.frame, n.old, n.blend, TIP).applyMatrix4(this.m); c.onHead(AT2, n.frame, n.old, n.blend, BK).applyMatrix4(this.m).sub(TIP).normalize(); const el = EL[a.defId.slice(10)] ?? 0; this.necks.put(a.id, el, R, TIP, BK, n.flash, 0, 0, 0, dt);
    let h = this.heads.get(a.id); if (!h) this.heads.set(a.id, (h = { c, m: new THREE.Matrix4(), frame: 0, el, owner: a.owner, seen: 0 })); h.c = c; h.m.copy(this.m); h.frame = n.frame; h.seen = this.tickN;
  }
  /** 被斩下的头：翻着跟头落地、滚一下，烧成烬；断口撒棉絮和彩带 */
  private severed(sim: Sim, dt: number, fx: Fx): void {
    for (const [id, h] of this.heads) if (h.seen !== this.tickN) { this.heads.delete(id); const b = sim.byId.get(h.owner); if (!b || b.dead || this.falls.length > 8 || h.seen !== this.tickN - 1) continue; const e = h.m.elements, dx = e[12]! - b.x, dz = e[14]! - b.z, L = Math.hypot(dx, dz) || 1; if (L < 14) this.falls.push({ ...h, t: 0, vx: (dx / L) * 3.4, vz: (dz / L) * 3.4, g: 0 }); }
    for (let i = this.falls.length; i--;) { const f = this.falls[i]!; f.t += dt; const t = f.t; if (t > 1.9) { this.falls.splice(i, 1); continue; } const T = 0.62, a = Math.min(1, t / T), y = a < 1 ? 2.2 * Math.sin(a * 2.2) - 1.0 * a * a * 0.8 : -0.85 + Math.abs(Math.sin((t - T) * 7)) * 0.4 * Math.exp(-(t - T) * 5), d = a + (1 - Math.exp(-Math.max(0, t - T) * 3)) * 0.35, L = Math.hypot(f.vx, f.vz) || 1; this.ax.set(f.vz / L, 0, -f.vx / L); FM.copy(f.m); const e = FM.elements, X = e[12]! + f.vx * d * T, Y = e[13]! + y, Z = e[14]! + f.vz * d * T; e[12] = e[13] = e[14] = 0; F2.makeRotationAxis(this.ax, d * 4.6); PV.makeTranslation(0, -1.44 * 1.65, 0); FM.premultiply(F2).multiply(PV); e[12] = e[12]! + X; e[13] = e[13]! + Y + 1.44 * 1.65; e[14] = e[14]! + Z; f.c.push(FM, f.frame, f.frame, 0, Math.max(0, 0.8 - t * 5), Math.max(0, (t - 0.9) / 1.0), 1.5, 0.3, null, 0);
      if (Math.random() < dt * 26) fx.emit({ tex: 'ember', x: X, y: Y + 2, z: Z, spread: 0.5, up: [0.6, 2], size: [0.04, 0.09], life: [0.4, 1], color: 0xff8a3a, bright: 3.5 }); }
  }
  private one(sim: Sim, a: Actor, al: number, dt: number, fx: Fx): void {
    const P = sim.player; if (a.hidden || a.deadT > 1e8 || Math.abs(a.x - P.x) > RANGE || Math.abs(a.z - P.z + 2) > RANGE * 0.8) return; if (a.dead && (a.deathStyle === 'shatter' || a.deathStyle === 'burst')) return; const d = a.def; if (!d || d.id === 'snake_arrow' || d.id === 'wx_seal') return; const mid = this.modelOf(a, d), c = this.crowds.get(mid) ?? this.crowds.get(d.model ?? d.id); if (!c || !this.crowds.has(mid)) void this.load(d.id, d, mid); if (!c) return;
    let n = this.anims.get(a.id); if (!n) this.anims.set(a.id, (n = { key: '', clip: null, t: 0, old: 0, blend: 0, fade: 0.1, frame: 0, flash: 0, seen: a.flash, alt: 0, spawn: a.spawnT, seed: (a.id * 0.618) % 1, push: 0, bump: a.bump, fly: 0, veil: 0 }));
    const speed = Math.hypot(a.vx, a.vz), r = a.action, frozen = a.frozen || a.hitstop > 0 ? 0 : 1; let name = 'idle', key = 'idle', fade = 0.16, t = -1, k = 1; const statue = a.ai?.mode === 'ambush' && !a.dead;
    if (statue) { k = 0; n.t = 0; } else if (a.dead) { name = key = 'death'; fade = 0.06; k = a.deathStyle === 'launch' ? 1.5 : 1.15; }
    else if (a.spawnT > 0) { name = key = 'spawn'; n.spawn = Math.max(n.spawn, a.spawnT); }
    else if (r) { name = r.def.anim; key = 'act' + r.uid; fade = 0.1; if (key !== n.key) n.alt++; if (name === 'attack1' && n.alt & 1 && c.clips.has('attack2') && !d.skills?.some((s) => s.action?.anim === 'attack2')) name = 'attack2'; /* attack2 另有所指(吐水/跺脚)时不拿来换花样，否则前摇骗人 */ }
    else if (a.status('nine_open') && c.clips.has('open')) { name = key = 'open'; fade = 0.4; }
    else if ((a.stunned || a.flags.pinned || (a.staggerT > 0 && a.poiseT > 0)) && c.clips.has('stun')) { name = key = 'stun'; fade = 0.12; }
    else if (a.staggerT > 0 || (a.hurtT < 0.18 && !a.elite && speed < 1.5)) { name = 'hit'; key = 'hit' + a.flash + '.' + a.bump; fade = 0.04; }
    else if (speed > 0.35) { name = key = 'run'; k = speed / a.scale; }
    else if (a.kind === 'npc' && Math.hypot(a.x - P.x, a.z - P.z) < 3.4 && c.clips.has('talk')) { name = key = 'talk'; fade = 0.3; }
    const clip = c.clips.get(name) ?? (r ? c.clips.get(ALT[name] ?? 'attack2') : undefined) ?? c.clips.get(r ? 'attack1' : 'idle') ?? c.clips.get('idle')!; if (name === 'run') k /= clip.info.speed ?? 4; if (key !== n.key) { n.old = n.frame; n.blend = n.key ? 1 : 0; n.fade = fade; n.t = clip.info.loop ? n.seed * clip.info.duration : 0; n.key = key; n.clip = clip; }
    const D = clip.info.duration; if (r && !clip.info.loop) t = clipTime(r, D, clip.info.events.hit?.[0]); else if (a.spawnT > 0 && !a.dead) t = D * (1 - a.spawnT / Math.max(0.01, n.spawn)); if (t >= 0) n.t = t; else n.t += dt * k * frozen; n.frame = c.frame(clip, n.t); n.blend = Math.max(0, n.blend - (dt * frozen) / n.fade);
    let x = a.px + (a.x - a.px) * al, z = a.pz + (a.z - a.pz) * al; const nine = d.id.startsWith('nine_') && a.owner && !a.dead ? this.byId?.get(a.owner) : undefined; let drop = 0; if (nine) { if (d.id === 'nine_stump') drop = (1 - DROP((a.ai?.mem.regrow ?? 0) * 7.5)) * 1.9; else { const u = Math.atan2(a.x - nine.x, a.z - nine.z), k = lungeOf(nine.x, nine.z, u); if (k > 0) { x += Math.sin(u) * k * 6.5; z += Math.cos(u) * k * 6.5; drop = -0.55 * k; const c1 = c.clips.get('attack1'); if (c1) n.frame = c.frame(c1, (c1.info.events.hit?.[0] ?? 0.7) - 0.06 + (k < 0.98 ? 0.1 : 0)); } } } const g = sim.map.height(x, z), ay = a.py + (a.y - a.py) * al + this.hover3(n, a, sim.time, dt); let dis = 0; if (a.dead) dis = corpseFade(a); if (dis >= 1) return;
    // 朝向：死亡时转向受击来源，便于向后倒
    let f = wrap(a.pfacing + angDiff(a.pfacing, a.facing) * al); if (a.dead) f = a.facing + angDiff(a.facing, a.deathDir + Math.PI) * Math.min(1, a.deadT * 9); this.q.setFromAxisAngle(this.UP, f); const jit = a.hitstop > 0 ? Math.sin(a.hitstop * 9.7) * 0.045 : 0;
    if (a.dead && a.deathStyle === 'launch' && a.id % 3 === 0 && a.deadT < 0.62) { const w = a.deadT / 0.62; this.ax.set(Math.cos(a.deathDir), 0, -Math.sin(a.deathDir)); this.q2.setFromAxisAngle(this.ax, w * w * (3 - 2 * w) * 6.283); this.q.premultiply(this.q2); }
    // 竹子不是仰倒，是整竿朝受力方向砸下去；翻了的蟹八脚朝天；离水的鱼侧躺着扑腾
    let lift = 0; if (a.dead && a.surface === 'wood') { const w = Math.min(1, a.deadT / 0.36); this.ax.set(Math.cos(a.deathDir), 0, -Math.sin(a.deathDir)); this.q.setFromAxisAngle(this.UP, a.deathDir).premultiply(this.q2.setFromAxisAngle(this.ax, w * w * 1.5)); }
    else if (a.flags.flipped) { const w = Math.min(1, (4.2 - (a.status('flipped')?.t ?? 0)) / 0.25); this.q.multiply(this.q2.setFromAxisAngle(this.FWD, Math.PI * w + Math.sin(sim.time * 13 + n.seed * 9) * 0.12)); lift = a.height * 0.9 * w; }
    else if (a.flags.flopping) { const b = Math.abs(Math.sin(sim.time * 9 + n.seed * 9)); this.q.multiply(this.q2.setFromAxisAngle(this.FWD, 1.45 + Math.sin(sim.time * 18) * 0.25)); lift = 0.25 + b * 0.35; }
    if (a.flash !== n.seen) { n.seen = a.flash; n.flash = a.flashCrit ? 0.95 : 0.6; n.push = 1; } if (a.bump !== n.bump) { n.bump = a.bump; n.push = 1; } n.flash = Math.max(0, n.flash - dt * 8); n.push = Math.max(0, n.push - dt * (a.hitstop > 0 ? 3 : 7)); if (n.push > 0 && !a.dead && a.mass < 100) { const w = n.push * a.hurtF * (a.elite ? 0.13 : 0.36) / Math.max(1, a.mass * 0.6); this.ax.set(Math.cos(a.hurtDir), 0, -Math.sin(a.hurtDir)); this.q.premultiply(this.q2.setFromAxisAngle(this.ax, w)); } /* 朝受力方向一晃 */ const S = a.scale * (a.tier === 'trash' && !a.good ? 0.92 + n.seed * 0.17 : 1), sq = n.push * 0.07;
    this.p.set(x + jit, g + ay + lift + drop - (a.dead && dis > 0 && a.deathStyle !== 'ash' ? dis * 0.25 : 0), z); this.m.compose(this.p, this.q, this.s.set(S * (1 + sq), S * (1 - sq), S * (1 + sq)));
    let tint: THREE.Color | null = null, ta = 0; if (statue) { tint = STONE; ta = 0.55; } else if (a.tier === 'blue') { tint = BLUE; ta = 0.26; } else if (d.model === 'hero_self') { tint = SELF; ta = 0.42; } else if (a.tier === 'gold' || a.tier === 'miniboss') { tint = GOLD; ta = 0.22; } else if (a.form?.startsWith('heart:')) { tint = HEART; ta = 0.55; } else if (a.good) { if (a.owner) { tint = GOOD; ta = 0.5; } else if (a.kind === 'minion' && a.defId === 'last_guard') { tint = GOOD; ta = 0.62; /* 和敌方空甲同一套甲：靠甲色认人 */ } } else if (a.tier === 'trash') { tint = VARY[a.id % VARY.length]!; ta = 0.05 + n.seed * 0.13; } for (const st of a.statuses) if (st.def.tint !== undefined) { tint = tmp.set(st.def.tint); ta = 0.6; } const mark = !a.dead && (this.hover === a.id || (!this.hover && sim.control.lock === a.id)); if (a.dead) ta *= Math.max(0, 1 - a.deadT * 2);
    { const big = !a.dead && !a.good && !statue && (a.radius >= VEIL.radius || a.height >= VEIL.height), on = big && inWay(this.eye, U.uHero.value, x, g + ay, z, a.height, a.radius); n.veil = on ? Math.min(VEIL.most, n.veil + dt * 3.5) : Math.max(0, n.veil - dt * 2.5); if (n.veil > 0 && dis <= 0) dis = -n.veil; }
    c.push(this.m, n.frame, n.old, n.blend, n.flash, dis, a.dead ? 0.3 : a.defId === 'boss_nine_infant' ? 3.2 : 1.5, n.seed, tint, ta, mark); this.visible++; if (nine) this.neck(sim, a, c, n, dt); if (a.dead) { if (a.deathStyle === 'ash' && Math.random() < dt * 30) fx.emit({ tex: 'ember', x, y: g + 0.5, z, spread: 0.5, up: [0.6, 1.8], size: [0.03, 0.07], life: [0.4, 1], color: 0xff7a2a, bright: 4 }); else if (dis > 0 && Math.random() < dt * 14) fx.emit({ tex: 'ember', x, y: g + 0.25, z, spread: a.radius, up: [0.8, 2], size: [0.025, 0.055], life: [0.25, 0.45], color: 0xff9a4a, bright: 3 }); if (a.deadT < 1.2) fx.shadow(x, z, a.radius * 1.5, 0.35 * (1 - a.deadT / 1.2)); return; }
    fx.shadow(x, z, a.radius * 1.55, 0.5 / (1 + ay)); for (const af of a.affixes) { const v = DB.eliteAffixes.get(af)?.fx; if (v) fx.attach.get(v)?.(fx, a, x, g + ay, z, a.height, dt); } this.attach(fx, a, x, g + ay, z, dt);
  }
  /** 状态带来的离地（葛玄同生翼）：倒地、受创时落下来。天生会飞的由 sim 管高度 */
  private hover3(n: Anim, a: Actor, time: number, dt: number): number { const goal = a.dead || a.status('exposed') ? 0 : (a.flags.fly ?? 0); if (!goal && n.fly < 0.01) return 0; n.fly += (goal - n.fly) * Math.min(1, dt * (a.dead ? 9 : 4)); return n.fly * (1 + Math.sin(time * 2.6 + n.seed * 6) * 0.13); }
  attach(fx: Fx, a: Actor, x: number, y: number, z: number, dt: number): void { for (const s of a.statuses) if (s.def.fx) fx.attach.get(s.def.fx)?.(fx, a, x, y, z, a.height, dt); }
}
const AT = new THREE.Vector3(0, 1.47 * 1.65, -0.14 * 1.65), AT2 = new THREE.Vector3(0, 1.47 * 1.65, -1.14 * 1.65), TIP = new THREE.Vector3(), BK = new THREE.Vector3(), ROOT = new THREE.Vector3(), FM = new THREE.Matrix4(), F2 = new THREE.Matrix4(), PV = new THREE.Matrix4();
/** 断颈垂落进度：0.55 秒抽搐悬着，再砸下、弹一下 */
const DROP = (t: number): number => { const k = Math.max(0, t - 0.55) / 0.34; return k < 1 ? k * k : 1 - Math.abs(Math.sin((k - 1) * 3.2)) * 0.12 * Math.exp(-(k - 1) * 2); };
