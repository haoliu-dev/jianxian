import { defineContent, type BossDef, type Effect, type MonsterSkillDef } from '../../types';
import { arc, blast, brace, call, circle, dmg, donut, fx, line, move, rain, shake, spokes, swing } from '../../monsterkit';
/**
 * 终幕首领·无相。三张脸，一张一问，都是前头怪教过的：
 * 一形「空袍」——敕令：玉玺追着你砸，砸完立在地上。打碎一方，它飞回去砸主人；放着不管，自己会炸。
 * 二形「无面」——借面：怒面贴身追砍(躲开)，笑面外圈尽是火(往里走)，悲面泪雨追人(别停步)。打空韧性碎一张脸，三张全碎，大破绽。
 * 每个主机制头一回只来一样、慢一拍、下手轻(编号 0 的招)，认得了才上全套；倒下重来不必再学。
 * 三形「你的脸」——照你刚才的三招原样还你。它学你的绝技，却没攒你的势：那一招放完，它自己先空了。余烬漫天时只有灯下能站。
 */
const TELL = (time: number) => [fx('heavy_tell', 1, { time }, { attach: true })];
const fresh = (id: string) => ({ notSelfStatus: `wx_known_${id}` }), knows = (id: string) => ({ selfStatus: `wx_known_${id}` });
const learn = (id: string, text: string) => call('wx_know', { id, text });
const face = (id: 'rage' | 'laugh' | 'grief', name: string, to: string): MonsterSkillDef => ({ id: `wx_borrow_${id}`, name, phases: [1], range: [0, 20], cooldown: 8, initialCooldown: 0.5, weight: 3, if: { notSelfStatus: `wx_lost_${id}` }, chain: [{ to: `wx_${id}0`, if: fresh(id) }, { to }], windup: [call('wx_wear', { face: id })], action: move('special', 1.15, 0.2, [fx('wx_mask_on', 1, { face: id })]) });
/** 血红双圈的大招没躲开、也没护住：伤得重，还有一阵喝不了药。小招不带 */
const same = (l: Effect[]): Effect[] => l, branded = (l: Effect[]): Effect[] => l.map((e) => (e.kind === 'strike' ? { ...e, onHit: [...(e.onHit ?? []), call('wx_brand')] } : e));
const chained = { range: [0, 99] as [number, number], cooldown: 0, chainOnly: true };
const S: MonsterSkillDef[] = [
  // ── 通用近身 ──
  { id: 'wx_palm', name: '赐座', phases: [0, 1], range: [0, 3.8], cooldown: 3, weight: 2, chain: [{ to: 'wx_palm_back', chance: 0.75 }], telegraph: { shape: arc(4.4, 130) }, action: move('attack1', 0.8, 0.25, swing(4.4, 130, dmg(0.8, 'holy', { knock: 0.9 }), 0xffd890), { lunge: { dist: 1.4, from: 0.45, to: 0.8 } }) },
  { id: 'wx_palm_back', name: '赐座', ...chained, telegraph: { shape: arc(4.4, 130) }, action: move('attack2', 0.6, 0.9, swing(4.4, 130, dmg(0.8, 'holy', { knock: 1.4 }), 0xffd890, 1), { lunge: { dist: 1.4, from: 0.25, to: 0.6 } }) },
  // 三形都用：把满场的烬吸回身上。幕一教过的蓄势——普攻敲不动，范围招、绝技一记打散，护身也顶得住；放着不管，又疼、又补他的血
  brace('wx_draw', { name: '纳火', if: knows('decree'), r: 15.5, time: 3, coef: 4.6, el: 'fire', cooldown: 21, initialCooldown: 8, weight: 9, heat: 3, tail: 1, then: [call('wx_brand'), call('reap_feed', { pct: 0.12, text: '他把满场的火收回去，补了气血' })] }),
  // ── 一形 ──
  { id: 'wx_decree0', name: '敕令', phases: [0], if: fresh('decree'), range: [0, 20], cooldown: 999, initialCooldown: 0, weight: 60, heat: 1, windup: TELL(1.3), action: move('cast_slam', 1.2, 5.2, [call('wx_decree', { n: 1, gap: 0, time: 1.7, r: 3, coef: 1.8, hold: 11 }), learn('decree', '')]) },
  { id: 'wx_decree', name: '敕令', phases: [0], if: knows('decree'), range: [0, 20], cooldown: 13, initialCooldown: 9, weight: 5, heat: 2, windup: TELL(1), action: move('cast_slam', 0.9, 3.3, [call('wx_decree', { n: 3, gap: 0.95, time: 1.1, r: 3, coef: 3.4, brand: 1 })]) },
  { id: 'wx_gaze', name: '垂视', phases: [0], if: knows('decree'), range: [0, 16], cooldown: 9, initialCooldown: 4, heat: 2, action: move('cast_up', 0.6, 2.1, [...spokes(4, 15, 2.2, 0.95, dmg(1.5, 'holy', { knock: 0.6 }), { shake: 0.25 }), ...spokes(4, 15, 2.2, 0.95, dmg(1.5, 'holy', { knock: 0.6 }), { offset: 45, delay: 0.85 })]) },
  { id: 'wx_slips', name: '批红', phases: [0, 1], if: knows('decree'), range: [3, 18], cooldown: 6, weight: 1.3, action: move('cast_point', 0.55, 1.3, [0, 1].map((i) => ({ kind: 'projectile' as const, visual: 'wx_slip', delay: i * 0.5, speed: 8.5, radius: 0.32, range: 18, count: 5 + i, spread: 62 + i * 12, hitsOnce: true, damage: dmg(0.65, 'fire') }))) },
  // ── 二形：戴哪张脸，打哪一套 ──
  face('rage', '借·怒', 'wx_rage1'), face('laugh', '借·笑', 'wx_laugh1'), face('grief', '借·悲', 'wx_grief1'),
  { id: 'wx_rage0', name: '怒', ...chained, windup: [learn('rage', '戴哪张脸，便是哪套打法。打空韧性，脸就碎')], heat: 1, lockBefore: 0.4, telegraph: { shape: arc(5, 140) }, action: move('attack1', 1.5, 2.2, [...swing(5, 140, dmg(1.3, 'physical', { knock: 1.6 }), 0x7090ff)], { lunge: { dist: 3, from: 0.2, to: 0.8 } }) },
  { id: 'wx_laugh0', name: '笑', ...chained, heat: 1, action: move('cast_up', 0.7, 3.6, [fx('wx_safe', 3.6, { time: 2 }), { ...blast(donut(3.6, 15), 2, dmg(1.8, 'fire', { knock: 0 }), { anchor: 'self', shake: 0.45 }), if: { notSelfStatus: 'exposed' } }, learn('laugh', '')]) },
  { id: 'wx_grief0', name: '悲', ...chained, heat: 1, action: move('channel', 0.7, 4.4, [{ ...rain(1.7, 4, 0.4, 0.85, 1.15, dmg(1.1, 'cold'), { seek: 1 }), if: { notSelfStatus: 'exposed' } }, learn('grief', '')]) },
  ...[1, 2, 3].map((i): MonsterSkillDef => ({ id: `wx_rage${i}`, name: '怒', ...chained, ...(i < 3 ? { chain: [{ to: `wx_rage${i + 1}` }] } : { heat: 2 }), lockBefore: 0.28, telegraph: { shape: arc(i === 3 ? 6 : 5, i === 3 ? 180 : 120), lethal: i === 3 }, action: move(i & 1 ? 'attack1' : 'attack2', i === 3 ? 1.05 : 0.7, i === 3 ? 1.4 : 0.15, [...(i === 3 ? branded : same)(swing(i === 3 ? 6 : 5, i === 3 ? 180 : 120, dmg(i === 3 ? 4 : 1.1, 'physical', { knock: 1.6 }), 0x7090ff, i & 1)), ...(i === 3 ? [shake(0.45)] : [])], { lunge: { dist: 3.6, from: 0.2, to: 0.6 } }) })),
  { id: 'wx_laugh1', name: '笑', ...chained, heat: 3, action: move('cast_up', 0.55, 3.1, [blast(donut(3.6, 15), 1.25, dmg(3.6, 'fire', { knock: 0 }), { anchor: 'self', lethal: true, shake: 0.45, also: [call('wx_brand')] }), blast(circle(3.6), 0.95, dmg(1.6, 'fire', { knock: 2.4 }), { anchor: 'self', delay: 1.35, shake: 0.35 }), blast(donut(3.6, 15), 1.05, dmg(3.6, 'fire', { knock: 0 }), { anchor: 'self', delay: 2.35, lethal: true, shake: 0.45, also: [call('wx_brand')] })].map((e) => ({ ...e, if: { notSelfStatus: 'exposed' } }))) },
  { id: 'wx_grief1', name: '悲', ...chained, heat: 3, action: move('channel', 0.5, 3.4, [{ ...rain(1.7, 7, 0.4, 0.42, 0.8, dmg(1.5, 'cold'), { seek: 1, also: [{ kind: 'zone', visual: 'wx_tears', anchor: 'origin', shape: circle(1.6), duration: 4, interval: 0.5, arm: 0.2, damage: dmg(0.22, 'cold', { stagger: 0, knock: 0 }) }] }), if: { notSelfStatus: 'exposed' } }, { ...rain(1.6, 9, 9, 0.3, 0.95, dmg(1.3, 'cold'), { seek: 0 }), if: { notSelfStatus: 'exposed' } }]) },
  // ── 三形：你的脸 ──
  { id: 'wx_echo0', name: '照你', phases: [2], if: fresh('echo'), range: [0, 18], cooldown: 999, initialCooldown: 0, weight: 60, heat: 1, windup: [call('wx_echo', { i: 3, time: 1.8 }), learn('echo', '你方才那一招，它照着还你')], action: move('attack1', 1.8, 2, [fx('mirror_split', 1)]) },
  // 第四招只在主角把心火全留下时才有：再还一遍你最后按的那个键
  ...[1, 2, 3, 4].map((i): MonsterSkillDef => ({ id: `wx_echo${i}`, name: '照你', phases: [2], if: knows('echo'), range: [0, 18], cooldown: i === 1 ? 5 : 0, initialCooldown: 0.4, weight: 4, ...(i > 1 ? { chainOnly: true } : {}), ...(i < 3 ? { chain: [{ to: `wx_echo${i + 1}` }] } : i === 3 ? { heat: 2, chain: [{ to: 'wx_echo4', if: { selfStatus: 'wx_fed' } }] } : {}), windup: [call('wx_echo', { i, time: 1 })], action: move(i % 2 ? 'attack1' : 'attack2', 1, i === 3 ? 1.1 : i === 4 ? 1.1 : 0.3, [fx('mirror_split', 1)]) })),
  { id: 'wx_step', name: '身后', phases: [2], if: knows('echo'), range: [4, 18], cooldown: 7, initialCooldown: 2, weight: 2, action: move('attack1', 1.2, 0.8, [...swing(4.6, 170, dmg(1.5, 'physical', { knock: 1.6 }), 0xffa060)], { also: [] }), windup: [{ kind: 'blink', range: 14, to: 'behindTarget', delay: 0.25 }], telegraph: { shape: arc(4.6, 170) }, lockBefore: 0.35 },
  { id: 'wx_ember0', name: '余烬', phases: [2], if: { ...fresh('ember'), ...knows('echo') }, range: [0, 20], cooldown: 999, initialCooldown: 0, weight: 60, heat: 2, windup: [...TELL(1.4), learn('ember', '满场皆火，灯下能站')], action: move('cast_up', 1, 5.4, [call('to_center', { time: 0.7 }), call('wx_ember', { time: 4.6, r: 3.2, coef: 2.2, one: 1 })], { poise: true }) },
  { id: 'wx_ember', name: '余烬', phases: [2], if: knows('ember'), range: [0, 20], cooldown: 21, initialCooldown: 5, weight: 9, heat: 3, windup: TELL(1.2), action: move('cast_up', 0.8, 7.6, [call('to_center', { time: 0.7 }), call('wx_ember', { time: 3.1, r: 2.7, coef: 5, brand: 1 })], { poise: true }) },
];
const WX: BossDef = {
  id: 'boss_wuxiang', name: '无相·天帝残躯', title: '羊倌', act: 3, role: 'boss', surface: 'husk', life: 1400, damage: 2.1, xp: 60, armor: 0.25, speed: 3.3, radius: 0.85, height: 3.2, mass: 999, poise: 999, tint: 0xe8c878, glow: 0xffc860, immune: ['cc'], resist: { holy: 0.2 },
  ai: { brain: 'boss', aggro: 15, leash: 999 }, gap: [0.5, 0.95], rest: { heat: 7, time: 2.8 }, arena: 'wx_arena', arenaR: 15, enrage: 480, music: 'boss3', intro: { time: 4.4 }, lore: '烧他的那把火是他自己要的。', drops: { guaranteed: 3 },
  phases: [
    { at: 1, name: '空袍' },
    { at: 0.67, name: '无面', transition: { time: 3, anim: 'cast_up' }, onEnter: [call('wx_breath')] },
    { at: 0.34, name: '你的脸', transition: { time: 3, anim: 'cast_up' }, onEnter: [call('wx_breath')], power: { mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.06 }] } },
  ],
  skills: S,
};
const worn = (id: string, name: string, desc: string) => ({ id: `wx_face_${id}`, name, desc, kind: 'buff' as const, duration: 9, fx: `wx_face_${id}` });
const lost = (id: string, name: string) => ({ id: `wx_lost_${id}`, name, desc: '这张脸碎了', kind: 'debuff' as const, duration: 1e6, hidden: true });
export default defineContent({
  monsters: [{ // 玉玺：立在地上的实物。谁的招式都能打中它，碎了就飞回去砸主人
    id: 'wx_seal', name: '玉玺', act: 0, role: 'minion', surface: 'pottery', deathStyle: 'burst', life: 1.5, damage: 1, xp: 0, speed: 0, radius: 0.85, height: 1.6, mass: 999, poise: 999, corpse: false, immune: ['cc', 'poison', 'burn'], dropMult: 0, ai: { brain: 'inert', aggro: 40 }, skills: [], onDeath: [call('wx_seal_return', { pct: 0.012, poise: 0.36 })],
  }],
  // 烬渊守关：打到这里的人都见过它，教学招一概跳过
  bosses: [WX, { ...WX, id: 'rg_wuxiang', base: 'boss_wuxiang', quiet: true, name: '烬中影·无相', title: '还没认出自己', model: 'boss_wuxiang', life: 260, damage: 1.2, xp: 40, intro: { time: 1.6 }, enrage: 240, drops: { guaranteed: 1 } }],
  statuses: [
    { id: 'wx_half', name: '分了一半', desc: '一半心火在灯里：气血上限少一成，殿里那盏灯踩上能续命', kind: 'debuff', duration: 2, power: { mods: [{ stat: 'maxLife', kind: 'more', value: -0.1 }] } },
    { id: 'wx_keen', name: '心火全留', desc: '伤害加一成；头一波火海少一盏灯，「照你」多一招', kind: 'buff', duration: 2, power: { mods: [{ stat: 'weaponDamage', kind: 'more', value: 0.1 }] }, fx: 'buff_red' },
    { id: 'wx_fed', name: '照得更亮', desc: '', kind: 'buff', duration: 2, hidden: true },
    { id: 'wx_brand', name: '天火入喉', desc: '暂时喝不了药。血红双圈要躲开，或开护身挡下', kind: 'debuff', duration: 10, fx: 'burn' }, worn('rage', '怒面', '贴身追砍。躲开三下再还手'), worn('laugh', '笑面', '外圈尽是火。往它身边走'), worn('grief', '悲面', '泪雨追人。别停步'), lost('rage', '怒面已碎'), lost('laugh', '笑面已碎'), lost('grief', '悲面已碎'), ...['decree', 'rage', 'laugh', 'grief', 'echo', 'ember'].map((id) => ({ id: `wx_known_${id}`, name: '识破', desc: '这一招你见过了', kind: 'buff' as const, duration: 1e6, hidden: true }))],
});
