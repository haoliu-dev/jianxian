import type { ItemInstance, ItemQuality, ItemSlot, SlotId } from '../data/types';
import type { DropKind } from '../core/events';
import { SLOTS } from '../data/types';
import { DB, need } from '../data/registry';
import { TIER } from '../data/curves';
import { clamp, dx, dz, hyp } from '../core/math';
import type { Actor } from './actor';
import type { Sim } from './sim';
import { mainK, rollItem } from './itemgen';
import { refreshHero } from './hero';
import { compareItem, fitsClass, isUpgrade, suitUp, tellSuits, upgradeScore } from './itemeval';
import { AWAY, awayClass, judgeOf } from './switch';
import { fire } from './powers';
import { EMBER, LOOT, PICKUP } from '../data/loot_tables';

/** toss 抛出 → rest 落地停留 → home 扑向主角。t 为当前阶段已过秒数，dur 为其时长；(fx,fz) 为本段起点。 */
export interface Drop { id: number; kind: DropKind; item: ItemInstance | null; key: string; amount: number; quality: ItemQuality | null; name: string; x: number; z: number; fx: number; fz: number; tx: number; tz: number; phase: 'toss' | 'rest' | 'home'; t: number; dur: number }

export function spawnDrop(sim: Sim, d: Partial<Drop> & Pick<Drop, 'kind'>, x: number, z: number, i = 0): Drop {
  const rng = sim.rng; const a = i * 2.4 + rng.range(-0.4, 0.4), r = 0.7 + Math.sqrt(i) * 0.75 + rng.next() * 0.4; const g = sim.map.grid.nearest(x + dx(a) * r, z + dz(a) * r, 0.35, 5) ?? { x, z };
  const drop: Drop = { id: sim.nextId(), item: null, key: '', amount: 1, quality: null, name: '', ...d, x, z, fx: x, fz: z, tx: g.x, tz: g.z, phase: 'toss', t: 0, dur: rng.range(0.42, 0.6) }; sim.drops.push(drop);
  sim.bus.emit('drop:spawn', { id: drop.id, kind: drop.kind, quality: drop.quality, ancient: drop.item?.ancient ?? false, x: g.x, z: g.z, fromX: x, fromZ: z }); return drop;
}
const ORDER: ItemQuality[] = ['magic', 'rare', 'legendary', 'set'];
/** 品质权重：boost 来自怪阶/宝箱，秘境层数抬高橙青，怜悯只作用于橙青。 */
export function qualityWeights(sim: Sim, boost: number): Record<ItemQuality, number> {
  const Q = LOOT.quality, h = sim.hero, up = boost * sim.diff.legendary * (1 + Math.max(0, h.pity - LOOT.pity.start) * LOOT.pity.step);
  return { magic: Q.magic / boost, rare: Q.rare * Math.sqrt(boost), legendary: Q.legendary * up, set: h.level >= LOOT.setFromLevel ? Q.set * up : 0 };
}
export function rollQuality(sim: Sim, boost: number): ItemQuality {
  const h = sim.hero, w = qualityWeights(sim, boost); const forced = h.pity >= LOOT.pity.cap; const q = sim.rng.weighted(forced ? (['legendary', 'set'] as ItemQuality[]) : ORDER, (e) => w[e]); if (q === 'legendary' || q === 'set') h.pity = 0; else h.pity++; return q;
}
export function dropItem(sim: Sim, lv: number, q: ItemQuality, x: number, z: number, i: number, source?: string, slot?: ItemSlot): void {
  /* 换过人的，一成归另两派（只玩一派的一件不少；说好给几件的奖励也不分）：不落地、不弹卡，闲下来再替他们比 */ if (source && !slot && Object.keys(sim.hero.kits).length && sim.rng.chance(AWAY)) { const { cls, as } = awayClass(sim), got = rollItem(as, lv, { quality: q, ...(source ? { source } : {}) }); got.isNew = false; sim.hero.mail.push({ cls, it: got }); if (got.legendary) sim.hero.seen['leg:' + got.legendary] = true; if (got.setPiece) sim.hero.seen['set:' + got.setPiece] = true; return; }
  const it = rollItem(sim, lv, { quality: q, ...(source ? { source } : {}), ...(slot ? { slot } : {}) }); spawnDrop(sim, { kind: 'item', item: it, quality: it.quality, name: it.name }, x, z, i); if (it.legendary) { sim.count('legendary'); sim.hero.seen['leg:' + it.legendary] = true; } if (it.setPiece) sim.hero.seen['set:' + it.setPiece] = true; }
