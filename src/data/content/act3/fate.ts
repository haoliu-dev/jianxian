import { defineContent } from '../../types';
import { packsOf } from '../../packs';
/** 司命殿：日蚀长夜。一路点灯一路变强，断锁砸翻守殿的；九盏点齐去见天帝。 */
export default defineContent({
  areas: [{
    id: 'siming_hall', name: '司命殿', subtitle: '日蚀 · 笔已干', act: 3, kind: 'dungeon', level: [42, 50],
    theme: {
      // 全作最暗：墨紫打底，赤金只从灯、锁与星盘上来
      ground: ['fatetile', 'fatetile', 'fatetile', 'fatetile'], sun: { color: 0xff9a68, intensity: 0.9, azimuth: -0.6, elevation: 1.0 }, hemi: { sky: 0x6a5cb0, ground: 0x4a2436, intensity: 0.75 }, heroLight: { color: 0xffe4c4, intensity: 26, radius: 15 },
      fog: { color: 0x140c24, high: 0x2c1838, density: 0.007, height: 1.2, start: 18, mist: 0.25 }, grade: { tint: 0xfff4ea, shadow: 0x140830, saturation: 1.12, contrast: 1.08, exposure: 1.12, vignette: 0.28 },
      weather: 'ash', weatherIntensity: 0.25, wetness: 0.25, wind: 0.1, edge: 'wall', relief: 0, backdrop: 'none', propGain: 0.95, lampK: 1,
    },
    layout: { generator: 'fate_hall', size: [124, 176], params: { gx: 3, gz: 3, nodes: 6, sides: 2, loops: 1 } },
    props: [], packs: packsOf('siming_hall'), density: 6.6, elites: { blue: 4, gold: 2 }, boss: 'boss_wuxiang', bossGate: { quest: 'm3_3', step: 4 }, events: ['ev_sealed', 'ev_altar'], eventCount: 1, chests: 4, shrines: 3, lore: ['sm_1', 'sm_2', 'sm_3', 'sm_4'], music: 'act3_hall', ambience: 'cave', waypoint: true,
    exits: [{ to: 'tiangong_ruin', at: 'start', label: '回 崩坏天宫', arrive: 'exit' }],
  }],
});
