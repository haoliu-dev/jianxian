import { CLASS_IDS, type ClassId, type ItemQuality } from '../../src/data/types';
import { Bot, StoryBot } from '../../src/sim/bot';
import type { Sim } from '../../src/sim/sim';
import { stage } from './stage';
import { geared } from './switch_power';

const wipe = (s: Sim): void => { for (const a of [...s.actors]) if (a !== s.player && !a.good) s.despawn(a); s.zones = []; s.projectiles = []; s.telegraphs = []; };
/** 空场连清四波各十四只，再打两只金精英，合计秒数 */
function field(s: Sim): number {
  const lv = s.hero.level, b = new Bot(); b.autoEquip = false; Object.assign(s.map.grid, { dist: () => 50, clear: () => true, resolve: () => undefined }); const p = s.player, hx = p.x, hz = p.z; let n = 0;
  const fight = (): void => { let t = 0; while (t < 5400 && s.actors.some((a) => a.kind === 'monster' && !a.good && !a.dead)) { if (t % 60 === 59) for (const m of s.actors) if (m.kind === 'monster' && !m.good && !m.dead) { const d = Math.hypot(m.x - p.x, m.z - p.z); if (d > 10) m.teleport(p.x + (m.x - p.x) / d * 8, p.z + (m.z - p.z) / d * 8); } s.step(b.next(s)); if (p.life < p.maxLife * 0.5) p.life = p.maxLife; t++; } n += t; wipe(s); };
  for (let w = 0; w < 4; w++) { p.life = p.maxLife; p.teleport(hx, hz); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 6 + (i % 5) * 0.7, m = s.spawnMonster(i % 7 === 6 ? 'snake_archer' : 'walking_corpse', hx + Math.cos(a) * r, hz + Math.sin(a) * r, { level: lv }); m.noLoot = true; s.wake(m); } if (!w) stage(s, s.actors.filter((a) => a.kind === 'monster'), true); fight(); }
  for (let k = 0; k < 2; k++) { p.teleport(hx, hz); const m = s.spawnMonster('walking_corpse', hx + 5, hz, { level: lv, tier: 'gold' }); m.noLoot = true; s.wake(m); fight(); } return n / 60;
}
/** 烬渊第 layer 层从进门到守关倒下 */
function rift(s: Sim, layer: number): { sec: number; deaths: number } {
  const b = new StoryBot(); b.autoEquip = false; b.wantRift = true; for (const q of ['m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2', 'm2_3', 'm3_1', 'm3_2', 'm3_3', 'm3_home', 'm3_4']) s.hero.quests[q] = { step: 99, progress: 0, done: true }; s.hero.stats.rift_best = layer - 1; s.debug.noSpawn = false; let out: [string, string | undefined] | null = null; s.onExit = (x, p) => { out = [x, p]; }; const d0 = s.hero.stats.deaths; s.world.startRift(layer); const t0 = s.time, done = s.hero.stats.rifts ?? 0; let i = 0; while (i++ < 60 * 600 && (s.hero.stats.rifts ?? 0) === done) { s.step(b.next(s)); if (out) { const [x, p] = out as [string, string | undefined]; out = null; s.enterArea(x, undefined, p); } } return { sec: s.time - t0, deaths: s.hero.stats.deaths - d0 };
}
/** 换过去打同一场，用时是原派的几倍。用法：switch_time field|rift <等级> <几组> [品质] [层] */
export default function main(a: string[]): void {
  const kind = a[0] ?? 'field', lv = Number(a[1] ?? 60), N = Number(a[2] ?? 4), q = (a[3] ?? 'legendary') as ItemQuality, layer = Number(a[4] ?? 10), go = (from: ClassId, to: ClassId, i: number): { sec: number; deaths: number } => { const s = geared(from, lv, q, i * 7 + 1); if (to !== from) { const r = s.switchClass(to); if (!r.ok) throw new Error(r.reason); } s.player.life = s.player.maxLife; return kind === 'rift' ? rift(s, layer) : { sec: field(s), deaths: 0 }; };
  for (const from of CLASS_IDS) { const r = CLASS_IDS.map((to) => { const l = Array.from({ length: N }, (_, i) => go(from, to, i)); return { to, sec: l.reduce((x, y) => x + y.sec, 0) / N, deaths: l.reduce((x, y) => x + y.deaths, 0) / N }; }), b = r.find((x) => x.to === from)!; console.log(`${kind} ${lv}级 ${q}${kind === 'rift' ? ` ${layer}层` : ''} 原派 ${from} ${b.sec.toFixed(1)}s 倒${b.deaths} | ${r.filter((x) => x !== b).map((x) => `→${x.to} ${x.sec.toFixed(1)}s ×${(x.sec / b.sec).toFixed(2)} 倒${x.deaths}`).join('  ')}`); }
}
