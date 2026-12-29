import type { AffixDef, ItemBaseDef, ItemInstance, ItemQuality, ItemSlot, LegendaryDef, RolledAffix } from '../data/types';
import { DB, need } from '../data/registry';
import { armorBase, weaponBase } from '../data/curves';
import { LOOT, SOCKET_CAP } from '../data/loot_tables';
import { MAGIC_WORD, rareName } from '../data/item_names';
import type { Rng } from '../core/rng';
import type { Sim } from './sim';

let uid = 1; export const setUid = (n: number): void => { uid = Math.max(uid, n); }; export const newUid = (): number => uid++;
const ARMOR_K: Partial<Record<ItemSlot, number>> = { head: 1, chest: 1.6, bracer: 0.7, belt: 0.7, boots: 0.8, offhand: 0.8 };
const QK: Record<ItemQuality, number> = { common: 0.92, magic: 1, rare: 1.08, legendary: 1.18, set: 1.18 };
export const ANCIENT = 1.3;
export interface RollOpts { quality?: ItemQuality; slot?: ItemSlot; legendary?: string; setPiece?: string; source?: string; ancientChance?: number }

/** 词缀在某物等的 roll 区间（档间插值）。 */
export function affixRange(d: AffixDef, ilvl: number): [number, number] { const r = d.rolls; let i = 0; while (i < r.length - 1 && r[i + 1]!.ilvl <= ilvl) i++; const a = r[i]!, b = r[i + 1]; if (!b) return [a.min, a.max]; const k = Math.max(0, (ilvl - a.ilvl) / (b.ilvl - a.ilvl)); return [a.min + (b.min - a.min) * k, a.max + (b.max - a.max) * k]; }
export function rollAffix(rng: Rng, d: AffixDef, ilvl: number, k = 1): RolledAffix { const [lo, hi] = affixRange(d, ilvl); const p = 10 ** (d.decimals ?? (d.pct ? 3 : 0)); const f = (v: number): number => Math.round(v * k * p) / p; const min = f(lo), max = f(hi); return { id: d.id, value: d.decimals === undefined && !d.pct ? rng.int(min, max) : f(rng.range(lo, hi)), min, max }; }
/** 该部位此物等可出的词缀（首档 ilvl 即最低物等）。 */
export function affixPool(slot: ItemSlot, cls: string, used: ReadonlySet<string>, ilvl = 60): AffixDef[] { return [...DB.affixes.values()].filter((a) => a.slots.includes(slot) && (!a.cls || a.cls === cls) && !used.has(a.group) && a.rolls[0]!.ilvl <= ilvl); }
export const affixCount = (q: ItemQuality, ilvl: number, rng: Rng): number => q === 'common' ? 0 : q === 'magic' ? rng.int(1, 2) : q === 'rare' ? (ilvl < 15 ? 3 : rng.int(4, 5)) : ilvl < 20 ? 4 : ilvl < 45 ? 5 : 6;
export const legendaryPool = (cls: string, ilvl: number, slot?: ItemSlot, source?: string): LegendaryDef[] => [...DB.legendaries.values()].filter((l) => (!l.cls || l.cls === cls) && !l.notFor?.includes(cls as 'monk') && (l.minLevel ?? 0) <= ilvl && (!l.source || (source !== undefined && l.source.includes(source))) && (!slot || need(DB.itemBases, l.base).slot === slot));
export function ancientChance(sim: Sim, ilvl: number): number { const a = LOOT.ancient; return ilvl < 60 ? a.low : a.base + sim.diff.tier * a.perTier; }

