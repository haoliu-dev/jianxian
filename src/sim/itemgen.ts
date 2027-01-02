import type { ItemBaseDef, ItemInstance, ItemQuality, ItemSlot, LegendaryDef, RolledAffix } from '../data/types';
import { MAINS, SUBS, span, type AttrId } from '../data/attrs';
import { DB, need } from '../data/registry';
import { weaponBase } from '../data/curves';
import { LOOT } from '../data/loot_tables';
import { MAGIC_WORD, rareName } from '../data/item_names';
import type { Rng } from '../core/rng';
import type { Sim } from './sim';

let uid = 1; export const setUid = (n: number): void => { uid = Math.max(uid, n); }; export const newUid = (): number => uid++;
const QK: Record<ItemQuality, number> = { magic: 1, rare: 1.08, legendary: 1.18, set: 1.18 };
export const ANCIENT = 1.3;
export interface RollOpts { quality?: ItemQuality; slot?: ItemSlot; legendary?: string; setPiece?: string; source?: string; ancientChance?: number }

/** 主属性的品质倍率：兵刃伤害与其余部位同一套。 */
export const mainK = (it: Pick<ItemInstance, 'quality' | 'ancient'>): number => QK[it.quality] * (it.ancient ? ANCIENT : 1);
/** 按档位 q(0..1) 定出的一条；掷点就是随机的 q。 */
export function attrAt(id: AttrId, main: boolean, ilvl: number, q: number, k = 1): RolledAffix { const [min, max] = span(id, main, ilvl, k); return { id, value: Math.round((min + (max - min) * q) * 1000) / 1000, min, max }; }
/** 副属性条数。 */
export const SUB_COUNT: Record<ItemQuality, number> = { magic: 1, rare: 2, legendary: 3, set: 3 };
/** 这个部位还能出哪些副属性。 */
export const subPool = (slot: ItemSlot, main: AttrId | undefined, has: readonly RolledAffix[]): AttrId[] => SUBS[slot].filter((a) => a !== main && !has.some((x) => x.id === a));
export const legendaryPool = (cls: string, ilvl: number, slot?: ItemSlot, source?: string): LegendaryDef[] => [...DB.legendaries.values()].filter((l) => (!l.cls || l.cls === cls) && !l.notFor?.includes(cls as 'monk') && (l.minLevel ?? 0) <= ilvl && (!l.source || (source !== undefined && l.source.includes(source))) && (!slot || need(DB.itemBases, l.base).slot === slot));
export function ancientChance(sim: Sim, ilvl: number, D = sim.diff): number { return D.ancient - (ilvl < 60 ? LOOT.green : 0); }

