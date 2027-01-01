import { defineContent } from '../../types';
import type { Effect, MonsterDef, SkillDef } from '../../types';
import { append, effs, note } from '../../patch';

const pct = (v: number) => Math.round(v * 100) + '%';
/** 五键五色，同剑修：普攻素白、范围湛蓝、护身翠绿、绝技鎏金、身法紫 */
const WHITE = 0xd4efe4, BLUE = 0x3f8cff, GREEN = 0x3fe0a0, GOLD = 0xffc46a, VIOLET = 0xa88bff;
const dmg = (s: SkillDef, k: 'projectile' | 'strike' | 'chain' | 'zone', i = 0) => effs(s, k)[i]?.damage?.coef ?? 0;
const radius = (e: { shape: { kind: string } }) => { const s = e.shape as { r?: number; len?: number }; return s.r ?? s.len ?? 0; };
const boom = (r: number, coef: number, fx = 'ember_burst', curse?: string): Effect[] => [{ kind: 'fx', id: fx, anchor: 'origin', scale: r }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r }, damage: { coef, element: 'fire', weight: 'heavy', knock: 1, ...(curse ? { statuses: [{ id: curse }] } : {}) } }];

/** 纸人。刀/甲/钱三种变体由符纹换上；都共用 paper_doll 模型，靠体型与染色区分。 */
const doll = (o: Partial<MonsterDef> & { id: string }): MonsterDef => ({
  name: '纸人', act: 0, role: 'minion', model: 'paper_doll', surface: 'paper', life: 1, damage: 1, xp: 0, speed: 5.8, radius: 0.36, height: 1.6, mass: 0.6, poise: 20, corpse: false, ai: { brain: 'minion', aggro: 14 },
  skills: [{ id: 'ta_doll_cut', range: [0, 1.4], cooldown: 1.1, token: 'none', action: { anim: 'attack1', duration: 0.7, timeline: [{ at: 0.3, do: [{ kind: 'strike', shape: { kind: 'arc', r: 1.8, angle: 100 }, maxTargets: 1, damage: { coef: 1, element: 'physical', weight: 'light', statuses: [{ id: 'ta_weak' }] } }] }] } }], ...o,
});

/**
 * 符修：轻、远、快。普攻可边走边放（moveSpeed），出手 0.08–0.12 秒，取消窗口早；
 * 不顿自己的帧、震屏与击退都减半（FEEL.talisman），靠迟缓/冰封/眩晕/嘲讽拉开距离。
 */
