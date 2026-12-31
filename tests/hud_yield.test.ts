import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { emptyIntent } from '../src/sim/player';
import { Sim } from '../src/sim/sim';
import { Hud } from '../src/ui/hud';

/** 静场里得的东西先压着，清静过后等镇子露出来三秒再依次放出，一样不丢。 */
type H = { still: boolean; calmT: number; ui: { any: boolean }; titleT: number; late: boolean; held: unknown[]; later(f: () => void, gap: number, key?: string): boolean; release(dt: number): void };
const make = (): H => Object.assign(Object.create(Hud.prototype) as object, { still: true, calmT: 3, ui: { any: false }, titleT: 0, late: false, held: [], heldT: 0, heldSum: 0, heldLeg: [] }) as unknown as H;
const run = (h: H, sec: number): void => { for (let i = 0; i < Math.round(sec / 0.05); i++) h.release(0.05); };
describe('静场压住的奖励', () => {
  it('没过就一直压着；过了三秒按先后放出，同一样只留最新一条', () => {
    const h = make(), out: string[] = []; for (const k of ['a', 'b', 'c']) expect(h.later(() => out.push(k), 0.5)).toBe(true); h.later(() => out.push('旧'), 0.5, 'x'); h.later(() => out.push('新'), 0.5, 'x');
    run(h, 20); expect(out).toEqual([]); h.still = false; run(h, 2.9); expect(out).toEqual([]); run(h, 0.3); expect(out).toEqual(['a']); run(h, 3); expect(out).toEqual(['a', 'b', 'c', '新']); expect(h.later(() => {}, 0)).toBe(false);
  });
  it('地名亮着、面板开着时不走钟，也不放', () => { const h = make(), out: number[] = []; h.later(() => out.push(1), 0); h.still = false; h.late = true; run(h, 9); h.late = false; h.titleT = 2; run(h, 9); h.titleT = 0; h.ui.any = true; run(h, 9); expect(out).toEqual([]); h.ui.any = false; run(h, 3.2); expect(out).toEqual([1]); });
});

describe('渡石', () => {
  const start = (area: string, seen: Record<string, boolean> = {}) => { const s = new Sim(new EventBus(), 'wp'); s.newHero('sword'); s.debug.god = true; Object.assign(s.hero.seen, seen); s.enterArea(area); return s; }, lit = (s: Sim): string[] => s.world.waypoints().filter((w) => w.unlocked && DB.areas.get(w.area)?.kind !== 'town').map((w) => w.area).sort();
  it('每个区从正门进来，渡石当场认人，不必踩到跟前', () => { for (const a of DB.areas.values()) if (a.waypoint && a.kind !== 'town' && a.kind !== 'rift') { const s = start(a.id); for (let i = 0; i < 40; i++) s.step(emptyIntent()); expect(lit(s), a.id).toEqual([a.id]); } });
  it('旧存档走过的区全部补亮，没去过的不亮', () => { const went = ['zhenhun_tomb', 'gumu_nest', 'duantian_ridge']; const s = start('qixia_town', Object.fromEntries(went.map((a) => ['area:' + a, true]))); expect(lit(s)).toEqual([...went].sort()); expect(s.world.waypoints().find((w) => w.area === 'tiangong_ruin')!.unlocked).toBe(false); });
  it('打赢该区头目也点亮', () => { const s = start('zhenhun_tomb'), w = s.world as unknown as { bossId: number; onKill(a: unknown): void }, k = s.map.marker('boss')!; const a = s.spawnMonster('boss_corpse_immortal', k.x, k.z, { tier: 'boss' }); w.bossId = a.id; delete s.hero.seen['wp:zhenhun_tomb']; w.onKill(a); expect(lit(s)).toContain('zhenhun_tomb'); });
});
