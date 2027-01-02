import { defineContent, type ParagonDef } from '../../types';
const P = (id: string, name: string, group: ParagonDef['group'], stat: ParagonDef['stat'], per: number, max: number, text: string, kind?: 'inc'): ParagonDef => ({ id, name, group, stat, per, max, text, ...(kind ? { kind } : {}) });
/** 丹药（随境界自动换新）与道行。 */
export default defineContent({
  potions: [
    { id: 'zhuji', name: '筑基丹', desc: '立即回复 45% 气血，并在 4 秒内再回复 20%', heal: 0.45, charges: 4, killsPerCharge: 13, unlockRealm: 1, extra: [{ kind: 'repeat', count: 4, interval: 1, do: [{ kind: 'heal', pct: 0.05 }] }] },
    { id: 'jindan', name: '九转金丹', desc: '立即回复 50% 气血，并在 3 秒内再回复 15%', heal: 0.5, charges: 4, killsPerCharge: 12, unlockRealm: 2, extra: [{ kind: 'repeat', count: 3, interval: 1, do: [{ kind: 'heal', pct: 0.05 }] }] },
    { id: 'yuanying', name: '元婴护心丹', desc: '立即回复 55% 气血，并使护身与身法冷却缩短 2 秒', heal: 0.55, charges: 4, killsPerCharge: 12, unlockRealm: 3, extra: [{ kind: 'cooldown', skill: 'all', reduce: 2 }] },
    { id: 'huashen', name: '化神散', desc: '立即回复 60% 气血；携带 5 枚；震退 4 米内敌人', heal: 0.6, charges: 5, killsPerCharge: 11, unlockRealm: 4, extra: [{ kind: 'fx', id: 'gold_nova', anchor: 'self', scale: 4 }, { kind: 'knock', anchor: 'self', shape: { kind: 'circle', r: 4 }, dist: 3, dir: 'away' }] },
    { id: 'dujie', name: '渡劫丹', desc: '立即回复 65% 气血；携带 5 枚；携带时全抗性提高 5%', heal: 0.65, charges: 5, killsPerCharge: 10, unlockRealm: 5, power: { mods: [{ stat: 'resAll', value: 0.05 }] } },
    { id: 'dacheng', name: '大乘烬丹', desc: '立即回复 75% 气血；携带 6 枚；携带时伤害提高 5%', heal: 0.75, charges: 6, killsPerCharge: 10, unlockRealm: 6, power: { mods: [{ stat: 'damage', value: 0.05 }] } },
  ],
  paragon: [
    P('dx_main', '悟道', 'offense', 'damage', 0.02, 9999, '攻击 +{v}'), P('dx_crit', '洞明', 'offense', 'critChance', 0.001, 50, '暴击率 +{v}'), P('dx_critdmg', '诛心', 'offense', 'critDamage', 0.01, 50, '暴击伤害 +{v}'), P('dx_aspd', '疾手', 'offense', 'attackSpeed', 0.002, 50, '攻击速度 +{v}', 'inc'),
    P('dx_vit', '炼体', 'defense', 'maxLife', 0.01, 9999, '气血 +{v}', 'inc'), P('dx_armor', '铜皮', 'defense', 'armor', 0.005, 50, '护甲提高 {v}', 'inc'), P('dx_res', '辟邪', 'defense', 'resAll', 0.002, 50, '全抗性 +{v}'), P('dx_regen', '长生', 'defense', 'lifeRegen', 4, 50, '每秒回复 {v} 气血'),
    P('dx_move', '缩地', 'utility', 'moveSpeed', 0.002, 50, '移动速度 +{v}', 'inc'), P('dx_surge', '养势', 'utility', 'momentumGain', 0.004, 50, '涨势加快 {v}'), P('dx_area', '画地', 'utility', 'areaSize', 0.003, 50, '技能范围 +{v}'), P('dx_kill', '啖魂', 'utility', 'lifeOnKill', 4, 50, '击杀回复 {v} 气血'),
    P('dx_cdr', '周天', 'resource', 'cooldown', 0.002, 50, '护身与身法冷却缩减 {v}'), P('dx_cost', '归元', 'resource', 'resourceCost', 0.002, 50, '技能消耗降低 {v}'), P('dx_max', '纳海', 'resource', 'maxResource', 0.5, 50, '职业资源上限 +{v}'), P('dx_loh', '本命', 'resource', 'mastery', 0.005, 50, '专精 +{v}'),
  ],
});
