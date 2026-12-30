import { hyp } from '../../src/core/math';
import { EventBus } from '../../src/core/events';
import { DB } from '../../src/data/registry';
import type { ClassId } from '../../src/data/types';
import { emptyIntent } from '../../src/sim/player';
import { SLOT } from '../../src/sim/hero';
import { kit } from './stage';
import { Sim } from '../../src/sim/sim';

/** 边缘围堵巡检：沿可走区每一处边缘与墙角把主角放上去，一群怪从里侧压过来，主角一直往里走，看 2 秒内有没有挪动；挪不动就试一次闪避。
 *  陷进不可走处算“陷格”，被身体堵住算“围住”，按了闪避还在原地算“闪不出”。用法: node tools/sim/run.mjs edge [区域id…|act3] [每隔几米=6] [怪数=10] [怪id=本区重甲] [门派=sword] */
export default function run(args: string[]): void {
  const n0 = args.filter((a) => /^[\d.]+$/.test(a)).map(Number), gap = n0[0] ?? 6, n = n0[1] ?? 10, ids = args.filter((a) => !/^[\d.]+$/.test(a)), foe = ids.find((i) => DB.monsters.has(i));
  const cls = (args.find((a) => a === 'talisman' || a === 'monk') ?? 'sword') as ClassId;
  const areas = [...DB.areas.values()].filter((d) => ids.includes(d.id) || (ids.includes('act3') || !ids.some((i) => DB.areas.has(i))) && d.act === 3 && d.kind !== 'rift'); let bad = 0;
  for (const d of areas) {
    const s = new Sim(new EventBus(), 1); s.newHero(cls); s.hero.level = 36; s.debug.noSpawn = true; s.enterArea(d.id); kit(s); const g = s.map.grid, p = s.player, spots: { x: number; z: number; ux: number; uz: number }[] = [];
    for (let r = 1; r < g.rows - 1; r++) for (let c = 1; c < g.cols - 1; c++) { const x = g.wx(c), z = g.wz(r), q = g.dist(x, z); if (q < 0.42 || q > 0.95 || spots.some((o) => hyp(o.x - x, o.z - z) < gap)) continue; const e = 0.8; let ux = g.dist(x + e, z) - g.dist(x - e, z), uz = g.dist(x, z + e) - g.dist(x, z - e); const l = hyp(ux, uz); if (l < 0.05) continue; ux /= l; uz /= l; if (g.castDist(x, z, ux, uz, 5, 0.45) < 5) continue; /* 窄道里往里走就是对面墙，不算 */ spots.push({ x, z, ux, uz }); }
    const kind = foe ?? 'heaven_remnant', R = { sunk: 0, ring: 0, dodge: 0, cc: 0 }, say: string[] = [], took: number[] = []; let deep = 9, cine = 0, died = 0;
    for (const o of spots) {
      s.actors = s.actors.filter((a) => a === p); s.byId.clear(); s.byId.set(p.id, p); s.projectiles = []; s.zones = []; s.telegraphs = []; for (const st of [...p.statuses]) s.removeStatus(p, st.def.id); s.control.reset(); p.action = null; p.dash = null; p.dead = false; s.cine = null; p.kx = p.kz = p.staggerT = p.hitstop = 0; p.teleport(o.x, o.z); s.hero.cds.clear();
      for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * Math.PI * 1.1 + Math.atan2(o.ux, o.uz), k = 1.6 + (i % 3) * 0.9, q = g.nearest(o.x + Math.sin(a) * k, o.z + Math.cos(a) * k, 0.46, 4); if (!q || !g.clear(q.x, q.z, o.x, o.z, 0.1)) continue; const m = s.spawnMonster(kind, q.x, q.z); if (m.ai) { m.ai.mode = 'chase'; m.ai.target = p.id; } }
      let lx = p.x, lz = p.z, still = 0, out = 0, held = 0, cause = '', tried = false; const hold = () => { const it = emptyIntent(); it.moveX = o.ux; it.moveZ = o.uz; it.aimX = p.x + o.ux * 3; it.aimZ = p.z + o.uz * 3; return it; };
      for (let t = 0; t < 60 * 12 && !tried && hyp(p.x - o.x, p.z - o.z) < 4 /* 走出 4 米就算脱身，再走就撞对面墙了 */; t++) { p.life = p.maxLife; if (s.cine) { s.cine = null; cine++; } s.step(hold()); if (p.dead) { died++; p.dead = false; s.respawnT = 0; p.life = p.maxLife; } const q = g.dist(p.x, p.z); deep = Math.min(deep, q); if (q < p.radius - 0.1) out++; if (!p.canAct || p.rooted) held++; if (hyp(p.x - lx, p.z - lz) > 0.4) { lx = p.x; lz = p.z; still = out = held = 0; } else if (++still >= 120) {
        cause = out > 60 ? 'sunk' : held > 60 ? 'cc' : 'ring'; tried = true; const x0 = p.x, z0 = p.z; for (let w = 0; w < 45; w++) { p.life = p.maxLife; s.cine = null; const it = hold(); if (!w) { it.dodge = true; it.pressed[SLOT.mobility] = true; } s.step(it); } if (hyp(p.x - x0, p.z - z0) < 1.5) { R.dodge++; cause += '+dodge'; }
        if (cause.startsWith('sunk')) R.sunk++; else if (cause.startsWith('cc')) R.cc++; else R.ring++; if (cause !== 'ring' && say.length < 6) say.push(`${cause}(${x0.toFixed(1)},${z0.toFixed(1)}) 离边 ${g.dist(x0, z0).toFixed(2)} → 闪后挪 ${hyp(p.x - x0, p.z - z0).toFixed(1)}米`); } }
    }
    bad += R.sunk + R.dodge; console.log(`${d.id.padEnd(16)} 边缘 ${spots.length} 处 | 陷格 ${R.sunk} 围住 ${R.ring} 硬控 ${R.cc} 闪不出 ${R.dodge} | 最深离边 ${deep.toFixed(2)} 过场帧 ${cine} 死 ${died}`); for (const l of say) console.log('   ' + l);
  }
  console.log(bad ? '未达标' : '达标'); if (bad) process.exitCode = 1;
}
