import { defineContent, type AffixDef, type ClassId, type Element, type ItemSlot, type StatId } from '../../types';
import { SKILL_REFS } from '../../skill_ids';
const ARMOR: ItemSlot[] = ['head', 'chest', 'bracer', 'belt', 'boots'], JEWEL: ItemSlot[] = ['amulet', 'ring'], HAND: ItemSlot[] = ['weapon', 'offhand']; const ALL: ItemSlot[] = [...ARMOR, ...JEWEL, ...HAND];

/**
 * 词缀池。rolls 首档 ilvl 即最低掉落物等；四档 1/20/40/60 之间线性插值。
 * 数值目标：60 级一身宝品约为裸装伤害的 2.5–3 倍，全套仙器约 6 倍（见 tools/sim/gear_curve.ts）。
 */
interface O { w?: number; minor?: boolean; kind?: AffixDef['kind']; cls?: ClassId; group?: string; from?: number; pct?: boolean; dec?: number }
const STEP: [number, number][] = [[1, 0], [20, 0.24], [40, 0.58], [60, 1]];
function A(id: string, text: string, stat: StatId, slots: ItemSlot[], lo: [number, number], hi: [number, number], o: O = {}): AffixDef {
  const k = o.pct === false ? 1 : 100, from = o.from ?? 1; const f = (i: number) => (lv: number) => { let a = STEP[0]!, b = STEP[3]!; for (let j = 0; j < 3; j++) if (lv >= STEP[j]![0]) { a = STEP[j]!; b = STEP[j + 1]!; } const u = a[1] + ((lv - a[0]) / (b[0] - a[0])) * (b[1] - a[1]); return (lo[i]! + (hi[i]! - lo[i]!) * u) / k; };
  return { id, text, stat, slots, group: o.group ?? id, weight: o.w ?? 1, tier: o.minor ? 'minor' : 'major', rolls: [from, ...STEP.map((s) => s[0]).filter((l) => l > from)].map((ilvl) => ({ ilvl, min: f(0)(ilvl), max: f(1)(ilvl) })), ...(o.pct === false ? {} : { pct: true }), ...(o.dec !== undefined ? { decimals: o.dec } : {}), ...(o.kind ? { kind: o.kind } : {}), ...(o.cls ? { cls: o.cls } : {}) };
}
const F: O = { pct: false };
const EL: [string, Element, string][] = [['phys', 'physical', '物理'], ['fire', 'fire', '火焰'], ['lightning', 'lightning', '雷霆'], ['cold', 'cold', '冰霜'], ['poison', 'poison', '毒蛊'], ['holy', 'holy', '金光']];
/** 技能专属词缀落在哪些部位：按技能次序轮换，保证每个部位都有盼头。 */
const SKILL_SLOTS: ItemSlot[][] = [['weapon', 'bracer', 'ring'], ['weapon', 'bracer', 'ring'], ['weapon', 'head', 'offhand'], ['weapon', 'head', 'offhand'], ['boots', 'belt'], ['chest', 'offhand'], ['chest', 'head'], ['bracer', 'belt', 'amulet'], ['head', 'amulet', 'offhand']];
const count: Record<string, number> = {};

