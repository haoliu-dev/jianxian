import type { Effect, SkillDef, StatId } from '../../data/types';
import { dirOf, dx, dz, hyp } from '../../core/math';
import type { Actor, Ctx } from '../actor';
import { runEffects } from '../effects';
import { skillDef, SLOT } from '../hero';
import { strike } from '../combat';
import { poiseMax, react } from '../impact';
import type { Sim } from '../sim';
import type { Behavior } from './index';

/** 附魔特效里 DSL 拼不出来的部分。数据见 src/data/charms/。 */
const fx = (sim: Sim, id: string, x: number, z: number, scale: number, actor = 0, params?: Record<string, number>): void => sim.bus.emit('fx', { id, x, z, y: 0, dir: 0, scale, actor, ...(params ? { params } : {}) });
const own = (c: Ctx, x: number, z: number, tags: Ctx['tags'] = []): Ctx => ({ ...c, x, z, tags, mult: 1, size: 1, depth: 1, gain: 0, gained: { n: 0 } });
const boom = (r: number, coef: number, element: 'physical' | 'fire' | 'holy', knock: number): Effect[] => [{ kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r }, damage: { coef, element, weight: 'heavy', knock } }];

/** 回放一个技能的出手效果（不占动作、不再触发「击中」类效果）。位移类剥除，跃击直接取落地效果。 */
export function echoSkill(sim: Sim, c: Ctx, s: SkillDef, stage: number, mult: number, from: { x: number; z: number }, aim: { x: number; z: number }, wait: number): void {
  const g = s.stages[stage] ?? s.stages[0]!, dir = hyp(aim.x - from.x, aim.z - from.z) > 0.15 ? dirOf(aim.x - from.x, aim.z - from.z) : c.dir;
  const run = (l: readonly Effect[], x: number, z: number): void => {
    const cc: Ctx = { ...c, skill: s.id, tags: s.tags, x, z, dir, aimX: aim.x, aimZ: aim.z, mult, size: 1, depth: 1, gain: 0, gained: { n: 0 } }, plain: Effect[] = [];
    for (const e of l) { if (e.kind === 'leap') sim.after(e.time, () => { if (!c.src.dead) run((e.onLand ?? []).map(origin), aim.x, aim.z); }); else if (e.kind !== 'dash' && e.kind !== 'blink' && e.kind !== 'cooldown' && e.kind !== 'call' && e.kind !== 'status' && e.kind !== 'slowmo') plain.push(origin(e)); } runEffects(sim, plain, cc);
  };
  for (const t of g.timeline) sim.after(wait + t.at, () => { if (!c.src.dead) run(t.do, from.x, from.z); });
}
/** 「自身」锚点改为残影所在处。 */
function origin(e: Effect): Effect { const o = e as { anchor?: string; follow?: string }; if (e.kind === 'zone' && o.follow === 'self') return e; if (['strike', 'zone', 'fx', 'knock', 'scatter'].includes(e.kind) && (o.anchor === undefined || o.anchor === 'self')) return { ...e, anchor: 'origin' } as Effect; return e; }
/** 大削韧性：打掉整条的 k 成，仍走韧性规则，打空才垮。 */
const crack = (sim: Sim, t: Actor, k: number): void => react(sim, t, poiseMax(t) * k, 'heavy', false);
const pierced = new WeakMap<Sim, { until: number; ids: Set<number> }>();
/** 换影下回什么时候能再放 */
const shaded = new WeakMap<Sim, number>();
/** 谁到什么时候之前不再滑倒 */
const slipt = new WeakMap<Actor, number>();
/** 风遁离开时站的地方，撒符用 */
const left = new WeakMap<Actor, { x: number; z: number }>();

