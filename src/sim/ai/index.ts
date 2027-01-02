import type { MonsterSkillDef } from '../../data/types';
import { BOLD } from '../../data/curves';
import { angDiff, dirOf, dx, dz, hyp, turnTo } from '../../core/math';
import type { Actor, AIState } from '../actor';
import type { Sim } from '../sim';
import { startAction } from '../actions';
import { runEffects, testCond } from '../effects';
import { chooseBoss } from './boss_choose';
import { squad } from './brains/special';

/** 大脑只决定「想去哪/怎么站位」；选招、令牌、前摇由公共代码处理。返回期望速度比例。 */
export type Brain = (b: BrainCtx) => void;
export interface BrainCtx { sim: Sim; a: Actor; ai: AIState; t: Actor; dist: number; dt: number; range: number; /** 最短一招的距离：近战应贴到这里 */ near: number; /** 向目标移动(寻路) */ approach(k?: number): void; retreat(k?: number): void; strafe(k?: number): void; hold(): void; goto(x: number, z: number, k?: number): void }
/** 同 behaviors/index.ts：用到时才取，免得打包后拿到空的 */
const mods = () => import.meta.glob<{ brains?: Record<string, Brain> }>('./brains/*.ts', { eager: true });
let table: Map<string, Brain> | null = null;
export function brainTable(): Map<string, Brain> { if (table) return table; const t = new Map<string, Brain>(); for (const m of Object.values(mods())) for (const [k, f] of Object.entries(m.brains ?? {})) t.set(k, f); return (table = t); }
function brain(id: string): Brain { const b = brainTable().get(id); if (!b) throw new Error(`未注册 AI ${id}`); return b; }

