import { describe, expect, it } from 'vitest';
import { EventBus, type EventMap } from '../src/core/events';
import { DB, need } from '../src/data/registry';
import { SLOTS } from '../src/data/types';
import { Sim } from '../src/sim/sim';
import { LOOT, PICKUP } from '../src/data/loot_tables';
import { rollItem } from '../src/sim/itemgen';
import { equipBest, isUpgrade, upgradeScore } from '../src/sim/itemeval';
import { emberOf, homeEase, keepQuality, spawnDrop, stow } from '../src/sim/loot';
import { grantXp, setRune } from '../src/sim/hero';
import { deserialize, serialize } from '../src/sim/save';
import { Arena } from './helpers/arena';

const setup = (lv = 30) => { const a = new Arena('sword', null, lv), got: EventMap['drop:pickup'][] = []; a.sim.bus.on('drop:pickup', (e) => got.push(e)); a.sim.hero.bag.fill(null); return { a, s: a.sim, got }; };
const legend = (s: Arena['sim']) => rollItem(s, 30, { quality: 'legendary' });

describe('自动拾取', () => {
  it('不碰任何键：落地→停留→飞来入包，离得再远也到', () => { const { a, s, got } = setup(); spawnDrop(s, { kind: 'ember', amount: 7 }, a.p.x + 18, a.p.z); const g = s.hero.ember; a.run(2); expect(s.hero.ember - g).toBe(7); expect(got.length).toBe(1); expect(s.drops.length).toBe(0); });
  it('仙器停留明显更久，让光柱与音效炸完', () => { const { a, s } = setup(); const at: Record<string, number> = {}, land: Record<string, number> = {}; s.bus.on('drop:land', (e) => { land[e.kind] = s.time; }); s.bus.on('drop:fly', (e) => { at[e.kind] = s.time; }); const it = legend(s); spawnDrop(s, { kind: 'item', item: it, quality: 'legendary', name: it.name }, a.p.x + 3, a.p.z); spawnDrop(s, { kind: 'ember' }, a.p.x + 3, a.p.z); a.run(2.5); expect(at.item! - land.item!).toBeGreaterThan(PICKUP.hold.high - 0.05); expect(at.ember! - land.ember!).toBeLessThan(0.35); });
  it('飞行越来越快，先微微后撤，终点必到', () => { expect(homeEase(0)).toBeCloseTo(0, 9); expect(homeEase(1)).toBeCloseTo(1, 9); expect(homeEase(0.3)).toBeLessThan(0); for (let u = 0.4; u < 0.95; u += 0.05) expect(homeEase(u + 0.05) - homeEase(u)).toBeGreaterThan(homeEase(u) - homeEase(u - 0.05)); });
  it('连续余烬序号递增，停一会儿归零', () => { const { a, s, got } = setup(); for (let i = 0; i < 5; i++) spawnDrop(s, { kind: 'ember' }, a.p.x + 2, a.p.z, i); a.run(2); expect(got.map((e) => e.chain)).toEqual([0, 1, 2, 3, 4]); spawnDrop(s, { kind: 'ember' }, a.p.x + 2, a.p.z); a.run(2.5); expect(got.at(-1)!.chain).toBe(0); });
  it('倒下时原地等；换区时地上的东西一并收走', () => { const { a, s, got } = setup(); a.p.dead = true; spawnDrop(s, { kind: 'ember', amount: 3 }, a.p.x + 2, a.p.z); a.run(1.5); expect(got.length).toBe(0); a.p.dead = false; const g = s.hero.ember; s.enterArea('qingming_road', 5); expect(s.hero.ember - g).toBe(3); expect(s.drops.length).toBe(0); });
  it('精血只在受伤时飞来', () => { const { a, s, got } = setup(); a.p.life = a.p.maxLife; spawnDrop(s, { kind: 'orb' }, a.p.x + 2, a.p.z); a.run(1.5); expect(got.length).toBe(0); a.p.life = a.p.maxLife * 0.5; a.run(1); expect(got[0]?.kind).toBe('orb'); });
});

