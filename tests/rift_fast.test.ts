import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { emptyIntent } from '../src/sim/player';
import { deserialize, serialize } from '../src/sim/save';
import { DT, Sim } from '../src/sim/sim';
import { FAST } from '../src/sim/world/rift';
import { SEAL_GATES, nextSeal, sealDue } from '../src/sim/world/seals';
import { SEALS } from '../src/data/seals';

/** 已打过 best 层的主角，用 sec 秒打完第 layer 层 */
function clear(best: number, layer: number, sec: number, s = fresh(best)): { s: Sim; best: number; open: number; text: string; offer: number; gift: number } {
  let text = '', gift = 0; const offs = [s.bus.on('notice', (e) => { text = e.text; }), s.bus.on('drop:spawn', (e) => { if (e.quality === 'legendary') gift++; })];
  const rf = s.world.rf, r = rf.open(layer); s.enterArea('rift', r.seed); s.rng.chance = () => false; r.time = sec; const P = s.player, m = s.spawnMonster('walking_corpse', P.x + 2, P.z, { tier: 'miniboss' }); r.phase = 'guard'; r.guardian = m.id; rf.kill(m); offs.forEach((f) => f());
  return { s, best: s.hero.stats.rift_best!, open: s.world.rift().maxLayer, text, offer: s.hero.seals.offer.length, gift };
}
function fresh(best: number): Sim { const s = new Sim(new EventBus(), 'fast'); s.newHero('sword'); s.hero.level = 60; s.debug.noSpawn = true; for (const id of ['m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2', 'm2_3']) s.hero.quests[id] = { step: 99, progress: 0, done: true }; s.hero.stats.rift_best = best; s.enterArea('qixia_town'); return s; }
const [top, mid] = FAST;

describe('烬渊：打得快就少走几层', () => {
  it('两档时限，卡在线上也算；慢了照旧只进一层，话也照旧', () => {
    expect(clear(15, 16, top.sec).open).toBe(19); expect(clear(15, 16, top.sec + 1).open).toBe(18); expect(clear(15, 16, mid.sec).open).toBe(18);
    const slow = clear(15, 16, mid.sec + 1); expect(slow.open).toBe(17); expect(slow.text).toBe('第 16 层已过，第 17 层开了');
  });
  it('话里的用时、层数、层号对得上；不足一分钟只写秒', () => { expect(clear(14, 15, 80).text).toBe('用时 1 分 20 秒，直下 3 层：第 18 层开了'); expect(clear(15, 16, 48).text).toBe('用时 48 秒，直下 3 层：第 19 层开了'); expect(clear(15, 16, 120).text).toContain('用时 2 分，'); expect(clear(18, 19, 10).text).toBe('第 19 层已过，第 20 层开了'); });
  it('从哪层起跳都不越过下一道守关层', () => { for (let L = 1; L <= 40; L++) { const o = clear(L - 1, L, 1).open; expect(o).toBeGreaterThan(L); expect(o).toBeLessThanOrEqual(Math.floor(L / 5) * 5 + 5); } });
  it('一路全速打到六十层：前五道守关每道一枚渊印，之后在 35、45、60 层；二十层前四件保底仙器一件不少', () => {
    let s = fresh(0), L = 1, gifts = 0; const walked: number[] = [], seals: number[] = []; while (L <= 60) { walked.push(L); const r = clear(L - 1, L, 30, s); s = r.s; gifts += r.gift; if (r.offer) { seals.push(L); expect(s.world.pickSeal(s.hero.seals.offer[0]!).ok).toBe(true); } L = r.open; } expect(walked.filter((l) => l <= 25)).toEqual([1, 4, 5, 8, 10, 13, 15, 18, 20, 23, 25]); expect(seals).toEqual([...SEAL_GATES]); expect(nextSeal(s)).toBeNull(); expect(gifts).toBe(4);
  });
  it('旧档渊印多拿的不收回、不重复给，也不能反复打同一关攒；少拿的照样补上', () => {
    const own = SEALS.map((x) => x.id), at = (best: number, n: number): Sim => { const s = fresh(best); s.hero.seals.own = own.slice(0, n); return s; }; expect(sealDue(at(30, 6), 35)).toBe(false); expect(nextSeal(at(30, 6))).toBe(45); expect(sealDue(at(44, 6), 45)).toBe(true); expect(nextSeal(at(42, 8))).toBeNull(); expect(clear(42, 40, 200, at(42, 7)).offer).toBe(0); expect(clear(12, 10, 200, at(12, 2)).offer).toBe(0); expect(clear(12, 10, 200, at(12, 1)).offer).toBe(3); expect(nextSeal(at(52, 5))).toBe(55); expect(clear(54, 55, 200, at(54, 5)).offer).toBe(3);
  });
  it('回头打浅层不会降最深层，也不乱报开层', () => { const r = clear(30, 12, 20); expect(r.open).toBe(31); expect(r.text).toBe('第 12 层已过，第 13 层开了'); });
  it('用时只在层里走：落地没动之前、回镇都不算，倒下的守关者之后不再走', () => {
    const s = fresh(3); s.debug.noSpawn = false; s.debug.god = true; const r = s.world.rf.open(4), run = (n: number): void => { for (let i = 0; i < n / DT; i++) s.step(emptyIntent()); }; s.enterArea('rift', r.seed); run(1); expect(r.time).toBe(0); s.guard = null; run(2); expect(r.time).toBeCloseTo(2, 1); s.enterArea('qixia_town'); run(2); expect(r.time).toBeCloseTo(2, 1); r.phase = 'done'; s.enterArea('rift', r.seed); s.guard = null; run(1); expect(r.time).toBeCloseTo(2, 1);
  });
  it('祭坛读得到时限；下一层就是守关层时没有；旧存档照常读入', () => {
    expect(fresh(15).world.rift().fast).toEqual({ sec: mid.sec, max: 3 }); expect(fresh(14).world.rift().fast).toEqual({ sec: mid.sec, max: 3 }); expect(fresh(18).world.rift().fast).toBeNull();
    const d = JSON.parse(JSON.stringify(serialize(fresh(17)))) as ReturnType<typeof serialize>, t = new Sim(new EventBus(), 1); deserialize(t, d); t.enterArea('qixia_town'); expect(t.world.rift().maxLayer).toBe(18); expect(clear(17, 18, 30, t).open).toBe(20);
  });
});
