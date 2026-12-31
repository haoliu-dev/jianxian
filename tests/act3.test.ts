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
    const { s } = hall({}, 3); expect(s.world.dialogueFor('wumu')!.id).toBe('k9'); expect(say(s, 'k9', 0)).toBe('k9_debt'); expect(say(s, 'k9_debt', -1)).toBe('k10'); expect(s.hero.quests.m3_3!.step).toBe(3); say(s, 'k10', 0); expect(s.hero.quests.m3_3!.step).toBe(4); expect(s.hero.seen['flag:lamp_shared']).toBe(true);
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
  it('从渡口走到凳子：五处各说各的，不弹框；绘卷放完天亮，人都回来', () => {
    for (const [seed, seen] of [['h0', { 'flag:asheng_saved': true, 'flag:lamp_shared': true, 'flag:named_asi': true, 'flag:named': true }], ['h1', { 'flag:asheng_dead': true, 'flag:lamp_kept': true }], ['h2', {}]] as [string, Record<string, boolean>][]) {
      const { s, log, run } = home(seen, seed), P = s.player; expect(s.map.def).not.toBe(DB.areas.get('qixia_town')); expect(Math.hypot(P.x - 34.6, P.z - 6.3)).toBeLessThan(5); { const F = s.actors.filter((q) => q.kind === 'npc'); for (const u of F) for (const v of F) if (u.id < v.id) expect(Math.hypot(u.x - v.x, u.z - v.z)).toBeGreaterThan(3); } expect(s.actors.filter((a) => a.kind === 'npc').map((a) => a.defId).sort()).toEqual([...(seen['flag:asheng_saved'] ? ['asheng'] : []), 'baizhi', 'weidu', 'wumu'].sort()); expect(s.objects.some((o) => o.def === 'lantern' && o.data === 'fate')).toBe(!!seen['flag:lamp_shared']);
      const g = s.world.guides().find((q) => q.quest === 'm3_home')!; expect(g).toBeTruthy(); const seat = s.objects.find((o) => o.data === 'seat')!; expect(s.objects.find((o) => o.def === 'seated_you'), '凳子上坐着人').toBeTruthy(); expect(Math.hypot(seat.x - g.near.x, seat.z - g.near.z)).toBeLessThan(4.5); const path = s.map.grid.findPath(P.x, P.z, g.near.x, g.near.z, 0.45, 200000)!; expect(path).toBeTruthy();
      for (const p of path) while (Math.hypot(p.x - P.x, p.z - P.z) > 0.2 && !s.world.telling) { const d = Math.hypot(p.x - P.x, p.z - P.z), k = Math.min(1, 0.09 / d); P.teleport(P.x + (p.x - P.x) * k, P.z + (p.z - P.z) * k); run(1); } expect(s.world.telling).toBe(true); run(200);
      for (const t of ['四十一个，齐了。开船。', '汤咸了。', '……咸了！', seen['flag:asheng_saved'] ? '娘，面里有两个蛋。' : '青瓦房里有人应了一声：「哎。」', '我的凳子有人坐。没事，我站会儿。']) expect(log, seed).toContain(t); expect(log).toContain('ending_home:start'); expect(log.some((l) => l.startsWith('dialogue'))).toBe(false); expect(s.hero.quests.m3_home!.done).toBe(false);
      s.bus.emit('cinematic', { id: 'ending_home', phase: 'end' }); run(5); expect(s.hero.quests.m3_home!.done).toBe(true); expect(s.hero.quests.m3_4).toBeTruthy(); expect(log).toContain('go:qixia_town:rift'); expect(s.map.def).toBe(DB.areas.get('qixia_town')); expect(s.actors.some((a) => a.defId === 'xiaoman')).toBe(true); expect(s.objects.some((o) => o.data === 'seat')).toBe(false);
    }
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