/** 生成一件物品。品质不可得时自动降级（橙池为空→宝，套装池为空→橙）。 */
export function rollItem(sim: Sim, ilvl: number, o: RollOpts = {}): ItemInstance {
  const rng = sim.rng, cls = sim.hero.cls; let q: ItemQuality = o.quality ?? 'common'; let base: ItemBaseDef | undefined; let leg = o.legendary ? need(DB.legendaries, o.legendary) : undefined; let setId: string | undefined, piece = o.setPiece;
  if (q === 'set' && !piece) { const all = [...DB.sets.values()].filter((s) => s.cls === cls && (s.minLevel ?? 0) <= ilvl).flatMap((s) => s.pieces).filter((p) => !o.slot || need(DB.itemBases, p.base).slot === o.slot); if (all.length) piece = rng.pick(all).id; else q = 'legendary'; }
  if (piece) for (const s of DB.sets.values()) { const p = s.pieces.find((x) => x.id === piece); if (p) { setId = s.id; base = need(DB.itemBases, p.base); q = 'set'; } }
  if (q === 'legendary' && !leg) { const pool = legendaryPool(cls, ilvl, o.slot, o.source); if (pool.length) leg = rng.weighted(pool, (l) => (l.weight ?? 1) * (l.source ? LOOT.sourced : 1) * (sim.hero.seen['leg:' + l.id] ? 1 : LOOT.unseen)); else q = 'rare'; }
  if (leg) { q = 'legendary'; base = need(DB.itemBases, leg.base); }
  if (!base) { const slot = o.slot ?? rng.weighted(Object.keys(LOOT.slot) as ItemSlot[], (s) => LOOT.slot[s]); const c = [...DB.itemBases.values()].filter((b) => b.slot === slot && b.minLevel <= ilvl && (!b.cls || b.cls === cls)); if (!c.length) throw new Error(`没有可用底材: ${slot} ${cls}`); const top = Math.max(...c.map((b) => b.minLevel)); base = rng.pick(c.filter((b) => b.minLevel >= top - 5)); }
  const slot = base.slot, ancient = (q === 'legendary' || q === 'set') && rng.chance(o.ancientChance ?? ancientChance(sim, ilvl)), k = ancient ? ANCIENT : 1, qk = QK[q] * k;
  const it: ItemInstance = { uid: newUid(), base: base.id, quality: q, ilvl, name: base.name, affixes: [], isNew: true }; if (ancient) it.ancient = true;
  if (slot === 'weapon') { const avg = weaponBase(ilvl) * (base.damageMult ?? 1) * qk * rng.range(0.94, 1.06); it.damage = [Math.max(1, Math.round(avg * 0.8)), Math.max(2, Math.round(avg * 1.2))]; } else if (ARMOR_K[slot]) it.armor = Math.round(armorBase(ilvl) * ARMOR_K[slot]! * (base.armorMult ?? 1) * qk * rng.range(0.92, 1.08));
  if (base.implicit) it.implicits = base.implicit.map((m) => ({ stat: m.stat, value: m.max >= 2 ? rng.int(m.min, m.max) : Math.round(rng.range(m.min, m.max) * 1000) / 1000, ...(m.kind ? { kind: m.kind } : {}) }));
  rollAffixes(sim, it, leg?.affixes ?? (setId ? DB.sets.get(setId)!.pieces.find((p) => p.id === piece)?.affixes : undefined) ?? []);
  if (leg) { it.legendary = leg.id; it.name = leg.name; if (leg.roll) it.roll = rollLegendary(rng, leg, ancient); } else if (setId) { it.set = setId; it.setPiece = piece!; it.name = DB.sets.get(setId)!.pieces.find((p) => p.id === piece)!.name; }
  else if (q === 'rare') it.name = rareName(slot, (it.affixes.find((a) => DB.affixes.get(a.id)?.tier === 'major') ?? it.affixes[0]!).id, (l) => rng.pick(l)); else if (q === 'magic') { const a = it.affixes[0]!.id; it.name = (MAGIC_WORD[a] ?? (a.startsWith('s_') ? '秘传' : '灵纹')) + '之' + base.name; }
  const cap = SOCKET_CAP[slot] ?? 0; if (cap && ilvl >= LOOT.gem.from && rng.chance(q === 'rare' ? 0.3 : q === 'legendary' || q === 'set' ? 0.55 : 0)) it.sockets = new Array<null>(rng.int(1, cap)).fill(null);
  return it;
}
/** 仙器特效 roll。上古取上半区间。 */
export function rollLegendary(rng: Rng, l: LegendaryDef, ancient = false): number { if (!l.roll) return 0; const { min, max, step = 0.01 } = l.roll; const v = rng.range(ancient ? (min + max) / 2 : min, max); return Math.min(max, Math.max(min, Math.round(Math.round(v / step) * step * 1e4) / 1e4)); }
/** 重掷全部词缀：先固定，再保证 ≥60% 主词缀，余下随机。 */
export function rollAffixes(sim: Sim, it: ItemInstance, forced: readonly string[]): void {
  const rng = sim.rng, base = need(DB.itemBases, it.base), k = it.ancient ? ANCIENT : 1; it.affixes = []; const used = new Set<string>(); let major = 0;
  const add = (d: AffixDef): void => { used.add(d.group); if (d.tier === 'major') major++; it.affixes.push(rollAffix(rng, d, it.ilvl, k)); }; for (const id of forced) add(need(DB.affixes, id));
  const n = Math.max(forced.length, affixCount(it.quality, it.ilvl, rng)), want = it.quality === 'magic' ? 0 : Math.ceil(n * 0.6);
  while (it.affixes.length < n) { let pool = affixPool(base.slot, sim.hero.cls, used, it.ilvl); if (!pool.length) break; if (major < want) { const m = pool.filter((a) => a.tier === 'major'); if (m.length) pool = m; } add(rng.weighted(pool, (a) => a.weight)); }
  it.affixes.sort((a, b) => Number(need(DB.affixes, b.id).tier === 'major') - Number(need(DB.affixes, a.id).tier === 'major'));
}
