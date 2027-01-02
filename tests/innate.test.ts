import { describe, expect, it } from 'vitest';
import { Arena } from './helpers/arena';
import { COLD, DRINK, GOLD, RIPOSTE, SHARD } from '../src/sim/innate';
import { damage } from '../src/sim/combat';
import { makeCtx, startAction } from '../src/sim/actions';
import type { Actor } from '../src/sim/actor';
import { grantXp } from '../src/sim/hero';
import { xpNeed } from '../src/data/curves';
import { FEAT, FORM, MARCH, MIGHT } from '../src/sim/might';
import { WARD } from '../src/sim/ward';
import { pickRiposte } from '../src/sim/aim';
import { skillDef } from '../src/sim/hero';
import { emptyIntent } from '../src/sim/player';
import type { DmgInfo } from '../src/sim/combat';

const blow = (weight: DmgInfo['weight']): DmgInfo => ({ skill: 'x', crit: false, element: 'physical', weight, dir: 0, x: 0, z: 0, dot: false, blocked: false, combo: 0, byPlayer: false, depth: 0 });
const life = (a: Arena, k: number): void => { a.p.life = a.p.maxLife * k; };
const share = (a: Arena): number => a.p.life / a.p.maxLife;

/** 气势拉满 */
const full = (a: Arena): void => { a.sim.might.top(); a.sim.might.over = 0; }; // 停在三级，不让外圈注满变身
/** 识破兑现了几回 */
const cashed = (a: Arena): number => a.sim.hero.stats.riposte ?? 0;

