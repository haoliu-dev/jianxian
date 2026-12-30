import { describe, expect, it } from 'vitest';
import type { ClassId } from '../src/data/types';
import { Bot } from '../src/sim/bot';
import { potionOf, setPassive } from '../src/sim/hero';
import { emptyIntent } from '../src/sim/player';
import { mirror, startTrial } from '../src/sim/trial';
import { Arena } from './helpers/arena';

const ready = (cls: ClassId, level = 20): Arena => { const a = new Arena(cls, null, level); a.sim.hero.realm = level / 10 - 1; a.sim.debug.freezeAI = false; const load = { sword: ['sw_flow', 'sw_wave', 'sw_dash', 'sw_wheel', 'sw_rain', 'sw_array'], talisman: ['ta_fire', 'ta_chain', 'ta_blink', 'ta_seal', 'ta_frost', 'ta_bolt'], monk: ['mo_fist', 'mo_quake', 'mo_charge', 'mo_drag', 'mo_sweep', 'mo_palm'] }[cls]; a.sim.hero.slots = load.map((skill) => ({ skill, rune: null })); a.refresh(); return a; };

describe('天劫', () => {
  it('等级不足、镇中不可开；已开不可重开', () => { const a = ready('sword', 20); a.sim.hero.level = 15; expect(startTrial(a.sim).ok).toBe(false); a.sim.hero.level = 20; expect(startTrial(a.sim).ok).toBe(true); expect(startTrial(a.sim).ok).toBe(false); });
  for (const cls of ['sword', 'talisman', 'monk'] as ClassId[]) {
    it(`${cls} 心魔会出至少 4 招主角的招式且都打得出`, () => { const a = ready(cls); const m = mirror(a.sim); expect(new Set(m.map((k) => k.id.replace(/\d$/, ''))).size).toBeGreaterThanOrEqual(4); startTrial(a.sim); const used = new Set<string>(); let hurt = 0; a.bus.on('skill:release', (e) => { if (e.skill.startsWith('heart_')) used.add(e.skill); }); a.bus.on('hit', (e) => { if (e.targetKind === 'player' && e.skill.startsWith('heart_')) hurt++; }); a.sim.debug.god = true; for (let i = 0; i < 60 * 55; i++) a.sim.step(emptyIntent()); expect(used.size).toBeGreaterThanOrEqual(3); expect(hurt).toBeGreaterThan(2); expect(a.sim.trial).not.toBeNull(); });
    it(`${cls} 机器人能渡过，境界、槽位、丹药随之开启`, () => { const a = ready(cls); startTrial(a.sim); a.sim.debug.god = true; const b = new Bot(); b.autoEquip = false; let t = 0; while (a.sim.trial && t < 60 * 95) { a.sim.step(b.next(a.sim)); t++; } expect(a.sim.hero.realm).toBe(2); expect(potionOf(a.sim.hero).id).toBe('jindan'); a.sim.hero.level = 60; const p = { sword: 'sw', talisman: 'ta', monk: 'mo' }[cls]; setPassive(a.sim, 2, `${p}_p_${{ sword: 'heart', talisman: 'gather', monk: 'bronze' }[cls]}`); expect(a.sim.hero.passives[2]).toBeTruthy(); setPassive(a.sim, 3, `${p}_p_${{ sword: 'ward', talisman: 'aegis', monk: 'kindle' }[cls]}`); expect(a.sim.hero.passives[3]).toBeNull(); });
  }
  it('头目、小头目近旁与战斗中引不动，按钮上写的就是拦下的原因；走远或打完便可', () => {
    const a = ready('sword'), s = a.sim, say = (): string | null => { const r = startTrial(s); expect(s.world.trial()?.bar ?? null).toBe(r.ok ? null : r.reason); return r.ok ? null : r.reason; }; s.combatT = 2; expect(say()).toContain('战斗'); s.combatT = 0;
    const m = s.spawnMonster('mb_papermaker', a.p.x + 20, a.p.z, { tier: 'miniboss' }); expect(say()).toBe('头目近旁，不宜引劫'); expect(s.trial).toBeNull(); m.teleport(a.p.x + 40, a.p.z); expect(s.world.trial()!.bar).toBeNull(); m.teleport(a.p.x + 20, a.p.z); m.dead = true; expect(s.world.trial()!.bar).toBeNull();
    const b = s.spawnMonster('boss_corpse_immortal', a.p.x + 20, a.p.z, { tier: 'boss' }); expect(say()).toBe('头目近旁，不宜引劫'); s.despawn(b); expect(startTrial(s).ok).toBe(true);
  });
  it('失败不算死亡，可立即重试', () => { const a = ready('sword'); startTrial(a.sim); for (let i = 0; i < 60 * 89 && a.sim.trial; i++) a.sim.step(emptyIntent()); expect(a.sim.trial).toBeNull(); expect(a.p.dead).toBe(false); expect(a.sim.hero.realm).toBe(1); expect(a.sim.hero.stats.trial_fail).toBe(1); expect(startTrial(a.sim).ok).toBe(true); });
  it('落雷可引到心魔身上：掉血并眩晕', () => { const a = ready('monk'); startTrial(a.sim); a.sim.debug.god = true; a.run(15); const d = a.sim.trial!.demon!; let n = 0; a.bus.on('hit', (e) => { if (e.target === d.id && e.skill === 'trial_bolt') n++; }); a.run(20); expect(n).toBeGreaterThan(0); expect(a.sim.hero.stats.demon_bolt).toBeGreaterThan(0); });
});
