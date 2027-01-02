import { describe, expect, it } from 'vitest';
import type { ClassId } from '../src/data/types';
import { EventBus } from '../src/core/events';
import { AUTO_POWER, guarded, HOLD_GUARD, weak } from '../src/sim/autoguard';
import { behaviors } from '../src/sim/behaviors/bosses';
import { cdOf, setGuardAuto, skillDef, SLOT } from '../src/sim/hero';
import { emptyIntent, type Intent } from '../src/sim/player';
import { deserialize, serialize } from '../src/sim/save';
import { Sim } from '../src/sim/sim';
import { Arena } from './helpers/arena';
import { makeCtx } from '../src/sim/actions';
import { DB } from '../src/data/registry';

const WARD: Record<string, string> = { ta_doll: 'ta_ward', ta_seal: 'ta_ward2', mo_iron: 'mo_iron', mo_roar: 'mo_roar' };
const ALL: [ClassId, string][] = [['talisman', 'ta_doll'], ['talisman', 'ta_seal'], ['monk', 'mo_iron'], ['monk', 'mo_roar']];
const at = (id: string, cls: ClassId, auto = true): Arena => { const a = new Arena(cls); a.sim.hero.slots[SLOT.guard] = { skill: id, rune: null }; a.refresh(); a.sim.hero.guardAuto = auto; return a; };
const key = (a: Arena, sec: number): void => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { const it: Intent = emptyIntent(); it.aimX = a.ox; it.aimZ = a.oz + 3; it.pressed[SLOT.guard] = i === 0; it.held[SLOT.guard] = true; a.sim.step(it); } a.sim.step(emptyIntent()); };
const ready = (a: Arena, id: string): boolean => cdOf(a.sim, id).charges > 0;

