import type { SkillDef } from '../data/types';
import { angDiff, clamp01, dirOf, dx, dz, hyp } from '../core/math';
import type { ActionRun, Actor } from './actor';
import { inShape } from './effects';
import type { Telegraph } from './projectiles';
import type { Sim } from './sim';
import { finish } from './actions';
import { cdOf } from './hero';

/** 自动锁敌(GDD 15.2)：玩家指的 > 正在打的 > 最强的；近战够不着就短冲过去。只选目标、只挪人，不碰伤害。 */
export const RUSH = { /** 离对方身子这么远以内才冲 */ range: 6, /** 回锋那一剑冲得更远：闪出去了也够得回来 */ sure: 8, speed: 26, /** 冲到这么近就出手 */ gap: 1.1, max: 0.3 };
/** 摇杆推着时只在这个夹角里找；冲近收得更窄，免得把人往旁边拽 */
const STEER = 1.15, STEER_RUSH = 0.8, /** 右摇杆指着时 */ POINT = 0.7, /** 远程「已经朝着」 */ FACE = 0.6, RAD = 0.42;

/** 这次出手时玩家的意思 */
export interface Want { /** 指向，弧度 */ dir: number; /** 光标或瞄准点 */ x: number; z: number; /** 手柄：自动锁定 */ assist: boolean; /** 右摇杆明确指着 */ aimed: boolean; /** 正推着左摇杆 */ moving: boolean; hover: number; /** 正在打的那个 */ last: number }

const RANK: Record<Actor['tier'], number> = { boss: 5, miniboss: 4, gold: 3, blue: 2, minion_of_gold: 1, trash: 1 };
/** 有多该打。蛊母有头护着时打她没用：先打头，断颈趁没长回来最要紧；围攻护送之人的怪提到精英之上。 */
export function rank(sim: Sim, t: Actor): number {
  if (t.invuln > 0.2 || t.flags.warded) return 0; const own = t.owner ? sim.byId.get(t.owner) : undefined;
  if (t.status('nine_guard')) return 0.5; if (own?.status('nine_guard') || (own?.boss && t.defId === 'nine_stump')) return t.defId === 'nine_stump' ? 4.8 : 4.5;
  let r = RANK[t.tier]; const v = t.ai && r < 3.5 && t.ai.mode !== 'idle' ? sim.byId.get(t.ai.target) : undefined; if (v?.good && !v.dead && v.def?.id.startsWith('npc:')) r = 3.5; return r;
}
/** 近身招：贴着打的普攻与范围招 */
export const melee = (d: SkillDef): boolean => d.tags.includes('melee') && d.range <= 4.5 && (d.category === 'primary' || d.category === 'core');
const gapTo = (a: Actor, t: Actor): number => hyp(t.x - a.x, t.z - a.z) - t.radius;
/** 站在原地（连同招式自带的一小步）打得到 */
export const reach = (d: SkillDef): number => d.range * 0.92 + (d.stages[0]?.lunge?.dist ?? 0) * 0.6;
/** 中间没有墙：只查到对方身前，站在台座上的头目也算看得见 */
const sees = (sim: Sim, a: Actor, t: Actor): boolean => { const L = hyp(t.x - a.x, t.z - a.z), k = L > 0.01 ? Math.max(0, L - t.radius - 0.3) / L : 0; return sim.map.grid.clear(a.x, a.z, a.x + (t.x - a.x) * k, a.z + (t.z - a.z) * k, 0.1); };

