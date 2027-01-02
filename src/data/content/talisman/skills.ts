import { defineContent } from '../../types';
import type { Effect, MonsterDef } from '../../types';
import { append, effs } from '../../patch';

const pct = (v: number) => Math.round(v * 100) + '%';
/** 四键四色，同剑修：普攻素白、战技湛蓝、绝技鎏金、闪避紫 */
const WHITE = 0xd4efe4, BLUE = 0x3f8cff, GOLD = 0xffc46a, VIOLET = 0xa88bff;
const radius = (e: { shape: { kind: string } }) => { const s = e.shape as { r?: number; len?: number }; return s.r ?? s.len ?? 0; };

/** 风遁留在原地的符：头一个踩上来的引动，连旁边的一起定住 */
const snare = (): Effect => ({ kind: 'zone', visual: 'paper_snare', tag: 'ta_snare', anchor: 'origin', shape: { kind: 'circle', r: 1.6 }, duration: 5, interval: 0.1, maxActive: 3, onTick: [{ kind: 'call', fn: 'ta_snare', args: { r: 1.6, wide: 2.6, dur: 1, coef: 2 } }] });

/** 纸人：套装与旧仙器还会召，平时见不到 */
const doll = (o: Partial<MonsterDef> & { id: string }): MonsterDef => ({
  name: '纸人', act: 0, role: 'minion', model: 'paper_doll', surface: 'paper', life: 1, damage: 1, xp: 0, speed: 5.8, radius: 0.36, height: 1.6, mass: 0.6, poise: 20, corpse: false, ai: { brain: 'minion', aggro: 14 },
  skills: [{ id: 'ta_doll_cut', range: [0, 1.4], cooldown: 1.1, token: 'none', action: { anim: 'attack1', duration: 0.7, timeline: [{ at: 0.3, do: [{ kind: 'strike', shape: { kind: 'arc', r: 1.8, angle: 100 }, maxTargets: 1, damage: { coef: 1, element: 'physical', weight: 'light', statuses: [{ id: 'ta_weak' }] } }] }] } }], ...o,
});

/**
 * 符修四招：轻、远、快。普攻可边走边放（moveSpeed），出手 0.08–0.12 秒，取消窗口早；
 * 不顿自己的帧、震屏与击退都减半（FEEL.talisman），身板薄：先冻住、定住，再用火碎开。
 */
