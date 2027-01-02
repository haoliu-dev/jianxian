import { describe, expect, it } from 'vitest';
import { sidestep } from '../src/render/numbers';
import { corpseFade, inWay, markLife, objectScale, VEIL } from '../src/render/clear';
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

describe('大家伙不挡主角', () => {
  const hero = { x: 0, y: 1, z: 0 }, cam = { x: 0, y: 15, z: 10 }, at = (x: number, z: number, h = 1.8, r = 1): boolean => inWay(cam, hero, x, 0, z, h, r);
  it('站在镜头与主角之间的才淡，身后、身旁、离远的照旧', () => { expect(at(0, 1.2)).toBe(true); expect(at(0.8, 1.2)).toBe(true); expect(at(0, -1.5)).toBe(false); expect(at(2.5, 1)).toBe(false); expect(at(0, 7)).toBe(false); });
  it('个头越高，站远些也挡得住', () => { expect(at(0, 3.5, 1.8)).toBe(false); expect(at(0, 3.5, 7)).toBe(true); });
  it('再怎么淡也认得出是谁', () => { expect(VEIL.most).toBeLessThan(0.8); });
});
describe('伤害数字让开头顶的“走开”', () => {
  const z = { l: -0.05, r: 0.05, b: 0.2, t: 0.28 };
  it('碰不着的不动', () => { expect(sidestep(-0.02, 0.02, -0.2, 0.03, z)).toBe(0); expect(sidestep(0.1, 0.2, 0.24, 0.03, z)).toBe(0); });
  it('撞上了往近的一侧挪，挪完不重叠', () => { for (const c of [-0.03, 0, 0.03]) { const l = c - 0.04, r = c + 0.04, d = sidestep(l, r, 0.22, 0.03, z); expect(r + d <= z.l + 1e-9 || l + d >= z.r - 1e-9, String(c)).toBe(true); expect(Math.sign(d)).toBe(c < 0 ? -1 : 1); } });
  it('飘近的时候慢慢滑开，不突然跳', () => { let last = 0; for (let y = 0; y < 0.24; y += 0.004) { const d = sidestep(-0.01, 0.07, y, 0.03, z); expect(Math.abs(d - last)).toBeLessThan(0.01); last = d; } expect(last).toBeGreaterThan(0.05); });
});
