import { describe, expect, it } from 'vitest';
import { strike } from '../src/sim/combat';
import { makeCtx } from '../src/sim/actions';
import { castMonster } from '../src/sim/ai';
import { poiseLeft } from '../src/sim/impact';
import { STOP } from '../src/data/curves';
import type { HitWeight } from '../src/data/types';
import type { Actor } from '../src/sim/actor';
import type { Sim } from '../src/sim/sim';
import { hero } from '../tools/sim/duelist';
import { emptyIntent } from '../src/sim/player';

const ring = (id: string, tier: 'trash' | 'blue' | 'miniboss' = 'trash'): { s: Sim; m: Actor; fx: string[] } => {
  const s = hero('sword', 10, 45); s.debug.noSpawn = true; s.debug.god = true; s.enterArea('zhenhun_tomb', 3); const k = s.map.marker('boss')!; s.objects = []; s.player.teleport(k.x, k.z);
  const m = s.spawnMonster(id, k.x + 1.8, k.z, { tier, level: 10, pack: 1 }); m.spawnT = 0; m.stats.set('t', [{ stat: 'maxLife', kind: 'more', value: 400 }]); m.life = m.maxLife; s.wake(m); m.ai!.cds.fill(99); s.step(emptyIntent());
  const fx: string[] = []; s.bus.on('fx', (e) => fx.push(e.id)); return { s, m, fx };
};
const hit = (s: Sim, m: Actor, w: HitWeight = 'medium'): number => strike(s, makeCtx(s.player, 'x', [], Math.PI / 2, m.x, m.z, m), m, { coef: 0.1, element: 'physical', weight: w });
const cast = (s: Sim, m: Actor, id: string): void => { castMonster(s, m, m.def!.skills.find((x) => x.id === id)!, s.player); for (let i = 0; i < 6; i++) s.step(emptyIntent()); };

describe('受击反应', () => {
  it('小怪起手挨一下就断招，圈跟着没', () => { const { s, m, fx } = ring('bandit_blade'); cast(s, m, 'bandit_chop'); expect(m.action).toBeTruthy(); hit(s, m); expect(m.action).toBeNull(); expect(m.staggerT).toBeGreaterThan(0.3); expect(fx.filter((x) => x === 'cast_break')).toHaveLength(1); expect(s.telegraphs.every((g) => g.src !== m || g.dead)).toBe(true); });
  it('大块头轻打只晃，打空韧性才断', () => { const { s, m, fx } = ring('boar_brute'); cast(s, m, 'boar_gore'); hit(s, m); expect(m.action).toBeTruthy(); for (let i = 0; i < 20 && m.action; i++) hit(s, m); expect(m.action).toBeNull(); expect(fx).toContain('cast_break'); });
  it('大块头冲锋轻打拦不住，重手才断', () => { const { s, m } = ring('boar_brute'); cast(s, m, 'boar_charge'); for (let i = 0; i < 20; i++) hit(s, m); expect(m.action).toBeTruthy(); for (let i = 0; i < 20 && m.action; i++) hit(s, m, 'heavy'); expect(m.action).toBeNull(); });
  it('头目打空韧性露破绽，之后更难再打空，不会被无限定身', () => {
    const { s, m, fx } = ring('mb_bandit', 'miniboss'); let n = 0; expect(poiseLeft(m)).toBe(1); while (!fx.includes('poise_break') && n < 200) { hit(s, m); n++; } expect(m.status('exposed')).toBeTruthy(); expect(m.staggerT).toBeGreaterThan(1);
    let down = 0; for (let i = 0; i < 60 * 30; i++) { if (i % 20 === 0) hit(s, m); s.step(emptyIntent()); if (m.staggerT > 0) down++; } expect(down / (60 * 30)).toBeLessThan(0.3);
  });
  it('被打飞的撞上后排，后排也踉跄', () => { const { s, m, fx } = ring('bandit_blade'); const o = s.spawnMonster('bandit_blade', m.x + 1.3, m.z, { tier: 'trash', level: 10, pack: 1 }); o.spawnT = 0; s.step(emptyIntent()); hit(s, m, 'heavy'); let got = 0; for (let i = 0; i < 40; i++) { s.step(emptyIntent()); got = Math.max(got, o.staggerT); } expect(got).toBeGreaterThan(0.2); expect(fx).toContain('bowl'); });
  it('主角的顿帧额度没变', () => expect(STOP).toEqual({ cap: 8, rate: 5 }));
});