export default defineContent({
  skills: [
    {
      id: 'ta_fire', cls: 'talisman', name: '离火符', flavor: '一笔成符，一念成火。', icon: 'ta_fire', color: WHITE, category: 'primary', tags: ['primary', 'ranged', 'projectile'], unlock: 1, gain: 4, targeting: 'direction', range: 13,
      desc: (s) => { const p = effs(s, 'projectile')[0]!; return `掷出${(p.count ?? 1) > 1 ? ` ${p.count} 道` : '一道'}火符，造成 ${pct(p.damage!.coef)} 伤害并灼烧，可边走边放。打中冻住、定住的敌人便是碎符。`; },
      stages: ['cast_point', 'thrust'].map((anim) => ({ anim: anim as 'thrust', duration: 0.42, cancelAt: 0.29, moveCancelAt: 0.29, moveSpeed: 0.6, timeline: [{ at: 0.09, do: [{ kind: 'projectile', visual: 'fire_talisman', speed: 20, radius: 0.4, range: 13, bounce: 1, damage: { coef: 1.25, element: 'fire', weight: 'light', knock: 0.3, statuses: [{ id: 'burn' }] } }] }] })),
    },
    {
      id: 'ta_frost', cls: 'talisman', name: '玄冰', flavor: '呵气成霜，落指成狱。', icon: 'ta_frost', color: BLUE, category: 'core', tags: ['core', 'aoe'], unlock: 1, cooldown: 6, gain: 12, targeting: 'self', range: 5, repeat: false,
      desc: (s) => { const e = effs(s, 'strike')[0]!, f = e.damage.statuses?.find((q) => q.id === 'freeze'); return `身周 ${radius(e)} 米炸开寒冰，造成 ${pct(e.damage.coef)} 伤害，冻住 ${f?.duration ?? 0} 秒。头目冻不住，攒满寒意会僵住。`; },
      stages: [{ anim: 'cast_slam', duration: 0.42, cancelAt: 0.24, moveCancelAt: 0.24, timeline: [{ at: 0.07, do: [{ kind: 'fx', id: 'frost_ring', scale: 5 }, { kind: 'strike', shape: { kind: 'circle', r: 5 }, damage: { coef: 6, element: 'cold', weight: 'medium', knock: 0, statuses: [{ id: 'chill', duration: 4 }, { id: 'freeze', duration: 2.5 }] } }, { kind: 'shake', strength: 0.14 }] }] }],
    },
    {
      id: 'ta_rain', cls: 'talisman', name: '焚天火雨', flavor: '天若有泪，今夜是烫的。', icon: 'ta_rain', color: GOLD, category: 'ultimate', tags: ['ultimate', 'ranged', 'aoe', 'zone', 'projectile'], unlock: 4, targeting: 'point', range: 13, repeat: false,
      desc: (s) => { const c = effs(s, 'scatter')[0]!, p = effs(s, 'projectile')[0]!; return `召 ${c.count} 团天火砸向所指之处，每团造成 ${pct(p.damage!.coef)} 伤害并灼烧。`; },
      stages: [{ anim: 'cast_up', duration: 0.56, cancelAt: 0.36, moveCancelAt: 0.36, timeline: [{ at: 0.16, do: [{ kind: 'fx', id: 'fire_circle', anchor: 'aim', scale: 7 }, { kind: 'scatter', anchor: 'aim', count: 42, radius: 7, interval: 0.05, seekEnemies: 0.75, do: [{ kind: 'projectile', visual: 'fire_rain', anchor: 'origin', speed: 0, radius: 1.8, range: 0, sky: { height: 13, time: 0.4 }, damage: { coef: 1.2, element: 'fire', weight: 'medium', knock: 0.4, statuses: [{ id: 'burn' }] } }] }] }] }],
    },
    {
      id: 'ta_blink', cls: 'talisman', name: '风遁', flavor: '你看见的，是一瞬之前的我。', icon: 'ta_blink', color: VIOLET, category: 'mobility', tags: ['mobility'], unlock: 1, targeting: 'point', range: 8, repeat: false,
      desc: (s) => `瞬移至多 ${effs(s, 'blink')[0]!.range} 米，可越过障碍；原地留符，踩上的连同旁边的定住 1 秒。头目定不住，沾了符也能用火碎。`,
      stages: [{ anim: 'cast_up', speed: 'none', duration: 0.26, cancelAt: 0.12, moveCancelAt: 0.12, timeline: [{ at: 0, do: [{ kind: 'blink', range: 8, onLeave: [snare()] }] }] }],
    },
  ],
  passives: [
    { id: 'talisman_innate', cls: 'talisman', name: '符阵', desc: '连着打中便涨符阵，级越高伤害越重；换着键打涨得快，碎符直接涨一级。', icon: 'ta_frost', unlock: 0, power: {} },
    { id: 'ta_six1', cls: 'talisman', name: '三昧', desc: '离火符一次掷出三道。', icon: 'ta_fire', unlock: 8, power: { skills: [{ skill: 'ta_fire', apply: (s) => { for (const p of effs(s, 'projectile')) { p.count = 3; p.spread = 22; p.visual = 'fire_talisman_s'; p.damage!.coef *= 0.62; } } }] } },
    { id: 'ta_six2', cls: 'talisman', name: '碎玉', desc: '碎符更狠，溅得更远。', icon: 'freeze', unlock: 15, power: { flags: { hexUp: 0.35, hexWide: 1.5 } } },
    { id: 'ta_six3', cls: 'talisman', name: '双生', desc: '风遁的落点也留一张定身的符；化境里两头都是雷池。', icon: 'ta_blink', unlock: 22, power: { skills: [{ skill: 'ta_blink', apply: (s) => { for (const b of effs(s, 'blink')) (b.onArrive ??= []).push(snare()); } }] } },
    { id: 'ta_six4', cls: 'talisman', name: '霜环', desc: '玄冰推到 7.5 米远。', icon: 'ta_frost', unlock: 30, power: { skills: [{ skill: 'ta_frost', apply: (s) => { for (const e of effs(s, 'strike')) if (e.shape.kind === 'circle') e.shape.r = 7.5; for (const e of effs(s, 'fx')) if (e.id === 'frost_ring') e.scale = 7.5; } }] } },
    { id: 'ta_six5', cls: 'talisman', name: '烬土', desc: '火雨下完，落区整片起爆；化境里炸得更宽。', icon: 'ta_rain', unlock: 40, power: { skills: [{ skill: 'ta_rain', apply: (s) => { const c = effs(s, 'scatter')[0], delay = c ? c.count * c.interval + 0.5 : 3; append(s, { kind: 'fx', id: 'inferno', anchor: 'aim', scale: 7, delay }, { kind: 'strike', anchor: 'aim', delay, shape: { kind: 'circle', r: 7 }, damage: { coef: 12, element: 'fire', weight: 'massive', knock: 1.6, up: 0.8 } }, { kind: 'shake', strength: 0.4, delay }); } }] } },
    { id: 'ta_six6', cls: 'talisman', name: '不散', desc: '停手更久才会掉符阵，化境多留 2 秒。', icon: 'lotus', unlock: 50, power: { flags: { mightHold: 1.5, formLong: 2 } } },
  ],
  monsters: [doll({ id: 'ta_doll' })],
  statuses: [
    { id: 'ta_rings', name: '符阵', desc: '', kind: 'buff', duration: 9999, maxStacks: 3, hidden: true, fx: 'hex_ring' },
    { id: 'taunt', name: '嘲讽', desc: '只会攻击嘲讽者', kind: 'cc', duration: 3, cc: 'taunt', fx: 'taunt' },
    { id: 'ta_weak', name: '虚弱', desc: '造成的伤害降低 15%', kind: 'debuff', duration: 4, power: { mods: [{ stat: 'damage', value: -0.15 }] } },
    { id: 'ta_bind', name: '定身', desc: '动弹不得；吃到火就碎符', kind: 'cc', duration: 3, cc: 'stun', fx: 'bind_talisman' },
    { id: 'ta_snag', name: '沾符', desc: '踩了风遁的符，吃到火就碎符', kind: 'debuff', duration: 3, fx: 'bind_talisman' },
    { id: 'ta_numb', name: '寒僵', desc: '寒意攒满，动弹不得；吃到火就碎符', kind: 'debuff', duration: 1.5, fx: 'freeze' },
  ],
});
