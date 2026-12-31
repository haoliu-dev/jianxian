import { defineContent } from '../../types';
/** 栖霞镇：黄昏前的金色暖阳，灯多、水近，是全程唯一不打架的地方。 */
export default defineContent({
  areas: [{
    id: 'qixia_town', name: '栖霞镇', subtitle: '在籍四十三口 · 灯未熄', act: 0, kind: 'town', level: [1, 60],
    theme: {
      // 黄昏前的金色暖阳，枫与银杏，临水近云
      ground: ['meadow', 'warmslab', 'meadow', 'karst'], sun: { color: 0xffcf8a, intensity: 2.5, azimuth: -1.0, elevation: 0.62 }, hemi: { sky: 0xa4bff0, ground: 0x8a7050, intensity: 0.95 }, heroLight: { color: 0xffe0b0, intensity: 6, radius: 10 },
      fog: { color: 0xe0b890, high: 0xf8e4c4, density: 0.004, height: 1.6, start: 24, mist: 0.12 }, grade: { tint: 0xfff4e2, shadow: 0x1c1834, saturation: 1.06, contrast: 1.05, exposure: 1.0, vignette: 0.12 },
      weather: 'petals', weatherIntensity: 0.3, wetness: 0.08, wind: 0.55, grass: { density: 1, color: 0x56742a, color2: 0xa09a40, height: 0.34, main: true }, edge: 'flat', water: { y: -0.62, color: 0x6fb0a8, deep: 0x2f7480 }, relief: 0.12, backdrop: 'mountains',
      sky: { top: 0x6c9ad8, horizon: 0xfce0b0, glow: 0xffc070, intensity: 0.38 }, cloud: 0.5, shafts: { color: 0xffc878, strength: 0.03 }, lampK: 0.1, propGain: 1.45, leaf: { color: 0xc88a3a, mix: 0.35 },
    },
    // 终幕走回来的那一夜：天是靛青的，亮的只有人家的灯
    night: {
      sun: { color: 0x7c98ff, intensity: 0.75, azimuth: -0.9, elevation: 0.85 }, hemi: { sky: 0x3c50a0, ground: 0x241e34, intensity: 0.7 }, heroLight: { color: 0xd8e0ff, intensity: 6, radius: 11 },
      fog: { color: 0x1a2444, high: 0x2a3a66, density: 0.005, height: 1.6, start: 22, mist: 0.16 }, grade: { tint: 0xe4ecff, shadow: 0x0c1440, saturation: 1.0, contrast: 1.05, exposure: 0.95, vignette: 0.26 },
      weatherIntensity: 0.12, water: { y: -0.62, color: 0x2c5a80, deep: 0x142c44 }, sky: { top: 0x10183a, horizon: 0x3c4878, glow: 0xffb060, intensity: 0.4 }, cloud: 0, shafts: { color: 0x8aa0e0, strength: 0 }, lampK: 0.6, propGain: 1.0,
    },
    layout: { generator: 'town', size: [104, 100] }, props: [{ prop: 'rock_small', density: 0.7, where: 'edge', cluster: 3, scale: [0.5, 1.2] }, { prop: 'vale_bush', density: 0.5, where: 'edge' }, { prop: 'vale_flowers', density: 0.8, where: 'edge', cluster: 3 }, { prop: 'vale_grass', density: 2, where: 'field', cluster: 4 }],
    packs: [], density: 0, elites: { blue: 0, gold: 0 }, chests: 0, shrines: 0, lore: ['qx_1'], music: 'town', ambience: 'town_day', waypoint: true,
    exits: [
      { to: 'qingming_road', at: 'gate_s', label: '往 青冥山道', arrive: 'end' }, { to: 'huangci_village', at: 'gate_w', label: '往 荒祠村', needQuest: 'm1_1', arrive: 'start' },
      { to: 'xuezhu_sea', at: 'dock', label: '登船 · 血竹海', needQuest: 'm1_3', arrive: 'start' }, { to: 'duantian_ridge', at: 'gate_n', label: '上 断天雪岭', needQuest: 'm2_3', arrive: 'start' },
    ],
  }],
});
