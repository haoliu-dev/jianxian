import { defineContent } from '../../types';
import { packsOf } from '../../packs';
/** 沉水幽都：月夜水城。桥窄而干，浅水宽而拖脚藏鱼，莲叶一踏就快。 */
export default defineContent({
  areas: [{
    id: 'chenshui_city', name: '沉水幽都', subtitle: '水下三十年 · 灯未熄', act: 2, kind: 'field', level: [26, 32],
    theme: {
      // 月夜碧水：青碧与月白为底，莲灯粉与暖橙点睛，看得清、不脏黑
      ground: ['moonshoal', 'moonslab', 'moonslab', 'moonshoal'], sun: { color: 0xd4e2ff, intensity: 1.45, azimuth: -0.8, elevation: 0.95 }, hemi: { sky: 0x7ea2cc, ground: 0x3a5470, intensity: 0.72 }, heroLight: { color: 0xffeede, intensity: 7, radius: 11 },
      fog: { color: 0x2c6c88, high: 0x5a9cc0, density: 0.006, height: 1.6, start: 20, mist: 0.28 }, grade: { tint: 0xf0f8ff, shadow: 0x0a1c44, saturation: 1.05, contrast: 1.06, exposure: 1.04, vignette: 0.24 },
      weather: 'petals', weatherIntensity: 0.25, wetness: 0.5, wind: 0.35, edge: 'water', water: { y: 0, color: 0x2f98a6, deep: 0x164f7e, still: true }, relief: 0.05, backdrop: 'none',
      sky: { top: 0x24407c, horizon: 0x7cb8d8, glow: 0xe0f0ff, intensity: 0.55 }, cloud: 0.25, shafts: { color: 0xbfe0ff, strength: 0.05 }, lampK: 1.15, propGain: 1.15,
    },
    layout: { generator: 'sunken_city', size: [148, 218], params: { gx: 3, gz: 4, nodes: 7, sides: 3, loops: 2 } },
    props: [{ prop: 'jar', density: 0.3, where: 'edge', cluster: 3 }, { prop: 'rock_small', density: 0.3, where: 'any', cluster: 3, scale: [0.4, 0.8] }],
    packs: packsOf('chenshui_city'), density: 6.2, elites: { blue: 4, gold: 2 }, events: ['ev_sealed', 'ev_altar', 'ev_thief'], eventCount: 2, chests: 4, shrines: 3, lore: ['cs_1', 'cs_2', 'cs_3', 'cs_4', 'cs_5'], music: 'act2_sunken', ambience: 'water', waypoint: true,
    exits: [{ to: 'xuezhu_sea', at: 'start', label: '回 血竹海', arrive: 'exit' }, { to: 'gumu_nest', at: 'exit', label: '下 蛊母巢', needQuest: 'm2_2', arrive: 'start' }],
  }],
});
