import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/events';
import type { ClassId } from '../src/data/types';
import { STOP } from '../src/data/curves';
import { DEFAULT_PAD, Input, OLD_PAD, rebind } from '../src/input/input';
import { padA, type PadA } from '../src/input/pad_a';
import { upgradePad } from '../src/ui/settings';
import { autoSlot } from '../src/sim/hero';
import { DB } from '../src/data/registry';
import { emptyIntent, type Intent } from '../src/sim/player';
import { beginDash } from '../src/sim/actions';
import { Sim } from '../src/sim/sim';
import { Arena } from './helpers/arena';

const press = (a: Arena, o: Partial<Intent>): Intent => Object.assign(emptyIntent(), { aimX: a.ox, aimZ: a.oz + 3 }, o);
const slot = (i: number): boolean[] => [0, 1, 2, 3, 4, 5].map((k) => k === i);
const hurt = (cls: ClassId = 'monk'): Arena => { const a = new Arena(cls); a.sim.hero.potions = 4; a.p.life = a.p.maxLife * 0.3; return a; };
/** 各种身不由己的状态。 */
const STATES: Record<string, (a: Arena, n: number) => void> = {
  顿帧: (a, n) => { a.p.hitstop = n; },
  出招顿帧: (a, n) => { a.cast('mo_quake', 0, 3, { wait: 0 }); a.sim.step(press(a, { pressed: slot(1) })); a.p.hitstop = n; },
  受击硬直: (a) => { a.p.staggerT = 0.3; },
  眩晕: (a) => { a.sim.addStatus(a.dummy(0, 9), a.p, 'stun', 1.2); },
  位移中: (a) => { beginDash(a.p, { dist: 3, time: 0.28, dir: 0, iframe: false, through: false, visual: 'dash' }); },
  过场: (a) => { a.sim.cine = { until: a.sim.time + 1 } as never; },
};

describe('保命键：任何状态下都不丢', () => {
  for (const [name, set] of Object.entries(STATES)) it(`${name}中按药立即喝到，且不打断动作`, () => {
    for (let k = 0; k < 8; k++) { const a = hurt(); set(a, 8); for (let i = 0; i < k; i++) a.sim.step(press(a, {})); const act = a.p.action, life = a.p.life; a.sim.step(press(a, { potion: true })); expect(a.sim.hero.potions, `第 ${k} 帧`).toBe(3); expect(a.p.life).toBeGreaterThan(life); if (act && act.t < act.def.duration - 0.05) expect(a.p.action).toBe(act); }
  });
  it('冷却中按药：记到能喝为止；连按同一口只喝一瓶', () => {
    const a = hurt(); const denied: string[] = []; a.bus.on('skill:denied', (e) => denied.push(e.skill + ':' + e.reason)); a.sim.step(press(a, { potion: true })); for (let i = 0; i < 8; i++) a.sim.step(press(a, { potion: true })); a.idle(50); expect(a.sim.hero.potions).toBe(3);
    a.p.life = a.p.maxLife * 0.2; a.sim.hero.potionCd = 0.6; a.sim.step(press(a, { potion: true })); expect(denied).toEqual(['potion:cooldown']); expect(a.sim.hero.potions).toBe(3); a.idle(38); expect(a.sim.hero.potions).toBe(2);
  });
  it('无药、满血给出明确提示，且不会事后偷喝', () => { const a = hurt(), d: string[] = []; a.bus.on('skill:denied', (e) => d.push(e.reason)); a.sim.hero.potions = 0; a.sim.step(press(a, { potion: true })); a.sim.hero.potions = 2; a.p.life = a.p.maxLife; a.sim.step(press(a, { potion: true })); a.p.life = 5; a.idle(40); expect(d).toEqual(['empty', 'full']); expect(a.sim.hero.potions).toBe(2); });
  for (const name of ['顿帧', '出招顿帧', '受击硬直']) it(`${name}中逐帧按闪避，当帧就闪`, () => { for (let k = 0; k < 8; k++) { const a = hurt(); STATES[name]!(a, 8); for (let i = 0; i < k; i++) a.sim.step(press(a, {})); a.sim.step(press(a, { dodge: true, moveX: 1 })); expect(a.p.dash?.visual, `第 ${k} 帧`).toBe('dodge'); const x = a.p.x; a.idle(3); expect(a.p.x).toBeGreaterThan(x + 0.2); } });
  it('位移中、闪避转好前按闪避：到时自动闪出', () => { const a = hurt(); STATES.位移中!(a, 0); let n = 0; a.bus.on('player:dodge', () => n++); a.sim.step(press(a, { dodge: true })); expect(n).toBe(0); a.idle(20); expect(n).toBe(1); const b = hurt(); let m = 0; b.bus.on('player:dodge', () => m++); b.sim.hero.dodge.charges = 0; b.sim.hero.dodge.t = 0.4; b.sim.step(press(b, { dodge: true })); b.idle(30); expect(m).toBe(1); });
});

