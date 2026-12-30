import type { Effect } from '../../data/types';
import { dirOf, hyp } from '../../core/math';
import type { Ctx } from '../actor';
import { costOf, SLOT } from '../hero';
import { inShape, runEffects } from '../effects';
import { poiseMax, push, react } from '../impact';
import type { Sim } from '../sim';
import { echoSkill } from './items';
import type { Behavior } from './index';

/** 渊印的效果（数据见 src/data/seals.ts）。每枚触发都发一个 seal_* 特效，声音跟着同名走。 */
const M = { took: 0, n: 0, hits: new Set<number>(), refundAt: 0, skill: '', grazeAt: 0, reap: new Map<number, number>(), reapAt: 0 };
const fx = (sim: Sim, id: string, x: number, z: number, scale: number, actor = 0, params?: Record<string, number>): void => sim.bus.emit('fx', { id, x, z, y: 0, dir: 0, scale, actor, ...(params ? { params } : {}) });
const own = (c: Ctx, x: number, z: number, tags: Ctx['tags'] = []): Ctx => ({ ...c, x, z, tags, mult: 1, size: 1, depth: 1, gain: 0, gained: { n: 0 } });
/** 等身法落地 */
const landed = (sim: Sim, s: Ctx['src'], f: () => void): void => { const go = (): void => { if (s.dead) return; if (s.dash || s.y > 0.05) sim.after(0.03, go); else f(); }; sim.after(0.06, go); };
/** 大削韧性：打掉整条的 k 成，仍走韧性规则，打空才垮。 */
const crack = (sim: Sim, t: Ctx['src'], k: number): void => react(sim, t, poiseMax(t) * k, 'heavy', false);

