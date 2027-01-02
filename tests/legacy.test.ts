import { describe, expect, it } from 'vitest';
import saves from './fixtures/old_saves.json';
import { EventBus } from '../src/core/events';
import { ATTRS } from '../src/data/attrs';
import { need, DB } from '../src/data/registry';
import type { ItemInstance } from '../src/data/types';
import { bare } from '../src/sim/itemeval';
import { SUB_COUNT } from '../src/sim/itemgen';
import { SAVE_VERSION, deserialize, serialize, type SaveData } from '../src/sim/save';
import { Sim } from '../src/sim/sim';

const open = (d: unknown): Sim => { const s = new Sim(new EventBus(), 1); s.newHero('sword'); s.debug.noSpawn = true; deserialize(s, JSON.parse(JSON.stringify(d)) as SaveData); s.enterArea('qixia_town'); return s; };
const near = (v: number, want: number, what: string, top = 1.05): void => { expect(v / want, what).toBeGreaterThan(0.95); expect(v / want, what).toBeLessThan(top); };

/** old_saves.json 里的 damage、toughness = 旧装备规则 + 当前招式数值。剑修三档 2026-12-31 重量过：花剑意的招与绝技上调，原基准偏低一至两成半。
 * 满级裸身气血护甲 2026-12-31 整体抬高（没有抗性词条了，头目一击太疼），体修满级旧档比原来耐打三成，换算压不回去，只对这一份放宽上限；绝不许变脆。
 * 三派重做（GDD 18.1）以后剑修、符修身板改薄，靠闪和控活命：这两派允许比旧档脆一成二，体修照旧。
 * 符修的纸人从护身挪到范围攻击，旧档的护身换成玄冰，伤害因此高出半成，上限单独放到 1.08。
 * 2027-01-01 改成四键四招，伤害基准按“同一份旧档在改招前后面板之比”折过来，换算本身没动。
 * 同日四键平衡（符修火符、身板上调，体修拳上调）按同一办法再折一次。
 * 以后招式再大改，同样拿旧规则重量，不放宽 5%。 */
describe('旧存档换算', () => {
  for (const { name, damage, toughness, save } of saves) it(`${name}：强弱不变，件件是新样式`, () => {
    const old = save.hero as unknown as { equip: Record<string, ItemInstance>; ember: number; codex: object }, s = open(save), h = s.hero, e = bare(s); near(e.damage, damage, '伤害', save.hero.cls === 'talisman' ? 1.08 : 1.05); expect(e.toughness / toughness, '坚韧').toBeGreaterThan(save.hero.cls === 'monk' ? 0.95 : 0.88); expect(e.toughness / toughness, '坚韧').toBeLessThan(name === 'monk 60 级' ? 1.35 : 1.05);
    expect(Object.keys(h.equip).sort()).toEqual(Object.keys(old.equip).sort()); expect(h.ember).toBeGreaterThan(old.ember); expect(h.codex).toEqual(old.codex);
    for (const [k, it] of Object.entries(h.equip)) { const o = old.equip[k]!; expect([it.uid, it.base, it.quality, it.legendary, it.roll, it.setPiece]).toEqual([o.uid, o.base, o.quality, o.legendary, o.roll, o.setPiece]); expect(k === 'weapon' ? !!it.damage && !it.main : !!it.main).toBe(true); }
    for (const it of [...Object.values(h.equip), ...h.bag]) if (it) { expect(it.affixes.length, it.name).toBe(SUB_COUNT[it.quality]); const ids = it.affixes.map((a) => a.id); expect(new Set([it.main?.id, ...ids]).size, it.name).toBe(ids.length + 1); for (const a of [...(it.main ? [it.main] : []), ...it.affixes]) { expect(a.id in ATTRS, a.id).toBe(true); expect(a.value).toBeGreaterThan(0); expect(a.value).toBeLessThanOrEqual(a.max + 1e-9); expect(a.value).toBeGreaterThanOrEqual(a.min - 1e-9); } expect(Object.keys(it).filter((k) => /armor|implicits|sockets|reforge/.test(k))).toEqual([]); expect(need(DB.itemBases, it.base)).toBeTruthy(); }
    // 存一次再读：不再换算第二遍
    const d = serialize(s); expect(d.version).toBe(SAVE_VERSION); const t = open(d); expect(t.hero.equip).toEqual(h.equip); expect(t.hero.ember).toBe(h.ember); expect(bare(t).damage).toBeCloseTo(e.damage, 3);
    // 强化等级原样读回，两位数、超过升级上限的也不动
    d.hero.temper = { weapon: 37, head: 25 }; expect(open(d).hero.temper).toEqual({ weapon: 37, head: 25 });
  });
});
