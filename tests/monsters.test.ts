import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import type { Tier } from '../src/core/events';
import { packsOf } from '../src/data/packs';
import { Sim } from '../src/sim/sim';
import { emptyIntent } from '../src/sim/player';
import { castMonster } from '../src/sim/ai';
import { grantXp } from '../src/sim/hero';
import { damage, strike, type DmgInfo } from '../src/sim/combat';
import { react, unbrace } from '../src/sim/impact';
import { runEffects } from '../src/sim/effects';
import { makeCtx } from '../src/sim/actions';
import { behaviors } from '../src/sim/behaviors/sword';
import type { Actor } from '../src/sim/actor';
import { generateArea } from '../src/world';
import { guardOf, spawnGuard } from '../src/sim/world/guardian';

const make = () => { const bus = new EventBus(), sim = new Sim(bus, 5); sim.debug.noSpawn = true; sim.newHero('sword'); sim.enterArea('qingming_road', 5); sim.debug.god = true; return { bus, sim }; };
const run = (sim: Sim, s: number): void => { for (let i = 0; i < s * 60; i++) sim.step(emptyIntent()); };
const put = (sim: Sim, id: string, d = 5, o: { tier?: Tier; affixes?: string[]; pack?: number; dx?: number } = {}): Actor => { const { dx = 0, ...q } = o; const g = sim.map.grid.nearest(sim.player.x + dx, sim.player.z + d, 0.6, 9)!; const a = sim.spawnMonster(id, g.x, g.z, { pack: 77, ...q }); a.hidden = false; a.ai!.mode = 'chase'; return a; };
const info = (a: Actor, o: Partial<DmgInfo> = {}): DmgInfo => ({ skill: 'x', crit: false, element: 'physical', weight: 'medium', dir: 0, x: a.x, z: a.z, dot: false, blocked: false, combo: 0, byPlayer: true, depth: 0, ...o });
const hurt = (sim: Sim, a: Actor, n: number): void => damage(sim, sim.player, a, n, info(a), 0);
const kill = (sim: Sim, a: Actor, dir = 0): void => sim.kill(a, sim.player, info(a, { dir }), 0, 0);
const skill = (a: Actor, id: string) => a.def!.skills.find((s) => s.id === id)!;
const ACT1 = ['bandit_blade', 'weasel_spirit', 'mushroom_spirit', 'boar_brute', 'paper_doll', 'lantern_spirit', 'terracotta_guard', 'stone_guardian'];

const ACT2 = ['bamboo_fiend', 'snake_archer', 'gold_toad', 'crab_general', 'moth_spirit', 'koi_spirit'];

