import { describe, expect, it } from 'vitest';
import { DB } from '../src/data/registry';
import { EventBus } from '../src/core/events';
import { emptyIntent } from '../src/sim/player';
import { Sim } from '../src/sim/sim';
import { refreshHero } from '../src/sim/hero';
import { bestCodex, codexRoom, fillCodex } from '../src/sim/nudge';

const hero = (cls: 'sword' | 'talisman' | 'monk' = 'sword', lv = 60): Sim => { const s = new Sim(new EventBus(), 'nudge'); s.newHero(cls); s.debug.noSpawn = true; s.enterArea('qixia_town'); s.hero.level = lv; s.hero.realm = 3; refreshHero(s); return s; };

describe('手里已有的强度', () => {
  it('万宝录有收录、有空位才提；身上正穿着的那条不算', () => {
    const s = hero(); expect(bestCodex(s)).toBeNull(); const l = [...DB.legendaries.values()].find((x) => !x.needs && (!x.cls || x.cls === 'sword') && !x.notFor?.includes('sword'))!;
    s.hero.codex[l.id] = 1; const c = bestCodex(s)!; expect(c.id).toBe(l.id); expect(codexRoom(s, c.slot)).toBe(true); fillCodex(s, c); expect(s.hero.codexActive[c.slot]).toBe(l.id); expect(bestCodex(s)).toBeNull();
  });
});

describe('祭坛：在走的一局', () => {
  const inRift = (): Sim => { const s = hero(); s.hero.stats.rift_best = 44; for (const q of DB.quests.values()) if (q.kind === 'main') s.hero.quests[q.id] = { step: 0, progress: 0, done: true }; expect(s.world.startRift(45)).toEqual({ ok: true }); s.enterArea('rift', s.world.rf.run!.seed); return s; };
  it('回镇后能接着走同一局；放弃之后可另选层数', () => {
    const s = inRift(), def = s.map.def; let to = ''; s.onExit = (a, at) => { to = a; s.enterArea(a, a === 'rift' ? s.world.rf.run!.seed : undefined, at); }; s.enterArea('qixia_town'); expect(s.world.rift().running?.layer).toBe(45);
    expect(s.world.backToRift()).toEqual({ ok: true }); for (let i = 0; i < 30; i++) s.step(emptyIntent()); expect(to).toBe('rift'); expect(s.map.def).toBe(def);
    s.enterArea('qixia_town'); expect(s.world.quitRift().ok).toBe(true); expect(s.world.rift().running).toBeNull(); expect(s.world.backToRift().ok).toBe(false); expect(s.world.startRift(10).ok).toBe(true);
  });
});
