import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import { StoryBot } from '../src/sim/bot';
import type { Ctx } from '../src/sim/actor';
import { runEffects } from '../src/sim/effects';
import { emptyIntent } from '../src/sim/player';
import { deserialize, serialize } from '../src/sim/save';
import { Sim } from '../src/sim/sim';

/** 日常 2 个种子；发版前 npm run test:guide 跑满 10 个。 */
const SEEDS = Number(process.env.GUIDE_SEEDS ?? 2);
const start = (seed: string, area: string, quest: string, step: number): Sim => {
  const s = new Sim(new EventBus(), seed); s.newHero('sword'); s.debug.god = true; const Q = s.hero.quests;
  // 其余任务一律算作已了结，只留被测这一条
  for (const q of DB.quests.values()) Q[q.id] = { step: q.steps.length, progress: 0, done: true }; Q[quest] = { step, progress: 0, done: false };
  s.hero.seen['flag:asheng_saved'] = true; s.enterArea(area); return s;
};
/** 主角能否走到：独立于实现再算一遍连通。 */
const flood = (s: Sim): ((x: number, z: number) => boolean) => { const g = s.map.grid, R = 0.4, q = g.nearest(s.player.x, s.player.z, R)!, seen = new Uint8Array(g.cols * g.rows), st = [g.cz(q.z) * g.cols + g.cx(q.x)]; seen[st[0]!] = 1; while (st.length) { const k = st.pop()!; for (const d of [1, -1, g.cols, -g.cols]) { const n = k + d; if (n >= 0 && n < seen.length && !seen[n] && g.sdf[n]! >= R) { seen[n] = 1; st.push(n); } } } return (x, z) => !!seen[g.cz(z) * g.cols + g.cx(x)]; };

