import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { hyp } from '../src/core/math';
import { DB } from '../src/data/registry';
import type { Actor } from '../src/sim/actor';
import { emptyIntent, type Intent } from '../src/sim/player';
import { deserialize, serialize } from '../src/sim/save';
import { DT, Sim } from '../src/sim/sim';
import { LANDING } from '../src/sim/world/landing';

/** 落地安全：续档、进区、传送、还魂，落点清净；不动手十秒不掉血；谁也没因此消失。 */
const WILD = [...DB.areas.values()].filter((a) => a.kind !== 'town' && a.id !== 'rift').map((a) => a.id), SEEDS = [1, 2, 3];
const foes = (s: Sim): Actor[] => s.actors.filter((a) => a.kind === 'monster' && !a.good && !a.dead);
const near = (s: Sim): string[] => foes(s).filter((a) => hyp(a.x - s.player.x, a.z - s.player.z) < LANDING.clear).map((a) => `${a.name}@${hyp(a.x - s.player.x, a.z - s.player.z).toFixed(1)}`);
const idle = (s: Sim, sec: number, it: () => Intent = emptyIntent): void => { for (let i = 0; i < sec / DT; i++) s.step(it()); };
/** 主线推进到本区那一步：任务怪、头目都在场。 */
function open(area: string, seed: number): Sim {
  const s = new Sim(new EventBus(), `land${seed}`); s.newHero('sword'); s.hero.level = 20; s.hero.seen['flag:asheng_saved'] = true;
  let hit = false; for (const q of [...DB.quests.values()].filter((q) => q.kind === 'main')) { const i = hit ? -1 : q.steps.findIndex((t) => t.area === area && (t.kind === 'boss' || (t.kind === 'kill' && t.tier))); if (i >= 0) { s.hero.quests[q.id] = { step: i, progress: 0, done: false }; hit = true; } else if (!hit) s.hero.quests[q.id] = { step: q.steps.length, progress: 0, done: true }; }
  s.world.save.seeds[area] = seed * 7919; s.enterArea(area); return s;
}
/** 最坏的落点：怪堆中央与精英脚下。 */
const crowds = (s: Sim): { x: number; z: number }[] => { const l = foes(s).filter((a) => !a.boss && s.world.reachable(a.x, a.z)), c = (a: Actor): number => l.filter((o) => hyp(o.x - a.x, o.z - a.z) < 10).length; const big = [...l].sort((a, b) => c(b) - c(a))[0], el = l.find((a) => a.elite); return [big, el].filter((a) => !!a).map((a) => ({ x: a.x, z: a.z })); };
const calm = (s: Sim, tag: string, bad: string[]): void => { const n = near(s); if (n.length) bad.push(`${tag} 落点旁有 ${n.join(' ')}`); const L = s.player.life; let low = L; for (let i = 0; i < 10 / DT; i++) { s.step(emptyIntent()); low = Math.min(low, s.player.life); } if (low < L - 1e-6) bad.push(`${tag} 不动掉血 ${(100 * (1 - low / L)).toFixed(0)}%`); };

