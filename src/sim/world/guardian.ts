import { DB } from '../../data/registry';
import { clamp, dirOf, dx, dz, hyp } from '../../core/math';
import type { Actor } from '../actor';
import type { Sim } from '../sim';

/** 烬渊每五层一位大头目守关，三位轮替。招式与破绽和正传一样，只是没有对白、没有过场，圈场按脚下那块地收窄。 */
const ORDER = ['rg_corpse', 'rg_infant', 'rg_wuxiang'] as const;
/** 每过一轮(三位都见过)多叠一条；次序固定，玩家知道下一轮要多防什么。只挑单打独斗也成立的词缀。 */
const AFFIX = ['thunder_ring', 'frost', 'sentry', 'swift'] as const;
export interface Guard { id: (typeof ORDER)[number]; name: string; affixes: string[] }
export function guardOf(layer: number): Guard | null {
  if (layer < 5 || layer % 5) return null; const n = layer / 5 - 1, id = ORDER[n % 3]!; return { id, name: DB.bosses.get(id)?.name ?? '', affixes: AFFIX.slice(0, Math.floor(n / 3) + 1) };
}
/** 主角走得到的最宽敞处：宽敞优先，其次近。 */
function hall(sim: Sim): { x: number; z: number; r: number } {
  const g = sim.map.grid, P = sim.player; let best = { x: P.x, z: P.z, r: g.dist(P.x, P.z) }, bs = Math.min(best.r, 12);
  for (let L = 3; L <= 36; L += 3) for (let i = 0; i < 16; i++) { const u = (i / 16) * 6.283 + L, x = P.x + dx(u) * L, z = P.z + dz(u) * L, r = g.dist(x, z), s = Math.min(r, 12) - L * 0.05; if (s <= bs || r < 2 || !g.findPath(P.x, P.z, x, z, 0.5)) continue; bs = s; best = { x, z, r }; }
  return best;
}
/** 守关头目现身：四下的杂兵散去，主角若离得远便被拽进圈里。自己会发 boss:start。 */
export function spawnGuard(sim: Sim, layer: number, at?: { x: number; z: number; r: number }): Actor {
  const G = guardOf(layer) ?? guardOf(5)!, P = sim.player, h = at ?? hall(sim), R = clamp(h.r + 2, 9, DB.bosses.get(G.id)?.arenaR ?? 14), g = sim.map.grid.nearest(h.x, h.z, 1.2, 8) ?? h;
  for (const o of sim.actors) if (o.kind === 'monster' && !o.dead && !o.good && hyp(o.x - g.x, o.z - g.z) < R + 4) { sim.bus.emit('fx', { id: 'summon_end', x: o.x, z: o.z, y: 0, dir: 0, scale: 1, actor: o.id }); sim.despawn(o); }
  const a = sim.spawnMonster(G.id, g.x, g.z, { tier: 'boss', pack: 90000 + layer, affixes: G.affixes }); a.ai!.mem.R = R; a.ai!.homeX = g.x; a.ai!.homeZ = g.z; for (const k of ['decree', 'rage', 'laugh', 'grief', 'echo', 'ember']) a.ai!.mem['k_' + k] = 1;
  if (hyp(P.x - g.x, P.z - g.z) > R - 1.5 || hyp(P.x - g.x, P.z - g.z) < 4) { let q = { x: P.x, z: P.z }, bd = -1; for (let i = 0; i < 16; i++) { const u = (i / 16) * 6.283, L = Math.min(R - 2, 6.5), x = g.x + dx(u) * L, z = g.z + dz(u) * L, d = Math.min(sim.map.grid.dist(x, z), 2) + dz(u) * 0.5; if (d > bd && sim.map.grid.dist(x, z) > 0.6) { bd = d; q = { x, z }; } } if (bd > 0) { sim.bus.emit('fx', { id: 'blink_out', x: P.x, z: P.z, y: 0, dir: 0, scale: 1, actor: P.id }); P.teleport(q.x, q.z); P.facing = P.pfacing = dirOf(g.x - q.x, g.z - q.z); P.invuln = Math.max(P.invuln, 1); sim.bus.emit('fx', { id: 'blink_in', x: q.x, z: q.z, y: 0, dir: 0, scale: 1, actor: P.id }); } }
  sim.wake(a); return a;
}
