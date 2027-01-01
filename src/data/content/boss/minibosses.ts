import { defineContent, type MonsterDef } from '../../types';
import { arc, blast, brace, call, circle, dmg, fx, hitSelf, line, move, shake, spokes, swing } from '../../monsterkit';
/**
 * 幕一小头目（三区各一），各一套看家本领。base 为原怪，spawnMonster(base,{tier:'miniboss'}) 自动换成这里的定义。
 * 台词在 story/voices.ts。phases:[1] 为半血后才用的招；连招 chain，压迫值满 rest.heat 必喘息。
 */
const mb = (d: Omit<MonsterDef, 'act' | 'poise' | 'ai'> & { ai?: Partial<MonsterDef['ai']>; act?: MonsterDef['act'] }): MonsterDef => ({ act: 0, poise: 999, gap: [0.45, 0.9], rest: { heat: 6, time: 2.4 }, immune: ['fear'], ...d, ai: { brain: 'boss', aggro: 13, leash: 60, ...d.ai } });
const P2 = [1];
export default defineContent({
  monsters: [
    mb({ // 青冥·旋风双斧：转着追你，转完自己先晕。喊弟兄；他一死，全寨散伙
      id: 'mb_bandit', model: 'mb_bandit', base: 'bandit_blade', area: 'qingming_road', name: '大当家·过山响', title: '此山是我开', role: 'brute', surface: 'flesh', life: 1.2, damage: 1.6, power: { triggers: [{ on: 'hurt', do: [call('mob_gate', { unit: 'bandit_blade', n: 4, key: 'gang_rally' })] }] }, xp: 1, speed: 3.6, radius: 0.55, height: 1.95, mass: 4, tint: 0x8a3a24, glow: 0xffa040,
      skills: [
        { id: 'chief_whirl_spin', name: '旋风斧', range: [0, 8], cooldown: 11, initialCooldown: 3.5, heat: 3, windup: [call('bark', { key: 'chief_whirl' })], telegraph: { shape: circle(2.9) }, action: move('spin', 0.8, 3.6, [call('whirl', { r: 2.9, n: 9, gap: 0.32, coef: 0.42, knock: 0.8 })], { moveSpeed: 1.15, poise: true, also: [{ at: 3.75, do: [{ kind: 'status', to: 'self', id: 'dizzy', duration: 2.6 }] }] }) },
        { id: 'chief_chop', range: [0, 2.6], cooldown: 2.6, weight: 1.4, chain: [{ to: 'chief_chop_slam', chance: 0.7 }], telegraph: { shape: arc(3.2, 130) }, action: move('attack1', 0.6, 0.15, swing(3.2, 130, dmg(1, 'physical', { knock: 0.8 })), { lunge: { dist: 1, from: 0.35, to: 0.6 } }) },
        { id: 'chief_chop_slam', range: [0, 99], cooldown: 0, chainOnly: true, heat: 2, telegraph: { shape: circle(2.6), forward: 2.2, lethal: true }, action: move('attack2', 0.85, 0.9, [{ kind: 'strike', shape: circle(2.6), forward: 2.2, damage: dmg(1.9, 'physical', { knock: 2.4 }) }, fx('ground_slam', 2.6, undefined, { forward: 2.2 }), shake(0.45)]) },
        { id: 'chief_leap_pounce', range: [4, 11], cooldown: 8, initialCooldown: 1, lead: 0.25, action: move('leap', 0.4, 1.5, [blast(circle(2.7), 0.8, dmg(1.6, 'physical', { knock: 2 }), { anchor: 'aim', shake: 0.45, also: [fx('ground_slam', 2.7, undefined, { anchor: 'origin' })] }), { kind: 'leap', time: 0.8, height: 3.2, iframe: false }]) },
        { id: 'chief_gang_call', range: [0, 14], cooldown: 16, initialCooldown: 6, windup: [call('bark', { key: 'gang_rally' })], action: move('special', 0.8, 0.5, [call('summon_cap', { unit: 'bandit_blade', n: 4, max: 5, r: 6 }), fx('shout', 6, { color: 0xd0482a }), { kind: 'status', to: 'allies', radius: 12, id: 'gang_spirit' }]) },
      ],
      onDeath: [call('gang_rout')],
    }),
    mb({ // 荒祠·折纸：满地撒纸，纸落处站起新的纸人；纸人站在你身边久了越来越多。火一烧一片
      id: 'mb_papermaker', model: 'mb_papermaker', base: 'paper_doll', area: 'huangci_village', name: '纸扎匠·裘三', title: '还差一张纸', role: 'ranged', surface: 'flesh', life: 3.8, signs: [{ id: 'maker_fold_summon', after: 1.2 }, { id: 'maker_effigy', after: 1.5 }], damage: 2.9, power: { triggers: [{ on: 'hurt', do: [call('mob_gate', { unit: 'paper_doll', n: 7, r: 4.4, key: 'paper_shield' })] }] }, xp: 1, speed: 3.6, radius: 0.45, height: 1.85, mass: 3, tint: 0xe0d0b0, glow: 0xf0e0c0, resist: { fire: -0.25 }, ai: { brain: 'ranged', prefer: 5, flee: 2, strafe: 0.4 },
      skills: [
        { id: 'maker_fold_summon', name: '折人', range: [0, 14], cooldown: 6, initialCooldown: 0.8, weight: 5, action: move('special', 0.7, 0.8, [fx('paper_toss', 1), call('fold_dolls', { unit: 'paper_doll', n: 5, max: 12, r: 2.8, time: 1 })]) },
        { id: 'maker_scissor_bolt', name: '剪', range: [2, 12], cooldown: 4, chain: [{ to: 'maker_scissor_bolt2', chance: 0.7 }], action: move('attack1', 0.55, 0.15, [{ kind: 'projectile', visual: 'paper_blade', speed: 10, radius: 0.3, range: 14, count: 3, spread: 40, hitsOnce: true, damage: dmg(0.9) }]) },
        { id: 'maker_scissor_bolt2', range: [0, 99], cooldown: 0, chainOnly: true, action: move('attack2', 0.45, 0.6, [{ kind: 'projectile', visual: 'paper_blade', speed: 10, radius: 0.3, range: 14, count: 4, spread: 60, hitsOnce: true, damage: dmg(0.9) }]) },
        brace('maker_effigy', { name: '扎替身', r: 9, time: 2.8, coef: 2.6, cooldown: 13, initialCooldown: 4, weight: 8, heat: 3, then: [call('fold_dolls', { unit: 'paper_doll', n: 5, max: 12, r: 2.8, time: 1 })] }),
        // 贴身：大剪一合，剪完往后飘，落脚处撒纸
        { id: 'maker_snip', name: '裁', range: [0, 2.6], cooldown: 3.4, weight: 3, telegraph: { shape: arc(3.4, 110) }, action: move('attack2', 0.6, 0.7, [...swing(3.4, 110, dmg(1.3, 'physical', { knock: 1.2 }), 0xfff0d0), { kind: 'dash', distance: 4.5, time: 0.28, back: true, delay: 0.15 }]) },
        { id: 'maker_horse_charge', name: '纸马', range: [3, 14], cooldown: 6.5, initialCooldown: 2.5, weight: 1.6, heat: 2, action: move('cast_point', 0.4, 1.5, [-1, 0, 1].map((i) => blast(line(15, 2.1), 0.95, dmg(1.7, 'physical', { knock: 2.4 }), { delay: Math.abs(i) * 0.45, turn: i * 24, also: [fx('paper_horse', 1, { len: 15 }, { anchor: 'origin' })] }))) },
      ],
    }),
    mb({ // 古墓·列阵：点四名陶俑结阵护驾；长戟八方；半血后满场枪林
      id: 'mb_terracotta', model: 'mb_terracotta', base: 'terracotta_guard', area: 'zhenhun_tomb', name: '陶俑将军', title: '将军是我', role: 'shield', surface: 'pottery', life: 4, signs: [{ id: 'general_muster_call', after: 1.2 }, { id: 'general_spear_volley', after: 2.2 }], damage: 2.1, xp: 1, speed: 3, radius: 0.7, height: 2.2, mass: 8, tint: 0x9a5a38, glow: 0xffb060, armor: 0.2, immune: ['poison', 'fear'], deathStyle: 'shatter', shield: { arc: 130, reduce: 0.6, guard: 45 },
      skills: [
        { id: 'general_sweep', range: [0, 3.4], cooldown: 3.4, weight: 1.4, chain: [{ to: 'general_thrust', chance: 0.75 }], telegraph: { shape: arc(4.2, 150) }, action: move('attack1', 0.75, 0.2, [...swing(4.2, 150, dmg(1.2, 'physical', { knock: 1.4 })), { kind: 'status', to: 'self', id: 'shield_down', duration: 1.1 }]) },
        { id: 'general_thrust', range: [0, 99], cooldown: 0, chainOnly: true, heat: 2, telegraph: { shape: line(8, 1.5) }, action: move('thrust', 0.7, 0.9, [{ kind: 'dash', distance: 5.5, time: 0.2, width: 1.5, damage: dmg(1.6, 'physical', { knock: 1.6 }) }, fx('spear_line', 1, { len: 8, color: 0xffb060 }), { kind: 'status', to: 'self', id: 'shield_down', duration: 0.9 }]) },
        { id: 'general_muster_call', name: '列阵', range: [0, 14], cooldown: 20, initialCooldown: 3, action: move('special', 0.9, 0.7, [call('summon_cap', { unit: 'terracotta_guard', n: 4, max: 4, r: 3 }), fx('shout', 6, { color: 0xffb060 }), shake(0.3)]) },
        { id: 'general_quake_slam', name: '顿戟', range: [0, 8], cooldown: 10, initialCooldown: 6, heat: 2, action: move('cast_slam', 0.55, 1.9, [...spokes(4, 10, 1.7, 0.9, dmg(1.6, 'physical'), { shake: 0.3 }), ...spokes(4, 10, 1.7, 0.9, dmg(1.6, 'physical'), { offset: 45, delay: 0.75 }), { kind: 'status', to: 'self', id: 'shield_down', duration: 1.9 }]) },
        { id: 'general_spear_volley', name: '枪林', phases: P2, range: [0, 16], cooldown: 14, initialCooldown: 0, weight: 3, heat: 3, action: move('special', 0.6, 3, [call('stripes', { w: 3.4, time: 1.1, gap: 1, waves: 2, coef: 1.7, el: 'physical', across: false, fx: 'spear_row' })]) },
      ],
    }),
  ],
});
