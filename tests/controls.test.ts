import { grantXp } from '../src/sim/hero';
import { MOMENTUM, xpNeed } from '../src/data/curves';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/events';
import type { ClassId } from '../src/data/types';
import { STOP } from '../src/data/curves';
import { DEFAULT_KEYS, DEFAULT_PAD, Input, rebind } from '../src/input/input';
import { loadSettings } from '../src/ui/settings';
import { autoSlot, cdOf, fitSlots, Hero, SLOT } from '../src/sim/hero';
import { DB } from '../src/data/registry';
import { emptyIntent, type Intent } from '../src/sim/player';
import { beginDash } from '../src/sim/actions';
import { setPower } from '../src/sim/powers';
import { Sim } from '../src/sim/sim';
import { Arena } from './helpers/arena';

const press = (a: Arena, o: Partial<Intent>): Intent => Object.assign(emptyIntent(), { aimX: a.ox, aimZ: a.oz + 3 }, o);
const slot = (i: number): boolean[] => [0, 1, 2, 3, 4].map((k) => k === i);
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
  for (const name of ['顿帧', '出招顿帧', '受击硬直']) it(`${name}中逐帧按闪避，当帧就闪`, () => { for (let k = 0; k < 8; k++) { const a = hurt(); STATES[name]!(a, 8); for (let i = 0; i < k; i++) a.sim.step(press(a, {})); a.sim.step(press(a, { dodge: true, moveX: 1 })); expect(a.p.action?.id, `第 ${k} 帧`).toBe('mo_charge'); const x = a.p.x; a.idle(3); expect(a.p.x).toBeGreaterThan(x + 0.2); } });
  it('位移中、闪避转好前按闪避：到时自动闪出', () => { const a = hurt(); STATES.位移中!(a, 0); let n = 0; a.bus.on('player:dodge', () => n++); a.sim.step(press(a, { dodge: true })); expect(n).toBe(0); a.idle(20); expect(n).toBe(1); const b = hurt(); let m = 0; b.bus.on('player:dodge', () => m++); const c = cdOf(b.sim, 'mo_charge'); c.charges = 0; c.t = 0.4; b.sim.step(press(b, { dodge: true })); b.idle(30); expect(m).toBe(1); });
});

describe('其余按键在顿帧、硬直、位移后照样生效', () => {
  for (const name of ['顿帧', '受击硬直', '位移中']) it(`${name}中逐帧按五个键`, () => {
    for (let s = 0; s < 5; s++) for (const k of [0, 2, 5, 7]) { const a = hurt(); a.sim.hero.momentum = 100; ['mo_fist', 'mo_quake', 'mo_iron', 'mo_drag', 'mo_charge'].forEach((id, i) => { a.sim.hero.slots[i] = { skill: id, rune: null }; }); a.refresh(); a.sim.addResource(a.p, 999); const cast: string[] = []; a.bus.on('skill:cast', (e) => { if (e.kind === 'player') cast.push(e.skill); }); STATES[name]!(a, 8); for (let i = 0; i < k; i++) a.sim.step(press(a, {})); a.sim.step(press(a, { pressed: slot(s) })); a.idle(26); expect(cast, `键 ${s} 第 ${k} 帧`).toEqual([a.sim.hero.slots[s]!.skill]); }
  });
  it('过场结束前一瞬按下的技能，结束后打得出', () => { const a = hurt(); a.sim.hero.slots[0] = { skill: 'mo_fist', rune: null }; a.sim.cine = { until: a.sim.time + 0.3 } as never; a.idle(12); a.sim.step(press(a, { pressed: slot(0) })); expect(a.p.action).toBeNull(); a.idle(10); expect(a.p.action?.id).toBe('mo_fist'); });
  it('顿帧里能走、能转身；交互不丢', () => { const a = hurt(); a.p.hitstop = 9; const x = a.p.x; for (let i = 0; i < 8; i++) a.sim.step(press(a, { moveX: 1 })); expect(a.p.hitstop).toBeGreaterThan(0); expect(a.p.x).toBeGreaterThan(x + 0.3); expect(a.p.facing).toBeGreaterThan(0.8);
    const b = hurt(); let n = 0; b.sim.objects = [{ id: 9001, kind: 'shrine', def: 'x', data: '', x: b.p.x + 1, z: b.p.z, radius: 0.4, used: false, label: '', life: 1 } as never]; b.sim.interact = () => { n++; }; b.p.hitstop = 8; b.sim.step(press(b, { interact: { kind: 'near', id: 0 } })); b.idle(10); expect(n).toBe(1); });
  it('交互键只触发提示写着的那一件：没提示就不触发，按下后旁边换了人也不改', () => {
    const ob = (id: number, x: number, z: number, radius: number): never => ({ id, kind: 'shrine', def: 'x', data: '', x, z, radius, used: false, label: String(id), life: 1 }) as never;
    for (const d of [0.5, 1.5, 2.4, 2.85, 2.95, 3.5, 3.9, 4.5]) for (const r of [0.4, 1]) { const a = hurt(), got: number[] = []; a.sim.objects = [ob(1, a.p.x + d, a.p.z, r), ob(2, a.p.x - d - 0.3, a.p.z, r)]; a.sim.interact = (i) => { got.push(i); }; const see = a.sim.atHand(); a.sim.step(press(a, { interact: { kind: 'near', id: 0 } })); a.idle(5); expect(got, `${d}米 半径${r}`).toEqual(see ? [see.id] : []); expect(!!see).toBe(d - r < 1.9); }
    const b = hurt(), got: number[] = []; b.sim.objects = [ob(1, b.p.x + 1.5, b.p.z, 0.4)]; b.sim.interact = (i) => { got.push(i); }; b.p.hitstop = 8; b.sim.step(press(b, { interact: { kind: 'near', id: 0 } })); b.sim.objects.push(ob(2, b.p.x + 0.8, b.p.z, 0.4)); b.idle(12); expect(got).toEqual([1]);
  });
});

