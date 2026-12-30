import { DB, need } from '../../src/data/registry';
import type { Actor } from '../../src/sim/actor';
import { autoRune, autoSlot, refreshHero, SLOT } from '../../src/sim/hero';
import type { Sim } from '../../src/sim/sim';

const KEYS = ['普攻', '范围', '护身', '绝技', '身法'] as const, Q = { magic: '灵', rare: '宝', legendary: '仙', set: '青' } as const, CLS = { sword: '剑修', talisman: '符修', monk: '体修' } as const;
/** 与游戏里升级同一套规则：每键第一个解锁的招，再自动配上第一枚解锁的符纹。模拟用的主角一律走这里，不另造招式表。 */
export function kit(sim: Sim): void { const h = sim.hero; autoSlot(sim, [...DB.skills.values()].filter((d) => d.cls === h.cls && d.unlock <= h.level).map((d) => d.id)); autoRune(sim); refreshHero(sim); kitOk(sim); }
/** 该有的招式、符纹、兵器缺一样就报错：错的角色跑出来的数比没有数更糟 */
export function kitOk(sim: Sim): void {
  const h = sim.hero, bad: string[] = []; if (!h.equip.weapon) bad.push('没有兵器');
  KEYS.forEach((k, i) => { const l = h.slots[i], can = [...DB.skills.values()].filter((d) => d.cls === h.cls && SLOT[d.category] === i && d.unlock <= h.level); if (!l) { if (can.length) bad.push(`${k}空着`); return; } const d = need(DB.skills, l.skill); if (d.cls !== h.cls || d.unlock > h.level) bad.push(`${k}装了用不了的${d.name}`); if (!l.rune && d.runes.some((r) => r.unlock <= h.level)) bad.push(`${k}${d.name}没有符纹`); });
  if (bad.length) throw new Error(`${CLS[h.cls]} ${h.level} 级角色不对：${bad.join('、')}`);
}
/** 开场检查：打印主角与场上敌人，并断言敌人只有 foes 和它们自己的部件。每次出数前调用；quiet 只断言，返回的那行自己收着。 */
export function stage(sim: Sim, foes: readonly Actor[], quiet = false): string {
  kitOk(sim); const h = sim.hero, own = new Set(foes.map((f) => f.id)), on = sim.actors.filter((a) => a.kind === 'monster' && !a.good && !a.dead), more = on.filter((a) => !own.has(a.id) && !own.has(a.owner)), w = h.equip.weapon!;
  const line = `${CLS[h.cls]} ${h.level} 级 | ${h.slots.map((l, i) => { if (!l) return `${KEYS[i]}无`; const d = need(DB.skills, l.skill); return `${d.name}·${d.runes.find((r) => r.id === l.rune)?.name ?? '无符纹'}`; }).join(' ')} | 兵器 ${Q[w.quality]}·${w.name} | 敌人 ${on.map((a) => a.def?.name ?? a.defId).join('、') || '无'}`;
  if (!quiet) console.log(line); if (more.length) throw new Error(`场上不干净，多出 ${more.length} 个：${more.slice(0, 6).map((a) => a.defId).join('、')}\n${line}`); if (foes.some((f) => !on.includes(f))) throw new Error(`指定的敌人不在场\n${line}`); return line;
}
