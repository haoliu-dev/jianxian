import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { StoryBot } from '../src/sim/bot';
import { DT, Sim } from '../src/sim/sim';
import { emptyIntent } from '../src/sim/player';
import { deserialize, serialize } from '../src/sim/save';
import { addObject } from '../src/sim/world/spawn';
import { generateArea } from '../src/world';

/** 新开一局；切区请求由返回的 pump 处理（代替 Game 的加载流程）。 */
function start(cls: 'sword' | 'monk' | 'talisman' = 'sword', area = 'qingming_road') {
  const bus = new EventBus(), s = new Sim(bus, 'world-test'); s.newHero(cls); let exit: [string, string | undefined] | null = null; s.onExit = (a, at) => { exit = [a, at]; }; s.enterArea(area);
  const run = (sec: number, next = () => emptyIntent()): void => { for (let i = 0; i < sec / DT; i++) { s.step(next()); if (exit) { const [a, p] = exit; exit = null; s.enterArea(a, undefined, p); } } };
  return { s, bus, run };
}
const AREAS = ['qixia_town', 'qingming_road', 'huangci_village', 'zhenhun_tomb'];

describe('区域', () => {
  for (const id of AREAS) it(`${id} 五个种子：关键标记都可达`, () => {
    for (let seed = 1; seed <= 5; seed++) { const m = generateArea(DB.areas.get(id)!, seed), s = m.marker('start')!, f = m.grid.nearest(s.x, s.z, 0.4, 6)!; const seen = new Uint8Array(m.grid.walk.length), G = m.grid, st = [G.cz(f.z) * G.cols + G.cx(f.x)]; seen[st[0]!] = 1; while (st.length) { const k = st.pop()!; for (const d of [1, -1, G.cols, -G.cols]) { const q = k + d; if (q >= 0 && q < seen.length && !seen[q] && G.walk[q]) { seen[q] = 1; st.push(q); } } }
      const exits = new Set(m.def.exits.map((e) => e.at)); for (const k of m.markers) if (['end', 'boss', 'chest', 'shrine', 'event', 'waypoint', 'npc'].includes(k.kind) || exits.has(k.id)) { const n = G.nearest(k.x, k.z, 0.3, 9); expect(n && seen[G.cz(n.z) * G.cols + G.cx(n.x)], `${id}#${seed} ${k.id}`).toBeTruthy(); } }
  });
  it('雾与区域种子进存档，回来还是那张图', () => {
    const { s, run } = start(); s.debug.god = true; run(1); const seed = s.map.seed; const n = s.world.fog!.explored; expect(n).toBeGreaterThan(50); s.world.persist(); const d = JSON.parse(JSON.stringify(serialize(s))); const t = new Sim(new EventBus(), 9); deserialize(t, d); t.enterArea('qingming_road'); expect(t.map.seed).toBe(seed); expect(t.world.fog!.explored).toBeGreaterThanOrEqual(n);
  });
});
describe('往来', () => {
  it('回城引导后到镇，光门回原地', () => {
    const { s, run } = start(); s.hero.seen['area:qixia_town'] = true; s.debug.god = true; for (const a of s.actors) if (a.kind === 'monster') s.despawn(a); run(1); const p = { x: s.player.x, z: s.player.z }; const r = s.world.recall(); expect(r.ok, JSON.stringify(r)).toBe(true); run(3); expect(s.map.def.id).toBe('qixia_town'); const o = s.objects.find((q) => q.data === 'return'); expect(o).toBeTruthy(); s.world.interact(o!); run(0.2); expect(s.map.def.id).toBe('qingming_road'); expect(Math.hypot(s.player.x - p.x, s.player.z - p.z)).toBeLessThan(6);
  });
  it('挨打会打断回城', () => { const { s, run } = start(); s.hero.seen['area:qixia_town'] = true; run(0.5); s.world.recall(); run(0.3); expect(s.world.channeling).not.toBeNull(); s.player.vx = 0; run(0.1, () => { const i = emptyIntent(); i.moveX = 1; return i; }); expect(s.world.channeling).toBeNull(); });
});
describe('主线与烬渊', () => {
  it('箱子祭坛正挡在路上时，走路的人会自己绕开', () => {
    const { s, run } = start(); s.debug.god = true; for (const a of s.actors) if (a.kind === 'monster') s.despawn(a); s.objects = []; const p = s.player, g = s.map.grid; let dir = 0; for (let a = 0; a < 6.28; a += 0.2) if (g.clear(p.x, p.z, p.x + Math.sin(a) * 6, p.z + Math.cos(a) * 6, 1.6)) { dir = a; break; }
    const ux = Math.sin(dir), uz = Math.cos(dir), x0 = p.x, z0 = p.z; addObject(s, { kind: 'chest', def: 'chest', x: x0 + ux * 2, z: z0 + uz * 2, radius: 0.7, label: '' }); run(1.6, () => { const i = emptyIntent(); i.moveX = ux; i.moveZ = uz; return i; }); expect((p.x - x0) * ux + (p.z - z0) * uz).toBeGreaterThan(4);
  });
  it('机器人能从新档打通青冥山道并推进到下一卷', () => { const { s, run } = start(); s.debug.god = true; const b = new StoryBot(); for (let k = 0; k < 60 && !s.hero.quests.m1_1?.done; k++) run(15, () => b.next(s)); expect(s.hero.quests.m1_1?.done).toBe(true); expect(s.hero.level).toBeGreaterThan(5); });
  it('烬渊：杀满进度出守关者，倒下后留箱与出口', () => { const { s, run } = start('sword', 'qixia_town'); s.debug.god = true; run(0.1); const r = s.world.startRift(1); if (!r.ok) { for (const id of ['m1_1', 'm1_2', 'm1_3']) s.hero.quests[id] = { step: 99, progress: 0, done: true }; expect(s.world.startRift(1).ok).toBe(true); } const b = new StoryBot(); b.wantRift = true; const n = s.hero.stats.rifts ?? 0; for (let k = 0; k < 40 && (s.hero.stats.rifts ?? 0) === n; k++) run(15, () => b.next(s)); expect(s.hero.stats.rifts ?? 0).toBe(n + 1); });
});
