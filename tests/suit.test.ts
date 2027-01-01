import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB, need } from '../src/data/registry';
import type { ClassId, ItemSlot, SlotId } from '../src/data/types';
import { refreshHero, setVariant } from '../src/sim/hero';
import { compareItem, dormantId, equipBest, equipBestView, evaluate, suitView, withEquip, wearSuit } from '../src/sim/itemeval';
import { rollItem } from '../src/sim/itemgen';
import { dropFor } from '../src/sim/loot';
import { emptyIntent } from '../src/sim/player';
import { deserialize, serialize } from '../src/sim/save';
import { DT, Sim } from '../src/sim/sim';
import { giftText, nextGift } from '../src/sim/world/seals';

const SLOTS: SlotId[] = ['weapon', 'offhand', 'head', 'chest', 'bracer', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];
/** 每套配得上的招式、六件换下十件随机仙器实打的伤害倍数（builds 5 card，改招式或套装后重测），和一套完全用不上它的招式（不动不挑范围招，只有护身换掉才少一档） */
const SUITS: [string, ClassId, string[], number][] = [
  ['set_lingxiao', 'sword', ['sw_flying', 'sw_rain', 'sw_wheel', 'sw_heaven'], 1.8], ['set_duanyue', 'sword', ['sw_flow', 'sw_wave', 'sw_array', 'sw_focus'], 2.12],
  ['set_leibu', 'talisman', ['ta_bolt', 'ta_chain', 'ta_seal', 'ta_storm'], 1.57], ['set_zhiyi', 'talisman', ['ta_fire', 'ta_chain', 'ta_doll', 'ta_rain'], 1.2],
  ['set_budong', 'monk', ['mo_fist', 'mo_sweep', 'mo_iron', 'mo_avatar'], 2.15], ['set_xiangmo', 'monk', ['mo_fist', 'mo_quake', 'mo_roar', 'mo_drag'], 2.0],
];
function hero(cls: ClassId, skills: string[], seed: number): Sim {
  const s = new Sim(new EventBus(), 'suit' + seed); s.newHero(cls); s.debug.noSpawn = true; s.hero.level = 60; s.enterArea('qixia_town'); for (const k of skills) setVariant(s, k); refreshHero(s); return s;
}
const part = (k: SlotId): ItemSlot => k.replace(/\d$/, '') as ItemSlot;
/** 十个部位都是用得上的仙器，不重样；不给天衣无缝，它让五件当六件用 */
function motley(s: Sim, ilvl = 60): void {
  const h = s.hero, used = new Set<string>(); for (const k of SLOTS) { const l = s.rng.shuffle([...DB.legendaries.values()].filter((x) => (!x.cls || x.cls === h.cls) && !x.notFor?.includes(h.cls) && x.id !== 'leg_tianyi' && !used.has(x.id) && !dormantId(s, x.id) && need(DB.itemBases, x.base).slot === part(k)))[0]; if (l) used.add(l.id); h.equip[k] = rollItem(s, ilvl, l ? { legendary: l.id, ancientChance: 0 } : { quality: 'rare', slot: part(k) }); } refreshHero(s);
}
const pack = (s: Sim, id: string, at = 0, ilvl = 60): void => need(DB.sets, id).pieces.forEach((p, i) => { s.hero.bag[at + i] = rollItem(s, ilvl, { setPiece: p.id, ancientChance: 0 }); });
const wornOf = (s: Sim, id: string): number => new Set(Object.values(s.hero.equip).filter((x) => x.set === id).map((x) => x.setPiece)).size;

describe('一整套对一身杂牌仙器', () => {
  for (const [id, cls, skills, real] of SUITS) it(`${need(DB.sets, id).name}：招式对得上就推荐整套，卡上写的伤害与实打差不过两成，换上后不再来回换`, () => {
    let sum = 0; for (let seed = 0; seed < 5; seed++) {
      const s = hero(cls, skills, seed); motley(s); pack(s, id); const v = equipBestView(s); expect(v.set, `${seed}`).toMatchObject({ name: need(DB.sets, id).name, count: 6 }); expect(v.damage).toBeGreaterThan(0.03); sum += Math.log(1 + suitView(s, id)!.damage); equipBest(s); expect(wornOf(s, id)).toBe(6);
      for (let k = 0; k < 3; k++) { expect(equipBestView(s)).toMatchObject({ count: 0 }); expect(equipBest(s)).toBe(0); }
      const other = SUITS.find((x) => x[1] === cls && x[0] !== id)![0]; pack(s, other, 30); equipBest(s); const on = JSON.stringify(s.hero.equip); for (let k = 0; k < 3; k++) expect(equipBest(s)).toBe(0); expect(JSON.stringify(s.hero.equip)).toBe(on);
    }
    const k = Math.exp(sum / 5) / real; expect(k).toBeGreaterThan(0.8); expect(k).toBeLessThan(1.2);
  });
  it('整套明显更差时不推荐：招式对不上，实打只有杂牌的八成', () => {
    for (let seed = 0; seed < 12; seed++) {
      const a = hero('talisman', ['ta_fire', 'ta_frost', 'ta_seal', 'ta_rain'], seed); motley(a); pack(a, 'set_leibu'); pack(a, 'set_zhiyi', 10); const v = equipBestView(a); expect(v.set?.count ?? 0).toBeLessThan(6); equipBest(a); expect(wornOf(a, 'set_leibu')).toBeLessThan(4); expect(wornOf(a, 'set_zhiyi')).toBeLessThan(4);
      const b = hero('talisman', SUITS[2]![2], seed); motley(b); pack(b, 'set_zhiyi'); expect(equipBestView(b).set?.count ?? 0).toBeLessThan(6); equipBest(b); expect(wornOf(b, 'set_zhiyi')).toBeLessThan(4);
      const c = hero('talisman', SUITS[3]![2], seed); motley(c); pack(c, 'set_leibu'); expect(suitView(c, 'set_leibu')!.better).toBe(false); equipBest(c); expect(wornOf(c, 'set_leibu')).toBeLessThan(6);
      const d = hero('monk', SUITS[5]![2], seed); motley(d); pack(d, 'set_budong'); expect(suitView(d, 'set_budong')!.better).toBe(false); equipBest(d); expect(wornOf(d, 'set_budong'), '六件那档在睡，不为它多占两个部位').toBeLessThanOrEqual(4); expect(equipBest(d)).toBe(0);
    }
  });
});

