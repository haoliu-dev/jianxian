import { describe, expect, it } from 'vitest';
import type { ClassId } from '../src/data/types';
import type { Actor } from '../src/sim/actor';
import { castMonster } from '../src/sim/ai';
import { burning, canRush, rank } from '../src/sim/aim';
import { emptyIntent, type Intent } from '../src/sim/player';
import { Arena } from './helpers/arena';

const slot = (i: number): boolean[] => [0, 1, 2, 3, 4].map((k) => k === i);
/** 手柄：朝 dir 指着(不推摇杆时即面朝方向) */
const pad = (a: Arena, o: Partial<Intent> = {}, dir = a.p.facing): Intent => Object.assign(emptyIntent(), { assist: true, aimX: a.p.x + Math.sin(dir) * 7, aimZ: a.p.z + Math.cos(dir) * 7 }, o);
const go = (a: Arena, n: number, o: Partial<Intent>, dir?: number): void => { for (let i = 0; i < n; i++) { a.sim.addResource(a.p, 999); a.sim.step(pad(a, o, dir)); } };
const make = (cls: ClassId, prim: string, core?: string): Arena => { const a = new Arena(cls); a.sim.hero.slots[0] = { skill: prim, rune: null }; if (core) a.sim.hero.slots[1] = { skill: core, rune: null }; a.refresh(); return a; };
const gap = (a: Arena, t: Actor): number => Math.hypot(t.x - a.p.x, t.z - a.p.z) - t.radius;
const circle = (a: Arena, src: Actor, x: number, z: number, r = 1.5): void => { a.sim.telegraphs.push({ id: 1, shape: { kind: 'circle', r }, x: a.ox + x, z: a.oz + z, dir: 0, t: 0, time: 9, src, skill: 'x', lethal: false, quiet: false, follow: false, forward: 0, dead: false }); };

