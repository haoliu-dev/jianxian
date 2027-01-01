import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { diffAt } from '../src/data/curves';
import { DB } from '../src/data/registry';
import { makeCtx } from '../src/sim/actions';
import { cushion, strike } from '../src/sim/combat';
import { behaviors } from '../src/sim/behaviors/items';
import { castMonster } from '../src/sim/ai';
import { Sim } from '../src/sim/sim';

const rift = (layer: number): Sim => { const s = new Sim(new EventBus(), 'deep'); s.newHero('monk'); s.hero.level = 60; s.debug.freezeAI = true; s.hero.seen['area:qingming_road'] = true; const w = s.world as unknown as { rf: { open(l: number): { seed: number } } }; s.enterArea('rift', w.rf.open(layer).seed); for (const m of [...s.actors]) if (m.kind === 'monster') s.despawn(m); return s; };
describe('烬渊越深越险，不越厚', () => {
  it('每层都更难；十六层往后血比以前涨得慢，伤害涨得比血快', () => {
    for (let l = 1; l < 80; l++) { const a = diffAt(l), b = diffAt(l + 1); expect(b.life).toBeGreaterThan(a.life); expect(b.damage).toBeGreaterThan(a.damage); }
    expect(diffAt(16).life).toBeCloseTo(1.16 ** 15, 5); const a = diffAt(20), b = diffAt(40); expect(b.life / a.life).toBeLessThan(5); expect(b.damage / a.damage).toBeGreaterThan(b.life / a.life);
  });
  it('四十层内满血挨多重的一下都不会死，轻击比重招轻得多；再往下就会', () => {
    for (const k of [0.2, 1, 3, 9]) for (const h of [true, false]) expect(cushion(k, h, 40)).toBeLessThanOrEqual(0.9);
    expect(cushion(0.25, false, 40)).toBe(0.25); expect(cushion(1, false, 40)).toBeLessThan(cushion(1, true, 40) - 0.15); expect(cushion(6, true, 60)).toBeGreaterThan(1);
    const s = rift(40), p = s.player, m = s.spawnMonster('snow_ape', p.x + 2, p.z, { tier: 'gold' }); p.life = p.maxLife; strike(s, makeCtx(m, 'x', [], 0, p.x, p.z, p), p, { coef: 60, element: 'physical', weight: 'massive', unavoidable: true }); expect(p.dead).toBe(false); expect(p.life).toBeLessThan(p.maxLife * 0.35);
  });
  it('没亮过圈、线的轻击，再深也只掉四成；亮过的照样疼', () => {
    expect(cushion(9, false, 40, false)).toBe(0.4); expect(cushion(9, false, 80, false)).toBe(0.4); expect(cushion(0.2, false, 40, false)).toBe(0.2); expect(cushion(9, true, 40, false)).toBe(0.9); expect(cushion(9, false, 40)).toBeGreaterThan(0.8);
    const s = rift(40), p = s.player, m = s.spawnMonster('snow_ape', p.x + 2, p.z, { tier: 'gold' });
    const hit = (shown?: boolean): number => { p.life = p.maxLife; p.shield = p.invuln = 0; p.stats.setBase('dodgeChance', 0); strike(s, { ...makeCtx(m, 'x', [], 0, p.x, p.z, p), shown }, p, { coef: 60, element: 'physical', weight: 'medium', unavoidable: true }); return 1 - p.life / p.maxLife; };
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
  it('不动：让过招之后，主动出手的反震只震到一个时重八倍；没让招、挨打带出的都不加', () => {
    const s = rift(1), p = s.player; p.stats.setBase('thorns', 100);
    const hit = (n: number, slip?: number): number => { const ms = Array.from({ length: n }, () => s.spawnMonster('snow_ape', p.x + 1, p.z, { tier: 'gold' })); s.step({ moveX: 0, moveZ: 0, smart: false, smartPressed: false, aimX: 0, aimZ: 0, hover: 0, held: [false, false, false, false, false], pressed: [false, false, false, false, false], dodge: false, potion: false, stand: false, interact: null, assist: false }); for (const m of ms) { m.stats.setBase('maxLife', 1e9); m.life = 1e9; } behaviors.it_thorns_nova!(s, makeCtx(p, 'x', [], 0, p.x, p.z), { mult: 1, r: 5, ...(slip ? { slip } : {}) }); const v = 1e9 - ms[0]!.life; for (const m of ms) s.despawn(m); return v; };
    const base = hit(1); expect(base).toBeGreaterThan(0); expect(hit(1, 8) / base).toBeCloseTo(1, 1); s.addStatus(p, p, 'mo_slip', 20);
    expect(hit(1) / base).toBeCloseTo(1, 1); expect(hit(1, 8) / base).toBeCloseTo(8, 1); expect(hit(4, 8) / base).toBeLessThan(1.6);
    for (const b of DB.sets.get('set_budong')!.bonuses) for (const t of b.power.triggers ?? []) for (const d of t.do) if ((d as { fn?: string }).fn === 'it_thorns_nova') expect((d as { args: { slip?: number } }).args.slip, t.on).toBe(t.on === 'cast' ? 8 : undefined);
  });
});
