import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { behaviors, LAMP } from '../src/sim/behaviors/act3';
import { emptyIntent } from '../src/sim/player';
import { deserialize, serialize } from '../src/sim/save';
import { Sim } from '../src/sim/sim';

const done = (...l: string[]): Sim['hero']['quests'] => Object.fromEntries(l.map((q) => [q, { step: DB.quests.get(q)?.steps.length ?? 2, progress: 0, done: true }]));
const OLD = ['m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2', 'm2_3'], ACT3 = [...OLD, 'm3_1', 'm3_2'];
const make = (area: string, quests: Sim['hero']['quests'], seen: Record<string, boolean> = {}, seed = 'a3') => {
  const s = new Sim(new EventBus(), seed), log: string[] = []; s.newHero('sword'); s.hero.level = 45; s.debug.god = s.debug.freezeAI = true; s.hero.quests = quests; Object.assign(s.hero.seen, seen); s.bus.on('cinematic', (e) => log.push(`${e.id}:${e.phase}`)); s.bus.on('ui:open', (e) => log.push(`${e.panel}:${e.arg ?? ''}`)); s.bus.on('bark', (e) => log.push(e.text)); s.bus.on('voice', (e) => log.push(e.text));
  s.onExit = (a, at) => { log.push(`go:${a}:${at}`); s.enterArea(a, undefined, at); }; s.enterArea(area); return { s, log, run: (n: number) => { for (let i = 0; i < n; i++) s.step(emptyIntent()); } };
};
const say = (s: Sim, id: string, k: number): string | null => s.world.finishDialogue(DB.dialogues.get(id)!, k);