describe('集齐一套', () => {
  it('凑齐那一刻说一次，数字与一键穿上的结果一致，不拆这一套', () => {
    const s = hero('sword', SUITS[0]![2], 1), got: string[] = []; s.bus.on('suit:full', (e) => got.push(e.set)); motley(s); pack(s, 'set_lingxiao'); const last = s.hero.bag[5]!; s.hero.bag[5] = null; expect(suitView(s, 'set_lingxiao')).toBeNull(); expect(wearSuit(s, 'set_lingxiao')).toBe(0);
    s.drops.push({ id: 1, kind: 'item', item: last, quality: 'set', name: last.name, amount: 1, x: s.player.x, z: s.player.z, fx: s.player.x, fz: s.player.z, tx: s.player.x, tz: s.player.z, t: 0, dur: 0.01, phase: 'rest' } as never); for (let i = 0; i < 2 / DT; i++) s.step(emptyIntent()); expect(got).toEqual(['set_lingxiao']);
    const v = suitView(s, 'set_lingxiao')!, a = evaluate(withEquip(s, {})); expect(v).toMatchObject({ of: 6, better: true }); expect(wearSuit(s, 'set_lingxiao')).toBeGreaterThanOrEqual(6); const b = evaluate(withEquip(s, {})); expect(b.damage / a.damage - 1).toBeCloseTo(v.damage, 3); expect(b.toughness / a.toughness - 1).toBeCloseTo(v.toughness, 3); expect(wornOf(s, 'set_lingxiao')).toBe(6); expect(suitView(s, 'set_lingxiao')).toBeNull(); s.enterArea('qixia_town'); for (let i = 0; i < 2 / DT; i++) s.step(emptyIntent()); expect(got).toHaveLength(1);
  });
  it('旧存档早就凑齐的，进区后补说一次；招式对不上也说，只是不推荐', () => {
    const a = hero('talisman', ['ta_fire', 'ta_frost', 'ta_seal', 'ta_rain'], 2); motley(a); pack(a, 'set_leibu'); const s = new Sim(new EventBus(), 1), got: string[] = []; let entered = false; s.bus.on('area:enter', () => { entered = true; }); s.bus.on('suit:full', (e) => { expect(entered).toBe(true); got.push(e.set); }); deserialize(s, JSON.parse(JSON.stringify(serialize(a))) as ReturnType<typeof serialize>); s.enterArea('qixia_town'); for (let i = 0; i < 2 / DT; i++) s.step(emptyIntent()); expect(got).toEqual(['set_leibu']); expect(suitView(s, 'set_leibu')!.better).toBe(false); expect(wearSuit(s, 'set_leibu')).toBeGreaterThanOrEqual(6);
  });
  it('下一件先认身上正穿的那套，换装后才变；零散一件不算穿着', () => {
    const s = hero('sword', SUITS[0]![2], 3), h = s.hero; h.stats.rift_best = 30; h.equip = {}; const wear = (id: string, n: number): void => { h.equip = {}; for (const p of need(DB.sets, id).pieces.slice(0, n)) { const it = rollItem(s, 60, { setPiece: p.id, ancientChance: 0 }); h.equip[need(DB.itemBases, it.base).slot as SlotId] = it; } };
    pack(s, 'set_lingxiao'); h.bag[5] = null; wear('set_duanyue', 1); expect(giftText(s)).toContain('凌霄遗剑 5/6'); wear('set_duanyue', 2); expect(giftText(s)).toContain('断岳孤锋 2/6'); pack(s, 'set_lingxiao'); expect(nextGift(s).set!.name).toBe('断岳孤锋'); wear('set_duanyue', 6); expect(giftText(s)).toContain('上古断岳孤锋 0/6'); wear('set_lingxiao', 4); expect(nextGift(s).set!.name).toContain('凌霄遗剑');
  });
});

describe('葛玄同首杀', () => {
  for (const cls of ['sword', 'talisman', 'monk'] as const) it(`${cls}：掉一件换上当场总伤害高一成半左右的，只给一次`, () => {
    const up: number[][] = []; for (let seed = 0; seed < 6; seed++) {
      const s = hero(cls, [], 100 + seed); s.hero.level = 13; s.hero.seen.firstElite = true; for (const k of SLOTS) s.hero.equip[k] = rollItem(s, 10 + (seed % 4), { quality: 'rare', slot: part(k) }); refreshHero(s); s.rng.chance = () => false;
      const boss = s.spawnMonster('boss_corpse_immortal', 0, 0, { tier: 'boss', level: 13 }), gains = (): number[] => s.drops.map((d) => (d.item?.legendary ? compareItem(s, d.item) : null)).filter((c) => c?.verdict === 'better').map((c) => c!.damage); dropFor(s, boss); up.push(gains()); s.drops = []; const n = s.hero.seen['first:boss_corpse_immortal']; expect(n).toBe(true);
    } for (const l of up) expect(l.some((u) => u >= 0.15 && u < 0.35), l.join()).toBe(true);
  });
});
