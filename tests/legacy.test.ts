import { beforeEach, describe, expect, it, vi } from 'vitest';
import saves from './fixtures/old_saves.json';
import { EventBus } from '../src/core/events';
import { CHARM, charmsOf } from '../src/data/charms';
import { attrsOf, capOf } from '../src/data/gear';
import { SLOTS } from '../src/data/types';
import { rankOf } from '../src/sim/hero';
import { evaluate } from '../src/sim/itemeval';
import { NOTE } from '../src/sim/legacy';
import { backupSlot, deserialize, SAVE_VERSION, serialize, type SaveData } from '../src/sim/save';
import { Sim } from '../src/sim/sim';

const open = (d: unknown): Sim => { const s = new Sim(new EventBus(), 1); s.newHero('sword'); s.debug.noSpawn = true; deserialize(s, JSON.parse(JSON.stringify(d)) as SaveData); s.enterArea('qixia_town'); return s; };
/** old_saves.json 里的 damage、toughness 是旧装备规则 + 当时招式量的，那份不含仙器；现在的招式整套换过，只拿它看有没有离谱，准数看实打。 */
describe('旧存档换算', () => {
  for (const { name, damage, toughness, save } of saves) it(`${name}：六件到位，数值不越上限，特效对得上`, () => {
    const s = open(save), h = s.hero, e = evaluate(s), best = h.stats.rift_best ?? 0; if (process.env.SHOW) console.log(name, `伤害 ×${(e.damage / damage).toFixed(2)} 坚韧 ×${(e.toughness / toughness).toFixed(2)}`, SLOTS.map((k) => `${k}+${h.gear[k].temper}:${h.gear[k].attrs.map((v, i) => (v / capOf(k, attrsOf(k)[i]!, h.level, best)).toFixed(2))}`).join(' '), Object.keys(h.charms).join(), JSON.stringify(h.worn), h.ember);
    for (const k of SLOTS) { expect(h.gear[k].attrs.length).toBe(3); h.gear[k].attrs.forEach((v, i) => { expect(v).toBeLessThanOrEqual(capOf(k, attrsOf(k)[i]!, h.level, best) + 1e-9); expect(v).toBeGreaterThanOrEqual(0); }); }
    expect(h.ember).toBeGreaterThan((save.hero as { ember: number }).ember); for (const id of Object.keys(h.charms)) expect(CHARM.has(id), id).toBe(true); expect(charmsOf(h.cls).filter((c) => !c.base && rankOf(h, c.id)).length).toBeGreaterThanOrEqual(h.level >= 40 ? 4 : 3);
    expect(h.seen[NOTE]).toBe(true); expect(h.fresh).toEqual([]);
    // 存一次再读：不再换算第二遍
    const d = serialize(s); expect(d.version).toBe(SAVE_VERSION); const t = open(d); expect(t.hero.gear).toEqual(h.gear); expect(t.hero.ember).toBe(h.ember); expect(t.hero.charms).toEqual(h.charms); expect(t.hero.worn).toEqual(h.worn); expect(evaluate(t).damage).toBeCloseTo(e.damage, 3);
  });
  it('写坏的、认不出的都读得起来', () => { const d = serialize(open(saves[3]!.save)); (d.hero.gear as Record<string, unknown>).head = undefined; (d.hero.gear as Record<string, { attrs: unknown }>).weapon!.attrs = [null, 0.2]; d.hero.charms = { wuming: 99, nope: 2 }; d.hero.worn = { sword: { core: 'nope', primary: 'lihuo' } }; d.hero.ember = null; d.hero.fresh = ['nope']; const h = open(d).hero; expect(h.charms).toEqual({ wuming: 5 }); expect(h.worn.sword).toEqual({}); expect(h.gear.weapon.attrs[1]).toBe(0.2); expect(h.gear.head.attrs.length).toBe(3); expect(h.ember).toBe(0); expect(h.fresh).toEqual([]); });
});
describe('原档备份', () => {
  const store = new Map<string, string>(); beforeEach(() => { store.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }); });
  it('换算前一字不差另存；再来一次不重复，不同的档不互相盖', () => {
    const raw = JSON.stringify(saves[0]!.save); store.set('jinxiaolu.save.0', raw); expect(backupSlot(0)).toBe(true); expect(backupSlot(0)).toBe(true); const keys = [...store.keys()].filter((k) => k.includes('backup')); expect(keys.length).toBe(1); expect(store.get(keys[0]!)).toBe(raw);
    const other = JSON.stringify(saves[1]!.save); store.set('jinxiaolu.save.0', other); backupSlot(0); expect(store.get(keys[0]!)).toBe(raw); expect([...store.values()].filter((v) => v === other).length).toBe(2);
    store.set('jinxiaolu.save.1', JSON.stringify(serialize(open(saves[0]!.save)))); backupSlot(1); expect([...store.keys()].some((k) => k.includes('backup.1'))).toBe(false); expect(backupSlot(2)).toBe(true);
  });
});
