import { describe, expect, it } from 'vitest';
import { Arena } from './helpers/arena';
import { DRINK, EDGE, hexMask, HEX, RECOIL, RIPOSTE } from '../src/sim/innate';
import { damage } from '../src/sim/combat';
import { startAction } from '../src/sim/actions';
import { pickRiposte } from '../src/sim/aim';
import { skillDef } from '../src/sim/hero';
import { emptyIntent } from '../src/sim/player';
import type { DmgInfo } from '../src/sim/combat';

const blow = (weight: DmgInfo['weight']): DmgInfo => ({ skill: 'x', crit: false, element: 'physical', weight, dir: 0, x: 0, z: 0, dot: false, blocked: false, combo: 0, byPlayer: false, depth: 0 });
const life = (a: Arena, k: number): void => { a.p.life = a.p.maxLife * k; };
const share = (a: Arena): number => a.p.life / a.p.maxLife;

/** 剑势拉满 */
const full = (a: Arena): void => { a.sim.innate.edge = EDGE.max; (a.sim.innate as unknown as { idle: number }).idle = 0; };
/** 识破兑现了几回 */
const cashed = (a: Arena): number => a.sim.hero.stats.riposte ?? 0;

describe('三派本命', () => {
  it('剑修：普攻回血每秒封顶，越残越多，停手两秒清零', () => {
    const run = (k: number): number => { const a = new Arena('sword', null, 10); a.p.stats.setBase('lifeRegen', 0); a.dummy(0, 1.6); life(a, k); const b = share(a); for (let i = 0; i < 8; i++) { full(a); a.cast('sw_flow', 0, 1.6, { wait: 0.4 }); } return (share(a) - b) / (a.sim.time || 1); };
    const hi = run(0.8), lo = run(0.2); expect(hi).toBeGreaterThan(0.002); expect(hi).toBeLessThan(DRINK.high); expect(lo).toBeGreaterThan(hi * 1.4); expect(lo).toBeLessThan(DRINK.high);
  });
  it('剑修：范围招一次出手只回一口，残血翻倍，打中几个都一样', () => {
    const one = (n: number, k: number): number => { const a = new Arena('sword', null, 10); a.p.stats.setBase('lifeRegen', 0); for (let i = 0; i < n; i++) a.dummy((i - (n - 1) / 2) * 0.9, 3); life(a, k); a.p.resource = 100; full(a); const b = share(a); a.cast('sw_wave', 0, 3, { wait: 0.8 }); return share(a) - b; };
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
    a.sim.innate.gauge = 100; a.run(0.2); expect(a.by('vajra').length).toBe(1); expect(a.sim.innate.gauge).toBeLessThan(20);
  });
  it('体修：亲手开护身顶住重招当场攒满，自动那层不算，一次护身只算一回', () => {
    const go = (auto: boolean): number => { const a = new Arena('monk', null, 10), m = a.dummy(0, 8); a.sim.innate.pressed(); a.sim.addStatus(a.p, a.p, 'mo_iron'); a.sim.ward.auto = auto; damage(a.sim, m, a.p, 5, blow('heavy'), 0); return a.sim.innate.gauge; };
    expect(go(false)).toBe(100); expect(go(true)).toBeLessThan(40);
  });
  const foul = (a: Arena, time: number, quiet = true): void => { const m = a.dummy(0, 3); a.sim.telegraphs.push({ id: 9e5, shape: { kind: 'circle', r: 2 }, x: a.p.x, z: a.p.z, dir: 0, t: 0, time, src: m, skill: 'x', lethal: false, quiet, follow: false, forward: 0, dead: false }); };
  it('剑修·识破：游龙步、移形闪准都算，剑势当场满，下一招必定暴击，只一回', () => {
    for (const by of ['sw_dash', 'sw_wheel']) { const a = new Arena('sword', 0.99, 10); foul(a, 0.4); a.cast(by, 0, 6); expect(a.p.status('sw_riposte'), by).toBeTruthy(); expect(a.sim.innate.sign).toEqual({ name: '剑势', n: 3, max: 3, full: true });
      a.p.teleport(a.ox, a.oz); a.hits = []; a.cast('sw_flow', 0, 3, { wait: 0.4 }); expect(a.by('sw_flow').every((h) => h.crit)).toBe(true); expect(cashed(a)).toBe(1); expect(a.p.status('sw_riposte')).toBeUndefined(); a.hits = []; a.cast('sw_flow', 0, 3, { wait: 0.4 }); expect(a.by('sw_flow').some((h) => h.crit)).toBe(false); expect(cashed(a)).toBe(1); }
  });
  it('剑修·剑势：连着打中涨，一段比一段快而疼；挨实一下掉一段；停手三秒开始散', () => {
    const a = new Arena('sword', null, 10).edges(), t = a.dummy(0, 1.6), rate = a.p.stats.get('attackSpeed'), dmg = a.p.stats.get('damage'); for (let i = 0; i < 20 && a.sim.innate.edge < 3; i++) a.cast('sw_flow', 0, 1.6); expect(a.p.status('sw_edge')?.stacks).toBe(3); expect(a.p.stats.get('attackSpeed')).toBeGreaterThan(rate); expect(a.p.stats.get('damage')).toBeGreaterThan(dmg + 0.3);
    a.hurt(t, { melee: true, coef: a.p.maxLife / 1000 }); expect(a.sim.innate.edge).toBeCloseTo(2, 1); a.run(EDGE.hold - 0.5); expect(a.sim.innate.edge).toBeCloseTo(2, 1); a.run(3); expect(a.p.status('sw_edge')).toBeUndefined();
  });
  it('剑修·识破：没人出手、离落下还早，闪了也只是闪；过时就灭；别派没有', () => {
    const go = (cls: 'sword' | 'monk', skill: string, t: number | null): Arena => { const a = new Arena(cls, null, 10); if (t !== null) foul(a, t); a.cast(skill, 0, 6); return a; };
    expect(go('sword', 'sw_dash', null).p.status('sw_riposte')).toBeUndefined(); expect(go('sword', 'sw_dash', RIPOSTE.see + 0.5).p.status('sw_riposte')).toBeUndefined(); expect(go('monk', 'mo_charge', 0.4).p.status('sw_riposte')).toBeUndefined();
    const a = go('sword', 'sw_dash', 0.4); a.run(RIPOSTE.keep); expect(a.p.status('sw_riposte')).toBeUndefined();
  });
  it('剑修·识破：四周慢下来，自己照常快', () => {
    const gone = (see: boolean): number => { const a = new Arena('sword', null, 10); if (see) a.sim.hush(RIPOSTE.slow, RIPOSTE.time); const m = a.dummy(0, 9), t0 = a.sim.time, x = a.p.x; m.kx = 0; for (let i = 0; i < 30; i++) a.sim.step({ ...emptyIntent(), moveX: 1 }); return (a.p.x - x) / (a.sim.time - t0); };
    expect(gone(true)).toBeGreaterThan(gone(false) * 2);
  });
  it('剑修·识破：山贼最普通的一刀没有预警，抬手时闪开也算；背对着不算', () => {
    const go = (back: boolean): boolean => { const a = new Arena('sword', null, 10), m = a.sim.spawnMonster('bandit_blade', a.p.x, a.p.z + 1.4, { level: 10 }); m.spawnT = 0; m.hidden = false; const ms = m.def!.skills.find((k) => k.id === 'bandit_chop')!; m.facing = back ? 0 : Math.PI; startAction(a.sim, m, ms.action, { id: ms.id, ms, aimX: a.p.x, aimZ: a.p.z + (back ? 3 : 0), target: a.p }); if (back) m.action!.target = 0; a.cast('sw_dash', 6, 0); return !!a.p.status('sw_riposte'); };
    expect(go(false)).toBe(true); expect(go(true)).toBe(false);
  });
  describe('剑修·识破自动找人', () => {
    const lit = (foe = 0): Arena => { const a = new Arena('sword', null, 10); a.sim.addStatus(a.p, a.p, 'sw_riposte', 2); a.sim.innate.foe = foe; return a; };
    /** 手柄：推着 mx,mz 按普攻 */
    const press = (a: Arena, mx: number, mz: number): void => { for (let i = 0; i < 40; i++) { const it = emptyIntent(); it.assist = true; it.moveX = mx; it.moveZ = mz; it.aimX = a.p.x + mx; it.aimZ = a.p.z + mz; it.pressed[0] = i === 0; a.sim.step(it); } };
    it('推着反方向也贴回去打中；没亮时照旧不硬拽', () => {
      const a = lit(), t = a.dummy(0, 6.5); press(a, 0, -1); expect(a.hits[0]?.target === t.id).toBe(true);
      const b = new Arena('sword', null, 10), u = b.dummy(0, 6.5); press(b, 0, -1); expect(b.hits.some((h) => h.target === u.id)).toBe(false);
    });
    it('先找刚才打你的，再找最近的', () => {
      const a = lit(), near = a.dummy(0, 2.5), foe = a.dummy(0, -4.5); a.sim.innate.foe = foe.id; press(a, 0, 1); expect(a.hits[0]?.target === foe.id).toBe(true);
      const b = lit(), n2 = b.dummy(0, 2.5); b.dummy(0, -4.5); press(b, 0, -1); expect(b.hits[0]?.target === n2.id).toBe(true); expect(near.dead).toBe(false);
    });
    it('头目本体先于身上长的头；本体有头护着时才打头', () => {
      const go = (guard: boolean): number => { const a = lit(), boss = a.dummy(0, 5), head = a.dummy(0, 3.6); boss.boss = {} as never; head.owner = boss.id; if (guard) a.sim.addStatus(boss, boss, 'nine_guard', 9); const d = skillDef(a.sim, 'sw_flow'), t = pickRiposte(a.sim, a.p, d, 0, head.id); return t === boss ? 1 : t === head ? 2 : 0; };
      expect(go(false)).toBe(1); expect(go(true)).toBe(2);
    });
  });
  it('体修：金刚震的护盾按震到的人数给', () => {
    const go = (n: number): number => { const a = new Arena('monk', null, 10); for (let i = 0; i < n; i++) a.dummy(Math.sin(i) * 2, Math.cos(i) * 2); a.p.shield = 0; a.sim.innate.gauge = 100; a.run(0.1); return a.p.shield / a.p.maxLife; };
    expect(go(1)).toBeLessThan(go(2)); expect(go(4)).toBeGreaterThan(go(1) * 2); expect(go(9)).toBeCloseTo(go(6), 3);
  });
  it('体修：从红圈里走开，金纹涨两格，金刚震带足护盾；原地不动、圈自己撤了、没罩到人都不给', () => {
    const go = (mode: 'walk' | 'stay' | 'gone' | 'far'): [number, number] => {
      const a = new Arena('monk', null, 10), t = a.dummy(0, 2); a.run(0.1); const g = a.sim.addTelegraph({ shape: { kind: 'circle', r: 2 }, x: mode === 'far' ? 9 : a.p.x, z: a.p.z, dir: 0, time: 1, src: t, skill: 'x', lethal: false, heavy: true, follow: false });
      a.run(0.3); if (mode === 'walk') a.p.teleport(3, 0); if (mode === 'gone') { a.p.teleport(3, 0); g.dead = true; } a.run(0.9); const m = a.sim.innate.gauge; a.p.teleport(0, 0); a.p.shield = 0; a.sim.innate.gauge = 100; a.run(0.1); return [m, a.p.shield / a.p.maxLife];
    };
    const [m, s] = go('walk'); expect(m).toBeCloseTo(RECOIL.slipGain, 0); expect(s).toBeCloseTo(RECOIL.shield, 2); for (const k of ['stay', 'gone', 'far'] as const) expect(go(k)).toEqual([0, 0]);
  });
  it('体修：让招只认自己走开和身法；普攻冲近、出招前移、被推出红圈都不算', () => {
    const go = (mode: 'walk' | 'charge' | 'rush' | 'lunge' | 'push'): [boolean, number] => {
      const a = new Arena('monk', null, 10), p = a.p, t = a.dummy(0, 5.5); a.run(0.1); const x = p.x, z = p.z; a.sim.addTelegraph({ shape: { kind: 'circle', r: 1 }, x, z, dir: 0, time: 0.6, src: t, skill: 'x', lethal: false, heavy: true, follow: false }); a.run(0.05);
      const hit = (): void => { const it = emptyIntent(); it.assist = true; it.aimX = t.x; it.aimZ = t.z; it.held[0] = it.pressed[0] = true; a.sim.step(it); };
      if (mode === 'walk') for (let i = 0; i < 30; i++) a.sim.step({ ...emptyIntent(), moveX: 1 }); if (mode === 'charge') a.cast('mo_charge', 8, 0); if (mode === 'push') p.kx = 30; if (mode === 'rush') for (let i = 0; i < 30; i++) hit();
      if (mode === 'lunge') { startAction(a.sim, p, skillDef(a.sim, a.sim.hero.slots[0]!.skill).stages[0]!, { id: 'x', stage: 0, skill: skillDef(a.sim, a.sim.hero.slots[0]!.skill), aimX: x + 5, aimZ: z }); for (let i = 0; i < 8; i++) { a.run(1 / 60); expect(p.action).toBeTruthy(); p.x += 0.3; } }
      const far = Math.hypot(p.x - x, p.z - z); a.run(0.7); return [!!p.status('mo_slip'), Math.max(far, Math.hypot(p.x - x, p.z - z))];
    };
    for (const m of ['walk', 'charge'] as const) expect(go(m)[0], m).toBe(true);
    for (const m of ['rush', 'lunge', 'push'] as const) { const [got, d] = go(m); expect(d, m).toBeGreaterThan(1.5); expect(got, m).toBe(false); }
  });
});
