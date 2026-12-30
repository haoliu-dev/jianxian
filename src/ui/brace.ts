import { cdOf, costOf, resourceInfo, SLOT } from '../sim/hero';
import { MOMENTUM } from '../data/curves';
import type { Sim } from '../sim/sim';

/** 蓄势的怪头顶写什么：资源够就按范围键打散；不够但势满就用绝技；都不行则按键变灰，写先攒什么。没学会的键不提。 */
export function breakWith(sim: Sim): { key: 'core' | 'ultimate'; ok: boolean; text: string } | null {
  const h = sim.hero, c = h.slots[SLOT.core], u = h.slots[SLOT.ultimate], short = !!c && sim.player.resource < costOf(sim, c.skill);
  if (c && !short && cdOf(sim, c.skill).charges > 0) return { key: 'core', ok: true, text: '打散' };
  if (u && h.momentum >= MOMENTUM.max) return { key: 'ultimate', ok: true, text: '打散' };
  return c ? { key: 'core', ok: false, text: short ? `先攒${resourceInfo(h.cls).name}` : '稍候' } : null;
}
