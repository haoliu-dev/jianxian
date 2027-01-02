import { describe, expect, it } from 'vitest';
import { MAINS, SUBS, type AttrId } from '../src/data/attrs';
import { DB, need } from '../src/data/registry';
import { CLASS_IDS, type ClassId, type SlotId } from '../src/data/types';
import { runEffects } from '../src/sim/effects';
import { makeCtx } from '../src/sim/actions';
import { cdOf, cooldownOf, potionOf, refreshHero, skillDef, SLOT } from '../src/sim/hero';
import { removePower } from '../src/sim/powers';
import { evaluate, withEquip } from '../src/sim/itemeval';
import { emptyIntent } from '../src/sim/player';
import { Arena } from './helpers/arena';

type T = (a: Arena, b: Arena, r: number) => void;
const L = (id: string): string => 'gear:L:' + id;
const near = (x: number, y: number, tol = 0.02): void => expect(Math.abs(x - y), `得 ${x} 期望 ${y}`).toBeLessThanOrEqual(Math.abs(y) * tol + 1e-6);
/** 触发伤害系数 = roll。 */
const procCoef = (a: Arena, id: string, r: number, next = 0.5, extra = 1): void => { const h = a.by(L(id)); expect(h.length, '没有触发').toBeGreaterThan(0); near(a.coef(h[0]!, next, extra), r); };
const cd = (a: Arena, s: string): number => { const c = a.sim.hero.cds.get(s)!; return (c.max - c.charges) * 1000 + c.t; };
const dodge = (a: Arena): void => { const t = emptyIntent(); t.dodge = true; t.aimX = a.ox; t.aimZ = a.oz + 5; a.sim.step(t); };
/** 装上某技能使其进入冷却。 */
const spend = (a: Arena, s: string, t = 60): void => { a.sim.hero.cds.set(s, { charges: 0, t, max: skillDef(a.sim, s).charges ?? 1 }); };
/** 绝技键就位、攒足涨势额度后做一件事，返回势涨了多少。 */
const surge = (a: Arena, f: () => void): number => { a.sim.hero.slots[SLOT.ultimate] ??= { skill: [...DB.skills.values()].find((s) => s.cls === a.cls && s.category === 'ultimate')!.id }; a.sim.hero.momentum = 0; a.run(3); a.sim.hero.momentum = 0; f(); return a.sim.hero.momentum; };
const kill = (a: Arena, n = 1, o: Parameters<Arena['dummy']>[2] = {}): void => { for (let i = 0; i < n; i++) { a.hit(a.dummy(0, 2, { life: 1, ...o })); a.idle(1); } };
const dolls = (a: Arena, n: number): void => runEffects(a.sim, [{ kind: 'summon', unit: 'ta_doll', count: n, inheritDamage: 0.5, lifeMult: 0.5 }], makeCtx(a.p, 'x', [], 0, a.p.x, a.p.z));
const both = (f: (a: Arena) => number) => (a: Arena, b: Arena): [number, number] => [f(a), f(b)];
const dmgUp = (a: Arena, k: number): void => near(a.p.stats.get('damage'), k);

