import { defineContent } from '../../types';
import { arc, call, circle, dmg, fx, hitAt, hitSelf, line, march, move, rain, shake, swing, tele } from '../../monsterkit';
/**
 * 幕二六种妖怪（GDD §12）。每种一个「讲给朋友听」的瞬间：
 * 竹妖倒成多米诺 / 青蛇女的满弓箭能劈回去 / 金蟾把你吞了，从肚里杀出来 / 蟹将军翻个底朝天当石头踢 / 灯蛾扑火自焚 / 锦鲤跃在半空被砍中就躺在岸上扑腾。
 */
/** 半空被砍下来的，落点没有水花也不伤人 */
const LEAPING = { notSelfStatus: 'flopping' };
export default defineContent({
  monsters: [
    { // 杂兵：死后竹身朝受力方向倒下，砸倒一溜；砸到的竹妖接着倒
      id: 'bamboo_fiend', name: '竹妖', act: 2, role: 'trash', surface: 'wood', life: 1.9, damage: 1.25, xp: 1.2, speed: 3.2, radius: 0.4, height: 2.3, mass: 1, poise: 14, tint: 0x5a8a3a, resist: { fire: -0.4, poison: 0.4 }, corpse: false,
      ai: { brain: 'melee', aggro: 12 }, lore: '一座山的竹子是一条根。你砍一棵，整座山都知道是你。',
      skills: [
        { id: 'bamboo_whip', range: [0, 2], cooldown: 1.9, action: move('attack1', 0.55, 0.45, [hitSelf(arc(2.6, 110), dmg(1, 'physical', { knock: 0.6 })), fx('claw_arc', 2.6, { angle: 110, color: 0xa8e070 })]) },
        { id: 'bamboo_root', range: [3, 9], cooldown: 7, initialCooldown: 1.5, action: move('special', 0.5, 1.1, march(0.95, 5, 1.7, 0.16, 0.7, dmg(1.1, 'physical', { knock: 0.3 }), { from: 1.6, also: [fx('bamboo_spike', 0.95, undefined, { anchor: 'origin' })] })) },
      ],
      onDeath: [call('bamboo_fall', { len: 6, width: 1.7, pct: 0.45 })],
    },
    { // 远程：拉满弓放一支大箭，箭能被打回去；贴近了先想着走
      id: 'snake_archer', name: '青蛇女', act: 2, role: 'ranged', surface: 'flesh', life: 1.9, damage: 1.4, xp: 1.8, speed: 3.6, radius: 0.42, height: 1.8, mass: 1, poise: 14, tint: 0x3a8a6a, resist: { poison: 0.6 },
      ai: { brain: 'ranged', aggro: 15, prefer: 9, flee: 4, strafe: 0.35 }, lore: '学人走路学了一百年，学得太好，如今回去游水，姐妹都笑她扭捏。',
      skills: [
        { id: 'snake_draw_arrow', range: [4, 14], cooldown: 3.6, initialCooldown: 0.8, token: 'ranged', lockBefore: 0.3, telegraph: { shape: line(14, 0.7) }, windup: [fx('bow_draw', 1, { time: 1.05 }, { attach: true })], action: move('attack1', 1.05, 0.7, [call('snake_shoot', { speed: 10.5, len: 16 })]) },
        { id: 'snake_tail', range: [0, 2], cooldown: 4, telegraph: { shape: arc(2.8, 200) }, action: move('attack2', 0.5, 0.35, [...swing(2.8, 200, dmg(0.8, 'physical', { knock: 1.6 }), 0x60d0a0), { kind: 'dash', distance: 4.6, time: 0.35, back: true, delay: 0.12 }]) },
      ],
    },
    { // 箭：真的飞在场上，谁的招式都能打中它
      id: 'snake_arrow', name: '蛇牙箭', act: 0, role: 'minion', surface: 'wood', deathStyle: 'burst', life: 0.02, damage: 1.15, xp: 0, speed: 0, radius: 0.5, height: 1.1, mass: 999, poise: 999, corpse: false, immune: ['cc', 'poison', 'burn'], dropMult: 0,
      ai: { brain: 'inert', aggro: 40 }, skills: [], onDeath: [call('arrow_return', { pct: 0.75, elite: 0.05 })],
    },
    { // 巨力：长舌卷人吞下肚——在肚里照样能砍，砍疼了连人带钱一起吐
      id: 'gold_toad', name: '金蟾', act: 2, role: 'brute', surface: 'fur', life: 11, damage: 1.45, xp: 5, speed: 2.4, radius: 1, height: 1.7, mass: 5, poise: 80, tint: 0xc89a30, glow: 0xffc850, armor: 0.15, resist: { poison: 0.7 }, immune: ['poison'],
      ai: { brain: 'brute', aggro: 13 }, lore: '吐钱给人花是积德，它也确实吐。只是从不说钱是哪儿来的。',
      skills: [
        { id: 'toad_tongue_grab', range: [1.2, 7.5], cooldown: 8, initialCooldown: 0.3, weight: 2, if: { notSelfStatus: 'belly_full' }, lockBefore: 0.3, telegraph: { shape: line(8.5, 1.1), lethal: true }, windup: [fx('toad_gape', 1, { time: 0.95 }, { attach: true })], action: move('attack1', 0.95, 1.1, [fx('toad_tongue', 1, { len: 8.5 }), { kind: 'strike', shape: line(8.5, 1.1), damage: dmg(0.5, 'physical', { knock: 0 }), onHit: [call('toad_swallow', { time: 3.2 })] }], { poise: true }) },
        { id: 'toad_coin_rain', range: [2, 12], cooldown: 6.5, initialCooldown: 3, if: { notSelfStatus: 'belly_full' }, action: move('special', 0.6, 1.4, [rain(1.35, 6, 3.6, 0.18, 0.9, dmg(0.9, 'poison'), { seek: 0.35, also: [fx('coin_drop', 1, undefined, { anchor: 'origin' }), { kind: 'zone', visual: 'toad_pool', anchor: 'origin', shape: circle(1.25), duration: 2.8, interval: 0.5, arm: 0.25, damage: dmg(0.22, 'poison', { stagger: 0 }) }] })]) },
        { id: 'toad_stomp', range: [0, 2.2], cooldown: 3.6, if: { notSelfStatus: 'belly_full' }, telegraph: { shape: circle(2.8) }, action: move('attack2', 0.75, 0.8, [hitSelf(circle(2.8), dmg(1.2, 'physical', { knock: 2 })), fx('ground_slam', 2.8), shake(0.3)], { poise: true }) },
      ],
      onDeath: [call('toad_spit', { dead: true })],
    },
    { // 盾卫：钳子挡正面；破防不碎盾，而是翻个底朝天——挨一下滑一段，撞谁谁倒
      id: 'crab_general', name: '蟹将军', act: 2, role: 'shield', surface: 'chitin', life: 4.2, damage: 1.35, xp: 3.2, speed: 3, radius: 0.75, height: 1.5, mass: 3.4, poise: 60, tint: 0xb04a38, armor: 0.25, resist: { cold: 0.3 },
      shield: { arc: 170, reduce: 0.8, guard: 62, broken: 'flipped' }, ai: { brain: 'sidle', aggro: 12 }, lore: '龙宫没了，军衔还在。自己给自己升过三回，没有人反对。',
      skills: [
        { id: 'crab_pinch', range: [0, 1.9], cooldown: 2.8, telegraph: { shape: arc(2.9, 100) }, action: move('attack1', 0.7, 0.8, [...swing(2.9, 100, dmg(1.35, 'physical', { knock: 1.6 }), 0xffa080), { kind: 'status', to: 'self', id: 'shield_down', duration: 0.7 }]) },
        { id: 'crab_scuttle_charge', range: [3, 8], cooldown: 7, initialCooldown: 2, telegraph: { shape: line(8, 1.7) }, action: move('special', 0.8, 0.8, [{ kind: 'dash', distance: 8, time: 0.5, width: 1.7, damage: dmg(1.3, 'physical', { knock: 2.4 }), trail: { every: 1.2, do: [fx('dust_puff', 1, undefined, { anchor: 'origin' })] } }], { poise: true }) },
      ],
    },
    { // 蜂群：见亮就扑。死了自己也烧成一团亮——剩下的又扑上来
      id: 'moth_spirit', name: '灯蛾妖', act: 2, role: 'trash', surface: 'chitin', life: 0.75, damage: 0.95, xp: 0.6, speed: 4.6, radius: 0.34, height: 1, mass: 0.5, poise: 5, fly: 1, tint: 0xb890c8, glow: 0xd8a0ff, resist: { fire: -0.6 }, deathStyle: 'burst', corpse: false,
      ai: { brain: 'moth', aggro: 14 }, lore: '沉水城的灯一盏一盏灭了，它们没处去，便把每一点亮都当成旧相识。',
      skills: [{ id: 'moth_dive', range: [0.8, 4], cooldown: 2.6, initialCooldown: 0.5, action: move('attack1', 0.45, 0.45, [{ kind: 'dash', distance: 4.2, time: 0.3, width: 0.9, stopOnHit: true, damage: dmg(1, 'physical') }, fx('moth_dust', 1)]) }],
      onDeath: [call('moth_kindle', { r: 1.1, time: 1.7, chance: 0.6 })],
    },
    { // 刺客：水下只见影子，跃出来压人；半空中挨一刀，就掉在岸上扑腾
      id: 'koi_spirit', name: '锦鲤妖', act: 2, role: 'assassin', surface: 'fur', life: 2.4, damage: 1.5, xp: 2, speed: 4.4, radius: 0.5, height: 1.5, mass: 1.2, poise: 20, tint: 0xf06038, glow: 0xffa060, resist: { cold: 0.4, lightning: -0.4 },
      power: { triggers: [{ on: 'hurt', if: { selfStatus: 'koi_airborne' }, do: [call('koi_beach', { time: 3.4 })] }] },
      ai: { brain: 'koi', aggro: 13 }, lore: '全城的人往池里扔铜钱，求它保佑。它都答应了，后来城沉了。',
      skills: [
        { id: 'koi_leap', range: [0, 7], cooldown: 5, initialCooldown: 1.2, if: { selfStatus: 'koi_diving' }, lead: 0.2, action: move('leap', 0.45, 0.9, [call('koi_surface'), tele(circle(1.9), 0.95, [{ ...hitAt(circle(1.9), dmg(1.5, 'cold', { knock: 1.8 })), if: LEAPING }, { ...fx('koi_splash', 1.9, undefined, { anchor: 'origin' }), if: LEAPING }], { anchor: 'aim' }), { kind: 'status', to: 'self', id: 'koi_airborne', duration: 1.05 }, { kind: 'leap', time: 0.95, height: 2.7, iframe: false }], { poise: true }) },
        { id: 'koi_tail', range: [0, 1.7], cooldown: 1.8, if: { notSelfStatus: 'koi_diving' }, action: move('attack1', 0.5, 0.45, [hitSelf(arc(2.3, 140), dmg(0.9, 'physical', { knock: 1 })), fx('claw_arc', 2.3, { angle: 140, color: 0xffb080 })]) },
      ],
    },
  ],
  statuses: [
    { id: 'wine_courage', name: '酒壮胆', desc: '每杯伤害提高 15%，至多三杯', kind: 'buff', duration: 14, stacking: 'stack', maxStacks: 3, power: { mods: [{ stat: 'damage', value: 0.15 }] }, fx: 'wine_courage' },
    { id: 'nine_guard', name: '九首护身', desc: '有头醒着，母身受到的伤害降低 75%', kind: 'buff', duration: 0.3, power: { mods: [{ stat: 'damageReduction', value: 0.75 }] }, fx: 'nine_guard' },
    { id: 'nine_open', name: '无首', desc: '没有头护着，受到的伤害提高 25%', kind: 'debuff', duration: 0.3, vulnerable: 0.25, fx: 'winded', tint: 0xffc46a },
    { id: 'swallowed', name: '吞下肚', desc: '困在金蟾肚里。砍疼它就能出来', kind: 'debuff', cc: 'root', duration: 0.3, power: { flags: { swallowed: 1 } } },
    { id: 'toad_slime', name: '一身黏液', desc: '金蟾嫌腥，暂时不会再吞你', kind: 'buff', duration: 14 },
    { id: 'belly_full', name: '鼓肚', desc: '肚里有人', kind: 'buff', duration: 4, power: { flags: { noShield: 1 }, triggers: [{ on: 'interval', every: 0.05, do: [call('toad_hold', { pct: 0.13, elite: 0.05 })] }] }, fx: 'belly_full', hidden: true },
    { id: 'retching', name: '反胃', desc: '动弹不得，受到的伤害提高 50%', kind: 'cc', cc: 'stun', duration: 3, vulnerable: 0.5, fx: 'winded', tint: 0x9ac040 },
    { id: 'flipped', name: '翻了个', desc: '八脚朝天，受到的伤害提高 50%；挨打会滑出去撞人', kind: 'cc', cc: 'stun', duration: 4.2, vulnerable: 0.5, power: { flags: { noShield: 1, flipped: 1 }, triggers: [{ on: 'hurt', icd: 0.45, do: [call('crab_slide', { dist: 6, pct: 0.4 })] }] }, fx: 'flipped' },
    { id: 'koi_diving', name: '潜水', desc: '水下只见影子', kind: 'buff', duration: 1e6, power: { mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.4 }] }, hidden: true },
    { id: 'koi_airborne', name: '跃空', desc: '这时砍中它，它就掉在岸上', kind: 'buff', duration: 1, fx: 'koi_airborne', hidden: true },
    { id: 'flopping', name: '离水', desc: '在岸上扑腾，受到的伤害提高 60%', kind: 'cc', cc: 'stun', duration: 3.4, vulnerable: 0.6, power: { flags: { flopping: 1 } }, fx: 'flopping' },
  ],
});
