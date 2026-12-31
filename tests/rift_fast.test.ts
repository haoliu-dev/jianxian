import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { emptyIntent } from '../src/sim/player';
import { deserialize, serialize } from '../src/sim/save';
import { DT, Sim } from '../src/sim/sim';
import { FAST } from '../src/sim/world/rift';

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
    expect(clear(15, 16, top.sec).open).toBe(20); expect(clear(15, 16, top.sec + 1).open).toBe(18); expect(clear(15, 16, mid.sec).open).toBe(18);
    const slow = clear(15, 16, mid.sec + 1); expect(slow.open).toBe(17); expect(slow.text).toBe('第 16 层已过，第 17 层开了');
  });
  it('话里的用时、层数、层号对得上；不足一分钟只写秒', () => { expect(clear(14, 15, 80).text).toBe('用时 1 分 20 秒，直下 5 层：第 20 层开了'); expect(clear(15, 16, 48).text).toBe('用时 48 秒，直下 4 层：第 20 层开了'); expect(clear(15, 16, 120).text).toContain('用时 2 分，'); expect(clear(18, 19, 10).text).toBe('第 19 层已过，第 20 层开了'); });
  it('从哪层起跳都不越过下一道守关层', () => { for (let L = 1; L <= 40; L++) { const o = clear(L - 1, L, 1).open; expect(o).toBeGreaterThan(L); expect(o).toBeLessThanOrEqual(Math.floor(L / 5) * 5 + 5); } });
  it('一路全速打到二十五层：每道守关都给渊印，四件保底仙器一件不少', () => {
    let s = fresh(0), L = 1, gifts = 0, seals = 0; const walked: number[] = []; while (L <= 25) { walked.push(L); const r = clear(L - 1, L, 30, s); s = r.s; gifts += r.gift; if (r.offer) { seals++; expect(s.world.pickSeal(s.hero.seals.offer[0]!).ok).toBe(true); } L = r.open; } expect(walked).toEqual([1, 5, 10, 15, 20, 25]); expect(seals).toBe(5); expect(gifts).toBe(4);
  });
  it('回头打浅层不会降最深层，也不乱报开层', () => { const r = clear(30, 12, 20); expect(r.open).toBe(31); expect(r.text).toBe('第 12 层已过，第 13 层开了'); });
  it('用时只在层里走：落地没动之前、回镇都不算，倒下的守关者之后不再走', () => {
    const s = fresh(3); s.debug.noSpawn = false; s.debug.god = true; const r = s.world.rf.open(4), run = (n: number): void => { for (let i = 0; i < n / DT; i++) s.step(emptyIntent()); }; s.enterArea('rift', r.seed); run(1); expect(r.time).toBe(0); s.guard = null; run(2); expect(r.time).toBeCloseTo(2, 1); s.enterArea('qixia_town'); run(2); expect(r.time).toBeCloseTo(2, 1); r.phase = 'done'; s.enterArea('rift', r.seed); s.guard = null; run(1); expect(r.time).toBeCloseTo(2, 1);
  });
  it('祭坛读得到时限；下一层就是守关层时没有；旧存档照常读入', () => {
    expect(fresh(15).world.rift().fast).toEqual({ sec: mid.sec, max: 4 }); expect(fresh(14).world.rift().fast).toEqual({ sec: mid.sec, max: 5 }); expect(fresh(18).world.rift().fast).toBeNull();
    const d = JSON.parse(JSON.stringify(serialize(fresh(17)))) as ReturnType<typeof serialize>, t = new Sim(new EventBus(), 1); deserialize(t, d); t.enterArea('qixia_town'); expect(t.world.rift().maxLayer).toBe(18); expect(clear(17, 18, 30, t).open).toBe(20);
  });
});
