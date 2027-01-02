import { describe, expect, it } from 'vitest';
import { DB, need } from '../src/data/registry';
import type { ClassId, Effect, PowerDef } from '../src/data/types';
import { cdOf, cooldownOf, refreshHero, skillDef, SLOT } from '../src/sim/hero';
import { removePower, setPower } from '../src/sim/powers';
import { emptyIntent } from '../src/sim/player';
import type { FxModule } from '../src/render/fx/system';
import { Arena } from './helpers/arena';

const near = (a: number, b: number, tol = 0.03): void => { expect(Math.abs(a - b) / Math.max(1e-6, Math.abs(b)), `${a} vs ${b}`).toBeLessThan(tol); };
/** 带符纹的试验场 */
const arena = (rune: string): Arena => { const s = [...DB.skills.values()].find((k) => k.runes.some((r) => r.id === rune))!; const a = new Arena(s.cls); a.sim.hero.runes[s.id] = rune; refreshHero(a.sim); return a; };
const S = (rune: string): string => rune.slice(0, -2);
const slotRune = (a: Arena, rune: string): void => { const id = S(rune), i = SLOT[need(DB.skills, id).category]; a.sim.hero.slots[i] = { skill: id, rune }; refreshHero(a.sim); };
const coefs = (a: Arena, id: string): number[] => a.by(id).map((h) => Math.round(a.coef(h) * 100) / 100);
const cd = (a: Arena, id: string): number => cdOf(a.sim, id).t;