describe('三派本命', () => {
  it('剑修：普攻回血每秒封顶，越残越多，停手两秒清零', () => {
    const run = (k: number): number => { const a = new Arena('sword', null, 10); a.p.stats.setBase('lifeRegen', 0); a.dummy(0, 1.6); life(a, k); const b = share(a); for (let i = 0; i < 8; i++) { full(a); a.cast('sw_flow', 0, 1.6, { wait: 0.4 }); } return (share(a) - b) / (a.sim.time || 1); };
    const hi = run(0.8), lo = run(0.2); expect(hi).toBeGreaterThan(0.002); expect(hi).toBeLessThan(DRINK.high); expect(lo).toBeGreaterThan(hi * 1.4); expect(lo).toBeLessThan(DRINK.high);
  });
  it('剑修：范围招一次出手只回一口，残血翻倍，打中几个都一样', () => {
    const one = (n: number, k: number): number => { const a = new Arena('sword', null, 10); a.p.stats.setBase('lifeRegen', 0); for (let i = 0; i < n; i++) a.dummy((i - (n - 1) / 2) * 0.9, 3); life(a, k); full(a); const b = share(a); a.cast('sw_wave', 0, 3, { wait: 0.8 }); return share(a) - b; };
    expect(one(1, 0.7)).toBeCloseTo(DRINK.core * DRINK.sip[3], 2); expect(one(5, 0.7)).toBeCloseTo(DRINK.core * DRINK.sip[3], 2); expect(one(1, 0.3)).toBeCloseTo(DRINK.core * DRINK.sip[3] * 2, 2);
  });
  it('符修·碎符：冻住、定住的吃到火就碎，自己重伤、旁边也溅到；别的不碎，没冻住也不碎', () => {
    const go = (st: string, el: 'fire' | 'lightning' | 'cold' | 'physical'): [number, number, boolean] => { const a = new Arena('talisman', null, 10), t = a.dummy(0, 5), o = a.dummy(1.5, 5); a.dummy(0, 11); if (st) a.sim.addStatus(a.p, t, st); a.hit(t, { el }); const h = a.by('hex'); return [h.filter((x) => x.target === t.id).length, h.filter((x) => x.target === o.id).length, !!t.status(st || 'freeze')]; };
    for (const st of ['freeze', 'ta_bind']) { expect(go(st, 'fire'), st).toEqual([1, 1, false]); for (const el of ['lightning', 'physical', 'cold'] as const) expect(go(st, el), st).toEqual([0, 0, true]); } expect(go('', 'fire')).toEqual([0, 0, false]);
    const a = new Arena('talisman', null, 10), t = a.dummy(0, 5); for (let i = 0; i < 2; i++) { a.sim.addStatus(a.p, t, 'freeze'); a.hit(t, { el: 'fire' }); } expect(a.by('hex').length).toBe(1); a.run(SHARD.gap); a.hit(t, { el: 'fire' }); expect(a.by('hex').length).toBe(2);
    const b = new Arena('sword', null, 10), u = b.dummy(0, 3); b.sim.addStatus(b.p, u, 'freeze'); b.hit(u, { el: 'fire' }); expect(b.by('hex').length).toBe(0);
  });
  it('符修·寒意：头目冻不住，积满僵一下，之后一阵子不再积；僵住时照样能碎', () => {
    const a = new Arena('talisman', null, 10), t = a.dummy(0, 3); t.tier = 'boss'; const k = (): number => a.sim.innate.coldOf(t).k; a.cast('ta_frost', 0, 2, { wait: 0.1 }); expect(t.frozen).toBe(false); expect(k()).toBeGreaterThan(0.3); expect(k()).toBeLessThan(0.9);
    for (let i = 0; i < 4 && !t.status('ta_numb'); i++) a.cast('ta_frost', 0, 2, { wait: 0.1 }); expect(t.status('ta_numb')).toBeTruthy(); expect(t.staggerT).toBeGreaterThan(1); expect(a.sim.innate.coldOf(t)).toEqual({ k: 0, rest: true });
    a.hit(t, { el: 'fire' }); expect(a.by('hex').length).toBe(1); a.cast('ta_frost', 0, 2, { wait: 0.1 }); expect(k()).toBe(0); a.run(COLD.rest); a.cast('ta_frost', 0, 2, { wait: 0.1 }); expect(k()).toBeGreaterThan(0.3);
  });
  it('符修：玄冰当场打散蓄势，头目也一样', () => {
    for (const id of ['ta_frost']) { const a = new Arena('talisman', null, 10), m = a.sim.spawnMonster('boss_corpse_immortal', a.ox, a.oz + 3, { level: 10, tier: 'boss' }); m.spawnT = 0; m.hidden = false; const ms = m.def!.skills.find((s) => s.id === 'ge_reap')!; startAction(a.sim, m, ms.action, { id: ms.id, ms, aimX: a.p.x, aimZ: a.p.z, target: a.p }); m.flags.braced = 1; a.cast(id, 0, 3, { wait: 0.5 }); expect(m.status('exposed'), id).toBeTruthy(); }
  });
  it('符修：精英只冻得住一半，接连冻一回比一回短', () => { const a = new Arena('talisman', null, 10), t = a.dummy(0, 3, { tier: 'blue' }), s = (): number => { a.sim.addStatus(a.p, t, 'freeze', 2); const d = t.status('freeze')!.t; a.sim.removeStatus(t, 'freeze'); return d; }; const x = s(); expect(x).toBeCloseTo(1, 1); expect(s()).toBeCloseTo(x / 2, 2); a.run(8.1); expect(s()).toBeCloseTo(x, 2); });
  it('符修·风遁：头目定不住，踩了符就沾上，吃到火碎一次、只碎一次', () => {
    const a = new Arena('talisman', null, 10), t = a.dummy(0, 7); t.tier = 'boss'; a.cast('ta_blink', 8, 0); t.x = a.ox; t.z = a.oz + 1; a.run(0.3); expect(t.status('ta_bind')).toBeUndefined(); expect(t.stunned).toBe(false); expect(t.status('ta_snag')).toBeTruthy();
    const n = () => a.sim.hero.stats.hexburst ?? 0, b = n(); a.cast('ta_fire', t.x - a.p.x, t.z - a.p.z, { wait: 0.8 }); expect(n()).toBe(b + 1); expect(t.status('ta_snag')).toBeUndefined(); a.run(1); a.cast('ta_fire', t.x - a.p.x, t.z - a.p.z, { wait: 0.8 }); expect(n()).toBe(b + 1);
  });
  it('符修·聚冻炸：踩上符把近旁小怪滑着拽成一团，精英不动；隔着远放玄冰，符那儿也炸；一火连锁全碎，越多越狠', () => {
    const a = new Arena('talisman', null, 10), ms = [[2, 1], [-4, 3], [3, -5], [-3, -4], [0, 6]].map(([x, z]) => a.dummy(x!, z!)), big = a.dummy(-6, 0, { tier: 'blue' }); for (const m of ms) { m.mass = 1; m.stats.setBase('maxLife', 1e9); m.life = 1e9; }
    a.cast('ta_blink', 8, 0); const far = (): number => Math.max(...ms.map((m) => Math.hypot(m.x - a.ox - 3.5, m.z - a.oz)));/* 团心收到离人四米半 */ a.run(0.35); const mid = far(); a.run(0.4); expect(mid).toBeGreaterThan(far() - 0.01); expect(far()).toBeLessThan(2.6); expect(Math.hypot(big.x - a.ox, big.z - a.oz)).toBeGreaterThan(5);
    a.hits = []; a.cast('ta_frost', 0, 2, { wait: 0.15 }); for (const m of ms) { expect(m.frozen).toBe(true); expect(a.hits.filter((h) => h.target === m.id && h.skill === 'ta_frost').length).toBe(1); }
    let n = 0; a.bus.on('fx', (e) => { if (e.id === 'hex_chain') n = Math.max(n, e.scale); }); a.hit(ms[0]!, { el: 'fire' }); a.run(0.4); expect(n).toBe(5); for (const m of ms) expect(m.frozen).toBe(false);
  });
  it('符修·落单的：火符贴满了自己碎；身边同伙多就不贴；只剩一只精英时碎得更狠', () => {
    const go = (n: number): number => { const a = new Arena('talisman', null, 10), l = Array.from({ length: n }, (_, i) => a.dummy(i - 1, 4)); for (const m of l) { m.stats.setBase('maxLife', 1e9); m.life = 1e9; } let hex = 0; a.bus.on('fx', (e) => { if (e.id === 'hex_burst') hex++; }); for (let i = 0; i < 20; i++) { a.hit(l[0]!, { el: 'fire', tags: ['primary'] }); a.run(0.05); } return hex; };
    expect(go(1)).toBeGreaterThan(0); expect(go(1)).toBeLessThanOrEqual(Math.floor(20 / SHARD.full)); expect(go(5)).toBe(0);
    const big = (pal: boolean): number => { const a = new Arena('talisman', 0, 10), e = a.dummy(0, 4, { tier: 'blue' }); e.stats.setBase('maxLife', 1e9); e.life = 1e9; if (pal) a.dummy(3, 4); a.sim.addStatus(a.p, e, 'freeze', 2); a.hits = []; a.hit(e, { el: 'fire' }); a.run(0.2); return a.by('hex').filter((h) => h.target === e.id).reduce((x, h) => x + h.amount, 0); };
    expect(big(false) / big(true)).toBeCloseTo(1 + SHARD.solo, 1);
  });
  it('符修·风遁：人到原地留符，头一个踩上来的连旁边的一起定住，符就烧掉', () => { const a = new Arena('talisman', null, 10), far = a.dummy(0, 7); a.cast('ta_blink', 8, 0); expect(a.p.x - a.ox).toBeCloseTo(8, 0); far.x = a.ox; far.z = a.oz + 1; a.run(0.3); expect(far.status('ta_bind')).toBeTruthy(); expect(far.status('ta_bind')!.t).toBeLessThan(1.01); a.run(1.2); expect(far.status('ta_bind')).toBeUndefined(); });
  const foul = (a: Arena, time: number, quiet = true): void => { const m = a.dummy(0, 3); a.sim.telegraphs.push({ id: 9e5, shape: { kind: 'circle', r: 2 }, x: a.p.x, z: a.p.z, dir: 0, t: 0, time, src: m, skill: 'x', lethal: false, quiet, follow: false, forward: 0, dead: false }); };
  it('剑修·识破：移形闪准，剑势当场三级，下一招必定暴击，只一回', () => {
    for (const by of ['sw_dash']) { const a = new Arena('sword', 0.99, 10); foul(a, 0.4); a.cast(by, 0, 6); expect(a.p.status('sw_riposte'), by).toBeTruthy(); expect([a.sim.might.level, a.sim.might.gauge.title]).toEqual([3, '剑势·三']);
      a.p.teleport(a.ox, a.oz); a.hits = []; a.cast('sw_flow', 0, 3, { wait: 0.4 }); expect(a.by('sw_flow').every((h) => h.crit)).toBe(true); expect(cashed(a)).toBe(1); expect(a.p.status('sw_riposte')).toBeUndefined(); a.hits = []; a.cast('sw_flow', 0, 3, { wait: 0.4 }); expect(a.by('sw_flow').some((h) => h.crit)).toBe(false); expect(cashed(a)).toBe(1); }
  });
  it('剑修·识破：没人出手、离落下还早，闪了也只是闪；过时就灭；别派没有', () => {
    const go = (cls: 'sword' | 'monk', skill: string, t: number | null): Arena => { const a = new Arena(cls, null, 10); if (t !== null) foul(a, t); a.cast(skill, 0, 6); return a; };
    expect(go('sword', 'sw_dash', null).p.status('sw_riposte')).toBeUndefined(); expect(go('sword', 'sw_dash', RIPOSTE.see + 0.5).p.status('sw_riposte')).toBeUndefined(); expect(go('monk', 'mo_charge', 0.4).p.status('sw_riposte')).toBeUndefined();
    const a = go('sword', 'sw_dash', 0.4); a.run(RIPOSTE.keep); expect(a.p.status('sw_riposte')).toBeUndefined();
  });
  it('剑修·识破：四周慢下来，自己照常快', () => {
    const gone = (see: boolean): number => { const a = new Arena('sword', null, 10); if (see) a.sim.hush(RIPOSTE.slow, RIPOSTE.time); const m = a.dummy(0, 9), t0 = a.sim.time, x = a.p.x; m.kx = 0; for (let i = 0; i < 30; i++) a.sim.step({ ...emptyIntent(), moveX: 1 }); return (a.p.x - x) / (a.sim.time - t0); };
    expect(gone(true)).toBeGreaterThan(gone(false) * 2);
  });
  it('剑修·识破：山贼最普通的一刀没有预警，抬手时闪开也算；背对着不算', () => {
    const go = (back: boolean): boolean => { const a = new Arena('sword', null, 10), m = a.sim.spawnMonster('bandit_blade', a.p.x, a.p.z + 1.4, { level: 10 }); m.spawnT = 0; m.hidden = false; const ms = m.def!.skills.find((k) => k.id === 'bandit_chop')!; m.facing = back ? 0 : Math.PI; startAction(a.sim, m, ms.action, { id: ms.id, ms, aimX: a.p.x, aimZ: a.p.z + (back ? 3 : 0), target: a.p }); if (back) m.action!.target = 0; a.cast('sw_dash', 6, 0); return !!a.p.status('sw_riposte'); };
    expect(go(false)).toBe(true); expect(go(true)).toBe(false);
  });
  it('剑修·识破：亮出“闪”以后慢四分来秒才按，抬手再快也算识破；提示一直亮着', () => {
    const a = new Arena('sword', null, 10), m = a.sim.spawnMonster('bandit_blade', a.p.x, a.p.z + 1.4, { level: 10 }); m.spawnT = 0; m.hidden = false; m.facing = Math.PI; const ms = m.def!.skills.find((k) => k.id === 'bandit_chop')!; startAction(a.sim, m, ms.action, { id: ms.id, ms, aimX: a.p.x, aimZ: a.p.z, target: a.p });
    let lit = 0; for (let i = 0; i < 60 && !a.sim.innate.looming(); i++) a.sim.step(emptyIntent()); for (let t = 0; t < 0.4; t += 1 / 60) { a.sim.step(emptyIntent()); if (a.sim.innate.looming()) lit++; } expect(lit).toBeGreaterThan(22); a.cast('sw_dash', 6, 0); expect(a.p.status('sw_riposte')).toBeTruthy(); expect(RIPOSTE.see).toBeGreaterThanOrEqual(0.6);
  });
  describe('剑修·识破自动找人', () => {
    const lit = (foe = 0): Arena => { const a = new Arena('sword', null, 10); a.sim.addStatus(a.p, a.p, 'sw_riposte', 2); a.sim.innate.foe = foe; return a; };
    /** 手柄：推着 mx,mz 按普攻 */
    const press = (a: Arena, mx: number, mz: number): void => { for (let i = 0; i < 40; i++) { const it = emptyIntent(); it.assist = true; it.moveX = mx; it.moveZ = mz; it.aimX = a.p.x + mx; it.aimZ = a.p.z + mz; it.pressed[0] = i === 0; a.sim.step(it); } };
    it('推着反方向也贴回去打中；没亮时照旧不硬拽', () => {
      const a = lit(), t = a.dummy(0, 6.5); press(a, 0, -1); expect(a.hits[0]?.target === t.id).toBe(true);
      const b = new Arena('sword', null, 10), u = b.dummy(0, 6.5); press(b, 0, -1); expect(b.hits.some((h) => h.target === u.id)).toBe(false);
    });
    it('先找刚才打你的，再找最近的', () => {
      const a = lit(), near = a.dummy(0, 2.5), foe = a.dummy(0, -4.5); a.sim.innate.foe = foe.id; press(a, 0, 1); expect(a.hits[0]?.target === foe.id).toBe(true);
      const b = lit(), n2 = b.dummy(0, 2.5); b.dummy(0, -4.5); press(b, 0, -1); expect(b.hits[0]?.target === n2.id).toBe(true); expect(near.dead).toBe(false);
    });
    it('头目本体先于身上长的头；本体有头护着时才打头', () => {
      const go = (guard: boolean): number => { const a = lit(), boss = a.dummy(0, 5), head = a.dummy(0, 3.6); boss.boss = {} as never; head.owner = boss.id; if (guard) a.sim.addStatus(boss, boss, 'nine_guard', 9); const d = skillDef(a.sim, 'sw_flow'), t = pickRiposte(a.sim, a.p, d, 0, head.id); return t === boss ? 1 : t === head ? 2 : 0; };
      expect(go(false)).toBe(1); expect(go(true)).toBe(2);
    });
  });
  it('体修·金身：挨的整笔记下，到时或再按一次还给四周，挨得越狠越重；白放也有底', () => {
    const go = (part: number, again: boolean): number => { const a = new Arena('monk', null, 10), m = a.dummy(0, 2); a.cast('mo_iron', 0, 2, { wait: 0.5 }); if (part) damage(a.sim, m, a.p, a.p.maxLife * part, blow('heavy'), 0); a.hits = []; if (again) a.cast('mo_iron', 0, 2, { wait: 0.3, free: false }); else a.run(3); const h = a.by('mo_iron'); expect(h.length).toBe(1); return a.coef(h[0]!); };
    expect(go(0, false)).toBeCloseTo(GOLD.base, 0); expect(go(0, true)).toBeCloseTo(GOLD.base, 0); expect(go(0.3, true)).toBeGreaterThan(GOLD.base + 5); expect(go(0.3, false)).toBeGreaterThan(go(0.1, false));
  });
  it('体修·金身：开着时伤害只吃四成', () => { const go = (on: boolean): number => { const a = new Arena('monk', null, 10), m = a.dummy(0, 2); if (on) a.cast('mo_iron', 0, 2); a.p.invuln = 0; return a.hurt(m); }; expect(go(true) / go(false)).toBeCloseTo(1 - GOLD.cut, 1); });
});

