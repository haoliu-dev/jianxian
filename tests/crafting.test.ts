import { describe, expect, it } from 'vitest';
import { DB, need } from '../src/data/registry';
import { CLASS_IDS, type ItemQuality } from '../src/data/types';
import { LOOT, SOCKET_CAP, gemUpgradeChance } from '../src/data/loot_tables';
import * as C from '../src/sim/crafting';
import { ANCIENT, affixRange, legendaryPool, rollItem } from '../src/sim/itemgen';
import { rollQuality } from '../src/sim/loot';
import { serialize } from '../src/sim/save';
import { refreshHero } from '../src/sim/hero';
import { Arena } from './helpers/arena';
import type { Sim } from '../src/sim/sim';

const rich = (cls: 'sword' | 'talisman' | 'monk' = 'sword', lv = 60): Sim => { const s = new Arena(cls, null, lv).sim; s.hero.gold = 1e9; s.hero.materials = { dust: 1e6, essence: 1e6, ember: 1e6 }; return s; };
const wallet = (s: Sim): number[] => [s.hero.gold, s.hero.materials.dust ?? 0, s.hero.materials.essence ?? 0, s.hero.materials.ember ?? 0];
const paid = (a: number[], b: number[]): C.Cost => ({ gold: a[0]! - b[0]!, dust: a[1]! - b[1]!, essence: a[2]! - b[2]!, ember: a[3]! - b[3]! });
const full = (c: C.Cost): C.Cost => ({ gold: 0, dust: 0, essence: 0, ember: 0, ...c });
const bag0 = { at: 'bag', i: 0 } as const;
const put = (s: Sim, q: ItemQuality, o: object = {}): ReturnType<typeof rollItem> => { const it = rollItem(s, 60, { quality: q, ...o }); s.hero.bag[0] = it; return it; };
/** 失败的命令不得改变任何存档内容。 */
const refuses = (s: Sim, f: () => { ok: boolean }): void => { const snap = (): string => JSON.stringify({ ...serialize(s), savedAt: 0 }); const b = snap(); expect(f().ok).toBe(false); expect(snap()).toBe(b); };

describe('物品生成', () => {
  it('每派×每品质×各物等：词缀数、互斥、门派、区间、命名', () => {
    for (const cls of CLASS_IDS) { const s = rich(cls); for (const lv of [1, 8, 15, 25, 40, 60]) for (const q of ['common', 'magic', 'rare', 'legendary', 'set'] as const) for (let n = 0; n < 40; n++) {
      const it = rollItem(s, lv, { quality: q }), b = need(DB.itemBases, it.base); expect(!b.cls || b.cls === cls, it.name).toBe(true); expect(it.name).toBeTruthy(); const g = it.affixes.map((a) => need(DB.affixes, a.id).group); expect(new Set(g).size, it.name).toBe(g.length);
      for (const a of it.affixes) { const d = need(DB.affixes, a.id); expect(!d.cls || d.cls === cls, `${it.name} ${a.id}`).toBe(true); expect(a.value).toBeGreaterThanOrEqual(Math.min(a.min, a.max) - 1e-9); expect(a.value).toBeLessThanOrEqual(Math.max(a.min, a.max) + 1e-9); expect(a.value, a.id).not.toBe(0); }
      if (it.quality === 'rare') expect(it.affixes.filter((a) => DB.affixes.get(a.id)!.tier === 'major').length / it.affixes.length).toBeGreaterThanOrEqual(0.5); if (it.legendary) { const l = need(DB.legendaries, it.legendary); expect(l.minLevel ?? 0).toBeLessThanOrEqual(lv); expect(l.cls ?? cls).toBe(cls); expect(l.notFor ?? []).not.toContain(cls); if (l.roll) { expect(it.roll).toBeGreaterThanOrEqual(l.roll.min); expect(it.roll).toBeLessThanOrEqual(l.roll.max); } }
    } }
  });
  it('宝品命名足够多样', () => { const s = rich(); const n = new Set<string>(); for (let i = 0; i < 500; i++) n.add(rollItem(s, 60, { quality: 'rare' }).name); expect(n.size).toBeGreaterThan(250); });
  it('上古：全数值区间 ×1.3，特效取上半区间', () => { const s = rich(); for (const l of DB.legendaries.values()) { if (l.cls && l.cls !== 'sword') continue; const it = rollItem(s, 60, { legendary: l.id, ancientChance: 1 }); expect(it.ancient).toBe(true); for (const a of it.affixes) { const d = need(DB.affixes, a.id), [, hi] = affixRange(d, 60); expect(a.max / hi, a.id).toBeGreaterThan(ANCIENT * 0.9); expect(a.max / hi).toBeLessThan(ANCIENT * 1.1 + (hi < 5 ? 0.3 : 0)); } if (l.roll) expect(it.roll).toBeGreaterThanOrEqual((l.roll.min + l.roll.max) / 2 - (l.roll.step ?? 0.01)); } });
  it('怜悯：连续无橙青至上限必出，出后清零', () => { const s = rich(); s.hero.pity = LOOT.pity.cap; expect(['legendary', 'set']).toContain(rollQuality(s, 1)); expect(s.hero.pity).toBe(0); });
});

