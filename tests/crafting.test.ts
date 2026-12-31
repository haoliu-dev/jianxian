import { describe, expect, it } from 'vitest';
import { ATTRS, ATTR_IDS, MAINS, SUBS, span } from '../src/data/attrs';
import { DB, need } from '../src/data/registry';
import { CLASS_IDS, SLOTS, type ItemQuality, type ItemSlot, type SlotId } from '../src/data/types';
import { LOOT, TEMPER, temperCapAt } from '../src/data/loot_tables';
import * as C from '../src/sim/crafting';
import { ANCIENT, SUB_COUNT, attrAt, rollItem } from '../src/sim/itemgen';
import { compareItem, dormant, equipBest, equipBestView, evaluate, suitUp, withEquip } from '../src/sim/itemeval';
import { emberOf, rollQuality, stow } from '../src/sim/loot';
import { serialize } from '../src/sim/save';
import { SLOT, refreshHero } from '../src/sim/hero';
import { Arena } from './helpers/arena';
import type { Sim } from '../src/sim/sim';

const rich = (cls: 'sword' | 'talisman' | 'monk' = 'sword', lv = 60): Sim => { const s = new Arena(cls, null, lv).sim; s.hero.ember = 1e6; s.hero.bag.fill(null); return s; };
const bag0 = { at: 'bag', i: 0 } as const;
const put = (s: Sim, q: ItemQuality, o: object = {}, i = 0): ReturnType<typeof rollItem> => { const it = rollItem(s, 60, { quality: q, ...o }); s.hero.bag[i] = it; return it; };
const part = (k: SlotId): ItemSlot => k.replace(/\d$/, '') as ItemSlot;
/** 失败的命令不得改变任何存档内容。 */
const refuses = (s: Sim, f: () => { ok: boolean }): void => { const snap = (): string => JSON.stringify({ ...serialize(s), savedAt: 0 }); const b = snap(); expect(f().ok).toBe(false); expect(snap()).toBe(b); };

