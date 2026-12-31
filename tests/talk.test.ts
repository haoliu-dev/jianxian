import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { emptyIntent } from '../src/sim/player';
import { Sim } from '../src/sim/sim';
import { spawnUnit } from '../src/sim/world/spawn';
import { isWard } from '../src/ui/ally';
import { lastWord, reply } from '../src/ui/talk';

const make = (area: string, noSpawn = true): Sim => { const s = new Sim(new EventBus(), 7); s.debug.noSpawn = noSpawn; s.newHero('sword'); s.enterArea(area, 7); return s; };
/** 把他此刻要说的话全听完。 */
const hear = (s: Sim, npc: string): number => { let n = 0; for (; n < 40; n++) { const R = reply(s, npc); if (!R || !('say' in R)) break; let d = R.say as typeof R.say | undefined; while (d) { const to: string | null = s.world.finishDialogue(d, d.choices?.length ? 0 : -1); d = to ? DB.dialogues.get(to) : undefined; } } return n; };
const keepers = ['weidu', 'wumu'];

describe('人只说话，不开面板', () => {
  it('镇上：说尽了再按多少次都只重复最后一句；要下烬渊、赶路，去摸祭坛和渡石', () => { const s = make('qixia_town', false), open: string[] = []; s.bus.on('ui:open', (e) => open.push(e.panel)); for (const k of keepers) { expect(hear(s, k), k).toBeLessThan(40); open.length = 0; const R = reply(s, k); /* 没说过正经话的，回一句闲话 */ expect(R && 'again' in R && R.again, k).toBeTruthy(); for (let i = 0; i < 5; i++) expect(reply(s, k), k).toEqual(R); expect(open).toEqual([]); } s.interact(s.objects.find((o) => o.data === 'rift')!.id); s.interact(s.objects.find((o) => o.kind === 'waypoint')!.id); expect(open).toEqual(['rift', 'waypoints']); });
  it('镇外：听完话再按多少次都只重复他的最后一句', () => {
    for (const area of ['qingming_road', 'siming_hall']) { const s = make(area); for (const k of keepers) { hear(s, k); expect(s.world.hasNews(k)).toBe(false); s.hero.seen['dlg:k2'] = s.hero.seen['dlg:q13_ouye'] = s.hero.seen['dlg:k5'] = true; const w = lastWord(s, k); expect(w, k).toBeTruthy(); for (let i = 0; i < 5; i++) expect(reply(s, k), `${area} ${k}`).toEqual({ again: w }); } }
  });
  it('终战门口：选完了灯归谁，再找无目是问要不要改', () => {
    const s = make('siming_hall'), Q = DB.quests.get('m3_3')!, step = Q.steps.findIndex((x) => x.dialogue === 'k9'); s.hero.quests = { m3_3: { step, progress: 0, done: false } }; const first = reply(s, 'wumu'); expect(first && 'say' in first && first.say.id).toBe('k9');
    let d = DB.dialogues.get('k9'); while (d) { const to = s.world.finishDialogue(d, d.choices?.length ? 0 : -1); d = to ? DB.dialogues.get(to) : undefined; } /* 镇上没听过的闲话不在这里冒出来 */ expect(s.world.hasNews('wumu')).toBe(false); const R = reply(s, 'wumu'); expect(R && 'say' in R && R.say.id).toBe('k10_again');
  });
});

describe('结局以后', () => { it('魏渡不再重复上船那句旧话', () => { const s = make('qixia_town', false); s.hero.quests = Object.fromEntries(['m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2', 'm2_3', 'm3_1', 'm3_2', 'm3_3', 'm3_home'].map((q) => [q, { step: 9, progress: 0, done: true }])); s.hero.seen['dlg:k5'] = true; for (let i = 0; i < 6; i++) { const R = reply(s, 'weidu')!; expect('again' in R ? R.again : R.say.lines[0]!.text).not.toContain('我送你'); } }); });
describe('几样挨着时，提示认谁', () => {
  it('站在无目和渡石之间：先是人；任务要找渡石那边的东西，就先是它', () => {
    const s = make('qixia_town', false), w = s.objects.find((o) => o.def === 'wumu')!, st = s.objects.find((o) => o.kind === 'waypoint')!, P = s.player; let both = 0;
    for (let k = 0; k <= 10; k++) { P.x = w.x + ((st.x - w.x) * k) / 10; P.z = w.z + ((st.z - w.z) * k) / 10; const d = Math.hypot(w.x - P.x, w.z - P.z) - w.radius; if (d < 1.9) { both++; expect(s.atHand()?.label, String(k)).toBe('无目'); } } expect(both).toBeGreaterThan(5);
    P.x = (w.x + st.x) / 2; P.z = (w.z + st.z) / 2; const real = s.world.q.target; s.world.q.target = () => ({ x: st.x, z: st.z, what: 'use', id: st.id }); s.world.tracked = () => 'm1_1'; expect(s.atHand()?.id).toBe(st.id); s.world.q.target = real; P.x = st.x + 2.4; P.z = st.z + 1.5; expect(s.atHand()?.id).toBe(st.id);
  });
});
describe('友方标记', () => { it('护送的人算，召出来的帮手与敌人不算', () => { const s = make('qingming_road'); s.hero.quests = {}; const u = spawnUnit(s, { id: 'last_guard', name: '末班天兵', x: s.player.x + 2, z: s.player.z, hits: 70, speed: 3.6 } as Parameters<typeof spawnUnit>[1]), e = s.spawnMonster('heaven_remnant', s.player.x + 3, s.player.z, {}); expect(isWard(u)).toBe(true); expect(isWard(e)).toBe(false); expect(isWard(s.player)).toBe(false); }); });