describe('炼器命令', () => {
  it('分解/出售：给料给钱、退宝石；上锁与穿戴中拒绝', () => {
    for (const q of ['common', 'magic', 'rare', 'legendary'] as const) { const s = rich(); const it = put(s, q); const w = wallet(s), r = C.salvage(s, bag0); expect(r.ok).toBe(true); expect(s.hero.bag[0]).toBeNull(); expect(paid(wallet(s), w)).toEqual(full(C.salvageValue(it))); }
    const s = rich(); const it = put(s, 'rare', { slot: 'weapon' }); it.sockets = [{ gem: 'gem_fire', tier: 3 }]; it.locked = true; refuses(s, () => C.salvage(s, bag0)); refuses(s, () => C.sell(s, bag0)); refuses(s, () => C.salvage(s, { at: 'equip', slot: 'weapon' })); C.toggleLock(s, bag0); const g = s.hero.gold; expect(C.sell(s, bag0).ok).toBe(true); expect(s.hero.gold - g).toBe(C.sellValue(it)); expect(C.gemCount(s, 'gem_fire', 3)).toBe(1);
  });
  it('一键分解只动上限以内的未锁物品', () => { const s = rich(); s.hero.bag.fill(null); (['common', 'magic', 'rare', 'legendary'] as const).forEach((q, i) => { s.hero.bag[i] = rollItem(s, 60, { quality: q }); }); s.hero.bag[4] = { ...rollItem(s, 60, { quality: 'common' }), locked: true }; const r = C.salvageAll(s, 'rare'); expect(r.ok && r.count).toBe(3); expect(s.hero.bag.filter(Boolean).length).toBe(2); refuses(s, () => C.salvageAll(s, 'rare')); });
  it('洗炼：出两候选、只能一直洗同一条、涨价、可保留原词缀、缺料拒绝', () => {
    const s = rich(); const it = put(s, 'rare'); const old = { ...it.affixes[1]! }, c0 = C.reforgeCost(it), w = wallet(s); const r = C.reforge(s, bag0, 1); expect(paid(w, wallet(s))).toEqual(full(c0)); if (!r.ok) throw new Error(r.reason); expect(r.options.length).toBe(2); refuses(s, () => C.reforge(s, bag0, 1)); expect(C.reforgePick(s, bag0, -1).ok).toBe(true); expect(it.affixes[1]!.value).toBe(old.value);
    refuses(s, () => C.reforge(s, bag0, 0)); expect(C.reforgeCost(it).gold!).toBeGreaterThan(c0.gold!); const r2 = C.reforge(s, bag0, 1); if (!r2.ok) throw new Error(r2.reason); C.reforgePick(s, bag0, 1); expect(it.affixes[1]!.id).toBe(r2.options[1]!.id); const g = it.affixes.map((a) => need(DB.affixes, a.id).group); expect(new Set(g).size).toBe(g.length); s.hero.materials.dust = 0; refuses(s, () => C.reforge(s, bag0, 1)); refuses(s, () => C.reforgePick(s, bag0, 0));
  });
  it('铸造：部位与品质准确；行囊满/缺料/无可铸时拒绝且不扣费', () => {
    const s = rich(); for (const slot of Object.keys(LOOT.slot) as (keyof typeof LOOT.slot)[]) for (const q of ['rare', 'legendary'] as const) { s.hero.bag.fill(null); const w = wallet(s), r = C.forge(s, slot, q); if (!r.ok) throw new Error(slot + r.reason); expect(C.slotOf(r.item)).toBe(slot); expect(r.item.quality).toBe(q); expect(paid(w, wallet(s))).toEqual(full(C.forgeCost(q, slot, 60))); }
    s.hero.bag.fill(rollItem(s, 1)); refuses(s, () => C.forge(s, 'weapon', 'rare')); s.hero.bag.fill(null); s.hero.gold = 0; refuses(s, () => C.forge(s, 'weapon', 'rare')); const lo = rich('sword', 1); const none = (Object.keys(LOOT.slot) as (keyof typeof LOOT.slot)[]).filter((x) => !legendaryPool('sword', 1, x).length); expect(none.length).toBeGreaterThan(0); for (const x of none) refuses(lo, () => C.forge(lo, x, 'legendary'));
  });
  it('重铸：同名同件、保留宝石与锁；普通物品拒绝', () => { const s = rich(); const it = put(s, 'legendary', { legendary: 'leg_wuming' }); it.sockets = [{ gem: 'gem_ice', tier: 2 }]; it.locked = true; const r = C.recast(s, bag0); if (!r.ok) throw new Error(r.reason); const n = s.hero.bag[0]!; expect([n.legendary, n.uid, n.locked, n.sockets![0]!.gem]).toEqual(['leg_wuming', it.uid, true, 'gem_ice']); put(s, 'rare'); refuses(s, () => C.recast(s, bag0)); const st = put(s, 'set'); const q = C.recast(s, bag0); expect(q.ok && q.item.setPiece).toBe(st.setPiece); });
  it('开孔与镶嵌：至上限为止，换石退旧石，镶嵌即改属性，传说宝石唯一', () => {
    const s = rich(); s.hero.equip.chest = { ...rollItem(s, 60, { quality: 'rare', slot: 'chest' }), sockets: [] }; const E = { at: 'equip', slot: 'chest' } as const; expect(C.drill(s, E).ok).toBe(true); expect(C.drill(s, E).ok).toBe(true); expect(s.hero.equip.chest.sockets!.length).toBe(SOCKET_CAP.chest); refuses(s, () => C.drill(s, E));
    s.hero.gems = { 'gem_jade:7': 1, 'gem_jade:0': 1, 'L:lg_shizhan': 5 }; refreshHero(s); const g = need(DB.gems, 'gem_jade').effects.find((e) => e.slots.includes('chest'))!; const v = s.player.stats.get(g.stat); expect(C.socket(s, E, 0, 'gem_jade', 7).ok).toBe(true); expect(s.player.stats.get(g.stat)).toBeGreaterThan(v); expect(C.gemCount(s, 'gem_jade', 7)).toBe(0); C.socket(s, E, 0, 'gem_jade', 0); expect(C.gemCount(s, 'gem_jade', 7)).toBe(1); expect(C.unsocket(s, E, 0).ok).toBe(true); expect(s.player.stats.get(g.stat)).toBe(v); refuses(s, () => C.unsocket(s, E, 0)); refuses(s, () => C.socket(s, E, 0, 'lg_shizhan')); refuses(s, () => C.socket(s, E, 0, 'gem_fire', 3));
    s.hero.equip.ring1 = { ...rollItem(s, 60, { quality: 'rare', slot: 'ring' }), sockets: [null] }; const R = { at: 'equip', slot: 'ring1' } as const; expect(C.socket(s, R, 0, 'lg_shizhan').ok).toBe(true); expect(s.hero.equip.ring1.sockets![0]!.tier).toBe(4); refuses(s, () => C.socket(s, R, 0, 'lg_shizhan')); const ids = new Set<string>(); for (let i = 0; i < 7; i++) ids.add(C.grantLegendaryGem(s)!); expect(ids.has('lg_shizhan')).toBe(false); expect(ids.size).toBe(7); expect(C.grantLegendaryGem(s)).toBeNull();
    const u = C.upgradeLegendaryGem(s, 'lg_shizhan', 20); expect(u.ok && u.success && u.level).toBe(5); expect(s.hero.equip.ring1.sockets![0]!.tier).toBe(5); expect(gemUpgradeChance(20, 10)).toBeLessThan(0.05);
  });
  it('宝石合成：三合一，缺石/顶阶拒绝', () => { const s = rich(); s.hero.gems = { 'gem_fire:0': 4, 'gem_fire:7': 3 }; const w = wallet(s); expect(C.combineGems(s, 'gem_fire', 0).ok).toBe(true); expect(paid(w, wallet(s))).toEqual(full(C.combineCost(0))); expect([C.gemCount(s, 'gem_fire', 0), C.gemCount(s, 'gem_fire', 1)]).toEqual([1, 1]); refuses(s, () => C.combineGems(s, 'gem_fire', 0)); refuses(s, () => C.combineGems(s, 'gem_fire', 7)); });
  it('万宝录：提取销毁原物、只收更好的、三位各限部位与门派', () => {
    const s = rich(); const it = put(s, 'legendary', { legendary: 'leg_wuming' }); it.roll = 1.5; expect(C.extract(s, bag0).ok).toBe(true); expect([s.hero.bag[0], s.hero.codex.leg_wuming]).toEqual([null, 1.5]); put(s, 'legendary', { legendary: 'leg_wuming' }).roll = 1.4; refuses(s, () => C.extract(s, bag0)); expect(C.setCodex(s, 0, 'leg_wuming').ok).toBe(true); expect(s.player.powers.has('codex:leg_wuming')).toBe(true); refuses(s, () => C.setCodex(s, 1, 'leg_wuming')); refuses(s, () => C.setCodex(s, 0, 'leg_duanzhang')); s.hero.codex.leg_lihuo = 1; refuses(s, () => C.setCodex(s, 0, 'leg_lihuo')); expect(C.setCodex(s, 0, null).ok).toBe(true); expect(s.player.powers.has('codex:leg_wuming')).toBe(false); put(s, 'rare'); refuses(s, () => C.extract(s, bag0));
  });
  it('赌装：部位准确、只出灵品以上、橙青约 6%', () => { const s = rich(); let hi = 0; const N = 4000; for (let i = 0; i < N; i++) { s.hero.bag.fill(null); s.hero.gold = 1e9; const r = C.gamble(s, 'ring'); if (!r.ok) throw new Error(r.reason); expect(C.slotOf(r.item)).toBe('ring'); expect(r.item.quality).not.toBe('common'); if (r.item.quality === 'legendary' || r.item.quality === 'set') hi++; } expect(hi / N).toBeGreaterThan(0.045); expect(hi / N).toBeLessThan(0.08); s.hero.gold = 0; refuses(s, () => C.gamble(s, 'ring')); });
  it('丹药与药剂：境界、花费、换用、互斥', () => { const s = rich(); s.hero.realm = 0; refuses(s, () => C.brewPotion(s, 'zhuji')); s.hero.realm = 2; expect(C.brewPotion(s, 'zhuji').ok).toBe(true); expect(s.hero.potionId).toBe('zhuji'); refuses(s, () => C.brewPotion(s, 'zhuji')); expect(C.selectPotion(s, 'basic').ok).toBe(true); refuses(s, () => C.selectPotion(s, 'dacheng')); expect(C.drinkElixir(s, 'elx_might').ok).toBe(true); expect(C.drinkElixir(s, 'elx_iron').ok).toBe(true); expect([!!s.player.status('elx_might'), !!s.player.status('elx_iron')]).toEqual([false, true]); s.hero.gold = 0; expect(C.drinkElixir(s, 'elx_might').ok).toBe(false); });
  it('道行：四系轮流得点，不能透支或超上限，可重置', () => { const s = rich(); s.hero.paragonLevel = 10; expect(C.PARAGON_GROUPS.map((g) => C.paragonPoints(s, g).total)).toEqual([3, 3, 2, 2]); const p = [...DB.paragon.values()].find((x) => x.group === 'offense')!; const r = C.spendParagon(s, p.id, 99); expect(r.ok && r.added).toBe(3); refuses(s, () => C.spendParagon(s, p.id)); s.hero.paragonLevel = 1e6; C.spendParagon(s, p.id, 1e6); expect(s.hero.paragon[p.id]).toBe(p.max); C.resetParagon(s); expect(s.hero.paragon).toEqual({}); });
});