describe('物品生成', () => {
  it('每派×每品质×各物等：主属性合部位、副属性条数对且不重复、都在区间里', () => {
    for (const cls of CLASS_IDS) { const s = rich(cls); for (const lv of [1, 8, 15, 25, 40, 60]) for (const q of ['magic', 'rare', 'legendary', 'set'] as const) for (let n = 0; n < 40; n++) {
      const it = rollItem(s, lv, { quality: q }), b = need(DB.itemBases, it.base); expect(!b.cls || b.cls === cls, it.name).toBe(true); expect(it.name).toBeTruthy(); expect(it.affixes.length, it.name).toBe(SUB_COUNT[it.quality]);
      if (b.slot === 'weapon') { expect(it.main).toBeUndefined(); expect(it.damage![1]).toBeGreaterThan(it.damage![0]); } else expect(MAINS[b.slot]).toContain(it.main!.id); const ids = it.affixes.map((a) => a.id); expect(new Set([...ids, it.main?.id]).size, it.name).toBe(ids.length + 1);
      for (const a of [...it.affixes, ...(it.main ? [it.main] : [])]) { expect(a.value).toBeGreaterThan(0); expect(a.value).toBeGreaterThanOrEqual(a.min - 1e-3); expect(a.value).toBeLessThanOrEqual(a.max + 1e-3); }
      if (it.legendary) { const l = need(DB.legendaries, it.legendary); expect(l.minLevel ?? 0).toBeLessThanOrEqual(lv); expect(l.cls ?? cls).toBe(cls); expect(l.notFor ?? []).not.toContain(cls); if (l.roll) { expect(it.roll).toBeGreaterThanOrEqual(l.roll.min); expect(it.roll).toBeLessThanOrEqual(l.roll.max); } }
    } }
  });
  it('九种属性条条改变强度或手感，物等越高越好', () => { const s = rich(); for (const id of ATTR_IDS) { const d = ATTRS[id]; for (const main of [true, false]) if (main ? d.main : d.sub) { const [a] = span(id, main, 1), [b] = span(id, main, 60); expect(b, id).toBeGreaterThan(a); } for (const m of d.mods(0.1, 'sword')) { const v = withEquip(s, { boots: { ...rollItem(s, 60, { quality: 'rare', slot: 'boots' }), main: undefined, affixes: [] } }), w = withEquip(s, { boots: { ...rollItem(s, 60, { quality: 'rare', slot: 'boots' }), main: undefined, affixes: [attrAt(id, !d.sub, 60, 1)] } }); expect(w.player.stats.get(m.stat), id).toBeGreaterThan(v.player.stats.get(m.stat)); } } });
  it('宝品命名足够多样', () => { const s = rich(); const n = new Set<string>(); for (let i = 0; i < 500; i++) n.add(rollItem(s, 60, { quality: 'rare' }).name); expect(n.size).toBeGreaterThan(250); });
  it('上古：数值区间 ×1.3，特效取上半区间', () => { const s = rich(); for (const l of DB.legendaries.values()) { if (l.cls && l.cls !== 'sword') continue; const it = rollItem(s, 60, { legendary: l.id, ancientChance: 1 }); expect(it.ancient).toBe(true); for (const a of it.affixes) expect(a.max / span(a.id, false, 60)[1], a.id).toBeCloseTo(ANCIENT, 1); if (l.roll) expect(it.roll).toBeGreaterThanOrEqual((l.roll.min + l.roll.max) / 2 - (l.roll.step ?? 0.01)); } });
  it('怜悯：连续无橙青至上限必出，出后清零', () => { const s = rich(); s.hero.pity = LOOT.pity.cap; expect(['legendary', 'set']).toContain(rollQuality(s, 1)); expect(s.hero.pity).toBe(0); });
  it('堆到极限也不失控：满身上古满值、强化到顶，暴击率 ≤75%、冷却 ≤40%、移速 ≤35%', () => {
    const s = rich('sword', 60); for (const p of DB.paragon.values()) s.hero.paragon[p.id] = p.max; for (const k of SLOTS) s.hero.temper[k] = temperCapAt(60);
    for (const [id, stat, cap] of [['crit', 'critChance', 0.75], ['cdr', 'cooldown', 0.4], ['move', 'moveSpeed', 0.35]] as const) {
      s.hero.equip = {}; refreshHero(s); const base = s.player.stats.get(stat); for (const k of SLOTS) { const it = rollItem(s, 60, { quality: 'legendary', slot: part(k), ancientChance: 1 }), sl = part(k); delete it.legendary; const main = MAINS[sl].includes(id); if (main) it.main = attrAt(id, true, 60, 1, 1.18 * ANCIENT); else it.main = undefined; it.affixes = !main && SUBS[sl].includes(id) ? [attrAt(id, false, 60, 1, ANCIENT)] : []; s.hero.equip[k] = it; } refreshHero(s);
      const v = s.player.stats.get(stat); expect(v, id).toBeGreaterThan(base); expect(id === 'move' ? v / base - 1 : v, id).toBeLessThanOrEqual(cap); }
  });
});

describe('行囊里的强化', () => {
  it('跟部位走、主属性立刻涨 3%、每 5 级副属性再涨 5%，满级/缺料/空位拒绝', () => {
    const s = rich('sword', 30); s.hero.temper = {}; put(s, 'rare', { slot: 'weapon' }); s.equipFromBag(0); s.hero.equip.weapon!.affixes = [attrAt('critdmg', false, 60, 0.5)]; refreshHero(s); const wd = s.player.stats.get('weaponDamage'), cd = s.player.stats.get('critDamage'), v = C.temperView(s, 'weapon'), e = s.hero.ember;
    expect(v.ember).toBeGreaterThan(0); expect(C.temper(s, 'weapon').ok).toBe(true); expect(e - s.hero.ember).toBe(v.ember); expect(s.player.stats.get('weaponDamage') / wd).toBeCloseTo(1 + TEMPER.main, 5); expect(s.player.stats.get('critDamage')).toBeCloseTo(cd, 9);
    for (let i = 0; i < 4; i++) C.temper(s, 'weapon'); expect(s.player.stats.get('critDamage') - cd).toBeCloseTo(s.hero.equip.weapon!.affixes[0]!.value * TEMPER.sub, 5);
    s.hero.equip.weapon = { ...s.hero.equip.weapon!, uid: 9e6 }; refreshHero(s); expect(s.player.stats.get('weaponDamage') / wd).toBeCloseTo(1 + TEMPER.main * 5, 5); refuses(s, () => C.temper(s, 'belt')); s.hero.temper = {}; s.hero.ember = 0; refuses(s, () => C.temper(s, 'weapon')); refuses(s, () => C.temperAll(s));
  });
  it('一键强化：预览说多少就花多少、涨多少，花到不够为止', () => {
    const s = rich('monk', 30); s.hero.ember = 900; for (const k of SLOTS) s.hero.equip[k] = rollItem(s, 30, { quality: 'rare', slot: part(k) }); refreshHero(s); const v = C.temperAllView(s), a = evaluate(s); expect(v.count).toBeGreaterThan(5); expect(v.damage + v.toughness).toBeGreaterThan(0); expect(v.ember).toBeLessThanOrEqual(900);
    const r = C.temperAll(s), b = evaluate(s); expect(r.ok && r.count).toBe(v.count); expect(s.hero.ember).toBe(900 - v.ember); expect(b.damage / a.damage - 1).toBeCloseTo(v.damage, 6); expect(b.toughness / a.toughness - 1).toBeCloseTo(v.toughness, 6); refuses(s, () => C.temperAll(s));
  });
});

