import type { ProjectileEffect, Shape, ZoneEffect } from '../data/types';
import { DEG, clamp01, dirOf, dx, dz, hyp, turnTo } from '../core/math';
import type { Actor, Ctx } from './actor';
import type { Sim } from './sim';
import { push, strike } from './combat';
import { inShape, runEffects, shapeReach } from './effects';

export interface Projectile {
  id: number; def: ProjectileEffect; ctx: Ctx; x: number; z: number; px: number; pz: number; y: number; py: number; dir: number; speed: number;
  dist: number; pierce: number; bounce: number; hits: Set<number>; back: boolean; t: number; sx: number; sz: number; trailD: number; dead: boolean; tx: number; tz: number; radius: number;
}
export interface Zone { id: number; def: ZoneEffect; ctx: Ctx; x: number; z: number; px: number; pz: number; dir: number; pdir: number; life: number; dur: number; t: number; acc: number; size: number; armed: boolean; caged?: Set<number> }
export interface Telegraph { id: number; shape: Shape; x: number; z: number; dir: number; t: number; time: number; src: Actor; skill: string; lethal: boolean; /** 小怪轻击：判定照旧，不画圈不出声 */ quiet: boolean; follow: boolean; forward: number; dead: boolean; /** 圈里的生路：这几块不铺红，至多三处 */ holes?: readonly { x: number; z: number; r: number }[] }

