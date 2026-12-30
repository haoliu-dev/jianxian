import { defineContent, type GemDef, type ItemSlot, type StatId } from '../../types';
const TIERS = ['碎', '裂', '朴', '琢', '莹', '曜', '玄', '帝'];
type E = GemDef['effects'][number];
/** 数值按 8 阶给出首尾，中间按 1.45 次幂上升：后几阶更值得追。 */
const E = (slots: ItemSlot[], stat: StatId, text: string, a: number, b: number, o: { pct?: boolean; kind?: 'inc' } = { pct: true }): E => ({ slots, stat, text, ...o, values: TIERS.map((_, i) => { const v = a + (b - a) * Math.pow(i / 7, 1.45); return o.pct ? Math.round(v * 1000) / 1000 : Math.round(v); }) });
const HAND: ItemSlot[] = ['weapon', 'offhand'], JEWEL: ItemSlot[] = ['amulet', 'ring'];
const F = {};
const G = (id: string, name: string, color: number, effects: E[]): GemDef => ({ id, name, color, icon: id, tiers: TIERS.map((t) => t + name), effects });

export default defineContent({
  gems: [
    G('gem_fire', '赤髓', 0xff5a2a, [E(HAND, 'damage', '伤害 +{v}', 0.02, 0.14), E(['head'], 'dmg:fire', '火焰伤害 +{v}', 0.03, 0.2), { ...E(['chest'], 'thorns', '近战攻击者受到 {v} 伤害', 10, 3000, F), values: [10, 23, 51, 116, 262, 591, 1330, 3000] }, E(JEWEL, 'dmgVsElite', '对精英伤害 +{v}', 0.02, 0.12)]),
    G('gem_ice', '玄晶', 0x8fd0ff, [E(HAND, 'critDamage', '暴击伤害 +{v}', 0.06, 0.45), E(['head'], 'cooldown', '护身与身法冷却缩减 {v}', 0.02, 0.1), E(['chest'], 'maxLife', '气血上限 +{v}', 0.03, 0.14, { pct: true, kind: 'inc' }), E(JEWEL, 'resAll', '全抗性 +{v}', 0.015, 0.07)]),
    G('gem_thunder', '紫电', 0xa88aff, [E(HAND, 'attackSpeed', '攻击速度 +{v}', 0.02, 0.09, { pct: true, kind: 'inc' }), E(['head'], 'critChance', '暴击率 +{v}', 0.01, 0.05), E(['chest'], 'dodgeChance', '闪避率 +{v}', 0.01, 0.06), E(JEWEL, 'critDamage', '暴击伤害 +{v}', 0.04, 0.25)]),
    G('gem_jade', '青琅玕', 0x6fe0a0, [E(HAND, 'lifeOnHit', '击中回复 {v} 气血', 1, 22, F), E(['head'], 'lifeOnKill', '击杀回复 {v} 气血', 3, 70, F), E(['chest'], 'vit', '体魄 +{v}', 3, 50, F), E(JEWEL, 'shieldPower', '护盾强度 +{v}', 0.05, 0.4)]),
    G('gem_gold', '黄庭珠', 0xffd070, [E(HAND, 'main', '道基 +{v}', 4, 95, F), E(['head'], 'areaSize', '技能范围 +{v}', 0.02, 0.12), E(['chest'], 'armor', '护甲 +{v}', 8, 280, F), E(JEWEL, 'resourceCost', '技能消耗降低 {v}', 0.02, 0.09)]),
  ],
});