describe('K10：那盏灯归谁', () => {
  const hall = (seen: Record<string, boolean> = {}, step = 4) => make('siming_hall', { ...done(...ACT3), m3_3: { step, progress: 0, done: false } }, seen);
  it('选了就换到登御座那一步；没打死它之前回去找无目能改，两条路不并存', () => {
    const { s } = hall({}, 3); expect(s.world.dialogueFor('wumu')!.id).toBe('k9'); expect(say(s, 'k9', 0)).toBe('k9_debt'); expect(say(s, 'k9_debt', -1)).toBe('k9_sum'); expect(say(s, 'k9_sum', -1)).toBe('k10'); expect(s.hero.quests.m3_3!.step).toBe(3); say(s, 'k10', 0); expect(s.hero.quests.m3_3!.step).toBe(4); expect(s.hero.seen['flag:lamp_shared']).toBe(true);
    s.world.forget(); s.enterArea('siming_hall'); expect(s.actors.some((a) => a.defId === 'wumu')).toBe(true); expect(s.world.dialogueFor('wumu')!.id).toBe('k10_again'); say(s, 'k10_again', 1); expect(s.hero.seen['flag:lamp_kept']).toBe(true); expect(s.hero.seen['flag:lamp_shared']).toBeUndefined(); expect(s.hero.quests.m3_3!.step).toBe(4);
  });
  it('老档停在首领门口、没选过的，无目还在，能补选', () => { const { s } = hall(); expect(s.world.dialogueFor('wumu')!.id).toBe('k9'); expect(s.world.hasNews('wumu')).toBe(true); say(s, 'k9', 0); say(s, 'k9_debt', -1); say(s, 'k10', 1); expect(s.world.hasNews('wumu')).toBe(false); });
  it('通关以后灯搁在殿里，碰它就能改', () => { const { s, log } = make('siming_hall', done(...ACT3, 'm3_3', 'm3_home'), { 'flag:lamp_kept': true }), o = s.objects.find((k) => k.data === 'fate')!; expect(o).toBeTruthy(); expect(s.world.reachable(o.x, o.z)).toBe(true); s.world.interact(o); expect(log).toContain('dialogue:k10_lamp'); say(s, 'k10_lamp', 0); expect(s.hero.seen['flag:lamp_shared']).toBe(true); });
  /** 开打，换到第三形。 */
  const fight = (seen: Record<string, boolean>) => { const m = hall(seen), { s, run } = m, b = s.actors.find((a) => a.boss && !a.good)!, k = s.map.marker('boss')!; for (const a of s.actors) if (a !== b && !a.good) a.dead = true; const life = s.player.maxLife, atk = s.player.stats.get('weaponDamage'); s.player.teleport(k.x, k.z + 3); s.debug.god = false; s.debug.freezeAI = false; for (let i = 0; i < 600 && !b.boss!.started; i++) run(1); s.debug.freezeAI = true; b.boss!.phase = 2; const tick = (n: number): void => { for (let i = 0; i < n; i++) { behaviors.wx_arena!(s, { src: b, skill: 'boss_wuxiang', tags: [], x: b.x, z: b.z, dir: 0, aimX: 0, aimZ: 0, mult: 1, size: 1, depth: 0 } as never, { dt: 1 / 60, phase: 2 }); m.run(1); } }; tick(320); s.player.life = s.player.maxLife; return { ...m, run: tick, b, life, atk }; };
  const lamps = (s: Sim) => s.zones.filter((z) => z.def.tag === 'fate_lamp' && z.life > 0);
  const lit = (s: Sim) => s.zones.filter((z) => z.def.tag === 'lamp' && z.life > 0).length;
  const ember = (s: Sim, b: Sim['actors'][number], one = false): void => { s.zones = s.zones.filter((z) => z.def.tag !== 'lamp'); b.action = { rate: 1, t: 0, def: { timeline: [] }, skill: null } as never; behaviors.wx_ember!(s, { src: b, skill: 'wx_ember', tags: [], x: b.x, z: b.z, dir: 0, aimX: 0, aimZ: 0, target: s.player, mult: 1, size: 1, depth: 0, gain: 0, gained: { n: 0 } } as never, { time: 3.1, r: 2.7, coef: 5, ...(one ? { one: 1 } : {}) }); };
  it('分一半：气血上限少一成；灯踩上回两成、解喉火、熄灭，十八秒复明；没掉血踩不灭', () => {
    const { s, run, life } = fight({ 'flag:lamp_shared': true }), P = s.player; run(5); expect(P.maxLife / life).toBeCloseTo(0.9, 2); const [z] = lamps(s); expect(z).toBeTruthy(); P.life = P.maxLife; P.teleport(z!.x, z!.z); run(10); P.life = P.maxLife; run(1); expect(lamps(s)).toHaveLength(1);
    s.addStatus(P, P, 'wx_brand', 10); s.hero.potionCd = 10; P.life = P.maxLife * 0.4; run(1); expect(P.life / P.maxLife).toBeCloseTo(0.4 + LAMP.heal, 1); expect(P.status('wx_brand')).toBeFalsy(); expect(s.hero.potionCd).toBeLessThanOrEqual(0); expect(lamps(s)).toHaveLength(0); run(60 * 17); expect(lamps(s)).toHaveLength(0); P.teleport(z!.x + 4, z!.z); run(90); expect(lamps(s)).toHaveLength(1);
  });
  it('刚踩灭的灯，头一波火海一起也照样亮、照样能躲', () => {
    const { s, run, b } = fight({ 'flag:lamp_shared': true }), P = s.player; run(5); const [z] = lamps(s); P.life = P.maxLife * 0.4; P.teleport(z!.x, z!.z); run(1); expect(lamps(s)).toHaveLength(0); ember(s, b); expect(lamps(s)).toHaveLength(1); expect(lit(s)).toBe(3); expect(s.telegraphs.some((t) => t.holes?.some((h) => Math.hypot(h.x - z!.x, h.z - z!.z) < 0.1))).toBe(true);
  });
  it('全留：伤害加一成；头一波火海少一盏灯。不选两样都没有', () => {
    const a = fight({ 'flag:lamp_kept': true }); a.run(5); expect(a.s.player.stats.get('weaponDamage') / a.atk).toBeCloseTo(1.1, 2); ember(a.s, a.b); expect(lit(a.s)).toBe(2); expect(a.b.status('wx_fed')).toBeTruthy(); const c = fight({}); c.run(5); expect(c.s.player.maxLife).toBeCloseTo(c.life, 0); ember(c.s, c.b); expect(lit(c.s)).toBe(3); expect(lamps(c.s)).toHaveLength(0);
    const k = DB.monsters.get('boss_wuxiang')!.skills.find((q) => q.id === 'wx_echo3')!.chain!; expect(k).toEqual([{ to: 'wx_echo4', if: { selfStatus: 'wx_fed' } }]);
  });
  it('出了这一战就没有了', () => { const { s, run } = fight({ 'flag:lamp_shared': true }); run(5); expect(s.player.status('wx_half')).toBeTruthy(); s.enterArea('tiangong_ruin'); s.step(emptyIntent()); expect(s.player.status('wx_half')).toBeFalsy(); });
});

