import { describe, expect, it } from 'vitest';
import { DB, need } from '../src/data/registry';
import { armorDR } from '../src/data/curves';
import type { AffixDef, Element, SkillTag, SlotId, StatId } from '../src/data/types';
import { CLASS_IDS } from '../src/data/types';
import { SKILL_REFS } from '../src/data/skill_ids';
import { startAction } from '../src/sim/actions';
import { runEffects } from '../src/sim/effects';
import { makeCtx } from '../src/sim/actions';
import { cdOf, cooldownOf, costOf, SLOT } from '../src/sim/hero';
import { affixPool, affixRange } from '../src/sim/itemgen';
import { describeAffix } from '../src/sim/items';
import { emptyIntent } from '../src/sim/player';
import { Arena } from './helpers/arena';

/** 每个属性：在真实 sim 中测一个数；want(无词缀时的数, 词缀值, 基准场) 为按公式手算的期望。 */
interface Probe { f: (a: Arena) => number; want: (b: number, v: number, a: Arena) => number; next?: number | null; tol?: number }
const mul = (b: number, v: number): number => b * (1 + v), cut = (b: number, v: number): number => b * (1 - v), add = (b: number, v: number): number => b + v;
const taken = (el: Element = 'physical', melee = false, tier: 'trash' | 'blue' = 'trash') => (a: Arena): number => a.hurt(a.dummy(0, 1.5, { tier }), { el, melee });
const deal = (o: Parameters<Arena['hit']>[1] = {}, z = 2, tier: 'trash' | 'blue' = 'trash') => (a: Arena): number => a.hit(a.dummy(0, z, { tier }), o);
const rate = (n: number, f: (a: Arena) => boolean) => (a: Arena): number => { let k = 0; for (let i = 0; i < n; i++) if (f(a)) k++; return k / n; };
const doll = (g: (m: Arena['p']) => number) => (a: Arena): number => { runEffects(a.sim, [{ kind: 'summon', unit: 'ta_doll', count: 1, inheritDamage: 0.5, lifeMult: 0.5 }], makeCtx(a.p, 'x', [], 0, a.p.x, a.p.z)); return g(a.sim.minionsOf(a.p)[0]!); };
const lifeAfter = (f: (a: Arena) => void) => (a: Arena): number => { a.p.life = a.p.maxLife * 0.3; const b = a.p.life; f(a); return a.p.life - b; };
const resAfter = (f: (a: Arena) => void) => (a: Arena): number => { a.p.resource = 10; f(a); return a.p.resource - 10; };

