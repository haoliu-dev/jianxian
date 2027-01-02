import { describe, expect, it } from 'vitest';
import saves from './fixtures/old_saves.json';
import { EventBus } from '../src/core/events';
import { LEG_KIN, SET_KIN } from '../src/data/kin';
import { DB, need } from '../src/data/registry';
import { CLASS_IDS, type ClassId, type ItemInstance, type ItemSlot, type SlotId } from '../src/data/types';
import { salvage, salvagePlan } from '../src/sim/crafting';
import { cdOf, skillDef, SLOT } from '../src/sim/hero';
import { evaluate, fitsClass } from '../src/sim/itemeval';
import { rollItem, weaponScale } from '../src/sim/itemgen';
import { dropItem } from '../src/sim/loot';
import { emptyIntent } from '../src/sim/player';
import { deserialize, SAVE_VERSION, serialize, type SaveData } from '../src/sim/save';
import { DT, Sim } from '../src/sim/sim';
import { convertItem, legKin, ownOf, settleMail, stand, switchOpen, switchView } from '../src/sim/switch';
import { kit } from '../tools/sim/stage';

const SL: SlotId[] = ['weapon', 'offhand', 'head', 'chest', 'bracer', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];
const other = (c: ClassId): ClassId[] => CLASS_IDS.filter((x) => x !== c);
function geared(cls: ClassId, lv: number, q: 'rare' | 'legendary' | 'set' = 'legendary', seed = 5): Sim {
  const s = new Sim(new EventBus(), seed); s.newHero(cls); s.hero.level = lv; s.hero.realm = lv >= 60 ? 3 : lv >= 30 ? 2 : 0; s.debug.noSpawn = true; s.enterArea('qixia_town'); kit(s); if (lv >= 60) s.hero.paragonLevel = 40;
  for (const sl of SL) s.hero.equip[sl] = rollItem(s, lv, { quality: q, slot: sl.replace(/\d/, '') as ItemSlot }); for (let i = 0; i < 20; i++) s.hero.bag[i] = rollItem(s, lv, { quality: i % 3 ? 'rare' : 'legendary' }); kit(s); s.hero.ember = 1234; s.hero.seen['flag:three_lives'] = true; s.player.life = s.player.maxLife; return s;
}
const run = (s: Sim, sec: number): void => { for (let i = 0; i < sec / DT; i++) s.step(emptyIntent()); };
const go = (s: Sim, c: ClassId): void => { const r = s.switchClass(c); if (!r.ok) throw new Error(r.reason); };
const snap = (s: Sim): string => { const h = s.hero, e = evaluate(s); return JSON.stringify({ cls: h.cls, eq: h.equip, sh: h.shelf, bag: h.bag, ember: h.ember, slots: h.slots, pas: h.passives, par: h.paragon, cod: h.codexActive, temper: h.temper, mom: h.momentum, pot: h.potions, dmg: e.damage, tough: e.toughness, life: Math.round(s.player.life), max: s.player.maxLife }); };

