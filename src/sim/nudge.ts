/** 手里已有、还没用上的强度：没试过的招、空着的心法位与万宝录、没加的道行。只算“眼下最该做的一件”，由界面提示、一键办成。 */
import { DB, need } from '../data/registry';
import { SLOT_CATS, type ParagonDef } from '../data/types';
import { CODEX_SLOTS, PARAGON_GROUPS, paragonPoints, setCodex } from './crafting';
import { isUnlocked, refreshHero, setPassive, variantsOf, type Hero } from './hero';
import { dormantId, evaluate, withEquip } from './itemeval';
import { updatePowers } from './powers';
import type { Sim } from './sim';
import { passiveSlots } from './world_api';

/** 一招至多主动提三回，再不换就不催了 */
const ASK = 3;
/** 身上的仙器、套装、万宝录正吃着这一键现在的招，换掉就白费了，不劝换成 to */
export function leaning(sim: Sim, slot: number, to: string): boolean {
  const h = sim.hero, on = h.slots[slot]?.skill; if (!on || on === to) return false;
  return [...Object.values(h.equip).map((i) => i.legendary), ...h.codexActive].some((id) => !!id && DB.legendaries.get(id)?.needs === on) || [...DB.sets.values()].some((S) => S.cls === h.cls && S.bonuses.some((b) => b.needs?.includes(on) && !b.needs.includes(to) && sim.player.powers.has(`set:${S.id}:${b.count}`)));
}
/** 学会了却从没装过的另一招（每键的头一招不算），新学的在前 */
export function untried(sim: Sim): { slot: number; skill: string } | null {
  const h = sim.hero; for (const [slot] of SLOT_CATS.entries()) for (const d of variantsOf(sim, slot).slice(1).reverse()) if (isUnlocked(sim, d.id) && h.slots[slot] && h.slots[slot]!.skill !== d.id && !h.seen['use:' + d.id] && !leaning(sim, slot, d.id) && (h.stats['ask:' + d.id] ?? 0) < ASK) return { slot, skill: d.id }; return null;
}
export function asked(sim: Sim, skill: string): void { const S = sim.hero.stats; S['ask:' + skill] = (S['ask:' + skill] ?? 0) + 1; }

/** 替身上改一笔再估强弱，不碰真角色 */
function gain(sim: Sim, base: ReturnType<typeof evaluate>, f: (h: Hero) => void): number { const v = withEquip(sim, {}), h = v.hero; h.passives = [...h.passives]; h.codexActive = [...h.codexActive]; f(h); refreshHero(v); if (sim.map) updatePowers(v, v.player); const e = evaluate(v); return e.damage / base.damage - 1 + 0.6 * (e.toughness / base.toughness - 1); }
const best = <T>(l: T[], score: (x: T) => number): T | null => { let m: T | null = null, b = -Infinity; for (const x of l) { const v = score(x); if (v > b + 1e-6) { b = v; m = x; } } return m; };

const learnt = (sim: Sim) => [...DB.passives.values()].filter((p) => p.cls === sim.hero.cls && !p.id.endsWith('_innate') && p.unlock <= sim.hero.level && !sim.hero.passives.includes(p.id));
/** 开了却空着的心法位；没有或无可放返回 -1 */
export function passiveRoom(sim: Sim): number { const h = sim.hero, n = passiveSlots(h.realm); for (let i = 0; i < n; i++) if (!h.passives[i]) return learnt(sim).length ? i : -1; return -1; }
export function bestPassive(sim: Sim): { slot: number; id: string } | null { const slot = passiveRoom(sim); if (slot < 0) return null; const base = evaluate(sim), p = best(learnt(sim).sort((a, b) => b.unlock - a.unlock), (x) => gain(sim, base, (h) => { h.passives[slot] = x.id; })); return p && { slot, id: p.id }; }
export const fillPassive = (sim: Sim, x: { slot: number; id: string }): void => setPassive(sim, x.slot, x.id);

/** 万宝录第 g 位能启用、且眼下真有用的能力（身上正穿着的不重复生效，没在用的招也白搭） */
const usable = (sim: Sim, g: number): string[] => { const h = sim.hero, worn = new Set(Object.values(h.equip).map((i) => i.legendary)); return Object.keys(h.codex).filter((id) => { const l = DB.legendaries.get(id); return !!l && (!l.cls || l.cls === h.cls) && !l.notFor?.includes(h.cls) && !worn.has(id) && !h.codexActive.includes(id) && !dormantId(sim, id) && (CODEX_SLOTS[g]!.slots as readonly string[]).includes(need(DB.itemBases, l.base).slot); }); };
export const codexRoom = (sim: Sim, g: number): boolean => !sim.hero.codexActive[g] && usable(sim, g).length > 0;
export function bestCodex(sim: Sim): { slot: number; id: string } | null { const g = CODEX_SLOTS.findIndex((_, i) => codexRoom(sim, i)); if (g < 0) return null; const base = evaluate(sim), id = best(usable(sim, g), (x) => gain(sim, base, (h) => { h.codexActive[g] = x; })); return id === null ? null : { slot: g, id }; }
export const fillCodex = (sim: Sim, x: { slot: number; id: string }): void => { setCodex(sim, x.slot, x.id); };

/** 头一回没有旧分法：攻先伤害后双暴，守先气血，行先涨势，养先冷却 */
const PLAN: Record<string, number> = { dx_main: 3, dx_crit: 1, dx_critdmg: 1, dx_vit: 3, dx_armor: 1, dx_res: 1, dx_surge: 2, dx_area: 1, dx_cdr: 2, dx_cost: 1 };
const room = (sim: Sim, g: ParagonDef['group']): number => [...DB.paragon.values()].filter((p) => p.group === g).reduce((n, p) => n + p.max - (sim.hero.paragon[p.id] ?? 0), 0);
/** 还能加得进去的道行点 */
export const paragonIdle = (sim: Sim): number => PARAGON_GROUPS.reduce((n, g) => n + Math.max(0, Math.min(paragonPoints(sim, g).free, room(sim, g))), 0);
/** 按上次的分法加完：每系照已投的比例往下续；没投过的系用默认分法。返回各条加了几点 */
export function spreadParagon(sim: Sim): { id: string; n: number }[] {
  const P = sim.hero.paragon, out = new Map<string, number>();
  for (const g of PARAGON_GROUPS) {
    const l = [...DB.paragon.values()].filter((p) => p.group === g), used = l.some((p) => P[p.id]), w = new Map(l.map((p) => [p.id, used ? P[p.id] ?? 0 : PLAN[p.id] ?? 0]));
    for (let n = Math.max(0, paragonPoints(sim, g).free); n > 0; n--) { const o = l.filter((p) => (P[p.id] ?? 0) < p.max); if (!o.length) break; const c = o.filter((p) => w.get(p.id)! > 0), to = best(c.length ? c : o, (p) => (w.get(p.id) || 1) / ((P[p.id] ?? 0) + 1))!; P[to.id] = (P[to.id] ?? 0) + 1; out.set(to.id, (out.get(to.id) ?? 0) + 1); }
  }
  if (out.size) refreshHero(sim); return [...out].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n);
}
