import { defineContent } from '../../types';
import type { SkillDef, StrikeEffect } from '../../types';
import { append, effs } from '../../patch';
import { GOLD as BACK } from '../../../sim/innate';

const pct = (v: number) => Math.round(v * 100) + '%';
/** 四键四色，同剑修：普攻素白、战技湛蓝、绝技鎏金、闪避紫 */
const WHITE = 0xd4efe4, BLUE = 0x3f8cff, GOLD = 0xffc46a, VIOLET = 0xa88bff;
const st = (s: SkillDef, i = 0): StrikeEffect => effs(s, 'strike')[i]!;
const third = (s: SkillDef): StrikeEffect => s.stages[2]!.timeline[0]!.do.find((e) => e.kind === 'strike') as StrikeEffect;

/**
 * 体修四招：沉、近、硬。出手比剑修晚 0.03–0.08 秒但每一下都有前冲与重顿帧（FEEL.monk），招招霸体。
 * 没有无敌、没有远程：围的人越多战意越高，开金身硬扛，把挨的整笔还回去。
 */
export default defineContent({
  skills: [
    {
      id: 'mo_fist', cls: 'monk', name: '崩拳', flavor: '拳到之处，寸寸皆山崩。', icon: 'mo_fist', color: WHITE, category: 'primary', tags: ['primary', 'melee'], unlock: 1, gain: 4, targeting: 'direction', range: 2.4,
      desc: (s) => `连出三拳，前两拳各 ${pct(st(s).damage.coef)} 伤害，第三拳震地，身周 ${(third(s).shape as { r: number }).r} 米 ${pct(third(s).damage.coef)} 伤害。`,
      stages: [
        { anim: 'attack1', duration: 0.48, cancelAt: 0.31, moveCancelAt: 0.34, comboWindow: 0.7, poise: true, lunge: { dist: 1.1, from: 0.02, to: 0.13 }, timeline: [{ at: 0.13, do: [{ kind: 'fx', id: 'fist_hit', forward: 1.3, params: { flip: 0 } }, { kind: 'strike', shape: { kind: 'arc', r: 3, angle: 140 }, damage: { coef: 1.5, element: 'physical', weight: 'medium', knock: 0.5 } }] }] },
        { anim: 'attack2', duration: 0.48, cancelAt: 0.31, moveCancelAt: 0.34, comboWindow: 0.7, poise: true, lunge: { dist: 1.1, from: 0.02, to: 0.13 }, timeline: [{ at: 0.13, do: [{ kind: 'fx', id: 'fist_hit', forward: 1.3, params: { flip: 1 } }, { kind: 'strike', shape: { kind: 'arc', r: 3, angle: 140 }, damage: { coef: 1.5, element: 'physical', weight: 'medium', knock: 0.5 } }] }] },
        { anim: 'attack3', duration: 0.76, cancelAt: 0.52, moveCancelAt: 0.56, poise: true, lunge: { dist: 1.5, from: 0.04, to: 0.22 }, timeline: [{ at: 0.24, do: [{ kind: 'fx', id: 'fist_slam', scale: 4 }, { kind: 'strike', shape: { kind: 'circle', r: 4 }, damage: { coef: 3.2, element: 'physical', weight: 'heavy', knock: 0.5, up: 0.5 } }, { kind: 'shake', strength: 0.22 }] }] },
      ],
    },
    {
      id: 'mo_iron', cls: 'monk', name: '金身', flavor: '皮肉是借来的，借到今天还没还。', icon: 'mo_iron', color: BLUE, category: 'core', tags: ['core', 'melee', 'aoe'], unlock: 1, cooldown: 8, gain: 12, targeting: 'self', range: 3, repeat: false,
      desc: () => `硬扛 2.5 秒：打不动你，伤害只吃四成。到时或再按一次，把挨的还给四周，至少 ${BACK.base * 100}%，挨得越狠越重。`,
      stages: [{ anim: 'cast_slam', speed: 'none', duration: 0.3, cancelAt: 0.16, moveCancelAt: 0.18, poise: true, timeline: [{ at: 0.02, do: [{ kind: 'fx', id: 'iron_shirt' }, { kind: 'status', to: 'self', id: 'mo_iron' }] }] }],
      recast: { window: 2.5, action: { anim: 'attack3', speed: 'none', duration: 0.3, cancelAt: 0.2, moveCancelAt: 0.22, poise: true, timeline: [{ at: 0.04, do: [{ kind: 'call', fn: 'mo_recall' }] }] } },
    },
    {
      id: 'mo_quell', cls: 'monk', name: '伏魔震', flavor: '落下来的不是人，是一座山。', icon: 'mo_quake', color: GOLD, category: 'ultimate', tags: ['ultimate', 'melee', 'aoe'], unlock: 4, targeting: 'point', range: 7, repeat: false,
      desc: (s) => { const e = effs(s, 'strike').find((x) => x.shape.kind === 'circle')!; return `跃起重砸，对 ${(e.shape as { r: number }).r} 米内造成 ${pct(e.damage.coef)} 伤害，把四周的敌人全震飞。`; },
      stages: [{ anim: 'leap', speed: 'none', duration: 0.95, cancelAt: 0.82, poise: true, timeline: [{ at: 0.08, do: [{ kind: 'status', to: 'self', id: 'mo_goldbody', duration: 0.9 }, { kind: 'leap', time: 0.52, height: 4.5, maxRange: 7, iframe: false, onLand: [{ kind: 'fx', id: 'quell_slam', scale: 8 }, { kind: 'strike', shape: { kind: 'circle', r: 8 }, damage: { coef: 27, element: 'holy', weight: 'massive', knock: 4, up: 1.4 } }, { kind: 'shake', strength: 0.95, duration: 0.6 }, { kind: 'slowmo', scale: 0.3, duration: 0.18 }] }] }] }],
    },
    {
      id: 'mo_charge', cls: 'monk', name: '金刚冲', flavor: '路，是撞出来的。', icon: 'mo_charge', color: VIOLET, category: 'mobility', tags: ['mobility', 'melee', 'dash'], unlock: 1, gain: 4, targeting: 'direction', range: 8, repeat: false,
      desc: (s) => { const d = effs(s, 'dash')[0]!; return `撞出去 ${d.distance} 米，谁也拦不住，推着一路的敌人走，造成 ${pct(d.damage!.coef)} 伤害。撞到越多，战意越高。`; },
      stages: [{ anim: 'thrust', speed: 'none', duration: 0.46, cancelAt: 0.34, moveCancelAt: 0.36, poise: true, timeline: [{ at: 0, do: [{ kind: 'fx', id: 'charge_start' }, { kind: 'dash', distance: 8, time: 0.28, width: 3.2, drag: true, damage: { coef: 2.6, element: 'physical', weight: 'heavy', knock: 0.6 }, trail: { every: 1.1, do: [{ kind: 'fx', id: 'charge_step', anchor: 'origin' }] } }, { kind: 'shake', strength: 0.16 }] }] }],
    },
  ],
  passives: [
    { id: 'monk_innate', cls: 'monk', name: '战意', desc: '身边的敌人越多越强，战意越高，伤害越重；开着金身挨打涨得最快。', icon: 'fist', unlock: 0, power: {} },
    { id: 'mo_six1', cls: 'monk', name: '余震', desc: '崩拳第三拳震完再震一圈。', icon: 'mo_fist', unlock: 8, power: { skills: [{ skill: 'mo_fist', apply: (s) => { const e = third(s); s.stages[2]!.timeline[0]!.do.push({ kind: 'fx', id: 'ring_wave', scale: 5.5, delay: 0.22 }, { kind: 'strike', delay: 0.22, shape: { kind: 'circle', r: 5.5 }, damage: { ...e.damage, coef: 1.5, knock: 0.3 } }); } }] } },
    { id: 'mo_six2', cls: 'monk', name: '炸罡', desc: '金身还击更重，也震得更远。', icon: 'mo_iron', unlock: 15, power: { flags: { goldUp: 0.35, goldWide: 2 } } },
    { id: 'mo_six3', cls: 'monk', name: '撞钟', desc: '金刚冲撞到精英或墙，震开四周的敌人。', icon: 'mo_charge', unlock: 22, power: { skills: [{ skill: 'mo_charge', apply: (s) => { for (const d of effs(s, 'dash')) d.onImpact = [{ kind: 'fx', id: 'bell_toll', anchor: 'origin', scale: 4 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 4 }, damage: { coef: 3.5, element: 'holy', weight: 'massive', knock: 1.6 } }, { kind: 'shake', strength: 0.5 }]; } }] } },
    { id: 'mo_six4', cls: 'monk', name: '移花', desc: '金身期间，飞来的箭矢都弹回去。', icon: 'mo_iron', unlock: 30, power: { skills: [{ skill: 'mo_iron', apply: (s) => append(s, { kind: 'status', to: 'self', id: 'mo_mirror' }) }] } },
    { id: 'mo_six5', cls: 'monk', name: '寂灭', desc: '伏魔震落地后，金光再轰开一圈。', icon: 'mo_quake', unlock: 40, power: { skills: [{ skill: 'mo_quell', apply: (s) => { for (const l of effs(s, 'leap')) l.onLand!.push({ kind: 'fx', id: 'nirvana', scale: 9, delay: 0.45 }, { kind: 'strike', delay: 0.45, shape: { kind: 'circle', r: 9 }, damage: { coef: 9, element: 'holy', weight: 'massive', knock: 2 } }); } }] } },
    { id: 'mo_six6', cls: 'monk', name: '不灭', desc: '停手更久才会掉战意。', icon: 'heart', unlock: 50, power: { flags: { mightHold: 1.5 } } },
  ],
  statuses: [
    { id: 'mo_zeal', name: '战意', desc: '', kind: 'buff', duration: 9999, maxStacks: 3, hidden: true, fx: 'mo_zeal' },
    { id: 'mo_iron', name: '金身', desc: '打不动、定不住，只吃四成伤；挨的全记着，到时一并还', kind: 'buff', duration: 2.5, power: { mods: [{ stat: 'ccReduction', value: 1 }, { stat: 'thorns', kind: 'inc', value: 1 }], flags: { harden: 0.6 } }, onEnd: [{ kind: 'call', fn: 'mo_release' }], icon: 'mo_iron', fx: 'iron_shirt' },
    { id: 'mo_mirror', name: '移花', desc: '弹回投射物', kind: 'buff', duration: 2.5, power: { flags: { reflect: 1 } }, hidden: true, icon: 'mo_iron', fx: 'mirror_petals' },
    { id: 'form_avatar', name: '法相天地', desc: '拳更重、更宽，也更扛打', kind: 'buff', duration: 8, power: { mods: [{ stat: 'damage', value: 0.45 }, { stat: 'areaSize', value: 0.25 }, { stat: 'damageReduction', value: 0.2 }], triggers: [{ on: 'hit', if: { tag: 'primary' }, icd: 0.35, do: [{ kind: 'fx', id: 'gold_spark', anchor: 'origin' }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 2.4 }, damage: { coef: 0.6, element: 'holy', weight: 'light' } }] }] }, icon: 'mo_avatar', fx: 'avatar_aura' },
    { id: 'mo_goldbody', name: '金身', desc: '受到的伤害降低 40%，免疫控制', kind: 'buff', duration: 0.5, power: { mods: [{ stat: 'damageReduction', value: 0.4 }, { stat: 'ccReduction', value: 1 }] }, icon: 'mo_avatar', fx: 'gold_bell' },
  ],
});