describe('任务指路', () => {
  it('任务表已载入', () => expect(DB.quests.size).toBeGreaterThan(12));
  for (const q of DB.quests.values()) it(`${q.id} 每一步都有走得到的去处`, () => {
    const bad: string[] = [];
    q.steps.forEach((st, i) => {
      const area = st.kind === 'event' ? 'qixia_town' : st.kind === 'reach' ? (st.target === 'zhenhun_tomb' ? 'huangci_village' : 'qixia_town') : st.area!;
      for (let k = 0; k < SEEDS; k++) for (const from of k ? [area] : area !== 'qixia_town' ? [area, 'qixia_town'] : [area, 'gumu_nest', 'duantian_ridge'].filter((x) => st.kind !== 'reach' || x !== st.target)) {
        const s = start(`g${k}`, from, q.id, i), w = `${q.id}#${i} ${st.kind}@${from} 种子${k}`; for (let n = 0; n < 3; n++) s.step(emptyIntent()); if (s.hero.quests[q.id]!.step !== i) { bad.push(w + ' 自己跳了步'); continue; }
        const l = s.world.guides(); if (l.length !== 1) { bad.push(`${w} 有 ${l.length} 条`); continue; } const g = l[0]!; if (from !== area && !g.next?.name) bad.push(w + ' 没有下一跳'); if ((st.kind === 'talk' || st.kind === 'choice') && g.kind !== (from === area ? 'npc' : 'exit')) bad.push(w + ' 没指到人'); if (g.kind === 'search' && !g.r) bad.push(w + ' 搜寻没有圈'); const walk = flood(s); if (!walk(g.near.x, g.near.z)) bad.push(w + ' 准确位置走不到'); if (!g.label) bad.push(w + ' 没名字');
        if (from !== area && g.what !== 'exit') bad.push(`${w} 没指出口`); if (g.what === 'exit' && !s.objects.some((o) => (o.kind === 'exit' || o.kind === 'waypoint') && Math.hypot(o.x - g.x, o.z - g.z) < 6)) bad.push(w + ' 出口落空');
        if (!walk(g.x, g.z)) bad.push(`${w} 走不到 ${g.label}(${g.x.toFixed(0)},${g.z.toFixed(0)})`);
      }
    });
    expect(bad).toEqual([]);
  }, 60_000 + SEEDS * 30_000);

  /**
   * 判定：
   * 来回跳 = 改指别处之后，那一处还没办完(没点开、没打死)，又指回先前放下的。路上顺手办完近处的再指回原来那处，不算。
   * 绕路 = 从起步(或办完上一处)到办成下一处，走的路超过起步时到所指之处实际路程的一成再加 6 米。中途改指只该更近，所以改不改指都用这一条。
   * 每条任务、每个种子各算一条用例：哪个种子坏了一眼看得出，也不会因机器忙整条超时。
   */
  describe('跟着标记走就到得了：不在两处之间来回跳，也不多绕路', () => {
    let bad: string[] = []; const walkTo = (s: Sim, w: string): void => {
      const G = s.map.grid, P = s.player, left = new Set<number>(); let was = -1, len = 0, cap = -1, got = 0;
      const pathTo = (x: number, z: number) => G.findPath(P.x, P.z, x, z, 0.5, 400000)?.filter((p) => Math.hypot(p.x - P.x, p.z - P.z) > 0.3) ?? [], open = (id: number): boolean => { const o = s.objects.find((k) => k.id === id), m = s.byId.get(id); return o ? !o.used : !!m && !m.dead; };
      for (let n = 0; n < 1500; n++) {
        s.flow.compute(P.x, P.z); const g = s.world.guides()[0]!; if (!g.id && g.what === 'kill') return; // 没有现成的怪：指前头一段路，实机走着走着就补来
        if (g.id !== was) { if (!open(was)) left.clear(); else { left.add(was); if (left.has(g.id)) { bad.push(`${w} ${was} 还没办完又指回 ${g.id}，人在 ${P.x.toFixed(0)},${P.z.toFixed(0)}`); return; } } was = g.id; }
        if (cap < 0) { let d = 0, x = P.x, z = P.z; for (const p of [...pathTo(g.near.x, g.near.z), g.near]) { d += Math.hypot(p.x - x, p.z - z); x = p.x; z = p.z; } len = 0; cap = d * 1.1 + 6; }
        if (len > cap) { bad.push(`${w} 走了 ${len.toFixed(0)} 米还没到，本该 ${cap.toFixed(0)} 米内，人在 ${P.x.toFixed(0)},${P.z.toFixed(0)}，指着 ${was}`); return; }
        if (Math.hypot(g.near.x - P.x, g.near.z - P.z) < 1.5) { const o = s.objects.find((k) => k.id === g.id), m = s.byId.get(g.id); if (++got > 5 || !o && !m) return; if (o) o.used = true; if (m) m.dead = true; if (s.world.guides()[0]!.id === g.id) return; cap = -1; continue; }
        const to = pathTo(g.near.x, g.near.z)[0]; if (!to) { bad.push(w + ' 没有路'); return; } const d = Math.hypot(to.x - P.x, to.z - P.z), k = Math.min(1, 1.2 / d); len += d * k; P.teleport(P.x + (to.x - P.x) * k, P.z + (to.z - P.z) * k);
      } bad.push(w + ' 走不完');
    };
    for (const q of DB.quests.values()) { const steps = q.steps.flatMap((st, i) => (st.area && st.area !== 'qixia_town' && /^(interact|collect|kill|track|boss)$/.test(st.kind) ? [[st.area, i] as const] : []));
      if (steps.length) for (let k = 0; k < SEEDS + 1; k++) it(`${q.id} 种子${k}`, () => { bad = []; for (const [area, i] of steps) { const s = start(`w${k}`, area, q.id, i); s.step(emptyIntent()); if (s.hero.quests[q.id]!.step === i) walkTo(s, `${q.id}#${i} 种子${k}`); } expect(bad).toEqual([]); }); }
    // 真卡住过的两张图：荒祠村敲门，来回跳了一百多分钟
    for (const [seed, from] of [[415054085, [[5, 0.5], [10, -2.8]]], [935199665, []]] as [number, [number, number][]][]) it(`荒祠村敲门 ${seed}`, () => { bad = []; const s = new Sim(new EventBus(), 'door'); s.newHero('sword'); for (const q of DB.quests.values()) if (q.id !== 'm1_2') s.hero.quests[q.id] = { step: q.steps.length, progress: 0, done: true }; s.hero.quests.m1_2 = { step: 0, progress: 0, done: false }; s.enterArea('huangci_village', seed); s.step(emptyIntent()); for (const [x, z] of [...from, [s.player.x, s.player.z] as const]) { s.player.teleport(x, z); walkTo(s, `荒祠村 ${seed}`); } expect(bad).toEqual([]); });
  });

  it('瞬移不会落进竹障封着的密室', () => {
    const s = new Sim(new EventBus(), 'vault'); s.newHero('talisman'); s.debug.god = true; s.enterArea('xuezhu_sea', 529609005); s.step(emptyIntent()); const p = s.player, walk = flood(s), g = s.map.grid, cx: Ctx = { src: p, skill: 'ta_blink', tags: [], x: 0, z: 0, dir: 0, aimX: 0, aimZ: 0, mult: 1, size: 1, depth: 1, gain: 0, gained: { n: 0 } }; expect(walk(22.8, 41)).toBe(false); expect(g.free(22.8, 41, p.radius)).toBe(true);
    p.teleport(20.84, 32.78); runEffects(s, [{ kind: 'blink', range: 8.5 }], { ...cx, aimX: 22.8, aimZ: 41 }); expect(walk(p.x, p.z)).toBe(true);
    // 已经在里头的，照样瞬移得出来
    p.teleport(22.8, 41); s.flow.compute(p.x, p.z); runEffects(s, [{ kind: 'blink', range: 8.5 }], { ...cx, aimX: 20.84, aimZ: 32.78 }); expect(walk(p.x, p.z)).toBe(true);
  });

  it('各区的怪、箱子、祭坛、引魂灯都从起点走得到，没有压在竹障底下的；竹障后头的箱子砍开就到', () => {
    const bad: string[] = [], all = Object.fromEntries([...DB.quests.values()].map((q) => [q.id, { step: q.steps.length, progress: 0, done: true }]));
    for (const a of DB.areas.values()) if (a.kind !== 'town' && a.id !== 'rift') for (let k = 1; k <= SEEDS + 3; k++) {
      const s = new Sim(new EventBus(), `land${k}`); s.newHero('sword'); s.hero.level = 20; s.hero.quests = structuredClone(all); s.enterArea(a.id, k * 7919); const walk = flood(s), g = s.map.grid, by = (x: number, z: number, r: number): boolean => { for (let u = -r; u <= r; u += 0.5) for (let v = -r; v <= r; v += 0.5) if (Math.hypot(u, v) <= r && walk(x + u, z + v)) return true; return false; };
      for (const m of s.actors) if (m.kind === 'monster' && (!by(m.x, m.z, 0.5) || g.dist(m.x, m.z) < m.radius - 0.11)) bad.push(`${a.id}#${k} ${m.name} (${m.x.toFixed(1)},${m.z.toFixed(1)}) 离边 ${g.dist(m.x, m.z).toFixed(2)}`);
      for (const undo of s.map.walls?.values() ?? []) for (const [i, v] of undo) g.sdf[i] = v; const open = flood(s), to = (x: number, z: number): boolean => { for (let u = -2; u <= 2; u += 0.5) for (let v = -2; v <= 2; v += 0.5) if (Math.hypot(u, v) <= 2 && open(x + u, z + v)) return true; return false; };
      for (const o of s.objects) if (/^(chest|shrine|checkpoint|lore|exit|waypoint)$/.test(o.kind) && !to(o.x, o.z)) bad.push(`${a.id}#${k} ${o.label || o.kind} (${o.x.toFixed(1)},${o.z.toFixed(1)})`);
    }
    expect(bad).toEqual([]);
  }, 60_000 + SEEDS * 30_000);

  it('灯笼从脚下排到小满跟前：下一盏总在前头不远，走近自动拾起', () => {
    for (let k = 0; k < SEEDS; k++) {
      const s = start(`l${k}`, 'qingming_road', 'm1_1', 0), b = s.world.q.runs.get('m1_1')!.home; s.player.teleport(b.x, b.z); /* 放倒那伙山贼，人就站在他们堵路的地方 */ s.world.q.advance(DB.quests.get('m1_1')!); const n = DB.quests.get('m1_1')!.steps[1]!.count!; let px = s.player.x, pz = s.player.z;
      for (let i = 0; i < n; i++) { const g = s.world.guides()[0]!; expect(g.what).toBe('use'); expect(Math.hypot(g.x - px, g.z - pz)).toBeLessThan(26); const on = s.objects.filter((o) => o.data.startsWith('q:m1_1')); expect(on.length).toBe(n - i); expect(on.filter((o) => o.life > 0).length).toBe(1); s.player.teleport(px = g.x, pz = g.z); s.world.q.tick(1 / 60); }
      expect(s.hero.quests.m1_1!.step).toBe(2); const m = s.world.guides()[0]!; expect(m.what).toBe('talk'); expect(Math.hypot(m.x - px, m.z - pz)).toBeLessThan(12);
    }
  }, 60_000 + SEEDS * 6_000);
});

