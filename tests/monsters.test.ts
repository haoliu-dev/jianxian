import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { DB } from '../src/data/registry';
import type { Tier } from '../src/core/events';
import { packsOf } from '../src/data/packs';
import { Sim } from '../src/sim/sim';
import { emptyIntent } from '../src/sim/player';
import { castMonster } from '../src/sim/ai';
import { damage, type DmgInfo } from '../src/sim/combat';
import type { Actor } from '../src/sim/actor';

const make = () => { const bus = new EventBus(), sim = new Sim(bus, 5); sim.debug.noSpawn = true; sim.newHero('sword'); sim.enterArea('qingming_road', 5); sim.debug.god = true; return { bus, sim }; };
const run = (sim: Sim, s: number): void => { for (let i = 0; i < s * 60; i++) sim.step(emptyIntent()); };
const put = (sim: Sim, id: string, d = 5, o: { tier?: Tier; affixes?: string[]; pack?: number; dx?: number } = {}): Actor => { const { dx = 0, ...q } = o; const g = sim.map.grid.nearest(sim.player.x + dx, sim.player.z + d, 0.6, 9)!; const a = sim.spawnMonster(id, g.x, g.z, { pack: 77, ...q }); a.hidden = false; a.ai!.mode = 'chase'; return a; };
const info = (a: Actor, o: Partial<DmgInfo> = {}): DmgInfo => ({ skill: 'x', crit: false, element: 'physical', weight: 'medium', dir: 0, x: a.x, z: a.z, dot: false, blocked: false, combo: 0, byPlayer: true, depth: 0, ...o });
const hurt = (sim: Sim, a: Actor, n: number): void => damage(sim, sim.player, a, n, info(a), 0);
const kill = (sim: Sim, a: Actor, dir = 0): void => sim.kill(a, sim.player, info(a, { dir }), 0, 0);
const skill = (a: Actor, id: string) => a.def!.skills.find((s) => s.id === id)!;
const ACT1 = ['bandit_blade', 'weasel_spirit', 'mushroom_spirit', 'boar_brute', 'paper_doll', 'lantern_spirit', 'terracotta_guard', 'stone_guardian'];

describe('幕一敌人', () => {
  it('怪包/小头目/秘境引用齐全，小头目有台词', () => {
    for (const p of DB.packs.values()) for (const m of p.members) expect(DB.monsters.has(m.monster), `${p.id} ${m.monster}`).toBe(true);
    for (const a of ['qingming_road', 'huangci_village', 'zhenhun_tomb']) { expect(packsOf(a).length).toBeGreaterThan(5); for (const i of packsOf(a)) expect(DB.packs.has(i)).toBe(true); const b = [...DB.monsters.values()].find((m) => m.base && m.area === a); expect(b, a).toBeTruthy(); expect(DB.voices.has(b!.id), b!.id).toBe(true); }
    for (const t of DB.riftThemes.values()) { for (const i of t.packs) expect(DB.packs.has(i), i).toBe(true); for (const g of t.guardians) expect(DB.bosses.has(g), g).toBe(true); }
  });
  it('每一招都能放出来且有前摇', () => {
    const defs = [...ACT1.map((i) => DB.monsters.get(i)!), ...[...DB.monsters.values()].filter((m) => m.base || m.id.startsWith('ge_husk')), ...DB.bosses.values()];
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
  it('首领：入场→两次蜕壳→碎壳真身受创→死亡掉落', () => {
    const { sim, bus } = make(); const ev: string[] = []; bus.on('boss:start', () => ev.push('start')); bus.on('boss:phase', (e) => ev.push('p' + e.phase)); bus.on('boss:end', (e) => ev.push('end' + e.victory)); const a = put(sim, 'boss_corpse_immortal', 8, { tier: 'boss' }); const husks = () => sim.actors.filter((o) => o.owner === a.id && !o.dead);
    run(sim, 6); expect(sim.cine).toBeNull(); a.life = a.maxLife * 0.66; run(sim, 5); expect(husks().map((h) => h.defId)).toEqual(['ge_husk_staff']); kill(sim, husks()[0]!); expect(a.status('exposed')).toBeTruthy(); a.life = a.maxLife * 0.33; run(sim, 14); expect(husks().map((h) => h.defId)).toEqual(['ge_husk_bell']); expect(a.flags.fly).toBe(1); let n = 0; bus.on('drop:spawn', () => n++);
    kill(sim, a); run(sim, 4); expect(ev).toEqual(['start', 'p1', 'p2', 'endtrue']); expect(n).toBeGreaterThan(5); expect(husks().length).toBe(0);
  });
});
