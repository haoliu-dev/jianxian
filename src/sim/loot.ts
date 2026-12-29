import type { ItemInstance, ItemQuality } from '../data/types';
import { DB } from '../data/registry';
import { TIER, goldDrop } from '../data/curves';
import { dx, dz } from '../core/math';
import type { Actor } from './actor';
import type { Sim } from './sim';
import { rollItem } from './itemgen';
import { LOOT, MATERIAL_NAME } from '../data/loot_tables';

export interface Drop { id: number; kind: 'item' | 'gold' | 'orb' | 'material' | 'gem'; item: ItemInstance | null; key: string; amount: number; quality: ItemQuality | null; name: string; x: number; z: number; fx: number; fz: number; t: number; fly: number; landed: boolean; magnet: boolean; age: number }

export function spawnDrop(sim: Sim, d: Partial<Drop> & Pick<Drop, 'kind'>, x: number, z: number, i = 0): Drop {
  const rng = sim.rng; const a = i * 2.4 + rng.range(-0.4, 0.4), r = 0.7 + Math.sqrt(i) * 0.75 + rng.next() * 0.4; const g = sim.map.grid.nearest(x + dx(a) * r, z + dz(a) * r, 0.35, 5) ?? { x, z };
  const drop: Drop = { id: sim.nextId(), item: null, key: '', amount: 1, quality: null, name: '', ...d, x: g.x, z: g.z, fx: x, fz: z, t: 0, fly: rng.range(0.42, 0.6), landed: false, magnet: false, age: 0 }; sim.drops.push(drop);
  sim.bus.emit('drop:spawn', { id: drop.id, kind: drop.kind, quality: drop.quality, ancient: drop.item?.ancient ?? false, x: drop.x, z: drop.z, fromX: x, fromZ: z }); return drop;
}
const ORDER: ItemQuality[] = ['common', 'magic', 'rare', 'legendary', 'set'];
/** 品质权重：boost 来自怪阶/宝箱，气运与难度抬高宝/橙/青，怜悯只作用于橙青。 */
export function qualityWeights(sim: Sim, boost: number): Record<ItemQuality, number> {
  const Q = LOOT.quality, h = sim.hero, luck = 1 + sim.player.stats.get('luck'), up = boost * luck * sim.diff.legendary * (1 + Math.max(0, h.pity - LOOT.pity.start) * LOOT.pity.step);
  return { common: Q.common / boost, magic: Q.magic, rare: Q.rare * Math.sqrt(boost) * luck, legendary: Q.legendary * up, set: h.level >= LOOT.setFromLevel ? Q.set * up : 0 };
}
export function rollQuality(sim: Sim, boost: number): ItemQuality {
  const h = sim.hero, w = qualityWeights(sim, boost); const forced = h.pity >= LOOT.pity.cap; const q = sim.rng.weighted(forced ? (['legendary', 'set'] as ItemQuality[]) : ORDER, (e) => w[e]); if (q === 'legendary' || q === 'set') h.pity = 0; else h.pity++; return q;
}
export function dropItem(sim: Sim, lv: number, q: ItemQuality, x: number, z: number, i: number, source?: string): void { const it = rollItem(sim, lv, { quality: q, ...(source ? { source } : {}) }); spawnDrop(sim, { kind: 'item', item: it, quality: it.quality, name: it.name }, x, z, i); if (it.legendary) { sim.count('legendary'); sim.hero.seen['leg:' + it.legendary] = true; } if (it.setPiece) sim.hero.seen['set:' + it.setPiece] = true; }
/** 掉一颗寻常宝石：阶数随等级与难度。 */
export function dropGem(sim: Sim, lv: number, x: number, z: number, i: number): void { const g = sim.rng.pick([...DB.gems.values()]); const t = Math.min(4, Math.floor((lv - LOOT.gem.from) / 14) + (sim.diff.tier >= 3 ? 1 : 0)); spawnDrop(sim, { kind: 'gem', key: `${g.id}:${t}`, amount: 1, name: g.tiers[t]! }, x, z, i); }
/** 怪物死亡掉落。 */
export function dropFor(sim: Sim, m: Actor): void {
  const rng = sim.rng, T = TIER[m.tier], h = sim.hero, k = T.drops * (m.def?.dropMult ?? 1), L = LOOT.tier[m.tier]; let i = 0; const lv = Math.max(1, m.level);
  if (rng.chance(Math.min(1, 0.3 * k))) spawnDrop(sim, { kind: 'gold', amount: Math.max(1, Math.round(goldDrop(lv) * rng.range(0.6, 1.5) * Math.sqrt(k) * sim.diff.gold * (1 + sim.player.stats.get('goldFind')))), name: '灵石' }, m.x, m.z, i++);
  // 气血珠：血少时更慷慨
  const low = 1 - sim.player.life / sim.player.maxLife; if (rng.chance(Math.min(1, (0.035 + low * 0.07) * Math.min(6, k)))) spawnDrop(sim, { kind: 'orb', name: '精血' }, m.x, m.z, i++);
  const want = LOOT.chance * k * sim.diff.loot; const n = Math.max(L.min, Math.min(L.max, Math.floor(want) + (rng.chance(want % 1) ? 1 : 0))); const floor = LOOT.floor[m.tier];
  for (let j = 0; j < n; j++) { let q = rollQuality(sim, L.boost); if (j === 0 && m.elite && !h.seen.firstElite) q = 'rare'; else if (j === 0 && floor && ORDER.indexOf(q) < ORDER.indexOf(floor)) q = floor; dropItem(sim, lv, q, m.x, m.z, i++, m.defId); } if (m.elite) h.seen.firstElite = true;
  if (m.boss) for (const id of m.boss.def.drops?.legendary ?? []) if (rng.chance(0.35) && DB.legendaries.has(id)) { const it = rollItem(sim, lv, { legendary: id }); h.seen['leg:' + id] = true; spawnDrop(sim, { kind: 'item', item: it, quality: 'legendary', name: it.name }, m.x, m.z, i++); }
  if (h.level >= LOOT.gem.from && DB.gems.size && rng.chance(LOOT.gem.chance[m.tier] * Math.sqrt(sim.diff.loot))) dropGem(sim, lv, m.x, m.z, i++);
  if (m.elite) spawnDrop(sim, { kind: 'material', key: 'essence', amount: rng.int(1, 3), name: MATERIAL_NAME.essence! }, m.x, m.z, i++);
}
