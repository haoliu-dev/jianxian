import type { AffixDef, ItemBaseDef, ItemInstance, ItemQuality, ItemSlot, RolledAffix } from '../data/types';
import { QUALITY_NAME } from '../data/types';
import { DB, need } from '../data/registry';
import { armorBase, weaponBase } from '../data/curves';
import type { Rng } from '../core/rng';
import type { Sim } from './sim';

let uid = 1; export const setUid = (n: number) => { uid = Math.max(uid, n); }; export const newUid = () => uid++;
const SLOT_W: Record<ItemSlot, number> = { weapon: 1.4, offhand: 0.9, head: 1, chest: 1, bracer: 1, belt: 1, boots: 1, amulet: 0.7, ring: 1.1 };
const ARMOR_K: Partial<Record<ItemSlot, number>> = { head: 1, chest: 1.6, bracer: 0.7, belt: 0.7, boots: 0.8, offhand: 0.8 };
export interface RollOpts { quality?: ItemQuality; slot?: ItemSlot; legendary?: string; setPiece?: string; source?: string; ancientChance?: number }

/** 词缀在某物等的 roll 区间（档间插值）。 */
export function affixRange(d: AffixDef, ilvl: number): [number, number] { const r = d.rolls; let i = 0; while (i < r.length - 1 && r[i + 1]!.ilvl <= ilvl) i++; const a = r[i]!, b = r[i + 1]; if (!b) return [a.min, a.max]; const k = Math.max(0, (ilvl - a.ilvl) / (b.ilvl - a.ilvl)); return [a.min + (b.min - a.min) * k, a.max + (b.max - a.max) * k]; }
export function rollAffix(rng: Rng, d: AffixDef, ilvl: number, k = 1): RolledAffix { const [lo, hi] = affixRange(d, ilvl); const p = 10 ** (d.decimals ?? (d.pct ? 3 : 0)); const f = (v: number) => Math.round(v * k * p) / p; return { id: d.id, value: f(rng.range(lo, hi)), min: f(lo), max: f(hi) }; }
export function affixPool(slot: ItemSlot, cls: string, used: Set<string>): AffixDef[] { return [...DB.affixes.values()].filter((a) => a.slots.includes(slot) && (!a.cls || a.cls === cls) && !used.has(a.group)); }