describe('自动分解与换装', () => {
  it('低于保留品质且不是提升的化为余烬；提升必留并标记', () => {
    const { a, s, got } = setup(40); for (const k of ['weapon', 'boots'] as const) s.hero.equip[k] = rollItem(s, 40, { quality: 'legendary', slot: k }); s.addToBag(rollItem(s, 40, { quality: 'legendary', slot: 'boots' })); s.hero.bag.fill(null); expect(keepQuality(s)).toBe('legendary');
    const junk = rollItem(s, 3, { quality: 'rare', slot: 'boots' }), e = s.hero.ember; spawnDrop(s, { kind: 'item', item: junk, quality: 'rare', name: junk.name }, a.p.x, a.p.z); a.run(2); expect(got[0]).toMatchObject({ upgrade: false, ember: emberOf(junk), uid: junk.uid }); expect(s.hero.ember - e).toBe(emberOf(junk)); expect(s.hero.bag.some(Boolean)).toBe(false);
    s.hero.equip.chest = rollItem(s, 2, { quality: 'magic', slot: 'chest' }); const up = rollItem(s, 40, { quality: 'magic', slot: 'chest' }); expect(isUpgrade(s, up)).toBe(true); spawnDrop(s, { kind: 'item', item: up, quality: 'magic', name: up.name }, a.p.x, a.p.z); a.run(2); expect(got[1]).toMatchObject({ upgrade: true, ember: 0 }); expect(s.hero.bag).toContain(up);
  });
  it('空部位捡到就穿上；已有装备的不擅自替换', () => {
    const { a, s, got } = setup(20); delete s.hero.equip.head; const one = rollItem(s, 20, { quality: 'magic', slot: 'head' }); spawnDrop(s, { kind: 'item', item: one, quality: 'magic', name: one.name }, a.p.x, a.p.z); a.run(2); expect(s.hero.equip.head).toBe(one); expect(s.hero.bag).not.toContain(one); expect(got[0]).toMatchObject({ worn: true, ember: 0 });
    const two = rollItem(s, 20, { quality: 'legendary', slot: 'head' }); spawnDrop(s, { kind: 'item', item: two, quality: 'legendary', name: two.name }, a.p.x, a.p.z); a.run(2); expect(s.hero.equip.head).toBe(one); expect(got[1]).toMatchObject({ worn: false });
  });
  it('默认只留仙器，不强的宝品当场化烬；可改为保留宝品', () => { const { s } = setup(5); expect(keepQuality(s)).toBe('legendary'); s.hero.keep = 'rare'; expect(keepQuality(s)).toBe('rare'); });
  it('背包永不满：先化最弱的未锁物；全部上锁则化新到的', () => { const { s } = setup(); const junk = rollItem(s, 1, { quality: 'magic', slot: 'weapon' }); s.hero.equip.weapon = rollItem(s, 30, { quality: 'legendary', slot: 'weapon' }); s.hero.bag = s.hero.bag.map(() => legend(s)); s.hero.bag[17] = junk; const n = legend(s); expect(stow(s, n)).toBe(true); expect(s.hero.bag[17]).toBe(n); for (const b of s.hero.bag) b!.locked = true; const e = s.hero.ember; expect(s.addToBag(legend(s))).toBe(false); expect(s.hero.ember).toBe(e); });
  it('一键换装后包里不再有更强的，评估带缓存且换装后失效', () => { const { s } = setup(); for (let i = 0; i < 40; i++) s.hero.bag[i] = rollItem(s, 30, { quality: 'rare' }); expect(equipBest(s)).toBeGreaterThan(5); for (const b of s.hero.bag) if (b) expect(upgradeScore(s, b)).toBeLessThanOrEqual(0.05); expect(equipBest(s)).toBe(0); });
});

describe('旧存档', () => {
  it('带着已删除的材料、底材、道行也能读，不崩', () => {
    const { a, s } = setup(); s.hero.bag[0] = rollItem(s, 30, { quality: 'rare' }); const d = JSON.parse(JSON.stringify(serialize(s))) as ReturnType<typeof serialize>, h = d.hero as Record<string, any>; delete h.ember; delete h.temper; delete h.keep; h.materials = { dust: 9 }; h.bag[1] = { ...h.bag[0], base: 'gone' }; h.paragon = { dx_luck: 3 }; h.paragonLevel = 5;
    deserialize(s, d); s.enterArea('qingming_road', 3); expect(s.hero.ember).toBe(0); expect(s.hero.bag[1]).toBeNull(); expect(s.hero.paragon).toEqual({}); a.run(0.5);
  });
});

