import { defineContent } from '../../types';
import { packsOf } from '../../packs';
/** 血竹海：正午的竹海回廊。竹障可斩：开捷径、砸追兵、掏竹窝。 */
export default defineContent({
  areas: [{
    id: 'xuezhu_sea', name: '血竹海', subtitle: '一根一根，都往下长', act: 2, kind: 'field', level: [20, 26],
    theme: {
      // 正午穿林：碧绿底、金色光柱，深处被赤竹一寸寸染过去
      ground: ['bamfloor', 'warmslab', 'redleaf', 'karst'], sun: { color: 0xfff4d0, intensity: 2.35, azimuth: 2.45, elevation: 0.86 }, hemi: { sky: 0xb4ccd0, ground: 0x3e5a38, intensity: 0.82 }, heroLight: { color: 0xfff0c8, intensity: 5, radius: 9 },
      fog: { color: 0x9ccfae, high: 0xe2f6da, density: 0.005, height: 1.6, start: 20, mist: 0.16 }, grade: { tint: 0xfafff0, shadow: 0x0c2a28, saturation: 0.96, contrast: 1.1, exposure: 0.97, vignette: 0.18 },
      weather: 'leaves', weatherIntensity: 0.9, wetness: 0.08, wind: 0.9, grass: { density: 0.5, color: 0x3f6e2c, color2: 0x7aa048, height: 0.36, main: true }, edge: 'flat', relief: 0.28, backdrop: 'bamboo',
      sky: { top: 0x6ab0d8, horizon: 0xe6f6d8, glow: 0xfff0b0, intensity: 0.4 }, cloud: 0.75, shafts: { color: 0xf6ffc0, strength: 0.12 }, lampK: 0.2, propGain: 1.12, leaf: { color: 0x5f9a3c, mix: 0.03 },
    },
    layout: { generator: 'bamboo_sea', size: [150, 164], params: { rows: 4, gap: 27, width: 4.4 } },
    props: [
      { prop: 'bam_shoots', density: 1.0, where: 'edge', scale: [0.7, 1.1] }, { prop: 'vale_rock', density: 0.4, where: 'edge', scale: [0.4, 0.8] }, { prop: 'vale_flowers', density: 0.9, where: 'edge', cluster: 4, scale: [0.9, 1.4] }, { prop: 'vale_bush', density: 0.7, where: 'edge', scale: [0.6, 1] }, { prop: 'vale_grass', density: 3, where: 'field', cluster: 4 }, { prop: 'jar', density: 0.12, where: 'field', cluster: 3 }, { prop: 'rock_small', density: 0.25, where: 'any', cluster: 3, scale: [0.4, 0.9] },
    ],
    packs: packsOf('xuezhu_sea'), density: 6.4, elites: { blue: 4, gold: 2 }, events: ['ev_sealed', 'ev_altar', 'ev_vigil', 'ev_thief'], eventCount: 2, chests: 5, shrines: 3, lore: ['xz_1', 'xz_2', 'xz_3', 'xz_4'], music: 'act2_field', ambience: 'bamboo', waypoint: true,
    exits: [{ to: 'qixia_town', at: 'start', label: '回 栖霞镇', arrive: 'dock' }, { to: 'chenshui_city', at: 'exit', label: '下 沉水幽都', needQuest: 'm2_1', arrive: 'start' }],
  }],
});
