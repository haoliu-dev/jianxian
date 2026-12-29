import { defineContent } from '../../types';
/** 装备触发的状态。无 power 的为计时/叠层显示，数值由 it_buff 按装备 roll 挂上（状态结束自动撤销）。 */
export default defineContent({
  statuses: [
    { id: 'it_tunyun', name: '吞云', desc: '伤害提高', kind: 'buff', duration: 6, icon: 'potion', fx: 'buff_red' },
    { id: 'it_jifeng', name: '疾风', desc: '伤害提高', kind: 'buff', duration: 3, icon: 'wind', fx: 'buff_jade' },
    { id: 'it_duopo', name: '夺魄', desc: '伤害提高', kind: 'buff', duration: 15, icon: 'blood', fx: 'buff_red' },
    { id: 'it_lingquan', name: '灵泉倒灌', desc: '伤害提高', kind: 'buff', duration: 5, icon: 'spring', fx: 'buff_blue' },
    { id: 'it_wuxing', name: '五行轮转', desc: '每层伤害提高', kind: 'buff', duration: 6, maxStacks: 5, stacking: 'stack', icon: 'array' },
    { id: 'it_roarmark', name: '丧胆', desc: '受到的伤害提高 20%', kind: 'debuff', duration: 5, vulnerable: 0.2, fx: 'fear' },
    { id: 'set_lingxiao', name: '凌霄剑域', desc: '飞剑技能伤害提高 80%', kind: 'buff', duration: 1.2, power: { mods: [{ stat: 'tag:flyingSword', value: 0.8 }] }, icon: 'flying' },
    { id: 'set_duanyue', name: '断岳', desc: '近身技能伤害提高 100%', kind: 'buff', duration: 8, power: { mods: [{ stat: 'tag:melee', value: 1 }] }, icon: 'focus', fx: 'buff_gold' },
    { id: 'set_leiwei', name: '雷威', desc: '每层雷霆伤害提高 6%', kind: 'buff', duration: 6, maxStacks: 15, stacking: 'stack', power: { mods: [{ stat: 'dmg:lightning', value: 0.06 }] }, icon: 'wave' },
    { id: 'set_xiangmo', name: '降魔', desc: '每层核心技能伤害提高 25%', kind: 'buff', duration: 8, maxStacks: 6, stacking: 'stack', power: { mods: [{ stat: 'tag:core', value: 0.25 }] }, icon: 'guard', fx: 'buff_gold' },
    { id: 'lg_shizhan', name: '嗜战', desc: '每层攻击速度提高', kind: 'buff', duration: 4, maxStacks: 15, stacking: 'stack', icon: 'blood' },
    { id: 'lg_tongchu', name: '痛楚', desc: '伤害提高', kind: 'buff', duration: 20, icon: 'blood' },
    { id: 'lg_frost', name: '寒域', desc: '移动减缓 40%', kind: 'debuff', duration: 1, slow: 0.4, hidden: true },
    { id: 'lg_venom', name: '龙涎', desc: '中毒，且受到的伤害提高 10%', kind: 'debuff', duration: 5, vulnerable: 0.1, fx: 'poison' },
    { id: 'elx_might', name: '虎骨酒', desc: '伤害提高 10%', kind: 'buff', duration: 300, power: { mods: [{ stat: 'damage', value: 0.1 }] }, icon: 'blood' },
    { id: 'elx_iron', name: '铁皮散', desc: '受到的伤害降低 8%', kind: 'buff', duration: 300, power: { mods: [{ stat: 'damageReduction', value: 0.08 }] }, icon: 'guard' },
    { id: 'elx_luck', name: '寻龙香', desc: '气运与灵石获取提高 25%', kind: 'buff', duration: 300, power: { mods: [{ stat: 'luck', value: 0.25 }, { stat: 'goldFind', value: 0.25 }] }, icon: 'spring' },
    { id: 'elx_sage', name: '悟道茶', desc: '经验获取提高 15%', kind: 'buff', duration: 300, power: { mods: [{ stat: 'xpGain', value: 0.15 }] }, icon: 'wind' },
  ],
});
