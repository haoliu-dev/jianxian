import { describe, expect, it } from 'vitest';
import { DB } from '../src/data/registry';
import { refreshHero } from '../src/sim/hero';
import { leaning, untried } from '../src/sim/nudge';
import { CLS, grown, seconds, swap, wear } from '../tools/sim/newmove';

const P = (v: number): string => (v * 100).toFixed(0) + '%';
describe('照提示换新招，绝不会变弱', () => {
  for (const c of CLS) for (const [i, d] of seconds(c).entries()) {
    it(`${c} ${d.name}：刚学会就换上，打头目不亏，打一群明显更好；前面的都换过也不亏`, { timeout: 240_000 }, () => {
      const a = swap(c, d.id, d.unlock, { n: 4, sec: 45, top: 16 }); expect(a.one, `单体 ${P(a.one)}`).toBeGreaterThanOrEqual(0.95); if (a.six < 1.05) { const m = swap(c, d.id, d.unlock, { n: 4, sec: 1, top: 16, mow: true }).mow; expect(m, `六靶 ${P(a.six)} 割草 ${P(m)}`).toBeGreaterThanOrEqual(1.05); }
      if (i) { const b = swap(c, d.id, d.unlock, { n: 4, sec: 45, top: 16, before: seconds(c).slice(0, i).map((x) => x.id) }); expect(b.one, `前面都换过，单体 ${P(b.one)}`).toBeGreaterThanOrEqual(0.95); }
    });
  }
  it('身上的仙器、套装正吃着现在这招，就不劝换；脱下来才提', () => {
    const s = wear(grown('sword', 16, 0, 16), []), on = (slot: number): string => s.hero.slots[slot]!.skill;
    for (const k of Object.keys(s.hero.equip)) { const q = s.hero.equip[k as 'belt']; if (q) { delete q.legendary; delete q.set; } } s.hero.codexActive = s.hero.codexActive.map(() => null) as never; for (const k of Object.keys(s.hero.seen)) if (k.startsWith('use:')) delete s.hero.seen[k]; for (const k of Object.keys(s.hero.stats)) if (k.startsWith('ask:')) delete s.hero.stats[k]; refreshHero(s);
    const m = untried(s)!; expect(m).toBeTruthy(); const l = [...DB.legendaries.values()].find((x) => x.needs === on(m.slot))!, it = Object.values(s.hero.equip)[0]!; expect(l, on(m.slot)).toBeTruthy();
    expect(leaning(s, m.slot, m.skill)).toBe(false); it.legendary = l.id; expect(leaning(s, m.slot, m.skill)).toBe(true); expect(untried(s)?.skill).not.toBe(m.skill); delete it.legendary; expect(untried(s)?.skill).toBe(m.skill);
  });
});
