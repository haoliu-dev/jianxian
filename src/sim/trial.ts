import type { ActionDef, Effect, MonsterDef, MonsterSkillDef, RealmDef, SkillDef } from '../data/types';
import { ENERGY } from '../data/curves';
import { DB, need } from '../data/registry';
import { clamp, dirOf, hyp } from '../core/math';
import { Actor } from './actor';
import { newAI } from './ai';
import { makeCtx } from './actions';
import { damage, push } from './combat';
import { runEffects } from './effects';
import { cloneDef, refreshHero, skillDef } from './hero';
import type { Sim } from './sim';

export const TRIAL_R = 13;
/** 劫雷对主角的伤害：气血上限比例。打在心魔身上是一次大破绽，引雷是本场的核心玩法。 */
const BOLT = { hero: 0.24, demon: 0.07, stun: 1.8, gap: 7 };
/** 心魔不吃主角自己的控制，只怕天雷。 */
const HARD = 0.75;

/**
 * 天劫 90 秒：0–14 秒独对落雷 → 心魔现身，雷追着主角落（引过去劈它）→ 末 14 秒万雷齐下。
 * 心魔死则直接进入末段；熬到头即破境。倒下只是失败，不算死亡，可立刻重来。
 */
export class Trial {
  t = 0; demon: Actor | null = null; private next = 2; private wave = 0; private taunt = 0; private fin = 0; readonly sky: Actor; readonly x: number; readonly z: number; readonly T: number; private spawned = false; private idle = 0; private broke = -9; readonly old: number;
  constructor(private sim: Sim, readonly realm: RealmDef) {
    const P = sim.player; this.x = P.x; this.z = P.z; this.T = realm.trial?.duration ?? 90; this.old = P.life; const s = (this.sky = new Actor(-77, 'monster', 'heaven_thunder', null, '天雷', false)); s.teleport(P.x, P.z);
    for (const a of [...sim.actors]) if (!a.good && !a.boss && hyp(a.x - P.x, a.z - P.z) < TRIAL_R + 6) sim.despawn(a);
    P.life = P.maxLife; sim.hero.potions = Math.max(sim.hero.potions, 2); runEffects(sim, [{ kind: 'zone', visual: 'trib_field', anchor: 'self', shape: { kind: 'circle', r: TRIAL_R }, duration: this.T + 1, interval: 0 }], makeCtx(s, 'trial', [], 0, P.x, P.z));
    sim.bus.emit('player:realm', { realm: realm.id, phase: 'start' }); this.say('trial_' + realm.level, 'intro');
  }
  get left(): number { return Math.max(0, this.T - this.t); }
  private say(id: string, k: 'intro' | 'taunts' | 'win' | 'end'): void { const v = DB.voices.get(id) as unknown as Record<string, string[] | string> | undefined, l = v?.[k]; if (v && Array.isArray(l) && l.length) this.sim.bus.emit('voice', { id, name: String(v.name ?? ''), text: this.sim.rng.pick(l) }); }

