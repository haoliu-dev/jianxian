import { describe, expect, it } from 'vitest';
import saves from './fixtures/old_saves.json';
import { EventBus } from '../src/core/events';
import { CHARMS, charmsOf } from '../src/data/charms';
import { attrsOf, capOf } from '../src/data/gear';
import { DB, need } from '../src/data/registry';
import { CLASS_IDS, SLOT_CATS, SLOTS, type ClassId } from '../src/data/types';
import { cdOf, rankOf, skillDef, SLOT, wornOf } from '../src/sim/hero';
import { evaluate } from '../src/sim/itemeval';
import { emptyIntent } from '../src/sim/player';
import { deserialize, serialize, type SaveData } from '../src/sim/save';
import { gainCharm, wearCharm } from '../src/sim/scrolls';
import { DT, Sim } from '../src/sim/sim';
import { switchOpen, switchView } from '../src/sim/switch';
import { kit } from '../tools/sim/stage';

const other = (c: ClassId): ClassId[] => CLASS_IDS.filter((x) => x !== c);
/** 装备齐整、三派各得了几张特效的主角 */
function geared(cls: ClassId, lv: number): Sim {
  const s = new Sim(new EventBus(), 5), h = (s.newHero(cls), s.hero); h.level = lv; h.realm = lv >= 60 ? 3 : lv >= 30 ? 2 : 0; s.debug.noSpawn = true; s.enterArea('qixia_town'); if (lv >= 60) h.paragonLevel = 40;
  for (const k of SLOTS) h.gear[k] = { temper: 11, attrs: attrsOf(k).map((a) => capOf(k, a, lv, 0) * 0.8) }; for (const c of CHARMS) if (!c.base) h.charms[c.id] = 2; for (const c of CLASS_IDS) for (const k of SLOT_CATS) (h.worn[c] ??= {})[k] = charmsOf(c, k)[1]!.id; kit(s); h.ember = 1234; s.player.life = s.player.maxLife; return s;
}
const run = (s: Sim, sec: number): void => { for (let i = 0; i < sec / DT; i++) s.step(emptyIntent()); };
const go = (s: Sim, c: ClassId): void => { const r = s.switchClass(c); if (!r.ok) throw new Error(r.reason); };
const snap = (s: Sim): string => { const h = s.hero, e = evaluate(s); return JSON.stringify({ cls: h.cls, gear: h.gear, ember: h.ember, charms: h.charms, worn: h.worn, fresh: h.fresh, slots: h.slots, mom: h.momentum, pot: h.potions, dmg: e.damage, tough: e.toughness, life: Math.round(s.player.life), max: s.player.maxLife }); };
const kitCheck = (s: Sim): void => { for (let i = 0; i < 4; i++) expect(s.hero.slots[i], `${s.hero.cls} 第 ${i} 键`).toBeTruthy(); expect(s.hero.slots.every((l) => need(DB.skills, l!.skill).cls === s.hero.cls)).toBe(true); };

