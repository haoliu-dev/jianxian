import { defineContent } from '../../types';
/** 幕一第一区：青冥山道——雨夜山林与荒田。 */
export default defineContent({
  areas: [{
    id: 'qingming_road', name: '青冥山道', subtitle: '夜雨 · 荒田 · 无主之坟', act: 1, kind: 'field', level: [1, 6],
    theme: {
      ground: ['litter', 'cobble', 'grass', 'rock'], sun: { color: 0x9db8dc, intensity: 1.9, azimuth: -0.75, elevation: 0.85 }, hemi: { sky: 0x4a6078, ground: 0x1e1a14, intensity: 0.85 }, heroLight: { color: 0xffc890, intensity: 30, radius: 14 },
      fog: { color: 0x16222c, high: 0x2a3c4a, density: 0.02, height: 2.2, start: 12, mist: 0.55 }, grade: { tint: 0xd6e6f0, shadow: 0x0c1a24, saturation: 0.92, contrast: 1.08, exposure: 1.22, vignette: 0.42 },
      weather: 'rain', weatherIntensity: 0.75, wetness: 0.8, wind: 0.8, grass: { density: 1, color: 0x36423a, color2: 0x6c684e, height: 0.62 }, edge: 'hill', relief: 0.45, backdrop: 'mountains',
    },
    layout: { generator: 'mountain_path', size: [190, 230], params: { turns: 6, width: 7, clearings: 6, branches: 4, gate: 'gate', landmark: 'shrine_ruin,well,cart', lantern: 'lantern' } },
    props: [
      { prop: 'pine', density: 1.5, where: 'outside', scale: [0.8, 1.35], minGap: 1 }, { prop: 'dead_tree', density: 0.42, where: 'outside', scale: [0.8, 1.2], minGap: 1 }, { prop: 'dead_tree', density: 0.16, where: 'edge', scale: [0.8, 1.1], minGap: 1 },
      { prop: 'rock_big', density: 0.6, where: 'edge', scale: [0.7, 1.4] }, { prop: 'rock_big', density: 0.45, where: 'outside', scale: [0.8, 2] }, { prop: 'rock_small', density: 2.6, where: 'any', cluster: 4, scale: [0.5, 1.3] },
      { prop: 'bush', density: 1.8, where: 'edge', cluster: 3 }, { prop: 'bush', density: 0.9, where: 'outside', cluster: 3 }, { prop: 'fern', density: 2.2, where: 'field', cluster: 4 }, { prop: 'grave', density: 0.3, where: 'field', cluster: 3, minGap: 0.8 }, { prop: 'fence', density: 0.16, where: 'field' },
      { prop: 'jar', density: 0.28, where: 'field', cluster: 4 }, { prop: 'crate', density: 0.14, where: 'field', cluster: 3 }, { prop: 'paper_money', density: 0.8, where: 'path', cluster: 4 }, { prop: 'stump', density: 0.25, where: 'field' }, { prop: 'rice_stalks', density: 1.1, where: 'field', cluster: 7 },
    ],
    packs: ['a1_corpses', 'a1_dolls', 'a1_ghosts', 'a1_monks', 'a1_rite'], density: 6.2, elites: { blue: 3, gold: 2 }, chests: 5, shrines: 3, lore: ['qm_1', 'qm_2', 'qm_3', 'qm_4'], music: 'act1_field', ambience: 'rain_forest',
    exits: [{ to: 'huangci_village', at: 'end', label: '往 荒祠村' }], waypoint: true,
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
