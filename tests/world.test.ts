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
  it('没有只容得下主角的窄口死角：凡站得下人的窄处，八个方向总有一个走得出去', () => {
    const R = 0.42, bad: string[] = []; let n = 0; for (const d of DB.areas.values()) for (const seed of [1, 470984208]) { const m = generateArea(d, seed), g = m.grid;
      for (let k = 0; k < g.sdf.length; k++) { const q = g.sdf[k]!; if (q < R || q > 0.5) continue; n++; const x = g.wx(k % g.cols), z = g.wz(Math.floor(k / g.cols)); let far = 0; for (let i = 0; i < 8 && far < 1.2; i++) { const a = (i / 8) * Math.PI * 2, p = { x, z }; for (let t = 0; t < 60 && far < 1.2; t++) { p.x += Math.sin(a) * 0.09; p.z += Math.cos(a) * 0.09; g.resolve(p, R); far = Math.hypot(p.x - x, p.z - z); } } if (far < 1.2) bad.push(`${d.id}#${seed} (${x},${z}) 只挪 ${far.toFixed(2)}`); } }
    expect(n).toBeGreaterThan(500); expect(bad).toEqual([]);
  });
  it('天宫圆台柱后：冲进去也走得出来', () => {
    const { s } = start('sword', 'qingming_road'); s.debug.noSpawn = true; s.enterArea('tiangong_ruin', 470984208); const p = s.player; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; p.teleport(3.94, -1.705); let far = 0; for (let t = 0; t < 90; t++) { const i = emptyIntent(); i.moveX = t < 20 ? Math.sin(a) : -0.6; i.moveZ = t < 20 ? Math.cos(a) : 0.8; s.step(i); far = Math.max(far, Math.hypot(p.x - 3.94, p.z + 1.7)); } expect(far, `推杆 ${k * 30}°`).toBeGreaterThan(2); }
  });
  it('雾与区域种子进存档，回来还是那张图', () => {
    const { s, run } = start(); s.debug.god = true; run(1); const seed = s.map.seed; const n = s.world.fog!.explored; expect(n).toBeGreaterThan(50); s.world.persist(); const d = JSON.parse(JSON.stringify(serialize(s))); const t = new Sim(new EventBus(), 9); deserialize(t, d); t.enterArea('qingming_road'); expect(t.map.seed).toBe(seed); expect(t.world.fog!.explored).toBeGreaterThanOrEqual(n);
  });
});
describe('往来', () => {
  it('回城引导后到镇，光门回原地', () => {
    const { s, run } = start(); s.hero.seen['area:qixia_town'] = true; s.debug.god = true; for (const a of s.actors) if (a.kind === 'monster') s.despawn(a); run(1); const p = { x: s.player.x, z: s.player.z }; const r = s.world.recall(); expect(r.ok, JSON.stringify(r)).toBe(true); run(3); expect(s.map.def.id).toBe('qixia_town'); const o = s.objects.find((q) => q.data === 'return'); expect(o).toBeTruthy(); s.world.interact(o!); run(0.2); expect(s.map.def.id).toBe('qingming_road'); expect(Math.hypot(s.player.x - p.x, s.player.z - p.z)).toBeLessThan(6);
  });
  it('回程门不挡路：落点去镇上每个人、渡石、祭坛和各出口，沿途按交互都碰不到它', () => {
    const { s, run } = start(); s.hero.seen['area:qixia_town'] = true; s.debug.god = true; for (const a of s.actors) if (a.kind === 'monster') s.despawn(a); run(1); s.world.recall(); run(3); expect(s.map.def.id).toBe('qixia_town');
    const P = { x: s.player.x, z: s.player.z }, gate = s.objects.find((o) => o.data === 'return')!, near = (x: number, z: number): number => Math.hypot(x - gate.x, z - gate.z); expect(gate).toBeTruthy();
    expect(Math.abs(gate.x - P.x)).toBeLessThan(6); expect(gate.z - P.z).toBeGreaterThan(-6); expect(gate.z - P.z).toBeLessThan(3.5); // 落地就在画面里
    const to = [...s.map.markersOf('npc').map((k) => ({ x: k.x, z: k.z, id: k.id, room: 4 })), ...s.objects.filter((o) => o.id !== gate.id && ['npc', 'waypoint', 'exit', 'custom'].includes(o.kind)).map((o) => ({ x: o.x, z: o.z, id: o.label || o.def, room: o.kind === 'exit' ? 3 : 4 }))];
    expect(to.length).toBeGreaterThan(10); s.refreshSolids();
    for (const t of to) { const path = [P, ...s.map.grid.findPath(P.x, P.z, t.x, t.z, 0.42, 400000)!]; let min = 99, hit = 0; for (let i = 1; i < path.length; i++) { const a = path[i - 1]!, b = path[i]!, n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2) || 1; for (let k = 0; k <= n; k++) { const x = a.x + ((b.x - a.x) * k) / n, z = a.z + ((b.z - a.z) * k) / n; min = Math.min(min, near(x, z)); if (s.nearestInteract(x, z, 3)?.id === gate.id) hit++; } } expect(min, `${t.id} 离门`).toBeGreaterThan(t.room); expect(hit, `${t.id} 误触`).toBe(0); }
  });
  it('镇民不挡路：落点去每个人、渡石和各出口，沿途 1.2 米内没有站着的人', () => {
    const { s, run } = start(); s.hero.seen['area:qixia_town'] = true; s.debug.god = true; for (const a of s.actors) if (a.kind === 'monster') s.despawn(a); run(1); s.world.recall(); run(3); expect(s.map.def.id).toBe('qixia_town'); s.refreshSolids();
    const g = s.map.grid, wp = s.map.marker('waypoint')!, st = s.map.marker('start')!, from = [{ id: '回城落点', x: s.player.x, z: s.player.z }, { id: '渡石', x: wp.x, z: wp.z }, { id: '南门', x: st.x, z: st.z }];
    // 闲逛的人走到离歇脚点 1.4 米就站住(walkTo)，歇脚点要把这段也让出来
    const npcs = s.map.markersOf('npc'), folk = [...npcs.map((k) => ({ id: k.id, x: k.x, z: k.z, room: 1.2 })), ...s.map.markersOf('stroll').map((k) => ({ id: k.id, ...g.nearest(k.x, k.z, 0.4, 5)!, room: 2.6 }))]; expect(folk.length).toBeGreaterThan(15);
    const to = [...npcs, ...s.objects.filter((o) => ['waypoint', 'exit', 'custom'].includes(o.kind)).map((o) => ({ id: o.label || o.def, x: o.x, z: o.z }))], bad: string[] = [];
    for (const o of from) for (const t of to) { if (Math.hypot(o.x - t.x, o.z - t.z) < 0.5) continue; const path = [o, ...g.findPath(o.x, o.z, t.x, t.z, 0.42, 400000)!]; for (const f of folk) { if (f.id === t.id) continue; let min = 99; for (let i = 1; i < path.length; i++) { const a = path[i - 1]!, b = path[i]!, dx = b.x - a.x, dz = b.z - a.z, k = Math.max(0, Math.min(1, ((f.x - a.x) * dx + (f.z - a.z) * dz) / (dx * dx + dz * dz || 1))); min = Math.min(min, Math.hypot(a.x + dx * k - f.x, a.z + dz * k - f.z)); } if (min < f.room) bad.push(`${o.id}→${t.id} 被 ${f.id} 挡住 ${min.toFixed(2)}`); } }
    expect(bad).toEqual([]);
  });
  it('挨打会打断回城', () => { const { s, run } = start(); s.hero.seen['area:qixia_town'] = true; run(0.5); s.world.recall(); run(0.3); expect(s.world.channeling).not.toBeNull(); s.player.vx = 0; run(0.1, () => { const i = emptyIntent(); i.moveX = 1; return i; }); expect(s.world.channeling).toBeNull(); });
  describe('按下回城就不会丢', () => {
    const ready = () => { const w = start(), { s, bus, run } = w; s.hero.seen['area:qixia_town'] = true; s.debug.god = true; run(0.5); for (const a of s.actors) if (a.kind === 'monster') s.despawn(a); const log: string[] = []; bus.on('portal', (e) => log.push(e.phase + (e.reason ? ':' + e.reason : ''))); const hold = (o: object) => () => Object.assign(emptyIntent(), { aimX: s.player.x, aimZ: s.player.z + 3 }, o); return { ...w, log, hold }; };
    const atk = { held: [true, false, false, false, false, false], pressed: [true, false, false, false, false, false] };
    it('出招中任意一帧按：收招后自动开始引导并回到镇上', () => { for (const k of [1, 4, 8, 14, 20]) { const { s, run, log, hold } = ready(); s.step(hold(atk)()); for (let i = 1; i < k; i++) s.step(hold({})()); expect(s.player.action, `第 ${k} 帧`).not.toBeNull(); expect(s.world.recall().ok).toBe(true); expect(log).toEqual(['wait']); run(0.8); expect(log).toEqual(['wait', 'channel']); run(2.6); expect(s.map.def.id).toBe('qixia_town'); } });
    it('顿帧中按', () => { const { s, run, log } = ready(); s.player.hitstop = 8; s.world.recall(); run(0.4); expect(log).toEqual(['wait', 'channel']); });
    it('按住主攻时按：松手即引导；一直不松，1.5 秒后作废并说明', () => { const a = ready(); a.run(0.3, a.hold(atk)); a.s.world.recall(); a.run(0.6, a.hold(atk)); expect(a.log).toEqual(['wait']); a.run(0.8); expect(a.log).toEqual(['wait', 'channel']); const b = ready(); b.run(0.3, b.hold(atk)); b.s.world.recall(); b.run(1.7, b.hold(atk)); expect(b.log).toEqual(['wait', 'cancel:busy']); expect(b.s.world.recall().ok).toBe(true); });
    it('按住移动时按：站住即引导，不站住则作废', () => { const a = ready(); a.run(0.3, a.hold({ moveX: 1 })); a.s.world.recall(); a.run(0.5, a.hold({ moveX: 1 })); a.run(0.3); expect(a.log).toEqual(['wait', 'channel']); a.run(0.5, a.hold({ moveX: -1 })); expect(a.log.at(-1)).toBe('cancel:move'); const b = ready(); b.run(0.3, b.hold({ moveX: 1 })); b.s.world.recall(); b.run(1.7, b.hold({ moveX: 1 })); expect(b.log).toEqual(['wait', 'cancel:busy']); });
    it('引导中挨打、出招会打断并带原因', () => { const a = ready(); a.s.world.recall(); a.run(0.3); a.s.player.hurtT = 0; a.run(0.05); expect(a.log).toEqual(['channel', 'cancel:hurt']); const b = ready(); b.s.world.recall(); b.run(0.3); b.run(0.1, b.hold(atk)); expect(b.log).toEqual(['channel', 'cancel:cast']); });
  });
});
describe('主线与烬渊', () => {
  it('正对着任意镇民走，一秒内绕过去：键盘八向、手柄任意角、点地移动', () => {
    const { s } = start(); ['m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2', 'm2_3', 'm3_1', 'm3_2', 'm3_3', 'm3_home'].forEach((q) => { s.hero.quests[q] = { step: 99, progress: 0, done: true }; }); s.enterArea('qixia_town'); for (let i = 0; i < 300; i++) s.step(emptyIntent()); const p = s.player, g = s.map.grid, folk = s.actors.filter((a) => a.good && a !== p), bad: string[] = [], met = new Set<number>(); let n = 0; expect(folk.length).toBeGreaterThan(5);
    for (const f of folk) for (let k = 0; k < 16; k++) for (const how of k % 2 ? ['手柄', '点地'] : ['键盘', '手柄', '点地']) {
      const a = (k / 16) * Math.PI * 2, ux = Math.sin(a), uz = Math.cos(a), x0 = f.x - ux * 1.1, z0 = f.z - uz * 1.1, x1 = f.x + ux * 1.4, z1 = f.z + uz * 1.4, clear = (d: number): boolean => g.clear(x0 + uz * d, z0 - ux * d, x1 + uz * d, z1 - ux * d, 0.43) && !s.objects.some((o) => o.kind !== 'npc' && o.radius && Math.hypot(o.x - f.x, o.z - f.z) < o.radius + 1.3) && !folk.some((q) => q !== f && Math.hypot(q.x - f.x, q.z - f.z) < 3);
      if (!clear(0) || !(clear(0.9) || clear(-0.9))) continue; n++; met.add(f.id); p.teleport(x0, z0); p.vx = p.vz = 0; s.control.reset(); let ok = false; const fx = f.x, fz = f.z;
      for (let t = 0; t < 60 && !ok; t++) { const i = emptyIntent(); if (how === '点地') { i.smart = t < 4; i.smartPressed = t === 0; i.aimX = x1; i.aimZ = z1; } else { i.moveX = ux; i.moveZ = uz; } s.step(i); ok = (p.x - fx) * ux + (p.z - fz) * uz > 0.8; } if (!ok) bad.push(`${f.defId}(${f.x.toFixed(1)},${f.z.toFixed(1)}) ${Math.round(a * 57.3)}° ${how} 停在前方 ${((p.x - fx) * ux + (p.z - fz) * uz).toFixed(2)} 侧 ${((p.x - fx) * uz - (p.z - fz) * ux).toFixed(2)}`);
    }
    expect(n).toBeGreaterThan(60); expect(met.size).toBeGreaterThan(6); expect(bad).toEqual([]);
  });
  it('敌人不让路：正对着重甲走，不会从身边滑过去', () => {
    const { s, run } = start(); s.debug.freezeAI = true; for (const a of s.actors) if (a.kind === 'monster') s.despawn(a); const p = s.player, g = s.map.grid; let dir = 0; for (let a = 0; a < 6.28; a += 0.2) if (g.clear(p.x, p.z, p.x + Math.sin(a) * 6, p.z + Math.cos(a) * 6, 1.6)) { dir = a; break; } const ux = Math.sin(dir), uz = Math.cos(dir), z0 = p.z, x0 = p.x, m = s.spawnMonster('heaven_colossus', x0 + ux * 2, z0 + uz * 2);
    run(1, () => { const i = emptyIntent(); i.moveX = ux; i.moveZ = uz; return i; }); expect(Math.abs((p.x - m.x) * uz - (p.z - m.z) * ux)).toBeLessThan(0.2);
  });
  it('箱子祭坛正挡在路上时，走路的人会自己绕开', () => {
    const { s, run } = start(); s.debug.god = true; for (const a of s.actors) if (a.kind === 'monster') s.despawn(a); s.objects = []; const p = s.player, g = s.map.grid; let dir = 0; for (let a = 0; a < 6.28; a += 0.2) if (g.clear(p.x, p.z, p.x + Math.sin(a) * 6, p.z + Math.cos(a) * 6, 1.6)) { dir = a; break; }
    const ux = Math.sin(dir), uz = Math.cos(dir), x0 = p.x, z0 = p.z; addObject(s, { kind: 'chest', def: 'chest', x: x0 + ux * 2, z: z0 + uz * 2, radius: 0.7, label: '' }); run(1.6, () => { const i = emptyIntent(); i.moveX = ux; i.moveZ = uz; return i; }); expect((p.x - x0) * ux + (p.z - z0) * uz).toBeGreaterThan(4);
  });
  it('机器人能从新档打通青冥山道并推进到下一卷', () => { const { s, run } = start(); s.debug.god = true; const b = new StoryBot(); for (let k = 0; k < 60 && !s.hero.quests.m1_1?.done; k++) run(15, () => b.next(s)); expect(s.hero.quests.m1_1?.done).toBe(true); expect(s.hero.level).toBeGreaterThan(5); });
  it('烬渊：杀满进度出守关者，倒下后留箱与出口', () => { const { s, run } = start('sword', 'qixia_town'); s.debug.god = true; run(0.1); const r = s.world.startRift(1); if (!r.ok) { for (const id of ['m1_1', 'm1_2', 'm1_3']) s.hero.quests[id] = { step: 99, progress: 0, done: true }; expect(s.world.startRift(1).ok).toBe(true); } const b = new StoryBot(); b.wantRift = true; const n = s.hero.stats.rifts ?? 0; for (let k = 0; k < 40 && (s.hero.stats.rifts ?? 0) === n; k++) run(15, () => b.next(s)); expect(s.hero.stats.rifts ?? 0).toBe(n + 1); });
});
