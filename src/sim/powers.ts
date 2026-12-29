import type { Element, PowerDef, SkillTag, StatMod, TriggerDef } from '../data/types';
import type { Actor, Ctx } from './actor';
import type { Sim } from './sim';
import { runEffects, testCond } from './effects';

/** 角色身上「修改技能」的能力版本号；hero.skillDef 据此重算缓存（变身/状态也能改技能）。 */
export const skillVer = new WeakMap<Actor, number>();
const bump = (a: Actor, p: PowerDef | undefined): void => { if (p?.skills) skillVer.set(a, (skillVer.get(a) ?? 0) + 1); };
/** 给角色挂/卸一个长期能力。key 唯一；n 为层数。 */
export function setPower(a: Actor, key: string, power: PowerDef, n = 1): void {
  bump(a, power); a.powers.set(key, { power, n }); if (power.mods) a.stats.set(key, power.mods, n); rebuild(a);
}
export function removePower(a: Actor, key: string): void { bump(a, a.powers.get(key)?.power); if (a.powers.delete(key)) { a.stats.remove(key); a.stats.remove('dyn:' + key); rebuild(a); } }
export function removePowers(a: Actor, prefix: string): void { for (const k of [...a.powers.keys()]) if (k.startsWith(prefix)) { a.powers.delete(k); a.stats.remove(k); a.stats.remove('dyn:' + k); } rebuild(a); }
function rebuild(a: Actor): void {
  const old = a.triggers; a.triggers = []; a.flags = {}; a.auras = []; a.hasDynamic = false;
  for (const [key, { power, n }] of a.powers) {
    power.triggers?.forEach((def) => { const o = old.find((t) => t.def === def && t.key === key); a.triggers.push(o ?? { def, key, ready: 0, n: 0, acc: 0 }); });
    if (power.flags) for (const [f, v] of Object.entries(power.flags)) a.flags[f] = f === 'cheatDeath' && a.flags[f] ? Math.min(a.flags[f]!, v) : (a.flags[f] ?? 0) + v * n;
    power.aura?.forEach((u) => a.auras.push({ key, radius: u.radius, to: u.to, id: u.status.id, duration: u.status.duration ?? 0.6 }));
    if (power.dynamic) a.hasDynamic = true;
  }
}
/** 每 6 tick：动态属性与光环。 */
export function updatePowers(sim: Sim, a: Actor): void {
  if (a.hasDynamic) for (const [key, { power, n }] of a.powers) {
    if (!power.dynamic) continue; const mods: StatMod[] = [];
    for (const d of power.dynamic) {
      let v = 0;
      if (d.per === 'enemiesNear') v = sim.countEnemies(a, a.x, a.z, d.radius ?? 6);
      else if (d.per === 'missingLife') v = 1 - a.life / a.maxLife;
      else if (d.per === 'resource') v = a.resource / Math.max(1, a.stats.get('maxResource'));
      else if (d.per === 'minions') v = sim.minionsOf(a).length;
      else if (d.per === 'streak') v = sim.hero.streak;
      else if (d.per === 'speed') v = Math.hypot(a.vx, a.vz) / 6;
      else if (d.per === 'shield') v = a.shield / a.maxLife;
      mods.push({ ...d.mod, value: d.mod.value * Math.min(d.max, v) * n });
    }
    a.stats.set('dyn:' + key, mods);
  }
  for (const u of a.auras) for (const t of u.to === 'enemies' ? sim.enemiesIn(a, a.x, a.z, u.radius) : sim.alliesIn(a, a.x, a.z, u.radius)) sim.addStatus(a, t, u.id, u.duration);
}
export interface FireArgs { x?: number; z?: number; dir?: number; target?: Actor | undefined; skill?: string; tags?: readonly SkillTag[]; crit?: boolean; killed?: boolean; element?: Element; depth?: number; amount?: number }
export function fire(sim: Sim, a: Actor, on: TriggerDef['on'], e: FireArgs = {}): void {
  if (!a.triggers.length) return; const depth = (e.depth ?? 0) + 1; if (depth > 3) return;
  for (const t of [...a.triggers]) {
    const d = t.def; if (d.on !== on || sim.time < t.ready) continue;
    const ctx: Ctx = { src: a, skill: e.skill ?? t.key, tags: e.tags ?? [], x: e.x ?? a.x, z: e.z ?? a.z, dir: e.dir ?? a.facing, aimX: e.x ?? a.x, aimZ: e.z ?? a.z, target: e.target, mult: 1, size: 1, depth, gain: 0, gained: { n: 0 }, force: on === 'death', crit: e.crit, killed: e.killed, amount: e.amount };
    if (d.if && !testCond(sim, d.if, ctx, e.element)) continue;
    if (d.chance !== undefined && !sim.rng.chance(d.chance)) continue;
    if (d.count && ++t.n < d.count) continue; t.n = 0;
    if (d.icd) t.ready = sim.time + d.icd;
    // 触发伤害记在来源能力名下
    runEffects(sim, d.do, { ...ctx, skill: t.key });
  }
}
export function tickIntervals(sim: Sim, a: Actor, dt: number): void { if (a.kind === 'monster' && (a.ai?.mode === 'idle' || a.hidden)) return; for (const t of a.triggers) if (t.def.on === 'interval') { t.acc += dt; const ev = t.def.every ?? 1; if (t.acc >= ev) { t.acc -= ev; const x: FireArgs = {}; const c: Ctx = { src: a, skill: t.key, tags: [], x: a.x, z: a.z, dir: a.facing, aimX: a.x, aimZ: a.z, mult: 1, size: 1, depth: 1, gain: 0, gained: { n: 0 } }; void x; if (t.def.if && !testCond(sim, t.def.if, c)) continue; if (t.def.chance !== undefined && !sim.rng.chance(t.def.chance)) continue; runEffects(sim, t.def.do, c); } } }
