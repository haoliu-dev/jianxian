import { defineContent, type SkillDef } from '../../types';
import type { ProjectileEffect, ScatterEffect, StrikeEffect, ZoneEffect } from '../../types';
import { append, effs, note } from '../../patch';

const pct = (v: number) => Math.round(v * 100) + '%';
/** 五键五色：普攻素白、范围湛蓝、护身翠绿、绝技鎏金、身法紫。换招换符纹都不出本键的色。 */
const WHITE = 0xd4efe4, BLUE = 0x3f8cff, GREEN = 0x3fe0a0, GOLD = 0xffc46a, VIOLET = 0xa88bff;
// 从最终定义里取数，保证符纹/仙器改动后描述同步
const strikeOf = (s: SkillDef, stage = 0, at = 0) => s.stages[stage]!.timeline[at]!.do.find((e) => e.kind === 'strike') as StrikeEffect;
const find = <K extends string>(s: SkillDef, kind: K) => s.stages[0]!.timeline.flatMap((t) => t.do).find((e) => e.kind === kind);

/** 剑修九式。手感三要素：hit 越早越脆，cancelAt 决定连招节奏，lunge 决定贴身感。 */
export default defineContent({
  skills: [
    {
      id: 'sw_flow', cls: 'sword', name: '流云三式', flavor: '一式如云，二式如水，三式云水俱裂。', icon: 'flow', color: WHITE, category: 'primary', tags: ['primary', 'melee'], unlock: 1, gain: 8, targeting: 'direction', range: 2.7,
      desc: (s) => `连斩三段，前两段各造成 ${pct(strikeOf(s, 0).damage.coef)} 伤害，第三段前冲横扫造成 ${pct(strikeOf(s, 2).damage.coef)} 伤害并击退。命中回复 ${s.gain} 剑意。`,
      stages: [
        { anim: 'attack1', duration: 0.44, cancelAt: 0.27, moveCancelAt: 0.3, comboWindow: 0.6, lunge: { dist: 0.9, from: 0, to: 0.13 }, timeline: [{ at: 0.12, do: [{ kind: 'fx', id: 'slash', params: { r: 3.1, arc: 160, tilt: 0.25, flip: 0, color: WHITE } }, { kind: 'strike', shape: { kind: 'arc', r: 3.1, angle: 155 }, damage: { coef: 1, element: 'physical', weight: 'medium', knock: 0.5 } }] }] },
        { anim: 'attack2', duration: 0.44, cancelAt: 0.27, moveCancelAt: 0.3, comboWindow: 0.6, lunge: { dist: 0.9, from: 0, to: 0.13 }, timeline: [{ at: 0.12, do: [{ kind: 'fx', id: 'slash', params: { r: 3.1, arc: 170, tilt: -0.3, flip: 1, color: WHITE } }, { kind: 'strike', shape: { kind: 'arc', r: 3.1, angle: 165 }, damage: { coef: 1, element: 'physical', weight: 'medium', knock: 0.5 } }] }] },
        { anim: 'attack3', duration: 0.62, cancelAt: 0.42, moveCancelAt: 0.46, lunge: { dist: 2, from: 0.02, to: 0.2 }, timeline: [{ at: 0.19, do: [{ kind: 'fx', id: 'slash', params: { r: 4, arc: 230, tilt: 0, flip: 0, color: WHITE, heavy: 1 } }, { kind: 'strike', shape: { kind: 'arc', r: 4, angle: 220 }, damage: { coef: 1.9, element: 'physical', weight: 'heavy', knock: 1.2 } }, { kind: 'shake', strength: 0.16 }] }] },
      ],
      runes: [
        { id: 'sw_flow_a', name: '回风', desc: '第三段斩出一道向前奔行的旋风剑气，对沿途敌人造成 110% 伤害。', unlock: 4, apply: (s) => { s.stages[2]!.timeline[0]!.do.push({ kind: 'projectile', visual: 'whirl_blade', speed: 13, radius: 1.3, range: 9, pierce: -1, wall: 'pass', damage: { coef: 1.1, element: 'physical', weight: 'medium', knock: 0.6 } }); s.tags.push('projectile'); } },
        { id: 'sw_flow_b', name: '叠浪', desc: '每次命中叠加 1 层破甲（每层受伤 +4%，至多 5 层），出剑速度提高 15%。', unlock: 8, apply: (s) => { for (const g of s.stages) { g.duration /= 1.15; g.cancelAt! /= 1.15; g.moveCancelAt! /= 1.15; for (const t of g.timeline) { t.at /= 1.15; for (const e of t.do) if (e.kind === 'strike') (e.damage.statuses ??= []).push({ id: 'sunder' }); } } } },
        { id: 'sw_flow_c', name: '听风', desc: '三段全部命中后，2 秒内下一次范围攻击伤害提高 35%。', unlock: 14, apply: (s) => { s.stages.forEach((g, i) => { const e = g.timeline[0]?.do.find((x) => x.kind === 'strike'); if (e?.kind === 'strike') (e.onFirstHit ??= []).push({ kind: 'status', to: 'self', id: ['sw_ear1', 'sw_ear2', 'sw_listen'][i] ?? 'sw_ear1', ...(i ? { if: { selfStatus: 'sw_ear' + i } } : {}) }); }); } },
        { id: 'sw_flow_d', name: '踏云', desc: '每段前冲 2 米，攻击期间受到的伤害降低 10%。', unlock: 22, apply: (s) => { for (const g of s.stages) { if (g.lunge) g.lunge.dist = Math.max(2, g.lunge.dist); g.timeline[0]?.do.unshift({ kind: 'status', to: 'self', id: 'sw_tread' }, { kind: 'fx', id: 'cloud_step' }); } } },
      ],
    },
    {
      id: 'sw_flying', cls: 'sword', name: '御剑刺', flavor: '剑离手三丈，仍是手足。', icon: 'flying', color: WHITE, category: 'primary', tags: ['primary', 'ranged', 'projectile', 'flyingSword'], unlock: 8, gain: 7, targeting: 'direction', range: 13,
      desc: (s) => { const p = find(s, 'projectile') as ProjectileEffect; return `御使 ${p.count ?? 1} 柄飞剑刺向前方，每柄造成 ${pct(p.damage!.coef)} 伤害，可穿透 ${p.pierce ?? 0} 个目标。命中回复 ${s.gain} 剑意。`; },
      stages: [
        { anim: 'cast_point', duration: 0.42, cancelAt: 0.27, moveCancelAt: 0.28, timeline: [{ at: 0.11, do: [{ kind: 'projectile', visual: 'flying_sword', speed: 30, radius: 0.45, range: 13, pierce: 1, damage: { coef: 0.95, element: 'physical', weight: 'medium', knock: 0.4 } }] }] },
        { anim: 'thrust', duration: 0.42, cancelAt: 0.27, moveCancelAt: 0.28, timeline: [{ at: 0.11, do: [{ kind: 'projectile', visual: 'flying_sword', speed: 30, radius: 0.45, range: 13, pierce: 1, damage: { coef: 0.95, element: 'physical', weight: 'medium', knock: 0.4 } }] }] },
      ],
      runes: [
        { id: 'sw_flying_a', name: '三才', desc: '改为扇形掷出 3 柄飞剑，每柄造成 55% 伤害。', unlock: 9, apply: (s) => { for (const g of s.stages) for (const e of g.timeline[0]!.do) if (e.kind === 'projectile') { e.count = 3; e.spread = 24; e.damage!.coef = 0.55; } } },
        { id: 'sw_flying_b', name: '回锋', desc: '飞剑贯穿所有敌人，飞到尽头后折返，回程再次造成伤害。', unlock: 13, apply: (s) => { for (const g of s.stages) for (const e of g.timeline[0]!.do) if (e.kind === 'projectile') { e.returns = true; e.pierce = -1; e.range = 10; e.damage!.coef *= 0.8; } } },
        { id: 'sw_flying_c', name: '悬针', desc: '飞剑钉在敌人身上，第 5 柄命中时齐爆，对 1.8 米内造成 450% 伤害。', unlock: 18, apply: (s) => { for (const e of effs(s, 'projectile')) if (e.visual === 'flying_sword') { e.pierce = 0; (e.onHit ??= []).push({ kind: 'call', fn: 'sw_needle', args: { n: 5, coef: 0.9, r: 1.8 } }); } note(s, '飞剑钉住目标，满 5 柄齐爆，造成 450% 伤害。'); } },
      ],
    },
    {
      id: 'sw_wave', cls: 'sword', name: '剑气斩', flavor: '剑未至，气已断流。', icon: 'wave', color: BLUE, category: 'core', tags: ['core', 'ranged', 'projectile', 'aoe'], unlock: 1, cost: 25, targeting: 'direction', range: 12,
      desc: (s) => { const p = find(s, 'projectile') as ProjectileEffect; return `挥出弯月剑气贯穿全部敌人，造成 ${pct(p.damage!.coef)} ${p.damage!.element === 'cold' ? '冰霜' : '物理'}伤害。`; },
      stages: [{ anim: 'attack3', duration: 0.5, cancelAt: 0.32, moveCancelAt: 0.34, timeline: [{ at: 0.14, do: [{ kind: 'fx', id: 'slash', params: { r: 2.6, arc: 180, tilt: 0, flip: 0, color: BLUE } }, { kind: 'projectile', visual: 'sword_wave', speed: 24, radius: 2, range: 13, pierce: -1, hitsOnce: true, damage: { coef: 2.5, element: 'physical', weight: 'heavy', knock: 1.4 } }, { kind: 'shake', strength: 0.12 }] }] }],
      runes: [
        { id: 'sw_wave_a', name: '十字', desc: '改为斩出两道交错的剑气，各造成 130% 伤害，可同时命中同一目标。', unlock: 6, apply: (s) => { const l = s.stages[0]!.timeline[0]!.do; const p = l.find((e) => e.kind === 'projectile') as ProjectileEffect; p.count = 2; p.spread = 16; p.damage!.coef = 1.3; delete p.hitsOnce; } },
        { id: 'sw_wave_b', name: '霜锋', desc: '剑气化为寒霜，使敌人迟缓，并有 30% 概率冰封 1.5 秒。', unlock: 10, apply: (s) => { const p = find(s, 'projectile') as ProjectileEffect; p.visual = 'sword_wave_cold'; p.damage!.element = 'cold'; p.damage!.statuses = [{ id: 'chill' }, { id: 'freeze', chance: 0.3 }]; } },
        { id: 'sw_wave_c', name: '长虹', desc: '剑气收成一线，射程 16 米，对 8 米外的敌人伤害提高 50%。', unlock: 17, apply: (s) => { s.range = 15; for (const p of effs(s, 'projectile')) if (p.visual === 'sword_wave') { p.visual = 'sword_line'; p.radius = 0.8; p.range = 16; p.speed = 34; if (p.damage) p.damage.far = { dist: 8, mult: 1.5 }; } note(s, '8 米外的敌人受到的伤害提高 50%。'); } },
        { id: 'sw_wave_d', name: '吞月', desc: '每命中一名敌人返还 4 点剑意，每次施放至多 20 点。', unlock: 24, apply: (s) => { for (const p of effs(s, 'projectile')) if (p.visual === 'sword_wave') { p.visual = 'sword_wave_moon'; (p.onHit ??= []).push({ kind: 'call', fn: 'capped_gain', args: { amount: 4, max: 20 } }); } } },
      ],
    },
    {
      id: 'sw_rain', cls: 'sword', name: '万剑归宗', flavor: '宗门已灭，剑仍记得归处。', icon: 'rain', color: BLUE, category: 'core', tags: ['core', 'ranged', 'aoe', 'flyingSword'], unlock: 10, cost: 40, targeting: 'point', range: 14,
      desc: (s) => { const c = find(s, 'scatter') as ScatterEffect; const p = c.do[0] as ProjectileEffect; return `召 ${c.count} 柄飞剑坠落在 ${c.radius} 米范围内，每柄对落点造成 ${pct(p.damage!.coef)} 伤害。`; },
      stages: [{ anim: 'cast_up', duration: 0.62, cancelAt: 0.4, moveCancelAt: 0.42, timeline: [{ at: 0.18, do: [{ kind: 'fx', id: 'sword_circle', anchor: 'aim', scale: 4.2 }, { kind: 'scatter', count: 16, radius: 4, interval: 0.055, seekEnemies: 0.55, do: [{ kind: 'projectile', visual: 'rain_sword', anchor: 'origin', speed: 0, radius: 1.35, range: 0, sky: { height: 13, time: 0.3 }, damage: { coef: 0.85, element: 'physical', weight: 'medium', knock: 0.5 } }] }] }] }],
      runes: [
        { id: 'sw_rain_a', name: '剑冢', desc: '落剑留在原地，1.2 秒后齐爆，每柄对 1.8 米内敌人额外造成 60% 火焰伤害。', unlock: 12, apply: (s) => { const p = (find(s, 'scatter') as ScatterEffect).do[0] as ProjectileEffect; p.onEnd = [{ kind: 'zone', visual: 'planted_sword', anchor: 'origin', shape: { kind: 'circle', r: 1.8 }, duration: 1.2, interval: 0, tag: 'planted_sword', onEnd: [{ kind: 'fx', id: 'ember_burst', anchor: 'origin', scale: 1.5 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 1.8 }, damage: { coef: 0.6, element: 'fire', weight: 'medium', knock: 0.8 } }] }]; } },
        { id: 'sw_rain_b', name: '独尊', desc: '改为一柄巨剑坠落，对 4 米内敌人造成 750% 伤害并击飞。', unlock: 16, apply: (s) => { const c = find(s, 'scatter') as ScatterEffect; c.count = 1; c.seekEnemies = 0; c.radius = 0.01; c.do = [{ kind: 'projectile', visual: 'giant_sword', anchor: 'origin', speed: 0, radius: 4, range: 0, sky: { height: 16, time: 0.42 }, damage: { coef: 7.5, element: 'physical', weight: 'massive', knock: 2, up: 1.4 }, onEnd: [{ kind: 'fx', id: 'ground_slam', anchor: 'origin', scale: 4 }, { kind: 'shake', strength: 0.5 }] }]; s.desc = () => '一柄巨剑坠落，对 4 米内敌人造成 750% 伤害并击飞。'; } },
        { id: 'sw_rain_c', name: '随行', desc: '剑雨以你为中心，随你移动 3 秒。', unlock: 20, apply: (s) => { s.targeting = 'self'; s.range = 5; for (const c of effs(s, 'scatter')) { c.anchor = 'self'; c.follow = true; c.interval = 3 / c.count; c.seekEnemies = 0.75; } for (const f of effs(s, 'fx')) if (f.id === 'sword_circle') f.anchor = 'self'; s.desc = (x) => { const c = effs(x, 'scatter')[0]!; return `召 ${c.count} 柄飞剑在你周围 ${c.radius} 米内接连坠落，随你移动，每柄对落点造成 ${pct(effs(x, 'projectile')[0]?.damage?.coef ?? 0)} 伤害。`; }; } },
        { id: 'sw_rain_d', name: '引星', desc: '一次施放命中 8 次以上时，护身技的冷却缩短 2 秒。', unlock: 26, apply: (s) => { for (const p of effs(s, 'projectile')) if (p.sky) { if (p.visual === 'rain_sword') p.visual = 'star_sword'; (p.onHit ??= []).push({ kind: 'call', fn: 'sw_star', args: { hits: 8, sec: 2 } }); } } },
      ],
    },
    {
      id: 'sw_dash', cls: 'sword', name: '游龙步斩', flavor: '去时是影，到时是刃。', icon: 'dash', color: VIOLET, category: 'mobility', tags: ['mobility', 'melee', 'dash'], unlock: 1, targeting: 'direction', range: 6.5, repeat: false,
      desc: (s) => { const d = find(s, 'dash') as Extract<import('../../types').Effect, { kind: 'dash' }>; return `化作剑光突进 ${d.distance} 米，斩过沿途敌人造成 ${pct(d.damage!.coef)} 伤害，期间免疫伤害。`; },
      stages: [{ anim: 'thrust', speed: 'none', duration: 0.34, cancelAt: 0.22, moveCancelAt: 0.24, poise: true, timeline: [{ at: 0, do: [{ kind: 'fx', id: 'dash_streak', attach: true, params: { color: VIOLET } }, { kind: 'dash', distance: 6.5, time: 0.2, iframe: true, width: 2.4, damage: { coef: 1.7, element: 'physical', weight: 'heavy', knock: 1 } }] }] }],
      runes: [
        { id: 'sw_dash_a', name: '残影', desc: '起点留下残影，0.5 秒后自爆，对 3 米内敌人造成 180% 伤害。', unlock: 7, apply: (s) => { s.stages[0]!.timeline[0]!.do.unshift({ kind: 'zone', visual: 'afterimage', anchor: 'self', shape: { kind: 'circle', r: 3 }, duration: 0.5, interval: 0, onEnd: [{ kind: 'fx', id: 'ink_burst', anchor: 'origin', scale: 3 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 3 }, damage: { coef: 1.8, element: 'physical', weight: 'heavy', knock: 1.5 } }] }); } },
        { id: 'sw_dash_b', name: '踏血', desc: '突进每命中一名敌人回复 6 点剑意，并使身法早 0.6 秒转好。', unlock: 11, apply: (s) => { const d = find(s, 'dash') as Extract<import('../../types').Effect, { kind: 'dash' }>; d.onHit = [{ kind: 'resource', amount: 6 }, { kind: 'cooldown', skill: 'dodge', reduce: 0.6 }]; } },
        { id: 'sw_dash_c', name: '折返', desc: '2 秒内可再次施放斩回原处，同样伤敌，不耗充能。', unlock: 18, apply: (s) => { const g = s.stages[0]!; s.recast = { window: 2, home: true, action: { ...g, timeline: g.timeline.map((t) => ({ at: t.at, do: t.do.map((e) => (e.kind === 'dash' ? { ...e, distance: 14, toAim: true } : e)) })) } }; } },
      ],
    },
    {
      id: 'sw_wheel', cls: 'sword', name: '剑轮', flavor: '近我三尺者，皆为落叶。', icon: 'wheel', color: GREEN, category: 'guard', tags: ['guard', 'melee', 'aoe', 'zone', 'flyingSword', 'defensive'], unlock: 3, cooldown: 11, targeting: 'self', range: 3, repeat: false,
      desc: (s) => { const z = find(s, 'zone') as ZoneEffect; return `六柄飞剑环身旋转 ${z.duration} 秒，每 ${z.interval} 秒对 ${z.shape.kind === 'circle' ? z.shape.r : 0} 米内敌人造成 ${pct(z.damage!.coef)} 伤害，期间受到的伤害降低 30%。起手震开身边敌人。`; },
      stages: [{ anim: 'spin', duration: 0.36, cancelAt: 0.2, moveCancelAt: 0.2, moveSpeed: 0.5, timeline: [{ at: 0.06, do: [{ kind: 'fx', id: 'ward_open', scale: 3.4 }, { kind: 'knock', shape: { kind: 'circle', r: 3.4 }, dist: 1.6, dir: 'away' }, { kind: 'zone', visual: 'sword_wheel', follow: 'self', shape: { kind: 'circle', r: 3.4 }, duration: 6, interval: 0.3, maxActive: 1, tag: 'sword_wheel', allyStatuses: [{ id: 'sw_ward' }], damage: { coef: 0.42, element: 'physical', weight: 'light', knock: 0.15 } }] }] }],
      runes: [
        { id: 'sw_wheel_a', name: '剑幕', desc: '剑轮会击落敌方投射物，受到的伤害再降低 20%。', unlock: 9, apply: (s) => { const z = find(s, 'zone') as ZoneEffect; z.blocksProjectiles = true; (z.allyStatuses ??= []).push({ id: 'sword_curtain' }); } },
        { id: 'sw_wheel_b', name: '离弦', desc: '剑轮结束时六剑向四周激射，每柄造成 140% 伤害。', unlock: 14, apply: (s) => { const z = find(s, 'zone') as ZoneEffect; z.onEnd = [{ kind: 'projectile', visual: 'flying_sword', anchor: 'origin', count: 6, spread: 360, speed: 26, radius: 0.5, range: 11, pierce: -1, damage: { coef: 1.4, element: 'physical', weight: 'medium', knock: 0.8 } }]; } },
        { id: 'sw_wheel_c', name: '双轮', desc: '外侧再加一圈剑轮，扫到 5 米，伤害为内圈的 60%。', unlock: 19, apply: (s) => { const z = effs(s, 'zone').find((x) => x.visual === 'sword_wheel'); if (z) append(s, { ...z, tag: 'sword_wheel_outer', visual: 'sword_wheel_outer', allyStatuses: [], shape: { kind: 'ring', r: 4.1, width: 1.8 }, onEnd: [], damage: { ...z.damage!, coef: Math.round(z.damage!.coef * 60) / 100 } }); note(s, '外圈扫到 5 米，伤害为内圈的 60%。'); } },
        { id: 'sw_wheel_d', name: '收锋', desc: '剑轮期间每次暴击使其延长 0.2 秒，至多延长 4 秒。', unlock: 27, apply: () => {}, power: { triggers: [{ on: 'crit', do: [{ kind: 'call', fn: 'zone_extend', args: { tag: 'sword_wheel', sec: 0.2, max: 4 } }] }] } },
      ],
    },
    {
      id: 'sw_array', cls: 'sword', name: '剑阵·困龙', flavor: '八门既闭，龙亦匍匐。', icon: 'array', color: GREEN, category: 'guard', tags: ['guard', 'ranged', 'aoe', 'zone', 'flyingSword', 'defensive'], unlock: 12, cooldown: 12, targeting: 'self', range: 4.5, repeat: false,
      desc: (s) => { const z = find(s, 'zone') as ZoneEffect; return `在脚下布剑阵 ${z.duration} 秒。你在阵中受到的伤害降低 40%，敌方飞矢进不来；阵中敌人每 ${z.interval} 秒受到 ${pct(z.damage!.coef)} 伤害，移动减缓 50%。`; },
      stages: [{ anim: 'cast_slam', duration: 0.5, cancelAt: 0.32, moveCancelAt: 0.34, timeline: [{ at: 0.16, do: [{ kind: 'zone', visual: 'sword_array', anchor: 'self', shape: { kind: 'circle', r: 4.5 }, duration: 6, interval: 0.4, arm: 0.1, tag: 'sword_array', blocksProjectiles: true, allyStatuses: [{ id: 'sw_ward2' }], damage: { coef: 0.55, element: 'physical', weight: 'light' }, statuses: [{ id: 'slow', duration: 0.7 }] }, { kind: 'shake', strength: 0.1 }] }] }],
      runes: [
        { id: 'sw_array_a', name: '收阵', desc: '剑阵持续将敌人拉向阵眼，结束时万剑合击，造成 320% 伤害。', unlock: 15, apply: (s) => { const z = find(s, 'zone') as ZoneEffect; z.pull = 2.6; z.onEnd = [{ kind: 'fx', id: 'array_collapse', anchor: 'origin', scale: 4.5 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 4.5 }, damage: { coef: 3.2, element: 'physical', weight: 'heavy', up: 0.8 } }, { kind: 'shake', strength: 0.3 }]; } },
        { id: 'sw_array_b', name: '缚地', desc: '布阵瞬间禁锢阵中敌人 2 秒，并施加 3 层破甲。', unlock: 18, apply: (s) => { s.stages[0]!.timeline[0]!.do.push({ kind: 'status', to: 'enemies', anchor: 'self', radius: 4.5, id: 'root', duration: 2, delay: 0.15 }, { kind: 'status', to: 'enemies', anchor: 'self', radius: 4.5, id: 'sunder', stacks: 3, delay: 0.15 }); } },
        { id: 'sw_array_c', name: '移阵', desc: '剑阵存在时再次施放，会把它移到你脚下，不等冷却。', unlock: 25, apply: (s) => { const z = effs(s, 'zone').find((x) => x.visual === 'sword_array'); if (z) z.visual = 'sword_array_shift'; s.recast = { window: z?.duration ?? 5, action: { anim: 'cast_point', duration: 0.34, cancelAt: 0.2, moveCancelAt: 0.2, timeline: [{ at: 0.1, do: [{ kind: 'call', fn: 'zone_move', args: { tag: 'sword_array', self: true } }] }] } }; } },
        { id: 'sw_array_d', name: '剑冢阵', desc: '阵中死去的敌人化作飞剑，追击阵内敌人，每柄造成 120% 伤害。', unlock: 30, apply: () => {}, power: { triggers: [{ on: 'kill', do: [{ kind: 'call', fn: 'zone_harvest', args: { tag: 'sword_array', coef: 1.2 } }] }] } },
      ],
    },
    {
      id: 'sw_focus', cls: 'sword', name: '凝锋', flavor: '十年一剑，不过一瞬。', icon: 'focus', color: GOLD, category: 'ultimate', tags: ['ultimate', 'melee', 'burst'], unlock: 6, targeting: 'direction', range: 9, repeat: false,
      desc: (s) => { const e = strikeOf(s); const c = s.stages[0]!.charge!; return `按住蓄力（至多 ${c.time} 秒），一剑贯穿前方 ${e.shape.kind === 'line' ? e.shape.len : 0} 米，造成 ${pct(e.damage.coef)}–${pct(e.damage.coef * (1 + c.bonus))} 伤害并施加 5 层破甲。`; },
      stages: [{ anim: 'charge', speed: 'none', duration: 0.62, cancelAt: 0.42, moveCancelAt: 0.44, poise: true, charge: { time: 0.6, bonus: 0.75, size: 0.2 }, lunge: { dist: 1.6, from: 0.14, to: 0.26 }, timeline: [{ at: 0.24, do: [{ kind: 'fx', id: 'pierce_beam', params: { len: 10, width: 3.6, color: GOLD } }, { kind: 'strike', shape: { kind: 'line', len: 10, width: 3.6 }, damage: { coef: 10.4, element: 'physical', weight: 'massive', knock: 2.2, statuses: [{ id: 'sunder', stacks: 5 }] } }, { kind: 'shake', strength: 0.6 }, { kind: 'slowmo', scale: 0.35, duration: 0.12 }] }] }],
      runes: [
        { id: 'sw_focus_a', name: '贯虹', desc: '出剑时人随剑走，冲出 9 米，期间免疫伤害。', unlock: 9, apply: (s) => { s.stages[0]!.timeline[0]!.do.push({ kind: 'dash', distance: 9, time: 0.18, iframe: true }); delete s.stages[0]!.lunge; } },
        { id: 'sw_focus_b', name: '崩山', desc: '蓄满时额外震裂前方地面，对 5 米内敌人造成 500% 伤害并击飞。', unlock: 14, apply: (s) => { s.stages[0]!.charge!.full = [{ kind: 'fx', id: 'ground_slam', scale: 5 }, { kind: 'strike', shape: { kind: 'arc', r: 5, angle: 160 }, damage: { coef: 5, element: 'physical', weight: 'heavy', up: 1.6 } }]; } },
        { id: 'sw_focus_c', name: '藏锋', desc: '蓄力期间受到的伤害降低 40%，不能被控制或打断。', unlock: 26, apply: () => {}, power: { triggers: [{ on: 'cast', if: { skill: 'sw_focus' }, do: [{ kind: 'status', to: 'self', id: 'sw_sheathed' }] }] } },
        { id: 'sw_focus_d', name: '斩念', desc: '对气血高于 80% 的敌人必定暴击。', unlock: 31, apply: (s) => { for (const e of effs(s, 'strike')) (e.damage.critVs ??= []).push({ lifeAbove: 0.8, crit: 1 }); for (const f of effs(s, 'fx')) if (f.id === 'pierce_beam') f.params = { ...f.params, white: 1 }; } },
      ],
    },
    {
      id: 'sw_heaven', cls: 'sword', name: '天外飞仙', flavor: '那一夜坠落的，不止是仙宫。', icon: 'heaven', color: GOLD, category: 'ultimate', tags: ['ultimate', 'aoe', 'burst'], unlock: 16, targeting: 'point', range: 12, repeat: false,
      desc: (s) => { const l = find(s, 'leap') as Extract<import('../../types').Effect, { kind: 'leap' }>; const e = l.onLand!.find((x) => x.kind === 'strike') as StrikeEffect; return `跃入云端，与巨剑一同坠落，对 ${e.shape.kind === 'circle' ? e.shape.r : 0} 米内敌人造成 ${pct(e.damage.coef)} 伤害并击飞。跃起期间免疫伤害。`; },
      stages: [{ anim: 'leap', speed: 'none', duration: 1.15, cancelAt: 1.05, poise: true, timeline: [{ at: 0.1, do: [{ kind: 'fx', id: 'ring_wave', scale: 3 }, { kind: 'fx', id: 'heaven_sword', anchor: 'aim', scale: 6 }, { kind: 'leap', time: 0.72, height: 6.5, maxRange: 12, onLand: [{ kind: 'fx', id: 'heaven_impact', scale: 6.5 }, { kind: 'strike', shape: { kind: 'circle', r: 6.5 }, damage: { coef: 13, element: 'physical', weight: 'massive', knock: 3, up: 2, unavoidable: true } }, { kind: 'shake', strength: 0.9, duration: 0.6 }, { kind: 'slowmo', scale: 0.3, duration: 0.18 }] }] }] }],
      runes: [
        { id: 'sw_heaven_a', name: '烬域', desc: '落点化为燃烧剑域，6 秒内每 0.5 秒造成 90% 火焰伤害。', unlock: 20, apply: (s) => { const l = find(s, 'leap') as Extract<import('../../types').Effect, { kind: 'leap' }>; l.onLand!.push({ kind: 'zone', visual: 'ember_field', shape: { kind: 'circle', r: 6 }, duration: 6, interval: 0.5, damage: { coef: 0.9, element: 'fire', weight: 'light' } }); } },
        { id: 'sw_heaven_b', name: '万仞', desc: '落地后 20 柄飞剑追杀 9 米内敌人，每柄造成 120% 伤害。', unlock: 24, apply: (s) => { const l = find(s, 'leap') as Extract<import('../../types').Effect, { kind: 'leap' }>; l.onLand!.push({ kind: 'scatter', anchor: 'self', count: 20, radius: 9, interval: 0.08, seekEnemies: 1, delay: 0.25, do: [{ kind: 'projectile', visual: 'gold_rain_sword', anchor: 'origin', speed: 0, radius: 1.3, range: 0, sky: { height: 13, time: 0.28 }, damage: { coef: 1.2, element: 'physical', weight: 'medium', knock: 0.5 } }] }); } },
        { id: 'sw_heaven_c', name: '归鞘', desc: '落地后 6 秒内，涨势加快 60%。', unlock: 30, apply: (s) => { for (const l of effs(s, 'leap')) (l.onLand ??= []).push({ kind: 'status', to: 'self', id: 'sw_sheath' }); } },
        { id: 'sw_heaven_d', name: '谪仙', desc: '落地后 6 秒内范围攻击不耗剑意。', unlock: 35, apply: (s) => { for (const l of effs(s, 'leap')) (l.onLand ??= []).push({ kind: 'status', to: 'self', id: 'sw_exile' }); } },
      ],
    },
  ],
  statuses: [
    { id: 'sword_aura', name: '剑意盈满', desc: '飞剑环绕，伤害提高 15%，攻速提高 10%', kind: 'buff', duration: 1.2, power: { mods: [{ stat: 'damage', value: 0.15 }, { stat: 'attackSpeed', kind: 'inc', value: 0.1 }] }, fx: 'sword_aura', icon: 'flying' },
    { id: 'sw_ward', name: '剑轮', desc: '受到的伤害降低 30%', kind: 'buff', duration: 0.5, power: { mods: [{ stat: 'damageReduction', value: 0.3 }] }, icon: 'wheel', fx: 'sword_ward' },
    { id: 'sw_ward2', name: '困龙', desc: '受到的伤害降低 40%', kind: 'buff', duration: 0.6, power: { mods: [{ stat: 'damageReduction', value: 0.4 }] }, icon: 'array', fx: 'sword_ward' },
    { id: 'sword_curtain', name: '剑幕', desc: '受到的伤害再降低 20%', kind: 'buff', duration: 0.5, power: { mods: [{ stat: 'damageReduction', value: 0.2 }] }, hidden: true },
    { id: 'sw_ear1', name: '听风', desc: '', kind: 'buff', duration: 1.6, hidden: true },
    { id: 'sw_ear2', name: '听风', desc: '', kind: 'buff', duration: 1.6, hidden: true },
    { id: 'sw_listen', name: '听风', desc: '下一次范围攻击伤害提高 35%', kind: 'buff', duration: 2, power: { triggers: [{ on: 'cast', if: { tag: 'core' }, do: [{ kind: 'call', fn: 'empower_cast', args: { status: 'sw_listen', value: 0.35 } }] }] }, icon: 'flow', fx: 'buff_blue' },
    { id: 'sw_tread', name: '踏云', desc: '受到的伤害降低 10%', kind: 'buff', duration: 0.7, power: { mods: [{ stat: 'damageReduction', value: 0.1 }] }, icon: 'flow', hidden: true },
    { id: 'sw_needle', name: '悬针', desc: '满 5 柄齐爆', kind: 'debuff', duration: 8, maxStacks: 5, stacking: 'stack', fx: 'needles' },
    { id: 'sw_heart', name: '同心', desc: '受到的御剑刺伤害逐层提高 8%', kind: 'debuff', duration: 4, maxStacks: 5, stacking: 'stack', fx: 'heart_mark' },
    { id: 'sw_trace', name: '无痕', desc: '暴击率提高 15%', kind: 'buff', duration: 2, power: { mods: [{ stat: 'critChance', value: 0.15 }] }, icon: 'dash', fx: 'trace' },
    { id: 'sw_sheathed', name: '藏锋', desc: '受到的伤害降低 40%，不能被控制', kind: 'buff', duration: 1.25, power: { mods: [{ stat: 'damageReduction', value: 0.4 }, { stat: 'ccReduction', value: 1 }] }, icon: 'focus', fx: 'sheathed' },
    { id: 'sw_sheath', name: '归鞘', desc: '涨势加快 60%', kind: 'buff', duration: 6, power: { mods: [{ stat: 'momentumGain', value: 0.6 }] }, icon: 'heaven', fx: 'buff_blue' },
    { id: 'sw_exile', name: '谪仙', desc: '范围攻击不耗剑意', kind: 'buff', duration: 6, power: { skills: [{ skill: '*', apply: (s) => { if (s.tags.includes('core')) s.cost = 0; } }] }, icon: 'heaven', fx: 'exile' },
  ],
  passives: [
    { id: 'sword_innate', cls: 'sword', name: '剑意盈满', desc: '剑意满时飞剑环绕，伤害提高 15%，攻速提高 10%。', icon: 'flying', unlock: 0, power: { triggers: [{ on: 'interval', every: 0.25, if: { resourceAtLeast: 1 }, do: [{ kind: 'status', to: 'self', id: 'sword_aura', duration: 1.2 }] }] } },
  ],
});
