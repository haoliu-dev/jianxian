import { DB } from '../data/registry';
import { ELEMENT_NAME, type Element, type StatId } from '../data/types';
/** 属性 → [中文名, 是否百分比, 越小越好]。表里没有的从词缀文案推出。 */
const T: Record<string, [string, boolean]> = {
  main: ['道基', false], vit: ['体魄', false], maxLife: ['气血上限', false], lifeRegen: ['每秒回复', false], armor: ['护甲', false], resAll: ['全抗性', true], damageReduction: ['伤害减免', true], dodgeChance: ['闪避率', true], blockChance: ['格挡率', true], blockAmount: ['格挡量', false], thorns: ['反震力', false], ccReduction: ['受控缩短', true], eliteReduction: ['精英减伤', true], meleeReduction: ['近战减伤', true], shieldPower: ['护盾强度', true],
  weaponDamage: ['兵刃伤害', false], damage: ['伤害', true], critChance: ['暴击率', true], critDamage: ['暴击伤害', true], attackSpeed: ['攻击速度', true], dmgVsElite: ['对精英伤害', true], dmgVsCC: ['对受控敌人伤害', true], dmgVsLowLife: ['对低血敌人伤害', true], dmgVsHealthy: ['对满血敌人伤害', true], dmgClose: ['近处敌人伤害', true], dmgFar: ['远处敌人伤害', true], dotDamage: ['持续伤害', true], minionDamage: ['召唤物伤害', true], minionLife: ['召唤物气血', true], areaSize: ['技能范围', true], projectileSpeed: ['投射物速度', true], extraProjectiles: ['额外投射物', false], pierce: ['贯穿', false], statusDuration: ['状态持续', true], 
  maxResource: ['资源上限', false], resourceRegen: ['资源回复', false], resourceCost: ['消耗降低', true], resourceGain: ['资源获取', true], cooldown: ['冷却缩减', true], momentumGain: ['涨势', true], mastery: ['专精', true], lifeOnHit: ['击中回血', false], lifeOnKill: ['击杀回血', false], lifeSteal: ['吸血', true], resourceOnCrit: ['暴击回能', false], resourceOnKill: ['击杀回能', false], moveSpeed: ['移动速度', true], dodgeCharges: ['身法充能', false], dodgeRecharge: ['身法回充', false], potionCharges: ['丹药携带', false], 
};
const TAG: Record<string, string> = { primary: '普攻', core: '范围', guard: '护身', mobility: '身法', ultimate: '绝技', melee: '近身', ranged: '远程', aoe: '群体', projectile: '投射物', zone: '区域', summon: '召唤', defensive: '防御', channel: '引导', dash: '冲刺', flyingSword: '飞剑', burst: '爆发' };
export const tagName = (t: string): string => TAG[t] ?? t;
export function statInfo(stat: string, kind?: string): [string, boolean] {
  const b = T[stat]; if (b) return kind === 'inc' || kind === 'more' ? [b[0], true] : b; const [h, k = ''] = stat.split(':'); if (h === 'res') return [ELEMENT_NAME[k as Element] + '抗性', true]; if (h === 'dmg') return [ELEMENT_NAME[k as Element] + '伤害', true]; if (h === 'tag') return [tagName(k) + '技能伤害', true]; const s = DB.skills.get(k)?.name ?? k; if (h === 'skill') return [s + '伤害', true]; if (h === 'cd') return [s + '冷却缩减', true]; if (h === 'cost') return [s + '消耗降低', true]; return [stat, true];
}
export const fmtStat = (stat: string, v: number, kind?: string): string => { const p = statInfo(stat, kind)[1]; return p ? (v * 100).toFixed(1).replace(/\.0$/, '') + '%' : Math.abs(v) < 10 && v % 1 ? v.toFixed(1) : Math.round(v).toLocaleString('zh-CN'); };
/** 凑成一套的叫法：凌霄 4 件 */
export const suitName = (x: { name: string; count: number }): string => `${x.name.slice(0, 2)} ${x.count} 件`;
export type { StatId };