describe('其余按键在顿帧、硬直、位移后照样生效', () => {
  for (const name of ['顿帧', '受击硬直', '位移中']) it(`${name}中逐帧按六个技能键`, () => {
    for (let s = 0; s < 6; s++) for (const k of [0, 2, 5, 7]) { const a = hurt(); ['mo_fist', 'mo_quake', 'mo_charge', 'mo_drag', 'mo_roar', 'mo_iron'].forEach((id, i) => { a.sim.hero.slots[i] = { skill: id, rune: null }; }); a.refresh(); a.sim.addResource(a.p, 999); const cast: string[] = []; a.bus.on('skill:cast', (e) => { if (e.kind === 'player') cast.push(e.skill); }); STATES[name]!(a, 8); for (let i = 0; i < k; i++) a.sim.step(press(a, {})); a.sim.step(press(a, { pressed: slot(s) })); a.idle(26); expect(cast, `键 ${s} 第 ${k} 帧`).toEqual([a.sim.hero.slots[s]!.skill]); }
  });
  it('过场结束前一瞬按下的技能，结束后打得出', () => { const a = hurt(); a.sim.hero.slots[0] = { skill: 'mo_fist', rune: null }; a.sim.cine = { until: a.sim.time + 0.3 } as never; a.idle(12); a.sim.step(press(a, { pressed: slot(0) })); expect(a.p.action).toBeNull(); a.idle(10); expect(a.p.action?.id).toBe('mo_fist'); });
  it('顿帧里能走、能转身；交互不丢', () => { const a = hurt(); a.p.hitstop = 9; const x = a.p.x; for (let i = 0; i < 8; i++) a.sim.step(press(a, { moveX: 1 })); expect(a.p.hitstop).toBeGreaterThan(0); expect(a.p.x).toBeGreaterThan(x + 0.3); expect(a.p.facing).toBeGreaterThan(0.8);
    const b = hurt(); let n = 0; b.sim.objects = [{ id: 9001, kind: 'shrine', def: 'x', data: '', x: b.p.x + 1, z: b.p.z, radius: 0.4, used: false, label: '', life: 1 } as never]; b.sim.interact = () => { n++; }; b.p.hitstop = 8; b.sim.step(press(b, { interact: { kind: 'near', id: 0 } })); b.idle(10); expect(n).toBe(1); });
});

it('密集重击时，任一秒内的顿帧不超过额度，且单次重击仍有分量', () => {
  const a = new Arena('monk', 0.01); a.sim.hero.slots[0] = { skill: 'mo_fist', rune: null }; for (let i = 0; i < 12; i++) a.dummy(((i % 4) - 1.5) * 0.7, 1.2 + (i >> 2) * 0.5); const log: number[] = []; let peak = 0;
  for (let i = 0; i < 600; i++) { const s = [0, 1][Math.floor(i / 20) % 2]!; a.sim.addResource(a.p, 99); a.sim.step(press(a, { held: slot(s) })); log.push(a.p.hitstop > 0 ? 1 : 0); peak = Math.max(peak, a.p.hitstop); }
  for (let i = 60; i < log.length; i++) expect(log.slice(i - 60, i).reduce((x, y) => x + y, 0)).toBeLessThanOrEqual(STOP.cap + STOP.rate); expect(peak).toBeGreaterThanOrEqual(5);
});