it('密集重击时，任一秒内的顿帧不超过额度，且单次重击仍有分量', () => {
  const a = new Arena('monk', 0.01); a.sim.hero.slots[0] = { skill: 'mo_fist', rune: null }; for (let i = 0; i < 12; i++) a.dummy(((i % 4) - 1.5) * 0.7, 1.2 + (i >> 2) * 0.5); const log: number[] = []; let peak = 0;
  for (let i = 0; i < 600; i++) { const s = [0, 1][Math.floor(i / 20) % 2]!; a.sim.addResource(a.p, 99); a.sim.step(press(a, { held: slot(s) })); log.push(a.p.hitstop > 0 ? 1 : 0); peak = Math.max(peak, a.p.hitstop); }
  for (let i = 60; i < log.length; i++) expect(log.slice(i - 60, i).reduce((x, y) => x + y, 0)).toBeLessThanOrEqual(STOP.cap + STOP.rate); expect(peak).toBeGreaterThanOrEqual(5);
});

describe('输入层', () => {
  afterEach(() => vi.unstubAllGlobals());
  const make = () => { const on: Record<string, ((e: unknown) => void)[]> = {}; const add = (k: string, f: (e: unknown) => void): void => { (on[k] ??= []).push(f); }; const pad = { connected: true, id: '', axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) }; let usePad = false; vi.stubGlobal('addEventListener', add); vi.stubGlobal('innerWidth', 800); vi.stubGlobal('innerHeight', 600); vi.stubGlobal('document', { addEventListener: add, body: { dataset: {} } }); vi.stubGlobal('navigator', { getGamepads: () => (usePad ? [pad] : []) });
    const i = new Input({ addEventListener: add } as never, new EventBus()); return { i, pad, usePad: () => { usePad = true; }, key: (code: string, up = false) => { for (const f of on[up ? 'keyup' : 'keydown'] ?? []) f({ code, target: { tagName: 'BODY' }, preventDefault() {} }); }, take: () => i.take(0, 0, 0) }; };
  it('对白里交互键就是翻页键：键盘 E、手柄上改绑到哪颗都算；别的面板里 E 不顶事', () => {
    const m = make(), got: string[] = []; m.i.onUi = (v) => got.push(v); m.i.blocked = true; m.key('KeyE'); m.key('KeyE', true); expect(got).toEqual(['okUp']); got.length = 0; m.i.talking = () => true; for (const k of ['KeyE', 'Space', 'Enter']) { m.key(k); m.key(k, true); } expect(got).toEqual(['skip', 'okUp', 'skip', 'okUp', 'ok', 'okUp']);
    got.length = 0; m.usePad(); m.i.pad.interact = 1; m.i.poll(0.016); const hit = (b: number): void => { m.pad.buttons[b]!.pressed = true; m.i.poll(0.016); m.pad.buttons[b]!.pressed = false; m.i.poll(0.016); }; hit(1); hit(0); expect(got).toEqual(['skip', 'okUp', 'ok', 'okUp']); m.i.talking = () => false; got.length = 0; hit(1); expect(got).toEqual(['back']);
  });
  it('对白刚关、下一帧到来之前按下的键不丢；面板里按着的技能键不会漏出来', () => { const { i, key, take } = make(); i.blocked = true; i.poll(0.016); key('Digit1'); i.blocked = false; key('KeyQ'); key('Space'); i.poll(0.016); const t = take(); expect([t.potion, t.dodge, t.held[2], t.pressed[2]]).toEqual([true, true, false, false]); });
  it('按下到下一个 tick 之间隔了几帧也不丢；换区读条里按的陈年旧键不会落地就触发', () => { const { i, key, take } = make(); key('KeyQ'); for (let k = 0; k < 5; k++) i.poll(0.016); expect(take().potion).toBe(true); const now = vi.spyOn(performance, 'now'); now.mockReturnValue(1000); key('Space'); now.mockReturnValue(4000); expect(take().dodge).toBe(false); now.mockRestore(); });
  it('手柄五键：X Y B RT 各出各的，RB 只是身法，A 只管交互，LT 空着，R3 引路', () => {
    const { i, pad, usePad, take } = make(); usePad(); i.poll(0.016); const tap = (b: number): unknown => { pad.buttons[b] = { pressed: true, value: 1 }; i.poll(0.016); const t = take(); pad.buttons[b] = { pressed: false, value: 0 }; i.poll(0.016); take(); return [t.pressed.indexOf(true), t.dodge, t.interact?.kind ?? null, t.potion]; };
    expect([2, 3, 1, 7, 5, 0, 4, 6, 11].map(tap)).toEqual([[0, false, null, false], [1, false, null, false], [2, false, null, false], [3, false, null, false], [-1, true, null, false], [-1, false, 'near', false], [-1, false, null, true], [-1, false, null, false], [-1, false, null, false]]);
  });
  it('手柄 LB 与 Q 同一条路', () => { const { i, pad, usePad, take } = make(); usePad(); i.poll(0.016); pad.buttons[4] = { pressed: true, value: 1 }; i.poll(0.016); expect(take().potion).toBe(true); i.poll(0.016); expect(take().potion).toBe(false); });
});