describe('幕二敌人', () => {
  const still = (a: Actor): Actor => { a.stats.setBase('moveSpeed', 0); a.ai!.cds.fill(99); return a; };
  it('竹妖倒下像多米诺，一棵砸一棵', () => { const { sim } = make(); const l = [0, 4, 8].map((d) => still(put(sim, 'bamboo_fiend', 5))).map((a, i) => { a.x = sim.player.x; a.z = sim.player.z + 5 + i * 3; return a; }); run(sim, 0.05); kill(sim, l[0]!, 0); run(sim, 1.6); expect(l.map((a) => a.dead)).toEqual([true, true, true]); expect(sim.player.life).toBe(sim.player.maxLife); });
  it('青蛇女的箭打得回去', () => { const { sim } = make(); const a = put(sim, 'snake_archer', 9); castMonster(sim, a, skill(a, 'snake_draw_arrow'), sim.player); run(sim, 1.15); const o = sim.actors.find((q) => q.defId === 'snake_arrow')!; expect(o.dead).toBe(false); expect(a.dead).toBe(false); kill(sim, o); run(sim, 0.6); expect(a.life).toBeLessThan(a.maxLife * 0.3); });
  it('箭没人理会就飞完落地，不伤射手', () => { const { sim } = make(); const a = put(sim, 'snake_archer', 9); castMonster(sim, a, skill(a, 'snake_draw_arrow'), sim.player); run(sim, 1.2); sim.player.teleport(sim.player.x + 6, sim.player.z); a.ai!.cds.fill(99); run(sim, 2.2); expect(sim.actors.some((q) => q.defId === 'snake_arrow' && !q.dead)).toBe(false); expect(a.life).toBe(a.maxLife); });
  it('被金蟾吞下：别的怪打不着，砍疼它就吐人反胃', () => {
    const { sim } = make(); const a = put(sim, 'gold_toad', 4), p = sim.player; castMonster(sim, a, skill(a, 'toad_tongue_grab'), p); run(sim, 1.1); expect(p.flags.swallowed).toBe(1); expect(Math.hypot(p.x - a.x, p.z - a.z)).toBeLessThan(0.2); hurt(sim, a, a.maxLife * 0.2); run(sim, 0.2); expect(p.flags.swallowed).toBeFalsy(); expect(a.status('retching')).toBeTruthy();
    sim.removeStatus(p, 'toad_slime'); const b = put(sim, 'gold_toad', 4); castMonster(sim, b, skill(b, 'toad_tongue_grab'), p); run(sim, 1.4); kill(sim, b); run(sim, 0.5); expect(p.flags.swallowed).toBeFalsy(); expect(p.rooted).toBe(false);
  });
  it('蟹将军破防翻个，再挨一下滑出去撞倒同伙', () => { const { sim } = make(); const a = still(put(sim, 'crab_general', 4)), b = still(put(sim, 'bamboo_fiend', 7)); a.x = b.x = sim.player.x; b.z = a.z + 3; sim.addStatus(a, a, 'flipped'); const z = a.z; run(sim, 0.1); hurt(sim, a, 1); run(sim, 0.8); expect(a.z - z).toBeGreaterThan(1.5); expect(b.life).toBeLessThan(b.maxLife); });
  it('灯蛾扑火自焚', () => { const { sim } = make(); const a = put(sim, 'moth_spirit', 7); sim.spawnZone({ kind: 'zone', visual: 'moth_flame', shape: { kind: 'circle', r: 1 }, duration: 6, interval: 0, tag: 'flame' }, { src: sim.player, skill: 'x', tags: [], x: a.x + 2, z: a.z, dir: 0, aimX: 0, aimZ: 0, mult: 1, size: 1, depth: 2, gain: 0, gained: { n: 0 } }); run(sim, 3); expect(a.status('burn') || a.dead).toBeTruthy(); });
  it('锦鲤潜水看不见，跃空挨打就在岸上扑腾且不再砸人', () => { const { sim } = make(); const a = put(sim, 'koi_spirit', 4); run(sim, 0.4); expect(a.hidden).toBe(true); a.ai!.cds.fill(99); castMonster(sim, a, skill(a, 'koi_leap'), sim.player); run(sim, 0.8); expect(a.hidden).toBe(false); expect(a.y).toBeGreaterThan(0.3); hurt(sim, a, 1); expect(a.status('flopping')).toBeTruthy(); expect(sim.telegraphs.filter((g) => g.src === a && !g.dead).length).toBe(0); run(sim, 1); expect(a.y).toBeLessThan(0.05); });
  it('竹王四节，砍一节矮一截', () => { const { sim } = make(); const a = put(sim, 'mb_bamboo', 6); run(sim, 0.5); const s = a.scale; a.life = a.maxLife * 0.7; run(sim, 0.3); expect(a.scale).toBeCloseTo(s * 0.8); expect(a.status('dizzy')).toBeTruthy(); a.life = a.maxLife * 0.2; run(sim, 0.3); expect(a.scale).toBeCloseTo(s * 0.38); });
  it('灯婆扑自己的灯', () => { const { sim } = make(); const a = put(sim, 'mb_moth', 7); let n = 0; for (let i = 0; i < 20 && !n; i++) { run(sim, 1); if (a.status('dizzy')) n++; } expect(n).toBe(1); expect(a.life).toBeLessThan(a.maxLife); });
  it('罚酒三杯，喝尽则柳氏失神', () => { const { sim } = make(); const a = put(sim, 'mb_liu', 9); castMonster(sim, a, skill(a, 'liu_cups'), sim.player); run(sim, 1.1); const l = sim.zones.filter((z) => z.def.visual === 'wine_cup'); expect(l.length).toBe(3); for (const z of l) { sim.player.teleport(z.x, z.z); run(sim, 0.15); } expect(sim.player.status('wine_courage')!.stacks).toBe(3); expect(a.status('dizzy')).toBeTruthy(); });
  it('九婴齐噬：站青区整段不掉血，站红区落招时掉血；两拨之间头收回来才亮下一拨；斩了要咬的头那瓣就活', () => {
    const setup = () => { const { bus, sim } = make(); sim.enterArea('gumu_nest', 3); const mk = sim.map.marker('boss')!; sim.player.teleport(mk.x, mk.z + 9); const a = sim.spawnMonster('boss_nine_infant', mk.x, mk.z, { tier: 'boss' }); sim.wake(a); run(sim, 6); a.life = a.maxLife * 0.2; for (const t of [2.2, 2.2, 5]) { a.boss!.signed = true; run(sim, t); } a.ai!.cds.fill(999); const heads = sim.actors.filter((o) => o.owner === a.id && !o.dead && o.defId.startsWith('nine_head')); for (const h of heads) h.ai!.cds.fill(999); run(sim, 3); const safe: { u: number; t: number; time: number }[] = [], red: { u: number; t: number }[] = [], bite: { u: number; t: number }[] = []; let hurtN = 0;
      bus.on('fx', (e) => { if (e.id === 'nine_safe') safe.push({ u: e.dir, t: sim.time, time: Number(e.params!.time) }); if (e.id === 'nine_bite') bite.push({ u: e.dir, t: sim.time }); }); bus.on('hit', (e) => { if (e.target === sim.player.id && e.skill === 'nine_devour_all') hurtN++; }); bus.on('telegraph', () => { const t = sim.telegraphs.at(-1)!; if (t.skill === 'nine_devour_all') red.push({ u: t.dir, t: sim.time }); }); castMonster(sim, a, skill(a, 'nine_devour_all'), sim.player); return { sim, a, heads, safe, red, bite, hurts: () => hurtN }; };
    const stand = (o: ReturnType<typeof setup>, pick: 'safe' | 'red', off: number, r: number): void => { for (let i = 0; i < 330; i++) { const l = o[pick], last = l.at(-1); if (last) { const w = l.filter((q) => q.t === last.t), u = w[0]!.u + off; o.sim.player.teleport(o.a.x + Math.sin(u) * r, o.a.z + Math.cos(u) * r); } o.sim.step(emptyIntent()); } };
    for (const [r, off] of [[3, -0.32], [7, 0.32], [12, -0.32]] as const) { const o = setup(); expect(o.heads.length).toBeGreaterThanOrEqual(7); stand(o, 'safe', off, r); expect(o.hurts(), `青区 r${r} 偏${off}`).toBe(0); expect(o.bite.length).toBe(o.heads.length); }
    for (const r of [3, 7, 12.8]) { const o = setup(); stand(o, 'red', 0.3, r); expect(o.hurts(), `红区 r${r}`).toBe(2); }
    const o = setup(); run(o.sim, 5.5); const waves = [...new Set(o.red.map((q) => q.t))], b0 = o.bite[0]!.t; expect(waves.length).toBe(2); expect(waves[1]! - b0).toBeGreaterThan(0.8); expect(o.safe.every((q) => q.t < b0 || q.t > b0 + 0.8)).toBe(true); for (const q of o.bite) expect(o.red.some((k) => Math.abs(k.u - q.u) < 1e-6 && k.t < q.t)).toBe(true);
    const k = setup(); run(k.sim, 1); const u = k.red[0]!.u, h = k.heads.find((q) => Math.cos(Math.atan2(q.x - k.a.x, q.z - k.a.z) - u) > 0.99)!; k.sim.player.teleport(k.a.x + Math.sin(u) * 8, k.a.z + Math.cos(u) * 8); kill(k.sim, h); run(k.sim, 1.3); expect(k.hurts()).toBe(0);
  });
  it('招牌招没出过就打不穿血线：当场逼出，伤害记账有上限，转阶段后发作；最后一段也要先出过才肯死', () => {
    const { sim } = make(), a = put(sim, 'boss_nine_infant', 9, { tier: 'boss' }); run(sim, 6); a.ai!.cds.fill(99); sim.player.invuln = 99; const b = a.boss!, cast: number[] = []; sim.bus.on('skill:cast', (e) => { if (e.skill === 'nine_devour_all') cast.push(b.phase); }); const hurt = (k: number) => damage(sim, sim.player, a, a.maxLife * k, { skill: 't', crit: false, element: 'physical', weight: 'heavy', dir: 0, x: a.x, z: a.z, dot: false, blocked: false, combo: 0, byPlayer: true, depth: 0 }, 0);
    hurt(0.9); const cap = 0.2 * 0.25; expect(a.life / a.maxLife).toBeCloseTo(0.75, 3); expect(b.bank / a.maxLife).toBeCloseTo(cap, 3); run(sim, 0.2); expect(cast).toEqual([0]); expect(b.phase).toBe(0); expect(a.invuln).toBeLessThanOrEqual(0); run(sim, 2.6); expect(b.phase).toBe(1);
    run(sim, 2.2); expect(b.bank).toBe(0); expect(a.life / a.maxLife).toBeLessThan(0.75 - cap * 0.9); a.ai!.cds.fill(99); hurt(0.9); run(sim, 5.5); expect(b.phase).toBe(2); expect(cast).toEqual([0, 1]); a.ai!.cds.fill(99); hurt(0.9); run(sim, 5.5); expect(b.phase).toBe(3);
    a.ai!.cds.fill(99); hurt(0.9); expect(a.dead).toBe(false); expect(a.life / a.maxLife).toBeCloseTo(0.06, 3); run(sim, 3); expect(cast).toEqual([0, 1, 2, 3]); hurt(0.2); expect(a.dead).toBe(true);
  });
  it('来回弹的雷至多劈头目本体两次，其余落在它身边的', () => {
    const { sim } = make(), a = still(put(sim, 'mb_liu', 6, { tier: 'miniboss' })), l = [1, -1].map((i) => { const o = still(put(sim, 'bamboo_fiend', 6)); o.x = a.x + i; o.z = a.z; o.stats.setBase('maxLife', 1e6); o.life = 1e6; return o; }), n: Record<number, number> = {}; sim.bus.on('hit', (e) => { n[e.target] = (n[e.target] ?? 0) + 1; });
    run(sim, 0.05); /* 先走一帧，邻近表里才有刚摆下的怪 */
    runEffects(sim, [{ kind: 'chain', visual: 'thunder_chain', jumps: 10, radius: 8, rehit: true, damage: { coef: 0.1, element: 'lightning', weight: 'light' } }], makeCtx(sim.player, 'x', [], 0, a.x, a.z, a)); run(sim, 1.5); expect(n[a.id]).toBe(2); expect(n[l[0]!.id]! + n[l[1]!.id]!).toBe(9);
  });
  it('小头目的两段招牌招都逼得出来；「你」会用主角自己的绝技，用完空门大开', () => {
    for (const id of ['mb_bamboo', 'mb_liu', 'mb_moth', 'mb_colossus', 'mb_usher', 'mb_double']) {
      const { sim } = make(), a = put(sim, id, 6, { tier: 'miniboss' }), cast: string[] = []; sim.player.invuln = 99; sim.bus.on('skill:cast', (e) => { if (e.actor === a.id) cast.push(e.skill); }); run(sim, 0.5); a.ai!.cds.fill(99); const [p, q] = a.def!.signs!;
      hurt(sim, a, a.maxLife * 0.9); expect(a.life / a.maxLife, id).toBeCloseTo(0.5, 2); for (let i = 0; i < 12 && !a.ai!.mem.phase; i++) run(sim, 0.5); expect(cast, id).toContain(p.id); expect(a.ai!.mem.phase, id).toBe(1); a.ai!.cds.fill(99);
      hurt(sim, a, a.maxLife * 0.9); expect(a.dead, id).toBe(false); for (let i = 0; i < 12 && !a.mini!.signed; i++) run(sim, 0.5); expect(cast, id).toContain(q.id); hurt(sim, a, a.maxLife); expect(a.dead, id).toBe(true);
    }
    const { sim } = make(); while (!sim.hero.slots[3]) grantXp(sim, 200); const a = put(sim, 'mb_double', 6, { tier: 'miniboss' }), said: string[] = []; sim.bus.on('notice', (e) => said.push(e.text)); a.ai!.cds.fill(99); castMonster(sim, a, skill(a, 'double_ult'), sim.player); run(sim, 0.3); expect(said.some((t) => t.includes('你的绝技'))).toBe(true); run(sim, 3.2); expect(a.status('exposed')).toBeTruthy();
  });
  it('大当家旋风斧：红圈跟着人亮满全程，打到的都在圈里；圈一灭就停手，留出还手的空档', () => {
    const { bus, sim } = make(), a = put(sim, 'mb_bandit', 3, { tier: 'miniboss' }), p = sim.player; run(sim, 0.1); a.ai!.cds.fill(999); let n = 0, out = 0, last = 0; const ring = () => sim.telegraphs.find((g) => g.src === a && !g.dead);
    bus.on('hit', (e) => { if (e.target === p.id && e.skill === 'chief_whirl_spin') { n++; last = sim.time; if (Math.hypot(p.x - a.x, p.z - a.z) > 2.9 + p.radius + 0.05) out++; } }); castMonster(sim, a, skill(a, 'chief_whirl_spin'), p); const t0 = sim.time; let off = 0;
    for (let i = 0; i < 60 * 4.3; i++) { sim.step(emptyIntent()); const g = ring(); if (g) { expect(off).toBe(0); expect(Math.hypot(g.x - a.x, g.z - a.z)).toBeLessThan(0.12); expect(g.shape).toEqual({ kind: 'circle', r: 2.9 }); } else if (!off) off = sim.time; }
    expect([n, out]).toEqual([9, 0]); expect(off - t0).toBeGreaterThan(3.2); expect(last).toBeLessThanOrEqual(off); expect(a.status('dizzy')).toBeTruthy(); expect(off - last).toBeLessThan(0.1);
  });
  it('九婴掷蛊：只砸站远的人，站着不动三下全中，横走几步一下不中', () => {
    // 在它自己的场地里试：山道太窄，横走两秒就顶着墙站住了
    const go = (dist: number, step: number): number => { const { bus, sim } = make(); sim.enterArea('gumu_nest', 5); const m = sim.map.marker('boss')!, g = sim.map.grid.nearest(m.x, m.z, 0.6, 9)!, a = sim.spawnMonster('boss_nine_infant', g.x, g.z, { tier: 'boss', pack: 77 }); a.ai!.mode = 'chase'; run(sim, 6); a.ai!.cds.fill(999); sim.player.stats.setBase('maxLife', 1e6); sim.player.life = 1e6; let n = 0; bus.on('hit', (e) => { if (e.target === sim.player.id && e.skill === 'nine_lull') n++; }); sim.player.teleport(a.x, a.z - dist); castMonster(sim, a, skill(a, 'nine_lull'), sim.player); for (let i = 0; i < 60 * 5; i++) { const it = emptyIntent(); it.moveX = step; sim.step(it); } return n; };
    expect(go(10, 0)).toBe(3); expect([go(10, 1), go(10, -1)]).toEqual([0, 0]); expect(DB.bosses.get('boss_nine_infant')!.skills.find((k) => k.id === 'nine_lull')!.range![0]).toBeGreaterThan(7.2);
  });
  it('九婴缝颈：不管她，头长回来、人回不了血；打散，母身敞开；自动护身顶不住，亲手放的顶得住', () => {
    const go = (how: 'none' | 'break' | 'auto' | 'hand') => {
      const { bus, sim } = make(), a = put(sim, 'boss_nine_infant', 9, { tier: 'boss' }), p = sim.player; run(sim, 6); a.ai!.cds.fill(999); const st = a.def!.skills.findIndex((k) => k.id === 'nine_stitch'), heads = () => sim.actors.filter((o) => o.owner === a.id && !o.dead && o.defId.startsWith('nine_head'));
      expect(a.status('nine_scar')).toBeFalsy(); for (let i = 0; i < 2; i++) { kill(sim, heads()[0]!); run(sim, 0.2); kill(sim, sim.actors.find((o) => o.owner === a.id && !o.dead && o.defId === 'nine_stump')!); run(sim, 0.2); } expect(heads().length).toBe(1); expect(a.status('nine_scar')).toBeTruthy(); run(sim, 2.5); for (const h of heads()) h.ai!.cds.fill(999);
      let blow = 0; bus.on('hit', (e) => { if (e.target === p.id && e.skill === 'nine_stitch') blow += e.amount / p.maxLife; }); sim.debug.god = false; p.life = p.maxLife; sim.hero.potionCd = 0; castMonster(sim, a, a.def!.skills[st]!, p); run(sim, 2.6); if (how === 'break') unbrace(sim, a); if (how === 'hand') sim.innate.sawAt = sim.time; else if (how === 'auto') behaviors.sw_shift!(sim, makeCtx(p, 'sw_wheel', ['guard', 'dash'], 0, p.x, p.z), { dur: 0, range: 8, free: 0.1 }); run(sim, 0.6);
      const l = p.life; sim.heal(p, 10, 'hit'); return { heads: heads().length, venom: !!p.status('life_seal'), potion: sim.hero.potionCd > 5, open: !!a.status('nine_open') && a.stats.get('damageReduction') === 0, heals: p.life > l || l >= p.maxLife, sim, a, blow };
    };
    expect(go('none')).toMatchObject({ heads: 3, venom: true, potion: true, open: false, heals: false }); expect(go('auto')).toMatchObject({ heads: 3, venom: true }); expect(go('hand')).toMatchObject({ heads: 1, venom: false, potion: false });
    { // 头一回只当教一次：至多三成、七秒；第二回起照实来。会应对的人一场至多见四回
      const { sim, a, blow } = go('none'), p = sim.player, st = a.def!.skills.find((k) => k.id === 'nine_stitch')!, again = (broke: boolean): number => { for (const h of sim.actors.filter((o) => o.owner === a.id && !o.dead && o.defId.startsWith('nine_head')).slice(1)) { kill(sim, h); run(sim, 0.2); } run(sim, 1); for (const o of sim.actors) o.ai?.cds.fill(999); sim.removeStatus(p, 'life_seal'); p.life = p.maxLife; p.invuln = 0; castMonster(sim, a, st, p); run(sim, 2.6); if (broke) unbrace(sim, a); run(sim, 0.6); return p.maxLife - p.life; };
      expect(blow).toBeGreaterThan(0.2); expect(blow).toBeLessThanOrEqual(0.3); expect(p.status('life_seal')!.t).toBeLessThan(7.1); sim.debug.god = false; p.stats.setBase('maxLife', 1e5); p.life = 1e5; again(false); expect(p.status('life_seal')!.t).toBeGreaterThan(12);
      again(true); expect(a.status('nine_scar')).toBeTruthy(); again(true); run(sim, 0.5); expect(a.status('nine_scar')).toBeFalsy();
    }
    const b = go('break'); expect(b).toMatchObject({ heads: 1, venom: false, potion: false, open: true, heals: true }); run(b.sim, 5); expect(b.a.status('nine_open')).toBeFalsy();
  });
  it('葛玄同收魂：挨实了气脉封住，头一回四秒、之后八秒；亲手开护身或打散就没事，自动护身顶不住', () => {
    const go = (how: 'none' | 'break' | 'auto' | 'hand'): number[] => { const { sim } = make(), a = put(sim, 'boss_corpse_immortal', 9, { tier: 'boss' }), p = sim.player; run(sim, 6); sim.debug.god = false; p.stats.setBase('maxLife', 1e5); return [0, 1].map(() => { for (const o of sim.actors) o.ai?.cds.fill(999); sim.removeStatus(p, 'life_seal'); p.life = 1e5; p.invuln = 0; sim.hero.potionCd = 0; castMonster(sim, a, skill(a, 'ge_reap'), p); run(sim, 2.6); if (how === 'break') unbrace(sim, a); if (how === 'hand') sim.innate.sawAt = sim.time; else if (how === 'auto') behaviors.sw_shift!(sim, makeCtx(p, 'sw_wheel', ['guard', 'dash'], 0, p.x, p.z), { dur: 0, range: 8, free: 0.1 }); run(sim, 0.6); p.life = Math.min(p.life, 9e4); const t = p.status('life_seal')?.t ?? 0, l = p.life; sim.heal(p, 10, 'hit'); expect(p.life > l).toBe(!t); expect(sim.hero.potionCd > 3).toBe(!!t); run(sim, 3); return Math.ceil(t); }); };
    expect(go('none')).toEqual([4, 8]); expect(go('auto')).toEqual([4, 8]); expect(go('hand')).toEqual([0, 0]); expect(go('break')).toEqual([0, 0]);
  });
  it('九婴：断首再生，火灼则永断，三首尽封母身敞开，转阶段醒更多', () => {
    const { sim } = make(); const a = put(sim, 'boss_nine_infant', 9, { tier: 'boss' }); run(sim, 6); const heads = () => sim.actors.filter((o) => o.owner === a.id && !o.dead && o.defId.startsWith('nine_head')), stumps = () => sim.actors.filter((o) => o.owner === a.id && !o.dead && o.defId === 'nine_stump'); a.ai!.cds.fill(999); expect(heads().length).toBe(3); expect(a.status('nine_guard')).toBeTruthy();
    kill(sim, heads()[0]!); run(sim, 0.2); expect([heads().length, stumps().length]).toEqual([2, 1]); run(sim, 8); expect([heads().length, stumps().length]).toEqual([3, 0]);
    kill(sim, heads()[0]!); run(sim, 0.2); sim.addStatus(sim.player, stumps()[0]!, 'burn', 2); run(sim, 9); expect([heads().length, stumps().length]).toEqual([2, 0]);
    for (const h of heads()) kill(sim, h); run(sim, 0.2); expect(stumps().length).toBe(1); /* 长回来过的那颗，再斩就断根 */ for (const h of stumps()) kill(sim, h); run(sim, 0.3); expect(a.status('nine_open')).toBeTruthy(); expect(a.status('nine_guard')).toBeFalsy();
    a.life = a.maxLife * 0.6; run(sim, 5); expect(heads().length).toBe(2); expect(a.status('nine_guard')).toBeTruthy(); a.life = a.maxLife * 0.2; run(sim, 11); expect(heads().length).toBe(6); kill(sim, a); run(sim, 3); expect(heads().length).toBe(0);
  });
});

