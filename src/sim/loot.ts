import type { DropKind } from '../core/events';
import { TIER } from '../data/curves';
import { clamp, dx, dz, hyp } from '../core/math';
import type { Actor } from './actor';
import type { Sim } from './sim';
import { attach, charmDue, dropScroll, gainCharm, giveCharm, type Scroll } from './scrolls';
import { fire } from './powers';
import { LOOT, PICKUP } from '../data/loot_tables';

/** toss 抛出 → rest 落地停留 → home 扑向主角。t 为当前阶段已过秒数，dur 为其时长；(fx,fz) 为本段起点。scroll 是属性卷的内容，key 是特效卷的 id。 */
export interface Drop { id: number; kind: DropKind; scroll: Scroll | null; key: string; amount: number; name: string; x: number; z: number; fx: number; fz: number; tx: number; tz: number; phase: 'toss' | 'rest' | 'home'; t: number; dur: number }

export function spawnDrop(sim: Sim, d: Partial<Drop> & Pick<Drop, 'kind'>, x: number, z: number, i = 0): Drop {
  const rng = sim.rng; const a = i * 2.4 + rng.range(-0.4, 0.4), r = 0.7 + Math.sqrt(i) * 0.75 + rng.next() * 0.4; const g = sim.map.grid.nearest(x + dx(a) * r, z + dz(a) * r, 0.35, 5) ?? { x, z };
  const drop: Drop = { id: sim.nextId(), scroll: null, key: '', amount: 1, name: '', ...d, x, z, fx: x, fz: z, tx: g.x, tz: g.z, phase: 'toss', t: 0, dur: rng.range(0.42, 0.6) }; sim.drops.push(drop);
  sim.bus.emit('drop:spawn', { id: drop.id, kind: drop.kind, x: g.x, z: g.z, fromX: x, fromZ: z }); return drop;
}
const lvK = (lv: number): number => 1 + lv / 12;
/** 喷出 n 团余烬，总量 k×(1+等级/12)。 */
export function dropEmber(sim: Sim, lv: number, k: number, n: number, x: number, z: number, i: number): void { const each = Math.max(1, Math.round((k * lvK(lv) * sim.diff.gold) / n)); for (let j = 0; j < n; j++) spawnDrop(sim, { kind: 'ember', amount: each, name: '余烬' }, x, z, i + j); }
/** 怪物死亡掉落。首只精英必给一张新特效：第一次换打法要来得早、看得见。 */
export function dropFor(sim: Sim, m: Actor): void {
  const rng = sim.rng, T = TIER[m.tier], h = sim.hero, k = T.drops * (m.def?.dropMult ?? 1), L = LOOT.tier[m.tier], E = LOOT.ember[m.tier], lv = Math.max(1, Math.min(h.level, m.level)), layer = sim.diff.layer > 1 ? sim.diff.layer : 0; let i = 0;
  // 气血珠：血少时更慷慨
  const low = 1 - sim.player.life / sim.player.maxLife; if (rng.chance(Math.min(1, (0.035 + low * 0.07) * Math.min(6, k)))) spawnDrop(sim, { kind: 'orb', name: '精血' }, m.x, m.z, i++);
  const want = LOOT.chance * k * LOOT.early(h.level), n = Math.max(L.min, Math.min(L.max, Math.floor(want) + (rng.chance(want % 1) ? 1 : 0))); for (let j = 0; j < n; j++) dropScroll(sim, lv, layer, m.x, m.z, i++);
  if (++h.dry >= LOOT.dry(h.level)) { if (dropScroll(sim, lv, layer, m.x, m.z, i++, true)) h.dry = 0; else h.dry -= 20; }
  const first = m.boss?.def.drops?.first && !h.seen['first:' + m.defId]; if (first) h.seen['first:' + m.defId] = true;
  if (m.elite && !h.seen.firstElite || first) { h.seen.firstElite = true; giveCharm(sim, m.x, m.z); } else if (charmDue(h, m.elite) && sim.map.def.kind !== 'rift') giveCharm(sim, m.x, m.z);
  if (rng.chance(E.chance)) dropEmber(sim, lv, E.k, E.n, m.x, m.z, i);
}

// ───── 自动拾取 ─────
/** 起手微微后撤，随后越来越快地扎进主角。u 0..1 → 0..1。 */
export const homeEase = (u: number): number => u * u * (2.1 * u - 1.1);
const holdOf = (d: Drop): number => { const H = PICKUP.hold; return d.kind === 'charm' ? H.charm : d.kind === 'scroll' ? H.scroll : H.misc; };
/** 不限距离、不挡怪物、不打断动作；主角倒下时原地等。 */
export function tickDrops(sim: Sim, dt: number): void {
  const P = sim.player; for (let i = sim.drops.length - 1; i >= 0; i--) {
    const d = sim.drops[i]; if (!d) continue; if (P.dead && d.phase === 'home') { d.phase = 'rest'; d.t = 0; continue; } d.t += dt; const u = Math.min(1, d.t / d.dur);
    if (d.phase === 'toss') { d.x = d.fx + (d.tx - d.fx) * u; d.z = d.fz + (d.tz - d.fz) * u; if (u >= 1) { d.phase = 'rest'; d.t = 0; d.dur = holdOf(d); sim.bus.emit('drop:land', { id: d.id, kind: d.kind, x: d.x, z: d.z }); } continue; }
    if (d.phase === 'rest') { if (u < 1 || P.dead) continue; if (d.kind === 'orb' && P.life >= P.maxLife) { if (d.t > PICKUP.orbLife) sim.drops.splice(i, 1); continue; } d.phase = 'home'; d.t = 0; d.fx = d.x; d.fz = d.z; const F = PICKUP.fly; d.dur = clamp(F.base + hyp(P.x - d.x, P.z - d.z) * F.perM, 0, F.max); sim.bus.emit('drop:fly', { id: d.id, kind: d.kind, x: d.x, z: d.z }); continue; }
    if (u >= 1) { sim.drops.splice(i, 1); receive(sim, d); continue; } const e = homeEase(u); d.x = d.fx + (P.x - d.fx) * e; d.z = d.fz + (P.z - d.fz) * e;
  }
}
/** 离开区域前把地上的一切收入囊中，什么都不会丢。 */
export function collectDrops(sim: Sim): void { const l = sim.drops; sim.drops = []; for (const d of l) if (d.kind !== 'orb') receive(sim, d); }
const chains = new WeakMap<Sim, { kind: DropKind; n: number; at: number }>();
function receive(sim: Sim, d: Drop): void {
  const h = sim.hero, P = sim.player; let ember = 0, up: { slot: Scroll['slot']; attr: Scroll['attr']; from: number; to: number } | undefined; const c = chains.get(sim), n = c && c.kind === d.kind && sim.time - c.at < PICKUP.chain ? c.n + 1 : 0; chains.set(sim, { kind: d.kind, n, at: sim.time });
  if (d.scroll) { const { slot, attr, value } = d.scroll, from = attach(sim, d.scroll); if (from === null) h.ember += ember = Math.max(1, Math.round(LOOT.scrap * lvK(h.level))); else { h.dry = 0; up = { slot, attr, from, to: value }; } }
  else if (d.kind === 'charm') gainCharm(sim, d.key); else if (d.kind === 'ember') h.ember += d.amount; else if (d.kind === 'orb') { sim.heal(P, P.maxLife * 0.12, 'orb'); fire(sim, P, 'pickupOrb'); }
  sim.bus.emit('drop:pickup', { id: d.id, kind: d.kind, amount: d.amount, name: d.name, x: P.x, z: P.z, chain: n, ember, ...(up ? { up } : {}) });
}
