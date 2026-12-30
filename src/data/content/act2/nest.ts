import { defineContent } from '../../types';
import { packsOf } from '../../packs';
/** 蛊母巢：荧光菌窟。打翻油灯引蛾自焚，赶在孵化前打破卵囊。 */
export default defineContent({
  areas: [{
    id: 'gumu_nest', name: '蛊母巢', subtitle: '九只摇篮 · 都在晃', act: 2, kind: 'dungeon', level: [30, 35],
    theme: {
      // 暗：紫是底，荧绿是活物，暖橙只属于灯火——看见橙色就是武器
      ground: ['mycel', 'myceltrail', 'mycelglow', 'mycel'], sun: { color: 0xa890f0, intensity: 1.0, azimuth: -0.5, elevation: 1.05 }, hemi: { sky: 0x7a5cc8, ground: 0x2c5a48, intensity: 1.15 }, heroLight: { color: 0xe8dcff, intensity: 18, radius: 15 },
      fog: { color: 0x241844, high: 0x3a2868, density: 0.008, height: 1.3, start: 16, mist: 0.4 }, grade: { tint: 0xf6f0ff, shadow: 0x180c34, saturation: 1.18, contrast: 1.06, exposure: 1.12, vignette: 0.24 },
      weather: 'spores', weatherIntensity: 0.6, wetness: 0.35, wind: 0.1, edge: 'flat', relief: 0.16, backdrop: 'none', propGain: 1.2, lampK: 0.9,
    },
    layout: { generator: 'hive', size: [143, 210], params: { gx: 3, gz: 4, nodes: 7, sides: 4, loops: 2, arena: 18 } },
    props: [{ prop: 'hive_shrooms', density: 1.6, where: 'field', scale: [0.4, 0.75] }, { prop: 'jar', density: 0.12, where: 'field', cluster: 3 }, { prop: 'rock_small', density: 0.4, where: 'any', cluster: 3, scale: [0.4, 0.9] }],
    packs: packsOf('gumu_nest'), density: 6.8, elites: { blue: 4, gold: 2 }, miniboss: 'mb_moth', boss: 'boss_nine_infant', bossGate: { quest: 'm2_3', step: 3 }, events: ['ev_sealed', 'ev_altar', 'ev_vigil'], eventCount: 2, chests: 5, shrines: 3, lore: ['gm_1', 'gm_2'], music: 'act2_nest', ambience: 'cave', waypoint: true,
    exits: [{ to: 'chenshui_city', at: 'start', label: '回 沉水幽都', arrive: 'exit' }],
  }],
});