describe('幕三敌人', () => {
  const still = (a: Actor): Actor => { a.stats.setBase('moveSpeed', 0); a.ai!.cds.fill(99); return a; };
  const face = (sim: Sim, a: Actor): void => { a.facing = Math.atan2(sim.player.x - a.x, sim.player.z - a.z); };
  it('雪猿落地门闩卡住；站开就打不着；冰面被它砸裂', () => {
    const { sim } = make(), a = still(put(sim, 'snow_ape', 6)), p = sim.player; face(sim, a); castMonster(sim, a, skill(a, 'ape_leap'), p); run(sim, 0.3); const x = p.x, z = p.z; expect(sim.telegraphs.some((g) => g.src === a)).toBe(true); p.teleport(x + 5, z); sim.map.hazards.push({ kind: 'ice', x, z, r: 2.4, st: 0, t: 0, load: 0 } as (typeof sim.map.hazards)[number]);
    const bus: number[] = []; sim.bus.on('hit', (e) => { if (e.target === p.id) bus.push(e.amount); }); run(sim, 1); expect(Math.hypot(a.x - x, a.z - z)).toBeLessThan(2.6); expect(bus.length).toBe(0); expect(a.status('bar_stuck')).toBeTruthy(); expect(sim.map.hazards.at(-1)!.st + sim.map.hazards.at(-1)!.load).toBeGreaterThanOrEqual(1); sim.map.hazards.pop();
  });
  it('空甲：举盾时正面打不动，齐刺方向一致，刺完垂盾', () => {
    const { bus, sim } = make(); const p = sim.player, l = [0, 1, 2, 3].map((i) => put(sim, 'heaven_remnant', 5, { dx: i * 1.2 - 2 })); const dirs: number[] = []; bus.on('telegraph', () => { const g = sim.telegraphs.at(-1)!; if (g.skill === 'remnant_thrust') dirs.push(g.dir); }); run(sim, 0.4);
    const a = l[0]!, d0 = a.life; a.facing = Math.atan2(p.x - a.x, p.z - a.z); strike(sim, makeCtx(p, 'x', [], a.facing + Math.PI, a.x, a.z, a), a, { coef: 0.2, element: 'physical', weight: 'light' }); const front = d0 - a.life; sim.addStatus(a, a, 'shield_down', 0.5); const d1 = a.life; strike(sim, makeCtx(p, 'x', [], a.facing + Math.PI, a.x, a.z, a), a, { coef: 0.2, element: 'physical', weight: 'light' }); expect(d1 - a.life).toBeGreaterThan(front * 3);
    for (let i = 0; i < 360 && dirs.length < 3; i++) run(sim, 1 / 60); expect(dirs.length).toBeGreaterThanOrEqual(3); expect(Math.max(...dirs) - Math.min(...dirs)).toBeLessThan(0.05); run(sim, 1.2); expect(l.filter((o) => o.status('shield_down')).length).toBeGreaterThanOrEqual(3);
  });
  it('铜镜妖照着你上一招还手；抬手时打碎它，反伤同伙', () => {
    const { sim } = make(), p = sim.player, a = still(put(sim, 'mirror_spirit', 6)); face(sim, a); const shapes: string[] = [];
    for (const [k, want] of [[1, 'line'], [3, 'circle'], [4, 'arc']] as const) { a.ai!.mem.saw = k; castMonster(sim, a, skill(a, 'mirror_copy'), p); shapes.push(sim.telegraphs.filter((g) => g.src === a).at(-1)!.shape.kind); expect(shapes.at(-1)).toBe(want); run(sim, 2.5); }
    const b = still(put(sim, 'crane_swordsman', 6, { dx: 1.5 })), n = b.life; castMonster(sim, a, skill(a, 'mirror_copy'), p); run(sim, 0.3); kill(sim, a); run(sim, 0.2); expect(b.dead || b.life < n * 0.6).toBe(true);
  });
  it('坠仙：先到墨迹上它就摔；没人管就站稳了', () => {
    for (const catchIt of [true, false]) { const { bus, sim } = make(), p = sim.player, a = still(put(sim, 'fallen_immortal', 4)); let x = 0, z = 0; bus.on('fx', (e) => { if (e.id === 'ink_mark') { x = e.x; z = e.z; } }); face(sim, a); castMonster(sim, a, skill(a, 'fallen_blink'), p); expect(Math.hypot(x - p.x, z - p.z)).toBeGreaterThan(3); run(sim, 0.75); expect(a.hidden).toBe(true); if (catchIt) p.teleport(x, z); run(sim, 0.7); expect(a.hidden).toBe(false); expect(!!a.status('fallen_down')).toBe(catchIt); }
  });
  it('巨灵一锤：脚边是空的，外圈挨打；接着跺脚反过来', () => {
    for (const [d, first] of [[1.6, false], [4.5, true]] as const) { const { bus, sim } = make(), p = sim.player, a = still(put(sim, 'heaven_colossus', 5)); const hits: string[] = []; bus.on('hit', (e) => { if (e.target === p.id) hits.push(e.skill); }); face(sim, a); castMonster(sim, a, skill(a, 'colossus_hammer'), p); run(sim, 0.2); p.teleport(a.x, a.z - d); run(sim, 1.2); expect(hits.includes('colossus_hammer')).toBe(first); hits.length = 0; p.teleport(a.x, a.z - d); run(sim, 1.7); expect(hits.includes('colossus_stomp')).toBe(!first); }
  });
  const wx = () => { const { bus, sim } = make(); sim.enterArea('siming_hall', 3); const k = sim.map.marker('boss')!, p = sim.player; sim.actors = sim.actors.filter((o) => o === p); p.teleport(k.x, k.z + 6); const a = sim.spawnMonster('boss_wuxiang', k.x, k.z, { tier: 'boss' }); sim.wake(a); a.ai!.cds.fill(999); run(sim, 6); a.ai!.cds.fill(999); a.ai!.mem.gap = 1e9; a.stats.setBase('moveSpeed', 0); return { bus, sim, a, p, cast: (id: string) => { sim.cancelAction(a, true); a.facing = Math.atan2(p.x - a.x, p.z - a.z); castMonster(sim, a, { ...skill(a, id), token: 'none' }, p); } }; };
  const phase = (o: ReturnType<typeof wx>, n: number): void => { for (const at of [0.6, 0.3].slice(0, n)) { o.a.life = o.a.maxLife * at; run(o.sim, 5); } o.a.ai!.cds.fill(999); o.a.ai!.mem.gap = 1e9; };
  it('无相一形：玉玺打碎飞回去砸主人，三方打空韧性；放着不管自己炸', () => {
    const o = wx(); o.cast('wx_decree'); run(o.sim, 4.2); const l = o.sim.actors.filter((q) => q.defId === 'wx_seal' && !q.dead); expect(l.length).toBe(3); const n = o.a.life; for (const q of l) { kill(o.sim, q); run(o.sim, 0.7); } expect(o.a.life).toBeLessThan(n); expect(o.a.status('exposed')).toBeTruthy();
    const w = wx(); w.cast('wx_decree'); run(w.sim, 12); expect(w.sim.actors.some((q) => q.defId === 'wx_seal' && !q.dead)).toBe(false); expect(w.a.status('exposed')).toBeFalsy();
  });
  it('无相：血红双圈没躲没护住就喝不了药，护住了不罚；纳火普攻敲不动，放着不管他会补血', () => {
    const o = wx(), p = o.sim.player; o.sim.debug.god = false; o.sim.hero.potions = 4; p.stats.setBase('maxLife', 1e6); p.life = 5e5; const ember = (): void => { o.cast('wx_ember'); for (let i = 0; i < 60 * 6 && !p.status('wx_brand'); i++) { p.x = o.a.x + 2; p.z = o.a.z; run(o.sim, 1 / 60); } };
    ember(); expect(p.status('wx_brand')).toBeTruthy(); expect(o.sim.usePotion()).toBe(false); p.invuln = 99; run(o.sim, 10.2); expect(o.sim.hero.potionCd).toBeLessThanOrEqual(0); p.life = 5e5; expect(o.sim.usePotion()).toBe(true);
    const g = wx(), q = g.sim.player; g.sim.debug.god = false; q.stats.setBase('maxLife', 1e6); q.life = 5e5; g.a.life = g.a.maxLife * 0.8; q.x = g.a.x + 2; q.z = g.a.z; g.cast('wx_draw'); const L = g.a.life; for (let i = 0; i < 204; i++) { g.sim.innate.sawAt = g.sim.time; run(g.sim, 1 / 60); } expect(q.status('wx_brand')).toBeFalsy(); expect(g.a.life).toBeLessThanOrEqual(L);
    const n = wx(), r = n.sim.player; n.sim.debug.god = false; r.stats.setBase('maxLife', 1e6); r.life = 5e5; n.a.life = n.a.maxLife * 0.8; r.x = n.a.x + 2; r.z = n.a.z; n.cast('wx_draw'); const K = n.a.life; run(n.sim, 3.4); expect(r.status('wx_brand')).toBeTruthy(); expect((n.a.life - K) / n.a.maxLife).toBeCloseTo(0.12, 2);
  });
  it('无相二形：打空韧性碎一张脸，那套就不再用；三张全碎大破绽，随后脸又长回来', () => {
    const o = wx(); phase(o, 1); expect(o.a.boss!.phase).toBe(1); const crack = (): void => { o.a.poiseT = 0; o.a.ai!.mem.wasPoise = 0; o.sim.removeStatus(o.a, 'exposed'); react(o.sim, o.a, 9999, 'massive', false); run(o.sim, 0.05); };
    crack(); expect(o.a.statuses.filter((q) => q.def.id.startsWith('wx_lost_')).length).toBe(1); run(o.sim, 2.5); crack(); run(o.sim, 2.5); crack(); expect(o.a.status('exposed')!.t).toBeGreaterThan(4); expect(o.a.statuses.some((q) => q.def.id.startsWith('wx_lost_'))).toBe(false);
  });
  it('烬渊守关：五层一位轮替，每轮多一条词缀；圈场按地形收窄，不说话、不给镜头，召唤物 id 不混', () => {
    expect([4, 5, 10, 15, 20, 35].map((l) => guardOf(l)?.id)).toEqual([undefined, 'rg_corpse', 'rg_infant', 'rg_wuxiang', 'rg_corpse', 'rg_corpse']); expect([5, 15, 20, 35, 80].map((l) => guardOf(l)!.affixes.length)).toEqual([1, 1, 2, 3, 4]);
    for (const l of [5, 10, 15]) { const { bus, sim } = make(); sim.hero.level = 60; const said: string[] = []; let start = 0, end = 0, died = 0; bus.on('voice', (e) => said.push(e.text)); bus.on('boss:start', () => start++); bus.on('boss:end', () => end++); const k = sim.map.packs[Math.floor(sim.map.packs.length / 2)]!; sim.player.teleport(k.x, k.z); const a = spawnGuard(sim, l); bus.on('actor:death', (e) => { if (e.actor === a.id) died++; }); run(sim, 6); expect(sim.cine, `${l}`).toBeNull(); expect(start).toBe(1); expect(said).toEqual([]); expect(sim.map.grid.dist(a.x, a.z)).toBeGreaterThan(1); expect(a.ai!.mem.R).toBeGreaterThanOrEqual(9); expect(sim.actors.filter((o) => o.owner === a.id).every((o) => o.id !== a.id)).toBe(true); if (l === 10) expect(sim.actors.some((o) => o.defId.startsWith('nine_head') && !o.dead)).toBe(true); a.boss!.trans = 0; kill(sim, a); run(sim, 3); expect(died).toBe(1); expect(end).toBe(0); }
  });
  it('无相教学：每个主机制头一回只来一样、慢一拍；认得之后才上全套，倒下重来不再教', () => {
    const o = wx(), a = o.a, m = a.ai!.mem, seen: string[] = []; o.sim.debug.god = true; a.stats.setBase('moveSpeed', 3); const back = (): void => { a.ai!.cds.fill(0); m.gap = 0; }; back();
    const watch = (sec: number): void => { for (let i = 0; i < sec * 60; i++) { o.sim.step(emptyIntent()); const s = a.action?.ms?.id; if (s && seen.at(-1) !== s) seen.push(s); } };
    watch(9); expect(seen.filter((q) => q.startsWith('wx_') && !q.startsWith('wx_palm'))[0]).toBe('wx_decree0'); expect(o.sim.actors.filter((q) => q.defId === 'wx_seal').length).toBeLessThanOrEqual(1); expect(m.k_decree).toBe(1);
    o.sim.removeStatus(a, 'wx_known_decree'); run(o.sim, 0.1); expect(a.status('wx_known_decree')).toBeTruthy();
    a.life = a.maxLife * 0.3; run(o.sim, 4); a.life = a.maxLife * 0.3; run(o.sim, 4); seen.length = 0; watch(16); const l = seen.filter((q) => q.startsWith('wx_')); expect(l[0]).toBe('wx_echo0'); expect(l).toContain('wx_ember0'); /* 全套只能排在教学那一回后头 */ const k = l.indexOf('wx_ember'); expect(k < 0 || k > l.indexOf('wx_ember0')).toBe(true);
  });
  it('无相三形：照你三招；学绝技就脱力。余烬：灯下无事，灯外重伤', () => {
    const o = wx(); phase(o, 2); expect(o.a.boss!.phase).toBe(2); o.a.ai!.mem.e1 = o.a.ai!.mem.e2 = o.a.ai!.mem.e3 = 3; o.cast('wx_echo1'); run(o.sim, 1.6); expect(o.a.status('exposed')).toBeTruthy(); run(o.sim, 4);
    for (const safe of [true, false]) { const w = wx(); phase(w, 2); let hits = 0; w.bus.on('hit', (e) => { if (e.target === w.p.id && e.skill === 'wx_ember') hits++; }); w.cast('wx_ember'); for (let i = 0; i < 60 * 7.5; i++) { if (safe) { const z = w.sim.zones.filter((q) => q.def.tag === 'lamp').at(-1); if (z) w.p.teleport(z.x, z.z); } else { const k = w.a.ai!.mem; w.p.teleport(k.homeX!, k.homeZ! + 1); } w.sim.step(emptyIntent()); } if (safe) expect(hits).toBe(0); else expect(hits).toBeGreaterThan(0); }
  });
});