export function createProjectile(id: number, def: ProjectileEffect, ctx: Ctx, shared?: Set<number>): Projectile {
  const st = ctx.src.stats; const p: Projectile = { id, def, ctx, x: ctx.x, z: ctx.z, px: ctx.x, pz: ctx.z, y: 1.1, py: 1.1, dir: ctx.dir, speed: def.speed * (1 + st.get('projectileSpeed')), dist: 0, pierce: def.pierce === -1 ? Infinity : (def.pierce ?? 0) + st.get('pierce'), bounce: def.bounce ?? 0, hits: shared ?? new Set(), back: false, t: 0, sx: ctx.x, sz: ctx.z, trailD: 0, dead: false, tx: ctx.aimX, tz: ctx.aimZ, radius: def.radius * ctx.size };
  if (def.sky) { p.y = p.py = def.sky.height; } else if (!def.lob) { p.x += dx(p.dir) * 0.5; p.z += dz(p.dir) * 0.5; p.px = p.x; p.pz = p.z; }
  return p;
}
export function tickProjectile(sim: Sim, p: Projectile, dt: number): void {
  const d = p.def, src = p.ctx.src; p.px = p.x; p.pz = p.z; p.py = p.y; p.t += dt;
  const end = (wall: boolean) => { p.dead = true; sim.bus.emit('projectile:hit', { id: p.id, visual: d.visual, x: p.x, z: p.z, wall }); if (d.onEnd) runEffects(sim, d.onEnd, { ...p.ctx, x: p.x, z: p.z, dir: p.dir, aimX: p.x, aimZ: p.z }); };
  if (d.sky) { const k = clamp01(p.t / d.sky.time); p.y = d.sky.height * (1 - k * k); if (k >= 1) { p.y = 0; if (d.damage) areaHit(sim, p); end(false); } return; }
  if (d.lob) { const k = clamp01(p.t / d.lob.time); p.x = p.sx + (p.tx - p.sx) * k; p.z = p.sz + (p.tz - p.sz) * k; p.y = 1.1 * (1 - k) + d.lob.height * 4 * k * (1 - k); if (k >= 1) { if (d.damage) areaHit(sim, p); end(false); } return; }
  if (p.back) { const a = dirOf(src.x - p.x, src.z - p.z); p.dir = turnTo(p.dir, a, 14 * dt * Math.PI); if (hyp(src.x - p.x, src.z - p.z) < 0.9 || src.dead) { p.dead = true; if (d.onReturn && !src.dead) runEffects(sim, d.onReturn, { ...p.ctx, x: src.x, z: src.z }); return; } }
  else if (d.homing) { const t = sim.nearestEnemy(src, p.x + dx(p.dir) * 2.5, p.z + dz(p.dir) * 2.5, 7, p.hits); if (t) p.dir = turnTo(p.dir, dirOf(t.x - p.x, t.z - p.z), d.homing * DEG * dt); }
  if (d.accel) p.speed = Math.max(0.5, p.speed + d.accel * dt);
  const step = p.speed * dt; const nx = p.x + dx(p.dir) * step, nz = p.z + dz(p.dir) * step; const wall = d.wall ?? 'stop';
  if (wall !== 'pass' && !p.back && sim.map.grid.dist(nx, nz) < 0.05 && p.dist > 0.6) {
    if (wall === 'bounce' && p.bounce > 0) { p.bounce--; const g = sim.map.grid, e = 0.4; const gx = g.dist(nx + e, nz) - g.dist(nx - e, nz), gz = g.dist(nx, nz + e) - g.dist(nx, nz - e), l = hyp(gx, gz) || 1; const ux = dx(p.dir), uz = dz(p.dir), q = 2 * (ux * gx + uz * gz) / l; p.dir = dirOf(ux - (q * gx) / l, uz - (q * gz) / l); p.hits.clear(); return; }
    if (d.returns) { p.back = true; p.hits.clear(); return; } end(true); return;
  }
  p.x = nx; p.z = nz; p.dist += step; p.trailD += step;
  if (d.trail && p.trailD >= d.trail.every) { p.trailD = 0; runEffects(sim, d.trail.do, { ...p.ctx, x: p.x, z: p.z, dir: p.dir, aimX: p.x, aimZ: p.z }); }
  if (sim.blocked(p)) { end(true); return; }
  if (d.damage || d.onHit) for (const t of sim.enemiesIn(src, p.x, p.z, p.radius + 1.6)) {
    if (p.hits.has(t.id) || t.y > 2.2) continue; const L = hyp(t.x - p.x, t.z - p.z); if (L > p.radius + t.radius + step * 0.5) continue; p.hits.add(t.id);
    if (t.flags.reflect && t.shield > 0 && !src.good) { p.dead = true; sim.bus.emit('fx', { id: 'reflect', x: p.x, z: p.z, y: 1.1, dir: p.dir + Math.PI, scale: 1, actor: t.id }); sim.spawnProjectile({ ...d, onEnd: [], range: Math.max(10, d.range) }, { src: t, skill: 'mo_iron', tags: ['defensive'], x: p.x, z: p.z, dir: dirOf(src.x - p.x, src.z - p.z), aimX: src.x, aimZ: src.z, mult: 1.5, size: 1, depth: 1, gain: 0, gained: { n: 0 } }); return; }
    if (d.damage) strike(sim, p.ctx, t, d.damage, { x: p.x, z: p.z, dir: p.dir, mult: (d.thin ? Math.max(0.5, 1 - d.thin * (p.hits.size - 1)) : 1) * (p.back ? d.back ?? 1 : 1) }); if (d.onHit) runEffects(sim, d.onHit, { ...p.ctx, x: t.x, z: t.z, dir: p.dir, target: t, aimX: t.x, aimZ: t.z });
    if (d.wall !== 'bounce' && p.bounce > 0) { const n = sim.nearestEnemy(src, t.x, t.z, d.bounceRadius ?? 7, p.hits); if (n) { p.bounce--; p.dir = dirOf(n.x - p.x, n.z - p.z); p.dist = Math.max(0, p.dist - 4); continue; } }
    if (p.pierce-- <= 0) { if (d.returns && !p.back) { p.back = true; p.hits.clear(); p.pierce = Infinity; break; } end(false); return; }
  }
  if (src.good) sim.hitObjects(p.x, p.z, (o) => hyp(o.x - p.x, o.z - p.z) < p.radius + o.radius, p.dir);
  if (!p.back && p.dist >= d.range) { if (d.returns) { p.back = true; p.hits.clear(); p.pierce = Infinity; } else end(false); }
}
function areaHit(sim: Sim, p: Projectile): void { for (const t of sim.enemiesIn(p.ctx.src, p.x, p.z, p.radius + 1.5)) if (hyp(t.x - p.x, t.z - p.z) < p.radius + t.radius) { strike(sim, p.ctx, t, p.def.damage!, { x: p.x, z: p.z }); if (p.def.onHit) runEffects(sim, p.def.onHit, { ...p.ctx, x: t.x, z: t.z, target: t }); } if (p.ctx.src.good) sim.hitObjects(p.x, p.z, (o) => hyp(o.x - p.x, o.z - p.z) < p.radius + o.radius, p.dir); }

