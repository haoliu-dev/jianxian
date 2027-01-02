import { describe, expect, it } from 'vitest';
import type { EventMap } from '../src/core/events';
import { LOOT, PICKUP } from '../src/data/loot_tables';
import { homeEase, spawnDrop } from '../src/sim/loot';
import { deserialize, serialize } from '../src/sim/save';
import { Arena } from './helpers/arena';

const setup = (lv = 30) => { const a = new Arena('sword', null, lv), got: EventMap['drop:pickup'][] = []; a.sim.bus.on('drop:pickup', (e) => got.push(e)); return { a, s: a.sim, got }; };

describe('自动拾取', () => {
  it('不碰任何键：落地→停留→飞到身上，离得再远也到', () => { const { a, s, got } = setup(); spawnDrop(s, { kind: 'ember', amount: 7 }, a.p.x + 18, a.p.z); const g = s.hero.ember; a.run(2); expect(s.hero.ember - g).toBe(7); expect(got.length).toBe(1); expect(s.drops.length).toBe(0); });
  it('特效卷停留明显更久，让光柱与音效炸完', () => { const { a, s } = setup(); const at: Record<string, number> = {}, land: Record<string, number> = {}; s.bus.on('drop:land', (e) => { land[e.kind] = s.time; }); s.bus.on('drop:fly', (e) => { at[e.kind] = s.time; }); spawnDrop(s, { kind: 'charm', key: 'pozhan', name: '破绽' }, a.p.x + 3, a.p.z); spawnDrop(s, { kind: 'ember' }, a.p.x + 3, a.p.z); a.run(2.5); expect(at.charm! - land.charm!).toBeGreaterThan(PICKUP.hold.charm - 0.05); expect(at.ember! - land.ember!).toBeLessThan(0.35); });
  it('飞行越来越快，先微微后撤，终点必到', () => { expect(homeEase(0)).toBeCloseTo(0, 9); expect(homeEase(1)).toBeCloseTo(1, 9); expect(homeEase(0.3)).toBeLessThan(0); for (let u = 0.4; u < 0.95; u += 0.05) expect(homeEase(u + 0.05) - homeEase(u)).toBeGreaterThan(homeEase(u) - homeEase(u - 0.05)); });
  it('连续余烬序号递增，停一会儿归零', () => { const { a, s, got } = setup(); for (let i = 0; i < 5; i++) spawnDrop(s, { kind: 'ember' }, a.p.x + 2, a.p.z, i); a.run(2); expect(got.map((e) => e.chain)).toEqual([0, 1, 2, 3, 4]); spawnDrop(s, { kind: 'ember' }, a.p.x + 2, a.p.z); a.run(2.5); expect(got.at(-1)!.chain).toBe(0); });
  it('倒下时原地等；换区时地上的东西一并收走', () => { const { a, s, got } = setup(); a.p.dead = true; spawnDrop(s, { kind: 'ember', amount: 3 }, a.p.x + 2, a.p.z); a.run(1.5); expect(got.length).toBe(0); a.p.dead = false; const g = s.hero.ember; s.enterArea('qingming_road', 5); expect(s.hero.ember - g).toBe(3); expect(s.drops.length).toBe(0); });
  it('精血只在受伤时飞来', () => { const { a, s, got } = setup(); a.p.life = a.p.maxLife; spawnDrop(s, { kind: 'orb' }, a.p.x + 2, a.p.z); a.run(1.5); expect(got.length).toBe(0); a.p.life = a.p.maxLife * 0.5; a.run(1); expect(got[0]?.kind).toBe('orb'); });
});

describe('灵卷', () => {
  it('更高就自己附上，报出从多少到多少；不更高的化成余烬', () => {
    const { a, s, got } = setup(); const give = (value: number): void => { spawnDrop(s, { kind: 'scroll', scroll: { slot: 'weapon', attr: 'crit', value }, name: '兵刃·暴击率' }, a.p.x, a.p.z); a.run(2); };
    give(0.08); expect(got[0]).toMatchObject({ kind: 'scroll', ember: 0, up: { slot: 'weapon', attr: 'crit', from: 0, to: 0.08 } }); expect(s.hero.gear.weapon.attrs[1]).toBe(0.08); const e = s.hero.ember; give(0.05); expect(got[1]!.up).toBeUndefined(); expect(got[1]!.ember).toBeGreaterThan(0); expect(s.hero.ember - e).toBe(got[1]!.ember); expect(s.hero.gear.weapon.attrs[1]).toBe(0.08);
  });
  it('久旱必雨：斩够数还没变强，定向补最落后的那一格，且一定更高', () => {
    const { a, s, got } = setup(12); s.hero.seen.firstElite = true; for (const g of Object.values(s.hero.gear)) g.attrs = [0.05, 0.05, 0.05]; s.hero.gear.amulet.attrs[1] = 0.001; a.refresh(); s.rng.chance = () => false; s.hero.dry = LOOT.dry(12) - 1; a.hit(a.dummy(0, 2, { life: 1 })); a.run(2);
    const up = got.find((e) => e.kind === 'scroll')!.up!; expect(up).toMatchObject({ slot: 'amulet', attr: 'critdmg' }); expect(up.to).toBeGreaterThan(up.from); expect(s.hero.dry).toBe(0);
  });
});

describe('旧存档带功业字段', () => {
  it('照常读入，字段不再留存', () => {
    const { s } = setup(20); s.hero.ember = 321; const d = JSON.parse(JSON.stringify(serialize(s))) as ReturnType<typeof serialize>; d.hero.achievements = { ach_kill1: true, ach_gone: true };
    deserialize(s, d); s.enterArea('qingming_road', 3); expect(s.hero.level).toBe(20); expect(s.hero.ember).toBe(321); expect('achievements' in s.hero).toBe(false); expect('achievements' in serialize(s).hero).toBe(false);
  });
});
