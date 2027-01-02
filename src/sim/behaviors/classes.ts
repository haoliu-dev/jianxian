import { hyp } from '../../core/math';
import { runEffects } from '../effects';
import type { Behavior } from './index';

/** 三派技能/被动用到、DSL 拼不出来的小机关。 */
export const behaviors: Record<string, Behavior> = {
  /** 风遁留下的符：有人踩上来，连旁边的一起定住，符随即烧掉 */
  ta_snare(sim, c, a) {
    const p = c.src, z = sim.zones.find((q) => q.def.tag === 'ta_snare' && q.ctx.src === p && q.life > 0 && hyp(q.x - c.x, q.z - c.z) < 0.01); if (!z || !sim.enemiesIn(p, c.x, c.z, Number(a.r)).length) return; z.life = 0;
    runEffects(sim, [{ kind: 'fx', id: 'ta_burst_v', anchor: 'origin', scale: Number(a.wide) }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: Number(a.wide) }, damage: { coef: Number(a.coef), element: 'physical', weight: 'medium', knock: 0, statuses: [{ id: 'ta_bind', duration: Number(a.dur) }] } }], { src: p, skill: c.skill, tags: c.tags, x: c.x, z: c.z, dir: c.dir, aimX: c.x, aimZ: c.z, mult: 1, size: 1, depth: 1, gain: 0, gained: { n: 0 } });
    for (const t of sim.enemiesIn(p, c.x, c.z, Number(a.wide))) if (!t.status('ta_bind')) sim.addStatus(p, t, 'ta_snag', 3); // 定不住的也沾上符：趁这几秒用火打，照样碎符
  },
  /** 化境：玄冰之后万雷齐落，控着的一起碎开 */
  ta_thunder(sim, _c, a) { sim.innate.thunder(Number(a.r), Number(a.coef)); },
  /** 金身未到时再按一次：当场把挨的还出去（状态一结束就会走 mo_release） */
  mo_recall(sim, c) { sim.removeStatus(c.src, 'mo_iron'); },
  /** k 没挨打也算挨了几条命，wide 多震几米（化境用） */
  mo_release(sim, _c, a) { sim.innate.release(Number(a.k ?? 0), Number(a.wide ?? 0)); },
};
