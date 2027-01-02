import type { MonsterSkillDef } from '../../data/types';
import type { Actor, AIState, Ctx } from '../actor';
import type { Sim } from '../sim';
import { angDiff, dirOf, turnTo } from '../../core/math';
import { testCond } from '../effects';
import { castMonster } from './index';
import { gateOf, signOf } from '../combat';

/**
 * Boss / 小头目选招。规律：连招(chain) → 间隔(gap) → 再出招；压迫值(heat)累计满后必喘息(rest)，喘息时受伤 +25%。
 * 同一招不连放；冷却到了的招按权重挑，久未用的招权重渐长，保证招式都会露面。
 */
export function chooseBoss(sim: Sim, a: Actor, ai: AIState, t: Actor, dist: number): boolean {
  const d = a.def!, m = ai.mem, now = sim.time; if (a.status('winded')) return false; const phase = a.boss?.phase ?? m.phase ?? 0;
  const cx = (id: string): Ctx => ({ src: a, skill: id, tags: [], x: a.x, z: a.z, dir: a.facing, aimX: t.x, aimZ: t.z, target: t, mult: 1, size: 1, depth: 0, gain: 0, gained: { n: 0 } });
  // 连招：上一招收势即接
  const last = m.last !== undefined && m.last >= 0 ? d.skills[m.last] : undefined;
  if (last && m.chain) { m.chain = 0; for (const c of last.chain ?? []) { if ((c.if && !testCond(sim, c.if, cx(last.id))) || !sim.rng.chance(c.chance ?? 1)) continue; const i = d.skills.findIndex((s) => s.id === c.to); const s = d.skills[i]; if (!s || (s.phases && !s.phases.includes(phase))) continue; return cast(sim, a, ai, t, i, s); } m.gap = now + sim.rng.range(...(d.gap ?? [0.5, 1])) / Math.max(0.6, a.stats.get('attackSpeed')); }
  if (now < (m.gap ?? 0)) return false;
  const rest = d.rest ?? { heat: 6, time: 2.4 };
  if ((m.heat ?? 0) >= rest.heat) { m.heat = 0; m.last = -1; m.gap = now + rest.time + 0.3; sim.addStatus(a, a, 'winded', rest.time); return true; }
  const edge = dist - t.radius; let sum = 0; const ok: [number, number][] = [];
  for (let i = 0; i < d.skills.length; i++) {
    const s = d.skills[i]!; if (s.chainOnly || ai.cds[i]! > 0 || edge < s.range[0] || edge > s.range[1] || (s.phases && !s.phases.includes(phase))) continue;
    if (s.if && !testCond(sim, s.if, cx(s.id))) continue;
    const w = (s.weight ?? 1) * (i === m.last ? 0.05 : 1) * (1 + Math.min(3, Math.max(0, -ai.cds[i]!) * 0.08)); ok.push([i, w]); sum += w;
  }
  if (!ok.length) return false; let r = sim.rng.next() * sum, i = ok[0]![0]; for (const [k, w] of ok) { r -= w; if (r < 0) { i = k; break; } }
  const to = dirOf(t.x - a.x, t.z - a.z); if (Math.abs(angDiff(a.facing, to)) > 1.4) { a.facing = turnTo(a.facing, to, 0.7); return false; }
  return cast(sim, a, ai, t, i, d.skills[i]!);
}
/** 逼出招牌招：眼下的招、喘息、破绽都放下，立刻起手，预警照常 */
export function castSign(sim: Sim, a: Actor, id: string): void {
  const i = a.def!.skills.findIndex((s) => s.id === id), ai = a.ai!; if (i < 0) { gateOf(a)!.signed = true; return; } if (sim.player.dead) return; sim.cancelAction(a, true); for (const s of ['winded', 'exposed']) sim.removeStatus(a, s); a.staggerT = 0; a.dash = null; a.facing = dirOf(sim.player.x - a.x, sim.player.z - a.z); cast(sim, a, ai, sim.player, i, a.def!.skills[i]!);
  const G = gateOf(a), sg = G && signOf(G); if (G && G.signAt && sg?.rush) G.signAt -= sg.rush; // 逼出来的省掉收尾，血线不白锁着
}
function cast(sim: Sim, a: Actor, ai: AIState, t: Actor, i: number, s: MonsterSkillDef): boolean {
  const m = ai.mem, G = gateOf(a), sg = G && signOf(G); if (sg && sg.id === s.id && !G.signAt) G.signAt = sim.time + (s.action.timeline[0]?.at ?? 0) / Math.max(0.6, a.stats.get('attackSpeed')) + (sg.after ?? 0) + 0.05;
  castMonster(sim, a, { ...s, token: 'none' }, t); ai.cds[i] = s.cooldown * sim.rng.range(0.9, 1.15); m.last = i; m.chain = 1; m.heat = (m.heat ?? 0) + (s.heat ?? 1); return true;
}
