import { clamp, dirOf, dx, dz, hyp } from '../core/math';
import { FLINCH, POISE, POISE_CALM, POISE_GUARD, TIER } from '../data/curves';
import type { HitWeight } from '../data/types';
import type { Actor } from './actor';
import type { Sim } from './sim';
import { damage, gateOf } from './combat';

/** 受击反应：小怪一碰就缩、起手被打就断招；精英头目看韧性，打空才垮；飞出去的会撞倒同伙。只管姿态，不碰伤害。 */
export const KNOCK_K = 9;
/** 瞬时击退：总位移 dist 米，指数衰减。 */
export function push(t: Actor, ux: number, uz: number, dist: number): void {
  const v = dist * KNOCK_K; const cur = hyp(t.kx, t.kz); if (v > cur * 0.6) { t.kx = t.kx * 0.35 + ux * v; t.kz = t.kz * 0.35 + uz * v; }
}
/** 站桩、机关、壳一类：推不动也不缩 */
const rooted = (t: Actor): boolean => t.mass >= 100;
/** 大块头：小打小闹只晃一晃，要打空韧性才断招 */
const brute = (t: Actor): boolean => t.mass >= 3 || t.def?.role === 'brute';

/** 韧性条上限，0 = 没有这条（小怪，以及靠自己机制露破绽的九婴）。 */
export function poiseMax(t: Actor): number {
  if (t.good || t.kind !== 'monster' || !t.elite || t.defId === 'boss_nine_infant') return 0;
  const p = POISE[t.tier as keyof typeof POISE]; return p.base + (rooted(t) ? 0 : (t.def?.poise ?? 20) * p.per);
}
/** 剩余韧性 0..1；没有韧性条时返回 -1。给界面用，t.poiseT > 0 表示刚被打空、正在加速恢复。 */
export function poiseLeft(t: Actor): number { const m = poiseMax(t); return m ? clamp(1 - t.staggerAcc / m, 0, 1) : -1; }
/** 每 tick：久不挨打韧性自己长回来 */
export function tickPoise(t: Actor, dt: number): void {
  if (t.poiseT > 0) t.poiseT -= dt; if (t.staggerAcc <= 0) return; const m = poiseMax(t);
  if (!m) t.staggerAcc = Math.max(0, t.staggerAcc - dt * 14); else if (t.hurtT > POISE_CALM) t.staggerAcc = Math.max(0, t.staggerAcc - dt * m * (t.poiseT > 0 ? 0.6 : 0.25));
}

/** 打断正在进行的招；还没出手的，地上的圈当场碎掉 */
function cut(sim: Sim, t: Actor, all: boolean, quiet = false): void {
  const r = t.action, wind = !!r?.ms && !r.released; let n = 0;
  if (wind || all) for (const g of sim.telegraphs) if (g.src === t && !g.dead && (all || g.t <= r!.t / r!.rate + 0.05)) {
    g.dead = true; if (quiet || g.quiet || n++) continue; const s = g.shape;
    sim.bus.emit('fx', { id: 'cast_break', x: g.x, z: g.z, y: 0, dir: g.dir, scale: 1, actor: t.id, params: { kind: s.kind, r: s.kind === 'line' ? s.len : s.r, a: s.kind === 'arc' ? s.angle : s.kind === 'circle' ? 0 : s.width, lethal: g.lethal ? 1 : 0 } });
  }
  if (wind && !n && !quiet) sim.bus.emit('fx', { id: 'cast_break', x: t.x, z: t.z, y: 0, dir: t.facing, scale: 1, actor: t.id, params: { quiet: 1 } });
  sim.cancelAction(t, true);
}
const cuttable = (t: Actor): boolean => !!t.action && !t.action.def.poise && t.action.ms?.token !== 'none' && t.dash?.visual !== 'leap';

/** 拽向一处：约四分之一秒滑到跟前 gap 米，正出的普通招断掉。精英头目、大块头、站桩的拽不动 */
export function yank(sim: Sim, t: Actor, x: number, z: number, gap: number): boolean {
  if (t.elite || t.boss || t.mass >= 3 || t.hidden || t.invuln > 0) return false; const d = hyp(x - t.x, z - t.z); if (cuttable(t)) cut(sim, t, false, true); t.staggerT = Math.max(t.staggerT, 0.35); if (d > gap) push(t, (x - t.x) / d, (z - t.z) / d, d - gap); return true;
}

/** 蓄力冲锋或正在冲的霸体招 */
const charging = (t: Actor): boolean => !!t.action?.def.poise && t.action.def.timeline.some(k => k.do.some(e => e.kind === 'dash'));

