import type { ClassId, ItemQuality, ItemSlot } from './common';
import type { PowerDef } from './skills';
import type { StatId, StatMod } from './stats';

export type WeaponKind = 'sword' | 'talisman_brush' | 'gauntlet' | 'staff';

export interface ItemBaseDef {
  id: string; name: string; slot: ItemSlot;
  cls?: ClassId;                    // 职业限定（兵刃/法宝）
  weaponKind?: WeaponKind;
  minLevel: number;                 // 掉落起始等级，用来换名字/外观
  /** 兵刃：每秒攻击次数与伤害倍率。 */
  aps?: number; damageMult?: number;
  /** 防具：护甲倍率。 */
  armorMult?: number;
  implicit?: { stat: StatId; kind?: StatMod['kind']; min: number; max: number }[];
  icon: string;
  /** 外观档 1..3 */
  look: 1 | 2 | 3;
}

export interface AffixDef {
  id: string;
  /** 显示格式，{v} 为数值；pct 时自动 ×100 加 %。 */
  text: string;
  stat: StatId; kind?: StatMod['kind'];
  pct?: boolean; decimals?: number;
  slots: ItemSlot[];
  /** 同 group 在一件物品上互斥。 */
  group: string;
  weight: number;
  cls?: ClassId;
  /** 主词缀/副词缀。 */
  tier: 'major' | 'minor';
  /** 随物等的 roll 区间，取 ilvl 不超过物等的最后一档，档间线性插值。 */
  rolls: { ilvl: number; min: number; max: number }[];
}

export interface LegendaryDef {
  id: string; name: string; base: string;   // ItemBaseDef id
  cls?: ClassId;
  /** 对这些门派没有意义，不会掉给他们。 */
  notFor?: ClassId[];
  lore?: string;
  /** 机制数值 roll。 */
  roll?: { min: number; max: number; step?: number; pct?: boolean };
  /** 特效描述（用实际 roll 渲染）。 */
  desc: (roll: number) => string;
  power: (roll: number) => PowerDef;
  /** 固定词缀 id，其余随机。 */
  affixes?: string[];
  weight?: number;
  minLevel?: number;
  /** 仅从特定来源掉落：怪物/Boss id、区域 id、'rift'、'bounty'。 */
  source?: string[];
}

export interface SetDef {
  id: string; name: string; cls: ClassId;
  pieces: { id: string; name: string; base: string; affixes?: string[]; lore?: string }[];
  bonuses: { count: number; desc: string; power: PowerDef }[];
  minLevel?: number;
}

export interface GemDef {
  id: string; name: string; color: number; icon: string;
  /** 8 阶数值，按镶嵌位置取用。 */
  tiers: string[];                  // 8 个阶名
  effects: { slots: ItemSlot[]; stat: StatId; kind?: StatMod['kind']; pct?: boolean; text: string; values: number[] }[];
}
export interface LegendaryGemDef {
  id: string; name: string; icon: string; color: number; lore?: string;
  maxLevel: number;
  desc: (level: number) => string;
  power: (level: number) => PowerDef;
  /** 25 级解锁的第二效果。 */
  rank25?: { desc: string; power: PowerDef };
}

// ───── 实例（进存档，必须是纯 JSON） ─────
export interface RolledAffix { id: string; value: number; min: number; max: number; reforged?: boolean }
export interface ItemInstance {
  uid: number; base: string; quality: ItemQuality; ilvl: number;
  name: string;
  ancient?: boolean;
  /** 兵刃：[min,max]；防具：护甲。 */
  damage?: [number, number]; armor?: number;
  affixes: RolledAffix[];
  implicits?: { stat: StatId; kind?: StatMod['kind']; value: number }[];
  legendary?: string; roll?: number;
  set?: string; setPiece?: string;
  sockets?: (GemInstance | null)[];
  isNew?: boolean; locked?: boolean;
  /** 洗炼：已付费待选的候选词缀(进存档，防止读档重掷)；reforges 累计次数(抬价)。 */
  reforge?: { index: number; options: RolledAffix[] }; reforges?: number;
}
export interface GemInstance { gem: string; tier: number; legendary?: boolean }