const PROBES: Partial<Record<StatId, Probe>> = {
  main: { f: deal(), want: (b, v, a) => { const m = a.p.stats.get('main'); return (b * (1 + (m + v) * 0.002)) / (1 + m * 0.002); } },
  vit: { f: (a) => a.p.maxLife, want: (b, v) => b + v * 10 }, maxLife: { f: (a) => a.p.maxLife, want: mul },
  resAll: { f: taken('fire'), want: cut }, 
  lifeOnHit: { f: lifeAfter((a) => void a.hit(a.dummy(0, 2))), want: add, tol: 0.02 }, lifeOnKill: { f: lifeAfter((a) => void a.hit(a.dummy(0, 2, { life: 1 }))), want: add, tol: 0.02 }, 
  thorns: { f: (a) => { const m = a.dummy(0, 1.5); a.hurt(m, { melee: true }); return m.maxLife - m.life; }, want: add }, blockChance: { next: null, tol: 0.25, f: (a) => { const m = a.dummy(0, 1.5); a.hits = []; for (let i = 0; i < 3000; i++) { a.p.life = a.p.maxLife; a.hurt(m); } return a.hits.filter((h) => h.blocked && h.amount < 90 * (1 - armorDR(a.p.stats.get('armor'), 60))).length / 3000; }, want: add },
  dodgeChance: { next: null, tol: 0.25, f: (a) => { const m = a.dummy(0, 1.5); return rate(3000, () => { a.p.life = a.p.maxLife; return a.hurt(m) === 0; })(a); }, want: add },
  eliteReduction: { f: taken('physical', false, 'blue'), want: cut }, 
 
  shieldPower: { f: (a) => { runEffects(a.sim, [{ kind: 'shield', pct: 0.2, duration: 5 }], makeCtx(a.p, 'x', [], 0, 0, 0)); return a.p.shield; }, want: mul },
  critChance: { next: null, tol: 0.12, f: (a) => { const m = a.dummy(0, 2); a.hits = []; for (let i = 0; i < 8000; i++) a.hit(m); return a.hits.filter((h) => h.crit).length / 8000; }, want: add }, critDamage: { next: 0.001, f: deal(), want: (b, v) => (b * (1.5 + v)) / 1.5 },
  attackSpeed: { f: (a) => startAction(a.sim, a.p, DB.skills.get('sw_flow')!.stages[0]!, { id: 'sw_flow', aimX: 0, aimZ: 0 }).rate, want: mul }, damage: { f: deal(), want: mul },
  dmgVsElite: { f: deal({}, 2, 'blue'), want: mul }, dmgVsCC: { f: (a) => { const m = a.dummy(0, 2); a.sim.addStatus(a.p, m, 'chill'); return a.hit(m); }, want: mul }, dmgVsLowLife: { f: (a) => { const m = a.dummy(0, 2); m.life *= 0.3; return a.hit(m); }, want: mul }, 
  dotDamage: { f: (a) => { const m = a.dummy(0, 2); a.sim.addStatus(a.p, m, 'burn'); a.run(2.2); return a.sum('burn'); }, want: mul },
  areaSize: { f: (a) => { let far = 0; for (let z = 3.6; z < 5.4; z += 0.05) { const m = a.dummy(0, z); a.hits = []; runEffects(a.sim, [{ kind: 'strike', shape: { kind: 'circle', r: 4 }, damage: { coef: 1, element: 'physical', knock: 0 } }], makeCtx(a.p, 'x', [], 0, 0, 0)); if (a.hits.length) far = z; a.sim.despawn(m); a.idle(1); } return far - 0.45; }, want: mul, tol: 0.02 },
  minionDamage: { f: doll((m) => m.stats.get('weaponDamage')), want: mul }, minionSpeed: { f: doll((m) => m.stats.get('moveSpeed')), want: mul },
  momentumGain: { f: (a) => { a.sim.hero.slots[SLOT.ultimate] = { skill: 'sw_focus', rune: null }; a.run(3); a.sim.hero.momentum = 0; a.sim.addMomentum(10); return a.sim.hero.momentum; }, want: mul },
  cooldown: { f: (a) => cooldownOf(a.sim, 'sw_dash'), want: cut }, resourceCost: { f: (a) => costOf(a.sim, 'sw_wave'), want: cut }, resourceGain: { f: resAfter((a) => void a.hit(a.dummy(0, 2), { gain: 20 })), want: mul },
  resourceRegen: { f: resAfter((a) => a.run(2)), want: (b, v) => b + v * 2, tol: 0.03 }, resourceOnCrit: { next: 0.001, f: resAfter((a) => void a.hit(a.dummy(0, 2))), want: add },
  moveSpeed: { f: (a) => { const z = a.p.z; for (let i = 0; i < 30; i++) { const t = emptyIntent(); t.moveZ = 1; a.sim.step(t); } return a.p.z - z; }, want: mul, tol: 0.02 }, dodgeRecharge: { f: (a) => { const t = emptyIntent(); t.dodge = true; t.aimZ = a.oz + 5; t.aimX = a.ox; a.sim.step(t); let n = 0; const c = cdOf(a.sim, 'sw_dash'); while (c.charges < c.max && n < 900) { a.idle(1); n++; } return n / 60; }, want: mul, tol: 0.02 },
};
function probeOf(d: AffixDef): Probe {
  if (d.stat === 'armor') return { f: taken(), want: (b, v, a) => { const A = a.p.stats.get('armor'), B = d.kind === 'inc' ? A * (1 + v) : A + v; return (b * (1 - armorDR(B, 60))) / (1 - armorDR(A, 60)); } };
  if (d.stat.startsWith('dmg:')) return { f: deal({ el: d.stat.slice(4) as Element }), want: mul };
  if (d.stat.startsWith('tag:')) return { f: deal({ tags: [d.stat.slice(4) as SkillTag] }), want: mul }; if (d.stat.startsWith('skill:')) return { f: deal({ skill: d.stat.slice(6) }), want: mul };
  const p = PROBES[d.stat]; if (!p) throw new Error(`词缀 ${d.id} 的属性 ${d.stat} 没有探针`); return p;
}