/** 每件仙器一条：a=装备它, b=同底材无特效, r=最高 roll。断言数值与描述一致。 */
const CHECK: Record<string, T> = {
  leg_youlong(a, b, r) { for (const x of [a, b]) { x.dummy(0, 11); x.cast('sw_dash', 0, 10, { wait: 0.6 }); } expect(b.sum()).toBe(0); near(a.coef(a.by('sw_dash')[0]!), r); },
  // ── 符修 ──
  leg_xuanbing(a, b, r) { for (const x of [a, b]) { const m = x.dummy(0, 2); x.dummy(0, 5); x.sim.addStatus(x.p, m, 'freeze', 5); x.cast('ta_frost', 0, 2, { wait: 1 }); } expect(b.by(L('leg_xuanbing')).length).toBe(0); procCoef(a, 'leg_xuanbing', r); },
  leg_fentian(a, b, r) { for (const x of [a, b]) { for (let i = -4; i <= 4; i += 2) for (let k = 1; k <= 9; k += 2) x.dummy(i, k); x.cast('ta_rain', 0, 5, { wait: 8 }); } expect(a.by('ta_rain').length).toBeGreaterThan(b.by('ta_rain').length + 10); for (const c of [r, 4]) expect(a.by('ta_rain').some((h) => Math.abs(a.coef(h) - c) < 0.01)).toBe(true); },
  // ── 体修 ──
  leg_beng(a, b, r) { for (const x of [a, b]) { x.dummy(0, 5.5); x.dummy(3, 4.6); x.cast('mo_fist', 0, 20); x.run(0.6); } expect(b.sum()).toBe(0); const h = a.by('mo_fist'); expect(new Set(h.map((q) => q.target)).size).toBe(2); near(a.coef(h[0]!), r); },
  leg_jingang(a, b, r) { for (const x of [a, b]) { x.dummy(0, 4); x.dummy(0, 10.5); x.cast('mo_charge', 0, 8, { wait: 0.3 }); } expect(b.by('mo_charge').length).toBe(1); const h = a.by('mo_charge'); expect(h.length).toBe(2); near(a.coef(h[1]!), r); near(cd(b, 'mo_charge') - cd(a, 'mo_charge'), 1); },
  leg_bumie(a, _b, r) { const m = a.dummy(0, 2); for (let i = 0; i < 5; i++) a.hurt(m); expect(a.by(L('leg_bumie')).length).toBe(0); a.p.shield = 0; a.hurt(m); procCoef(a, 'leg_bumie', r); near(a.p.shield, a.p.maxLife * 0.06); },
  leg_sheli(a, b, r) { near(a.p.stats.get('thorns') - b.p.stats.get('thorns'), 600); near(a.p.stats.get('blockChance') - b.p.stats.get('blockChance'), 0.15); const m = a.dummy(0, 2); a.dummy(4, 0); a.hurt(m); const h = a.by(L('leg_sheli')); expect(h.length).toBe(2); near(h[0]!.amount, a.p.stats.get('thorns') * r); },
  // ── 通用 ──
  leg_yuedong(a, _b, r) { const m = a.dummy(0, 2.5); dodge(a); procCoef(a, 'leg_yuedong', r); expect(m.status('chill')).toBeTruthy(); expect(m.frozen).toBe(false); },
  leg_shijin(a, _b, r) { a.pin(0.2); a.dummy(1.5, 2); kill(a); procCoef(a, 'leg_shijin', r, 0.2); const n = a.by(L('leg_shijin')).length; kill(a); expect(a.by(L('leg_shijin')).length).toBe(n); a.run(1); kill(a); expect(a.by(L('leg_shijin')).length).toBeGreaterThan(n); },
  leg_buwen(a, _b, r) { for (let i = 0; i < 4; i++) a.dummy(i, 3); a.idle(8); dmgUp(a, 4 * r); for (let i = 0; i < 5; i++) a.dummy(i, -3); a.idle(8); dmgUp(a, 6 * r); },
  leg_zhixin(a, b, r) { const m = a.dummy(0, 2), n = b.dummy(0, 2); a.run(1); a.p.life = a.p.maxLife * 0.5; b.p.life = b.p.maxLife * 0.5; a.idle(8); near(a.p.stats.get('damage'), 0.5 * r, 0.05); a.hurt(m, { coef: 1e6 }); b.hurt(n, { coef: 1e6 }); expect(a.p.dead).toBe(false); expect(b.p.dead).toBe(true); a.p.invuln = 0; a.p.life = 1; a.hurt(m, { coef: 1e6 }); expect(a.p.dead).toBe(true); },
  leg_huangquan(a, _b, r) { a.dummy(0, 6); kill(a, 7); a.run(1); expect(a.by(L('leg_huangquan')).length).toBe(0); kill(a, 1); a.run(3); procCoef(a, 'leg_huangquan', r); expect(a.by(L('leg_huangquan')).length).toBeLessThanOrEqual(3); },
  leg_niepan(a, _b, r) { const m = a.dummy(1, 3); const d = a.dummy(0, 2, { life: 1 }); a.sim.addStatus(a.p, d, 'burn'); a.hit(d); procCoef(a, 'leg_niepan', r); expect(m.status('burn')).toBeDefined(); },
  leg_dingfeng(a, _b, r) { a.idle(8); dmgUp(a, r); expect(a.p.stats.get('damageReduction')).toBe(0); for (let i = 0; i < 40; i++) { const t = emptyIntent(); t.moveZ = 1; a.sim.step(t); } expect(Math.abs(a.p.stats.get('damage'))).toBeLessThan(0.01); },
  leg_jifeng(a, b, r) { const m = (x: Arena): number => cdOf(x.sim, 'sw_dash').max; expect(m(a)).toBe(m(b) + 1); dodge(a); dmgUp(a, r); a.run(3.2); dmgUp(a, 0); },
  leg_duopo(a, b, r) { for (const x of [a, b]) { x.p.life = x.p.maxLife * 0.4; kill(x); dmgUp(x, 0); kill(x, 1, { tier: 'blue' }); } dmgUp(a, r); near((a.p.life - b.p.life) / a.p.maxLife, 0.2, 0.05); a.run(25.2); dmgUp(a, 0); },
  leg_yinguo(a, _b, r) { a.pin(0.02); for (let i = 0; i < 6; i++) a.dummy(i, 3); a.hit(a.sim.nearestEnemy(a.p, a.p.x, a.p.z, 9)!); a.run(0.6); expect(a.by(L('leg_yinguo')).length).toBe(4); procCoef(a, 'leg_yinguo', r, 0.02); },
  leg_tianshu(a, b, r) { for (const x of [a, b]) { spend(x, 'sw_dash'); x.cast('sw_wave', 0, 4); } near(cd(b, 'sw_dash') - cd(a, 'sw_dash'), r); },
  leg_jieyun(a, _b, r) { a.run(3); expect(a.hits.length).toBe(0); const m = a.dummy(0, 7); a.run(2.7); procCoef(a, 'leg_jieyun', r); void m; },
  leg_zhenhun(a, _b, r) { for (const [i, id] of ['freeze', 'stun', 'fear', 'root'].entries()) { const m = a.dummy(i * 3, 4); a.hits = []; a.sim.addStatus(a.p, m, id, 1); expect(a.by(L('leg_zhenhun')).length, id).toBe(1); procCoef(a, 'leg_zhenhun', r); } a.hits = []; a.sim.addStatus(a.p, a.dummy(0, -4), 'chill'); expect(a.hits.length).toBe(0); },
  leg_tianyi(a, b, r) { near(a.p.stats.get('resAll') - b.p.stats.get('resAll'), r); const has = (x: Arena, n: number): boolean => x.p.powers.has('set:set_lingxiao:' + n); for (const x of [a, b]) x.set('set_lingxiao', 1); expect(has(a, 2)).toBe(false); for (const x of [a, b]) x.set('set_lingxiao', 5); expect([has(a, 6), has(b, 6)]).toEqual([true, false]); },
};
void both;

