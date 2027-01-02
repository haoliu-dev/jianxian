import { describe, expect, it } from 'vitest';
import { CHARMS, charmsOf, KEY_ZH, MAX_RANK, PART_OF } from '../src/data/charms';
import { CLASS_IDS, SLOT_CATS, type CharmDef } from '../src/data/types';
import { fitSlots, skillDef, SLOT } from '../src/sim/hero';
import { FORMS } from '../src/sim/might';
import { Arena } from './helpers/arena';

describe('三十六张特效', () => {
  it('每派每键恰好三张，头一张白送；文字不过三十字、两个数，不写缩写', () => {
    expect(CHARMS.length).toBe(36); expect(new Set(CHARMS.map((c) => c.id)).size).toBe(36); expect(new Set(CHARMS.map((c) => c.name)).size).toBe(36);
    for (const cls of CLASS_IDS) for (const k of SLOT_CATS) { const l = charmsOf(cls, k); expect(l.length).toBe(3); expect(l.map((c) => !!c.base)).toEqual([true, false, false]); }
    for (const c of CHARMS) { expect([...c.text].length, c.name).toBeLessThanOrEqual(30); expect((c.text.match(/\d+|[一两二三四五六七八九十]+(?=[米秒道把柄次张层个])/g) ?? []).length, c.name).toBeLessThanOrEqual(2); expect(c.text, c.name).not.toMatch(/[A-Za-z%]/); }
    expect(Object.keys(KEY_ZH)).toEqual([...SLOT_CATS]); expect(new Set(Object.values(PART_OF)).size).toBe(4);
  });
});

/** 有两张看场面：涅槃要有怪被烧死，独尊要只剩一个 */
const CROWD: Record<string, 'weak' | 'alone'> = { niepan: 'weak', duzun: 'alone' };
/** 打一套：八只怪围着，普攻三下、闪避、战技、绝技，再等余波。记每个来源打了多少 */
function play(c: CharmDef | null, cls = c!.cls, rank = 1, crowd: 'hard' | 'weak' | 'alone' = 'hard', form = false): { total: number; n: number; fx: Set<string>; a: Arena } {
  const a = new Arena(cls), fx = new Set<string>(); fitSlots(a.sim.hero); a.wards(); if (c) a.charm(c.id, rank); a.bus.on('fx', (e) => fx.add(e.id)); a.bus.on('zone:spawn', (e) => fx.add(e.visual));
  const foe = a.dummy(0, 1.6, { tier: 'miniboss' }); for (let i = 0; i < (crowd === 'alone' ? 0 : 7); i++) a.dummy(Math.sin(i) * 3, 1 + Math.cos(i) * 3, crowd === 'weak' && i % 2 ? { life: 20000 } : {}); a.p.life = a.p.maxLife * 0.6; const ids = a.sim.hero.slots.map((l) => l!.skill);
  for (let r = 0; r < 2; r++) { if (form) a.sim.might.enter(); a.cast(ids[SLOT.mobility]!, 0, 2, { wait: 0.1 }); a.p.teleport(a.ox, a.oz); for (let i = 0; i < 6; i++) a.cast(ids[SLOT.primary]!, 0, 1.6); a.cast(ids[SLOT.core]!, 0, 1.6, { wait: 0.4 }); for (let i = 0; i < 3; i++) a.cast(ids[SLOT.primary]!, 0, 1.6); a.cast(ids[SLOT.ultimate]!, 0, 1.6, { wait: 1 }); a.p.teleport(a.ox, a.oz); a.run(3); }
  void foe; return { total: a.sum(), n: a.hits.filter((h) => h.byPlayer).length, fx, a };
}
describe('每张都真的改了打法', () => {
  for (const cls of CLASS_IDS) { const all = play(null, cls); for (const c of charmsOf(cls)) it(`${cls} ${c.name}`, () => {
    const cr = CROWD[c.id], got = play(c, cls, 1, cr), base = cr ? play(null, cls, 1, cr) : all; const k = got.total / base.total, other = got.n !== base.n || [...got.fx].some((f) => !base.fx.has(f)); expect(other || Math.abs(k - 1) > 0.01, `${c.name} 伤害 ×${k.toFixed(2)} 命中 ${base.n}→${got.n}`).toBe(true);
    if (process.env.SHOW) console.log(`${cls} ${c.name} ×${k.toFixed(3)} 命中 ${base.n}→${got.n} 新特效 ${[...got.fx].filter((f) => !base.fx.has(f)).join(',')}`);
    expect(k, `${c.name} 不该变弱`).toBeGreaterThan(0.93); expect(k, `${c.name} 一张不该翻倍`).toBeLessThan(2); for (const h of got.a.hits) expect(Number.isFinite(h.amount)).toBe(true);
  }); }
  for (const cls of CLASS_IDS.filter((c) => FORMS[c])) it(`${cls} 化境里照样有用，不叠出离谱的数`, () => { for (const c of charmsOf(cls)) { const cr = CROWD[c.id], k = play(c, cls, 1, cr, true).total / play(null, cls, 1, cr, true).total; if (process.env.SHOW) console.log(`化境 ${c.name} ×${k.toFixed(3)}`); expect(k, c.name).toBeGreaterThan(0.93); expect(k, c.name).toBeLessThan(2); } });
  it('升一品只变强，不换样', () => { for (const c of CHARMS) { const a = new Arena(c.cls), b = new Arena(c.cls); fitSlots(a.sim.hero); fitSlots(b.sim.hero); a.charm(c.id, 1); b.charm(c.id, MAX_RANK); const P = (x: Arena): string => JSON.stringify(x.sim.player.powers.get('charm:' + c.key)?.power ?? {}), d = (x: Arena): string => JSON.stringify(skillDef(x.sim, x.sim.hero.slots[SLOT[c.key]]!.skill)).replace(/[\d.]+/g, '#'); expect(d(a), c.name).toBe(d(b)); expect(P(a).replace(/[\d.]+/g, '#'), c.name).toBe(P(b).replace(/[\d.]+/g, '#')); } });
});