describe('对应表：件件有去处', () => {
  it('每套、每个部件都换得成另两派的一件，同部位', () => {
    for (const S of DB.sets.values()) { const row = SET_KIN.find((r) => r[S.cls] === S.id); expect(row, S.id).toBeTruthy(); for (const c of other(S.cls)) { const t = need(DB.sets, row![c]); expect(t.cls).toBe(c); for (const p of S.pieces) expect(t.pieces.filter((x) => need(DB.itemBases, x.base).slot === need(DB.itemBases, p.base).slot), S.id + p.id).toHaveLength(1); } }
  });
  it('每件仙器都换得成另两派穿得上的一件，同部位；专属的都登记在表里', () => {
    for (const L of DB.legendaries.values()) { const slot = need(DB.itemBases, L.base).slot; if (L.cls) expect(LEG_KIN[slot][L.cls], L.id).toContain(L.id); for (const c of CLASS_IDS) for (const id of legKin(L.id, c)) { const t = need(DB.legendaries, id); expect(need(DB.itemBases, t.base).slot, L.id + id).toBe(slot); expect(!t.cls || t.cls === c, `${L.id}→${id}`).toBe(true); expect(t.notFor?.includes(c) ?? false).toBe(false); } }
  });
  it('每种底材都折得成：同部位、那派能穿，秒伤差不过一成', () => {
    for (const b of DB.itemBases.values()) for (const c of CLASS_IDS) { if (b.cls === c) continue; const it: ItemInstance = { uid: 7, base: b.id, quality: 'rare', ilvl: 40, name: '寒光' + b.name, affixes: [], ...(b.slot === 'weapon' ? { damage: [800, 1200] as [number, number] } : {}) }, o = convertItem(it, b.cls ?? 'sword', { cls: c, slots: [], seen: {} }, new Set()), n = need(DB.itemBases, o.base); expect(n.slot).toBe(b.slot); expect(fitsClass(o, c), b.id).toBe(true); expect(o.uid).toBeLessThan(0); if (b.slot !== 'weapon') continue; const k = (o.damage![0] + o.damage![1]) * n.aps! / (2000 * b.aps!); expect(k, `${b.id}→${n.id}`).toBeGreaterThan(0.9); expect(k).toBeLessThan(1.1); expect(o.name.startsWith('寒光') && o.name.endsWith(n.name)).toBe(true); }
    expect(weaponScale([800, 1200], need(DB.itemBases, 'sword_iron'), need(DB.itemBases, 'sword_iron'))).toEqual([800, 1200]);
  });
  it('品质、物等、数值照搬；一身折过去没有两件同名能力', () => {
    for (const c of CLASS_IDS) for (let n = 0; n < 6; n++) { const s = geared(c, 60, n % 2 ? 'legendary' : 'set', n + 1); for (const to of other(c)) { const v = stand(s, to).hero, legs = Object.values(v.equip).flatMap((x) => x.legendary ?? []), had = Object.values(s.hero.equip).flatMap((x) => x.legendary ?? []); if (new Set(had).size === had.length) expect(new Set(legs).size, legs.join()).toBe(legs.length); for (const sl of SL) { const a = s.hero.equip[sl]!, b = v.equip[sl]!; expect(fitsClass(b, to)).toBe(true); expect([b.quality, b.ilvl, b.ancient, b.main, b.affixes]).toEqual([a.quality, a.ilvl, a.ancient, a.main, a.affixes]); } } }
  });
});