describe('换人', () => {
  it('来回换五十次，装备、强化、余烬、特效一丝不差', () => {
    for (const c of CLASS_IDS) { const s = geared(c, 60), tour = [...other(c), c], first = new Map<ClassId, string>(), own = JSON.stringify([s.hero.gear, s.hero.charms, s.hero.ember, s.hero.worn]); for (let i = 0; i < 51; i++) { const k = tour[i % 3]!; go(s, k); const n = snap(s); if (first.has(k)) expect(n).toBe(first.get(k)); else first.set(k, n); } expect(JSON.stringify([s.hero.gear, s.hero.charms, s.hero.ember, s.hero.worn])).toBe(own); }
  }, 60000);
  it('六件与强化三派共用；特效各戴各的，没得过的派用白送的基础款', () => {
    const s = geared('sword', 60), gear = s.hero.gear; s.hero.worn = { sword: { core: 'jianxin' } }; for (const c of CHARMS) if (c.cls !== 'sword') delete s.hero.charms[c.id]; go(s, 'monk'); kitCheck(s); expect(s.hero.gear).toBe(gear); for (const k of SLOT_CATS) { const id = wornOf(s.hero)[k], c = charmsOf('monk', k)[0]!; expect(id).toBe(c.id); expect(c.base).toBe(true); expect(rankOf(s.hero, id)).toBe(1); } go(s, 'sword'); expect(wornOf(s.hero).core).toBe('jianxin');
  });
  it('换过去强弱差不多：同一身装备，三派伤害差不过四成', () => { for (const lv of [30, 60]) { const s = geared('sword', lv), d = CLASS_IDS.map((c) => { if (c !== s.hero.cls) go(s, c); kitCheck(s); return evaluate(s).damage; }); expect(Math.max(...d) / Math.min(...d), d.map(Math.round).join()).toBeLessThan(1.4); } });
  it('气血按比例走，不回血；没有无敌；护身、身法的冷却带着走', () => {
    const s = geared('sword', 60); s.player.life = s.player.maxLife * 0.31; s.player.shield = 999; s.player.invuln = 1; for (const k of [SLOT.core, SLOT.mobility]) { const c = cdOf(s, s.hero.slots[k]!.skill); c.charges = 0; c.t = 3; }
    for (const to of ['monk', 'talisman', 'sword'] as const) { go(s, to); const P = s.player; expect(P.life / P.maxLife).toBeCloseTo(0.31, 2); expect(P.invuln).toBe(0); expect(P.shield).toBe(0); for (const k of [SLOT.core, SLOT.mobility]) { const l = s.hero.slots[k]; if (!l) continue; const c = cdOf(s, l.skill); expect(c.charges, `${to} ${skillDef(s, l.skill).name}`).toBeLessThan(c.max); expect(c.t).toBeGreaterThan(1); expect(c.t).toBeLessThanOrEqual(3); } }
  });
  it('能量与气势：能量带过去，气势从头涨', () => { const s = geared('sword', 60); s.hero.momentum = 42; s.might.add(2.5); expect(s.might.level).toBe(2); go(s, 'talisman'); expect(s.hero.momentum).toBe(42); expect(s.might.level).toBe(0); });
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
  it('一级新开局就能换：三派各走一圈，头一招都是那派的，转回来一样', () => {
    for (const a of CLASS_IDS) { const s = new Sim(new EventBus(), 1); s.newHero(a); s.debug.noSpawn = true; s.enterArea('qixia_town'); const w = JSON.stringify(s.hero.gear); for (const c of [...CLASS_IDS, a]) { if (c === s.hero.cls) continue; expect(s.switchBar(c)).toBeNull(); go(s, c); expect(s.hero.level).toBe(1); expect(s.hero.slots[0], c).toBeTruthy(); expect(s.hero.slots.every((l) => !l || need(DB.skills, l.skill).cls === c)).toBe(true); } expect(JSON.stringify(s.hero.gear)).toBe(w); }
  });
  it('替别派得的新特效存着，换过去时报数；看过就不再报', () => {
    const s = geared('sword', 60); let text = ''; s.bus.on('notice', (e) => { text = e.text; }); for (const id of ['yinlei', 'wulei']) { delete s.hero.charms[id]; gainCharm(s, id); } expect(switchView(s).find((r) => r.cls === 'talisman')!.better).toBe(2); go(s, 'talisman'); expect(text).toBe('符修多了 2 张新特效'); expect(wearCharm(s, 'yinlei').ok).toBe(true); expect(switchView(s).find((r) => r.cls === 'talisman')!.better).toBe(1);
  });
});

describe('存档', () => {
  it('旧档升上来直接能换；换过的档存了再读一模一样', () => {
    for (const { save, name } of saves) { const s = new Sim(new EventBus(), 1); s.newHero('sword'); s.debug.noSpawn = true; deserialize(s, JSON.parse(JSON.stringify(save)) as SaveData); s.enterArea('qixia_town'); expect(switchOpen(s.hero), name).toBe(true); const [a, b] = other(s.hero.cls) as [ClassId, ClassId]; go(s, a); go(s, b); const d = JSON.parse(JSON.stringify(serialize(s))) as SaveData, t = new Sim(new EventBus(), 1); t.newHero('sword'); t.debug.noSpawn = true; deserialize(t, d); t.enterArea('qixia_town'); const x = JSON.parse(snap(s)), y = JSON.parse(snap(t)); delete x.life; delete y.life; delete x.pot; delete y.pot; expect(y, name).toEqual(x); }
  });
});