describe('特效与化境同在', () => {
  const on = (cls: 'talisman' | 'monk', id: string): { a: Arena; fx: string[]; zones: string[] } => { const a = new Arena(cls, null, 30).mights(), fx: string[] = [], zones: string[] = []; a.charm(id); a.sim.might.enter(); a.run(0.5); a.bus.on('fx', (e) => fx.push(e.id)); a.bus.on('zone:spawn', (e) => zones.push(e.visual)); for (let i = 0; i < 6; i++) a.dummy(Math.sin(i) * 3, 2 + Math.cos(i) * 2); a.hits = []; return { a, fx, zones }; };
  it('引雷：只数火符打中的，化境引下来的雷不算', () => { const { a, fx } = on('talisman', 'yinlei'); for (let i = 0; i < 6; i++) a.cast('ta_fire', 0, 3, { wait: 0.2 }); a.run(1); const n = a.hits.filter((h) => h.skill === 'ta_fire' && h.element === 'fire').length, all = a.hits.filter((h) => h.skill === 'ta_fire').length; expect(all).toBeGreaterThan(n * 1.5); const got = fx.filter((x) => x === 'thunder_strike').length; expect(got).toBeGreaterThan(0); expect(got).toBeLessThanOrEqual(Math.floor(n / 4)); });
  it('九霄：化境里也只有一池雷，不叠两池', () => { const { a, zones } = on('talisman', 'jiuxiao'); a.cast('ta_rain', 0, 3, { wait: 2 }); expect(zones.filter((z) => z === 'thunder_sea')).toHaveLength(1); });
  it('镜湖：走上冰面的小怪滑倒，冰上碎符多伤一圈', () => { const a = new Arena('talisman', null, 30); a.charm('jinghu'); a.cast('ta_frost', 0, 2, { wait: 0.6 }); const m = a.dummy(0, 4); a.hits = []; a.run(0.5); expect(m.staggerT).toBeGreaterThan(0.3); const slips = a.hits.length; a.run(1.2); expect(a.hits.length).toBe(slips); const go = (id: string): number => { const b = new Arena('talisman', null, 30); if (id) b.charm(id); b.dummy(0, 2); const far = b.dummy(0, 5.9); far.mass = 99; b.cast('ta_frost', 0, 2, { wait: 0.3 }); b.hits = []; b.cast('ta_fire', 0, 2, { wait: 0.4 }); return b.hits.filter((h) => h.target === far.id && h.element === 'cold').length; }; expect(go('jinghu')).toBeGreaterThan(go('')); });
  it('明王：法相不开金身，照样每秒震一次', () => { const { a, fx } = on('monk', 'mingwang'); a.run(3.2); expect(a.p.status('mo_iron')).toBeFalsy(); const n = fx.filter((x) => x === 'gold_nova').length; expect(n).toBeGreaterThanOrEqual(2); expect(n).toBeLessThanOrEqual(4); });
  it('降魔：撞中几个亮几枚，战技砸出去就用掉；血煞不回血', () => { const a = new Arena('monk', null, 30); let k = 0; a.charm('xiangmo'); a.bus.on('fx', (e) => { if (e.id === 'charm_seal') k++; }); for (let i = 0; i < 3; i++) a.dummy(i * 0.8 - 0.8, 3); a.cast('mo_charge', 0, 5, { wait: 0.3 }); const n = a.p.status('charm_xiangmo')?.stacks ?? 0; expect(n).toBeGreaterThan(0); a.cast('mo_iron', 0, 1, { wait: 4 }); expect(k).toBe(n); expect(a.p.status('charm_xiangmo')).toBeFalsy(); const b = new Arena('monk'); b.charm('xuesha'); b.dummy(0, 1.6); b.p.life = b.p.maxLife * 0.4; let heal = 0; b.bus.on('heal', (e) => { if (e.target === b.p.id && e.source === 'skill') heal += e.amount; }); for (let i = 0; i < 6; i++) b.cast('mo_fist', 0, 1.6); expect(heal).toBe(0); });
  it('独尊：只剩一个敌人才有天上那一掌', () => { const go = (n: number): number => { const a = new Arena('monk', null, 30); let k = 0; a.charm('duzun'); a.bus.on('fx', (e) => { if (e.id === 'dharma_palm') k++; }); for (let i = 0; i < n; i++) a.dummy(i * 2, 2); a.cast('mo_quell', 0, 2, { wait: 2 }); return k; }; expect([go(1), go(3)]).toEqual([1, 0]); });
});