describe('名字都还了的那一夜', () => {
  const home = (seen: Record<string, boolean> = {}, seed = 'a3') => { const m = make('siming_hall', { ...done(...ACT3, 'm3_3'), m3_home: { step: 0, progress: 0, done: false } }, seen, seed); m.s.enterArea('qixia_town', undefined, 'dock'); return m; };
  /** 跟着亮着的那盏河灯走，直到 stop；返回听见的话与各自的时刻。 */
  const stroll = (m: ReturnType<typeof home>, stop: () => boolean): void => { const { s, run } = m, P = s.player; for (let n = 0; n < 60 && !stop(); n++) { const g = s.world.guides().find((q) => q.quest === 'm3_home'); if (!g) { run(30); continue; } const path = s.map.grid.findPath(P.x, P.z, g.near.x, g.near.z, 0.45, 200000); expect(path, '走得到').toBeTruthy(); for (const p of path!) for (let k = 0; k < 900 && Math.hypot(p.x - P.x, p.z - P.z) > 0.25 && !stop(); k++) { const d = Math.hypot(p.x - P.x, p.z - P.z); s.step({ ...emptyIntent(), moveX: (p.x - P.x) / d, moveZ: (p.z - P.z) / d, dodge: true, pressed: [true, true, true, true, true], held: [true, false, false, false, false] }); expect(P.action, '夜路上不出招').toBeNull(); } run(20); } };
  const NAMED = { 'flag:named_asi': true, 'flag:named': true, 'done:c_extra': true };
  it('四种走法：起过名或没起过，分灯或留灯；一人一句不抢话，名字必定有，片名落下先静着，动了才天亮给赏', () => {
    for (const [seed, seen] of [['h0', { 'flag:asheng_saved': true, 'flag:lamp_shared': true, 'done:c_tag': true, ...NAMED }], ['h1', { 'flag:asheng_dead': true, 'flag:lamp_kept': true, ...NAMED }], ['h2', { 'flag:lamp_shared': true }], ['h3', { 'flag:lamp_kept': true, 'open:c_extra': true, 'clue:c_extra:a': true }]] as [string, Record<string, boolean>][]) {
      const m = home(seen, seed), { s, log, run } = m, P = s.player, t0 = s.time, said: { t: number; text: string }[] = [], note = (e: { text: string }): void => { said.push({ t: s.time, text: e.text }); }; s.bus.on('bark', note); s.bus.on('voice', note); const cheers: string[] = []; s.bus.on('notice', (e) => cheers.push(e.text));
      expect(Math.hypot(P.x - 34.6, P.z - 6.3)).toBeLessThan(5); expect(s.actors.filter((a) => a.kind === 'npc').map((a) => a.defId).sort()).toEqual([...(seen['flag:asheng_saved'] ? ['asheng'] : []), 'baizhi', 'hanshiqi', 'weidu', 'wumu']); expect(s.objects.some((o) => o.def === 'lantern' && o.data === 'fate')).toBe(!!seen['flag:lamp_shared']); expect(s.objects.some((o) => o.data.startsWith('c:'))).toBe(false); expect(s.objects.find((o) => o.def === 'seated_you'), '凳子上坐着人').toBeTruthy();
      const asked = (): boolean => log.includes('dialogue:k_extra'), film = (): boolean => log.includes('ending_home:start');
      if (!seen['flag:named']) { stroll(m, asked); expect(asked(), '韩十七拦下来问').toBe(true); expect(film()).toBe(false); expect(s.world.telling).toBe(true); expect(say(s, 'k_extra', 1)).toBeNull(); expect(s.hero.seen['flag:named_dongzhi'] && s.hero.seen['flag:named'] && s.hero.seen['done:c_extra']).toBe(true); expect(cheers).toEqual([]); expect(s.drops).toHaveLength(0); }
      stroll(m, film); expect(film(), seed).toBe(true); expect(log.filter((l) => l === 'dialogue:k_extra')).toHaveLength(seen['flag:named'] ? 0 : 1); expect(s.time - t0, '走得够久').toBeGreaterThan(25);
      const all = [seen['done:c_tag'] ? '四十一个，齐了。开船。' : '四十个，齐了。开船。', ...(seen['flag:named'] ? ['四十四口，齐了。'] : ['她蘸了墨，一笔一笔写上去。', '在籍四十四口。齐了。']), '汤咸了。', '……咸了！', seen['flag:asheng_saved'] ? '娘，面里有两个蛋。' : '青瓦房里有人应了一声：「哎。」', '我的凳子有人坐。没事，我站会儿。']; expect(said.map((x) => x.text)).toEqual(all); for (let i = 1; i < said.length; i++) expect(said[i]!.t - said[i - 1]!.t, said[i]!.text).toBeGreaterThan(1.8);
      expect(DB.cinematics.get('ending_home')!.lines.filter((l) => l.flag && s.hero.seen['flag:' + l.flag])).toHaveLength(1);
      s.bus.emit('cinematic', { id: 'ending_home', phase: 'end' }); run(60 * 12); expect(s.world.quiet, '没动就一直静着').toBe(true); expect(s.hero.quests.m3_home!.done).toBe(false); expect(s.world.guides()).toEqual([]); expect(cheers).toEqual([]); for (let i = 0; i < 20; i++) s.step({ ...emptyIntent(), moveX: 1 }); expect(s.hero.quests.m3_home!.done).toBe(true); expect(s.hero.quests.m3_4).toBeTruthy(); expect(log).toContain('go:qixia_town:rift'); expect(s.world.quiet).toBe(false); expect(s.map.def).toBe(DB.areas.get('qixia_town'));
      run(90); expect(cheers.some((x) => x.includes('剩一张脸'))).toBe(true); expect(cheers.some((x) => x.includes('镇上多出来的是谁'))).toBe(!seen['flag:named']); const it = s.actors.find((a) => a.defId === 'double')!; expect(it, '它住下了').toBeTruthy(); expect(it.name).toBe(seen['flag:named'] ? '阿四' : '冬至'); expect(s.world.reachable(it.x, it.z)).toBe(true); expect(s.world.dialogueFor('double')!.lines[0]!.text).toContain('喊我'); expect(s.world.subtitle()).toContain('四十四口'); expect(s.objects.some((o) => o.data === 'seat')).toBe(false);
    }
  });
  it('片名刚落就按着方向：也要静够几秒', () => { const { s } = home(NAMED); s.hero.seen['cine:ending_home'] = true; s.world.q.due = 'm3_home'; s.bus.emit('cinematic', { id: 'ending_home', phase: 'end' }); for (let i = 0; i < 180; i++) s.step({ ...emptyIntent(), moveX: 1 }); expect(s.hero.quests.m3_home!.done).toBe(false); for (let i = 0; i < 90; i++) s.step({ ...emptyIntent(), moveX: 1 }); expect(s.hero.quests.m3_home!.done).toBe(true); });
  it('起完名就退了游戏：赏没丢，天亮补上；旧档结局前后都读得回来', () => {
    const { s } = home(); s.hero.seen['case:c_extra'] = true; say(s, 'k_extra', 0); const load = (q: Sim['hero']['quests'], from = s): Sim => { const b = new Sim(new EventBus(), 'o'); b.newHero('sword'); deserialize(b, JSON.parse(JSON.stringify(serialize(from)))); b.hero.quests = q; b.enterArea('qixia_town'); for (let i = 0; i < 90; i++) b.step(emptyIntent()); return b; }, leg = (b: Sim): number => [...b.drops.map((d) => d.item), ...b.hero.bag].filter((i) => i?.legendary === 'leg_tianshu').length;
    const n = load({ ...s.hero.quests }); expect(n.world.quiet).toBe(true); expect(leg(n)).toBe(0); const d = load(done(...ACT3, 'm3_3', 'm3_home')); expect(leg(d)).toBe(1); expect(d.actors.some((a) => a.defId === 'double')).toBe(true);
    const old = make('siming_hall', done(...ACT3, 'm3_3', 'm3_home')).s, o = load(done(...ACT3, 'm3_3', 'm3_home'), old); expect(o.world.quiet).toBe(false); expect(o.actors.some((a) => a.defId === 'double'), '没起名的老档，镇上没有它').toBe(false); expect(o.world.subtitle()).toContain('四十三口');
  });
  it('夜路上界面让位：不接支线、不亮交互、不报喜；天亮都回来', () => {
    const { s, run } = make('siming_hall', { ...done(...ACT3), m3_3: { step: DB.quests.get('m3_3')!.steps.length - 1, progress: 0, done: false } }), begun: string[] = []; delete s.hero.quests.s_sixteen; s.bus.on('quest:update', (e) => { if (e.state === 'started') begun.push(e.quest); }); expect(s.world.quiet).toBe(false);
    s.world.q.advance(DB.quests.get('m3_3')!); expect(s.hero.quests.m3_home).toMatchObject({ done: false }); s.enterArea('qixia_town', undefined, 'dock'); expect(s.world.quiet).toBe(true); expect(begun).toEqual(['m3_home']);
    for (const a of s.actors.filter((q) => q.kind === 'npc')) { s.player.teleport(a.x + 1, a.z); run(1); expect(s.atHand(), a.defId).toBeNull(); } expect(s.hero.quests.s_sixteen).toBeUndefined();
    s.world.q.advance(DB.quests.get('m3_home')!); expect(s.hero.quests.s_sixteen, '还没天亮').toBeUndefined(); s.enterArea('qixia_town'); expect(s.world.quiet).toBe(false); expect(s.hero.quests.s_sixteen).toMatchObject({ done: false }); const w = s.actors.find((a) => a.defId === 'baizhi')!; s.player.teleport(w.x + 1, w.z); expect(s.atHand()).toBeTruthy();
  });
  it('半路出镇再回来，夜还在，路还能走完；还没到这一步的镇子不受影响', () => { const { s } = home(); s.enterArea('qingming_road'); s.enterArea('qixia_town'); expect(s.map.def).not.toBe(DB.areas.get('qixia_town')); expect(s.world.guides().some((g) => g.quest === 'm3_home')).toBe(true); const d = make('qixia_town', done(...OLD)); expect(d.s.map.def).toBe(DB.areas.get('qixia_town')); });
  it('老档早通关的，不补走这一夜', () => { const a = make('qixia_town', { ...done(...ACT3, 'm3_3'), m3_4: { step: 0, progress: 0, done: false } }).s, b = new Sim(new EventBus(), 'o'); b.newHero('sword'); deserialize(b, JSON.parse(JSON.stringify(serialize(a)))); b.enterArea('qixia_town'); expect(b.hero.quests.m3_home!.done).toBe(true); expect(b.map.def).toBe(DB.areas.get('qixia_town')); });
});