describe('气势', () => {
  const slots = (a: Arena): string[] => [0, 1, 3].map((i) => a.sim.hero.slots[i]!.skill);
  it('一级就有；换着键打中涨得比同一个键连着打快', () => {
    for (const cls of ['sword', 'talisman'] as const) { const go = (mix: boolean): number => { const a = new Arena(cls, null, 1); a.dummy(0, 2).stats.setBase('maxLife', 1e9); const [p, c] = slots(a); for (let i = 0; i < 4; i++) { a.cast(mix && i % 2 ? c! : p!, 0, 2, { wait: 0.5 }); } return a.sim.might.v; }; expect(go(false), cls).toBeGreaterThan(0); expect(go(true), cls).toBeGreaterThan(go(false) * 1.8); }
  });
  it('只按普攻至多二级，换着键连打到三级，碎符一次涨一级', () => {
    for (const cls of ['sword', 'talisman'] as const) { const go = (mix: boolean): number => { const a = new Arena(cls, null, 1), t = a.dummy(0, 2); t.stats.setBase('maxLife', 1e9); t.stats.setBase('ccReduction', 1); const [p, c] = slots(a); let top = 0; for (let i = 0; i < 24; i++) { a.cast(mix && i % 2 ? c! : p!, 0, 2, { wait: 0.5 }); for (const id of ['freeze', 'ta_bind', 'ta_numb']) a.sim.removeStatus(t, id); top = Math.max(top, a.sim.might.level); } return top; }; expect(go(false), cls).toBe(2); expect(go(true), cls).toBe(3); }
    const a = new Arena('talisman', null, 10), t = a.dummy(0, 3), v = a.sim.might.v; a.sim.innate.shatter(t); expect(a.sim.might.v).toBeCloseTo(v + 1, 5);
  });
  it('挨打不掉，停手每隔几秒掉一级', () => {
    for (const cls of ['sword', 'talisman'] as const) { const a = new Arena(cls, null, 10), m = a.dummy(0, 8); a.sim.might.top(); a.hurt(m, { coef: 0.2 }); a.run(MIGHT.hold - 0.5); expect(a.sim.might.level, cls).toBe(3); a.run(0.8); expect(a.sim.might.level, cls).toBe(2); a.run(MIGHT.hold + 0.1); expect(a.sim.might.level).toBe(1); a.run(MIGHT.hold + 0.1); expect(a.sim.might.level).toBe(0); }
  });
  it('倍率：一二三级各乘各的，同一次出手从头到尾按第一下算', () => {
    const at = (v: number): number => { const a = new Arena('sword', null, 10).mights(); a.dummy(0, 1.6); a.sim.might.add(v); a.cast('sw_flow', 0, 1.6); return a.by('sw_flow')[0]!.amount; }, base = at(0); for (const n of [1, 2, 3] as const) expect(at(n + 0.01) / base, `${n}级`).toBeCloseTo(MIGHT.mult[n], 1);
    const a = new Arena('sword', null, 10).mights(), c = makeCtx(a.p, 'x', ['primary'], 0, 0, 0); a.sim.might.add(1); const k = a.sim.might.of(c); a.sim.might.top(); expect(a.sim.might.of(c)).toBe(k);
  });
  it('体修：围得越多越高，光被围至多二级；头目一个顶八只小怪', () => {
    const go = (n: number, tier?: 'boss'): number => { const a = new Arena('monk', null, 10); for (let i = 0; i < n; i++) { const t = a.dummy(Math.sin(i) * 3, Math.cos(i) * 3); if (tier) t.tier = tier; } a.run(6); return a.sim.might.level; };
    expect([go(0), go(4), go(7), go(10), go(1, 'boss')]).toEqual([0, 1, 2, 2, 2]);
    const a = new Arena('monk', null, 10); for (let i = 0; i < 12; i++) a.dummy(Math.sin(i) * 3, Math.cos(i) * 3); a.run(6); a.sim.might.top(); a.p.teleport(a.ox + 40, a.oz); a.run(MARCH.keep - 1); expect(a.sim.might.level).toBe(3); a.run(MIGHT.hold + 2.5); expect(a.sim.might.level).toBe(2);
  });
  it('体修：三级要自己挣，换着键打、金身反击、一冲撞三个都行；光出拳上不去也留不住', () => {
    const on = (n = 1): Arena => { const a = new Arena('monk', null, 1); for (let i = 0; i < n; i++) a.dummy((i - (n - 1) / 2) * 0.9, 2.4).stats.setBase('maxLife', 1e9); return a; }, g = (a: Arena): number => a.sim.might.level;
    const a = on(8); let top = 0; for (let i = 0; i < 20; i++) { a.cast('mo_fist', 0, 2.4, { wait: 0.5 }); top = Math.max(top, g(a)); } expect(top).toBe(2); a.sim.might.top(); for (let i = 0; i < 10; i++) a.cast('mo_fist', 0, 2.4, { wait: 0.5 }); expect(g(a)).toBe(2);
    const b = on(8); b.run(6); expect(g(b)).toBe(2); b.cast('mo_charge', 0, 6, { wait: 0.6 }); expect(g(b)).toBe(3);
    const c = on(); for (let i = 0; i < 8; i++) c.sim.might.turn(i % 2); expect(g(c)).toBe(3);
  });
  it('量表给界面的都齐：名字、倍率、还剩多久、该按哪个键', () => {
    for (const [cls, name] of [['sword', '剑势'], ['talisman', '符阵'], ['monk', '战意']] as const) { const a = new Arena(cls, null, 10); a.dummy(0, 2); a.run(0.1); const g = a.sim.might.gauge; expect(g.name).toBe(name); expect(g.title).toBe(name); a.sim.might.top(); expect(a.sim.might.gauge.title).toBe(name + '·三'); expect(a.sim.might.gauge.mult).toBe(MIGHT.mult[3]); }
  });
});

