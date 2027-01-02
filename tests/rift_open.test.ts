import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { charmOdds, diffAt, sureLeft } from '../src/data/curves';
import { DB } from '../src/data/registry';
import { emptyIntent } from '../src/sim/player';
import { deserialize, serialize } from '../src/sim/save';
import { DT, Sim } from '../src/sim/sim';
import { deepest } from '../src/sim/world/rift';
import { charmsOf, MAX_RANK } from '../src/data/charms';
import { nextCharm } from '../src/sim/scrolls';

const MAIN = ['m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2', 'm2_3'];
/** 接好进出区的主角：照正式版那样，出口请求当场换图 */
function hero(best = 0, area = 'qixia_town', done = MAIN): Sim {
  const s = wire(new Sim(new EventBus(), 'open')); s.newHero('sword'); s.hero.level = 60; s.debug.god = true; for (const id of done) s.hero.quests[id] = { step: 99, progress: 0, done: true }; s.hero.stats.rift_best = best; s.enterArea(area); s.guard = null; return s;
}
function wire(s: Sim): Sim { s.onExit = (a, at) => { s.enterArea(a, undefined, at); s.guard = null; }; return s; }
const run = (s: Sim, sec: number): void => { for (let i = 0; i < sec / DT; i++) s.step(emptyIntent()); };
const still = (s: Sim): void => { s.debug.freezeAI = true; for (const a of s.actors) if (a.ai && !a.good) a.ai.mode = 'idle'; s.combatT = 0; };
const go = (s: Sim, layer: number): void => { expect(s.world.startRift(layer)).toEqual({ ok: true }); run(s, 0.05); expect(s.map.def.id).toBe('rift'); };
/** 像正式版读档那样接上 */
function reload(s: Sim): Sim { const d = JSON.parse(JSON.stringify(serialize(s))) as ReturnType<typeof serialize>, t = wire(new Sim(new EventBus(), 'again')); deserialize(t, d); t.debug.god = true; t.enterArea(t.hero.area, t.hero.area === d.hero.area ? d.areaSeed : undefined, 'cp'); t.guard = null; return t; }
/** 引出守渊者并放倒它 */
function slay(s: Sim): void { const r = s.world.rf.run!; if (r.phase === 'fill') { r.kills = 1e4; s.world.rf.kill(s.actors.find((a) => a.kind === 'monster' && !a.dead)!); } for (let i = 0; i < 600 && !r.guardian; i++) s.step(emptyIntent()); const g = s.byId.get(r.guardian)!; expect(g).toBeTruthy(); g.dead = true; s.world.rf.kill(g); s.combatT = 0; }

