import { defineContent, type GemDef, type ItemSlot, type LegendaryGemDef, type StatId } from '../../types';
import { pct as p } from '../../patch';
const TIERS = ['碎', '裂', '朴', '琢', '莹', '曜', '玄', '帝'];
type E = GemDef['effects'][number];
/** 数值按 8 阶给出首尾，中间按 1.45 次幂上升：后几阶更值得追。 */
const E = (slots: ItemSlot[], stat: StatId, text: string, a: number, b: number, o: { pct?: boolean; kind?: 'inc' } = { pct: true }): E => ({ slots, stat, text, ...o, values: TIERS.map((_, i) => { const v = a + (b - a) * Math.pow(i / 7, 1.45); return o.pct ? Math.round(v * 1000) / 1000 : Math.round(v); }) });
const HAND: ItemSlot[] = ['weapon', 'offhand'], JEWEL: ItemSlot[] = ['amulet', 'ring'];
const F = {};
const G = (id: string, name: string, color: number, effects: E[]): GemDef => ({ id, name, color, icon: id, tiers: TIERS.map((t) => t + name), effects });
const L = (d: Omit<LegendaryGemDef, 'maxLevel' | 'icon'>): LegendaryGemDef => ({ ...d, maxLevel: 100, icon: d.id });

export default defineContent({
  gems: [
    G('gem_fire', '赤髓', 0xff5a2a, [E(HAND, 'damage', '伤害 +{v}', 0.02, 0.14), E(['head'], 'dmg:fire', '火焰伤害 +{v}', 0.03, 0.2), { ...E(['chest'], 'thorns', '近战攻击者受到 {v} 伤害', 10, 3000, F), values: [10, 23, 51, 116, 262, 591, 1330, 3000] }, E(JEWEL, 'dmgVsElite', '对精英伤害 +{v}', 0.02, 0.12)]),
    G('gem_ice', '玄晶', 0x8fd0ff, [E(HAND, 'critDamage', '暴击伤害 +{v}', 0.06, 0.45), E(['head'], 'cooldown', '冷却缩减 {v}', 0.02, 0.1), E(['chest'], 'maxLife', '气血上限 +{v}', 0.03, 0.14, { pct: true, kind: 'inc' }), E(JEWEL, 'resAll', '全抗性 +{v}', 0.015, 0.07)]),
    G('gem_thunder', '紫电', 0xa88aff, [E(HAND, 'attackSpeed', '攻击速度 +{v}', 0.02, 0.09, { pct: true, kind: 'inc' }), E(['head'], 'critChance', '暴击率 +{v}', 0.01, 0.05), E(['chest'], 'dodgeChance', '闪避率 +{v}', 0.01, 0.06), E(JEWEL, 'critDamage', '暴击伤害 +{v}', 0.04, 0.25)]),
    G('gem_jade', '青琅玕', 0x6fe0a0, [E(HAND, 'lifeOnHit', '击中回复 {v} 气血', 1, 22, F), E(['head'], 'maxResource', '职业资源上限 +{v}', 3, 25, F), E(['chest'], 'vit', '体魄 +{v}', 3, 50, F), E(JEWEL, 'lifeRegen', '每秒回复 {v} 气血', 1, 30, F)]),
    G('gem_gold', '黄庭珠', 0xffd070, [E(HAND, 'main', '道基 +{v}', 4, 95, F), E(['head'], 'luck', '气运 +{v}', 0.04, 0.25), E(['chest'], 'armor', '护甲 +{v}', 8, 280, F), E(JEWEL, 'goldFind', '灵石获取 +{v}', 0.06, 0.4)]),
  ],
  /** 传说宝石：只能嵌入项坠与戒指。level = tier。 */
  legendaryGems: [
    L({ id: 'lg_kunxian', name: '困仙石', color: 0x9a8aff, lore: '困住过一位仙人。仙人出来以后，反倒觉得外面挤。', desc: (n) => `对受控敌人伤害提高 ${p(0.12 + n * 0.003)}。`, power: (n) => ({ mods: [{ stat: 'dmgVsCC', value: 0.12 + n * 0.003 }] }), rank25: { desc: '8 米内的敌人移动减缓 40%。', power: { aura: [{ radius: 8, to: 'enemies', status: { id: 'lg_frost', duration: 1 } }] } } }),
    L({ id: 'lg_shizhan', name: '嗜战赤珠', color: 0xc8321e, lore: '离血三日便会褪色，所以从没有人见过它褪色。', desc: (n) => `命中敌人时攻击速度提高 ${p(0.01 + n * 0.0001)}，持续 4 秒，至多 15 层。`, power: (n) => ({ triggers: [{ on: 'hit', do: [{ kind: 'call', fn: 'it_buff', args: { status: 'lg_shizhan', stat: 'attackSpeed', kind: 'inc', value: 0.01 + n * 0.0001 } }] }] }), rank25: { desc: '冷却缩减提高 10%。', power: { mods: [{ stat: 'cooldown', value: 0.1 }] } } }),
    L({ id: 'lg_shepo', name: '摄魄珠', color: 0xffa040, lore: '里面的人影在敲，敲了三百年，节奏一直没乱。', desc: (n) => `对精英伤害提高 ${p(0.1 + n * 0.0025)}。`, power: (n) => ({ mods: [{ stat: 'dmgVsElite', value: 0.1 + n * 0.0025 }] }), rank25: { desc: '受到精英与首领的伤害降低 12%。', power: { mods: [{ stat: 'eliteReduction', value: 0.12 }] } } }),
    L({ id: 'lg_tongchu', name: '痛楚舍利', color: 0xffe0a0, lore: '高僧说疼是空的。烧完之后，剩下的就是这个。', desc: (n) => `击杀精英后 20 秒内伤害提高 ${p(0.15 + n * 0.002)}。`, power: (n) => ({ triggers: [{ on: 'kill', if: { targetElite: true }, do: [{ kind: 'call', fn: 'it_buff', args: { status: 'lg_tongchu', stat: 'damage', value: 0.15 + n * 0.002 } }] }] }), rank25: { desc: '精英死亡时你回复 15% 气血。', power: { triggers: [{ on: 'kill', if: { targetElite: true }, do: [{ kind: 'heal', pct: 0.15 }] }] } } }),
    L({ id: 'lg_dulong', name: '毒龙胆', color: 0x8bbf3a, lore: '苦的。所有尝过的人都这么说，然后不再说别的。', desc: (n) => `命中时 20% 概率喷出龙涎，对 2.5 米内造成 ${p(0.8 + n * 0.03)} 毒蛊伤害并使其中毒（每 0.3 秒至多一次）。`, power: (n) => ({ triggers: [{ on: 'hit', chance: 0.2, icd: 0.3, do: [{ kind: 'fx', id: 'venom_burst', anchor: 'origin', scale: 2.5 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 2.5 }, damage: { coef: 0.8 + n * 0.03, element: 'poison', weight: 'light', statuses: [{ id: 'poison' }] } }] }] }), rank25: { desc: '中毒的敌人受到你的伤害提高 10%，持续 5 秒。', power: { triggers: [{ on: 'statusApply', if: { skill: 'poison' }, do: [{ kind: 'status', to: 'target', id: 'lg_venom' }] }] } } }),
    L({ id: 'lg_huichun', name: '回春藤心', color: 0x5fe0a0, lore: '长在坟上的藤，专挑死得不甘心的开花。', desc: (n) => `每秒回复 ${Math.round(10 + n * 1)} 气血。`, power: (n) => ({ mods: [{ stat: 'lifeRegen', value: Math.round(10 + n * 1) }] }), rank25: { desc: '受控时间缩短 30%。', power: { mods: [{ stat: 'ccReduction', value: 0.3 }] } } }),
    L({ id: 'lg_taixu', name: '太虚镜砂', color: 0xbfe6ff, lore: '一粒砂里看得见整座天宫。看得见，走不进去。', desc: (n) => `对 5 米外敌人伤害提高 ${p(0.1 + n * 0.003)}。`, power: (n) => ({ mods: [{ stat: 'dmgFar', value: 0.1 + n * 0.003 }] }), rank25: { desc: '命中 5 米外的敌人时有 20% 概率使其眩晕 0.8 秒。', power: { triggers: [{ on: 'hit', chance: 0.2, if: { distAbove: 5 }, do: [{ kind: 'status', to: 'target', id: 'stun', duration: 0.8 }] }] } } }),
    L({ id: 'lg_mingwang', name: '明王骨', color: 0xffc46a, lore: '敲上去是钟声。敲第二下，是有人在里面应。', desc: (n) => `受到伤害时获得 ${p(0.06 + n * 0.001)} 气血上限的护盾，持续 4 秒（冷却 4 秒）。`, power: (n) => ({ triggers: [{ on: 'hurt', icd: 4, do: [{ kind: 'shield', pct: 0.06 + n * 0.001, duration: 4 }] }] }), rank25: { desc: '有护盾时伤害提高 12%。', power: { dynamic: [{ per: 'shield', max: 0.01, mod: { stat: 'damage', value: 12 } }] } } }),
  ],
});
