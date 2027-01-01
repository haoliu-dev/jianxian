import { defineContent, type BossDef, type MonsterDef, type MonsterSkillDef } from '../../types';
import { arc, blast, brace, call, circle, dmg, fx, hitSelf, line, move, rain, shake, swing } from '../../monsterkit';
/**
 * 幕二三位小头目与首领九婴蛊母。每位一个「讲给朋友听」的瞬间：
 * 竹王被你一节节砍矮 / 柳夫人的罚酒喝了反而壮胆 / 灯婆见不得亮，一头扎进自己扔的灯里。
 */
const mb = (d: Omit<MonsterDef, 'act' | 'poise' | 'ai'> & { ai?: Partial<MonsterDef['ai']> }): MonsterDef => ({ act: 0, poise: 999, gap: [0.45, 0.9], rest: { heat: 6, time: 2.4 }, immune: ['fear'], ...d, ai: { brain: 'boss', aggro: 13, leash: 60, ...d.ai } });
const P1 = [0], P2 = [1];
const HOP = (r: number) => [blast(circle(r), 0.55, dmg(1.15, 'physical', { knock: 1.2 }), { anchor: 'aim', shake: 0.2 }), { kind: 'leap' as const, time: 0.55, height: 2.2, iframe: false }];
const HEAD = { act: 0 as const, role: 'minion' as const, surface: 'flesh' as const, xp: 0, speed: 0, radius: 0.95, height: 3.2, mass: 999, poise: 999, corpse: false, dropMult: 0, immune: ['cc'], deathStyle: 'burst' as const, ai: { brain: 'hold', aggro: 60, leash: 999, wander: false } };
const BITE = (id: string): MonsterSkillDef => ({ id, name: '咬', range: [0, 2.6], cooldown: 3.6, initialCooldown: 1.2, token: 'none', telegraph: { shape: circle(2), forward: 1.9 }, action: move('attack1', 0.75, 0.8, [{ kind: 'strike', shape: circle(2), forward: 1.9, damage: dmg(1.35, 'physical', { knock: 1.4 }) }, fx('claw_arc', 2.6, { angle: 100, color: 0xffe0c0 })]) });
const head = (el: string, name: string, tint: number, glow: number, lore: string, sk: MonsterSkillDef): MonsterDef => ({ ...HEAD, id: 'nine_head_' + el, name, model: 'nine_head_' + el, life: 15, damage: 2.4, tint, glow, lore, skills: [sk, BITE('nine_bite_' + el)] });
/** 每一阶段都得让她咬过一轮才打得过去 */
const SIGN = { id: 'nine_devour_all', after: 1.8 };
const NINE: BossDef = {
  id: 'boss_nine_infant', name: '九婴蛊母·阿蘅', title: '有的吐水，有的吐火', act: 2, role: 'boss', surface: 'flesh', life: 610, damage: 3, xp: 90, armor: 0.2, speed: 0, radius: 1.9, height: 4.3, mass: 999, poise: 999, tint: 0x7a5a78, glow: 0xb070d0, immune: ['cc'], resist: { poison: 0.4, fire: -0.15 },
  ai: { brain: 'hold', aggro: 14, leash: 999, wander: false }, gap: [1.2, 2], rest: { heat: 9, time: 3 }, arenaR: 14, arena: 'nine_nest', enrage: 260, music: 'boss2', intro: { time: 4.4 }, lore: '她捡来九个没人要的孩子，喂不活，便把他们缝在了一处。', drops: { guaranteed: 2 },
  phases: [{ at: 1, name: '三首', sign: SIGN }, { at: 0.75, name: '五首', sign: SIGN, transition: { time: 1.8, anim: 'cast_up' } }, { at: 0.5, name: '七首', sign: SIGN, transition: { time: 1.8, anim: 'cast_up' } }, { at: 0.25, name: '九首', sign: SIGN, transition: { time: 2.2, anim: 'cast_up' }, power: { mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.1 }] } }],
  skills: [
    { id: 'nine_devour_all', name: '九首齐噬', range: [0, 20], cooldown: 17, initialCooldown: 9, weight: 6, heat: 3, action: move('cast_up', 0.35, 4.4, [call('nine_devour', { time: 1.7 })]) },
    { id: 'nine_rattle', name: '摇铃', range: [0, 20], cooldown: 12, initialCooldown: 5, heat: 2, action: move('special', 0.6, 1.6, [rain(1.7, 7, 6, 0.22, 1.05, dmg(1.25, 'poison'), { seek: 0.4 })]) },
    // 站远了蛇头够不着、又容易先被打光：母身自己往你脚下掷，一下跟一下，最后一下血红双圈。贴身的人碰不上这招
    { id: 'nine_lull', name: '掷蛊', range: [8.5, 20], cooldown: 8, initialCooldown: 3, weight: 2.5, heat: 2, action: move('cast_point', 0.6, 2.8, [0, 1, 2].map((i) => blast(circle(2.4), 1.15, dmg(i === 2 ? 4.8 : 2.8, 'poison'), { anchor: 'target', delay: i * 0.8, lead: 0.25, lethal: i === 2, shake: i === 2 ? 0.4 : 0.15 }))) },
    // 蓄势：把封死的断颈缝回两颗。打散，线断、母身敞开；放着不管，头长回来，人也中毒回不了血
    brace('nine_stitch', { name: '缝颈', if: { selfStatus: 'nine_scar' }, r: 15.5, time: 3, coef: 3.6, el: 'poison', cooldown: 28, initialCooldown: 6, weight: 12, heat: 3, tail: 1, windup: [call('nine_sew', { n: 2, time: 3 })], then: [call('nine_regrow', { again: 14 }), call('reap_feed', { pct: 0.1, text: '她把断颈缝了回去，头又长出来了' })] }),
    { id: 'nine_cradle', name: '摇篮', range: [0, 6.6], cooldown: 12, initialCooldown: 8, heat: 2, telegraph: { shape: circle(7.2) }, action: move('cast_slam', 1.2, 1, [hitSelf(circle(7.2), dmg(1.4, 'physical', { knock: 4 })), fx('ground_slam', 7.2), shake(0.5)]) },
  ],
};
export default defineContent({
  monsters: [
    mb({ // 血竹海：砍一节矮一截，矮一截快一截，砍下的那节还能砸死他的儿孙
      id: 'mb_bamboo', base: 'bamboo_fiend', area: 'xuezhu_sea', name: '竹王·千节', title: '九百孙子的爷爷', role: 'brute', surface: 'wood', life: 3.8, damage: 2.3, xp: 1, speed: 2.4, radius: 0.75, height: 3.1, mass: 9, tint: 0x4a7a34, glow: 0xb0e070, resist: { fire: -0.3 },
      signs: [{ id: 'king_topple', after: 0.5 }, { id: 'king_hop_leap', after: 1.6 }], power: { triggers: [{ on: 'interval', every: 0.1, do: [call('bamboo_king')] }] },
      skills: [
        { id: 'king_sweep', name: '扫山', range: [0, 3.8], cooldown: 3.4, phases: P1, weight: 1.3, chain: [{ to: 'king_sweep_back', chance: 0.6 }], telegraph: { shape: arc(5, 150) }, action: move('attack1', 0.85, 0.25, [...swing(5, 150, dmg(1.25, 'physical', { knock: 2 }), 0xc0f090), shake(0.2)]) },
        { id: 'king_sweep_back', range: [0, 99], cooldown: 0, chainOnly: true, telegraph: { shape: arc(5, 150) }, action: move('attack2', 0.6, 0.7, [...swing(5, 150, dmg(1.25, 'physical', { knock: 2 }), 0xc0f090, 1), shake(0.2)]) },
        { id: 'king_roots', name: '走根', range: [2.5, 14], cooldown: 7, initialCooldown: 1.5, action: move('special', 0.6, 1.8, [call('root_fan', { angle: 26 })]) },
        { id: 'king_topple', name: '倒山', phases: P1, range: [3, 11], cooldown: 12, initialCooldown: 5, heat: 3, lockBefore: 0.4, windup: [fx('heavy_tell', 1, { time: 1.3 }, { attach: true })], telegraph: { shape: line(11, 2.6), lethal: true }, action: move('cast_slam', 1.3, 0.3, [{ kind: 'strike', shape: line(11, 2.6), damage: dmg(3.6, 'physical', { knock: 1 }) }, fx('bamboo_topple', 1.6, { len: 11, time: 0.05 }), shake(0.7), { kind: 'status', to: 'self', id: 'dizzy', duration: 2 }]) },
        { id: 'king_shoots', name: '唤孙', range: [0, 14], cooldown: 15, initialCooldown: 4, action: move('special', 0.7, 0.8, [call('summon_cap', { unit: 'bamboo_fiend', n: 4, max: 5, r: 4.5 }), fx('shout', 6, { color: 0x90c050 })]) },
        { id: 'king_hop_leap', name: '蹦', phases: P2, range: [0, 9], cooldown: 2.6, initialCooldown: 0, weight: 3, lead: 0.2, chain: [{ to: 'king_hop_leap2' }], action: move('leap', 0.3, 0.65, HOP(1.8)) },
        { id: 'king_hop_leap2', range: [0, 99], cooldown: 0, chainOnly: true, lead: 0.2, chain: [{ to: 'king_hop_leap3', chance: 0.7 }], action: move('leap', 0.25, 0.65, HOP(1.8)) },
        { id: 'king_hop_leap3', range: [0, 99], cooldown: 0, chainOnly: true, heat: 2, lead: 0.2, action: move('leap', 0.35, 1.1, HOP(2.6)) },
      ],
    }),
    mb({ // 沉水幽都：箭能打回去，酒要抢着喝
      id: 'mb_liu', base: 'snake_archer', area: 'chenshui_city', name: '城守夫人·柳氏', title: '席还没散', role: 'ranged', surface: 'flesh', life: 2.7, damage: 2.3, xp: 1, speed: 3.6, radius: 0.5, height: 2, mass: 4, tint: 0x3a7a78, glow: 0x70e0c8, resist: { poison: 0.5 }, ai: { brain: 'ranged', prefer: 7, flee: 3, strafe: 0.4 }, signs: [{ id: 'liu_cups', after: 2.4 }, { id: 'liu_rain', after: 1.6 }],
      skills: [
        { id: 'liu_cups', name: '罚酒三杯', range: [0, 16], cooldown: 17, initialCooldown: 2.5, weight: 6, heat: 2, action: move('cast_up', 0.6, 0.6, [call('liu_cups', { r: 3.8, time: 5 })]) },
        { id: 'liu_draw', name: '满弓', range: [3, 15], cooldown: 4, weight: 1.6, lockBefore: 0.3, telegraph: { shape: line(15, 0.8) }, windup: [fx('bow_draw', 1, { time: 0.95 }, { attach: true })], chain: [{ to: 'liu_fan', chance: 0.5 }], action: move('attack1', 0.95, 0.35, [call('snake_shoot', { speed: 12, len: 17, coef: 1.4 })]) },
        { id: 'liu_fan', range: [0, 99], cooldown: 0, chainOnly: true, heat: 2, windup: [fx('bow_draw', 1, { time: 0.9 }, { attach: true })], telegraph: { shape: arc(11, 44) }, action: move('attack1', 0.9, 0.7, [call('snake_shoot', { speed: 10, len: 16, n: 3, spread: 36, coef: 1.2 })]) },
        { id: 'liu_rain', name: '添水', range: [0, 16], cooldown: 11, initialCooldown: 7, heat: 2, action: move('cast_up', 0.6, 1.8, [rain(1.5, 9, 4.6, 0.17, 1, dmg(1.2, 'poison'), { seek: 0.35, also: [fx('arrow_drop', 1, undefined, { anchor: 'origin' })] })]) },
        { id: 'liu_coil', name: '缠席', range: [0, 3], cooldown: 5, telegraph: { shape: arc(3.6, 230) }, action: move('attack2', 0.65, 0.5, [...swing(3.6, 230, dmg(1.2, 'physical', { knock: 2 }), 0x70e0c8), { kind: 'dash', distance: 5.5, time: 0.35, back: true, delay: 0.12 }]) },
      ],
    }),
    mb({ // 蛊母巢：她扔灯，她也扑灯。你若烧死几只蛾子，那火她也忍不住
      id: 'mb_moth', base: 'moth_spirit', area: 'gumu_nest', name: '灯婆', title: '就看一眼', role: 'ranged', surface: 'chitin', life: 3.2, damage: 2.2, xp: 1, speed: 3.8, radius: 0.55, height: 1.7, mass: 3, fly: 0.7, tint: 0x9a70a8, glow: 0xffb060, resist: { fire: -0.25 }, ai: { brain: 'ranged', prefer: 6, flee: 2.5, strafe: 0.5 },
      signs: [{ id: 'granny_lamp', after: 2.6 }, { id: 'granny_spiral', after: 2.4 }], power: { triggers: [{ on: 'interval', every: 0.25, do: [call('lamp_crave')] }] },
      skills: [
        { id: 'granny_lamp', name: '掷灯', range: [0, 14], cooldown: 7, initialCooldown: 1.2, weight: 4, heat: 2, action: move('attack1', 0.5, 0.9, [call('lamp_throw')]) },
        { id: 'granny_brood', name: '唤蛾', range: [0, 16], cooldown: 12, initialCooldown: 3, action: move('special', 0.7, 0.6, [call('summon_cap', { unit: 'moth_spirit', n: 5, max: 7, r: 3 }), fx('shout', 5, { color: 0xb080d0 })]) },
        { id: 'granny_dust', name: '抖粉', range: [0, 5], cooldown: 5, initialCooldown: 2, telegraph: { shape: arc(6, 80) }, action: move('attack2', 0.8, 0.7, [{ kind: 'strike', shape: arc(6, 80), damage: dmg(1.25, 'poison', { knock: 0.6, st: [{ id: 'slow', duration: 1.2 }] }) }, fx('moth_gust', 6, { angle: 80 })]) },
        { id: 'granny_spiral', name: '绕灯', phases: P2, range: [0, 16], cooldown: 12, initialCooldown: 0, weight: 3, heat: 3, action: move('channel', 0.6, 3, [0, 1, 2, 3, 4, 5].flatMap((i) => [0, 180].map((q) => blast(line(11, 1.7), 0.95, dmg(1.4, 'fire'), { delay: i * 0.34, turn: i * 30 + q })))) },
      ],
    }),
    head('water', '水首', 0x3a78a8, 0x70c8ff, '头一个捡来的。河里捡的。', { id: 'nw_spit', name: '吐水', range: [2, 16], cooldown: 4.2, initialCooldown: 1, token: 'none', action: move('attack2', 0.7, 0.9, [0, 1].map((i) => ({ kind: 'projectile' as const, visual: 'nine_water', delay: i * 0.45, speed: 8.5, radius: 0.4, range: 17, count: 3 + i, spread: 44 + i * 10, hitsOnce: true, damage: dmg(0.75, 'cold', { knock: 1.6 }) }))) }),
    head('fire', '火首', 0xb0482a, 0xff9040, '灶膛里捡的。哭起来冒烟。', { id: 'nf_breath', name: '吐火', range: [1.5, 16], cooldown: 5, initialCooldown: 1.6, token: 'none', lockBefore: 0.35, telegraph: { shape: line(12, 2) }, action: move('attack2', 1.1, 1, [{ kind: 'strike', shape: line(12, 2), damage: dmg(1.6, 'fire', { knock: 0.4 }) }, fx('nine_breath', 1, { len: 12, width: 2 }), call('nine_sear', { len: 12, width: 2.6 }), { kind: 'zone', visual: 'nine_burn', shape: line(12, 1.6), duration: 1.2, interval: 0.4, arm: 0.15, tag: 'flame', damage: dmg(0.25, 'fire', { stagger: 0, knock: 0 }) }]) }),
    head('poison', '毒首', 0x5a8a34, 0xb0f060, '药渣堆里捡的。', { id: 'np_lob', name: '吐毒', range: [1.5, 16], cooldown: 8, share: 6, initialCooldown: 2.2, token: 'none', action: move('attack2', 0.6, 1.2, [blast(circle(1.7), 1, dmg(1.1, 'poison'), { anchor: 'target', lead: 0.25, also: [{ kind: 'zone', visual: 'toad_pool', anchor: 'origin', shape: circle(1.6), duration: 1.6, interval: 0.5, arm: 0.2, damage: dmg(0.22, 'poison', { stagger: 0, knock: 0 }) }] })]) }),
    { ...HEAD, id: 'nine_stump', name: '断颈', life: 6.5, damage: 1, tint: 0x8a3038, glow: 0xff4050, resist: { fire: -0.6 }, lore: '肉芽在动。', skills: [] },
  ],
  // 烬渊守关：招式与九首机制照旧，圈场随地形收窄
  bosses: [NINE, { ...NINE, id: 'rg_infant', base: 'boss_nine_infant', quiet: true, name: '烬中影·阿蘅', title: '还在数孩子', model: 'boss_nine_infant', life: 110, damage: 1.3, xp: 40, intro: { time: 1.6 }, drops: { guaranteed: 1 } }],
  voices: [{ id: 'mb_moth', name: '灯婆', intro: ['后生，借个火。', '我家的灯……怎么都灭了。'], taunts: ['冷不冷？来，凑近些。', '亮的都是好东西。'], end: ['这盏……真亮。'] }],
});
