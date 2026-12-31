import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { emptyIntent } from '../src/sim/player';
import { deserialize, serialize } from '../src/sim/save';
import { Sim } from '../src/sim/sim';

const done = (...l: string[]): Sim['hero']['quests'] => Object.fromEntries(l.map((q) => [q, { step: DB.quests.get(q)?.steps.length ?? 2, progress: 0, done: true }]));
const make = (area: string, quests: Sim['hero']['quests'] = done('m1_1'), /** 绘卷要手动放完 */ slow = false): { s: Sim; log: string[]; run: (n: number) => void } => {
  const s = new Sim(new EventBus(), 'case'), log: string[] = []; s.newHero('sword'); s.debug.god = true; s.hero.quests = quests; s.bus.on('clue:found', (e) => log.push(`${e.clue}:${e.n}`)); s.bus.on('clue:near', () => log.push('near')); s.bus.on('cinematic', (e) => { log.push(`${e.id}:${e.phase}`); if (e.phase === 'start' && !slow) s.bus.emit('cinematic', { id: e.id, phase: 'end' }); }); s.bus.on('story:beat', (e) => log.push(e.id)); s.bus.on('ui:open', (e) => log.push(`${e.panel}:${e.arg ?? ''}`)); s.enterArea(area);
  return { s, log, run: (n) => { for (let i = 0; i < n; i++) s.step(emptyIntent()); } };
};
const fell = (s: Sim, a: Sim['actors'][number]): void => { a.life = 0; a.dead = true; s.world.onKill(a); };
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
    const { s, log, run } = make('huangci_village', { ...done('m1_1'), m1_2: { step: 2, progress: 0, done: false } }); expect(s.world.leads('huangci_village')).toBe(1); const b = s.world.q.runs.get('m1_2')!.unit!; expect(b).toBeTruthy(); s.world.onKill(b); run(1); expect(log).toContain('b:1'); expect(s.hero.quests.m1_2!.step).toBe(3);
  });
});
describe('谜案：指认与结案', () => {
  it('给多出来的那一口起过名，镇名底下就是四十四口', () => { const { s } = make('qixia_town'); expect(s.world.subtitle()).toContain('四十三口'); s.hero.seen['flag:named'] = true; expect(s.world.subtitle()).toContain('四十四口'); expect(s.world.waypoints().find((w) => w.area === 'qixia_town')!.subtitle).toContain('四十四口'); });
  it('不齐不能指；指错只有一句，指对放绘卷，说开才给赏，只给一次', () => {
    const { s, log, run } = make('qixia_town'); expect(s.world.accuse('c_paper', 'paper').right).toBe(false); expect(s.world.hasNews('xiaoman')).toBe(false); all(s); s.enterArea('qixia_town'); const me = s.actors.find((a) => a.defId === 'xiaoman')!; s.player.teleport(me.x + 1.5, me.z);
    expect(s.world.hasNews('xiaoman')).toBe(true); const ask = s.world.dialogueFor('xiaoman')!; expect(ask.choices).toHaveLength(4); const wrong = s.world.accuse('c_paper', 'ghost'); expect(wrong).toMatchObject({ right: false, who: 'xiaoman' }); expect(wrong.text).toBeTruthy(); expect(s.world.cases()[0]!.state).toBe('ready');
    s.world.finishDialogue(ask, ask.choices!.findIndex((c) => c.action!.endsWith(':paper'))); expect(s.world.cases()[0]!.state).toBe('named'); expect(legs(s)).toBe(0); run(60); expect(log).toContain('case_paper:start'); expect(log).toContain('dialogue:k7');
    s.world.finishDialogue(DB.dialogues.get('k7')!, 0); expect(s.world.cases()[0]!.state).toBe('closed'); expect(legs(s)).toBe(1); expect(log).toContain('xiaoman_rain'); expect(s.world.drizzle()).toBe(true); expect(s.world.hasNews('xiaoman')).toBe(false); s.world.finishDialogue(DB.dialogues.get('k7')!, 0); expect(legs(s)).toBe(1);
  });
  it('隔着老远在案卷板上指对了，回镇找她再说开', () => { const { s, log, run } = make('qingming_road'); all(s); expect(s.world.accuse('c_paper', 'paper')).toMatchObject({ right: true, scroll: 'case_paper' }); run(60); expect(log).not.toContain('dialogue:k7'); s.enterArea('qixia_town'); expect(s.world.dialogueFor('xiaoman')!.id).toBe('k7'); });
});
describe('头目倒下以后：先听完，再走', () => {
  /** 打倒本区首领，返回他倒下时的现场。 */
  const slay = (area: string, before: string[], quest: string, step: number) => {
    const m = make(area, { ...done(...before), [quest]: { step, progress: 0, done: false } }, true), { s } = m; s.debug.freezeAI = true; const b = s.actors.find((a) => a.boss && !a.good)!; expect(b, area).toBeTruthy();
    const k = s.map.marker('boss')!; s.player.teleport(k.x, k.z + 3); for (const a of s.actors) if (a !== b && !a.good) a.dead = true; b.dead = true; s.combatT = 1; s.world.onKill(b); const row = () => s.world.quests().find((q) => q.def.id === quest)!, gate = () => s.objects.some((o) => o.data === 'town'); return { ...m, row, gate };
  };
  const seen = (s: Sim, id: string): void => { s.bus.emit('cinematic', { id, phase: 'end' }); };
  it('葛玄同：对话说完、篮子看完才出光门、才换任务；这中间回不了镇', () => {
    const { s, log, run, row, gate } = slay('zhenhun_tomb', ['m1_1', 'm1_2'], 'm1_3', 5); s.hero.seen['area:qixia_town'] = true;
    const wait = (): void => { expect(gate()).toBe(false); expect(row().step).toBe(5); expect(JSON.stringify([row().ask, row().why, row().text])).not.toMatch(/篮|沉水|魏渡/); expect(s.world.recall().ok).toBe(false); expect(s.world.travel('qixia_town').ok).toBe(false); };
    wait(); run(120); wait(); expect(log).not.toContain('dialogue:k4'); run(60); expect(log).toContain('dialogue:k4'); wait(); run(300); wait();
    s.world.finishDialogue(DB.dialogues.get('k4')!, 0); run(3); expect(log).toContain('scroll_corpse:start'); wait(); run(200); wait(); seen(s, 'scroll_corpse'); run(5);
    expect(gate()).toBe(true); expect(row()).toMatchObject({ step: 6, ask: '谁把火放进篮子？' }); s.enterArea('qixia_town'); expect(s.world.dialogueFor('weidu')!.id).toBe('k5'); s.world.finishDialogue(DB.dialogues.get('k5')!, 0); expect(s.hero.quests.m1_3!.done).toBe(true); expect(s.hero.quests.m2_1).toMatchObject({ step: 0, done: false });
  });
  it('没听完就退了游戏：回来不用重打，走到他倒下的地方接着听', () => {
    const { s } = slay('zhenhun_tomb', ['m1_1', 'm1_2'], 'm1_3', 5), t = new Sim(new EventBus(), 'case'), log: string[] = []; deserialize(t, JSON.parse(JSON.stringify(serialize(s))) as ReturnType<typeof serialize>); t.bus.on('ui:open', (e) => log.push(e.arg ?? '')); t.enterArea('zhenhun_tomb'); for (let i = 0; i < 60; i++) t.step(emptyIntent());
    expect(t.actors.some((a) => a.boss)).toBe(false); expect(log).not.toContain('k4'); expect(t.hero.quests.m1_3!.step).toBe(5); const k = t.map.marker('boss')!; t.debug.god = t.debug.freezeAI = true; t.player.teleport(k.x, k.z + 2); for (let i = 0; i < 600; i++) t.step(emptyIntent()); expect(log).toContain('k4');
  });
  it('九婴：绘卷放完才出光门，才说去问谁', () => {
    const { s, log, run, row, gate } = slay('gumu_nest', ['m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2'], 'm2_3', 3); expect(gate()).toBe(false); run(180); expect(row().step).toBe(3); expect(gate()).toBe(false); run(60); expect(log).toContain('scroll_infant:start'); expect(gate()).toBe(false); seen(s, 'scroll_infant'); run(5); expect(row().step).toBe(4); expect(gate()).toBe(true);
  });
  it('无相：落幕之前没有光门', () => {
    const { s, log, run, gate, row } = slay('siming_hall', ['m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2', 'm2_3', 'm3_1', 'm3_2'], 'm3_3', 4), went: (string | undefined)[][] = []; s.onExit = (a, at) => went.push([a, at]); expect(gate()).toBe(false); run(180); expect(log).toContain('dialogue:k_end'); expect(gate()).toBe(false); s.world.finishDialogue(DB.dialogues.get('k_end')!, 0); run(3); expect(log).toContain('ending_names:start'); run(100); expect(row().step).toBe(4); expect(went).toEqual([]); seen(s, 'ending_names'); run(5);
    expect(s.hero.quests.m3_3!.done).toBe(true); expect(s.hero.quests.m3_home).toMatchObject({ step: 0, done: false }); expect(s.hero.quests.m3_4).toBeUndefined(); expect(went).toEqual([['qixia_town', 'dock']]); expect(log.filter((l) => l === 'ending_names:start')).toHaveLength(1);
  });
});
describe('任务栏不抢话', () => {
  /** 该到这一步才知道的词：早于此步的任务栏、任务名、提示里都不许出现。 */
  const FIRST: [string, string][] = [['沉水', 'm1_3#6'], ['篮', 'm1_3#6'], ['魏渡', 'm1_3#6'], ['药方', 'm1_2#1'], ['白芷', 'm1_2#1'], ['裘三', 'm1_2#2'], ['葛玄同', 'm1_3#0'], ['天金', 'm1_2#1'], ['第九枚', 'm1_3#0'], ['四十一', 'm2_2#1'], ['瞎子', 'm2_3#4'], ['摇篮', 'm2_3#0'], ['纸扎的', 'x'], ['全灭', 'm3_1#4'], ['为什么烧', 'm3_2#1'], ['空甲', 'm3_2#3'], ['簿上', 'm3_3#0'], ['心火', 'm3_3#4']];
  it('对话里才揭开的事，任务栏不先说；每一步都有一句为什么', () => {
    const rows = [...DB.quests.values()].filter((q) => q.kind === 'main').map((q) => q.id).flatMap((id) => { const q = DB.quests.get(id)!; return q.steps.map((st, i) => ({ at: `${id}#${i}`, st, text: [i ? '' : q.name, st.ask ?? q.ask, st.why, st.text, st.label].join('｜') })); });
    for (const r of rows) { expect(r.st.why, r.at).toBeTruthy(); expect(r.st.why!.length, r.at).toBeLessThanOrEqual(20); }
    for (const [w, at] of FIRST) { const k = rows.findIndex((r) => r.at === at); for (const r of k < 0 ? rows : rows.slice(0, k)) expect(r.text, `${r.at} 先说了「${w}」`).not.toContain(w); }
  });
});
describe('敲门与出殡', () => {
  it('三户沿主街依次亮起，门在房子跟前；每户一句，第三户扑出来先有起手', () => {
    for (let k = 0; k < 6; k++) {
      const s = new Sim(new EventBus(), 'v' + k), said: string[] = []; s.newHero('sword'); s.debug.god = s.debug.freezeAI = true; s.hero.quests = { ...done('m1_1'), m1_2: { step: 0, progress: 0, done: false } }; s.bus.on('voice', (e) => said.push(e.text)); s.enterArea('huangci_village'); const doors = s.objects.filter((o) => o.def === 'village_door'); expect(doors).toHaveLength(3);
      for (const [i, o] of doors.entries()) {
        expect(s.map.props.some((p) => /^burnt_house/.test(p.def) && Math.hypot(p.x - o.x, p.z - o.z) < 2.6)).toBe(true); expect(doors.filter((d) => !d.used)).toEqual([o]); const g = s.world.guides().find((q) => q.quest === 'm1_2')!; expect(g.id).toBe(o.id); s.player.teleport(g.near.x, g.near.z); expect(s.atHand()?.id, `种子 ${k} 第 ${i + 1} 户：站到标记处就能敲`).toBe(o.id); expect(Math.cos(o.dir), `种子 ${k} 第 ${i + 1} 户朝镜头`).toBeGreaterThan(0.7); if (i) expect(Math.hypot(o.x - doors[i - 1]!.x, o.z - doors[i - 1]!.z)).toBeGreaterThan(8);
        const f = s.world.foothold(o.x, o.z, 4)!; s.player.teleport(f.x, f.z); const was = new Set(s.actors); s.interact(o.id); if (i === 2) { const out = s.actors.filter((a) => a.defId === 'paper_doll' && !was.has(a) && Math.hypot(a.x - o.x, a.z - o.z) < 5); expect(out.length).toBeGreaterThan(1); for (const a of out) if (!a.hidden) expect(a.spawnT).toBeGreaterThanOrEqual(0.5); } for (let n = 0; n < 240; n++) s.step(emptyIntent());
      }
      for (const t of ['四只药碗', '白芷开的', '一张纸脸']) expect(said.join()).toContain(t); expect(s.hero.quests.m1_2!, '门里扑出来的还没放倒').toMatchObject({ step: 0, progress: 2 }); expect(s.world.quests().find((q) => q.def.id === 'm1_2')!.text).toContain('看它们身上的字');
      for (let n = 0; n < 9; n++) { const g = s.world.guides().find((q) => q.quest === 'm1_2')!; if (s.hero.quests.m1_2!.step) break; expect(g.what).toBe('kill'); expect(s.byId.get(g.id)!.defId).toBe('paper_doll'); fell(s, s.byId.get(g.id)!); s.step(emptyIntent()); } expect(s.hero.quests.m1_2!.step).toBe(1); for (let n = 0; n < 900; n++) s.step(emptyIntent()); expect(said.join()).toContain('天金粉'); expect(s.objects.filter((o) => /^village_door/.test(o.def) && o.used), '敲开的门还在').toHaveLength(3);
    }
  });
  it('多少张地图都一样：三扇门板全朝着镜头，站到跟前都敲得着', () => {
    for (let k = 0; k < 60; k++) { const s = new Sim(new EventBus(), 'v' + k); s.newHero('sword'); s.hero.quests = { ...done('m1_1'), m1_2: { step: 0, progress: 0, done: false } }; s.enterArea('huangci_village'); const l = s.objects.filter((o) => o.def === 'village_door'); expect(l, `种子 ${k}`).toHaveLength(3); for (const o of l) { expect(s.objects.some((b) => b.kind === 'breakable' && Math.hypot(b.x - o.x, b.z - o.z) < 2.4), `种子 ${k} 门前没有木箱`).toBe(false); expect(Math.cos(o.dir), `种子 ${k}`).toBeGreaterThan(0.7); for (const q of l) q.used = q !== o; const f = s.world.foothold(o.x, o.z, 4)!; s.player.teleport(f.x, f.z); expect(s.atHand()?.id, `种子 ${k} 站到门前敲得着`).toBe(o.id); } }
  });
  it('离门三四步远点一下，自己走过去敲开', () => {
    let n = 0; for (let k = 0; k < 8; k++) for (let i = 0; i < 12; i++) {
      const s = new Sim(new EventBus(), 'far' + k); s.newHero('sword'); s.debug.god = s.debug.freezeAI = true; s.hero.quests = { ...done('m1_1'), m1_2: { step: 0, progress: 0, done: false } }; s.enterArea('huangci_village'); const o = s.objects.find((q) => q.def === 'village_door' && !q.used)!, x = o.x + Math.sin(i * 0.52) * 3.7, z = o.z + Math.cos(i * 0.52) * 3.7; if (!s.world.reachable(x, z) || s.map.grid.dist(x, z) < 0.45) continue;
      n++; s.player.teleport(x, z); s.step({ ...emptyIntent(), interact: { kind: 'object', id: o.id } }); for (let q = 0; q < 300 && !o.used; q++) s.step(emptyIntent()); expect(o.used, `种子 ${k} 方向 ${i}`).toBe(true);
    } expect(n).toBeGreaterThan(20);
  });
  it('敲门、出殡没过去之前，跟前不出奇遇；过去了，走开再回来就有', () => {
    let kept = 0;
    for (const [area, id, step, def, r] of [['zhenhun_tomb', 'm1_3', 3, 'paper_sedan', 28], ['huangci_village', 'm1_2', 0, 'village_door', 18]] as const) for (let k = 0; k < 12; k++) {
      const s = new Sim(new EventBus(), 'hush' + k); s.newHero('sword'); s.debug.god = s.debug.freezeAI = true; s.hero.quests = { ...done('m1_1'), ...(id === 'm1_3' ? done('m1_2') : {}), [id]: { step, progress: 0, done: false } }; s.enterArea(area); const at = s.objects.filter((o) => o.def === def), ev = s.world.ev, near = ev.list.filter((e) => at.some((o) => Math.hypot(o.x - e.x, o.z - e.z) < r - 1)); expect(at.length).toBeGreaterThan(0); kept += near.length;
      for (const e of near) { expect(e.held, `${area} ${k} ${e.def.id}`).toBe(true); expect(e.objs.length + e.units.length).toBe(0); }
      for (const e of near.slice(0, 1)) { const f = s.world.foothold(e.x, e.z, 4); if (!f) continue; s.player.teleport(f.x, f.z); for (let n = 0; n < 60; n++) s.step(emptyIntent()); expect(e.state).toBe('wait'); expect(e.held).toBe(true); s.hero.quests[id]!.step = step + 1; for (let n = 0; n < 10; n++) s.step(emptyIntent()); expect(e.held).toBe(true); s.player.teleport(s.map.spine[0]!.x, s.map.spine[0]!.z); if (Math.hypot(s.player.x - e.x, s.player.z - e.z) < 20) continue; for (let n = 0; n < 10; n++) s.step(emptyIntent()); expect(e.held).toBe(false); expect(e.objs.length + e.units.length).toBeGreaterThan(0); }
    }
    expect(kept).toBeGreaterThan(3);
  });
  it('小满真站在亭檐底下，灯笼一路铺到亭边', () => {
    for (let k = 0; k < 12; k++) { const s = new Sim(new EventBus(), 'eave' + k); s.newHero('sword'); s.hero.quests = { m1_1: { step: 2, progress: 0, done: false } }; s.enterArea('qingming_road'); const x = s.objects.find((o) => o.def === 'xiaoman')!, d = Math.min(...s.map.props.filter((p) => p.def === 'vale_pavilion').map((p) => Math.hypot(p.x - x.x, p.z - x.z))); expect(d, `种子 ${k}`).toBeLessThan(1.6); expect(s.world.foothold(x.x, x.z, 2), `种子 ${k}`).toBeTruthy(); }
  });
  it('拦路的一伙：八个山贼堵在前头一处，只算他们；放倒就去追兔子灯', () => {
    for (let k = 0; k < 8; k++) {
      const { s, run } = make('qingming_road', { m1_1: { step: 0, progress: 18, done: false } }); expect(s.hero.quests.m1_1!.progress, '旧档数过头的剩一个').toBe(7); s.hero.quests = { m1_1: { step: 0, progress: 0, done: false } }; s.world.forget(); s.debug.freezeAI = true; s.enterArea('qingming_road', k + 1); const r = s.world.q.runs.get('m1_1')!, l = [...r.units].map((i) => s.byId.get(i)!); expect(l).toHaveLength(8); for (const a of l) { expect(a.defId).toBe('bandit_blade'); expect(Math.hypot(a.x - r.home.x, a.z - r.home.z)).toBeLessThan(8); }
      const other = s.actors.find((a) => a.kind === 'monster' && !r.units.has(a.id))!; fell(s, other); run(1); expect(s.hero.quests.m1_1!.progress).toBe(0); const g = s.world.guides()[0]!; expect(r.units.has(g.id)).toBe(true); for (const a of l) fell(s, a); run(1); expect(s.hero.quests.m1_1!.step).toBe(1); expect(s.objects.filter((o) => o.def === 'rabbit_lantern')).toHaveLength(3);
    }
  });
  it('少了一步的旧档：正在收药方的去守钟，后头几步各退一格，走完的不动', () => {
    for (const [was, now] of [[0, 0], [1, 1], [2, 1], [3, 2], [4, 3]] as const) { const a = new Sim(new EventBus(), 'v2'); a.newHero('sword'); a.hero.quests = { ...done('m1_1'), m1_2: { step: was, progress: was === 1 ? 3 : 0, done: false } }; const d = JSON.parse(JSON.stringify(serialize(a))) as ReturnType<typeof serialize>; d.version = 2; const b = new Sim(new EventBus(), 'v2'); deserialize(b, d); expect(b.hero.quests.m1_2).toEqual({ step: now, progress: 0, done: false }); const c = new Sim(new EventBus(), 'v3'); deserialize(c, JSON.parse(JSON.stringify(serialize(b)))); expect(c.hero.quests.m1_2!.step).toBe(now); }
  });
  it('旧档敲过三户的，剩最后一户', () => { const { s } = make('huangci_village', { ...done('m1_1'), m1_2: { step: 0, progress: 3, done: false } }); expect(s.world.q.runs.get('m1_2')!.objs.filter((o) => !o.used)).toHaveLength(1); });
  it('纸轿：走近才动，一拍之后开打；打完轿子散架，黄鼠狼从那儿跑', () => {
    const { s, run } = make('zhenhun_tomb', { ...done('m1_1', 'm1_2'), m1_3: { step: 3, progress: 0, done: false } }), r = () => s.world.q.runs.get('m1_3')!, dolls = () => [...r().units].map((i) => s.byId.get(i)!); expect(dolls()).toHaveLength(8); expect(s.objects.filter((o) => o.def === 'paper_sedan')).toHaveLength(1);
    const c = r().home; run(200); expect(r().on).toBe(false); for (const a of dolls()) expect(a.ai!.mode).toBe('ambush'); const p = s.map.grid.nearest(c.x + 5, c.z + 3, 0.5, 6)!; s.player.teleport(p.x, p.z); run(60); expect(r().on).toBe(false); for (const a of dolls()) expect(a.ai!.mode).toBe('ambush'); run(80); expect(r().on).toBe(true);
    s.world.q.advance(DB.quests.get('m1_3')!); expect(s.objects.some((o) => o.def === 'paper_sedan')).toBe(false); const w = s.objects.find((o) => o.def === 'paper_sedan_broken')!; expect(w).toBeTruthy(); expect(Math.hypot(r().unit!.x - w.x, r().unit!.z - w.z)).toBeLessThan(8);
  });
});
describe('谜案二：四十一号是谁', () => {
  const at2 = (id: string, step: number): Sim['hero']['quests'] => ({ ...done('m1_1', 'm1_2', 'm1_3', ...['m2_1', 'm2_2', 'm2_3'].slice(0, ['m2_1', 'm2_2', 'm2_3'].indexOf(id))), [id]: { step, progress: 0, done: false } });
  it('三条线索缺哪条都还剩两个可疑的，齐了只剩一个', () => {
    // 每条线索各排除谁：桨=没上船，册=不收钱，鞋=是女人
    const out: Record<string, string> = { a: 'hand', b: 'aheng', c: 'baby' }, k = DB.cases.get('c_tag')!, left = (l: string[]): string[] => k.options.map((o) => o.id).filter((o) => !l.some((c) => out[c] === o));
    for (const miss of ['a', 'b', 'c']) expect(left(['a', 'b', 'c'].filter((c) => c !== miss))).toHaveLength(2); expect(left(['a', 'b', 'c'])).toEqual([k.answer]);
  });
  it('主路上捡到船牌就知道有这桩案子，不找也不拦主线；柳氏倒下必得一条', () => {
    const { s, log, run } = make('chenshui_city', at2('m2_2', 1)); const tag = () => s.world.cases().filter((c) => c.def.id === 'c_tag'); run(30); expect(tag()).toHaveLength(0); s.world.q.advance(DB.quests.get('m2_2')!); expect(tag()).toMatchObject([{ found: [], state: 'open' }]); expect(s.hero.quests.m2_2!.step).toBe(2);
    s.hero.quests.m2_2!.step = 3; s.world.forget(); s.enterArea('chenshui_city'); s.world.onKill(s.world.q.runs.get('m2_2')!.unit!); run(1); expect(log).toContain('b:1'); expect(s.hero.quests.m2_2!.done).toBe(true); expect(s.hero.quests.m2_3).toBeTruthy();
  });
  it('十张图上，竹海与蛊巢岔路的线索都走得到', () => { for (let k = 0; k < 10; k++) for (const area of ['xuezhu_sea', 'gumu_nest']) { const s = new Sim(new EventBus(), 't' + k); s.newHero('sword'); s.hero.quests = done('m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2'); s.enterArea(area); const o = clue(s)!; expect(o, area + k).toBeTruthy(); expect(s.world.reachable(o.x, o.z), `${area} ${k}`).toBe(true); } });
  it('问魏渡，指对，还他船牌，得那双鞋', () => {
    const { s, log, run } = make('qixia_town', at2('m2_3', 0)); for (const c of ['a', 'b', 'c']) s.hero.seen['clue:c_tag:' + c] = true; const me = s.actors.find((a) => a.defId === 'weidu')!; s.player.teleport(me.x + 1.5, me.z); const ask = s.world.dialogueFor('weidu')!; expect(ask.id).toBe('ask:c_tag');
    s.world.finishDialogue(ask, ask.choices!.findIndex((c) => c.action!.endsWith(':wife'))); run(60); expect(log).toContain('case_tag:start'); expect(log).toContain('dialogue:k8'); s.world.finishDialogue(DB.dialogues.get('k8')!, 0); expect(s.world.cases().find((c) => c.def.id === 'c_tag')!.state).toBe('closed'); expect(s.drops.filter((d) => d.item?.legendary === 'leg_jifeng')).toHaveLength(1);
  });
});
describe('幕二：当场的抉择与无目离镇', () => {
  const sheng = (i: number): { s: Sim; log: string[]; run: (n: number) => void } => { const m = make('xuezhu_sea', { ...done('m1_1', 'm1_2', 'm1_3'), m2_1: { step: 2, progress: 0, done: false } }), { s, run } = m; s.debug.freezeAI = true; const d = s.world.dialogueFor('asheng')!; expect(d.id).toBe('q21_sheng'); expect(d.choices!.map((c) => c.text)).toEqual(['割断红线', '给他一刀']); s.world.finishDialogue(d, i); const said: string[] = []; s.bus.on('voice', (e) => said.push(e.text)); run(2); run(400); expect(said.join()).toContain(i ? '阿生死了' : '活着'); return m; };
  it('割线：蛾子当场涌出来，他人已在镇上', () => { const { s, log } = sheng(0); expect(s.hero.seen['flag:asheng_saved']).toBe(true); expect(s.actors.filter((a) => a.defId === 'moth_spirit' && !a.dead).length).toBeGreaterThanOrEqual(6); expect(s.actors.some((a) => a.defId === 'asheng' && !a.dead)).toBe(false); expect(s.hero.quests.m2_1!.step).toBe(3); expect(log.some((l) => l.startsWith('dialogue'))).toBe(false); s.enterArea('qixia_town'); expect(s.actors.some((a) => a.defId === 'asheng' && !a.dead)).toBe(true); });
  it('给一刀：余烬当场落袋，镇上没有他', () => { const { s } = sheng(1); expect(s.hero.seen['flag:asheng_dead']).toBe(true); expect(s.hero.ember).toBeGreaterThan(0); expect(s.hero.quests.m2_1!.step).toBe(3); s.enterArea('qixia_town'); expect(s.actors.some((a) => a.defId === 'asheng' && !a.dead)).toBe(false); });
  it('没选就走开，不算选', () => { const { s } = make('xuezhu_sea', { ...done('m1_1', 'm1_2', 'm1_3'), m2_1: { step: 2, progress: 0, done: false } }); s.world.finishDialogue(s.world.dialogueFor('asheng')!, -1); expect(s.hero.quests.m2_1!.step).toBe(2); });
  it('头一回进沉水城放绘卷，再来不放；九婴倒下放第二支', () => {
    const { s, log, run } = make('chenshui_city', { ...done('m1_1', 'm1_2', 'm1_3', 'm2_1'), m2_2: { step: 0, progress: 0, done: false } }), n = (id: string): number => log.filter((l) => l === id + ':start').length; run(30); expect(n('scroll_sunk')).toBe(1); s.world.forget(); s.enterArea('chenshui_city'); run(30); expect(n('scroll_sunk')).toBe(1);
    s.hero.quests.m2_2 = { step: 4, progress: 0, done: true }; s.hero.quests.m2_3 = { step: 3, progress: 0, done: false }; s.enterArea('gumu_nest'); s.world.q.advance(DB.quests.get('m2_3')!); run(260); expect(n('scroll_infant')).toBe(1);
  });
  it('承认之后落幕，他就不在了：凳子还在，茶还热；还了名才回来', () => {
    const { s, log, run } = make('qixia_town', { ...done('m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2'), m2_3: { step: 4, progress: 0, done: false } }), has = (id: string): boolean => s.actors.some((a) => a.defId === id && !a.dead), seat = (): boolean => s.objects.some((o) => o.data === 'seat'); expect(has('wumu')).toBe(true); expect(seat()).toBe(false); const d = s.world.dialogueFor('wumu')!; expect(d.id).toBe('k6'); s.world.finishDialogue(d, 0); expect(has('wumu')).toBe(true); run(60); expect(log).toContain('interlude_2:start'); expect(has('wumu')).toBe(false); expect(seat()).toBe(true);
    const q = s.world.quests().find((x) => x.def.id === 'm3_1')!; expect(q.ask).toBe('无目到底是谁？'); const m = s.world.dialogueFor('xiaoman')!; expect(m.id).toBe('q31_gone'); s.world.finishDialogue(m, -1); expect(s.hero.quests.m3_1!.step).toBe(1);
    Object.assign(s.hero.quests, done('m3_1', 'm3_2', 'm3_3', 'm3_home')); s.enterArea('qingming_road'); s.enterArea('qixia_town'); expect(has('wumu')).toBe(true); expect(seat()).toBe(false);
  });
});
describe('旧存档接得上', () => {
  const load = (quests: Sim['hero']['quests'], seen: Record<string, boolean> = {}): Sim => { const a = new Sim(new EventBus(), 'old'); a.newHero('sword'); a.hero.level = 20; a.hero.quests = quests; Object.assign(a.hero.seen, seen); const b = new Sim(new EventBus(), 'old'); b.newHero('sword'); deserialize(b, JSON.parse(JSON.stringify(serialize(a)))); b.enterArea('qixia_town'); return b; };
  it('删掉的支线：做到一半照发赏钱，只发一次', () => { const s = load({ ...done('m1_1'), s_lamp: { step: 1, progress: 0, done: false } }), g = s.hero.ember; expect(g).toBeGreaterThan(0); expect(s.hero.quests.s_lamp!.done).toBe(true); s.enterArea('qixia_town'); expect(s.hero.ember).toBe(g); expect(s.world.guides().every((x) => x.quest !== 's_lamp')).toBe(true); });
  it('油纸衣：做完的算结案不再发；取了纸的线索齐全；刚接的有一条', () => {
    const q = done('m1_1', 'm1_2', 'm1_3'); const a = load({ ...q, s_coat: { step: 2, progress: 0, done: true } }); expect(a.world.cases()[0]!.state).toBe('closed'); expect(legs(a)).toBe(0); const b = load({ ...q, s_coat: { step: 1, progress: 0, done: false } }); expect(b.world.cases()[0]!.state).toBe('ready'); b.enterArea('qixia_town'); expect(b.world.cases()[0]!.state).toBe('ready'); const c = load({ ...q, s_coat: { step: 0, progress: 3, done: false } }); expect(c.world.cases()[0]!.found).toEqual(['b']);
  });
  it('幕二删掉的支线折余烬；数过两遍并进谜案二；老档在幕三也找得到问路的人', () => {
    const q = done('m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2', 'm2_3'), a = load({ ...q, s_toad: { step: 0, progress: 3, done: false }, s_wei: { step: 2, progress: 0, done: true } }); expect(a.hero.ember).toBeGreaterThan(0); expect(a.world.cases().find((c) => c.def.id === 'c_tag')!.state).toBe('closed'); expect(a.actors.some((x) => x.defId === 'xiaoman')).toBe(true); expect(a.world.dialogueFor('xiaoman')!.id).toBe('q31_gone');
    const b = load({ ...q, s_wei: { step: 1, progress: 0, done: false } }); expect(b.world.cases().find((c) => c.def.id === 'c_tag')!.state).toBe('ready'); const c = load({ ...q, s_wei: { step: 0, progress: 0, done: false } }); expect(c.world.cases().find((x) => x.def.id === 'c_tag')!.found).toEqual(['b']);
  });
  it('停在幕一每一步都接得上：该找的人都在', () => { for (const [q, i, who] of [['m1_1', 5, 'wumu'], ['m1_2', 3, 'baizhi'], ['m1_3', 6, 'weidu']] as const) { const s = load({ ...done(...['m1_1', 'm1_2', 'm1_3'].slice(0, ['m1_1', 'm1_2', 'm1_3'].indexOf(q))), [q]: { step: i, progress: 0, done: false } }); expect(s.actors.some((a) => a.defId === who), who).toBe(true); expect(s.world.dialogueFor(who)?.key, who).toBe(true); } });
  it('过了幕一的补上篮子；当年把药方烧了的按还给她算', () => { const s = load(done('m1_1', 'm1_2', 'm1_3'), { 'flag:bz_burned': true }); expect(s.hero.seen['flag:basket']).toBe(true); expect(s.hero.seen['flag:bz_returned']).toBe(true); });
});

describe('发现玩家时的喊话', () => {
  it('没交手才喊，一群只喊一句，二十秒内不重复', () => {
    const s = new Sim(new EventBus(), 'hail'); s.newHero('sword'); s.hero.quests = done('m1_1'); s.enterArea('qingming_road'); const l: string[] = []; s.bus.on('bark', (e) => l.push(e.text)); const see = (def = 'bandit_blade'): void => s.bus.emit('actor:aggro', { actor: 1, def, tier: 'trash', pack: 1, x: 0, z: 0 });
    s.combatT = 1; see(); expect(l).toHaveLength(0); s.combatT = 0; see('mushroom_spirit'); expect(l).toHaveLength(0); see(); see(); expect(l).toHaveLength(1); expect([...l[0]!].length).toBeLessThanOrEqual(8); s.time += 21; see('paper_doll'); expect(l).toHaveLength(2);
  });
});