export const behaviors: Record<string, Behavior> = {
  seal_gather(sim, c) {
    const s = c.src, t = c.target && !c.target.dead ? c.target : sim.nearestEnemy(s, c.aimX, c.aimZ, 4); if (!t) return;
    sim.after(0.12, () => { const x = t.x, z = t.z; let n = 0; fx(sim, 'seal_gather', x, z, 6); for (const m of sim.enemiesIn(s, x, z, 6)) { const d = hyp(x - m.x, z - m.z); if (m === t || m.elite || m.mass >= 3 || d < 1.2) continue; push(m, (x - m.x) / d, (z - m.z) / d, d - 0.9); m.staggerT = Math.max(m.staggerT, 0.25); n++; }
      if (n) sim.after(0.16, () => runEffects(sim, [{ kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 2 }, damage: { coef: Math.min(24, 6 + n * 3), element: 'physical', weight: 'medium', knock: 0 } }] as Effect[], own(c, x, z))); });
  },
  seal_crack(sim, c) { const t = c.target; if (!t || t.dead) return; sim.addStatus(c.src, t, 'seal_crack'); fx(sim, 'seal_crack', t.x, t.z, 1, t.id, { n: t.status('seal_crack')?.stacks ?? 1 }); },
  seal_crack_pop(sim, c) {
    const t = c.target; if (!t || t.dead || (t.status('seal_crack')?.stacks ?? 0) < 3) return; sim.removeStatus(t, 'seal_crack'); fx(sim, 'seal_pop', t.x, t.z, 2.4, t.id);
    runEffects(sim, [{ kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 1.2 }, damage: { coef: 16, element: 'physical', weight: 'heavy' } }, { kind: 'shake', strength: 0.3 }] as Effect[], own(c, t.x, t.z)); if (!t.dead) crack(sim, t, 0.35);
  },
  seal_refund_arm(_sim, c) { M.hits.clear(); M.skill = c.skill; void _sim; },
  seal_refund(sim, c) { if (c.skill !== M.skill && !c.target) return; if (sim.time < M.refundAt || !c.target) return; M.hits.add(c.target.id); if (M.hits.size < 4) return; const l = sim.hero.slots[SLOT.core]; if (!l) return; M.hits.clear(); M.refundAt = sim.time + 3; sim.addResource(c.src, costOf(sim, l.skill)); fx(sim, 'seal_refund', c.src.x, c.src.z, 1.6, c.src.id); },
  seal_echo(sim, c) { const r = c.src.action; if (!r?.skill) return; const x = c.src.x, z = c.src.z; fx(sim, 'seal_echo', x, z, 1.4); sim.after(1.15, () => fx(sim, 'seal_echo', x, z, 2)); echoSkill(sim, c, r.skill, r.stage, 0.4, { x, z }, { x: c.aimX, z: c.aimZ }, 1.2); },
  seal_repay(sim, c) {
    const s = c.src; M.took = M.n = 0; sim.addStatus(s, s, 'seal_repay'); sim.after(4, () => { const k = M.took + M.n * 0.2; M.took = M.n = 0; if (s.dead) return; fx(sim, 'seal_repay', s.x, s.z, 8, s.id, { k: Math.min(1, k) });
      runEffects(sim, [{ kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 8 }, damage: { coef: Math.min(60, 14 + k * 24), element: 'physical', weight: 'heavy', knock: 1.2 } }, { kind: 'shake', strength: 0.35 }] as Effect[], own(c, s.x, s.z)); });
  },
  seal_repay_take(_sim, c) { M.took += c.amount ?? 0; M.n++; void _sim; },
  seal_stride(sim, c) { sim.addStatus(c.src, c.src, 'seal_stride', undefined, 2); },
  seal_stride_step(sim, c) { const s = c.src, st = s.status('seal_stride'), l = sim.hero.slots[SLOT.mobility], cd = l && sim.hero.cds.get(l.skill); if (!st || !cd) return; cd.charges = Math.min(cd.max, cd.charges + 1); if (cd.charges >= cd.max) cd.t = 0; if (--st.stacks <= 0) sim.removeStatus(s, 'seal_stride');
    landed(sim, s, () => { fx(sim, 'seal_stride', s.x, s.z, 3); runEffects(sim, [{ kind: 'shield', pct: 0.12, duration: 4 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 3 }, damage: { coef: 9, element: 'physical', weight: 'heavy', knock: 1 } }] as Effect[], own(c, s.x, s.z)); }); },
  seal_reap_mark(sim, c) { if (c.target) M.reap.set(c.target.id, sim.time + 3); },
  /** 势照样受每秒上限管着，所以分几口慢慢还 */
  seal_reap(sim, c) { const s = c.src; if (sim.time < M.reapAt || !c.tags.includes('ultimate') && (M.reap.get(c.target?.id ?? 0) ?? 0) < sim.time) return; M.reap.clear(); M.reapAt = sim.time + 4; let left = 70, n = 0; fx(sim, 'seal_reap', c.x, c.z, 1.8); const drip = (): void => { if (s.dead || left <= 0 || n++ > 40) return; const m = sim.hero.momentum; sim.addMomentum(Math.min(left, 6)); left -= Math.max(0, sim.hero.momentum - m); sim.after(0.4, drip); }; sim.after(0.6, drip); },
  seal_still(sim, c) { const s = c.src; sim.after(0.1, () => { if (s.dead) return; fx(sim, 'seal_still', s.x, s.z, 8); for (const t of sim.enemiesIn(s, s.x, s.z, 8)) if (poiseMax(t)) crack(sim, t, 0.45); else { react(sim, t, 60, 'heavy', false); if (!t.elite) sim.addStatus(s, t, 'root', 2); } }); },
  seal_trace(sim, c) {
    const s = c.src; landed(sim, s, () => { fx(sim, 'seal_trace', s.x, s.z, 3);
      sim.spawnZone({ kind: 'zone', visual: 'seal_trace', anchor: 'origin', shape: { kind: 'circle', r: 3 }, duration: 3, interval: 0.4, maxActive: 3, damage: { coef: 3, element: 'physical', weight: 'light' } }, own(c, s.x, s.z)); });
  },
  seal_graze(sim, c) {
    const s = c.src; if (sim.time < M.grazeAt) return;
    const near = sim.telegraphs.find((g) => !g.dead && !g.src.good && g.time - g.t < 0.35 && inShape(g.shape, g.x, g.z, g.dir, c.x, c.z, s.radius))?.src
      ?? sim.actors.find((m) => { const r = m.action, k = r?.ms, left = k ? ((k.action.timeline[0]?.at ?? 0) - r!.t) / r!.rate : -1; return !m.good && !m.dead && !!k && !k.telegraph && left > 0 && left < 0.35 && hyp(m.x - c.x, m.z - c.z) < k.range[1] + 0.8; })
      ?? sim.projectiles.find((p) => { const d = dirOf(c.x - p.x, c.z - p.z) - p.dir; return !p.ctx.src.good && hyp(p.x - c.x, p.z - c.z) < 2.6 && Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.5; })?.ctx.src;
    if (!near) return; if (poiseMax(near)) crack(sim, near, 0.35);
    M.grazeAt = sim.time + 8; const l = sim.hero.slots[SLOT.guard]; if (l) sim.reduceCooldown(l.skill, 0, 0, true); sim.slowmo(0.3, 0.28); fx(sim, 'seal_graze', c.x, c.z, 2, s.id);
  },
};
export const resetSeals = (): void => { M.took = M.n = 0; M.hits.clear(); M.reap.clear(); M.refundAt = M.grazeAt = M.reapAt = 0; };