describe('词缀', () => {
  const all = [...DB.affixes.values()];
  it('数量与结构：通用词缀不超过 45 条；权重、互斥组合法；文本带数值', () => {
    expect(all.length).toBeLessThanOrEqual(45); for (const a of all) { expect(a.weight, a.id).toBeGreaterThan(0); expect(a.text).toContain('{v}'); expect(a.rolls.length, a.id).toBeGreaterThanOrEqual(3); for (let i = 1; i < a.rolls.length; i++) { expect(a.rolls[i]!.ilvl).toBeGreaterThan(a.rolls[i - 1]!.ilvl); expect(Math.abs(a.rolls[i]!.max)).toBeGreaterThanOrEqual(Math.abs(a.rolls[i - 1]!.max)); } }
    const by = new Map<string, number>(); for (const a of all) by.set(a.group, (by.get(a.group) ?? 0) + 1); expect([...by.values()].filter((n) => n > 1).length).toBeGreaterThanOrEqual(1);
  });
  for (const d of all) it(`${d.id} ${d.text}`, () => {
    const cls = d.cls ?? 'sword', pr = probeOf(d), v = affixRange(d, 60)[1]; const slot = d.slots[0]!; const s: SlotId = slot === 'ring' ? 'ring1' : slot;
    const base = new Arena(cls, pr.next === undefined ? 0.5 : pr.next), w = new Arena(cls, pr.next === undefined ? 0.5 : pr.next); base.equip(s, {}); w.equip(s, { affixes: [{ id: d.id, value: v, min: v, max: v }] });
    const b = pr.f(base), got = pr.f(w), want = pr.want(b, v, base); expect(got, `${d.id}: 无词缀 ${b}`).not.toBeCloseTo(b, 6); expect(Math.abs(got - want), `${d.id} 得 ${got} 期望 ${want} 基准 ${b}`).toBeLessThanOrEqual(Math.abs(want) * (pr.tol ?? 0.001) + 1e-6);
    expect(describeAffix({ id: d.id, value: v, min: v, max: v })).toContain(d.pct ? String(Math.round(v * 1000) / 10) : v.toLocaleString('zh-CN')); for (const sl of d.slots) expect(affixPool(sl, cls, new Set(), 60)).toContain(d);
  });
  it('标签/技能词缀在该门派都有对应技能', () => { for (const a of all) for (const c of a.cls ? [a.cls] : CLASS_IDS) { const sk = [...DB.skills.values()].filter((s) => s.cls === c); if (a.stat.startsWith('tag:')) expect(sk.some((s) => s.tags.includes(a.stat.slice(4) as SkillTag)), `${a.id} ${c}`).toBe(true); if (a.stat.startsWith('skill:')) expect(need(DB.skills, a.stat.slice(6)).cls).toBe(a.cls); } for (const r of SKILL_REFS) expect(need(DB.skills, r.id).unlock, r.id).toBe(r.unlock); });
});