export function rollItem(sim: Sim, ilvl: number, o: RollOpts = {}): ItemInstance {
  const rng = sim.rng, cls = sim.hero.cls; let q: ItemQuality = o.quality ?? 'common'; let base: ItemBaseDef | undefined; let leg = o.legendary ? DB.legendaries.get(o.legendary) : undefined; let setId: string | undefined, piece = o.setPiece;
  if (q === 'set' && !piece) { const all = [...DB.sets.values()].filter((s) => s.cls === cls && (s.minLevel ?? 0) <= ilvl).flatMap((s) => s.pieces.map((p) => p.id)); if (all.length) piece = rng.pick(all); else q = 'legendary'; }
  if (piece) { for (const s of DB.sets.values()) { const p = s.pieces.find((x) => x.id === piece); if (p) { setId = s.id; base = need(DB.itemBases, p.base); q = 'set'; } } }
  if (q === 'legendary' && !leg) { const pool = [...DB.legendaries.values()].filter((l) => (!l.cls || l.cls === cls) && (l.minLevel ?? 0) <= ilvl && (!l.source || (o.source !== undefined && l.source.includes(o.source))) && (!o.slot || need(DB.itemBases, l.base).slot === o.slot)); if (pool.length) leg = rng.weighted(pool, (l) => (l.weight ?? 1) * (l.source ? 3 : 1)); else q = 'rare'; }
  if (leg) { q = 'legendary'; base = need(DB.itemBases, leg.base); }
  if (!base) { const slots = Object.keys(SLOT_W) as ItemSlot[]; const slot = o.slot ?? rng.weighted(slots, (s) => SLOT_W[s]); const c = [...DB.itemBases.values()].filter((b) => b.slot === slot && b.minLevel <= ilvl && (!b.cls || b.cls === cls)); if (!c.length) throw new Error(`没有可用底材: ${slot} ${cls}`); const top = Math.max(...c.map((b) => b.minLevel)); base = rng.pick(c.filter((b) => b.minLevel >= top - 8)); }
  const slot = base.slot; const ancient = (q === 'legendary' || q === 'set') && rng.chance(o.ancientChance ?? 0.08); const k = ancient ? 1.3 : 1; const qk = { common: 0.92, magic: 1, rare: 1.08, legendary: 1.18, set: 1.18 }[q] * k;
  const it: ItemInstance = { uid: newUid(), base: base.id, quality: q, ilvl, name: base.name, affixes: [], isNew: true }; if (ancient) it.ancient = true;
  if (slot === 'weapon') { const avg = weaponBase(ilvl) * (base.damageMult ?? 1) * qk * rng.range(0.94, 1.06); it.damage = [Math.round(avg * 0.8), Math.round(avg * 1.2)]; } else if (ARMOR_K[slot]) it.armor = Math.round(armorBase(ilvl) * ARMOR_K[slot]! * (base.armorMult ?? 1) * qk * rng.range(0.92, 1.08));
  if (base.implicit) it.implicits = base.implicit.map((m) => ({ stat: m.stat, value: Math.round(rng.range(m.min, m.max) * 1000) / 1000, ...(m.kind ? { kind: m.kind } : {}) }));
  const used = new Set<string>(); const add = (d: AffixDef) => { used.add(d.group); it.affixes.push(rollAffix(rng, d, ilvl, k)); }; const forced = leg?.affixes ?? (setId ? DB.sets.get(setId)!.pieces.find((p) => p.id === piece)?.affixes : undefined) ?? []; for (const id of forced) add(need(DB.affixes, id));
  const n = q === 'common' ? 0 : q === 'magic' ? rng.int(1, 2) : q === 'rare' ? rng.int(3, 5) : 5; let major = 0; while (it.affixes.length < n) { let pool = affixPool(slot, cls, used); if (!pool.length) break; if (major < 2 && q !== 'magic') { const m = pool.filter((a) => a.tier === 'major'); if (m.length) pool = m; } const d = rng.weighted(pool, (a) => a.weight); if (d.tier === 'major') major++; add(d); }
  if (leg) { it.legendary = leg.id; it.name = leg.name; if (leg.roll) { const { min, max, step = 0.01 } = leg.roll; it.roll = Math.round(rng.range(min, max) / step) * step; } } else if (setId) { it.set = setId; it.setPiece = piece!; it.name = DB.sets.get(setId)!.pieces.find((p) => p.id === piece)!.name; } else if (q === 'rare') it.name = rng.pick(['玄霜', '赤渊', '残阳', '孤鸿', '断岳', '听雨', '无归', '镇魂', '照影', '焚心', '沉渊', '折柳', '寒蝉', '惊鹊', '渡厄']) + '·' + base.name; else if (q === 'magic') it.name = rng.pick(['灵纹', '淬炼', '养锋', '沐月', '凝露', '承露']) + base.name;
  const sock = slot === 'weapon' || slot === 'head' || slot === 'offhand' ? 1 : slot === 'chest' ? 2 : 0; if (sock && ilvl >= 10 && rng.chance(q === 'rare' ? 0.3 : q === 'legendary' || q === 'set' ? 0.6 : 0)) it.sockets = new Array<null>(rng.int(1, sock)).fill(null);
  return it;
}
/** 粗略评分：用于自动比较箭头。 */
export function itemScore(it: ItemInstance): number { let s = (it.damage ? (it.damage[0] + it.damage[1]) * 2.2 : 0) + (it.armor ?? 0) * 0.5; for (const a of it.affixes) { const d = DB.affixes.get(a.id); if (d) s += (d.tier === 'major' ? 1.6 : 1) * (a.max > 0 ? a.value / a.max : 0.5) * (8 + it.ilvl * 1.6); } if (it.legendary || it.set) s *= 1.35; return s; }
export function describeAffix(a: RolledAffix): string { const d = DB.affixes.get(a.id); if (!d) return ''; const v = d.pct ? (a.value * 100).toFixed(1).replace(/\.0$/, '') + '%' : String(a.value); return d.text.replace('{v}', v); }
export const qualityLabel = (it: ItemInstance) => (it.ancient ? '上古' : '') + QUALITY_NAME[it.quality];
