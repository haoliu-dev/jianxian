import type { Tier } from '../core/events';
/** 掉落总表。改掉率只改这里；分布见 tools/sim/loot_report.ts。 */
export const LOOT = {
  /** 属性卷：chance 为每 1 倍 TIER.drops 的掉落期望张数；min/max 每只的张数下上限 */
  chance: 0.009,
  /** 初入江湖时多给：1 级 ×3.5，线性降到 15 级 ×1。 */
  early: (lv: number): number => 1 + 2.5 * Math.max(0, (15 - lv) / 14),
  tier: { trash: { min: 0, max: 1 }, minion_of_gold: { min: 0, max: 1 }, blue: { min: 0, max: 1 }, gold: { min: 1, max: 2 }, miniboss: { min: 2, max: 3 }, boss: { min: 4, max: 6 } } as Record<Tier, { min: number; max: number }>,
  /** 余烬：chance 掉落几率，k 总量(乘 1+等级/12)，n 分成几团喷出来。 */
  ember: { trash: { chance: 0.1, k: 0.5, n: 1 }, minion_of_gold: { chance: 0.2, k: 0.8, n: 1 }, blue: { chance: 1, k: 3, n: 3 }, gold: { chance: 1, k: 8, n: 5 }, miniboss: { chance: 1, k: 14, n: 7 }, boss: { chance: 1, k: 40, n: 12 } } as Record<Tier, { chance: number; k: number; n: number }>,
  /** 久旱必雨：斩 kills(级) 只还没变强，就掉一张一定更高的，落在最弱的那一格 */
  dry: (lv: number): number => (lv < 6 ? 14 : lv < 12 ? 30 : 50 + Math.max(0, lv - 20) * 4),
  /** 用不上的灵卷化成多少余烬，再乘 1+等级/12 */
  scrap: 2,
};
/** 特效卷：every 打斗多少秒掉一张（到时由下一只精英或头目掉，拖过 late 倍就不挑了）；fresh 第几张新特效最早几级给，没到就给重复的升品；away 换过人的，有几成给另两派 */
export const CHARM_DROP = { every: [300, 420] as const, late: 1.35, fresh: [1, 10, 24, 40, 60, 60, 60, 60] as const, freshAt60: 0.5, away: 0.15, /** 全到五品之后改给多少余烬，再乘 1+等级/12 */ ember: 60 };
/** 自动拾取：停留秒数（让光柱与落地音炸完）；飞行时长随距离，clamp 到 [min,max]。 */
export const PICKUP = { hold: { misc: 0.25, scroll: 0.35, charm: 0.9 }, fly: { base: 0.24, perM: 0.022, max: 0.55 }, /** 多久内算连续拾取 */ chain: 0.8, /** 气血已满时精血在地上等多久 */ orbLife: 20 };

// ───── 强化：六件的底子 ─────
/** 满级前的上限：随等级涨，烬渊每过一道守关再 +1 */
export const temperCapAt = (lv: number, gates = 0): number => 5 + Math.floor(lv / 3) + gates;
