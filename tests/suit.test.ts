import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB, need } from '../src/data/registry';
import type { ClassId, ItemSlot, SlotId } from '../src/data/types';
import { refreshHero } from '../src/sim/hero';
import { compareItem, dormantId, equipBest, equipBestView, evaluate, suitView, withEquip, wearSuit } from '../src/sim/itemeval';
import { rollItem } from '../src/sim/itemgen';
import { dropFor } from '../src/sim/loot';
import { emptyIntent } from '../src/sim/player';
import { deserialize, serialize } from '../src/sim/save';
import { DT, Sim } from '../src/sim/sim';
import { giftText, nextGift } from '../src/sim/world/seals';

const SLOTS: SlotId[] = ['weapon', 'offhand', 'head', 'chest', 'bracer', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];
function hero(cls: ClassId, seed: number): Sim {
  const s = new Sim(new EventBus(), 'suit' + seed); s.newHero(cls); s.debug.noSpawn = true; s.hero.level = 60; s.enterArea('qixia_town'); refreshHero(s); return s;
}
const part = (k: SlotId): ItemSlot => k.replace(/\d$/, '') as ItemSlot;
/** 十个部位都是用得上的仙器，不重样；不给天衣无缝，它让五件当六件用 */
function motley(s: Sim, ilvl = 60): void {
  const h = s.hero, used = new Set<string>(); for (const k of SLOTS) { const l = s.rng.shuffle([...DB.legendaries.values()].filter((x) => (!x.cls || x.cls === h.cls) && !x.notFor?.includes(h.cls) && x.id !== 'leg_tianyi' && !used.has(x.id) && !dormantId(s, x.id) && need(DB.itemBases, x.base).slot === part(k)))[0]; if (l) used.add(l.id); h.equip[k] = rollItem(s, ilvl, l ? { legendary: l.id, ancientChance: 0 } : { quality: 'rare', slot: part(k) }); } refreshHero(s);
}
const pack = (s: Sim, id: string, at = 0, ilvl = 60): void => need(DB.sets, id).pieces.forEach((p, i) => { s.hero.bag[at + i] = rollItem(s, ilvl, { setPiece: p.id, ancientChance: 0 }); });
const wornOf = (s: Sim, id: string): number => new Set(Object.values(s.hero.equip).filter((x) => x.set === id).map((x) => x.setPiece)).size;

describe('集齐一套', () => {
  it('凑齐那一刻说一次，数字与一键穿上的结果一致，不拆这一套', () => {
    const s = hero('sword', 1), got: string[] = []; s.bus.on('suit:full', (e) => got.push(e.set)); motley(s); pack(s, 'set_lingxiao'); const last = s.hero.bag[5]!; s.hero.bag[5] = null; expect(suitView(s, 'set_lingxiao')).toBeNull(); expect(wearSuit(s, 'set_lingxiao')).toBe(0);
    s.drops.push({ id: 1, kind: 'item', item: last, quality: 'set', name: last.name, amount: 1, x: s.player.x, z: s.player.z, fx: s.player.x, fz: s.player.z, tx: s.player.x, tz: s.player.z, t: 0, dur: 0.01, phase: 'rest' } as never); for (let i = 0; i < 2 / DT; i++) s.step(emptyIntent()); expect(got).toEqual(['set_lingxiao']);
    const v = suitView(s, 'set_lingxiao')!, a = evaluate(withEquip(s, {})); expect(v).toMatchObject({ of: 6 }); expect(wearSuit(s, 'set_lingxiao')).toBeGreaterThanOrEqual(6); const b = evaluate(withEquip(s, {})); expect(b.damage / a.damage - 1).toBeCloseTo(v.damage, 3); expect(b.toughness / a.toughness - 1).toBeCloseTo(v.toughness, 3); expect(wornOf(s, 'set_lingxiao')).toBe(6); expect(suitView(s, 'set_lingxiao')).toBeNull(); s.enterArea('qixia_town'); for (let i = 0; i < 2 / DT; i++) s.step(emptyIntent()); expect(got).toHaveLength(1);
  });
  it('旧存档早就凑齐的，进区后补说一次；招式对不上也说，只是不推荐', () => {
    const a = hero('talisman', 2); motley(a); pack(a, 'set_leibu'); const s = new Sim(new EventBus(), 1), got: string[] = []; let entered = false; s.bus.on('area:enter', () => { entered = true; }); s.bus.on('suit:full', (e) => { expect(entered).toBe(true); got.push(e.set); }); deserialize(s, JSON.parse(JSON.stringify(serialize(a))) as ReturnType<typeof serialize>); s.enterArea('qixia_town'); for (let i = 0; i < 2 / DT; i++) s.step(emptyIntent()); expect(got).toEqual(['set_leibu']); expect(suitView(s, 'set_leibu')!.better).toBe(false); expect(wearSuit(s, 'set_leibu')).toBeGreaterThanOrEqual(6);
  });
  it('下一件先认身上正穿的那套，换装后才变；零散一件不算穿着', () => {
    const s = hero('sword', 3), h = s.hero; h.stats.rift_best = 30; h.equip = {}; const wear = (id: string, n: number): void => { h.equip = {}; for (const p of need(DB.sets, id).pieces.slice(0, n)) { const it = rollItem(s, 60, { setPiece: p.id, ancientChance: 0 }); h.equip[need(DB.itemBases, it.base).slot as SlotId] = it; } };
    pack(s, 'set_lingxiao'); h.bag[5] = null; wear('set_duanyue', 1); expect(giftText(s)).toContain('凌霄遗剑 5/6'); wear('set_duanyue', 2); expect(giftText(s)).toContain('断岳孤锋 2/6'); pack(s, 'set_lingxiao'); expect(nextGift(s).set!.name).toBe('断岳孤锋'); wear('set_duanyue', 6); expect(giftText(s)).toContain('上古断岳孤锋 0/6'); wear('set_lingxiao', 4); expect(nextGift(s).set!.name).toContain('凌霄遗剑');
  });
});

describe('葛玄同首杀', () => {
  for (const cls of ['sword', 'talisman', 'monk'] as const) it(`${cls}：掉一件换上当场总伤害高一成半左右的，只给一次`, () => {
    const up: number[][] = []; for (let seed = 0; seed < 6; seed++) {
      const s = hero(cls, 100 + seed); s.hero.level = 13; s.hero.seen.firstElite = true; for (const k of SLOTS) s.hero.equip[k] = rollItem(s, 10 + (seed % 4), { quality: 'rare', slot: part(k) }); refreshHero(s); s.rng.chance = () => false;
      const boss = s.spawnMonster('boss_corpse_immortal', 0, 0, { tier: 'boss', level: 13 }), gains = (): number[] => s.drops.map((d) => (d.item?.legendary ? compareItem(s, d.item) : null)).filter((c) => c?.verdict === 'better').map((c) => c!.damage); dropFor(s, boss); up.push(gains()); s.drops = []; const n = s.hero.seen['first:boss_corpse_immortal']; expect(n).toBe(true);
    } for (const l of up) expect(l.some((u) => u >= 0.15 && u < 0.35), l.join()).toBe(true);
  });
});
