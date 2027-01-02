import { describe, expect, it } from 'vitest';
import { ATTRS, ATTR_IDS, SUBS, type AttrId } from '../src/data/attrs';
import { DB } from '../src/data/registry';
import type { ItemSlot, SlotId } from '../src/data/types';
import { startAction } from '../src/sim/actions';
import { SLOT, cooldownOf } from '../src/sim/hero';
import { attrAt } from '../src/sim/itemgen';
import { emptyIntent } from '../src/sim/player';
import { Arena } from './helpers/arena';

/** 每种属性：在真实 sim 中测一个数；want(没有它时的数, 数值, 基准场) 为按公式手算的期望。专精由各派本命的测试负责。 */
interface Probe { f: (a: Arena) => number; want: (b: number, v: number, a: Arena) => number; next?: number | null; tol?: number }
const mul = (b: number, v: number): number => b * (1 + v), deal = (a: Arena): number => a.hit(a.dummy(0, 2));
const PROBES: Record<Exclude<AttrId, 'mastery'>, Probe> = {
  atk: { f: deal, want: mul }, life: { f: (a) => a.p.maxLife, want: mul },
  crit: { next: null, tol: 0.12, f: (a) => { const m = a.dummy(0, 2); a.hits = []; for (let i = 0; i < 20000; i++) a.hit(m); return a.hits.filter((h) => h.crit).length / 20000; }, want: (b, v) => b + v }, critdmg: { next: 0.001, f: deal, want: (b, v) => (b * (1.5 + v)) / 1.5 },
  aspd: { /* 与剑修本命减的那六分相加 */ f: (a) => startAction(a.sim, a.p, DB.skills.get('sw_flow')!.stages[0]!, { id: 'sw_flow', aimX: 0, aimZ: 0 }).rate, want: (b, v) => b + v }, cdr: { f: (a) => cooldownOf(a.sim, 'sw_dash'), want: (b, v) => b * (1 - v) },
  surge: { f: (a) => { a.sim.hero.slots[SLOT.ultimate] = { skill: 'sw_heaven' }; a.run(3); a.sim.hero.momentum = 0; a.sim.addMomentum(10); return a.sim.hero.momentum; }, want: mul },
  move: { f: (a) => { const z = a.p.z; for (let i = 0; i < 30; i++) { const t = emptyIntent(); t.moveZ = 1; a.sim.step(t); } return a.p.z - z; }, want: mul, tol: 0.02 },
};

describe('九种属性', () => {
  it('恰好九种，名字不重', () => { expect(ATTR_IDS.length).toBe(9); expect(new Set(ATTR_IDS.map((x) => ATTRS[x].name)).size).toBe(9); });
  for (const id of ATTR_IDS) if (id !== 'mastery') it(ATTRS[id].name + '：面板上写多少，打起来就多多少', () => {
    const pr = PROBES[id], main = id === 'move', a = attrAt(id, main, 60, 1), part: ItemSlot = main ? 'boots' : (Object.keys(SUBS) as ItemSlot[]).find((x) => SUBS[x].includes(id))!, s: SlotId = part === 'ring' ? 'ring1' : part, next = pr.next === undefined ? 0.5 : pr.next;
    const base = new Arena('sword', next), w = new Arena('sword', next); base.equip(s, {}); w.equip(s, main ? { main: a } : { affixes: [a] }); const b = pr.f(base), got = pr.f(w), want = pr.want(b, a.value, base); expect(got).not.toBeCloseTo(b, 6); expect(Math.abs(got - want), `得 ${got} 期望 ${want} 基准 ${b}`).toBeLessThanOrEqual(Math.abs(want) * (pr.tol ?? 0.001) + 1e-6);
  });
});
