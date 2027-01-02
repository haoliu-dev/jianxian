import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { diffAt } from '../src/data/curves';
import { DB } from '../src/data/registry';
import { makeCtx } from '../src/sim/actions';
import { cushion, damage, strike } from '../src/sim/combat';
import { behaviors } from '../src/sim/behaviors/items';
import { behaviors as elites } from '../src/sim/behaviors/elites';
import { castMonster } from '../src/sim/ai';
import { Sim } from '../src/sim/sim';
import { Arena } from './helpers/arena';

const rift = (layer: number): Sim => { const s = new Sim(new EventBus(), 'deep'); s.newHero('monk'); s.hero.level = 60; s.debug.freezeAI = true; s.hero.seen['area:qingming_road'] = true; const w = s.world as unknown as { rf: { open(l: number): { seed: number } } }; s.enterArea('rift', w.rf.open(layer).seed); for (const m of [...s.actors]) if (m.kind === 'monster') s.despawn(m); return s; };
const IDLE = { moveX: 0, moveZ: 0, smart: false, smartPressed: false, aimX: 0, aimZ: 0, hover: 0, held: [false, false, false, false, false], pressed: [false, false, false, false, false], dash: false, drink: false } as never;
describe('烬渊越深越险，不越厚', () => {
  it('每层都更难；十六层往后血比以前涨得慢，伤害涨得比血快', () => {
    for (let l = 1; l < 80; l++) { const a = diffAt(l), b = diffAt(l + 1); expect(b.life).toBeGreaterThan(a.life); expect(b.damage).toBeGreaterThan(a.damage); }
    expect(diffAt(16).life).toBeCloseTo(1.127 ** 15, 5); const a = diffAt(20), b = diffAt(40); expect(b.life / a.life).toBeLessThan(5); expect(b.damage / a.damage).toBeGreaterThan(b.life / a.life);
  });
  it('四十层内满血挨多重的一下都不会死，轻击比重招轻得多；再往下就会', () => {
    for (const k of [0.2, 1, 3, 9]) for (const h of [true, false]) expect(cushion(k, h, 40)).toBeLessThanOrEqual(0.9);
    expect(cushion(0.25, false, 40)).toBe(0.25); expect(cushion(1, false, 40)).toBeLessThan(cushion(1, true, 40) - 0.15); expect(cushion(6, true, 60)).toBeGreaterThan(1);
    const s = rift(40), p = s.player, m = s.spawnMonster('snow_ape', p.x + 2, p.z, { tier: 'gold' }); p.life = p.maxLife; strike(s, makeCtx(m, 'x', [], 0, p.x, p.z, p), p, { coef: 60, element: 'physical', weight: 'massive', unavoidable: true }); expect(p.dead).toBe(false); expect(p.life).toBeLessThan(p.maxLife * 0.35);
  });
  it('没亮过圈、线的轻击，再深也只掉四成；亮过的照样疼', () => {
    expect(cushion(9, false, 40, false)).toBe(0.4); expect(cushion(9, false, 80, false)).toBe(0.4); expect(cushion(0.2, false, 40, false)).toBe(0.2); expect(cushion(9, true, 40, false)).toBe(0.9); expect(cushion(9, false, 40)).toBeGreaterThan(0.8);
    const s = rift(40), p = s.player, m = s.spawnMonster('snow_ape', p.x + 2, p.z, { tier: 'gold' });
    const hit = (shown?: boolean): number => { s.time += 4; p.life = p.maxLife; p.shield = p.invuln = 0; p.stats.setBase('dodgeChance', 0); strike(s, { ...makeCtx(m, 'x', [], 0, p.x, p.z, p), shown }, p, { coef: 60, element: 'physical', weight: 'medium', unavoidable: true }); return 1 - p.life / p.maxLife; };
    expect(hit()).toBeLessThanOrEqual(0.401); expect(hit(true)).toBeGreaterThan(0.5);
    // 真出招：同一只怪同一招，当精英会画圈，当小怪不画
    const fire = (tier: 'gold' | 'trash'): boolean | undefined => { const plain = (d: { skills: { telegraph?: { heavy?: boolean; lethal?: boolean } }[] }): number => d.skills.findIndex((q) => q.telegraph && !q.telegraph.heavy && !q.telegraph.lethal), d = [...DB.monsters.values()].find((o) => o.act > 0 && o.role !== 'boss' && plain(o) >= 0)!, a = s.spawnMonster(d.id, p.x + 2, p.z, { tier }), k = d.skills[plain(d)]!; castMonster(s, a, k, p); const r = a.action?.ctx.shown; s.despawn(a); return r; };
    expect(fire('gold')).toBe(true); expect(fire('trash')).toBe(false);
  });
  it('厚皮的胎子当了精英也只厚一截，守渊者几乎一样厚', () => {
    const s = rift(25), P = s.player, L = ['heaven_colossus', 'snow_ape', 'lamp_moth', 'gold_toad', 'crab_general', 'fallen_immortal', 'mushroom_spirit', 'stone_guardian'].filter((k) => DB.monsters.has(k)); expect(L.length).toBeGreaterThan(5);
    for (const tier of ['gold', 'blue'] as const) { const v = L.map((k) => s.spawnMonster(k, P.x + 3, P.z, { tier }).maxLife); expect(Math.max(...v) / Math.min(...v), tier).toBeLessThan(3.2); }
  });
  it('抽到哪张地貌都不倒霉：厚皮小怪在烬渊压平，剩下的厚度折成进度；主线里照旧', () => {
    const s = rift(25), P = s.player, life = (q: Sim, k: string): number => q.spawnMonster(k, P.x + 3, P.z, { tier: 'trash' }).maxLife; expect(life(s, 'heaven_colossus') / life(s, 'bandit_blade')).toBeLessThan(5); expect(life(s, 'heaven_colossus') / life(s, 'bandit_blade')).toBeGreaterThan(2.5);
    const m = new Sim(new EventBus(), 'plain'); m.newHero('monk'); m.debug.freezeAI = true; m.enterArea('qingming_road'); const D = (k: string): number => DB.monsters.get(k)!.life; expect(life(m, 'heaven_colossus') / life(m, 'bandit_blade')).toBeCloseTo(D('heaven_colossus') / D('bandit_blade'), 1);
    const R = (s.world as unknown as { rf: { run: { kills: number }; kill(a: unknown): void } }).rf, pts = (k: string): number => { const b = R.run.kills; R.kill(s.spawnMonster(k, P.x + 3, P.z, { tier: 'trash' })); return R.run.kills - b; };
    expect(pts('bandit_blade')).toBe(1); expect(pts('paper_doll')).toBe(1); expect(pts('heaven_colossus')).toBeGreaterThan(3);
  });
  it('几只吸魂精英轮着来：身上同时只牵一根魂索', () => {
    const s = new Sim(new EventBus(), 'leech'); s.debug.noSpawn = true; s.newHero('monk'); s.enterArea('qingming_road', 3); const p = s.player, hits: { t: number; id: number }[] = [];
    for (let i = 0; i < 3; i++) s.spawnMonster('bandit_blade', p.x + 1 + i, p.z, { tier: 'blue', affixes: ['leech', 'frost'] });
    s.bus.on('hit', (e) => { if (e.target === p.id) p.life = p.maxLife; if (e.skill === 'affix:leech') hits.push({ t: s.time, id: e.source }); }); for (let t = 0; t < 900; t++) s.step(IDLE);
    expect(new Set(hits.map((h) => h.id)).size).toBeGreaterThan(1); for (let i = 1; i < hits.length; i++) expect(hits[i]!.t - hits[i - 1]!.t).toBeGreaterThan(0.4);
  });
  it('烬渊里余伤每跳最多掉一成', () => {
    const s = rift(50), p = s.player, m = s.spawnMonster('bandit_blade', p.x + 9, p.z, { tier: 'gold' }); m.stats.setBase('weaponDamage', p.maxLife * 5); let most = 0, n = 0; s.bus.on('hit', (e) => { if (e.target === p.id && e.dot) { n++; most = Math.max(most, e.amount / p.maxLife); } });
    p.invuln = 0; for (let i = 0; i < 3; i++) s.addStatus(m, p, 'burn', 3); for (let i = 0; i < 90; i++) s.step(IDLE); expect(n).toBeGreaterThan(1); expect(most).toBeLessThanOrEqual(0.1001);
  });
  it('三十层起怪敢一起上；旋烬的刃座立在身侧，不压在贴身打的人脚下', () => {
    expect(rift(29).director.maxRanged).toBe(3); const s = rift(30), p = s.player; expect(s.director.maxRanged).toBe(5);
    const m = s.spawnMonster('bandit_blade', p.x + 1, p.z, { tier: 'gold', affixes: ['sentry'] }); elites.elite_sentry!(s, makeCtx(m, 'affix:sentry', [], 0, p.x, p.z, p), {});
    expect(s.zones.length).toBe(2); for (const z of s.zones) expect(Math.hypot(z.x - m.x, z.z - m.z)).toBeGreaterThan(2);
  });
});

describe('一套连招带不走人', () => {
  it('满血时同一个敌人三秒内合计至多六成半，连同他召来的；过了这阵照常；别的敌人另算', () => {
    const a = new Arena('sword', null, 22), b = a.dummy(0, 3), pup = a.dummy(0, 4), c = a.dummy(0, 5), M = a.p.maxLife; pup.owner = b.id;
    const hit = (from: typeof b, k: number): number => { a.p.invuln = 0; a.p.shield = 0; const was = a.p.life; damage(a.sim, from, a.p, M * k, { skill: 'x', crit: false, element: 'holy', weight: 'heavy', dir: 0, x: 0, z: 0, dot: false, blocked: false, combo: 0, byPlayer: false, depth: 0 }, 0); return (was - a.p.life) / M; };
    a.p.life = M; hit(b, 0.5); a.run(1); hit(pup, 0.5); a.run(1); hit(b, 0.5); expect(a.p.dead).toBe(false); expect(a.p.life / M).toBeGreaterThan(0.3);
    a.p.life = M; expect(hit(c, 0.5)).toBeCloseTo(0.5, 2); a.run(3.2); a.p.life = M; expect(hit(b, 0.5)).toBeCloseTo(0.5, 2);
  });
});