const lvK = (lv: number): number => 1 + lv / 12;
/** 喷出 n 团余烬，总量 k×(1+等级/12)。 */
export function dropEmber(sim: Sim, lv: number, k: number, n: number, x: number, z: number, i: number): void { const each = Math.max(1, Math.round((k * lvK(lv) * sim.diff.gold) / n)); for (let j = 0; j < n; j++) spawnDrop(sim, { kind: 'ember', amount: each, name: '余烬' }, x, z, i + j); }
/** 久旱必雨：从身上最弱的部位补起，掷几件取提升最大的；一件像样的都没有才轮到下一处，全都不行就多斩几只再掷，绝不拿废件充数。兵刃隔几级才轮一次，免得满包都是剑。首只精英之前只给灵品，把宝品的惊喜留给它。 */
function dropRelief(sim: Sim, lv: number, x: number, z: number, i: number): void {
  const h = sim.hero, D = LOOT.dry, quality = h.seen.firstElite ? 'rare' : 'magic', S = h.stats, rank = (s: SlotId): number => { const e = h.equip[s]; return e ? e.ilvl * mainK(e) + (s === 'weapon' ? 0.5 : 0) : 0; };
  for (const s of SLOTS.filter((k) => k !== 'weapon' || lv >= (S.weapon_dry ?? 0) + D.weaponGap).sort((a, b) => rank(a) - rank(b))) {
    let best: ItemInstance | null = null, bv = 0; for (let k = 0; k < D.tries; k++) { const it = rollItem(sim, lv, { quality, slot: s.replace(/\d$/, '') as ItemSlot }), v = upgradeScore(sim, it); if (v > bv) { bv = v; best = it; } }
    if (!best || !isUpgrade(sim, best)) continue; if (s === 'weapon') S.weapon_dry = lv; h.dry = 0; spawnDrop(sim, { kind: 'item', item: best, quality: best.quality, name: best.name }, x, z, i); return;
  } h.dry -= 5;
}
/** 头目首杀的那一件：各部位都掷几件仙器，挑换上后总伤害刚好跨过 want 的；都不够就把物等一级级往上抬。 */
function dropPrize(sim: Sim, lv: number, want: number, x: number, z: number, i: number): void {
  let best: ItemInstance | null = null, bv = -1; for (let up = 0; up <= 8 && !(bv >= want && bv < want * 1.6); up++) for (const s of SLOTS) for (let k = 0; k < 3; k++) { const it = rollItem(sim, lv + up, { quality: 'legendary', slot: s.replace(/\d$/, '') as ItemSlot }), c = compareItem(sim, it, s); if (!c || c.verdict !== 'better' || c.dormant || c.toughness < -0.05) continue; if (bv < want ? c.damage > bv : c.damage >= want && c.damage < bv) { bv = c.damage; best = it; } }
  if (best) { if (best.legendary) sim.hero.seen['leg:' + best.legendary] = true; spawnDrop(sim, { kind: 'item', item: best, quality: best.quality, name: best.name }, x, z, i); }
}
/** 怪物死亡掉落。首只精英必给一件宝品兵刃：第一次变强要来得早、看得见。 */
export function dropFor(sim: Sim, m: Actor): void {
  const rng = sim.rng, T = TIER[m.tier], h = sim.hero, k = T.drops * (m.def?.dropMult ?? 1), L = LOOT.tier[m.tier], E = LOOT.ember[m.tier]; let i = 0; const lv = Math.max(1, m.level);
  // 气血珠：血少时更慷慨
  const low = 1 - sim.player.life / sim.player.maxLife; if (rng.chance(Math.min(1, (0.035 + low * 0.07) * Math.min(6, k)))) spawnDrop(sim, { kind: 'orb', name: '精血' }, m.x, m.z, i++);
  const want = LOOT.chance * k * LOOT.early(h.level); const n = Math.max(L.min, Math.min(L.max, Math.floor(want) + (rng.chance(want % 1) ? 1 : 0))); const floor = LOOT.floor[m.tier];
  for (let j = 0; j < n || (j === 0 && m.elite && !h.seen.firstElite); j++) { let q = rollQuality(sim, L.boost); if (j === 0 && q === 'magic' && (floor || !h.seen.firstElite)) q = floor ?? (m.elite ? 'rare' : q); dropItem(sim, lv, q, m.x, m.z, i++, m.defId, m.elite && !h.seen.firstElite ? 'weapon' : undefined); if (m.elite) h.seen.firstElite = true; }
  if (++h.dry >= LOOT.dry.kills(h.level)) dropRelief(sim, lv, m.x, m.z, i++);
  if (m.boss) for (const id of m.boss.def.drops?.legendary ?? []) if (rng.chance(0.35) && DB.legendaries.has(id)) { const it = rollItem(sim, lv, { legendary: id }); h.seen['leg:' + id] = true; spawnDrop(sim, { kind: 'item', item: it, quality: 'legendary', name: it.name }, m.x, m.z, i++); }
  const first = m.boss?.def.drops?.first; if (first && !h.seen['first:' + m.defId]) { h.seen['first:' + m.defId] = true; dropPrize(sim, lv, first, m.x, m.z, i++); }
  if (rng.chance(E.chance)) dropEmber(sim, lv, E.k, E.n, m.x, m.z, i);
}

