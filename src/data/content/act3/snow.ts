import { defineContent } from '../../types';
import { packsOf } from '../../packs';
/** 断天雪岭：晴雪冻湖。冰面三下就裂，把追兵引上去，自己别站在上头。 */
export default defineContent({
  areas: [{
    id: 'duantian_ridge', name: '断天雪岭', subtitle: '晴雪 · 塌下来的北门', act: 3, kind: 'field', level: [32, 39],
    theme: {
      // 晴雪：暖日照亮面，影子是天蓝；金顶与蓝冰是仅有的两处重色
      ground: ['snowfield', 'frostslab', 'snowfield', 'snowrock'], sun: { color: 0xfff0d4, intensity: 2.0, azimuth: -0.85, elevation: 0.82 }, hemi: { sky: 0x86b4ff, ground: 0x7f9ad0, intensity: 0.72 }, heroLight: { color: 0xfff4e0, intensity: 2.5, radius: 9 },
      fog: { color: 0x9cbcec, high: 0xd8e8ff, density: 0.004, height: 1.4, start: 24, mist: 0.12 }, grade: { tint: 0xfcfdff, shadow: 0x12285c, saturation: 1.08, contrast: 1.14, exposure: 0.74, vignette: 0.14 },
      weather: 'snow', weatherIntensity: 0.3, wetness: 0, wind: 0.6, edge: 'cliff', relief: 0.3, backdrop: 'mountains',
      sky: { top: 0x4f94e0, horizon: 0xdcecff, glow: 0xfff0d0, intensity: 0.42 }, cloud: 0.4, lampK: 0.3, propGain: 1.05,
    },
    layout: { generator: 'snow_ridge', size: [128, 236], params: { fields: 6, width: 5.2, pockets: 3, ice: 4 } },
    props: [{ prop: 'snow_pine_b', density: 0.25, where: 'edge', scale: [0.6, 0.9] }, { prop: 'snow_rock', density: 0.3, where: 'edge', scale: [0.4, 0.8] }, { prop: 'jar', density: 0.12, where: 'field', cluster: 3 }],
    packs: packsOf('duantian_ridge'), density: 6.2, elites: { blue: 4, gold: 2 }, events: ['ev_sealed', 'ev_altar', 'ev_vigil', 'ev_thief'], eventCount: 2, chests: 4, shrines: 3, lore: ['dt_1', 'dt_2', 'dt_3', 'dt_4'], music: 'act3_snow', ambience: 'wind', waypoint: true,
    exits: [{ to: 'qixia_town', at: 'start', label: '回 栖霞镇', arrive: 'gate_n' }, { to: 'tiangong_ruin', at: 'exit', label: '登 崩坏天宫', needQuest: 'm3_1', arrive: 'start' }],
  }],
});
