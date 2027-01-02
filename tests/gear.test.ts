import { describe, expect, it } from 'vitest';
import { CHARM, charmsOf, MAX_RANK } from '../src/data/charms';
import { artOf, attrsOf, CAP, capOf, CELLS, GEAR, rollSpan as span } from '../src/data/gear';
import { DB } from '../src/data/registry';
import { CLASS_IDS, SLOT_CATS, SLOTS, type ClassId } from '../src/data/types';
import { temperAll, temperAllView, temperCap } from '../src/sim/crafting';
import { rankOf, refreshHero, wornOf } from '../src/sim/hero';
import { evaluate } from '../src/sim/itemeval';
import { collectDrops } from '../src/sim/loot';
import { removePower } from '../src/sim/powers';
import { attach, charmView, dropScroll, gainCharm, giveCharm, giftText, nextCharm, pendingCharm, rollScroll, seenCharm, wearCharm } from '../src/sim/scrolls';
import { Arena } from './helpers/arena';

const LAYERS = [0, 1, 5, 12, 29, 30, 31, 45, 60, 99, 150];
/** 六件全到顶 */
const topped = (cls: ClassId, lv: number, layer: number): Arena => { const a = new Arena(cls, 0.5, lv), h = a.sim.hero; removePower(a.p, 'arena'); h.stats.rift_best = layer; for (const r of DB.realms.values()) if (r.level <= lv) h.realm = Math.max(h.realm, r.id); for (const s of SLOTS) h.gear[s].attrs = attrsOf(s).map((x) => capOf(s, x, lv, layer)); a.refresh(); return a; };

describe('数值表', () => {
  it('六件各三条，前四件各管一个键；上限随等级、层数只涨不跌', () => {
    expect(SLOTS).toHaveLength(6); expect(CELLS).toHaveLength(18); expect(SLOTS.map((s) => GEAR[s].key).filter(Boolean)).toEqual([...SLOT_CATS]);
    for (const c of CELLS) { let p = 0; for (let lv = 1; lv <= 60; lv++) { const v = capOf(c.slot, c.attr, lv, 0); expect(v, c.slot + c.attr + lv).toBeGreaterThanOrEqual(p); p = v; } for (let L = 0; L <= 150; L++) { const v = capOf(c.slot, c.attr, 60, L); expect(v).toBeGreaterThanOrEqual(p); p = v; } }
  });
  it('满级以后只有攻击、气血、暴击伤害、专精随层数长', () => { const grow = new Set(CELLS.filter((c) => capOf(c.slot, c.attr, 60, 100) > capOf(c.slot, c.attr, 60, 30) + 1e-9).map((c) => c.attr)); expect([...grow].sort()).toEqual(['atk', 'critdmg', 'life', 'mastery']); });
  it('灵卷掷多少次都不越上限，也不低于下限；越深下限越高', () => {
    const a = new Arena('sword', null, 1), s = a.sim; for (const lv of [1, 7, 20, 33, 47, 60]) for (const L of lv < 60 ? [0] : LAYERS) { const [lo, hi] = span(L); expect(hi).toBeLessThanOrEqual(1); expect(lo).toBeGreaterThanOrEqual(0.69); for (let i = 0; i < 400; i++) { const r = rollScroll(s, lv, L)!, cap = capOf(r.slot, r.attr, lv, L); expect(r.value, `${lv}级${L}层${r.slot}${r.attr}`).toBeLessThanOrEqual(cap + 1e-9); expect(r.value).toBeGreaterThanOrEqual(cap * lo - 0.0011); } } expect(span(30)[0]).toBeGreaterThan(span(1)[0]);
  });
  it('六件全到顶、境界圆满，暴击、冷却、攻速、移速也不越全身上限', () => {
    for (const cls of CLASS_IDS) for (const [lv, L] of [[20, 0], [40, 0], [60, 0], [60, 30], [60, 150]] as const) { const S = topped(cls, lv, L).sim.player.stats, w = `${cls} ${lv}级 ${L}层`; expect(S.get('critChance'), w).toBeLessThanOrEqual(CAP.critChance + 1e-9); expect(S.get('cooldown'), w).toBeLessThanOrEqual(CAP.cooldown + 1e-9); expect(S.get('attackSpeed') - 1, w).toBeLessThanOrEqual(CAP.attackSpeed + 1e-9); expect(S.get('moveSpeed') / new Arena(cls, 0.5, lv).p.stats.get('moveSpeed') - 1, w).toBeLessThanOrEqual(CAP.moveSpeed + 1e-9); }
  });
  it('每件每境界都有名字和画', () => { for (const c of CLASS_IDS) for (const s of SLOTS) { const n = [0, 2, 4].map((r) => artOf(s, c, r)); expect(new Set(n.map((x) => x.id)).size).toBe(3); expect(n.every((x) => x.name.length > 1)).toBe(true); } });
});

