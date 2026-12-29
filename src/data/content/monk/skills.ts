import { defineContent } from '../../types';
import type { Effect, SkillDef, StrikeEffect } from '../../types';
import { append, effs, note } from '../../patch';

const pct = (v: number) => Math.round(v * 100) + '%';
const GOLD = 0xffc45a, BLOOD = 0xc8321e, EARTH = 0xb0803a, MAGMA = 0xff6a20;
const reach = (e: { shape: { kind: string } }) => { const s = e.shape as { r?: number; len?: number }; return s.r ?? s.len ?? 0; };
const st = (s: SkillDef, i = 0): StrikeEffect => effs(s, 'strike')[i]!;
const third = (s: SkillDef): StrikeEffect | undefined => s.stages[2]?.timeline[0]?.do.find((e) => e.kind === 'strike') as StrikeEffect | undefined;

/**
 * 体修：沉、近、硬。出手比剑修晚 0.03–0.08 秒但每一下都有前冲与重顿帧（FEEL.monk），
 * 取消窗口晚、招招霸体，靠擒龙聚怪、靠挨打攒血怒，再用核心技能一次清场。
 */
export default defineContent({
  skills: [
    {
      id: 'mo_fist', cls: 'monk', name: '崩拳', flavor: '拳到之处，寸寸皆山崩。', icon: 'mo_fist', color: GOLD, category: 'primary', tags: ['primary', 'melee'], unlock: 1, gain: 7, targeting: 'direction', range: 2.4,
      desc: (s) => `连出三拳，前两拳各造成 ${pct(st(s).damage.coef)} 伤害，第三拳震地，对 ${third(s) ? reach(third(s)!) : 0} 米内造成 ${pct(third(s)?.damage.coef ?? 0)} 伤害并击退。命中获得 ${s.gain} 血怒。`,
      stages: [
        { anim: 'attack1', duration: 0.48, cancelAt: 0.31, moveCancelAt: 0.34, comboWindow: 0.7, poise: true, lunge: { dist: 1.1, from: 0.02, to: 0.13 }, timeline: [{ at: 0.13, do: [{ kind: 'fx', id: 'fist_hit', forward: 1.3, params: { flip: 0 } }, { kind: 'strike', shape: { kind: 'arc', r: 2.4, angle: 120 }, damage: { coef: 0.9, element: 'physical', weight: 'medium', knock: 0.5 } }] }] },
        { anim: 'attack2', duration: 0.48, cancelAt: 0.31, moveCancelAt: 0.34, comboWindow: 0.7, poise: true, lunge: { dist: 1.1, from: 0.02, to: 0.13 }, timeline: [{ at: 0.13, do: [{ kind: 'fx', id: 'fist_hit', forward: 1.3, params: { flip: 1 } }, { kind: 'strike', shape: { kind: 'arc', r: 2.4, angle: 120 }, damage: { coef: 0.9, element: 'physical', weight: 'medium', knock: 0.5 } }] }] },
        { anim: 'attack3', duration: 0.76, cancelAt: 0.52, moveCancelAt: 0.56, poise: true, lunge: { dist: 1.5, from: 0.04, to: 0.22 }, timeline: [{ at: 0.24, do: [{ kind: 'fx', id: 'fist_slam', scale: 3.4 }, { kind: 'strike', shape: { kind: 'circle', r: 3.4 }, damage: { coef: 1.7, element: 'physical', weight: 'heavy', knock: 1.5 } }, { kind: 'shake', strength: 0.22 }] }] },
      ],
      runes: [
        { id: 'mo_fist_a', name: '寸劲', desc: '第三拳收成一点，对单体造成 420% 伤害并眩晕 0.6 秒。', unlock: 4, apply: (s) => { const e = third(s); if (e) { e.shape = { kind: 'line', len: 3.2, width: 1.6 }; e.maxTargets = 1; e.damage.coef = 4.2; e.damage.weight = 'massive'; (e.damage.statuses ??= []).push({ id: 'stun', duration: 0.6 }); } for (const f of s.stages[2]?.timeline[0]?.do ?? []) if (f.kind === 'fx' && f.id === 'fist_slam') f.id = 'fist_inch'; s.desc = (x) => `连出三拳，前两拳各造成 ${pct(st(x).damage.coef)} 伤害，第三拳寸劲贯体，对一名敌人造成 ${pct(third(x)?.damage.coef ?? 0)} 伤害并眩晕 0.6 秒。命中获得 ${x.gain} 血怒。`; } },
        { id: 'mo_fist_b', name: '连环', desc: '出拳速度提高 25%，每段多得 2 点血怒。', unlock: 9, apply: (s) => { s.gain = (s.gain ?? 0) + 2; for (const g of s.stages) { g.duration /= 1.25; g.cancelAt! /= 1.25; g.moveCancelAt! /= 1.25; for (const t of g.timeline) { t.at /= 1.25; for (const f of t.do) if (f.kind === 'fx' && f.id === 'fist_hit') f.params = { ...f.params, fury: 1 }; } } } },
        { id: 'mo_fist_c', name: '震脉', desc: '第三拳使敌人破甲 2 层（每层受伤提高 4%）。', unlock: 14, apply: (s) => { const e = third(s); if (e) (e.damage.statuses ??= []).push({ id: 'sunder', stacks: 2 }); for (const f of s.stages[2]?.timeline[0]?.do ?? []) if (f.kind === 'fx') f.params = { ...f.params, crack: 1 }; } },
        { id: 'mo_fist_d', name: '借力', desc: '有护盾时，每次命中附加你荆棘值 60% 的金光伤害；自带 80 点荆棘。', unlock: 22, apply: (s) => { for (const g of s.stages) for (const t of g.timeline) for (const e of t.do) if (e.kind === 'strike') (e.onHit ??= []).push({ kind: 'call', fn: 'mo_borrow', args: { k: 0.6 } }, { kind: 'fx', id: 'gold_spark', anchor: 'origin', if: { shielded: true } }); }, power: { mods: [{ stat: 'thorns', value: 80 }] } },
      ],
    },
    {
      id: 'mo_palm', cls: 'monk', name: '裂地掌', flavor: '一掌按下去，地先开口。', icon: 'mo_palm', color: EARTH, category: 'primary', tags: ['primary', 'melee', 'aoe'], unlock: 5, gain: 9, targeting: 'direction', range: 3.9,
      desc: (s) => { const e = effs(s, 'strike')[0], p = effs(s, 'projectile')[0], d = (p?.damage ?? e?.damage)!; return `推出掌风，对身前 ${p ? p.range : e ? reach(e) : 0} 米一线敌人造成 ${pct(d.coef)} ${d.element === 'fire' ? '火焰' : '物理'}伤害。命中获得 ${s.gain} 血怒。`; },
      stages: [{ anim: 'thrust', duration: 0.56, cancelAt: 0.4, moveCancelAt: 0.42, poise: true, lunge: { dist: 0.7, from: 0.02, to: 0.15 }, timeline: [{ at: 0.16, do: [{ kind: 'fx', id: 'palm_wave', scale: 5 }, { kind: 'strike', shape: { kind: 'line', len: 5, width: 2 }, damage: { coef: 1.3, element: 'physical', weight: 'heavy', knock: 0.9 } }] }] }],
      runes: [
        { id: 'mo_palm_a', name: '双掌', desc: '左右各推一掌，每掌造成 80% 伤害，可同时命中。', unlock: 8, apply: (s) => { for (const g of s.stages) for (const t of g.timeline) t.do = t.do.flatMap((e): Effect[] => (e.kind === 'strike' && e.shape.kind === 'line' && !e.turn ? [-14, 14].map((turn) => ({ ...e, turn, damage: { ...e.damage, coef: 0.8 } })) : e.kind === 'fx' && e.id === 'palm_wave' ? [-14, 14].map((turn) => ({ ...e, turn })) : [e])); } },
        { id: 'mo_palm_b', name: '熔岩', desc: '掌力化为熔岩，改为火焰伤害，命中灼烧。', unlock: 12, apply: (s) => { for (const e of effs(s, 'strike')) { e.damage.element = 'fire'; (e.damage.statuses ??= []).push({ id: 'burn' }); } for (const f of effs(s, 'fx')) if (f.id === 'palm_wave') f.id = 'palm_magma'; } },
        { id: 'mo_palm_c', name: '推山', desc: '掌风化为向前奔行的气浪，射程 9 米，贯穿所有敌人。', unlock: 18, apply: (s) => { s.range = 8; for (const g of s.stages) for (const t of g.timeline) t.do = t.do.flatMap((e): Effect[] => (e.kind === 'strike' && e.shape.kind === 'line' ? [{ kind: 'projectile', visual: 'palm_surge', speed: 19, radius: 1.1, range: 9, pierce: -1, hitsOnce: true, damage: { ...e.damage } }] : e.kind === 'fx' && e.id === 'palm_wave' ? [{ ...e, id: 'palm_push', scale: 2 }] : [e])); } },
        { id: 'mo_palm_d', name: '回春掌', desc: '每命中一名敌人回复 1.5% 气血上限。', unlock: 25, apply: (s) => { for (const e of effs(s, 'strike')) (e.onHit ??= []).push({ kind: 'heal', pct: 0.015 }); for (const f of effs(s, 'fx')) if (f.id === 'palm_wave') f.id = 'palm_spring'; } },
      ],
    },
    {
      id: 'mo_quake', cls: 'monk', name: '伏魔震', flavor: '魔在地下，便把地翻过来。', icon: 'mo_quake', color: GOLD, category: 'core', tags: ['core', 'melee', 'aoe'], unlock: 1, cost: 30, targeting: 'direction', range: 8,
      desc: (s) => { const e = st(s); return `一拳砸地，金光地裂向前延伸 ${reach(e)} 米，造成 ${pct(e.damage.coef)} 金光伤害。`; },
      stages: [{ anim: 'cast_slam', duration: 0.66, cancelAt: 0.46, moveCancelAt: 0.5, poise: true, lunge: { dist: 0.8, from: 0.04, to: 0.2 }, timeline: [{ at: 0.2, do: [{ kind: 'fx', id: 'quake_line', scale: 9 }, { kind: 'strike', shape: { kind: 'line', len: 9, width: 2.4 }, damage: { coef: 2.8, element: 'holy', weight: 'heavy', knock: 1, up: 0.5 } }, { kind: 'shake', strength: 0.34 }] }] }],
      runes: [
        { id: 'mo_quake_a', name: '余震', desc: '0.5 秒后地裂再震一次，造成 50% 的伤害。', unlock: 6, apply: (s) => { const e = effs(s, 'strike').find((x) => x.shape.kind === 'line'); if (e) append(s, { kind: 'fx', id: 'quake_after', scale: 9, delay: 0.5, anchor: 'origin' }, { ...e, anchor: 'origin', delay: 0.5, damage: { ...e.damage, coef: e.damage.coef * 0.5 } }); note(s, '0.5 秒后再震一次，造成一半伤害。'); } },
        { id: 'mo_quake_b', name: '金刚印', desc: '地裂末端炸开，对 3.5 米内造成 200% 金光伤害。', unlock: 11, apply: (s) => append(s, { kind: 'fx', id: 'gold_seal', anchor: 'origin', forward: 8.5, scale: 3.5, delay: 0.16 }, { kind: 'strike', anchor: 'origin', forward: 8.5, delay: 0.16, shape: { kind: 'circle', r: 3.5 }, damage: { coef: 2, element: 'holy', weight: 'heavy', knock: 1.4, up: 0.8 } }) },
        { id: 'mo_quake_c', name: '摄伏', desc: '把两侧 3.5 米内的敌人拉向裂缝中线，并使其减速 50%。', unlock: 17, apply: (s) => { append(s, { kind: 'call', fn: 'mo_gather', args: { len: 9, width: 3.5 } }, { kind: 'fx', id: 'quake_gather', scale: 9 }); for (const e of effs(s, 'strike')) { e.damage.knock = 0; delete e.damage.up; (e.damage.statuses ??= []).push({ id: 'slow', duration: 2 }); } } },
        { id: 'mo_quake_d', name: '舍身', desc: '你每损失 1% 气血，此招伤害提高 1%。', unlock: 24, apply: (s) => { for (const g of s.stages) g.timeline[0]?.do.unshift({ kind: 'call', fn: 'mo_sacrifice', args: { k: 1 } }); for (const f of effs(s, 'fx')) if (f.id === 'quake_line') f.id = 'quake_blood'; } },
      ],
    },
    {
      id: 'mo_sweep', cls: 'monk', name: '横扫千军', flavor: '四面八方，皆在一扫之间。', icon: 'mo_sweep', color: BLOOD, category: 'core', tags: ['core', 'melee', 'aoe'], unlock: 8, cost: 25, targeting: 'self', range: 3.5,
      desc: (s) => { const e = st(s), c = s.stages[0]!.channel; return c ? `按住持续旋身横扫，可移动，每 ${c.interval} 秒对 ${reach(e)} 米内造成 ${pct(e.damage.coef)} 伤害，每圈耗 ${Math.round(c.cost * c.interval)} 血怒。` : `旋身横扫，对 ${reach(e)} 米内所有敌人造成 ${pct(e.damage.coef)} 伤害。`; },
      stages: [{ anim: 'spin', duration: 0.58, cancelAt: 0.4, moveCancelAt: 0.42, poise: true, moveSpeed: 0.3, timeline: [{ at: 0.17, do: [{ kind: 'fx', id: 'sweep_ring', scale: 3.8 }, { kind: 'strike', shape: { kind: 'circle', r: 3.8 }, damage: { coef: 2.4, element: 'physical', weight: 'heavy', knock: 1.1 } }, { kind: 'shake', strength: 0.18 }] }] }],
      runes: [
        { id: 'mo_sweep_a', name: '旋风', desc: '按住持续旋转，可以移动，每 0.4 秒造成 90% 伤害，每圈耗 10 血怒。', unlock: 10, apply: (s) => { const g = s.stages[0]!; const base = g.timeline[0]!.do.filter((e) => e.kind === 'strike' || e.kind === 'fx'); for (const e of base) { if (e.kind === 'strike') { e.damage.coef = 0.9; e.damage.weight = 'medium'; e.damage.knock = 0.2; } if (e.kind === 'fx') e.id = 'sweep_whirl'; } g.timeline[0]!.do = base; s.cost = s.cost ? 10 : 0; s.tags.push('channel'); g.moveSpeed = 0.8; g.channel = { interval: 0.4, cost: s.cost ? 25 : 0, max: 30, do: base }; g.timeline[0]!.at = 0.12; s.stages[0]!.cancelAt = 0.3; } },
        { id: 'mo_sweep_b', name: '破阵', desc: '命中 4 名以上敌人时返还 15 点血怒。', unlock: 15, apply: (s) => append(s, { kind: 'resource', amount: 15, if: { hits: 4 } }, { kind: 'fx', id: 'rage_flare', if: { hits: 4 } }) },
        { id: 'mo_sweep_c', name: '棍影', desc: '外圈再扫一次，对 3.8 至 6 米内造成 140% 伤害。', unlock: 20, apply: (s) => append(s, { kind: 'fx', id: 'sweep_shadow', scale: 6, delay: 0.16 }, { kind: 'strike', delay: 0.16, shape: { kind: 'ring', r: 4.9, width: 2.2 }, damage: { coef: 1.4, element: 'physical', weight: 'heavy', knock: 1.2 } }) },
        { id: 'mo_sweep_d', name: '血祭', desc: '命中的敌人流血，4 秒内共受到 200% 伤害。', unlock: 26, apply: (s) => { for (const e of effs(s, 'strike')) (e.damage.statuses ??= []).push({ id: 'mo_bleed' }); for (const f of effs(s, 'fx')) if (f.id === 'sweep_ring') f.id = 'sweep_blood'; } },
      ],
    },
    {
      id: 'mo_charge', cls: 'monk', name: '金刚冲', flavor: '路，是撞出来的。', icon: 'mo_charge', color: GOLD, category: 'free', tags: ['mobility', 'melee', 'dash'], unlock: 2, cooldown: 8, charges: 2, targeting: 'direction', range: 8, repeat: false,
      desc: (s) => { const d = effs(s, 'dash')[0]!; return `向前冲撞 ${d.distance} 米，推着沿途敌人走，造成 ${pct(d.damage!.coef)} 伤害，期间免疫伤害。${s.charges} 次充能。`; },
      stages: [{ anim: 'thrust', speed: 'none', duration: 0.46, cancelAt: 0.34, moveCancelAt: 0.36, poise: true, timeline: [{ at: 0.05, do: [{ kind: 'fx', id: 'charge_start' }, { kind: 'dash', distance: 8, time: 0.28, iframe: true, width: 2.4, drag: true, damage: { coef: 1.8, element: 'physical', weight: 'heavy', knock: 0.6 }, trail: { every: 1.1, do: [{ kind: 'fx', id: 'charge_step', anchor: 'origin' }] } }, { kind: 'shake', strength: 0.16 }] }] }],
      runes: [
        { id: 'mo_charge_a', name: '撞钟', desc: '撞到墙或精英时停下，震开 4 米内敌人，造成 300% 伤害。', unlock: 7, apply: (s) => { for (const d of effs(s, 'dash')) d.onImpact = [{ kind: 'fx', id: 'bell_toll', anchor: 'origin', scale: 4 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 4 }, damage: { coef: 3, element: 'holy', weight: 'massive', knock: 3 } }, { kind: 'shake', strength: 0.5 }]; } },
        { id: 'mo_charge_b', name: '不退', desc: '冲锋获得气血上限 12% 的护盾，持续 3 秒。', unlock: 12, apply: (s) => append(s, { kind: 'shield', pct: 0.12, duration: 3 }, { kind: 'status', to: 'self', id: 'mo_ward' }) },
        { id: 'mo_charge_c', name: '踏火', desc: '沿途留下 3 秒火路，每 0.5 秒对 1.3 米内造成 45% 火焰伤害。', unlock: 18, apply: (s) => { for (const d of effs(s, 'dash')) (d.trail ??= { every: 1.1, do: [] }).do.push({ kind: 'zone', visual: 'fire_step', anchor: 'origin', shape: { kind: 'circle', r: 1.3 }, duration: 3, interval: 0.5, maxActive: 24, damage: { coef: 0.45, element: 'fire', weight: 'light', stagger: 0 } }); } },
        { id: 'mo_charge_d', name: '回马', desc: '1.5 秒内可再次施放冲回原处，同样伤敌，不耗充能。', unlock: 23, apply: (s) => { const g = s.stages[0]!; s.recast = { window: 1.5, home: true, action: { ...g, timeline: g.timeline.map((t) => ({ at: t.at, do: t.do.map((e) => (e.kind === 'dash' ? { ...e, distance: 14, toAim: true } : e)) })) } }; } },
      ],
    },
    {
      id: 'mo_roar', cls: 'monk', name: '狮吼', flavor: '佛门狮子吼，一声破万障。', icon: 'mo_roar', color: GOLD, category: 'free', tags: ['defensive', 'aoe'], unlock: 3, cooldown: 14, targeting: 'self', range: 7, repeat: false,
      desc: (s) => { const e = st(s), f = e.damage.statuses?.find((x) => x.id === 'fear'); return `怒吼震慑 ${reach(e)} 米内敌人，造成 ${pct(e.damage.coef)} 金光伤害${f ? `，使其恐惧 ${f.duration} 秒` : ''}。自身 5 秒内受到的伤害降低 30%。`; },
      stages: [{ anim: 'cast_up', speed: 'none', duration: 0.6, cancelAt: 0.4, moveCancelAt: 0.42, poise: true, timeline: [{ at: 0.18, do: [{ kind: 'fx', id: 'lion_roar', scale: 8 }, { kind: 'strike', shape: { kind: 'circle', r: 8 }, damage: { coef: 0.6, element: 'holy', weight: 'medium', knock: 0.6, statuses: [{ id: 'fear', duration: 2 }] } }, { kind: 'status', to: 'self', id: 'mo_roar' }, { kind: 'shake', strength: 0.4, duration: 0.45 }] }] }],
      runes: [
        { id: 'mo_roar_a', name: '怒目', desc: '改为嘲讽：敌人 4 秒内只攻击你，你的荆棘提高 100%。', unlock: 8, apply: (s) => { for (const e of effs(s, 'strike')) { for (const q of e.damage.statuses ?? []) if (q.id === 'fear') { q.id = 'taunt'; q.duration = 4; } e.damage.knock = 0; } append(s, { kind: 'status', to: 'self', id: 'mo_glare' }); for (const f of effs(s, 'fx')) if (f.id === 'lion_roar') f.id = 'lion_glare'; note(s, '敌人被嘲讽 4 秒，你的荆棘提高 100%。'); } },
        { id: 'mo_roar_b', name: '梵音', desc: '每命中一名敌人获得 6 点血怒。', unlock: 13, apply: (s) => { for (const e of effs(s, 'strike')) (e.onHit ??= []).push({ kind: 'resource', amount: 6 }, { kind: 'fx', id: 'rage_wisp', anchor: 'origin' }); } },
        { id: 'mo_roar_c', name: '破胆', desc: '恐惧延长到 3.5 秒，期间敌人受到的伤害提高 12%。', unlock: 19, apply: (s) => { for (const e of effs(s, 'strike')) { for (const q of e.damage.statuses ?? []) if (q.id === 'fear') q.duration = 3.5; (e.damage.statuses ??= []).push({ id: 'mo_terror' }); } for (const f of effs(s, 'fx')) if (f.id === 'lion_roar') f.id = 'lion_dread'; } },
        { id: 'mo_roar_d', name: '醍醐', desc: '被控制时也能施放；清除自身控制与减速，并回复 15% 气血。', unlock: 27, apply: (s) => { s.unstoppable = true; append(s, { kind: 'call', fn: 'cleanse' }, { kind: 'heal', pct: 0.15 }, { kind: 'fx', id: 'heal' }); } },
      ],
    },
    {
      id: 'mo_iron', cls: 'monk', name: '铁布衫', flavor: '皮肉是借来的，借到今天还没还。', icon: 'mo_iron', color: GOLD, category: 'free', tags: ['defensive'], unlock: 10, cooldown: 16, targeting: 'self', range: 3, repeat: false,
      desc: (s) => { const e = effs(s, 'shield')[0]!; return `运起护体罡气，获得气血上限 ${pct(e.pct)} 的护盾，持续 ${e.duration} 秒；期间荆棘大幅提高。`; },
      stages: [{ anim: 'cast_slam', speed: 'none', duration: 0.4, cancelAt: 0.22, moveCancelAt: 0.24, poise: true, timeline: [{ at: 0.08, do: [{ kind: 'fx', id: 'iron_shirt' }, { kind: 'shield', pct: 0.35, duration: 6 }, { kind: 'status', to: 'self', id: 'mo_iron' }] }] }],
      runes: [
        { id: 'mo_iron_a', name: '金钟', desc: '期间格挡率提高 40%。', unlock: 14, apply: (s) => append(s, { kind: 'status', to: 'self', id: 'mo_bell' }) },
        { id: 'mo_iron_b', name: '炸罡', desc: '护盾结束或破碎时炸开，对 5 米内造成 450% 金光伤害，剩余护盾越多越强，至多翻倍。', unlock: 19, apply: (s) => append(s, { kind: 'call', fn: 'mo_burst', args: { coef: 4.5, r: 5, dur: 5.9 } }) },
        { id: 'mo_iron_c', name: '血衣', desc: '期间每受到相当于 1% 气血上限的伤害，额外获得 1.5 点血怒。', unlock: 25, apply: (s) => append(s, { kind: 'status', to: 'self', id: 'mo_bloodcoat' }) },
        { id: 'mo_iron_d', name: '移花', desc: '护盾存在时，敌方投射物会被弹回，造成 1.5 倍伤害。', unlock: 30, apply: (s) => append(s, { kind: 'status', to: 'self', id: 'mo_mirror' }) },
      ],
    },
    {
      id: 'mo_drag', cls: 'monk', name: '擒龙', flavor: '过来。', icon: 'mo_drag', color: 0x8fb0a0, category: 'free', tags: ['ranged', 'aoe'], unlock: 13, cooldown: 9, targeting: 'direction', range: 11, repeat: false,
      desc: (s) => { const e = st(s); return `探掌擒龙，对前方 ${reach(e)} 米内敌人造成 ${pct(e.damage.coef)} 伤害，并把它们拉到身前。${(s.charges ?? 1) > 1 ? `${s.charges} 次充能。` : ''}`; },
      stages: [{ anim: 'cast_point', duration: 0.52, cancelAt: 0.32, moveCancelAt: 0.34, poise: true, timeline: [{ at: 0.14, do: [{ kind: 'fx', id: 'dragon_claw', scale: 11 }, { kind: 'strike', shape: { kind: 'line', len: 11, width: 3 }, damage: { coef: 1.2, element: 'physical', weight: 'medium', knock: 0.01, stagger: 40 } }, { kind: 'knock', shape: { kind: 'line', len: 11, width: 3 }, dist: 9, dir: 'toward' }, { kind: 'shake', strength: 0.14 }] }] }],
      runes: [
        { id: 'mo_drag_a', name: '锁喉', desc: '只擒最近的一名敌人，造成 500% 伤害并眩晕 2 秒。', unlock: 16, apply: (s) => { for (const e of effs(s, 'strike')) { e.maxTargets = 1; e.damage.coef = 5; e.damage.weight = 'massive'; (e.damage.statuses ??= []).push({ id: 'stun', duration: 2 }); (e.onHit ??= []).push({ kind: 'call', fn: 'mo_pull_target' }, { kind: 'fx', id: 'claw_grip', anchor: 'origin' }); } for (const g of s.stages) for (const t of g.timeline) t.do = t.do.filter((e) => e.kind !== 'knock'); note(s, '只擒一人，眩晕 2 秒。'); } },
        { id: 'mo_drag_b', name: '龙卷', desc: '把瞄准处 6 米内的敌人卷到瞄准处，而非拉到身前。', unlock: 21, apply: (s) => { s.targeting = 'point'; for (const e of effs(s, 'strike')) { e.shape = { kind: 'circle', r: 6 }; e.anchor = 'aim'; } for (const e of effs(s, 'knock')) { e.shape = { kind: 'circle', r: 6 }; e.anchor = 'aim'; } for (const f of effs(s, 'fx')) if (f.id === 'dragon_claw') { f.id = 'dragon_twister'; f.anchor = 'aim'; f.scale = 6; } s.desc = (x) => `在瞄准处卷起龙卷，对 6 米内敌人造成 ${pct(st(x).damage.coef)} 伤害，并把它们聚到中心。`; } },
        { id: 'mo_drag_c', name: '龙吟', desc: '拉中敌人后，5 秒内下一次核心技能伤害提高 40%。', unlock: 26, apply: (s) => { for (const e of effs(s, 'strike')) (e.onFirstHit ??= []).push({ kind: 'status', to: 'self', id: 'mo_dragonsong' }); } },
        { id: 'mo_drag_d', name: '双龙', desc: '充能次数变为 2。', unlock: 31, apply: (s) => { s.charges = Math.max(2, (s.charges ?? 1) + 1); for (const f of effs(s, 'fx')) if (f.id === 'dragon_claw') f.params = { ...f.params, twin: 1 }; } },
      ],
    },
    {
      id: 'mo_avatar', cls: 'monk', name: '法相天地', flavor: '他站起来的时候，天矮了一截。', icon: 'mo_avatar', color: 0xffd98a, category: 'ultimate', tags: ['ultimate'], unlock: 16, cooldown: 60, targeting: 'self', range: 4, repeat: false,
      desc: (s) => { const t = effs(s, 'transform')[0]!, e = effs(s, 'strike')[0]; return `显化金身法相 ${t.duration} 秒：伤害提高 30%，范围扩大 25%，受到的伤害降低 20%，拳风附带金光震波。显化时震开周围敌人${e ? `，造成 ${pct(e.damage.coef)} 金光伤害` : ''}。`; },
      stages: [{ anim: 'breakthrough', speed: 'none', duration: 0.9, cancelAt: 0.66, poise: true, iframe: [0, 0.6], timeline: [{ at: 0.4, do: [{ kind: 'transform', form: 'avatar', duration: 12 }, { kind: 'strike', shape: { kind: 'circle', r: 6 }, damage: { coef: 5, element: 'holy', weight: 'massive', knock: 3, up: 1 } }, { kind: 'shake', strength: 0.8, duration: 0.6 }, { kind: 'slowmo', scale: 0.35, duration: 0.16 }] }] }],
      runes: [
        { id: 'mo_avatar_a', name: '八臂', desc: '法相期间攻击速度提高 35%，主攻范围扩大 40%。', unlock: 20, apply: (s) => { note(s, '攻速提高 35%，主攻范围扩大 40%。'); }, power: { triggers: [{ on: 'interval', every: 0.25, if: { selfStatus: 'form_avatar' }, do: [{ kind: 'status', to: 'self', id: 'mo_arms' }] }] } },
        { id: 'mo_avatar_b', name: '金身', desc: '法相期间受到的伤害再降低 40%，且不能被控制。', unlock: 25, apply: (s) => { note(s, '受到的伤害再降低 40%，免疫控制。'); }, power: { triggers: [{ on: 'interval', every: 0.25, if: { selfStatus: 'form_avatar' }, do: [{ kind: 'status', to: 'self', id: 'mo_goldbody' }, { kind: 'call', fn: 'cleanse' }] }] } },
        { id: 'mo_avatar_c', name: '怒相', desc: '法相期间核心技能不耗血怒，伤害再提高 15%。', unlock: 30, apply: (s) => { note(s, '核心技能不耗血怒，伤害再提高 15%。'); }, power: { triggers: [{ on: 'interval', every: 0.25, if: { selfStatus: 'form_avatar' }, do: [{ kind: 'status', to: 'self', id: 'mo_wrath' }] }] } },
        { id: 'mo_avatar_d', name: '寂灭', desc: '法相结束时坐化，对 9 米内造成 1800% 金光伤害。', unlock: 35, apply: (s) => { append(s, { kind: 'call', fn: 'mo_nirvana', args: { status: 'form_avatar', coef: 18, r: 9 } }); note(s, '结束时坐化，9 米内造成 1800% 金光伤害。'); } },
      ],
    },
  ],
  statuses: [
    { id: 'mo_roar', name: '狮吼', desc: '受到的伤害降低 30%', kind: 'buff', duration: 5, power: { mods: [{ stat: 'damageReduction', value: 0.3 }] }, icon: 'mo_roar', fx: 'buff_gold' },
    { id: 'mo_glare', name: '怒目', desc: '荆棘提高 100%', kind: 'buff', duration: 4, power: { mods: [{ stat: 'thorns', kind: 'inc', value: 1 }] }, icon: 'mo_roar', fx: 'buff_red' },
    { id: 'mo_terror', name: '丧胆', desc: '受到的伤害提高 12%', kind: 'debuff', duration: 3.5, vulnerable: 0.12, tint: 0x6a4a90 },
    { id: 'mo_iron', name: '铁布衫', desc: '荆棘 +60，并提高 100%', kind: 'buff', duration: 6, power: { mods: [{ stat: 'thorns', value: 60 }, { stat: 'thorns', kind: 'inc', value: 1 }] }, icon: 'mo_iron', fx: 'iron_shirt' },
    { id: 'mo_bell', name: '金钟', desc: '格挡率提高 40%', kind: 'buff', duration: 6, power: { mods: [{ stat: 'blockChance', value: 0.4 }] }, icon: 'mo_iron', fx: 'gold_bell' },
    { id: 'mo_bloodcoat', name: '血衣', desc: '受伤时额外获得血怒', kind: 'buff', duration: 6, power: { triggers: [{ on: 'hurt', do: [{ kind: 'call', fn: 'mo_rage', args: { per: 1.5, max: 40 } }] }] }, icon: 'mo_iron', fx: 'buff_red' },
    { id: 'mo_mirror', name: '移花', desc: '护盾存在时弹回投射物', kind: 'buff', duration: 6, power: { flags: { reflect: 1 } }, icon: 'mo_iron', fx: 'mirror_petals' },
    { id: 'mo_ward', name: '不退', desc: '金刚护体', kind: 'buff', duration: 3, icon: 'mo_charge', fx: 'iron_shirt' },
    { id: 'mo_bleed', name: '流血', desc: '持续受到物理伤害', kind: 'debuff', duration: 4, dot: { element: 'physical', coef: 0.5, interval: 0.5 }, tint: 0xa02018, fx: 'bleed' },
    { id: 'mo_dragonsong', name: '龙吟', desc: '下一次核心技能伤害提高 40%', kind: 'buff', duration: 5, power: { triggers: [{ on: 'cast', if: { tag: 'core' }, do: [{ kind: 'call', fn: 'empower_cast', args: { status: 'mo_dragonsong', value: 0.4 } }] }] }, icon: 'mo_drag', fx: 'buff_jade' },
    { id: 'form_avatar', name: '法相天地', desc: '伤害提高 30%，范围扩大 25%，受到的伤害降低 20%', kind: 'buff', duration: 12, power: { mods: [{ stat: 'damage', value: 0.3 }, { stat: 'areaSize', value: 0.25 }, { stat: 'damageReduction', value: 0.2 }], triggers: [{ on: 'hit', if: { tag: 'primary' }, icd: 0.35, do: [{ kind: 'fx', id: 'gold_spark', anchor: 'origin' }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 2.4 }, damage: { coef: 0.6, element: 'holy', weight: 'light' } }] }] }, icon: 'mo_avatar', fx: 'avatar_aura' },
    { id: 'mo_arms', name: '八臂', desc: '攻击速度提高 35%，主攻范围扩大 40%', kind: 'buff', duration: 0.5, power: { mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.35 }], skills: [{ skill: '*', apply: (s) => { if (s.tags.includes('primary')) for (const e of effs(s, 'strike')) { const q = e.shape; if (q.kind === 'line') { q.len *= 1.4; q.width *= 1.4; } else q.r *= 1.4; } } }] }, icon: 'mo_avatar', fx: 'eight_arms' },
    { id: 'mo_goldbody', name: '金身', desc: '受到的伤害降低 40%，免疫控制', kind: 'buff', duration: 0.5, power: { mods: [{ stat: 'damageReduction', value: 0.4 }, { stat: 'ccReduction', value: 1 }] }, icon: 'mo_avatar', fx: 'gold_bell' },
    { id: 'mo_wrath', name: '怒相', desc: '核心技能不耗血怒，伤害提高 15%', kind: 'buff', duration: 0.5, power: { mods: [{ stat: 'damage', value: 0.15 }], skills: [{ skill: '*', apply: (s) => { if (!s.tags.includes('core')) return; s.cost = 0; for (const g of s.stages) if (g.channel) g.channel.cost = 0; } }] }, icon: 'mo_avatar', fx: 'wrath_flames' },
  ],
});