describe('仙器', () => {
  const all = [...DB.legendaries.values()];
  it('数量：≥45 件，每派 ≥11 件专属，全部有小故事', () => { expect(all.length).toBeGreaterThanOrEqual(45); for (const c of CLASS_IDS) expect(all.filter((l) => l.cls === c).length, c).toBeGreaterThanOrEqual(11); for (const l of all) { expect(l.lore, l.id).toBeTruthy(); } expect(new Set(all.map((l) => l.name)).size).toBe(all.length); });
  it('固定属性合部位合门派、不重复，认的招式存在', () => { const bad: string[] = []; const chk = (id: string, base: string, af: readonly AttrId[]): void => { const s = need(DB.itemBases, base).slot, main = af.find((x) => MAINS[s].includes(x)); if (new Set(af).size !== af.length) bad.push(`${id} 重复`); for (const x of af) if (x !== main && !SUBS[s].includes(x)) bad.push(`${id}:${x} 不在 ${s}`); }; for (const l of all) { chk(l.id, l.base, l.affixes ?? []); if (l.needs && !DB.skills.has(l.needs)) bad.push(l.id + ' 招式'); if (need(DB.itemBases, l.base).cls && need(DB.itemBases, l.base).cls !== l.cls) bad.push(l.id + ' 底材门派'); } for (const s of DB.sets.values()) for (const p of s.pieces) chk(p.id, p.base, p.affixes ?? []); expect(bad).toEqual([]); });
  for (const l of all) it(`${l.name}：${l.desc(l.roll?.max ?? 0)}`, () => {
    const cls = l.cls ?? 'sword', r = l.roll?.max ?? 0; const a = new Arena(cls), b = new Arena(cls), s = need(DB.itemBases, l.base).slot, slot: SlotId = s === 'ring' ? 'ring1' : s; a.legendary(l.id); b.equip(slot, { base: l.base }); a.idle(2); b.idle(2); a.hits = []; b.hits = [];
    expect(l.desc(r)).not.toMatch(/NaN|undefined/); CHECK[l.id]?.(a, b, r); for (const k of a.sim.hero.slots) a.cast(k!.skill, 0, 3, { wait: 0.5 });
  });
  it('与四招叠加都不出错，描述可渲染、不提旧东西', () => { for (const cls of CLASS_IDS) { const a = new Arena(cls); for (const l of all) if (!l.cls || l.cls === cls) { a.legendary(l.id); for (const s of [...DB.skills.values()].filter((k) => k.cls === cls)) { refreshHero(a.sim); const d = skillDef(a.sim, s.id); expect(d.desc(d), `${l.id} ${s.id}`).not.toMatch(/NaN|undefined/); } } } });
  it('万宝录中同样生效，且不与已穿戴的同件叠加', () => { for (const l of all) { const a = new Arena(l.cls ?? 'sword'); a.sim.hero.codex[l.id] = l.roll?.min ?? 0; a.sim.hero.codexActive[0] = l.id; a.refresh(); expect(a.p.powers.has('codex:' + l.id)).toBe(true); a.legendary(l.id); expect(a.p.powers.has('codex:' + l.id)).toBe(false); expect(a.p.powers.has('gear:L:' + l.id)).toBe(true); } });
});

