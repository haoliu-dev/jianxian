import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/events';
import type { ClassId } from '../src/data/types';
import type { Actor } from '../src/sim/actor';
import { cdOf, SLOT } from '../src/sim/hero';
import type { Input } from '../src/input/input';
import type { Sim } from '../src/sim/sim';
import { easy, wordOf } from '../src/ui/mightbar';
import { CHARMS } from '../src/data/charms';
import { Tutorial } from '../src/ui/tutorial';
import { Arena } from './helpers/arena';

const PRIMARY = SLOT.primary, CORE = SLOT.core, ULT = SLOT.ultimate, DODGE = SLOT.mobility;
/** 场上一只不动的敌人，正在交战，四招的冷却随手可调 */
class Ring {
  readonly a: Arena; readonly foe: Actor;
  constructor(readonly cls: ClassId, d = 2) { this.a = new Arena(cls, null, 10); this.foe = this.a.dummy(0, d); this.a.sim.combatT = 3; for (const i of [PRIMARY, CORE, DODGE]) this.set(i, 0); }
  set(slot: number, n: number): this { const c = cdOf(this.a.sim, this.a.sim.hero.slots[slot]!.skill); c.charges = n; c.t = 9; return this; }
  energy(v: number): this { this.a.sim.hero.momentum = v; return this; }
  level(v: number): this { this.a.sim.might.v = v; return this; }
  /** 脚下亮红圈，还有 left 秒落下 */
  red(left: number, r = 4): this { const s = this.a.sim, g = s.addTelegraph({ shape: { kind: 'circle', r }, x: this.a.p.x, z: this.a.p.z, dir: 0, time: 2, src: this.foe, skill: 'x', lethal: true, follow: false }); g.t = 2 - left; s.time += 1; return this; }
  get say(): string { const h = this.a.sim.might.gauge.hint; return h ? `${h.slot}${wordOf(h, this.cls)}` : ''; }
}

describe('该按哪个键', () => {
  it('没有特别该做的事就不亮，更不会一直亮着普攻', () => { for (const c of ['sword', 'talisman', 'monk'] as const) expect(new Ring(c).say, c).toBe(''); });
  it('站在红圈里、闪避没好：叫人走开，哪个键都不亮', () => { for (const c of ['sword', 'talisman', 'monk'] as const) for (const left of [1.4, 0.3]) expect(new Ring(c).energy(100).level(3).red(left).say, `${c} ${left}`).toBe('-1走开'); });
  it('圈外不喊走开；圈里的生路也不喊', () => { const r = new Ring('sword').red(1, 4); r.a.p.x += 6; expect(r.say).toBe(''); const q = new Ring('sword').red(1); q.a.sim.telegraphs[0]!.holes = [{ x: q.a.p.x, z: q.a.p.z, r: 1.5 }]; expect(q.say).toBe(''); });
  it('闪避好了：快落下时才叫闪，剑修符修是闪，体修先扛、扛不了再冲', () => {
    for (const c of ['sword', 'talisman'] as const) { expect(new Ring(c).set(DODGE, 1).red(1.2).say, c).toBe(''); expect(new Ring(c).set(DODGE, 1).red(0.3).say, c).toBe(`${DODGE}闪`); }
    expect(new Ring('monk').set(CORE, 1).set(DODGE, 1).red(0.3).say).toBe(`${CORE}扛`); expect(new Ring('monk').set(DODGE, 1).red(0.3).say).toBe(`${DODGE}冲`);
    const g = new Ring('monk').red(0.3); g.a.sim.addStatus(g.a.p, g.a.p, 'mo_iron', 2); expect(g.say).toBe('');
  });
  it('被金蟾吞进肚里：叫人打它挣出来', () => { const r = new Ring('monk').set(DODGE, 2).energy(100).level(3); r.a.p.flags.swallowed = 1; expect(r.say).toBe(`${PRIMARY}挣脱`); });
  it('正无敌着，不催', () => { const r = new Ring('sword').red(0.3); r.a.p.invuln = 1; expect(r.say).toBe(''); });
  it('够得着的怪在蓄势：打散排在最前', () => { const r = new Ring('sword').set(CORE, 1).red(1); r.foe.flags.braced = 1; (r.foe as { action: unknown }).action = {}; expect(r.say).toBe(`${CORE}打散`); r.set(CORE, 0).energy(100); expect(r.say).toBe(`${ULT}打散`); });
  it('冻住了叫碎，能量满且气势够了叫放，识破后叫必暴', () => {
    const t = new Ring('talisman').set(CORE, 1); expect(t.say).toBe(`${CORE}冻`); t.a.sim.addStatus(t.a.p, t.foe, 'freeze', 2); expect(t.say).toBe(`${PRIMARY}碎`);
    for (const c of ['sword', 'monk'] as const) { expect(new Ring(c).energy(100).level(1).say, c).toBe(''); expect(new Ring(c).energy(100).level(3).say, c).toBe(`${ULT}放`); }
    const s = new Ring('sword').set(CORE, 1); s.a.sim.addStatus(s.a.p, s.a.p, 'sw_riposte', 2); expect(s.say).toBe(`${CORE}必暴`);
  });
  it('没在交战、四周没人，什么都不说', () => { const r = new Ring('sword').set(CORE, 1).energy(100).level(3); r.a.sim.combatT = 0; expect(r.say).toBe(''); expect(new Ring('sword', 30).set(CORE, 1).energy(100).level(3).say).toBe(''); });
  it('机器人用的拍子照旧，从不留空', () => { const r = new Ring('sword'); expect(r.a.sim.might.beat()).toEqual({ slot: PRIMARY, why: 'up' }); });
});