/** 每个符纹一条「确实按描述生效」的断言。靶子按技能射程摆。 */
const CASES: Record<string, (r: string) => void> = {
  // ── 剑修 c/d ──
  sw_flow_c(r) { const a = arena(r); slotRune(a, r); removePower(a.p, 'passive:innate'); a.dummy(0, 2.6); for (let i = 0; i < 3; i++) a.cast('sw_flow', 0, 20); expect(a.p.status('sw_listen')).toBeTruthy(); a.hits = []; a.cast('sw_wave', 0, 20, { wait: 0.6 }); expect(a.p.status('sw_listen')).toBeUndefined(); a.cast('sw_wave', 0, 20, { wait: 0.6 }); const c = coefs(a, 'sw_wave'); near(c[0]! / c[1]!, 1.35); },
  sw_flow_d(r) { const a = arena(r).edges(); slotRune(a, r); const b = new Arena('sword').edges(); const z = a.p.z; a.cast('sw_flow', 0, 20); near(a.p.z - z, 2); a.p.teleport(a.ox, a.oz); for (const x of [a, b]) { x.dummy(0, 1.6); x.sim.innate.edge = 0; x.cast('sw_flow', 0, 1.6); } near(a.sim.innate.edge / b.sim.innate.edge, 1.5); },
  sw_flying_c(r) { const a = arena(r); const m = a.dummy(0, 5); for (let i = 0; i < 4; i++) a.cast('sw_flying', 0, 5, { wait: 0.3 }); expect(m.status('sw_needle')!.stacks).toBe(4); a.cast('sw_flying', 0, 5, { wait: 0.3 }); expect(m.status('sw_needle')).toBeUndefined(); near(Math.max(...coefs(a, 'sw_flying')), 4.5); },
  sw_wave_c(r) { const a = arena(r); a.dummy(0, 5); a.dummy(0, 14); a.cast('sw_wave', 0, 10, { wait: 0.8 }); const c = coefs(a, 'sw_wave'); near(c[1]! / c[0]!, 1.5 * 0.85); },
  sw_wave_d(r) { const a = arena(r); for (let i = 0; i < 7; i++) a.dummy(0, 3 + i); a.p.resource = 25; a.cast('sw_wave', 0, 10, { wait: 0.6, free: false }); near(a.p.resource, 20); },
  sw_rain_c(r) { const a = arena(r); a.cast('sw_rain', 0, 12, { wait: 0.2 }); a.p.teleport(a.ox, a.oz + 20); a.dummy(0, 21); a.run(3.2); expect(a.by('sw_rain').length).toBeGreaterThan(3); },
  sw_rain_d(r) { const a = arena(r); a.dummy(0, 6); a.cast('sw_array', 0, 12); const b = cd(a, 'sw_array'); const t = a.sim.time; a.cast('sw_rain', 0, 6, { wait: 1.6 }); expect(a.by('sw_rain').length).toBeGreaterThanOrEqual(8); near(b - cd(a, 'sw_array'), 2 + (a.sim.time - t), 0.03); },
  sw_dash_c(r) { const a = arena(r); const z = a.p.z; a.dummy(0, 4); a.cast('sw_dash', 0, 8); const c = cdOf(a.sim, 'sw_dash').charges; a.cast('sw_dash', 0, 30, { free: false }); near(a.p.z + 100, z + 100, 0.005); expect(cdOf(a.sim, 'sw_dash').charges).toBe(c); expect(a.by('sw_dash').length).toBe(2); },
  sw_wheel_c(r) { const a = arena(r), b = new Arena('sword'); expect([cdOf(a.sim, 'sw_wheel').max, cdOf(b.sim, 'sw_wheel').max]).toEqual([2, 1]); near(cooldownOf(a.sim, 'sw_wheel') / cooldownOf(b.sim, 'sw_wheel'), 1.2); },
  sw_wheel_d(r) { const a = arena(r); slotRune(a, r); const t = a.dummy(0, 3); a.sim.telegraphs.push({ id: 9e5, shape: { kind: 'circle', r: 2 }, x: a.p.x, z: a.p.z, dir: 0, t: 0, time: 0.4, src: t, skill: 'x', lethal: false, quiet: false, follow: false, forward: 0, dead: false }); a.cast('sw_wheel', 0, 3); expect(a.p.status('sw_riposte')).toBeTruthy(); expect(cd(a, 'sw_wheel')).toBeLessThan(3.1); a.run(4); a.cast('sw_wheel', 0, 3); expect(cd(a, 'sw_wheel')).toBeGreaterThan(5.5); },
  sw_array_c(r) { const a = arena(r); a.cast('sw_array', 0, 5); const z = a.sim.zones[0]!; const c = cdOf(a.sim, 'sw_array').charges; a.p.teleport(a.ox + 6, a.oz); a.cast('sw_array', 6, 0, { free: false }); near(z.x - a.ox, 6); expect(cdOf(a.sim, 'sw_array').charges).toBe(c); expect(a.sim.zones.length).toBe(1); },
  sw_array_d(r) { const a = arena(r); slotRune(a, r); const t = a.dummy(0, 3); a.dummy(1, 3, { life: 10 }); a.cast('sw_array', 0, 5, { wait: 1 }); expect(a.hits.some((h) => h.target === t.id && Math.abs(a.coef(h) - 1.2) < 0.05)).toBe(true); },
  sw_focus_c(r) { const a = arena(r); slotRune(a, r); const m = a.dummy(0, 8); const h0 = a.hurt(m); a.run(1); const it = emptyIntent(); it.aimZ = a.oz + 8; it.aimX = a.ox; it.held[SLOT.ultimate] = true; a.sim.hero.momentum = 100; for (let i = 0; i < 12; i++) { it.pressed[SLOT.ultimate] = i === 0; a.sim.step(it); } expect(a.p.action).toBeTruthy(); expect(h0).toBeGreaterThan(0); expect(a.p.invuln).toBeGreaterThan(0); a.p.invuln = 0; a.sim.addStatus(m, a.p, 'stun', 1); expect(a.p.stunned).toBe(false); },
  sw_focus_d(r) { const a = arena(r); a.dummy(0, 4); a.cast('sw_focus', 0, 8); expect(a.by('sw_focus')[0]!.crit).toBe(true); },
  sw_heaven_c(r) { const a = arena(r); for (let i = 0; i < 7; i++) a.dummy(i * 0.6 - 2, 6, { life: 10 }); const t = a.sim.time; a.cast('sw_heaven', 0, 6, { wait: 0.1 }); expect(a.sim.time).toBeGreaterThan(t); near(a.p.stats.get('momentumGain'), 0.6, 1e-6); },
  sw_heaven_d(r) { const a = arena(r); a.cast('sw_heaven', 0, 6); expect(skillDef(a.sim, 'sw_wave').cost).toBe(0); a.run(6.2); expect(skillDef(a.sim, 'sw_wave').cost).toBe(25); },
  // ── 符修 ──
  ta_fire_a(r) { const a = arena(r); a.dummy(0, 4); a.dummy(4 * Math.sin(0.23), 4 * Math.cos(0.23)); a.cast('ta_fire', 0, 8, { wait: 0.5 }); expect(a.by('ta_fire').length).toBeGreaterThanOrEqual(2); near(coefs(a, 'ta_fire')[0]!, 0.5); },
  ta_fire_b(r) { const a = arena(r); a.dummy(0, 4); a.dummy(2, 4); a.cast('ta_fire', 0, 8, { wait: 1.6 }); const c = coefs(a, 'ta_fire'); near(c[0]!, 0.35); expect(c.filter((x) => Math.abs(x - 1.6) < 0.03).length).toBe(2); },
  ta_fire_c(r) { const a = arena(r); a.dummy(0, 4); a.dummy(0.6, 5); const o = a.dummy(-2, 4.4); a.cast('ta_fire', 0, 8, { wait: 0.4 }); expect(o.status('burn')).toBeUndefined(); a.cast('ta_fire', 0, 8, { wait: 0.4 }); expect(o.status('burn')).toBeTruthy(); },
  ta_fire_d(r) { const a = arena(r); a.dummy(2.5, 7); a.cast('ta_fire', 0, 8, { wait: 0.8 }); expect(a.by('ta_fire').length).toBeGreaterThan(0); expect(skillDef(a.sim, 'ta_fire').gain).toBe(9); },
  ta_bolt_a(r) { const a = arena(r); a.dummy(0, 6); a.cast('ta_bolt', 0, 6, { wait: 0.4 }); near(a.sum('ta_bolt'), a.hits[0]!.amount * (2 / 1.1)); expect(a.by('ta_bolt').length).toBe(3); },
  ta_bolt_b(r) { const a = arena(r); const m = a.dummy(0, 6); a.cast('ta_bolt', 0, 6, { wait: 3.2 }); expect(a.by('ta_bolt').length).toBeGreaterThanOrEqual(6); expect(m.status('shock')).toBeTruthy(); },
  ta_bolt_d(r) { const a = arena(r); const m = a.dummy(3.3, 6); m.mass = 1; a.cast('ta_bolt', 0, 6, { wait: 0.4 }); expect(a.by('ta_bolt').length).toBe(1); expect(m.x - a.ox).toBeLessThan(1.6); },
  ta_chain_a(r) { const a = arena(r); for (let i = 0; i < 6; i++) a.dummy((i % 2) * 2, 3 + i * 1.5); a.cast('ta_chain', 0, 3, { wait: 0.8 }); const c = coefs(a, 'ta_chain'); expect(c.length).toBe(4); near(c[3]! / c[0]!, 1.521); setPower(a.p, 'leg', need(DB.legendaries, 'leg_leimu').power(0)); refreshHero(a.sim); a.run(1); a.hits = []; a.cast('ta_chain', 0, 3, { wait: 1.5 }); const l = coefs(a, 'ta_chain'); expect(l.length).toBe(8); near(l[7]! / l[0]!, 1.749); },
  ta_chain_b(r) { const a = arena(r); for (let i = 0; i < 4; i++) a.dummy((i % 2) * 2, 4 + i); a.cast('ta_chain', 0, 4, { wait: 0.8 }); expect(a.by('ta_chain').length).toBe(12); near(coefs(a, 'ta_chain')[0]!, 0.45); },
  ta_chain_c(r) { const a = arena(r); for (let i = 0; i < 6; i++) a.dummy((i % 2) * 2, 3 + i); a.p.stats.setBase('resourceRegen', 0); a.p.resource = 100; a.cast('ta_chain', 0, 3, { wait: 0.6, free: false }); near(a.p.resource, 60 + 18); },
  ta_chain_d(r) { const a = arena(r); a.dummy(0, 4); a.dummy(2, 4); a.cast('ta_chain', 0, 4, { wait: 0.5 }); expect(coefs(a, 'ta_chain').filter((x) => Math.abs(x - 2.6 * 1.15 /* 已感电 */) < 0.05).length).toBe(2); },
  ta_frost_a(r) { const a = arena(r); const m = a.dummy(0, 6.5); m.mass = 1; const z = m.z; a.cast('ta_frost', 0, 2, { wait: 0.5 }); near(coefs(a, 'ta_frost')[0]!, 4); expect(m.status('chill')).toBeTruthy(); expect(m.z - z).toBeGreaterThan(1); },
  ta_frost_b(r) { const a = arena(r); const m = a.dummy(0, 4); a.cast('ta_frost', 0, 2, { wait: 0.4 }); near(coefs(a, 'ta_frost')[0]!, 2.2); expect(m.status('freeze')).toBeTruthy(); },
  ta_frost_c(r) { const a = arena(r); const m = a.dummy(0, 4); a.sim.addStatus(a.p, m, 'freeze'); a.pin(0.9); a.cast('ta_frost', 0, 2, { wait: 0.4 }); near(a.coef(a.by('ta_frost')[0]!, 0.9), 6); expect(m.status('freeze')).toBeUndefined(); },
  ta_frost_d(r) { const a = arena(r); a.dummy(0, 3); a.dummy(0, -3); a.cast('ta_frost', 0, 2, { wait: 0.3 }); near(a.p.shield / a.p.maxLife, 0.04); },
  ta_blink_a(r) { const a = arena(r); const m = a.dummy(0, 2); a.cast('ta_blink', 8, 0); expect(m.status('taunt')).toBeTruthy(); expect(a.hits.length).toBe(0); a.run(3.3); near(coefs(a, 'ta_blink')[0]!, 2.5); },
  ta_blink_b(r) { const a = arena(r); const v = a.p.stats.get('moveSpeed'); a.cast('ta_blink', 8, 0); near(a.p.stats.get('moveSpeed') / v, 1.3); },
  ta_blink_c(r) { const a = arena(r); a.dummy(8, 1); a.cast('ta_blink', 8, 0); near(coefs(a, 'ta_blink')[0]!, 2); },
  ta_blink_d(r) { const a = arena(r); a.cast('ta_blink', 8, 0); near(a.p.x - a.ox, 8); const c = cdOf(a.sim, 'ta_blink').charges; a.cast('ta_blink', 0, 20, { free: false }); expect(Math.abs(a.p.x - a.ox)).toBeLessThan(0.2); expect(cdOf(a.sim, 'ta_blink').charges).toBe(c); },
  ta_doll_a(r) { doll(r, 'ta_doll_blade'); }, ta_doll_c(r) { doll(r, 'ta_doll_coin'); },
  ta_doll_b(r) { const a = arena(r); const m = a.dummy(0, 3); a.cast('ta_doll'); a.run(0.4); expect(m.status('taunt')).toBeTruthy(); const g = a.sim.minionsOf(a.p); expect(g.length).toBe(3); expect(g[0]!.defId).toBe('ta_doll_guard'); },
  ta_doll_d(r) { const a = arena(r); a.dummy(0, 3); a.cast('ta_doll'); const t = cd(a, 'ta_doll'), s = a.sim.time; for (const m of a.sim.minionsOf(a.p)) a.sim.expire(m); a.run(0.05); near(t - cd(a, 'ta_doll') - (a.sim.time - s), 6, 0.05); expect(coefs(a, 'ta_doll').length).toBeGreaterThan(0); near(coefs(a, 'ta_doll')[0]!, 3); },
  ta_seal_a(r) { const a = arena(r); a.dummy(0, 2); a.cast('ta_seal', 0, 2, { wait: 1.6 }); const h = a.by('ta_seal'); expect(h.length).toBe(3); near(a.coef(h[0]!), 6); },
  ta_seal_c(r) { const a = arena(r); a.dummy(0, 6); a.dummy(5, 7); a.cast('ta_seal', 0, 6, { wait: 0.5 }); const h = a.by('ta_seal'); expect(h.length).toBe(3); },
  ta_seal_d(r) { const a = arena(r); for (let i = 0; i < 3; i++) a.dummy(i - 1, 2); const t = a.sim.time; a.cast('ta_seal', 0, 5, { wait: 0.4 }); near(10 - cd(a, 'ta_seal') - (a.sim.time - t), 4, 0.05); },
  ta_rain_a(r) { const a = arena(r); a.dummy(0, 6); a.cast('ta_rain', 0, 6, { wait: 3.5 }); near(coefs(a, 'ta_rain')[0]!, 6.4); },
  ta_rain_c(r) { const a = arena(r); a.cast('ta_rain', 0, 12); a.p.teleport(a.ox, a.oz + 20); a.dummy(0, 21); a.run(4.5); expect(a.by('ta_rain').length).toBeGreaterThan(3); },
  ta_rain_d(r) { const a = arena(r); a.dummy(4, 6); a.cast('ta_rain', 0, 6, { wait: 5 }); expect(coefs(a, 'ta_rain').some((c) => Math.abs(c - 4) < 0.05)).toBe(true); },
  ta_storm_a(r) { const a = arena(r); a.dummy(0, 6); a.cast('ta_storm', 0, 6, { wait: 2 }); expect(coefs(a, 'ta_storm').some((c) => Math.abs(c - 0.45) < 0.05)).toBe(true); },
  ta_storm_b(r) { const a = arena(r); a.cast('ta_seal', 0, 5); a.cast('ta_storm', 0, 0); const t = cd(a, 'ta_seal'), s = a.sim.time; a.run(4); near((t - cd(a, 'ta_seal')) / (a.sim.time - s), 1.5, 0.08); },
  ta_storm_c(r) { const a = arena(r); const m = a.dummy(0, 6); a.cast('ta_storm', 0, 6, { wait: 0.5 }); near(m.slow, 0.6); for (let i = 0; i < 90; i++) { m.x += 0.2; a.run(0.017); } expect(m.x - a.ox).toBeLessThan(7.3); },
  ta_storm_d(r) { const a = arena(r); a.dummy(5, 6); a.cast('ta_storm', 0, 6, { wait: 1.2 }); expect(coefs(a, 'ta_storm')).toEqual([18]); },
  // ── 体修 ──
  mo_fist_a(r) { const a = arena(r); const m = a.dummy(0, 3); a.dummy(1.2, 3); for (let i = 0; i < 3; i++) a.cast('mo_fist', 0, 3); expect(coefs(a, 'mo_fist').filter((c) => Math.abs(c - 4.8) < 0.05).length).toBe(1); expect(m.status('stun') ?? a.sim.actors.find((q) => q.status('stun'))).toBeTruthy(); },
  mo_fist_b(r) { const a = arena(r); near(skillDef(a.sim, 'mo_fist').stages[0]!.duration, 0.48 / 1.25); expect(skillDef(a.sim, 'mo_fist').gain).toBe(11); },
  mo_fist_d(r) { const a = arena(r); slotRune(a, r); a.dummy(0, 2); a.cast('mo_fist', 0, 2); const n = a.hits.length; a.p.shield = 100; a.p.shieldT = 9; a.cast('mo_fist', 0, 2); const x = a.hits.slice(n).find((h) => h.element === 'holy')!; near(x.amount, a.p.stats.get('thorns') * 0.6, 0.05); },
  mo_palm_a(r) { const a = arena(r); a.dummy(0, 2); a.cast('mo_palm', 0, 3); expect(coefs(a, 'mo_palm')).toEqual([1.15, 1.15]); },
  mo_palm_c(r) { const a = arena(r); a.dummy(0, 3); a.dummy(0, 8.5); a.cast('mo_palm', 0, 3, { wait: 0.6 }); expect(a.by('mo_palm').length).toBe(2); },
  mo_palm_d(r) { const a = arena(r); slotRune(a, r); a.dummy(0, 2); a.dummy(0, 3.4); a.cast('mo_palm', 0, 3); near(a.sim.innate.gauge, 7 + 4 * 2, 0.05); },
  mo_quake_a(r) { const a = arena(r); a.dummy(0, 5); a.cast('mo_quake', 0, 5, { wait: 0.7 }); expect(coefs(a, 'mo_quake')).toEqual([4.3, 2.15]); },
  mo_quake_b(r) { const a = arena(r); a.dummy(3, 9); a.cast('mo_quake', 0, 5, { wait: 0.4 }); expect(coefs(a, 'mo_quake')).toEqual([2]); },
  mo_quake_c(r) { const a = arena(r); const m = a.dummy(3, 5); a.cast('mo_quake', 0, 5, { wait: 0.4 }); expect(Math.abs(m.x - a.ox)).toBeLessThan(1.4); const n = a.dummy(0, 4); a.cast('mo_quake', 0, 5); expect(n.slow).toBeGreaterThanOrEqual(0.5); },
  mo_quake_d(r) { const a = arena(r); a.dummy(0, 5); a.cast('mo_quake', 0, 5); a.p.life = a.p.maxLife * 0.4; a.cast('mo_quake', 0, 5); const c = coefs(a, 'mo_quake'); near(c[1]! / c[0]!, 1.6, 0.04); },
  mo_sweep_a(r) { const a = arena(r); a.dummy(0, 3); a.p.resource = 100; a.cast('mo_sweep', 0, 3, { hold: 1.4, free: false }); expect(a.by('mo_sweep').length).toBeGreaterThanOrEqual(3); near(coefs(a, 'mo_sweep')[0]!, 6); },
  mo_sweep_b(r) { const a = arena(r); for (let i = 0; i < 4; i++) a.dummy(i - 1.5, 2); a.p.stats.setBase('resourceRegen', 0); a.p.resource = 50; a.cast('mo_sweep', 0, 3, { free: false }); near(a.p.resource, 40, 0.04); },
  mo_sweep_c(r) { const a = arena(r); a.dummy(0, 5.5); a.cast('mo_sweep', 0, 3, { wait: 0.3 }); expect(coefs(a, 'mo_sweep')).toEqual([1.4]); },
  mo_sweep_d(r) { const a = arena(r); const m = a.dummy(0, 3); a.cast('mo_sweep', 0, 3); expect(m.status('mo_bleed')).toBeTruthy(); const n = a.hits.length; a.run(4.3); const dot = a.hits.slice(n).filter((h) => h.dot).reduce((s, h) => s + h.amount, 0); near(dot / (a.hits[0]!.amount / 5.2), 2, 0.12); },
  mo_charge_a(r) { const a = arena(r); a.dummy(0, 4, { tier: 'miniboss' }); a.cast('mo_charge', 0, 8, { wait: 0.1 }); expect(coefs(a, 'mo_charge').some((c) => Math.abs(c - 3) < 0.05)).toBe(true); expect(a.p.z - a.oz).toBeLessThan(6); },
  mo_charge_b(r) { const a = arena(r); a.cast('mo_charge', 0, 8); near(a.p.shield / a.p.maxLife, 0.12); },
  mo_charge_c(r) { const a = arena(r); a.dummy(0.6, 4); a.cast('mo_charge', 0, 8, { wait: 3 }); expect(coefs(a, 'mo_charge').filter((c) => Math.abs(c - 0.45) < 0.03).length).toBeGreaterThanOrEqual(5); },
  mo_charge_d(r) { const a = arena(r); a.cast('mo_charge', 0, 8); const c = cdOf(a.sim, 'mo_charge').charges; a.cast('mo_charge', 0, 30, { free: false }); expect(Math.abs(a.p.z - a.oz)).toBeLessThan(0.4); expect(cdOf(a.sim, 'mo_charge').charges).toBe(c); },
  mo_roar_a(r) { const a = arena(r); const m = a.dummy(0, 5); const t = a.p.stats.get('thorns'); a.cast('mo_iron'); a.cast('mo_roar'); near(m.status('taunt')!.dur, 4); expect(m.status('fear')).toBeUndefined(); expect(a.p.stats.get('thorns')).toBeGreaterThan(t + 60 * 2); },
  mo_roar_b(r) { const a = arena(r); for (let i = 0; i < 3; i++) a.dummy(i, 4); a.p.stats.setBase('resourceRegen', 0); a.p.resource = 0; a.cast('mo_roar', 0, 2, { free: false }); near(a.p.resource, 18, 0.05); },
  mo_roar_d(r) { const a = arena(r); slotRune(a, r); const m = a.dummy(0, 4); a.p.life = a.p.maxLife * 0.5; a.p.stats.setBase('lifeRegen', 0); a.sim.addStatus(m, a.p, 'stun', 1.5); expect(a.p.stunned).toBe(true); a.cast('mo_roar', 0, 2, { wait: 0.3 }); expect(a.p.stunned).toBe(false); near(a.p.life / a.p.maxLife, 0.65); },
  mo_iron_b(r) { const a = arena(r); a.dummy(0, 3); a.cast('mo_iron', 0, 2, { wait: 6.2 }); near(coefs(a, 'mo_iron')[0]!, 9, 0.05); a.hits = []; a.cast('mo_iron', 0, 2); a.p.shield = 0; a.run(0.2); near(coefs(a, 'mo_iron')[0]!, 4.5, 0.05); },
  mo_iron_c(r) { const a = arena(r); const m = a.dummy(0, 3); a.cast('mo_iron'); a.p.stats.setBase('resourceRegen', 0); a.p.resource = 0; a.hurt(m, { coef: 20 }); expect(a.p.resource).toBeGreaterThan(5); },
  mo_iron_d(r) { const a = arena(r); const m = a.dummy(0, 8); a.cast('mo_iron'); a.sim.spawnProjectile({ kind: 'projectile', visual: 'ice_shard', speed: 14, radius: 0.4, range: 14, damage: { coef: 1, element: 'cold' } }, { src: m, skill: 'mob', tags: [], x: m.x, z: m.z, dir: Math.PI, aimX: a.p.x, aimZ: a.p.z, mult: 1, size: 1, depth: 0, gain: 0, gained: { n: 0 } }); a.run(1.4); near(coefs(a, 'mo_iron')[0]!, 1.5); },
  mo_drag_a(r) { const a = arena(r); const m = a.dummy(0, 7); a.dummy(0, 9); a.cast('mo_drag', 0, 7, { wait: 0.5 }); expect(coefs(a, 'mo_drag')).toEqual([14]); expect(m.z - a.oz).toBeLessThan(3); expect(m.status('stun')).toBeTruthy(); },
  mo_drag_b(r) { const a = arena(r); const m = a.dummy(4, 8), n = a.dummy(-4, 8); m.mass = n.mass = 1; a.cast('mo_drag', 0, 8, { wait: 0.7 }); expect(Math.abs(m.x - n.x)).toBeLessThan(3); },
  mo_drag_c(r) { const a = arena(r); a.dummy(0, 5); a.cast('mo_drag', 0, 5, { wait: 0.9 }); a.hits = []; a.cast('mo_quake', 0, 5); near(coefs(a, 'mo_quake')[0]!, 4.3 * 1.4); a.cast('mo_quake', 0, 5); near(coefs(a, 'mo_quake')[1]!, 4.3); },
  mo_avatar_a(r) { const a = arena(r); slotRune(a, r); const v = a.p.stats.get('attackSpeed'); a.cast('mo_avatar', 0, 2, { wait: 0.5 }); near(a.p.stats.get('attackSpeed') / v, 1.35); a.hits = []; a.dummy(0, 4.4); a.cast('mo_fist', 0, 4); expect(a.by('mo_fist').length).toBeGreaterThan(0); },
  mo_avatar_b(r) { const a = arena(r); slotRune(a, r); a.cast('mo_avatar', 0, 2, { wait: 0.5 }); const m = a.dummy(0, 3); near(a.p.stats.get('damageReduction') - 0.15 * (a.p.resource / a.p.stats.get('maxResource')), 0.6, 0.02); a.sim.addStatus(m, a.p, 'stun', 1); expect(a.p.stunned).toBe(false); },
  mo_avatar_c(r) { const a = arena(r); slotRune(a, r); a.cast('mo_avatar', 0, 2, { wait: 0.5 }); expect(skillDef(a.sim, 'mo_quake').cost).toBe(0); a.run(12); expect(skillDef(a.sim, 'mo_quake').cost).toBe(30); },
  mo_avatar_d(r) { const a = arena(r); a.dummy(0, 7); a.cast('mo_avatar'); a.run(13); near(Math.max(...coefs(a, 'mo_avatar')), 18, 0.06); },
};
function doll(r: string, unit: string): void { const a = arena(r); a.sim.debug.freezeAI = false; const m = a.dummy(0, 3); m.stats.setBase('moveSpeed', 0); a.dummy(1, 3.4).stats.setBase('moveSpeed', 0); a.cast('ta_doll'); expect(a.sim.minionsOf(a.p)[0]!.defId).toBe(unit); a.run(4); expect(a.hits.filter((h) => h.source !== a.p.id && h.byPlayer).length).toBeGreaterThan(4); }

