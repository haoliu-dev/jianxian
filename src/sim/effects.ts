import type { Anchor, Cond, Effect, EffectKind, Element, Shape } from '../data/types';
import { DB, need } from '../data/registry';
import { DEG, angDiff, clamp01, dirOf, dx, dz, hyp } from '../core/math';
import type { Actor, Ctx } from './actor';
import type { Sim } from './sim';
import { push, strike } from './combat';
import { behavior } from './behaviors';

/** 目标圆是否与形状相交。(x,z,dir) 为形状原点。 */
export function inShape(s: Shape, x: number, z: number, dir: number, tx: number, tz: number, r: number, size = 1): boolean {
  const ux = tx - x, uz = tz - z, d = hyp(ux, uz);
  switch (s.kind) {
    case 'circle': return d < s.r * size + r;
    case 'ring': return Math.abs(d - s.r * size) < s.width / 2 + r;
    case 'arc': { if (d > s.r * size + r || d < (s.inner ?? 0) - r) return false; if (d < r + 0.35) return true; const slack = Math.asin(clamp01(r / d)); return Math.abs(angDiff(dir, dirOf(ux, uz))) < (s.angle * DEG) / 2 + slack; }
    case 'line': { const f = ux * dx(dir) + uz * dz(dir), l = Math.abs(ux * dz(dir) - uz * dx(dir)); return f > -r && f < s.len * size + r && l < (s.width * size) / 2 + r; }
  }
}
export const shapeReach = (s: Shape) => (s.kind === 'line' ? s.len : s.r) + (s.kind === 'ring' ? s.width : 0);

export function testCond(sim: Sim, c: Cond, x: Ctx, el?: Element): boolean {
  const a = x.src, t = x.target; const lr = a.life / a.maxLife;
  if (c.selfStatus && !a.status(c.selfStatus)) return false; if (c.notSelfStatus && a.status(c.notSelfStatus)) return false;
  if (c.targetStatus && !t?.status(c.targetStatus)) return false; if (c.targetElite && !t?.elite) return false;
  if (c.targetCC && !(t && (t.stunned || t.rooted || t.slow > 0 || t.feared))) return false;
  if (c.lifeBelow !== undefined && lr >= c.lifeBelow) return false; if (c.lifeAbove !== undefined && lr <= c.lifeAbove) return false;
  if (c.targetLifeBelow !== undefined && !(t && t.life / t.maxLife < c.targetLifeBelow)) return false; if (c.targetLifeAbove !== undefined && !(t && t.life / t.maxLife > c.targetLifeAbove)) return false;
  if (c.resourceAtLeast !== undefined && a.resource < c.resourceAtLeast * a.stats.get('maxResource') - 0.01) return false;
  if (c.resourceBelow !== undefined && a.resource >= c.resourceBelow * a.stats.get('maxResource')) return false;
  if (c.crit !== undefined && !!x.crit !== c.crit) return false; if (c.killed !== undefined && !!x.killed !== c.killed) return false;
  if (c.skill && !(Array.isArray(c.skill) ? c.skill.includes(x.skill) : c.skill === x.skill)) return false; if (c.tag && !x.tags.includes(c.tag)) return false;
  if (c.element && el !== c.element) return false;
  if (c.distAbove !== undefined || c.distBelow !== undefined) { const d = t ? hyp(t.x - a.x, t.z - a.z) : hyp(x.aimX - a.x, x.aimZ - a.z); if (c.distAbove !== undefined && d <= c.distAbove) return false; if (c.distBelow !== undefined && d >= c.distBelow) return false; }
  if (c.enemiesNear && sim.countEnemies(a, a.x, a.z, c.enemiesNear.radius) < c.enemiesNear.count) return false;
  if (c.hits !== undefined && x.gained.n < c.hits) return false; if (c.shielded !== undefined && a.shield > 0 !== c.shielded) return false;
  if (c.minions !== undefined && sim.minionsOf(a).length < c.minions) return false;
  if (c.alliesNear && sim.alliesIn(a, a.x, a.z, c.alliesNear.radius).length - 1 < c.alliesNear.count) return false;
  return true;
}
const P = { x: 0, z: 0 };
export function anchorPos(c: Ctx, an: Anchor | undefined, forward = 0, fallback: Anchor = 'self'): { x: number; z: number } {
  const k = an ?? fallback;
  if (k === 'self') { P.x = c.src.x; P.z = c.src.z; } else if (k === 'aim') { P.x = c.aimX; P.z = c.aimZ; } else if (k === 'target' && c.target) { P.x = c.target.x; P.z = c.target.z; } else { P.x = c.x; P.z = c.z; }
  if (forward) { P.x += dx(c.dir) * forward; P.z += dz(c.dir) * forward; } return P;
}
export function runEffects(sim: Sim, list: readonly Effect[], ctx: Ctx): void {
  for (const e of list) { if (e.delay) sim.after(e.delay, () => { if (!ctx.src.dead || ctx.force) one(sim, e, ctx); }); else one(sim, e, ctx); }
}
function one(sim: Sim, e: Effect, ctx: Ctx): void {
  if (e.chance !== undefined && !sim.rng.chance(e.chance)) return; if (e.if && !testCond(sim, e.if, ctx)) return;
  (EXEC[e.kind] as (s: Sim, e: Effect, c: Ctx) => void)(sim, e, ctx);
}
/** 瞬移的落脚处：越过岩壁落进封死的密室就出不来了，那样的话沿来路往回收，收到走得到的地方为止。 */
export function landingSpot(sim: Sim, a: Actor, x: number, z: number): { x: number; z: number } | null {
  const g = sim.map.grid, first = g.nearest(x, z, a.radius, 8); for (let k = 1; k > 0.05; k -= 0.15) { const q = g.nearest(a.x + (x - a.x) * k, a.z + (z - a.z) * k, a.radius, 8); if (q && (sim.world.foothold(q.x, q.z, 0) || sim.flow.distance(q.x, q.z) < 1e8)) return q; } return first;
}
const at = (c: Ctx, x: number, z: number, extra: Partial<Ctx> = {}): Ctx => ({ ...c, x, z, ...extra });
/** 从施法者主动近战打出(决定顿帧与反伤)。 */
const isMelee = (c: Ctx, an: Anchor | undefined) => c.depth === 0 && (an ?? 'self') === 'self' && !c.tags.includes('zone');

