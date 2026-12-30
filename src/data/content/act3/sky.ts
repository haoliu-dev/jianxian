import { defineContent } from '../../types';
import { packsOf } from '../../packs';
/** 崩坏天宫：云海上的碎台。没有栏杆的地方，打飞就是打下去。 */
export default defineContent({
  areas: [{
    id: 'tiangong_ruin', name: '崩坏天宫', subtitle: '云海之上 · 还没有掉完', act: 3, kind: 'field', level: [37, 44],
    theme: {
      // 朝霞：低斜金光，粉紫云海，玉台近白
      ground: ['skytile', 'skytile', 'skytile', 'skytile'], sun: { color: 0xffd8a8, intensity: 2.3, azimuth: -1.0, elevation: 0.7 }, hemi: { sky: 0xb0c0ff, ground: 0xe0a8c0, intensity: 0.85 }, heroLight: { color: 0xffecd0, intensity: 3, radius: 9 },
      fog: { color: 0x98acff, high: 0xccd4ff, density: 0.004, height: 1.4, start: 26, mist: 0.08 }, grade: { tint: 0xfff8f2, shadow: 0x30245c, saturation: 1.1, contrast: 1.12, exposure: 0.76, vignette: 0.12 },
      weather: 'petals', weatherIntensity: 0.35, wetness: 0, wind: 0.5, edge: 'void', cloudsea: { y: -13, color: 0xc8d2f6 }, relief: 0, backdrop: 'none',
      sky: { top: 0x7aa8f0, horizon: 0xffd8c8, glow: 0xffc890, intensity: 0.42 }, cloud: 0.25, lampK: 0.15, propGain: 0.68,
    },
    layout: { generator: 'sky_isles', size: [131, 192], params: { gx: 3, gz: 4, nodes: 8, sides: 3, loops: 2 } },
    props: [], packs: packsOf('tiangong_ruin'), density: 7.4, elites: { blue: 4, gold: 2 }, events: ['ev_sealed', 'ev_altar'], eventCount: 1, chests: 4, shrines: 3, lore: ['tg_1', 'tg_2', 'tg_3', 'tg_4', 'tg_5'], music: 'act3_sky', ambience: 'wind', waypoint: true,
    exits: [{ to: 'duantian_ridge', at: 'start', label: '回 断天雪岭', arrive: 'exit' }, { to: 'siming_hall', at: 'exit', label: '入 司命殿', needQuest: 'm3_2', arrive: 'start' }],
  }],
});
