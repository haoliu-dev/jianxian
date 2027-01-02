import type { AttrId } from '../../attrs';
import { defineContent } from '../../types';
type Piece = [string, string, string, AttrId[], string?];
const P = (l: Piece[]) => l.map(([id, name, base, affixes, lore]) => ({ id, name, base, affixes, ...(lore ? { lore } : {}) }));
/** 六套装，每派两套，2/4/6 件。2 件改手感，4 件定循环，6 件给爆发来源。 */
export default defineContent({
  sets: [
    { id: 'set_lingxiao', name: '凌霄遗剑', cls: 'sword', minLevel: 20,
      pieces: P([['lx_head', '凌霄·剑冠', 'head_cloud', ['atk'], '掌门冠。掌门死前把它埋了，又后悔，挖出来戴上。'], ['lx_chest', '凌霄·剑袍', 'chest_cloud', ['surge']], ['lx_bracer', '凌霄·御剑腕', 'bracer_cloud', ['crit']], ['lx_belt', '凌霄·悬剑带', 'belt_cloud', ['cdr', 'atk']], ['lx_boots', '凌霄·踏剑履', 'boots_thunder', ['atk']], ['lx_off', '凌霄·万剑匣', 'off_sheath_jade', ['atk'], '匣上刻着三百七十二个名字，每柄剑一个。']]),
      bonuses: [
        { count: 2, worth: [0, 0], desc: '战技冷却缩短 15%。', power: { mods: [{ stat: 'cd:sw_wave', value: 0.15 }] } },
        { count: 4, worth: [0, 0], desc: '普攻与战技伤害提高 25%。', power: { mods: [{ stat: 'tag:primary', value: 0.25 }, { stat: 'tag:core', value: 0.25 }] } },
        { count: 6, worth: [0, 0], desc: '所有伤害提高 40%。', power: { mods: [{ stat: 'damage', value: 0.4 }] } },
      ] },
    { id: 'set_duanyue', name: '断岳孤锋', cls: 'sword', minLevel: 24,
      pieces: P([['dy_head', '断岳·铁笠', 'head_ghost', ['crit', 'atk'], '笠檐缺了一角，那一角在他仇人的喉咙里。'], ['dy_chest', '断岳·残甲', 'chest_soldier', []], ['dy_bracer', '断岳·缚腕', 'bracer_ghost', ['crit']], ['dy_belt', '断岳·绞索', 'belt_bone', ['surge', 'atk']], ['dy_boots', '断岳·草履', 'boots_grave', ['atk']], ['dy_amulet', '断岳·山骨', 'amulet_eye', ['critdmg', 'atk'], '一小块山。大的那块还在他背上。']]),
      bonuses: [
        { count: 2, worth: [0.04, 0], needs: ['sw_flow'], desc: '流云三式每次命中，多攒 1 点能量。', power: { triggers: [{ on: 'hit', if: { skill: 'sw_flow' }, icd: 0.1, do: [{ kind: 'momentum', amount: 1 }] }] } },
        { count: 4, worth: [0.03, 0], needs: ['sw_heaven'], desc: '绝技命中后，12 秒内近身技能伤害提高 100%。', power: { triggers: [{ on: 'hit', if: { skill: 'sw_heaven' }, do: [{ kind: 'status', to: 'self', id: 'set_duanyue' }] }] } },
        { count: 6, worth: [0.9, 0], needs: ['sw_heaven'], desc: '放绝技后，剑影重现此招，造成 220% 的伤害，并返还 16 点以上能量。', power: { triggers: [{ on: 'hit', if: { skill: 'sw_heaven' }, do: [{ kind: 'call', fn: 'it_pierce', args: { base: 16, per: 2, max: 26 } }] }, { on: 'cast', if: { skill: 'sw_heaven' }, do: [{ kind: 'call', fn: 'it_echo', args: { mult: 2.2, wait: 0.4 } }] }] } },
      ] },
    { id: 'set_leibu', name: '五雷天师', cls: 'talisman', minLevel: 20,
      pieces: P([['lb_head', '五雷·雷纹冠', 'head_cloud', ['crit', 'atk'], '天师被自己请来的雷劈中，头冠完好，天师不完好。'], ['lb_chest', '五雷·法衣', 'chest_cloud', ['surge']], ['lb_bracer', '五雷·掌心印', 'bracer_cloud', ['crit']], ['lb_belt', '五雷·令旗带', 'belt_cloud', ['cdr', 'atk']], ['lb_boots', '五雷·禹步履', 'boots_thunder', ['atk']], ['lb_off', '五雷·都功印', 'off_seal_jade', ['atk'], '印泥是红的，但不是朱砂。']]),
      bonuses: [
        { count: 2, worth: [0, 0], desc: '战技冷却缩短 15%。', power: { mods: [{ stat: 'cd:ta_frost', value: 0.15 }] } },
        { count: 4, worth: [0, 0], desc: '普攻与战技伤害提高 25%。', power: { mods: [{ stat: 'tag:primary', value: 0.25 }, { stat: 'tag:core', value: 0.25 }] } },
        { count: 6, worth: [0, 0], desc: '所有伤害提高 40%。', power: { mods: [{ stat: 'damage', value: 0.4 }] } },
      ] },
    { id: 'set_zhiyi', name: '纸衣神君', cls: 'talisman', minLevel: 24,
      pieces: P([['zy_head', '纸衣·面具', 'head_ghost', ['crit', 'atk'], '面具后面还是一张纸。'], ['zy_chest', '纸衣·寿袍', 'chest_heaven', ['atk']], ['zy_bracer', '纸衣·剪刀腕', 'bracer_ghost', []], ['zy_belt', '纸衣·白绦', 'belt_bone', ['cdr', 'atk']], ['zy_boots', '纸衣·纸靴', 'boots_grave', ['atk']], ['zy_amulet', '纸衣·买路钱', 'amulet_moon', ['critdmg', 'atk'], '神君从不走夜路。夜路会自己过来，收了钱再走。']]),
      bonuses: [
        { count: 2, worth: [0, 0], desc: '闪避多 1 次充能。', power: { mods: [{ stat: 'dodgeCharges', value: 1 }] } },
        { count: 4, worth: [0, 0], desc: '对受控的敌人伤害提高 30%。', power: { mods: [{ stat: 'dmgVsCC', value: 0.3 }] } },
        { count: 6, worth: [0, 0], desc: '所有伤害提高 40%。', power: { mods: [{ stat: 'damage', value: 0.4 }] } },
      ] },
    { id: 'set_budong', name: '不动明王', cls: 'monk', minLevel: 20,
      pieces: P([['bd_head', '不动·怒目盔', 'head_ghost', ['life', 'atk'], '怒目是因为盔太紧。'], ['bd_chest', '不动·磐石衣', 'chest_soldier', ['mastery']], ['bd_bracer', '不动·锁骨环', 'bracer_ghost', ['mastery', 'life']], ['bd_belt', '不动·千钧带', 'belt_bone', ['mastery', 'life']], ['bd_boots', '不动·生根履', 'boots_grave', ['life', 'atk']], ['bd_off', '不动·火焰光背', 'off_bowl', ['cdr'], '背后有火的人，从来不怕冷，也从来不能回头。']]),
      bonuses: [
        { count: 2, worth: [0.04, 0], desc: '格挡率提高 15%，反震力提高 100%。', power: { mods: [{ stat: 'blockChance', value: 0.15 }, { stat: 'thorns', kind: 'inc', value: 1 }] } },
        { count: 4, worth: [0.33, 0], desc: '受到伤害时，对 5 米内所有敌人造成反震力 280% 的金光伤害（每 0.25 秒至多一次）；放战技时以四倍威力触发一次。', power: { mods: [{ stat: 'meleeReduction', value: 0.15 }], triggers: [{ on: 'hurt', icd: 0.25, do: [{ kind: 'call', fn: 'it_thorns_nova', args: { mult: 2.8, r: 5 } }] }, { on: 'cast', if: { tag: 'core' }, do: [{ kind: 'call', fn: 'it_thorns_nova', args: { mult: 11.2, r: 5 } }] }] } },
        { count: 6, worth: [1.45, 0], needs: ['mo_iron'], desc: '金身冷却缩短 40%，期间每秒以反震力震伤 7 米内的敌人；每挨 6 下重重一震。', power: { mods: [{ stat: 'cd:mo_iron', value: 0.4 }], triggers: [{ on: 'interval', every: 1, if: { selfStatus: 'mo_iron' }, do: [{ kind: 'call', fn: 'it_thorns_nova', args: { mult: 13, r: 7 } }] }, { on: 'hurt', count: 6, icd: 1, if: { selfStatus: 'mo_iron' }, do: [{ kind: 'fx', id: 'ground_slam', scale: 7 }, { kind: 'call', fn: 'it_thorns_nova', args: { mult: 40, r: 7 } }, { kind: 'shake', strength: 0.3 }] }] } },
      ] },
    { id: 'set_xiangmo', name: '降魔金刚', cls: 'monk', minLevel: 24,
      pieces: P([['xm_head', '降魔·戒箍', 'head_cloud', ['crit', 'atk'], '念咒的人已经死了，箍还在收紧。'], ['xm_chest', '降魔·虎皮裙', 'chest_cloud', []], ['xm_bracer', '降魔·缚龙臂', 'bracer_cloud', ['crit']], ['xm_belt', '降魔·骷髅带', 'belt_cloud', ['surge', 'atk']], ['xm_boots', '降魔·踏莲靴', 'boots_thunder', ['atk']], ['xm_amulet', '降魔·金刚橛', 'amulet_eye', ['critdmg', 'atk'], '钉过七十二个妖，第七十三个是自己。']]),
      bonuses: [
        { count: 2, worth: [0.02, 0.05], desc: '闪避多 1 次充能，冷却缩短 30%。', power: { mods: [{ stat: 'dodgeCharges', value: 1 }, { stat: 'dodgeRecharge', kind: 'inc', value: -0.3 }] } },
        { count: 4, worth: [0.22, 0], needs: ['mo_charge'], desc: '金刚冲每撞中一名敌人，8 秒内战技伤害提高 18%，至多 6 层。', power: { triggers: [{ on: 'hit', if: { skill: 'mo_charge' }, do: [{ kind: 'status', to: 'self', id: 'set_xiangmo' }] }] } },
        { count: 6, worth: [0.72, 0], needs: ['mo_quell'], desc: '伏魔震后再迸发两次余震，每次造成 60% 的伤害。', power: { triggers: [{ on: 'cast', if: { skill: 'mo_quell' }, do: [{ kind: 'call', fn: 'it_echo', args: { mult: 0.6, wait: 0.35, n: 2, gap: 0.35, lean: true } }] }] } },
      ] },
  ],
});
