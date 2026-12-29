import { defineContent } from '../../types';
import { packsOf } from '../../packs';
/** 荒祠村：灰烬与余火的死村。直街横巷，家家闭户，尽头是祠堂。 */
export default defineContent({
  areas: [{
    id: 'huangci_village', name: '荒祠村', subtitle: '一百二十一口 · 三月无炊', act: 1, kind: 'field', level: [7, 14],
    theme: {
      // 火烧云落日：长影、橙红对绛紫，余烬飘飞
      ground: ['duskearth', 'ashroad', 'ashfield', 'karst'], sun: { color: 0xffca98, intensity: 3.1, azimuth: -1.2, elevation: 0.4 }, hemi: { sky: 0x92a4e0, ground: 0x7c6a70, intensity: 1.5 }, heroLight: { color: 0xffc898, intensity: 8, radius: 11 },
      fog: { color: 0xb48a92, high: 0xf6c09c, density: 0.005, height: 1.8, start: 20, mist: 0.18 }, grade: { tint: 0xfff6ee, shadow: 0x1c1840, saturation: 0.96, contrast: 1.06, exposure: 1.0, vignette: 0.16 },
      weather: 'ash', weatherIntensity: 0.45, wetness: 0, wind: 0.6, grass: { density: 0.9, color: 0x8a5a2c, color2: 0xd89a4c, height: 0.45 }, edge: 'flat', relief: 0.28, backdrop: 'ruins',
      sky: { top: 0x6a5cb0, horizon: 0xffa468, glow: 0xff8040, intensity: 0.5 }, cloud: 0.4, shafts: { color: 0xff9a58, strength: 0.06 }, lampK: 0.25, propGain: 1.7, leaf: { color: 0xa84a24, mix: 0.6 },
    },
    layout: { generator: 'village', size: [136, 202], params: { gx: 3, gz: 4, nodes: 7, sides: 4, loops: 2, width: 8.4, road: 0.6, ruts: 1, street: 'burnt_corpse_mat,burnt_paper_frame,jar,crate,burnt_corpse_mat,burnt_paper_frame,rock_small,stump', rim: 'burnt_paper_rack,burnt_corpse_mat,burnt_corpse_mat,burnt_paper_frame,burnt_debris,jar,crate,burnt_paper_horse,burnt_tree_b', shop: 'burnt_paper_bench,burnt_paper_frame,burnt_paper_rack,burnt_paper_frame,burnt_paper_horse,burnt_paper_frame,burnt_paper_bench,burnt_paper_frame,burnt_paper_rack,burnt_paper_frame', houses: 'burnt_house_a,burnt_house_b,burnt_house_a,burnt_house_b,house_ruin', center: 'burnt_bell', well: 'well', end: 'burnt_hall', entry: 'burnt_pailou', lamp: 'lantern', endlamp: 'stone_lantern_lit', yardlamp: 'burnt_debris', block: 'wall_broken,burnt_debris,burnt_paper_rack,wall_broken,cart', yard: 'burnt_paper_horse,burnt_paper_bench,burnt_paper_frame,burnt_paper_frame,burnt_paper_rack|burnt_corpse_mat,burnt_corpse_mat,burnt_corpse_mat,burnt_corpse_mat,coffin|burnt_debris,jar,jar,jar,wall_broken|grave,grave,grave,spirit_banner,burnt_tree_a' } },
    props: [
      { prop: 'burnt_tree_a', density: 0.5, where: 'outside', scale: [0.8, 1.2], minGap: 1 }, { prop: 'burnt_tree_b', density: 0.7, where: 'outside', scale: [0.8, 1.3], minGap: 1 }, { prop: 'wall_broken', density: 0.6, where: 'outside', minGap: 0.6 }, { prop: 'burnt_debris', density: 0.4, where: 'outside', minGap: 0.4 }, { prop: 'fence', density: 0.5, where: 'edge' },
      { prop: 'rock_small', density: 1.6, where: 'any', cluster: 4, scale: [0.5, 1.1] }, { prop: 'burnt_corpse_mat', density: 0.16, where: 'field', cluster: 3 }, { prop: 'jar', density: 0.3, where: 'field', cluster: 4 }, { prop: 'crate', density: 0.18, where: 'field', cluster: 3 }, { prop: 'paper_money', density: 1.3, where: 'any', cluster: 6 }, { prop: 'paper_money', density: 0.9, where: 'path', cluster: 5, scale: [0.9, 1.3] }, { prop: 'rice_stalks', density: 0.5, where: 'edge', cluster: 5 }, { prop: 'burnt_paper_frame', density: 0.1, where: 'field' },
    ],
    packs: packsOf('huangci_village'), density: 7.4, elites: { blue: 4, gold: 2 }, miniboss: 'mb_chen', events: ['ev_vigil', 'ev_sealed', 'ev_altar', 'ev_thief'], eventCount: 2, chests: 4, shrines: 3, lore: ['hc_1', 'hc_2', 'hc_3', 'hc_4'], music: 'act1_field', ambience: 'village_embers', waypoint: true,
    exits: [{ to: 'qixia_town', at: 'start', label: '回 栖霞镇', arrive: 'gate_w' }, { to: 'zhenhun_tomb', at: 'exit', label: '下 镇魂古墓', needQuest: 'm1_2', arrive: 'start' }],
  }],
});
