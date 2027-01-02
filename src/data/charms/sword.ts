import type { CharmDef, SkillDef } from '../types';
import { append, effs } from '../patch';
/** 让移形的残影多留四秒，别的键才用得上它。两张都认残影的特效同戴时只留一个影子 */
const linger = (s: SkillDef): void => { if (!effs(s, 'zone').some((z) => z.tag === 'charm_shade')) append(s, { kind: 'zone', visual: 'charm_shade', anchor: 'self', shape: { kind: 'circle', r: 1 }, duration: 4, interval: 0, tag: 'charm_shade', maxActive: 2 }); };
/** 剑修十二个：普攻、战技、绝技、闪避各三，头一个白送。 */
export const SWORD: readonly CharmDef[] = [
  { id: 'wuming', cls: 'sword', key: 'primary', name: '无鸣', base: true, icon: 'sw_wave', tag: '清怪', text: '第三剑多斩出一道剑气，贯穿一路',
    power: (k) => ({ skills: [{ skill: 'sw_flow', apply: (s) => { s.stages[s.stages.length - 1]?.timeline[0]?.do.push({ kind: 'projectile', visual: 'charm_wave', speed: 24, radius: 1.3, range: 11, pierce: -1, damage: { coef: 4.5 * k, element: 'physical', weight: 'medium', knock: 0.8 } }); } }] }) },
  { id: 'pozhan', cls: 'sword', key: 'primary', name: '破绽', icon: 'wound', tag: '打头目', text: '打精英和头目会留印，满三道后用战技引爆',
    power: (k) => ({ triggers: [{ on: 'hit', if: { tag: 'primary', targetElite: true }, icd: 0.12, do: [{ kind: 'call', fn: 'charm_crack' }] }, { on: 'hit', if: { tag: 'core', targetStatus: 'charm_crack' }, do: [{ kind: 'call', fn: 'charm_crack_pop', args: { coef: 9 * k } }] }] }) },
  { id: 'lingxiao', cls: 'sword', key: 'primary', name: '凌霄', icon: 'swords', tag: '追击', text: '残影还在时，每一剑带出三柄追踪飞剑',
    power: (k) => ({ skills: [{ skill: 'sw_dash', apply: linger }], triggers: [{ on: 'cast', if: { tag: 'primary' }, do: [{ kind: 'zones', tag: 'charm_shade', do: [{ kind: 'fx', id: 'charm_volley', anchor: 'origin' }, { kind: 'projectile', visual: 'charm_sword', anchor: 'origin', count: 3, spread: 70, speed: 24, radius: 0.6, range: 16, pierce: 2, homing: 420, damage: { coef: 0.4 * k, element: 'physical', weight: 'light', knock: 0.2 } }] }] }] }) },

  { id: 'duanzhang', cls: 'sword', key: 'core', name: '断章', base: true, icon: 'cycle', tag: '清怪', text: '剑气飞到尽头会折返，再割一遍',
    power: (k) => ({ skills: [{ skill: 'sw_wave', apply: (s) => { for (const q of effs(s, 'projectile')) { if (q.sky) continue; q.returns = true; if (q.visual === 'sword_wave') q.visual = 'charm_turn'; q.pierce = -1; q.back = 0.1 * k; } /* 化境里没有去路可折，多落几柄 */ for (const e of effs(s, 'scatter')) e.count = Math.round(e.count * (1 + 0.24 * k)); } }] }) },
  { id: 'kunlong', cls: 'sword', key: 'core', name: '困龙', icon: 'sw_array', tag: '控场', text: '剑气落处留下剑阵，把怪困住三秒',
    power: (k) => ({ triggers: [{ on: 'hit', if: { skill: 'sw_wave' }, icd: 2, do: [{ kind: 'zone', visual: 'charm_cage', anchor: 'origin', shape: { kind: 'circle', r: 3.5 }, duration: 3, interval: 0.5, cage: true, pull: 3, maxActive: 2, onEnd: [{ kind: 'fx', id: 'charm_cage_end', anchor: 'origin', scale: 3.5 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 3.5 }, damage: { coef: 1 * k, element: 'physical', weight: 'heavy', knock: 0 } }], damage: { coef: 0.45 * k, element: 'physical', weight: 'light' } }] }] }) },
  { id: 'jianxin', cls: 'sword', key: 'core', name: '剑心', icon: 'heart', tag: '爆发', text: '放完之后，剑影在原地再放一次',
    power: (k) => ({ triggers: [{ on: 'cast', if: { tag: 'core' }, do: [{ kind: 'call', fn: 'charm_echo', args: { mult: 0.3 * k, wait: 0.45 } }] }] }) },

  { id: 'luoxian', cls: 'sword', key: 'ultimate', name: '落仙', base: true, icon: 'sw_heaven', tag: '清怪', text: '落地生出剑阵，接着割伤圈里的敌人',
    power: (k) => ({ skills: [{ skill: 'sw_heaven', apply: (s) => { for (const l of effs(s, 'leap')) (l.onLand ??= []).push({ kind: 'zone', visual: 'charm_array', anchor: 'origin', shape: { kind: 'circle', r: 4.5 }, duration: 5, interval: 0.4, damage: { coef: 0.7 * k, element: 'physical', weight: 'light' } }); } }] }) },
  { id: 'gufeng', cls: 'sword', key: 'ultimate', name: '孤锋', icon: 'sw_focus', tag: '回能', text: '剑影重现此招，一次贯穿越多，返还能量越多',
    power: (k) => ({ triggers: [{ on: 'cast', if: { tag: 'ultimate' }, do: [{ kind: 'call', fn: 'charm_echo', args: { mult: 0.24 * k, wait: 0.5 } }] }, { on: 'hit', if: { tag: 'ultimate' }, do: [{ kind: 'call', fn: 'charm_pierce', args: { base: 2, per: 2, max: 14 } }] }] }) },
  { id: 'guiyuan', cls: 'sword', key: 'ultimate', name: '归元', icon: 'sw_rain', tag: '爆发', text: '落点插满飞剑，闪避时全部飞回，沿路穿敌',
    power: (k) => ({ skills: [{ skill: 'sw_heaven', apply: (s) => { for (const l of effs(s, 'leap')) (l.onLand ??= []).push({ kind: 'scatter', anchor: 'self', count: 12, radius: 6, interval: 0.03, seekEnemies: 0.5, do: [{ kind: 'zone', visual: 'charm_planted', anchor: 'origin', shape: { kind: 'circle', r: 0.5 }, duration: 8, interval: 0, tag: 'recall_sword', maxActive: 20 }] }); } }, { skill: 'sw_dash', apply: (s) => append(s, { kind: 'call', fn: 'recall_swords', args: { coef: 3.2 * k } }) }] }) },

  { id: 'youlong', cls: 'sword', key: 'mobility', name: '游龙', base: true, icon: 'sw_dash', tag: '清怪', text: '落点向四方各斩一道剑气',
    power: (k) => ({ skills: [{ skill: 'sw_dash', apply: (s) => { for (const d of effs(s, 'dash')) (d.onEnd ??= []).push({ kind: 'projectile', visual: 'charm_wave', count: 4, spread: 360, speed: 22, radius: 1.2, range: 8, pierce: -1, damage: { coef: 2.4 * k, element: 'physical', weight: 'medium', knock: 0.8 } }); } }] }) },
  { id: 'panlong', cls: 'sword', key: 'mobility', name: '盘龙', icon: 'sw_wheel', tag: '爆发', text: '残影还在时放战技，它也射出六柄飞剑',
    power: (k) => ({ skills: [{ skill: 'sw_dash', apply: linger }], triggers: [{ on: 'cast', if: { tag: 'core' }, do: [{ kind: 'zones', tag: 'charm_shade', do: [{ kind: 'fx', id: 'charm_volley', anchor: 'origin' }, { kind: 'projectile', visual: 'charm_sword', anchor: 'origin', count: 6, spread: 360, speed: 26, radius: 0.5, range: 14, pierce: 1, homing: 360, damage: { coef: 1.5 * k, element: 'physical', weight: 'medium', knock: 0.5 } }] }] }] }) },
  { id: 'buting', cls: 'sword', key: 'mobility', name: '不停', icon: 'speed', tag: '保命', text: '多一次闪避，闪过三秒内伤害提高',
    power: (k) => ({ mods: [{ stat: 'dodgeCharges', value: 1 }], triggers: [{ on: 'cast', if: { tag: 'mobility' }, do: [{ kind: 'call', fn: 'it_buff', args: { status: 'charm_buting', stat: 'damage', value: 0.35 * k } }] }] }) },
];
