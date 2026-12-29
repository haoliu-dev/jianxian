import type { Actor } from './actor';
import type { Sim } from './sim';
import { runEffects } from './effects';
import { behavior } from './behaviors';
import { makeCtx } from './actions';
import { setPower } from './powers';

/** Boss：入场、阶段切换、竞技场机制。招式仍走普通 MonsterSkillDef（可用 phases 限定）。 */
export function tickBoss(sim: Sim, a: Actor, dt: number): void {
  const b = a.boss!; if (a.dead) return; const ctx = () => makeCtx(a, a.defId, [], a.facing, sim.player.x, sim.player.z, sim.player);
  if (!b.started) { if (a.ai!.mode === 'idle' || a.ai!.mode === 'ambush') return; b.started = true; a.spawnT = b.def.intro.time; sim.bus.emit('boss:start', { actor: a.id, def: a.defId, name: b.def.name, title: b.def.title }); }
  if (b.def.arena) behavior(b.def.arena)(sim, ctx(), { dt, phase: b.phase });
  if (b.trans > 0) { b.trans -= dt; a.invuln = Math.max(a.invuln, 0.05); return; }
  const next = b.def.phases[b.phase + 1]; if (next && a.life <= next.at * a.maxLife + 1) { b.phase++; sim.cancelAction(a, true); const T = next.transition; b.trans = T?.time ?? 0; if (T) a.spawnT = T.time; if (next.power) setPower(a, 'phase:' + b.phase, next.power); sim.bus.emit('boss:phase', { actor: a.id, def: a.defId, phase: b.phase }); if (next.onEnter) runEffects(sim, next.onEnter, ctx()); }
}
