import type { Element } from './common';

/**
 * 属性 id。数值约定：百分比一律用小数（0.12 = 12%）。
 * 汇总：final = (base + Σflat) × (1 + Σinc) × Π(1 + more)。
 * 直接当加成桶用的属性（dmg:*、critChance 等）base=0，只用 flat 即可。
 */
export type CoreStat =
  // 生存
  | 'maxLife' | 'lifeRegen' | 'armor' | 'resAll' | 'damageReduction' | 'dodgeChance' | 'blockChance' | 'blockAmount'
  | 'thorns' | 'ccReduction' | 'eliteReduction' | 'meleeReduction' | 'shieldPower'
  // 进攻
  | 'weaponDamage'    // 平均武器伤（由兵刃提供；怪物为基础伤害）
  | 'damage'          // 全伤害桶
  | 'critChance' | 'critDamage' | 'attackSpeed'
  | 'dmgVsElite' | 'dmgVsCC' | 'dmgVsLowLife' | 'dmgVsHealthy' | 'dmgClose' | 'dmgFar'
  | 'dotDamage' | 'minionDamage' | 'minionLife' | 'minionSpeed'
  | 'areaSize' | 'projectileSpeed' | 'extraProjectiles' | 'pierce' | 'statusDuration' | 'knockback'
  // 资源
  | 'maxResource' | 'resourceRegen' | 'resourceCost' | 'resourceGain' | 'cooldown' // cooldown=冷却缩减
  | 'lifeOnKill' | 'lifeSteal' | 'resourceOnCrit' | 'resourceOnKill'
  | 'mastery'         // 专精：本命机制强几成（剑修饮血、符修咒力、体修反震）
  // 杂项
  | 'moveSpeed' | 'dodgeCharges' | 'dodgeRecharge' | 'potionCharges'
  | 'momentumGain'
  | 'mastery';        // 专精：剑修饮血、符修咒力、体修反震   // 涨势加成
export type StatId = CoreStat
  | `res:${Element}`       // 单系抗性
  | `dmg:${Element}`       // 元素伤桶
  | `tag:${SkillTag}`      // 按技能标签的伤害桶
  | `skill:${string}`      // 指定技能伤害桶，例 skill:sw_rain
  | `cd:${string}`         // 指定技能冷却缩减
  | `cost:${string}`;      // 指定技能消耗降低

export type SkillTag = 'primary' | 'core' | 'guard' | 'mobility' | 'ultimate' | 'melee' | 'ranged' | 'aoe' | 'projectile' | 'zone' | 'summon' | 'defensive' | 'channel' | 'dash' | 'flyingSword' | 'burst';

export interface StatMod {
  stat: StatId;
  /** flat 加到基础；inc 同桶相加；more 独立乘区。缺省 flat。 */
  kind?: 'flat' | 'inc' | 'more';
  value: number;
}