describe('拆解与撤回', () => {
  it('给余烬；上锁与穿戴中拒绝；仙器能力自动录进万宝录，只收更高的', () => {
    for (const q of ['magic', 'rare', 'legendary'] as const) { const s = rich(); const it = put(s, q), e = s.hero.ember, r = C.salvage(s, bag0); expect(r.ok && r.ember).toBe(emberOf(it)); expect(s.hero.bag[0]).toBeNull(); expect(s.hero.ember - e).toBe(emberOf(it)); }
    const s = rich(), it = put(s, 'rare', { slot: 'weapon' }); it.locked = true; refuses(s, () => C.salvage(s, bag0)); refuses(s, () => C.salvage(s, { at: 'equip', slot: 'weapon' })); C.toggleLock(s, bag0); expect(C.salvage(s, bag0).ok).toBe(true);
    put(s, 'legendary', { legendary: 'leg_wuming' }).roll = 1.5; const r = C.salvage(s, bag0); expect(r.ok && r.codex).toBe(true); expect(s.hero.codex.leg_wuming).toBe(1.5); put(s, 'legendary', { legendary: 'leg_wuming' }).roll = 1.4; const q = C.salvage(s, bag0); expect(q.ok && q.codex).toBe(false); expect(s.hero.codex.leg_wuming).toBe(1.5);
  });
  it('一键拆解：只拆标着可拆的，预览与实得相同；关行囊前可整批撤回，万宝录也退回', () => {
    const s = rich(); for (const k of SLOTS) s.hero.equip[k] = rollItem(s, 60, { quality: 'legendary', slot: part(k), ancientChance: 1 }); refreshHero(s); for (let i = 0; i < 6; i++) s.hero.bag[i] = rollItem(s, 20, { quality: 'magic' }); s.hero.bag[6] = rollItem(s, 20, { quality: 'magic' }); s.hero.bag[6].locked = true;
    s.hero.codex.leg_wuming = 1.2; const l = put(s, 'legendary', { legendary: 'leg_wuming', ancientChance: 0 }, 7); l.ilvl = 60; l.roll = 1.5; const before = JSON.stringify([s.hero.bag.filter(Boolean).map((x) => x!.uid).sort(), s.hero.codex, s.hero.ember]), p = C.salvagePlan(s); expect(p.items.length).toBeGreaterThanOrEqual(6); expect(p.items.map((x) => x.i)).not.toContain(6); for (const x of p.items) expect(x.reason).toBeTruthy();
    const e = s.hero.ember, r = C.salvageAll(s); expect(r.ok && [r.count, r.ember]).toEqual([p.items.length, p.ember]); expect(s.hero.ember - e).toBe(p.ember); expect(C.undoInfo(s)!.count).toBe(p.items.length); expect(C.undoSalvage(s).ok).toBe(true); expect(JSON.stringify([s.hero.bag.filter(Boolean).map((x) => x!.uid).sort(), s.hero.codex, s.hero.ember])).toBe(before);
    C.salvageAll(s); C.endSalvage(s); expect(C.undoInfo(s)).toBeNull(); refuses(s, () => C.undoSalvage(s));
  });
  it('余烬已花掉就不能撤回，并说明缘由', () => { const s = rich(); s.hero.ember = 0; put(s, 'rare'); C.salvage(s, bag0); s.hero.ember = 0; expect(C.undoInfo(s)!.blocked).toBeTruthy(); refuses(s, () => C.undoSalvage(s)); });
});

