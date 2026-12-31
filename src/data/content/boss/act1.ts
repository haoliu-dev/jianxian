import { defineContent, type BossDef, type MonsterDef, type MonsterSkillDef } from '../../types';
import { arc, blast, brace, call, circle, dmg, donut, fx, hitSelf, line, move, rain, rings, shake, swing, tele } from '../../monsterkit';
/**
 * 幕一首领·葛玄同。节奏：压迫(连招) → 间隔 → 累到 rest.heat 力竭喘息(受伤+25%)。
 * 母题「蝉蜕」：每转一阶段蜕下一层壳留在原地独立作战，用的是上一阶段的招；打碎壳，真身受创露破绽。
 * 每招有地面预警，走位或一次闪避即可全躲；杖三连收式三选一（砸/刺/顿一拍横扫），逼人看招而不是背板。
 * 一阶段教招（杖、铃、讣告、钩魂），二阶段加符雨与坠蛹，三阶段背生残翼：低空连掠、蝉鸣、登天——登天后力竭坠地，是最大的反击窗口。
 */
const DIVE = [{ kind: 'dash' as const, distance: 15, time: 0.42, width: 2.4, damage: dmg(1.7, 'physical', { knock: 1.6 }) }, fx('wing_gust', 1, { len: 15 })];
/** 致命招的起手：气往身上收，头顶寒星一闪——看见它就该走了 */
const TELL = (time: number) => [fx('heavy_tell', 1, { time }, { attach: true })];
const S: Record<string, MonsterSkillDef> = Object.fromEntries(([
  { id: 'ge_staff_swing1', name: '点名', range: [0, 3.6], cooldown: 3.2, weight: 2, chain: [{ to: 'ge_staff_swing2' }], telegraph: { shape: arc(4, 120) }, action: move('attack1', 0.65, 0.12, swing(4, 120, dmg(0.62, 'physical', { knock: 0.8 }), 0x8fe8c8), { lunge: { dist: 1.2, from: 0.35, to: 0.65 } }) },
  { id: 'ge_staff_swing2', name: '点名', range: [0, 99], cooldown: 0, chainOnly: true, chain: [{ to: 'ge_staff_smash', chance: 0.4 }, { to: 'ge_staff_thrust', chance: 0.5 }, { to: 'ge_staff_late' }], telegraph: { shape: arc(4, 120) }, action: move('attack2', 0.5, 0.12, swing(4, 120, dmg(0.62, 'physical', { knock: 0.8 }), 0x8fe8c8, 1), { lunge: { dist: 1.4, from: 0.2, to: 0.5 } }) },
  { id: 'ge_staff_smash', name: '勾名', range: [0, 99], cooldown: 0, chainOnly: true, heat: 2, windup: TELL(1.15), telegraph: { shape: circle(3.2), forward: 2.4, lethal: true }, action: move('cast_slam', 1.15, 0.9, [{ kind: 'strike', shape: circle(3.2), forward: 2.4, damage: dmg(5.8, 'physical', { knock: 2.6 }) }, fx('ground_slam', 3.2, undefined, { forward: 2.4 }), shake(0.55)]) },
  { id: 'ge_staff_thrust', name: '穿喉', range: [0, 99], cooldown: 0, chainOnly: true, telegraph: { shape: line(9, 1.4) }, action: move('thrust', 0.7, 0.8, [{ kind: 'dash', distance: 6, time: 0.18, damage: dmg(1.6, 'physical', { knock: 1.4 }), width: 1.5 }, fx('spear_line', 1, { len: 9, color: 0x8fe8c8 })]) },
  { id: 'ge_staff_late', name: '迟来', range: [0, 99], cooldown: 0, chainOnly: true, heat: 2, windup: TELL(1.3), telegraph: { shape: arc(5.4, 220), lethal: true }, action: move('attack1', 1.3, 0.9, [...swing(5.4, 220, dmg(5, 'physical', { knock: 2.6 }), 0x8fe8c8), shake(0.4)]) },
  { id: 'ge_bell_toll', name: '收魂铃', range: [0, 12], cooldown: 11, initialCooldown: 4, heat: 2, action: move('cast_up', 0.55, 2.4, rings(0, 2.7, 4, 0.5, 0.95, dmg(1.6, 'cold', { knock: 1 }), { shake: 0.25 })) },
  { id: 'ge_bell_toll_in', name: '倒响', phases: [1, 2], range: [0, 14], cooldown: 14, initialCooldown: 3, heat: 2, action: move('cast_up', 0.55, 2.4, rings(0, 2.7, 4, 0.5, 0.95, dmg(1.6, 'cold', { knock: 1 }), { inward: true, shake: 0.25 })) },
  { id: 'ge_talisman_volley', name: '讣告', range: [3, 15], cooldown: 6, weight: 1.3, action: move('attack2', 0.6, 1.3, [0, 1, 2].map((i) => ({ kind: 'projectile' as const, visual: 'death_talisman', delay: i * 0.42, speed: 9.5, radius: 0.32, range: 18, count: 5 + (i % 2), spread: 58 + (i % 2) * 14, hitsOnce: true, damage: dmg(0.65, 'fire') }))) },
  { id: 'ge_soul_hook_grab', name: '钩魂', range: [4, 14], cooldown: 9, initialCooldown: 5, lockBefore: 0.3, chain: [{ to: 'ge_hook_slam' }], telegraph: { shape: line(15, 1.1) }, action: move('cast_point', 0.85, 0.35, [fx('chain_throw', 1, { len: 15, color: 0x6ae8b8 }), { kind: 'strike', shape: line(15, 1.1), damage: dmg(0.7, 'cold', { knock: 0 }), onHit: [call('pull_player', { dist: 13, link: 'chain' }), { kind: 'status', to: 'target', id: 'slow', duration: 0.9 }] }]) },
  { id: 'ge_hook_slam', name: '落籍', range: [0, 99], cooldown: 0, chainOnly: true, heat: 2, windup: TELL(1.15), telegraph: { shape: circle(3.6), lethal: true }, action: move('cast_slam', 1.15, 0.9, [hitSelf(circle(3.6), dmg(5.8, 'physical', { knock: 3 })), fx('ground_slam', 3.6), shake(0.6)]) },
  brace('ge_reap', { name: '收魂', r: 15.5, time: 3, coef: 6.6, el: 'cold', cooldown: 21, initialCooldown: 9, weight: 9, heat: 3, tail: 1, then: [call('seal_life', { time: 8, tip: '他在收魂：用 {core} 或绝技打散，或提前按 {guard}', tip2: '下回他收魂，用 {core} 打散' }), call('reap_feed', { pct: 0.16 })] }),
  // 站远了放风筝：他拄杖一步就到跟前，接着点名。直线预警，横移一步即可
  { id: 'ge_stride', name: '上门', range: [6.2, 18], cooldown: 5.5, initialCooldown: 2.5, weight: 3, lockBefore: 0.22, chain: [{ to: 'ge_staff_swing1' }], telegraph: { shape: line(12, 1.6) }, action: move('thrust', 0.7, 0.1, [{ kind: 'dash', distance: 11, time: 0.26, width: 1.7, stopOnHit: true, damage: dmg(1.5, 'physical', { knock: 0.6 }) }, fx('spear_line', 1, { len: 11, color: 0x8fe8c8 })]) },
  { id: 'ge_talisman_storm', name: '漫天符', phases: [1, 2], range: [0, 15], cooldown: 15, initialCooldown: 1.5, heat: 3, action: move('channel', 0.7, 3.2, [rain(1.7, 16, 10, 0.17, 0.95, dmg(1.2, 'fire'), { seek: 0.35, also: [tele(donut(1.7, 3), 1.1, [fx('ring_burst', 2.35, { width: 1.3, el: 'fire', color: 0xff4a10, color2: 0xffd890 }, { anchor: 'origin' }), { kind: 'strike', anchor: 'origin', shape: donut(1.7, 3), damage: dmg(0.9, 'fire') }], { anchor: 'origin', chance: 0.4 })] })]) },
  { id: 'ge_cocoon_pillar', name: '坠蛹', phases: [1, 2], range: [0, 15], cooldown: 13, initialCooldown: 6, heat: 3, action: move('cast_point', 0.5, 3, [0, 1, 2].map((i) => blast(circle(2.7), 1.3, dmg(5.6, 'physical', { knock: 1 }), { anchor: 'target', delay: i * 0.85, lead: 0.3, lethal: true, shake: 0.5, also: [fx('cocoon_drop', 1, undefined, { anchor: 'origin' })] }))) },
  { id: 'ge_wing_dive_charge', name: '掠翼', phases: [2], range: [3, 18], cooldown: 7, initialCooldown: 0, weight: 3, lockBefore: 0.25, chain: [{ to: 'ge_wing_dive_charge2' }], telegraph: { shape: line(15, 2.4) }, action: move('thrust', 0.75, 0.15, DIVE) },
  { id: 'ge_wing_dive_charge2', name: '掠翼', range: [0, 99], cooldown: 0, chainOnly: true, lockBefore: 0.25, chain: [{ to: 'ge_wing_dive_charge3', chance: 0.7 }], telegraph: { shape: line(15, 2.4) }, action: move('thrust', 0.65, 0.15, DIVE) },
  { id: 'ge_wing_dive_charge3', name: '掠翼', range: [0, 99], cooldown: 0, chainOnly: true, heat: 2, lockBefore: 0.25, telegraph: { shape: line(15, 2.4) }, action: move('thrust', 0.65, 1.1, DIVE) },
  { id: 'ge_cicada_screech', name: '蝉鸣', phases: [2], range: [0, 18], cooldown: 13, initialCooldown: 3, weight: 2.5, heat: 3, action: move('cast_up', 0.6, 3.4, [call('stripes', { w: 4, time: 1.15, gap: 1.05, waves: 3, coef: 2.1, el: 'holy', across: true })]) },
  { id: 'ge_ascend_leap', name: '登天', phases: [2], range: [0, 18], cooldown: 18, initialCooldown: 6, heat: 3, action: move('leap', 0.4, 6.4, [call('to_center', { time: 0.7 }), blast(circle(5), 1.1, dmg(5.4, 'holy', { knock: 2 }), { anchor: 'self', delay: 0.75, lethal: true, shake: 0.6 }), blast(donut(5, 10), 1.1, dmg(5.4, 'holy', { knock: 0 }), { anchor: 'self', delay: 1.75, lethal: true, shake: 0.6 }), blast(circle(5), 1, dmg(5.4, 'holy', { knock: 2 }), { anchor: 'self', delay: 2.65, lethal: true, shake: 0.6, also: [call('wings_fail', { time: 2.6 })] })]) },
] satisfies MonsterSkillDef[]).map((s: MonsterSkillDef) => [s.id, s]));
const SPEED = (v: number): BossDef['power'] => ({ mods: [{ stat: 'attackSpeed', kind: 'inc', value: v }] });
const GE: BossDef = {
  id: 'boss_corpse_immortal', name: '尸解仙·葛玄同', title: '死得很规矩', act: 1, role: 'boss', surface: 'husk', life: 540, damage: 2.15, xp: 60, armor: 0.25, speed: 3.1, radius: 0.85, height: 2.9, mass: 999, poise: 999, tint: 0x8a9a88, glow: 0xe0a848, immune: ['cc'], resist: { holy: -0.15, cold: 0.2 },
  ai: { brain: 'boss', aggro: 14, leash: 999 }, gap: [0.45, 0.85], rest: { heat: 7, time: 2.8 }, arenaR: 15, enrage: 240, music: 'boss1', intro: { time: 4.2 }, lore: '他把成仙的步骤一步不差地做完了。', drops: { legendary: ['leg_zhenhun', 'leg_huangquan', 'leg_tunyun'], guaranteed: 2, first: 0.15 },
  phases: [
    { at: 1, name: '点名', sign: { id: 'ge_reap', after: 0.1 } },
    { at: 0.68, name: '初蜕', sign: { id: 'ge_talisman_storm', after: 2.2 }, transition: { time: 2.2, anim: 'cast_up' }, onEnter: [call('shed_husk', { unit: 'ge_husk_staff' })], power: SPEED(0.08)! },
    { at: 0.34, name: '羽化', sign: { id: 'ge_ascend_leap', after: 2.9 }, pin: { time: 3.6, cap: 0.07, status: 'ge_nailed', fx: 'ge_nail', notice: '第九枚钉钉住了他' }, transition: { time: 1.8, anim: 'cast_up' }, onEnter: [call('shed_husk', { unit: 'ge_husk_bell' }), { kind: 'status', to: 'self', id: 'cicada_wings' }], power: SPEED(0.1)! },
  ],
  skills: Object.values(S),
};
const pick = (...ids: string[]): MonsterSkillDef[] => ids.map((i) => { const { phases: _, ...s } = S[i]!; void _; return s; });
/** 蜕下的壳：只会上一层的招，慢半拍。碎了真身受创。 */
const husk = (id: string, name: string, speed: number, prefer: number, skills: MonsterSkillDef[]): MonsterDef => ({
  id, name, model: 'ge_husk', act: 0, role: 'brute', surface: 'husk', life: 34, damage: 1.35, xp: 0, speed, radius: 0.8, height: 2.8, mass: 999, poise: 999, tint: 0xc08a3a, immune: ['cc', 'poison'], deathStyle: 'shatter', corpse: false, dropMult: 0,
  gap: [0.9, 1.5], rest: { heat: 5, time: 2.4 }, ai: { brain: prefer ? 'ranged' : 'boss', aggro: 40, leash: 999, prefer, flee: 0 }, power: { mods: [{ stat: 'attackSpeed', kind: 'inc', value: -0.12 }] }, onDeath: [call('husk_broken', { time: 3.2 })], skills, lore: '脱得很整。背上一道口子，像是有人从里头推开了门。',
});
export default defineContent({
  monsters: [
    husk('ge_husk_staff', '葛玄同的旧壳', 2.6, 0, pick('ge_staff_swing1', 'ge_staff_swing2', 'ge_staff_smash', 'ge_staff_thrust', 'ge_staff_late')),
    husk('ge_husk_bell', '葛玄同的旧壳', 1.6, 6, pick('ge_bell_toll', 'ge_talisman_volley')),
  ],
  // 秘境守关 rg_corpse：葛玄同留在烬里的影子。两阶段，招更少更快，一分钟上下见分晓
  bosses: [GE, {
    ...GE, id: 'rg_corpse', base: 'boss_corpse_immortal', quiet: true, name: '烬中影·葛玄同', title: '还在点名', model: 'boss_corpse_immortal', life: 240, damage: 1.5, xp: 30, tint: 0x8a4a3a, glow: 0xff6a30, gap: [0.3, 0.6], intro: { time: 1.6 }, enrage: 120, drops: { guaranteed: 1 },
    phases: [{ at: 1 }, { at: 0.5, transition: { time: 1.4, anim: 'cast_up' }, onEnter: [{ kind: 'status', to: 'self', id: 'cicada_wings' }], power: SPEED(0.15)! }],
    skills: [...pick('ge_staff_swing1', 'ge_staff_swing2', 'ge_staff_smash', 'ge_staff_thrust', 'ge_staff_late', 'ge_bell_toll', 'ge_talisman_volley', 'ge_soul_hook_grab', 'ge_hook_slam', 'ge_wing_dive_charge2', 'ge_wing_dive_charge3'), { ...S.ge_talisman_storm!, phases: [1] }, { ...S.ge_wing_dive_charge!, phases: [1] }],
  }],
});