/** 挨了一下之后的反应。amount: 打断值；w: 力道；hard: 门派手重手轻 */
export function react(sim: Sim, t: Actor, amount: number, w: HitWeight, blocked: boolean, hard = 1): void {
  const heavy = w === 'heavy' || w === 'massive';
  if (t.good || t.kind !== 'monster') { // 主角与随从：照旧看韧性
    if (t.kind === 'player' && (!heavy || t.flags.harden || t.flags.steady)) return; if (t.action?.def.poise && !heavy) return; t.staggerAcc += amount; if (t.staggerAcc < (t.def?.poise ?? 40) * TIER[t.tier].poise) return;
    t.staggerAcc = 0; t.staggerT = Math.max(t.staggerT, t.kind === 'player' ? 0.3 : heavy ? 0.5 : 0.28); sim.cancelAction(t, true); sim.bus.emit('stagger', { actor: t.id, def: t.defId, x: t.x, z: t.z, heavy }); return;
  }
  const max = poiseMax(t);
  if (max) {
    if (t.status('exposed')) return; t.staggerAcc = Math.min(max, t.staggerAcc + amount * (t.poiseT > 0 ? POISE_GUARD : 1)); if (t.staggerAcc < max) return;
    if (t.hidden || t.dash || t.spawnT > 0 || t.invuln > 0 || (t.boss?.trans ?? 0) > 0) return; shatter(sim, t); return;
  }
  if (t.tier === 'boss' || rooted(t)) return;
  if (brute(t)) {
    if (!heavy && charging(t)) return; // 冲锋刹不住，只有重手拦得下
    t.staggerAcc += amount; const p = (t.def?.poise ?? 40) * TIER[t.tier].poise; if (t.staggerAcc < p) { if (!t.action) t.staggerT = Math.max(t.staggerT, FLINCH[w] * hard * 0.4); return; }
    t.staggerAcc = 0; cut(sim, t, false); t.staggerT = Math.max(t.staggerT, 0.6); sim.bus.emit('stagger', { actor: t.id, def: t.defId, x: t.x, z: t.z, heavy: true }); return;
  }
  if (blocked) return; const wind = !!t.action && !t.action.released;
  if (cuttable(t)) { cut(sim, t, false); t.staggerT = Math.max(t.staggerT, FLINCH[w] * hard + (wind ? FLINCH.cut : 0)); } else if (!t.action) t.staggerT = Math.max(t.staggerT, FLINCH[w] * hard);
  if (heavy) sim.bus.emit('stagger', { actor: t.id, def: t.defId, x: t.x, z: t.z, heavy });
}
/** 韧性打空：招断、圈碎、门户大开；之后一阵子更难再打空 */
function shatter(sim: Sim, t: Actor): void {
  const p = POISE[t.tier as keyof typeof POISE], big = t.tier === 'boss' || t.tier === 'miniboss'; t.staggerAcc = 0; t.poiseT = p.down + p.hold; t.guard = 0;
  cut(sim, t, true, false); t.staggerT = Math.max(t.staggerT, p.down); t.hitstop = Math.max(t.hitstop, big ? 10 : 8); if (big) { sim.addStatus(t, t, 'exposed', p.down); if (t.ai) { t.ai.mem.gap = Math.max(t.ai.mem.gap ?? 0, sim.time + p.down + 0.3); t.ai.mem.chain = 0; } }
  sim.bus.emit('fx', { id: 'poise_break', x: t.x, z: t.z, y: 0, dir: t.hurtDir, scale: big ? 1.7 : 1.1, actor: t.id, params: { boss: big ? 1 : 0 } });
}

/** 符修把头目冻僵：手上的招断掉，站着不动 time 秒。正蓄势就直接打散；腾空、转阶段、出场时冻不着，返回 false */
export function stiffen(sim: Sim, t: Actor, time: number): boolean {
  if (t.dead || t.hidden || t.dash || t.spawnT > 0 || t.invuln > 0 || (t.boss?.trans ?? 0) > 0) return false; if (t.flags.braced && t.action) { unbrace(sim, t); return true; }
  cut(sim, t, true); t.staggerT = Math.max(t.staggerT, time); t.hitstop = Math.max(t.hitstop, 8); if (t.ai) { t.ai.mem.gap = Math.max(t.ai.mem.gap ?? 0, sim.time + time + 0.2); t.ai.mem.chain = 0; } return true;
}