/** 生成一件物品。品质不可得时自动降级（橙池为空→宝，套装池为空→橙）。 */
export function rollItem(sim: Sim, ilvl: number, o: RollOpts = {}): ItemInstance {
  const rng = sim.rng, cls = sim.hero.cls; let q: ItemQuality = o.quality ?? 'magic'; let base: ItemBaseDef | undefined; let leg = o.legendary ? need(DB.legendaries, o.legendary) : undefined; let setId: string | undefined, piece = o.setPiece;
  if (q === 'set' && !piece) { const all = [...DB.sets.values()].filter((s) => s.cls === cls && (s.minLevel ?? 0) <= ilvl).flatMap((s) => s.pieces).filter((p) => !o.slot || need(DB.itemBases, p.base).slot === o.slot); if (all.length) piece = rng.pick(all).id; else q = 'legendary'; }
  if (piece) for (const s of DB.sets.values()) { const p = s.pieces.find((x) => x.id === piece); if (p) { setId = s.id; base = need(DB.itemBases, p.base); q = 'set'; } }
  if (q === 'legendary' && !leg) { const pool = legendaryPool(cls, ilvl, o.slot, o.source); if (pool.length) leg = rng.weighted(pool, (l) => (l.weight ?? 1) * (l.source ? LOOT.sourced : 1) * (sim.hero.seen['leg:' + l.id] ? 1 : LOOT.unseen)); else q = 'rare'; }
  if (leg) { q = 'legendary'; base = need(DB.itemBases, leg.base); }
  if (!base) { const slot = o.slot ?? rng.weighted(Object.keys(LOOT.slot) as ItemSlot[], (s) => LOOT.slot[s]); const c = [...DB.itemBases.values()].filter((b) => b.slot === slot && b.minLevel <= ilvl && (!b.cls || b.cls === cls)); if (!c.length) throw new Error(`没有可用底材: ${slot} ${cls}`); const top = Math.max(...c.map((b) => b.minLevel)); base = rng.pick(c.filter((b) => b.minLevel >= top - 5)); }
  const slot = base.slot, ancient = (q === 'legendary' || q === 'set') && rng.chance(o.ancientChance ?? ancientChance(sim, ilvl));
  const it: ItemInstance = { uid: newUid(), base: base.id, quality: q, ilvl, name: base.name, affixes: [], isNew: true }; if (ancient) it.ancient = true;
  if (slot === 'weapon') it.damage = weaponRoll(it, 0.94 + 0.12 * luck(sim));
  rollAttrs(sim, it, leg?.affixes ?? (setId ? DB.sets.get(setId)!.pieces.find((p) => p.id === piece)?.affixes : undefined) ?? []);
  if (leg) { it.legendary = leg.id; it.name = leg.name; if (leg.roll) it.roll = rollLegendary(rng, leg, ancient); } else if (setId) { it.set = setId; it.setPiece = piece!; it.name = DB.sets.get(setId)!.pieces.find((p) => p.id === piece)!.name; }
  else if (q === 'rare') it.name = rareName(slot, it.affixes[0]!.id, (l) => rng.pick(l)); else it.name = MAGIC_WORD[it.affixes[0]!.id] + '之' + base.name;
  return it;
}
/** 兵刃伤害：k 为同级标准的几倍（掷点 0.94–1.06）。 */
export function weaponRoll(it: ItemInstance, k: number): [number, number] { const avg = weaponBase(it.ilvl) * (need(DB.itemBases, it.base).damageMult ?? 1) * mainK(it) * k; return [Math.max(1, Math.round(avg * 0.8)), Math.max(2, Math.round(avg * 1.2))]; }
/** 换底材不换强弱：单击随快慢折算，秒伤不变 */
export const weaponScale = (d: readonly [number, number], a: ItemBaseDef, b: ItemBaseDef): [number, number] => { const k = (b.damageMult ?? 1) / (a.damageMult ?? 1); return [Math.max(1, Math.round(d[0] * k)), Math.max(2, Math.round(d[1] * k))]; };
/** 照着手上那件做它的上古：词条一样，掷点一样，数值按上古抬高，只高不低。 */
export function liftFrom(it: ItemInstance, old: ItemInstance): void { const up = (r: RolledAffix, main: boolean): RolledAffix => attrAt(r.id, main, it.ilvl, r.max > r.min ? Math.min(1, Math.max(0, (r.value - r.min) / (r.max - r.min))) : 1, main ? mainK(it) : ANCIENT); if (old.main) it.main = up(old.main, true); it.affixes = old.affixes.map((r) => up(r, false)); }
/** 仙器特效 roll。上古取上半区间。 */
export function rollLegendary(rng: Rng, l: LegendaryDef, ancient = false): number { if (!l.roll) return 0; const { min, max, step = 0.01 } = l.roll; const v = rng.range(ancient ? (min + max) / 2 : min, max); return Math.min(max, Math.max(min, Math.round(Math.round(v / step) * step * 1e4) / 1e4)); }
/** 掷点 0..1。秘境越深，底线越高 */
const luck = (sim: Sim): number => sim.diff.fine + (1 - sim.diff.fine) * sim.rng.next();
/** 掷出主副属性：固定的先占位，余下随机。 */
export function rollAttrs(sim: Sim, it: ItemInstance, forced: readonly AttrId[]): void {
  const rng = sim.rng, slot = need(DB.itemBases, it.base).slot, mains = MAINS[slot], main = mains.length ? forced.find((a) => mains.includes(a)) ?? rng.pick(mains) : undefined; if (main) it.main = attrAt(main, true, it.ilvl, luck(sim), mainK(it));
  const k = it.ancient ? ANCIENT : 1, l: RolledAffix[] = (it.affixes = []); for (const a of forced) if (a !== main) l.push(attrAt(a, false, it.ilvl, luck(sim), k));
  while (l.length < SUB_COUNT[it.quality]) l.push(attrAt(rng.pick(subPool(slot, main, l)), false, it.ilvl, luck(sim), k));
}
