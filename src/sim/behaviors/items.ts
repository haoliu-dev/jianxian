import type { Effect, SkillDef, StatId } from '../../data/types';
import { dirOf, dx, dz, hyp } from '../../core/math';
import type { Ctx } from '../actor';
import type { Sim } from '../sim';
import { damage } from '../combat';
import { runEffects } from '../effects';
import { skillDef } from '../hero';
import type { Behavior } from './index';

/** 回放一个技能的出手效果（不占动作、不再触发「击中」类效果）。位移类剥除，跃击直接取落地效果。 */
export function echoSkill(sim: Sim, c: Ctx, s: SkillDef, stage: number, mult: number, from: { x: number; z: number }, aim: { x: number; z: number }, wait: number, lean = false): void {
  const g = s.stages[stage] ?? s.stages[0]!; const dir = hyp(aim.x - from.x, aim.z - from.z) > 0.15 ? dirOf(aim.x - from.x, aim.z - from.z) : c.dir;
  const run = (l: readonly Effect[], x: number, z: number): void => { const cc: Ctx = { ...c, skill: s.id, tags: s.tags, x, z, dir, aimX: aim.x, aimZ: aim.z, mult, size: 1, depth: 1, gain: 0, gained: { n: 0 } }; const plain: Effect[] = []; for (const e of l) { if (lean && e.delay) continue; if (e.kind === 'leap') sim.after(e.time, () => { if (!c.src.dead) run((e.onLand ?? []).map(origin), aim.x, aim.z); }); else if (e.kind !== 'dash' && e.kind !== 'blink' && e.kind !== 'cooldown' && e.kind !== 'resource' && e.kind !== 'call') plain.push(origin(e)); } runEffects(sim, plain, cc); };
  for (const t of g.timeline) sim.after(wait + t.at, () => { if (!c.src.dead) run(t.do, from.x, from.z); }); if (g.channel) for (let i = 1; i <= 5; i++) sim.after(wait + i * g.channel.interval, () => { if (!c.src.dead) run(g.channel!.do, from.x, from.z); });
}
/** 「自身」锚点改为残影所在处。 */
function origin(e: Effect): Effect { const o = e as { anchor?: string; follow?: string }; if (e.kind === 'zone' && o.follow === 'self') return e; if (['strike', 'zone', 'fx', 'knock'].includes(e.kind) && (o.anchor === undefined || o.anchor === 'self')) return { ...e, anchor: 'origin' } as Effect; return e; }
const thornsOf = (c: Ctx): number => c.src.stats.get('thorns');
const pierced = new WeakMap<Sim, { until: number; ids: Set<number> }>();

