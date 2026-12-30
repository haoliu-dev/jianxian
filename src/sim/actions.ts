import type { ActionDef, MonsterSkillDef, SkillDef } from '../data/types';
import { DEG, clamp01, dirOf, dx, dz, hyp, turnTo } from '../core/math';
import type { ActionRun, Actor, Ctx, DashRun } from './actor';
import type { Sim } from './sim';
import { runEffects } from './effects';
import { fire } from './powers';
import { tickRush } from './aim';

let uids = 0;
export function makeCtx(a: Actor, id: string, tags: Ctx['tags'], dir: number, aimX: number, aimZ: number, target?: Actor): Ctx { return { src: a, skill: id, tags, x: a.x, z: a.z, dir, aimX, aimZ, target, mult: 1, size: 1, depth: 0, gain: 0, gained: { n: 0 } }; }
export function startAction(sim: Sim, a: Actor, def: ActionDef, o: { id: string; stage?: number; skill?: SkillDef; ms?: MonsterSkillDef; aimX: number; aimZ: number; target?: Actor | undefined }): ActionRun {
  const d = hyp(o.aimX - a.x, o.aimZ - a.z); const dir = d > 0.15 ? dirOf(o.aimX - a.x, o.aimZ - a.z) : a.facing; const rate = def.speed === 'none' ? 1 : Math.max(0.3, a.stats.get('attackSpeed'));
  const ctx = makeCtx(a, o.id, o.skill?.tags ?? [], dir, o.aimX, o.aimZ, o.target); ctx.gain = o.skill?.gain ?? 0;
  const run: ActionRun = { uid: ++uids, def, skill: o.skill ?? null, ms: o.ms ?? null, id: o.id, stage: o.stage ?? 0, t: 0, rate, idx: 0, ctx, released: false, aimX: o.aimX, aimZ: o.aimZ, target: o.target?.id ?? 0, held: true, chanT: 0, chanAcc: 0, charging: false, charge: 0, lunged: 0, stopped: false, token: null };
  a.action = run; if (a.kind === 'player') a.facing = dir;
  sim.bus.emit('skill:cast', { actor: a.id, kind: a.kind, actorDef: a.defId, skill: o.id, stage: run.stage, x: a.x, z: a.z, dir, rate }); return run;
}
export function tickAction(sim: Sim, a: Actor, dt: number): void {
  const r = a.action; if (!r) return; if (r.rush && tickRush(sim, a, r, dt)) return; const d = r.def; const first = d.timeline[0]?.at ?? 0;
  // 蓄力：停在出手前
  if (d.charge && !r.released) { const hold = first * 0.6; if (r.t >= hold && r.held && r.charge < 1) { r.charging = true; r.charge = Math.min(1, r.charge + dt / d.charge.time); if (r.charge >= 1 && d.charge.full) runEffects(sim, [{ kind: 'fx', id: 'charge_full', attach: true }], { ...r.ctx, x: a.x, z: a.z }); face(sim, a, r, dt); return; } if (r.charging) { r.charging = false; r.ctx.mult *= 1 + r.charge * d.charge.bonus; r.ctx.size *= 1 + r.charge * (d.charge.size ?? 0); } }
  const pt = r.t; r.t += dt * r.rate;
  if (!r.released) face(sim, a, r, dt);
  if (d.lunge && !r.stopped) { const L = d.lunge; const k0 = clamp01((pt - L.from) / (L.to - L.from)), k1 = clamp01((r.t - L.from) / (L.to - L.from)); const e = (k: number) => 1 - (1 - k) * (1 - k); const s = (e(k1) - e(k0)) * L.dist; if (s > 0) { const t = r.target ? sim.byId.get(r.target) : undefined; const gap = t && !t.dead ? hyp(t.x - a.x, t.z - a.z) - t.radius - a.radius - 0.25 : 99; const go = Math.min(s, Math.max(0, gap)); a.x += dx(r.ctx.dir) * go; a.z += dz(r.ctx.dir) * go; } }
  while (r.idx < d.timeline.length && r.t >= d.timeline[r.idx]!.at) {
    const step = d.timeline[r.idx++]!; if (!r.released) { r.released = true; if (r.ms && r.token) sim.director.cool(a); sim.bus.emit('skill:release', { actor: a.id, kind: a.kind, actorDef: a.defId, skill: r.id, stage: r.stage, x: a.x, z: a.z, dir: r.ctx.dir }); }
    r.ctx.x = a.x; r.ctx.z = a.z; r.ctx.aimX = r.aimX; r.ctx.aimZ = r.aimZ; runEffects(sim, step.do, r.ctx); if (d.charge && r.charge >= 1 && d.charge.full && r.idx === 1) runEffects(sim, d.charge.full, r.ctx); if (a.action !== r || a.dead) return;
  }
  if (d.channel && r.released) {
    const c = d.channel; r.chanT += dt; const cost = c.cost * dt * (1 - a.stats.get('resourceCost'));
    if (r.held && r.chanT < c.max && (a.kind !== 'player' || a.resource >= cost)) { if (a.kind === 'player') sim.addResource(a, -cost); face(sim, a, r, dt, c.turnRate); r.chanAcc += dt * r.rate; while (r.chanAcc >= c.interval) { r.chanAcc -= c.interval; r.ctx.x = a.x; r.ctx.z = a.z; r.ctx.aimX = r.aimX; r.ctx.aimZ = r.aimZ; r.ctx.gained = { n: 0 }; runEffects(sim, c.do, r.ctx); } r.t = Math.min(r.t, d.duration * 0.75); return; }
  }
  if (r.t >= d.duration && !a.dash) finish(sim, a, false);
}
function face(sim: Sim, a: Actor, r: ActionRun, dt: number, rate?: number): void {
  if (r.ms) { const t = sim.byId.get(r.target); const first = r.def.timeline[0]?.at ?? 0; if (t && !t.dead && r.t < first - (r.ms.lockBefore ?? 0.15)) { const L = (r.ms.lead ?? 0) * 0.5; r.aimX = t.x + t.vx * L; r.aimZ = t.z + t.vz * L; } }
  const d = hyp(r.aimX - a.x, r.aimZ - a.z); if (d < 0.15) return; const want = dirOf(r.aimX - a.x, r.aimZ - a.z); a.facing = turnTo(a.facing, want, (rate !== undefined ? rate * DEG : r.ms ? 7 : 40) * dt); r.ctx.dir = r.ms ? a.facing : rate !== undefined ? a.facing : want;
}
export function finish(sim: Sim, a: Actor, interrupted: boolean): void {
  const r = a.action; if (!r) return; a.action = null; if (r.ms) sim.director.release(a); if (r.skill) { a.comboSkill = r.id; a.comboStage = r.stage + 1; a.comboT = r.def.comboWindow ?? 0.45; }
  sim.bus.emit('skill:end', { actor: a.id, skill: r.id, interrupted }); if (!interrupted && r.skill) fire(sim, a, 'skillEnd', { skill: r.id, tags: r.skill.tags });
}
export interface DashOpt { dist: number; time: number; dir: number; iframe: boolean; through: boolean; visual: DashRun['visual']; height?: number; onTick?: DashRun['onTick']; onEnd?: DashRun['onEnd'] }
export function beginDash(a: Actor, o: DashOpt): void { a.dash = { t: 0, time: o.time, dist: o.dist, ux: dx(o.dir), uz: dz(o.dir), done: 0, height: o.height ?? 0, iframe: o.iframe, hit: new Set(), width: 1, through: o.through, onTick: o.onTick, onEnd: o.onEnd, stop: false, visual: o.visual }; if (o.dist > 0.2) a.facing = o.dir; if (o.iframe) a.invuln = Math.max(a.invuln, o.time * 0.92); }
export function tickDash(sim: Sim, a: Actor, dt: number): void {
  const d = a.dash; if (!d) return; d.t += dt; const k = clamp01(d.t / d.time); const e = d.visual === 'leap' ? k : 1 - Math.pow(1 - k, 2.1); let step = (e - d.done) * d.dist; d.done = e;
  // 细分推进，避免穿墙
  while (step > 0.001) { const s = Math.min(step, 0.35); a.x += d.ux * s; a.z += d.uz * s; step -= s; if (sim.map.grid.dist(a.x, a.z) < a.radius) { sim.map.grid.resolve(a, a.radius); } }
  if (d.height) a.y = d.height * 4 * k * (1 - k); d.onTick?.(a); if (k >= 1 || d.stop) { a.dash = null; if (d.height) { a.y = 0; a.vy = 0; } d.onEnd?.(); }
}