describe('秘境：难度自己挑', () => {
  it('最深可选已过的再往下三层，不越过下一道守关；过了更深的，下面都算过', () => {
    for (let b = 0; b < 60; b++) { const d = deepest(b); expect(d).toBeGreaterThan(b); expect(d).toBeLessThanOrEqual(b + 3); expect(Math.ceil((b + 1) / 5)).toBe(Math.ceil(d / 5)); }
    const s = hero(5); expect(s.world.rift().maxLayer).toBe(8); expect(s.world.startRift(9).ok).toBe(false); go(s, 8); slay(s); expect(s.hero.stats.rift_best).toBe(8); expect(s.world.rift()).toMatchObject({ maxLayer: 10, pick: 9, inside: true, running: null }); go(s, 2); slay(s); expect(s.hero.stats.rift_best).toBe(8);
  });
  it('一路挑最深的打到六十层：每道守关都得停，选层页写的那张特效真给，八道下来本派十二张齐全', () => {
    const s = hero(0), walked: number[] = [], kept: string[] = []; s.hero.charms = {}; while ((s.hero.stats.rift_best ?? 0) < 60) { const L = s.world.rift().maxLayer, say = s.world.riftAt(L).first?.gift ?? null, was = { ...s.hero.charms }; walked.push(L); if (L % 5 === 0) expect(say).toEqual(nextCharm(s)); go(s, L); s.actors.forEach((a) => { if (a.kind === 'monster') a.noLoot = true; }); slay(s); run(s, 4); if (L % 5 === 0 && say) { expect(s.hero.charms[say.id] ?? 1, `${L} ${say.name}`).toBeGreaterThan(was[say.id] ?? (say.fresh ? 0 : 1)); kept.push(say.id); } if (L === 40) expect(charmsOf('sword').every((c) => c.base || s.hero.charms[c.id])).toBe(true); } expect(walked.filter((l) => l <= 15)).toEqual([3, 5, 8, 10, 13, 15]); expect(kept).toHaveLength(12); expect(Math.max(...Object.values(s.hero.charms))).toBeLessThanOrEqual(MAX_RANK);
  }, 60_000);
  it('越深给得越多，一层比一层多，没有封顶；怪也一层比一层难', () => {
    const s = hero(99); let p = s.world.riftAt(1); for (let L = 2; L <= 100; L++) { const o = s.world.riftAt(L); expect(o.sure).toBeGreaterThanOrEqual(p.sure); for (const k of ['fine', 'ember'] as const) expect(o[k], `${k} ${L}`).toBeGreaterThanOrEqual(p[k]); expect(o.grade).toBeGreaterThanOrEqual(p.grade); expect(diffAt(L).xp).toBeGreaterThan(diffAt(L - 1).xp); p = o; }
    expect([1, 14, 15, 30, 45, 100].map((L) => s.world.riftAt(L).sure)).toEqual([1, 1, 2, 3, 4, 4]);
    for (const n of [1, 2, 3, 4]) { for (let f = 0; f < 4; f++) expect(sureLeft(n, f + 1)).toBeLessThanOrEqual(sureLeft(n, f)); expect(sureLeft(n, 0)).toBe(n); expect(sureLeft(n, 3)).toBeGreaterThan(0); expect(sureLeft(n, 4)).toBe(0); }
  });
  it('倒下就地再战，路上捡的不丢；每倒一次守渊者少给四分之一，倒四次就没有保底了', () => {
    const s = hero(29); go(s, 30); const n = diffAt(30).sure, legs: string[] = []; s.bus.on('drop:spawn', (e) => { if (e.kind === 'scroll') legs.push('x'); }); const ember = s.hero.ember; expect(n).toBe(3); for (let k = 0; k < 4; k++) { s.world.onHeroDeath(); expect(s.world.rf.run!.falls).toBe(k + 1); } expect(s.map.def.id).toBe('rift'); expect(s.hero.ember).toBe(ember); s.player.dead = true; s.respawn(); s.guard = null; expect(s.map.def.id).toBe('rift'); expect(s.player.dead).toBe(false); s.rng.chance = () => false; slay(s); expect(s.hero.stats.rift_best).toBe(30); expect(legs.length).toBe(0);
  });
  it('特效卷的几率写在选层页上：越深越高，倒一次少四分之一，连着两局没出第三局必出', () => {
    const s = hero(7); expect(s.world.riftAt(1).charm).toBeCloseTo(0.35); expect(s.world.riftAt(8).charm).toBeGreaterThan(s.world.riftAt(1).charm); expect(charmOdds(90)).toBe(0.7); expect(charmOdds(1, 1)).toBeCloseTo(0.2625); expect(charmOdds(1, 4)).toBe(0);
    let got = 0; s.bus.on('drop:spawn', (e) => { if (e.kind === 'charm') got++; }); const dues: number[] = [], out: number[] = [];
    for (let i = 0; i < 4; i++) { dues.push(s.world.riftAt(3).due); go(s, 3); s.actors.forEach((a) => { if (a.kind === 'monster') a.noLoot = true; }); const real = s.rng.chance; s.rng.chance = () => false; got = 0; slay(s); s.rng.chance = real; out.push(got); }
    expect(dues).toEqual([2, 1, 0, 2]); expect(out).toEqual([0, 0, 1, 0]);
  });
  it('守渊者必给的灵卷张张都比身上高；件数不随层数堆', () => {
    for (const best of [3, 19, 44]) { const s = hero(best), L = best + 1; go(s, L); s.actors.forEach((a) => { if (a.kind === 'monster') a.noLoot = true; }); const r = s.world.rf.run!; r.kills = 1e4; s.world.rf.kill(s.actors.find((a) => a.kind === 'monster' && !a.dead)!); for (let i = 0; i < 600 && !r.guardian; i++) s.step(emptyIntent()); s.drops = []; const g = s.byId.get(r.guardian)!, ups: boolean[] = []; s.bus.on('drop:pickup', (e) => { if (e.kind === 'scroll') ups.push(!!e.up); }); g.dead = true; g.noLoot = true; s.world.rf.kill(g); s.combatT = 0; run(s, 4); expect(ups.length).toBe(diffAt(L).sure); expect(ups[0]).toBe(true); }
  }, 60_000);
});