describe('顺手就能放的，轻轻亮边', () => {
  it('战技转好、能量满且二级以上才亮；没转好、没人、没开打都不亮', () => {
    for (const c of ['sword', 'talisman', 'monk'] as const) {
      const r = new Ring(c), dry = (x: Ring): Ring => x.set(DODGE, 0); dry(r); expect(easy(r.a.sim), c).toEqual([]); r.set(CORE, 1); expect(easy(r.a.sim), c).toEqual([CORE]); r.energy(100).level(1); expect(easy(r.a.sim), c).toEqual([CORE]); r.level(2); expect(easy(r.a.sim), c).toEqual(c === 'talisman' ? [CORE] : [CORE, ULT]);
      r.a.sim.combatT = 0; expect(easy(r.a.sim), c).toEqual([]); const far = dry(new Ring(c, 11)).set(CORE, 1); expect(easy(far.a.sim), c).toEqual([]);
    }
  });
  it('符修的绝技：有冻住、刚碎开、寒意过三成的头目才催，轻亮边同一口径；没冻住先叫冻', () => {
    const r = new Ring('talisman').set(CORE, 0).set(DODGE, 0).energy(100).level(3), hint = (): unknown => r.a.sim.might.gauge.hint; expect(hint()).toBeNull(); expect(easy(r.a.sim)).not.toContain(ULT);
    r.set(CORE, 1); expect(hint()).toEqual({ slot: CORE, why: 'freeze' }); r.set(CORE, 0); r.foe.frozen = true; expect(hint()).toEqual({ slot: ULT, why: 'burst' }); expect(easy(r.a.sim)).toContain(ULT); r.foe.frozen = false;
    r.foe.tier = 'boss'; const mem: Record<string, number> = { cold: 20 }; r.foe.ai = { mem } as never; expect(hint()).toBeNull(); mem.cold = 50; expect(hint()).toEqual({ slot: ULT, why: 'burst' });
  });
  it('符修的闪、体修的冲转好也亮，地上有红圈就留一次保命；剑修的闪留着识破，不亮', () => {
    for (const c of ['talisman', 'monk'] as const) { const r = new Ring(c).set(DODGE, 1); expect(easy(r.a.sim), c).toEqual([DODGE]); r.a.sim.telegraphs.push({} as never); expect(easy(r.a.sim), c).toEqual([]); r.set(DODGE, 2); expect(easy(r.a.sim), c).toEqual([DODGE]); }
    expect(easy(new Ring('sword').set(DODGE, 2).a.sim)).toEqual([]);
  });
});
describe('特效卷的短标签', () => {
  it('三十六张都有，两到四个字；同一个键的三张各不相同', () => {
    expect(CHARMS.length).toBe(36); for (const c of CHARMS) expect(c.tag, c.name).toMatch(/^[\u4e00-\u9fff]{2,4}$/);
    for (const c of CHARMS) expect(CHARMS.filter((x) => x.cls === c.cls && x.key === c.key && x.tag === c.tag).length, `${c.name} ${c.tag}`).toBe(1);
  });
});

