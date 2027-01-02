import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { ATTRS } from '../src/data/attrs';
import { DB } from '../src/data/registry';
import { Sim } from '../src/sim/sim';
import { Bot } from '../src/sim/bot';
import { emptyIntent } from '../src/sim/player';
import { deserialize, serialize } from '../src/sim/save';
import { refreshHero, setRune, setVariant, skillDef, SLOT } from '../src/sim/hero';
import { behavior } from '../src/sim/behaviors';
import type { Effect } from '../src/data/types';
import { installDummy } from './fixtures/dummy';
installDummy();

const make = (seed = 1) => { const bus = new EventBus(); const sim = new Sim(bus, seed); sim.newHero('sword'); sim.enterArea('qingming_road', seed); return { bus, sim }; };

describe('世界', () => {
  it('多个种子下终点/宝箱/怪包都可达', () => {
    for (let s = 1; s <= 8; s++) { const { sim } = make(s); const g = sim.map.grid, a = sim.map.marker('start')!; for (const m of sim.map.markers) { const p = g.findPath(a.x, a.z, m.x, m.z, 0.42, 200000); const e = p?.[p.length - 1]; expect(e && Math.hypot(e.x - m.x, e.z - m.z) < 2.5, `${s} ${m.id}`).toBe(true); } expect(sim.map.packs.length).toBeGreaterThan(20); }
  });
});
describe('战斗', () => {
  it('同种子同输入结果完全一致', () => { const run = () => { const { sim } = make(7); const b = new Bot(); for (let i = 0; i < 60 * 40; i++) sim.step(b.next(sim)); return JSON.stringify([sim.player.x, sim.player.life, sim.hero.xp, sim.hero.level, sim.rng.state]); }; expect(run()).toBe(run()); });
  it('机器人 3 分钟：升级、掉落、无 NaN、无越界', () => {
    const { sim, bus } = make(3); const n = { kill: 0, hit: 0, drop: 0, death: 0 }; let first = 0; const lv: number[] = []; bus.on('actor:death', (e) => { if (e.kind === 'monster') { n.kill++; first ||= sim.time; } else if (e.kind === 'player') n.death++; }); bus.on('hit', () => n.hit++); bus.on('drop:spawn', (e) => { if (e.kind === 'item') n.drop++; }); bus.on('player:level', () => lv.push(Math.round(sim.time)));
    const b = new Bot(); let peak = 0, sum = 0; for (let i = 0; i < 60 * 180; i++) { const t = performance.now(); sim.step(b.next(sim)); const d = performance.now() - t; peak = Math.max(peak, d); sum += d; if (i % 60 === 0) for (const a of sim.actors) { expect(Number.isFinite(a.x + a.z + a.life + a.y)).toBe(true); if (!a.dead) expect(sim.map.grid.dist(a.x, a.z)).toBeGreaterThan(-0.3); } }
    console.log('bot', n, 'first', first.toFixed(1), 'lv', sim.hero.level, lv, 'way', b.progress, '/', sim.map.spine.length, 'avg ms', (sum / 10800).toFixed(3), 'peak', peak.toFixed(1), 'gear', Object.keys(sim.hero.equip).length);
    expect(n.kill).toBeGreaterThan(80); expect(first).toBeLessThan(10); expect(sim.hero.level).toBeGreaterThan(3); expect(n.drop).toBeGreaterThan(2); // 少而精：一分钟一件上下
  });
  it('每个技能×每个符纹都能放出并造成伤害', () => {
    const { sim, bus } = make(5); sim.hero.level = 60; refreshHero(sim); sim.debug.god = true; const t0 = sim.player; let dmg = 0; bus.on('hit', (e) => { if (e.byPlayer && !e.dot) dmg += e.amount; });
    for (const s of [...DB.skills.values()].filter((k) => k.cls === 'sword')) for (const r of [null, ...s.runes.map((k) => k.id)]) {
      setVariant(sim, s.id); setRune(sim, s.id, r); const slot = SLOT[s.category]; sim.hero.momentum = 100; sim.hero.cds.clear(); { const m = sim.map.marker('start')!; t0.teleport(m.x, m.z); } t0.resource = 100; for (const a of sim.actors) if (a !== t0) sim.despawn(a); for (let i = 0; i < 40; i++) sim.step(emptyIntent()); const d = sim.spawnMonster('walking_corpse', t0.x + 2, t0.z, { tier: 'miniboss' }); d.stats.setBase('maxLife', 1e9); d.life = 1e9; d.stats.setBase('moveSpeed', 0); dmg = 0; sim.step(emptyIntent());
      for (let i = 0; i < 130; i++) { const it = emptyIntent(); it.aimX = d.x; it.aimZ = d.z; it.hover = d.id; if (i === 0) it.pressed[slot] = true; it.held[slot] = i < 70 && s.id === 'sw_focus'; if (i > 2) sim.hero.slots[slot]; sim.step(it); }
      if (s.id !== 'sw_wheel' || /[ab]$/.test(r ?? '')) expect(dmg, `${s.id} ${r}`).toBeGreaterThan(0); /* 移形本身只管闪 */ expect(skillDef(sim, s.id).desc(skillDef(sim, s.id))).not.toMatch(/NaN|undefined/);
    }
  });
  it('按住左键时闪避或走位打断后会继续攻击', () => { const { sim } = make(2); const p = sim.player; for (const a of sim.actors) if (a !== p) sim.despawn(a); sim.debug.god = true; const m = sim.spawnMonster('walking_corpse', p.x + 1.6, p.z, { tier: 'miniboss' }); m.stats.setBase('moveSpeed', 0); let hits = 0; sim.bus.on('hit', (e) => { if (e.byPlayer) hits++; });
    const hold = (o = {}) => Object.assign(emptyIntent(), { smart: true, hover: m.id, aimX: m.x, aimZ: m.z }, o); sim.step(hold({ smartPressed: true })); for (let i = 0; i < 60; i++) sim.step(hold()); expect(hits).toBeGreaterThan(0); sim.step(Object.assign(emptyIntent(), { dodge: true, aimX: p.x - 3, aimZ: p.z })); for (let i = 0; i < 30; i++) sim.step(hold()); for (let i = 0; i < 20; i++) sim.step(hold({ moveX: -1 })); hits = 0; for (let i = 0; i < 120; i++) sim.step(hold()); expect(hits).toBeGreaterThan(1); });
  it('死亡后在检查点还魂', () => { const { sim } = make(2); for (let i = 0; i < 60 * 10.5; i++) sim.step(emptyIntent()); /* 等落地护体散去 */ sim.player.life = 1; const m = sim.spawnMonster('walking_corpse', sim.player.x + 1, sim.player.z, { level: 8 }); sim.wake(m); let died = false; sim.bus.on('player:death', () => (died = true)); for (let i = 0; i < 60 * 8; i++) sim.step(emptyIntent()); expect(died).toBe(true); expect(sim.player.dead).toBe(false); });
});
describe('存档', () => { it('往返一致', () => { const { sim } = make(4); const b = new Bot(); for (let i = 0; i < 60 * 60; i++) sim.step(b.next(sim)); const d = JSON.parse(JSON.stringify(serialize(sim))); const o = make(4).sim; deserialize(o, d); o.enterArea('qingming_road', 4); expect(o.hero.level).toBe(sim.hero.level); expect(o.player.maxLife).toBeCloseTo(sim.player.maxLife); }); });
describe('数据完整性', () => {
  const walk = (l: readonly Effect[] | undefined, f: (e: Effect) => void): void => { for (const e of l ?? []) { f(e); for (const v of Object.values(e) as unknown[]) { if (Array.isArray(v)) { if (v.length && typeof v[0] === 'object' && 'kind' in (v[0] as object)) walk(v as Effect[], f); else if (Array.isArray(v[0])) for (const q of v) walk(q as Effect[], f); } else if (v && typeof v === 'object' && Array.isArray((v as { do?: unknown }).do)) walk((v as { do: Effect[] }).do, f); } } };
  const chk = (w: string) => (e: Effect) => { if (e.kind === 'status') expect(DB.statuses.has(e.id), `${w}: 状态 ${e.id}`).toBe(true); if (e.kind === 'summon') expect(DB.monsters.has(e.unit), `${w}: 单位 ${e.unit}`).toBe(true); if (e.kind === 'call') expect(() => behavior(e.fn), w).not.toThrow(); const d = (e as { damage?: { statuses?: { id: string }[] } }).damage; for (const s of d?.statuses ?? []) expect(DB.statuses.has(s.id), `${w}: 状态 ${s.id}`).toBe(true); };
  it('引用都存在', () => {
    for (const m of DB.monsters.values()) { for (const s of m.skills) for (const t of s.action.timeline) walk(t.do, chk(m.id)); walk(m.onDeath, chk(m.id)); }
    for (const p of DB.packs.values()) for (const m of p.members) expect(DB.monsters.has(m.monster), p.id).toBe(true);
    for (const a of DB.areas.values()) { for (const p of a.packs) expect(DB.packs.has(p), a.id + p).toBe(true); for (const p of a.props) expect(DB.props.has(p.prop), a.id + p.prop).toBe(true); for (const l of a.lore ?? []) expect(DB.lore.has(l)).toBe(true); }
    for (const l of DB.legendaries.values()) { expect(DB.itemBases.has(l.base), l.id).toBe(true); for (const a of l.affixes ?? []) expect(a in ATTRS, l.id + a).toBe(true); const w = l.power(l.roll?.min ?? 0); for (const t of w.triggers ?? []) walk(t.do, chk(l.id)); expect(l.desc(l.roll?.min ?? 0)).not.toMatch(/NaN|undefined/); }
    for (const s of DB.shrines.values()) expect(DB.statuses.has(s.status)).toBe(true); for (const e of DB.eliteAffixes.values()) for (const t of e.power.triggers ?? []) walk(t.do, chk(e.id));
  });
});
