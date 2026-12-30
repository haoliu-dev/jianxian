import type { ClassId } from '../../src/data/types';
import type { Actor } from '../../src/sim/actor';
import { DB } from '../../src/data/registry';
import { setVariant } from '../../src/sim/hero';
import { hyp } from '../../src/core/math';
import { hero } from './duelist';
const MAIN: Record<ClassId, string> = { sword: 'sw_flow', talisman: 'ta_fire', monk: 'mo_fist' };
/** 只按普攻压五只小怪：有多少时间既没被压住又够得着主角（一套=首次命中起 1.3 秒）、每分钟真出手几次、招被打断几次。front=都在面前 ring=围一圈。用法: node tools/sim/run.mjs hit_lock [等级] */
export default function main(a: string[]): void {
  const lv = Number(a[0] ?? 10), KIND = (a[1] ?? 'bandit_blade,weasel_spirit,terracotta_guard,bamboo_fiend').split(',').filter((k) => DB.monsters.has(k));
  for (const cls of ['sword', 'talisman', 'monk'] as const) for (const lay of ['front', 'ring'] as const) { const row: string[] = []; let F = 0, N = 0, F1 = 0, N1 = 0; for (const id of KIND) { let one = 0, on = 0, near = 0, nf = 0, hits = 0, free = 0, all = 0, cast = 0, cut = 0, bite = 0, sec = 0; for (let n = 0; n < 4; n++) {
    const s = hero(cls, lv, 45 + n * 7); setVariant(s, MAIN[cls]); s.debug.noSpawn = true; s.debug.god = true; s.enterArea('zhenhun_tomb', 3); const p = s.player, mk = s.map.marker('boss')!; s.objects = s.objects.filter((k) => hyp(k.x - mk.x, k.z - mk.z) > 40); p.teleport(mk.x, mk.z);
    const L = Array.from({ length: 5 }, (_, i) => { const u = lay === 'front' ? (i - 2) * 0.5 : i * 1.2566, m = s.spawnMonster(id, p.x + Math.sin(u) * 2.6, p.z + Math.cos(u) * 2.6, { tier: 'trash', level: lv, pack: 1 }); m.stats.set('t', [{ stat: 'maxLife', kind: 'more', value: 400 }]); m.life = m.maxLife; s.wake(m); return m; }), ids = new Set(L.map((m) => m.id));
    s.bus.on('skill:release', (e) => { if (ids.has(e.actor)) cast++; }); s.bus.on('skill:end', (e) => { if (ids.has(e.actor) && e.interrupted) cut++; }); s.bus.on('hit', (e) => { if (e.target === p.id) bite++; else if (e.byPlayer && ids.has(e.target) && !e.dot) { hits++; t0 ||= s.tick; } });
    let tgt = L[0]!, t0 = 0; for (let i = 0; i < 60 * 14; i++) { if (tgt.dead || hyp(tgt.x - p.x, tgt.z - p.z) > 3.2 || i % 45 === 0) { const w = (m: Actor): number => hyp(m.x - p.x, m.z - p.z) + (m.canAct ? 0 : 1); tgt = L.filter((m) => !m.dead).sort((x, y) => w(x) - w(y))[0]!; } if (!tgt) break; const far = hyp(tgt.x - p.x, tgt.z - p.z) > (cls === 'talisman' ? 9 : 3), k = [!far, false, false, false, false];
      s.step({ moveX: far ? Math.sign(tgt.x - p.x) * 0.7 : 0, moveZ: far ? Math.sign(tgt.z - p.z) * 0.7 : 0, smart: false, smartPressed: false, aimX: tgt.x, aimZ: tgt.z, hover: tgt.id, held: k, pressed: k, dodge: false, potion: false, assist: false, stand: true, interact: null }); const set = t0 && s.tick - t0 < 78;
      for (const m of L) { all++; const d = hyp(m.x - p.x, m.z - p.z); if (d < 3) near++; if (m.canAct && m.hitstop <= 0 && m.y < 0.3 + (m.def!.fly ?? 0)) { free++; if (m.def!.skills.some((k) => !k.chainOnly && k.token !== 'none' && d - p.radius >= k.range[0] && d - p.radius <= k.range[1])) { nf++; if (set) one++; } } if (set) on++; } } sec += 14; }
    F1 += one; N1 += on; F += nf; N += all; row.push(`${id} ${((nf / all) * 100).toFixed(0)}% 出手${((cast / sec) * 60).toFixed(0)} 断${((cut / sec) * 60).toFixed(0)} 挨${((bite / sec) * 60).toFixed(0)} 三米内${((near / all) * 100).toFixed(0)}%能动${((free / all) * 100).toFixed(0)}% 每只每秒中${(hits / sec / 5).toFixed(1)}`); }
    console.log(`${cls} ${lay} 一套之内 ${((F1 / N1) * 100).toFixed(1)}% 连打 14 秒 ${((F / N) * 100).toFixed(1)}%  | ${row.join(' | ')}`); }
}
