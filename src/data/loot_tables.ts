import type { ItemQuality, ItemSlot } from './types';
import type { Tier } from '../core/events';
/** 掉落总表。改掉率只改这里；分布见 tools/sim/loot_report.ts。 */
export const LOOT = {
  /** 单件品质权重（boost=1、一层）。 */
  quality: { magic: 62, rare: 34, legendary: 5, set: 2 } as Record<ItemQuality, number>,
  setFromLevel: 20,
  /** 怪阶：boost 抬高品质；min/max 件数下上限；chance 每 1 倍 TIER.drops 的掉落期望件数。 */
  chance: 0.009,
  /** 初入江湖时多给：1 级 ×3.5，线性降到 15 级 ×1，尽快凑齐一身。 */
  early: (lv: number): number => 1 + 2.5 * Math.max(0, (15 - lv) / 14),
  tier: {
    trash: { boost: 1, min: 0, max: 1 }, minion_of_gold: { boost: 1, min: 0, max: 1 }, blue: { boost: 1.2, min: 0, max: 1 }, gold: { boost: 1.8, min: 1, max: 2 }, miniboss: { boost: 2.6, min: 3, max: 4 }, boss: { boost: 4, min: 5, max: 7 },
  } as Record<Tier, { boost: number; min: number; max: number }>,
  /** 余烬：chance 掉落几率，k 总量(乘 1+物等/12)，n 分成几团喷出来。 */
  ember: { trash: { chance: 0.1, k: 0.5, n: 1 }, minion_of_gold: { chance: 0.2, k: 0.8, n: 1 }, blue: { chance: 1, k: 3, n: 3 }, gold: { chance: 1, k: 8, n: 5 }, miniboss: { chance: 1, k: 14, n: 7 }, boss: { chance: 1, k: 40, n: 12 } } as Record<Tier, { chance: number; k: number; n: number }>,
  /** 精英首件保底品质。 */
  floor: { gold: 'rare', miniboss: 'rare', boss: 'rare' } as Partial<Record<Tier, ItemQuality>>,
  /** 怜悯：连续 start 件无橙青后，每件使橙青权重 +step；到 cap 件必出。 */
  pity: { start: 12, step: 0.12, cap: 40 },
  /** 久旱必雨：斩 kills(级) 只还没变强，就给最弱的部位掷 tries 件宝品，落下提升最大的一件（不够强换下一处）；定向给兵刃至少隔 weaponGap 级。 */
  dry: { kills: (lv: number): number => (lv < 6 ? 18 : lv < 12 ? 45 : 80 + Math.max(0, lv - 20) * 8), tries: 4, weaponGap: 3 },
  /** 上古：60 级以下 / 60 级 / 每层秘境追加。 */
  ancient: { low: 0.03, base: 0.08, perLayer: 0.006, max: 0.25 },
  /** 未见过的仙器权重倍率：前期每次出橙尽量是新东西。 */
  unseen: 1.6,
  /** 有专属来源的仙器在该来源处的权重倍率。 */
  sourced: 4,
  slot: { weapon: 1.4, offhand: 0.9, head: 1, chest: 1, bracer: 1, belt: 1, boots: 1, amulet: 0.7, ring: 1.1 } as Record<ItemSlot, number>,
};
/** 自动拾取：停留秒数（让光柱与落地音炸完）；飞行时长随距离，clamp 到 [min,max]。 */
export const PICKUP = { hold: { misc: 0.25, magic: 0.25, rare: 0.45, high: 0.9 }, fly: { base: 0.24, perM: 0.022, max: 0.55 }, /** 多久内算连续拾取 */ chain: 0.8, /** 气血已满时精血在地上等多久 */ orbLife: 20 };
/** 余烬价值：分解一件所得 = v × (1+物等/12)。 */
export const EMBER: Record<ItemQuality, number> = { magic: 1, rare: 3, legendary: 25, set: 25 };

// ───── 部位强化 ─────
/** 每级主属性 +3%；每满 every 级，副属性再 +5% */
export const TEMPER = { main: 0.03, sub: 0.05, every: 5 };
/** 满级前的上限：随等级涨，烬渊每过一道守关再 +1 */
export const temperCapAt = (lv: number, gates = 0): number => 5 + Math.floor(lv / 3) + gates;
export const temperK = (n: number): { main: number; sub: number } => ({ main: 1 + n * TEMPER.main, sub: 1 + Math.floor(n / TEMPER.every) * TEMPER.sub });
