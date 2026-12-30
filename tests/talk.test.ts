import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { emptyIntent } from '../src/sim/player';
import { Sim } from '../src/sim/sim';
import { spawnUnit } from '../src/sim/world/spawn';
import { isWard } from '../src/ui/ally';
import { Tempo } from '../src/input/tempo';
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

describe('一路按 A 跳话，不进烬渊', () => {
  /** 照界面的规矩走一遍：对白按一下过一句，过场按一下过一行，面板开着按一下就是确认。没听过的闲话都留着。 */
  const player = (quests: Sim['hero']['quests'], npc: string) => {
    const s = make('qixia_town'), M = new Tempo(), log: string[] = []; s.hero.quests = quests; let d = null as ReturnType<typeof s.world.dialogueFor>, from = false, line = 0, film = '', left = 0, panel = '';
    s.bus.on('quest:update', () => M.quest()); s.bus.on('cinematic', (e) => { if (e.phase === 'start') { film = e.id; left = DB.cinematics.get(e.id)!.lines.length; } else M.film(); log.push(`${e.id}:${e.phase}`); }); s.bus.on('ui:open', (e) => { if (e.panel === 'dialogue' && e.arg) { d = DB.dialogues.get(e.arg)!; from = false; line = 0; log.push('自说:' + e.arg); } });
    const press = (): void => {
      M.press(); if (panel) { if (M.pass(panel)) { log.push('确认:' + panel); panel = ''; } return; } if (film) { if (--left <= 0) { const id = film; film = ''; s.bus.emit('cinematic', { id, phase: 'end' }); } return; }
      if (d) { if (++line < d.lines.length) return; const to = s.world.finishDialogue(d, d.choices?.length ? 0 : -1); line = 0; d = to ? DB.dialogues.get(to)! : null; if (!d) { const v = from ? shopOf(s, npc) : null; if (M.end(v?.panel ?? '') && v) { panel = v.panel; log.push('自开:' + panel); } } return; }
      const R = reply(s, npc); if (!R) return; if ('say' in R) { M.begin(); d = R.say; from = true; line = 0; log.push('说:' + d.id); } else if ('open' in R && M.ask(R.open.panel)) { panel = R.open.panel; log.push('开:' + panel); }
    };
    const pass = (ms: number): void => { for (let k = 0; k < ms / 16.7 && !d && !film && !panel; k++) s.step(emptyIntent()); for (let k = 0; k < ms / 10; k++) M.tick(0.01001); };
    return { s, log, tap: press, pass, mash: (gap: number, n: number) => { for (let i = 0; i < n; i++) { press(); pass(gap); } }, panel: () => panel };
  };
  const at = (quest: string, npc: string): Sim['hero']['quests'] => { const all = ['m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2', 'm2_3'], Q: Sim['hero']['quests'] = {}; for (const q of all.slice(0, all.indexOf(quest))) Q[q] = { step: DB.quests.get(q)!.steps.length, progress: 0, done: true }; const S = DB.quests.get(quest)!.steps; Q[quest] = { step: S.map((x, i) => (x.kind === 'talk' && x.target === npc ? i : -1)).filter((i) => i >= 0).at(-1)!, progress: 0, done: false }; return Q; };
  const gaps = [130, 300, 850];
  for (const gap of gaps) for (const [quest, film] of [['m1_3', 'interlude_1'], ['m2_3', 'interlude_2']] as const) it(`${quest} 收尾，每 ${gap} 毫秒按一下：过场放完，人还在镇里`, () => {
    const r = player(at(quest, 'wumu'), 'wumu'); r.mash(gap, 200); const l = r.log.join(' '); expect(r.s.hero.quests[quest]!.done).toBe(true); expect(l).toContain(`${film}:start`); expect(l).toContain(`${film}:end`); expect(l).not.toContain('确认:'); expect(l).not.toContain('开:rift'); expect(r.s.map.def.id).toBe('qixia_town'); expect(r.s.world.rift().running).toBeNull();
    for (let i = 0; i < 400 && !r.log.includes('确认:rift'); i++) { r.pass(1200); r.tap(); } expect(r.log).toContain('确认:rift');
  });
  for (const gap of gaps) it(`平时闲话，每 ${gap} 毫秒按一下：面板自己开了也不确认；停手一秒再按就算`, () => {
    for (const npc of ['wumu', 'ouyecan', 'weidu']) { const Q = at('m2_1', 'weidu'); Q.m2_1!.step = 1; const r = player(Q, npc); let n = 0; for (; n < 400 && !r.panel(); n++) { r.mash(gap, 1); if (!r.panel() && r.log.at(-1)?.startsWith('说:') === false) r.pass(1200); } expect(r.log.some((x) => x.startsWith('自开:')), npc).toBe(true); r.mash(gap, 60); expect(r.log.join(' '), npc).not.toContain('确认:'); r.pass(1000); r.tap(); expect(r.log.join(' '), npc).toContain('确认:'); }
  });
  it('停下来再找他：直接开，头一下确认就算；一直没停手才先暗着', () => {
    const M = new Tempo(), rest = (s: number, f = 0.01) => { for (let k = 0; k * f < s; k++) M.tick(f); }; M.press(); rest(5); M.press(); expect(M.ask('rift')).toBe(true); expect(M.waiting('rift')).toBe(false); rest(0.2); M.press(); expect(M.pass('rift')).toBe(true);
    rest(4); M.press(); rest(0.3); M.press(); expect(M.ask('rift')).toBe(true); rest(0.1); expect(M.waiting('rift')).toBe(true); M.press(); expect(M.pass('rift')).toBe(false); rest(0.9); expect(M.waiting('rift')).toBe(true); rest(0.12); expect(M.waiting('rift')).toBe(false); M.press(); expect(M.pass('rift')).toBe(true); expect(M.pass('smith')).toBe(true);
  });
  it('面板头一次打开画面顿了两秒，不当成停过手', () => { const M = new Tempo(); M.press(); M.tick(0.1); M.press(); M.begin(); expect(M.end('smith')).toBe(true); M.tick(2); M.press(); expect(M.pass('smith')).toBe(false); expect(M.waiting('smith')).toBe(true);
  });
});
describe('友方标记', () => { it('护送的人算，召出来的帮手与敌人不算', () => { const s = make('qingming_road'); s.hero.quests = {}; const u = spawnUnit(s, { id: 'last_guard', name: '末班天兵', x: s.player.x + 2, z: s.player.z, hits: 70, speed: 3.6 } as Parameters<typeof spawnUnit>[1]), e = s.spawnMonster('heaven_remnant', s.player.x + 3, s.player.z, {}); expect(isWard(u)).toBe(true); expect(isWard(e)).toBe(false); expect(isWard(s.player)).toBe(false); }); });