describe('停下来说的话', () => {
  it('天庭是谁烧的、末班交班：打完才说，说完才有下一个目标', () => {
    for (const [step, id] of [[1, 'q32_mask'], [2, 'q32_relief']] as const) { const { s, log, run } = make('tiangong_ruin', { ...done(...OLD, 'm3_1'), m3_2: { step, progress: 0, done: false } }), Q = s.hero.quests.m3_2!; run(5); s.world.q.progress(DB.quests.get('m3_2')!); s.world.q.progress(DB.quests.get('m3_2')!); expect(Q.step).toBe(step); run(700); expect(log.filter((l) => l === 'dialogue:' + id)).toHaveLength(1); expect(Q.step, id).toBe(step); say(s, id, 0); run(150); expect(Q.step, id).toBe(step + 1); }
  });
  it('那一夜在做什么，三派各认各的，都接到同一笔账', () => { for (const [cls, w] of [['sword', '听见了'], ['talisman', '集上'], ['monk', '灶膛']] as const) { const s = new Sim(new EventBus(), cls); s.newHero(cls); s.enterArea('qixia_town'); const n = say(s, 'k9', 0)!; expect(DB.dialogues.get(n)!.lines[0]!.text).toContain(w); expect(say(s, n, -1)).toBe('k9_sum'); } });
  it('没破的案，镇上不抢话', () => { const l = (seen: Record<string, boolean>): string => { const { s } = make('qixia_town', done(...ACT3, 'm3_3', 'm3_home'), seen), out: string[] = []; for (const n of ['xiaoman', 'weidu']) for (let i = 0; i < 12; i++) { const d = s.world.dialogueFor(n); if (d) out.push(d.lines[0]!.text); } return out.join() + DB.npcs.get('weidu')!.barksByAct![4]!.join(); }; expect(l({})).not.toMatch(/也是凉的|四十一/); const z = l({ 'flag:paper_told': true, 'done:c_tag': true }); expect(z).toContain('也是凉的'); expect(z).toContain('四十一个'); });
});

