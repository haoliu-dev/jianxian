import { defineContent, type ParagonDef } from '../../types';
const P = (id: string, name: string, group: ParagonDef['group'], stat: ParagonDef['stat'], per: number, max: number, text: string, kind?: 'inc'): ParagonDef => ({ id, name, group, stat, per, max, text, ...(kind ? { kind } : {}) });
/** 难度·丹药·道行。烬狱每层：血量 ×1.32、伤害 ×1.13、掉落稳步上升。 */
export default defineContent({
  difficulties: ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'].map((n, i) => ({ id: 'hell' + (i + 1), name: `烬狱·${n}重`, tier: 3 + i, life: Math.round(4.6 * Math.pow(1.32, i) * 10) / 10, damage: Math.round(2.2 * Math.pow(1.13, i) * 100) / 100, loot: Math.round((1.5 + i * 0.07) * 100) / 100, xp: Math.round(2.6 * Math.pow(1.18, i) * 10) / 10, gold: Math.round(2.6 * Math.pow(1.14, i) * 10) / 10, legendary: Math.round((3 + i * 0.5) * 10) / 10, minLevel: 60 })),
  potions: [
    { id: 'zhuji', name: '筑基丹', desc: '立即回复 45% 气血，并在 4 秒内再回复 20%', heal: 0.45, charges: 4, killsPerCharge: 13, unlockRealm: 1, extra: [{ kind: 'repeat', count: 4, interval: 1, do: [{ kind: 'heal', pct: 0.05 }] }] },
    { id: 'jindan', name: '九转金丹', desc: '立即回复 50% 气血，并获得 15% 气血上限的护盾 5 秒', heal: 0.5, charges: 4, killsPerCharge: 12, unlockRealm: 2, extra: [{ kind: 'shield', pct: 0.15, duration: 5 }] },
    { id: 'yuanying', name: '元婴护心丹', desc: '立即回复 55% 气血，并使所有技能冷却缩短 2 秒', heal: 0.55, charges: 4, killsPerCharge: 12, unlockRealm: 3, extra: [{ kind: 'cooldown', skill: 'all', reduce: 2 }] },
    { id: 'huashen', name: '化神散', desc: '立即回复 60% 气血；携带 5 枚；震退 4 米内敌人', heal: 0.6, charges: 5, killsPerCharge: 11, unlockRealm: 4, extra: [{ kind: 'fx', id: 'gold_nova', anchor: 'self', scale: 4 }, { kind: 'knock', anchor: 'self', shape: { kind: 'circle', r: 4 }, dist: 3, dir: 'away' }] },
    { id: 'dujie', name: '渡劫丹', desc: '立即回复 65% 气血；携带 5 枚；携带时全抗性提高 5%', heal: 0.65, charges: 5, killsPerCharge: 10, unlockRealm: 5, power: { mods: [{ stat: 'resAll', value: 0.05 }] } },
    { id: 'dacheng', name: '大乘烬丹', desc: '立即回复 75% 气血；携带 6 枚；携带时伤害提高 5%', heal: 0.75, charges: 6, killsPerCharge: 10, unlockRealm: 6, power: { mods: [{ stat: 'damage', value: 0.05 }] } },
  ],
  paragon: [
    P('dx_main', '悟道', 'offense', 'main', 5, 9999, '道基 +{v}'), P('dx_crit', '洞明', 'offense', 'critChance', 0.001, 50, '暴击率 +{v}'), P('dx_critdmg', '诛心', 'offense', 'critDamage', 0.01, 50, '暴击伤害 +{v}'), P('dx_aspd', '疾手', 'offense', 'attackSpeed', 0.002, 50, '攻击速度 +{v}', 'inc'),
    P('dx_vit', '炼体', 'defense', 'vit', 4, 9999, '体魄 +{v}'), P('dx_armor', '铜皮', 'defense', 'armor', 0.005, 50, '护甲提高 {v}', 'inc'), P('dx_res', '辟邪', 'defense', 'resAll', 0.002, 50, '全抗性 +{v}'), P('dx_regen', '长生', 'defense', 'lifeRegen', 4, 50, '每秒回复 {v} 气血'),
    P('dx_move', '缩地', 'utility', 'moveSpeed', 0.002, 50, '移动速度 +{v}', 'inc'), P('dx_luck', '寻宝', 'utility', 'luck', 0.004, 50, '气运 +{v}'), P('dx_gold', '点金', 'utility', 'goldFind', 0.01, 50, '灵石获取 +{v}'), P('dx_pick', '御物', 'utility', 'pickupRadius', 0.02, 50, '拾取范围 +{v}', 'inc'),
    P('dx_cdr', '周天', 'resource', 'cooldown', 0.002, 50, '冷却缩减 {v}'), P('dx_cost', '归元', 'resource', 'resourceCost', 0.002, 50, '技能消耗降低 {v}'), P('dx_max', '纳海', 'resource', 'maxResource', 0.5, 50, '职业资源上限 +{v}'), P('dx_loh', '饮血', 'resource', 'lifeOnHit', 2, 50, '击中回复 {v} 气血'),
  ],
});