describe('符纹：逐条按描述生效', () => { for (const [id, f] of Object.entries(CASES)) { const r = [...DB.skills.values()].flatMap((s) => s.runes).find((x) => x.id === id); it(`${r?.name ?? id} ${id}`, () => f(id)); } });

describe('27 技能 × 5 形态', () => {
  const mods = Object.values(import.meta.glob<{ fx: FxModule }>('../src/render/fx/recipes/*.ts', { eager: true })).map((m) => m.fx); const has = (k: 'recipes' | 'projectiles' | 'zones' | 'attach', id: string): boolean => mods.some((m) => m[k] && id in m[k]!);
  it('每派 9 技能、每技能至少 2 条符纹且归属正确', () => {
    for (const cls of ['sword', 'talisman', 'monk'] as ClassId[]) { const l = [...DB.skills.values()].filter((s) => s.cls === cls); expect(l.length).toBe(9); for (const s of l) { expect(s.runes.length, s.id).toBeGreaterThanOrEqual(2); for (const r of s.runes) expect(r.id).toMatch(new RegExp(`^${s.id}_[a-d]$`)); } }
  });
  for (const cls of ['sword', 'talisman', 'monk'] as ClassId[]) it(`${cls} 全部放得出、描述无空洞、表现已注册`, () => {
    const miss = new Set<string>(); const walk = (w: string, x: unknown): void => { if (Array.isArray(x)) { for (const e of x) walk(w, e); return; } if (!x || typeof x !== 'object') return; const e = x as Effect; const chk = (k: Parameters<typeof has>[0], id: string): void => { if (!has(k, id)) miss.add(`${w} ${k}:${id}`); }; if (e.kind === 'fx') chk('recipes', e.id); if (e.kind === 'chain') chk('recipes', e.visual); if (e.kind === 'projectile') chk('projectiles', e.visual); if (e.kind === 'zone') chk('zones', e.visual); if (e.kind === 'status') { const st = need(DB.statuses, e.id); if (st.fx) chk('attach', st.fx); if (st.power) walk(w, (st.power as PowerDef).triggers); } for (const v of Object.values(x)) walk(w, v); };
    for (const s of [...DB.skills.values()].filter((k) => k.cls === cls)) for (const r of [null, ...s.runes.map((k) => k.id)]) {
      const a = new Arena(cls, null); a.sim.hero.runes[s.id] = r; refreshHero(a.sim); const d = skillDef(a.sim, s.id); expect(d.desc(d), `${s.id} ${r}`).not.toMatch(/NaN|undefined|null/); walk(`${s.id}/${r}`, d.stages); walk(`${s.id}/${r}`, d.recast?.action); const rp = s.runes.find((k) => k.id === r)?.power; if (rp) walk(r!, rp.triggers);
      a.sim.debug.freezeAI = false; for (const [x, z] of [[0, 3], [1.4, 4], [-1.5, 3.4]] as const) a.dummy(x, z).stats.setBase('moveSpeed', 0); a.sim.debug.god = true; a.cast(s.id, 0, 3.4, { hold: s.id === 'sw_focus' || r === 'mo_sweep_a' ? 0.8 : 0, wait: s.id === 'ta_doll' ? 3 : 1.8 }); if (s.id !== 'mo_iron') expect(a.hits.filter((h) => h.byPlayer).length, `${s.id} ${r}`).toBeGreaterThan(r === 'ta_blink_a' || (s.id === 'sw_wheel' && !/[ab]$/.test(r ?? '')) ? -1 : 0);
    }
    expect([...miss]).toEqual([]);
  });
});