  tick(dt: number): void {
    const s = this.sim, P = s.player; this.t += dt; s.combatT = Math.max(s.combatT, 1);
    for (const a of [P, this.demon]) if (a && !a.dead) { const d = hyp(a.x - this.x, a.z - this.z); if (d > TRIAL_R) { const x = this.x + ((a.x - this.x) / d) * TRIAL_R, z = this.z + ((a.z - this.z) / d) * TRIAL_R, g = s.map.grid.clear(x, z, x, z, a.radius * 0.8) ? { x, z } : s.map.grid.nearest(x, z, a.radius, 3); if (g) { a.x = g.x; a.z = g.z; } } }
    this.haunt(dt);
    if (!this.spawned && this.t >= 14) this.summon();
    if (this.demon?.dead && !this.fin) { this.fin = 1; this.say('heart_' + s.hero.cls, 'end'); this.t = Math.max(this.t, this.T - 14); this.next = 2.5; }
    if (this.demon && !this.demon.dead && (this.taunt -= dt) <= 0) { this.taunt = 16; if (this.t > 24) this.say('heart_' + s.hero.cls, 'taunts'); }
    if ((this.next -= dt) <= 0) this.bolts();
    if (this.t >= this.T) this.finish(true);
  }
  /** 主角周围看得见、走得到的一处：心魔绝不能隔着崖壁干站。 */
  private beside(want: number): { x: number; z: number } {
    const s = this.sim, P = s.player, g = s.map.grid, a0 = s.rng.range(0, 6.283);
    for (const d of [want, want * 0.7, want * 0.45]) for (let i = 0; i < 12; i++) { const a = a0 + i * 0.5236, x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (hyp(x - this.x, z - this.z) < TRIAL_R - 0.5 && g.clear(P.x, P.z, x, z, 0.6)) return { x, z }; }
    return { x: P.x, z: P.z };
  }
  /** 心魔如影随形：离得太远、被地形隔开过久，就化墨闪到近前。硬直中不闪，免得赖掉引雷的破绽。 */
  private haunt(dt: number): void {
    const s = this.sim, P = s.player, d = this.demon; if (!d || d.dead || P.dead || d.action || d.dash || d.statuses.some((q) => q.def.cc)) return;
    const far = hyp(d.x - P.x, d.z - P.z), cut = !s.map.grid.clear(d.x, d.z, P.x, P.z, 0.3); this.idle = far > 9 || (cut && far > 2.5) ? this.idle + dt : 0; if (this.idle < 1.6) return;
    this.idle = 0; const q = this.beside(4.5); s.bus.emit('fx', { id: 'trib_heart', x: d.x, z: d.z, y: 0, dir: 0, scale: 1.4, actor: 0 }); d.teleport(q.x, q.z); s.bus.emit('fx', { id: 'trib_heart', x: q.x, z: q.z, y: 0, dir: 0, scale: 2, actor: 0 });
  }
  /** 一轮落雷。阵式随时间加码，但永远留得出一条路。 */
  private bolts(): void {
    const s = this.sim, P = s.player, last = this.left < 14, n = this.realm.trial?.bolts ?? 6, k = this.wave++; const fight = !!this.demon && !this.demon.dead;
    const jit = (r: number): [number, number] => { const a = s.rng.range(0, 6.283), d = Math.sqrt(s.rng.next()) * r; return [Math.cos(a) * d, Math.sin(a) * d]; };
    const at = (x: number, z: number, delay: number, r: number, time: number): void => { s.after(delay, () => this.strike(x, z, r, time)); };
    if (last) { const a0 = s.rng.range(0, 6.283); if (k % 2) for (let i = 0; i < 9; i++) { const a = a0 + i * 0.698; for (const d of [3.4, 7.4]) at(P.x + Math.cos(a) * d, P.z + Math.sin(a) * d, d * 0.05, 1.5, 1); } else for (let i = 0; i < 4; i++) s.after(i * 0.38, () => this.strike(P.x, P.z, 2, 0.8)); this.next = 2; return; }
    // 追踪雷：打在脚下，人走开时正好落在追来的心魔头上
    const track = fight ? 2 : 3; for (let i = 0; i < track; i++) s.after(i * 0.5, () => { if (s.trial === this) this.strike(P.x + P.vx * 0.2, P.z + P.vz * 0.2, 2.3, 0.95); });
    if (k % 3 === 2) { const dir = s.rng.range(0, 3.14), c = Math.cos(dir), q = Math.sin(dir); for (let i = -4; i <= 4; i++) at(P.x + c * i * 2.7, P.z + q * i * 2.7, 1.5 + Math.abs(i) * 0.08, 1.4, 0.9); } else for (let i = 0; i < n; i++) { const [x, z] = jit(TRIAL_R - 2); at(this.x + x, this.z + z, 0.2 + i * 0.16, 1.7, 1); }
    this.next = fight ? 4.6 : 3.2;
  }
  private strike(x: number, z: number, r: number, time: number): void {
    const s = this.sim; if (s.trial !== this) return; s.addTelegraph({ shape: { kind: 'circle', r }, x, z, dir: 0, time, src: this.sky, skill: 'trial_bolt', lethal: false, follow: false }); s.bus.emit('thunder', { x, z, delay: time, intensity: 0.9 });
    s.after(time, () => {
      if (s.trial !== this) return; s.bus.emit('fx', { id: 'trib_bolt', x, z, y: 0, dir: 0, scale: r, actor: 0 }); s.bus.emit('shake', { strength: 0.3, duration: 0.25, x, z });
      for (const a of [...s.actors]) {
        if (a.dead || a.kind === 'npc' || hyp(a.x - x, a.z - z) > r + a.radius * 0.5 || a.invuln > 0) continue; const me = a === s.player, dem = a === this.demon; if (a.good && !me) continue;
        const v = me ? a.maxLife * BOLT.hero * (1 - Math.min(0.5, a.stats.get('resAll') * 0.5)) * Math.max(0.4, 1 - a.stats.get('damageReduction') * 0.6) : dem ? a.maxLife * BOLT.demon : a.maxLife;
        damage(s, this.sky, a, v, { skill: 'trial_bolt', crit: dem, element: 'lightning', weight: 'heavy', dir: dirOf(a.x - x, a.z - z), x: a.x, z: a.z, dot: false, blocked: false, combo: 0, byPlayer: false, depth: 3 }, 2);
        if (dem && !a.dead) { if (this.t - this.broke < BOLT.gap) continue; this.broke = this.t; s.cancelAction(a, true); s.addStatus(this.sky, a, 'stun', BOLT.stun); s.count('demon_bolt'); s.bus.emit('notice', { text: '引雷！心魔露出破绽', tone: 'good' }); } else if (me) push(a, a.x - x || 0.1, a.z - z, 1.2);
      }
    });
  }
  private summon(): void {
    const s = this.sim, P = s.player, cls = s.hero.cls; this.spawned = true; const q = this.beside(5.5);
    const d = (this.demon = s.spawnMonster('heart_' + cls, q.x, q.z, { level: s.hero.level, tier: 'trash' })); (d as { def: MonsterDef }).def = { ...need(DB.monsters, 'heart_' + cls), skills: mirror(s) }; d.ai = newAI(s, d); d.noLoot = true; d.name = '心魔·' + s.hero.name; d.form = 'heart:' + cls;
    // 气血按主角的实际输出给：同境界穿戴下，不引雷约 45 秒，引雷更快
    const ps = P.stats, dps = ps.get('weaponDamage') * (1 + ps.get('damage')) * (1 + Math.min(1, ps.get('critChance')) * ps.get('critDamage')) * ps.get('attackSpeed') * 2.4; d.stats.setBase('maxLife', Math.max(d.stats.get('maxLife'), dps * 130)); d.life = d.maxLife; d.stats.setBase('ccReduction', HARD);
    s.wake(d); s.bus.emit('fx', { id: 'trib_heart', x: q.x, z: q.z, y: 0, dir: 0, scale: 3, actor: 0 }); this.say('heart_' + cls, 'intro'); this.taunt = 12; this.next = Math.max(this.next, 2.5);
  }
  /** 主角受到致命伤：败而不死。 */
  lethal(): boolean { this.sim.after(0, () => this.finish(false)); return true; }
  finish(win: boolean): void {
    const s = this.sim, h = s.hero, P = s.player; if (s.trial !== this) return; s.trial = null; s.combatT = 0; // 劫散了就不算在战斗，倒下可立刻重来
    for (const g of s.telegraphs) if (g.src === this.sky) g.dead = true; for (const z of s.zones) if (z.def.visual === 'trib_field') z.life = 0; if (this.demon && !this.demon.dead) s.despawn(this.demon);
    P.invuln = Math.max(P.invuln, 3); if (!win) { s.count('trial_fail'); P.life = Math.max(1, P.maxLife * 0.5); this.say(this.demon && !this.demon.dead ? 'heart_' + h.cls : 'trial_' + this.realm.level, 'win'); s.bus.emit('player:realm', { realm: this.realm.id, phase: 'fail' }); s.bus.emit('fx', { id: 'trib_fail', x: P.x, z: P.z, y: 0, dir: 0, scale: 3, actor: 0 }); return; }
    h.realm = this.realm.id; refreshHero(s); P.life = P.maxLife; h.potions = Math.round(P.stats.get('potionCharges')); s.hero.momentum = ENERGY.max;
    this.say('trial_' + this.realm.level, 'end'); s.bus.emit('player:realm', { realm: h.realm, phase: 'success' }); s.bus.emit('player:loadout', { reason: 'level' }); s.bus.emit('fx', { id: 'trib_ascend', x: P.x, z: P.z, y: 0, dir: 0, scale: 6, actor: P.id });
    for (const a of s.enemiesIn(P, P.x, P.z, 14)) damage(s, P, a, a.maxLife, { skill: 'ascend', crit: true, element: 'lightning', weight: 'massive', dir: dirOf(a.x - P.x, a.z - P.z), x: a.x, z: a.z, dot: false, blocked: false, combo: 0, byPlayer: true, depth: 3 }, 3);
  }
}