/** 圈内敌人出不去：越界即按回边缘。 */
function cage(sim: Sim, z: Zone): void { if (z.def.shape.kind !== 'circle') return; const R = z.def.shape.r * z.size, S = (z.caged ??= new Set()); for (const t of sim.enemiesIn(z.ctx.src, z.x, z.z, R + 3)) { if (t.tier === 'boss' || t.mass > 100) continue; const L = hyp(t.x - z.x, t.z - z.z); if (L < R - 0.3) S.add(t.id); else if (S.has(t.id) && L > R - 0.2) { t.x = z.x + ((t.x - z.x) / L) * (R - 0.2); t.z = z.z + ((t.z - z.z) / L) * (R - 0.2); t.kx = t.kz = 0; } } }
export function tickZone(sim: Sim, z: Zone, dt: number): void {
  const d = z.def, src = z.ctx.src; z.px = z.x; z.pz = z.z; z.pdir = z.dir; z.t += dt; z.life -= dt;
  if (d.follow === 'self') { z.x = src.x; z.z = src.z; if (src.dead) z.life = 0; } if (d.follow === 'target' && z.ctx.target && !z.ctx.target.dead) { z.x = z.ctx.target.x; z.z = z.ctx.target.z; } if (d.cage) cage(sim, z); if (d.move) { z.x += dx(z.ctx.dir) * d.move.speed * dt; z.z += dz(z.ctx.dir) * d.move.speed * dt; } if (d.spin) z.dir += d.spin * DEG * dt;
  if (!z.armed) { if (z.t >= (d.arm ?? 0)) { z.armed = true; z.acc = d.interval; } else return; }
  if (d.pull) for (const t of sim.enemiesIn(src, z.x, z.z, shapeReach(d.shape) * z.size)) { if (t.mass > 100 || t.elite && t.tier !== 'blue') continue; const L = hyp(z.x - t.x, z.z - t.z); if (L > 0.6) { t.x += ((z.x - t.x) / L) * d.pull * dt / t.mass; t.z += ((z.z - t.z) / L) * d.pull * dt / t.mass; } }
  if (d.interval > 0) { z.acc += dt; if (z.acc >= d.interval) { z.acc -= d.interval; const c: Ctx = { ...z.ctx, x: z.x, z: z.z, dir: z.dir, gained: { n: 0 }, zone: true }; sim.bus.emit('zone:tick', { id: z.id, visual: d.visual, x: z.x, z: z.z });
    if (d.damage || d.statuses) for (const t of sim.enemiesIn(src, z.x, z.z, shapeReach(d.shape) * z.size + 1.5)) { if (!inShape(d.shape, z.x, z.z, z.dir, t.x, t.z, t.radius, z.size)) continue; if (d.damage) strike(sim, c, t, d.damage, { x: z.x, z: z.z }); if (!t.dead && d.statuses) for (const s of d.statuses) if (s.chance === undefined || sim.rng.chance(s.chance)) sim.addStatus(src, t, s.id, s.duration, s.stacks); }
    if (d.allyStatuses) for (const t of sim.alliesIn(src, z.x, z.z, shapeReach(d.shape) * z.size)) for (const s of d.allyStatuses) sim.addStatus(src, t, s.id, s.duration, s.stacks);
    if (src.good && d.damage) sim.hitObjects(z.x, z.z, (o) => inShape(d.shape, z.x, z.z, z.dir, o.x, o.z, o.radius, z.size), z.dir);
    if (d.onTick) runEffects(sim, d.onTick, c); } }
}
void push;
