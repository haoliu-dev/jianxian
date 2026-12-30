import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { emptyIntent } from '../src/sim/player';
import { Sim } from '../src/sim/sim';
import { spawnUnit } from '../src/sim/world/spawn';
import { isWard } from '../src/ui/ally';
import { serviceOf } from '../src/ui/panels/story';
import { lastWord, reply, ShopManners, shopOf } from '../src/ui/talk';

const make = (area: string): Sim => { const s = new Sim(new EventBus(), 7); s.debug.noSpawn = true; s.newHero('sword'); s.enterArea(area, 7); return s; };
/** 把他此刻要说的话全听完。 */
const hear = (s: Sim, npc: string): number => { let n = 0; for (; n < 40; n++) { const R = reply(s, npc); if (!R || !('say' in R)) break; let d = R.say as typeof R.say | undefined; while (d) { const to: string | null = s.world.finishDialogue(d, d.choices?.length ? 0 : -1); d = to ? DB.dialogues.get(to) : undefined; } } return n; };
const keepers = [...DB.npcs.values()].filter((n) => serviceOf(n)).map((n) => n.id);

describe('镇民的铺子只开在镇上', () => {
  it('带铺子的有这三位', () => { expect(keepers.sort()).toEqual(['ouyecan', 'weidu', 'wumu']); });
  it('镇上：话听完就开铺', () => { const s = make('qixia_town'); for (const k of keepers) { expect(hear(s, k), k).toBeLessThan(40); expect(reply(s, k), k).toEqual({ open: serviceOf(DB.npcs.get(k)!) }); } });
  it('镇外：听完话再按多少次都不开铺，只重复他的最后一句', () => {
    for (const area of ['qingming_road', 'siming_hall']) { const s = make(area); for (const k of keepers) { hear(s, k); expect(shopOf(s, k)).toBeNull(); expect(s.world.hasNews(k)).toBe(false); s.hero.seen['dlg:q13_wumu'] = s.hero.seen['dlg:q13_ouye'] = s.hero.seen['dlg:q21_wei'] = true; const w = lastWord(s, k); expect(w, k).toBeTruthy(); for (let i = 0; i < 5; i++) expect(reply(s, k), `${area} ${k}`).toEqual({ again: w }); } }
  });
  it('终战门口：选完话再按，无目重复方才那句', () => {
    const s = make('siming_hall'), Q = DB.quests.get('m3_3')!, step = Q.steps.findIndex((x) => x.dialogue === 'q33_wumu1'); s.hero.quests = { m3_3: { step, progress: 0, done: false } }; const first = reply(s, 'wumu'); expect(first && 'say' in first && first.say.id).toBe('q33_wumu1');
    let d = DB.dialogues.get('q33_wumu1'), end = d!; while (d) { end = d; const to = s.world.finishDialogue(d, d.choices?.length ? 0 : -1); d = to ? DB.dialogues.get(to) : undefined; } /* 镇上没听过的闲话不在这里冒出来 */ expect(s.world.hasNews('wumu')).toBe(false); const own = end.lines.filter((l) => l.who === 'wumu' && !l.text.startsWith('#')).at(-1)!.text; const R = reply(s, 'wumu'); expect(R).toEqual({ again: own });
  });
});

describe('两幕收尾：一路按 A 跳话，不进烬渊', () => {
  /** 照界面的规矩走一遍：每 0.12 秒按一下 A，对白按一下过一句，过场按一下过一行。 */
  const mash = (quest: string, npc: string) => {
    const s = make('qixia_town'), M = new ShopManners(), Q = DB.quests.get(quest)!, step = Q.steps.map((x, i) => (x.kind === 'talk' && x.target === npc ? i : -1)).filter((i) => i >= 0).at(-1)!; s.hero.quests = { [quest]: { step, progress: 0, done: false } }; for (const d of DB.dialogues.values()) if (d.npc === npc && d.kind !== 'scripted') s.hero.seen['dlg:' + d.id] = true;
    const opened: string[] = [], films: string[] = []; let d = null as ReturnType<typeof s.world.dialogueFor>, line = 0, film = 0, now = 0; s.bus.on('quest:update', () => M.quest()); s.bus.on('cinematic', (e) => { if (e.phase === 'start') { films.push(e.id); film = DB.cinematics.get(e.id)!.lines.length; } else M.pause(now); });
    const press = (): void => {
      if (opened.length) return; if (film > 0) { if (--film === 0) s.bus.emit('cinematic', { id: films.at(-1)!, phase: 'end' }); return; }
      if (d) { if (++line < d.lines.length) return; const to = s.world.finishDialogue(d, d.choices?.length ? 0 : -1); line = 0; d = to ? DB.dialogues.get(to)! : null; if (!d) { const ok = M.end(now), v = shopOf(s, npc); if (ok && v) opened.push(v.panel); } return; }
      const R = reply(s, npc); if (!R) return; if ('say' in R) { M.begin(); d = R.say; line = 0; } else if ('open' in R && M.ask(now)) opened.push(R.open.panel);
    };
    return { s, opened, films, press, run: (sec: number, tap: boolean) => { for (let t = 0; t < sec; t += 0.12) { now += 120; if (tap) press(); for (let k = 0; k < 7 && !d && film === 0; k++) s.step(emptyIntent()); } }, idle: () => !d && film === 0, wait: () => { now += 1000; } };
  };
  for (const [quest, film] of [['m1_3', 'interlude_1'], ['m2_3', 'interlude_2']] as const) it(`${quest}：过场正常放完，人还在镇里；停手再问才开烬渊`, () => {
    const r = mash(quest, 'wumu'); r.run(20, true); expect(r.s.hero.quests[quest]!.done).toBe(true); expect(r.films).toEqual([film]); expect(r.idle()).toBe(true); expect(r.opened).toEqual([]); expect(r.s.map.def.id).toBe('qixia_town'); expect(r.s.world.rift().running).toBeNull();
    for (let i = 0; i < 30 && !r.opened.length; i++) { r.wait(); r.press(); } expect(r.opened).toEqual(['rift']);
  });
  it('铁匠、渡口的任务对白说完也不抢着开铺；平时说完照旧开', () => {
    for (const [quest, npc] of [['m1_3', 'ouyecan'], ['m2_1', 'weidu']] as const) { const r = mash(quest, npc), at = r.s.hero.quests[quest]!.step; r.run(6, true); expect(r.s.hero.quests[quest]!.step, npc).toBeGreaterThan(at); expect(r.opened, npc).toEqual([]); r.wait(); for (let i = 0; i < 30 && !r.opened.length; i++) { r.wait(); r.press(); } expect(r.opened, npc).toHaveLength(1); }
    const M = new ShopManners(); M.begin(); expect(M.end(1e4)).toBe(true); expect(M.ask(1e4)).toBe(true); M.begin(); M.quest(); expect(M.end(2e4)).toBe(false); expect(M.ask(20500)).toBe(false); expect(M.ask(21000)).toBe(false); expect(M.ask(21800)).toBe(true);
  });
});
describe('友方标记', () => { it('护送的人算，召出来的帮手与敌人不算', () => { const s = make('qingming_road'); s.hero.quests = {}; const u = spawnUnit(s, { id: 'last_guard', name: '末班天兵', x: s.player.x + 2, z: s.player.z, hits: 70, speed: 3.6 } as Parameters<typeof spawnUnit>[1]), e = s.spawnMonster('heaven_remnant', s.player.x + 3, s.player.z, {}); expect(isWard(u)).toBe(true); expect(isWard(e)).toBe(false); expect(isWard(s.player)).toBe(false); }); });
