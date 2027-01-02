import { DB, need } from '../data/registry';
import type { Actor, StatusInst } from './actor';
import type { Sim } from './sim';
import { damage, mitigate, offense } from './combat';
import { fire, removePower, setPower } from './powers';
import { runEffects } from './effects';
import { SHARD } from './innate';

export function addStatus(sim: Sim, src: Actor, t: Actor, id: string, duration?: number, stacks = 1): void {
  if (t.dead || t.invuln > 0 && t.good !== src.good) return; const def = need(DB.statuses, id); const hostile = src.good !== t.good;
  if (def.cc && hostile && t.tier === 'boss') { sim.innate.numb(src, t, duration ?? def.duration); return; } // 头目冻不住：符修的改积寒意
  const imm = t.def?.immune; if (imm && (imm.includes(id) || (def.cc && imm.includes('cc')))) return;
  let dur = (duration ?? def.duration) * (hostile ? 1 + src.stats.get('statusDuration') : 1);
  if (def.cc && hostile) {
    if (t.stats.get('ccReduction') >= 1) return;
    dur *= Math.max(0.1, 1 - t.stats.get('ccReduction')); 
    // 精英只控得住一半；八秒内接连控，一回比一回短
    if (t.elite) { dur *= 0.5; const m = t.ai?.mem; if (m && def.cc !== 'taunt') { if (sim.time > (m.ccFresh ?? -9)) m.ccN = 0; dur *= 0.5 ** (m.ccN ?? 0); } }
    if (t.kind === 'player') dur = Math.min(dur, 1.8); if (dur < 0.08) return;
    // 小头目定过一回，五秒内再也定不住；蓄势时也定不住：不能靠普攻附带的眩晕一直按着打
    if (t.tier === 'miniboss' && t.ai && def.cc !== 'root' && def.cc !== 'silence' && def.cc !== 'taunt') { if (t.flags.braced || sim.time < (t.ai.mem.ccAt ?? -9)) return; t.ai.mem.ccAt = sim.time + 5; }
    if (t.elite && t.ai && def.cc !== 'taunt') { t.ai.mem.ccN = (t.ai.mem.ccN ?? 0) + 1; t.ai.mem.ccFresh = sim.time + 8; }
  }
  const dps = def.dot ? offense(src, id, [], def.dot.element) * def.dot.coef * (1 + src.stats.get('dotDamage') + (src.kind === 'player' && sim.hero.cls === 'talisman' ? SHARD.mast * src.stats.get('mastery') : 0)) : 0;
  const cur = t.status(id);
  if (cur) {
    const mode = def.stacking ?? 'refresh'; if (mode === 'stack') cur.stacks = Math.min(def.maxStacks ?? 1, cur.stacks + stacks);
    cur.t = mode === 'extend' ? Math.min(def.duration * 2, cur.t + dur) : Math.max(cur.t, dur); cur.dur = Math.max(cur.dur, cur.t); cur.dps = Math.max(cur.dps, dps); cur.src = src.id;
    if (def.power) setPower(t, 'status:' + id, def.power, cur.stacks);
  } else {
    t.statuses.push({ def, stacks: Math.min(def.maxStacks ?? 1, stacks), t: dur, dur, src: src.id, dps, acc: 0, good: src.good }); if (def.power) setPower(t, 'status:' + id, def.power, Math.min(def.maxStacks ?? 1, stacks));
    sim.bus.emit('status:add', { target: t.id, status: id, duration: dur, x: t.x, z: t.z });
  }
  refreshCC(t); if (def.cc === 'stun' || def.cc === 'freeze' || def.cc === 'fear') sim.cancelAction(t, true);
  if (hostile) sim.innate.cursed(src, t, id);
  if (hostile) fire(sim, src, 'statusApply', { target: t, x: t.x, z: t.z, skill: id, depth: 1 });
}
/** 换人时把世界给的状态原样带过去：不重新触发，也不续时 */
export function carryStatus(t: Actor, s: StatusInst): void { t.statuses.push(s); if (s.def.power) setPower(t, 'status:' + s.def.id, s.def.power, s.stacks); refreshCC(t); }
export function removeStatus(sim: Sim, t: Actor, id: string): void {
  const i = t.statuses.findIndex((s) => s.def.id === id); if (i < 0) return; const s = t.statuses[i]!; t.statuses.splice(i, 1); if (s.def.power) removePower(t, 'status:' + id); t.stats.remove('buff:' + id); if (t.form && id === 'form_' + t.form) t.form = '';
  refreshCC(t); sim.bus.emit('status:remove', { target: t.id, status: id });
  if (s.def.onEnd) { const src = sim.byId.get(s.src) ?? t; runEffects(sim, s.def.onEnd, { src, skill: id, tags: [], x: t.x, z: t.z, dir: t.facing, aimX: t.x, aimZ: t.z, target: t, mult: 1, size: 1, depth: 2, gain: 0, gained: { n: 0 }, force: true }); }
}
function refreshCC(t: Actor): void {
  t.stunned = t.rooted = t.silenced = t.feared = t.frozen = false; t.slow = 0; t.vulnerable = 0;
  for (const s of t.statuses) { const c = s.def.cc; if (c === 'stun') t.stunned = true; else if (c === 'freeze') t.stunned = t.frozen = true; else if (c === 'fear') t.feared = true; else if (c === 'root') t.rooted = true; else if (c === 'silence') t.silenced = true; if (s.def.slow) t.slow = Math.max(t.slow, Math.min(0.85, s.def.slow * s.stacks)); if (s.def.vulnerable) t.vulnerable += s.def.vulnerable * s.stacks; }
  if (t.elite) t.slow *= t.tier === 'boss' ? 0.5 : 0.6;
}
export function tickStatuses(sim: Sim, a: Actor, dt: number): void {
  for (let i = a.statuses.length - 1; i >= 0; i--) {
    const s = a.statuses[i]; if (!s) continue; s.t -= dt;
    if (s.def.dot) { s.acc += dt; if (s.acc >= s.def.dot.interval) { s.acc -= s.def.dot.interval; const src = sim.byId.get(s.src) ?? a; const d = mitigate(src, a, s.dps * s.stacks * s.def.dot.interval, s.def.dot.element, false); damage(sim, src, a, d, { skill: s.def.id, crit: false, element: s.def.dot.element, weight: 'light', dir: a.facing + Math.PI, x: a.x, z: a.z, dot: true, blocked: false, combo: 0, byPlayer: s.good, depth: 2 }, 0.3); if (a.dead) return; } }
    if (s.t <= 0) removeStatus(sim, a, s.def.id);
  }
}
