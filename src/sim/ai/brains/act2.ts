import type { Brain } from '../index';
import { dirOf, dx, dz, hyp } from '../../../core/math';
import { melee } from './core';

/** 水面判定：地图没有水就由它自带一汪，处处可潜 */
const wet = (m: { water?: (x: number, z: number) => boolean; hasWater?: boolean }, x: number, z: number): boolean => !m.hasWater || !!m.water?.(x, z);
export const brains: Record<string, Brain> = {
  inert(b) { void b; },
  /** 扎根不动，只转脸 */
  hold(b) { b.hold(); },
  /** 蟹：正面对着你横着挪，绕圈找空当 */
  sidle(b) { if (b.dist > b.near * 1.7 + b.t.radius) b.approach(0.9); else if (b.ai.cds[0]! <= 0) b.approach(0.8); else b.strafe(0.75); },
  /** 灯蛾：看见亮就把仇忘了，扑上去，烧着自己 */
  moth(b) {
    const { sim, a, ai } = b; let bx = 0, bz = 0, d = 8.5; for (const z of sim.zones) { if (z.def.tag !== 'flame' || z.life <= 0) continue; const L = hyp(z.x - a.x, z.z - a.z); if (L < d) { d = L; bx = z.x; bz = z.z; } } if (d === 8.5) for (const o of sim.alliesIn(a, a.x, a.z, 5)) if (o !== a && !o.dead && o.status('burn')) { const L = hyp(o.x - a.x, o.z - a.z); if (L < d) { d = L; bx = o.x; bz = o.z; } }
    if (d < 8.5) { ai.cds[0] = Math.max(ai.cds[0]!, 0.35); if (d < 0.9) { if (!a.status('burn')) sim.addStatus(sim.player, a, 'burn', 3); const u = sim.time * 5 + a.id; b.goto(bx + dx(u) * 0.8, bz + dz(u) * 0.8, 1); } else b.goto(bx, bz, 1.5); return; }
    ai.mem.dive = (ai.mem.dive ?? sim.rng.range(0.4, 2)) - b.dt; if (b.dist > 5) { b.approach(1); return; } if (ai.mem.dive! < 0) { melee(b); if (ai.mem.dive! < -1.4) ai.mem.dive = sim.rng.range(1, 2.4); return; } const w = (a.id * 2.399) % 6.283 + sim.time * 0.9; b.goto(b.t.x + dx(w) * 2.4, b.t.z + dz(w) * 2.4, 1);
  },
  /** 锦鲤：水下潜近（只剩影子）→ 跃出 → 在岸上撑几息 → 回水里。有水的图只在水里潜 */
  koi(b) {
    const { sim, a, ai, t } = b, m = sim.map as unknown as Parameters<typeof wet>[0], under = !!a.status('koi_diving');
    if (!under) { const can = wet(m, a.x, a.z); if (sim.time > (ai.mem.land ?? 0) && can && b.dist < 14) { sim.addStatus(a, a, 'koi_diving'); a.hidden = true; ai.mem.dry = 0; ai.cds[0] = Math.max(ai.cds[0]!, 0.8); sim.bus.emit('fx', { id: 'koi_splash', x: a.x, z: a.z, y: 0, dir: 0, scale: 0.8, actor: a.id }); return; } melee(b); return; }
    a.hidden = true; ai.mem.dry = (ai.mem.dry ?? 0) + b.dt; if (ai.mem.dry! > (a.elite ? 4 : 9)) { a.hidden = false; sim.removeStatus(a, 'koi_diving'); ai.mem.land = sim.time + 5; return; }
    const w = a.id * 1.7 + sim.time * 0.8, gx = t.x + dx(w) * 3.6, gz = t.z + dz(w) * 3.6, u = dirOf(gx - a.x, gz - a.z); if (wet(m, a.x + dx(u) * 0.8, a.z + dz(u) * 0.8)) b.goto(gx, gz, 1.1); else b.hold();
  },
};