describe('自动择优', () => {
  it('只高不低：乱掉三千张，每格一路只涨；一路附下去伤害坚韧不掉', () => {
    const a = new Arena('monk', null, 60), s = a.sim, seen = new Map<string, number>(), e0 = evaluate(s); for (let i = 0; i < 3000; i++) { const r = rollScroll(s, 60, i % 40)!, k = r.slot + r.attr, was = s.hero.gear[r.slot].attrs[attrsOf(r.slot).indexOf(r.attr)]!; const got = attach(s, r), now = s.hero.gear[r.slot].attrs[attrsOf(r.slot).indexOf(r.attr)]!; expect(now).toBeGreaterThanOrEqual(seen.get(k) ?? 0); if (got === null) expect(now).toBe(was); else expect(now).toBe(r.value); seen.set(k, now); } const e1 = evaluate(s); expect(e1.damage).toBeGreaterThan(e0.damage * 2); expect(e1.toughness).toBeGreaterThan(e0.toughness * 1.5); expect(seen.size).toBe(18);
  });
  it('换区把地上的收走时也照样附上', () => { const a = new Arena('sword', null, 30), s = a.sim; for (let i = 0; i < 30; i++) dropScroll(s, 30, 0, a.ox, a.oz, i); collectDrops(s); expect(s.drops).toHaveLength(0); expect(SLOTS.reduce((n, k) => n + s.hero.gear[k].attrs.filter(Boolean).length, 0)).toBeGreaterThan(6); });
});

