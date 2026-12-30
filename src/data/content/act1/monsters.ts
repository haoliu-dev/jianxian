import { defineContent } from '../../types';
import { arc, blast, brace, call, circle, dmg, fx, hitSelf, line, move, shake, tele } from '../../monsterkit';
/**
 * 幕一八种妖怪（GDD §12）。前摇全部 ≥0.4s；每种有一个「个性时刻」：
 * 山贼溃逃 / 黄大仙讨封 / 山菇合伞 / 野猪撞晕 / 纸人怕火 / 灯笼被拍飞去炸同伙 / 陶俑碎盾 / 石像苏醒。
 */
export default defineContent({
  monsters: [
    { // 杂兵：成群吆喝壮胆；头目一死，扔下东西就跑
      id: 'bandit_blade', name: '山贼刀手', act: 1, role: 'trash', surface: 'flesh', life: 1.25, damage: 0.95, xp: 1, speed: 3.6, radius: 0.42, height: 1.75, mass: 1, poise: 12, tint: 0x7a5a3a,
      ai: { brain: 'gang', aggro: 12 }, lore: '山上原本有三十个好汉。来得早的都下山了，剩下的是没处去的。',
      skills: [
        { id: 'bandit_chop', range: [0, 1.5], cooldown: 1.6, action: { anim: 'attack1', duration: 0.95, timeline: [{ at: 0.5, do: [hitSelf(arc(2, 100), dmg(1))] }], lunge: { dist: 0.7, from: 0.34, to: 0.5 } } },
        { id: 'bandit_lunge', range: [2.4, 4.6], cooldown: 9, initialCooldown: 2, weight: 0.8, action: move('attack2', 0.7, 0.9, [{ kind: 'dash', distance: 4.2, time: 0.22, width: 1.2, stopOnHit: true, damage: dmg(0.95, 'physical', { knock: 0.8 }) }]) },
        brace('bandit_rally_call', { r: 4.2, time: 2.4, coef: 2.6, cooldown: 13, initialCooldown: 0.8, weight: 6, if: { selfStatus: 'gang_leader', alliesNear: { radius: 10, count: 2 } }, windup: [call('bark', { key: 'gang_rally' })], then: [{ kind: 'status', to: 'allies', radius: 10, id: 'gang_spirit' }] }),
      ],
      onDeath: [call('gang_rout')],
    },
    { // 游击：扑一口就走；立起来作揖讨封——不打它就得谢礼，打了它就翻脸；吃痛放屁遁走
      id: 'weasel_spirit', name: '黄大仙', act: 1, role: 'assassin', surface: 'fur', life: 0.95, damage: 0.85, xp: 1.4, speed: 5.8, radius: 0.36, height: 1.25, mass: 0.7, poise: 8, tint: 0xb8803a, resist: { poison: 0.5 },
      power: { triggers: [{ on: 'hurt', if: { lifeBelow: 0.6, notSelfStatus: 'begging' }, icd: 9, do: [call('cast_skill', { id: 'weasel_fart_burst' })] }] },
      ai: { brain: 'assassin', aggro: 13 }, lore: '修了三百年，就差有人点头。',
      skills: [
        { id: 'weasel_pounce', range: [2.4, 6], cooldown: 3.4, initialCooldown: 0.4, weight: 3, lockBefore: 0.18, telegraph: { shape: line(6, 1) }, action: move('attack1', 0.48, 0.75, [{ kind: 'dash', distance: 5.6, time: 0.28, width: 1.2, stopOnHit: true, damage: dmg(1.1, 'physical', { knock: 0.4 }), onEnd: [{ kind: 'status', to: 'self', id: 'exposed', duration: 0.6 }] }]) },
        { id: 'weasel_scratch', range: [0, 1.4], cooldown: 1.4, action: move('attack2', 0.42, 0.3, [hitSelf(arc(1.8, 90), dmg(0.75))]) },
        { id: 'weasel_beg', range: [2.2, 11], cooldown: 999, initialCooldown: 3, weight: 8, token: 'none', windup: [call('weasel_beg', { time: 2.8 })], action: move('special', 2.7, 0.3, [call('weasel_blessed')], { poise: true, speed: 'none' }) },
        { id: 'weasel_fart_burst', range: [0, 99], cooldown: 0, chainOnly: true, action: move('attack2', 0.2, 0.55, [fx('fart_puff', 2.4), { kind: 'zone', visual: 'fart_fog', shape: circle(2.4), duration: 3.6, interval: 0.6, arm: 0.25, damage: dmg(0.16, 'poison', { stagger: 0 }), statuses: [{ id: 'slow', duration: 0.8 }] }, { kind: 'dash', distance: 6.5, time: 0.34, back: true, iframe: true }], { poise: true }) },
      ],
      onDeath: [call('true_form', { k: 0.6 })],
    },
    { // 远程：抛孢子；一挨打就合伞缩成一团，伞一开又是一蓬
      id: 'mushroom_spirit', name: '山菇精', act: 1, role: 'ranged', surface: 'spore', life: 1.15, damage: 1, xp: 1.5, speed: 2.6, radius: 0.45, height: 1.35, mass: 1, poise: 14, tint: 0xc05a3a, resist: { poison: 0.6, fire: -0.35 },
      power: { triggers: [{ on: 'hurt', icd: 5.5, do: [call('cast_skill', { id: 'mushroom_umbrella' })] }] },
      ai: { brain: 'ranged', aggro: 14, prefer: 7.5, flee: 3, strafe: 0.2 }, lore: '下雨天它最高兴，以为大家都带了伞。',
      skills: [
        { id: 'mushroom_spore_lob', range: [2, 11], cooldown: 6, share: 4, initialCooldown: 0.6, token: 'ranged', action: move('attack1', 0.55, 0.6, [tele(circle(1.6), 1.35, [fx('spore_pop', 1.6, undefined, { anchor: 'origin' }), { kind: 'strike', anchor: 'origin', shape: circle(1.6), damage: dmg(0.85, 'poison') }, { kind: 'zone', visual: 'spore_cloud', anchor: 'origin', shape: circle(1.5), duration: 2.2, interval: 0.5, arm: 0.3, damage: dmg(0.12, 'poison', { stagger: 0 }) }], { anchor: 'target', lead: 0.25, heavy: true }), { kind: 'projectile', visual: 'spore_ball', speed: 9, radius: 0.2, range: 12, lob: { height: 4, time: 1.35 } }]) },
        { id: 'mushroom_umbrella', range: [0, 99], cooldown: 0, chainOnly: true, windup: [{ kind: 'status', to: 'self', id: 'umbrella', duration: 1.5 }, tele(circle(2.3), 1.5, [fx('spore_pop', 2.3, undefined, { anchor: 'origin' }), { kind: 'strike', anchor: 'origin', shape: circle(2.3), damage: dmg(0.8, 'poison', { knock: 2.2 }) }])], action: move('special', 1.5, 0.35, [], { poise: true, speed: 'none' }) },
      ],
      onDeath: [call('true_form', { k: 0.5 })],
    },
    { // 巨力：刨地冲锋，刹不住；引它撞墙就晕
      id: 'boar_brute', name: '野猪精', act: 1, role: 'brute', surface: 'fur', life: 4.6, damage: 1.2, xp: 3.6, speed: 3.6, radius: 0.8, height: 1.85, mass: 4, poise: 60, tint: 0x5a4238, armor: 0.1,
      ai: { brain: 'charger', aggro: 13 }, lore: '山里的墙，一半是它撞的，一半是它修的。修好了好再撞。',
      skills: [
        { id: 'boar_charge', range: [3.4, 11], share: 3, cooldown: 7, initialCooldown: 0.6, weight: 3, lockBefore: 0.28, telegraph: { shape: line(12, 1.8), heavy: true }, action: move('special', 0.95, 0.9, [{ kind: 'dash', distance: 12, time: 0.8, width: 1.8, damage: dmg(1.7, 'physical', { knock: 3 }), trail: { every: 1.2, do: [fx('dust_puff', 1, undefined, { anchor: 'origin' })] }, onImpact: [fx('ground_slam', 2, undefined, { anchor: 'origin' }), shake(0.45), { kind: 'status', to: 'self', id: 'dizzy', duration: 2.4 }] }], { poise: true }) },
        { id: 'boar_gore', range: [0, 1.8], cooldown: 2.6, telegraph: { shape: arc(2.8, 120) }, action: move('attack1', 0.6, 0.7, [hitSelf(arc(2.8, 120), dmg(1.2, 'physical', { knock: 2.4 })), fx('claw_arc', 2.8, { angle: 120, color: 0xf0e0c0 })], { poise: true }) },
      ],
      onDeath: [call('true_form', { k: 0.75 })],
    },
    { // 杂兵成群：围一圈，轮番扑；着了火会乱跑，还引燃别的纸人
      id: 'paper_doll', lead: { min: 7, name: '纸扎头' }, name: '纸扎人', act: 1, role: 'trash', surface: 'paper', life: 0.62, damage: 0.7, xp: 0.7, speed: 4.1, radius: 0.36, height: 1.6, mass: 0.6, poise: 6, tint: 0xd8cfc0, resist: { fire: -0.6, physical: 0.05, poison: 0.8 }, immune: ['poison'], deathStyle: 'shatter',
      ai: { brain: 'swarm', aggro: 12 }, lore: '眼睛是后来才点上的。',
      skills: [{ id: 'doll_cut', range: [0, 1.3], cooldown: 1.3, action: { anim: 'attack1', duration: 0.8, timeline: [{ at: 0.42, do: [hitSelf(arc(1.7, 90), dmg(1, 'physical'))] }], lunge: { dist: 0.6, from: 0.28, to: 0.42 } } },
        brace('doll_puff', { r: 4.2, time: 2.4, coef: 3.4, el: 'holy', cooldown: 13, initialCooldown: 1.2, weight: 9, if: { selfStatus: 'pack_lead' } })],
    },
    { // 自爆：飘过来贴脸点着；打死它会顺着力道飞出去再炸，拍向同伙正好
      id: 'lantern_spirit', name: '灯笼妖', act: 1, role: 'bomber', surface: 'lantern', life: 0.75, damage: 1, xp: 1.2, speed: 3.3, radius: 0.42, height: 1.1, mass: 0.35, poise: 10, fly: 0.95, tint: 0xc8321e, glow: 0xff8a30, resist: { fire: 0.6, cold: -0.2 }, deathStyle: 'burst', corpse: false,
      ai: { brain: 'bomber', aggro: 13 }, lore: '谁家喜事忘了吹的，自己找来了。',
      skills: [{ id: 'lantern_fuse', range: [0, 1.6], cooldown: 9, token: 'none', windup: [fx('lantern_swell', 1, { time: 0.95 }, { attach: true })], action: move('special', 0.95, 0.6, [call('suicide')], { poise: true, moveSpeed: 0.55 }) }],
      onDeath: [call('lantern_fling', { r: 3, coef: 2.2, pct: 0.8, time: 0.75, dist: 4 })],
    },
    { // 盾卫：并肩成阵正面打不动；重手法砸裂盾，碎了就再没有
      id: 'terracotta_guard', lead: { min: 5, name: '陶俑伍长' }, name: '陶俑枪卫', act: 1, role: 'shield', surface: 'pottery', life: 1.6, damage: 1.1, xp: 1.6, speed: 2.9, radius: 0.46, height: 1.9, mass: 1.6, poise: 22, tint: 0xa8704a, armor: 0.2, resist: { poison: 0.6, cold: 0.2 }, immune: ['poison'], deathStyle: 'shatter',
      shield: { arc: 130, reduce: 0.72, guard: 60 }, ai: { brain: 'phalanx', aggro: 12 }, lore: '站了八百年，头一回有人进来检阅。',
      skills: [
        { id: 'terracotta_spear', range: [0, 3], cooldown: 2.8, initialCooldown: 0.6, lockBefore: 0.3, telegraph: { shape: line(3.8, 0.9) }, action: move('attack1', 0.72, 0.7, [hitSelf(line(3.8, 0.9), dmg(1.25, 'physical', { knock: 0.6 })), fx('spear_line', 1, { len: 3.8, color: 0xe8b070 }), { kind: 'status', to: 'self', id: 'shield_down', duration: 0.65 }], { lunge: { dist: 0.4, from: 0.6, to: 0.74 } }) },
        { id: 'terracotta_shield_bash', range: [0, 1.1], cooldown: 6, initialCooldown: 2, weight: 0.8, action: move('attack2', 0.5, 0.6, [hitSelf(arc(1.9, 100), dmg(0.7, 'physical', { knock: 2.4 }))]) },
        brace('terracotta_stomp', { r: 4.4, time: 2.4, coef: 2.4, cooldown: 14, initialCooldown: 1.5, weight: 9, if: { selfStatus: 'pack_lead' } }),
      ],
    },
    { // 巨力：看着就是一尊石像；走近了才睁眼。跃起压顶，落地露出石心
      id: 'stone_guardian', name: '镇墓石兽', act: 1, role: 'brute', surface: 'stone', life: 6, damage: 1.25, xp: 5, speed: 3, radius: 0.95, height: 2.1, mass: 5, poise: 90, tint: 0x7a7a70, armor: 0.3, resist: { poison: 0.6, lightning: 0.2 }, immune: ['poison', 'fear'],
      ambush: { radius: 4.6, anim: 'spawn', time: 0.95, statue: true }, power: { mods: [{ stat: 'damageReduction', value: 0.3 }] }, ai: { brain: 'brute', aggro: 12 }, lore: '石匠嘱咐它：看见什么都别管。它忍了很久。',
      skills: [
        { id: 'guardian_slam', range: [0, 3], cooldown: 4, lockBefore: 0.35, telegraph: { shape: circle(2.7), forward: 1.7, lethal: true }, action: move('attack1', 1.05, 1.5, [{ kind: 'strike', shape: circle(2.7), forward: 1.7, damage: dmg(1.9, 'physical', { knock: 2.2 }) }, fx('ground_slam', 2.7, undefined, { forward: 1.7 }), shake(0.4), { kind: 'status', to: 'self', id: 'stone_open', duration: 1.5 }], { poise: true }) },
        { id: 'guardian_swipe', range: [0, 2.2], cooldown: 2.4, weight: 0.8, action: move('attack2', 0.6, 0.7, [hitSelf(arc(3, 130), dmg(1.1, 'physical', { knock: 1.4 })), fx('claw_arc', 3, { angle: 130 })], { poise: true }) },
        { id: 'guardian_pounce_slam', range: [3.4, 9.5], cooldown: 7, initialCooldown: 0.3, weight: 2, lead: 0.25, action: move('special', 0.4, 2, [blast(circle(3), 0.85, dmg(1.8, 'physical', { knock: 2.6 }), { anchor: 'aim', lethal: true, shake: 0.55, also: [fx('ground_slam', 3, undefined, { anchor: 'origin' })] }), { kind: 'leap', time: 0.85, height: 3.4, iframe: false, onLand: [{ kind: 'status', to: 'self', id: 'stone_open', duration: 1.8 }] }], { poise: true }) },
      ],
    },
  ],
});