describe('输入层', () => {
  afterEach(() => vi.unstubAllGlobals());
  const make = () => { const on: Record<string, ((e: unknown) => void)[]> = {}; const add = (k: string, f: (e: unknown) => void): void => { (on[k] ??= []).push(f); }; const pad = { connected: true, id: '', axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) }; let usePad = false; vi.stubGlobal('addEventListener', add); vi.stubGlobal('innerWidth', 800); vi.stubGlobal('innerHeight', 600); vi.stubGlobal('document', { addEventListener: add, body: { dataset: {} } }); vi.stubGlobal('navigator', { getGamepads: () => (usePad ? [pad] : []) });
    const i = new Input({ addEventListener: add } as never, new EventBus()); return { i, pad, usePad: () => { usePad = true; }, key: (code: string, up = false) => { for (const f of on[up ? 'keyup' : 'keydown'] ?? []) f({ code, target: { tagName: 'BODY' }, preventDefault() {} }); }, take: (four: PadA = 'off') => i.take(0, 0, 0, four) }; };
  it('对白刚关、下一帧到来之前按下的键不丢；面板里按着的技能键不会漏出来', () => { const { i, key, take } = make(); i.blocked = true; i.poll(0.016); key('Digit1'); i.blocked = false; key('KeyQ'); key('Space'); i.poll(0.016); const t = take(); expect([t.potion, t.dodge, t.held[2], t.pressed[2]]).toEqual([true, true, false, false]); });
  it('按下到下一个 tick 之间隔了几帧也不丢；换区读条里按的陈年旧键不会落地就触发', () => { const { i, key, take } = make(); key('KeyQ'); for (let k = 0; k < 5; k++) i.poll(0.016); expect(take().potion).toBe(true); const now = vi.spyOn(performance, 'now'); now.mockReturnValue(1000); key('Space'); now.mockReturnValue(4000); expect(take().dodge).toBe(false); now.mockRestore(); });
  it('手柄 A 一键两用：该放招就放招式四，该交互就交互，都不该就不动；RB 永远只闪避', () => {
    const { i, pad, usePad, take } = make(); usePad(); i.poll(0.016); const tap = (b: number, four: PadA): Intent => { pad.buttons[b] = { pressed: true, value: 1 }; i.poll(0.016); const t = take(four); pad.buttons[b] = { pressed: false, value: 0 }; i.poll(0.016); take(four); return t; }; const see = (t: Intent): unknown[] => [t.pressed[5], t.interact?.kind ?? null, t.dodge];
    expect(see(tap(0, 'skill'))).toEqual([true, null, false]); expect(see(tap(0, 'use'))).toEqual([false, 'near', false]); expect(see(tap(0, 'off'))).toEqual([false, null, false]); expect(see(tap(5, 'use'))).toEqual([false, null, true]);
    pad.buttons[0] = { pressed: true, value: 1 }; i.poll(0.016); take('use'); i.poll(0.016); expect(take('skill').held[5], '按着 A 交谈时来了敌人，不该漏出大招').toBe(false);
  });
  it('手柄 LB 与 Q 同一条路', () => { const { i, pad, usePad, take } = make(); usePad(); i.poll(0.016); pad.buttons[4] = { pressed: true, value: 1 }; i.poll(0.016); expect(take().potion).toBe(true); i.poll(0.016); expect(take().potion).toBe(false); });
});

it('连击中换招：中位不超过 60 毫秒，最多等到这一下落地', () => {
  for (const [cls, prim, core] of [['sword', 'sw_flow', 'sw_wave'], ['talisman', 'ta_fire', 'ta_chain'], ['monk', 'mo_fist', 'mo_quake']] as const) {
    const wait: number[] = []; for (let k = 0; k < 40; k++) {
      const a = new Arena(cls); a.sim.hero.slots[0] = { skill: prim, rune: null }; a.sim.hero.slots[1] = { skill: core, rune: null }; for (let i = 0; i < 5; i++) a.dummy(i - 2, 1.8); let at = -1; a.bus.on('skill:cast', (e) => { if (e.skill === core && at < 0) at = a.sim.time; });
      const go = (o: Partial<Intent>): void => { a.sim.addResource(a.p, 999); a.sim.step(press(a, { held: slot(0), ...o })); }; for (let i = 0; i < 60 + k; i++) go({}); const t0 = a.sim.time; go({ pressed: slot(1) }); for (let i = 0; i < 40 && at < 0; i++) go({}); expect(at, `${cls} 第 ${k} 帧`).toBeGreaterThan(0); wait.push((at - t0) * 1000);
    }
    wait.sort((x, y) => x - y); expect(wait[20], cls).toBeLessThanOrEqual(60); expect(wait[39], cls).toBeLessThanOrEqual(cls === 'monk' ? 220 : 160);
  }
});

it('手柄 A 看场面：近旁有敌且放得出才是招式四，冷却中让给交互，没敌人绝不放招', () => {
  const a = new Arena('sword'); a.sim.hero.slots[5] = { skill: 'sw_heaven', rune: null }; a.refresh(); a.sim.addResource(a.p, 999); expect(padA(a.sim)).toBe('off');
  const o = { id: 9001, kind: 'shrine', def: 'x', data: '', x: a.p.x + 1, z: a.p.z, radius: 0.4, used: false, label: '', life: 1 } as never; a.sim.objects = [o]; expect(padA(a.sim)).toBe('use');
  const m = a.dummy(0, 5); expect(padA(a.sim)).toBe('skill'); a.sim.hero.slots[5] = null; expect(padA(a.sim)).toBe('use'); a.sim.objects = []; expect(padA(a.sim)).toBe('skill'); m.dead = true; expect(padA(a.sim)).toBe('off');
});

