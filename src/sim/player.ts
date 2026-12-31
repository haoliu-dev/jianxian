import type { SkillDef } from '../data/types';
import { angDiff, dirOf, dx, dz, hyp } from '../core/math';
import type { ActionRun, Actor } from './actor';
import type { Sim } from './sim';
import { finish, startAction } from './actions';
import { cdOf, cooldownOf, costOf, skillDef, SLOT } from './hero';
import { MOMENTUM } from '../data/curves';
import { fire } from './powers';
import { canRush, dropRush, holdLunge, melee, pick, pickRiposte, reach, startRush, RUSH, type Want } from './aim';

/** 每 tick 的玩家意图。输入层只负责填它；测试脚本/回放也可直接构造。 */
export interface Intent {
  /** WASD/摇杆方向，长度 0..1 */
  moveX: number; moveZ: number;
  /** 鼠标左键「聪明点击」：点敌攻击、点地移动、按住持续 */
  smart: boolean; smartPressed: boolean;
  /** 瞄准点与悬停目标 */
  aimX: number; aimZ: number; hover: number;
  /** 普攻 / 范围 / 护身 / 绝技；身法(第 5 格)走 dodge */
  held: boolean[]; pressed: boolean[];
  dodge: boolean; potion: boolean; stand: boolean;
  /** 点击/按键交互的对象 */
  interact: { kind: 'object' | 'npc' | 'near'; id: number } | null;
  /** 切走窗口：手上的路全作废，原地站住。 */
  halt?: boolean;
  /** 手柄：自动锁定 */
  assist: boolean;
  /** 手柄：正用右摇杆指着方向 */
  aimed?: boolean;
}
export const emptyIntent = (): Intent => ({ moveX: 0, moveZ: 0, smart: false, smartPressed: false, aimX: 0, aimZ: 0, hover: 0, held: [false, false, false, false, false], pressed: [false, false, false, false, false], dodge: false, potion: false, stand: false, interact: null, assist: false });

/** 结尾那段夜路：慢慢走。 */
export const NIGHT_PACE = 0.5;
const BUFFER = 0.28;
/** 保命键（闪避、丹药）最多替玩家记这么久；技能在身不由己时也不超过它。 */
export const SAVE = 0.6;
/** 出伤后多久可以换别的招：留两三帧看清命中 */
export const SWAP = 0.04, SOON = 0.05;
/** 左键按过这么久就算「按住」，不算「单击」。 */
const HOLD = 0.2;
export class PlayerControl {
  private buf: { slot: number; t: number; age: number } | null = null; private dodgeBuf = 0; private potionBuf = 0; private drank = -9;
  /** 左键锁定目标 */
  lock = 0; private mode: 'none' | 'move' | 'attack' = 'none'; private lost = 0; private blocked = 0; private holdT = 0; private stuckT = 0; private lastX = 0; private lastZ = 0;
  path: { x: number; z: number }[] = []; private repath = 0; private goal: { x: number; z: number } | null = null;
  pending: Intent['interact'] = null;
  /** 可再次施放的技能：截止时间与初次施放处。UI 读它点亮图标。 */
  /** 刚把冲近拽停：这一小会儿按住不算出招，先让人走开 */ private yieldT = 0;
  /** 当前目标：正在打的，或手柄下一招会打的。UI 在它脚下画淡圈 */
  mark = 0; private last = 0; private lastT = -9; private markT = 0;
  recasts = new Map<string, { until: number; x: number; z: number }>();
  reset(): void { this.mark = this.last = 0; this.recasts.clear(); this.buf = null; this.dodgeBuf = this.potionBuf = 0; this.lock = 0; this.mode = 'none'; this.path = []; this.goal = null; this.pending = null; }

