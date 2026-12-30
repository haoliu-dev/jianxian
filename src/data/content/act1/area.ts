import { defineContent } from '../../types';
import { packsOf } from '../../packs';
/** 幕一第一区：青冥山道——雨后初晴的清晨山道。 */
export default defineContent({
  areas: [{
    id: 'qingming_road', name: '青冥山道', subtitle: '雨霁 · 茶田 · 无主之坟', act: 1, kind: 'field', level: [1, 9],
    theme: {
      // 雨后初晴的清晨：崖壁、茶田、溪瀑，坡外是云海奇峰；烬灾处焦黑冒烬
      ground: ['meadow', 'warmslab', 'scorched', 'valecliff'], sun: { color: 0xffeed2, intensity: 2.7, azimuth: -1.0, elevation: 0.86 }, hemi: { sky: 0xaccbe8, ground: 0x66745a, intensity: 1.0 }, heroLight: { color: 0xffe8c8, intensity: 5, radius: 9 },
      fog: { color: 0xa8cede, high: 0xeef6f6, density: 0.004, height: 1.4, start: 22, mist: 0.12 }, grade: { tint: 0xfffcf6, shadow: 0x10203a, saturation: 1.04, contrast: 1.06, exposure: 0.96, vignette: 0.1 },
      weather: 'none', weatherIntensity: 0, wetness: 0.12, wind: 0.8, grass: { density: 1.5, color: 0x44702a, color2: 0x7c9c44, height: 0.42, main: true }, edge: 'vale', relief: 0.4, backdrop: 'mountains',
      sky: { top: 0x5c9ee0, horizon: 0xe4f0f4, glow: 0xffe4b8, intensity: 0.38 }, cloud: 0.55, shafts: { color: 0xffecc8, strength: 0.04 }, lampK: 0.18, propGain: 1.35, leaf: { color: 0x5f8a34, mix: 0.6 },
    },
    layout: { generator: 'mountain_path', size: [146, 184], params: { turns: 4, width: 6.4, road: 0.2, clearings: 4, branches: 3, gate: 'gate', landmark: 'vale_pavilion,shrine_ruin,well', lantern: 'lantern' } },
    props: [
      { prop: 'vale_pine', density: 1.6, where: 'outside', scale: [0.8, 1.4], minGap: 0.8 }, { prop: 'vale_pine', density: 2.6, where: 'edge', scale: [0.75, 1.1], minGap: 1 }, { prop: 'vale_maple', density: 1.6, where: 'edge', scale: [0.8, 1.05], minGap: 1 }, { prop: 'vale_ginkgo_b', density: 1.6, where: 'edge', scale: [0.8, 1.1], minGap: 1 }, { prop: 'vale_ginkgo', density: 0.6, where: 'edge', scale: [0.8, 1], minGap: 1.5 },
      { prop: 'vale_rock', density: 1, where: 'edge', scale: [0.55, 1] }, { prop: 'vale_rock', density: 0.3, where: 'field', scale: [0.3, 0.5] }, { prop: 'vale_bush', density: 2.4, where: 'edge', cluster: 2 }, { prop: 'vale_flowers', density: 3, where: 'field', cluster: 6, scale: [1, 1.7] }, { prop: 'vale_grass', density: 3.6, where: 'field', cluster: 5 }, { prop: 'vale_crystal', density: 0.1, where: 'edge', scale: [0.6, 1] },
      { prop: 'grave', density: 0.08, where: 'field', cluster: 3, minGap: 0.8 }, { prop: 'jar', density: 0.28, where: 'field', cluster: 4 }, { prop: 'crate', density: 0.14, where: 'field', cluster: 3 }, { prop: 'paper_money', density: 0.2, where: 'path', cluster: 4 },
    ],
    packs: packsOf('qingming_road'), density: 5.2, elites: { blue: 3, gold: 1 }, chests: 4, shrines: 2, events: ['ev_sealed', 'ev_altar', 'ev_vigil', 'ev_thief'], eventCount: 2, lore: ['qm_1', 'qm_2', 'qm_3', 'qm_4', 'qm_5'], music: 'act1_field', ambience: 'bamboo_morning',
    exits: [{ to: 'qixia_town', at: 'end', label: '往 栖霞镇', arrive: 'gate_s' }], waypoint: true,
  }],
  props: [
    { id: 'pine', model: 'act1_pine', fallback: 'pine', radius: 0.45, tall: true, sway: 0.5 }, { id: 'dead_tree', model: 'act1_dead_tree', fallback: 'dead_tree', radius: 0.4, tall: true, sway: 0.12 },
    { id: 'rock_big', model: 'act1_rock_big', fallback: 'rock', radius: 0.85 }, { id: 'rock_small', model: 'act1_rock_small', fallback: 'pebble', radius: 0 }, { id: 'bush', model: 'act1_bush', fallback: 'bush', radius: 0, sway: 1 }, { id: 'fern', model: 'act1_fern', fallback: 'fern', radius: 0, sway: 1 },
    { id: 'grave', model: 'act1_grave', fallback: 'grave', radius: 0.45 }, { id: 'fence', model: 'act1_fence', fallback: 'fence', radius: 0.5 }, { id: 'stump', model: 'act1_stump', fallback: 'stump', radius: 0.4 }, { id: 'rice_stalks', model: 'act1_rice_stalks', fallback: 'stalks', radius: 0, sway: 1.4 }, { id: 'paper_money', model: 'act1_paper_money', fallback: 'paper', radius: 0 },
    { id: 'jar', model: 'act1_jar', fallback: 'jar', radius: 0.32, breakable: { life: 1, surface: 'stone', loot: 0.35 } }, { id: 'crate', model: 'act1_crate', fallback: 'crate', radius: 0.42, breakable: { life: 1, surface: 'wood', loot: 0.3 } },
    { id: 'lantern', model: 'act1_lantern', fallback: 'lantern', radius: 0.28, light: { color: 0xff8a3c, intensity: 26, radius: 10, y: 2.1, flicker: 0.25 } }, { id: 'gate', model: 'act1_gate', fallback: 'gate', radius: 0, tall: true },
    { id: 'shrine_ruin', model: 'act1_shrine', fallback: 'small_shrine', radius: 1.3, light: { color: 0xff6a2a, intensity: 18, radius: 8, y: 1.2, flicker: 0.35 } }, { id: 'well', model: 'act1_well', fallback: 'well', radius: 1 }, { id: 'cart', model: 'act1_cart', fallback: 'cart', radius: 1.1 },
  ],
  lore: [
    { id: 'qm_1', kind: 'stele', area: 'qingming_road', title: '残碑·山门', text: '「凌霄剑宗，山下弟子止步。」\n下面有人用炭添了一行：「山上弟子，也止步罢。」' },
    { id: 'qm_2', kind: 'letter', area: 'qingming_road', title: '油布包着的信', text: '阿娘，天上掉下来的那块金子，我捡着了。它是热的，一直热，夜里还会说话。等卖了它，就回家盖瓦房。' },
    { id: 'qm_3', kind: 'stele', area: 'qingming_road', title: '路祭文', text: '此处葬三十七人。原是三十六，夜里自己多了一个。' },
    { id: 'qm_4', kind: 'letter', area: 'qingming_road', title: '纸扎铺的账', text: '童男二、童女二、纸马一，银货两讫。\n又：客人来退货，说送去的是四个，回来的是六个。' },
  ],
});
