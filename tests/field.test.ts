import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { emptyIntent } from '../src/sim/player';
import { Sim, type WorldObject } from '../src/sim/sim';
import { isWard } from '../src/ui/ally';

const make = (area: string, spawn = false): Sim => { const sim = new Sim(new EventBus(), 7); sim.debug.noSpawn = !spawn; sim.newHero('sword'); sim.enterArea(area, 7); if (spawn) sim.actors = sim.actors.filter((a) => a === sim.player); sim.debug.god = true; return sim; };
const smash = (sim: Sim, o: WorldObject, dir = 0): void => { for (let i = 0; i < 12 && !o.used; i++) sim.hitObjects(o.x, o.z, (k) => k === o, dir); };
const run = (sim: Sim, t: number): void => { for (let i = 0; i < t * 60; i++) sim.step(emptyIntent()); };

describe('场地特色', () => {
  it('血竹海：竹障斩断才通，倒下时砸伤砸晕身后的妖怪', () => {
    const sim = make('xuezhu_sea'), o = sim.objects.find((k) => k.def === 'bam_cut')!; expect(sim.map.grid.dist(o.x, o.z)).toBeLessThanOrEqual(0);
    sim.player.x = o.x - Math.sin(o.dir) * 2; sim.player.z = o.z - Math.cos(o.dir) * 2; const foe = sim.spawnMonster('mushroom_spirit', o.x + Math.sin(o.dir) * 3, o.z + Math.cos(o.dir) * 3, { level: 20, tier: 'trash' }), life = foe.life; smash(sim, o, o.dir);
    expect(o.used).toBe(true); expect(sim.map.grid.dist(o.x, o.z)).toBeGreaterThan(0.3); run(sim, 0.6); expect(foe.life).toBeLessThan(life * 0.6);
  });
  it('沉水幽都：蹚水拖慢脚步，踏上莲叶反而更快', () => {
    const sim = make('chenshui_city', true), p = sim.player, pad = sim.map.pads.find((q) => sim.map.water(q.x + 1.9, q.z))!; expect(pad).toBeTruthy();
    p.x = pad.x; p.z = pad.z; run(sim, 0.3); expect(p.status('lotus_step')).toBeTruthy(); const m = sim.map; let w: [number, number] | null = null; for (let x = -60; x < 60 && !w; x += 2) for (let z = -90; z < 90 && !w; z += 2) if (m.water(x, z) && m.grid.dist(x, z) > 1 && m.pads.every((q) => Math.hypot(q.x - x, q.z - z) > 3)) w = [x, z];
    p.x = w![0]; p.z = w![1]; run(sim, 5.6); expect(p.status('wading')).toBeTruthy(); expect(p.status('lotus_step')).toBeFalsy();
  });
  it('蛊母巢：打翻油灯泼出一地火', () => { const sim = make('gumu_nest'), o = sim.objects.find((k) => k.def === 'oil_lantern')!; sim.player.x = o.x + 2; sim.player.z = o.z; const n = sim.zones.length; smash(sim, o); run(sim, 0.1); expect(sim.zones.length).toBeGreaterThan(n); });
  it('断天雪岭：重招三下砸裂冰面，妖怪落水去大半血并冻住；自己站上头只掉一截血回到岸上', () => {
    const sim = make('duantian_ridge', true), h = sim.map.hazards.find((k) => k.kind === 'ice')!, p = sim.player; expect(h).toBeTruthy(); p.x = h.x + h.r + 1.2; p.z = h.z; run(sim, 0.3);
    const foe = sim.spawnMonster('bandit_blade', h.x, h.z, { level: 33, tier: 'trash' }), life = foe.life; for (let i = 0; i < 3; i++) { sim.hitObjects(h.x, h.z, () => true, 0); run(sim, 0.2); } expect(h.st).toBe(1); sim.addStatus(foe, foe, 'dizzy', 3); foe.x = h.x; foe.z = h.z; run(sim, 1.2); expect(h.st).toBe(2); expect(foe.life).toBeLessThan(life * 0.4);
    sim.debug.god = false; p.invuln = 0; p.x = h.x; p.z = h.z; const hp = p.life; run(sim, 0.2); expect(p.dead).toBe(false); expect(p.life).toBeLessThan(hp); expect(p.life).toBeGreaterThan(hp * 0.8); expect(Math.hypot(p.x - h.x, p.z - h.z)).toBeGreaterThan(h.r * 0.9); sim.debug.god = true; foe.life = 0; foe.dead = true; run(sim, 9.2); expect(h.st).toBe(0);
  });
  it('崩坏天宫：橙台踩上就坠，掉下去扣血回台、绝不判死；没栏杆的台沿把小怪打飞就没了', () => {
    const sim = make('tiangong_ruin', true), h = sim.map.hazards.find((k) => k.kind === 'lift')!, p = sim.player; sim.debug.god = false; p.life = 5; p.x = h.x; p.z = h.z; run(sim, 0.4); expect(h.st).toBe(1); p.x = h.x; p.z = h.z; run(sim, 0.8); expect(p.dead).toBe(false); expect(p.life).toBeGreaterThanOrEqual(1); expect(Math.hypot(p.x - h.x, p.z - h.z)).toBeGreaterThan(1.4);
    const m = sim.map, d = m.decks[0]!; let a = 0; for (; a < 6.28; a += 0.1) if (m.height(d.x + Math.sin(a) * (d.hx + 1.6), d.z + Math.cos(a) * (d.hx + 1.6)) < -3) break; p.x = d.x; p.z = d.z; const at = (tier: 'trash' | 'blue') => { const f = sim.spawnMonster('bandit_blade', d.x + Math.sin(a) * (d.hx - 1), d.z + Math.cos(a) * (d.hx - 1), { level: 38, tier }); f.kx = Math.sin(a) * 11; f.kz = Math.cos(a) * 11; run(sim, 0.4); return f; };
    expect(at('trash').dead).toBe(true); const e = at('blue'); expect(e.dead).toBe(false); expect(e.life).toBeLessThan(e.maxLife); expect(m.grid.dist(e.x, e.z)).toBeGreaterThan(0);
  });
  it('石台在碎：脚下先抖后坠，站着不走会掉一截血、回到坑外，留在上头的小怪就没了，过后浮回来不留坑', () => {
    const sim = make('tiangong_ruin', true), p = sim.player, d = sim.map.decks[0]!, H = sim.map.hazards.length, f = sim.world.field.perils; for (const a of [...sim.actors]) if (a !== p) sim.despawn(a); p.x = d.x; p.z = d.z; run(sim, 0.3); expect(f.crumble(p.x, p.z)).toBe(true); expect(f.crumble(p.x, p.z)).toBe(false); const h = sim.map.hazards.at(-1)!;
    const foe = sim.spawnMonster('bandit_blade', h.x + 1, h.z, { level: 38, tier: 'trash' }); run(sim, 0.9); expect(foe.dead).toBe(false); run(sim, 0.5); expect(foe.dead).toBe(true); expect(Math.hypot(p.x - h.x, p.z - h.z)).toBeGreaterThan(h.r); run(sim, 4.5); expect(sim.map.hazards.length).toBe(H);
    sim.debug.god = false; p.invuln = 0; p.x = d.x; p.z = d.z; run(sim, 0.3); const L = p.life; expect(f.crumble(p.x, p.z)).toBe(true); run(sim, 1.3); expect(p.life).toBeLessThan(L * 0.95); expect(p.life).toBeGreaterThan(L * 0.8);
  });
  it('司命殿：走近熄灯就点亮，越点越强；斩断垂天金锁砸翻底下的', () => {
    const sim = make('siming_hall', true), p = sim.player, L = sim.objects.filter((o) => o.def === 'fate_lamp_off'); expect(L.length).toBeGreaterThanOrEqual(9); p.life = p.maxLife * 0.5; for (const o of L.slice(0, 2)) { p.x = o.x; p.z = o.z + 2; run(sim, 0.3); expect(o.def).toBe('fate_lamp'); } expect(p.status('lamp_fire')?.stacks).toBe(2); expect(p.life).toBeGreaterThan(p.maxLife * 0.7);
    const c = sim.objects.find((o) => o.def === 'fate_chain')!; p.x = c.x; p.z = c.z + 3; const foe = sim.spawnMonster('bandit_blade', c.x + 1.5, c.z, { level: 44, tier: 'trash' }), life = foe.life; smash(sim, c); run(sim, 0.6); expect(foe.life).toBeLessThan(life * 0.6);
  });
});
describe('左键走路', () => {
  const walk = (hold: number): number => { const sim = make('qixia_town'), p = sim.player; for (let i = 0; i < hold * 60; i++) sim.step({ ...emptyIntent(), smart: true, smartPressed: i === 0, aimX: p.x, aimZ: p.z - 6 }); run(sim, 0.1); const x = p.x, z = p.z; run(sim, 1.5); return Math.hypot(p.x - x, p.z - z); };
  it('按住松手即停，单击走到点', () => { expect(walk(0.5)).toBeLessThan(0.1); expect(walk(0.06)).toBeGreaterThan(2); });
  it('切走窗口立刻站住', () => { const sim = make('qixia_town'), p = sim.player; sim.step({ ...emptyIntent(), smart: true, smartPressed: true, aimX: p.x, aimZ: p.z - 6 }); run(sim, 0.2); sim.step({ ...emptyIntent(), halt: true }); run(sim, 0.1); const z = p.z; run(sim, 1); expect(Math.abs(p.z - z)).toBeLessThan(0.05); });
});
describe('封门', () => {
  it('古墓：任务只指走得到的陶俑，不会指到门后头', () => {
    for (const seed of [2, 9, 21]) { const sim = new Sim(new EventBus(), seed); sim.newHero('sword'); sim.hero.quests = { m1_1: { step: 9, progress: 0, done: true }, m1_2: { step: 9, progress: 0, done: true }, m1_3: { step: 2, progress: 0, done: false } } as never; sim.enterArea('zhenhun_tomb', seed); sim.debug.god = true; run(sim, 7);
      const t = sim.world.q.target('m1_3'); expect(t, String(seed)).toBeTruthy(); const p = sim.map.grid.findPath(sim.player.x, sim.player.z, t!.x, t!.z, 0.3, 900000)!; const e = p[p.length - 1]!; expect(Math.hypot(e.x - t!.x, e.z - t!.z), String(seed)).toBeLessThan(2.5); }
  });
});
describe('评审 A：不空跑', () => {
  it('引魂灯路过即亮，撞上精英先记还魂点', () => {
    const sim = new Sim(new EventBus(), 7); sim.newHero('sword'); sim.enterArea('qingming_road', 7); sim.debug.god = true; const o = sim.objects.find((k) => k.kind === 'checkpoint')!; sim.actors = [sim.player]; sim.player.x = o.x + 3; sim.player.z = o.z; run(sim, 0.4); expect(o.used).toBe(true); expect(sim.checkpoint.x).toBeCloseTo(o.x, 1);
    const p = sim.player, q = sim.map.grid.nearest(p.x + 30, p.z - 30, 1, 30)!; p.x = q.x; p.z = q.z; sim.combatT = 0; run(sim, 0.4); const e = sim.spawnMonster('bandit_blade', p.x + 4, p.z, { tier: 'blue' }); e.ai!.mode = 'chase' as never; run(sim, 0.6); expect(Math.hypot(sim.checkpoint.x - q.x, sim.checkpoint.z - q.z)).toBeLessThan(8);
  });
  it('搬财小鬼甩不掉人：站着不动它也只在十几步外张望', () => {
    const sim = make('qingming_road'), P = sim.player; sim.debug.noSpawn = false; const e = sim.world.ev.put(DB.events.get('ev_thief')!, P.x, P.z); run(sim, 20); expect(e.state).toBe('on'); expect(Math.hypot(e.unit!.x - P.x, e.unit!.z - P.z)).toBeLessThan(18);
  });
  const bell = () => {
    const bus = new EventBus(), sim = new Sim(bus, 9); sim.newHero('sword'); sim.hero.quests = { m1_1: { step: 9, progress: 0, done: true }, m1_2: { step: 2, progress: 0, done: false } } as never; sim.enterArea('huangci_village', 9); sim.debug.god = true; const r = () => sim.world.q.runs.get('m1_2')!, o = r().objs[0]!; sim.player.x = o.x + 1.5; sim.player.z = o.z; sim.interact(o.id);
    const text = () => sim.world.quests().find((q) => q.def.id === 'm1_2')!.text, sweep = () => { for (const a of sim.actors) if (r()?.units.has(a.id) && !a.good && !a.dead) { a.life = 0.01; a.dead = true; a.deadT = 0; } }; return { sim, bus, r, o, text, sweep };
  };
  it('守钟：清完就来下一波，没怪的间隔不超过 3 秒，村里没醒的妖怪不算数', () => {
    const { sim, r, o, sweep } = bell(), idle = Array.from({ length: 6 }, (_, i) => { const g = sim.map.grid.nearest(o.x + 15 * Math.sin(i), o.z + 15 * Math.cos(i), 0.5, 8)!, a = sim.spawnMonster('paper_doll', g.x, g.z, {}); a.ai = null; return a; });
    let t = 0, elite = 0, gap = 0, worst = 0; while (sim.hero.quests.m1_2!.step === 2 && t < 80) { run(sim, 0.25); t += 0.25; const live = sim.actors.filter((a) => r()?.units.has(a.id) && !a.good && !a.dead); if (live.length) gap = 0; else worst = Math.max(worst, (gap += 0.25)); elite += live.filter((a) => a.elite).length; sweep(); }
    expect(t).toBeLessThan(30); expect(worst).toBeLessThanOrEqual(3); expect(elite).toBeGreaterThan(0); expect(idle.every((a) => !a.dead)).toBe(true);
  });
  it('守钟：出圈倒数，回来就继续；拖过了头再敲一次，守过的几波照算', () => {
    const { sim, r, o, text, sweep } = bell(); while (r().order < 3) { run(sim, 0.25); sweep(); } const P = sim.player, g = sim.map.grid.nearest(o.x + 34, o.z, 0.5, 30)!, far = () => { P.x = g.x; P.z = g.z; }, back = () => { P.x = o.x + 1.5; P.z = o.z; }; expect(Math.hypot(g.x - o.x, g.z - o.z)).toBeGreaterThan(25);
    expect(sim.world.hold()!.left).toBeNull(); far(); run(sim, 4); const t0 = r().t; expect(sim.world.hold()!.left).toBeCloseTo(6, 0); expect(text()).toContain('秒后中断'); expect(sim.world.guides().find((k) => k.quest === 'm1_2')!.what).toBe('go');
    run(sim, 3); expect(r().t).toBe(t0); expect(r().order).toBe(3); back(); run(sim, 0.1); expect(sim.world.hold()!.left).toBeNull(); expect(r().order).toBe(3); expect(text()).toContain('第 3 / 6 波');
    far(); run(sim, 11); expect(sim.world.hold()).toBeNull(); expect(r().on).toBe(false); expect(text()).toContain('第 3 波'); expect(sim.world.guides().find((k) => k.quest === 'm1_2')!.what).toBe('use');
    back(); sim.interact(r().objs[0]!.id); run(sim, 0.1); expect(sim.world.hold()).not.toBeNull(); expect(r().order).toBe(3); let t = 0; while (sim.hero.quests.m1_2!.step === 2 && t < 40) { run(sim, 0.25); t += 0.25; sweep(); } expect(sim.hero.quests.m1_2!.step).toBe(3);
  });
  it('搬财小鬼：进度是漏了几成；漏空算成，没漏空也不报未成', () => {
    const go = (left: number) => { const sim = make('qingming_road'), P = sim.player, seen: string[] = []; sim.debug.noSpawn = false; sim.bus.on('event:state', (e) => seen.push(e.state)); const e = sim.world.ev.put(DB.events.get('ev_thief')!, P.x, P.z); run(sim, 1); e.unit!.life = e.unit!.maxLife * left; run(sim, 0.1); return { sim, seen, v: sim.world.event()! }; };
    const a = go(0.4); expect(a.v.text).toBe('追打小鬼，打漏它的口袋　已漏 60%'); expect(a.v.goal).toBe(1); run(a.sim, 34); expect(a.seen).toContain('ended'); expect(a.seen).not.toContain('failed');
    const b = go(0.003); run(b.sim, 34); expect(b.seen).toContain('success'); expect(b.seen).not.toContain('failed');
  });
  const at = (area: string, quest: string, step: number, seed = 5) => { const sim = new Sim(new EventBus(), seed); sim.newHero('sword'); const Q = sim.hero.quests as Record<string, { step: number; progress: number; done: boolean }>; for (const q of DB.quests.values()) Q[q.id] = { step: q.steps.length, progress: 0, done: true }; Q[quest] = { step, progress: 0, done: false }; sim.enterArea(area); sim.guard = 0 as never; sim.debug.god = true; return { sim, Q }; };
  it('竹花落尽：竹子冒出来拦在你和竹妖之间，朝外砍倒就砸到它们；守完全枯掉、不挡路', () => {
    const { sim, Q } = at('xuezhu_sea', 'm2_1', 3), P = sim.player, grown = () => sim.objects.filter((o) => o.data === 'grown' && !o.used); for (let i = 0; i < 80 && !grown().length; i++) run(sim, 0.25); const o = grown()[0]!; expect(o).toBeTruthy(); expect(Math.hypot(o.x - P.x, o.z - P.z)).toBeLessThan(6); expect(sim.map.grid.dist(o.x, o.z)).toBeLessThanOrEqual(0);
    const m = sim.spawnMonster('bamboo_fiend', o.x + Math.sin(o.dir) * 2.5, o.z + Math.cos(o.dir) * 2.5, {}), life = m.life; smash(sim, o, o.dir); run(sim, 0.6); expect(m.dead || m.life < life * 0.7).toBe(true); expect(sim.map.grid.dist(o.x, o.z)).toBeGreaterThan(0);
    for (let i = 0; i < 400 && Q.m2_1!.step === 3; i++) { for (const a of sim.actors) if (a.kind === 'monster' && !a.dead) { a.life = 0.01; a.dead = true; a.deadT = 0; } run(sim, 0.25); } expect(Q.m2_1!.step).toBe(4); expect(sim.objects.some((k) => k.data === 'grown')).toBe(false);
  });
  it('竹花落尽：对完话约三秒，第一波就到跟前；之后仍隔十秒一波', () => {
    const { sim } = at('xuezhu_sea', 'm2_1', 3), P = sim.player, r = sim.world.q.runs.get('m2_1')!, t0 = sim.time; let near = 0, first = 0, second = 0; for (let i = 0; i < 80 && !second; i++) { run(sim, 0.2); const t = sim.time - t0; if (!first && r.order > 0) first = t; if (r.order > 1) second = t; if (!near && [...r.units].some((k) => { const a = sim.byId.get(k); return a && Math.hypot(a.x - P.x, a.z - P.z) < 3; })) near = t; }
    expect(first).toBeLessThan(1.2); expect(near).toBeGreaterThan(1.5); expect(near).toBeLessThan(3.6); expect(second - first).toBeGreaterThan(9); expect(second - first).toBeLessThan(11);
  });
  it('陪末班交班：路上两处遭遇，掉队他自己跟上来', () => {
    const { sim, Q } = at('tiangong_ruin', 'm3_2', 2), P = sim.player, r = sim.world.q.runs.get('m3_2')!, u = r.unit!, e = r.spots[0]!; P.teleport(u.x + 1.5, u.z); run(sim, 0.2); expect(r.on).toBe(true); expect(r.order).toBe(0);
    const path = sim.map.grid.findPath(P.x, P.z, e.x, e.z, 0.5, 400000)!; let far = 0; for (const k of path) { P.teleport(k.x, k.z); run(sim, 0.15); far = Math.max(far, Math.hypot(u.x - P.x, u.z - P.z)); if (Q.m3_2!.step !== 2) break; } expect(r.order).toBe(2); expect(far).toBeLessThan(18); run(sim, 10); expect(Q.m3_2!.step, '他坐下、说完才往下走').toBe(2); sim.world.finishDialogue(DB.dialogues.get('q32_relief')!, 0); run(sim, 3); expect(Q.m3_2!.step).toBe(3);
  });
  it('要护送的人等你时不会被围死：打不着、没人盯；走到跟前才算数', () => {
    for (const [area, quest] of [['tiangong_ruin', 'm3_2'], ['qingming_road', 'm1_1'], ['chenshui_city', 'm2_2']] as const) {
      const { sim } = at(area, quest, DB.quests.get(quest)!.steps.findIndex((k) => k.kind === 'escort')), u = sim.world.q.runs.get(quest)!.unit!, l = [0, 1, 2, 3, 4, 5].map((i) => sim.spawnMonster('bandit_blade', u.x + Math.sin(i) * 1.6, u.z + Math.cos(i) * 1.6, { level: 40 })); const P = sim.player;
      let q = u as { x: number; z: number }; for (let k = 0; k < 24 && q === u; k++) { const c = { x: u.x + Math.sin(k * 0.26) * 13, z: u.z + Math.cos(k * 0.26) * 13 }; if (sim.map.grid.dist(c.x, c.z) > 0.6) q = c; } expect(q).not.toBe(u); P.teleport(q.x, q.z); for (const m of l) sim.wake(m);
      for (let i = 0; i < 20; i++) { run(sim, 0.5); expect(sim.world.q.runs.get(quest)!.unit).toBe(u); expect(u.dead).toBe(false); expect(u.life).toBe(u.maxLife); for (const m of sim.actors) if (m.kind === 'monster') expect(m.ai?.target).not.toBe(u.id); }
      expect(isWard(u)).toBe(true); P.teleport(u.x + 1.2, u.z); run(sim, 0.1); expect(sim.world.q.runs.get(quest)!.on).toBe(true); expect(sim.goods).toContain(u);
    }
  });
  it('交班：空甲从一开始就靠在南廊；说完黑一下，末班成了坐着的静物，往后再来两件都在', () => {
    for (let k = 0; k < 8; k++) {
      const { sim, Q } = at('tiangong_ruin', 'm3_2', 2, k + 1), P = sim.player, r = sim.world.q.runs.get('m3_2')!, e = r.spots[0]!, of = (d: string) => sim.objects.filter((o) => o.def === d), beats: string[] = []; sim.bus.on('story:beat', (b) => beats.push(b.id)); expect(of('guard_empty')).toHaveLength(1); expect(of('guard_rest')).toHaveLength(0); const g = of('guard_empty')[0]!; expect(sim.world.reachable(g.x, g.z)).toBe(true); expect(Math.hypot(g.x - e.x, g.z - e.z)).toBeLessThan(6);
      expect(sim.objects.filter((o) => o !== g && o.def !== 'follow' && Math.hypot(o.x - g.x, o.z - g.z) < 2.3).map((o) => o.def), `种子${k}`).toEqual([]); expect(sim.map.grid.dist(g.x, g.z), '枪尾不进柱子').toBeGreaterThan(1.6); P.teleport(r.unit!.x + 1, r.unit!.z); run(sim, 0.1); r.order = 2; for (let i = 0; i < 20 && !sim.world.q.due; i++) { P.teleport(e.x, e.z); r.unit!.teleport(e.x + 2, e.z); run(sim, 0.1); } run(sim, 10); expect(Q.m3_2!.step).toBe(2); for (const a of sim.actors) if (a.kind === 'monster') sim.despawn(a);
      sim.world.finishDialogue(DB.dialogues.get('q32_relief')!, 0); expect(beats).toEqual(['blink']); run(sim, 1); expect(Q.m3_2!.step, '坐下之前没有下一个目标').toBe(2); expect(sim.actors.some((a) => a.defId === 'last_guard' && !a.dead)).toBe(false); expect(of('guard_rest')).toHaveLength(1); expect([of('guard_rest')[0]!.x, of('guard_rest')[0]!.dir]).toEqual([g.x, g.dir]); run(sim, 2); expect(Q.m3_2!.step).toBe(3);
      sim.world.forget(); sim.enterArea('tiangong_ruin'); expect([of('guard_empty').length, of('guard_rest').length]).toEqual([1, 1]); expect(sim.actors.some((a) => a.defId === 'last_guard' && !a.dead)).toBe(false);
    }
  });
  it('路上不空：身边没怪时，远处一队没醒的挪到前头路上，怪的总数不变', () => {
    const { sim } = at('duantian_ridge', 'm3_1', 5), P = sim.player; const live = () => sim.actors.filter((a) => a.kind === 'monster' && !a.dead); run(sim, 0.1); const g = sim.world.guides().find((k) => k.tracked)!, path = sim.map.grid.findPath(P.x, P.z, g.near.x, g.near.z, 0.5, 400000)!;
    for (const a of live()) if (path.some((k, i) => i < 60 && Math.hypot(k.x - a.x, k.z - a.z) < 20) || Math.hypot(a.x - P.x, a.z - P.z) < 40) sim.despawn(a); run(sim, 0.1); const n = live().length, near = () => live().filter((a) => Math.hypot(a.x - P.x, a.z - P.z) < 36); expect(near()).toHaveLength(0);
    run(sim, 4); expect(live()).toHaveLength(n); const l = near(); expect(l.length).toBeGreaterThan(1); for (const a of l) { expect(Math.hypot(a.x - P.x, a.z - P.z)).toBeGreaterThan(17); expect(sim.map.grid.dist(a.x, a.z)).toBeGreaterThan(0); }
  });
});
