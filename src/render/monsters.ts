import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { Actor } from '../sim/actor';
import type { Sim } from '../sim/sim';
import { DB } from '../data/registry';
import type { MonsterDef } from '../data/types/monsters';
import { angDiff, wrap } from '../core/math';
import { assets } from './assets';
import { placeholderModel } from './placeholder';
import { Crowd, type BakedClip } from './crowd';
import { clipTime } from './hero';
import type { Fx } from './fx/system';
import { drawLinks } from './fx/recipes/monsters';
import { drawAct2 } from './fx/recipes/act2';

interface Anim { key: string; clip: BakedClip | null; t: number; old: number; blend: number; fade: number; frame: number; flash: number; seen: number; alt: number; spawn: number; seed: number; push: number; fly: number }
/** 小头目的专属模型还没到位时，借原怪的身子（个头由 tier 放大），不露占位体 */
const modelId = (d: MonsterDef): string => { const id = d.model ?? d.id; return d.base && !assets.has(id) && assets.has(d.base) ? d.base : id; };
const FORMS: Record<string, string[]> = { boss_corpse_immortal: ['_b', '_c'], bandit_blade: ['_f'], nine_head_water: ['_b', '_c'], nine_head_fire: ['_b', '_c'], nine_head_poison: ['_b', '_c'] };
/** 模型没有该剪辑时的近义动作，再没有才退到 attack1 */
const ALT: Record<string, string> = { thrust: 'attack2', cast_slam: 'attack1', cast_up: 'special', channel: 'special', cast_point: 'attack2', leap: 'special', charge: 'special', spin: 'attack2' };
const HEART = new THREE.Color(0x5a2a90), RANGE = 25, BLUE = new THREE.Color(0x4f8cff), GOLD = new THREE.Color(0xffa63a), GOOD = new THREE.Color(0x6fd8c0), STONE = new THREE.Color(0x77756c), tmp = new THREE.Color(), VARY = [0x2a2018, 0x8a6a48, 0x3c4a58, 0x6a7058].map((c) => new THREE.Color(c));
/** 所有非主角角色：按模型归入 Crowd，每种 1–2 个 draw call。 */
export class Monsters {
  readonly group = new THREE.Group(); private crowds = new Map<string, Crowd>(); private loading = new Set<string>(); private anims = new Map<number, Anim>(); private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private UP = new THREE.Vector3(0, 1, 0); private FWD = new THREE.Vector3(0, 0, 1); private ax = new THREE.Vector3(); hover = 0; visible = 0;
  /** 进区前预载；缺模型用占位体，保证不出现空气怪。 */
  async preload(ids: Iterable<string>): Promise<void> { await Promise.all([...new Set(ids)].map(async (i) => { const d = DB.monsters.get(i), id = d && modelId(d); await this.load(i); if (id) await Promise.all((FORMS[id] ?? []).filter((x) => assets.has(id + x)).map((x) => this.load(i, d, id + x))); })); }
  /** 同一定义的多副面孔：Boss 逐阶段蜕壳换形，山贼有男有女 */
  private modelOf(a: Actor, d: MonsterDef): string { const id = modelId(d), F = FORMS[id]; if (!F) return id; if (id.startsWith('nine_head_')) { const x = this.nineForm(a, F); return x && assets.has(id + x) ? id + x : id; } const x = F.length > 1 ? (a.status('cicada_wings') ? F[1]! : a.boss?.phase ? F[0]! : '') : a.id & 1 ? F[0]! : ''; return x && assets.has(id + x) ? id + x : id; }
  /** 九婴同属性的三颗头各戴一顶帽子：按长在哪个方位认（40° 一格） */
  private byId: ReadonlyMap<number, Actor> | null = null;
  private nineForm(a: Actor, F: string[]): string { const o = this.byId?.get(a.owner); if (!o) return ''; const i = (Math.round(Math.atan2(a.x - o.x, a.z - o.z) / 0.69813) + 9) % 9; return ['', ...F][[0, 0, 0, 1, 1, 1, 2, 2, 2][i]!]!; }
  private async load(defId: string, d = DB.monsters.get(defId), id = d ? modelId(d) : defId): Promise<void> { if (!d) return; if (this.crowds.has(id) || this.loading.has(id)) return; this.loading.add(id); let m = await assets.model(id); if (m && id.startsWith('hero_')) m = { ...m, scene: SkeletonUtils.clone(m.scene) as THREE.Group }; /* 心魔：连同主角眼下的穿戴一起照出来 */ m ??= placeholderModel(id, d.tint ?? 0x777777, d.height, d.mass > 2 ? 1.5 : 1); const c = new Crowd(m, d.role === 'boss' ? 4 : 110); this.crowds.set(id, c); this.group.add(c.group); }
  retain(ids: Iterable<string>): void { const keep = new Set([...ids].map((i) => { const d = DB.monsters.get(i); return d ? modelId(d) : i; })); for (const [k, c] of this.crowds) if (!keep.has(k) && ![...keep].some((b) => FORMS[b]?.some((x) => b + x === k))) { c.dispose(); this.crowds.delete(k); this.loading.delete(k); } this.anims.clear(); }
  update(sim: Sim, al: number, dt: number, fx: Fx): void {
    this.byId = sim.byId;
    if (sim.trial) void this.load('heart_' + sim.hero.cls); for (const c of this.crowds.values()) c.begin(); this.visible = 0; const P = sim.player; const list = sim.actors; for (let pass = 0; pass < 2; pass++) for (const a of list) if (a !== P && a.dead === (pass === 1)) this.one(sim, a, al, dt, fx);
    drawLinks(fx, sim, dt); drawAct2(fx, sim, dt); for (const c of this.crowds.values()) c.end(); if (this.anims.size > 400) for (const k of this.anims.keys()) if (!sim.byId.has(k)) this.anims.delete(k);
  }
  private one(sim: Sim, a: Actor, al: number, dt: number, fx: Fx): void {
    const P = sim.player; if (a.hidden || a.deadT > 1e8 || Math.abs(a.x - P.x) > RANGE || Math.abs(a.z - P.z + 2) > RANGE * 0.8) return; if (a.dead && (a.deathStyle === 'shatter' || a.deathStyle === 'burst')) return; const d = a.def; if (!d || d.id === 'snake_arrow') return; const mid = this.modelOf(a, d), c = this.crowds.get(mid) ?? this.crowds.get(d.model ?? d.id); if (!c || !this.crowds.has(mid)) void this.load(d.id, d, mid); if (!c) return;
    let n = this.anims.get(a.id); if (!n) this.anims.set(a.id, (n = { key: '', clip: null, t: 0, old: 0, blend: 0, fade: 0.1, frame: 0, flash: 0, seen: a.flash, alt: 0, spawn: a.spawnT, seed: (a.id * 0.618) % 1, push: 0, fly: 0 }));
    const speed = Math.hypot(a.vx, a.vz), r = a.action, frozen = a.frozen || a.hitstop > 0 ? 0 : 1; let name = 'idle', key = 'idle', fade = 0.16, t = -1, k = 1; const statue = a.ai?.mode === 'ambush' && !a.dead;
    if (statue) { k = 0; n.t = 0; } else if (a.dead) { name = key = 'death'; fade = 0.06; k = a.deathStyle === 'launch' ? 1.5 : 1.15; }
    else if (a.spawnT > 0) { name = key = 'spawn'; n.spawn = Math.max(n.spawn, a.spawnT); }
    else if (r) { name = r.def.anim; key = 'act' + r.uid; fade = 0.1; if (key !== n.key) n.alt++; if (name === 'attack1' && n.alt & 1 && c.clips.has('attack2') && !d.skills?.some((s) => s.action?.anim === 'attack2')) name = 'attack2'; /* attack2 另有所指(吐水/跺脚)时不拿来换花样，否则前摇骗人 */ }
    else if (a.status('nine_open') && c.clips.has('open')) { name = key = 'open'; fade = 0.4; }
    else if (a.stunned && c.clips.has('stun')) { name = key = 'stun'; fade = 0.12; }
    else if (a.staggerT > 0 || (a.hurtT < 0.18 && !a.elite && speed < 1.5)) { name = 'hit'; key = 'hit' + (a.staggerT > 0 ? 's' : a.flash); fade = 0.04; }
    else if (speed > 0.35) { name = key = 'run'; k = speed / a.scale; }
    else if (a.kind === 'npc' && Math.hypot(a.x - P.x, a.z - P.z) < 3.4 && c.clips.has('talk')) { name = key = 'talk'; fade = 0.3; }
    const clip = c.clips.get(name) ?? (r ? c.clips.get(ALT[name] ?? 'attack2') : undefined) ?? c.clips.get(r ? 'attack1' : 'idle') ?? c.clips.get('idle')!; if (name === 'run') k /= clip.info.speed ?? 4; if (key !== n.key) { n.old = n.frame; n.blend = n.key ? 1 : 0; n.fade = fade; n.t = clip.info.loop ? n.seed * clip.info.duration : 0; n.key = key; n.clip = clip; }
    const D = clip.info.duration; if (r && !clip.info.loop) t = clipTime(r, D, clip.info.events.hit?.[0]); else if (a.spawnT > 0 && !a.dead) t = D * (1 - a.spawnT / Math.max(0.01, n.spawn)); if (t >= 0) n.t = t; else n.t += dt * k * frozen; n.frame = c.frame(clip, n.t); n.blend = Math.max(0, n.blend - (dt * frozen) / n.fade);
    const x = a.px + (a.x - a.px) * al, z = a.pz + (a.z - a.pz) * al, g = sim.map.height(x, z), ay = a.py + (a.y - a.py) * al + this.hover3(n, a, sim.time, dt); let dis = 0; if (a.dead) dis = a.deathStyle === 'ash' ? Math.min(1, a.deadT / 1.1) : a.corpse && a.deadT < 9 ? 0 : Math.min(1, (a.deadT - (a.corpse ? 9 : 1.4)) / 2.4); if (dis >= 1) return; dis = Math.max(0, dis);
    // 朝向：死亡时转向受击来源，便于向后倒
    let f = wrap(a.pfacing + angDiff(a.pfacing, a.facing) * al); if (a.dead) f = a.facing + angDiff(a.facing, a.deathDir + Math.PI) * Math.min(1, a.deadT * 9); this.q.setFromAxisAngle(this.UP, f); const jit = a.hitstop > 0 ? Math.sin(a.hitstop * 9.7) * 0.045 : 0;
    if (a.dead && a.deathStyle === 'launch' && a.id % 3 === 0 && a.deadT < 0.62) { const w = a.deadT / 0.62; this.ax.set(Math.cos(a.deathDir), 0, -Math.sin(a.deathDir)); this.q2.setFromAxisAngle(this.ax, w * w * (3 - 2 * w) * 6.283); this.q.premultiply(this.q2); }
    // 竹子不是仰倒，是整竿朝受力方向砸下去；翻了的蟹八脚朝天；离水的鱼侧躺着扑腾
    let lift = 0; if (a.dead && a.surface === 'wood') { const w = Math.min(1, a.deadT / 0.36); this.ax.set(Math.cos(a.deathDir), 0, -Math.sin(a.deathDir)); this.q.setFromAxisAngle(this.UP, a.deathDir).premultiply(this.q2.setFromAxisAngle(this.ax, w * w * 1.5)); }
    else if (a.flags.flipped) { const w = Math.min(1, (4.2 - (a.status('flipped')?.t ?? 0)) / 0.25); this.q.multiply(this.q2.setFromAxisAngle(this.FWD, Math.PI * w + Math.sin(sim.time * 13 + n.seed * 9) * 0.12)); lift = a.height * 0.9 * w; }
    else if (a.flags.flopping) { const b = Math.abs(Math.sin(sim.time * 9 + n.seed * 9)); this.q.multiply(this.q2.setFromAxisAngle(this.FWD, 1.45 + Math.sin(sim.time * 18) * 0.25)); lift = 0.25 + b * 0.35; }
    if (a.flash !== n.seen) { n.seen = a.flash; n.flash = a.flashCrit ? 0.95 : 0.6; n.push = 1; } n.flash = Math.max(0, n.flash - dt * 8); n.push = Math.max(0, n.push - dt * 9); const S = a.scale * (a.tier === 'trash' && !a.good ? 0.92 + n.seed * 0.17 : 1), sq = n.push * 0.07;
    this.p.set(x + jit, g + ay + lift - (a.dead && dis > 0 && a.deathStyle !== 'ash' ? dis * 0.25 : 0), z); this.m.compose(this.p, this.q, this.s.set(S * (1 + sq), S * (1 - sq), S * (1 + sq)));
    let tint: THREE.Color | null = null, ta = 0; if (statue) { tint = STONE; ta = 0.55; } else if (a.tier === 'blue') { tint = BLUE; ta = 0.26; } else if (a.tier === 'gold' || a.tier === 'miniboss') { tint = GOLD; ta = 0.22; } else if (a.form?.startsWith('heart:')) { tint = HEART; ta = 0.55; } else if (a.good) { if (a.owner) { tint = GOOD; ta = 0.5; } } else if (a.tier === 'trash') { tint = VARY[a.id % VARY.length]!; ta = 0.05 + n.seed * 0.13; } for (const st of a.statuses) if (st.def.tint !== undefined) { tint = tmp.set(st.def.tint); ta = 0.6; } const mark = !a.dead && (this.hover === a.id || (!this.hover && sim.control.lock === a.id)); if (a.dead) ta *= Math.max(0, 1 - a.deadT * 2);
    c.push(this.m, n.frame, n.old, n.blend, n.flash, dis, a.dead ? 0.3 : 1.5, n.seed, tint, ta, mark); this.visible++; if (a.dead) { if (a.deathStyle === 'ash' && Math.random() < dt * 30) fx.emit({ tex: 'ember', x, y: g + 0.5, z, spread: 0.5, up: [0.6, 1.8], size: [0.03, 0.07], life: [0.4, 1], color: 0xff7a2a, bright: 4 }); if (a.deadT < 1.2) fx.shadow(x, z, a.radius * 1.5, 0.35 * (1 - a.deadT / 1.2)); return; }
    fx.shadow(x, z, a.radius * 1.55, 0.5 / (1 + ay)); for (const af of a.affixes) { const v = DB.eliteAffixes.get(af)?.fx; if (v) fx.attach.get(v)?.(fx, a, x, g + ay, z, a.height, dt); } this.attach(fx, a, x, g + ay, z, dt);
  }
  /** 状态带来的离地（葛玄同生翼）：倒地、受创时落下来。天生会飞的由 sim 管高度 */
  private hover3(n: Anim, a: Actor, time: number, dt: number): number { const goal = a.dead || a.status('exposed') ? 0 : (a.flags.fly ?? 0); if (!goal && n.fly < 0.01) return 0; n.fly += (goal - n.fly) * Math.min(1, dt * (a.dead ? 9 : 4)); return n.fly * (1 + Math.sin(time * 2.6 + n.seed * 6) * 0.13); }
  attach(fx: Fx, a: Actor, x: number, y: number, z: number, dt: number): void { for (const s of a.statuses) if (s.def.fx) fx.attach.get(s.def.fx)?.(fx, a, x, y, z, a.height, dt); }
}