describe('近战冲近', () => {
  for (const [cls, prim, core] of [['sword', 'sw_flow', undefined], ['monk', 'mo_fist', 'mo_sweep']] as const) for (const s of core ? [0, 1] : [0]) it(`${s ? core : prim}：五米外按一下，冲过去打中，四分之一秒内落地`, () => {
    const a = make(cls, prim, core), t = a.dummy(3.5, 3.5), t0 = a.sim.time; go(a, 1, { pressed: slot(s) }); expect(a.p.action?.rush).toBeTruthy(); let hit = 0; a.bus.on('hit', (e) => { if (e.target === t.id && !hit) hit = a.sim.time; }); go(a, 40, {}); expect(hit).toBeGreaterThan(0); expect(hit - t0).toBeLessThan(0.45); expect(gap(a, t)).toBeLessThan(2);
  });
  it('够得着就不冲；六米开外也不冲，照原样朝它挥', () => {
    const a = make('sword', 'sw_flow'); a.dummy(0, 2.6); go(a, 1, { pressed: slot(0) }); expect(a.p.action?.rush).toBeFalsy(); const b = make('sword', 'sw_flow'); b.dummy(0, 9.5); go(b, 1, { pressed: slot(0) }); expect(b.p.action?.id).toBe('sw_flow'); expect(b.p.action?.rush).toBeFalsy(); go(b, 30, {}); expect(b.p.z - b.oz).toBeLessThan(1.2);
  });
  it('冲的路上不无敌，身法随时能打断，方向只听摇杆', () => {
    const a = make('sword', 'sw_flow'); a.dummy(0, 5.5, { tier: 'miniboss' }); go(a, 3, { held: slot(0) }); expect(a.p.action?.rush).toBeTruthy(); expect(a.p.invuln).toBeLessThanOrEqual(0); const x = a.p.x; go(a, 1, { held: slot(0), dodge: true, moveX: -1 }, -Math.PI / 2); expect(a.p.action?.id).toBe('sw_dash'); go(a, 12, {}); expect(a.p.x).toBeLessThan(x - 2);
  });
  it('不冲进亮着的红圈；自己已在圈里时可以冲出来', () => {
    const a = make('sword', 'sw_flow'), t = a.dummy(0, 5); circle(a, t, 0, 4); go(a, 1, { pressed: slot(0) }); expect(a.p.action?.id).toBe('sw_flow'); expect(a.p.action?.rush).toBeFalsy(); const b = make('sword', 'sw_flow'), u = b.dummy(0, 5.5); circle(b, u, 0, 0); expect(canRush(b.sim, b.p, u)).toBe(true);
  });
  it('冲到一半前面亮起红圈：立刻站住，当场能走能闪；玩家自己往圈里推，照走', () => {
    const start = (): Arena => { const a = make('monk', 'mo_fist'), t = a.dummy(0, 6); go(a, 1, { pressed: slot(0) }); go(a, 2, {}); expect(a.p.action?.rush).toBeTruthy(); circle(a, t, 0, 4.4, 1.6); go(a, 1, {}); expect(a.p.action).toBeNull(); return a; };
    const a = start(), z = a.p.z; go(a, 10, {}); expect(a.p.z).toBeCloseTo(z, 1); expect(z - a.oz).toBeLessThan(2.4); go(a, 30, { moveX: 1 }, Math.PI / 2); expect(a.p.x - a.ox).toBeGreaterThan(1.5); const b = start(); go(b, 1, { dodge: true, moveX: -1 }, -Math.PI / 2); expect(b.p.action?.id).toBe('mo_charge'); const c = start(); go(c, 40, { moveZ: 1 }, 0); expect(burning(c.sim, c.p.x, c.p.z)).toBe(true);
  });
  for (const [who, tier, sk, cn] of [['boss_corpse_immortal', 'boss', 'ge_staff_swing2', '葛玄同「点名」第二下'], ['boss_wuxiang', 'boss', 'wx_palm_back', '无相「赐座」回手'], ['mb_bamboo', 'miniboss', 'king_sweep_back', '竹王「扫山」回手']] as const) it(`${cn}：两下之间的空档起冲，圈一亮就停在外头`, () => {
    for (const cls of ['sword', 'monk'] as const) for (const lag of [1, 3, 5]) { const a = make(cls, cls === 'sword' ? 'sw_flow' : 'mo_fist'), b = a.sim.spawnMonster(who, a.ox, a.oz + (who === 'boss_corpse_immortal' ? 6.8 : 7.6), { tier, level: 60 }); b.stats.setBase('maxLife', 1e12); b.life = b.maxLife; go(a, 3, {}); /* 登场运镜跳过 */ a.sim.cine = null; b.spawnT = b.invuln = 0; b.ai!.mode = 'chase'; b.facing = Math.PI; go(a, lag, { held: slot(0) }); expect(a.p.action?.rush, cls).toBeTruthy();
      castMonster(a.sim, b, b.def!.skills.find((s) => s.id === sk)!, a.p); go(a, 1, { held: slot(0) }); expect(a.p.action?.rush, `${cls} ${lag}`).toBeFalsy(); expect(burning(a.sim, a.p.x, a.p.z), `${cls} ${lag}`).toBe(false); for (let i = 0; i < 24 && !burning(a.sim, a.p.x, a.p.z); i++) { const x = a.p.x, z = a.p.z; go(a, 1, { held: slot(0) }); expect(a.p.action?.rush).toBeFalsy(); /* 自己迈的步，不落进圈，也不落进他正要踏到的地方 */ if (Math.hypot(a.p.x - x, a.p.z - z) > 0.01) expect(burning(a.sim, a.p.x, a.p.z, true), `${cls} ${lag} ${i}`).toBe(false); } }
  });
  for (const [who, tier] of [['boss_corpse_immortal', 'boss'], ['boss_nine_infant', 'boss'], ['boss_wuxiang', 'boss'], ['mb_bamboo', 'miniboss'], ['mb_bandit', 'miniboss']] as const) it(`${who}：登场完，头目真的在动，隔着几米按普攻照样冲上去打中`, () => {
    const a = make('sword', 'sw_flow'), s = a.sim; a.p.stats.setBase('maxLife', 1e9); a.p.life = a.p.maxLife; const b = s.spawnMonster(who, a.ox, a.oz + 9, { tier, level: 60 }); b.stats.setBase('maxLife', 1e12); b.life = b.maxLife; s.debug.freezeAI = false; let n = 0; while ((s.cine || b.spawnT > 0 || b.invuln > 0 || b.hidden || b.ai!.mode === 'idle' || b.ai!.mode === 'ambush') && n++ < 900) { go(a, 1, {}); if (n % 60 === 0 && b.ai!.mode === 'idle') s.wake(b); }
    let rushed = 0, hit = 0; a.bus.on('hit', (e) => { if (e.byPlayer) hit++; }); for (let i = 0; i < 900 && !(rushed && hit); i++) { if (!a.p.action && i % 60 === 0) a.p.teleport(b.x, b.z - b.radius - 4.5); go(a, 1, { held: slot(0) }, Math.atan2(b.x - a.p.x, b.z - a.p.z)); if (a.p.action?.rush) rushed++; } expect(rushed).toBeGreaterThan(0); expect(hit).toBeGreaterThan(0);
  });
  for (const [cls, prim, core, i] of [['sword', 'sw_flow', undefined, 0], ['monk', 'mo_fist', undefined, 0], ['monk', 'mo_fist', 'mo_sweep', 1]] as const) it(`手柄 ${core ?? prim}：冲到一半反推摇杆，当帧站住并往回走，按着攻击也一样；灵力不白花`, () => {
    for (const hold of [false, true]) { const a = make(cls, prim, core); a.dummy(0, 6.2); a.sim.addResource(a.p, 999); const res = a.p.resource; const st = (o: Partial<Intent>, d = 0): void => a.sim.step(pad(a, o, d)); st({ pressed: slot(i), held: slot(i) }); for (let k = 0; k < 4; k++) st({ held: slot(i) }); expect(a.p.action?.rush).toBeTruthy(); const z = a.p.z; st({ moveZ: -1, held: hold ? slot(i) : slot(9) }, Math.PI); expect(a.p.action).toBeNull(); expect(a.p.z).toBeLessThanOrEqual(z); if (i) expect(a.p.resource).toBeGreaterThan(res - 3); for (let k = 0; k < 8; k++) st({ moveZ: -1, held: hold ? slot(i) : slot(9) }, Math.PI); expect(z - a.p.z).toBeGreaterThan(0.4); }
  });
  it('手柄 符修：远程招从不冲近，反推摇杆也不会朝怪挪', () => {
    const a = make('talisman', 'ta_fire'), t = a.dummy(0, 6.2); go(a, 5, { held: slot(0) }, 0); expect(a.p.action?.target).toBe(t.id); expect(a.p.action?.rush).toBeFalsy(); const z = a.p.z; go(a, 40, { moveZ: -1 }, Math.PI); expect(a.p.z).toBeLessThan(z - 0.5);
  });
  it('键鼠：冲到一半按住反方向键，当帧站住往回走；按着不放攻击也不会又冲回去', () => {
    const a = make('sword', 'sw_flow'), t = a.dummy(0, 6.2), st = (o: Partial<Intent>): void => a.sim.step(Object.assign(emptyIntent(), { aimX: t.x, aimZ: t.z, hover: t.id }, o)); st({ pressed: slot(0), held: slot(0) }); for (let k = 0; k < 4; k++) st({ held: slot(0) }); expect(a.p.action?.rush).toBeTruthy(); const z = a.p.z; st({ held: slot(0), moveZ: -1 }); expect(a.p.action).toBeNull(); for (let k = 0; k < 60; k++) { st({ held: slot(0), moveZ: -1 }); expect(a.p.action?.rush).toBeFalsy(); } expect(a.p.z).toBeLessThan(z);
  });
  it('摇杆抖一下、往旁边带一点，冲近不断', () => {
    for (const [moveX, moveZ] of [[0, -0.2], [0.25, -0.2], [0.9, 0.1], [-0.6, 0.6], [0.98, -0.05]] as const) { const a = make('monk', 'mo_fist'), t = a.dummy(0, 6.2); let hit = 0; a.bus.on('hit', (e) => { if (e.target === t.id) hit++; }); go(a, 3, { held: slot(0) }, 0); expect(a.p.action?.rush).toBeTruthy(); go(a, 2, { held: slot(0), moveX, moveZ }, 0); expect(a.p.action?.rush, `${moveX},${moveZ}`).toBeTruthy(); go(a, 25, {}, 0); expect(hit).toBeGreaterThan(0); }
  });
  it('小怪轻击不画圈，不拦着冲近', () => { const a = make('sword', 'sw_flow'), t = a.dummy(0, 5); circle(a, t, 0, 4); a.sim.telegraphs[0]!.quiet = true; expect(canRush(a.sim, a.p, t)).toBe(true); });
  it('隔着墙、隔着箱子不冲', () => { const a = make('sword', 'sw_flow'), t = a.dummy(0, 5); a.sim.map.grid.clear = () => false; expect(canRush(a.sim, a.p, t)).toBe(false); a.sim.map.grid.clear = () => true; expect(canRush(a.sim, a.p, t)).toBe(true); a.sim.objects = [{ id: 9001, kind: 'chest', def: 'x', data: '', x: a.p.x, z: a.p.z + 2.5, radius: 0.6, used: false, label: '', life: 1 } as never]; expect(canRush(a.sim, a.p, t)).toBe(false); });
  it('路上有怪挡着：停在它跟前先打它，不把它推开', () => { const a = make('sword', 'sw_flow'); a.dummy(0, 7, { tier: 'miniboss' }); const m = a.dummy(0, 4.4); const z = m.z; go(a, 1, { pressed: slot(0) }); expect(a.sim.byId.get(a.p.action!.target)!.tier).toBe('miniboss'); go(a, 12, {}); expect(a.p.action?.rush).toBeFalsy(); expect(a.p.z).toBeLessThan(z); expect(Math.abs(m.x - a.ox)).toBeLessThan(0.3); });
  it('冲近不打断连段：第二下仍是第二式', () => { const a = make('sword', 'sw_flow'); a.dummy(0, 2, { life: 1 }); a.dummy(0, 6); const st: number[] = []; a.bus.on('skill:cast', (e) => { if (e.skill === 'sw_flow') st.push(e.stage); }); go(a, 40, { held: slot(0) }); expect(st.slice(0, 2)).toEqual([0, 1]); });
});