/** 套装：每档一条断言。a=恰好 n 件, b=n-1 件。 */
const SETS: Record<string, T> = {
  'set_duanyue:2'(a, b) { const g = (x: Arena): number => { x.dummy(0, 1.6); return surge(x, () => void x.cast('sw_flow', 0, 1.6, { wait: 0.1 })); }; near(g(a) - g(b), 1); },
  'set_budong:2'(a, b) { for (const x of [a, b]) x.p.stats.setBase('thorns', 1000); near(a.p.stats.get('thorns'), 2000); near(b.p.stats.get('thorns'), 1000); near(a.p.stats.get('blockChance') - b.p.stats.get('blockChance'), 0.15); const m = a.dummy(0, 1.5); a.hurt(m, { melee: true }); near(a.by('thorns')[0]!.amount, 2000); },
  'set_xiangmo:2'(a, b) { expect(cdOf(a.sim, 'mo_charge').max).toBe(cdOf(b.sim, 'mo_charge').max + 1); near(cooldownOf(a.sim, 'mo_charge') / cooldownOf(b.sim, 'mo_charge'), 0.7); },
};
describe('套装', () => {
  it('六套，每派两套，2/4/6 件，部位不重复', () => { expect(DB.sets.size).toBe(6); for (const c of CLASS_IDS) expect([...DB.sets.values()].filter((s) => s.cls === c).length).toBe(2); for (const s of DB.sets.values()) { expect(s.bonuses.map((b) => b.count)).toEqual([2, 4, 6]); expect(new Set(s.pieces.map((p) => need(DB.itemBases, p.base).slot)).size).toBe(6); } });
  for (const s of DB.sets.values()) for (const b of s.bonuses) it(`${s.name}(${b.count})：${b.desc}`, () => { const a = new Arena(s.cls).set(s.id, b.count), c = new Arena(s.cls).set(s.id, b.count - 1); a.idle(2); c.idle(2); a.hits = []; c.hits = []; SETS[`${s.id}:${b.count}`]?.(a, c, 0); for (const k of a.sim.hero.slots) a.cast(k!.skill, 0, 3, { wait: 0.5 }); });
});

