import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/ui/icons', () => new Proxy({}, { get: (_t, k) => (k === 'then' ? undefined : () => ''), has: () => true }));
vi.mock('../src/ui/glyph', () => ({ glyph: () => '' }));
vi.mock('../src/ui/dom', () => ({ add: () => ({ style: { setProperty: () => {} }, innerHTML: '' }), cls: () => {}, pulse: () => {}, esc: (t: string) => t }));
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { refreshHero, setVariant } from '../src/sim/hero';
import { equipBest, wearSuit } from '../src/sim/itemeval';
import { rollItem } from '../src/sim/items';
import { Sim } from '../src/sim/sim';
import { Nudge } from '../src/ui/nudge';

const make = (lv = 60) => {
  const s = new Sim(new EventBus(), 'pace'); s.newHero('sword'); s.debug.noSpawn = true; s.enterArea('qixia_town'); s.hero.level = lv; s.hero.realm = 8; refreshHero(s); s.hero.passives = ['x', 'x', 'x', 'x'];
  const N = new Nudge(null as never, () => s, { snd: () => {}, say: () => {}, don: () => { equipBest(s); }, suit: (id) => { wearSuit(s, id); }, min: () => 0.08 }), cur = (): string => (N.on ? (N as unknown as { cur: { id: string } | null }).cur?.id ?? '' : ''), run = (sec: number, fight = false, busy = false): string[] => { const seen: string[] = []; for (let i = 0; i < sec * 20; i++) { s.combatT = fight ? 3 : 0; N.update(0.05, busy, false); const c = cur(); if (c && seen.at(-1) !== c) seen.push(c); } return seen; };
  return { s, N, cur, run };
};

describe('提示卡的节奏', () => {
  it('一次只提一招：换上后不打不提，打过一阵才提下一招', () => {
    const { N, cur, run } = make(); run(4); expect(cur()).toMatch(/^mv:/); const first = cur(); N.go(); expect(cur()).toBe(first.replace('mv:', 'sw:'));
    expect(run(120).filter((x) => x.startsWith('mv:'))).toEqual([]); N.enter(); expect(run(60).filter((x) => x.startsWith('mv:'))).toEqual([]);
    expect(run(50, true).filter((x) => x.startsWith('mv:'))).toEqual([]); const l = run(30, true).concat(run(5)).filter((x) => x.startsWith('mv:')); expect(new Set(l).size).toBe(1); expect(l[0]).not.toBe(first);
  });
  it('不理它也一样：放过一招，下一招照样要等', () => { const { cur, run } = make(); run(4); const a = cur(); expect(a).toMatch(/^mv:/); expect(run(100).filter((x) => x.startsWith('mv:') && x !== a)).toEqual([]); });
  it('万宝录头一回有东西可启用就提，一路打个不停也不拖', () => {
    const { s, run } = make(7); run(5); const l = [...DB.legendaries.values()].find((x) => !x.needs && (!x.cls || x.cls === 'sword') && !x.notFor?.includes('sword'))!; expect(run(10, true)).toEqual([]); s.hero.codex[l.id] = 1; expect(run(30, true)).toContain('cx');
  });
  it('一套凑齐：头目战里不出，打完补上；一键全穿，穿完就收', () => {
    const { s, cur, N, run } = make(); for (const d of DB.skills.values()) s.hero.seen['use:' + d.id] = true; setVariant(s, 'sw_wheel'); run(3); const S = [...DB.sets.values()].find((x) => x.cls === 'sword')!;
    for (const p of S.pieces) for (let i = 0; i < 4000; i++) { const it = rollItem(s, 60, { quality: 'set' }); if (it.set === S.id && it.setPiece === p.id) { s.hero.bag[s.hero.bag.indexOf(null)] = it; break; } } s.hero.gearVer++;
    expect(s.hero.bag.filter((x) => x?.set === S.id).length).toBe(S.pieces.length); N.full(S.id); expect(run(10, true, true)).toEqual([]); run(3); expect(cur()).toBe(`suit:${S.id}:${S.pieces.length}`); N.go(); expect(Object.values(s.hero.equip).filter((x) => x.set === S.id).length).toBe(S.pieces.length); expect(run(10).filter((x) => x.startsWith('suit:'))).toEqual([]);
  });
});
