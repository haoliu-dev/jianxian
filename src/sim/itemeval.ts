import type { DamageSpec, Effect, SkillDef, SlotId } from '../data/types';
import { DB } from '../data/registry';
import { armorDR } from '../data/curves';
import { rankK } from '../data/charms';
import { Actor } from './actor';
import { offense } from './combat';
import { cooldownOf, fitSlots, Hero, rankOf, refreshHero, SLOT, skillDef, wornOf, type Gears } from './hero';
import { GOLD } from './innate';
import { updatePowers } from './powers';
import type { Sim } from './sim';

export interface Power { damage: number; toughness: number }
/** 某技能一次施放的伤害系数粗算（单体，延时与区域按跳数计）。 */
function coefOf(l: readonly Effect[]): { c: number; spec: DamageSpec | null } {
  let c = 0, spec: DamageSpec | null = null; const add = (x: { c: number; spec: DamageSpec | null }, k = 1): void => { c += x.c * k; spec ??= x.spec; };
  const seen = new Set<string>(); for (const e of l) {
    if (e.kind === 'strike' && e.share) { if (seen.has(e.share)) continue; seen.add(e.share); }
    const d = (e as { damage?: DamageSpec }).damage; if (d) { spec ??= d; const n = e.kind === 'zone' ? (e.interval > 0 ? e.duration / e.interval : 0) : e.kind === 'projectile' ? 1 + ((e.count ?? 1) - 1) * 0.4 : 1; c += d.coef * n; }
    if (e.kind === 'scatter') add(coefOf(e.do), e.count * 0.35); else if (e.kind === 'repeat') add(coefOf(e.do), e.count); else if (e.kind === 'projectile') add(coefOf(e.onEnd ?? [])); else if (e.kind === 'leap') add(coefOf(e.onLand ?? [])); else if (e.kind === 'dash') add(coefOf(e.onEnd ?? [])); else if (e.kind === 'zone') add(coefOf(e.onEnd ?? [])); else if (e.kind === 'summon') { c += (e.inheritDamage ?? 0) * e.count * 6; }
  } return { c, spec };
}
const GUARD = 0.65;
/** 金身还回去的那一下不在招式数据里，按挨掉一成气血估 */
const tank = (): number => GOLD.base + GOLD.per * 0.1; // 互相引用，不能在加载时就读
/** 专精每 1.0 折算成多少伤害与坚韧：本命机制进不了面板，按实战测得的份额给；三派每 0.1 都约值 2–3%。 */
const MASTERY = { sword: { damage: 0.2, toughness: 0.05 }, talisman: { damage: 0.23, toughness: 0.06 }, monk: { damage: 0.12, toughness: 0.17 } } as const;
/** 一张一品特效值多少总伤害：三派各键实打的平均，面板算不到，按份额折进来 */
const WORTH = 0.08;
/** 碎符的溅射、金身的反震算不进招式数据：按同一身装备打同样的怪群与头目所用的时间折平 */
const REAL = { sword: 1, talisman: 1.5, monk: 1.08 } as const;
const charmK = (h: Hero): number => Object.values(wornOf(h)).reduce((k, id) => k * (1 + WORTH * rankK(rankOf(h, id))), 1);
/** 角色强度：伤害 = 主攻持续输出 + 其余技能按冷却/资源折算；坚韧 = 有效气血。不含附魔特效。 */
export function bare(sim: Sim): Power {
  const p = sim.player, h = sim.hero, s = p.stats; const crit = Math.min(1, s.get('critChance')); let cond = 1 + crit * s.get('critDamage'); cond *= 1 + s.get('dmgVsElite') * 0.4; cond *= 1 + s.get('dmgVsCC') * 0.35; cond *= 1 + s.get('dmgVsLowLife') * 0.3; cond *= 1 + s.get('dmgVsHealthy') * 0.25; cond *= 1 + (s.get('dmgClose') + s.get('dmgFar')) * 0.5;
  let dps = 0; const one = (d: SkillDef): { v: number; t: number } => { let v = 0, t = 0; for (const g of d.stages) { let c = 0, sp: DamageSpec | null = null; for (const x of g.timeline) { const q = coefOf(x.do); c += q.c; sp ??= q.spec; } if (sp) v += c * offense(p, d.id, d.tags, sp.element); t += (g.cancelAt ?? g.duration) / (g.speed === 'none' ? 1 : Math.max(0.3, s.get('attackSpeed'))); } return { v, t }; };
  h.slots.forEach((l, i) => { if (!l || !DB.skills.has(l.skill)) return; const d = skillDef(sim, l.skill, true), q = one(d); if (l.skill === 'mo_iron') q.v += tank() * offense(p, d.id, d.tags, 'holy'); const cd = i === SLOT.ultimate ? 15 / (1 + s.get('momentumGain')) : i === SLOT.mobility ? 9 : cooldownOf(sim, l.skill); if (i === 0) dps += q.v / Math.max(0.1, q.t); else dps += q.v / Math.max(cd, q.t, 0.4) * (i === 1 ? 0.8 : 0.6); });
  if (!dps) dps = offense(p, '', [], 'physical') * s.get('attackSpeed') * 2;
  let ehp = p.maxLife / (1 - armorDR(Math.max(0, s.get('armor')), p.level)); ehp /= 1 - Math.min(0.8, s.get('resAll')); ehp /= Math.max(0.1, 1 - s.get('damageReduction')); ehp /= 1 - Math.min(0.6, s.get('dodgeChance')); ehp *= 1 + s.get('blockChance') * 0.3; ehp *= 1 + (s.get('eliteReduction') + s.get('meleeReduction')) * 0.4; ehp += s.get('lifeRegen') * 6 / (1 - armorDR(Math.max(0, s.get('armor')), p.level));
  // 冷却不涨伤害，涨的是护身与身法有多常在手：按一成冷却抵 7% 坚韧估
  const cd = Math.min(0.6, Math.max(0, s.get('cooldown'))); ehp *= 1 + (GUARD * cd) / (1 - cd);
  const M = MASTERY[h.cls], m = s.get('mastery'); return { damage: dps * REAL[h.cls] * cond * (1 + M.damage * m), toughness: ehp * (1 + M.toughness * m) };
}
/** 属性换算之上，再加四张特效的份额：面板、秘境难度与强化都看这个。 */
export function evaluate(sim: Sim): Power { const p = bare(sim); return { ...p, damage: p.damage * charmK(sim.hero) }; }
/** 替身：同一个人，换上别的一身，不触碰真实角色（不重置触发冷却、不发事件）。 */
export function standIn(sim: Sim, patch: Partial<Pick<Hero, 'gear' | 'worn' | 'cls' | 'level'>> = {}): Sim {
  const h = Object.assign(new Hero(), sim.hero, patch) as Hero; h.cds = new Map(); if (patch.cls) fitSlots(h); const a = new Actor(-1, 'player', h.cls, null, '', true), v = Object.create(sim) as Sim; v.hero = h; v.player = a; refreshHero(v); a.life = a.maxLife; if (sim.map) updatePowers(v, a); return v;
}
/** 各件强化改成这几级之后的替身 */
export const withTemper = (sim: Sim, to: Partial<Record<SlotId, number>>): Sim => standIn(sim, { gear: Object.fromEntries(Object.entries(sim.hero.gear).map(([k, g]) => [k, { ...g, temper: to[k as SlotId] ?? g.temper }])) as Gears });
