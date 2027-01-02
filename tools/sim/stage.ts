import { need, DB } from '../../src/data/registry';
import type { Actor } from '../../src/sim/actor';
import { fitSlots, refreshHero, skillsOf } from '../../src/sim/hero';
import type { Sim } from '../../src/sim/sim';

const KEYS = ['普攻', '战技', '绝技', '闪避'] as const, Q = { magic: '灵', rare: '宝', legendary: '仙', set: '青' } as const, CLS = { sword: '剑修', talisman: '符修', monk: '体修' } as const;
/** 与游戏里升级同一套规则：每键一招，到级就有。模拟用的主角一律走这里，不另造招式表。 */
export function kit(sim: Sim): void { fitSlots(sim.hero); refreshHero(sim); kitOk(sim); }
/** 该有的招式、兵器缺一样就报错：错的角色跑出来的数比没有数更糟 */
export function kitOk(sim: Sim): void {
  const h = sim.hero, bad: string[] = []; if (!h.equip.weapon) bad.push('没有兵器');
  skillsOf(h.cls).forEach((d, i) => { const l = h.slots[i]; if (d.unlock <= h.level ? l?.skill !== d.id : !!l) bad.push(`${KEYS[i]}不对`); });
  if (bad.length) throw new Error(`${CLS[h.cls]} ${h.level} 级角色不对：${bad.join('、')}`);
}
/** 开场检查：打印主角与场上敌人，并断言敌人只有 foes 和它们自己的部件。每次出数前调用；quiet 只断言，返回的那行自己收着。 */
export function stage(sim: Sim, foes: readonly Actor[], quiet = false): string {
  kitOk(sim); const h = sim.hero, own = new Set(foes.map((f) => f.id)), on = sim.actors.filter((a) => a.kind === 'monster' && !a.good && !a.dead), more = on.filter((a) => !own.has(a.id) && !own.has(a.owner)), w = h.equip.weapon!;
  const line = `${CLS[h.cls]} ${h.level} 级 | ${h.slots.map((l, i) => (l ? need(DB.skills, l.skill).name : `${KEYS[i]}无`)).join(' ')} | 兵器 ${Q[w.quality]}·${w.name} | 敌人 ${on.map((a) => a.def?.name ?? a.defId).join('、') || '无'}`;
  if (!quiet) console.log(line); if (more.length) throw new Error(`场上不干净，多出 ${more.length} 个：${more.slice(0, 6).map((a) => a.defId).join('、')}\n${line}`); if (foes.some((f) => !on.includes(f))) throw new Error(`指定的敌人不在场\n${line}`); return line;
}
