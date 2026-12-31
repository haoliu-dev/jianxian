import { describe, expect, it } from 'vitest';
import { corpseFade, markLife, objectScale } from '../src/render/clear';
import { DB } from '../src/data/registry';
import { DT } from '../src/sim/sim';
import type { DmgInfo } from '../src/sim/combat';
import { addObject } from '../src/sim/world/spawn';
import { Arena } from './helpers/arena';

const BLOW: DmgInfo = { skill: 'x', crit: false, element: 'physical' as const, weight: 'light', dir: 0, x: 0, z: 0, dot: false, blocked: false, combo: 0, byPlayer: true, depth: 0 };

describe('战场清场', () => {
  for (const [name, style, fly] of [['倒地', 'normal', 0], ['击飞', 'launch', 7.5], ['轻轻挑起', 'launch', 3]] as const) it(`尸体${name}：落地躺 1 秒才开始散，2 秒内全没了，半空不化`, () => {
    const a = new Arena('sword'), t = a.dummy(0, 4); a.sim.kill(t, a.p, BLOW, 0, 0); t.deathStyle = style; t.vy = fly; let air = 0, gone = 0, prev = 0;
    for (let i = 0; i < 200 && !gone; i++) { a.idle(1); const k = corpseFade(t); expect(k).toBeGreaterThanOrEqual(prev); prev = k; if (t.y > 0.05) { air = t.deadT; expect(k).toBe(0); } if (k > 0 && k < 1) expect(t.deadT).toBeGreaterThanOrEqual(Math.min(1.6, air + 1)); if (k >= 1) gone = t.deadT; }
    expect(gone).toBeGreaterThanOrEqual(1.4); expect(gone).toBeLessThanOrEqual(2 + DT * 2); if (fly) expect(air).toBeGreaterThan(0.1);
  });
  it('头目演完（1.25 秒爆散、1.45 秒掉宝）才散，之后同样清掉', () => { const b = { airT: 0, deathStyle: 'normal' as const, tier: 'boss' as const }; expect(corpseFade({ ...b, deadT: 2.2 })).toBe(0); expect(corpseFade({ ...b, deadT: 2.75 })).toBe(1); });
  it('没有技能或妖怪要靠地上的尸体；日后若加，得先补起身前的提示', () => { expect(JSON.stringify([...DB.skills.values(), ...DB.monsters.values(), ...DB.statuses.values()]).includes('"kind":"corpses"')).toBe(false); });
  it('箱子：东西飞出来后 1 秒收走，从地上消失，不再挡路', () => {
    const a = new Arena('sword'), s = a.sim, o = addObject(s, { kind: 'chest', def: 'chest', x: a.ox + 6, z: a.oz, radius: 0.7, label: '木箱', data: 'rich' }); s.interact(o.id); a.run(1.25); expect(s.objects).toContain(o); expect(objectScale(o, s.time)).toBe(1);
    a.run(0.3); expect(objectScale(o, s.time)).toBeLessThan(1); a.run(0.3); expect(s.objects).not.toContain(o); expect(objectScale(o, s.time)).toBe(0);
  });
  it('血迹焦痕 2 秒内淡完；发光的阵纹和持续区域的底纹不动', () => { expect(markLife(26, 0, false)).toBe(2); expect(markLife(0.6, 0, false)).toBe(0.6); expect(markLife(4.5, 1, false)).toBe(4.5); expect(markLife(9, 0, true)).toBe(9); });
});