describe('秘境：从哪儿进，回哪儿去', () => {
  it('野外进出二十次：站的地方、任务、怪、存档、回城渡口都不乱', () => {
    const s = hero(20, 'huangci_village', ['m1_1', 'm1_2', 'm1_3']); s.hero.quests.m2_1 = { step: 0, progress: 0, done: false }; s.enterArea('xuezhu_sea'); still(s); const P0 = s.map.spine[Math.floor(s.map.spine.length / 2)]!, g = s.map.grid.nearest(P0.x, P0.z, 1, 8)!; s.player.teleport(g.x, g.z); s.world.save.portal = null; run(s, 0.5); still(s);
    const look = (): string => JSON.stringify([s.map.def.id, s.areaSeed, s.hero.quests, s.actors.filter((a) => a.kind === 'monster').map((a) => [a.id, a.defId, a.dead]), s.objects.map((o) => [o.id, o.used]), s.world.save.portal, s.world.guides().map((q) => [q.quest, q.what, q.area, q.id])]), a = look();
    for (let k = 0; k < 20; k++) { still(s); go(s, (k % 7) + 1); still(s); if (k % 2) slay(s); expect(s.world.leaveRift()).toEqual({ ok: true }); run(s, 0.05); expect(look(), `第 ${k} 次`).toBe(a); expect(Math.hypot(s.player.x - g.x, s.player.z - g.z)).toBeLessThan(0.3); expect(s.world.save.away).toBeNull(); if (k % 2 === 0) expect(s.world.quitRift().ok).toBe(true); }
  }, 60_000);
  it('在渊里待上半个时辰，进来的那处仍是原样', () => { const s = hero(20, 'qingming_road'); still(s); const ids = s.actors.filter((a) => a.kind === 'monster').map((a) => a.id); for (let k = 0; k < 5; k++) { go(s, k + 1); s.time += 800; slay(s); } s.world.leaveRift(); run(s, 0.05); expect(s.map.def.id).toBe('qingming_road'); expect(s.actors.filter((a) => a.kind === 'monster').map((a) => a.id)).toEqual(ids); });
  it('渊里画回城符是出渊，不动镇上那道渡口', () => {
    const s = hero(20, 'qingming_road'); s.hero.seen['area:qixia_town'] = true; still(s); expect(s.world.recall().ok).toBe(true); run(s, 3); expect(s.map.def.id).toBe('qixia_town'); const gate = JSON.stringify(s.world.save.portal); expect(s.world.save.portal?.area).toBe('qingming_road'); const x = s.player.x; go(s, 3); still(s); expect(s.world.recall().ok).toBe(true); run(s, 3); expect(s.map.def.id).toBe('qixia_town'); expect(Math.abs(s.player.x - x)).toBeLessThan(1); expect(JSON.stringify(s.world.save.portal)).toBe(gate); expect(s.objects.filter((o) => o.data === 'return').length).toBe(1);
    expect(s.world.rift().running?.layer).toBe(3); expect(s.world.recall().ok).toBe(true); run(s, 0.05); expect(s.map.def.id).toBe('qingming_road'); expect(s.world.save.portal).toBeNull();
  });
  it('走到一半暂离，接着打站回原处，进度还在；没走完不能另开，放弃了才行', () => {
    const s = hero(20, 'qingming_road'); still(s); go(s, 12); still(s); const r = s.world.rf.run!; r.kills = 80; const p = s.map.spine[Math.floor(s.map.spine.length / 2)]!; s.player.teleport(p.x, p.z); const ids = s.actors.filter((a) => a.kind === 'monster').map((a) => a.id); s.world.leaveRift(); run(s, 0.05);
    expect(s.world.rift()).toMatchObject({ pick: 12, inside: false, running: { layer: 12 } }); expect(s.world.startRift(5).ok).toBe(false); expect(s.world.backToRift()).toEqual({ ok: true }); run(s, 0.05); expect(s.world.rf.run!.kills).toBe(80); expect(Math.hypot(s.player.x - p.x, s.player.z - p.z)).toBeLessThan(1); expect(s.actors.filter((a) => a.kind === 'monster').map((a) => a.id)).toEqual(ids);
    expect(s.world.quitRift().ok).toBe(true); run(s, 0.05); expect(s.map.def.id).toBe('qingming_road'); expect(s.world.rift().running).toBeNull(); still(s); go(s, 5);
  });
  it('渊里存档再读：人还在渊里那一处，进度、倒下次数都在，出去仍回野外原处', () => {
    const s = hero(20, 'qingming_road'); still(s); const a = s.map.spine[9]!, seed = s.areaSeed; s.player.teleport(a.x, a.z); go(s, 12); still(s); const r = s.world.rf.run!; r.kills = 77; r.falls = 1; const p = s.map.spine[12]!; s.player.teleport(p.x, p.z); const t = reload(s);
    expect(t.map.def.id).toBe('rift'); expect(t.map.def.name).toBe(s.map.def.name); expect(t.map.props.length).toBe(s.map.props.length); expect(t.diff.layer).toBe(12); expect(t.world.rf.run).toMatchObject({ kills: 77, falls: 1, layer: 12 }); expect(Math.hypot(t.player.x - p.x, t.player.z - p.z)).toBeLessThan(1); still(t); expect(t.world.leaveRift().ok).toBe(true); run(t, 0.05); expect(t.map.def.id).toBe('qingming_road'); expect(t.areaSeed).toBe(seed); expect(Math.hypot(t.player.x - a.x, t.player.z - a.z)).toBeLessThan(1);
  });
  it('打完没走就存档：读档回到进来的地方', () => { const s = hero(20, 'qingming_road'); still(s); const a = s.map.spine[9]!, seed = s.areaSeed; s.player.teleport(a.x, a.z); go(s, 12); slay(s); const t = reload(s); expect(t.map.def.id).toBe('qingming_road'); expect(t.areaSeed).toBe(seed); expect(Math.hypot(t.player.x - a.x, t.player.z - a.z)).toBeLessThan(1); expect(t.world.rift().running).toBeNull(); });
  it('守渊者正要现身时走开、存档，回来它照样在', () => {
    for (const L of [4, 5]) { const s = hero(5); go(s, L); still(s); const r = s.world.rf.run!; r.kills = 1e4; s.world.rf.kill(s.actors.find((a) => a.kind === 'monster' && !a.dead)!); s.combatT = 0; expect(s.world.leaveRift().ok).toBe(true); run(s, 0.05); s.world.backToRift(); run(s, 2); expect(s.byId.get(r.guardian)?.dead).toBe(false); const t = reload(s); run(t, 3); expect(t.byId.get(t.world.rf.run!.guardian)?.dead, `${L}`).toBe(false); expect(t.actors.filter((a) => a.boss || a.tier === 'miniboss').length).toBe(1); }
  });
  it('从前的存档：渊里回镇留的那道门，读档后变成一局可续的，不会走进空门', () => {
    const s = hero(17), d = JSON.parse(JSON.stringify(serialize(s))) as ReturnType<typeof serialize>; (d.hero.world as { portal: unknown }).portal = { area: 'rift', x: 3, z: 3 }; DB.areas.delete('rift'); const t = wire(new Sim(new EventBus(), 1)); deserialize(t, d); t.enterArea('qixia_town'); expect(t.objects.some((o) => o.data === 'return')).toBe(false); expect(t.world.rift().running?.layer).toBe(18); expect(t.world.backToRift().ok).toBe(true); run(t, 0.05); expect(t.map.def.id).toBe('rift'); expect(t.diff.layer).toBe(18);
    const plain = JSON.parse(JSON.stringify(serialize(hero(17)))) as ReturnType<typeof serialize>, u = new Sim(new EventBus(), 2); deserialize(u, plain); u.enterArea('qixia_town'); expect(u.world.rift()).toMatchObject({ running: null, pick: 18, maxLayer: 20 });
  });
});

