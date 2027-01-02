import type { Actor, Ctx } from './actor';
import type { Sim } from './sim';
import { runEffects } from './effects';
import { RIPOSTE } from './innate';
import { fire } from './powers';

/** 护体：挨实在的一下、又歇够了，自己触发，不占键。every 隔几秒一次；tiny 这一下不到气血几成就不理会。
 *  剑修化作残影，safe 秒内的后续都落空；符修震开一圈寒气，r 米内拖慢 time 秒；体修得 pct 气血的护盾 keep 秒。hold 战技出手后几秒内算顶住蓄势（符修） */
export const WARD = { every: 12, tiny: 0.04, sword: { safe: 0.8 }, talisman: { r: 4.5, time: 3, push: 1.2 }, monk: { pct: 0.15, keep: 4 }, hold: 1.2 };

/** 顶住了蓄势、收魂、纳火一类的重招：剑修刚刚识破，符修刚放过战技，体修正开着金身 */
export const guarded = (sim: Sim): boolean => sim.hero.cls === 'sword' ? sim.time - sim.innate.sawAt < RIPOSTE.held : sim.hero.cls === 'talisman' ? sim.time - sim.ward.coreAt < WARD.hold : !!sim.player.status('mo_iron');
/** 教人怎么顶住蓄势：按派别给一句，占位由界面换成键名 */
export const holdHint = (sim: Sim): string => ({ sword: '落下前一瞬用 {dodge} 闪开识破', talisman: '靠近按 {core} 冻断', monk: '按 {core} 开金身顶住' })[sim.hero.cls];
/** 封住气脉：蓄势没打散、也没顶住，就有一阵子什么都回不了血，药也喝不了。各家首领同一条规矩 */
export function sealLife(sim: Sim, time: number, tip: string): void {
  const p = sim.player; sim.addStatus(p, p, 'life_seal', time); /* 记在自己名下：重击后的一瞬无敌会挡掉敌方加的状态 */ sim.hero.potionCd = Math.max(sim.hero.potionCd, time); sim.bus.emit('notice', { text: `气脉封住，${time} 秒回不了血——${tip.replace('{hold}', holdHint(sim))}`, tone: 'bad' });
}
export class Ward {
  /** 还要歇几秒 */ cd = 0; /** 上次放战技的时刻 */ coreAt = -9; /** 上次触发的时刻，给界面闪一下 */ at = -9;
  reset(): void { this.cd = 0; this.coreAt = this.at = -9; }
  /** 歇好了几成 0–1 */
  get ready(): number { return Math.max(0, Math.min(1, 1 - this.cd / WARD.every)); }
  tick(dt: number): void { if (this.cd > 0) this.cd -= dt; }
  /** 主角刚挨了敌人一下；这一下照常受伤，护的是后面的 */
  hurt(sim: Sim, dmg: number, ctx: Ctx): void {
    const p: Actor = sim.player; if (this.cd > 0 || p.dead || ctx.zone || dmg < p.maxLife * WARD.tiny) return; this.cd = WARD.every; this.at = sim.time; sim.count('ward'); fire(sim, p, 'ward', { x: p.x, z: p.z });
    const c: Ctx = { src: p, skill: 'ward', tags: [], x: p.x, z: p.z, dir: p.facing, aimX: p.x, aimZ: p.z, mult: 1, size: 1, depth: 1, gain: 0, gained: { n: 0 } };
    if (sim.hero.cls === 'sword') { p.invuln = Math.max(p.invuln, WARD.sword.safe); runEffects(sim, [{ kind: 'fx', id: 'ward_shade', anchor: 'self', attach: true }], c); }
    else if (sim.hero.cls === 'talisman') { const { r, time, push } = WARD.talisman; runEffects(sim, [{ kind: 'fx', id: 'ward_frost', anchor: 'self', scale: r }, { kind: 'status', to: 'enemies', id: 'chill', radius: r, duration: time }, { kind: 'knock', shape: { kind: 'circle', r }, dist: push, dir: 'away' }], c); }
    else runEffects(sim, [{ kind: 'fx', id: 'ward_gold', anchor: 'self', attach: true }, { kind: 'shield', pct: WARD.monk.pct, duration: WARD.monk.keep }], c);
  }
}