describe('化境', () => {
  const on = (): Arena => { const a = new Arena('sword', null, 30).mights(); a.sim.might.enter(); a.run(0.1); return a; };
  it('换键连打稳稳注外圈，绝活一记顶十几下；六级前没有外圈；停手外圈慢慢退', () => {
    const a = new Arena('sword', null, 10), m = a.sim.might; m.top(); a.dummy(0, 5); m.add(1); const turn = m.over; expect(turn).toBeGreaterThan(0); m.feat(3); expect(m.over - turn).toBeGreaterThan(turn * 10); const v = m.over; a.run(5); expect(m.over).toBeLessThan(v); expect(m.over).toBeGreaterThan(v * 0.7);
    for (let i = 0; i < 20 && !m.gauge.form; i++) { a.sim.time += FORM.gap; m.top(); m.feat(3); } expect(m.gauge.form).toBeTruthy(); expect(m.mult).toBe(MIGHT.form);
    const b = new Arena('sword', null, FORM.lv - 1), n = b.sim.might; expect(n.gauge.over).toBe(-1); for (let i = 0; i < 20; i++) { b.sim.time += FORM.gap; n.top(); n.feat(3); } expect(n.gauge.form).toBeNull(); expect(n.over).toBe(0);
  });
  it('隔得近的几件绝活合起来至多算一记；识破后拿战技兑现才算做全', () => {
    const a = new Arena('sword', null, 10), m = a.sim.might; m.top(); m.feat(0, FEAT.saw); const one = m.over; expect(one).toBeCloseTo(FORM.saw * FEAT.saw, 5); m.feat(0, FEAT.cash); expect(m.over).toBeCloseTo(FORM.saw * (FEAT.saw + FEAT.cash), 5); m.feat(0); expect(m.over).toBeCloseTo(FORM.saw, 5);
  });
  it('符修连碎两只就注得像样，一次冻住一片也注；一只一只碎只值零头', () => {
    const go = (n: number): number => { const a = new Arena('talisman', null, 10), m = a.sim.might, l = Array.from({ length: n }, (_, i) => a.dummy(i, 4)); for (const t of l) { t.stats.setBase('maxLife', 1e9); t.life = 1e9; a.sim.addStatus(a.p, t, 'freeze', 2); } m.top(); m.over = 0; a.hit(l[0]!, { el: 'fire' }); return m.over; }; expect(go(2)).toBeGreaterThan(go(1) * 2); expect(go(5)).toBeGreaterThan(go(2) * 1.5);
    const ice = (n: number): number => { const a = new Arena('talisman', null, 10), m = a.sim.might; for (let i = 0; i < n; i++) a.dummy(i - 1, 2); m.top(); m.over = 0; a.cast('ta_frost', 0, 2, { wait: 0.2 }); return m.over; }; expect(ice(4)).toBeGreaterThan(ice(1) + 0.1);
  });
  it('符修冻住就放绝技：冻着的、刚碎开的再碎一回，外圈注一大截；体修挨够了自己还，比到时散的又重又多', () => {
    const go = (ice: boolean): { over: number; hex: number } => { const a = new Arena('talisman', null, 10), m = a.sim.might, t = a.dummy(0, 4); t.stats.setBase('maxLife', 1e9); t.life = 1e9; m.top(); if (ice) a.sim.addStatus(a.p, t, 'freeze', 3); a.sim.hero.momentum = 100; a.hits = []; a.cast('ta_rain', 0, 4, { wait: 0.4 }); return { over: m.over, hex: a.by('hex').length }; }; expect(go(true).hex).toBeGreaterThan(0); expect(go(true).over).toBeGreaterThan(go(false).over + FORM.saw * 0.5);
    const back = (early: boolean): { over: number; hurt: number } => { const a = new Arena('monk', null, 10), m = a.sim.might, t = a.dummy(0, 2); t.stats.setBase('maxLife', 1e9); t.life = 1e9; m.top(); a.cast('mo_iron', 0, 2, { wait: 0.3 }); for (let i = 0; i < FEAT.hits; i++) { a.hurt(t, { coef: 0.2 }); a.p.life = a.p.maxLife; } a.run(0.3); m.over = 0; a.hits = []; expect(a.sim.innate.ripe).toBe(true); if (early) a.cast('mo_iron', 0, 2, { wait: 0.5 }); else a.run(3); return { over: m.over, hurt: a.by('mo_iron').reduce((x, h) => x + h.amount, 0) }; };
    const x = back(true), y = back(false); expect(x.over).toBeGreaterThan(y.over * 2); expect(x.hurt).toBeGreaterThan(y.hurt * 2);
  });
  it('换区把攒下的外圈带过去，气势从头来；换一个存档不带', () => {
    const a = new Arena('sword', null, 10), m = a.sim.might; m.top(); m.feat(0); const v = m.over; expect(v).toBeGreaterThan(0.5); m.reset(true); expect(m.over).toBe(v); expect(m.level).toBe(0); a.sim.newHero('monk'); expect(m.over).toBe(0);
  });
  it('升到六级送满一圈：存档换区都留着，接着打中一下就变身，只送一回', () => {
    const a = new Arena('monk', null, FORM.lv - 1), seen: string[] = [], m = a.sim.might; a.bus.on('fx', (e) => { if (e.id.startsWith('form_')) seen.push(e.id); }); grantXp(a.sim, xpNeed(FORM.lv - 1)); expect(a.sim.hero.level).toBe(FORM.lv); expect(seen).toContain('form_open'); expect(m.gauge.over).toBe(1); m.reset(); a.run(0.1); expect(m.gauge.over).toBe(1); expect(m.gauge.form).toBeNull();
    a.dummy(0, 2); a.cast('mo_fist', 0, 2, { wait: 0.3 }); expect(m.gauge.form).toBeTruthy(); a.run(FORM.time + 1); expect(m.gauge.form).toBeNull(); expect(seen.filter((x) => x === 'form_end')).toHaveLength(1); a.run(0.5); expect(m.over).toBeLessThan(0.5);
  });
  it('一波打完去找下一波：气势和外圈留七秒再慢慢掉；收势后一阵外圈注得慢，不清零', () => {
    const a = new Arena('sword', null, 10), g = a.sim.might; g.top(); g.feat(0); const v = g.over; expect(v).toBeGreaterThan(0.2); a.run(3); a.run(MARCH.keep - 2); expect(g.over).toBeCloseTo(v, 5); expect(g.level).toBe(3); a.run(12); expect(g.over).toBe(0); expect(g.level).toBeLessThan(3);
    const b = on(); b.dummy(0, 2); b.run(FORM.time + 0.5); const m = b.sim.might; expect(m.gauge.form).toBeNull(); expect(m.level).toBe(FORM.after); m.add(1); m.add(1); expect(m.over).toBeLessThan(FORM.fill * 0.5); expect(m.over).toBeGreaterThan(0); expect(m.gauge.rest).toBe(true); const w = m.over; b.sim.time += FORM.gap; m.top(); m.feat(3); expect(m.over).toBeCloseTo(w + FORM.saw * FORM.worn, 5);
  });
  it('到时收场，落回二级；漂亮动作续秒，有上限，变身中外圈不涨', () => { const a = on(); a.run(FORM.time + 0.5); expect(a.sim.might.gauge.form).toBeNull(); expect(a.sim.might.level).toBe(FORM.after); expect(a.p.status('form_sword')).toBeFalsy(); const b = on(); for (let i = 0; i < 20; i++) b.sim.might.flourish(); expect(b.sim.might.formT).toBeLessThanOrEqual(FORM.max); let sec = 0; const c = on(); while (c.sim.might.formT > 0 && sec < 40) { c.sim.might.flourish(); c.run(0.5); sec += 0.5; } expect(sec).toBeGreaterThan(FORM.time); expect(sec).toBeLessThanOrEqual(FORM.max + 0.5); b.sim.might.add(50); expect(b.sim.might.over).toBe(0); });
  it('解锁送的那一次：八米内没活敌先存着，近处有了再打中才变身', () => {
    const a = new Arena('sword', null, 6).mights(); a.sim.might.unlock(); a.sim.might.enter(); expect(a.sim.might.formT).toBe(0); expect(a.sim.might.over).toBe(1); a.dummy(0, 10); a.sim.might.enter(); expect(a.sim.might.formT).toBe(0); expect(a.sim.hero.stats.form_gift).toBe(1);
    a.dummy(0, 5); a.sim.might.enter(); expect(a.sim.might.formT).toBeGreaterThan(0); expect(a.sim.hero.stats.form_gift).toBeUndefined();
  });
  it('霸体不减伤、照样挨打；进场把四周震开', () => { const a = new Arena('sword', null, 30), m = a.dummy(0, 2); m.mass = 1; const z = m.z, h = a.hurt(m); a.sim.might.enter(); a.run(1); expect(m.z).toBeGreaterThan(z + 1); a.p.life = a.p.maxLife; expect(a.hurt(m) / h).toBeCloseTo(1, 0); });
  it('雷火天师：冻住一圈随即全碎开，打倒再多也只续一秒；瞬移处留下雷池；身上没有减伤', () => {
    const a = new Arena('talisman', null, 30).mights(); a.sim.might.enter(); a.run(0.6); const ms = [a.dummy(0, 3), a.dummy(4, 0), a.dummy(0, -9)], left = a.sim.might.formT; a.hits = []; a.cast('ta_frost', 0, 3, { wait: 0.9 }); const burst = a.hits.filter((h) => h.skill === 'hex').map((h) => h.target);
    for (const m of ms) { expect(burst).toContain(m.id); expect(m.status('freeze')).toBeFalsy(); } expect(a.sim.might.formT).toBeGreaterThan(left - 0.9); expect(a.sim.might.formT).toBeLessThanOrEqual(left + 1); a.cast('ta_blink', 6, 0, { wait: 0.2 }); expect(a.sim.zones.filter((z) => z.def.tag === 'ta_pool' && z.life > 0)).toHaveLength(2); // 30 级已有双生
  });
  it('金刚法相：挨的打一部分化成护盾、有上限；打中敌人不回血', () => {
    const a = new Arena('monk', null, 20), t = a.dummy(0, 2), p = a.p, hurt = (k: number): void => a.sim.innate.hurt({ dot: false } as never, k); hurt(0.1); expect(p.shield).toBe(0); a.sim.might.enter(); hurt(0.1); expect(p.shield / p.maxLife).toBeCloseTo(0.04, 3); for (let i = 0; i < 20; i++) hurt(0.1); expect(p.shield / p.maxLife).toBeCloseTo(0.2, 3);
    t.stats.setBase('maxLife', 1e9); t.life = 1e9; p.stats.setBase('lifeRegen', 0); p.life = p.maxLife * 0.5; const b = p.life; a.cast('mo_fist', 0, 2, { wait: 0.5 }); expect(a.by('mo_fist').length).toBeGreaterThan(0); expect(p.life - b).toBeLessThan(p.maxLife * 0.005);
  });
  it('金刚法相：一掌拍下当场反震，不用先挨打；只有他扛打', () => {
    const a = new Arena('monk', null, 30).mights(), m = a.dummy(0, 7); m.mass = 999; const h = a.hurt(m); a.p.life = a.p.maxLife; a.sim.might.enter(); a.run(0.6); expect(a.hurt(m)).toBeLessThan(h * 0.8); a.hits = []; a.cast('mo_iron', 0, 3, { wait: 0.6 }); expect(a.hits.some((x) => x.target === m.id)).toBe(true); expect(a.p.status('mo_iron')).toBeFalsy(); expect(a.sim.control.recasts.has('mo_iron')).toBe(false);
  });
});