type Exec = { [K in EffectKind]: (sim: Sim, e: Extract<Effect, { kind: K }>, c: Ctx) => void };
const EXEC: Exec = {
  strike(sim, e, c) {
    const p = anchorPos(c, e.anchor, e.forward), x = p.x, z = p.z, dir = c.dir + (e.turn ?? 0) * DEG; const size = c.size * (1 + c.src.stats.get('areaSize'));
    let list = sim.enemiesIn(c.src, x, z, shapeReach(e.shape) * size + 1.5).filter((t) => inShape(e.shape, x, z, dir, t.x, t.z, e.exact ? 0 : t.radius, size));
    if (e.maxTargets && list.length > e.maxTargets) list = list.sort((a, b) => hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z)).slice(0, e.maxTargets);
    const melee = isMelee(c, e.anchor); let n = 0;
    for (const t of list) {
      if (c.hitset?.has(t.id)) continue; if (e.share && (t.tier === 'boss' || t.tier === 'miniboss')) { const k = `${e.share}:${t.id}`, m = (c.gained.share ??= new Set()); if (m.has(k)) continue; m.add(k); } const radial = e.shape.kind === 'circle' || e.shape.kind === 'ring'; const d = hyp(t.x - x, t.z - z);
      if (strike(sim, c, t, e.damage, { x, z, dir: radial && d > 0.1 ? dirOf(t.x - x, t.z - z) : radial ? dir : dir + angDiff(dir, dirOf(t.x - c.src.x, t.z - c.src.z)) * 0.6, melee }) > 0 || !t.dead) { n++; if (e.onHit) runEffects(sim, e.onHit, at(c, t.x, t.z, { target: t })); }
    }
    if (n && e.onFirstHit) runEffects(sim, e.onFirstHit, at(c, x, z)); if (c.src.good) sim.hitObjects(x, z, (o) => inShape(e.shape, x, z, dir, o.x, o.z, o.radius, size), dir);
  },
  projectile(sim, e, c) {
    const n = (e.count ?? 1) + (e.sky || e.lob ? 0 : Math.round(c.src.stats.get('extraProjectiles')) * (c.src.kind === 'player' ? 1 : 0)); const shared = e.hitsOnce ? new Set<number>() : undefined;
    const extraSpread = n > (e.count ?? 1) && !e.spread && !e.parallel ? 8 * (n - 1) : 0; const spread = (e.spread ?? 0) + extraSpread;
    for (let i = 0; i < n; i++) {
      const go = () => {
        const u = n > 1 ? i / (n - 1) - 0.5 : 0; const full = spread >= 359; const off = full ? (i / n) * 360 : u * spread; const dir = c.dir + (off + sim.rng.range(-1, 1) * (e.jitter ?? 0)) * DEG;
        const p = e.anchor ? anchorPos(c, e.anchor) : e.sky ? anchorPos(c, 'aim') : c.depth > 0 || c.force ? anchorPos(c, 'origin') : anchorPos(c, 'self'); let x = p.x, z = p.z;
        if (e.forward) { x += dx(c.dir) * e.forward; z += dz(c.dir) * e.forward; } if (e.parallel && n > 1) { const s = u * (n - 1) * e.parallel; x += dz(c.dir) * s; z -= dx(c.dir) * s; }
        sim.spawnProjectile(e, at(c, x, z, { dir }), shared);
      };
      if (e.stagger && i) sim.after(e.stagger * i, () => { if (!c.src.dead || c.force) go(); }); else go();
    }
  },
  zone(sim, e, c) { const p = anchorPos(c, e.anchor, e.forward); sim.spawnZone(e, at(c, p.x, p.z)); },
  dash(sim, e, c) {
    const a = c.src; const dir = e.back ? c.dir + Math.PI : c.dir; let dist = e.distance; if (e.toAim) dist = Math.min(dist, Math.max(0.5, hyp(c.aimX - a.x, c.aimZ - a.z)));
    if (e.toAim && c.target && !e.damage) dist = Math.max(0.2, dist - c.target.radius - a.radius);
    // 只有起步时在前方的精英才撞停：背身或侧身（离冲向约 78 度以外）脱开贴身的头目时照样冲满
    const ahead = (t: Actor): boolean => { const ux = t.x - sx, uz = t.z - sz; return ux * dx(dir) + uz * dz(dir) > 0.2 * hyp(ux, uz); };
    const w = (e.width ?? 1.6) / 2; const hits = new Set<number>(); const sx = a.x, sz = a.z; let lx = a.x, lz = a.z, far = 0, hit = false; const impact = (s: Actor, t?: Actor) => { if (hit || !e.onImpact) return; hit = true; if (s.dash) s.dash.stop = true; runEffects(sim, e.onImpact, at(c, s.x, s.z, { target: t })); };
    sim.startDash(a, { dist, time: e.time, dir, iframe: e.iframe ?? false, through: e.throughActors ?? true, visual: 'dash',
      onTick: e.damage || e.onHit || e.trail || e.onImpact ? (s) => { if (e.trail) { far += hyp(s.x - lx, s.z - lz); if (far >= e.trail.every) { far = 0; runEffects(sim, e.trail.do, at(c, s.x, s.z)); } } if (e.onImpact && s.dash && s.dash.done > 0.12 && hyp(s.x - lx, s.z - lz) < 0.02 && s.dash.done < 0.95) impact(s); lx = s.x; lz = s.z; if (!e.damage && !e.onHit) return; for (const t of sim.enemiesIn(a, s.x, s.z, w + 1.2)) if (!hits.has(t.id) && hyp(t.x - s.x, t.z - s.z) < w + t.radius) { hits.add(t.id); if (e.damage) strike(sim, c, t, e.damage, { x: s.x, z: s.z, dir, melee: true }); if (e.drag && t.mass < 3) push(t, dx(dir), dz(dir), dist * 0.5); if (e.onHit) runEffects(sim, e.onHit, at(c, t.x, t.z, { target: t })); if (e.stopOnHit && s.dash) s.dash.stop = true; if (t.elite && ahead(t)) impact(s, t); } if (a.good) sim.hitObjects(s.x, s.z, (o) => hyp(o.x - s.x, o.z - s.z) < w + o.radius, dir); } : undefined,
      onEnd: e.onEnd ? () => runEffects(sim, e.onEnd!, at(c, a.x, a.z, { dir: hyp(a.x - sx, a.z - sz) > 0.3 ? dirOf(a.x - sx, a.z - sz) : dir })) : undefined });
  },
  leap(sim, e, c) {
    const a = c.src; const d = Math.min(e.maxRange ?? 99, hyp(c.aimX - a.x, c.aimZ - a.z)); const dir = d > 0.2 ? dirOf(c.aimX - a.x, c.aimZ - a.z) : c.dir;
    sim.startDash(a, { dist: d, time: e.time, dir, iframe: e.iframe ?? true, through: true, visual: 'leap', height: e.height, onEnd: () => { if (e.onLand) runEffects(sim, e.onLand, at(c, a.x, a.z)); } });
  },
  blink(sim, e, c) {
    const a = c.src; if (e.onLeave) runEffects(sim, e.onLeave, at(c, a.x, a.z)); let x = a.x, z = a.z; const to = e.to ?? 'aim';
    if (to === 'aim') { const d = Math.min(e.range, hyp(c.aimX - a.x, c.aimZ - a.z)), k = dirOf(c.aimX - a.x, c.aimZ - a.z); x += dx(k) * d; z += dz(k) * d; } else if (to === 'behindTarget' && c.target) { x = c.target.x - dx(c.target.facing) * 1.6; z = c.target.z - dz(c.target.facing) * 1.6; } else { const base = to === 'away' && c.target ? dirOf(a.x - c.target.x, a.z - c.target.z) + sim.rng.range(-0.6, 0.6) : sim.rng.range(0, 6.28); x += dx(base) * e.range; z += dz(base) * e.range; }
    const g = landingSpot(sim, a, x, z); if (g) { sim.bus.emit('fx', { id: 'blink_out', x: a.x, z: a.z, y: 0, dir: a.facing, scale: a.scale, actor: a.id }); const lx = g.x - a.x, lz = g.z - a.z; sim.bus.emit('fx', { id: 'blink_line', x: a.x, z: a.z, y: 0, dir: Math.atan2(lx, lz), scale: 1, actor: a.id, params: { len: Math.hypot(lx, lz) } }); a.teleport(g.x, g.z); sim.bus.emit('fx', { id: 'blink_in', x: a.x, z: a.z, y: 0, dir: a.facing, scale: a.scale, actor: a.id }); }
    if (e.onArrive) runEffects(sim, e.onArrive, at(c, a.x, a.z));
  },
  status(sim, e, c) {
    const ap = (t: Actor) => (e.remove ? sim.removeStatus(t, e.id) : sim.addStatus(c.src, t, e.id, e.duration, e.stacks ?? 1)); const p = anchorPos(c, e.anchor), x = p.x, z = p.z;
    if (e.to === 'self') ap(c.src); else if (e.to === 'target') { if (c.target) ap(c.target); } else if (e.to === 'enemies') sim.enemiesIn(c.src, x, z, e.radius ?? 5).forEach(ap); else if (e.to === 'allies') sim.alliesIn(c.src, x, z, e.radius ?? 8).forEach(ap); else sim.minionsOf(c.src).forEach(ap);
  },
  knock(sim, e, c) { const p = anchorPos(c, e.anchor), x = p.x, z = p.z; for (const t of sim.enemiesIn(c.src, x, z, shapeReach(e.shape) + 1)) { if (!inShape(e.shape, x, z, c.dir, t.x, t.z, t.radius, c.size) || t.mass > 100 || (t.kind === 'player' && t.invuln > 0)) continue; const d = hyp(t.x - x, t.z - z) || 1; const k = (t.elite ? 0.4 : 1) / Math.max(0.5, t.mass); if (e.dir === 'toward') push(t, (x - t.x) / d, (z - t.z) / d, Math.min(d, e.dist) * k); else if (e.dir === 'away') push(t, (t.x - x) / d, (t.z - z) / d, e.dist * k); else push(t, dx(c.dir), dz(c.dir), e.dist * k); if (e.up && !t.elite) t.vy = Math.sqrt(44 * e.up); } },
  summon(sim, e, c) {
    const p = anchorPos(c, e.anchor), bx = p.x, bz = p.z; const own = sim.minionsOf(c.src).filter((m) => m.defId === e.unit);
    for (let i = 0; i < e.count; i++) { if (e.max && own.length >= e.max) { if (c.src.kind !== 'player') return; const o = own.shift(); if (o) sim.expire(o); } const a = (i / e.count) * 6.283 + c.dir, r = e.radius ?? 1.6; const g = sim.map.grid.nearest(bx + dx(a) * r, bz + dz(a) * r, 0.45, 5) ?? { x: bx, z: bz }; const m = sim.summon(c.src, e, g.x, g.z); if (e.onExpire) m.onExpire = { do: e.onExpire, ctx: c }; own.push(m); }
  },
  chain(sim, e, c) {
    if (e.forks && e.forks > 1) { const l = sim.enemiesIn(c.src, c.aimX, c.aimZ, 7).sort((a, b) => hyp(a.x - c.aimX, a.z - c.aimZ) - hyp(b.x - c.aimX, b.z - c.aimZ)); const { forks, ...one1 } = e; for (let i = 0; i < forks; i++) EXEC.chain(sim, one1, { ...c, target: l.length ? l[i % l.length] : undefined }); return; }
    const seen = new Set<number>(); let core = 0; /* 同一道雷至多劈头目本体两次，其余去跳它身边的 */ let from = { x: c.x, z: c.z }; let cur = c.target && !c.target.dead ? c.target : undefined; if (!cur) cur = sim.nearestEnemy(c.src, c.aimX, c.aimZ, 4) ?? sim.nearestEnemy(c.src, c.src.x, c.src.z, e.range ?? 10);
    if (c.depth === 0) from = { x: c.src.x, z: c.src.z }; let mult = 1;
    const hop = (n: number) => {
      if (!cur || (c.src.dead && !c.force)) return; const t = cur; seen.add(t.id); if (t.boss || t.tier === 'miniboss') core++; sim.bus.emit('fx', { id: e.visual, x: from.x, z: from.z, y: 1.1, dir: 0, scale: 1, actor: t.id, params: { tx: t.x, tz: t.z, n } });
      strike(sim, c, t, e.damage, { x: from.x, z: from.z, mult }); if (e.onHit) runEffects(sim, e.onHit, at(c, t.x, t.z, { target: t })); from = { x: t.x, z: t.z }; mult = Math.min(mult * (e.falloff ?? 1), e.growMax ?? Infinity); const last = () => { if (e.onLast) runEffects(sim, e.onLast, at(c, t.x, t.z, { target: t })); }; if (n >= e.jumps) { last(); return; }
      const next = sim.enemiesIn(c.src, t.x, t.z, e.radius).filter((o) => (e.rehit ? o !== t && !((o.boss || o.tier === 'miniboss') && core >= 2) : !seen.has(o.id))).sort((a, b) => hyp(a.x - t.x, a.z - t.z) - hyp(b.x - t.x, b.z - t.z))[0]; cur = next; if (next) sim.after(e.interval ?? 0.06, () => hop(n + 1));
      else if (e.rehit && !n && !t.dead) { cur = t; from = { x: c.src.x, z: c.src.z }; sim.after(0.14, () => { if (!t.dead) hop(e.jumps); else last(); }); } /* 四下没有别的敌人：雷光从手上再劈它一次，到此为止 */ else last();
    }; hop(0);
  },
  heal(sim, e, c) { const list = e.to === 'allies' ? sim.alliesIn(c.src, c.x, c.z, e.radius ?? 8) : [c.src]; for (const t of list) sim.heal(t, (e.pct ?? 0) * t.maxLife + (e.flat ?? 0), 'skill'); },
  resource(sim, e, c) { sim.addResource(c.src, e.amount); },
  /** 剑修身上一点护盾也不留 */
  shield(sim, e, c) { const a = c.src; if (a.kind === 'player' && sim.hero.cls === 'sword') return; a.shield = Math.max(a.shield, a.maxLife * e.pct * (1 + a.stats.get('shieldPower'))); a.shieldT = Math.max(a.shieldT, e.duration); },
  momentum(sim, e, c) { if (c.src.kind === 'player' && !c.tags.includes('ultimate')) sim.addMomentum(e.amount); },
  cooldown(sim, e, c) { if (c.src.kind === 'player') sim.reduceCooldown(e.skill, e.reduce ?? 0, e.pct ?? 0, e.reset ?? false); },
  repeat(sim, e, c) { for (let i = 0; i < e.count; i++) { const cc = e.turnPer ? { ...c, dir: c.dir + e.turnPer * DEG * i } : c; if (i === 0) runEffects(sim, e.do, cc); else sim.after(e.interval * i, () => { if (!c.src.dead || c.force) runEffects(sim, e.do, cc); }); } },
  scatter(sim, e, c) {
    const p = anchorPos(c, e.anchor, 0, 'aim'); let bx = p.x, bz = p.z; const R = e.radius * c.size * (1 + c.src.stats.get('areaSize')); const used = new Set<number>();
    for (let i = 0; i < e.count; i++) {
      const go = () => {
        if (c.src.dead && !c.force) return; let x = 0, z = 0, ok = false; if (e.follow) { bx = c.src.x; bz = c.src.z; }
        if (e.seekEnemies && sim.rng.chance(e.seekEnemies)) { const l = sim.enemiesIn(c.src, bx, bz, R); if (l.length) { const f = l.filter((t) => !used.has(t.id)); if (!f.length) used.clear(); const t = sim.rng.pick(f.length ? f : l); used.add(t.id); x = t.x + sim.rng.range(-0.3, 0.3); z = t.z + sim.rng.range(-0.3, 0.3); ok = true; } }
        if (!ok) { const a = sim.rng.range(0, 6.2832), r = Math.sqrt(sim.rng.next()) * R; x = bx + dx(a) * r; z = bz + dz(a) * r; }
        runEffects(sim, e.do, at(c, x, z, { aimX: x, aimZ: z }));
      }; if (i && e.interval > 0) sim.after(e.interval * i, go); else go();
    }
  },
  random(sim, e, c) { const o = sim.rng.shuffle([...e.options]).slice(0, e.pick ?? 1); for (const l of o) runEffects(sim, l, c); },
  telegraph(sim, e, c) {
    const p = anchorPos(c, e.anchor, e.forward); let x = p.x, z = p.z; if (e.lead && c.target) { x += c.target.vx * e.lead; z += c.target.vz * e.lead; } const dir = c.dir + (e.turn ?? 0) * DEG;
    const g = sim.addTelegraph({ shape: e.shape, x, z, dir, time: e.time, src: c.src, skill: c.skill, lethal: e.lethal ?? false, heavy: e.heavy ?? false, follow: false }); const cc = at(c, x, z, { dir, aimX: x, aimZ: z, shown: !g.quiet }); sim.after(e.time, () => { if (g.dead && g.t < e.time - 0.05) return; /* 圈被撤了(转阶段/斩首)就不许再落招 */ if (!c.src.dead || c.force) runEffects(sim, e.do, cc); });
  },
  corpses(sim, e, c) {
    const list = sim.corpsesIn(c.x, c.z, e.radius).slice(0, e.max);
    for (const b of list) { if (e.do) runEffects(sim, e.do, at(c, b.x, b.z)); if (e.revive) sim.revive(b, e.revive.lifePct, c.src); else if (e.consume) sim.despawn(b); }
  },
  transform(sim, e, c) { sim.transform(c.src, e.form, e.duration); },
  zones(sim, e, c) { for (const z of sim.zones) if (z.ctx.src === c.src && z.def.tag === e.tag) { if (e.do) runEffects(sim, e.do, at(c, z.x, z.z)); if (e.extend) z.life += e.extend; if (e.end) z.life = 0; } },
  fx(sim, e, c) { const p = anchorPos(c, e.anchor, e.forward, c.depth > 0 ? 'origin' : 'self'); sim.bus.emit('fx', { id: e.id, x: p.x, z: p.z, y: e.y ?? 0, dir: c.dir + (e.turn ?? 0) * DEG, scale: (e.scale ?? 1) * c.size * (1 + c.src.stats.get('areaSize')), actor: e.attach ? c.src.id : 0, ...(e.params ? { params: e.params } : {}) }); },
  sfx(sim, e, c) { sim.bus.emit('sfx', { id: e.id, x: c.x, z: c.z, ...(e.gain !== undefined ? { gain: e.gain } : {}), ...(e.pitch !== undefined ? { pitch: e.pitch } : {}) }); },
  shake(sim, e, c) { sim.bus.emit('shake', { strength: e.strength, duration: e.duration ?? 0.25, x: c.x, z: c.z, dir: c.dir }); },
  slowmo(sim, e) { sim.slowmo(e.scale, e.duration); },
  call(sim, e, c) { behavior(e.fn)(sim, c, e.args ?? {}); },
};
void need; void DB;