describe('手感', () => {
  // 贴身 2 米放一个精英，朝 +z 冲；deg 是精英偏离冲向的角度。返回冲出多远、有没有震开
  const bell = (deg: number, d = 2): { far: number; rang: boolean; a: Arena } => { const a = arena('mo_charge_a'), r = (deg * Math.PI) / 180; a.dummy(Math.sin(r) * d, Math.cos(r) * d, { tier: 'miniboss' }); a.cast('mo_charge', 0, 8, { wait: 0.6 }); return { far: a.p.z - a.oz, rang: coefs(a, 'mo_charge').some((c) => Math.abs(c - 3) < 0.05), a }; };
  it('撞钟：背身、侧身能从贴身精英旁脱开，冲满全程', () => { for (const deg of [180, 135, 90, -90]) { const b = bell(deg); expect(b.far, `${deg}度`).toBeGreaterThan(7.5); expect(b.rang, `${deg}度`).toBe(false); } });
  it('撞钟：正面、斜前方的精英照样撞停并震开', () => { for (const deg of [0, 30, 45, -45]) { const b = bell(deg); expect(b.far, `${deg}度`).toBeLessThan(3); expect(b.rang, `${deg}度`).toBe(true); } });
  it('撞钟：起步时与精英重叠，也能冲出去、不卡住', () => { const b = bell(0, 0); expect(b.far).toBeGreaterThan(7.5); expect(b.a.p.dash).toBeNull(); expect(b.a.p.action).toBeNull(); const x = b.a.p.x; b.a.cast('mo_charge', 8, b.a.p.z - b.a.oz, { wait: 0.6 }); expect(b.a.p.x - x).toBeGreaterThan(7); });
  it('顿帧中按下的技能不会被吞', () => { const a = new Arena('monk'); a.p.hitstop = 8; const it = emptyIntent(); it.aimX = a.ox; it.aimZ = a.oz + 3; it.pressed[0] = true; a.sim.step(it); a.idle(10); expect(a.p.action?.id).toBe('mo_fist'); });
});

