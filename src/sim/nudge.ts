/** 手里已有、还没用上的强度：空着的万宝录。只算“眼下最该做的一件”，由界面提示、一键办成。 */
import { DB, need } from '../data/registry';
import { CODEX_SLOTS, setCodex } from './crafting';
import { refreshHero, type Hero } from './hero';
import { dormantId, evaluate, withEquip } from './itemeval';
import { updatePowers } from './powers';
import type { Sim } from './sim';

/** 替身上改一笔再估强弱，不碰真角色 */
function gain(sim: Sim, base: ReturnType<typeof evaluate>, f: (h: Hero) => void): number { const v = withEquip(sim, {}), h = v.hero; h.codexActive = [...h.codexActive]; f(h); refreshHero(v); if (sim.map) updatePowers(v, v.player); const e = evaluate(v); return e.damage / base.damage - 1 + 0.6 * (e.toughness / base.toughness - 1); }
const best = <T>(l: T[], score: (x: T) => number): T | null => { let m: T | null = null, b = -Infinity; for (const x of l) { const v = score(x); if (v > b + 1e-6) { b = v; m = x; } } return m; };

/** 万宝录第 g 位能启用、且眼下真有用的能力（身上正穿着的不重复生效，没在用的招也白搭） */
const usable = (sim: Sim, g: number): string[] => { const h = sim.hero, worn = new Set(Object.values(h.equip).map((i) => i.legendary)); return Object.keys(h.codex).filter((id) => { const l = DB.legendaries.get(id); return !!l && (!l.cls || l.cls === h.cls) && !l.notFor?.includes(h.cls) && !worn.has(id) && !h.codexActive.includes(id) && !dormantId(sim, id) && (CODEX_SLOTS[g]!.slots as readonly string[]).includes(need(DB.itemBases, l.base).slot); }); };
export const codexRoom = (sim: Sim, g: number): boolean => !sim.hero.codexActive[g] && usable(sim, g).length > 0;
export function bestCodex(sim: Sim): { slot: number; id: string } | null { const g = CODEX_SLOTS.findIndex((_, i) => codexRoom(sim, i)); if (g < 0) return null; const base = evaluate(sim), id = best(usable(sim, g), (x) => gain(sim, base, (h) => { h.codexActive[g] = x; })); return id === null ? null : { slot: g, id }; }
export const fillCodex = (sim: Sim, x: { slot: number; id: string }): void => { setCodex(sim, x.slot, x.id); };
