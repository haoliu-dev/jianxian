import { describe, expect, it } from 'vitest';
import { DB, need } from '../src/data/registry';
import { CLASS_IDS, type ItemQuality } from '../src/data/types';
import { LOOT, SOCKET_CAP } from '../src/data/loot_tables';
import * as C from '../src/sim/crafting';
import { ANCIENT, affixRange, rollItem } from '../src/sim/itemgen';
import { addGem, emberOf, rollQuality } from '../src/sim/loot';
import { serialize } from '../src/sim/save';
import { refreshHero } from '../src/sim/hero';
import { Arena } from './helpers/arena';
import type { Sim } from '../src/sim/sim';

const rich = (cls: 'sword' | 'talisman' | 'monk' = 'sword', lv = 60): Sim => { const s = new Arena(cls, null, lv).sim; s.hero.gold = 1e9; s.hero.ember = 1e6; return s; };
const wallet = (s: Sim): number[] => [s.hero.gold, s.hero.ember];
const paid = (a: number[], b: number[]): C.Cost => ({ gold: a[0]! - b[0]!, ember: a[1]! - b[1]! });
const full = (c: C.Cost): C.Cost => ({ gold: 0, ember: 0, ...c });
const bag0 = { at: 'bag', i: 0 } as const;
const put = (s: Sim, q: ItemQuality, o: object = {}): ReturnType<typeof rollItem> => { const it = rollItem(s, 60, { quality: q, ...o }); s.hero.bag[0] = it; return it; };
/** 失败的命令不得改变任何存档内容。 */
const refuses = (s: Sim, f: () => { ok: boolean }): void => { const snap = (): string => JSON.stringify({ ...serialize(s), savedAt: 0 }); const b = snap(); expect(f().ok).toBe(false); expect(snap()).toBe(b); };

describe('物品生成', () => {
  it('每派×每品质×各物等：词缀数、互斥、门派、区间、命名', () => {
    for (const cls of CLASS_IDS) { const s = rich(cls); for (const lv of [1, 8, 15, 25, 40, 60]) for (const q of ['magic', 'rare', 'legendary', 'set'] as const) for (let n = 0; n < 40; n++) {
      const it = rollItem(s, lv, { quality: q }), b = need(DB.itemBases, it.base); expect(!b.cls || b.cls === cls, it.name).toBe(true); expect(it.name).toBeTruthy(); const g = it.affixes.map((a) => need(DB.affixes, a.id).group); expect(new Set(g).size, it.name).toBe(g.length);
      for (const a of it.affixes) { const d = need(DB.affixes, a.id); expect(!d.cls || d.cls === cls, `${it.name} ${a.id}`).toBe(true); expect(a.value).toBeGreaterThanOrEqual(Math.min(a.min, a.max) - 1e-9); expect(a.value).toBeLessThanOrEqual(Math.max(a.min, a.max) + 1e-9); expect(a.value, a.id).not.toBe(0); }
      if (it.legendary) { const l = need(DB.legendaries, it.legendary); expect(l.minLevel ?? 0).toBeLessThanOrEqual(lv); expect(l.cls ?? cls).toBe(cls); expect(l.notFor ?? []).not.toContain(cls); if (l.roll) { expect(it.roll).toBeGreaterThanOrEqual(l.roll.min); expect(it.roll).toBeLessThanOrEqual(l.roll.max); } }
    } }
  });
  it('宝品命名足够多样', () => { const s = rich(); const n = new Set<string>(); for (let i = 0; i < 500; i++) n.add(rollItem(s, 60, { quality: 'rare' }).name); expect(n.size).toBeGreaterThan(250); });
  it('上古：全数值区间 ×1.3，特效取上半区间', () => { const s = rich(); for (const l of DB.legendaries.values()) { if (l.cls && l.cls !== 'sword') continue; const it = rollItem(s, 60, { legendary: l.id, ancientChance: 1 }); expect(it.ancient).toBe(true); for (const a of it.affixes) { const d = need(DB.affixes, a.id), [, hi] = affixRange(d, 60); expect(a.max / hi, a.id).toBeGreaterThan(ANCIENT * 0.9); expect(a.max / hi).toBeLessThan(ANCIENT * 1.1 + (hi < 5 ? 0.3 : 0)); } if (l.roll) expect(it.roll).toBeGreaterThanOrEqual((l.roll.min + l.roll.max) / 2 - (l.roll.step ?? 0.01)); } });
  it('怜悯：连续无橙青至上限必出，出后清零', () => { const s = rich(); s.hero.pity = LOOT.pity.cap; expect(['legendary', 'set']).toContain(rollQuality(s, 1)); expect(s.hero.pity).toBe(0); });
});