describe('落地', () => {
  for (const area of WILD) it(`${DB.areas.get(area)!.name}：进区、续档、传送、还魂都不挨打，怪一只不少`, () => {
    const bad: string[] = [];
    for (const seed of SEEDS) {
      const s = open(area, seed), t = `${area}#${seed}`; calm(s, `${t} 进区`, bad); if (s.map.marker('waypoint')) { s.enterArea(area, undefined, 'waypoint'); calm(s, `${t} 传送`, bad); }
      const mine = foes(s), quest = [...s.world.q.runs.values()].flatMap((r) => [...r.units]), xp = s.hero.xp, ember = s.hero.ember, drops = s.drops.length;
      for (const [k, p] of [...crowds(s), ...s.map.markersOf('checkpoint').map((m) => ({ x: m.x, z: m.z + 1.5 })), ...(s.map.marker('boss') ? [s.map.marker('boss')!] : [])].entries()) {
        s.checkpoint = { x: p.x, z: p.z }; s.player.dead = true; s.respawn(); if (k < 2) calm(s, `${t} 还魂${k}`, bad); else { const n = near(s); if (n.length) bad.push(`${t} 还魂${k} 落点旁有 ${n.join(' ')}`); }
        const d = JSON.parse(JSON.stringify(serialize(s))) as ReturnType<typeof serialize>, l = new Sim(new EventBus(), 'load'); deserialize(l, d); l.world.save.cp = { area, x: p.x, z: p.z }; l.enterArea(area, d.areaSeed, 'cp'); if (k < 2) calm(l, `${t} 续档${k}`, bad); else { const n = near(l); if (n.length) bad.push(`${t} 续档${k} 落点旁有 ${n.join(' ')}`); }
      }
      for (const a of mine) if (a.dead || s.byId.get(a.id) !== a) bad.push(`${t} 少了 ${a.name}(${a.tier}) life${a.life.toFixed(0)} expire${(a.expire - s.time).toFixed(1)} owner${a.owner} units${quest.includes(a.id)} (${a.x.toFixed(0)},${a.z.toFixed(0)})`); for (const u of quest) expect(s.byId.get(u)?.dead).toBe(false); expect([s.hero.xp, s.hero.ember, s.drops.length]).toEqual([xp, ember, drops]);
      for (const a of foes(s)) if (!s.world.reachable(a.x, a.z) && !a.hidden) bad.push(`${t} ${a.name} 被挪到走不到的地方`);
    }
    expect(bad).toEqual([]);
  }, 600_000);

  it('烬渊：进渊、守渊者跟前还魂都不挨打', () => {
    const bad: string[] = []; for (let k = 1; k <= 4; k++) {
      const s = new Sim(new EventBus(), `rift${k}`); s.newHero('sword'); s.hero.level = 25; for (const q of DB.quests.values()) s.hero.quests[q.id] = { step: q.steps.length, progress: 0, done: true }; s.enterArea('qixia_town'); expect(s.world.startRift(1).ok).toBe(true); s.enterArea('rift', s.world.rf.run!.seed); calm(s, `渊${k} 进`, bad);
      s.debug.god = true; const go = emptyIntent(); go.moveX = 1; idle(s, 6, () => go); s.world.rf.run!.kills = 1e4; s.world.rf.kill(foes(s)[0]!); idle(s, 4); const b = s.byId.get(s.world.rf.run!.guardian)!; expect(b).toBeTruthy(); s.debug.god = false; b.life = b.maxLife * 0.6; s.checkpoint = { x: b.x, z: b.z }; s.player.dead = true; s.respawn(); calm(s, `渊${k} 还魂`, bad); expect(b.dead).toBe(false); expect(b.life / b.maxLife).toBeLessThan(0.61);
    } expect(bad).toEqual([]);
  }, 600_000);
});

describe('护体', () => {
  const boss = (): { s: Sim; b: Actor } => { const s = open('zhenhun_tomb', 1), k = s.map.marker('boss')!; s.checkpoint = { x: k.x, z: k.z + 6 }; s.player.dead = true; s.respawn(); return { s, b: foes(s).find((a) => a.boss)! }; };
  it('头目战重来：人没动它不动，人一动它才应战', () => {
    const { s, b } = boss(); const x = b.x, z = b.z; expect(b.life).toBe(b.maxLife); idle(s, 9); expect(b.ai!.mode).toBe('idle'); expect(b.action).toBeNull(); expect(hyp(b.x - x, b.z - z)).toBeLessThan(4);
    s.debug.god = true; for (let i = 0; i < 20 / DT && b.ai!.mode === 'idle'; i++) { const u = emptyIntent(), L = hyp(b.x - s.player.x, b.z - s.player.z); u.moveX = (b.x - s.player.x) / L; u.moveZ = (b.z - s.player.z) / L; s.step(u); } expect(b.ai!.mode).not.toBe('idle');
  });
  it('动手后再护一秒；挂着不动最多十秒', () => {
    const s = open('qingming_road', 2), P = s.player; idle(s, 3); expect(P.status('landing_ward')).toBeTruthy(); const go = emptyIntent(); go.pressed[0] = true; s.step(go); expect(s.guard).toBeNull(); idle(s, 0.8); expect(P.invuln).toBeGreaterThan(0); idle(s, 0.3); expect(P.invuln).toBeLessThanOrEqual(0); expect(P.status('landing_ward')).toBeFalsy();
    const t = open('qingming_road', 2); idle(t, 10.3); expect(t.guard).toBeNull(); expect(t.player.invuln).toBeLessThanOrEqual(0); expect(t.player.status('landing_ward')).toBeFalsy();
  });
  it('反复读档：开过的箱子还是空的，头目还在', () => {
    let s = open('zhenhun_tomb', 1); const all = s.objects.filter((o) => o.kind === 'chest'), c = all[0]!; expect(c).toBeTruthy(); s.interact(c.id);
    for (let i = 0; i < 2; i++) { const d = JSON.parse(JSON.stringify(serialize(s))) as ReturnType<typeof serialize>, l = new Sim(new EventBus(), 'again' + i); deserialize(l, d); l.enterArea('zhenhun_tomb', d.areaSeed, 'cp'); const left = l.objects.filter((o) => o.kind === 'chest'); expect(left.length).toBe(all.length - 1); expect(left.some((o) => hyp(o.x - c.x, o.z - c.z) < 1)).toBe(false); expect(foes(l).some((a) => a.boss)).toBe(true); s = l; }
    s.hero.playTime += 1000; const d = JSON.parse(JSON.stringify(serialize(s))) as ReturnType<typeof serialize>; s = new Sim(new EventBus(), 'later'); deserialize(s, d); s.enterArea('zhenhun_tomb'); expect(s.objects.filter((o) => o.kind === 'chest').length).toBe(all.length);
  });
});
