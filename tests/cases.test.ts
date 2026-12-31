import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { emptyIntent } from '../src/sim/player';
import { deserialize, serialize } from '../src/sim/save';
import { Sim } from '../src/sim/sim';

const done = (...l: string[]): Sim['hero']['quests'] => Object.fromEntries(l.map((q) => [q, { step: DB.quests.get(q)?.steps.length ?? 2, progress: 0, done: true }]));
const make = (area: string, quests: Sim['hero']['quests'] = done('m1_1')): { s: Sim; log: string[]; run: (n: number) => void } => {
  const s = new Sim(new EventBus(), 'case'), log: string[] = []; s.newHero('sword'); s.debug.god = true; s.hero.quests = quests; s.bus.on('clue:found', (e) => log.push(`${e.clue}:${e.n}`)); s.bus.on('clue:near', () => log.push('near')); s.bus.on('cinematic', (e) => { log.push(`${e.id}:${e.phase}`); if (e.phase === 'start') s.bus.emit('cinematic', { id: e.id, phase: 'end' }); }); s.bus.on('story:beat', (e) => log.push(e.id)); s.bus.on('ui:open', (e) => log.push(`${e.panel}:${e.arg ?? ''}`)); s.enterArea(area);
  return { s, log, run: (n) => { for (let i = 0; i < n; i++) s.step(emptyIntent()); } };
};
const clue = (s: Sim) => s.objects.find((o) => o.data.startsWith('c:'));
const all = (s: Sim): void => { for (const c of ['a', 'b', 'c']) s.hero.seen['clue:c_paper:' + c] = true; };
const legs = (s: Sim): number => s.drops.filter((d) => d.item?.legendary === 'leg_buwen').length + s.hero.bag.filter((i) => i?.legendary === 'leg_buwen').length;

