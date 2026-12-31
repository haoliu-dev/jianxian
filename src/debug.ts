import type { Game } from './game';
import type { ItemQuality } from './data/types';
import { Bot, StoryBot } from './sim/bot';
import { DT } from './sim/sim';
import { emptyIntent } from './sim/player';
import { autoSlot, grantXp, refreshHero, setRune, setVariant } from './sim/hero';
import { rollItem } from './sim/items';
import { dropItem } from './sim/loot';
import { DB } from './data/registry';
import { behaviorTable } from './sim/behaviors';
import { brainTable } from './sim/ai';
import { generatorTable } from './world';

/** window.__game：截图/烟测/平衡脚本的唯一入口（仅 dev 或 ?debug）。 */
export function debugApi(g: Game) {
  const s = () => g.sim;
  return {
    game: g, DB, get sim() { return g.sim; },
    teleport(x: number, z: number) { const q = s().map.grid.nearest(x, z, 0.5, 20) ?? { x, z }; s().player.teleport(q.x, q.z); s().control.reset(); g.view.rig.snap(q.x, s().map.height(q.x, q.z), q.z); },
    /** 主路上 0..1 处 */
    along(k: number) { const sp = s().map.spine, q = sp[Math.min(sp.length - 1, Math.floor(k * sp.length))]!; this.teleport(q.x, q.z); },
    spawn(id: string, n = 1, r = 5, o: { tier?: 'trash' | 'blue' | 'gold'; affixes?: string[] } = {}) { const p = s().player, out: number[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, d = r + (i % 3), q = s().map.grid.nearest(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, 0.5, 12) ?? p; out.push(s().spawnMonster(id, q.x, q.z, { pack: 9999, ...o }).id); } return out; },
    pack(id: string, rank: 'normal' | 'blue' | 'gold' = 'normal', dx = 0, dz = -7) { const p = s().player; return s().spawnPack({ pack: id, x: p.x + dx, z: p.z + dz, rank }).length; },
    give(q: ItemQuality = 'rare', n = 1, legendary?: string) { for (let i = 0; i < n; i++) s().addToBag(rollItem(s(), s().hero.level, legendary ? { legendary } : { quality: q })); g.hud.panels.refresh(); },
    drop(q: ItemQuality, n = 1) { const p = s().player; for (let i = 0; i < n; i++) dropItem(s(), s().hero.level, q, p.x + 2, p.z, i); },
    setLevel(n: number) { const h = s().hero; h.level = n; h.xp = 0; autoSlot(s(), [...DB.skills.values()].filter((d) => d.cls === h.cls && d.unlock <= n).map((d) => d.id)); refreshHero(s()); s().player.life = s().player.maxLife; },
    xp(n: number) { grantXp(s(), n); }, /** 装上某招（自落其键） */
    slot(_i: number, id: string, rune?: string) { setVariant(s(), id); if (rune) setRune(s(), id, rune); }, resource(v = 999) { s().addResource(s().player, v); }, momentum(v = 100) { s().hero.momentum = v; },
    /** 换门派重开（截图/平衡用） */
    async cls(c: 'sword' | 'talisman' | 'monk', level = 60, area?: string, seed = 7) { s().newHero(c); this.setLevel(level); await g.enter(area ?? 'qingming_road', seed); g.audio.setClass(c); },
    /** 去某区；quest='m1_3:2' 先把主线推到该步（之前的主线全算完成）。 */
    async go(area: string, quest?: string, at?: string) { if (quest) { const [id = '', n = '0'] = quest.split(':'), h = s().hero, all = ['m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2', 'm2_3', 'm3_1', 'm3_2', 'm3_3', 'm3_home'], k = all.indexOf(id); for (let i = 0; i < k; i++) h.quests[all[i]!] = { step: DB.quests.get(all[i]!)!.steps.length, progress: 0, done: true }; h.quests[id] = { step: Number(n), progress: 0, done: false }; } s().world.forget(); await g.enter(area, undefined, at); },
    story(on = true) { g.bot = on ? new StoryBot() : null; },
    async setSeed(seed: number, area?: string) { await g.enter(area ?? s().map.def.id, seed); }, god(on = true) { s().debug.god = on; }, freeze(on = true) { s().debug.freezeAI = on; }, clear() { for (const a of s().actors) if (!a.good && !a.dead) s().despawn(a); },
    timeScale(k: number) { s().slowmo(k, k === 1 ? 0 : 1e9); }, manual(on = true) { g.manual = on; },
    /** 手动推进 n 个 tick（先 manual()），每 tick 都绘制 */
    step(n = 1) { const a = g.input.aim; for (let i = 0; i < n; i++) { g.tick(); g.view.frame(s(), 1, DT, a.x, a.z); } g.hud.update(DT); },
    /** 直接放第 slot 格技能，目标点相对主角 (dx,dz) */
    cast(slot: number, dx: number, dz: number) { const p = s().player, it = emptyIntent(); it.aimX = p.x + dx; it.aimZ = p.z + dz; it.pressed[slot] = it.held[slot] = true; it.stand = true; s().step(it); },
    bot(on = true) { g.bot = on ? new Bot() : null; }, panel(id: string, arg?: string) { g.hud.ui.open(id, arg); }, hud(on = true) { g.hud.root.style.display = on ? '' : 'none'; }, resetPerf() { g.perf.samples.length = 0; },
    /** 各登记表里实际有的 id，供 tools/registry.mjs 核对正式构建有没有漏登记 */
    registry() { const V = g.view.fx; return { 行为: [...behaviorTable().keys()], 大脑: [...brainTable().keys()], 地图: [...generatorTable()].filter(([, f]) => f).map(([k]) => k), 特效: [...V.recipes.keys()], 弹道: [...V.projectiles.keys()], 地面: [...V.zones.keys()], 附着: [...V.attach.keys()] }; },
    stats() {
      const P = g.perf, a = [...P.samples].sort((x, y) => x - y), q = (k: number) => +(a[Math.min(a.length - 1, Math.floor(a.length * k))] ?? 0).toFixed(1), I = g.view.gl.info, m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      return { fps: P.fps, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1), cpuMs: +P.cpu.toFixed(2), simMs: +P.sim.toFixed(2), drawCalls: g.view.drawCalls, triangles: g.view.triangles, res: `${g.view.w}x${g.view.h}`, monsters: s().actors.filter((x) => !x.dead && !x.good).length, visible: g.view.monsters.visible, particles: g.view.fx.particleCount, programs: I.programs?.length ?? 0, textures: I.memory.textures, geometries: I.memory.geometries, heapMB: m ? Math.round(m.usedJSHeapSize / 1048576) : 0, level: s().hero.level, kills: s().hero.stats.kills, deaths: s().hero.stats.deaths, life: Math.round(s().player.life) };
    },
  };
}
export type DebugApi = ReturnType<typeof debugApi>;
