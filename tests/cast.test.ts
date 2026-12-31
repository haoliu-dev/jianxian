import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { Sim } from '../src/sim/sim';
import { castOf } from '../src/render/cast';
import { spawnWave } from '../src/sim/world/spawn';
import { emptyIntent } from '../src/sim/player';

const cast = (area: string): string[] => { const s = new Sim(new EventBus(), 7); s.newHero('sword'); s.enterArea(area, 7); return castOf(s).map((d) => d.id); };
describe('进区预载名单', () => {
  it('随从、换装小头目、变身、事件怪、任务里的人都在名单里', () => {
    expect(cast('qingming_road')).toEqual(expect.arrayContaining(['bandit_blade', 'mb_bandit', 'paper_doll', 'npc:xiaoman']));
    expect(cast('zhenhun_tomb')).toEqual(expect.arrayContaining(['boss_corpse_immortal', 'ge_husk_bell', 'mb_terracotta']));
    expect(cast('gumu_nest')).toEqual(expect.arrayContaining(['boss_nine_infant', 'nine_head_fire', 'nine_stump', 'mb_moth']));
  });
  it('墨紫的竹妖只在竹海，不进蛊母巢的紫地', () => { expect(cast('gumu_nest')).not.toContain('bamboo_fiend'); expect(cast('xuezhu_sea')).toContain('bamboo_fiend'); });
  it('野外随时能渡劫，心魔也先备好', () => { const s = new Sim(new EventBus(), 7); s.newHero('sword'); s.enterArea('qingming_road', 7); expect(castOf(s).map((d) => d.id)).toContain('heart_sword'); });
  it('每区名单都在平板显存撑得住的数目内', () => { for (const a of DB.areas.keys()) { const m = new Set(cast(a).map((i) => DB.monsters.get(i)?.model ?? i)); if (process.env.SHOW) process.stderr.write(`${a} ${m.size} ${[...m]}\n`); expect(m.size, a).toBeLessThanOrEqual(16); } });
  it('一大波怪分几帧现身，半秒内全部就位', () => { const s = new Sim(new EventBus(), 7); s.newHero('sword'); s.enterArea('qingming_road', 7); s.debug.god = true; const l = spawnWave(s, 'any:24', s.player.x, s.player.z); expect(l.filter((a) => !a.hidden).length).toBe(3); for (let i = 0; i < 30; i++) s.step(emptyIntent()); expect(l.filter((a) => a.hidden).length).toBe(0); });
});