it('别派的护身真的在保护自己；剑修的护身只有闪，不减伤也没有护盾', () => {
  for (const [cls, id] of [['sword', 'sw_wheel'], ['sword', 'sw_array'], ['talisman', 'ta_doll'], ['talisman', 'ta_seal'], ['monk', 'mo_iron'], ['monk', 'mo_roar']] as const) {
    const a = new Arena(cls), t0 = a.p.stats.get('damageReduction'); a.cast(id, 0, 3, { wait: 0.8 });
    if (cls === 'sword') expect([a.p.stats.get('damageReduction'), a.p.shield], id).toEqual([t0, 0]); else expect(a.p.stats.get('damageReduction') - t0 >= 0.29 || a.p.shield / a.p.maxLife >= 0.3, id).toBe(true);
  }
});

it('擒龙：远处的怪拉到跟前就留在跟前，第二掌不把它们又推走', () => {
  const a = new Arena('monk'); const ms = [a.dummy(0, 5), a.dummy(1, 7), a.dummy(-1, 9)]; for (const m of ms) m.mass = 1;
  a.cast('mo_drag', 0, 7, { wait: 1.2 }); expect(a.hits.filter((h) => h.skill === 'mo_drag').length).toBe(6);
  for (const m of ms) expect(Math.hypot(m.x - a.p.x, m.z - a.p.z)).toBeLessThan(4);
});