for (const [cls, prim, core] of [['sword', 'sw_flow', 'sw_wave'], ['talisman', 'ta_fire', 'ta_chain'], ['monk', 'mo_fist', 'mo_quake']] as const)
  it(`连击中换招：中位不超过 60 毫秒，最多等到这一下落地 ${cls}`, () => {
    const wait: number[] = []; for (let k = 0; k < 40; k++) {
      const a = new Arena(cls); a.sim.hero.slots[0] = { skill: prim, rune: null }; a.sim.hero.slots[1] = { skill: core, rune: null }; for (let i = 0; i < 5; i++) a.dummy(i - 2, 1.8); let at = -1; a.bus.on('skill:cast', (e) => { if (e.skill === core && at < 0) at = a.sim.time; });
      const go = (o: Partial<Intent>): void => { a.sim.addResource(a.p, 999); a.sim.step(press(a, { held: slot(0), ...o })); }; for (let i = 0; i < 60 + k; i++) go({}); const t0 = a.sim.time; go({ pressed: slot(1) }); for (let i = 0; i < 40 && at < 0; i++) go({}); expect(at, `${cls} 第 ${k} 帧`).toBeGreaterThan(0); wait.push((at - t0) * 1000);
    }
    wait.sort((x, y) => x - y); expect(wait[20], cls).toBeLessThanOrEqual(60); expect(wait[39], cls).toBeLessThanOrEqual(cls === 'monk' ? 220 : 160);
  });

it('旧键位整套换成五键默认；五键版里自己改过的不动；改绑重复则对调', () => {
  const load = (d: object): ReturnType<typeof loadSettings> => { vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(d) }); const s = loadSettings(); vi.unstubAllGlobals(); return s; };
  const old = load({ padV: 2, pad: { primary: 2, core: 3, skill1: 1, skill2: 7, skill3: 6, skill4: 0, interact: 0, dodge: 5, potion: 4 }, keys: { ...DEFAULT_KEYS, skill1: ['Digit1'], skill2: ['Digit2'], potion: ['KeyG'] } }); expect(old.pad).toEqual(DEFAULT_PAD); expect(old.padV).toBe(3); expect([old.keys.guard, old.keys.ultimate, old.keys.potion]).toEqual([['Digit1'], ['Digit2'], ['KeyG']]); expect('skill1' in old.keys).toBe(false);
  const mine = { ...DEFAULT_PAD, guard: 6 }; expect(load({ padV: 3, pad: mine }).pad).toEqual(mine); const q = rebind(DEFAULT_PAD, 'dodge', 1); expect([q.dodge, q.guard]).toEqual([1, 5]);
});