describe('首枚符纹自动附上', () => {
  it('升到即附、招式栏同步；玩家亲手卸下的不再代劳', () => {
    const { s } = setup(1); const h = s.hero; h.level = 1; h.xp = 0; h.runes = {}; const got: string[] = []; s.bus.on('player:level', (e) => got.push(...(e.autoRunes ?? []))); const to = (n: number): void => { while (h.level < n) grantXp(s, 5000); };
    to(20); expect(got.length).toBeGreaterThan(2); expect(new Set(got).size).toBe(got.length); for (const x of h.slots) if (x) expect(x.rune).toBe(h.runes[x.skill] ?? null);
    const id = Object.keys(h.runes)[0]!; setRune(s, id, null); to(30); expect(h.runes[id]).toBeNull();
  });
});

describe('旧存档带功业字段', () => {
  it('照常读入，字段不再留存', () => {
    const { s } = setup(20); s.hero.ember = 321; const d = JSON.parse(JSON.stringify(serialize(s))) as ReturnType<typeof serialize>; d.hero.achievements = { ach_kill1: true, ach_gone: true };
    deserialize(s, d); s.enterArea('qingming_road', 3); expect(s.hero.level).toBe(20); expect(s.hero.ember).toBe(321); expect('achievements' in s.hero).toBe(false); expect('achievements' in serialize(s).hero).toBe(false);
  });
});

describe('成长不断档', () => {
  it('斩够数还没变强：定向掉一件最旧部位的宝品，且确实更强；捡到后重新计数', () => {
    const { a, s, got } = setup(12); s.hero.seen.firstElite = true; for (const k of SLOTS) s.hero.equip[k] = rollItem(s, k === 'weapon' ? 3 : 12, { quality: 'rare', slot: k.replace(/\d$/, '') as 'ring' }); a.refresh();
    s.rng.chance = () => false; s.hero.dry = LOOT.dry.kills(12) - 1; a.hit(a.dummy(0, 2, { life: 1 })); a.run(2); const it = got.find((e) => e.kind === 'item')!; expect(it).toBeDefined(); expect(it.quality).toBe('rare'); expect(it.upgrade).toBe(true); expect(s.hero.dry).toBe(0); expect(equipBest(s)).toBe(1); expect(s.hero.equip.weapon!.ilvl).toBeGreaterThan(3);
  });
  it('久旱必雨先补最弱的非兵器部位；兵器再旧，两次定向也隔至少三级', () => {
    const { a, s, got } = setup(12); s.hero.seen.firstElite = true; s.rng.chance = () => false; const drop = (lv: number): string => { s.hero.level = lv; a.refresh(); got.length = 0; s.hero.dry = LOOT.dry.kills(lv); const m = a.dummy(0, 2, { life: 1 }); m.level = lv; a.hit(m); a.run(2); const e = got.find((x) => x.kind === 'item'); const it = s.hero.bag.find((b) => b?.uid === e?.uid); return it ? need(DB.itemBases, it.base).slot : ''; };
    for (const k of SLOTS) s.hero.equip[k] = rollItem(s, k === 'ring1' ? 1 : k === 'weapon' ? 5 : 12, { quality: k === 'ring1' ? 'magic' : 'rare', slot: k.replace(/\d$/, '') as 'ring' }); expect(drop(12)).toBe('ring'); equipBest(s); s.hero.stats.weapon_dry = 0; expect(drop(12)).toBe('weapon'); expect(drop(12)).not.toBe('weapon'); expect(drop(14)).not.toBe('weapon'); expect(drop(15)).toBe('weapon');
  });
  it('一键换装：换下的留在行囊，等玩家自己拆', () => { const { s } = setup(30); const old = rollItem(s, 2, { quality: 'rare', slot: 'weapon' }); s.hero.equip.weapon = old; s.hero.bag[0] = rollItem(s, 30, { quality: 'legendary', slot: 'weapon' }); const e = s.hero.ember; expect(equipBest(s)).toBe(1); expect(s.hero.bag).toContain(old); expect(s.hero.ember).toBe(e); });
});