/** 圈跟着人走的招，出手前还要往前踏多远 */
const step = (g: Telegraph): number => { const r = g.follow ? g.src.action : null, L = r?.def.lunge; if (!r || !L || r.stopped || r.ms?.telegraph?.anchor === 'aim') return 0; return L.dist * (1 - clamp01((r.t - L.from) / (L.to - L.from))) ** 2; };
/** 敌人亮出来的红圈压着这一点。小怪轻击不画圈，看不见的不算 */
export const inRed = (sim: Sim, x: number, z: number): boolean => sim.telegraphs.some((g) => !g.dead && !g.src.good && !g.quiet && inShape(g.shape, g.x, g.z, g.dir, x, z, RAD) && !g.holes?.some((h) => hyp(h.x - x, h.z - z) < h.r));
/** 踩在敌人留下的地火、毒水里。铺满全场的不算，走不出去 */
export const ablaze = (sim: Sim, x: number, z: number): boolean => sim.zones.some((k) => !k.ctx.src.good && k.def.damage && k.def.tag !== 'arena' && k.armed && k.life > 0.3 && inShape(k.def.shape, k.x, k.z, k.dir, x, z, RAD, k.size));
/** 敌人亮出来的红圈或地火压着这一点。小怪轻击不画圈，看不见的不算。ahead：头目这一招还要往前踏的那几步也算上 */
export function burning(sim: Sim, x: number, z: number, ahead = false): boolean {
  for (const g of sim.telegraphs) if (!g.dead && !g.src.good && !g.quiet && (inShape(g.shape, g.x, g.z, g.dir, x, z, RAD) || (ahead && step(g) > 0.1 && inShape(g.shape, g.x + dx(g.dir) * step(g), g.z + dz(g.dir) * step(g), g.dir, x, z, RAD))) && !g.holes?.some((h) => hyp(h.x - x, h.z - z) < h.r)) return true;
  for (const k of sim.zones) if (!k.ctx.src.good && k.def.damage && k.life > 0 && inShape(k.def.shape, k.x, k.z, k.dir, x, z, RAD, k.size)) return true; return false;
}
/** 冲得过去：不隔墙、不顶箱子、不踩坠台、不进红圈。已经站在圈里的，不许往更深处冲，可以冲出来。 */
export function canRush(sim: Sim, a: Actor, t: Actor, range = RUSH.range): boolean {
  const L = hyp(t.x - a.x, t.z - a.z), go = L - t.radius - RUSH.gap; if (go > range || a.rooted || t.y > 2.2) return false; if (go <= 0) return true; sim.refreshSolids(); const g = sim.map.grid, ux = (t.x - a.x) / L, uz = (t.z - a.z) / L, X = a.x + ux * go, Z = a.z + uz * go;
  if (!g.clear(a.x, a.z, X, Z, a.radius * 0.9) || !g.open(a.x, a.z, X, Z) || burning(sim, X, Z, true)) return false; const inside = burning(sim, a.x, a.z);
  for (let s = 0.5; s < go; s += 0.5) { const x = a.x + ux * s, z = a.z + uz * s; if (g.risk?.[g.cz(z) * g.cols + g.cx(x)] || (!inside && burning(sim, x, z, true))) return false; } return true;
}
/** 眼前正对着一堵砍得断的竹障：近旁没有够得着的怪时，这一下留给它 */
function wallAhead(sim: Sim, a: Actor, dir: number, R: number): boolean { const W = sim.map.walls; if (!W) return false; return sim.objects.some((o) => o.kind === 'breakable' && !o.used && W.has(o.id) && hyp(o.x - a.x, o.z - a.z) < R + o.radius && Math.abs(angDiff(dir, dirOf(o.x - a.x, o.z - a.z))) < 0.7); }

/** 该打谁。没有合适的返回 undefined，招就朝玩家指的方向放。 */
export function pick(sim: Sim, a: Actor, d: SkillDef, w: Want): Actor | undefined {
  const near = melee(d), R0 = reach(d), R = near ? RUSH.range + RUSH.gap : d.range < 4 ? d.range + 1.8 : Math.min(d.range, 13), off = (t: Actor): number => Math.abs(angDiff(w.dir, dirOf(t.x - a.x, t.z - a.z)));
  const all = sim.enemiesIn(a, a.x, a.z, R + 2.5).filter((t) => gapTo(a, t) < R && t.ai?.mode !== 'ambush' && sees(sim, a, t)); if (!all.length) return undefined;
  const inR = (t: Actor): boolean => !near || gapTo(a, t) < R0, hit = (t: Actor): boolean => inR(t) || canRush(sim, a, t);
  const best = (l: Actor[], cost: (t: Actor) => number): Actor | undefined => { let b: Actor | undefined, m = 1e9; for (const t of l) { const c = cost(t); if (c < m) { m = c; b = t; } } return b; };
  /** 强的先，同级近的、残血的先 */
  const strong = (t: Actor): number => -rank(sim, t) * 100 + gapTo(a, t) * 2 + (t.life / t.maxLife) * 3 + off(t); const cur = all.find((t) => t.id === w.last && rank(sim, t) >= 1);
  // ── 键鼠：光标说了算，只吸附光标旁或正前方一步内的 ──
  if (!w.assist) { const by = (t: Actor): number => hyp(t.x - w.x, t.z - w.z) - t.radius, l = all.filter((t) => (by(t) < 1 && hit(t)) || (near && gapTo(a, t) < d.range + 1.4 && off(t) < POINT)); return best(l, (t) => Math.max(0, by(t)) + off(t) * 2 + (inR(t) ? 0 : 3) - (t === cur ? 0.6 : 0)); }
  // ── 右摇杆指着：指哪打哪 ──
  if (w.aimed) return best(all.filter((t) => off(t) < POINT && hit(t)), (t) => off(t) * 4 + gapTo(a, t) * 0.5 - rank(sim, t) * 0.4);
  // ── 左摇杆推着：先在那个方向里挑；近战那边没人就朝那边挥，不回头。远程那边没人，才照打别处的 ──
  let l = all; if (w.moving) { l = all.filter((t) => off(t) < (inR(t) ? STEER : STEER_RUSH)); if (near) l.push(...all.filter((t) => gapTo(a, t) < 0.9 && off(t) >= STEER && off(t) < 1.75)); else if (!l.length) l = all; if (!l.length) return undefined; }
  // ── 正在打的，还打得到就接着打 ──
  if (cur && l.includes(cur) && inR(cur)) return cur;
  if (near) { const r = l.filter(inR); if (r.length) return best(r, (t) => strong(t) + off(t) * 2); if (wallAhead(sim, a, w.dir, R0)) return undefined; return best(l.filter((t) => canRush(sim, a, t)), strong) ?? best(l.filter((t) => gapTo(a, t) < R0 + 1.5), strong); }
  const f = l.filter((t) => off(t) < FACE && rank(sim, t) >= 1); return best(f.length ? f : l, strong);
}