it('每招只归一个键：升级把空键补上，已有招在用则不替换', () => {
  const pick = (h: Hero): unknown[] => h.slots.map((s) => s?.skill);
  for (const [cls, first] of [['sword', ['sw_flow', 'sw_wave', 'sw_wheel', 'sw_focus', 'sw_dash']], ['talisman', ['ta_fire', 'ta_chain', 'ta_doll', 'ta_rain', 'ta_blink']], ['monk', ['mo_fist', 'mo_quake', 'mo_iron', 'mo_drag', 'mo_charge']]] as const) {
    const a = new Arena(cls); a.sim.hero.slots.fill(null); const by = (lv: number): string[] => [...DB.skills.values()].filter((d) => d.cls === cls && d.unlock === lv).map((d) => d.id);
    autoSlot(a.sim, by(1)); expect(pick(a.sim.hero)).toEqual([first[0], first[1], cls === 'sword' ? first[2] : undefined, undefined, first[4]]); autoSlot(a.sim, by(3)); expect(a.sim.hero.slots[SLOT.guard]?.skill).toBe(first[2]); autoSlot(a.sim, by(6)); for (const l of [8, 10, 12, 16]) { expect(by(l)).toHaveLength(1); autoSlot(a.sim, by(l)); } expect(pick(a.sim.hero)).toEqual(first);
    for (const d of DB.skills.values()) expect(d.tags, d.id).toContain(d.category);
  }
});

it('六格旧档读进来：各招归位，同键留玩家排在前面的，没有的补最早学会的', () => {
  const h = new Hero(); h.cls = 'sword'; h.level = 30; h.runes = { sw_array: 'sw_array_a' }; (h.slots as unknown[]) = ['sw_flying', 'sw_rain', 'sw_array', 'sw_dash', 'sw_wheel', 'sw_heaven'].map((skill) => ({ skill, rune: null })); fitSlots(h); expect(h.slots).toEqual([['sw_flying', null], ['sw_rain', null], ['sw_array', 'sw_array_a'], ['sw_heaven', null], ['sw_dash', null]].map(([skill, rune]) => ({ skill, rune })));
  const l = new Hero(); l.cls = 'monk'; l.level = 4; (l.slots as unknown[]) = [{ skill: 'mo_fist', rune: null }, null, { skill: 'mo_roar', rune: null }, null, null, null]; fitSlots(l); expect(l.slots.map((s) => s?.skill)).toEqual(['mo_fist', 'mo_quake', 'mo_iron', undefined, 'mo_charge']);
});

