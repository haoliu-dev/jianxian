import { defineContent } from '../../types';
import { packsOf } from '../../packs';
/** 镇魂古墓：墙外全黑，只有鼎火与长明烛。四扇石门封中段，尽头九钉镇尸坛。 */
export default defineContent({
  areas: [{
    id: 'zhenhun_tomb', name: '镇魂古墓', subtitle: '九钉封棺 · 短了一枚', act: 1, kind: 'dungeon', level: [12, 18],
    theme: {
      // 全幕最暗处：长明灯暖金对地下水幽蓝，墙外才是黑
      ground: ['tomb', 'flagstone', 'tombdirt', 'rock'], sun: { color: 0x7fb4e0, intensity: 0.8, azimuth: -0.5, elevation: 1.05 }, hemi: { sky: 0x4878a0, ground: 0x3a2a18, intensity: 0.55 }, heroLight: { color: 0xffd09a, intensity: 30, radius: 16 },
      fog: { color: 0x0a2636, high: 0x123c50, density: 0.008, height: 1.2, start: 16, mist: 0.42 }, grade: { tint: 0xf2f6ee, shadow: 0x082030, saturation: 1.12, contrast: 1.06, exposure: 1.12, vignette: 0.22 },
      weather: 'none', weatherIntensity: 0, wetness: 0.4, wind: 0.05, edge: 'wall', relief: 0.06, backdrop: 'none', propGain: 1.1, lampK: 0.85,
    },
    layout: { generator: 'dungeon', size: [124, 208], params: { gx: 3, gz: 4, rooms: 7, sides: 3, loops: 2, set: 'dun', bossSeal: 'dun_boss_seal' } },
    props: [{ prop: 'dun_bones', density: 0.5, where: 'any', cluster: 2 }, { prop: 'dun_urns', density: 0.22, where: 'field', cluster: 2 }, { prop: 'dun_candles', density: 0.16, where: 'field' }, { prop: 'paper_money', density: 0.5, where: 'any', cluster: 4 }, { prop: 'rock_small', density: 0.6, where: 'any', cluster: 3, scale: [0.4, 0.9] }],
    packs: packsOf('zhenhun_tomb'), density: 7.4, elites: { blue: 4, gold: 2 }, miniboss: 'mb_terracotta', boss: 'boss_corpse_immortal', bossGate: { quest: 'm1_3', step: 5 }, events: ['ev_vigil', 'ev_sealed', 'ev_altar', 'ev_thief'], eventCount: 2, chests: 4, shrines: 3, lore: ['zh_1', 'zh_2', 'zh_3', 'zh_4'], music: 'act1_dungeon', ambience: 'tomb', waypoint: true,
    gates: [{ at: 'gate1', quest: 'm1_3', step: 3, prop: 'dun_tomb_door', hint: '陶俑还站着，门不开' }, { at: 'gate2', quest: 'm1_3', step: 5, prop: 'dun_tomb_door', hint: '钉子还没有归位，门不开' }],
    exits: [{ to: 'huangci_village', at: 'start', label: '回 荒祠村', arrive: 'exit' }],
  }],
});
