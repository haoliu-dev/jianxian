import type { AreaDef } from '../../data/types';
import { DB } from '../../data/registry';
import { charmOdds, diffAt, monsterDamage, monsterLife, RIFT_DRY, riftWorth, sureLeft } from '../../data/curves';
import type { Actor } from '../actor';
import { evaluate } from '../itemeval';
import { dropEmber } from '../loot';
import { dropScroll, giveCharm, nextCharm, scrollSpan } from '../scrolls';
import { guardOf, spawnGuard } from './guardian';
import { addObject, monsterOf, spawnWave } from './spawn';
import type { Sim } from '../sim';
import type { RiftOffer } from '../world_api';
import type { World } from './world';

/** 在走的一局，随世界存档走：读档后地形照原样重排，进度、守关、倒下几次都在。at 是人站的地方；call 是离守渊者现身还有几秒。 */
export interface RiftRun { seed: number; base: string; packs: string[]; layer: number; kills: number; goal: number; guardian: number; phase: 'fill' | 'guard' | 'done'; supply: number; /** 在层里打了几秒 */ time: number; /** 倒下几次：每次守渊者的灵卷与出特效卷的几率都少四分之一 */ falls: number; call: number; at: { x: number; z: number } | null }
const WORTH: Record<string, number> = { blue: 6, gold: 11, miniboss: 9 };
/** 哪张地貌都一样密，精英一样多，不让人抽到稀的那张满地找怪 */
const DENSE = 7.8, GOAL = 190;
/** 怪爱扎堆的地貌一招扫一片，散的要一只只追：按机器人实测把总分配平，三派刷满时长相近。改了怪群要重测 */
const PACE: Record<string, number> = { gumu_nest: 1.27, tiangong_ruin: 1.12, huangci_village: 1.05, xuezhu_sea: 1.12, zhenhun_tomb: 0.98, duantian_ridge: 0.98, chenshui_city: 0.88, siming_hall: 1, qingming_road: 0.83 };
/** 最深可选：已过的最深层再往下三层，不越过下一道守关，首通一样不漏 */
export const deepest = (best: number): number => Math.min(best + 3, Math.floor(best / 5) * 5 + 5);
/** 守渊者气血系数。胚子厚薄（黄皮子到石兽差十倍）只留一点余味，免得抽到厚皮怪就磨五分钟。 */
const GUARD = 1.05;
/** 打一局约得多少余烬（守渊者连同一路）：机器人实测，按等级与层数折算 */
const EMBER_RUN = { scrap: 35, flow: 45 };
/** 四档难度：伤害比同级小怪的血、坚韧比它一下的伤，各乘门派系数取小的那个，≥step[0] 轻松（一分多钟扫完）、≥step[1] 相当（两到四分钟，不倒或倒一次）、≥step[2] 凶险，再少就是九死一生。
 *  系数按 tools/sim/rift_yield.ts 三派整套实测定的；改了门派强弱要重测。 */
