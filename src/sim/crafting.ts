/** 强化：余烬唯一的去处，一键按「每点余烬涨得最多」分给六件的底子。先校验再扣费。 */
import { SLOTS, type SlotId } from '../data/types';
import { MAX_LEVEL } from '../data/curves';
import { temperCapAt } from '../data/loot_tables';
import { refreshHero } from './hero';
import { evaluate, withTemper, type Power } from './itemeval';
import type { Sim } from './sim';

export type Result<T = object> = ({ ok: true } & T) | { ok: false; reason: string };
/** 满级后不设上限：余烬越往上越贵，花到哪儿算哪儿，永远用得上。 */
export const temperCap = (sim: Sim): number => (sim.hero.level >= MAX_LEVEL ? Infinity : temperCapAt(sim.hero.level, Math.floor((sim.hero.stats.rift_best ?? 0) / 5)));
/** 从 n 级强化到下一级的余烬；过了 25 级（升级能给的上限）每级再贵一成半。 */
export const temperEmber = (n: number): number => Math.round(8 * (1 + n / 3.5) * (1 + n * 0.12) * 1.15 ** Math.max(0, n - 25));
/** 一级都强化不了的缘由；能强化为空 */
export function temperWhy(sim: Sim): string { const h = sim.hero, cap = temperCap(sim), l = SLOTS.map((s) => h.gear[s].temper).filter((n) => n < cap); if (!l.length) return `六件都已到上限 +${cap}，升级或再过一道守关，上限会涨`; const n = Math.min(...l.map(temperEmber)) - h.ember; return n > 0 ? `还差 ${Math.ceil(n)} 余烬` : ''; }
export const temperReady = (sim: Sim): boolean => !temperWhy(sim);
const STEP = 4;
/** 余烬该花在哪。一级涨多少几乎是直线，每件估一回就够；只推演，不动手。 */
function spread(sim: Sim): { count: number; ember: number; levels: Partial<Record<SlotId, number>> } {
  const h = sim.hero, lv: Partial<Record<SlotId, number>> = {}, cap = temperCap(sim); let left = h.ember, count = 0; if (temperWhy(sim)) return { count, ember: 0, levels: lv };
  const now = evaluate(withTemper(sim, {})), worth = new Map(SLOTS.map((s) => { const e = evaluate(withTemper(sim, { [s]: h.gear[s].temper + STEP })); return [s, Math.max(1e-6, Math.log(e.damage / now.damage) * 1.2 + Math.log(e.toughness / now.toughness)) / STEP]; })), at = (s: SlotId): number => lv[s] ?? h.gear[s].temper;
  for (;;) { let best: SlotId | null = null, top = 0; for (const s of SLOTS) { const n = at(s), c = temperEmber(n); if (n >= cap || c > left) continue; const v = worth.get(s)! / c; if (v > top) { top = v; best = s; } } if (!best) break; left -= temperEmber(at(best)); lv[best] = at(best) + 1; count++; }
  return { count, ember: h.ember - left, levels: lv };
}
/** 一键强化会怎样：共几级、花多少、伤害坚韧涨多少。身上没变就不重算 */
const views = new WeakMap<object, { key: string; v: ReturnType<typeof spread> & Power }>();
export function temperAllView(sim: Sim): ReturnType<typeof spread> & Power {
  const h = sim.hero, key = `${h.gearVer}:${h.ember}`, hit = views.get(h); if (hit?.key === key) return hit.v; const p = spread(sim); let damage = 0, toughness = 0; if (p.count) { const a = evaluate(withTemper(sim, {})), b = evaluate(withTemper(sim, p.levels)); damage = b.damage / a.damage - 1; toughness = b.toughness / a.toughness - 1; } const v = { ...p, damage, toughness }; views.set(h, { key, v }); return v;
}
/** 一键强化：直到余烬用尽。 */
export function temperAll(sim: Sim): Result<{ count: number }> { const p = spread(sim), h = sim.hero; if (!p.count) return { ok: false, reason: temperWhy(sim) }; h.ember -= p.ember; for (const [s, n] of Object.entries(p.levels)) h.gear[s as SlotId].temper = n; refreshHero(sim); sim.count('temper', p.count); sim.bus.emit('gear:temper', { count: p.count }); return { ok: true, count: p.count }; }