// ───── 自动拾取 ─────
/** 起手微微后撤，随后越来越快地扎进主角。u 0..1 → 0..1。 */
export const homeEase = (u: number): number => u * u * (2.1 * u - 1.1);
const holdOf = (d: Drop): number => { const H = PICKUP.hold; return d.kind !== 'item' ? H.misc : d.quality === 'legendary' || d.quality === 'set' ? H.high : d.quality === 'rare' ? H.rare : H.magic; };
/** 不限距离、不挡怪物、不打断动作；主角倒下时原地等。 */
export function tickDrops(sim: Sim, dt: number): void {
  const P = sim.player; for (let i = sim.drops.length - 1; i >= 0; i--) {
    const d = sim.drops[i]; if (!d) continue; if (P.dead && d.phase === 'home') { d.phase = 'rest'; d.t = 0; continue; } d.t += dt; const u = Math.min(1, d.t / d.dur);
    if (d.phase === 'toss') { d.x = d.fx + (d.tx - d.fx) * u; d.z = d.fz + (d.tz - d.fz) * u; if (u >= 1) { d.phase = 'rest'; d.t = 0; d.dur = holdOf(d); sim.bus.emit('drop:land', { id: d.id, kind: d.kind, quality: d.quality, ancient: d.item?.ancient ?? false, x: d.x, z: d.z }); } continue; }
    if (d.phase === 'rest') { if (u < 1 || P.dead) continue; if (d.kind === 'orb' && P.life >= P.maxLife) { if (d.t > PICKUP.orbLife) sim.drops.splice(i, 1); continue; } d.phase = 'home'; d.t = 0; d.fx = d.x; d.fz = d.z; const F = PICKUP.fly; d.dur = clamp(F.base + hyp(P.x - d.x, P.z - d.z) * F.perM, 0, F.max); sim.bus.emit('drop:fly', { id: d.id, kind: d.kind, quality: d.quality, x: d.x, z: d.z }); continue; }
    if (u >= 1) { sim.drops.splice(i, 1); receive(sim, d); continue; } const e = homeEase(u); d.x = d.fx + (P.x - d.fx) * e; d.z = d.fz + (P.z - d.fz) * e;
  }
}
/** 离开区域前把地上的一切收入囊中，什么都不会丢。 */
export function collectDrops(sim: Sim): void { for (const d of sim.drops) if (d.kind !== 'orb') receive(sim, d); sim.drops = []; }
const chains = new WeakMap<Sim, { kind: DropKind; n: number; at: number }>();
/** 这件能填上的空部位；没有则 null。 */
function emptyFor(sim: Sim, it: ItemInstance): SlotId | null { const b = need(DB.itemBases, it.base), E = sim.hero.equip; if (!fitsClass(it, sim.hero.cls)) return null; return (b.slot === 'ring' ? (['ring1', 'ring2'] as const) : [b.slot as SlotId]).find((s) => !E[s]) ?? null; }
function receive(sim: Sim, d: Drop): void {
  const h = sim.hero, P = sim.player; let upgrade = false, ember = 0, worn = false; const c = chains.get(sim), n = c && c.kind === d.kind && sim.time - c.at < PICKUP.chain ? c.n + 1 : 0; chains.set(sim, { kind: d.kind, n, at: sim.time });
  const bare = d.item ? emptyFor(sim, d.item) : null;
  if (d.item && bare) { if (stow(sim, d.item)) worn = sim.equipFromBag(h.bag.indexOf(d.item), bare); else ember = dissolve(sim, d.item); }
  else if (d.item) { upgrade = isUpgrade(sim, d.item); const keep = upgrade || ORDER.indexOf(d.item.quality) >= ORDER.indexOf(keepQuality(sim)); if (!keep || !stow(sim, d.item)) ember = dissolve(sim, d.item); else upgrade ||= suitUp(sim, d.item); }
  else if (d.kind === 'ember') h.ember += d.amount; else if (d.kind === 'orb') { sim.heal(P, P.maxLife * 0.12, 'orb'); fire(sim, P, 'pickupOrb'); }
  if (worn || upgrade) h.dry = 0;
  sim.bus.emit('drop:pickup', { id: d.id, kind: d.kind, quality: d.quality, amount: d.amount, name: d.name, x: P.x, z: P.z, chain: n, uid: d.item?.uid ?? 0, upgrade, ember, worn });
  if (d.item?.set && !ember) tellSuits(sim);
}