describe('换不换：一句结论', () => {
  it('更强、更弱、相当；弱的可拆，强的不可拆', () => {
    const s = rich(); s.hero.equip.chest = rollItem(s, 40, { quality: 'rare', slot: 'chest' }); refreshHero(s); const up = compareItem(s, rollItem(s, 60, { quality: 'legendary', slot: 'chest', ancientChance: 1 }))!; expect([up.verdict, up.salvageable]).toEqual(['better', false]); expect(up.toughness).toBeGreaterThan(0.05);
    const bad = compareItem(s, rollItem(s, 5, { quality: 'magic', slot: 'chest' }))!; expect([bad.verdict, bad.salvageable]).toEqual(['worse', true]); expect(bad.reason).toContain(s.hero.equip.chest.name); const same = compareItem(s, { ...s.hero.equip.chest, uid: 9e6 })!; expect([same.verdict, same.salvageable]).toEqual(['same', true]); expect(same.perStat.every((x) => !x.deltaText)).toBe(true);
    delete s.hero.equip.head; refreshHero(s); expect(compareItem(s, rollItem(s, 5, { quality: 'magic', slot: 'head' }))!.verdict).toBe('better');
  });
  it('没录过的仙器能力、正在凑的套装，不标可拆', () => {
    const s = rich(); for (const k of SLOTS) s.hero.equip[k] = rollItem(s, 60, { quality: 'rare', slot: part(k) }); refreshHero(s); const l = rollItem(s, 5, { legendary: 'leg_wuming', ancientChance: 0 }); expect(compareItem(s, l)!.salvageable).toBe(false); s.hero.codex.leg_wuming = 1; const c = compareItem(s, { ...l, uid: 9e6 })!; expect(c.verdict === 'worse' || c.verdict === 'same' ? c.salvageable : true).toBe(true);
    const S = need(DB.sets, 'set_duanyue').pieces, a = rollItem(s, 5, { setPiece: S[0]!.id }), b = rollItem(s, 5, { setPiece: S[1]!.id }); s.hero.bag[0] = a; expect(compareItem(s, a)!.salvageable || compareItem(s, a)!.verdict !== 'worse').toBe(true); s.hero.bag[1] = b; refreshHero(s); expect(compareItem(s, a)!.salvageable).toBe(false);
  });
  it('仙器认的招式没装上：说出是哪一招', () => { const s = rich(); const l = [...DB.legendaries.values()].find((x) => x.cls === 'sword' && x.needs && !s.hero.slots.some((q) => q?.skill === x.needs))!; const it = rollItem(s, 60, { legendary: l.id }); expect(dormant(s, it)).toContain(need(DB.skills, l.needs!).name); });
  it('一键换上：预览与结果一致，换下的留在行囊', () => { const s = rich(); for (let i = 0; i < 30; i++) s.hero.bag[i] = rollItem(s, 60, { quality: 'rare' }); const n = s.hero.bag.filter(Boolean).length + Object.keys(s.hero.equip).length, a = evaluate(s), v = equipBestView(s); expect(equipBest(s)).toBe(v.count); expect(evaluate(s).damage / a.damage - 1).toBeCloseTo(v.damage, 6); expect(s.hero.bag.filter(Boolean).length + Object.keys(s.hero.equip).length).toBe(n); });
  it('单件换不上、凑齐更强：一键把整套穿上，说得出名字和涨幅；再按没有可换的', () => {
    const s = rich(), S = need(DB.sets, 'set_duanyue'); s.hero.slots[SLOT.primary] = { skill: 'sw_flow', rune: null }; s.hero.slots[SLOT.ultimate] = { skill: 'sw_focus', rune: null }; for (const k of SLOTS) s.hero.equip[k] = rollItem(s, 60, { quality: 'rare', slot: part(k), ancientChance: 0 }); for (const k of SLOTS) { const it = s.hero.equip[k]!; if (it.main) it.main.value = it.main.max * 1.25; } refreshHero(s);
    S.pieces.forEach((p, i) => { s.hero.bag[i] = rollItem(s, 60, { setPiece: p.id, ancientChance: 0 }); }); expect(suitUp(s, s.hero.bag[0]!)).toBe(true); const v = equipBestView(s), a = evaluate(s).damage; expect(v.set).toMatchObject({ name: S.name, count: 6 }); expect(v.damage).toBeGreaterThan(0.5); equipBest(s); expect(Object.values(s.hero.equip).filter((x) => x.set === S.id)).toHaveLength(6); expect(evaluate(s).damage / a - 1).toBeCloseTo(v.damage, 6); expect(equipBestView(s).count).toBe(0);
  });
  it('两套互有长短：换齐之后不会又推荐换回去', () => {
    for (let seed = 0; seed < 6; seed++) { const s = rich(), [A, B] = [...DB.sets.values()].filter((x) => x.cls === 'sword'); for (const k of SLOTS) s.hero.equip[k] = rollItem(s, 60, { quality: 'legendary', slot: part(k) }); refreshHero(s); [...A!.pieces, ...B!.pieces].forEach((p, i) => { s.hero.bag[i] = rollItem(s, 60, { setPiece: p.id }); }); for (let i = 20; i < 40; i++) s.hero.bag[i] = rollItem(s, 60, { quality: 'legendary' }); equipBest(s); expect(equipBest(s)).toBe(0); }
  });
  it('能成套的件不标可拆，行囊满了也不会被化掉；多出来的同一件只留最好的', () => {
    const s = rich(), P = need(DB.sets, 'set_duanyue').pieces; for (const k of SLOTS) s.hero.equip[k] = rollItem(s, 60, { quality: 'legendary', slot: part(k), ancientChance: 1 }); refreshHero(s); const lo = rollItem(s, 40, { setPiece: P[0]!.id }), hi = rollItem(s, 45, { setPiece: P[0]!.id }), two = rollItem(s, 40, { setPiece: P[1]!.id }); s.hero.bag[0] = lo; s.hero.bag[1] = hi; s.hero.bag[2] = two;
    expect([lo, hi, two].map((x) => compareItem(s, x)!.salvageable)).toEqual([true, false, false]); const n = s.hero.bag.length; for (let i = 0; i < n + 20; i++) stow(s, rollItem(s, 60, { quality: 'legendary' })); expect(s.hero.bag).toContain(hi); expect(s.hero.bag).toContain(two);
  });
  it('差一成以上不说“数值接近”', () => { let far = 0; const s = rich(); for (let i = 0; i < 400; i++) { if (i % 20 === 0) { for (const k of SLOTS) s.hero.equip[k] = rollItem(s, 60, { quality: i % 40 ? 'legendary' : 'set', slot: part(k) }); refreshHero(s); } const c = compareItem(s, rollItem(s, 56, { quality: 'legendary' }))!; if (c.verdict !== 'depends') continue; if (Math.max(Math.abs(c.damage), Math.abs(c.toughness)) > 0.1) { far++; expect(c.reason).not.toContain('数值接近'); } } expect(far).toBeGreaterThan(0); });
  it('强化上限：满级前随等级与守关涨，到顶时说清楚怎么再涨；满级后只看余烬，越往上越贵', () => { const s = rich('sword', 45), n = C.temperCap(s); s.hero.stats.rift_best = 24; expect(C.temperCap(s)).toBe(n + 4); s.hero.equip = { weapon: rollItem(s, 45, { quality: 'rare', slot: 'weapon' }) }; s.hero.temper.weapon = n + 4; expect(C.temper(s, 'weapon').ok).toBe(false); expect(C.temperWhy(s)).toContain('再过一道守关'); s.hero.level = 60; expect(C.temper(s, 'weapon').ok).toBe(true); expect(C.temperEmber(35) / C.temperEmber(25)).toBeGreaterThan(5); s.hero.ember = 3000; expect(C.temperAll(s).ok).toBe(true); expect(s.hero.ember).toBeLessThan(3000); });
});