  private canDodge(sim: Sim, id: string): boolean { return cdOf(sim, id).charges > 0 || sim.time < (this.recasts.get(id)?.until ?? 0); }
  /** 收下这一 tick 的按键。闪避与丹药是保命键：此刻用不了就记着，到能用为止。 */
  private take(sim: Sim, a: Actor, it: Intent, dt: number): void {
    const h = sim.hero, held = a.hitstop > 0 || !!a.dash || !a.canAct;
    if (this.buf) { this.buf.age += dt; if (!held) this.buf.t -= dt; if (this.buf.t <= 0 || this.buf.age > SAVE) this.buf = null; } this.dodgeBuf -= dt; this.potionBuf -= dt;
    for (let i = 0; i < SLOT.mobility; i++) if (it.pressed[i] && h.slots[i]) this.buf = { slot: i, t: BUFFER, age: 0 };
    const mv = h.slots[SLOT.mobility]; if ((it.dodge || it.pressed[SLOT.mobility]) && mv) { this.dodgeBuf = SAVE; const why = !this.canDodge(sim, mv.skill) ? 'cooldown' : a.stunned || a.feared || a.rooted ? 'cc' : null; if (why) sim.bus.emit('skill:denied', { skill: mv.skill, reason: why }); }
    // 刚喝下的一瞬连按算同一口，免得手抖喝掉两瓶
    if (it.potion && sim.time - this.drank > 0.2) { const why = h.potions <= 0 ? 'empty' : a.life >= a.maxLife ? 'full' : h.potionCd > 0 ? 'cooldown' : null; if (why) sim.bus.emit('skill:denied', { skill: 'potion', reason: why }); if (!why || why === 'cooldown') this.potionBuf = SAVE + dt; }
    if (this.potionBuf > 0 && sim.usePotion()) { this.potionBuf = 0; this.drank = sim.time; }
    if (it.interact?.kind === 'near') { const o = sim.atHand(); if (o) this.pending = { kind: 'near', id: o.id }; /* 按下那一刻提示写着谁就是谁；收招途中旁边换了人也不改 */ } else if (it.interact) this.pending = it.interact;
  }
  /** 过场中人不能动，但按键照记，丹药照喝。 */
  watch(sim: Sim, a: Actor, it: Intent, dt: number): void { a.wantX = a.wantZ = 0; this.path = []; this.goal = null; this.mode = 'none'; this.lock = 0; this.take(sim, a, it, dt); this.pending = null; }
  tick(sim: Sim, a: Actor, it: Intent, dt: number): void {
    a.wantX = a.wantZ = 0; if (a.dead) return; const h = sim.hero;
    // 按住走路，松手即停；短促一点才走到点上
    if (it.smartPressed) this.holdT = 0; if (it.smart) this.holdT += dt; else { if (this.holdT > HOLD && !this.pending || it.halt) { this.path = []; this.goal = null; this.mode = 'none'; this.lock = 0; if (it.halt) this.pending = null; } this.holdT = 0; }
    this.take(sim, a, it, dt);
    const moving = hyp(it.moveX, it.moveZ) > 0.15; if (moving) { this.path = []; this.goal = null; this.mode = 'none'; if (this.pending?.kind !== 'near') this.pending = null; }
    // ── 身法：闪避、位移、伤害是同一下。可取消一切，包括顿帧与受击硬直；只有眩晕冰冻恐惧困得住 ──
    const mv = h.slots[SLOT.mobility];
    if (mv && this.dodgeBuf > 0 && this.canDodge(sim, mv.skill) && !a.dash && !a.rooted && !a.stunned && !a.feared) {
      this.dodgeBuf = 0; a.hitstop = 0; a.staggerT = 0; if (a.action) finish(sim, a, true);
      const dir = moving ? dirOf(it.moveX, it.moveZ) : hyp(it.aimX - a.x, it.aimZ - a.z) > 0.4 && !it.assist ? dirOf(it.aimX - a.x, it.aimZ - a.z) : a.facing;
      this.path = []; this.goal = null; const x = a.x, z = a.z, c = cdOf(sim, mv.skill), R = skillDef(sim, mv.skill).range; a.invuln = Math.max(a.invuln, 0.3); fire(sim, a, 'dodge', { x, z, dir });
      this.cast(sim, a, { ...it, hover: 0, assist: false, aimX: x + dx(dir) * R, aimZ: z + dz(dir) * R }, SLOT.mobility, true); sim.bus.emit('player:dodge', { x, z, dir, charges: c.charges }); return;
    }
    if (!a.canAct) { const s = this.buf && h.slots[this.buf.slot]; if (s && skillDef(sim, s.skill).unstoppable && !a.dash && this.cast(sim, a, it, this.buf!.slot, true)) this.buf = null; return; }
    this.smart(sim, a, it, dt); this.look(sim, a, it, dt); this.yieldT -= dt;
    // 冲近半路往回推（夹角过百度）：玩家不想去了，当场作罢
    if (a.action?.rush && !a.action.rush.sure && this.away(a, it, a.action.ctx.dir)) { dropRush(sim, a, a.action); this.yieldT = 0.2; }
    // ── 动作中：更新持续键/瞄准，判断取消窗口 ──
    const r = a.action;
    if (r) {
      const slot = h.slots.findIndex((s) => s?.skill === r.id); r.held = (slot >= 0 && !!it.held[slot]) || (slot === 0 && it.smart);
      if (!r.lockAim && (!r.released || r.def.channel)) { this.track(sim, a, it, r); this.clampAim(a, r); }
      const cancel = r.def.cancelAt ?? r.def.duration, mc = r.def.moveCancelAt ?? cancel;
      // 换招：按下别的技能时，这一招打完了就不必等收招；主攻刚起手也直接让位，眼看要打中才等它落下（同一招连发仍按收招节奏）
      const done = r.def.timeline[r.def.timeline.length - 1]?.at ?? 0, b = this.buf, early = !r.released && r.skill?.category === 'primary' && done - r.t > SOON;
      if (b && !r.def.channel && (early || r.idx >= r.def.timeline.length && r.t >= done + SWAP && r.t < cancel) && h.slots[b.slot]?.skill !== r.id && this.cast(sim, a, it, b.slot, true)) { this.buf = null; return; }
      if (r.released && r.t >= cancel && !(r.def.channel && r.held)) { if (this.next(sim, a, it)) return; if (r.t >= mc && (moving || (this.mode === 'move' && this.path.length))) finish(sim, a, false); }
      if (a.action && r.def.moveSpeed) this.walk(a, it, moving, r.def.moveSpeed, dt); else if (a.action) return;
    } else if (!(this.yieldT > 0 && !it.pressed.some(Boolean)) && this.next(sim, a, it)) return;
    if (a.action || a.dash) return;
    if (!a.rooted && !(it.stand && !moving)) this.walk(a, it, moving, sim.world.quiet ? NIGHT_PACE : 1, dt);
    this.tryInteract(sim, a, it);
  }
  private clampAim(a: Actor, r: { aimX: number; aimZ: number; skill: SkillDef | null }): void { const R = r.skill?.range ?? 0; if (r.skill?.targeting !== 'point') return; const d = hyp(r.aimX - a.x, r.aimZ - a.z); if (d > R) { r.aimX = a.x + ((r.aimX - a.x) / d) * R; r.aimZ = a.z + ((r.aimZ - a.z) / d) * R; } }