export default defineContent({
  affixes: [
    // ── 根骨 ──
    A('main', '道基 +{v}', 'main', ALL, [2, 4], [42, 68], { ...F, w: 3 }),
    A('vit', '体魄 +{v}', 'vit', [...ARMOR, ...JEWEL], [1, 3], [22, 34], { ...F, w: 2.4 }),
    // ── 守御 ──
    A('life_pct', '气血上限 +{v}', 'maxLife', ['chest', 'belt', 'amulet'], [4, 6], [9, 14], { kind: 'inc', w: 0.9 }),
    A('armor', '护甲 +{v}', 'armor', [...ARMOR, ...JEWEL], [4, 9], [120, 200], { ...F, w: 1.2 }),
    A('armor_pct', '护甲提高 {v}', 'armor', ['chest', 'offhand'], [6, 9], [14, 20], { kind: 'inc', w: 0.6, from: 15 }),
    A('res_all', '全抗性 +{v}', 'resAll', ARMOR, [2, 3], [5, 8]),
    A('regen', '每秒回复 {v} 气血', 'lifeRegen', ARMOR, [1, 2], [18, 32], { ...F, w: 0.8 }),
    A('life_hit', '击中回复 {v} 气血', 'lifeOnHit', [...JEWEL, 'weapon', 'bracer'], [1, 2], [12, 20], F),
    A('life_kill', '击杀回复 {v} 气血', 'lifeOnKill', [...ARMOR, 'weapon'], [2, 4], [35, 60], F),
    A('life_spend', '每消耗 1 点职业资源回复 {v} 气血', 'lifePerResource', ['weapon', 'belt', 'offhand'], [0.1, 0.2], [1.2, 2], { ...F, w: 0.5, from: 15, dec: 1 }),
    /** 荆棘不吃武器成长，区间直接跟着同级兵刃的指数曲线走。 */
    { ...A('thorns', '近战攻击者受到 {v} 伤害', 'thorns', ['chest', 'belt', 'bracer'], [3, 6], [1400, 2400], { ...F, w: 0.8 }), rolls: [[1, 3, 6], [10, 11, 19], [20, 34, 58], [30, 86, 148], [40, 215, 370], [50, 550, 940], [60, 1400, 2400]].map(([ilvl, min, max]) => ({ ilvl: ilvl!, min: min!, max: max! })) },
    A('block', '格挡率 +{v}', 'blockChance', ['offhand', 'bracer'], [4, 6], [9, 13], { w: 0.7, from: 8 }),
    A('dodge', '闪避率 +{v}', 'dodgeChance', ['boots', 'chest', 'ring'], [2, 3], [4, 6], { w: 0.7, from: 12 }),
    A('red_elite', '受到精英与首领的伤害降低 {v}', 'eliteReduction', ['chest', 'bracer', 'offhand'], [3, 5], [8, 12], { w: 0.7, from: 12 }),
    A('red_melee', '受到近战伤害降低 {v}', 'meleeReduction', ['chest', 'belt', 'amulet'], [3, 4], [6, 9], { minor: true, w: 0.7 }),
    A('red_ranged', '受到远程伤害降低 {v}', 'rangedReduction', ['chest', 'head', 'amulet'], [3, 4], [6, 9], { minor: true, w: 0.7 }),
    A('red_dot', '受到持续伤害降低 {v}', 'dotReduction', ['boots', 'belt'], [8, 12], [22, 32], { minor: true, w: 0.6 }),
    A('cc_red', '受控时间缩短 {v}', 'ccReduction', ['head', 'boots'], [8, 14], [22, 35], { minor: true, w: 0.7 }),
    A('shield', '护盾强度 +{v}', 'shieldPower', ['chest', 'offhand', 'amulet'], [6, 10], [20, 30], { w: 0.5, from: 10, cls: 'monk' }),
    A('healing', '受到的治疗 +{v}', 'healingReceived', ['belt', 'amulet'], [5, 8], [14, 22], { minor: true, w: 0.7 }),
    ...EL.filter((e) => e[1] !== 'holy').map(([k, el, n]) => A('r_' + k, `${n}抗性 +{v}`, `res:${el}`, [...ARMOR, 'amulet'], [4, 7], [11, 16], { minor: true, w: 0.45, group: 'res_single' })),
    // ── 杀伐 ──
    A('crit', '暴击率 +{v}', 'critChance', ['bracer', 'head', 'offhand', ...JEWEL], [1.5, 2.5], [3.5, 5.5], { w: 1.2 }),
    A('critdmg', '暴击伤害 +{v}', 'critDamage', ['weapon', ...JEWEL], [8, 14], [28, 45], { w: 1.1 }),
    A('aspd', '攻击速度 +{v}', 'attackSpeed', ['weapon', 'bracer', ...JEWEL], [3, 4], [5, 8], { kind: 'inc', w: 1.1 }),
    A('damage', '伤害 +{v}', 'damage', [...HAND, ...JEWEL], [3, 5], [8, 13], { w: 0.9 }),
    A('wpn_pct', '兵刃伤害提高 {v}', 'weaponDamage', ['weapon'], [4, 6], [9, 14], { kind: 'inc', w: 1, from: 5 }),
    A('elite', '对精英伤害 +{v}', 'dmgVsElite', [...HAND, 'amulet', 'bracer'], [4, 6], [9, 15], { w: 0.8 }),
    A('cc_dmg', '对受控敌人伤害 +{v}', 'dmgVsCC', [...HAND, 'ring'], [5, 8], [12, 20], { w: 0.7 }),
    A('low_dmg', '对气血低于 35% 的敌人伤害 +{v}', 'dmgVsLowLife', ['weapon', 'bracer', 'ring'], [5, 8], [14, 22], { w: 0.6, from: 8 }),
    A('high_dmg', '对气血高于 80% 的敌人伤害 +{v}', 'dmgVsHealthy', ['weapon', 'head', 'amulet'], [5, 8], [14, 22], { w: 0.6, from: 8 }),
    A('close_dmg', '对 5 米内敌人伤害 +{v}', 'dmgClose', ['bracer', 'belt', 'ring'], [4, 6], [8, 13], { w: 0.6, from: 10, group: 'range_dmg' }),
    A('far_dmg', '对 5 米外敌人伤害 +{v}', 'dmgFar', ['bracer', 'boots', 'ring'], [4, 6], [8, 13], { w: 0.6, from: 10, group: 'range_dmg' }),
    A('dot', '持续伤害 +{v}', 'dotDamage', ['weapon', 'bracer', 'amulet'], [6, 10], [18, 28], { w: 0.5, from: 6 }),
    A('area', '技能范围 +{v}', 'areaSize', ['head', 'offhand'], [4, 6], [8, 13], { w: 0.6 }),
    A('respen', '无视敌人 {v} 抗性', 'resPen', ['weapon', 'ring'], [2, 3], [5, 8], { w: 0.5, from: 20 }),
    A('st_dur', '施加的异常与控制时间延长 {v}', 'statusDuration', ['offhand', 'belt'], [6, 10], [16, 25], { minor: true, w: 0.6 }),
    A('st_chance', '异常触发几率提高 {v}', 'statusChance', ['weapon', 'bracer'], [8, 12], [20, 30], { minor: true, w: 0.5, cls: 'talisman' }),
    A('knock', '击退距离 +{v}', 'knockback', ['weapon', 'boots'], [10, 18], [30, 50], { minor: true, w: 0.5 }),
    ...EL.filter((e) => e[1] !== 'poison').map(([k, el, n]) => A('d_' + k, `${n}伤害 +{v}`, `dmg:${el}`, [...HAND, 'bracer', 'amulet'], [4, 7], [10, 16], { w: el === 'physical' ? 0.7 : 0.45, group: 'dmg_el' })),
    // ── 功法 ──
    A('t_primary', '主攻技能伤害 +{v}', 'tag:primary', ['weapon', 'bracer', 'ring'], [6, 9], [13, 20], { w: 0.7 }),
    A('t_core', '核心技能伤害 +{v}', 'tag:core', ['weapon', 'head', 'offhand'], [6, 9], [13, 20], { w: 0.8 }),
    A('t_ult', '大招伤害 +{v}', 'tag:ultimate', ['head', 'amulet'], [8, 12], [20, 32], { w: 0.5, from: 16 }),
    A('t_mob', '位移技能伤害 +{v}', 'tag:mobility', ['boots', 'belt'], [8, 12], [18, 28], { w: 0.5 }),
    A('t_sword', '飞剑技能伤害 +{v}', 'tag:flyingSword', ['offhand', 'chest', 'amulet'], [6, 9], [13, 20], { w: 0.7, cls: 'sword' }),
    A('t_melee', '近身技能伤害 +{v}', 'tag:melee', ['offhand', 'chest', 'amulet'], [6, 9], [13, 20], { w: 0.7, cls: 'monk' }),
    A('t_zone', '区域技能伤害 +{v}', 'tag:zone', ['offhand', 'chest'], [6, 9], [13, 20], { w: 0.6, cls: 'talisman' }),
    A('m_dmg', '召唤物伤害 +{v}', 'minionDamage', ['weapon', 'offhand', 'chest', 'ring'], [7, 11], [18, 28], { w: 0.6, cls: 'talisman' }),
    A('m_life', '召唤物气血 +{v}', 'minionLife', ['head', 'belt'], [10, 16], [30, 50], { w: 0.4, minor: true, cls: 'talisman' }),
    A('m_speed', '召唤物攻击与移动速度 +{v}', 'minionSpeed', ['boots', 'bracer'], [5, 8], [12, 18], { w: 0.4, minor: true, cls: 'talisman' }),
    ...SKILL_REFS.map((s) => { const i = (count[s.cls] = (count[s.cls] ?? -1) + 1); return A('s_' + s.id, `【${s.name}】伤害 +{v}`, `skill:${s.id}`, SKILL_SLOTS[i]!, [8, 12], [18, 28], { w: 0.32, cls: s.cls, group: 'skill', from: s.unlock }); }),
    // ── 周天 ──
    A('cdr', '冷却缩减 {v}', 'cooldown', ['head', 'offhand', 'belt', ...JEWEL], [3, 4], [5, 8], { w: 0.9 }),
    A('cost', '技能消耗降低 {v}', 'resourceCost', ['chest', 'offhand', 'amulet'], [3, 5], [6, 9], { w: 0.8 }),
    A('gain', '命中获取的职业资源 +{v}', 'resourceGain', ['weapon', 'belt', 'ring'], [6, 10], [16, 26], { w: 0.8 }),
    A('max_res', '职业资源上限 +{v}', 'maxResource', ['head', 'amulet', 'offhand'], [3, 6], [12, 20], { ...F, w: 0.5, from: 8 }),
    A('res_regen', '每秒回复 {v} 职业资源', 'resourceRegen', ['chest', 'amulet', 'head'], [0.4, 0.7], [1.6, 2.6], { ...F, w: 0.5, from: 10, dec: 1, cls: 'talisman' }),
    A('res_crit', '暴击回复 {v} 职业资源', 'resourceOnCrit', ['weapon', 'bracer', 'ring'], [0.5, 1], [2, 3.5], { ...F, w: 0.5, from: 12, dec: 1 }),
    A('res_kill', '击杀回复 {v} 职业资源', 'resourceOnKill', ['weapon', 'boots', 'belt'], [1, 1.5], [3, 5], { ...F, w: 0.6, dec: 1 }),
    // ── 行旅 ──
    A('move', '移动速度 +{v}', 'moveSpeed', ['boots', 'amulet'], [5, 7], [8, 12], { kind: 'inc', w: 1.4 }),
    A('dodge_cd', '御风闪避恢复时间 {v}', 'dodgeRecharge', ['boots', 'belt'], [-7, -11], [-14, -22], { kind: 'inc', w: 0.7 }),
    A('potion', '丹药效果 +{v}', 'potionPower', ['belt', 'chest'], [8, 15], [25, 40], { minor: true, w: 0.9 }),
    A('potion_n', '丹药携带数 +{v}', 'potionCharges', ['belt'], [1, 1], [1, 2], { ...F, minor: true, w: 0.5, from: 15 }),
    A('orb', '精血回复 +{v}', 'orbPower', ['belt', 'boots', 'ring'], [10, 18], [35, 55], { minor: true, w: 0.7 }),
    A('pickup', '拾取范围 +{v}', 'pickupRadius', ['boots', 'belt', 'bracer'], [20, 40], [60, 100], { kind: 'inc', minor: true }),
    A('gold', '灵石获取 +{v}', 'goldFind', ALL, [8, 15], [22, 35], { minor: true }),
    A('luck', '气运 +{v}', 'luck', [...JEWEL, 'head', 'belt'], [4, 7], [10, 16], { minor: true, w: 0.6 }),
    A('xp', '经验获取 +{v}', 'xpGain', ['head', ...JEWEL], [3, 6], [8, 12], { minor: true, w: 0.6 }),
  ],
});
