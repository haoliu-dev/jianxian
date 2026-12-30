import { cdOf, costOf } from '../sim/hero';
import type { Sim } from '../sim/sim';

/** 能与眼前之物打交道的距离：提示出现即可按 */
export const REACH = 1.9;
/** 这么近有活敌人才算“在打”，手柄 A 才肯放招式四 */
export const FOE = 14;
/** 手柄 A 一键两用：敌人在旁且招式四放得出 → 放招；否则身边有东西 → 交互；再否则敌人在旁才照按招式四（给出冷却/不足反馈），无敌人不动。 */
export type PadA = 'skill' | 'use' | 'off';
export function padA(sim: Sim): PadA {
  const p = sim.player, foe = sim.actors.some((a) => !a.good && !a.dead && !a.hidden && Math.hypot(a.x - p.x, a.z - p.z) < FOE), l = sim.hero.slots[5];
  if (foe && l && cdOf(sim, l.skill).charges > 0 && p.resource >= costOf(sim, l.skill)) return 'skill';
  return sim.nearestInteract(p.x, p.z, REACH) ? 'use' : foe ? 'skill' : 'off';
}
