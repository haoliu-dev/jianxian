import type { CharmDef } from '../types';
import { effs } from '../patch';
/** 体修十二个：普攻、战技、绝技、闪避各三，头一个白送。 */
export const MONK: readonly CharmDef[] = [
  { id: 'dimai', cls: 'monk', key: 'primary', name: '地脉', base: true, icon: 'mo_palm', tag: '清怪', text: '第三拳裂开一道地缝，里面一直冒火',
    power: (k) => ({ skills: [{ skill: 'mo_fist', apply: (s) => { s.stages[s.stages.length - 1]?.timeline[0]?.do.push({ kind: 'zone', visual: 'fissure', anchor: 'self', shape: { kind: 'line', len: 6, width: 2.2 }, duration: 3, interval: 0.5, maxActive: 3, damage: { coef: 0.22 * k, element: 'fire', weight: 'light' } }); } }] }) },
  { id: 'qinlong', cls: 'monk', key: 'primary', name: '擒龙', icon: 'mo_drag', tag: '聚怪', text: '每第三拳把六米内的怪扯到面前',
    power: (k) => ({ skills: [{ skill: 'mo_fist', apply: (s) => { const g = s.stages[s.stages.length - 1]; if (!g) return; g.timeline.unshift({ at: 0.06, do: [{ kind: 'fx', id: 'charm_gather', scale: 6, forward: 1 }, { kind: 'knock', shape: { kind: 'circle', r: 6 }, dist: 4.5, dir: 'toward' }, { kind: 'strike', shape: { kind: 'circle', r: 6 }, damage: { coef: 0.75 * k, element: 'physical', weight: 'light', knock: 0 } }] }); } }] }) },
  { id: 'xuesha', cls: 'monk', key: 'primary', name: '血煞', icon: 'blood', tag: '残血', text: '气血越低拳越重，第三拳溅出一道血浪',
    power: (k) => ({ dynamic: [{ per: 'missingLife', max: 1, mod: { stat: 'tag:primary', value: 1.6 * k } }], skills: [{ skill: 'mo_fist', apply: (s) => { s.stages[s.stages.length - 1]?.timeline[0]?.do.push({ kind: 'fx', id: 'charm_blood', scale: 6 }, { kind: 'strike', shape: { kind: 'arc', r: 6, angle: 140 }, damage: { coef: 0.7 * k, element: 'physical', weight: 'medium', knock: 0.5 } }); } }] }) },

  { id: 'mingwang', cls: 'monk', key: 'core', name: '明王', base: true, icon: 'mo_iron', tag: '被围', text: '金身期间每秒震一次四周，挨打越多震得越狠',
    power: (k) => ({ triggers: [{ on: 'interval', every: 1, if: { selfStatus: 'mo_iron' }, do: [{ kind: 'call', fn: 'charm_mingwang', args: { coef: 1.5 * k, r: 5 } }] }, /* 法相不开金身，整段都算 */ { on: 'interval', every: 1, if: { selfStatus: 'form_avatar' }, do: [{ kind: 'call', fn: 'charm_mingwang', args: { coef: 1.5 * k, r: 7 } }] }] }) },
  { id: 'baina', cls: 'monk', key: 'core', name: '百衲', icon: 'guard', tag: '保命', text: '金身收起时炸开金光，留一层护盾',
    power: (k) => ({ triggers: [{ on: 'release', do: [{ kind: 'fx', id: 'charm_patch', anchor: 'self', scale: 6 }, { kind: 'strike', anchor: 'self', shape: { kind: 'circle', r: 6 }, damage: { coef: 3 * k, element: 'holy', weight: 'heavy', knock: 1 } }, { kind: 'shield', pct: 0.1 * k, duration: 6 }] }] }) },
  { id: 'shihou', cls: 'monk', key: 'core', name: '狮吼', icon: 'roar', tag: '打头目', text: '开金身时一声吼，听见的四秒内多挨两成伤',
    power: (k) => ({ triggers: [{ on: 'cast', if: { tag: 'core' }, do: [{ kind: 'fx', id: 'lion_roar', anchor: 'self', scale: 8 }, { kind: 'status', to: 'enemies', anchor: 'self', radius: 8, id: 'charm_shihou', duration: 4, stacks: Math.round(20 * k) }] }] }) },

  { id: 'sankou', cls: 'monk', key: 'ultimate', name: '三叩', base: true, icon: 'mo_quake', tag: '清怪', text: '砸下之后，地面再震两次',
    power: (k) => ({ skills: [{ skill: 'mo_quell', apply: (s) => { for (const l of effs(s, 'leap')) for (const delay of [0.55, 1.1]) (l.onLand ??= []).push({ kind: 'fx', id: 'ground_slam', scale: 7, delay }, { kind: 'strike', delay, shape: { kind: 'circle', r: 7 }, damage: { coef: 3.6 * k, element: 'holy', weight: 'heavy', knock: 0.6, up: 0.4 } }, { kind: 'shake', strength: 0.35, delay }); } }] }) },
  { id: 'fumo', cls: 'monk', key: 'ultimate', name: '伏魔', icon: 'mountain', tag: '打一路', text: '落地裂出三道地缝，向前一路掀翻',
    power: (k) => ({ skills: [{ skill: 'mo_quell', apply: (s) => { for (const l of effs(s, 'leap')) for (const turn of [-30, 0, 30]) (l.onLand ??= []).push({ kind: 'fx', id: 'quake_line', scale: 11, turn, delay: 0.12 }, { kind: 'strike', delay: 0.12, turn, share: 'fumo', shape: { kind: 'line', len: 11, width: 2.6 }, damage: { coef: 6.5 * k, element: 'physical', weight: 'heavy', knock: 1, up: 1 } }); } }] }) },
  { id: 'duzun', cls: 'monk', key: 'ultimate', name: '独尊', icon: 'mo_avatar', tag: '打头目', text: '只剩一个敌人时，落地后天上再砸下一记',
    power: (k) => ({ skills: [{ skill: 'mo_quell', apply: (s) => { const big = Math.max(0, ...effs(s, 'strike').map((e) => e.damage.coef)); for (const l of effs(s, 'leap')) (l.onLand ??= []).push({ kind: 'call', fn: 'charm_alone', delay: 0.5, args: { r: 9, coef: big * 0.3 * k } }); } }] }) },

  { id: 'pozhen', cls: 'monk', key: 'mobility', name: '破阵', base: true, icon: 'mo_charge', tag: '控场', text: '冲到头再震一次地，把撞上的全掀起来',
    power: (k) => ({ skills: [{ skill: 'mo_charge', apply: (s) => { for (const d of effs(s, 'dash')) (d.onEnd ??= []).push({ kind: 'fx', id: 'ground_slam', anchor: 'origin', scale: 3.5 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 3.5 }, damage: { coef: 2 * k, element: 'physical', weight: 'heavy', knock: 1, up: 0.8 } }, { kind: 'shake', strength: 0.25 }); } }] }) },
  { id: 'xiangmo', cls: 'monk', key: 'mobility', name: '降魔', icon: 'fist', tag: '爆发', text: '每撞中一个亮一枚金印，随战技一起砸出去',
    power: (k) => ({ triggers: [{ on: 'hit', if: { tag: 'mobility' }, do: [{ kind: 'call', fn: 'it_buff', args: { status: 'charm_xiangmo', stat: 'tag:core', value: 0.08 * k } }] }, { on: 'release', do: [{ kind: 'call', fn: 'charm_seals' }] }] }) },
  { id: 'huanbao', cls: 'monk', key: 'mobility', name: '还报', icon: 'hourglass', tag: '清怪', text: '两秒后起点再炸一次，那时怪越多越重',
    power: (k) => ({ triggers: [{ on: 'cast', if: { tag: 'mobility' }, do: [{ kind: 'call', fn: 'charm_repay', args: { r: 5, base: 1.2 * k, per: 0.35 * k, max: 4.5 * k } }] }] }) },
];