  /** 左键：悬停敌人=追击并攻击；地面=移动。 */
  private smart(sim: Sim, a: Actor, it: Intent, dt: number): void {
    if (it.smartPressed) { if (it.interact?.kind !== 'near') this.pending = it.interact; const s0 = sim.hero.slots[0], hit = !it.hover && s0 && a.status('sw_riposte') ? pickRiposte(sim, a, skillDef(sim, s0.skill), this.last, sim.innate.foe) : undefined; if (it.hover) { this.mode = 'attack'; this.lock = it.hover; } else if (hit && (hyp(it.aimX - a.x, it.aimZ - a.z) < 0.6 || Math.abs(angDiff(dirOf(it.aimX - a.x, it.aimZ - a.z), dirOf(hit.x - a.x, hit.z - a.z))) < 1.75)) { this.mode = 'attack'; this.lock = hit.id; /* 回锋亮着，点偏了也算出剑；点在背后才是走 */ } else if (it.stand) { this.mode = 'none'; } else { this.mode = 'move'; this.lock = 0; } this.repath = 0; }
    if (it.smart && !it.stand && !this.pending) {
      if (this.mode === 'none' && hyp(it.moveX, it.moveZ) <= 0.15) { const id = this.alive(sim, it.hover) ? it.hover : this.lock; this.mode = this.alive(sim, id) ? 'attack' : 'move'; this.lock = this.mode === 'attack' ? id : 0; } // 被闪避/位移/技能打断后，按住即恢复
      if (it.hover && it.hover !== this.lock && (this.mode === 'move' || !this.alive(sim, this.lock))) { this.lock = it.hover; this.mode = 'attack'; }
      if (this.mode === 'attack' && !this.alive(sim, this.lock)) {                 // 目标死了：续上光标附近的，否则过一瞬改为移动
        const n = sim.nearestEnemy(a, it.aimX, it.aimZ, 3.2) ?? sim.nearestEnemy(a, a.x + dx(a.facing) * 1.5, a.z + dz(a.facing) * 1.5, 2.2);
        if (n) { this.lock = n.id; this.lost = 0; } else if ((this.lost += dt) > 0.12) { this.mode = 'move'; this.lock = 0; this.lost = 0; }
      }
      if (this.mode === 'move' && (this.repath -= dt) <= 0) { this.repath = 0.1; this.goTo(sim, a, it.aimX, it.aimZ); }
    } else if (!it.smart && this.mode === 'attack' && !this.alive(sim, this.lock)) this.mode = 'none';
    if (this.mode === 'attack' && !it.smart && a.action) this.mode = 'none';        // 单击只打一下
    if (this.mode === 'attack') { const t = sim.byId.get(this.lock); if (t && !this.inReach(sim, a, t, 0) && (this.repath -= dt) <= 0) { this.repath = 0.12; this.goTo(sim, a, t.x, t.z); } else if (t && this.inReach(sim, a, t, 0)) this.path = []; }
  }
  goTo(sim: Sim, a: Actor, x: number, z: number): void { if (hyp(x - a.x, z - a.z) < 0.35) { this.path = []; return; } sim.refreshSolids(); const g = sim.map.grid; if (g.clear(a.x, a.z, x, z, a.radius) && g.open(a.x, a.z, x, z)) this.path = [{ x, z }]; else this.path = g.findPath(a.x, a.z, x, z, a.radius) ?? []; }
  private alive(sim: Sim, id: number): boolean { const t = sim.byId.get(id); return !!t && !t.dead && !t.hidden; }
  private inReach(sim: Sim, a: Actor, t: Actor, slot: number): boolean { const s = sim.hero.slots[slot]; if (!s) return true; const d = skillDef(sim, s.skill); return hyp(t.x - a.x, t.z - a.z) - t.radius < d.range * 0.92 && (d.range < 4 || sim.map.grid.clear(a.x, a.z, t.x, t.z, 0.1)); }

