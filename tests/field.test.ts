import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { emptyIntent } from '../src/sim/player';
import { Sim, type WorldObject } from '../src/sim/sim';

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
