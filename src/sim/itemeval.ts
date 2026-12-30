import type { DamageSpec, Effect, ItemInstance, SkillDef, SlotId } from '../data/types';
import { DB, need } from '../data/registry';
import { armorDR } from '../data/curves';
import { Actor } from './actor';
import { offense } from './combat';
import { Hero, SLOT, cooldownOf, costOf, refreshHero, skillDef } from './hero';
import { dissolve, keepQuality } from './loot';
import { updatePowers } from './powers';
import type { Sim } from './sim';

export interface Power { damage: number; toughness: number }
export interface Compare { damage: number; toughness: number; slot: SlotId }
/** 某技能一次施放的伤害系数粗算（单体，延时与区域按跳数计）。 */
function coefOf(l: readonly Effect[]): { c: number; spec: DamageSpec | null } {
  let c = 0, spec: DamageSpec | null = null; const add = (x: { c: number; spec: DamageSpec | null }, k = 1): void => { c += x.c * k; spec ??= x.spec; };
  const seen = new Set<string>(); for (const e of l) {
    if (e.kind === 'strike' && e.share) { if (seen.has(e.share)) continue; seen.add(e.share); }
    const d = (e as { damage?: DamageSpec }).damage; if (d) { spec ??= d; const n = e.kind === 'zone' ? (e.interval > 0 ? e.duration / e.interval : 0) : e.kind === 'projectile' ? 1 + ((e.count ?? 1) - 1) * 0.4 : 1; c += d.coef * n; }
    if (e.kind === 'scatter') add(coefOf(e.do), e.count * 0.35); else if (e.kind === 'repeat') add(coefOf(e.do), e.count); else if (e.kind === 'projectile') add(coefOf(e.onEnd ?? [])); else if (e.kind === 'leap') add(coefOf(e.onLand ?? [])); else if (e.kind === 'dash') add(coefOf(e.onEnd ?? [])); else if (e.kind === 'zone') add(coefOf(e.onEnd ?? [])); else if (e.kind === 'summon') { c += (e.inheritDamage ?? 0) * e.count * 6; }
  } return { c, spec };
}
/** 角色强度：伤害 = 主攻持续输出 + 其余技能按冷却/资源折算；坚韧 = 有效气血。触发类能力不计入。 */
export function evaluate(sim: Sim): Power {
  const p = sim.player, h = sim.hero, s = p.stats; const crit = Math.min(1, s.get('critChance')); let cond = 1 + crit * s.get('critDamage'); cond *= 1 + s.get('dmgVsElite') * 0.4; cond *= 1 + s.get('dmgVsCC') * 0.35; cond *= 1 + s.get('dmgVsLowLife') * 0.3; cond *= 1 + s.get('dmgVsHealthy') * 0.25; cond *= 1 + (s.get('dmgClose') + s.get('dmgFar')) * 0.5;
  let dps = 0; const one = (d: SkillDef): { v: number; t: number } => { let v = 0, t = 0; for (const g of d.stages) { let c = 0, sp: DamageSpec | null = null; for (const x of g.timeline) { const q = coefOf(x.do); c += q.c; sp ??= q.spec; } if (sp) v += c * offense(p, d.id, d.tags, sp.element); t += (g.cancelAt ?? g.duration) / (g.speed === 'none' ? 1 : Math.max(0.3, s.get('attackSpeed'))); } return { v, t }; };
  h.slots.forEach((l, i) => { if (!l || !DB.skills.has(l.skill)) return; const d = skillDef(sim, l.skill), q = one(d); const cd = i === SLOT.ultimate ? 15 / (1 + s.get('momentumGain')) : i === SLOT.mobility ? 9 : cooldownOf(sim, l.skill), cost = costOf(sim, l.skill); if (i === 0) dps += q.v / Math.max(0.1, q.t); else dps += q.v / Math.max(cd, q.t, cost / (18 * (1 + s.get('resourceGain')) + s.get('resourceRegen') + 1), 0.4) * (i === 1 ? 0.8 : 0.6); });
  if (!dps) dps = offense(p, '', [], 'physical') * s.get('attackSpeed') * 2;
  let ehp = p.maxLife / (1 - armorDR(Math.max(0, s.get('armor')), p.level)); ehp /= 1 - Math.min(0.8, s.get('resAll')); ehp /= Math.max(0.1, 1 - s.get('damageReduction')); ehp /= 1 - Math.min(0.6, s.get('dodgeChance')); ehp *= 1 + s.get('blockChance') * 0.3; ehp *= 1 + (s.get('eliteReduction') + s.get('meleeReduction')) * 0.4; ehp += (s.get('lifeRegen') * 6 + s.get('lifeOnHit') * 12) / (1 - armorDR(Math.max(0, s.get('armor')), p.level));
  return { damage: dps * cond, toughness: ehp };
}
/** 在替身上换装计算，不触碰真实角色（不重置触发冷却、不发事件）。 */
export function withEquip(sim: Sim, patch: Partial<Record<SlotId, ItemInstance | null>>): Sim {
  const h = Object.assign(new Hero(), sim.hero) as Hero; h.equip = { ...sim.hero.equip }; h.cds = new Map(); for (const [k, v] of Object.entries(patch) as [SlotId, ItemInstance | null][]) { if (v) h.equip[k] = v; else delete h.equip[k]; }
  const a = new Actor(-1, 'player', h.cls, null, '', true); const v = Object.create(sim) as Sim; v.hero = h; v.player = a; refreshHero(v); a.life = a.maxLife; if (sim.map) updatePowers(v, a); return v;
}
/** 换上这件后伤害/坚韧的相对变化（0.12 = +12%）。戒指不指定槽位时取更优的一侧。 */
export function compareEquip(sim: Sim, it: ItemInstance, to?: SlotId): Compare {
  const s = need(DB.itemBases, it.base).slot; const slots: SlotId[] = to ? [to] : s === 'ring' ? ['ring1', 'ring2'] : [s]; const now = evaluate(withEquip(sim, {})); let best: Compare | null = null;
  for (const slot of slots) { const q = evaluate(withEquip(sim, { [slot]: it })); const c = { slot, damage: q.damage / now.damage - 1, toughness: q.toughness / now.toughness - 1 }; if (!best || c.damage * 1.2 + c.toughness > best.damage * 1.2 + best.toughness) best = c; } return best!;
}

