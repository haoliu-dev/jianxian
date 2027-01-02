import { defineContent } from '../../types';
import { effs, keyed, pct as p } from '../../patch';
/** 符修仙器。 */
export default defineContent({
  legendaries: [
    { id: 'leg_lihuo', name: '离火残笔', base: 'brush_wolf', needs: 'ta_fire', cls: 'talisman', affixes: ['atk'], roll: { min: 0.7, max: 1.1, pct: true }, lore: '写了一辈子平安符的人，最后一笔写的是火。', desc: (r) => `离火符额外弹射 3 次，每次命中迸出火星，对 2 米内敌人造成 ${p(r)} 火焰伤害。`,
      power: (r) => ({ skills: [{ skill: 'ta_fire', apply: (s) => { for (const q of effs(s, 'projectile')) q.bounce = (q.bounce ?? 0) + 3; } }], triggers: [{ on: 'hit', if: { skill: 'ta_fire' }, do: [{ kind: 'fx', id: 'ember_burst', anchor: 'origin', scale: 1.4 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 2 }, damage: { coef: r, element: 'fire', weight: 'light' } }] }] }) },
    { id: 'leg_leimu', name: '雷母钗', base: 'head_crown', cls: 'talisman', affixes: ['crit', 'atk'], minLevel: 12, lore: '钗头两股，一股走阳，一股走阴，中间夹着一声叹息。', ...keyed('primary') },
    { id: 'leg_yinlei', name: '引雷木剑', base: 'brush_thunder', cls: 'talisman', affixes: ['atk'], minLevel: 18, lore: '三百年的老桃树被雷劈了七次，第八次它学会了还手。', ...keyed('primary') },
    { id: 'leg_xuanbing', name: '玄冰魄', base: 'off_mirror', needs: 'ta_frost', cls: 'talisman', affixes: ['atk'], minLevel: 24, roll: { min: 0.85, max: 1.25, pct: true }, lore: '镜中人比镜外人先冻死，因此他知道是什么感觉。', desc: (r) => `冻住敌人时，从他身上迸出 6 枚冰棱，每枚造成 ${p(r)} 冰霜伤害，并接连折射向另外 4 名敌人；冰棱有 30% 概率再把人冻住（每 0.15 秒至多一次）。`,
      power: (r) => ({ triggers: [{ on: 'statusApply', if: { skill: 'freeze' }, icd: 0.15, do: [{ kind: 'fx', id: 'frost_burst', anchor: 'origin', scale: 1.4 }, { kind: 'projectile', visual: 'ice_shard', anchor: 'origin', count: 6, spread: 360, speed: 18, radius: 0.45, range: 8, pierce: 1, bounce: 4, damage: { coef: r, element: 'cold', weight: 'light', statuses: [{ id: 'freeze', chance: 0.3, duration: 1 }] } }] }] }) },
    { id: 'leg_canying', name: '换影屐', base: 'boots_wind', needs: 'ta_blink', cls: 'talisman', affixes: ['atk'], minLevel: 22, roll: { min: 0.6, max: 1, pct: true }, lore: '左脚的屐比右脚早到一步，影子又比左脚早到半步。', desc: (r) => `施放风遁时，残影替你放一次战技，造成 ${p(r)} 的伤害。`,
      power: (r) => ({ skills: [{ skill: 'ta_blink', apply: (s) => { for (const b of effs(s, 'blink')) (b.onLeave ??= []).push({ kind: 'call', fn: 'it_echo_slot', args: { slot: 1, mult: r } }); } }] }) },
    { id: 'leg_zhenyue', name: '镇岳玺', base: 'off_seal', cls: 'talisman', affixes: ['cdr', 'atk'], minLevel: 16, lore: '印文本是「山在此」。山没了，字还压着。', ...keyed('mobility') },
    { id: 'leg_fentian', name: '焚天炉', base: 'off_seal_jade', needs: 'ta_rain', cls: 'talisman', affixes: ['atk'], minLevel: 42, roll: { min: 0.5, max: 0.8, pct: true }, lore: '炼的是丹，烧的是人，开炉时两样都没有剩下。', desc: (r) => `焚天火雨的每团落火在地上燃烧 3 秒，每 0.5 秒对 1.5 米内造成 ${p(r)} 火焰伤害；火地熄灭时爆燃，对 3.5 米内造成 400% 火焰伤害。离火符每命中 8 次，多攒 4 点能量。`,
      power: (r) => ({ skills: [{ skill: 'ta_rain', apply: (s) => { for (const q of effs(s, 'projectile')) if (q.sky) (q.onEnd ??= []).push({ kind: 'zone', visual: 'fire_patch', anchor: 'origin', shape: { kind: 'circle', r: 1.5 }, duration: 3, interval: 0.5, damage: { coef: r, element: 'fire', weight: 'light' }, maxActive: 40, onEnd: [{ kind: 'fx', id: 'ember_burst', anchor: 'origin', scale: 3.5 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 3.5 }, damage: { coef: 4, element: 'fire', weight: 'medium', knock: 0.3 } }] }); } }], triggers: [{ on: 'hit', if: { skill: 'ta_fire' }, count: 8, do: [{ kind: 'momentum', amount: 4 }] }] }) },
    { id: 'leg_zhiren', name: '剪纸娘娘', base: 'chest_crane', cls: 'talisman', affixes: ['atk'], minLevel: 20, lore: '她剪的小人都朝着家的方向走，只有一个朝着火走。', ...keyed('core') },
    { id: 'leg_dianjing', name: '点睛笔', base: 'brush_bone', cls: 'talisman', affixes: ['atk'], minLevel: 36, lore: '师父再三叮嘱不要点上眼睛。徒弟点了，师父从此不再眨眼。', ...keyed('primary') },
    { id: 'leg_leichi', name: '雷池令', base: 'ring_coil', cls: 'talisman', affixes: ['aspd', 'critdmg'], minLevel: 40, lore: '令上只有四个字：不得越界。背面补了一行小字：除非你就是界。', ...keyed('ultimate') },
    { id: 'leg_lingquan', name: '灵泉眼', base: 'amulet_moon', cls: 'talisman', affixes: ['atk', 'surge'], minLevel: 30, lore: '泉眼干涸那天，井底有人抬头看了你一眼。', ...keyed('core') },
    { id: 'leg_wuxing', name: '五行轮', base: 'ring_silver', cls: 'talisman', affixes: ['atk'], minLevel: 26, roll: { min: 0.05, max: 0.08, step: 0.001, pct: true }, lore: '金木水火土，缺哪一样，它就拿佩戴者来补。', desc: (r) => `每次施放与上一次不同的技能，伤害提高 ${p(r)}，持续 6 秒，至多叠 5 层；连续施放同一技能则清空。`,
      power: (r) => ({ triggers: [{ on: 'cast', do: [{ kind: 'call', fn: 'it_alternate', args: { status: 'it_wuxing', stat: 'damage', value: r } }] }] }) },
  ],
});