describe('万宝录与道行', () => {
  it('三位各限部位与门派', () => { const s = rich(); s.hero.codex = { leg_wuming: 1.5, leg_lihuo: 1 }; expect(C.setCodex(s, 0, 'leg_wuming').ok).toBe(true); expect(s.player.powers.has('codex:leg_wuming')).toBe(true); refuses(s, () => C.setCodex(s, 1, 'leg_wuming')); refuses(s, () => C.setCodex(s, 0, 'leg_duanzhang')); refuses(s, () => C.setCodex(s, 0, 'leg_lihuo')); expect(C.setCodex(s, 0, null).ok).toBe(true); expect(s.player.powers.has('codex:leg_wuming')).toBe(false); });
  it('道行：四系轮流得点，不能透支或超上限，可重置', () => { const s = rich(); s.hero.paragonLevel = 10; expect(C.PARAGON_GROUPS.map((g) => C.paragonPoints(s, g).total)).toEqual([3, 3, 2, 2]); const p = [...DB.paragon.values()].find((x) => x.group === 'offense')!; const r = C.spendParagon(s, p.id, 99); expect(r.ok && r.added).toBe(3); refuses(s, () => C.spendParagon(s, p.id)); s.hero.paragonLevel = 1e6; C.spendParagon(s, p.id, 1e6); expect(s.hero.paragon[p.id]).toBe(p.max); C.resetParagon(s); expect(s.hero.paragon).toEqual({}); });
});