/** 一群里推个领头的：只有它会蓄势。一群至多一个，混编的群也一样；已有精英的群不推 */
function crown(sim: Sim, a: Actor, lead: { min: number; name?: string }): void {
  const l = squad(sim, a); for (const o of l) o.ai!.mem.led = 1; if (l.length < lead.min || l.some((o) => o.elite) || sim.actors.some((o) => !o.dead && o.pack === a.pack && o.status('pack_lead') && hyp(o.x - a.x, o.z - a.z) < 14)) return;
  const k = l[0]!; sim.addStatus(k, k, 'pack_lead'); if (!lead.name) return; k.scale *= 1.22; k.height *= 1.22; k.stats.setBase('maxLife', k.maxLife * 2.2); k.life = k.maxLife; k.name = lead.name; sim.addStatus(k, k, 'gang_leader');
}
export function newAI(sim: Sim, a: Actor): AIState { return { mode: a.def?.ambush ? 'ambush' : 'idle', t: 0, think: sim.rng.next() * 0.2, homeX: a.x, homeZ: a.z, side: sim.rng.chance(0.5) ? 1 : -1, cds: (a.def?.skills ?? []).map((s) => (s.initialCooldown ?? 0) * (a.elite && sim.diff.layer >= BOLD ? 0.4 : 1) + sim.rng.next() * 0.4), goalX: a.x, goalZ: a.z, wander: sim.rng.range(1, 5), path: null, pathT: 0, target: 0, mem: {} }; }
const F = { x: 0, z: 0 };
export function tickAI(sim: Sim, a: Actor, dt: number): void {
  const ai = a.ai!, d = a.def!; a.wantX = a.wantZ = 0; if (a.dead || a.spawnT > 0 || a.boss?.pin) return; for (let i = 0; i < ai.cds.length; i++) ai.cds[i]! -= dt; ai.t += dt;
  if (a.staggerT > 0 || a.stunned) return;
  const speed = a.stats.get('moveSpeed') * (1 - a.slow) * (a.rooted ? 0 : 1);
  if (a.feared) { const s = sim.player; const u = dirOf(a.x - s.x, a.z - s.z) + Math.sin(sim.time * 3 + a.id) * 0.5; a.facing = turnTo(a.facing, u, 9 * dt); a.wantX = dx(u) * speed * 0.8; a.wantZ = dz(u) * speed * 0.8; return; }
  const tn = a.kind === 'monster' ? a.statuses.find((s) => s.def.cc === 'taunt') : undefined; const tt = tn && sim.byId.get(tn.src); if (tt && !tt.dead && tt.good !== a.good) ai.target = tt.id; else if (ai.target && a.kind === 'monster' && ai.t > (ai.mem.look ?? 0)) { ai.mem.look = ai.t + 0.8; const n = pickTarget(sim, a); if (n && n.flags.taunt) ai.target = n.id; }
  let t = sim.byId.get(ai.target); if (!t || t.dead || t.hidden || t.flags.swallowed) { const n = pickTarget(sim, a); ai.target = n?.id ?? 0; t = n; }
  const dist = t ? hyp(t.x - a.x, t.z - a.z) : 1e9;
  // 召唤物：不离主人太远，无敌时跟随；掉队过远直接归位
  if (a.kind === 'minion' && a.owner && !a.action && !a.dash && speed > 0) { const o = sim.byId.get(a.owner); if (o && !o.dead) { const od = hyp(o.x - a.x, o.z - a.z); if (od > 20) { const g = sim.map.grid.nearest(o.x + dx(a.id) * 2, o.z + dz(a.id) * 2, a.radius, 6); if (g) { a.teleport(g.x, g.z); ai.path = null; } return; } if (od > (t ? 14 : 3.2)) { let u = dirOf(o.x - a.x, o.z - a.z); if (!sim.map.grid.clear(a.x, a.z, o.x, o.z, a.radius * 0.9) && sim.flow.sample(a.x, a.z, F)) u = dirOf(F.x, F.z); u = steer(sim, a, u); a.facing = turnTo(a.facing, u, 9 * dt); const k = od > 6 ? 1.15 : 0.8; a.wantX = dx(u) * speed * k; a.wantZ = dz(u) * speed * k; return; } } }
  if (ai.mode === 'ambush') { if (a.life < a.maxLife && !a.hidden || t && dist < (ai.mem.ambushR ?? d.ambush?.radius ?? 5)) { if (ai.mem.ambushR && a.pack) for (const o of sim.actors) if (o !== a && o.pack === a.pack && !o.dead && o.ai?.mode === 'ambush') reveal(sim, o, 0.5 + sim.rng.next() * 0.6); reveal(sim, a, d.ambush?.time ?? 0.7); } return; }
  if (ai.mode === 'idle') {
    if (t && dist < d.ai.aggro * (sim.map.def.kind === 'rift' && sim.world.rf.run?.phase === 'done' ? 0 : rifting(sim, a) && sim.world.rf.run!.phase === 'fill' ? STRAY.sense : 1) && (dist < 4 || sim.map.grid.clear(a.x, a.z, t.x, t.z, 0.1))) { sim.wake(a); return; }
    if (d.ai.wander === false) return; if ((ai.wander -= dt) < 0) { ai.wander = sim.rng.range(2, 6); const g = sim.map.grid.nearest(ai.homeX + sim.rng.range(-3, 3), ai.homeZ + sim.rng.range(-3, 3), a.radius, 3); if (g) { ai.goalX = g.x; ai.goalZ = g.z; } }
    const L = hyp(ai.goalX - a.x, ai.goalZ - a.z); if (L > 0.4) { const u = dirOf(ai.goalX - a.x, ai.goalZ - a.z); a.facing = turnTo(a.facing, u, 4 * dt); a.wantX = dx(u) * speed * 0.22; a.wantZ = dz(u) * speed * 0.22; } return;
  }
  if (!t) { if (a.kind !== 'minion' && !sim.player.flags.swallowed) ai.mode = 'idle'; return; }
  if (ai.mode === 'alert') { a.facing = turnTo(a.facing, dirOf(t.x - a.x, t.z - a.z), 8 * dt); if (ai.t > (ai.mem.react ?? 0.3)) { ai.mode = 'chase'; ai.t = 0; } return; }
  if (a.kind === 'monster' && dist > (d.ai.leash ?? 42) && !a.boss) { ai.mode = 'idle'; ai.homeX = a.x; ai.homeZ = a.z; return; }
  if (d.lead && !ai.mem.led && !a.owner && a.kind === 'monster') crown(sim, a, d.lead);
  if (a.dash) return; if (a.action) { const m = a.action.def.moveSpeed; if (m && t) { const u = dirOf(t.x - a.x, t.z - a.z); a.wantX = dx(u) * speed * m; a.wantZ = dz(u) * speed * m; } return; }
  if ((ai.think -= dt) <= 0) { ai.think = 0.1 + sim.rng.next() * 0.07; if (a.boss || d.rest ? chooseBoss(sim, a, ai, t, dist) : choose(sim, a, ai, t, dist)) return; }
  let range = 1.4, near = 99; for (const s of d.skills) { if (s.chainOnly) continue; range = Math.max(range, s.range[1]); near = Math.min(near, s.range[1]); } if (near > 90) near = range; const go = (u: number, k: number, face: number) => { a.facing = turnTo(a.facing, face, 9 * dt); a.wantX = dx(u) * speed * k; a.wantZ = dz(u) * speed * k; }; const to = dirOf(t.x - a.x, t.z - a.z);
  const b: BrainCtx = { sim, a, ai, t, dist, dt, range, near,
    approach(k = 1) { let u = to; if (!sim.map.grid.clear(a.x, a.z, t!.x, t!.z, a.radius * 0.9)) { if (t!.kind === 'player' ? sim.flow.sample(a.x, a.z, F) : follow(sim, a, ai, t!, dt)) u = dirOf(F.x, F.z); } go(steer(sim, a, u), k * (dist > STRAY.far && rifting(sim, a) ? STRAY.run : 1), u); },
    retreat(k = 0.8) { let u = to + Math.PI; const g = sim.map.grid; if (g.dist(a.x + dx(u) * 1.5, a.z + dz(u) * 1.5) < a.radius) u += ai.side * 1.2; go(u, k, to); }, strafe(k = 0.45) { const u = to + ai.side * 1.45 + (dist > range * 1.1 ? -ai.side * 0.4 : 0); if (sim.map.grid.dist(a.x + dx(u) * 1.2, a.z + dz(u) * 1.2) < a.radius) ai.side *= -1; go(u, k, to); }, hold() { a.facing = turnTo(a.facing, to, 8 * dt); }, goto(x, z, k = 1) { const u = dirOf(x - a.x, z - a.z); if (hyp(x - a.x, z - a.z) > 0.4) go(steer(sim, a, u), k, u); else b.hold(); } };
  if (stray(sim, a, ai)) { const back = b.retreat; b.retreat = () => b.strafe(0.5); if (regroup(b, back)) return; }
  brain(d.ai.brain)(b);
}
/** 烬渊里的散兵：身边七米内同伙只剩两个以内。省得人满场追最后那几只。守渊者不算，自爆的、不会走的照旧 */
const STRAY = { /** 烬渊里的怪看得更远，一群接一群自己找上来 */ sense: 1.5, r: 7, mates: 2, look: 0.4, run: 1.6, trot: 1.25, far: 7, melee: 4.5, shot: 5, face: 3.5, gap: 1.8 };
const rifting = (sim: Sim, a: Actor): boolean => sim.map.def.kind === 'rift' && !!sim.world.rf.run && sim.world.rf.run.phase !== 'done' && a.kind === 'monster' && !a.hidden && !a.boss && a.tier !== 'boss' && a.tier !== 'miniboss' && a.def!.speed > 0 && a.def!.ai.brain !== 'bomber';
function stray(sim: Sim, a: Actor, ai: AIState): boolean {
  if (!rifting(sim, a)) return false;
  if (ai.t >= (ai.mem.stray ?? 0) || ai.t < (ai.mem.stray ?? 0) - STRAY.look) { ai.mem.stray = ai.t + STRAY.look; let n = 0; for (const o of sim.alliesIn(a, a.x, a.z, STRAY.r)) if (o !== a && !o.dead && o.kind === 'monster') n++; ai.mem.alone = n <= STRAY.mates ? 1 : 0; }
  return !!ai.mem.alone;
}
/** 散兵快步靠过来：近战到跟前，远程到打得着又够得着的地方，各站各的。到位了返回 false，交还给它自己的大脑 */
function regroup(b: BrainCtx, back: (k?: number) => void): boolean {
  const { sim, a, t } = b, shot = b.near > 4, stop = shot ? Math.min(b.near * 0.85, STRAY.shot + (a.id % 3) * 0.8) : STRAY.melee, seen = !shot || sim.map.grid.clear(a.x, a.z, t.x, t.z, 0.2);
  if (b.dist > stop || !seen) { b.approach(b.dist > STRAY.far ? 1 : STRAY.trot); return true; }
  if (!shot) return false; if (b.dist < STRAY.face) { back(0.5); return true; } b.strafe(sim.alliesIn(a, a.x, a.z, STRAY.gap).some((o) => o !== a && !o.dead) ? 0.7 : 0.3); return true;
}
/** 从潜伏中现身。 */
export function reveal(sim: Sim, a: Actor, time: number): void { a.hidden = false; sim.scaleToHero(a); a.spawnT = time; a.ai!.mode = 'chase'; a.ai!.t = 0; sim.bus.emit('fx', { id: a.def?.ambush?.statue ? 'statue_wake' : 'emerge', x: a.x, z: a.z, y: 0, dir: a.facing, scale: a.scale, actor: a.id, params: { def: a.defId } }); sim.wake(a); sim.bus.emit('actor:spawn', { actor: a.id, kind: a.kind, def: a.defId, tier: a.tier, x: a.x, z: a.z }); if (a.tier !== 'minion_of_gold') sim.bus.emit('actor:aggro', { actor: a.id, def: a.defId, tier: a.tier, pack: a.pack, x: a.x, z: a.z }); }
function follow(sim: Sim, a: Actor, ai: AIState, t: Actor, dt: number): boolean { if ((ai.pathT -= dt) <= 0 || !ai.path?.length) { ai.pathT = 0.6; ai.path = sim.map.grid.findPath(a.x, a.z, t.x, t.z, a.radius, 4000); } const p = ai.path?.[0]; if (!p) return false; const L = hyp(p.x - a.x, p.z - a.z); if (L < 0.5) { ai.path!.shift(); } F.x = (p.x - a.x) / (L || 1); F.z = (p.z - a.z) / (L || 1); return true; }
/** 前方被同伴堵住时向侧面绕，形成包围而不是排队。 */
function steer(sim: Sim, a: Actor, u: number): number { const fx = a.x + dx(u) * (a.radius + 0.7), fz = a.z + dz(u) * (a.radius + 0.7); for (const o of sim.alliesIn(a, fx, fz, 0.6)) if (o !== a && !o.dead && hyp(o.vx, o.vz) < 1.2) return u + a.ai!.side * 0.95; return u; }
function pickTarget(sim: Sim, a: Actor): Actor | undefined { if (sim.guard) return undefined; if (a.good) return sim.nearestEnemy(a, sim.player.x, sim.player.z, 14); let best: Actor | undefined, bs = 1e9; for (const t of sim.goods) { if (t.dead || t.hidden || t.flags.swallowed) continue; const L = hyp(t.x - a.x, t.z - a.z) * (t.kind === 'player' ? 0.8 : 1) - (t.flags.taunt ?? 0) * 10; if (L < bs) { bs = L; best = t; } } return best; }

