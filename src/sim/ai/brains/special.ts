import type { Brain } from '../index';
import { dirOf, dx, dz, hyp } from '../../../core/math';
import type { Actor } from '../../actor';
import type { Sim } from '../../sim';
import { castMonster } from '../index';
import { bark } from '../../behaviors/monsters';
import { melee } from './core';

/** 同包同种、仍站着的伙伴，按 id 排（含自己） */
function squad(sim: Sim, a: Actor): Actor[] { return sim.actors.filter((o) => o.ai && o.good === a.good && !o.dead && !o.hidden && o.defId === a.defId && o.pack === a.pack && hyp(o.x - a.x, o.z - a.z) < 14); }
/** 一伙里推个领头的：更壮、会蓄势。只在成群时有，一包至多一个 */
function crown(b: Parameters<Brain>[0], min: number, name: string): void {
  const { sim, a, ai } = b; if (ai.mem.led || a.owner) return; const l = squad(sim, a); for (const o of l) o.ai!.mem.led = 1; if (l.length < min || l.some((o) => o.elite || o.status('pack_lead'))) return; const k = l[0]!; k.scale *= 1.22; k.height *= 1.22; k.stats.setBase('maxLife', k.maxLife * 2.2); k.life = k.maxLife; k.name = name; sim.addStatus(k, k, 'pack_lead'); sim.addStatus(k, k, 'gang_leader');
}
export const brains: Record<string, Brain> = {
  /** 盾阵：并排成墙、举盾缓步推进。两翼的人距离够近才算结阵；落单就没有阵。 */
  phalanx(b) {
    crown(b, 5, '陶俑伍长');
    const { sim, a, t } = b; const l = squad(sim, a), n = l.length, i = l.indexOf(a), lead = l[0]!; if (n < 2 || a.status('guard_broken')) { if (b.dist > b.near * 0.8 + t.radius) b.approach(0.95); else b.hold(); return; }
    // 阵心朝目标缓推；阵列垂直于「阵心→目标」
    let cx = 0, cz = 0; for (const o of l) { cx += o.x / n; cz += o.z / n; } const u = dirOf(t.x - cx, t.z - cz), D = hyp(t.x - cx, t.z - cz); const row = Math.min(n, 5), r = Math.floor(i / row), c = i % row, m = Math.min(row, n - r * row); const side = (c - (m - 1) / 2) * 1.15; const go = Math.max(0, Math.min(2, D - b.near * 0.75 - r * 1.6)); const gx = cx + dx(u) * go - dx(u) * r * 1.5 + dz(u) * side, gz = cz + dz(u) * go - dz(u) * r * 1.5 - dx(u) * side;
    if (hyp(gx - a.x, gz - a.z) > 0.35 && sim.map.grid.dist(gx, gz) > a.radius) { const w = dirOf(gx - a.x, gz - a.z), v = a.stats.get('moveSpeed') * (1 - a.slow); a.wantX = dx(w) * v; a.wantZ = dz(w) * v; } b.hold(); void lead;
    if (l.some((o) => o !== a && hyp(o.x - a.x, o.z - a.z) < 1.9)) sim.addStatus(a, a, 'phalanx', 0.3);
  },
  /** 山贼：一伙里推个头目出来（更壮，头上有标识），其余跟着上 */
  gang(b) {
    const { sim, a, ai } = b; if (!ai.mem.led) { const l = squad(sim, a); for (const o of l) o.ai!.mem.led = 1; if (l.length >= 4 && !a.elite && !l.some((o) => o.elite || o.status('gang_leader'))) { const k = l[0]!; k.scale *= 1.16; k.height *= 1.16; k.stats.setBase('maxLife', k.maxLife * 2.2); k.life = k.maxLife; k.name = '山贼头目'; sim.addStatus(k, k, 'gang_leader'); } }
    melee(b);
  },
  /** 纸人：先散成一圈围住，再轮番扑上来；身上着火就慌着往同伴那里跑，碰着的一起烧 */
  swarm(b) {
    if (b.a.defId === 'paper_doll') crown(b, 7, '纸扎头');
    const { a, ai, t, sim } = b; if (a.surface === 'paper' && a.status('burn')) { ai.mem.lit = (ai.mem.lit ?? 0) - b.dt; if (ai.mem.lit! < 0) { ai.mem.lit = 0.3; const src = sim.byId.get(a.status('burn')!.src) ?? sim.player; ai.mem.pu = sim.rng.range(0, 6.28); let near = 9; for (const o of sim.alliesIn(a, a.x, a.z, 7)) { if (o === a || o.dead || o.surface !== 'paper' || o.status('burn')) continue; const L = hyp(o.x - a.x, o.z - a.z); if (L < 2.1) sim.addStatus(src, o, 'burn', 3); else if (L < near) { near = L; ai.mem.pu = dirOf(o.x - a.x, o.z - a.z); } } } b.goto(a.x + dx(ai.mem.pu!) * 4, a.z + dz(ai.mem.pu!) * 4, 1.45); return; }
    ai.mem.dive = (ai.mem.dive ?? b.sim.rng.range(0.5, 2.5)) - b.dt; if (b.dist > 6) { b.approach(1); return; }
    if (ai.mem.dive! < 0) { if (b.dist > b.near * 0.7 + t.radius) b.approach(1.25); else b.hold(); if (ai.mem.dive! < -1.6) ai.mem.dive = b.sim.rng.range(1.2, 2.6); return; }
    const w = (a.id * 2.399) % 6.283 + b.sim.time * 0.5; b.goto(t.x + dx(w) * 2.5, t.z + dz(w) * 2.5, 0.95);
  },
  /** 操典：举盾压到一杆枪的距离，领头的喊口令，全排同一方向齐刺，刺完盾都垂着。落单的自己给自己喊 */
  drill(b) {
    const { sim, a, ai, t } = b, l = squad(sim, a), n = l.length, i = l.indexOf(a), lead = l[0] ?? a; let cx = 0, cz = 0; for (const o of l) { cx += o.x / n; cz += o.z / n; } const u = dirOf(t.x - cx, t.z - cz), D = hyp(t.x - cx, t.z - cz);
    if (b.dist > 9 || a.status('guard_broken')) { b.approach(1); return; }
    const row = Math.min(n, 5), r = Math.floor(i / row), c = i % row, w = Math.min(row, n - r * row), side = (c - (w - 1) / 2) * 1.2, go = Math.max(-1, Math.min(2, D - 3.3)), gx = cx + dx(u) * (go - r * 1.6) + dz(u) * side, gz = cz + dz(u) * (go - r * 1.6) - dx(u) * side;
    if (hyp(gx - a.x, gz - a.z) > 0.3 && sim.map.grid.dist(gx, gz) > a.radius) { const q = dirOf(gx - a.x, gz - a.z), v = a.stats.get('moveSpeed') * (1 - a.slow); a.wantX = dx(q) * v; a.wantZ = dz(q) * v; } b.hold();
    if (a !== lead || D > 5.4) return; ai.mem.beat = (ai.mem.beat ?? sim.rng.range(0.3, 0.9)) - b.dt; if (ai.mem.beat! > 0) return; ai.mem.beat = sim.rng.range(3.1, 4);
    const sk = a.def!.skills.find((s) => s.id === 'remnant_thrust')!; sim.bus.emit('fx', { id: 'shout', x: a.x, z: a.z, y: 0, dir: u, scale: 2.4, actor: a.id, params: { color: 0xffd070 } }); bark(sim, a, 'drill_thrust', 5);
    let k = 0; for (const o of l) { if (k >= 5 || o.action || o.dash || o.stunned || o.staggerT > 0 || o.spawnT > 0 || hyp(o.x - t.x, o.z - t.z) > 6.6) continue; k++; o.facing = u; castMonster(sim, o, sk, t); }
  },
};