describe('换人', () => {
  it('来回换五十次，物品、余烬、属性、行囊一丝不差；别派各有自己的东西也一样', () => {
    for (const own of [false, true]) for (const c of CLASS_IDS) {
      const s = geared(c, 60, own ? 'set' : 'legendary', 3), [a, b] = other(c) as [ClassId, ClassId]; if (own) for (const k of [a, b]) { const v = Object.assign(Object.create(s) as Sim, { hero: Object.assign(Object.create(s.hero) as object, { cls: k }) }) as Sim; s.hero.kits[k] = { equip: Object.fromEntries(SL.map((x) => [x, rollItem(v, 60, { quality: 'legendary', slot: x.replace(/\d/, '') as ItemSlot })])) }; }
      const tour = [a, b, c], first = new Map<ClassId, string>(), owned = (): unknown => structuredClone(CLASS_IDS.map((k) => ownOf(s.hero, k))); for (const k of tour) go(s, k); const have = owned(); for (let i = 0; i < 50; i++) { const k = tour[i % 3]!; go(s, k); const n = snap(s); if (first.has(k)) expect(n).toBe(first.get(k)); else first.set(k, n); } expect(owned()).toEqual(have);
      for (const k of CLASS_IDS) for (const it of Object.values(ownOf(s.hero, k))) { expect(it.lent).toBeUndefined(); expect(fitsClass(it, k)).toBe(true); } expect(s.hero.bag.some((x) => x?.lent)).toBe(false);
    }
  }, 60000);
  it('换过去就有整副家当：五键、心法、道行、套装认的招都在', () => {
    for (const c of CLASS_IDS) for (const lv of [30, 60]) { const s = geared(c, lv, 'set'), e = evaluate(s); for (const to of other(c)) { go(s, to); kitCheck(s); const h = s.hero; expect(h.passives.filter(Boolean).length).toBe(Math.min(4, 1 + h.realm)); for (const S of DB.sets.values()) for (const b of S.bonuses) if (b.needs && s.player.powers.has(`set:${S.id}:${b.count}`) && b.needs.some((id) => need(DB.skills, id).unlock <= lv)) expect(h.slots.some((l) => b.needs!.includes(l!.skill)), S.id).toBe(true); go(s, c); expect(evaluate(s)).toEqual(e); } }
  });
  it('气血按比例走，不回血；没有无敌；护身、身法的冷却带着走', () => {
    const s = geared('sword', 60); s.player.life = s.player.maxLife * 0.31; s.player.shield = 999; s.player.invuln = 1; for (const k of [SLOT.guard, SLOT.mobility]) { const c = cdOf(s, s.hero.slots[k]!.skill); c.charges = 0; c.t = 3; }
    for (const to of ['monk', 'talisman', 'sword'] as const) { go(s, to); const P = s.player; expect(P.life / P.maxLife).toBeCloseTo(0.31, 2); expect(P.invuln).toBe(0); expect(P.shield).toBe(0); for (const k of [SLOT.guard, SLOT.mobility]) { const l = s.hero.slots[k]; if (!l) continue; const c = cdOf(s, l.skill); expect(c.charges, `${to} ${skillDef(s, l.skill).name}`).toBeLessThan(c.max); expect(c.t).toBeGreaterThan(1); expect(c.t).toBeLessThanOrEqual(3); } }
  });
  it('资源各算各的：刚花完就换走再换回，不会凭空满上', () => { const s = geared('sword', 60); s.player.resource = 3; go(s, 'talisman'); expect(s.player.resource).toBe(200); s.player.resource = 0; go(s, 'sword'); expect(s.player.resource).toBe(3); go(s, 'talisman'); expect(s.player.resource).toBe(0); go(s, 'sword'); run(s, 2); go(s, 'talisman'); expect(s.player.resource).toBeCloseTo(34, 0); });
  it('旧门派的随从、场、投射物、状态全收走，祭坛给的留着', () => {
    const s = geared('talisman', 60), P = s.player, sh = [...DB.shrines.values()][0]!, ctx = { src: P, skill: 'x', tags: [], x: P.x, z: P.z, dir: 0, aimX: P.x, aimZ: P.z, mult: 1, size: 1, depth: 0, gain: 0, gained: { n: 0 } }; let late = 0; s.summon(P, { kind: 'summon', unit: 'paper_soldier', count: 1, duration: 20 } as never, P.x + 1, P.z); s.spawnZone({ kind: 'zone', visual: 'x', anchor: 'self', shape: { kind: 'circle', r: 3 }, duration: 9, interval: 1, do: [] } as never, ctx as never); s.after(0.2, () => { if (!P.dead) late++; });
    s.addStatus(P, P, sh.status, 30); const own = [...DB.statuses.values()].find((d) => d.id === 'form_avatar')!; s.addStatus(P, P, own.id, 30); expect(s.minionsOf(P)).toHaveLength(1); const ids: number[] = []; s.bus.on('zone:end', (e) => ids.push(e.id)); go(s, 'monk'); run(s, 0.5);
    expect(late).toBe(0); expect(ids).toHaveLength(1); expect(s.zones).toHaveLength(0); expect(s.minionsOf(s.player)).toHaveLength(0); expect(s.player.status(own.id)).toBeUndefined(); const st = s.player.status(sh.status)!; expect(st.t).toBeCloseTo(29.5, 1); expect(s.player.id).toBe(P.id); expect(s.byId.get(P.id)).toBe(s.player); expect(s.actors.filter((a) => a.kind === 'player')).toHaveLength(1); expect([s.player.x, s.player.z]).toEqual([P.x, P.z]);
  });
  it('交手、头目、守关、渡劫、过场、倒下时换不得，各有缘由', () => {
    const s = geared('sword', 60); expect(s.switchBar('monk')).toBeNull(); expect(s.switchBar('sword')).toBeTruthy(); const no = (why: RegExp): void => { expect(s.switchBar('monk')).toMatch(why); expect(s.switchClass('monk')).toMatchObject({ ok: false }); expect(s.hero.cls).toBe('sword'); };
    s.combatT = 2; no(/交手/); s.combatT = 0; s.cine = { x: 0, z: 0, until: 9, dist: 9 }; no(/./); s.cine = null; s.player.dead = true; no(/站起来/); s.player.dead = false; const b = s.spawnMonster('boss_corpse_immortal', s.player.x + 3, s.player.z); expect(s.switchBar('monk')).toBeNull(); b.boss!.started = true; no(/头目/); s.despawn(b); expect(s.switchBar('monk')).toBeNull();
    const r = s.world.rf.open(3); s.enterArea('rift', r.seed); expect(s.switchBar('monk')).toBeNull(); const g = s.spawnMonster('walking_corpse', s.player.x + 20, s.player.z); r.phase = 'guard'; r.guardian = g.id; no(/守关/); s.despawn(g); expect(s.switchBar('monk')).toBeNull(); delete s.hero.seen['flag:three_lives']; no(/还没/);
  });
  it('脱身满三秒才行', () => { const s = geared('sword', 60), m = s.spawnMonster('walking_corpse', s.player.x + 4, s.player.z); s.debug.god = true; s.wake(m); run(s, 0.5); expect(s.switchBar('monk')).toMatch(/交手/); s.despawn(m); run(s, 2.8); expect(s.switchBar('monk')).toMatch(/交手/); run(s, 0.4); expect(s.switchBar('monk')).toBeNull(); });
  it('一级新开局就能换：三派各走一圈，头一招与兵刃都是那派的，转回来一件没多没少', () => {
    for (const a of ['sword', 'talisman', 'monk'] as const) { const s = new Sim(new EventBus(), 1); s.newHero(a); s.debug.noSpawn = true; s.enterArea('qixia_town'); const w = JSON.stringify(s.hero.equip.weapon); for (const c of ['sword', 'talisman', 'monk', a] as const) { if (c === s.hero.cls) continue; expect(s.switchBar(c)).toBeNull(); go(s, c); expect(s.hero.level).toBe(1); expect(s.hero.slots[0], c).toBeTruthy(); expect(s.hero.slots.every((l) => !l || need(DB.skills, l.skill).cls === c)).toBe(true); expect(need(DB.itemBases, s.hero.equip.weapon!.base).cls).toBe(c); } expect(s.hero.bag.some(Boolean)).toBe(false); expect(JSON.stringify(s.hero.equip.weapon)).toBe(w); }
  });
});
const kitCheck = (s: Sim): void => { for (let i = 0; i < 5; i++) expect(s.hero.slots[i], `${s.hero.cls} 第 ${i} 键`).toBeTruthy(); expect(s.hero.slots.every((l) => need(DB.skills, l!.skill).cls === s.hero.cls)).toBe(true); };

