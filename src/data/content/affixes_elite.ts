import { defineContent } from '../types';
/** 精英词缀。fx 为常驻视觉，须一眼可辨。 */
export default defineContent({
  eliteAffixes: [
    { id: 'swift', name: '迅疾', desc: '移动与攻击极快', color: 0xb8e0d0, fx: 'elite_swift', power: { mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.45 }, { stat: 'attackSpeed', kind: 'inc', value: 0.35 }] } },
    { id: 'armored', name: '坚甲', desc: '减伤 25%，难以击退', color: 0x9a9080, fx: 'elite_armored', power: { mods: [{ stat: 'damageReduction', value: 0.25 }] } },
    { id: 'ember_burst', name: '烬爆', desc: '死亡后尸身爆炸', color: 0xff7a2a, fx: 'elite_ember', power: { triggers: [{ on: 'death', do: [{ kind: 'telegraph', anchor: 'origin', shape: { kind: 'circle', r: 3.4 }, time: 1.3, lethal: true, do: [{ kind: 'fx', id: 'ember_burst', anchor: 'origin', scale: 3.4 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 3.4 }, damage: { coef: 2.6, element: 'fire', weight: 'heavy', knock: 2 } }, { kind: 'shake', strength: 0.35 }] }] }] } },
    { id: 'thunder_ring', name: '雷环', desc: '周期性在脚下炸开雷环', color: 0x8fb8ff, fx: 'elite_thunder', power: { triggers: [{ on: 'interval', every: 5.5, if: { distBelow: 14 }, do: [{ kind: 'telegraph', anchor: 'self', shape: { kind: 'ring', r: 4, width: 1.8 }, time: 1.1, do: [{ kind: 'fx', id: 'thunder_ring', anchor: 'origin', scale: 4 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'ring', r: 4, width: 1.8 }, damage: { coef: 1.5, element: 'lightning', weight: 'medium', statuses: [{ id: 'shock' }] } }] }] }] } },
    { id: 'poison_trail', name: '毒痕', desc: '行走处留下毒沼', color: 0x8bbf3a, fx: 'elite_poison', power: { triggers: [{ on: 'interval', every: 1.1, do: [{ kind: 'zone', visual: 'poison_pool', anchor: 'self', shape: { kind: 'circle', r: 1.5 }, duration: 4.5, interval: 0.6, arm: 0.5, damage: { coef: 0.28, element: 'poison', weight: 'light', stagger: 0 } }] }] } },
    { id: 'frost', name: '冰封', desc: '周期性在你脚下凝出冰爆', color: 0xbfe6ff, fx: 'elite_frost', power: { triggers: [{ on: 'interval', every: 6, do: [{ kind: 'call', fn: 'elite_frost' }] }] } },
    { id: 'blink', name: '遁形', desc: '不断瞬移到你身侧', color: 0xa080c8, fx: 'elite_blink', power: { triggers: [{ on: 'interval', every: 4.5, do: [{ kind: 'call', fn: 'elite_blink' }] }] }, excludes: ['poison_trail'] },
  ],
});
