import type { Effect } from '../data/types';
import { DB, need } from '../data/registry';
import { dirOf, dx, dz, hyp } from '../core/math';
import type { Actor, Ctx } from './actor';
import type { Sim } from './sim';
import type { Intent } from './player';
import { makeCtx } from './actions';
import { runEffects } from './effects';
import { cdOf, cooldownOf, setGuardAuto, skillDef, SLOT } from './hero';
import { fire } from './powers';
import { RIPOSTE } from './innate';

/** 护身留在身上的状态。剑修没有：他的护身是闪开 */
const WARDS = ['ta_ward', 'ta_ward2', 'mo_iron', 'mo_roar'];
const up = (a: Actor): boolean => WARDS.some((g) => a.status(g));
/** 顶住了蓄势、收魂、纳火一类的重招。剑修：刚刚识破；别派：身上有护身，而且是自己按出来的（自动那一层挡刀照样有用，但顶不住） */
export const guarded = (sim: Sim): boolean => (sim.hero.cls === 'sword' ? sim.time - sim.innate.sawAt < RIPOSTE.held : !sim.ward.auto && up(sim.player));
/** 教人怎么顶住蓄势：按派别给一句，{guard} 等占位由界面换成键名 */
export const holdHint = (sim: Sim): string => (sim.hero.cls === 'sword' ? '落下前一瞬用 {dodge} 或 {guard} 闪开识破' : '按 {guard} 护身顶住');

/** 封住气脉：蓄势没打散、也没顶住，就有一阵子什么都回不了血，药也喝不了。各家首领同一条规矩 */
export function sealLife(sim: Sim, time: number, tip: string): void {
  const p = sim.player; sim.addStatus(p, p, 'life_seal', time); /* 记在自己名下：重击后的一瞬无敌会挡掉敌方加的状态 */ sim.hero.potionCd = Math.max(sim.hero.potionCd, time); sim.bus.emit('notice', { text: `气脉封住，${time} 秒回不了血——${tip.replace('{hold}', holdHint(sim))}`, tone: 'bad' });
}

/** 按住多久算切换 */
export const HOLD_GUARD = 0.45;
/** 这一下不到气血上限的几成，不值得动用护身 */
const TINY = 0.02;
/** 身不由己或正在冲刺时，替玩家记多久 */
const WAIT = 0.8;

/** 自动张开的护身有几成效力：护盾量与持续时间同打这个折，手动放是十成。说明文字也读它，保持整成 */
export const AUTO_POWER = 0.7;
/** 打折只看护盾、留在自己身上的状态、剑阵一类的场；伤害、震晕、纸人都不打折 */
export const weak = (e: Effect): Effect => {
  if (e.kind === 'shield') return { ...e, pct: e.pct * AUTO_POWER, duration: e.duration * AUTO_POWER };
  if (e.kind === 'zone') return { ...e, duration: e.duration * AUTO_POWER };
  if (e.kind === 'status' && e.to === 'self') return { ...e, duration: (e.duration ?? need(DB.statuses, e.id).duration) * AUTO_POWER };
  if (e.kind === 'call' && typeof e.args?.dur === 'number') return { ...e, args: { ...e.args, dur: e.args.dur * AUTO_POWER } }; // 炸罡等着护盾到时才炸
  return e;
};
/** 护身自动施放：挨了实在的一下，护身自己张开，不摆架势、不打断手上的招。按住护身键切换。 */
export class AutoGuard {
  /** 身上这层护身是自动放的 */
  auto = false;
  private wait = 0; private by = 0; private dir = 0; private far = 0; private held = -1; private spent = ''; private seen = 0;
  reset(): void { this.auto = false; this.wait = 0; this.held = -1; this.spent = ''; }