describe('特效', () => {
  it('基础款白送，不占掉落；首通那张与写着的一致；先补没有的，再升品，五品到顶后给余烬', () => {
    const a = new Arena('talisman', null, 60), s = a.sim, h = s.hero; h.worn = {}; for (const k of SLOT_CATS) { const on = charmView(s, k).find((r) => r.on)!; expect(on.def.base).toBe(true); expect(on.rank).toBe(1); }
    const got: string[] = []; for (let i = 0; i < 8; i++) { const n = nextCharm(s)!; expect(n.fresh).toBe(true); expect(giftText(s)).toContain(`得新特效「${n.name}」`); giveCharm(s, a.ox, a.oz, { fresh: true }); expect(s.drops.at(-1)!.key).toBe(n.id); collectDrops(s); got.push(n.id); } expect(new Set(got).size).toBe(8); expect(got.every((id) => !CHARM.get(id)!.base && CHARM.get(id)!.cls === 'talisman')).toBe(true); expect(new Set(got.slice(0, 4).map((id) => CHARM.get(id)!.key)).size, '头四张一键一张').toBe(4);
    expect(nextCharm(s)!.fresh).toBe(false); expect(giftText(s)).toContain('升品'); for (let i = 0; i < 48; i++) { giveCharm(s, a.ox, a.oz, { fresh: true }); collectDrops(s); } expect(charmsOf('talisman').every((c) => rankOf(h, c.id) === MAX_RANK)).toBe(true); expect(nextCharm(s)).toBeNull(); const e = h.ember; giveCharm(s, a.ox, a.oz, { fresh: true }); expect(s.drops.at(-1)!.kind).toBe('ember'); collectDrops(s); expect(h.ember).toBeGreaterThan(e);
  });
  it('同时掉两张也不会给同一张新的', () => { const a = new Arena('sword', null, 60), s = a.sim; giveCharm(s, a.ox, a.oz, { fresh: true }); giveCharm(s, a.ox, a.oz, { fresh: true }); const k = s.drops.filter((d) => d.kind === 'charm').map((d) => d.key); expect(new Set(k).size).toBe(2); });
  it('没解锁的键不掉那一键的特效', () => { const a = new Arena('sword', null, 1), s = a.sim; for (let i = 0; i < 6; i++) { giveCharm(s, a.ox, a.oz, { fresh: true }); } expect(s.drops.every((d) => d.kind !== 'charm' || CHARM.get(d.key)!.key !== 'ultimate')).toBe(true); });
  it('得了先待看，不替人换；换上、换回、看过各归各', () => {
    const a = new Arena('sword', null, 60), s = a.sim, h = s.hero; h.worn = {}; refreshHero(s); gainCharm(s, 'kunlong'); gainCharm(s, 'pozhan'); expect(wornOf(h).core).toBe('duanzhang'); expect(pendingCharm(s)).toMatchObject({ now: { id: 'duanzhang' }, next: { id: 'kunlong' } }); expect(wearCharm(s, 'kunlong').ok).toBe(true); expect(wornOf(h).core).toBe('kunlong'); expect(h.fresh).toEqual(['pozhan']); expect(wearCharm(s, 'duanzhang').ok).toBe(true); expect(wornOf(h).core).toBe('duanzhang'); seenCharm(s, 'pozhan'); expect(pendingCharm(s)).toBeNull(); expect(wearCharm(s, 'jianxin').ok).toBe(false);
  });
  it('头一只精英必给一张新特效', () => { const a = new Arena('monk', null, 3), s = a.sim; a.hit(a.dummy(0, 2, { life: 1, tier: 'blue' })); expect(s.drops.filter((d) => d.kind === 'charm')).toHaveLength(1); a.run(3); expect(s.hero.fresh).toHaveLength(1); });
  it('每段说明不过三十字、两个数', () => { for (const c of CLASS_IDS.flatMap((x) => charmsOf(x))) { expect([...c.text].length, c.name).toBeLessThanOrEqual(30); expect((c.text.match(/[0-9]+|[一二两三四五六七八九十百半]+(?=[成倍秒柄道次枚个团张片层米])/g) ?? []).length, c.text).toBeLessThanOrEqual(2); } });
});

describe('强化', () => {
  it('一键花掉余烬，伤害坚韧都不掉，涨多少与写着的一致；不够时说差多少', () => {
    for (const c of CLASS_IDS) { const s = topped(c, 40, 0).sim, h = s.hero; h.ember = 4000; const v = temperAllView(s), e0 = evaluate(s), was = JSON.stringify(Object.values(h.gear).map((g) => g.attrs)); expect(v.count).toBeGreaterThan(6); const r = temperAll(s); expect(r).toMatchObject({ ok: true, count: v.count }); expect(h.ember).toBe(4000 - v.ember); const e1 = evaluate(s); expect(e1.damage / e0.damage - 1).toBeCloseTo(v.damage, 5); expect(e1.toughness / e0.toughness - 1).toBeCloseTo(v.toughness, 5); expect(e1.damage).toBeGreaterThan(e0.damage); expect(JSON.stringify(Object.values(h.gear).map((g) => g.attrs))).toBe(was); for (const k of SLOTS) expect(h.gear[k].temper).toBeLessThanOrEqual(temperCap(s)); h.ember = 0; const no = temperAll(s); expect(no.ok).toBe(false); expect(no.ok ? '' : no.reason).toMatch(/还差 \d+ 余烬|上限/); }
  });
});