const GRADE = { sword: [2, 1.2], talisman: [1.6, 0.9], monk: [1.1, 0.65], step: [3, 1, 0.5] } as const;
export function gradeOf(sim: Sim, layer: number): 0 | 1 | 2 | 3 { const E = evaluate(sim), D = diffAt(layer), lv = sim.hero.level, [hit, live] = GRADE[sim.hero.cls], k = Math.min(E.damage / (monsterLife(lv) * D.life) * hit, E.toughness / (monsterDamage(lv) * D.damage) * live); const i = GRADE.step.findIndex((x) => k >= x); return (i < 0 ? 3 : i) as 0 | 1 | 2 | 3; }
/** 这一层的账，选层页照着写 */
export function offerAt(sim: Sim, layer: number): RiftOffer {
  const D = diffAt(layer), lv = sim.hero.level, best = sim.hero.stats.rift_best ?? 0, G = guardOf(layer); return { layer, guard: G?.name ?? null, grade: gradeOf(sim, layer), sure: D.sure, fine: scrollSpan(layer)[0], charm: charmOdds(layer), due: Math.max(0, RIFT_DRY - (sim.hero.stats.rift_dry ?? 0)), ember: Math.round((EMBER_RUN.scrap + EMBER_RUN.flow * D.gold) * (1 + lv / 12)), first: layer > best ? { gift: G ? nextCharm(sim) : null, open: deepest(layer) } : null };
}
/** 烬渊：借已走过的地貌重排一遍，杀满进度即现守渊者，斩之得宝。 */
export class Rift {
  private def: { run: RiftRun; area: AreaDef } | null = null; private spot: { x: number; z: number } | null = null;
  constructor(private w: World) {}
  get run(): RiftRun | null { return this.w.save.rift ?? null; }
  set run(r: RiftRun | null) { this.w.save.rift = r; }
  open(layer: number): RiftRun {
    const s = this.w.sim, rng = s.rng, seed = rng.int(1, 1e9); const pool = [...DB.areas.values()].filter((a) => a.act > 0 && a.kind !== 'rift'), seen = pool.filter((a) => s.hero.seen['area:' + a.id]); const base = seen.length ? rng.pick(seen) : pool[0]!; const others = [...DB.packs.values()].filter((p) => DB.areas.get(p.area ?? '')?.act === base.act && p.area !== base.id && (p.minLevel ?? 0) <= s.hero.level);
    // 地貌与怪群错配：同一张地皮，每趟打法不同
    const packs = [...base.packs, ...rng.shuffle(others).slice(0, 3).map((p) => p.id)]; this.run = { seed, base: base.id, packs, layer, kills: 0, goal: Math.round(GOAL * (PACE[base.id] ?? 1)), guardian: 0, phase: 'fill', supply: 5, time: 0, falls: 0, call: 0, at: null }; this.area(); return this.run;
  }
  /** 这一局的地界。由存档里的几样东西现拼，读档前后一模一样。 */
  area(): AreaDef | null {
    const r = this.run; if (!r) return null; if (this.def?.run === r) return this.def.area; const base = DB.areas.get(r.base); if (!base) return null;
    const { boss: _b, bossGate: _g, gates: _t, miniboss: _m, lore: _l, ...rest } = base; void [_b, _g, _t, _m, _l];
    const area: AreaDef = { ...rest, id: 'rift', name: `烬渊·${r.layer} 层`, subtitle: base.name + '的倒影', kind: 'rift', level: [1, 60], packs: r.packs, density: DENSE, elites: { blue: 6, gold: 3 }, events: [], eventCount: 0, chests: 0, shrines: 3, exits: [], waypoint: false, theme: { ...base.theme, grade: { ...base.theme.grade, saturation: base.theme.grade.saturation * 0.82 }, fog: { ...base.theme.fog, density: base.theme.fog.density * 1.2 } } };
    DB.areas.set('rift', area); this.def = { run: r, area }; return area;
  }
  /** 读档后：在走的一局接上；打完了的、地界已经改掉的作罢，人回到进来的地方。 */
  wake(): void {
    const S = this.w.save, h = this.w.sim.hero; if (S.portal?.area === 'rift') { /* 从前渊里回镇只留了一道门，没记是哪一局：给他重开那一层 */ S.portal = null; if (!S.rift) this.open((h.stats.rift_best ?? 0) + 1); }
    const r = S.rift; if (r && (r.phase === 'done' || !DB.areas.has(r.base) || r.packs.some((k) => !DB.packs.has(k)))) S.rift = null; else if (r) { r.guardian = 0; this.area(); }
    if (h.area === 'rift' && !S.rift) h.area = S.away?.area ?? [...DB.areas.values()].find((a) => a.kind === 'town')!.id;
  }
  /** 回到渊里：守渊者还站着，血条重新亮出来 */
  enter(): void { const r = this.run, s = this.w.sim, g = this.inside && r?.phase === 'guard' ? s.byId.get(r.guardian) : null; if (g && !g.dead) s.after(0.3, () => s.bus.emit('boss:start', { actor: g.id, def: g.defId, name: g.name, title: DB.bosses.get(g.defId)?.title ?? '烬渊' })); }
  get name(): string { return DB.areas.get(this.run?.base ?? '')?.name ?? ''; }
  /** 选中的层：有没走完的就是那一层，否则是上回选的，没选过就是没过的头一层 */
  get pick(): number { const r = this.run, best = this.w.sim.hero.stats.rift_best ?? 0; return r && r.phase !== 'done' ? r.layer : Math.max(1, Math.min(deepest(best), this.w.save.pick ?? best + 1)); }
  get inside(): boolean { return this.w.sim.map?.def.kind === 'rift'; }
  get progress(): number { const r = this.run; return !r ? 0 : r.phase === 'fill' ? Math.min(1, r.kills / r.goal) : 1; }
  kill(a: Actor): void {
    const r = this.run, s = this.w.sim; if (!r || a.good || !this.inside) return; if (a.id === r.guardian && a.id) return this.clear(a); if (r.phase !== 'fill') return; r.kills += WORTH[a.tier] ?? (a.def ? riftWorth(a.def.life, !!a.def.shield || (a.def.armor ?? 0) >= 0.3) : 1); if (r.kills < r.goal) return;
    r.phase = 'guard'; this.call(r);
  }
  /** 守渊者要来了。人走开过、读过档、它没站出来，都重新请一次。 */
  private call(r: RiftRun): void {
    const s = this.w.sim, G = guardOf(r.layer); r.call = 1.1; this.spot = null; s.bus.emit('notice', { text: G ? `${G.name}醒了` : '守渊者醒了', tone: 'epic' }); if (G) return;
    const P = s.player, p = s.map.grid.nearest(P.x + s.rng.range(-5, 5), P.z - 6, 1.4, 10) ?? P; this.spot = { x: p.x, z: p.z }; s.bus.emit('fx', { id: 'event_ring', x: p.x, z: p.z, y: 0, dir: 0, scale: 5, actor: 0 });
  }
  private summon(r: RiftRun): void {
    const s = this.w.sim; if (guardOf(r.layer)) { r.guardian = spawnGuard(s, r.layer).id; return; } const P = s.player, p = this.spot ?? P, pool = [...new Set(r.packs.flatMap((k) => DB.packs.get(k)?.members.map((m) => m.monster) ?? []))].filter((m) => { const d = DB.monsters.get(m); return d && d.role !== 'trash' && d.role !== 'bomber' && d.speed > 0; });
    const g = s.spawnMonster(monsterOf(pool.length ? s.rng.pick(pool) : 'paper_doll'), p.x, p.z, { tier: 'miniboss', affixes: s.rollAffixes(4, 'gold').filter((k) => k !== 'leech').slice(0, s.hero.level >= 10 ? 3 : 2) }); g.name = '守渊者·' + (g.def?.name ?? ''); s.toughen(g, GUARD * Math.pow(g.def?.life ?? 1, -0.95)); r.guardian = g.id; if (g.ai) g.ai.mode = 'chase'; s.bus.emit('boss:start', { actor: g.id, def: g.defId, name: g.name, title: '烬渊' });
  }
  private clear(a: Actor): void {
    const r = this.run!, s = this.w.sim, lv = s.hero.level, D = s.diff; r.phase = 'done'; s.bus.emit('boss:end', { def: a.defId, victory: true }); s.count('rifts'); const S = s.hero.stats, best = S.rift_best ?? 0, top = Math.max(best, r.layer); S.rift_best = top; this.w.save.pick = Math.min(r.layer + 1, deepest(top)); this.w.q.event('rift');
    /* 守渊者一倒，剩下的就歇了，不碰不打：好安心捡东西、选下一层 */ for (const m of s.actors) if (m.kind === 'monster' && m !== a && !m.dead && m.ai) { s.cancelAction(m, true); m.ai.mode = 'idle'; m.ai.homeX = m.x; m.ai.homeZ = m.z; }
    const n = sureLeft(D.sure, r.falls); for (let i = 0; i < n; i++) dropScroll(s, lv, r.layer, a.x, a.z, i + 1, true); dropEmber(s, lv, 20, 12, a.x, a.z, n);
    /* 守关首通必给；平时看层数与倒下几次，连着两局没有则第三局必给 */ const first = !!guardOf(r.layer) && r.layer > best; if (first || (S.rift_dry ?? 0) >= RIFT_DRY || s.rng.chance(charmOdds(r.layer, r.falls))) { S.rift_dry = 0; giveCharm(s, a.x, a.z, { fresh: first }); } else S.rift_dry = (S.rift_dry ?? 0) + 1;
    const g = s.map.grid.nearest(a.x + 3, a.z + 2, 1, 8) ?? a; addObject(s, { kind: 'exit', def: 'portal', x: g.x, z: g.z, radius: 1, label: '再下一层，或离开', data: 'rift' }); s.bus.emit('notice', { text: top > best ? `第 ${r.layer} 层已过，最深可入第 ${deepest(top)} 层` : `第 ${r.layer} 层已过`, tone: 'epic' });
  }
  /** 倒下：路上捡的都留着，这一局还能接着打，只是守渊者的灵卷与出特效卷的几率都少四分之一 */
  fall(): void { const r = this.run, s = this.w.sim; if (!r || r.phase === 'done' || !this.inside) return; const had = sureLeft(s.diff.sure, r.falls++), n = sureLeft(s.diff.sure, r.falls); const due = (s.hero.stats.rift_dry ?? 0) >= RIFT_DRY, odds = charmOdds(r.layer, r.falls); s.bus.emit('notice', { text: `倒下一次：守渊者的灵卷${had > n ? `剩 ${n} 张` : `仍是 ${n} 张`}${due ? '，特效卷照样必出' : `，特效卷的几率剩 ${Math.round(odds * 100)}%`}`, tone: 'bad' }); }
  /** 刷满之前怪不会断。 */
  tick(dt: number): void {
    const r = this.run, s = this.w.sim; if (!r || r.phase === 'done' || !this.inside) return; r.time += dt; if (r.phase === 'guard') { if (r.guardian && s.byId.has(r.guardian) || s.player.dead) return; r.guardian = 0; if (r.call <= 0) this.call(r); else if ((r.call -= dt) <= 0) this.summon(r); return; }
    if ((r.supply -= dt) > 0) return; r.supply = 4; if (s.actors.filter((a) => a.kind === 'monster' && !a.dead).length < 12) spawnWave(s, 'any:10,blue:1', s.player.x, s.player.z, { r0: 13, r1: 18 });
  }
}
