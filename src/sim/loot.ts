import type { ItemInstance, ItemQuality } from '../data/types';
import { DB } from '../data/registry';
import { TIER, goldDrop } from '../data/curves';
import { dx, dz } from '../core/math';
import type { Actor } from './actor';
import type { Sim } from './sim';
import { rollItem } from './items';

export interface Drop { id: number; kind: 'item' | 'gold' | 'orb' | 'material' | 'gem'; item: ItemInstance | null; key: string; amount: number; quality: ItemQuality | null; name: string; x: number; z: number; fx: number; fz: number; t: number; fly: number; landed: boolean; magnet: boolean; age: number }

export function spawnDrop(sim: Sim, d: Partial<Drop> & Pick<Drop, 'kind'>, x: number, z: number, i = 0): Drop {
  const rng = sim.rng; const a = i * 2.4 + rng.range(-0.4, 0.4), r = 0.7 + Math.sqrt(i) * 0.75 + rng.next() * 0.4; const g = sim.map.grid.nearest(x + dx(a) * r, z + dz(a) * r, 0.35, 5) ?? { x, z };
  const drop: Drop = { id: sim.nextId(), item: null, key: '', amount: 1, quality: null, name: '', ...d, x: g.x, z: g.z, fx: x, fz: z, t: 0, fly: rng.range(0.42, 0.6), landed: false, magnet: false, age: 0 }; sim.drops.push(drop);
  sim.bus.emit('drop:spawn', { id: drop.id, kind: drop.kind, quality: drop.quality, ancient: drop.item?.ancient ?? false, x: drop.x, z: drop.z, fromX: x, fromZ: z }); return drop;
}
const Q_BASE: Record<ItemQuality, number> = { common: 46, magic: 38, rare: 13, legendary: 0.75, set: 0.25 };
export function rollQuality(sim: Sim, boost: number): ItemQuality {
  const h = sim.hero; const luck = 1 + sim.player.stats.get('luck'); const leg = (Q_BASE.legendary * boost * luck * sim.diff.legendary) * (1 + h.pity * 0.02); const set = h.level >= 20 ? Q_BASE.set * boost * luck * sim.diff.legendary : 0; const w: [ItemQuality, number][] = [['common', Q_BASE.common / boost], ['magic', Q_BASE.magic], ['rare', Q_BASE.rare * Math.sqrt(boost) * luck], ['legendary', leg], ['set', set]];
  const q = sim.rng.weighted(w, (e) => e[1])[0]; if (q === 'legendary' || q === 'set') h.pity = 0; else h.pity++; return q;
}
export function dropItem(sim: Sim, lv: number, q: ItemQuality, x: number, z: number, i: number, source?: string): void { const it = rollItem(sim, lv, { quality: q, ...(source ? { source } : {}) }); spawnDrop(sim, { kind: 'item', item: it, quality: it.quality, name: it.name }, x, z, i); if (it.legendary) sim.count('legendary'); }
/** 怪物死亡掉落。 */
export function dropFor(sim: Sim, m: Actor): void {
  const rng = sim.rng, T = TIER[m.tier], h = sim.hero, k = T.drops * (m.def?.dropMult ?? 1); let i = 0; const lv = Math.max(1, m.level);
  if (rng.chance(Math.min(1, 0.3 * k))) spawnDrop(sim, { kind: 'gold', amount: Math.round(goldDrop(lv) * rng.range(0.6, 1.5) * Math.sqrt(k) * sim.diff.gold * (1 + sim.player.stats.get('goldFind'))), name: '灵石' }, m.x, m.z, i++);
  // 气血珠：血少时更慷慨
  const low = 1 - sim.player.life / sim.player.maxLife; if (rng.chance(Math.min(1, (0.035 + low * 0.07) * Math.min(6, k)))) spawnDrop(sim, { kind: 'orb', name: '精血' }, m.x, m.z, i++);
  let n = 0; const chance = 0.13 * k * sim.diff.loot; n = Math.floor(chance) + (rng.chance(chance % 1) ? 1 : 0); const boost = m.tier === 'trash' ? 1 : m.tier === 'blue' ? 1.7 : m.tier === 'gold' ? 3 : m.tier === 'miniboss' ? 4 : 5;
  if (m.tier === 'blue' || m.tier === 'gold' || m.tier === 'miniboss' || m.tier === 'boss') { n = Math.max(m.tier === 'blue' ? 1 : m.tier === 'gold' ? 3 : 5, Math.min(n, 9)); }
  for (let j = 0; j < n; j++) { let q = rollQuality(sim, boost); if (j === 0 && m.elite && !h.seen.firstElite) { q = 'rare'; } else if (j === 0 && m.tier !== 'trash' && m.tier !== 'minion_of_gold' && q === 'common') q = m.tier === 'blue' ? 'magic' : 'rare'; dropItem(sim, lv, q, m.x, m.z, i++, m.defId); } if (m.elite) h.seen.firstElite = true;
  if (m.boss) for (const id of m.boss.def.drops?.legendary ?? []) if (rng.chance(0.35) && DB.legendaries.has(id)) { const it = rollItem(sim, lv, { legendary: id }); spawnDrop(sim, { kind: 'item', item: it, quality: 'legendary', name: it.name }, m.x, m.z, i++); }
  if (m.elite) spawnDrop(sim, { kind: 'material', key: 'essence', amount: rng.int(1, 3), name: '灵髓' }, m.x, m.z, i++);
}