describe('护身自动施放', () => {
  it('旧存档没有这一项按开启算，关掉以后随存档', () => {
    const s = new Sim(new EventBus(), 1); s.newHero('sword'); s.enterArea('qingming_road'); expect(s.hero.guardAuto).toBe(true); setGuardAuto(s, false); const d = serialize(s); deserialize(s, d); expect(s.hero.guardAuto).toBe(false);
    delete (d.hero as Record<string, unknown>).guardAuto; deserialize(s, d); expect(s.hero.guardAuto).toBe(true);
  });
  for (const [cls, id] of ALL) it(`${id} 挨打就张开，朝着打人的那边；那一下照常受伤，手上的招不断`, () => {
    const a = at(id, cls), off = at(id, cls, false), ev: { auto?: true; dir: number }[] = []; a.bus.on('skill:cast', (e) => { if (e.skill === id) ev.push(e); }); const b = a.dummy(3, 0), c = off.dummy(3, 0);
    expect(a.hurt(b, { melee: true, coef: 5 })).toBeCloseTo(off.hurt(c, { melee: true, coef: 5 })); expect(a.p.life).toBeCloseTo(off.p.life); a.run(0.4); off.run(0.4);
    expect(a.p.status(WARD[id]!)).toBeTruthy(); expect(off.p.status(WARD[id]!)).toBeFalsy(); expect(ready(a, id)).toBe(false); expect(ev).toHaveLength(1); expect(ev[0]!.auto).toBe(true); expect(ev[0]!.dir).toBeCloseTo(Math.atan2(3, 0)); expect(a.p.action).toBeNull(); expect(guarded(a.sim)).toBe(false);
  });
  it('剑修的自动护身是闪一下：那一下照常挨，随后闪到打人的身后，手上的招不断；不算识破，剑势不涨', () => {
    const a = at('sw_wheel', 'sword').edges(), b = a.dummy(3, 0); expect(a.hurt(b, { melee: true, coef: 5 })).toBeGreaterThan(0); a.run(0.1); expect(ready(a, 'sw_wheel')).toBe(false); expect(Math.hypot(a.p.x - b.x, a.p.z - b.z)).toBeLessThan(2.2); expect(a.p.x).toBeGreaterThan(a.ox + 2); expect(a.p.invuln).toBeGreaterThan(0.1); expect(a.p.action).toBeNull();
    expect([a.p.status('sw_riposte'), a.sim.innate.edge, guarded(a.sim), a.p.shield, a.p.stats.get('damageReduction')]).toEqual([undefined, 0, false, 0, 0]);
  });
  it('剑修顶住蓄势靠识破：有敌招将落时移形才算，空放不算', () => {
    for (const real of [true, false]) { const a = at('sw_wheel', 'sword', false), b = a.dummy(0, 3); if (real) a.sim.telegraphs.push({ id: 9e5, shape: { kind: 'circle', r: 2 }, x: a.p.x, z: a.p.z, dir: 0, t: 0, time: 0.4, src: b, skill: 'x', lethal: false, quiet: false, follow: false, forward: 0, dead: false }); key(a, 0.02); a.run(0.1); expect(guarded(a.sim)).toBe(real); a.run(2); expect(guarded(a.sim)).toBe(false); }
  });
  it('被飞来的箭射中，镇岳印砸向射箭的人，不砸在箭上', () => {
    const a = at('ta_seal', 'talisman'), at2: number[][] = []; a.bus.on('fx', (e) => { if (e.id === 'seal_mark') at2.push([e.x, e.z]); }); const b = a.dummy(6, 0), o = a.sim.spawnMonster('snake_arrow', a.ox + 0.8, a.oz, { owner: b.id });
    a.hurt(o, { melee: true, coef: 5 }); a.run(0.4); expect(at2).toHaveLength(1); expect(Math.hypot(at2[0]![0]! - b.x, at2[0]![1]! - b.z)).toBeLessThan(0.3);
  });
  it('地上的余伤、中毒一类和蹭破皮的小伤不动用护身', () => {
    const a = at('mo_iron', 'monk'), b = a.dummy(2, 0); a.sim.ward.hurt(a.sim, b, a.p.maxLife * 0.5, { ...makeCtx(b, 'z', [], 0, 0, 0), zone: true }); a.run(0.3); expect(ready(a, 'mo_iron')).toBe(true);
    a.sim.ward.hurt(a.sim, b, a.p.maxLife * 0.01, makeCtx(b, 'z', [], 0, 0, 0)); a.run(0.3); expect(ready(a, 'mo_iron')).toBe(true); a.sim.ward.hurt(a.sim, b, a.p.maxLife * 0.05, makeCtx(b, 'z', [], 0, 0, 0)); a.run(0.3); expect(ready(a, 'mo_iron')).toBe(false);
  });
  it('有人蓄势时自动的先收着，留给玩家按', () => {
    const a = at('mo_iron', 'monk'), b = a.dummy(2, 0); b.flags.braced = 1; b.action = { ms: null } as never; a.sim.ward.hurt(a.sim, b, a.p.maxLife * 0.1, makeCtx(b, 'z', [], 0, 0, 0)); a.sim.ward.tick(a.sim, a.p, emptyIntent(), 1 / 60); expect(ready(a, 'mo_iron')).toBe(true); expect(a.sim.ward.auto).toBe(false);
  });
  it('手动护身顶得住收魂，自动的顶不住', () => {
    for (const hand of [true, false]) {
      const a = at('mo_iron', 'monk'), b = a.dummy(2, 0, { life: 1e5 }); if (hand) key(a, 0.02); else { a.hurt(b, { melee: true, coef: 5 }); } a.run(0.4); expect(a.p.status('mo_iron')).toBeTruthy(); expect(guarded(a.sim)).toBe(hand);
      b.life = 500; b.boss = { def: { phases: [{ at: 1 }] }, phase: 0 } as never; behaviors.reap_feed!(a.sim, makeCtx(b, 'z', [], 0, 0, 0), { pct: 0.1 }); expect(b.life > 500).toBe(!hand);
    }
  });
  it('短按当场就放，不切换；按住才切换，一次按下只切一回', () => {
    const a = at('mo_iron', 'monk'), ev: boolean[] = []; a.bus.on('guard:auto', (e) => ev.push(e.on)); const it0 = emptyIntent(); it0.pressed[SLOT.guard] = it0.held[SLOT.guard] = true; a.sim.step(it0); expect(a.p.action?.id).toBe('mo_iron'); a.run(1); expect(ev).toEqual([]);
    key(a, HOLD_GUARD - 0.1); expect(ev).toEqual([]); key(a, 2); expect(ev).toEqual([false]); key(a, 0.6); expect(ev).toEqual([false, true]);
  });
  it('四下无敌时按住切换，护身不白费；交战中护身正挡着刀，不退', () => {
    const a = at('mo_iron', 'monk'); a.sim.combatT = 0; key(a, 0.6); a.run(0.1); expect(a.sim.hero.guardAuto).toBe(false); expect(ready(a, 'mo_iron')).toBe(true);
    const b = at('mo_iron', 'monk'); b.sim.combatT = 9; key(b, 0.6); b.run(0.1); expect(b.sim.hero.guardAuto).toBe(false); expect(ready(b, 'mo_iron')).toBe(false);
  });
  for (const d of [...DB.skills.values()].filter((x) => x.category === 'guard' && x.cls !== 'sword')) it(`${d.name} 自动张开只有七成：每种符纹都有东西可打折`, () => {
    // 新护身若既无护盾也无持续时间，会在这里报错：到 autoguard.ts 的 weak() 里给它定个打折的办法
    for (const rune of [null, ...d.runes.map((r) => r.id)]) { const a = at(d.id, d.cls); a.sim.hero.slots[SLOT.guard] = { skill: d.id, rune }; a.refresh(); const all = skillDef(a.sim, d.id).stages[0]!.timeline.flatMap((t) => t.do); expect(all.some((e) => weak(e) !== e), `${d.id} ${rune ?? '无符纹'}`).toBe(true); }
    const last = (hand: boolean): number => { const a = at(d.id, d.cls), b = a.dummy(3, 0); if (hand) key(a, 0.02); else a.hurt(b, { melee: true, coef: 5 }); let n = 0; for (let i = 0; i < 9 * 60; i++) { a.idle(1); if (a.p.status(WARD[d.id]!)) n++; } return n / 60; };
    const h = last(true), k = last(false) / h; expect(h).toBeGreaterThan(3); expect(k).toBeGreaterThan(AUTO_POWER - 0.05); expect(k).toBeLessThan(AUTO_POWER + 0.05);
  });
  it('铁布衫自动张开时护盾也是七成，炸罡在护盾到时那一刻炸', () => {
    const top = (hand: boolean): number => { const a = at('mo_iron', 'monk'), b = a.dummy(3, 0); if (hand) key(a, 0.02); else a.hurt(b, { melee: true, coef: 0.5 }); if (!a.p.shield && !hand) a.sim.ward.hurt(a.sim, b, a.p.maxLife * 0.05, makeCtx(b, 'z', [], 0, 0, 0)); a.run(0.4); return a.p.shield; };
    expect(top(false) / top(true)).toBeCloseTo(AUTO_POWER, 2);
    const d = weak({ kind: 'call', fn: 'mo_burst', args: { coef: 4.5, r: 5, dur: 5.9 } }); expect(d.kind === 'call' && Number(d.args!.dur) < 6 * AUTO_POWER).toBe(true);
  });
});
