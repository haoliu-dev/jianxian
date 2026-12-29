import { defineContent } from '../types';
import { call, circle, dmg, fx } from '../monsterkit';
/** 精英词缀 8 种，各要一种不同的应对。fx 为常驻视觉；所有伤害都有预警或看得见的线与光。封地类(旋烬/火链)不同现。 */
export default defineContent({
  eliteAffixes: [
    { id: 'swift', name: '迅疾', desc: '移动与攻击极快', color: 0xb8e0d0, fx: 'elite_swift', power: { mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.4 }, { stat: 'attackSpeed', kind: 'inc', value: 0.3 }] } },
    { id: 'ember_burst', name: '烬爆', desc: '死亡后尸身爆炸', color: 0xff7a2a, fx: 'elite_ember', power: { triggers: [{ on: 'death', do: [{ kind: 'telegraph', anchor: 'origin', shape: circle(3.4), time: 1.3, lethal: true, do: [fx('ember_burst', 3.4, undefined, { anchor: 'origin' }), { kind: 'strike', anchor: 'origin', shape: circle(3.4), damage: dmg(2.6, 'fire', { knock: 2 }) }, { kind: 'shake', strength: 0.35 }] }] }] } },
    { id: 'thunder_ring', name: '雷环', desc: '周期性在身周炸开雷环，贴身或远离均可避', color: 0x8fb8ff, fx: 'elite_thunder', power: { triggers: [{ on: 'interval', every: 5.5, do: [{ kind: 'telegraph', anchor: 'self', shape: { kind: 'ring', r: 4, width: 1.8 }, time: 1.1, do: [fx('thunder_ring', 4, undefined, { anchor: 'origin' }), { kind: 'strike', anchor: 'origin', shape: { kind: 'ring', r: 4, width: 1.8 }, damage: dmg(1.5, 'lightning', { st: [{ id: 'shock' }] }) }] }] }] } },
    { id: 'frost', name: '冰封', desc: '周期性在你脚下凝出冰爆', color: 0xbfe6ff, fx: 'elite_frost', power: { triggers: [{ on: 'interval', every: 6, do: [call('elite_frost')] }] } },
    { id: 'mirror', name: '镜像', desc: '气血每掉三成，分出两个一碰就碎的假身', color: 0xd0d8ff, fx: 'elite_mirror', power: { triggers: [{ on: 'hurt', icd: 0.2, do: [call('elite_mirror')] }] } },
    { id: 'leech', name: '吸魂', desc: '牵出魂索抽你的血回自己身上，拉远即断', color: 0xd04060, fx: 'elite_leech', power: { triggers: [{ on: 'interval', every: 0.25, do: [call('elite_leech')] }] } },
    { id: 'fire_chain', name: '火链', desc: '与同伴之间拉起火链，别站在它们中间', color: 0xff5020, fx: 'elite_chain', minLevel: 5, power: { triggers: [{ on: 'interval', every: 0.2, do: [call('elite_chain')] }] }, excludes: ['sentry'] },
    { id: 'sentry', name: '旋烬', desc: '立起一座转动的烬火刃，顺着它转', color: 0xff9030, fx: 'elite_sentry', minLevel: 7, power: { triggers: [{ on: 'interval', every: 9, do: [call('elite_sentry')] }] }, excludes: ['fire_chain'] },
  ],
});
