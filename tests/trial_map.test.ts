import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import type { ClassId } from '../src/data/types';
import { Bot } from '../src/sim/bot';
import { equipBest } from '../src/sim/itemeval';
import { refreshHero } from '../src/sim/hero';
import { rollItem } from '../src/sim/itemgen';
import { Sim } from '../src/sim/sim';
import { startTrial } from '../src/sim/trial';

const LOAD: Record<ClassId, string[]> = { sword: ['sw_flow', 'sw_wave', 'sw_dash', 'sw_wheel', 'sw_rain', 'sw_array'], talisman: ['ta_fire', 'ta_chain', 'ta_blink', 'ta_seal', 'ta_frost', 'ta_bolt'], monk: ['mo_fist', 'mo_quake', 'mo_charge', 'mo_roar', 'mo_drag', 'mo_avatar'] };
/** 真实山道（有崖壁、田埂、断路）上的天劫：心魔必须够得着主角，且有来有回。 */
describe('天劫·真实地形', () => {
  for (const cls of ['sword', 'talisman', 'monk'] as ClassId[]) it(`${cls} 沿路各处渡劫，心魔都会贴上来交手`, () => {
    const log: string[] = [];
    for (const k of [0.12, 0.3, 0.42, 0.6, 0.8]) {
      const s = new Sim(new EventBus(), 11); s.debug.noSpawn = true; s.newHero(cls); s.hero.level = 25; s.enterArea('qingming_road', 11); for (const a of [...s.actors]) if (!a.good) s.despawn(a);
      LOAD[cls].forEach((skill, i) => { s.hero.slots[i] = { skill, rune: null }; }); for (let i = 0; i < 30; i++) s.addToBag(rollItem(s, 25, { quality: 'rare' })); equipBest(s); refreshHero(s); s.player.life = s.player.maxLife;
      const q = s.map.spine[Math.floor(s.map.spine.length * k)]!; s.player.teleport(q.x, q.z); expect(startTrial(s).ok).toBe(true); const tr = s.trial!, b = new Bot(); b.autoEquip = false; let far = 0, tot = 0, hurt = 0, dealt = 0; s.bus.on('hit', (e) => { if (e.target === tr.demon?.id) dealt++; if (e.source === tr.demon?.id) hurt++; });
      let end = 0; for (let i = 0; i < 60 * 92 && s.trial; i++) { s.step(b.next(s)); end = tr.t; if (tr.demon && !tr.demon.dead) { tot++; if (Math.hypot(tr.demon.x - s.player.x, tr.demon.z - s.player.z) > 9) far++; } }
      log.push(`${k} ${s.hero.realm ? '过' : '败'} t=${end.toFixed(0)} 心魔${tr.demon?.dead ? '亡' : '存'} 交手${(tot / 60).toFixed(0)}s 远${((far / Math.max(1, tot)) * 100).toFixed(0)}% 挨${hurt} 打${dealt} 药余${s.hero.potions}`); expect(dealt).toBeGreaterThan(5); expect(far / tot).toBeLessThan(0.25);
    }
    if (process.env.SHOW) process.stderr.write(cls + '\n' + log.join('\n') + '\n');
  }, 600_000);
});
