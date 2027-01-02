import { describe, expect, it } from 'vitest';
import { DB } from '../src/data/registry';
import { charmsOf, MAX_RANK, rankK } from '../src/data/charms';
import type { ClassId, PowerDef } from '../src/data/types';
import { refreshHero, skillDef, skillsOf } from '../src/sim/hero';
import { setPower } from '../src/sim/powers';
import { runEffects } from '../src/sim/effects';
import { makeCtx } from '../src/sim/actions';
import { FORMS } from '../src/sim/might';
import { Arena } from './helpers/arena';

/** 三派独占权（GDD 18.1）。护盾、减伤只归体修：把各处定义从头到尾走一遍，找到一处就报名字 */
const BARE: ClassId[] = ['sword', 'talisman'];
const SHIELD = (o: Record<string, unknown>): boolean => o.kind === 'shield' || (o.kind === 'call' && o.fn === 'it_add_shield');
const WARD = new Set(['damageReduction', 'meleeReduction', 'eliteReduction', 'shieldPower']);
const scan = (x: unknown, out: Set<string>, seen = new Set<unknown>()): void => {
  if (!x || typeof x !== 'object' || seen.has(x)) return; seen.add(x); if (Array.isArray(x)) { for (const e of x) scan(e, out, seen); return; } const o = x as Record<string, unknown>;
  if (SHIELD(o)) out.add('护盾'); if (typeof o.stat === 'string' && WARD.has(o.stat) && Number(o.value) > 0) out.add('减伤'); if (Number((o.flags as Record<string, number> | undefined)?.harden) > 0) out.add('减伤');
  if (o.kind === 'status' && typeof o.id === 'string' && o.to === 'self') scan(DB.statuses.get(o.id)?.power, out, seen); for (const v of Object.values(o)) scan(v, out, seen);
};
const bad = (o: unknown): string => { const s = new Set<string>(); scan(o, s); return [...s].join(); };

describe('独占权', () => {
  for (const cls of BARE) {
    it(`${cls}：四招里没有护盾、没有减伤`, () => {
      for (const lv of [1, 60]) { const a = new Arena(cls, 0.5, lv); for (const d of skillsOf(cls)) expect(bad([skillDef(a.sim, d.id).stages, skillDef(a.sim, d.id).recast]), `${d.id} ${lv}级`).toBe(''); }
    });
    it(`${cls}：本命与特效里没有`, () => {
      for (const p of [...DB.passives.values()].filter((k) => k.cls === cls)) expect(bad(p.power), p.name).toBe('');
      for (const c of charmsOf(cls)) { const w = c.power(rankK(MAX_RANK)); expect(bad(w), c.name).toBe(''); const a = new Arena(cls); setPower(a.p, 'charm:x', w); expect(bad(skillDef(a.sim, skillsOf(cls).find((d) => d.category === c.key)!.id).stages), c.name).toBe(''); }
    });
    it(`${cls}：就算漏进来一个护盾效果，护盾量也是 0`, () => {
      const a = new Arena(cls); runEffects(a.sim, [{ kind: 'shield', pct: 0.5, duration: 5 }], makeCtx(a.p, 'x', [], 0, 0, 0)); expect(a.p.shield).toBe(0);
    });
  }
  it('化境里也一样：状态本身、换过的四招都没有护盾减伤，只有体修可以', () => {
    for (const cls of BARE) { const F = FORMS[cls]; if (!F) continue; expect(bad(DB.statuses.get(F.status)!.power), F.name).toBe(''); const a = new Arena(cls); a.sim.might.enter(); expect(a.p.status(F.status)).toBeTruthy(); for (const d of skillsOf(cls)) expect(bad(skillDef(a.sim, d.id).stages), d.id).toBe(''); }
  });
  it('境界、丹药、神坛人人都用：不给护盾，也不给减伤', () => {
    for (const r of DB.realms.values()) expect(bad((r as { power?: PowerDef }).power), r.name).toBe('');
    for (const p of DB.potions.values()) expect(bad(p), p.name).toBe(''); for (const s of DB.shrines.values()) expect(bad(DB.statuses.get(s.status)?.power), s.name).toBe('');
  });
});
