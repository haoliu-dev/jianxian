import { dirOf, dx, dz, hyp } from '../../core/math';
import { damage, push } from '../combat';
import { runEffects } from '../effects';
import type { Behavior } from './index';

/** 三派技能/被动用到、DSL 拼不出来的小机关。 */
export const behaviors: Record<string, Behavior> = {
  /** 雷胎：人在雷池内则推进其他技能冷却 */
  ta_stormborn(sim, c, a) { if (hyp(c.src.x - c.x, c.src.z - c.z) < Number(a.r) * (1 + c.src.stats.get('areaSize'))) for (const id of sim.hero.cds.keys()) if (id !== 'ta_storm') sim.reduceCooldown(id, Number(a.sec), 0, false); },
  /** 下一次施放增伤：由带此触发器的状态调用，乘到本次施放并移除状态 */
  empower_cast(sim, c, a) { const r = c.src.action; if (!r) return; r.ctx.mult *= 1 + Number(a.value) * (c.src.status(String(a.status))?.stacks ?? 1); sim.removeStatus(c.src, String(a.status)); sim.bus.emit('fx', { id: 'empower', x: c.src.x, z: c.src.z, y: 0, dir: c.dir, scale: 1, actor: c.src.id }); },
  /** 本次施放按已损失气血增伤 */
  mo_sacrifice(_sim, c, a) { c.mult *= 1 + (1 - c.src.life / c.src.maxLife) * Number(a.k); },
  /** 受击得血怒：按损失比例，另有保底 */
  mo_rage(sim, c, a) { sim.addResource(c.src, Math.min(Number(a.max ?? 25), Number(a.flat ?? 0) + (c.amount ?? 0) * 100 * Number(a.per)) * (1 + c.src.stats.get('resourceGain'))); },
  /** 有护盾时命中附加荆棘值伤害 */
  mo_borrow(sim, c, a) { const s = c.src, t = c.target; if (!t || t.dead || s.shield <= 0) return; const v = s.stats.get('thorns') * Number(a.k); if (v > 0) damage(sim, s, t, v, { skill: c.skill, crit: false, element: 'holy', weight: 'light', dir: c.dir, x: t.x, z: t.z, dot: false, blocked: false, combo: 3, byPlayer: true, depth: 2 }, 0); },
  /** 把直线内敌人收向中线 */
  mo_gather(sim, c, a) { const L = Number(a.len), W = Number(a.width); for (const t of sim.enemiesIn(c.src, c.src.x, c.src.z, L + 1)) { const ux = t.x - c.src.x, uz = t.z - c.src.z, f = ux * dx(c.dir) + uz * dz(c.dir), l = ux * dz(c.dir) - uz * dx(c.dir); if (f < 0 || f > L || Math.abs(l) > W || t.mass > 100) continue; push(t, -Math.sign(l) * dz(c.dir), Math.sign(l) * dx(c.dir), Math.abs(l) * (t.elite ? 0.5 : 1)); } },
  /** 把当前目标拉到身前 */
  mo_pull_target(sim, c, a) { const t = c.target; if (!t || t.mass > 100) return; const d = hyp(c.src.x - t.x, c.src.z - t.z), u = dirOf(c.src.x - t.x, c.src.z - t.z); push(t, dx(u), dz(u), Math.max(0, d - 1.5) * Number(a.k ?? 1) * (t.elite ? 0.6 : 1)); void sim; },
  /** 护体神功炸开：护盾越满越强；结束或破碎触发一次 */
  mo_burst(sim, c, a) {
    const s = c.src, end = sim.time + Number(a.dur), full = Math.max(1, s.shield); let last = 1;
    const fire = (k: number): void => runEffects(sim, [{ kind: 'fx', id: 'iron_burst', anchor: 'self', scale: Number(a.r) }, { kind: 'strike', anchor: 'self', shape: { kind: 'circle', r: Number(a.r) }, damage: { coef: Number(a.coef) * (1 + k), element: 'holy', weight: 'heavy', knock: 2.4 } }, { kind: 'shake', strength: 0.4 }], { ...c, depth: 1, gained: { n: 0 }, gain: 0 });
    const poll = (): void => { if (s.dead) return; if (s.shield <= 0) { fire(0); return; } last = Math.min(1, s.shield / full); if (sim.time >= end) { fire(last); return; } sim.after(0.05, poll); }; sim.after(0.05, poll);
  },
  /** 状态结束时放出一击（寂灭） */
  mo_nirvana(sim, c, a) { const s = c.src, id = String(a.status); const poll = (): void => { if (s.dead) return; if (s.status(id)) { sim.after(0.05, poll); return; } runEffects(sim, [{ kind: 'fx', id: 'nirvana', anchor: 'self', scale: Number(a.r) }, { kind: 'strike', anchor: 'self', shape: { kind: 'circle', r: Number(a.r) }, damage: { coef: Number(a.coef), element: 'holy', weight: 'massive', knock: 3, up: 1.5 } }, { kind: 'shake', strength: 1, duration: 0.7 }, { kind: 'slowmo', scale: 0.3, duration: 0.2 }], { ...c, depth: 1, gained: { n: 0 }, gain: 0 }); }; sim.after(0.1, poll); },
  /** 解除自身一切控制与减速 */
  cleanse(sim, c) { for (const st of [...c.src.statuses]) if (!st.good && (st.def.cc || st.def.slow)) sim.removeStatus(c.src, st.def.id); c.src.staggerT = 0; },
  /** 把自己的某类区域搬到瞄准处 */
  zone_move(sim, c, a) { for (const z of sim.zones) if (z.ctx.src === c.src && z.def.tag === a.tag && z.life > 0) { sim.bus.emit('fx', { id: 'zone_shift', x: z.x, z: z.z, y: 0, dir: 0, scale: z.size * 4.5, actor: 0 }); z.x = z.px = c.aimX; z.z = z.pz = c.aimZ; z.caged?.clear(); sim.bus.emit('fx', { id: 'zone_shift', x: z.x, z: z.z, y: 0, dir: 0, scale: z.size * 4.5, actor: 0 }); } },
  /** 延长自己的某类区域，总计不超过 max 秒 */
  zone_extend(sim, c, a) { for (const z of sim.zones) if (z.ctx.src === c.src && z.def.tag === a.tag && z.life > 0) { const add = Math.min(Number(a.sec), z.def.duration + Number(a.max) - z.dur); if (add > 0) { z.life += add; z.dur += add; } } },
  /** 阵中死者化剑：若死亡点在某类区域内，则在区域里掷剑 */
  zone_harvest(sim, c, a) { for (const z of sim.zones) if (z.ctx.src === c.src && z.def.tag === a.tag && z.life > 0 && z.def.shape.kind === 'circle' && hyp(z.x - c.x, z.z - c.z) < z.def.shape.r * z.size + 0.5) { runEffects(sim, [{ kind: 'projectile', visual: 'flying_sword', anchor: 'origin', count: 1, speed: 24, radius: 0.6, range: 9, pierce: -1, homing: 360, damage: { coef: Number(a.coef), element: 'physical', weight: 'medium', knock: 0.4 } }], { ...c, x: c.x, z: c.z, dir: dirOf(z.x - c.x, z.z - c.z) }); return; } },
  /** 悬针：钉剑叠层，满层齐爆 */
  sw_needle(sim, c, a) { const t = c.target; if (!t || t.dead) return; sim.addStatus(c.src, t, 'sw_needle'); if ((t.status('sw_needle')?.stacks ?? 0) < Number(a.n)) return; sim.removeStatus(t, 'sw_needle'); runEffects(sim, [{ kind: 'fx', id: 'needle_burst', anchor: 'origin', scale: Number(a.r) }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: Number(a.r) }, damage: { coef: Number(a.coef) * Number(a.n), element: 'physical', weight: 'heavy', knock: 0.6 } }], { ...c, x: t.x, z: t.z, gain: 0 }); },
  /** 每次命中回资源，单次施放封顶 */
  capped_gain(sim, c, a) { if (c.gained.n * Number(a.amount) > Number(a.max)) return; sim.addResource(c.src, Number(a.amount)); if (c.target) sim.bus.emit('fx', { id: 'mana_wisp', x: c.target.x, z: c.target.z, y: 0, dir: 0, scale: 1, actor: 0 }); },
  /** 引星：一次施放命中数达标时缩短剑轮与剑阵冷却 */
  sw_star(sim, c, a) { const g = c.gained as { n: number; star?: boolean }; if (g.star || g.n < Number(a.hits)) return; g.star = true; for (const id of ['sw_wheel', 'sw_array']) sim.reduceCooldown(id, Number(a.sec), 0, false); sim.bus.emit('fx', { id: 'star_fall', x: c.src.x, z: c.src.z, y: 0, dir: 0, scale: 1, actor: c.src.id }); },
  /** 归鞘：击杀返还大招冷却，单次封顶 */
  sw_return(sim, c, a) { const g = c.gained as { n: number; ret?: number }; if (!c.target?.dead || (g.ret ?? 0) >= Number(a.max)) return; g.ret = (g.ret ?? 0) + Number(a.sec); sim.reduceCooldown('sw_heaven', Number(a.sec), 0, false); },
};