// ───── 提升判定 ─────
/** 触发类能力无法折算成面板，按件给固定估值：仙器一件一份，套装每激活一档一份。 */
function worth(equip: Partial<Record<SlotId, ItemInstance>>): number { let v = 0; const n = new Map<string, number>(); for (const it of Object.values(equip)) { if (it.legendary) v += 0.15; if (it.set) n.set(it.set, (n.get(it.set) ?? 0) + 1); } for (const [id, k] of n) for (const b of DB.sets.get(id)?.bonuses ?? []) if (k >= b.count) v += 0.2; return v; }
const memo = new WeakMap<ItemInstance, { ver: number; v: number; slot: SlotId }>();
function judge(sim: Sim, it: ItemInstance): { v: number; slot: SlotId } {
  const ver = sim.hero.gearVer, c = memo.get(it); if (c?.ver === ver) return c; const b = need(DB.itemBases, it.base), h = sim.hero; let r: { v: number; slot: SlotId } = { v: -1, slot: 'weapon' };
  if (!b.cls || b.cls === h.cls) { const q = compareEquip(sim, it), next = { ...h.equip, [q.slot]: it }; r = { slot: q.slot, v: (q.damage * 1.2 + q.toughness) / 2.2 + worth(next) - worth(h.equip) }; }
  memo.set(it, { ver, ...r }); return r;
}
/** 换上它的综合提升（0.1 = 强一成）；非本门之物为 -1。 */
export const upgradeScore = (sim: Sim, it: ItemInstance): number => judge(sim, it).v;
/** 界面箭头、自动保留、一键换装共用的唯一判据：综合强出 WORTH 才算，蝇头小利不打扰玩家。 */
const WORTH = 0.05;
export const isUpgrade = (sim: Sim, it: ItemInstance): boolean => upgradeScore(sim, it) > WORTH;
/** 一键换装：反复穿上当前提升最大的一件，直到没有更强的；换下的寻常旧物当场化为余烬，行囊不积灰。返回换上的件数。 */
export function equipBest(sim: Sim): number { let n = 0; for (; n < 30; n++) { let best = -1, bv = WORTH; sim.hero.bag.forEach((it, i) => { if (!it) return; const v = upgradeScore(sim, it); if (v > bv) { bv = v; best = i; } }); if (best < 0) break; sim.equipFromBag(best); const old = sim.hero.bag[best]; if (old && !old.locked && !old.legendary && !old.set && keepQuality(sim) !== old.quality) { dissolve(sim, old); sim.hero.bag[best] = null; } } return n; }