describe('折算件只穿不拿', () => {
  it('卸不下、拆不得、锁不上、挪不进行囊；换上本门的，折算件就散了，原来那件回到手里', () => {
    const s = geared('sword', 60, 'legendary'), mine = rollItem(Object.assign(Object.create(s) as Sim, { hero: Object.assign(Object.create(s.hero) as object, { cls: 'monk' }) }) as Sim, 20, { quality: 'rare', slot: 'weapon' }); s.hero.kits.monk = { equip: { weapon: mine } }; go(s, 'monk'); const h = s.hero; expect(h.equip.weapon!.lent?.from).toBe('sword'); expect(h.shelf.weapon).toBe(mine);
    expect(s.unequip('weapon')).toBe(false); expect(salvage(s, { at: 'equip', slot: 'weapon' }).ok).toBe(false); const ember = h.ember, big = rollItem(s, 60, { quality: 'legendary', slot: 'weapon' }); h.bag[40] = big; expect(s.equipFromBag(40)).toBe(true); expect(h.equip.weapon).toBe(big); expect(h.bag[40]).toBe(mine); expect(h.shelf.weapon).toBeUndefined(); expect(h.ember).toBe(ember); expect(h.bag.some((x) => x?.lent)).toBe(false);
    go(s, 'sword'); expect(Object.values(s.hero.equip).filter((x) => x.lent && x.name === big.name)).toHaveLength(0);
  });
  it('行囊里别派的东西穿不上；给那派也没用的才算可拆', () => { const s = geared('sword', 60, 'legendary'); go(s, 'monk'); const junk = { ...rollItem(s, 5, { quality: 'magic', slot: 'chest' }), base: 'sword_iron', damage: [1, 2] as [number, number] }; s.hero.bag.fill(null); s.hero.bag[0] = junk; expect(s.equipFromBag(0)).toBe(false); expect(salvagePlan(s).items.map((x) => x.uid)).toContain(junk.uid); });
});