describe('秘境：什么时候进不去，一定说清缘由', () => {
  it('古墓未了、交手、头目战、渡劫、演着戏、倒下、夜镇，各有一句', () => {
    const s = hero(3, 'qingming_road'); still(s); expect(s.world.rift().bar).toBeNull(); const bar = (on: () => void, off: () => void, w: RegExp): void => { on(); expect(s.world.rift().bar).toMatch(w); const r = s.world.startRift(1); expect(r.ok).toBe(false); expect(r.ok ? '' : r.reason).toBe(s.world.rift().bar); off(); expect(s.world.rift().bar).toBeNull(); };
    bar(() => { s.hero.quests.m1_3!.done = false; s.hero.quests.m2_3!.done = false; }, () => { s.hero.quests.m1_3!.done = s.hero.quests.m2_3!.done = true; }, /古墓/); bar(() => { s.combatT = 2; }, () => { s.combatT = 0; }, /脱战三秒/); bar(() => { s.player.dead = true; }, () => { s.player.dead = false; }, /站起来/); bar(() => { s.world.asking = 'x'; }, () => { s.world.asking = null; }, /说完/); bar(() => { s.trial = {} as never; }, () => { s.trial = null; }, /渡劫/);
    const b = s.spawnMonster([...DB.bosses.keys()][0]!, s.player.x + 40, s.player.z, { tier: 'boss' }); bar(() => { b.boss!.started = true; }, () => { b.boss!.started = false; }, /头目/); const n = hero(3, 'qixia_town', [...MAIN, 'm3_1', 'm3_2', 'm3_3']); n.hero.quests.m3_home = { step: 0, progress: 0, done: false }; n.enterArea('qixia_town'); expect(n.world.home.night).toBe(true); expect(n.world.rift().bar).toMatch(/这一夜/);
  });
  it('任务写的是新入口：镇上指祭坛，野外不拿箭头往回赶，按指路键就开秘境页', () => {
    const s = hero(6, 'qingming_road', DB.quests.size ? [...DB.quests.keys()].filter((q) => q !== 'm3_5') : []); s.hero.quests.m3_5 = { step: 0, progress: 0, done: false }; expect(s.world.guides()).toEqual([]); expect(s.world.riftNext()).toBe(true); expect(s.world.quests().find((q) => q.def.id === 'm3_5')!.text).toBe('打开人物页点「入秘境」，接着闯第7层'); s.enterArea('qixia_town'); const g = s.world.guides()[0]!; expect(s.objects.find((o) => o.id === g.id)?.data).toBe('rift'); go(s, 7); expect(s.world.riftNext()).toBe(false); slay(s); expect(s.world.guides()[0]!.what).toBe('use');
  });
  it('打散了的怪自己靠过来：近战到跟前，远程停在够得着的地方，不挤成一坨', () => {
    for (const [def, lo, hi] of [['bandit_blade', 0, 5], ['snake_archer', 2.6, 7.2]] as const) {
      const s = hero(5); go(s, 8); for (const a of [...s.actors]) if (!a.good) s.despawn(a); s.world.rf.run!.supply = 99; const p = s.player, l = [0, 1, 2].map((i) => { const q = s.map.grid.nearest(p.x + Math.cos(i * 2.1) * 13, p.z + Math.sin(i * 2.1) * 13, 0.6, 9)!, m = s.spawnMonster(def, q.x, q.z, { pack: 77 }); m.ai!.mode = 'chase'; return m; });
      run(s, 7); const d = l.map((a) => Math.hypot(a.x - p.x, a.z - p.z)); for (const v of d) { expect(v, def).toBeGreaterThan(lo); expect(v, `${def} ${d}`).toBeLessThan(hi); }
      for (const a of l) for (const b of l) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z), def).toBeGreaterThan(0.65);
    }
  });
});
