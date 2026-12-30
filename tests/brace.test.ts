import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import type { Tier } from '../src/core/events';
import type { DamageSpec } from '../src/data/types';
import { Sim } from '../src/sim/sim';
import { emptyIntent } from '../src/sim/player';
import { castMonster } from '../src/sim/ai';
import { damage, strike } from '../src/sim/combat';
import { makeCtx } from '../src/sim/actions';
import type { Actor } from '../src/sim/actor';

const make = (): Sim => { const s = new Sim(new EventBus(), 5); s.debug.noSpawn = true; s.newHero('sword'); s.enterArea('qingming_road', 5); return s; };
const run = (s: Sim, sec: number): void => { for (let i = 0; i < sec * 60; i++) s.step(emptyIntent()); };
const put = (s: Sim, id: string, d: number, tier: Tier = 'trash', dx = 0): Actor => { const g = s.map.grid.nearest(s.player.x + dx, s.player.z + d, 0.6, 9)!, a = s.spawnMonster(id, g.x, g.z, { pack: 9, tier }); a.hidden = false; a.spawnT = 0; a.ai!.mode = 'chase'; a.ai!.cds.fill(99); a.stats.setBase('moveSpeed', 0); return a; };
const cast = (s: Sim, a: Actor, id: string): void => castMonster(s, a, a.def!.skills.find((k) => k.id === id)!, s.player);
const hit = (s: Sim, a: Actor, tag: 'primary' | 'core'): number => { const b = a.life, spec: DamageSpec = { coef: 0.2, element: 'physical', weight: 'medium', knock: 0, crit: -9 }; strike(s, makeCtx(s.player, 'x', [tag], 0, a.x, a.z, a), a, spec); return b - a.life; };

describe('蓄势', () => {
  it('普攻敲不散也敲不疼，范围招一记打散、招不再炸、露出破绽', () => {
    const s = make(), a = put(s, 'bandit_blade', 2.5), p = s.player; a.stats.setBase('maxLife', 1e5); a.life = 1e5; const plain = hit(s, a, 'primary'); a.staggerT = 0; cast(s, a, 'bandit_rally_call'); run(s, 0.3);
    expect(hit(s, a, 'primary')).toBeLessThan(plain * 0.35); expect(a.status('brace')).toBeTruthy(); hit(s, a, 'core'); expect(a.status('brace')).toBeFalsy(); expect(a.status('exposed')).toBeTruthy(); expect(a.action).toBeFalsy(); run(s, 3); expect(p.life).toBe(p.maxLife);
  });
  it('打散领头的，憋着的劲全泄在同伙身上', () => { const s = make(), a = put(s, 'bandit_blade', 2.5), o = put(s, 'bandit_blade', 2.5, 'trash', 1.2); cast(s, a, 'bandit_rally_call'); run(s, 0.3); hit(s, a, 'core'); expect(o.life / o.maxLife).toBeLessThan(0.4); });
  it('没打散就炸，开着护身少挨一大半，闪避那一下躲得过', () => {
    const lost = (before: (s: Sim) => void): number => { const s = make(), a = put(s, 'bandit_blade', 2.5), p = s.player; p.stats.setBase('maxLife', 1e4); p.life = p.maxLife; cast(s, a, 'bandit_rally_call'); run(s, 2.2); before(s); run(s, 0.6); return p.maxLife - p.life; };
    const bare = lost(() => {}); expect(bare).toBeGreaterThan(0); expect(lost((s) => s.addStatus(s.player, s.player, 'sw_ward', 2))).toBeLessThan(bare * 0.45); expect(lost((s) => { s.player.invuln = 0.5; })).toBe(0);
  });
  it('成群的山贼、纸人、陶俑各推一个领头的，一包至多一个；小队和召出来的没有', () => {
    const lead = (id: string, n: number, owner = 0): number => { const s = make(); for (let i = 0; i < n; i++) { const a = put(s, id, 5, 'trash', i - n / 2); a.owner = owner; } run(s, 0.6); return s.actors.filter((o) => o.status('gang_leader')).length; };
    expect(lead('bandit_blade', 7)).toBe(1); expect(lead('paper_doll', 8)).toBe(1); expect(lead('terracotta_guard', 5)).toBe(1); expect(lead('paper_doll', 5)).toBe(0); expect(lead('paper_doll', 8, 999)).toBe(0);
  });
  it('裘三与葛玄同都会蓄势', () => { expect(DB.monsters.get('mb_papermaker')!.skills.some((k) => k.id === 'maker_effigy')).toBe(true); expect(DB.bosses.get('boss_corpse_immortal')!.skills.some((k) => k.id === 'ge_reap')).toBe(true); });
});
it('满血挨一下重的，紧跟着的第二下落空，不会被一串大招直接带走', () => {
  const s = make(), a = put(s, 'bandit_blade', 9), p = s.player, i = { skill: 'x', crit: false, element: 'physical' as const, weight: 'massive' as const, dir: 0, x: p.x, z: p.z, dot: false, blocked: false, combo: 0, byPlayer: false, depth: 0 };
  p.life = p.maxLife; damage(s, a, p, p.maxLife * 0.45, i, 0); expect(p.invuln).toBeGreaterThan(0.9); p.invuln = 0; const b = p.life; damage(s, a, p, p.maxLife * 0.1, i, 0); expect(p.invuln).toBe(0); expect(p.life).toBeLessThan(b);
});