describe('先打谁', () => {
  it('按住普攻，目标一死马上接下一个，中间不空挥', () => { const a = make('sword', 'sw_flow'); for (const [x, z] of [[0, 2], [4, 3], [-3, 5], [0, 7]] as const) a.dummy(x, z, { life: 1 }); let empty = 0; a.bus.on('skill:cast', (e) => { if (e.skill === 'sw_flow' && !a.p.action?.target) empty++; }); let t = 0; while (a.sim.actors.some((q) => q.kind === 'monster' && !q.dead) && t++ < 240) go(a, 1, { held: slot(0) }); expect(t).toBeLessThan(150); expect(empty).toBe(0); });
  it('眼前够得着的先打，都够不着才找最强的', () => { const a = make('sword', 'sw_flow'), m = a.dummy(0, 2.2), b = a.dummy(0, -6, { tier: 'miniboss' }); go(a, 1, { pressed: slot(0) }); expect(a.p.action?.target).toBe(m.id); const c = make('sword', 'sw_flow'); c.dummy(0, 5); const B = c.dummy(5.5, 0, { tier: 'miniboss' }); c.dummy(-4.5, 0, { tier: 'blue' }); go(c, 1, { pressed: slot(0) }); expect(c.p.action?.target).toBe(B.id); expect(b.dead).toBe(false); });
  it('正在打的不乱换：旁边走来更强的，也先把手上这个打完', () => { const a = make('monk', 'mo_fist'), m = a.dummy(0, 2); go(a, 20, { held: slot(0) }); const b = a.dummy(-2, 0.5, { tier: 'blue' }); go(a, 30, { held: slot(0) }); expect(a.p.action?.target).toBe(m.id); expect(a.sim.control.mark).toBe(m.id); a.sim.kill(m, a.p, { element: 'physical', dir: 0 } as never, 0, 0); go(a, 40, { held: slot(0) }); expect(a.sim.control.mark).toBe(b.id); });
  it('同级先近的、残血的', () => { const a = make('sword', 'sw_flow'); a.dummy(-4.2, 0); const h = a.dummy(4.2, 0); h.life = h.maxLife * 0.1; go(a, 1, { pressed: slot(0) }); expect(a.p.action?.target).toBe(h.id); });
  it('远程：已经朝着的先打；没朝着谁就转向最强的；隔墙的不选', () => {
    const a = make('talisman', 'ta_fire'), f = a.dummy(0, 8); a.dummy(0, -8, { tier: 'miniboss' }); go(a, 1, { pressed: slot(0) }); expect(a.p.action?.target).toBe(f.id); const b = make('talisman', 'ta_fire'); b.dummy(-7, -2); const B = b.dummy(0, -8, { tier: 'miniboss' }); go(b, 1, { pressed: slot(0) }); expect(b.p.action?.target).toBe(B.id); expect(Math.abs(b.p.facing)).toBeGreaterThan(3);
    const c = make('talisman', 'ta_fire'); c.dummy(0, 8); c.sim.map.grid.clear = () => false; go(c, 1, { pressed: slot(0) }); expect(c.p.action?.target).toBe(0);
  });
  it('蛊母有头护着：先打断颈和头，再打她；头围攻不挡她露破绽', () => { const a = make('sword', 'sw_flow'), b = a.dummy(0, 5, { tier: 'miniboss' }), h = a.dummy(3, 4); h.owner = b.id; expect(rank(a.sim, b)).toBeGreaterThan(rank(a.sim, h)); a.sim.addStatus(b, b, 'nine_guard', 9); expect(rank(a.sim, h)).toBeGreaterThan(rank(a.sim, b)); go(a, 1, { pressed: slot(0) }); expect(a.p.action?.target).toBe(h.id); });
  it('围攻护送之人的怪，先于别的杂兵与精英', () => { const a = make('sword', 'sw_flow'), v = a.dummy(9, 9), foe = a.dummy(-4, 3), el = a.dummy(3, 3, { tier: 'blue' }); Object.assign(v, { good: true, def: { ...v.def, id: 'npc:x' } }); foe.ai!.target = v.id; foe.ai!.mode = 'chase'; expect(rank(a.sim, foe)).toBeGreaterThan(rank(a.sim, el)); });
  it('正对着竹障、近旁没怪：这一下砍竹子，不扭头去追', () => { const a = make('sword', 'sw_flow'); a.dummy(-5, 0); const o = { id: 9001, kind: 'breakable', def: 'bamboo_wall', data: '', x: a.p.x, z: a.p.z + 1.6, radius: 0.5, used: false, label: '', life: 9 } as never; a.sim.objects = [o]; a.sim.map.walls = new Map([[9001, true]]) as never; go(a, 1, { pressed: slot(0) }, 0); expect(a.p.action?.target).toBe(0); expect(Math.abs(a.p.facing)).toBeLessThan(0.1); });
});