it('旧默认键位自动换新，玩家改过的不动；招式四与交互可同键，其余重复则对调', () => {
  expect(upgradePad({ ...OLD_PAD }, 1)).toEqual(DEFAULT_PAD); const { trial: _, ...older } = OLD_PAD; expect(upgradePad(older, 1)).toEqual(DEFAULT_PAD);
  const mine = { ...OLD_PAD, core: 3, skill2: 7 }; expect(upgradePad(mine, 1)).toEqual({ ...mine, interact: 11 }); expect(upgradePad({ ...OLD_PAD }, 2)).toEqual(OLD_PAD);
  const q = rebind(DEFAULT_PAD, 'dodge', 1); expect([q.dodge, q.skill1]).toEqual([1, 5]); const r = rebind(rebind(DEFAULT_PAD, 'interact', 11), 'interact', 0); expect([r.interact, r.skill4]).toEqual([0, 0]);
});

it('自动装入：三招依次落 B、RT、LT，大招落 A；玩家排过的不动', () => {
  for (const cls of ['sword', 'talisman', 'monk'] as const) {
    const free = [...DB.skills.values()].filter((d) => d.cls === cls && d.category === 'free').sort((x, y) => x.unlock - y.unlock).map((d) => d.id), ult = [...DB.skills.values()].find((d) => d.cls === cls && d.category === 'ultimate')!.id; if (cls === 'sword') expect(free.slice(0, 2)).toEqual(['sw_dash', 'sw_wheel']);
    const ids = (a: Arena): unknown[] => a.sim.hero.slots.slice(2).map((s) => s?.skill); const a = new Arena(cls); a.sim.hero.slots.fill(null); for (const id of free) autoSlot(a.sim, [id]); expect(ids(a)).toEqual(free); autoSlot(a.sim, [ult]); expect(ids(a)).toEqual([...free.slice(0, 3), ult]);
    const b = new Arena(cls); b.sim.hero.slots.fill(null); autoSlot(b.sim, free); const s = b.sim.hero.slots; [s[2], s[3]] = [s[3]!, s[2]!]; const was = ids(b); autoSlot(b.sim, [ult]); expect(ids(b)).toEqual(was);
  }
});

it('按住鼠标走路：箱子、石碑挡在正前方也会自己绕过去，不会原地磨', () => {
  let n = 0; const bad: string[] = [];
  for (const seed of [154, 231]) { const sim = new Sim(new EventBus(), seed / 77); sim.debug.noSpawn = sim.debug.god = true; sim.newHero('sword'); sim.enterArea('huangci_village', seed); const g = sim.map.grid, p = sim.player;
    for (const o of sim.objects.filter((k) => (k.kind === 'chest' || k.kind === 'lore') && k.radius > 0)) for (let i = 0; i < 4; i++) for (const off of [0, 0.7]) {
      const u = (i * Math.PI) / 2, R = o.radius + 0.36, x = o.x + Math.sin(u) * R, z = o.z + Math.cos(u) * R, v = u + Math.PI + off, tx = o.x + Math.sin(v) * 6, tz = o.z + Math.cos(v) * 6; if (g.dist(x, z) < p.radius || g.dist(tx, tz) < 0.6) continue; const path = g.findPath(x, z, tx, tz, 0.5); if (!path?.length || Math.hypot(path.at(-1)!.x - tx, path.at(-1)!.z - tz) > 0.1) continue;
      let len = 0, lx = x, lz = z; for (const q of path) { len += Math.hypot(q.x - lx, q.z - lz); lx = q.x; lz = q.z; } if (len > 12) continue; p.teleport(x, z); sim.control.reset(); n++; let ok = false; for (let k = 0; k < 240 && !ok; k++) { sim.step({ ...emptyIntent(), smart: true, smartPressed: k === 0, aimX: tx, aimZ: tz }); ok = Math.hypot(p.x - tx, p.z - tz) < 0.8; } if (!ok) bad.push(`${seed} ${o.def} ${i} ${off}`);
    } }
  expect(n).toBeGreaterThan(40); expect(bad).toEqual([]);
});