export default defineContent({
  skills: [
    {
      id: 'ta_fire', cls: 'talisman', name: '离火符', flavor: '一笔成符，一念成火。', icon: 'ta_fire', color: WHITE, category: 'primary', tags: ['primary', 'ranged', 'projectile'], unlock: 1, gain: 6, targeting: 'direction', range: 13,
      desc: (s) => { const p = effs(s, 'projectile')[0]!; return `掷出${(p.count ?? 1) > 1 ? ` ${p.count} 道` : '一道'}离火符，造成 ${pct(p.damage!.coef)} 火焰伤害并灼烧${p.bounce ? `，命中后弹向附近敌人 ${p.bounce} 次` : ''}。可边走边放。命中回复 ${s.gain} 灵力。`; },
      stages: ['cast_point', 'thrust'].map((anim) => ({ anim: anim as 'thrust', duration: 0.4, cancelAt: 0.27, moveCancelAt: 0.27, moveSpeed: 0.6, timeline: [{ at: 0.09, do: [{ kind: 'projectile', visual: 'fire_talisman', speed: 20, radius: 0.4, range: 13, bounce: 1, damage: { coef: 0.9, element: 'fire', weight: 'light', knock: 0.3, statuses: [{ id: 'burn' }] } }] }] })),
      runes: [
        { id: 'ta_fire_a', name: '三昧', desc: '一次掷出 3 道扇形火符，每道造成 50% 伤害。', unlock: 4, apply: (s) => { for (const p of effs(s, 'projectile')) { p.count = 3; p.spread = 26; p.visual = 'fire_talisman_s'; p.damage!.coef = 0.5; } } },
        { id: 'ta_fire_b', name: '附骨', desc: '火符不再弹射，钉在目标身上，1 秒后爆开，对 2.5 米内造成 160% 火焰伤害。', unlock: 9, apply: (s) => { for (const p of effs(s, 'projectile')) { p.bounce = 0; p.visual = 'fire_talisman_pin'; p.damage!.coef = 0.35; (p.onHit ??= []).push({ kind: 'zone', visual: 'fire_pin', anchor: 'target', follow: 'target', shape: { kind: 'circle', r: 2.5 }, duration: 1, interval: 0, onEnd: boom(2.5, 1.6, 'ta_burst_w') }); } note(s, '符身钉住目标，1 秒后爆开，2.5 米内造成 160% 火焰伤害。'); } },
        { id: 'ta_fire_c', name: '燎原', desc: '命中灼烧中的敌人时，把灼烧传给 5 米内所有敌人。', unlock: 14, apply: (s) => { for (const p of effs(s, 'projectile')) { p.damage!.statuses = (p.damage!.statuses ?? []).filter((x) => x.id !== 'burn'); (p.onHit ??= []).push({ kind: 'fx', id: 'burn_spread', anchor: 'origin', scale: 3, if: { targetStatus: 'burn' } }, { kind: 'status', to: 'enemies', anchor: 'origin', radius: 5, id: 'burn', if: { targetStatus: 'burn' } }, { kind: 'status', to: 'target', id: 'burn' }); } } },
        { id: 'ta_fire_d', name: '引魂', desc: '火符会追踪敌人，每次命中额外回复 3 点灵力。', unlock: 22, apply: (s) => { s.gain = (s.gain ?? 0) + 3; for (const p of effs(s, 'projectile')) { p.homing = 420; p.visual = 'fire_talisman_soul'; p.speed = 17; } } },
      ],
    },
    {
      id: 'ta_bolt', cls: 'talisman', name: '引雷诀', flavor: '指处即雷泽。', icon: 'ta_bolt', color: WHITE, category: 'primary', tags: ['primary', 'ranged'], unlock: 8, gain: 7, targeting: 'point', range: 12,
      desc: (s) => { const e = effs(s, 'strike')[0]!; return `引一道落雷劈在所指之处，对 ${radius(e)} 米内造成 ${pct(e.damage.coef)} 雷霆伤害，30% 概率感电。即时落下，不会落空。命中回复 ${s.gain} 灵力。`; },
      stages: [{ anim: 'cast_point', duration: 0.44, cancelAt: 0.3, moveCancelAt: 0.3, moveSpeed: 0.5, timeline: [{ at: 0.1, do: [{ kind: 'fx', id: 'bolt_strike', anchor: 'aim', scale: 2.6 }, { kind: 'strike', anchor: 'aim', shape: { kind: 'circle', r: 2.6 }, damage: { coef: 1.1, element: 'lightning', weight: 'medium', knock: 0.2, statuses: [{ id: 'shock', chance: 0.3 }] } }] }] }],
      runes: [
        { id: 'ta_bolt_a', name: '连珠', desc: '同一处再接连落下两道雷，每道造成 45% 伤害。', unlock: 8, apply: (s) => append(s, ...[0.12, 0.24].flatMap((delay): Effect[] => [{ kind: 'fx', id: 'bolt_strike_s', anchor: 'aim', scale: 2.2, delay }, { kind: 'strike', anchor: 'aim', delay, shape: { kind: 'circle', r: 2.6 }, damage: { coef: 0.45, element: 'lightning', weight: 'light' } }])) },
        { id: 'ta_bolt_b', name: '雷狱', desc: '落点留下 3 秒雷痕，每 0.5 秒对 1.8 米内造成 25% 伤害，必定感电；雷痕不回灵力。', unlock: 12, apply: (s) => append(s, { kind: 'zone', visual: 'bolt_scar', anchor: 'aim', shape: { kind: 'circle', r: 1.8 }, duration: 3, interval: 0.5, maxActive: 5, damage: { coef: 0.25, element: 'lightning', weight: 'light', stagger: 0, gain: 0, statuses: [{ id: 'shock' }] } }) },
        { id: 'ta_bolt_d', name: '移星', desc: '落雷半径扩大到 3.6 米，并把 6 米内的敌人拉向落点。', unlock: 25, apply: (s) => { for (const e of effs(s, 'strike')) if (e.shape.kind === 'circle' && e.shape.r < 3.6) e.shape.r = 3.6; for (const e of effs(s, 'fx')) if (e.id === 'bolt_strike') { e.scale = 3.6; e.id = 'bolt_strike_pull'; } append(s, { kind: 'knock', anchor: 'aim', shape: { kind: 'circle', r: 6 }, dist: 2.4, dir: 'toward' }); } },
      ],
    },
    {
      id: 'ta_chain', cls: 'talisman', name: '五雷正法', flavor: '五雷使者，听吾号令。', icon: 'ta_chain', color: BLUE, category: 'core', tags: ['core', 'ranged', 'aoe'], unlock: 1, cost: 40, targeting: 'target', range: 12,
      desc: (s) => { const c = effs(s, 'chain')[0]!; return `雷光击中目标，造成 ${pct(c.damage.coef)} 雷霆伤害，并在敌人之间弹跳 ${c.jumps} 次${(c.falloff ?? 1) < 1 ? `，每跳衰减 ${pct(1 - c.falloff!)}` : ''}，并使其感电。雷火相激：已感电的再添灼烧。`; },
      stages: [{ anim: 'cast_up', duration: 0.46, cancelAt: 0.3, moveCancelAt: 0.3, moveSpeed: 0.35, timeline: [{ at: 0.12, do: [{ kind: 'fx', id: 'thunder_cast' }, { kind: 'chain', visual: 'thunder_chain', jumps: 5, radius: 6, falloff: 0.86, range: 12, damage: { coef: 1.15, element: 'lightning', weight: 'medium', knock: 0.4, statuses: [{ id: 'shock', or: 'burn' }] } }] }] }],
      runes: [
        { id: 'ta_chain_a', name: '叠雷', desc: '弹跳次数减 2，但每次弹跳伤害反而递增 15%，至多递增 4 次。', unlock: 6, apply: (s) => { for (const c of effs(s, 'chain')) { c.jumps = Math.max(1, c.jumps - 2); c.falloff = 1.15; c.growMax = 1.15 ** 4; c.visual = 'thunder_chain_grow'; } note(s, '每次弹跳伤害递增 15%，至多 4 次。'); } },
        { id: 'ta_chain_b', name: '雷网', desc: '同时放出 3 条短链，各弹跳 3 次，每跳造成 45% 伤害。', unlock: 11, apply: (s) => { for (const c of effs(s, 'chain')) { c.forks = 3; c.jumps -= 2; c.damage.coef = 0.45; c.visual = 'thunder_net'; } note(s, '同时放出 3 条。'); } },
        { id: 'ta_chain_c', name: '夺魄', desc: '每命中一名敌人返还 3 点灵力。', unlock: 17, apply: (s) => { for (const c of effs(s, 'chain')) { (c.onHit ??= []).push({ kind: 'resource', amount: 3 }, { kind: 'fx', id: 'mana_wisp', anchor: 'origin' }); c.visual = 'thunder_chain_soul'; } } },
        { id: 'ta_chain_d', name: '殛身', desc: '最后一名目标引爆，对 3 米内造成 260% 雷霆伤害。', unlock: 24, apply: (s) => { for (const c of effs(s, 'chain')) c.onLast = [{ kind: 'fx', id: 'thunder_strike', anchor: 'origin', scale: 3 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 3 }, damage: { coef: 2.6, element: 'lightning', weight: 'heavy', knock: 1.2 } }]; } },
      ],
    },
    {
      id: 'ta_frost', cls: 'talisman', name: '玄冰咒', flavor: '呵气成霜，落指成狱。', icon: 'ta_frost', color: BLUE, category: 'core', tags: ['core', 'ranged', 'projectile', 'aoe'], unlock: 10, cost: 50, targeting: 'self', range: 8,
      desc: (s) => { const p = effs(s, 'projectile')[0]; if (!p) { const e = effs(s, 'strike')[0]!; return `一圈冰环向外推开，对 ${radius(e)} 米内造成 ${pct(e.damage.coef)} 冰霜伤害，必定迟缓并击退。`; } const f = p.damage!.statuses?.find((q) => q.id === 'freeze'); return `向四周射出 ${p.count} 枚冰锥，贯穿敌人造成 ${pct(p.damage!.coef)} 冰霜伤害并迟缓，${pct(f?.chance ?? 0)} 概率冰封。`; },
      stages: [{ anim: 'cast_slam', duration: 0.5, cancelAt: 0.32, moveCancelAt: 0.32, timeline: [{ at: 0.13, do: [{ kind: 'fx', id: 'frost_seal', scale: 2.2 }, { kind: 'projectile', visual: 'ice_spike', count: 12, spread: 360, speed: 18, radius: 0.5, range: 9, pierce: -1, wall: 'pass', hitsOnce: true, damage: { coef: 3, element: 'cold', weight: 'medium', knock: 0.6, statuses: [{ id: 'chill' }, { id: 'freeze', chance: 0.25 }] } }, { kind: 'shake', strength: 0.08 }] }] }],
      runes: [
        { id: 'ta_frost_a', name: '霜环', desc: '改为一圈向外推开的冰环，对 9 米内造成 400% 伤害，必定迟缓并击退。', unlock: 12, apply: (s) => { for (const g of s.stages) for (const t of g.timeline) t.do = t.do.flatMap((e): Effect[] => (e.kind === 'projectile' && e.visual === 'ice_spike' ? [{ kind: 'fx', id: 'frost_ring', scale: 9 }, { kind: 'strike', shape: { kind: 'circle', r: 9 }, damage: { ...e.damage!, coef: 4, weight: 'heavy', knock: 5, statuses: [{ id: 'chill' }] } }] : [e])); s.tags = s.tags.filter((t) => t !== 'projectile'); } },
        { id: 'ta_frost_b', name: '冰封', desc: '冰封概率提高到 60%，伤害降为 220%。', unlock: 15, apply: (s) => { for (const p of effs(s, 'projectile')) if (p.visual === 'ice_spike') { p.damage!.coef = 2.2; p.visual = 'ice_spike_deep'; for (const q of p.damage!.statuses ?? []) if (q.id === 'freeze') q.chance = 0.6; } } },
        { id: 'ta_frost_c', name: '碎玉', desc: '冰锥命中冰封的敌人时造成 2 倍伤害，并击碎其冰封。', unlock: 20, apply: (s) => { for (const p of effs(s, 'projectile')) if (p.visual === 'ice_spike') { (p.damage!.bonusVs ??= []).push({ status: 'freeze', mult: 2, consume: true }); p.visual = 'ice_spike_jade'; } } },
        { id: 'ta_frost_d', name: '玄甲', desc: '每命中一名敌人获得气血上限 2% 的护盾，至多 16%，持续 5 秒。', unlock: 26, apply: (s) => { for (const p of effs(s, 'projectile')) if (p.visual === 'ice_spike') (p.onHit ??= []).push({ kind: 'call', fn: 'it_add_shield', args: { pct: 0.02, max: 0.16, dur: 5 } }); append(s, { kind: 'status', to: 'self', id: 'ta_frostarmor', delay: 0.15, if: { hits: 1 } }); } },
      ],
    },
    {
      id: 'ta_blink', cls: 'talisman', name: '风遁符', flavor: '你看见的，是一瞬之前的我。', icon: 'ta_blink', color: VIOLET, category: 'mobility', tags: ['mobility'], unlock: 1, targeting: 'point', range: 8, repeat: false,
      desc: (s) => { const b = effs(s, 'blink')[0]!, e = effs(s, 'strike')[0]; return `瞬移至多 ${b.range} 米，可越过障碍。原地留下纸影${e ? `，片刻后爆开，对 ${radius(e)} 米内造成 ${pct(e.damage.coef)} 火焰伤害并使其迟缓` : ''}。`; },
      stages: [{ anim: 'cast_up', speed: 'none', duration: 0.26, cancelAt: 0.12, moveCancelAt: 0.12, timeline: [{ at: 0, do: [{ kind: 'blink', range: 8, onLeave: [{ kind: 'zone', visual: 'paper_shadow', anchor: 'origin', shape: { kind: 'circle', r: 3 }, duration: 0.6, interval: 0, onEnd: boom(3, 2, 'ta_burst_v', 'chill') }] }] }] }],
      runes: [
        { id: 'ta_blink_a', name: '纸替身', desc: '纸影不立即爆炸，改为嘲讽附近敌人 3 秒，消失时爆开，造成 250% 伤害。', unlock: 7, apply: (s) => { for (const b of effs(s, 'blink')) b.onLeave = [...(b.onLeave ?? []).filter((e) => !(e.kind === 'zone' && e.visual === 'paper_shadow')), { kind: 'summon', unit: 'ta_shadow', anchor: 'origin', count: 1, max: 2, radius: 0.01, duration: 3, lifeMult: 1.5, onExpire: boom(3, 2.5, 'ta_burst_v', 'chill') }]; } },
        { id: 'ta_blink_b', name: '风行', desc: '落地后 3 秒内移动速度提高 30%，伤害提高 10%。', unlock: 12, apply: (s) => { for (const b of effs(s, 'blink')) (b.onArrive ??= []).push({ kind: 'status', to: 'self', id: 'ta_wind' }); } },
        { id: 'ta_blink_c', name: '双生', desc: '落点也会爆开一次，伤害相同。', unlock: 18, apply: (s) => { for (const b of effs(s, 'blink')) (b.onArrive ??= []).push(...boom(3, 2, 'ta_burst_v', 'chill')); } },
        { id: 'ta_blink_d', name: '断影', desc: '8 秒内再次施放会瞬移回原处，不耗充能。', unlock: 23, apply: (s) => { s.recast = { window: 8, home: true, action: { anim: 'cast_up', speed: 'none', duration: 0.26, cancelAt: 0.12, timeline: [{ at: 0, do: [{ kind: 'blink', range: 40 }, { kind: 'fx', id: 'paper_return' }] }] } }; } },
      ],
    },
    {
      id: 'ta_doll', cls: 'talisman', name: '纸人傀儡', flavor: '剪纸点睛，便多了三个不怕死的兄弟。', icon: 'ta_doll', color: GREEN, category: 'guard', tags: ['guard', 'summon', 'defensive'], unlock: 3, cooldown: 14, targeting: 'self', range: 9, repeat: false,
      desc: (s) => { const u = effs(s, 'summon')[0]!; const w = effs(s, 'shield')[0]; return `纸人替你挡刀：6 秒内受到的伤害降低 35%，并得气血上限 ${pct(w?.pct ?? 0)} 的护盾。同时召出 ${u.count} 具纸人作战${u.duration ? ` ${u.duration} 秒` : ''}（至多 ${u.max} 具），每击造成你 ${pct(u.inheritDamage!)} 的伤害并使敌人虚弱。`; },
      stages: [{ anim: 'cast_slam', duration: 0.44, cancelAt: 0.28, moveCancelAt: 0.28, timeline: [{ at: 0.12, do: [{ kind: 'fx', id: 'paper_burst', scale: 2 }, { kind: 'shield', pct: 0.15, duration: 6 }, { kind: 'status', to: 'self', id: 'ta_ward' }, { kind: 'summon', unit: 'ta_doll', count: 3, max: 3, duration: 20, inheritDamage: 0.6, lifeMult: 0.4 }] }] }],
      runes: [
        { id: 'ta_doll_a', name: '纸刀', desc: '纸人的攻击溅射 1.8 米内所有敌人，攻击速度提高 30%。', unlock: 8, apply: (s) => { for (const u of effs(s, 'summon')) u.unit = 'ta_doll_blade'; } },
        { id: 'ta_doll_b', name: '纸甲', desc: '纸人嘲讽附近敌人，气血提高 150%。', unlock: 13, apply: (s) => { for (const u of effs(s, 'summon')) { u.unit = 'ta_doll_guard'; u.lifeMult = (u.lifeMult ?? 0.4) * 2.5; } } },
        { id: 'ta_doll_c', name: '飞钱', desc: '纸人改为远程掷出纸钱，射程 9 米，每枚造成 70% 伤害。', unlock: 19, apply: (s) => { for (const u of effs(s, 'summon')) { u.unit = 'ta_doll_coin'; u.inheritDamage = 0.7; } } },
        { id: 'ta_doll_d', name: '殉主', desc: '纸人到时或被顶替时自燃，对 3 米内造成 300% 火焰伤害，并使本技能冷却缩短 2 秒。', unlock: 27, apply: (s) => { for (const u of effs(s, 'summon')) { u.unit = 'ta_doll_ember'; u.onExpire = [...boom(3, 3, 'ta_burst_g'), { kind: 'cooldown', skill: 'ta_doll', reduce: 2 }]; } } },
      ],
    },
    {
      id: 'ta_seal', cls: 'talisman', name: '镇岳印', flavor: '山在此，鬼神退。', icon: 'ta_seal', color: GREEN, category: 'guard', tags: ['guard', 'ranged', 'aoe', 'burst', 'defensive'], unlock: 12, cooldown: 10, targeting: 'point', range: 12, repeat: false,
      desc: (s) => { const p = effs(s, 'projectile')[0]!, q = p.damage!.statuses?.find((x) => x.id === 'stun'); return `四方大印砸在所指之处，对 ${p.radius} 米内造成 ${pct(p.damage!.coef)} 物理伤害，眩晕 ${q?.duration ?? 0} 秒并使其虚弱。5 秒内你受到的伤害降低 40%。`; },
      stages: [{ anim: 'cast_slam', duration: 0.52, cancelAt: 0.34, moveCancelAt: 0.34, timeline: [{ at: 0.12, do: [{ kind: 'fx', id: 'seal_mark', anchor: 'aim', scale: 4.5 }, { kind: 'status', to: 'self', id: 'ta_ward2' }, { kind: 'projectile', visual: 'mountain_seal', anchor: 'aim', speed: 0, radius: 4.5, range: 0, sky: { height: 12, time: 0.3 }, damage: { coef: 18, element: 'physical', weight: 'massive', knock: 0.4, statuses: [{ id: 'stun', duration: 1.5 }, { id: 'ta_weak', duration: 9 }] }, onEnd: [{ kind: 'shake', strength: 0.35 }] }] }] }],
      runes: [
        { id: 'ta_seal_a', name: '三山', desc: '连镇 3 次，每次造成 600% 伤害。', unlock: 12, apply: (s) => { for (const g of s.stages) for (const t of g.timeline) t.do = t.do.flatMap((e): Effect[] => (e.kind === 'projectile' && e.visual === 'mountain_seal' ? [0, 1, 2].map((i) => ({ ...e, delay: i * 0.5, visual: 'mountain_seal_s', damage: { ...e.damage!, coef: 6, weight: 'heavy' as const } })) : [e])); } },
        { id: 'ta_seal_c', name: '搬山', desc: '半径扩大到 6.5 米，2.5 米内伤害翻倍。', unlock: 25, apply: (s) => { for (const p of effs(s, 'projectile')) if (p.sky) { p.radius = 6.5; p.visual = 'mountain_seal_big'; (p.onEnd ??= []).unshift({ kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 2.5 }, damage: { coef: p.damage!.coef, element: 'physical', weight: 'heavy', knock: 0 } }); } for (const f of effs(s, 'fx')) if (f.id === 'seal_mark') f.scale = 6.5; } },
        { id: 'ta_seal_d', name: '落符', desc: '命中 3 名以上敌人时，本技能冷却缩短 4 秒。', unlock: 30, apply: (s) => { for (const p of effs(s, 'projectile')) if (p.sky) (p.onEnd ??= []).push({ kind: 'cooldown', skill: 'ta_seal', reduce: 4, if: { hits: 3 } }, { kind: 'fx', id: 'paper_burst', anchor: 'origin', scale: 3, if: { hits: 3 } }); } },
      ],
    },
    {
      id: 'ta_rain', cls: 'talisman', name: '焚天火雨', flavor: '天若有泪，今夜是烫的。', icon: 'ta_rain', color: GOLD, category: 'ultimate', tags: ['ultimate', 'ranged', 'aoe', 'zone', 'projectile'], unlock: 6, targeting: 'point', range: 13, repeat: false,
      desc: (s) => { const c = effs(s, 'scatter')[0]!, p = effs(s, 'projectile')[0]!; return `召 ${c.count} 团天火砸向 ${c.radius} 米范围，每团对 ${p.radius} 米内造成 ${pct(p.damage!.coef)} 火焰伤害并灼烧。`; },
      stages: [{ anim: 'cast_up', duration: 0.56, cancelAt: 0.36, moveCancelAt: 0.36, timeline: [{ at: 0.16, do: [{ kind: 'fx', id: 'fire_circle', anchor: 'aim', scale: 7 }, { kind: 'scatter', anchor: 'aim', count: 42, radius: 7, interval: 0.06, seekEnemies: 0.5, do: [{ kind: 'projectile', visual: 'fire_rain', anchor: 'origin', speed: 0, radius: 1.8, range: 0, sky: { height: 13, time: 0.4 }, damage: { coef: 1, element: 'fire', weight: 'medium', knock: 0.4, statuses: [{ id: 'burn' }] } }] }] }] }],
      runes: [
        { id: 'ta_rain_a', name: '流星', desc: '改为 6 颗大陨火，每颗对 2.6 米内造成 640% 伤害。', unlock: 9, apply: (s) => { for (const c of effs(s, 'scatter')) { c.count = 6; c.interval = 0.45; c.radius = 5.5; c.seekEnemies = 0.8; } for (const p of effs(s, 'projectile')) if (p.visual === 'fire_rain') { p.visual = 'fire_meteor'; p.radius = 2.6; p.sky = { height: 16, time: 0.55 }; p.damage!.coef = 6.4; p.damage!.weight = 'heavy'; p.damage!.knock = 1.4; (p.onEnd ??= []).push({ kind: 'shake', strength: 0.18 }); } } },
        { id: 'ta_rain_c', name: '引火', desc: '火雨改为以你为中心，随你移动 5 秒。', unlock: 26, apply: (s) => { s.targeting = 'self'; s.range = 6; for (const c of effs(s, 'scatter')) { c.anchor = 'self'; c.follow = true; c.interval = 5 / c.count; c.seekEnemies = 0.6; } for (const f of effs(s, 'fx')) if (f.id === 'fire_circle') f.anchor = 'self'; } },
        { id: 'ta_rain_d', name: '烬土', desc: '火雨结束时落区整体起爆，对 7 米内造成 400% 伤害。', unlock: 31, apply: (s) => { const c = effs(s, 'scatter')[0]; const delay = c ? c.count * c.interval + 0.5 : 4; append(s, { kind: 'fx', id: 'inferno', anchor: 'aim', scale: 7, delay }, { kind: 'strike', anchor: 'aim', delay, shape: { kind: 'circle', r: 7 }, damage: { coef: 4, element: 'fire', weight: 'massive', knock: 1.6, up: 0.8 } }, { kind: 'shake', strength: 0.4, delay }); } },
      ],
    },
    {
      id: 'ta_storm', cls: 'talisman', name: '雷池·九霄', flavor: '九霄之上，尚有一池未干的怒意。', icon: 'ta_storm', color: GOLD, category: 'ultimate', tags: ['ultimate', 'aoe', 'zone'], unlock: 16, targeting: 'point', range: 12, repeat: false,
      desc: (s) => { const z = effs(s, 'zone')[0]!, e = effs(s, 'strike')[0]; return z.damage ? `化 ${radius(z)} 米之地为雷池 ${z.duration} 秒，每 ${z.interval} 秒对池中敌人造成 ${pct(z.damage.coef)} 雷霆伤害，30% 概率感电。` : `雷云压顶，蓄 ${z.duration} 秒后一次劈下，对 ${radius(z)} 米内造成 ${pct(e?.damage.coef ?? 0)} 雷霆伤害。`; },
      stages: [{ anim: 'cast_up', speed: 'none', duration: 0.8, cancelAt: 0.55, poise: true, timeline: [{ at: 0.3, do: [{ kind: 'fx', id: 'storm_call', anchor: 'aim', scale: 7 }, { kind: 'zone', visual: 'thunder_sea', anchor: 'aim', shape: { kind: 'circle', r: 7 }, duration: 8, interval: 0.4, damage: { coef: 1.2, element: 'lightning', weight: 'light', statuses: [{ id: 'shock', chance: 0.3 }] } }, { kind: 'shake', strength: 0.4, duration: 0.5 }] }] }],
      runes: [
        { id: 'ta_storm_a', name: '万钧', desc: '每跳额外劈向池中 3 处敌人，各造成 45% 伤害。', unlock: 16, apply: (s) => { for (const z of effs(s, 'zone')) if (z.visual === 'thunder_sea') (z.onTick ??= []).push({ kind: 'scatter', anchor: 'origin', count: 3, radius: 6.5, interval: 0.06, seekEnemies: 1, do: [{ kind: 'fx', id: 'bolt_strike_o', anchor: 'origin', scale: 1.1 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 1 }, maxTargets: 1, damage: { coef: 0.45, element: 'lightning', weight: 'medium' } }] }); } },
        { id: 'ta_storm_b', name: '雷胎', desc: '你身在雷池内时，其他技能的冷却恢复加快 50%。', unlock: 25, apply: (s) => { for (const z of effs(s, 'zone')) if (z.visual === 'thunder_sea') { (z.onTick ??= []).push({ kind: 'call', fn: 'ta_stormborn', args: { r: 7, sec: z.interval * 0.5 } }); z.visual = 'thunder_sea_jade'; } } },
        { id: 'ta_storm_c', name: '禁域', desc: '池中敌人移动减缓 60%，且无法走出边缘。', unlock: 30, apply: (s) => { for (const z of effs(s, 'zone')) if (z.visual === 'thunder_sea') { z.cage = true; (z.statuses ??= []).push({ id: 'ta_mire' }); z.visual = 'thunder_sea_cage'; } } },
        { id: 'ta_storm_d', name: '一声雷', desc: '不再持续，蓄 1 秒后一次劈下，对 7 米内造成 1800% 伤害。', unlock: 35, apply: (s) => { for (const z of effs(s, 'zone')) if (z.visual === 'thunder_sea') { z.visual = 'thunder_gather'; z.duration = 1; z.interval = 0; delete z.damage; z.onEnd = [{ kind: 'fx', id: 'heaven_bolt', anchor: 'origin', scale: 7 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 7 }, damage: { coef: 18, element: 'lightning', weight: 'massive', knock: 2, up: 1.2, statuses: [{ id: 'shock' }] } }, { kind: 'shake', strength: 0.9, duration: 0.6 }, { kind: 'slowmo', scale: 0.3, duration: 0.15 }]; } } },
      ],
    },
  ],
  monsters: [
    doll({ id: 'ta_doll' }),
    doll({ id: 'ta_doll_blade', name: '纸刀手', tint: 0xff9a80, skills: [{ id: 'ta_doll_cut', range: [0, 1.5], cooldown: 0.85, token: 'none', action: { anim: 'attack1', duration: 0.54, timeline: [{ at: 0.22, do: [{ kind: 'fx', id: 'paper_slash' }, { kind: 'strike', shape: { kind: 'arc', r: 1.8, angle: 200 }, damage: { coef: 1, element: 'physical', weight: 'light', statuses: [{ id: 'ta_weak' }] } }] }] } }] }),
    doll({ id: 'ta_doll_guard', name: '纸甲兵', scale: 1.25, mass: 1.6, poise: 80, tint: 0xd8c890, power: { flags: { taunt: 1 }, aura: [{ radius: 5, to: 'enemies', status: { id: 'taunt', duration: 0.5 } }] } }),
    doll({ id: 'ta_doll_coin', name: '撒钱童', scale: 0.95, ai: { brain: 'ranged', aggro: 14, prefer: 6, flee: 2.5 }, skills: [{ id: 'ta_doll_throw', range: [0, 9], cooldown: 1.1, token: 'none', action: { anim: 'attack1', duration: 0.6, timeline: [{ at: 0.24, do: [{ kind: 'projectile', visual: 'paper_coin', speed: 17, radius: 0.35, range: 11, damage: { coef: 1, element: 'physical', weight: 'light', statuses: [{ id: 'ta_weak' }] } }] }] } }] }),
    doll({ id: 'ta_doll_ember', name: '殉火纸人', tint: 0xff8a50 }),
    doll({ id: 'ta_shadow', name: '纸替身', speed: 0, mass: 999, poise: 9999, skills: [], power: { flags: { taunt: 2 }, aura: [{ radius: 7, to: 'enemies', status: { id: 'taunt', duration: 0.5 } }] } }),
  ],
  statuses: [
    { id: 'taunt', name: '嘲讽', desc: '只会攻击嘲讽者', kind: 'cc', duration: 3, cc: 'taunt', fx: 'taunt' },
    { id: 'ta_weak', name: '虚弱', desc: '造成的伤害降低 15%', kind: 'debuff', duration: 4, power: { mods: [{ stat: 'damage', value: -0.15 }] } },
    { id: 'ta_hex', name: '咒缠', desc: '每中一种咒，受伤更多、出手更轻；满三种引爆', kind: 'debuff', duration: 9999, hidden: true, fx: 'hex_seals' },
    { id: 'ta_ward', name: '纸衣', desc: '受到的伤害降低 35%', kind: 'buff', duration: 6, power: { mods: [{ stat: 'damageReduction', value: 0.35 }] }, icon: 'ta_doll', fx: 'paper_ward' },
    { id: 'ta_ward2', name: '镇岳', desc: '受到的伤害降低 40%', kind: 'buff', duration: 5, power: { mods: [{ stat: 'damageReduction', value: 0.4 }] }, icon: 'ta_seal', fx: 'paper_ward' },
    { id: 'ta_wind', name: '风行', desc: '移动速度提高 30%，伤害提高 10%', kind: 'buff', duration: 3, power: { mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.3 }, { stat: 'damage', value: 0.1 }] }, icon: 'ta_blink', fx: 'buff_jade' },
    { id: 'ta_frostarmor', name: '玄甲', desc: '寒冰护体', kind: 'buff', duration: 5, icon: 'ta_frost', fx: 'frost_armor' },
    { id: 'ta_mire', name: '雷泽', desc: '移动减缓 60%', kind: 'debuff', duration: 0.7, slow: 0.6, hidden: true },
  ],
});