  /** 尝试放下一个技能：缓冲优先，其次按住。 */
  private next(sim: Sim, a: Actor, it: Intent): boolean {
    if (a.dash || a.silenced) return false;
    if (this.buf) { const s = this.buf.slot; if (this.cast(sim, a, it, s, true)) { this.buf = null; return true; } if (!a.action) { const l = sim.hero.slots[s], c = l && cdOf(sim, l.skill); if (!c || c.charges > 0 || c.t > this.buf.t) this.buf = null; } }
    for (let i = SLOT.ultimate; i >= 1; i--) if (it.held[i]) { const l = sim.hero.slots[i]; if (l && skillDef(sim, l.skill).repeat !== false && this.cast(sim, a, it, i, false)) return true; }
    if (it.held[0] || (it.smart && it.stand && !this.pending)) return this.cast(sim, a, it, 0, false);
    if (this.mode === 'attack') { const t = sim.byId.get(this.lock); if (t && !t.dead && this.inReach(sim, a, t, 0)) { this.blocked = 0; return this.cast(sim, a, it, 0, false, t); }
      { const d = t && !t.dead && sim.hero.slots[0] && skillDef(sim, sim.hero.slots[0].skill); if (t && d && melee(d) && canRush(sim, a, t, a.status('sw_riposte') ? RUSH.sure : RUSH.range)) return this.cast(sim, a, it, 0, false, t); }
      // 被怪群堵住够不着目标：先砍身前的，杀出一条路
      if (t && !t.dead) { this.blocked = hyp(a.x - a.px, a.z - a.pz) < 0.025 ? this.blocked + 1 : 0; if (this.blocked > 10) { const n = sim.nearestEnemy(a, a.x + dx(dirOf(t.x - a.x, t.z - a.z)), a.z + dz(dirOf(t.x - a.x, t.z - a.z)), 2.6); if (n && this.inReach(sim, a, n, 0)) return this.cast(sim, a, it, 0, false, n); } } }
    return false;
  }
  private cast(sim: Sim, a: Actor, it: Intent, slot: number, explicit: boolean, forced?: Actor): boolean {
    const l = sim.hero.slots[slot]; if (!l) return false; const id = l.skill, d = skillDef(sim, id); const cd = cdOf(sim, id), cost = costOf(sim, id);
    const rc = this.recasts.get(id); if (rc && d.recast && sim.time < rc.until && (explicit || cd.charges <= 0)) { this.recasts.delete(id); if (a.action) finish(sim, a, false); const h = d.recast.home ?? false; startAction(sim, a, d.recast.action, { id, stage: 9, skill: d, aimX: h ? rc.x : it.aimX, aimZ: h ? rc.z : it.aimZ }).lockAim = h; sim.count('recast:' + id); return true; }
    if (cd.charges <= 0) { if (explicit && it.pressed[slot]) sim.bus.emit('skill:denied', { skill: id, reason: 'cooldown' }); return false; }
    if (d.category === 'ultimate' && sim.hero.momentum < MOMENTUM.max) { if (explicit && it.pressed[slot]) sim.bus.emit('skill:denied', { skill: id, reason: 'momentum' }); return false; }
    if (a.resource < cost) { if (explicit && it.pressed[slot]) sim.bus.emit('skill:denied', { skill: id, reason: 'resource' }); return false; }
    // ── 目标选择：显式悬停 > 软锁定 ──
    let ax = it.aimX, az = it.aimZ; let t = forced ?? (it.hover ? sim.byId.get(it.hover) : undefined); if (t?.dead) t = undefined;
    const lit = slot <= SLOT.core && !!a.status('sw_riposte'), back = lit ? pickRiposte(sim, a, d, t?.id ?? this.want(sim, a, it).last, sim.innate.foe) : undefined; if (back) t = back;
    if (!t && d.category !== 'mobility') t = pick(sim, a, d, this.want(sim, a, it)); if (t && (it.assist || d.targeting !== 'point')) { ax = t.x; az = t.z; }
    if (t && !back && melee(d) && hyp(t.x - a.x, t.z - a.z) - t.radius > d.range + 3 && !canRush(sim, a, t)) t = undefined; if (t && d.category !== 'guard' && d.category !== 'mobility') { this.mark = this.last = t.id; this.lastT = sim.time; }
    if (d.targeting === 'point') { const L = hyp(ax - a.x, az - a.z); if (L > d.range) { ax = a.x + ((ax - a.x) / L) * d.range; az = a.z + ((az - a.z) / L) * d.range; } }
    if (d.unstoppable && !a.canAct) { for (const st of [...a.statuses]) if (st.def.cc) sim.removeStatus(a, st.def.id); a.staggerT = 0; }
    if (a.action) finish(sim, a, false);
    const stage = a.comboSkill === id && a.comboT > 0 ? a.comboStage % d.stages.length : 0; if (cost > 0) sim.addResource(a, -cost); if (d.gainOnCast) sim.addResource(a, d.gainOnCast);
    if (d.recast) this.recasts.set(id, { until: sim.time + d.recast.window, x: a.x, z: a.z });
    if (d.category === 'ultimate') sim.spendMomentum(); else if (d.cooldown || d.category === 'mobility') { cd.charges--; if (cd.t <= 0) cd.t = cooldownOf(sim, id); }
    const run = startAction(sim, a, d.stages[stage]!, { id, stage, skill: d, aimX: ax, aimZ: az, target: t }); if (slot === SLOT.mobility) run.lockAim = true; else if (melee(d)) { if (t && !back && this.away(a, it, run.ctx.dir)) { if (hyp(t.x - a.x, t.z - a.z) - t.radius > reach(d)) run.stopped = true; /* 正往回走，这一刀不带着人往前迈 */ } else if (t) startRush(sim, a, run, t, !!back); if (run.rush) { run.rush.cost = cost - (d.gainOnCast ?? 0); run.rush.cd = !!d.cooldown; } if (!run.rush) holdLunge(sim, a, run, hyp(it.moveX, it.moveZ) > 0.35 && Math.abs(angDiff(run.ctx.dir, dirOf(it.moveX, it.moveZ))) < 1); } this.path = []; if (this.mode === 'move') this.mode = 'none'; sim.count('cast:' + id);
    fire(sim, a, 'cast', { skill: id, tags: d.tags, x: ax, z: az, target: t }); return true;
  }
  /** 正往 dir 的反方向走：推杆/按键推实了，或按住鼠标点着身后的地面。轻微抖动不算 */
  private away(a: Actor, it: Intent, dir: number): boolean {
    const u = hyp(it.moveX, it.moveZ) > 0.35 ? dirOf(it.moveX, it.moveZ) : this.mode === 'move' && it.smart && hyp(it.aimX - a.x, it.aimZ - a.z) > 0.6 ? dirOf(it.aimX - a.x, it.aimZ - a.z) : null; return u !== null && Math.abs(angDiff(dir, u)) > 1.75;
  }
  /** 玩家此刻的意思：光标、右摇杆、左摇杆、朝向，依次为准 */
  private want(sim: Sim, a: Actor, it: Intent): Want { const far = hyp(it.aimX - a.x, it.aimZ - a.z) > 0.3; return { dir: far ? dirOf(it.aimX - a.x, it.aimZ - a.z) : a.facing, x: it.aimX, z: it.aimZ, assist: it.assist, aimed: !!it.aimed, moving: hyp(it.moveX, it.moveZ) > 0.35, hover: it.hover, last: sim.time - this.lastT < 3 ? this.last : 0 }; }
  /** 出手前目标挪了步就跟着转；它先倒下了，当场换一个够得着的，不空挥。引导招听玩家的。 */
  private track(sim: Sim, a: Actor, it: Intent, r: ActionRun): void {
    if (!r.target) { r.aimX = it.aimX; r.aimZ = it.aimZ; return; } const free = r.def.channel && r.released; if (free && (!it.assist || it.aimed || hyp(it.moveX, it.moveZ) > 0.35)) { r.aimX = it.aimX; r.aimZ = it.aimZ; return; } const pt = r.skill?.targeting === 'point' && !it.assist; let t = sim.byId.get(r.target);
    if ((!t || t.dead || t.hidden) && r.skill) { const n = pick(sim, a, r.skill, this.want(sim, a, it)); if (!n) { if (free) { r.aimX = it.aimX; r.aimZ = it.aimZ; } return; } t = n; r.target = n.id; r.ctx.target = n; this.mark = this.last = n.id; this.lastT = sim.time; if (melee(r.skill) && !free && r.t < 0.04 && !r.rush) startRush(sim, a, r, n); } if (t && !pt) { r.aimX = t.x; r.aimZ = t.z; }
  }
  /** 脚下淡圈：战斗中手柄预告下一招打谁；键鼠跟着光标，其余时候留在刚打过的那个身上。 */
  private look(sim: Sim, a: Actor, it: Intent, dt: number): void {
    if ((this.markT -= dt) > 0) return; this.markT = 0.1; const s = sim.hero.slots[0]; let t = it.hover ? sim.byId.get(it.hover) : undefined; if (!t && it.assist && sim.combatT > 0 && !a.action && s) t = pick(sim, a, skillDef(sim, s.skill), this.want(sim, a, it));
    if (t) { this.mark = t.id; return; } const m = sim.byId.get(this.mark); if (!m || m.dead || m.hidden || sim.time - this.lastT > 3 || hyp(m.x - a.x, m.z - a.z) > 15) this.mark = 0;
  }
  private walk(a: Actor, it: Intent, moving: boolean, k: number, _dt: number): void {
    const sp = a.stats.get('moveSpeed') * (1 - a.slow) * k; if (moving) { const L = Math.max(1, hyp(it.moveX, it.moveZ)); a.wantX = (it.moveX / L) * sp; a.wantZ = (it.moveZ / L) * sp; return; }
    while (this.path.length) { const p = this.path[0]!; const L = hyp(p.x - a.x, p.z - a.z); if (L < 0.18 + sp / 60) { this.path.shift(); continue; } a.wantX = ((p.x - a.x) / L) * sp; a.wantZ = ((p.z - a.z) / L) * sp; return; }
  }
  private tryInteract(sim: Sim, a: Actor, _it: Intent): void {
    const p = this.pending; if (!p) return; if (p.kind === 'near') { this.pending = null; const o = sim.interactPos(p.id); if (o && hyp(o.x - a.x, o.z - a.z) - o.r < 3) sim.interact(p.id); return; }
    // 被别的东西挡住、寸步难行时，够得着就算到了
    this.stuckT = hyp(a.x - this.lastX, a.z - this.lastZ) < 0.01 ? this.stuckT + 1 : 0; this.lastX = a.x; this.lastZ = a.z;
    const o = sim.interactPos(p.id); if (!o) { this.pending = null; return; } if (hyp(o.x - a.x, o.z - a.z) < o.r + (this.stuckT > 12 ? 2.6 : 1.1)) { this.pending = null; this.path = []; this.mode = 'none'; a.facing = dirOf(o.x - a.x, o.z - a.z); sim.interact(p.id); } else if (!this.path.length) { /* 门、箱子嵌在墙里：走到它跟前站得住的那一点 */ const f = sim.world.foothold(o.x, o.z, 4) ?? o; this.goTo(sim, a, f.x, f.z); const e = this.path.at(-1); if (!e || hyp(e.x - a.x, e.z - a.z) < 0.4) { this.pending = null; this.path = []; if (hyp(o.x - a.x, o.z - a.z) < o.r + 2.6) sim.interact(p.id); } }
  }
}
