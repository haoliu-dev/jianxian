import type { Actor } from '../actor';
import type { Intent } from '../player';
import type { Sim } from '../sim';
import { hyp } from '../../core/math';

/** 落地护体：睁眼前谁也不动手。续档、进区、传送、还魂都走这里。 */
export interface Guard { t: number; x: number; z: number }
export const LANDING = { /** 落点周围不留怪 */ clear: 12, /** 挪出去的怪落在这个环带 */ from: 17, to: 46, /** 等玩家动手的上限 */ wait: 10, /** 动手后再护一会 */ after: 1 } as const;
const WARD = 'landing_ward';

export function land(sim: Sim): void {
  const P = sim.player; sim.guard = null; if (sim.debug.noSpawn || sim.map.def.kind === 'town') return;
  for (const a of sim.actors) { if (a.good || a.dead || a.kind !== 'monster') continue; sim.cancelAction(a, false); a.dash = null; a.wantX = a.wantZ = 0; if (a.ai) a.ai.target = 0; }
  for (const g of sim.telegraphs) if (!g.src.good) g.dead = true;
  unbury(sim); stepBack(sim); makeRoom(sim); P.invuln = Math.max(P.invuln, 0.1); sim.guard = { t: LANDING.wait, x: P.x, z: P.z }; sim.addStatus(P, P, WARD, LANDING.wait);
}
/** 每帧在主角操作之后调用。 */
export function tickGuard(sim: Sim, i: Intent, dt: number): void {
  const g = sim.guard, P = sim.player; if (!g || sim.cine) return; P.invuln = Math.max(P.invuln, 0.1);
  const acted = hyp(i.moveX, i.moveZ) > 0.1 || i.smart || i.dodge || i.potion || !!i.interact || i.pressed.some(Boolean) || i.held.some(Boolean) || hyp(P.x - g.x, P.z - g.z) > 1.5;
  if (!acted && (g.t -= dt) > 0) return; sim.guard = null; const st = P.status(WARD); if (!acted) { if (st) st.t = 0; return; }
  P.invuln = Math.max(P.invuln, LANDING.after); if (st) st.t = LANDING.after;
}

interface Pt { x: number; z: number }
/** 竹障等是刷怪之后才立起来的：被压在底下的怪请到旁边，否则它卡着不动，任务也够不着它。 */
function unbury(sim: Sim): void {
  const g = sim.map.grid; for (const a of sim.actors) {
    if (a.good || a.dead || a.kind !== 'monster' || g.dist(a.x, a.z) >= a.radius - 0.1 && sim.world.reachable(a.x, a.z)) continue; const f = sim.world.foothold(a.x, a.z, 40), n = f && g.nearest(f.x, f.z, a.radius, 6), q = n && sim.world.reachable(n.x, n.z) ? n : f; if (!q) continue;
    a.teleport(q.x, q.z); if (a.ai) { a.ai.homeX = a.ai.goalX = q.x; a.ai.homeZ = a.ai.goalZ = q.z; a.ai.path = null; }
  }
}
/** 不在薄冰、浮台上：一队怪挤上去会自己掉下去，白送经验 */
const firm = (sim: Sim, x: number, z: number): boolean => !sim.map.hazards.some((h) => hyp(h.x - x, h.z - z) < h.r + 3.5);
/** 头目守着自己的场子，不挪；落点离它太近就由主角退开几步。 */
function stepBack(sim: Sim): void {
  const P = sim.player, near = (p: Pt, r: number): boolean => sim.actors.some((a) => a.boss && !a.good && !a.dead && hyp(a.x - p.x, a.z - p.z) < r); if (!near(P, LANDING.clear + 1)) return;
  const l = around(sim, P, 4, 60).filter((p) => !near(p, LANDING.clear + 2)); if (!l.length) return; const b = l.reduce((m, p) => (hyp(p.x - P.x, p.z - P.z) < hyp(m.x - P.x, m.z - P.z) ? p : m));
  P.teleport(b.x, b.z); sim.checkpoint = { x: b.x, z: b.z }; sim.flow.compute(P.x, P.z);
}
/** 近处的怪整队请到外圈：不杀、不掉东西、不改强弱，只换站的地方。 */
function makeRoom(sim: Sim): void {
  const P = sim.player, foes = sim.actors.filter((a) => a.kind === 'monster' && !a.good && !a.dead && !a.boss), close = foes.filter((a) => hyp(a.x - P.x, a.z - P.z) < LANDING.clear + 1.5); if (!close.length) return;
  const teams = new Map<number, Actor[]>(); for (const a of close) { const k = a.pack || -a.id; if (!teams.has(k)) teams.set(k, a.pack ? foes.filter((o) => o.pack === a.pack && hyp(o.x - P.x, o.z - P.z) < LANDING.from + 8) : [a]); }
  const spots = around(sim, P, LANDING.from, LANDING.to); if (!spots.length) return; const g = sim.map.grid, moved = new Set<number>(), taken: Pt[] = [];
  for (const team of teams.values()) {
    const l = team.filter((a) => !moved.has(a.id)); if (!l.length) continue; const cx = l.reduce((s, a) => s + a.x, 0) / l.length, cz = l.reduce((s, a) => s + a.z, 0) / l.length; let hub = spots[0]!, bs = 1e9;
    for (const p of spots) { const crowd = taken.filter((q) => hyp(q.x - p.x, q.z - p.z) < 7).length + foes.filter((a) => !moved.has(a.id) && !l.includes(a) && hyp(a.x - p.x, a.z - p.z) < 6).length * 0.4; const v = hyp(p.x - cx, p.z - cz) + crowd * 6 + (g.clear(P.x, P.z, p.x, p.z, 0.1) ? 8 : 0); if (v < bs) { bs = v; hub = p; } }
    taken.push(hub); for (const a of l) { moved.add(a.id); const u = Math.max(1, hyp(a.x - cx, a.z - cz) / 3), q = g.nearest(hub.x + (a.x - cx) / u, hub.z + (a.z - cz) / u, a.radius, 4), at = q && hyp(q.x - P.x, q.z - P.z) > LANDING.clear + 2 && firm(sim, q.x, q.z) && sim.world.reachable(q.x, q.z) ? q : hub; a.teleport(at.x, at.z); if (a.ai) { a.ai.homeX = a.ai.goalX = at.x; a.ai.homeZ = a.ai.goalZ = at.z; a.ai.path = null; } }
  }
}
/** 四周走得到、站得下的地方。窄道里圆周上多半是墙，主路上的点补足。 */
function around(sim: Sim, c: Pt, r0: number, r1: number): Pt[] {
  const g = sim.map.grid, out: Pt[] = [], add = (x: number, z: number): void => { const d = hyp(x - c.x, z - c.z); if (d >= r0 && d <= r1 && g.free(x, z, 0.9) && firm(sim, x, z) && sim.world.reachable(x, z)) out.push({ x, z }); };
  for (let r = r0 + 0.5; r <= Math.min(r1, r0 + 13); r += 3) for (let i = 0; i < 24; i++) { const u = i * 0.2618; add(c.x + Math.sin(u) * r, c.z + Math.cos(u) * r); } for (const p of sim.map.spine) add(p.x, p.z); return out;
}
