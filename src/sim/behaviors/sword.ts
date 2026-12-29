import { dirOf, hyp } from '../../core/math';
import type { Behavior } from './index';
export const behaviors: Record<string, Behavior> = {
  /** 归元剑匣：地上的剑全部飞回主角，沿途伤敌 */
  recall_swords(sim, c, args) {
    let i = 0; for (const z of sim.zones) { if (z.ctx.src !== c.src || z.def.tag !== 'recall_sword' || z.life <= 0) continue; const x = z.x, zz = z.z; z.life = 0; const L = hyp(c.src.x - x, c.src.z - zz);
      sim.after(0.2 + (i++ % 12) * 0.02, () => { const a = c.src; sim.spawnProjectile({ kind: 'projectile', visual: 'flying_sword', speed: 32, radius: 0.5, range: Math.max(4, L + 8), pierce: -1, wall: 'pass', damage: { coef: Number(args.coef), element: 'physical', weight: 'medium', knock: 0.3 } }, { ...c, x, z: zz, dir: dirOf(a.x - x, a.z - zz), depth: 1, gain: 0, gained: { n: 0 } }); }); }
  },
};