describe('护体', () => {
  const whack = (cls: 'sword' | 'talisman' | 'monk'): [Arena, Actor] => { const a = new Arena(cls, null, 10).wards(), m = a.dummy(0, 2); a.hurt(m, { coef: a.p.maxLife * 0.1 / 100 }); return [a, m]; };
  it('挨实一下自己触发：剑修后续落空，符修震开拖慢，体修得护盾；歇好才有下一回', () => {
    const [a, m] = whack('sword'); expect(a.p.life).toBeLessThan(a.p.maxLife); expect(a.p.invuln).toBeGreaterThan(0.5); expect(a.p.shield).toBe(0); expect(a.sim.ward.ready).toBeLessThan(0.05); a.p.invuln = 0; a.hurt(m, { coef: a.p.maxLife * 0.1 / 100 }); expect(a.p.invuln).toBeLessThan(0.5);
    const [b, n] = whack('talisman'); expect(n.status('chill')).toBeTruthy(); expect(b.p.shield).toBe(0); const [c] = whack('monk'); expect(c.p.shield / c.p.maxLife).toBeCloseTo(WARD.monk.pct, 2);
  });
  it('轻轻蹭一下不触发', () => { const a = new Arena('sword', null, 10).wards(), m = a.dummy(0, 2); a.sim.ward.hurt(a.sim, a.p.maxLife * WARD.tiny * 0.9, makeCtx(m, 'x', [], 0, 0, 0)); expect(a.sim.ward.ready).toBe(1); });
});