describe('势', () => {
  const fight = (cls: ClassId, sec: number, mods: { stat: 'momentumGain'; value: number }[] = []): number[] => { const a = new Arena(cls); if (mods.length) setPower(a.p, 'x', { mods }); autoSlot(a.sim, [...DB.skills.values()].filter((d) => d.cls === cls).map((d) => d.id)); a.refresh(); for (let i = 0; i < 5; i++) a.dummy(i - 2, 1.8); const at: number[] = []; let t = 0, last = 0; for (let i = 0; i < sec * 60; i++) { t++; a.sim.addResource(a.p, 999); a.sim.step(press(a, { pressed: slot(a.sim.hero.momentum >= 100 ? SLOT.ultimate : -1), held: slot(i % 90 < 60 ? 0 : 1) })); if (a.p.action?.skill?.category === 'ultimate' && t - last > 60) { at.push((t - last) / 60); last = t; } } return at.slice(1); };
  it('装备再怎么叠，两次绝技之间至少 8 秒', () => { for (const cls of ['sword', 'talisman', 'monk'] as const) { const g = fight(cls, 60, [{ stat: 'momentumGain', value: 50 }]); expect(g.length, cls).toBeGreaterThan(2); expect(Math.min(...g), cls).toBeGreaterThanOrEqual(8); } });
  it('斩妖涨势，精英更多；刚学会绝技先送一半', () => {
    const a = new Arena('sword', 0.5, 5); a.sim.hero.slots[SLOT.ultimate] = null; a.sim.hero.level = 5; a.sim.hero.xp = 0; grantXp(a.sim, xpNeed(5)); expect(a.sim.hero.level).toBe(6); expect(a.sim.hero.slots[SLOT.ultimate]).toBeTruthy(); expect(a.sim.hero.momentum).toBe(MOMENTUM.gift);
    a.run(3); const by = (o: Parameters<Arena['dummy']>[2], skill = 'probe'): number => { const v = a.sim.hero.momentum; a.hit(a.dummy(0, 2, { life: 1, ...o }), { skill }); return a.sim.hero.momentum - v; }; expect(by({})).toBeCloseTo(MOMENTUM.kill); expect(by({ tier: 'blue' })).toBeCloseTo(MOMENTUM.elite); expect(by({}, 'sw_heaven')).toBe(0);
  });
  it('绝技自己打中不涨势；打空不涨；不足不放并说明', () => { const a = new Arena('sword'); const no: string[] = []; a.bus.on('skill:denied', (e) => no.push(e.reason)); a.sim.hero.slots[SLOT.ultimate] = { skill: 'sw_heaven', rune: 'sw_heaven_b' }; a.sim.hero.runes.sw_heaven = 'sw_heaven_b'; a.refresh(); a.dummy(0, 3); a.cast('sw_heaven', 0, 3); a.run(4); expect(a.sum('sw_heaven')).toBeGreaterThan(0); expect(a.sim.hero.momentum).toBe(0); a.sim.step(press(a, { pressed: slot(3) })); expect(no).toEqual(['momentum']); const b = new Arena('sword'); for (let i = 0; i < 6; i++) b.cast('sw_wave', 0, 3); expect(b.sim.hero.momentum).toBe(0); });
});

it('身法一次按键：一次闪避触发、起手即无敌、真的伤人', () => {
  for (const [cls, id] of [['sword', 'sw_dash'], ['talisman', 'ta_blink'], ['monk', 'mo_charge']] as const) { const a = new Arena(cls); let n = 0; a.bus.on('player:dodge', () => n++); const foe = a.dummy(0, 1.5), c = cdOf(a.sim, id); a.sim.step(press(a, { dodge: true })); expect(a.p.invuln, cls).toBeGreaterThan(0.1); a.run(1); expect([n, c.charges], cls).toEqual([1, 1]); expect(foe.life, cls).toBeLessThan(foe.maxLife); }
});

it('按住鼠标走路：箱子、石碑挡在正前方也会自己绕过去，不会原地磨', () => {
  let n = 0; const bad: string[] = [];
  for (const seed of [154, 231, 308]) { const sim = new Sim(new EventBus(), seed / 77); sim.debug.noSpawn = sim.debug.god = true; sim.newHero('sword'); sim.enterArea('huangci_village', seed); const g = sim.map.grid, p = sim.player;
    for (const o of sim.objects.filter((k) => (k.kind === 'chest' || k.kind === 'lore') && k.radius > 0)) for (let i = 0; i < 4; i++) for (const off of [0, 0.7]) {
      const u = (i * Math.PI) / 2, R = o.radius + 0.36, x = o.x + Math.sin(u) * R, z = o.z + Math.cos(u) * R, v = u + Math.PI + off, tx = o.x + Math.sin(v) * 6, tz = o.z + Math.cos(v) * 6; if (g.dist(x, z) < p.radius || g.dist(tx, tz) < 0.6) continue; const path = g.findPath(x, z, tx, tz, 0.5); if (!path?.length || Math.hypot(path.at(-1)!.x - tx, path.at(-1)!.z - tz) > 0.1) continue;
      let len = 0, lx = x, lz = z; for (const q of path) { len += Math.hypot(q.x - lx, q.z - lz); lx = q.x; lz = q.z; } if (len > 12) continue; p.teleport(x, z); sim.control.reset(); n++; let ok = false; for (let k = 0; k < 240 && !ok; k++) { sim.step({ ...emptyIntent(), smart: true, smartPressed: k === 0, aimX: tx, aimZ: tz }); ok = Math.hypot(p.x - tx, p.z - tz) < 0.8; } if (!ok) bad.push(`${seed} ${o.def} ${i} ${off}`);
    } }
  expect(n).toBeGreaterThan(40); expect(bad).toEqual([]);
});
