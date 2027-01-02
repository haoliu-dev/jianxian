import type { ClassId, ItemQuality, ItemSlot } from './common';
import type { PowerDef } from './skills';
import type { AttrId } from '../attrs';

export type WeaponKind = 'sword' | 'talisman_brush' | 'gauntlet' | 'staff';

export interface ItemBaseDef {
  id: string; name: string; slot: ItemSlot;
  cls?: ClassId;                    // 职业限定（兵刃/法宝）
  weaponKind?: WeaponKind;
  minLevel: number;                 // 掉落起始等级，用来换名字/外观
  /** 兵刃：每秒攻击次数与伤害倍率。 */
  aps?: number; damageMult?: number;
  icon: string;
  /** 外观档 1..3 */
  look: 1 | 2 | 3;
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
  /** 固定属性，其余随机；头一条若能作该部位的主属性，就是主属性。 */
  affixes?: AttrId[];
  weight?: number;
  minLevel?: number;
  /** 能力认哪一招；没装上就发挥不出来（卡片写明，估值也按没有算）。 */
  needs?: string;
  /** 仅从特定来源掉落：怪物/Boss id、区域 id、'rift'、'bounty'。 */
  source?: string[];
}

export interface SetDef {
  id: string; name: string; cls: ClassId;
  pieces: { id: string; name: string; base: string; affixes?: AttrId[]; lore?: string }[];
  bonuses: { count: number; desc: string; power: PowerDef;
    /** 面板算不到的那部分折合多少伤害、坚韧（builds tiers 实测） */ worth: [damage: number, toughness: number]; /** 装着这招时，伤害那份再乘几倍：同一档在不同招式下能差四倍 */ fit?: Record<string, number>; /** 装着其中一招才有用 */ needs?: string[] }[];
  minLevel?: number;
}

// ───── 实例（进存档，必须是纯 JSON） ─────
export interface RolledAffix { id: AttrId; value: number; min: number; max: number }
export interface ItemInstance {
  uid: number; base: string; quality: ItemQuality; ilvl: number;
  name: string;
  ancient?: boolean;
  /** 兵刃伤害 [min,max]，兵刃的主属性。 */
  damage?: [number, number];
  /** 其余九处的主属性。 */
  main?: RolledAffix;
  /** 副属性：灵一、宝二、仙与套装三；同件不重复，也不与主属性相同。 */
  affixes: RolledAffix[];
  legendary?: string; roll?: number;
  set?: string; setPiece?: string;
  isNew?: boolean; locked?: boolean;
  /** 换门派时由别派那身折来的：只穿不拿，不能卸、不能拆。name 是原来那件 */
  lent?: { from: ClassId; name: string };
}