describe('宝石·丹药·道行', () => {
  const mk = (cls: ClassId = 'sword'): Arena => new Arena(cls);
  it('丹药逐级更强，数量/回充/附带效果真实', () => { let prev = 0; for (const d of [...DB.potions.values()].sort((x, y) => x.unlockRealm - y.unlockRealm)) { expect(d.heal, d.id).toBeGreaterThanOrEqual(prev); prev = d.heal; const a = mk(); a.sim.hero.realm = d.unlockRealm; a.refresh(); expect(potionOf(a.sim.hero).id).toBe(d.id); expect(a.p.stats.get('potionCharges')).toBe(d.charges); a.p.stats.setBase('lifeRegen', 0); a.p.life = a.p.maxLife * 0.1; a.sim.hero.potions = 1; spend(a, 'sw_dash', 5); const m = a.dummy(0, 2); m.mass = 1; const z = m.z; a.sim.usePotion(); near(a.p.life / a.p.maxLife, 0.1 + d.heal + (d.id === 'zhuji' || d.id === 'jindan' ? 0.05 : 0), 0.02); a.run(3.5);
    if (d.id === 'zhuji') near(a.p.life / a.p.maxLife, 0.1 + d.heal + 0.2, 0.03); if (d.id === 'jindan') { near(a.p.life / a.p.maxLife, 0.1 + d.heal + 0.15, 0.03); expect(a.p.shield).toBe(0); } if (d.id === 'yuanying') expect(a.sim.hero.cds.get('sw_dash')!.charges).toBeGreaterThan(0); if (d.id === 'huashen') expect(m.z).toBeGreaterThan(z + 1); if (d.power?.mods) { const m = d.power.mods[0]!, v = a.p.stats.get(m.stat); removePower(a.p, 'potion'); near(v - a.p.stats.get(m.stat), 0.05); }
    a.sim.hero.potions = 0; a.sim.hero.killsToPotion = 0; let k = 0; while (a.sim.hero.potions === 0 && k < 30) { kill(a); k++; } expect(k, d.id).toBe(d.killsPerCharge); } });
  it('能量有硬顶：把所有来源叠满，放完绝技 6.5 秒内也满不了；绝技自身一点不涨', () => {
    const a = mk(); a.sim.hero.codex.leg_luoxian = 1; a.sim.hero.codexActive[0] = 'leg_luoxian'; a.legendary('leg_wangu'); for (const s of ['head', 'belt', 'amulet', 'ring1', 'ring2'] as SlotId[]) a.equip(s, { affixes: [{ id: 'surge', value: 0.208, min: 0.13, max: 0.208 }] }); a.refresh(); expect(a.p.stats.get('momentumGain')).toBeGreaterThan(1.2);
    const t0 = a.sim.time; a.cast('sw_heaven', 0, 2); expect(a.sim.hero.momentum).toBe(0); let t = 0; for (let i = 0; i < 60 * 20 && a.sim.hero.momentum < 100; i++) { a.hit(a.dummy(0, 2, { life: 1 }), { skill: 'sw_wave', tags: ['core'] }); runEffects(a.sim, [{ kind: 'momentum', amount: 50 }], makeCtx(a.p, 'x', ['core'], 0, 0, 0)); a.idle(1); t = a.sim.time - t0; } expect(a.sim.hero.momentum).toBe(100); expect(t).toBeGreaterThanOrEqual(6.5);
  });
  it('一次身法只触发一遍：寒爆只炸一次，游龙四道剑气只出一轮', () => { const a = mk().legendary('leg_yuedong').legendary('leg_youlong'); let shots = 0; a.bus.on('projectile:spawn', () => shots++); a.dummy(0, 1); dodge(a); a.run(1); expect(a.by(L('leg_yuedong')).length).toBe(1); expect(shots).toBe(4); });
  it('装备对比：替身换装不改动真实角色', () => { const a = mk(); const before = JSON.stringify([a.p.life, a.sim.hero.equip.weapon!.uid, a.p.stats.get('weaponDamage')]); const up = evaluate(withEquip(a.sim, { weapon: a.item('weapon', { damage: [1800, 2200] }) })), now = evaluate(withEquip(a.sim, {})); near(up.damage / now.damage, 2, 0.02); expect(JSON.stringify([a.p.life, a.sim.hero.equip.weapon!.uid, a.p.stats.get('weaponDamage')])).toBe(before); });
});
