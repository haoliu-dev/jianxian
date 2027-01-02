import { defineContent } from '../../types';
import { call } from '../../monsterkit';
/** 怪物与首领专用状态。 */
export default defineContent({
  statuses: [
    { id: 'winded', name: '力竭', desc: '停手喘息，受到的伤害提高 25%', kind: 'debuff', duration: 2.4, vulnerable: 0.25, slow: 0.6, fx: 'winded', tint: 0x6a7a88 },
    { id: 'brace', name: '蓄势', desc: '普攻几乎敲不动。用范围招或绝技打散它', kind: 'buff', duration: 3, power: { flags: { braced: 1 } }, fx: 'brace' },
    { id: 'pack_lead', name: '领头', desc: '领头的', kind: 'buff', duration: 1e6, hidden: true },
    { id: 'exposed', name: '破绽', desc: '受到的伤害提高 40%', kind: 'debuff', duration: 1.6, vulnerable: 0.4, fx: 'winded', tint: 0xffc46a },
    { id: 'dizzy', name: '撞晕', desc: '动弹不得，受到的伤害提高 40%', kind: 'cc', cc: 'stun', duration: 2.4, vulnerable: 0.4, fx: 'winded' },
    { id: 'guard_broken', name: '碎盾', desc: '盾已碎裂，受到的伤害提高 25%', kind: 'debuff', duration: 1e6, vulnerable: 0.25, power: { flags: { noShield: 1 } }, fx: 'guard_broken' },
    { id: 'shield_down', name: '露隙', desc: '出枪时盾移开', kind: 'debuff', duration: 0.6, power: { flags: { noShield: 1 } }, hidden: true },
    { id: 'phalanx', name: '结阵', desc: '与同袍并肩，正面几乎打不动', kind: 'buff', duration: 0.5, power: { flags: { phalanx: 1 }, mods: [{ stat: 'moveSpeed', kind: 'more', value: -0.3 }] }, fx: 'phalanx' },
    { id: 'stone_open', name: '露心', desc: '石皮张开，受到的伤害大增', kind: 'debuff', duration: 1.6, vulnerable: 0.45, power: { mods: [{ stat: 'damageReduction', value: -0.45 }] }, fx: 'stone_open' },
    { id: 'life_seal', name: '气脉封住', desc: '暂时回不了血，也喝不了药。首领蓄势要打散，或亲手开护身顶住', kind: 'debuff', duration: 14, power: { flags: { noheal: 1 } }, fx: 'poison' },
    // ── 个性时刻 ──
    { id: 'gang_leader', name: '头目', desc: '他一倒，剩下的就散了', kind: 'buff', duration: 1e6, fx: 'gang_leader', hidden: true },
    { id: 'mob_shield', name: '有人挡刀', desc: '身边的喽啰替他挡着，受到的伤害降低 80%。先清喽啰', kind: 'buff', duration: 7, power: { mods: [{ stat: 'damageReduction', value: 0.8 }], triggers: [{ on: 'interval', every: 0.2, do: [call('mob_shield_check')] }] }, fx: 'mob_shield' },
    { id: 'gang_spirit', name: '壮胆', desc: '移动与出手加快', kind: 'buff', duration: 6, power: { mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.25 }, { stat: 'attackSpeed', kind: 'inc', value: 0.2 }] } },
    { id: 'rout', name: '溃逃', desc: '扭头就跑，受到的伤害提高 40%', kind: 'cc', cc: 'fear', duration: 4, vulnerable: 0.4, power: { mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.35 }] }, fx: 'rout' },
    { id: 'begging', name: '讨封', desc: '作揖求你一句话。别打它', kind: 'buff', duration: 2.8, power: { triggers: [{ on: 'hurt', do: [call('weasel_spurn')] }] }, fx: 'begging' },
    { id: 'spurned', name: '恼羞成怒', desc: '伤害提高 40%，移动与出手加快', kind: 'buff', duration: 1e6, power: { mods: [{ stat: 'damage', value: 0.4 }, { stat: 'attackSpeed', kind: 'inc', value: 0.25 }, { stat: 'moveSpeed', kind: 'inc', value: 0.15 }] }, fx: 'mb_fury', tint: 0xc03a18 },
    { id: 'umbrella', name: '合伞', desc: '缩在伞里，几乎打不动；伞开时喷一蓬孢子', kind: 'buff', duration: 1.5, power: { mods: [{ stat: 'damageReduction', value: 0.85 }] }, fx: 'umbrella' },
    { id: 'husk', name: '空壳', desc: '里头没有人。打碎它，真身受创', kind: 'buff', duration: 1e6, fx: 'husk', tint: 0xc08a3a, hidden: true },
    { id: 'husk_bond', name: '壳在人在', desc: '旧壳替他挡着，受到的伤害降低 80%。先打碎壳', kind: 'buff', duration: 1e6, power: { mods: [{ stat: 'damageReduction', value: 0.8 }], triggers: [{ on: 'interval', every: 0.5, do: [call('husk_bond_check')] }] }, fx: 'mob_shield' },
    { id: 'ge_nailed', name: '钉住', desc: '第九枚钉穿肩而过，动弹不得', kind: 'debuff', duration: 3.6, power: { flags: { pinned: 1 } }, tint: 0xc99a48 },
    { id: 'cicada_wings', name: '残翼', desc: '背生蝉翼，来去如风', kind: 'buff', duration: 1e6, power: { flags: { fly: 1 }, mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.35 }] }, fx: 'cicada_wings', hidden: true },
    // ── 小头目 / 首领 ──
    { id: 'mb_presence', name: '气焰', desc: '小头目', kind: 'buff', duration: 1e6, fx: 'mb_presence', hidden: true },
    { id: 'mb_fury', name: '困兽', desc: '出手加快', kind: 'buff', duration: 1e6, power: { mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.18 }, { stat: 'moveSpeed', kind: 'inc', value: 0.15 }] }, fx: 'mb_fury' },
    { id: 'boss_enrage', name: '狂暴', desc: '伤害与速度不断提高', kind: 'buff', duration: 1e6, maxStacks: 30, stacking: 'stack', power: { mods: [{ stat: 'damage', value: 0.25 }, { stat: 'attackSpeed', kind: 'inc', value: 0.04 }] }, tint: 0xff3010, fx: 'mb_fury' },
  ],
});