describe('幕一敌人', () => {
  it('怪包/小头目/秘境引用齐全，小头目有台词', () => {
    for (const p of DB.packs.values()) for (const m of p.members) expect(DB.monsters.has(m.monster), `${p.id} ${m.monster}`).toBe(true);
    for (const a of ['qingming_road', 'huangci_village', 'zhenhun_tomb']) { expect(packsOf(a).length).toBeGreaterThan(5); for (const i of packsOf(a)) expect(DB.packs.has(i)).toBe(true); const b = [...DB.monsters.values()].find((m) => m.base && m.area === a); expect(b, a).toBeTruthy(); expect(DB.voices.has(b!.id), b!.id).toBe(true); }
    for (const t of DB.riftThemes.values()) { for (const i of t.packs) expect(DB.packs.has(i), i).toBe(true); for (const g of t.guardians) expect(DB.bosses.has(g), g).toBe(true); }
  });
  it('每一招都能放出来且有前摇', () => {
    const defs = [...[...ACT1, ...ACT2, 'nine_head_water', 'nine_head_fire', 'nine_head_poison'].map((i) => DB.monsters.get(i)!), ...[...DB.monsters.values()].filter((m) => m.base || m.id.startsWith('ge_husk')), ...DB.bosses.values()];
    for (const d of defs) { const { sim } = make(); const a = put(sim, d.id); for (const s of d.skills) { expect(s.action.timeline[0]!.at, `${d.id}.${s.id}`).toBeGreaterThanOrEqual(0.2); for (const c of s.chain ?? []) expect(d.skills.some((q) => q.id === c.to), c.to).toBe(true); a.life = a.maxLife; a.dead = false; castMonster(sim, a, s, sim.player); run(sim, 0.5 + s.action.duration); } }
  });
  it('山贼：推出头目，头目一死全伙溃逃，过后再回来', () => {
    const { sim } = make(); const l = Array.from({ length: 6 }, (_, i) => put(sim, 'bandit_blade', 9, { dx: i - 3 })); run(sim, 0.5); const boss = l.filter((a) => a.status('gang_leader')); expect(boss.length).toBe(1);
    const rest = l.filter((a) => a !== boss[0]); kill(sim, rest.pop()!); run(sim, 0.6); expect(rest.some((a) => a.feared)).toBe(false); kill(sim, boss[0]!); run(sim, 0.6); expect(rest.every((a) => a.feared)).toBe(true); run(sim, 6); expect(rest.some((a) => a.feared)).toBe(false);
  });
  it('黄大仙讨封：不打得谢礼，打了翻脸', () => {
    const { sim } = make(); const a = put(sim, 'weasel_spirit', 6); castMonster(sim, a, skill(a, 'weasel_beg'), sim.player); run(sim, 1); expect(a.status('begging')).toBeTruthy(); const n = sim.hero.stats.kills; run(sim, 2.2); expect(a.dead).toBe(true); expect(sim.hero.stats.kills).toBe(n + 1);
    const b = put(sim, 'weasel_spirit', 6); castMonster(sim, b, skill(b, 'weasel_beg'), sim.player); run(sim, 1); hurt(sim, b, 1); expect(b.status('spurned')).toBeTruthy(); run(sim, 2.5); expect(b.dead).toBe(false);
  });
  it('山菇挨打即合伞，伤害大减，随后张开', () => { const { sim } = make(); const a = put(sim, 'mushroom_spirit', 6); hurt(sim, a, 1); expect(a.status('umbrella')).toBeTruthy(); expect(a.stats.get('damageReduction')).toBeGreaterThan(0.8); run(sim, 2); expect(a.status('umbrella')).toBeFalsy(); });
  it('灯笼被打死后顺力道飞出，炸得到同伙', () => { const { sim } = make(); const b = put(sim, 'lantern_spirit', 7), o = put(sim, 'boar_brute', 10.5); o.stats.setBase('moveSpeed', 0); o.ai!.cds.fill(99); b.x = o.x; b.z = o.z - 3.5; kill(sim, b, 0); run(sim, 1.2); expect(o.life).toBeLessThan(o.maxLife * 0.5); });
  it('纸人着火会传给旁边的纸人', () => { const { sim } = make(); const a = put(sim, 'paper_doll', 9), b = put(sim, 'paper_doll', 9, { dx: 0.8 }); for (const o of [a, b]) { o.stats.setBase('maxLife', 1e6); o.life = 1e6; } sim.addStatus(sim.player, a, 'burn', 3); run(sim, 1.5); expect(b.status('burn')).toBeTruthy(); });
  it('镇墓石兽潜伏时是看得见的石像，走近或挨打才醒', () => { const { sim } = make(); const g = sim.map.grid.nearest(sim.player.x, sim.player.z + 8, 1, 9)!; const a = sim.spawnMonster('stone_guardian', g.x, g.z, { pack: 5 }); expect(a.hidden).toBe(false); run(sim, 2); expect(a.ai!.mode).toBe('ambush'); hurt(sim, a, 1); run(sim, 0.2); expect(a.ai!.mode).toBe('chase'); });
  it('精英词缀逐个跑 12 秒不出错，互斥对称', () => {
    for (const f of DB.eliteAffixes.values()) { const { sim } = make(); const a = put(sim, 'bandit_blade', 5, { tier: 'gold', affixes: [f.id] }); put(sim, 'bandit_blade', 7, { tier: 'minion_of_gold' }); a.stats.setBase('maxLife', 1e9); a.life = 6e8; run(sim, 12); a.life = 1; kill(sim, a); run(sim, 2); for (const e of f.excludes ?? []) expect(DB.eliteAffixes.get(e)?.excludes, `${f.id}-${e}`).toContain(f.id); }
  });
  it('葛玄同第三形：第九枚钉先把他钉住三秒多，不动不出招、场上清空、能打但掉血封顶，之后才蜕壳展翅', () => {
    const { sim, bus } = make(); const a = put(sim, 'boss_corpse_immortal', 8, { tier: 'boss' }), told: string[] = [], casts: string[] = []; bus.on('notice', (e) => told.push(e.text)); const mine = (): Actor[] => sim.actors.filter((o) => o.owner === a.id && !o.dead);
    run(sim, 6); a.boss!.signed = true; a.life = a.maxLife * 0.67; run(sim, 3); expect(mine().length).toBe(1); a.boss!.signed = true; a.life = a.maxLife * 0.33; run(sim, 0.2); bus.on('skill:cast', (e) => { if (e.actor === a.id) casts.push(e.skill); });
    expect(a.boss!.phase).toBe(2); expect(told).toContain('第九枚钉钉住了他'); expect(mine().length).toBe(0); expect(sim.telegraphs.filter((g) => !g.dead && !g.src.good).length).toBe(0); const x = a.x, z = a.z; hurt(sim, a, a.maxLife * 0.02); expect(a.life / a.maxLife).toBeCloseTo(0.31, 2); hurt(sim, a, a.maxLife); expect(a.dead).toBe(false); expect(a.life / a.maxLife).toBeCloseTo(0.26, 2);
    run(sim, 3); expect(Math.hypot(a.x - x, a.z - z)).toBeLessThan(0.05); expect(casts).toEqual([]); expect(a.flags.pinned).toBe(1); run(sim, 1.4); expect(a.flags.pinned).toBeFalsy(); expect(a.flags.fly).toBe(1); expect(mine().map((o) => o.defId)).toEqual(['ge_husk_bell']); run(sim, 8); expect(casts.length).toBeGreaterThan(0);
  });
  it('首领：入场→两次蜕壳→碎壳真身受创→死亡掉落', () => {
    const { sim, bus } = make(); const ev: string[] = []; bus.on('boss:start', () => ev.push('start')); bus.on('boss:phase', (e) => ev.push('p' + e.phase)); bus.on('boss:end', (e) => ev.push('end' + e.victory)); const a = put(sim, 'boss_corpse_immortal', 8, { tier: 'boss' }); const husks = () => sim.actors.filter((o) => o.owner === a.id && !o.dead);
    run(sim, 6); expect(sim.cine).toBeNull(); a.life = a.maxLife * 0.66; run(sim, 4); /* 收魂没被打散，回了口血 */ a.life = a.maxLife * 0.66; run(sim, 2.5); expect(husks().map((h) => h.defId)).toEqual(['ge_husk_staff']); kill(sim, husks()[0]!); expect(a.status('exposed')).toBeTruthy(); a.life = a.maxLife * 0.33; run(sim, 14); expect(husks().map((h) => h.defId)).toEqual(['ge_husk_bell']); expect(a.flags.fly).toBe(1); let n = 0; bus.on('drop:spawn', () => n++);
    kill(sim, a); run(sim, 4); expect(ev).toEqual(['start', 'p1', 'p2', 'endtrue']); expect(n).toBeGreaterThan(5); expect(husks().length).toBe(0);
  });
});
it('灯婆守在蛊母巢：每张图恰好一处，带着自家的蛾', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const m = generateArea(DB.areas.get('gumu_nest')!, seed), p = m.packs.filter((k) => k.rank === 'miniboss'); expect(p.map((k) => k.monster)).toEqual(['mb_moth']); expect(DB.packs.get(p[0]!.pack)!.members.some((k) => k.monster === 'moth_spirit')).toBe(true);
    const { sim } = make(); const out = sim.spawnPack({ ...p[0]!, x: sim.player.x + 8, z: sim.player.z }); expect(out[0]!.def!.id).toBe('mb_moth'); expect(out[0]!.tier).toBe('miniboss');
  }
});
it('区域写的小头目都真有其人，陶俑将军守在古墓', () => {
  for (const a of DB.areas.values()) if (a.miniboss) expect(DB.monsters.has(a.miniboss), a.id + ' ' + a.miniboss).toBe(true);
  for (let seed = 1; seed <= 4; seed++) expect(generateArea(DB.areas.get('zhenhun_tomb')!, seed).packs.filter((k) => k.rank === 'miniboss').map((k) => k.monster)).toEqual(['mb_terracotta']);
});
describe('预警分级', () => {
  const rings = (id: string, sk: string, tier: Tier) => { const { sim, bus } = make(); const l: { lethal: boolean }[] = [], g: string[] = []; bus.on('telegraph', (e) => l.push(e)); bus.on('fx', (e) => { if (e.id === 'mob_glint') g.push(e.id); }); const a = put(sim, id, 3, { tier }); a.affixes = []; a.ai!.cds.fill(99); l.length = 0; castMonster(sim, a, skill(a, sk), sim.player); run(sim, 0.5); return { n: l.length, lethal: l.some((e) => e.lethal), glint: g.length }; };
  it('小怪轻击不画圈，只亮兵器；同一招精英来使才有圈', () => { expect(rings('terracotta_guard', 'terracotta_spear', 'trash')).toEqual({ n: 0, lethal: false, glint: 1 }); expect(rings('terracotta_guard', 'terracotta_spear', 'blue')).toEqual({ n: 1, lethal: false, glint: 0 }); });
  it('重手照画，致命另有颜色', () => { expect(rings('boar_brute', 'boar_charge', 'trash')).toMatchObject({ n: 1, lethal: false }); expect(rings('stone_guardian', 'guardian_slam', 'trash')).toMatchObject({ n: 1, lethal: true }); });
  it('山贼突刺脚下没有长条，精英也没有', () => { for (const t of ['trash', 'blue'] as Tier[]) expect(rings('bandit_blade', 'bandit_lunge', t).n).toBe(0); });
});
it('小头目过坎喊人挡刀：爆发跳不过两道坎，喽啰一清就露破绽', () => {
  const { sim } = make(); const a = put(sim, 'mb_bandit', 6, { tier: 'miniboss' }); const pals = () => sim.actors.filter((o) => o.owner === a.id && !o.dead); a.ai!.cds.fill(99);
  hurt(sim, a, a.maxLife * 0.6); expect(a.life / a.maxLife).toBeCloseTo(0.66, 2); expect(pals().length).toBe(4); expect(a.status('mob_shield')).toBeTruthy(); run(sim, 0.5); expect(a.status('mob_shield')).toBeTruthy();
  for (const o of pals()) kill(sim, o); run(sim, 0.4); expect(a.status('mob_shield')).toBeFalsy(); expect(a.status('exposed')).toBeTruthy(); hurt(sim, a, a.maxLife * 0.45); expect(a.status('mob_shield')).toBeTruthy(); expect(a.dead).toBe(false);
});
it('山菇同族轮流投孢，天上同时只有一颗', () => { const { sim, bus } = make(); let n = 0; bus.on('telegraph', (e) => { if (e.skill === 'mushroom_spore_lob') n++; }); sim.debug.god = true; for (let i = 0; i < 5; i++) put(sim, 'mushroom_spirit', 6 + i * 0.5); run(sim, 8); expect(n).toBeGreaterThan(0); expect(n).toBeLessThanOrEqual(3); });
