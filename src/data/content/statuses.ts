import { defineContent } from '../types';
/** 通用异常与增益。职业/怪物专属状态写在各自文件里。 */
export default defineContent({
  statuses: [
    { id: 'burn', name: '灼烧', desc: '持续受到火焰伤害', kind: 'debuff', duration: 3, maxStacks: 3, stacking: 'stack', dot: { element: 'fire', coef: 0.35, interval: 0.5 }, tint: 0xff7a2a, fx: 'burn' },
    { id: 'shock', name: '感电', desc: '受到的伤害提高 15%', kind: 'debuff', duration: 4, vulnerable: 0.15, tint: 0x9fd0ff, fx: 'shock' },
    { id: 'chill', name: '霜寒', desc: '移动减缓 40%', kind: 'debuff', duration: 2.5, slow: 0.4, tint: 0x8fc8ff, fx: 'chill' },
    { id: 'freeze', name: '冰封', desc: '无法行动，被击杀时碎裂', kind: 'cc', duration: 1.5, cc: 'freeze', tint: 0xbfe6ff, fx: 'freeze' },
    { id: 'poison', name: '中毒', desc: '持续受到毒蛊伤害', kind: 'debuff', duration: 5, maxStacks: 5, stacking: 'stack', dot: { element: 'poison', coef: 0.22, interval: 0.5 }, tint: 0x8bbf3a, fx: 'poison' },
    { id: 'sunder', name: '破甲', desc: '每层受到的伤害提高 4%', kind: 'debuff', duration: 5, maxStacks: 5, stacking: 'stack', vulnerable: 0.04, fx: 'sunder' },
    { id: 'stun', name: '眩晕', desc: '无法行动', kind: 'cc', duration: 1.2, cc: 'stun', fx: 'stun' },
    { id: 'fear', name: '恐惧', desc: '四散奔逃', kind: 'cc', duration: 2, cc: 'fear', fx: 'fear' },
    { id: 'root', name: '缚地', desc: '无法移动', kind: 'cc', duration: 1.5, cc: 'root', fx: 'root' },
    { id: 'slow', name: '迟滞', desc: '移动减缓 50%', kind: 'debuff', duration: 1.5, slow: 0.5 },
    { id: 'landing_ward', name: '护体灵光', desc: '站稳之前妖怪看不见你，也伤不到你；一动手脚，片刻后散去', kind: 'buff', duration: 10, icon: 'spring', fx: 'roar_ward' },
    { id: 'shrine_blood', name: '血祭', desc: '伤害提高 40%', kind: 'buff', duration: 30, power: { mods: [{ stat: 'damage', value: 0.4 }] }, fx: 'buff_red', icon: 'blood' },
    { id: 'shrine_wind', name: '御风', desc: '移动速度提高 25%，攻击速度提高 20%', kind: 'buff', duration: 30, power: { mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.25 }, { stat: 'attackSpeed', kind: 'inc', value: 0.2 }] }, fx: 'buff_jade', icon: 'wind' },
    { id: 'shrine_guard', name: '不坏', desc: '气血上限提高 30%，每秒回复 2% 气血', kind: 'buff', duration: 30, power: { mods: [{ stat: 'maxLife', kind: 'inc', value: 0.3 }], triggers: [{ on: 'interval', every: 1, do: [{ kind: 'heal', pct: 0.02 }] }] }, fx: 'buff_gold', icon: 'guard' },
    { id: 'shrine_spring', name: '涌泉', desc: '技能消耗降低 50%，冷却缩减 25%', kind: 'buff', duration: 30, power: { mods: [{ stat: 'resourceCost', value: 0.5 }, { stat: 'cooldown', value: 0.25 }] }, fx: 'buff_blue', icon: 'spring' },
  ],
  shrines: [
    { id: 'blood', name: '血祭坛', desc: '伤害提高 40%，持续 30 秒', duration: 30, status: 'shrine_blood', color: 0xc8321e },
    { id: 'wind', name: '御风坛', desc: '移动与攻击加快，持续 30 秒', duration: 30, status: 'shrine_wind', color: 0x5fb8a0 },
    { id: 'guard', name: '不坏坛', desc: '气血上限提高并持续回血，持续 30 秒', duration: 30, status: 'shrine_guard', color: 0xc9a35a },
    { id: 'spring', name: '涌泉坛', desc: '消耗减半、冷却加快，持续 30 秒', duration: 30, status: 'shrine_spring', color: 0x6fb4ff },
  ],
});