  /** 主角刚挨了敌人一下。护身下一刻才张开，这一下照常受伤。 */
  hurt(sim: Sim, src: Actor, dmg: number, ctx: Ctx): void {
    const p = sim.player; if (!sim.hero.guardAuto || p.dead || ctx.zone || dmg < p.maxLife * TINY || !sim.hero.slots[SLOT.guard]) return;
    const by = src.def?.ai.brain === 'inert' ? sim.byId.get(src.owner) : undefined; if (by && !by.dead) src = by; // 飞来的箭也算场上的东西：要找的是射箭的人
    this.wait = WAIT; this.by = src.id; this.far = hyp(src.x - p.x, src.z - p.z); this.dir = this.far > 0.15 ? dirOf(src.x - p.x, src.z - p.z) : p.facing;
  }
  /** 紧跟在玩家操作之后：短按已经由操作层当场放出，这里只看按了多久。 */
  tick(sim: Sim, p: Actor, it: Intent, dt: number): void {
    const l = sim.hero.slots[SLOT.guard], r = p.action; if (it.pressed[SLOT.guard]) { this.held = 0; this.spent = ''; }
    if (r && r.uid !== this.seen) { this.seen = r.uid; if (r.skill?.category === 'guard') { this.auto = false; this.wait = 0; sim.innate.pressed(); if (this.held >= 0 && r.def === r.skill.stages[r.stage]) this.spent = r.id; } }
    if (!l) { this.held = -1; return; }
    if (!it.held[SLOT.guard]) this.held = -1;
    else if (this.held >= 0 && (this.held += dt) >= HOLD_GUARD) {
      this.held = -1; const s = skillDef(sim, l.skill).stages[0]!;
      // 要按住才使得出的护身，按住就是在用它，不切换（右键点技能格仍可切换）
      if (!s.channel && !s.charge) { setGuardAuto(sim, !sim.hero.guardAuto); if (this.spent && sim.combatT <= 0) sim.reduceCooldown(this.spent, 0, 0, true); /* 四下无敌：这一放只是为了切换，冷却退回 */ }
    }
    if (this.wait > 0 && (this.wait -= dt) > 0) this.open(sim, p, l.skill);
  }
  private open(sim: Sim, p: Actor, id: string): void {
    const d = skillDef(sim, id), cd = cdOf(sim, id); if (!sim.hero.guardAuto || cd.charges <= 0 || up(p)) { this.wait = 0; return; }
    if (p.dash || p.silenced || !(p.canAct || d.unstoppable)) return;
    // 近旁有人蓄势：护身留给玩家自己按，自动的顶不住，放了反而误事
    if (sim.enemiesIn(p, p.x, p.z, 16).some((e) => e.flags.braced && e.action)) { this.wait = 0; return; }
    this.wait = 0; this.auto = true; cd.charges--; if (cd.t <= 0) cd.t = cooldownOf(sim, id); if (d.gainOnCast) sim.addResource(p, d.gainOnCast); if (d.recast) sim.control.recasts.set(id, { until: sim.time + d.recast.window, x: p.x, z: p.z });
    const slip = d.tags.includes('dash'), foe = slip ? sim.byId.get(this.by) : undefined; if (slip && !(foe && this.far < d.range)) this.dir += sim.rng.chance(0.5) ? 1.3 : -1.3; /* 打你的人够不着：往旁边闪，不迎着箭去 */
    const R = d.targeting === 'point' ? Math.min(d.range, this.far) /* 落在打你的那个头上 */ : Math.max(1, d.range), ax = p.x + dx(this.dir) * R, az = p.z + dz(this.dir) * R, c = makeCtx(p, id, d.tags, this.dir, ax, az, foe); c.gain = d.gain ?? 0;
    sim.bus.emit('skill:cast', { actor: p.id, kind: p.kind, actorDef: p.defId, skill: id, stage: 0, x: p.x, z: p.z, dir: this.dir, rate: 1, auto: true });
    d.stages[0]!.timeline.forEach((s, i) => sim.after(s.at, () => { if (p.dead || sim.player !== p) return; c.x = p.x; c.z = p.z; if (!i) sim.bus.emit('skill:release', { actor: p.id, kind: p.kind, actorDef: p.defId, skill: id, stage: 0, x: p.x, z: p.z, dir: c.dir }); runEffects(sim, s.do.map(weak), c); }));
    sim.count('cast:' + id); sim.count('autoguard'); fire(sim, p, 'cast', { skill: id, tags: d.tags, x: ax, z: az });
  }
}