export const behaviors: Record<string, Behavior> = {
  /** 挂一个状态，并按品级给属性：stat += value × 层数 */
  it_buff(sim, c, a) { const id = String(a.status), s = c.src; sim.addStatus(s, s, id, a.dur === undefined ? undefined : Number(a.dur)); const st = s.status(id); if (st) s.stats.set('buff:' + id, [{ stat: String(a.stat) as StatId, value: Number(a.value) }], st.stacks); },
  /** 重现刚施放的技能。mult 伤害比例，wait 延迟 */
  charm_echo(sim, c, a) { const r = c.src.action; if (!r?.skill) return; const aim = { x: c.aimX, z: c.aimZ }, from = { x: c.src.x, z: c.src.z }; sim.after(Number(a.wait), () => fx(sim, 'charm_echo_sword', from.x, from.z, 1.6)); echoSkill(sim, c, r.skill, r.stage, Number(a.mult), from, aim, Number(a.wait)); },
  /** 在原点处替主角放一次战技 */
  charm_echo_core(sim, c, a) { const l = sim.hero.slots[SLOT.core]; if (!l || sim.time < (shaded.get(sim) ?? 0)) return; const t = sim.nearestEnemy(c.src, c.x, c.z, 12); if (!t) return; shaded.set(sim, sim.time + Number(a.icd)); fx(sim, 'charm_echo', c.x, c.z, 1.6); echoSkill(sim, c, skillDef(sim, l.skill), 0, Number(a.mult), { x: c.x, z: c.z }, { x: t.x, z: t.z }, 0.1); },
  charm_crack(sim, c) { const t = c.target; if (!t || t.dead) return; sim.addStatus(c.src, t, 'charm_crack'); fx(sim, 'charm_crack', t.x, t.z, 1, t.id, { n: t.status('charm_crack')?.stacks ?? 1 }); },
  charm_crack_pop(sim, c, a) {
    const t = c.target; if (!t || t.dead || (t.status('charm_crack')?.stacks ?? 0) < 3) return; sim.removeStatus(t, 'charm_crack'); fx(sim, 'charm_pop', t.x, t.z, 2.4, t.id);
    runEffects(sim, [...boom(1.2, Number(a.coef), 'physical', 0), { kind: 'shake', strength: 0.3 }], own(c, t.x, t.z)); if (!t.dead) crack(sim, t, 0.35);
  },
  /** 一剑贯穿几人：等收招后按人数返能量 */
  charm_pierce(sim, c, a) { if (!c.target) return; const cur = pierced.get(sim); if (cur && sim.time < cur.until) { cur.ids.add(c.target.id); return; } const l = new Set([c.target.id]); pierced.set(sim, { until: sim.time + 0.9, ids: l }); sim.after(0.9, () => { sim.addMomentum(Math.min(Number(a.max), Number(a.base) + Number(a.per) * (l.size - 1)), true); }); },
  /** 沿离开处到落脚处撒几张火符 */
  charm_leave(_sim, c) { left.set(c.src, { x: c.x, z: c.z }); },
  charm_mines(sim, c, a) {
    const from = left.get(c.src) ?? { x: c.x, z: c.z }, n = Number(a.n); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, x = from.x + (c.x - from.x) * k, z = from.z + (c.z - from.z) * k; sim.spawnZone({ kind: 'zone', visual: 'paper_mine', tag: 'charm_mine', anchor: 'origin', shape: { kind: 'circle', r: 1.3 }, duration: 6, arm: 0.12 + i * 0.03, interval: 0.1, maxActive: 10, onTick: [{ kind: 'call', fn: 'charm_mine', args: { coef: a.coef! } }] }, own(c, x, z)); }
  },
  charm_mine(sim, c, a) { const z = sim.zones.find((q) => q.def.tag === 'charm_mine' && q.ctx.src === c.src && q.life > 0 && hyp(q.x - c.x, q.z - c.z) < 0.01); if (!z || !sim.enemiesIn(c.src, c.x, c.z, 1.3).length) return; z.life = 0; fx(sim, 'ember_burst', c.x, c.z, 2.4); runEffects(sim, boom(2.4, Number(a.coef), 'fire', 0.6), { ...own(c, c.x, c.z) }); },
  /** 金身每秒一震：记下的越多越重，挨满一条命翻三倍 */
  charm_mingwang(sim, c, a) { const s = c.src, r = Number(a.r), k = Math.min(1, sim.innate.stored); fx(sim, 'gold_nova', s.x, s.z, r * (0.8 + k * 0.4)); runEffects(sim, boom(r, Number(a.coef) * (1 + 2 * k), 'holy', 0.3), own(c, s.x, s.z, ['core', 'melee'])); },
  /** 镜湖：踩在冰上的小怪滑一跤，爬起来两秒半内不再滑；冻着、定着的不算，精英只打个趔趄 */
  charm_slip(sim, c, a) { for (const t of sim.enemiesIn(c.src, c.x, c.z, Number(a.r))) { if (t.boss || t.hidden || t.y > 0 || t.stunned || t.rooted || sim.time < (slipt.get(t) ?? 0)) continue; slipt.set(t, sim.time + 2.5); fx(sim, 'charm_slip', t.x, t.z, 1); strike(sim, { ...own(c, c.x, c.z), target: t }, t, { coef: Number(a.coef), element: 'cold', weight: 'medium', knock: 0.5, up: 0.3, stagger: 30 }); if (!t.elite && !t.dead) { sim.cancelAction(t, true); t.staggerT = Math.max(t.staggerT, 1); } } },
  /** 镜湖：碎在冰面上的，裂纹顺着冰再传一圈 */
  charm_ice_crack(sim, c, a) { if (!sim.zones.some((z) => z.life > 0 && z.def.tag === 'charm_ice' && z.ctx.src === c.src && hyp(z.x - c.x, z.z - c.z) < 6.5)) return; fx(sim, 'frost_burst', c.x, c.z, Number(a.r)); runEffects(sim, [{ kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: Number(a.r) }, damage: { coef: Number(a.coef), element: 'cold', weight: 'medium', knock: 0.4 } }], own(c, c.x, c.z)); },
  /** 降魔：身上几枚金印，随反震砸向四周几处；印用掉 */
  charm_seals(sim, c) { const s = c.src, n = s.status('charm_xiangmo')?.stacks ?? 0; if (!n) return; for (let i = 0; i < n; i++) { const q = s.facing + (i / n) * 6.283; sim.after(i * 0.03, () => fx(sim, 'charm_seal', s.x + Math.sin(q) * 3.2, s.z + Math.cos(q) * 3.2, 1.8)); } sim.after(0.05, () => sim.removeStatus(s, 'charm_xiangmo')); },
  /** 只剩一个敌人：天上一只金掌再砸一记 */
  charm_alone(sim, c, a) { const s = c.src, l = sim.enemiesIn(s, s.x, s.z, Number(a.r)).filter((t) => !t.hidden); if (l.length !== 1) return; const t = l[0]!, d = s.facing; /* 金掌落在朝向前三米二，往回挪正压在他头上 */ sim.bus.emit('fx', { id: 'dharma_palm', x: t.x - Math.sin(d) * 3.2, z: t.z - Math.cos(d) * 3.2, y: 0, dir: d, scale: 4, actor: s.id }); fx(sim, 'vajra', t.x, t.z, 4); runEffects(sim, [...boom(1.5, Number(a.coef), 'holy', 1), { kind: 'shake', strength: 0.5 }], { ...own(c, l[0]!.x, l[0]!.z, c.tags), gained: c.gained }); },
  /** 两秒后在起点再炸：数那时圈里有几个 */
  charm_repay(sim, c, a) {
    const s = c.src, x = s.x, z = s.z, r = Number(a.r); fx(sim, 'charm_repay_mark', x, z, r); sim.after(2, () => { if (s.dead) return; let n = 0; for (const m of sim.enemiesIn(s, x, z, r)) n += m.boss ? 6 : m.elite ? 3 : 1; fx(sim, 'charm_repay', x, z, r, 0, { k: Math.min(1, n / 10) }); runEffects(sim, [...boom(r, Math.min(Number(a.max), Number(a.base) + Number(a.per) * n), 'physical', 1.2), { kind: 'shake', strength: 0.3 }], own(c, x, z)); });
  },
  /** 归元：地上的剑全部飞回主角，沿途伤敌 */
  recall_swords(sim, c, args) {
    let i = 0; for (const z of sim.zones) { if (z.ctx.src !== c.src || z.def.tag !== 'recall_sword' || z.life <= 0) continue; const x = z.x, zz = z.z; z.life = 0; const L = hyp(c.src.x - x, c.src.z - zz);
      sim.after(0.2 + (i++ % 12) * 0.02, () => { const a = c.src; sim.spawnProjectile({ kind: 'projectile', visual: 'charm_sword', speed: 32, radius: 0.9, range: Math.max(4, L + 8), pierce: -1, wall: 'pass', damage: { coef: Number(args.coef), element: 'physical', weight: 'medium', knock: 0.3 } }, { ...c, x, z: zz, dir: dirOf(a.x - x, a.z - zz), depth: 1, gain: 0, gained: { n: 0 } }); }); }
  },
};
