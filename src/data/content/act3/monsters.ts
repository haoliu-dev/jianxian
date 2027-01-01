import { defineContent, type Effect, type MonsterDef, type MonsterSkillDef } from '../../types';
import { arc, brace, call, circle, dmg, donut, fx, hitSelf, line, move, blast, rain, shake, spokes, swing } from '../../monsterkit';
/**
 * 幕三六种妖怪（GDD §12）。每一只只问玩家一件事，六个答案各不相同：
 * 雪猿——引：它跳哪儿由你站哪儿定，门闩插进雪里拔不出；引到冰上，它自己把自己砸下去。
 * 白鹤剑客——侧：一剑穿身而过，退没有用，往两边让，然后回头，它在你背后。
 * 天兵空甲——等：盾在就打不动；口令一响全排齐刺，刺完盾都垂着，那才是你的时候。
 * 铜镜妖——想：它照着你上一招还手，所以它在场时，每一招都要想清楚；抬手时打碎它，那一招落在它自己人头上。
 * 坠仙——抢：它要落哪儿，墨先到哪儿；抢先站过去，它就摔下来。
 * 天将巨灵——进：柱子砸在外圈，往后退正好挨上，要往它脚边钻；它一抬脚，再出来。
 */
const NO_WAIT = 9;
const S = {
  ape_leap: { id: 'ape_leap', range: [2.6, 10], share: 1.6, token: 'none', cooldown: 6, initialCooldown: 0, weight: 3, windup: [call('ape_jump', { at: 0.4, time: 0.72, r: 2.6 })], action: move('special', 1.12, 0.5, [call('ape_land', { r: 2.6, stuck: 2.1 })]) },
  ape_sweep: { id: 'ape_sweep', range: [0, 2.3], cooldown: 3.4, telegraph: { shape: arc(3.4, 160), heavy: true }, action: move('attack2', 0.8, 0.7, [...swing(3.4, 160, dmg(1.25, 'physical', { knock: 2.4 }), 0xd8ecff), shake(0.2)]) },
  crane_draw: { id: 'crane_draw', range: [2.4, 7.5], share: 0.7, cooldown: 4.2, initialCooldown: 0.6, weight: 3, lockBefore: 0.32, telegraph: { shape: line(8.5, 1), heavy: true }, action: move('thrust', 0.85, 0.85, [{ kind: 'dash', distance: 8, time: 0.16, width: 1, damage: dmg(1.2, 'physical', { knock: 0.8 }) }, fx('spear_line', 1, { len: 8.5, color: 0xd8f0ff })]) },
  crane_cut: { id: 'crane_cut', range: [0, 1.6], cooldown: 2.8, action: move('attack2', 0.55, 0.5, swing(2.4, 120, dmg(0.9, 'physical', { knock: 0.6 }), 0xd8f0ff)) },
  remnant_thrust: { id: 'remnant_thrust', range: [0, 6], cooldown: 0, chainOnly: true, token: 'none', lockBefore: NO_WAIT, telegraph: { shape: line(5.6, 0.95), heavy: true }, action: move('attack1', 0.95, 1.7, [{ kind: 'strike', shape: line(5.6, 0.95), damage: dmg(1.15, 'physical', { knock: 1.8 }) }, fx('spear_line', 1, { len: 5.6, color: 0xffd880 }), { kind: 'status', to: 'self', id: 'shield_down', duration: 2 }], { lunge: { dist: 0.9, from: 0.8, to: 0.95 } }) },
  remnant_bash: { id: 'remnant_bash', range: [0, 1.3], cooldown: 4, action: move('attack2', 0.6, 0.7, [...swing(2.1, 110, dmg(0.7, 'physical', { knock: 2.4 }), 0xffe0a0), { kind: 'status', to: 'self', id: 'shield_down', duration: 0.7 }]) },
  mirror_copy: { id: 'mirror_copy', range: [0, 11], cooldown: 5, initialCooldown: 0.4, token: 'ranged', windup: [call('mirror_copy', { time: 1.15 })], action: move('attack1', 1.15, 0.8, [fx('mirror_split', 1)]) },
  mirror_shard: { id: 'mirror_shard', range: [2, 11], cooldown: 3.4, action: move('attack2', 0.6, 0.7, [{ kind: 'projectile', visual: 'mirror_shard', speed: 8, radius: 0.28, range: 13, damage: dmg(0.85, 'holy', { knock: 0.3 }) }]) },
  fallen_blink: { id: 'fallen_blink', range: [0, 5.4], cooldown: 6.5, initialCooldown: 0.5, weight: 6, token: 'none', windup: [call('fallen_mark', { near: 3.5, far: 6 })], action: move('special', 0.7, 1.4, [call('fallen_go', { wait: 0.55, catch: 2, down: 3 })], { poise: true }) },
  fallen_verdict: { id: 'fallen_verdict', range: [3, 14], share: 2.4, cooldown: 4.4, initialCooldown: 0.8, action: move('attack2', 0.7, 1.3, [0, 1, 2].map((i) => blast(circle(1.5), 0.85, dmg(1, 'holy', { knock: 0.5 }), { anchor: 'target', delay: i * 0.42, lead: 0.35, heavy: true, also: [fx('ink_verdict', 1.5, undefined, { anchor: 'origin' })] }))) },
  colossus_hammer: { id: 'colossus_hammer', range: [0, 5.6], cooldown: 7.5, initialCooldown: 0, token: 'none', weight: 3, windup: [call('bark', { key: 'colossus_one' })], telegraph: { shape: donut(2.5, 6.8), heavy: true }, action: move('attack1', 1.2, 0.95, [{ kind: 'strike', shape: donut(2.5, 6.8), damage: dmg(1.9, 'physical', { knock: 2.6 }) }, fx('ring_burst', 4.65, { width: 4.3, el: 'physical', color: 0xc08040, color2: 0xffe8b0 }), fx('ground_slam', 2.4, undefined, { forward: 1.6 }), shake(0.55)], { also: [{ at: 1.8, do: [call('cast_skill', { id: 'colossus_stomp' })] }] }) },
  colossus_stomp: { id: 'colossus_stomp', range: [0, 99], cooldown: 0, chainOnly: true, token: 'none', windup: [call('bark', { key: 'colossus_two' })], telegraph: { shape: circle(3.1), heavy: true }, action: move('special', 1, 1.5, [hitSelf(circle(3.1), dmg(1.9, 'physical', { knock: 2.8 })), fx('ground_slam', 3.1), shake(0.5)]) },
  colossus_sweep: { id: 'colossus_sweep', range: [0, 2.6], cooldown: 5, initialCooldown: 2, telegraph: { shape: arc(4.4, 130), heavy: true }, action: move('attack2', 1, 0.95, [...swing(4.4, 130, dmg(1.5, 'physical', { knock: 2.6 }), 0xffc080), shake(0.25)]) },
} satisfies Record<string, MonsterSkillDef>;
const mb = (d: Omit<MonsterDef, 'act' | 'poise' | 'ai'> & { ai?: Partial<MonsterDef['ai']> }): MonsterDef => ({ act: 0, poise: 999, gap: [0.45, 0.9], rest: { heat: 6, time: 2.4 }, immune: ['fear'], ...d, ai: { brain: 'boss', aggro: 13, leash: 60, ...d.ai } });
const chain = (s: MonsterSkillDef, to: string, chance: number, o: Partial<MonsterSkillDef> = {}): MonsterSkillDef => ({ ...s, chain: [{ to, chance }], ...o });
const HAMMER: MonsterSkillDef = S.colossus_hammer;
const oneBeat = (s: MonsterSkillDef, tail: number): MonsterSkillDef => ({ ...s, action: { ...s.action, duration: s.action.timeline[0]!.at + tail, timeline: s.action.timeline.slice(0, 1) } });
const FAN: Effect = { kind: 'projectile', visual: 'mirror_shard', speed: 9, radius: 0.28, range: 15, count: 5, spread: 70, hitsOnce: true, damage: dmg(0.9, 'holy', { knock: 0.3 }) };
export default defineContent({
  monsters: [
    { id: 'snow_ape', lead: { min: 1 }, name: '雪猿', act: 3, role: 'brute', surface: 'fur', life: 15, damage: 1.5, xp: 4.5, speed: 3.6, radius: 0.75, height: 2.2, mass: 3.6, poise: 70, tint: 0xe8f0ff, resist: { cold: 0.4, fire: -0.2 },
      ai: { brain: 'brute', aggro: 14 }, lore: '仙人养来看门的，喂的是桃子。三百年没人送桃了。', skills: [/* 捶胸蓄势 */ brace('ape_roar_up', { r: 4.8, time: 2.4, coef: 2.6, cooldown: 14, initialCooldown: 3, weight: 9, if: { selfStatus: 'pack_lead' }, windup: [call('swell', { k: 0.15 }), call('bark', { key: 'ape_beat' })] }), S.ape_leap, S.ape_sweep] },
    { id: 'crane_swordsman', name: '白鹤剑客', act: 3, role: 'trash', surface: 'flesh', life: 1.8, damage: 1.55, xp: 1.4, speed: 4.2, radius: 0.4, height: 1.85, mass: 0.9, poise: 12, tint: 0xf4f8ff,
      ai: { brain: 'charger', aggro: 14 }, lore: '主人御剑，它驮着剑谱，看会了。', skills: [S.crane_draw, S.crane_cut] },
    { id: 'heaven_remnant', lead: { min: 4, name: '空甲什长' }, name: '天兵空甲', act: 3, role: 'shield', surface: 'pottery', life: 3.4, damage: 1.45, xp: 1.6, speed: 2.9, radius: 0.46, height: 2, mass: 1.6, poise: 26, tint: 0xd8b868, glow: 0xffc860, armor: 0.1, immune: ['poison'], deathStyle: 'shatter', corpse: false,
      shield: { arc: 160, reduce: 0.85, guard: 150 }, ai: { brain: 'drill', aggro: 13 }, lore: '甲里没有人了。口令还在，规矩还在，枪还端着。', skills: [/* 顿枪蓄势 */ brace('remnant_plant', { r: 4.4, time: 2.4, coef: 2.4, el: 'holy', cooldown: 14, initialCooldown: 2, weight: 9, if: { selfStatus: 'pack_lead' }, windup: [call('bark', { key: 'remnant_plant' })] }), S.remnant_bash, S.remnant_thrust] },
    { id: 'mirror_spirit', lead: { min: 2 }, name: '铜镜妖', act: 3, role: 'ranged', surface: 'pottery', life: 4, damage: 1.45, xp: 2.2, speed: 3, radius: 0.45, height: 2, mass: 1, poise: 16, fly: 0.15, tint: 0xb8d0c0, glow: 0xc8f0ff, resist: { holy: 0.3 }, deathStyle: 'shatter', corpse: false,
      power: { triggers: [{ on: 'interval', every: 0.1, do: [call('mirror_watch')] }] }, onDeath: [call('mirror_backfire', { r: 4, pct: 0.5, elite: 0.06 })],
      ai: { brain: 'ranged', aggro: 15, prefer: 7, flee: 2.6, strafe: 0.4 }, lore: '仙人斩去的旧相，有些没落进井里，落进了镜子。', skills: [/* 聚光蓄势 */ brace('mirror_gather', { r: 4.6, time: 2.4, coef: 2.6, el: 'holy', cooldown: 14, initialCooldown: 2.5, weight: 9, if: { selfStatus: 'pack_lead' }, windup: [fx('mirror_gaze', 1.4, { time: 2.4, color: 0xffe0a0, slot: 1 }), call('bark', { key: 'mirror_gather' })] }), S.mirror_copy, S.mirror_shard] },
    { id: 'fallen_immortal', name: '坠仙', act: 3, role: 'ranged', surface: 'flesh', life: 4.6, damage: 1.5, xp: 2.4, speed: 3.2, radius: 0.42, height: 2, mass: 1, poise: 16, fly: 0.2, tint: 0xd0c8f0, glow: 0xa890ff, resist: { holy: 0.2 },
      power: { triggers: [{ on: 'hurt', if: { selfStatus: 'fallen_landing' }, do: [call('fallen_trip', { down: 3 })] }] },
      ai: { brain: 'ranged', aggro: 15, prefer: 8, flee: 2.4, strafe: 0.35 }, lore: '记得自己是仙，记不得自己是谁。', skills: [S.fallen_blink, S.fallen_verdict] },
    { id: 'heaven_colossus', name: '天将巨灵', act: 3, role: 'brute', surface: 'flesh', life: 26, damage: 1.55, xp: 7, speed: 2.4, radius: 1.05, height: 3.1, mass: 6, poise: 110, tint: 0xc07048, glow: 0xffc060, armor: 0.15,
      ai: { brain: 'brute', aggro: 14 }, lore: '天宫的柱子原是他们扛着。那夜他们松了手，至今觉得是自己的错。', skills: [S.colossus_hammer, S.colossus_sweep, S.colossus_stomp] },

    // ── 小头目：同一问，问得更急 ──
    mb({ id: 'mb_colossus', base: 'heaven_colossus', area: 'duantian_ridge', name: '北门巨灵', title: '抬柱子的', role: 'brute', surface: 'flesh', life: 3.6, damage: 2.1, xp: 1, speed: 2.8, radius: 1, height: 3.1, mass: 8, tint: 0xc07048, glow: 0xffc060, armor: 0.1, signs: [{ id: 'colossus_hammer', after: 2.2 }, { id: 'colossus_quake', after: 1.2 }],
      skills: [ // 一二三：里、外、里外连着问
        { ...oneBeat(HAMMER, 0.35), cooldown: 5, weight: 3, chain: [{ to: 'colossus_stomp', chance: 0.65 }, { to: 'colossus_again' }] }, chain(oneBeat(S.colossus_stomp, 0.35), 'colossus_again', 0.45),
        { ...oneBeat(HAMMER, 1.2), id: 'colossus_again', chainOnly: true, cooldown: 0, range: [0, 99], heat: 2, windup: [call('bark', { key: 'colossus_three' })] }, S.colossus_sweep,
        { id: 'colossus_quake', name: '断柱', range: [3, 16], cooldown: 10, initialCooldown: 5, heat: 2, action: move('attack1', 1, 1.8, [...spokes(5, 11, 1.9, 0.9, dmg(1.6, 'physical', { knock: 1.4 }), { shake: 0.35 })]) },
      ] }),
    mb({ id: 'mb_lu', base: 'heaven_remnant', area: 'duantian_ridge', name: '捕头·陆十六', title: '我看见你的脚印了', role: 'shield', surface: 'pottery', life: 2.3, signs: [{ id: 'lu_chain', after: 1 }, { id: 'lu_spin', after: 0.6 }], damage: 2.2, xp: 1, speed: 3.5, radius: 0.5, height: 2, mass: 4, tint: 0x8aa0c0, glow: 0x9fd0ff, shield: { arc: 140, reduce: 0.7, guard: 90 },
      skills: [
        chain({ ...S.remnant_thrust, id: 'lu_thrust', chainOnly: false, range: [0, 6], cooldown: 3.5, weight: 2, lockBefore: 0.3, action: { ...S.remnant_thrust.action, duration: 1.2 } }, 'lu_thrust2', 0.8),
        chain({ ...S.remnant_thrust, id: 'lu_thrust2', lockBefore: 0.3, range: [0, 99], action: { ...S.remnant_thrust.action, duration: 1.2 } }, 'lu_spin', 0.6),
        { id: 'lu_spin', range: [0, 99], cooldown: 0, chainOnly: true, heat: 2, telegraph: { shape: circle(3.4) }, action: move('attack2', 0.85, 1.4, [hitSelf(circle(3.4), dmg(1.7, 'physical', { knock: 2.4 })), fx('claw_arc', 3.4, { angle: 340, color: 0x9fd0ff }), { kind: 'status', to: 'self', id: 'shield_down', duration: 1.4 }]) },
        { id: 'lu_chain', name: '拿人', range: [5, 14], cooldown: 9, initialCooldown: 2, heat: 2, lockBefore: 0.3, telegraph: { shape: line(14, 1.1) }, action: move('attack1', 0.85, 0.7, [fx('chain_throw', 1, { len: 14, color: 0x9fd0ff }), { kind: 'strike', shape: line(14, 1.1), damage: dmg(0.7, 'cold', { knock: 0 }), onHit: [call('pull_player', { dist: 12, link: 'chain' })] }]) },
      ] }),
    mb({ id: 'mb_usher', base: 'fallen_immortal', area: 'tiangong_ruin', name: '司礼仙官', title: '客到，奏乐', role: 'ranged', surface: 'flesh', life: 2.4, damage: 2, xp: 1, speed: 3.4, radius: 0.5, height: 2.1, mass: 3, fly: 0.2, tint: 0xe0a0b0, glow: 0xffb0c8,
      ai: { brain: 'ranged', prefer: 7, flee: 2.5, strafe: 0.4 }, signs: [{ id: 'fallen_blink', after: 1.8 }, { id: 'usher_seat', after: 1.8 }], power: { triggers: [{ on: 'hurt', if: { selfStatus: 'fallen_landing' }, do: [call('fallen_trip', { down: 2.6 })] }] },
      skills: [
        { ...S.fallen_blink, range: [0, 9], cooldown: 7, weight: 4, heat: 2, windup: [call('fallen_mark', { near: 3.5, far: 6.5 })] }, { ...S.fallen_verdict, cooldown: 4, weight: 1.6 },
        { id: 'usher_seat', name: '请上座', range: [0, 16], cooldown: 9, initialCooldown: 3, heat: 2, action: move('attack2', 0.7, 2, [rain(1.6, 10, 5.5, 0.16, 0.95, dmg(1.2, 'holy'), { seek: 0.35, also: [fx('ink_verdict', 1.6, undefined, { anchor: 'origin' })] })]) },
        { id: 'usher_band', name: '奏乐', range: [0, 16], cooldown: 18, initialCooldown: 6, action: move('special', 0.8, 0.6, [call('summon_cap', { unit: 'heaven_remnant', n: 4, max: 4, r: 3 }), fx('shout', 6, { color: 0xffb0c8 })]) },
      ] }),
    mb({ id: 'mb_double', base: 'mirror_spirit', area: 'siming_hall', name: '你', title: '照过你的镇子了', /* 主角眼下的模样与穿戴，只换色调 */ model: 'hero_self', role: 'ranged', surface: 'pottery', life: 2.3, damage: 2, xp: 1, speed: 3.6, radius: 0.5, height: 1.8, mass: 3, tint: 0xd0e0d8, glow: 0xc8f0ff, deathStyle: 'shatter',
      power: { triggers: [{ on: 'interval', every: 0.1, do: [call('mirror_watch')] }] }, ai: { brain: 'ranged', prefer: 5.5, flee: 1.8, strafe: 0.5 }, signs: [{ id: 'mirror_copy', after: 1.2 }, { id: 'double_ult', after: 1.6 }],
      skills: [
        chain({ ...S.mirror_copy, cooldown: 3.6, weight: 4, windup: [call('mirror_copy', { time: 1.05 })], action: move('attack1', 1.05, 0.35, [fx('mirror_split', 1)]) }, 'double_again', 0.6),
        { ...S.mirror_copy, id: 'double_again', name: '还你', range: [0, 99], cooldown: 0, chainOnly: true, heat: 2, windup: [call('mirror_copy', { time: 1.05 })], action: move('attack1', 1.05, 1.1, [fx('mirror_split', 1)]) },
        { id: 'double_ult', name: '你的绝技', phases: [1], range: [0, 15], cooldown: 14, initialCooldown: 0, weight: 5, heat: 2, windup: [call('double_ult', { time: 1.5 })], action: move('cast_up', 1.5, 2.6, [fx('mirror_split', 1.4)]) },
        { id: 'double_fan', range: [2, 14], cooldown: 4, action: move('attack2', 0.6, 0.8, [FAN, { ...FAN, delay: 0.4 } as Effect]) },
      ] }),
  ],
  statuses: [
    { id: 'bar_stuck', name: '门闩卡住', desc: '拔不出来，受到的伤害提高 30%', kind: 'cc', cc: 'stun', duration: 2.1, vulnerable: 0.3, fx: 'winded' },
    { id: 'mirror_ward', name: '镜影护身', desc: '受到的伤害降低 40%', kind: 'buff', duration: 4, power: { mods: [{ stat: 'damageReduction', value: 0.4 }] }, fx: 'mirror_ward' },
    { id: 'fallen_landing', name: '脚没站稳', desc: '这时碰它一下，它就摔', kind: 'debuff', duration: 0.9, fx: 'fallen_landing', hidden: true },
    { id: 'fallen_down', name: '跌下云头', desc: '动弹不得，受到的伤害提高 50%', kind: 'cc', cc: 'stun', duration: 3, vulnerable: 0.5, fx: 'winded', tint: 0xb8a0ff },
  ],
});