describe('方向盘在玩家手里', () => {
  it('推着摇杆往外走时出招，不被身后的头目拽回去', () => { const a = make('monk', 'mo_fist'); a.dummy(0, -4, { tier: 'miniboss' }); go(a, 60, { held: slot(0), moveZ: 1 }, 0); expect(a.p.z).toBeGreaterThan(a.oz); expect(Math.abs(a.p.facing)).toBeLessThan(0.1); });
  it('推向某边：先打那边的，哪怕另一边更强', () => { const a = make('sword', 'sw_flow'), t = a.dummy(5, 0); a.dummy(-4, 0, { tier: 'miniboss' }); go(a, 1, { pressed: slot(0), moveX: 1 }, Math.PI / 2); expect(a.p.action?.target).toBe(t.id); });
  it('远程边退边打：推的那边没人，才照打身后的', () => { const a = make('talisman', 'ta_fire'), t = a.dummy(0, 7); go(a, 1, { pressed: slot(0), moveZ: -1 }, Math.PI); expect(a.p.action?.target).toBe(t.id); });
  it('右摇杆指着谁就打谁', () => { const a = make('talisman', 'ta_fire'); a.dummy(0, 6, { tier: 'miniboss' }); const t = a.dummy(6, 0); go(a, 1, { pressed: slot(0), aimed: true }, Math.PI / 2); expect(a.p.action?.target).toBe(t.id); go(a, 40, {}); go(a, 1, { pressed: slot(0), aimed: true }, -Math.PI / 2); expect(a.p.action?.target).toBe(0); });
  it('键鼠：光标指空处就朝空处挥，不去找最强的；光标贴着怪才冲', () => {
    const at = (a: Arena, x: number, z: number, o: Partial<Intent> = {}): void => a.sim.step(Object.assign(emptyIntent(), { aimX: a.ox + x, aimZ: a.oz + z, pressed: slot(0) }, o));
    const a = make('sword', 'sw_flow'); a.dummy(-4, 0, { tier: 'miniboss' }); at(a, 3, 3); expect(a.p.action?.target).toBe(0); expect(a.p.facing).toBeCloseTo(Math.PI / 4, 2); const b = make('sword', 'sw_flow'), t = b.dummy(-4.5, 0); at(b, -4.3, 0.2); expect(b.p.action?.target).toBe(t.id); expect(b.p.action?.rush).toBeTruthy();
    const c = make('sword', 'sw_flow'), h = c.dummy(0, 5.5); at(c, 0, 5.5, { hover: h.id }); expect(c.p.action?.rush).toBeTruthy(); const d = make('talisman', 'ta_fire'); d.dummy(0, -8); at(d, 0, 8); expect(d.p.action?.target).toBe(0);
  });
  it('四周没怪：朝面向处照常挥，原地不多走', () => { const a = make('sword', 'sw_flow'); go(a, 1, { pressed: slot(0) }, 1); go(a, 25, {}); expect(Math.hypot(a.p.x - a.ox, a.p.z - a.oz)).toBeLessThan(1.1); expect(a.p.facing).toBeCloseTo(1, 1); });
  it('起手时目标倒下，当场转向旁边那个', () => { const a = make('monk', 'mo_fist'), m = a.dummy(0, 2), n = a.dummy(2, 0); go(a, 2, { pressed: slot(0) }); expect(a.p.action?.target).toBe(m.id); a.sim.kill(m, a.p, { element: 'physical', dir: 0 } as never, 0, 0); go(a, 1, {}); expect(a.p.action?.target).toBe(n.id); let got = false; a.bus.on('hit', (e) => { got ||= e.target === n.id; }); go(a, 15, {}); expect(got).toBe(true); });
});
