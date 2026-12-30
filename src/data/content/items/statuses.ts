import { defineContent } from '../../types';
/** 装备触发的状态。无 power 的为计时/叠层显示，数值由 it_buff 按装备 roll 挂上（状态结束自动撤销）。 */
export default defineContent({
  statuses: [
    { id: 'it_tunyun', name: '吞云', desc: '伤害提高', kind: 'buff', duration: 10, icon: 'potion', fx: 'buff_red' },
    { id: 'it_jifeng', name: '疾风', desc: '伤害提高', kind: 'buff', duration: 3, icon: 'wind', fx: 'buff_jade' },
    { id: 'it_duopo', name: '夺魄', desc: '伤害提高', kind: 'buff', duration: 25, icon: 'blood', fx: 'buff_red' },
    { id: 'it_lingquan', name: '灵泉倒灌', desc: '伤害提高', kind: 'buff', duration: 5, icon: 'spring', fx: 'buff_blue' },
    { id: 'it_wuxing', name: '五行轮转', desc: '每层伤害提高', kind: 'buff', duration: 6, maxStacks: 5, stacking: 'stack', icon: 'array' },
    { id: 'it_roarmark', name: '丧胆', desc: '受到的伤害提高 20%', kind: 'debuff', duration: 5, vulnerable: 0.2, fx: 'fear' },
    { id: 'set_lingxiao', name: '凌霄剑域', desc: '飞剑技能伤害提高 60%', kind: 'buff', duration: 1.2, power: { mods: [{ stat: 'tag:flyingSword', value: 0.6 }] }, icon: 'flying' },
    { id: 'seal_crack', name: '破绽', desc: '叠满三道后，范围攻击将其引爆', kind: 'debuff', duration: 10, maxStacks: 3, stacking: 'stack', icon: 'wound', fx: 'seal_crack' },
    { id: 'seal_repay', name: '还报', desc: '挨的打正在攒着，到时一并还回去', kind: 'buff', duration: 4, icon: 'guard', fx: 'buff_jade' },
    { id: 'seal_stride', name: '踏罡', desc: '身法不耗次数', kind: 'buff', duration: 4, maxStacks: 2, stacking: 'stack', icon: 'dodge' },
    { id: 'set_duanyue', name: '断岳', desc: '近身技能伤害提高 100%', kind: 'buff', duration: 12, power: { mods: [{ stat: 'tag:melee', value: 1 }] }, icon: 'focus', fx: 'buff_gold' },
    { id: 'set_leiwei', name: '雷威', desc: '每层雷霆伤害提高 6%', kind: 'buff', duration: 6, maxStacks: 15, stacking: 'stack', power: { mods: [{ stat: 'dmg:lightning', value: 0.06 }] }, icon: 'wave' },
    { id: 'set_xiangmo', name: '降魔', desc: '每层范围攻击伤害提高 18%', kind: 'buff', duration: 8, maxStacks: 6, stacking: 'stack', power: { mods: [{ stat: 'tag:core', value: 0.18 }] }, icon: 'guard', fx: 'buff_gold' },
  ],
});
