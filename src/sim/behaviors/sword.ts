import { dirOf, dx, dz, hyp } from '../../core/math';
import { burning } from '../aim';
import { landingSpot } from '../effects';
import type { Behavior } from './index';
export const behaviors: Record<string, Behavior> = {
  /** 移形：闪到目标侧后，没有目标就朝所指方向闪开；落脚处尽量避开红圈 */
  sw_shift(sim, c, a) {
    const p = c.src, t = c.target, far = Number(a.free), ok = !!t && !t.dead && !t.hidden && hyp(t.x - p.x, t.z - p.z) - t.radius < Number(a.range) + 1, at: { x: number; z: number }[] = [];
    if (ok) { const R = t.radius + p.radius + 0.7; for (const u of [2.5, -2.5, Math.PI, 1.6, -1.6]) at.push({ x: t.x + dx(t.facing + u) * R, z: t.z + dz(t.facing + u) * R }); } else for (const u of [0, 0.7, -0.7, 1.5, -1.5]) at.push({ x: p.x + dx(c.dir + u) * far, z: p.z + dz(c.dir + u) * far });
    const q = at.find((k) => !burning(sim, k.x, k.z, true)) ?? at[0]!, g = landingSpot(sim, p, q.x, q.z), x = p.x, z = p.z; p.invuln = Math.max(p.invuln, Number(a.dur));
    if (g) { const u = dirOf(g.x - x, g.z - z); sim.bus.emit('fx', { id: 'shade_step', x, z, y: 0, dir: u, scale: 1, actor: p.id, params: { len: hyp(g.x - x, g.z - z) } }); p.teleport(g.x, g.z); p.kx = p.kz = 0; }
    if (ok) { p.facing = p.pfacing = dirOf(t.x - p.x, t.z - p.z); c.dir = p.facing; } c.x = p.x; c.z = p.z;
  },
  /** 归元剑匣：地上的剑全部飞回主角，沿途伤敌 */
  recall_swords(sim, c, args) {
    let i = 0; for (const z of sim.zones) { if (z.ctx.src !== c.src || z.def.tag !== 'recall_sword' || z.life <= 0) continue; const x = z.x, zz = z.z; z.life = 0; const L = hyp(c.src.x - x, c.src.z - zz);
      sim.after(0.2 + (i++ % 12) * 0.02, () => { const a = c.src; sim.spawnProjectile({ kind: 'projectile', visual: 'flying_sword', speed: 32, radius: 0.5, range: Math.max(4, L + 8), pierce: -1, wall: 'pass', damage: { coef: Number(args.coef), element: 'physical', weight: 'medium', knock: 0.3 } }, { ...c, x, z: zz, dir: dirOf(a.x - x, a.z - zz), depth: 1, gain: 0, gained: { n: 0 } }); }); }
  },
};