function choose(sim: Sim, a: Actor, ai: AIState, t: Actor, dist: number): boolean {
  const d = a.def!; const edge = dist - t.radius; let sum = 0; const ok: number[] = [];
  for (let i = 0; i < d.skills.length; i++) { const s = d.skills[i]!; if (s.chainOnly || (s.share && !a.elite && (sim.director.shared.get(s.id) ?? 0) > sim.time) || ai.cds[i]! > 0 || edge < s.range[0] || edge > s.range[1] || (a.silenced && s.token !== 'melee')) continue; if (s.phases && a.boss && !s.phases.includes(a.boss.phase)) continue; if (s.if && !testCond(sim, s.if, { src: a, skill: s.id, tags: [], x: a.x, z: a.z, dir: a.facing, aimX: t.x, aimZ: t.z, target: t, mult: 1, size: 1, depth: 0, gain: 0, gained: { n: 0 } })) continue; if (s.range[1] > 4 && !sim.map.grid.clear(a.x, a.z, t.x, t.z, 0.1)) continue; ok.push(i); sum += s.weight ?? 1; }
  if (!ok.length) return false; let r = sim.rng.next() * sum, i = ok[0]!; for (const k of ok) { r -= d.skills[k]!.weight ?? 1; if (r < 0) { i = k; break; } } const s = d.skills[i]!; const to = dirOf(t.x - a.x, t.z - a.z);
  if (Math.abs(angDiff(a.facing, to)) > 1.2) { a.facing = turnTo(a.facing, to, 0.6); return false; } const token = s.token ?? (s.range[1] > 4 ? 'ranged' : 'melee'); if (a.kind === 'monster' && !sim.director.request(a, token)) return false;
  if (s.share && !a.elite) sim.director.shared.set(s.id, sim.time + s.share); castMonster(sim, a, s, t); ai.cds[i] = s.cooldown * sim.rng.range(0.85, 1.2) / Math.max(0.5, a.stats.get('attackSpeed')); return true;
}
export function castMonster(sim: Sim, a: Actor, s: MonsterSkillDef, t: Actor | undefined): void {
  const r = startAction(sim, a, s.action, { id: s.id, ms: s, aimX: t?.x ?? a.x + dx(a.facing), aimZ: t?.z ?? a.z + dz(a.facing), target: t }); const tok = s.token ?? (s.range[1] > 4 ? 'ranged' : 'melee'); r.token = tok === 'none' ? null : tok; r.ctx.dir = a.facing; if (s.windup) runEffects(sim, s.windup, { ...r.ctx, x: a.x, z: a.z });
  // 没有地面圈的出手：抬手末尾兵器一亮
  const hitT = (s.action.timeline[0]?.at ?? 0) / r.rate; if (a.kind === 'monster' && tok !== 'none' && hitT > 0.3 && (!s.telegraph || (!s.telegraph.heavy && !s.telegraph.lethal && a.def?.act && (a.tier === 'trash' || a.tier === 'minion_of_gold')))) sim.after(hitT - 0.28, () => { if (a.action === r && !a.dead) sim.bus.emit('fx', { id: 'mob_glint', x: a.x, z: a.z, y: 0, dir: a.facing, scale: 1, actor: a.id }); });
  if (s.telegraph) { const at = (s.action.timeline[0]?.at ?? 0) / r.rate; const g = s.telegraph; const aim = g.anchor === 'aim'; r.ctx.shown = !sim.addTelegraph({ shape: g.shape, x: aim ? r.aimX : a.x, z: aim ? r.aimZ : a.z, dir: a.facing, time: at, src: a, skill: s.id, lethal: g.lethal ?? false, heavy: g.heavy ?? false, follow: true, forward: g.forward ?? 0 }).quiet; }
}