describe('谜案：胸口的火与线索', () => {
  it('火越近越亮，到四米轻跳一下，走近自己拾起，再来不重出', () => {
    const { s, log, run } = make('qingming_road'), o = clue(s)!; expect(o).toBeTruthy(); expect(s.world.leads('qingming_road')).toBe(1); const at = (d: number): number => { s.player.teleport(o.x + d, o.z); return s.world.heat(); };
    expect(at(20)).toBe(0); expect(at(10)).toBeGreaterThan(0.2); expect(at(6)).toBeGreaterThan(at(10)); expect(at(3.5)).toBe(1); run(1); expect(log).toContain('near'); expect(s.world.cases()).toHaveLength(0);
    at(1.5); run(1); expect(log).toContain('a:1'); expect(clue(s)).toBeUndefined(); expect(s.world.heat()).toBe(0); expect(s.world.leads('qingming_road')).toBe(0); expect(s.world.cases()[0]).toMatchObject({ found: ['a'], state: 'open' });
    s.enterArea('qixia_town'); s.enterArea('qingming_road'); expect(clue(s)).toBeUndefined();
  });
  it('十张图上，野外与镇上的线索都走得到', () => { for (let k = 0; k < 10; k++) for (const area of ['qingming_road', 'qixia_town']) { const s = new Sim(new EventBus(), 'c' + k); s.newHero('sword'); s.hero.quests = done('m1_1'); s.enterArea(area); const o = clue(s)!; expect(o, area + k).toBeTruthy(); expect(s.world.reachable(o.x, o.z), `${area} ${k}`).toBe(true); } });
  it('裘三倒下必得一条', () => {
    const { s, log, run } = make('huangci_village', { ...done('m1_1'), m1_2: { step: 3, progress: 0, done: false } }); expect(s.world.leads('huangci_village')).toBe(1); const b = s.world.q.runs.get('m1_2')!.unit!; expect(b).toBeTruthy(); s.world.onKill(b); run(1); expect(log).toContain('b:1'); expect(s.hero.quests.m1_2!.step).toBe(4);
  });
});
describe('谜案：指认与结案', () => {
  it('不齐不能指；指错只有一句，指对放绘卷，说开才给赏，只给一次', () => {
    const { s, log, run } = make('qixia_town'); expect(s.world.accuse('c_paper', 'paper').right).toBe(false); expect(s.world.hasNews('xiaoman')).toBe(false); all(s); s.enterArea('qixia_town'); const me = s.actors.find((a) => a.defId === 'xiaoman')!; s.player.teleport(me.x + 1.5, me.z);
    expect(s.world.hasNews('xiaoman')).toBe(true); const ask = s.world.dialogueFor('xiaoman')!; expect(ask.choices).toHaveLength(4); const wrong = s.world.accuse('c_paper', 'ghost'); expect(wrong).toMatchObject({ right: false, who: 'xiaoman' }); expect(wrong.text).toBeTruthy(); expect(s.world.cases()[0]!.state).toBe('ready');
    s.world.finishDialogue(ask, ask.choices!.findIndex((c) => c.action!.endsWith(':paper'))); expect(s.world.cases()[0]!.state).toBe('named'); expect(legs(s)).toBe(0); run(60); expect(log).toContain('case_paper:start'); expect(log).toContain('dialogue:k7');
    s.world.finishDialogue(DB.dialogues.get('k7')!, 0); expect(s.world.cases()[0]!.state).toBe('closed'); expect(legs(s)).toBe(1); expect(log).toContain('xiaoman_rain'); expect(s.world.drizzle()).toBe(true); expect(s.world.hasNews('xiaoman')).toBe(false); s.world.finishDialogue(DB.dialogues.get('k7')!, 0); expect(legs(s)).toBe(1);
  });
  it('隔着老远在案卷板上指对了，回镇找她再说开', () => { const { s, log, run } = make('qingming_road'); all(s); expect(s.world.accuse('c_paper', 'paper')).toMatchObject({ right: true, scroll: 'case_paper' }); run(60); expect(log).not.toContain('dialogue:k7'); s.enterArea('qixia_town'); expect(s.world.dialogueFor('xiaoman')!.id).toBe('k7'); });
});
describe('幕一收尾', () => {
  it('葛玄同倒下，等打完才开口；翻开篮子接绘卷，下一步去找魏渡', () => {
    const { s, log, run } = make('zhenhun_tomb', { ...done('m1_1', 'm1_2'), m1_3: { step: 5, progress: 0, done: false } }); s.combatT = 1; s.world.q.advance(DB.quests.get('m1_3')!); expect(log).not.toContain('dialogue:k4'); s.debug.freezeAI = true; for (const a of s.actors) if (!a.good) a.dead = true; run(600); expect(log).toContain('dialogue:k4');
    s.world.finishDialogue(DB.dialogues.get('k4')!, 0); run(30); expect(log).toContain('scroll_corpse:start'); expect(s.world.quests().find((q) => q.def.id === 'm1_3')!.ask).toBe('谁把火放进篮子？'); s.enterArea('qixia_town'); expect(s.world.dialogueFor('weidu')!.id).toBe('k5'); s.world.finishDialogue(DB.dialogues.get('k5')!, 0); expect(s.hero.quests.m1_3!.done).toBe(true); expect(s.hero.quests.m2_1).toMatchObject({ step: 0, done: false });
  });
});
describe('旧存档接得上', () => {
  const load = (quests: Sim['hero']['quests'], seen: Record<string, boolean> = {}): Sim => { const a = new Sim(new EventBus(), 'old'); a.newHero('sword'); a.hero.level = 20; a.hero.quests = quests; Object.assign(a.hero.seen, seen); const b = new Sim(new EventBus(), 'old'); b.newHero('sword'); deserialize(b, JSON.parse(JSON.stringify(serialize(a)))); b.enterArea('qixia_town'); return b; };
  it('删掉的支线：做到一半照发赏钱，只发一次', () => { const s = load({ ...done('m1_1'), s_lamp: { step: 1, progress: 0, done: false } }), g = s.hero.ember; expect(g).toBeGreaterThan(0); expect(s.hero.quests.s_lamp!.done).toBe(true); s.enterArea('qixia_town'); expect(s.hero.ember).toBe(g); expect(s.world.guides().every((x) => x.quest !== 's_lamp')).toBe(true); });
  it('油纸衣：做完的算结案不再发；取了纸的线索齐全；刚接的有一条', () => {
    const q = done('m1_1', 'm1_2', 'm1_3'); const a = load({ ...q, s_coat: { step: 2, progress: 0, done: true } }); expect(a.world.cases()[0]!.state).toBe('closed'); expect(legs(a)).toBe(0); const b = load({ ...q, s_coat: { step: 1, progress: 0, done: false } }); expect(b.world.cases()[0]!.state).toBe('ready'); b.enterArea('qixia_town'); expect(b.world.cases()[0]!.state).toBe('ready'); const c = load({ ...q, s_coat: { step: 0, progress: 3, done: false } }); expect(c.world.cases()[0]!.found).toEqual(['b']);
  });
  it('停在幕一每一步都接得上：该找的人都在', () => { for (const [q, i, who] of [['m1_1', 5, 'wumu'], ['m1_2', 4, 'baizhi'], ['m1_3', 6, 'weidu']] as const) { const s = load({ ...done(...['m1_1', 'm1_2', 'm1_3'].slice(0, ['m1_1', 'm1_2', 'm1_3'].indexOf(q))), [q]: { step: i, progress: 0, done: false } }); expect(s.actors.some((a) => a.defId === who), who).toBe(true); expect(s.world.dialogueFor(who)?.key, who).toBe(true); } });
  it('过了幕一的补上篮子；当年把药方烧了的按还给她算', () => { const s = load(done('m1_1', 'm1_2', 'm1_3'), { 'flag:bz_burned': true }); expect(s.hero.seen['flag:basket']).toBe(true); expect(s.hero.seen['flag:bz_returned']).toBe(true); });
});

describe('发现玩家时的喊话', () => {
  it('没交手才喊，一群只喊一句，二十秒内不重复', () => {
    const s = new Sim(new EventBus(), 'hail'); s.newHero('sword'); s.hero.quests = done('m1_1'); s.enterArea('qingming_road'); const l: string[] = []; s.bus.on('bark', (e) => l.push(e.text)); const see = (def = 'bandit_blade'): void => s.bus.emit('actor:aggro', { actor: 1, def, tier: 'trash', pack: 1, x: 0, z: 0 });
    s.combatT = 1; see(); expect(l).toHaveLength(0); s.combatT = 0; see('mushroom_spirit'); expect(l).toHaveLength(0); see(); see(); expect(l).toHaveLength(1); expect([...l[0]!].length).toBeLessThanOrEqual(8); s.time += 21; see('paper_doll'); expect(l).toHaveLength(2);
  });
});
