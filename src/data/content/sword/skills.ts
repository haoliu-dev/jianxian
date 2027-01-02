import { defineContent, type SkillDef } from '../../types';
import type { DashEffect, LeapEffect, ProjectileEffect, StrikeEffect } from '../../types';
import { effs } from '../../patch';

const pct = (v: number) => Math.round(v * 100) + '%';
/** 四键四色：普攻素白、战技湛蓝、绝技鎏金、闪避紫 */
const WHITE = 0xd4efe4, BLUE = 0x3f8cff, GOLD = 0xffc46a, VIOLET = 0xa88bff;
// 从最终定义里取数，保证六重、灵卷改动后描述同步
const strikeOf = (s: SkillDef, stage = 0) => s.stages[stage]!.timeline[0]!.do.find((e) => e.kind === 'strike') as StrikeEffect;

/** 剑修四招。手感三要素：hit 越早越脆，cancelAt 决定连招节奏，lunge 决定贴身感。 */
export default defineContent({
  skills: [
    {
      id: 'sw_flow', cls: 'sword', name: '流云三式', flavor: '一式如云，二式如水，三式云水俱裂。', icon: 'flow', color: WHITE, category: 'primary', tags: ['primary', 'melee'], unlock: 1, gain: 4, targeting: 'direction', range: 2.7,
      desc: (s) => `连斩三段，造成 ${pct(strikeOf(s, 0).damage.coef)}、${pct(strikeOf(s, 1).damage.coef)}、${pct(strikeOf(s, 2).damage.coef)} 伤害。`,
      stages: [
        { anim: 'attack1', duration: 0.5, cancelAt: 0.31, moveCancelAt: 0.34, comboWindow: 0.6, lunge: { dist: 0.9, from: 0, to: 0.13 }, timeline: [{ at: 0.13, do: [{ kind: 'fx', id: 'slash', params: { r: 3.1, arc: 160, tilt: 0.25, flip: 0, color: WHITE } }, { kind: 'strike', shape: { kind: 'arc', r: 3.1, angle: 155 }, damage: { coef: 1, element: 'physical', weight: 'medium', knock: 0.5 } }] }] },
        { anim: 'attack2', duration: 0.5, cancelAt: 0.31, moveCancelAt: 0.34, comboWindow: 0.6, lunge: { dist: 0.9, from: 0, to: 0.13 }, timeline: [{ at: 0.13, do: [{ kind: 'fx', id: 'slash', params: { r: 3.1, arc: 170, tilt: -0.3, flip: 1, color: WHITE } }, { kind: 'strike', shape: { kind: 'arc', r: 3.1, angle: 165 }, damage: { coef: 1, element: 'physical', weight: 'medium', knock: 0.5 } }] }] },
        { anim: 'attack3', duration: 0.68, cancelAt: 0.46, moveCancelAt: 0.5, lunge: { dist: 2, from: 0.02, to: 0.2 }, timeline: [{ at: 0.2, do: [{ kind: 'fx', id: 'slash', params: { r: 4, arc: 230, tilt: 0, flip: 0, color: WHITE, heavy: 1 } }, { kind: 'strike', shape: { kind: 'arc', r: 4, angle: 220 }, damage: { coef: 1.9, element: 'physical', weight: 'heavy', knock: 1.2 } }, { kind: 'shake', strength: 0.16 }] }] },
      ],
    },
    {
      id: 'sw_wave', cls: 'sword', name: '剑气斩', flavor: '剑未至，气已断流。', icon: 'wave', color: BLUE, category: 'core', tags: ['core', 'ranged', 'projectile', 'aoe'], unlock: 1, cooldown: 5, gain: 12, targeting: 'direction', range: 12, repeat: false,
      desc: (s) => `挥出一道宽剑气，贯穿前方所有敌人，造成 ${pct((effs(s, 'projectile')[0] as ProjectileEffect).damage!.coef)} 伤害。`,
      stages: [{ anim: 'attack3', duration: 0.5, cancelAt: 0.3, moveCancelAt: 0.32, timeline: [{ at: 0.13, do: [{ kind: 'fx', id: 'slash', params: { r: 2.6, arc: 180, tilt: 0, flip: 0, color: BLUE } }, { kind: 'projectile', visual: 'sword_wave', speed: 24, radius: 3, range: 13, pierce: -1, thin: 0.06, hitsOnce: true, damage: { coef: 9, element: 'physical', weight: 'heavy', knock: 1.4 } }, { kind: 'shake', strength: 0.14 }] }] }],
    },
    {
      id: 'sw_heaven', cls: 'sword', name: '天外飞仙', flavor: '那一夜坠落的，不止是仙宫。', icon: 'heaven', color: GOLD, category: 'ultimate', tags: ['ultimate', 'aoe', 'burst'], unlock: 4, targeting: 'point', range: 12, repeat: false,
      desc: (s) => { const e = effs(s, 'strike').find((x) => x.shape.kind === 'circle')!; return `跃入云端，与巨剑一同坠落，对 ${e.shape.kind === 'circle' ? e.shape.r : 0} 米内造成 ${pct(e.damage.coef)} 伤害并击飞。跃起时伤不到你。`; },
      stages: [{ anim: 'leap', speed: 'none', duration: 1.05, cancelAt: 0.95, poise: true, timeline: [{ at: 0.1, do: [{ kind: 'fx', id: 'ring_wave', scale: 3 }, { kind: 'fx', id: 'heaven_sword', anchor: 'aim', scale: 6 }, { kind: 'leap', time: 0.66, height: 6.5, maxRange: 12, onLand: [{ kind: 'fx', id: 'heaven_impact', scale: 7.5 }, { kind: 'strike', shape: { kind: 'circle', r: 7.5 }, damage: { coef: 20, element: 'physical', weight: 'massive', knock: 3, up: 2, unavoidable: true } }, { kind: 'shake', strength: 0.9, duration: 0.6 }, { kind: 'slowmo', scale: 0.3, duration: 0.18 }] }] }] }],
    },
    {
      id: 'sw_dash', cls: 'sword', name: '移形', flavor: '你砍中的，是我上一刻站的地方。', icon: 'wheel', color: VIOLET, category: 'mobility', tags: ['mobility', 'melee', 'dash'], unlock: 1, gain: 4, targeting: 'direction', range: 6.5, repeat: false,
      desc: (s) => { const d = effs(s, 'dash')[0] as DashEffect; return `闪出 ${d.distance} 米，留下残影，途中伤不到你，斩过的敌人受到 ${pct(d.damage!.coef)} 伤害。敌招将落时闪开便是识破。`; },
      stages: [{ anim: 'thrust', speed: 'none', duration: 0.34, cancelAt: 0.22, moveCancelAt: 0.24, poise: true, timeline: [{ at: 0, do: [{ kind: 'zone', visual: 'afterimage', anchor: 'self', shape: { kind: 'circle', r: 1 }, duration: 0.5, interval: 0, tag: 'sword_shade' }, { kind: 'fx', id: 'dash_streak', attach: true, params: { color: VIOLET } }, { kind: 'dash', distance: 6.5, time: 0.2, iframe: true, width: 2.4, damage: { coef: 1.7, element: 'physical', weight: 'heavy', knock: 1 } }] }] }],
    },
  ],
  passives: [
    { id: 'sword_innate', cls: 'sword', name: '剑势', desc: '连着打中便涨剑势，级越高伤害越重；换着键打涨得快，敌招将落时闪开直接三级。命中回血。', icon: 'blood', unlock: 0, power: { mods: [{ stat: 'attackSpeed', kind: 'inc', value: -0.06 }] } },
    { id: 'sw_six1', cls: 'sword', name: '叠影', desc: '剑气斩收招时再斩出一道。', icon: 'wave', unlock: 8, power: { skills: [{ skill: 'sw_wave', apply: (s) => { const p = effs(s, 'projectile')[0]; if (p) s.stages[0]!.timeline.push({ at: 0.3, do: [{ kind: 'fx', id: 'slash', params: { r: 2.6, arc: 180, tilt: 0.5, flip: 1, color: BLUE } }, { ...p, damage: { ...p.damage!, coef: p.damage!.coef * 0.5 } }] }); } }] } },
    { id: 'sw_six2', cls: 'sword', name: '照影', desc: '识破后，绝技能量立得两成。', icon: 'flow', unlock: 15, power: { flags: { sawEnergy: 20 } } },
    { id: 'sw_six3', cls: 'sword', name: '惊鸿', desc: '移形的残影片刻后炸开，化境里炸得更大。', icon: 'wheel', unlock: 22, power: { skills: [{ skill: 'sw_dash', apply: (s) => { for (const z of effs(s, 'zone')) if (z.tag === 'sword_shade') z.onEnd = [{ kind: 'fx', id: 'ink_burst', anchor: 'origin', scale: 3 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 3 }, damage: { coef: 2.4, element: 'physical', weight: 'heavy', knock: 1.5 } }]; } }] } },
    { id: 'sw_six4', cls: 'sword', name: '回风', desc: '流云第三式斩出一道旋风，卷向前方。', icon: 'flow', unlock: 30, power: { skills: [{ skill: 'sw_flow', apply: (s) => { s.stages[2]!.timeline[0]!.do.push({ kind: 'projectile', visual: 'whirl_blade', speed: 13, radius: 1.3, range: 9, pierce: -1, wall: 'pass', damage: { coef: 1.35, element: 'physical', weight: 'medium', knock: 0.6 } }); } }] } },
    { id: 'sw_six5', cls: 'sword', name: '万仞', desc: '天外飞仙落地后飞剑追着敌人落下，化境里加倍。', icon: 'heaven', unlock: 40, power: { skills: [{ skill: 'sw_heaven', apply: (s) => { for (const l of effs(s, 'leap') as LeapEffect[]) l.onLand!.push({ kind: 'scatter', anchor: 'self', count: 20, radius: 9, interval: 0.08, seekEnemies: 1, delay: 0.25, do: [{ kind: 'projectile', visual: 'gold_rain_sword', anchor: 'origin', speed: 0, radius: 1.3, range: 0, sky: { height: 13, time: 0.28 }, damage: { coef: 0.55, element: 'physical', weight: 'medium', knock: 0.5 } }] }); } }] } },
    { id: 'sw_six6', cls: 'sword', name: '不坠', desc: '停手更久才会掉剑势，化境多留两秒。', icon: 'sword', unlock: 50, power: { flags: { mightHold: 1.5, formLong: 2 } } },
  ],
  statuses: [
    { id: 'sw_edge', name: '剑势', desc: '出手更快，回血更多', kind: 'buff', duration: 9999, maxStacks: 3, stacking: 'stack', hidden: true, power: { mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.08 }] }, icon: 'flow', fx: 'edge_flow' },
    { id: 'sw_riposte', name: '识破', desc: '下一招必定暴击', kind: 'buff', duration: 2, icon: 'flow' },
  ],
});
