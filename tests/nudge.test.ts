import { describe, expect, it } from 'vitest';
import { DB } from '../src/data/registry';
import { SLOT_CATS } from '../src/data/types';
import { EventBus } from '../src/core/events';
import { emptyIntent } from '../src/sim/player';
import { Sim } from '../src/sim/sim';
import { PARAGON_GROUPS, paragonPoints } from '../src/sim/crafting';
import { setVariant, variantsOf, refreshHero } from '../src/sim/hero';
import { asked, bestCodex, bestPassive, codexRoom, fillCodex, fillPassive, paragonIdle, passiveRoom, spreadParagon, untried } from '../src/sim/nudge';

const hero = (cls: 'sword' | 'talisman' | 'monk' = 'sword', lv = 60): Sim => { const s = new Sim(new EventBus(), 'nudge'); s.newHero(cls); s.debug.noSpawn = true; s.enterArea('qixia_town'); s.hero.level = lv; s.hero.realm = 3; refreshHero(s); return s; };

describe('手里已有的强度', () => {
  it('没试过的第二招会被提；换过一次、或问过三回就不再提', () => {
    const s = hero(), m = untried(s)!; expect(variantsOf(s, m.slot)[1]!.id).toBe(m.skill);
    setVariant(s, m.skill); setVariant(s, variantsOf(s, m.slot)[0]!.id); expect(untried(s)?.skill).not.toBe(m.skill);
    for (let i = 0; i < 40; i++) { const u = untried(s); if (u) asked(s, u.skill); } expect(untried(s)).toBeNull();
  });
  it('级别不够的招不提', () => expect(untried(hero('sword', 5))).toBeNull());
  it('三派每键的第二招都有一句话说明', async () => { const { BLURB } = await import('../src/ui/nudge'); const l = (['sword', 'talisman', 'monk'] as const).flatMap((c) => SLOT_CATS.flatMap((k) => [...DB.skills.values()].filter((d) => d.cls === c && d.category === k).sort((a, b) => a.unlock - b.unlock).slice(1))); expect(l.length).toBeGreaterThan(0); for (const d of l) expect(BLURB[d.id], d.id).toBeTruthy(); });
  it('心法空位能找出最合适的一门，放满就不再提，也不动真角色', () => {
    for (const c of ['sword', 'talisman', 'monk'] as const) { const s = hero(c); s.hero.passives = [null, null, null, null] as never; const was = JSON.stringify(s.hero.passives); let n = 0; for (let p = bestPassive(s); p; p = bestPassive(s)) { if (!n) expect(JSON.stringify(s.hero.passives)).toBe(was); fillPassive(s, p); expect(s.hero.passives[p.slot]).toBe(p.id); if (++n > 9) break; } expect(n).toBe(4); expect(passiveRoom(s)).toBe(-1); }
  });
  it('万宝录有收录、有空位才提；身上正穿着的那条不算', () => {
    const s = hero(); expect(bestCodex(s)).toBeNull(); const l = [...DB.legendaries.values()].find((x) => !x.needs && (!x.cls || x.cls === 'sword') && !x.notFor?.includes('sword'))!;
    s.hero.codex[l.id] = 1; const c = bestCodex(s)!; expect(c.id).toBe(l.id); expect(codexRoom(s, c.slot)).toBe(true); fillCodex(s, c); expect(s.hero.codexActive[c.slot]).toBe(l.id); expect(bestCodex(s)).toBeNull();
  });
  it('道行头一回按默认分法加完；之后照上次的比例续', () => {
    const s = hero(); s.hero.paragonLevel = 40; expect(paragonIdle(s)).toBe(40); spreadParagon(s); expect(paragonIdle(s)).toBe(0); for (const g of PARAGON_GROUPS) expect(paragonPoints(s, g).free).toBe(0); expect(s.hero.paragon.dx_main).toBeGreaterThan(s.hero.paragon.dx_crit ?? 0);
    const t = hero(); t.hero.paragonLevel = 40; t.hero.paragon = { dx_vit: 5 }; spreadParagon(t); expect(t.hero.paragon.dx_vit).toBe(10); expect(t.hero.paragon.dx_armor).toBeUndefined();
  });
  it('道行再多也不超各条上限', () => { const s = hero(); s.hero.paragonLevel = 1200; spreadParagon(s); for (const p of DB.paragon.values()) expect(s.hero.paragon[p.id] ?? 0).toBeLessThanOrEqual(p.max); expect(paragonIdle(s)).toBe(0); });
});

describe('祭坛：在走的一局', () => {
  const inRift = (): Sim => { const s = hero(); s.hero.stats.rift_best = 44; for (const q of DB.quests.values()) if (q.kind === 'main') s.hero.quests[q.id] = { step: 0, progress: 0, done: true }; expect(s.world.startRift(45)).toEqual({ ok: true }); s.enterArea('rift', s.world.rf.run!.seed); return s; };
  it('回镇后能接着走同一局；放弃之后可另选层数', () => {
    const s = inRift(), def = s.map.def; let to = ''; s.onExit = (a, at) => { to = a; s.enterArea(a, a === 'rift' ? s.world.rf.run!.seed : undefined, at); }; s.enterArea('qixia_town'); expect(s.world.rift().running?.layer).toBe(45);
    expect(s.world.backToRift()).toEqual({ ok: true }); for (let i = 0; i < 30; i++) s.step(emptyIntent()); expect(to).toBe('rift'); expect(s.map.def).toBe(def); expect(s.world.quitRift().ok).toBe(false);
    s.enterArea('qixia_town'); expect(s.world.quitRift().ok).toBe(true); expect(s.world.rift().running).toBeNull(); expect(s.objects.some((o) => o.data === 'return')).toBe(false); expect(s.world.backToRift().ok).toBe(false); expect(s.world.startRift(10).ok).toBe(true);
  });
});