it('主线打完：任务栏接着指向烬渊下一层，进渊、守渊、出渊都有去处', () => {
  const s = new Sim(new EventBus(), 'after'), W = s.world; s.newHero('sword'); s.debug.god = true; for (const q of DB.quests.values()) if (q.id !== 'm3_4' && q.id !== 'm3_5') s.hero.quests[q.id] = { step: q.steps.length, progress: 0, done: true };
  s.hero.quests.m3_4 = { step: 1, progress: 0, done: false }; let exit: string | null = null; s.onExit = (a) => { exit = a; }; s.enterArea('qixia_town'); // step 1：旧存档停在已删掉的步骤
  const now = () => ({ q: W.quests().find((q) => q.def.id === W.tracked())!, g: W.guides().find((g) => g.tracked)! }), run = (ok: () => boolean) => { for (let i = 0; i < 60 * 60 && !ok(); i++) s.step(emptyIntent()); expect(ok()).toBe(true); };
  for (const layer of [1, 5]) { // 秒过第一层，直下到第五层门口
    let v = now(); expect(v.q.def.id).toBe(layer === 1 ? 'm3_4' : 'm3_5'); expect(v.q.text).toContain(`第${layer}层`); expect(v.g.what).toBe('use'); expect(s.objects.find((o) => o.id === v.g.id)?.data).toBe('rift');
    expect(W.startRift(layer).ok).toBe(true); run(() => exit === 'rift'); exit = null; s.enterArea('rift', W.rf.run!.seed); v = now(); expect(v.g.kind).toBe('kill'); expect(W.rift().running?.text).toContain('守渊者');
    W.rf.run!.kills = 1e4; W.rf.kill(s.actors.find((a) => a.kind === 'monster' && !a.dead)!); run(() => !!W.rf.run!.guardian); v = now(); expect(v.g.kind).toBe('boss'); expect(v.g.id).toBe(W.rf.run!.guardian);
    W.rf.kill(s.byId.get(W.rf.run!.guardian)!); v = now(); expect(v.g.kind).toBe('exit'); expect(v.q.text).toContain('光门'); s.enterArea('qixia_town');
  }
});

