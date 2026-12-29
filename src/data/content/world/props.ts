import { defineContent } from '../../types';
/** 路过的人。场景件见 props.gen.ts；任务物件的外观见 render/objects.ts 的 CUSTOM 表。 */
export default defineContent({
  props: [
    // 打翻就泼出一地火的灯
    { id: 'oil_lantern', model: 'act1_lantern', fallback: 'lantern', radius: 0.45, breakable: { life: 1, surface: 'paper', loot: 0.2 }, light: { color: 0xff8a3c, intensity: 26, radius: 10, y: 2.1, flicker: 0.25 } },
    { id: 'lotus_lamp', model: 'sunk_lamp', fallback: 'lantern', radius: 0.7, breakable: { life: 1, surface: 'paper', loot: 0.2 }, lights: [{ x: 0, y: 0.5, z: 0.2, color: 0xffa050, intensity: 10, radius: 5, flicker: 0.2 }] },
  ],
  statuses: [
    { id: 'wading', name: '蹚水', desc: '水拖着脚，移动速度降低 20%', kind: 'debuff', duration: 0.35, power: { mods: [{ stat: 'moveSpeed', kind: 'inc', value: -0.2 }] }, hidden: true },
    { id: 'cloud_step', name: '踏云', desc: '青光托着脚，移动速度提高 30%', kind: 'buff', duration: 4, power: { mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.3 }] }, tint: 0x9fe8ff },
    { id: 'lamp_fire', name: '长明', desc: '每点一盏灯，伤害提高 4%', kind: 'buff', duration: 1800, maxStacks: 9, stacking: 'stack', power: { mods: [{ stat: 'damage', kind: 'inc', value: 0.04 }] }, tint: 0xffc060 },
    { id: 'lotus_step', name: '踏水', desc: '莲叶托着脚：不被水拖，移动速度提高 30%', kind: 'buff', duration: 5, power: { mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.3 }] }, tint: 0x9ff0e0 },
  ],
  npcs: [{ id: 'peddler', name: '鬼市货郎', title: '路过的', model: 'npc_qianbanxian', barks: ['看货，别看我。', '不讲价，赶路。'] }],
});