/** 蓄势被打散：招断、门户大开；领头的小怪还会把憋着的劲泄在同伙身上 */
export function unbrace(sim: Sim, t: Actor): void {
  const big = t.tier === 'boss' || t.tier === 'miniboss', T = big ? 2.6 : 1.6; sim.removeStatus(t, 'brace'); cut(sim, t, true); t.staggerT = Math.max(t.staggerT, T); t.hitstop = Math.max(t.hitstop, 9); sim.addStatus(t, t, 'exposed', T);
  const G = gateOf(t); if (G?.signAt) G.signAt = sim.time; /* 招牌招被打散，也算出过了 */ if (t.ai) { t.ai.mem.gap = Math.max(t.ai.mem.gap ?? 0, sim.time + T + 0.3); t.ai.mem.chain = 0; t.ai.mem.heat = 0; }
  if (big) sim.slowmo(0.35, 0.16); else for (const o of sim.alliesIn(t, t.x, t.z, 4.2)) { if (o === t || o.elite || o.dead || o.kind !== 'monster') continue; const u = dirOf(o.x - t.x, o.z - t.z); push(o, dx(u), dz(u), 1.8 / Math.max(0.7, o.mass)); if (cuttable(o)) cut(sim, o, false); o.staggerT = Math.max(o.staggerT, FLINCH.massive); damage(sim, sim.player, o, o.maxLife * 0.7, { skill: 'brace_break', crit: false, element: 'physical', weight: 'heavy', dir: u, x: o.x, z: o.z, dot: false, blocked: false, combo: 0, byPlayer: true, depth: 2 }, 1.6); }
  sim.bus.emit('fx', { id: 'brace_break', x: t.x, z: t.z, y: 0, dir: t.hurtDir, scale: big ? 1.7 : 1.1, actor: t.id, params: { boss: big ? 1 : 0 } }); sim.bus.emit('fx', { id: 'poise_break', x: t.x, z: t.z, y: 0, dir: t.hurtDir, scale: big ? 1.7 : 1.1, actor: t.id, params: { boss: big ? 1 : 0 } });
}

/** 带着冲劲的（活的死的都算）撞上同伙：两边都踉跄，力道递减，一次最多撞倒两只 */
export function bowl(sim: Sim, a: Actor): void {
  const v = hyp(a.kx, a.kz); if (v < 4) { a.shove = 0; return; } const u = dirOf(a.kx, a.kz);
  for (const o of sim.alliesIn(a, a.x, a.z, a.radius + 1.1)) {
    if (o === a || o.kind !== 'monster' || o.shove || rooted(o) || o.hidden || o.spawnT > 0 || o.dash || o.y > 1 || sim.time - o.bowlT < 0.6 || hyp(o.x - a.x, o.z - a.z) > (a.radius + o.radius) * 1.05 || (o.x - a.x) * dx(u) + (o.z - a.z) * dz(u) < 0) continue;
    o.bowlT = sim.time; o.hurtDir = u; o.hurtF = 1; o.bump++; if (!o.elite && !brute(o)) { if (cuttable(o)) cut(sim, o, false); o.staggerT = Math.max(o.staggerT, FLINCH.bowl); push(o, dx(u), dz(u), Math.min(1.1, (v / KNOCK_K) * 0.6) / Math.max(0.7, o.mass)); }
    if (sim.byId.get(o.id) === o) sim.wake(o); sim.bus.emit('fx', { id: 'bowl', x: (a.x + o.x) / 2, z: (a.z + o.z) / 2, y: 0, dir: u, scale: 1, actor: o.id }); a.kx *= 0.55; a.kz *= 0.55; if (--a.shove <= 0) return;
  }
}
/** 主角身法穿过人群：小怪被肩膀撞向两边 */
export function barge(sim: Sim, p: Actor): void {
  const d = p.dash!; for (const o of sim.enemiesIn(p, p.x, p.z, p.radius + 1)) {
    if (sim.time - o.bowlT < 0.4 || o.hurtT < 0.2 || o.elite || rooted(o) || brute(o) || o.dash || o.kind !== 'monster') continue; o.bowlT = sim.time; const s = (o.x - p.x) * d.uz - (o.z - p.z) * d.ux >= 0 ? 1 : -1, x = d.uz * s + d.ux * 0.5, z = -d.ux * s + d.uz * 0.5, L = hyp(x, z);
    o.hurtDir = dirOf(x, z); o.hurtF = 0.8; o.bump++; push(o, x / L, z / L, 0.8 / Math.max(0.7, o.mass)); if (!o.action) o.staggerT = Math.max(o.staggerT, FLINCH.light);
  }
}
