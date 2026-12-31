import { describe, expect, it } from 'vitest';
import { Arena } from './helpers/arena';
import { DRINK, hexMask, HEX, RECOIL } from '../src/sim/innate';
import { damage } from '../src/sim/combat';
import type { DmgInfo } from '../src/sim/combat';

const blow = (weight: DmgInfo['weight']): DmgInfo => ({ skill: 'x', crit: false, element: 'physical', weight, dir: 0, x: 0, z: 0, dot: false, blocked: false, combo: 0, byPlayer: false, depth: 0 });
const life = (a: Arena, k: number): void => { a.p.life = a.p.maxLife * k; };
const share = (a: Arena): number => a.p.life / a.p.maxLife;

describe('三派本命', () => {
  it('剑修：普攻回血每秒封顶，越残越多，停手两秒清零', () => {
    const run = (k: number): number => { const a = new Arena('sword', null, 10); a.p.stats.setBase('lifeRegen', 0); a.dummy(0, 1.6); life(a, k); const b = share(a); for (let i = 0; i < 8; i++) a.cast('sw_flow', 0, 1.6, { wait: 0.4 }); return (share(a) - b) / (a.sim.time || 1); };
    const hi = run(0.8), lo = run(0.2); expect(hi).toBeGreaterThan(0.002); expect(hi).toBeLessThan(DRINK.high); expect(lo).toBeGreaterThan(hi * 1.4); expect(lo).toBeLessThan(DRINK.high);
  });
  it('剑修：范围招一次出手只回一口，残血翻倍，打中几个都一样', () => {
    const one = (n: number, k: number): number => { const a = new Arena('sword', null, 10); a.p.stats.setBase('lifeRegen', 0); for (let i = 0; i < n; i++) a.dummy((i - (n - 1) / 2) * 0.9, 3); life(a, k); a.p.resource = 100; const b = share(a); a.cast('sw_wave', 0, 3, { wait: 0.8 }); return share(a) - b; };
    expect(one(1, 0.7)).toBeCloseTo(DRINK.core, 2); expect(one(5, 0.7)).toBeCloseTo(DRINK.core, 2); expect(one(1, 0.3)).toBeCloseTo(DRINK.core * 2, 2);
  });
  it('符修：离火、纸人、五雷三样凑齐就引爆并清咒，短时间内不再爆', () => {
    const a = new Arena('talisman', null, 10).curses(), t = a.dummy(0, 5); a.sim.addStatus(a.p, t, 'burn'); a.sim.addStatus(a.p, t, 'ta_weak'); expect(t.hex).toBe(2); expect(hexMask(t)).toBe(9);
    a.p.resource = 200; a.cast('ta_chain', 0, 5, { wait: 0.6 }); expect(a.by('hex').length).toBeGreaterThan(0); expect(t.status('burn')).toBeUndefined(); const n = a.by('hex').length;
    for (const id of ['burn', 'shock', 'ta_weak', 'chill']) a.sim.addStatus(a.p, t, id); a.run(0.5); expect(a.by('hex').length).toBe(n); a.run(HEX.cd); a.sim.addStatus(a.p, t, 'burn'); a.sim.addStatus(a.p, t, 'shock'); a.sim.addStatus(a.p, t, 'ta_weak'); a.run(0.4); expect(a.by('hex').length).toBeGreaterThan(n);
  });
  it('符修：引雷诀配五雷也凑得齐（雷火相激）', () => { const a = new Arena('talisman', null, 10).curses(), t = a.dummy(0, 5); a.sim.addStatus(a.p, t, 'shock'); a.p.resource = 200; a.cast('ta_chain', 0, 5, { wait: 0.3 }); expect(hexMask(t) & 3).toBe(3); });
  it('符修：别派的灼烧不算咒', () => { const a = new Arena('sword', null, 10), t = a.dummy(0, 3); a.sim.addStatus(a.p, t, 'burn'); expect(t.hex).toBe(0); });
  it('体修：挨打攒满自动震开，围得再多每秒也有上限', () => {
    const a = new Arena('monk', null, 10), m = a.dummy(0, 2); for (let i = 0; i < 20; i++) damage(a.sim, m, a.p, a.p.maxLife * 0.01, blow('light'), 0); expect(a.sim.innate.gauge).toBeLessThanOrEqual(RECOIL.rate + 1); expect(a.sim.innate.gauge).toBeGreaterThan(20);
    a.sim.innate.gauge = 100; a.run(0.2); expect(a.by('vajra').length).toBe(1); expect(a.p.shield).toBeGreaterThan(0); expect(a.sim.innate.gauge).toBeLessThan(20);
  });
  it('体修：亲手开护身顶住重招当场攒满，自动那层不算，一次护身只算一回', () => {
    const go = (auto: boolean): number => { const a = new Arena('monk', null, 10), m = a.dummy(0, 8); a.sim.innate.pressed(); a.sim.addStatus(a.p, a.p, 'mo_iron'); a.sim.ward.auto = auto; damage(a.sim, m, a.p, 5, blow('heavy'), 0); return a.sim.innate.gauge; };
    expect(go(false)).toBe(100); expect(go(true)).toBeLessThan(40);
  });
});
