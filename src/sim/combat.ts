import type { DamageSpec, Element, StatId } from '../data/types';
import { FEEL, TIER, WEIGHT, armorDR } from '../data/curves';
import { angDiff, clamp, dirOf, dx, dz, hyp } from '../core/math';
import type { Actor, Ctx } from './actor';
import type { Sim } from './sim';
import { fire } from './powers';
import { push, react, unbrace } from './impact';
import { RIPOSTE } from './innate';
export { KNOCK_K, push } from './impact';

const D_STAT = { physical: 'dmg:physical', fire: 'dmg:fire', lightning: 'dmg:lightning', cold: 'dmg:cold', poison: 'dmg:poison', holy: 'dmg:holy' } as const satisfies Record<Element, StatId>;
const R_STAT = { physical: 'res:physical', fire: 'res:fire', lightning: 'res:lightning', cold: 'res:cold', poison: 'res:poison', holy: 'res:holy' } as const satisfies Record<Element, StatId>;

/** 进攻方乘区（不含暴击、不含目标条件）。UI 的技能伤害显示也用它。 */
export function offense(a: Actor, skill: string, tags: readonly string[], el: Element): number {
  const s = a.stats; let tag = 0; for (const t of tags) tag += s.get(`tag:${t}` as StatId);
  return s.get('weaponDamage') * (1 + s.get('damage')) * (1 + s.get(D_STAT[el])) * (1 + tag + s.get(`skill:${skill}` as StatId));
}
/** 一次直接命中。返回实际伤害，0=未命中。 */
export function strike(sim: Sim, ctx: Ctx, t: Actor, spec: DamageSpec, opt: { x?: number; z?: number; dir?: number; melee?: boolean; mult?: number } = {}): number {
  const a = ctx.src; if (t.dead || t.good === a.good || t.hidden || t.waiting || t.flags.swallowed) return 0;
  const el = spec.element, w = spec.weight ?? 'medium', W = WEIGHT[w]; const F = a.kind === 'player' ? FEEL[sim.hero.cls] : FEEL.sword; const byPlayer = a.kind === 'player' || (a.good && a.owner !== 0);
  if ((t.invuln > 0 || t.flags.warded) && !(spec.unavoidable && t.kind === 'player')) { sim.bus.emit('miss', { target: t.id, x: t.x, z: t.z, reason: t.dash ? 'iframe' : 'immune' }); return 0; }
  if (!spec.unavoidable && t.stats.get('dodgeChance') > 0 && sim.rng.chance(Math.min(0.6, t.stats.get('dodgeChance')))) { sim.bus.emit('miss', { target: t.id, x: t.x, z: t.z, reason: 'dodge' }); return 0; }
  const as = a.stats, ts = t.stats;
  let dmg = offense(a, ctx.skill, ctx.tags, el) * spec.coef * ctx.mult * (opt.mult ?? 1) * (byPlayer && a.kind === 'player' ? sim.innate.keen(ctx) : 1);
  // 条件桶
  let cond = 1; const dist = hyp(t.x - a.x, t.z - a.z), lp = t.life / t.maxLife;
  if (t.elite) cond *= 1 + as.get('dmgVsElite'); if (t.stunned || t.frozen || t.slow > 0 || t.rooted) cond *= 1 + as.get('dmgVsCC');
  if (lp < 0.35) cond *= 1 + as.get('dmgVsLowLife'); if (lp > 0.8) cond *= 1 + as.get('dmgVsHealthy');
  cond *= 1 + (dist < 5 ? as.get('dmgClose') : as.get('dmgFar'));
  if (spec.bonusVs) for (const b of spec.bonusVs) { const st = t.status(b.status); if (!st) continue; cond *= b.mult + (b.perStack ?? 0) * (st.stacks - 1); if (b.consume) sim.removeStatus(t, b.status); }
  if (spec.far && dist > spec.far.dist) cond *= spec.far.mult; let cv = 0; if (spec.critVs) for (const k of spec.critVs) if ((!k.status || t.status(k.status)) && (k.lifeAbove === undefined || lp > k.lifeAbove)) cv += k.crit;
  if (spec.boss && (t.tier === 'boss' || t.tier === 'miniboss')) cond *= spec.boss; dmg *= cond;
  const sure = a.kind === 'player' && sim.innate.sure(ctx, t), crit = sim.rng.chance(as.get('critChance') + (spec.crit ?? 0) + cv) || sure; if (crit) dmg *= 1 + as.get('critDamage') + (spec.critDamage ?? 0) + (sure ? RIPOSTE.crit + (a.flags.riposteUp ?? 0) : 0);
  dmg *= sim.rng.range(0.92, 1.08);
  // 蓄势：战技、绝技一记打散，其余只剩两成
  let braced = false; if (byPlayer && t.flags.braced && t.action) { if (ctx.tags.includes('core') || ctx.tags.includes('ultimate')) unbrace(sim, t); else { braced = true; dmg *= 0.2; } }
  // 防御
  const dir = opt.dir ?? dirOf(t.x - (opt.x ?? a.x), t.z - (opt.z ?? a.z)); let blocked = braced;
  if (t.def?.shield && !t.flags.noShield && !t.stunned && t.staggerT <= 0 && Math.abs(angDiff(t.facing, dir + Math.PI)) < (t.def.shield.arc * Math.PI) / 360 && w !== 'massive') { dmg *= 1 - (t.flags.phalanx ? 0.92 : t.def.shield.reduce); blocked = true; t.guard += W.stagger * (crit ? 1.4 : 1); if (t.guard >= (t.def.shield.guard ?? 60) * (t.elite ? 2.5 : 1)) { t.guard = 0; sim.bus.emit('shield:break', { target: t.id, x: t.x, z: t.z }); sim.cancelAction(t, true); t.staggerT = Math.max(t.staggerT, 0.7); sim.addStatus(t, t, t.def.shield.broken ?? 'guard_broken'); } }
  if (ts.get('blockChance') > 0 && sim.rng.chance(Math.min(0.75, ts.get('blockChance')))) { dmg = Math.max(dmg * 0.2, dmg - ts.get('blockAmount')); blocked = true; }
  dmg = mitigate(a, t, dmg, el, opt.melee ?? false);
  const src = { skill: ctx.skill, crit, element: el, weight: w, dir, x: opt.x ?? t.x, z: opt.z ?? t.z, dot: false, blocked, combo: ctx.gained.n, byPlayer, depth: ctx.depth, shown: !!ctx.shown };
  ctx.gained.n++;
  // 顿帧：近战命中才顿自己
  if (opt.melee && a.kind === 'player') { const n = Math.min(Math.round(W.self * F.self) + (crit ? 1 : 0) - a.hitstop, Math.floor(a.stopFuel)); if (n > 0) { a.hitstop += n; a.stopFuel -= n; } }
  // 主角挨打只顿一两帧且同样吃额度：被围时出招不会一直被打断节奏
  if (t.kind === 'player') { const n = Math.min(w === 'heavy' || w === 'massive' ? 3 : 1, Math.floor(t.stopFuel)) - t.hitstop; if (n > 0) { t.hitstop += n; t.stopFuel -= n; } }
  else t.hitstop = Math.max(t.hitstop, Math.round(W.target * F.target * (t.tier === 'boss' ? 0.3 : 1)));
  // 能量：一次出手只算头一个打中的
  const g = spec.gain ?? ctx.gain; if (g > 0 && a.kind === 'player' && src.combo === 0) sim.addMomentum(g);
  // 打断与击退（先于伤害，死亡击飞用得到）
  const heavyDeath = spec.knock ?? (w === 'light' ? 0.4 : w === 'medium' ? 0.8 : 1.6);
  const fling = byPlayer && !t.elite && t.mass < 3 ? (w === 'massive' ? 1.7 : w === 'heavy' ? 1.35 : 0.55) : 1; // 小打把怪按在原地，重打才轰出去
  const kb = heavyDeath * fling * F.knock * (1 + as.get('knockback')) * TIER[t.tier].kb / Math.max(0.4, t.mass) * (blocked ? 0.3 : 1);
  if (kb > 0.02 && t.mass < 100 && !t.flags.harden && !t.flags.steady && !(t.kind === 'player' && (t.action?.def.poise || !spec.knock))) { push(t, dx(dir), dz(dir), kb); if (byPlayer && kb > 0.9 && !t.elite) t.shove = 2; }
  const up = spec.up ?? (w === 'massive' && byPlayer ? 0.55 : 0); if (up && t.mass < 3 && !t.elite && t.y <= 0) { t.vy = Math.sqrt(2 * 22 * up); t.staggerT = Math.max(t.staggerT, 0.55); }
  const ice = byPlayer && sim.innate.brittle(ctx, t, el); if (spec.most && t.kind === 'player') dmg = Math.min(dmg, t.maxLife * spec.most); damage(sim, a, t, dmg, src, heavyDeath * (crit ? 1.5 : 1) + up * 2); if (t.kind === 'player') sim.ward.hurt(sim, dmg, ctx);
  if (!t.dead) {
    react(sim, t, (spec.stagger ?? W.stagger) * (crit ? 1.4 : 1) * (blocked ? 0.35 : 1), w, blocked, Math.max(1, Math.sqrt(F.target)));
    if (spec.statuses) for (const s of spec.statuses) if (sim.rng.chance((s.chance ?? 1))) { const had = s.or && t.status(s.id); sim.addStatus(a, t, s.id, s.duration, s.stacks ?? 1); if (had) sim.addStatus(a, t, s.or!); }
  }
  if (ice) sim.innate.shatter(t); if (a.kind === 'player') sim.innate.hit(ctx, t, dmg, src.combo);
  if (as.get('lifeSteal') > 0) sim.heal(a, dmg * as.get('lifeSteal'), 'hit', true);
  if (ctx.depth === 0) {
    const f = { x: t.x, z: t.z, dir, target: t, skill: ctx.skill, tags: ctx.tags, crit, killed: t.dead, element: el, depth: 0 };
    fire(sim, a, 'hit', f); if (crit) fire(sim, a, 'crit', f);
  }
  if (t.stats.get('thorns') > 0 && opt.melee && !a.dead) damage(sim, t, a, t.stats.get('thorns'), { skill: 'thorns', crit: false, element: 'physical', weight: 'light', dir: dir + Math.PI, x: a.x, z: a.z, dot: true, blocked: false, combo: 0, byPlayer: t.kind === 'player', depth: 2 }, 0);
  return dmg;
}
export function mitigate(a: Actor, t: Actor, dmg: number, el: Element, melee: boolean): number {
  const ts = t.stats; dmg *= 1 - armorDR(Math.max(0, ts.get('armor')), a.level) ;
  dmg *= 1 - clamp(ts.get('resAll') + ts.get(R_STAT[el]), -0.75, 0.8);
  dmg *= Math.max(0.1, 1 - ts.get('damageReduction')) * (1 - (t.flags.harden ?? 0)); if (a.elite) dmg *= Math.max(0.2, 1 - ts.get('eliteReduction'));
  if (melee) dmg *= Math.max(0.2, 1 - ts.get('meleeReduction'));
  return dmg * (1 + t.vulnerable);
}
export interface DmgInfo { skill: string; crit: boolean; element: Element; weight: 'light' | 'medium' | 'heavy' | 'massive'; dir: number; x: number; z: number; dot: boolean; blocked: boolean; combo: number; byPlayer: boolean; depth: number; /** 落地前亮过圈或线；没说的按亮过算 */ shown?: boolean }
type BossState = NonNullable<Actor['mini']>;
/** 谁在记招牌招的账：首领或小头目 */
export const gateOf = (a: Actor): BossState | null => a.boss ?? a.mini;
export const signOf = (b: BossState): { id: string; after?: number; rush?: number } | undefined => b.def.phases[b.phase]?.sign;
/** 这一阶段打到哪条血线为止。最后一阶段也要先出过招牌招才肯死 */
export const floorOf = (b: BossState): number => b.def.phases[b.phase + 1]?.at ?? (signOf(b) && !b.signed ? 0.06 : 0);
/** 记账上限：下一段血的百分之八，免得攒一笔又一口气穿过去 */
export const OWE = 0.08;
const bankCap = (b: BossState): number => OWE * (floorOf(b) - (b.def.phases[b.phase + 2]?.at ?? 0));
/** 烬渊里主角一下挨得太重时压一压。重招(都有预警)六成血以内照实，超出的只算一成；轻击三成以内照实，超出的算两成；没亮过圈、线的轻击最多四成。
 *  到第 SAFE 层为止，满血挨任何一下都站得住；再往下就有一下打死人的招了 */
