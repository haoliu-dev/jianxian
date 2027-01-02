import { hyp } from '../../core/math';
import type { Actor, Ctx } from '../actor';
import type { Sim } from '../sim';
import { runEffects } from '../effects';
import { skillDef } from '../hero';
import { yank } from '../impact';
import type { Behavior } from './index';

/** 三派技能/被动用到、DSL 拼不出来的小机关。 */
/** 风遁的团心往人这边收：离人 near 米，最多挪 max 米，免得一团怪落在画面外；中间有墙就少挪 */
const KNOT = { near: 4.5, max: 5 };
function closer(sim: Sim, p: Actor, x: number, z: number): { x: number; z: number } {
  const D = hyp(p.x - x, p.z - z); for (let m = Math.min(KNOT.max, D - KNOT.near); m > 0.4; m -= 0.5) { const q = { x: x + ((p.x - x) / D) * m, z: z + ((p.z - z) / D) * m }; if (sim.map.grid.clear(x, z, q.x, q.z, 0.5)) return q; } return { x, z };
}
export const behaviors: Record<string, Behavior> = {
  /** 风遁留下的符：有人踩上来，把近旁的小怪拽成一团定住，符随即烧掉 */
  ta_snare(sim, c, a) {
    const p = c.src, r = Number(a.r), pull = Number(a.pull), wide = Number(a.wide), z = sim.zones.find((q) => q.def.tag === 'ta_snare' && q.ctx.src === p && q.life > 0 && hyp(q.x - c.x, q.z - c.z) < 0.01);
    const small = pull ? sim.enemiesIn(p, c.x, c.z, pull).filter((t) => !t.elite && !t.hidden).length : 0; if (!z || !(sim.enemiesIn(p, c.x, c.z, r).length || z.t > 0.25 && small >= 3)) return;
    z.life = 0; c = { ...c, ...(small >= 3 ? closer(sim, p, c.x, c.z) : {}) }; if (pull) sim.innate.knot = { x: c.x, z: c.z, until: sim.time + 4 }; let i = 0; if (pull) for (const t of sim.enemiesIn(p, z.x, z.z, pull)) if (yank(sim, t, c.x, c.z, 0.5 + (i % 3) * 0.45)) i++;
    const cc: Ctx = { src: p, skill: c.skill, tags: c.tags, x: c.x, z: c.z, dir: c.dir, aimX: c.x, aimZ: c.z, mult: 1, size: 1, depth: 1, gain: 0, gained: { n: 0 } }; if (i) runEffects(sim, [{ kind: 'fx', id: 'ta_gather', anchor: 'origin', scale: pull }], cc);
    sim.after(i ? 0.22 : 0, () => { if (p.dead) return; runEffects(sim, [{ kind: 'fx', id: 'ta_burst_v', anchor: 'origin', scale: wide }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: wide }, damage: { coef: Number(a.coef), element: 'physical', weight: 'medium', knock: 0, statuses: [{ id: 'ta_bind', duration: Number(a.dur) }] } }], cc);
      for (const t of sim.enemiesIn(p, c.x, c.z, wide)) { sim.innate.tie(t); if (!t.status('ta_bind')) sim.addStatus(p, t, 'ta_snag', 3); } }); // 定不住的也沾上符：趁这几秒用火打，照样碎符
  },
  /** 玄冰在风遁的符那儿也炸一圈：两圈都罩着的只吃一次 */
  ta_echo(sim, c) {
    const p = c.src, s = sim.innate.rune(), e = s && skillDef(sim, 'ta_frost').stages[0]!.timeline.flatMap((k) => k.do).find((k) => k.kind === 'strike' && k.shape.kind === 'circle'); if (!s || !e || e.kind !== 'strike' || e.shape.kind !== 'circle') return; const r = e.shape.r * (1 + p.stats.get('areaSize')) * c.size;
    if (hyp(s.x - p.x, s.z - p.z) < 1.5) return; runEffects(sim, [{ kind: 'fx', id: 'frost_ring', anchor: 'origin', scale: r }, { ...e, anchor: 'origin' }], { ...c, x: s.x, z: s.z, hitset: new Set(sim.enemiesIn(p, p.x, p.z, r + 1.5).filter((t) => hyp(t.x - p.x, t.z - p.z) < r + t.radius).map((t) => t.id)) });
  },
  /** 化境：玄冰之后万雷齐落，控着的一起碎开 */
  ta_thunder(sim, _c, a) { sim.innate.thunder(Number(a.r), Number(a.coef)); },
  /** 金身未到时再按一次：当场把挨的还出去（状态一结束就会走 mo_release） */
  mo_recall(sim, c) { sim.removeStatus(c.src, 'mo_iron'); },
  /** k 没挨打也算挨了几条命，wide 多震几米（化境用） */
  mo_release(sim, _c, a) { sim.innate.release(Number(a.k ?? 0), Number(a.wide ?? 0)); },
};