// ───── 行囊：永远装得下 ─────
/** 当前实际保留的最低品质。 */
export const keepQuality = (sim: Sim): 'rare' | 'legendary' => (sim.hero.keep === 'rare' ? 'rare' : 'legendary');
export const emberOf = (it: ItemInstance): number => Math.max(1, Math.round(EMBER[it.quality] * lvK(it.ilvl) * (it.ancient ? 2 : 1)));
/** 化为余烬；仙器能力录入万宝录，录过的留较高的数值。返回所得。 */
export function dissolve(sim: Sim, it: ItemInstance): number { const h = sim.hero, id = it.legendary; if (id) { const v = it.roll ?? 0; if (!(h.codex[id]! >= v)) { h.codex[id] = v; if (h.codexActive.includes(id)) refreshHero(sim); } } const n = emberOf(it); sim.hero.ember += n; sim.count('salvage'); return n; }
/** 收入行囊；满了先化掉最弱的一件（未上锁、非提升优先，可拆的先走，能成套的留到最后）。全部上锁则返回 false。 */
export function stow(sim: Sim, it: ItemInstance): boolean {
  const b = sim.hero.bag; let i = b.indexOf(null); if (i < 0) { let w = 1e9; b.forEach((x, j) => { if (!x || x.locked) return; const o = judgeOf(sim, x), u = upgradeScore(o, x), s = (isUpgrade(o, x) ? 100 : compareItem(o, x)?.salvageable === false ? 50 : 0) + ORDER.indexOf(x.quality) * 10 + Math.max(-5, u); if (s < w) { w = s; i = j; } }); if (i < 0) return false; dissolve(sim, b[i]!); sim.bus.emit('item:salvage', { count: 1 }); } b[i] = it; return true;
}
