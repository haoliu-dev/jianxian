import type { Brain } from '../index';
/** 内置大脑。新增 AI：在本目录另建文件导出 brains。 */
export const melee: Brain = (b) => { const reach = b.near * 0.85 + b.t.radius; if (b.dist > reach) b.approach(b.dist > 7 ? 1 : 0.92); else if (b.ai.cds.some((c) => c <= 0)) b.strafe(0.3); else { b.ai.mem.osc = (b.ai.mem.osc ?? 0) - b.dt; if (b.ai.mem.osc! < 0) { b.ai.mem.osc = b.sim.rng.range(0.7, 1.8); if (b.sim.rng.chance(0.3)) b.ai.side *= -1; } b.strafe(0.22); } };
const ranged: Brain = (b) => { const p = b.a.def!.ai.prefer ?? 8, f = b.a.def!.ai.flee ?? 3.5; const los = b.sim.map.grid.clear(b.a.x, b.a.z, b.t.x, b.t.z, 0.2); if (!los || b.dist > p * 1.25) b.approach(0.95); else if (b.dist < (b.a.elite && !b.a.boss ? f * 0.5 : f)) b.retreat(0.85); else if (b.sim.rng.chance(0.004)) b.ai.side *= -1; else b.strafe(b.a.def!.ai.strafe ?? 0.3); };
export const brains: Record<string, Brain> = {
  melee, ranged,
  /** 冲锋者：保持中距绕圈，等冲锋招冷却好 */
  charger(b) { const ready = b.ai.cds[0]! <= 0; if (b.dist > 9) b.approach(1); else if (ready && b.dist > 3) b.hold(); else melee(b); },
  shield(b) { if (b.dist > b.range * 0.8 + b.t.radius) b.approach(0.75); else b.hold(); },
  bomber(b) { b.approach(b.dist < 6 ? 1.25 : 1); },
  support(b) { const f = b.a.def!.ai.flee ?? 6; if (b.dist < f) b.retreat(1); else if (b.dist > (b.a.def!.ai.prefer ?? 10) * 1.3) b.approach(0.8); else b.strafe(0.25); },
  brute(b) { if (b.dist > b.range * 0.7 + b.t.radius) b.approach(1); else b.hold(); },
  /** 刺客：出手后脱离，绕后再来 */
  assassin(b) { const cd = Math.min(...b.ai.cds); if (cd > 0.5 && b.dist < (b.a.elite ? 2 : 6)) b.retreat(b.a.elite ? 0.5 : 1); /* 精英只绕圈不逃：硬仗要打得着 */ else if (cd > 0) b.strafe(0.8); else b.approach(1.15); },
  brood(b) { if (b.dist < 6) b.retreat(0.7); else b.strafe(0.2); },
  boss(b) { if (b.dist > Math.min(3.2, b.range * 0.6) + b.t.radius) b.approach(1); else b.hold(); },
  /** 召唤物：跟随主人，有敌则近战 */
  minion(b) { melee(b); },
};
