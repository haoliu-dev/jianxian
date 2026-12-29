import type { ItemQuality, ItemSlot } from './types';
import type { Tier } from '../core/events';
/** 掉落总表。改掉率只改这里；分布见 tools/sim/loot_report.ts。 */
export const LOOT = {
  /** 单件品质权重（boost=1、凡尘、气运 0）。 */
  quality: { common: 44, magic: 38, rare: 16, legendary: 0.72, set: 0.28 } as Record<ItemQuality, number>,
  setFromLevel: 20,
  /** 怪阶：boost 抬高品质；min/max 件数下上限；chance 每 1 倍 TIER.drops 的掉落期望件数。 */
  chance: 0.13,
  tier: {
    trash: { boost: 1, min: 0, max: 2 }, minion_of_gold: { boost: 1.2, min: 0, max: 2 }, blue: { boost: 1.7, min: 1, max: 3 }, gold: { boost: 3, min: 3, max: 5 }, miniboss: { boost: 4, min: 4, max: 6 }, boss: { boost: 6, min: 6, max: 9 },
  } as Record<Tier, { boost: number; min: number; max: number }>,
  /** 精英首件保底品质。 */
  floor: { blue: 'magic', gold: 'rare', miniboss: 'rare', boss: 'rare' } as Partial<Record<Tier, ItemQuality>>,
  /** 怜悯：连续 start 件无橙青后，每件使橙青权重 +step；到 cap 件必出。 */
  pity: { start: 40, step: 0.05, cap: 200 },
  /** 上古：60 级以下 / 60 级 / 每层难度追加。 */
  ancient: { low: 0.03, base: 0.08, perTier: 0.01 },
  /** 宝石：每次击杀几率，随怪阶；难度抬高阶数。 */
  gem: { from: 10, chance: { trash: 0.006, minion_of_gold: 0.02, blue: 0.12, gold: 0.4, miniboss: 1, boss: 1 } as Record<Tier, number> },
  /** 未见过的仙器权重倍率：前期每次出橙尽量是新东西。 */
  unseen: 1.6,
  /** 有专属来源的仙器在该来源处的权重倍率。 */
  sourced: 4,
  slot: { weapon: 1.4, offhand: 0.9, head: 1, chest: 1, bracer: 1, belt: 1, boots: 1, amulet: 0.7, ring: 1.1 } as Record<ItemSlot, number>,
};
/** 每种部位孔位上限；其余部位不能开孔。 */
export const SOCKET_CAP: Partial<Record<ItemSlot, number>> = { weapon: 1, offhand: 1, head: 1, chest: 2, amulet: 1, ring: 1 };

export const MATERIAL_NAME: Record<string, string> = { dust: '灵尘', essence: '灵髓', ember: '仙烬' };
/** 赌装：钱半仙。灵石价 = base × (10 + 等级×12)。 */
export const GAMBLE = { price: { weapon: 1.6, offhand: 1.4, head: 1, chest: 1, bracer: 1, belt: 1, boots: 1, amulet: 2.4, ring: 1.8 } as Record<ItemSlot, number>, quality: { common: 0, magic: 58, rare: 36, legendary: 4.4, set: 1.6 } as Record<ItemQuality, number> };
/** 秘境传说宝石升级成功率：层数比宝石等级高越多越稳。 */
export const gemUpgradeChance = (level: number, layer: number): number => { const d = layer - level; return d >= 10 ? 1 : d >= 0 ? 0.6 + d * 0.04 : Math.max(0.01, 0.6 * Math.pow(0.62, -d)); };