it('进渊还没切图、打到一半回镇、打到一半存档再读：任务栏照常能读', () => {
  const s = new Sim(new EventBus(), 'half'), W = s.world; s.newHero('sword'); s.debug.god = true; for (const q of DB.quests.values()) if (q.id !== 'm3_4' && q.id !== 'm3_5') s.hero.quests[q.id] = { step: q.steps.length, progress: 0, done: true };
  s.enterArea('qixia_town'); const read = () => { expect(W.rift().running?.layer).toBe(1); expect(W.quests().find((q) => q.def.id === 'm3_4')!.text).toContain('第1层'); expect(W.guides().find((g) => g.tracked)!.what).toBe('use'); };
  expect(W.startRift(1).ok).toBe(true); read(); s.enterArea('rift', W.rf.run!.seed); expect(W.rift().running?.text).toContain('守渊者'); s.enterArea('qixia_town'); read();
  // 渊内存档：读档后人在镇上，这一趟作废，任务栏仍指祭坛，能重新进
  s.enterArea('rift', W.rf.run!.seed); const d = JSON.parse(JSON.stringify(serialize(s))) as ReturnType<typeof serialize>, t = new Sim(new EventBus(), 'half2'), V = t.world; deserialize(t, d); expect(t.hero.area).toBe('qixia_town'); t.enterArea(t.hero.area, d.areaSeed, 'cp');
  expect(V.rift().running).toBeNull(); expect(V.quests().find((q) => q.def.id === 'm3_4')!.text).toContain('第1层'); expect(V.guides().find((g) => g.tracked)!.what).toBe('use'); expect(V.startRift(1).ok).toBe(true); expect(V.rift().running?.layer).toBe(1); expect(() => V.quests()).not.toThrow();
});

/** 机器人只读 guides() 走完三幕：标记断一帧、指错一处都过不去。 */
it('三幕主线从头到尾，任一时刻都有目标，只跟标记能通关', () => {
  const s = new Sim(new EventBus(), 'guide_run'), bot = new StoryBot(), lost = new Set<string>(); let exit: [string, string | undefined] | null = null, held = 0; s.newHero('sword'); s.debug.god = true; s.onExit = (a, p) => { exit = [a, p]; }; s.enterArea('qingming_road');
  for (let i = 0; i < 60 * 60 * 90 && !s.hero.quests.m3_3?.done; i++) {
    s.step(bot.next(s)); if (exit) { const [a, p]: [string, string | undefined] = exit; exit = null; s.enterArea(a, undefined, p); }
    const id = s.world.tracked(), k = `${id}#${s.hero.quests[id ?? '']?.step}@${s.map.def.id}`, g = s.world.guides().find((x) => x.tracked); if (!g || !Number.isFinite(g.x + g.z + g.near.x) || !g.label) lost.add(k);
    // 打斗不是这里要测的：近身的怪一碰就倒
    if (i % 20 === 0) for (const a of s.enemiesIn(s.player, s.player.x, s.player.z, 10)) a.life = Math.min(a.life, 1); held = i;
  }
  expect([...lost]).toEqual([]); expect(s.hero.quests.m3_3?.done, `停在 ${JSON.stringify(s.hero.quests)} @${s.map.def.id} ${(held / 3600).toFixed(0)} 分`).toBe(true);
}, 300_000);