describe('一成掉落归另两派', () => {
  it('约一成不落地；更强的存给那派，换人时报数，其余化成余烬；行囊不动', () => {
    const s = geared('sword', 60, 'rare'), bag = JSON.stringify(s.hero.bag), P = s.player; s.hero.kits.monk = { equip: {} }; let seen = 0, text = ''; s.bus.on('drop:spawn', () => seen++); s.bus.on('notice', (e) => { text = e.text; }); for (let i = 0; i < 5000; i++) dropItem(s, 60, 'rare', P.x, P.z, 0, 'walking_corpse'); const away = s.hero.mail.length; expect(seen + away).toBe(5000); expect(away).toBeGreaterThan(400); expect(away).toBeLessThan(600); s.drops = []; for (const m of s.hero.mail) expect(fitsClass(m.it, m.cls)).toBe(true); const ember = s.hero.ember; settleMail(s, 9999); expect(s.hero.ember).toBeGreaterThan(ember); expect(JSON.stringify(s.hero.bag)).toBe(bag);
    const n = switchView(s).find((r) => r.cls === 'talisman')!.better; expect(n).toBeGreaterThan(0); go(s, 'talisman'); expect(text).toBe(`符修多了 ${n} 件更强的`); expect(Object.values(s.hero.equip).filter((x) => !x.lent).length).toBeGreaterThanOrEqual(n); expect(switchView(s).every((r) => r.cls !== 'talisman' || r.better === 0)).toBe(true);
  });
  it('没换过人的，一件也不会少', () => { const s = geared('sword', 60, 'rare'); s.hero.kits = {}; for (let i = 0; i < 200; i++) dropItem(s, 60, 'rare', 0, 0, 0, 'walking_corpse'); expect(s.hero.mail).toHaveLength(0); expect(s.drops).toHaveLength(200); });
});

describe('存档', () => {
  it('旧档升上来什么都不少，直接能换；换过的档存了再读一模一样', () => {
    for (const { save, name } of saves) { const s = new Sim(new EventBus(), 1); s.newHero('sword'); s.debug.noSpawn = true; deserialize(s, JSON.parse(JSON.stringify(save)) as SaveData); s.enterArea('qixia_town'); expect(switchOpen(s.hero), name).toBe(true); const before = snap(s), from = s.hero.cls, [a, b] = other(from) as [ClassId, ClassId]; go(s, a); go(s, b); const d = JSON.parse(JSON.stringify(serialize(s))) as SaveData; expect(d.version).toBe(SAVE_VERSION); const t = new Sim(new EventBus(), 1); t.newHero('sword'); t.debug.noSpawn = true; deserialize(t, d); t.enterArea('qixia_town'); const X = JSON.parse(snap(s)) as Record<string, unknown>, Y = JSON.parse(snap(t)) as Record<string, unknown>; expect(Y).toEqual(X); go(t, from); const Z = JSON.parse(snap(t)) as Record<string, unknown>, B = JSON.parse(before) as Record<string, unknown>; for (const k of ['cls', 'eq', 'bag', 'ember', 'temper', 'slots', 'pas', 'dmg']) expect(Z[k], name + k).toEqual(B[k]); }
  });
  it('别派存着的东西里有认不出的，读档不崩', () => { const s = geared('sword', 60); go(s, 'monk'); const d = JSON.parse(JSON.stringify(serialize(s))) as SaveData, k = (d.hero.kits as Record<string, { equip: Record<string, ItemInstance> }>).sword!; k.equip.head!.base = 'gone'; const t = new Sim(new EventBus(), 1); deserialize(t, d); t.debug.noSpawn = true; t.enterArea('qixia_town'); go(t, 'sword'); expect(t.hero.equip.head).toBeUndefined(); });
});