/** 装备专用行为。参数由仙器 roll 填入。 */
export const behaviors: Record<string, Behavior> = {
  /** 重现刚施放的技能。mult 伤害比例, wait 延迟, n 次数, gap 间隔 */
  it_echo(sim, c, a) { const r = c.src.action; if (!r?.skill) return; const aim = { x: c.aimX, z: c.aimZ }, from = { x: c.src.x, z: c.src.z }; for (let i = 0; i < Number(a.n ?? 1); i++) echoSkill(sim, c, r.skill, r.stage, Number(a.mult), from, aim, Number(a.wait ?? 0.25) + i * Number(a.gap ?? 0.4), !!a.lean); },
  /** 在原点处替主角施放某技能槽当前的技能 */
  it_echo_slot(sim, c, a) { const l = sim.hero.slots[Number(a.slot)]; if (!l) return; const s = skillDef(sim, l.skill), t = sim.nearestEnemy(c.src, c.x, c.z, 12); if (!t) return; echoSkill(sim, c, s, 0, Number(a.mult), { x: c.x, z: c.z }, { x: t.x, z: t.z }, 0.1); },
  /** 挂一个显示用状态，并按 roll 给属性：stat += value × 层数 */
  it_buff(sim, c, a) { const id = String(a.status), s = c.src; sim.addStatus(s, s, id, a.dur === undefined ? undefined : Number(a.dur)); const st = s.status(id); if (st) s.stats.set('buff:' + id, [{ stat: String(a.stat) as StatId, value: Number(a.value), ...(a.kind ? { kind: String(a.kind) as 'inc' } : {}) }], st.stacks); },
  /** 与上一次施放不同则叠层，相同则清空 */
  it_alternate(sim, c, a) { const s = c.src, id = s.action?.id ?? '', k = 'alt:' + String(a.status); const prev = MEM.get(s)?.[k]; const m = MEM.get(s) ?? {}; m[k] = id; MEM.set(s, m); if (prev === id) sim.removeStatus(s, String(a.status)); else behaviors.it_buff!(sim, c, a); },
  /** 目标身上某状态达到层数则消耗并引爆 */
  it_detonate(sim, c, a) { const t = c.target, st = t?.status(String(a.status)); if (!t || !st || st.stacks < Number(a.stacks)) return; if (!t.dead) sim.removeStatus(t, String(a.status)); runEffects(sim, [{ kind: 'fx', id: 'ember_burst', anchor: 'origin', scale: Number(a.r) }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: Number(a.r) }, damage: { coef: Number(a.coef), element: 'fire', weight: 'medium', knock: 0.8 } }], { ...c, x: t.x, z: t.z }); if (a.spread) { const o = sim.nearestEnemy(c.src, t.x, t.z, Number(a.r) + 1, new Set([t.id])) ?? t; if (!o.dead) sim.addStatus(c.src, o, String(a.status)); } },
  /** 一剑贯穿几人：等收招后按人数涨势（绝技出手途中不涨）。 */
  it_pierce(sim, c, a) { if (!c.target) return; const cur = pierced.get(sim); if (cur && sim.time < cur.until) { cur.ids.add(c.target.id); return; } const l = new Set([c.target.id]); pierced.set(sim, { until: sim.time + 0.9, ids: l }); sim.after(0.9, () => { sim.addMomentum(Math.min(Number(a.max), Number(a.base) + Number(a.per) * (l.size - 1)), true); }); },
  /** 每个召唤物向目标射一发 */
  it_minion_volley(sim, c, a) { const t = c.target; if (!t) return; for (const m of sim.minionsOf(c.src)) sim.spawnProjectile({ kind: 'projectile', visual: 'foxfire', speed: 16, radius: 0.4, range: 16, homing: 200, damage: { coef: Number(a.coef), element: 'fire', weight: 'light' } }, { ...c, x: m.x, z: m.z, dir: dirOf(t.x - m.x, t.z - m.z), aimX: t.x, aimZ: t.z }); },
  /** 每个召唤物替主角施放一次指定技能 */
  it_minion_cast(sim, c, a) { const s = skillDef(sim, String(a.skill)); for (const m of sim.minionsOf(c.src)) { const t = sim.nearestEnemy(c.src, m.x, m.z, 12); if (t) echoSkill(sim, c, s, 0, Number(a.mult), { x: m.x, z: m.z }, { x: t.x, z: t.z }, 0.1); } },
  /** 以气血支付；最多扣到 floor 成，低于它就不再扣，不把自己扣到一碰就死 */
  it_pay_life(_sim, c, a) { const s = c.src, low = s.maxLife * Number(a.floor); s.life = Math.max(Math.min(s.life, low), s.life - s.maxLife * Number(a.pct)); },
  /** 积血迸发：周围每多一名敌人伤害越高，封顶 max */
  it_blood_burst(sim, c, a) { const s = c.src, R = Number(a.r), n = sim.enemiesIn(s, s.x, s.z, R).length; if (n) runEffects(sim, [{ kind: 'strike', shape: { kind: 'circle', r: R }, damage: { coef: Math.min(Number(a.max), Number(a.base) + Number(a.per) * (n - 1)), element: 'physical', weight: 'massive', knock: 0 } }], c); },
  /** 对周围所有敌人造成反震力 × mult 的伤害。slip：让招之后（mo_slip 还在）只震到一个时的倍数，人多了很快摊薄 */
  it_thorns_nova(sim, c, a) { const s = c.src, v = thornsOf(c) * Number(a.mult); if (v <= 0) return; sim.bus.emit('fx', { id: 'gold_nova', x: s.x, z: s.z, y: 0, dir: 0, scale: Number(a.r), actor: 0 }); const hit = sim.enemiesIn(s, s.x, s.z, Number(a.r)), k = a.slip && s.status('mo_slip') ? 1 + (Number(a.slip) - 1) / hit.length ** 2 : 1; for (const t of hit) damage(sim, s, t, v * k, { skill: c.skill, crit: false, element: 'holy', weight: 'medium', dir: dirOf(t.x - s.x, t.z - s.z), x: s.x, z: s.z, dot: false, blocked: false, combo: 0, byPlayer: true, depth: 2 }, 0.8); },
  /** 延长自身状态，剩余时间不超过 max */
  it_extend(_sim, c, a) { const st = c.src.status(String(a.status)); if (st) { st.t = Math.max(st.t, Math.min(Number(a.max), st.t + Number(a.sec))); st.dur = Math.max(st.dur, st.t); } },
  /** 累加护盾，上限 max 倍气血 */
  it_add_shield(sim, c, a) { if (c.src.kind === 'player' && sim.hero.cls === 'sword') return; const s = c.src, k = s.maxLife * (1 + s.stats.get('shieldPower')); s.shield = Math.max(s.shield, Math.min(k * Number(a.max), s.shield + k * Number(a.pct))); s.shieldT = Math.max(s.shieldT, Number(a.dur)); },
};
const MEM = new WeakMap<object, Record<string, string>>();
void dx; void dz;
