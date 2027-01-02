import { ENERGY } from '../data/curves';
import { cdOf, SLOT } from '../sim/hero';
import type { Sim } from '../sim/sim';

/** 蓄势的怪头顶写什么：战技好了就按战技打散；没好但能量满就用绝技；都不行则按键变灰。没学会的键不提。 */
export function breakWith(sim: Sim): { key: 'core' | 'ultimate'; ok: boolean; text: string } | null {
  const h = sim.hero, c = h.slots[SLOT.core]; if (c && cdOf(sim, c.skill).charges > 0) return { key: 'core', ok: true, text: '打散' };
  if (h.slots[SLOT.ultimate] && h.momentum >= ENERGY.max) return { key: 'ultimate', ok: true, text: '打散' };
  return c ? { key: 'core', ok: false, text: '稍候' } : null;
}