describe('谜案三、四', () => {
  const out: Record<string, Record<string, string>> = { c_lu: { a: 'bandit', b: 'ghost', c: 'double' }, c_extra: { a: 'guard', b: 'wumu', c: 'xiaoman' } };
  it('三条线索缺哪条都还剩两个可疑的；指认的印字不在线索里', () => { for (const id of ['c_lu', 'c_extra']) { const k = DB.cases.get(id)!, left = (l: string[]) => k.options.map((o) => o.id).filter((o) => !l.some((c) => out[id]![c] === o)); for (const miss of ['a', 'b', 'c']) expect(left(['a', 'b', 'c'].filter((c) => c !== miss))).toHaveLength(2); expect(left(['a', 'b', 'c'])).toEqual([k.answer]); for (const o of k.options) for (const c of k.clues) expect(c.text, o.id).not.toContain(o.mark); } });
  it('十张图上每条都走得到', () => { for (let n = 0; n < 10; n++) for (const area of ['qixia_town', 'duantian_ridge', 'tiangong_ruin']) { const { s } = make(area, done(...OLD), {}, 'k' + n), l = s.objects.filter((o) => /^c:c_(lu|extra)/.test(o.data)); expect(l.length, area).toBe(area === 'qixia_town' ? 2 : 1); for (const o of l) expect(s.world.reachable(o.x, o.z), `${area}${n}${o.data}`).toBe(true); } });
  it('陆十六：幕二了结自己上账，倒下必得追捕簿', () => { const { s } = make('duantian_ridge', done(...OLD)); expect(s.hero.quests.s_sixteen).toMatchObject({ done: false }); expect(s.hero.seen['open:c_lu']).toBe(true); s.world.onKill(s.world.q.runs.get('s_sixteen')!.unit!); expect(s.hero.seen['clue:c_lu:c']).toBe(true); expect(s.hero.quests.s_sixteen!.done).toBe(true); });
  it('给它起了名，它在司命殿开口就认；没起就说旧话', () => {
    const { s, run } = make('qixia_town', done(...ACT3)); for (const c of ['a', 'b', 'c']) s.hero.seen['clue:c_extra:' + c] = true; const me = s.actors.find((a) => a.defId === 'hanshiqi')!; s.player.teleport(me.x + 1.4, me.z); expect(s.world.accuse('c_extra', 'me').right).toBe(true); run(300); expect(say(s, 'k_extra', 1)).toBeNull(); expect(s.hero.seen['flag:named_dongzhi'] && s.hero.seen['flag:named']).toBe(true); expect(s.world.cases().find((c) => c.def.id === 'c_extra')!.state).toBe('closed');
    const v = DB.voices.get('mb_double')!; for (const d of DB.dialogues.get('k_extra')!.choices!) expect(v.introByFlag![d.action!.slice(5)]![0]).toContain(d.text);
    const T = DB.cinematics.get('ending_home')!.lines; for (const d of DB.dialogues.get('k_extra')!.choices!) expect(T.find((l) => l.flag === d.action!.slice(5))!.text).toContain(d.text);
  });
  it('旧档：查过四十四口的折余烬，找过陆十六的线索还在', () => { const a = make('qixia_town', { ...done(...ACT3), s_extra: { step: 2, progress: 0, done: false }, s_sixteen: { step: 3, progress: 0, done: true } }).s; expect(a.hero.quests.s_extra!.done).toBe(true); expect(a.hero.ember).toBeGreaterThan(0); expect(a.hero.seen['clue:c_lu:c']).toBe(true); expect(a.hero.seen['clue:c_extra:c']).toBe(true); });
});