describe('新手教程', () => {
  const store = new Map<string, string>(); beforeEach(() => { store.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) }); }); afterEach(() => vi.unstubAllGlobals());
  const make = (cls: ClassId = 'sword', device = 'kbm') => {
    store.clear(); const a = new Arena(cls, null, 10), bus = new EventBus(), on = new Set<string>(), e = { innerHTML: '', classList: { add: (k: string) => on.add(k), remove: (k: string) => on.delete(k) } }; delete (a.sim.hero.slots as unknown[])[ULT];
    const T = new Tutorial(e as unknown as HTMLElement, bus, { device, wasd: false } as unknown as Input, () => a.sim as Sim), cur = (): string => (T as unknown as { cur: { id: string } | null }).cur?.id ?? '', seen = (): string[] => Object.keys(JSON.parse(store.get('jinxiaolu.hints') ?? '{}'));
    /** 走 sec 秒，返回依次露面的每一条 */
    const run = (sec: number, fight = false, each?: (t: number) => void): string[] => { const l: string[] = []; for (let i = 0; i < sec * 20; i++) { a.sim.combatT = fight ? 3 : 0; each?.(i / 20); T.update(0.05); const c = cur(); expect(on.has('on')).toBe(!!c); if (c && l.at(-1) !== c) l.push(c); } return l; };
    return { a, bus, T, cur, seen, run, text: () => e.innerHTML, learn: () => { a.sim.hero.slots[ULT] = { skill: { sword: 'sw_heaven', talisman: 'ta_rain', monk: 'mo_quell' }[cls] }; } };
  };
  const aggro = (b: EventBus): void => b.emit('actor:aggro', { actor: 1, def: 'x', tier: 'trash', x: 0, z: 0 } as never), quest = (b: EventBus): void => b.emit('quest:update', { state: 'started' } as never);
  it('开局十几秒升一级、次次打断，也在两分钟内讲完四个键，同一条不反复', () => {
    for (const c of ['sword', 'talisman', 'monk'] as const) {
      const g = make(c), l = g.run(7); quest(g.bus); l.push(...g.run(3)); aggro(g.bus); l.push(...g.run(100, true, (t) => { g.T.hold = t % 11 < 3; if (t > 30) g.learn(); if (t > 40) g.a.sim.hero.momentum = 100; }));
      for (const k of ['attack', 'dodge', 'ultimate']) { expect(g.seen(), `${c} ${k}`).toContain(k); expect(l.filter((x) => x === k).length, `${c} ${k}`).toBeLessThanOrEqual(3); } expect(l.indexOf('attack')).toBeLessThan(l.indexOf('dodge')); expect(l.indexOf('dodge')).toBeLessThan(l.indexOf('ultimate'));
      expect(l, c).not.toContain('quest'); g.T.hold = false; expect(g.run(20), c).toContain('quest');
    }
  });
  it('被打断时：讲满三秒算讲过，没讲满的这一局也不再重复；一闪就没的才补讲', () => {
    const g = make(); aggro(g.bus); g.run(1, true); g.run(2.2, true); expect(g.cur()).toBe('attack'); g.T.hold = true; g.run(0.1, true); expect(g.cur()).toBe(''); expect(g.seen()).not.toContain('attack');
    g.T.hold = false; aggro(g.bus); expect(g.run(12, true)).not.toContain('attack');
    const h = make(); aggro(h.bus); for (let i = 0; i < 400 && h.cur() !== 'attack'; i++) h.run(0.05, true); h.T.hold = true; h.run(0.1, true); expect(h.cur()).toBe(''); h.T.hold = false; expect(h.run(3, true)).toContain('attack');
  });
  it('只是升级说明、台词亮着：正讲的讲满三秒再让；同一句一局至多一次', () => {
    const g = make(); aggro(g.bus); for (let i = 0; i < 400 && g.cur() !== 'attack'; i++) g.run(0.05, true); g.T.hold = g.T.soft = true; g.run(2, true); expect(g.cur()).toBe('attack'); g.run(1.5, true); expect(g.cur()).toBe(''); expect(g.seen()).toContain('attack');
    for (const c of ['sword', 'monk'] as const) { const m = make(c); (m.T as unknown as { seen: Record<string, number> }).seen = { move: 1, attack: 1, dodge: 1, ultimate: 1 }; const l: string[] = []; for (let i = 0; i < 30; i++) { m.bus.emit('fx', { id: 'might_up' } as never); m.bus.emit('fx', { id: 'ward_x' } as never); m.T.hold = i % 3 === 2; l.push(...m.run(1, true)); } for (const k of ['might', 'ward']) expect(l.filter((x, i) => x === k && l[i - 1] !== k).length, k).toBe(1); }
  });
  it('第一次变身当场说一句，叫得出本派化境的名字；升级说明亮着也说，第二次不说', () => {
    for (const [c, n] of [['sword', '万剑随身'], ['talisman', '雷火天师'], ['monk', '金刚法相']] as const) for (const dev of ['kbm', 'touch'] as const) {
      const g = make(c, dev); g.T.hold = g.T.soft = true; g.a.sim.might.enter(); g.bus.emit('player:form', { on: true, name: n }); g.run(0.2, true); expect(g.cur(), c).toBe('form_on'); expect(g.text()).toContain(`化境·${n}`); g.run(6, true); g.a.sim.might.formT = 5; g.bus.emit('player:form', { on: true, name: n }); g.run(0.5, true); expect(g.cur()).toBe('');
    }
  });
  it('开打时正讲着指路，立刻让给键位', () => { const g = make(); g.T.did('cast'); (g.T as unknown as { seen: Record<string, number> }).seen = { move: 1 }; quest(g.bus); expect(g.run(25)).toEqual(['quest']); const h = make(); (h.T as unknown as { seen: Record<string, number> }).seen = { move: 1 }; quest(h.bus); h.run(21.6); expect(h.cur()).toBe('quest'); aggro(h.bus); expect(h.run(5, true)[0]).toBe('attack'); });
  it('能量满了立刻讲绝技，不等别的；做到了就收', () => { const g = make(); (g.T as unknown as { seen: Record<string, number> }).seen = { move: 1, attack: 1, dodge: 1 }; g.learn(); g.a.sim.hero.momentum = 100; expect(g.run(3, true)).toEqual(['ultimate']); g.bus.emit('skill:cast', { kind: 'player', skill: 'sw_heaven' } as never); g.run(0.5, true); expect(g.cur()).toBe(''); });
  it('手机上同一套顺序，短句里也有这几条', () => { const g = make('monk', 'touch'); aggro(g.bus); const l = g.run(40, true).filter((x) => x !== 'move'); expect(l).toEqual(['attack', 'dodge']); });
  it('识破转瞬即过：被打断就算了，不留到以后补讲', () => { const g = make(); g.T.hold = true; g.bus.emit('fx', { id: 'riposte_ready' } as never); g.run(1, true); g.T.hold = false; expect(g.run(10, true)).not.toContain('riposte'); });
  it('开打第一句按本派讲左右两键，电脑手机都是', () => {
    for (const [c, k, t] of [['sword', '剑气', '剑气'], ['talisman', '冻住', '冻敌人'], ['monk', '硬扛', '硬扛']] as const) for (const dev of ['kbm', 'touch']) { const g = make(c, dev); aggro(g.bus); for (let i = 0; i < 400 && g.cur() !== 'attack'; i++) g.run(0.05, true); expect(g.text(), `${c} ${dev}`).toContain(dev === 'kbm' ? k : t); }
  });
  it('化境：解锁时讲一句，头一次收势后讲一句；倒下收场不讲，第二次也不讲', () => {
    const g = make(), q = (g.T as unknown as { seen: Record<string, number> }); q.seen = { move: 1, attack: 1, dodge: 1, ultimate: 1 }; const off = (): void => g.bus.emit('player:form', { on: false, name: '万剑随身' });
    g.bus.emit('fx', { id: 'form_open' } as never); expect(g.run(12, true)).toEqual(['form_open']); off(); g.run(2, true); expect(g.cur()).toBe('form'); expect(g.text()).toContain('万剑随身'); expect(g.text()).toContain('回气'); g.run(12, true); off(); expect(g.run(8, true)).toEqual([]);
    const d = make(); (d.T as unknown as { seen: Record<string, number> }).seen = { move: 1, attack: 1, dodge: 1 }; d.a.p.dead = true; d.bus.emit('player:form', { on: false, name: 'x' }); expect(d.run(5, true)).not.toContain('form');
  });
});