/** 回锋亮着时这一剑找谁：玩家认准的 > 刚才出招打你的 > 最近的。打得动头目本体就不打它身上长的东西；本体有头护着，仍先打头。 */
export function pickRiposte(sim: Sim, a: Actor, d: SkillDef, locked: number, foe: number): Actor | undefined {
  const near = melee(d), ok = (t: Actor | undefined): t is Actor => !!t && !t.dead && !t.hidden && !t.good && rank(sim, t) >= 1 && t.ai?.mode !== 'ambush' && sees(sim, a, t) && (near ? gapTo(a, t) < reach(d) || canRush(sim, a, t, RUSH.sure) : gapTo(a, t) < Math.min(d.range, 13));
  const t = [locked, foe].map((id) => sim.byId.get(id)).find(ok) ?? sim.enemiesIn(a, a.x, a.z, RUSH.sure + 4).filter(ok).sort((p, q) => gapTo(a, p) - gapTo(a, q))[0]; const own = t?.owner ? sim.byId.get(t.owner) : undefined; return own?.boss && ok(own) ? own : t;
}

/** 冲近：招式的时间轴先停着，人贴过去再动手。撞上别的怪就地先打它，绝不推开一群穿过去。 */
export function startRush(sim: Sim, a: Actor, r: ActionRun, t: Actor, sure = false): void { if (!r.skill || gapTo(a, t) < reach(r.skill) || !canRush(sim, a, t, sure ? RUSH.sure : RUSH.range)) return; r.rush = { t: 0, sure, x: a.x, z: a.z, inside: burning(sim, a.x, a.z), cd: false }; }
/** 冲到半路作罢：当场站住，走位和闪避还给玩家；没打出去的招，冷却照退 */
export function dropRush(sim: Sim, a: Actor, r: ActionRun): void { const q = r.rush; if (!q) return; r.rush = null; if (q.cd) { const c = cdOf(sim, r.id); c.charges = Math.min(c.max, c.charges + 1); if (c.charges >= c.max) c.t = 0; } finish(sim, a, true); }
/** 原地出手时，招式自带的那一小步也别把人送进红圈；玩家自己往里推就由他。 */
export function holdLunge(sim: Sim, a: Actor, r: ActionRun, pushed: boolean): void { const L = r.def.lunge; if (!L || pushed || burning(sim, a.x, a.z)) return; for (const k of [0.5, 1]) if (burning(sim, a.x + dx(r.ctx.dir) * L.dist * k, a.z + dz(r.ctx.dir) * L.dist * k, true)) { r.stopped = true; return; } }
/** 推进一 tick；返回 true 表示还在路上 */
export function tickRush(sim: Sim, a: Actor, r: ActionRun, dt: number): boolean {
  const q = r.rush; if (!q) return false; const end = (): boolean => { r.rush = null; r.ctx.x = a.x; r.ctx.z = a.z; return false; }; const t = sim.byId.get(r.target); if (!t || t.dead || t.hidden || a.rooted || (q.t += dt) > (q.sure ? 0.4 : RUSH.max)) return end();
  const L = hyp(t.x - a.x, t.z - a.z), left = L - t.radius - RUSH.gap; r.aimX = t.x; r.aimZ = t.z; const u = dirOf(t.x - a.x, t.z - a.z); a.facing = r.ctx.dir = u; if (left <= 0) return end();
  // 半路上脚下、落点或前头亮起红圈：立刻站住，这一招作罢，走位和身法当场还给玩家
  const lit = (k: number): boolean => burning(sim, a.x + dx(u) * k, a.z + dz(u) * k, true); let stop = lit(left); if (!q.inside) for (let k = 0; k < left && !stop; k += 0.5) stop = lit(k); if (stop) { dropRush(sim, a, r); return true; }
  const s = Math.min(left, RUSH.speed * Math.min(1, 0.45 + q.t * 9) * (1 - a.slow * 0.6) * dt), x = a.x + dx(u) * s, z = a.z + dz(u) * s, g = sim.map.grid;
  if (g.dist(x, z) < a.radius * 0.9 || !g.open(a.x, a.z, x, z) || g.risk?.[g.cz(z) * g.cols + g.cx(x)]) return end();
  for (const o of sim.enemiesIn(a, x, z, 2.5)) { if (o === t) continue; const n = hyp(o.x - x, o.z - z); if (n < (o.radius + a.radius) * 0.95 && n < hyp(o.x - a.x, o.z - a.z)) { r.target = o.id; r.ctx.target = o; r.aimX = o.x; r.aimZ = o.z; a.facing = r.ctx.dir = dirOf(o.x - a.x, o.z - a.z); return end(); } }
  a.x = x; a.z = z; if (left - s <= 0.01) return end(); return true;
}
