import { defineContent } from '../../types';
/** 附魔特效挂的状态。没写 power 的，数值由 it_buff 按品级挂上，状态结束自动撤销。 */
export default defineContent({
  statuses: [
    { id: 'charm_crack', name: '破绽', desc: '叠满三道后，战技将其引爆', kind: 'debuff', duration: 10, maxStacks: 3, stacking: 'stack', icon: 'wound', fx: 'charm_crack' },
    { id: 'charm_shihou', name: '狮吼', desc: '受到的伤害提高', kind: 'debuff', duration: 4, maxStacks: 40, vulnerable: 0.01, icon: 'roar', fx: 'seal_mark' },
    { id: 'charm_buting', name: '不停', desc: '伤害提高', kind: 'buff', duration: 3, icon: 'speed', fx: 'charm_wind' },
    { id: 'charm_xiangmo', name: '降魔', desc: '金印随下一次反震砸出去', kind: 'buff', duration: 8, maxStacks: 6, stacking: 'stack', icon: 'guard', fx: 'charm_xiangmo' },
  ],
});