describe('炼器命令', () => {
  it('分解：给余烬、退宝石；上锁与穿戴中拒绝', () => {
    for (const q of ['magic', 'rare', 'legendary'] as const) { const s = rich(); const it = put(s, q), e = s.hero.ember, r = C.salvage(s, bag0); expect(r.ok && r.ember).toBe(emberOf(it)); expect(s.hero.bag[0]).toBeNull(); expect(s.hero.ember - e).toBe(emberOf(it)); }
    const s = rich(); const it = put(s, 'rare', { slot: 'weapon' }); it.sockets = [{ gem: 'gem_fire', tier: 3 }]; it.locked = true; refuses(s, () => C.salvage(s, bag0)); refuses(s, () => C.salvage(s, { at: 'equip', slot: 'weapon' })); C.toggleLock(s, bag0); expect(C.salvage(s, bag0).ok).toBe(true); expect(C.gemCount(s, 'gem_fire', 3)).toBe(1);
  });
  it('强化：跟部位走、立刻变强、到顶/缺料/空位拒绝、一键均匀铺开', () => {
    const s = rich('sword', 30); s.hero.temper = {}; put(s, 'rare', { slot: 'weapon' }); s.equipFromBag(0); const wd = s.player.stats.get('weaponDamage'), w = wallet(s), c = C.temperCost(s, 'weapon'); expect(C.temper(s, 'weapon').ok).toBe(true); expect(paid(w, wallet(s))).toEqual(c); expect(s.player.stats.get('weaponDamage') / wd).toBeCloseTo(1.03, 5);
    s.hero.equip.weapon = rollItem(s, 30, { quality: 'rare', slot: 'weapon' }); refreshHero(s); const n = s.player.stats.get('weaponDamage'); s.hero.temper = {}; refreshHero(s); expect(n / s.player.stats.get('weaponDamage')).toBeCloseTo(1.03, 5); refuses(s, () => C.temper(s, 'belt'));
    s.hero.equip.belt = rollItem(s, 30, { quality: 'rare', slot: 'belt' }); const r = C.temperAll(s), cap = C.temperCap(s); const worn = Object.keys(s.hero.equip).length; expect(r.ok && r.count).toBe(cap * worn); refuses(s, () => C.temper(s, 'weapon')); refuses(s, () => C.temperAll(s)); expect(C.temperReady(s)).toBeNull(); s.hero.temper = {}; s.hero.ember = 0; refuses(s, () => C.temper(s, 'weapon'));
  });
  it('洗炼：出两候选、只能一直洗同一条、涨价、可保留原词缀、缺料拒绝', () => {
    const s = rich(); const it = put(s, 'rare'); const old = { ...it.affixes[1]! }, c0 = C.reforgeCost(it), w = wallet(s); const r = C.reforge(s, bag0, 1); expect(paid(w, wallet(s))).toEqual(full(c0)); if (!r.ok) throw new Error(r.reason); expect(r.options.length).toBe(2); refuses(s, () => C.reforge(s, bag0, 1)); expect(C.reforgePick(s, bag0, -1).ok).toBe(true); expect(it.affixes[1]!.value).toBe(old.value);
    refuses(s, () => C.reforge(s, bag0, 0)); expect(C.reforgeCost(it).gold!).toBeGreaterThan(c0.gold!); const r2 = C.reforge(s, bag0, 1); if (!r2.ok) throw new Error(r2.reason); C.reforgePick(s, bag0, 1); expect(it.affixes[1]!.id).toBe(r2.options[1]!.id); const g = it.affixes.map((a) => need(DB.affixes, a.id).group); expect(new Set(g).size).toBe(g.length); s.hero.ember = 0; refuses(s, () => C.reforge(s, bag0, 1)); refuses(s, () => C.reforgePick(s, bag0, 0));
  });
  it('开孔与镶嵌：至上限为止，换石退旧石，镶嵌即改属性', () => {
    const s = rich(); s.hero.equip.chest = { ...rollItem(s, 60, { quality: 'rare', slot: 'chest' }), sockets: [] }; const E = { at: 'equip', slot: 'chest' } as const; expect(C.drill(s, E).ok).toBe(true); expect(C.drill(s, E).ok).toBe(true); expect(s.hero.equip.chest.sockets!.length).toBe(SOCKET_CAP.chest); refuses(s, () => C.drill(s, E));
    s.hero.gems = { 'gem_jade:7': 1, 'gem_jade:0': 1 }; refreshHero(s); const g = need(DB.gems, 'gem_jade').effects.find((e) => e.slots.includes('chest'))!; const v = s.player.stats.get(g.stat); expect(C.socket(s, E, 0, 'gem_jade', 7).ok).toBe(true); expect(s.player.stats.get(g.stat)).toBeGreaterThan(v); expect(C.gemCount(s, 'gem_jade', 7)).toBe(0); C.socket(s, E, 0, 'gem_jade', 0); expect(C.gemCount(s, 'gem_jade', 7)).toBe(1); expect(C.unsocket(s, E, 0).ok).toBe(true); expect(s.player.stats.get(g.stat)).toBe(v); refuses(s, () => C.unsocket(s, E, 0)); refuses(s, () => C.socket(s, E, 0, 'gem_fire', 3));
  });
  it('宝石自动三合一：入囊即合、可连锁、顶阶不合', () => { const s = rich(); s.hero.gems = { 'gem_fire:0': 2, 'gem_fire:1': 2, 'gem_fire:7': 2 }; const e: number[] = []; s.bus.on('gem:fuse', (x) => e.push(x.tier)); addGem(s, 'gem_fire', 0); expect(s.hero.gems).toEqual({ 'gem_fire:2': 1, 'gem_fire:7': 2 }); expect(e).toEqual([1, 2]); addGem(s, 'gem_fire', 7); expect(C.gemCount(s, 'gem_fire', 7)).toBe(3); });
  it('万宝录：提取销毁原物、只收更好的、三位各限部位与门派', () => {
    const s = rich(); const it = put(s, 'legendary', { legendary: 'leg_wuming' }); it.roll = 1.5; expect(C.extract(s, bag0).ok).toBe(true); expect([s.hero.bag[0], s.hero.codex.leg_wuming]).toEqual([null, 1.5]); put(s, 'legendary', { legendary: 'leg_wuming' }).roll = 1.4; refuses(s, () => C.extract(s, bag0)); expect(C.setCodex(s, 0, 'leg_wuming').ok).toBe(true); expect(s.player.powers.has('codex:leg_wuming')).toBe(true); refuses(s, () => C.setCodex(s, 1, 'leg_wuming')); refuses(s, () => C.setCodex(s, 0, 'leg_duanzhang')); s.hero.codex.leg_lihuo = 1; refuses(s, () => C.setCodex(s, 0, 'leg_lihuo')); expect(C.setCodex(s, 0, null).ok).toBe(true); expect(s.player.powers.has('codex:leg_wuming')).toBe(false); put(s, 'rare'); refuses(s, () => C.extract(s, bag0));
  });
  it('道行：四系轮流得点，不能透支或超上限，可重置', () => { const s = rich(); s.hero.paragonLevel = 10; expect(C.PARAGON_GROUPS.map((g) => C.paragonPoints(s, g).total)).toEqual([3, 3, 2, 2]); const p = [...DB.paragon.values()].find((x) => x.group === 'offense')!; const r = C.spendParagon(s, p.id, 99); expect(r.ok && r.added).toBe(3); refuses(s, () => C.spendParagon(s, p.id)); s.hero.paragonLevel = 1e6; C.spendParagon(s, p.id, 1e6); expect(s.hero.paragon[p.id]).toBe(p.max); C.resetParagon(s); expect(s.hero.paragon).toEqual({}); });
});
