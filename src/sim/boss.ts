import type { Actor, Ctx } from './actor';
import type { Sim } from './sim';
import type { VoiceDef } from '../data/types';
import { DB } from '../data/registry';
import { hyp } from '../core/math';
import { runEffects } from './effects';
import { behavior } from './behaviors';
import { makeCtx } from './actions';
import { removePowers, setPower } from './powers';
import { dropFor } from './loot';
import { damage, floorOf, signOf } from './combat';
import { castSign } from './ai/boss_choose';
import { fresh, hush, renew } from './chatter';

const quiet = (a: Actor): boolean => !!a.boss?.def.quiet;
const voiceOf = (a: Actor): VoiceDef | undefined => quiet(a) ? undefined : DB.voices.get(a.def!.id) ?? DB.voices.get(a.defId);
/** 逐句说台词，按字数排队。 */
export function say(sim: Sim, a: Actor, lines: readonly string[] | undefined, delay = 0): number { const v = voiceOf(a); let t = delay; for (const text of lines ?? []) { const T = 1.1 + text.length * 0.13; sim.after(t, () => sim.bus.emit('voice', { id: v?.id ?? a.defId, name: v?.name ?? a.name, text, time: T })); t += T + 0.15; } if (t > delay) hush(sim, sim.time + t); return t; }
/** 小头目：有台词、有节奏，无封场。首次被惊动时报名号。 */
export function tickMiniboss(sim: Sim, a: Actor): void {
  const m = a.ai!.mem, g = a.mini; if (a.dead) return; if (a.ai!.mode === 'idle' || a.ai!.mode === 'ambush') { if (g && a.life >= a.maxLife && (g.phase || g.signAt || g.signed)) { g.phase = g.signAt = g.bank = 0; g.signed = false; m.phase = 0; delete m.pressed; sim.removeStatus(a, 'mb_fury'); } return; } const v = voiceOf(a);
  if (!m.met) { m.met = 1; if (v?.pause) { a.spawnT = a.invuln = v.pause; a.facing = Math.atan2(sim.player.x - a.x, sim.player.z - a.z); sim.cine = { x: a.x, z: a.z, until: sim.time + v.pause, dist: 9 }; } const l = v?.introByClass?.[sim.hero.cls]; m.taunt = sim.time + say(sim, a, Object.entries(v?.introByFlag ?? {}).find(([k]) => sim.hero.seen['flag:' + k])?.[1] ?? l ?? v?.intro, 0.2) + 10; sim.addStatus(a, a, 'mb_presence'); return; }
  if (v?.taunts && sim.time > (m.taunt ?? 0)) { m.taunt = sim.time + sim.rng.range(14, 22); say(sim, a, fresh(sim, a, v.taunts)); }
  const pend = !!g && !g.signed; if (g) press(sim, a, g, a.def!.glow ?? 0xff6a30, g.phase === 1);
  if (!m.phase && a.life <= a.maxLife * 0.5 + 1 && !(g && (pend || !g.signed))) { m.phase = 1; m.heat = 0; if (g) { g.phase = 1; g.signAt = 0; g.signed = false; const i = a.def!.skills.findIndex((s) => s.id === signOf(g)?.id); if (i >= 0) a.ai!.cds[i] = Math.min(a.ai!.cds[i]!, 3); } sim.addStatus(a, a, 'mb_fury'); sim.bus.emit('fx', { id: 'shout', x: a.x, z: a.z, y: 0, dir: 0, scale: 5, actor: a.id, params: { color: 0xff6a30 } }); }
}
/** Boss：入场、封场、阶段、狂暴、台词、竞技场机制。招式走 MonsterSkillDef（phases 限定），节奏在 ai/boss_choose。 */
export function tickBoss(sim: Sim, a: Actor, dt: number): void {
  const b = a.boss!, m = a.ai!.mem, D = b.def, P = sim.player; if (a.dead) return; const ctx = (): Ctx => makeCtx(a, a.defId, [], a.facing, P.x, P.z, P); const v = voiceOf(a);
  if (!b.started) {
    if (a.ai!.mode === 'idle' || a.ai!.mode === 'ambush') return; b.started = true; const again = !!m.tries; renew(a); m.tries = (m.tries ?? 0) + 1; m.t0 = sim.time; m.rage = 0; m.heat = 0; m.homeX = a.ai!.homeX; m.homeZ = a.ai!.homeZ;
    const T = again ? 1 : D.intro.time; a.spawnT = T; a.invuln = T; a.facing = Math.atan2(P.x - a.x, P.z - a.z); sim.bus.emit('boss:start', { actor: a.id, def: a.defId, name: D.name, title: D.title });
    if (!again) { if (!D.quiet) sim.cine = { x: a.x, z: a.z, until: sim.time + T, dist: 11.5 }; sim.bus.emit('fx', { id: 'boss_intro', x: a.x, z: a.z, y: 0, dir: a.facing, scale: a.scale, actor: a.id, params: { color: D.glow ?? 0xff7a2a } }); m.taunt = sim.time + say(sim, a, v?.introByClass?.[sim.hero.cls] ?? v?.intro, 0.5) + 12; }
    const R = m.R ?? D.arenaR ?? 15; sim.spawnZone({ kind: 'zone', visual: 'arena_ring', shape: { kind: 'circle', r: R }, duration: 1e6, interval: 0, tag: 'arena' }, { ...ctx(), x: m.homeX, z: m.homeZ });
    return;
  }
  // 主角还魂：重置
  if (a.ai!.mode === 'idle') { reset(sim, a); say(sim, a, v?.win ? [sim.rng.pick(v.win)] : undefined); sim.bus.emit('boss:end', { def: a.defId, victory: false }); return; }
  const R = m.R ?? D.arenaR ?? 15; for (const o of [P, a]) { const x = o.x - m.homeX!, z = o.z - m.homeZ!, L = hyp(x, z), lim = R - o.radius; if (L > lim) { if (L > R + 12 && o === P) continue; o.x = m.homeX! + (x / L) * lim; o.z = m.homeZ! + (z / L) * lim; o.kx = o.kz = 0; } }
  if (b.pin) { a.vx = a.vz = 0; if ((b.pin -= dt) > 0) return; b.pin = 0; sim.removeStatus(a, D.phases[b.phase]!.pin!.status); morph(sim, a, b, ctx()); return; }
  if (b.trans > 0) { b.trans -= dt; a.invuln = Math.max(a.invuln, 0.05); return; }
  if (a.spawnT > 0) return; if (D.arena && !P.dead) behavior(D.arena)(sim, ctx(), { dt, phase: b.phase });
  const next = D.phases[b.phase + 1], sign = signOf(b);
  press(sim, a, b, D.glow ?? 0xff7a2a, !next);
  if (next && a.life <= next.at * a.maxLife + 1 && (!sign || b.signed)) {
    b.signed = false; b.signAt = 0; b.phase++; const si = a.def!.skills.findIndex((s) => s.id === next.sign?.id); if (si >= 0) a.ai!.cds[si] = Math.min(a.ai!.cds[si]!, (next.transition?.time ?? 0) + 4);
    m.heat = 0; m.last = -1; m.chain = 0; sim.cancelAction(a, true); sim.removeStatus(a, 'winded'); for (const g of sim.telegraphs) if (g.src === a) g.dead = true;
    if (next.pin) { m.gap = sim.time + next.pin.time + 1; pinDown(sim, a, b, next.pin); } sim.bus.emit('boss:phase', { actor: a.id, def: a.defId, phase: b.phase }); sim.slowmo(0.3, 0.5); pay(sim, a, b, D.glow ?? 0xff7a2a); if (!next.pin) morph(sim, a, b, ctx());
    m.taunt = sim.time + say(sim, a, v?.phases?.[b.phase], 0.3) + 14; return;
  }
  if (v?.taunts && sim.time > (m.taunt ?? 0) && !P.dead) { m.taunt = sim.time + sim.rng.range(15, 24); say(sim, a, fresh(sim, a, v.taunts)); }
  const over = sim.time - m.t0! - (D.enrage ?? 240); if (over > (m.rage ?? 0) * 10) { m.rage = (m.rage ?? 0) + 1; sim.addStatus(a, a, 'boss_enrage'); if (m.rage === 1) sim.bus.emit('notice', { text: `${D.name} 狂暴了`, tone: 'bad' }); }
}
type BossState = NonNullable<Actor['boss']>;
/** 换形：无敌几秒、震开身边人、上新一形的本事 */
function morph(sim: Sim, a: Actor, b: BossState, c: Ctx): void {
  const m = a.ai!.mem, now = b.def.phases[b.phase]!, T = now.transition; b.trans = T?.time ?? 0; if (T) { a.spawnT = T.time; m.transAnim = 1; } m.gap = sim.time + (T?.time ?? 0) + 0.6; if (now.power) setPower(a, 'phase:' + b.phase, now.power);
  sim.bus.emit('fx', { id: 'boss_phase', x: a.x, z: a.z, y: 0, dir: a.facing, scale: a.scale, actor: a.id, params: { color: b.def.glow ?? 0xff7a2a, time: T?.time ?? 1 } }); runEffects(sim, [{ kind: 'shake', strength: 0.8, duration: 0.8 }, { kind: 'knock', shape: { kind: 'circle', r: 5 }, dist: 4, dir: 'away' }], c);
  if (now.onEnter) runEffects(sim, now.onEnter, c);
}
/** 钉住：清场、定身、可以打，掉血封顶 */
function pinDown(sim: Sim, a: Actor, b: BossState, p: NonNullable<BossState['def']['phases'][number]['pin']>): void {
  b.pin = p.time; b.pinFloor = Math.max(0, a.life / a.maxLife - p.cap); a.dash = null; a.y = 0; a.invuln = 0; a.wantX = a.wantZ = 0; sim.addStatus(a, a, p.status, p.time + 0.5);
  for (const o of [...sim.actors]) if (o.owner === a.id && !o.dead) { sim.bus.emit('fx', { id: 'summon_end', x: o.x, z: o.z, y: 0, dir: 0, scale: 1, actor: o.id }); sim.despawn(o); } sim.removeStatus(a, 'husk_bond');
  for (const z of sim.zones) if (!z.ctx.src.good && z.def.tag !== 'arena') z.life = 0; sim.projectiles = sim.projectiles.filter((k) => k.ctx.src.good); for (const g of sim.telegraphs) if (!g.src.good) g.dead = true;
  sim.bus.emit('fx', { id: p.fx, x: a.x, z: a.z, y: 0, dir: a.facing, scale: a.scale, actor: a.id, params: { time: p.time } }); sim.after(0.3, () => sim.bus.emit('shake', { strength: 0.6, duration: 0.35, x: a.x, z: a.z })); sim.bus.emit('notice', { text: p.notice, tone: 'good' });
}
type Gate = NonNullable<Actor['mini']>;
/** 招牌招的账：没出过就打到血线，当场逼出来；出完了（或已转阶段）把记下的伤害发作 */
function press(sim: Sim, a: Actor, b: Gate, color: number, last: boolean): void {
  const m = a.ai!.mem, sign = signOf(b), low = a.life <= floorOf(b) * a.maxLife + 1;
  if (sign && !b.signed) {
    if (b.signAt && sim.time >= b.signAt) { b.signed = true; if (last) pay(sim, a, b, color); }
    else if (!b.signAt && low) { if (!m.pressed) { m.pressed = 1; sim.bus.emit('notice', { text: `${a.name.split('·').pop()}被逼急了：打出的伤害先记着，这招一过就发作`, tone: 'info' }); } sim.bus.emit('fx', { id: 'boss_cornered', x: a.x, z: a.z, y: 0, dir: a.facing, scale: a.scale, actor: a.id, params: { color } }); castSign(sim, a, sign.id); }
  }
  if (b.bank > 0 && !b.signed && !b.signAt && !low) pay(sim, a, b, color);
}
/** 破势：逼招时记下的伤害一并发作 */
function pay(sim: Sim, a: Actor, b: Gate, color: number): void { const n = b.bank; b.bank = 0; if (n <= 0) return; sim.count('owed'); sim.bus.emit('fx', { id: 'boss_payback', x: a.x, z: a.z, y: 0, dir: a.facing, scale: a.scale, actor: a.id, params: { color } }); sim.bus.emit('shake', { strength: 0.5, duration: 0.35, x: a.x, z: a.z }); damage(sim, sim.player, a, n, { skill: 'boss_payback', crit: true, element: 'physical', weight: 'massive', dir: a.facing, x: a.x, z: a.z, dot: false, blocked: false, combo: 0, byPlayer: true, depth: 9 }, 0); }
function reset(sim: Sim, a: Actor): void { const b = a.boss!; b.started = false; b.phase = 0; b.trans = b.pin = 0; b.signAt = b.bank = 0; b.signed = false; removePowers(a, 'phase:'); for (const s of [...a.statuses]) sim.removeStatus(a, s.def.id); if (!quiet(a)) a.life = a.maxLife; a.hidden = false; a.links = []; for (const o of sim.actors) if (o.owner === a.id && !o.dead) sim.despawn(o); for (const z of sim.zones) if (z.ctx.src === a) z.life = 0; sim.cancelAction(a, true); a.dash = null; a.y = 0; a.staggerAcc = a.staggerT = a.poiseT = 0; for (const k of ['last', 'chain', 'heat', 'gap', 'arena', 'step']) delete a.ai!.mem[k]; }
/** 死亡演出：慢放 → 数次崩裂 → 终爆 → 掉落喷涌。小怪同时瓦解。 */
export function bossDeath(sim: Sim, a: Actor): void {
  const v = voiceOf(a), color = a.def!.glow ?? 0xff7a2a, x = a.x, z = a.z; sim.slowmo(0.15, 1.2); say(sim, a, v?.end, 0.3); if (!quiet(a)) sim.bus.emit('boss:end', { def: a.defId, victory: true });
  for (const k of sim.zones) if (!k.ctx.src.good) k.life = 0; sim.projectiles = sim.projectiles.filter((p) => p.ctx.src.good); for (const g of sim.telegraphs) if (!g.src.good) g.dead = true; sim.player.invuln = Math.max(sim.player.invuln, 3);
  for (const o of sim.actors) if (!o.good && !o.dead && (o.owner === a.id || (a.pack && o.pack === a.pack))) { o.noLoot = true; sim.after(sim.rng.range(0.1, 0.9), () => { if (!o.dead) { sim.bus.emit('fx', { id: 'summon_end', x: o.x, z: o.z, y: 0, dir: 0, scale: 1, actor: o.id }); sim.despawn(o); } }); }
  for (let i = 0; i < 6; i++) sim.after(0.15 + i * 0.16, () => { sim.bus.emit('fx', { id: 'boss_crack', x: x + sim.rng.range(-0.8, 0.8), z: z + sim.rng.range(-0.8, 0.8), y: 0, dir: sim.rng.range(0, 6.28), scale: 1 + i * 0.2, actor: 0, params: { color } }); sim.bus.emit('shake', { strength: 0.25 + i * 0.08, duration: 0.2, x, z }); });
  sim.after(1.25, () => { sim.bus.emit('fx', { id: 'boss_death', x, z, y: 0, dir: 0, scale: 1, actor: 0, params: { color } }); sim.bus.emit('shake', { strength: 1, duration: 0.9, x, z }); }); sim.after(1.45, () => dropFor(sim, a));
}