const KEEP = new Set(['strike', 'projectile', 'zone', 'dash', 'leap', 'blink', 'chain', 'scatter', 'repeat', 'fx', 'shake', 'knock', 'sfx']);
/** 把主角的一段招式改写成心魔能用、玩家能读的版本：前摇拉长、伤害归一、控制缩短。 */
export function tame(a: ActionDef, wind: number): ActionDef {
  const d = cloneDef(a); let top = 0; const walk = (x: unknown, f: (o: Record<string, unknown>) => void): void => { if (Array.isArray(x)) { for (const y of x) walk(y, f); return; } if (!x || typeof x !== 'object') return; f(x as Record<string, unknown>); for (const y of Object.values(x)) walk(y, f); };
  const prune = (l: Effect[]): Effect[] => l.filter((e) => KEEP.has(e.kind)).map((e) => { const o = e as unknown as Record<string, unknown>; for (const k of ['do', 'onHit', 'onEnd', 'onTick', 'onLand', 'onArrive', 'onLeave', 'onFirstHit', 'onImpact', 'onLast', 'onReturn']) if (Array.isArray(o[k])) o[k] = prune(o[k] as Effect[]); delete o.if; delete o.cage; delete o.tag; return e; });
  const lag = Math.max(0, wind - (d.timeline[0]?.at ?? 0)); d.timeline = d.timeline.map((t) => ({ at: t.at + lag, do: prune(t.do) })); d.duration += lag + 0.25; delete d.cancelAt; delete d.moveCancelAt; delete d.iframe; delete d.charge; if (d.channel) delete d.channel; d.speed = 'none'; if (d.lunge) { d.lunge.from += lag; d.lunge.to += lag; }
  walk(d.timeline, (o) => { if (typeof o.coef === 'number') top = Math.max(top, o.coef); });
  walk(d.timeline, (o) => { if (typeof o.coef === 'number') { o.coef = clamp((o.coef / Math.max(1, top)) * 1.5, 0.15, 1.5); delete o.gain; delete o.bonusVs; delete o.critVs; } if (o.kind === 'scatter' && typeof o.count === 'number') o.count = Math.min(14, o.count); if (Array.isArray(o.statuses)) o.statuses = (o.statuses as { id: string; duration?: number }[]).filter((q) => DB.statuses.has(q.id)).map((q) => (DB.statuses.get(q.id)?.cc ? { ...q, duration: 0.5 } : q)); });
  return d;
}
export function mirror(s: Sim): MonsterSkillDef[] {
  const out: MonsterSkillDef[] = [];
  for (const l of s.hero.slots) {
    if (!l) continue; const d: SkillDef = skillDef(s, l.skill); if (d.category === 'ultimate' || d.tags.includes('summon') || d.id === 'mo_iron') continue; const prime = d.category === 'primary', R = d.targeting === 'self' ? Math.max(2.2, Math.min(d.range, 3.5)) : d.range;
    d.stages.forEach((g, i) => { const act = tame(g, prime && i ? 0.28 : prime ? 0.45 : 0.75); if (!act.timeline.some((t) => t.do.some((e) => e.kind !== 'fx' && e.kind !== 'shake'))) return; const first = act.timeline.flatMap((t) => t.do).find((e) => e.kind === 'strike' || e.kind === 'dash' || e.kind === 'projectile'); const shape = first?.kind === 'strike' ? first.shape : first?.kind === 'dash' ? ({ kind: 'line', len: first.distance, width: first.width ?? 1.6 } as const) : null; const aim = d.targeting === 'point' || d.targeting === 'target';
      out.push({ id: `heart_${d.id}${i || ''}`, action: act, range: [d.tags.includes('mobility') ? 3 : 0, Math.min(10, prime ? R : R + 0.5)], cooldown: prime ? 0.5 : d.category === 'core' ? 5 : 8, initialCooldown: prime ? 0 : 1.5 + out.length * 0.7, weight: prime ? 1 : 3, token: 'none', lockBefore: 0.25, ...(shape && !prime ? { telegraph: { shape, ...(aim ? { anchor: 'aim' as const } : {}) } } : {}), ...(i ? { chainOnly: true } : {}), ...(i < d.stages.length - 1 && d.id !== 'ta_fire' ? { chain: [{ to: `heart_${d.id}${i + 1}` }] } : {}) }); });
  } return out;
}
/** 头目多近算近旁：劫圈加上它会扑过来的距离 */
const NEAR_BOSS = 30;
/** 此刻此地能不能引劫；能则 null，不能则说明原因。按钮上写的与真正拦下的是同一句。 */
export function trialBar(sim: Sim): string | null {
  if (sim.map.def.kind === 'town') return '出镇方可引劫'; const P = sim.player; if (sim.actors.some((a) => !a.dead && !a.good && (a.boss || a.tier === 'boss' || a.tier === 'miniboss') && (a.boss?.started || hyp(a.x - P.x, a.z - P.z) < NEAR_BOSS))) return '头目近旁，不宜引劫'; return sim.combatT > 0 ? '战斗之中，不宜引劫' : null;
}
export function startTrial(sim: Sim): { ok: true } | { ok: false; reason: string } {
  const no = (reason: string) => ({ ok: false as const, reason }); const t = sim.world.trial(); if (sim.trial) return no('劫云已在头顶'); if (!t) return no('大道已至尽头'); if (t.locked) return no(t.locked); if (sim.player.dead) return no('先站起来'); const bar = trialBar(sim); if (bar) return no(bar);
  sim.trial = new Trial(sim, t.realm); return { ok: true };
}