const SAFE = { layer: 40, most: 0.9, blind: 0.4, /** 灼烧、中毒这类余伤每跳最多几成：叠满也给人走开的工夫 */ dot: 0.1 };
export const cushion = (k: number, heavy: boolean, layer: number, shown = true): number => { const v = heavy ? (k > 0.6 ? 0.6 + (k - 0.6) * 0.1 : k) : k > 0.3 ? 0.3 + (k - 0.3) * 0.2 : k; if (!heavy && !shown) return Math.min(SAFE.blind, v); return layer <= SAFE.layer ? Math.min(SAFE.most, v) : v; };
/** 同一个敌人（连同他召来的）win 秒内合计至多打掉主角几成血：满血时一套连招带不走人，总留一口喝药的工夫；烬渊里放宽到 rift，过了 SAFE 层不管。封到顶后的每下只剩 rest */
export const COMBO = { win: 3, most: 0.65, rift: 0.9, rest: 0.02 };
const took = new WeakMap<Actor, { t: number; k: number }[]>();
function spare(sim: Sim, a: Actor, k: number): number {
  const L = sim.diff.layer; if (L > SAFE.layer) return k; const from = (a.owner && sim.byId.get(a.owner)) || a, l = (took.get(from) ?? []).filter((x) => sim.time - x.t < COMBO.win), sum = l.reduce((n, x) => n + x.k, 0), v = Math.min(k, Math.max(COMBO.rest, (L > 1 ? COMBO.rift : COMBO.most) - sum)); l.push({ t: sim.time, k: v }); took.set(from, l); return v;
}
export function damage(sim: Sim, a: Actor, t: Actor, amount: number, i: DmgInfo, force: number): void {
  if (t.dead || amount <= 0) return; if (t.kind === 'player' && sim.debug.god) amount = 0;
  if (t.kind === 'player' && !i.dot && sim.diff.layer > 1) amount = cushion(amount / t.maxLife, i.weight === 'heavy' || i.weight === 'massive', sim.diff.layer, i.shown) * t.maxLife;
  if (t.kind === 'player' && i.dot && sim.diff.layer > 1) amount = Math.min(amount, t.maxLife * SAFE.dot);
  if (t.kind === 'player' && !i.dot && amount > 0) amount = spare(sim, a, amount / t.maxLife) * t.maxLife;
  let left = amount;
  if (t.shield > 0) { const s = Math.min(t.shield, left); t.shield -= s; left -= s; if (t.shield <= 0) { sim.bus.emit('shield:break', { target: t.id, x: t.x, z: t.z }); fire(sim, t, 'shieldBreak', { target: a, depth: i.depth }); } }
  // 一下掉掉四分之一以上：给一口气的工夫，免得满血被一串大招连着带走
  if (t.kind === 'player' && !i.dot && left > t.maxLife * 0.25 && left < t.life) t.invuln = Math.max(t.invuln, 1);
  const before = t.life; t.life -= left; if (!i.dot) { t.hurtT = 0; t.flash++; t.flashCrit = i.crit; t.hurtDir = i.dir; t.hurtF = { light: 0.5, medium: 0.8, heavy: 1.2, massive: 1.5 }[i.weight]; }
  t.lastSkill = i.skill; if (t.kind === 'player' && t.life <= 0 && sim.cheatDeath(t)) t.life = 1;
  // Boss 锁阶段血线
  const G = gateOf(t); if (G) { const f = floorOf(G) * t.maxLife; if (f > 0 && t.life < f) { if (!G.signed && signOf(G)) G.bank = Math.min(G.bank + f - t.life, bankCap(G) * t.maxLife); t.life = Math.max(1, f); } }
  if (t.boss?.pin) t.life = Math.max(t.life, t.boss.pinFloor! * t.maxLife);
  const killed = t.life <= 0;
  sim.bus.emit('hit', { source: a.id, target: t.id, targetKind: t.kind, targetDef: t.defId, skill: i.skill, amount, crit: i.crit, element: i.element, weight: i.weight, surface: t.surface, x: i.x, z: i.z, dir: i.dir, dot: i.dot, killed, blocked: i.blocked, combo: i.combo, byPlayer: i.byPlayer, might: i.byPlayer ? (sim.might.formT > 0 ? 4 : sim.might.level) : 0, hype: i.byPlayer ? Math.min(1, sim.hero.streak / 40) : 0 });
  if (i.byPlayer) { sim.hero.stats.damage += amount; if (amount > sim.hero.stats.maxHit) sim.hero.stats.maxHit = amount; }
  if (t.kind === 'player') {
    sim.bus.emit('player:hurt', { amount, pct: amount / t.maxLife, element: i.element, x: t.x, z: t.z, dir: i.dir });
    sim.innate.hurt(i, amount / t.maxLife, a); fire(sim, t, 'hurt', { target: a, depth: i.depth, amount: amount / t.maxLife }); if (before / t.maxLife > 0.3 && t.life / t.maxLife <= 0.3) fire(sim, t, 'lowLife', { target: a, depth: i.depth });
  } else if (t.ai) { sim.wake(t); if (t.triggers.length) fire(sim, t, 'hurt', { target: a, depth: i.depth }); }
  if (killed) sim.kill(t, a, i, force, amount / t.maxLife);
}
