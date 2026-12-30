import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { Sim } from '../src/sim/sim';
import { serviceOf } from '../src/ui/panels/story';
import { lastWord, reply, shopOf } from '../src/ui/talk';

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
