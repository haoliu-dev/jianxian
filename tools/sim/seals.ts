import { SEAL, SEALS } from '../../src/data/seals';
import { CLASS_IDS, type ClassId } from '../../src/data/types';
import { diffAt } from '../../src/data/curves';
import { Bot } from '../../src/sim/bot';
import { setPower } from '../../src/sim/powers';
import { resetSeals } from '../../src/sim/behaviors/seals';
import { BUILDS, dress } from './builds';

/** 渊印值几层：60 级成套机器人从 from 层起逐层往下打，每层三波怪群加一只金精英，110 秒内清完且不死才算过；报最深一层的平均。
 *  三枚一组是「五键配齐」的上限。机器人不会为渊印改打法，读数偏保守。用法: seals [种子数=4] [职业|all] [from=8] */
const PICK: Record<ClassId, string> = { sword: '剑气回响', talisman: '五雷天师', monk: '血煞法相' };
function deepest(cls: ClassId, seed: number, on: string[], from: number): number {
  resetSeals(); const s = dress(BUILDS.find((b) => b.name === PICK[cls])!, seed), p = s.player, b = new Bot(); b.autoEquip = false; s.debug.noSpawn = true; Object.assign(s.map.grid, { dist: () => 50, clear: () => true, resolve: () => undefined }); const hx = p.x, hz = p.z; for (const id of on) setPower(p, 'seal:' + id, SEAL.get(id)!.power);
  let miss = 0, best = from - 1; for (let L = from; L < from + 40 && miss < 2; L++) {
    s.diff = diffAt(L); p.dead = false; p.life = p.maxLife; s.hero.potions = 4; s.hero.momentum = 0; p.resource = p.stats.get('maxResource') / 2; for (const a of [...s.actors]) if (!a.good) s.despawn(a); s.telegraphs = []; s.projectiles = []; s.zones = []; p.teleport(hx, hz); let ok = true, t = 0;
    for (let w = 0; w < 4 && ok; w++) { const n = w === 3 ? 1 : 12; for (let i = 0; i < n; i++) { const m = s.spawnMonster(i % 6 === 5 ? 'dummy_archer' : 'walking_corpse', hx + Math.cos(i * 2.4) * (5 + (i % 5)), hz + Math.sin(i * 2.4) * (5 + (i % 5)), { level: 60, tier: w === 3 ? 'gold' : i === 0 ? 'blue' : 'trash' }); s.wake(m); }
      while (s.actors.some((m) => !m.good && !m.dead)) { s.step(b.next(s)); s.drops = []; if (t % 60 === 59) for (const m of s.actors) if (!m.good && !m.dead && Math.hypot(m.x - p.x, m.z - p.z) > 10) m.teleport(p.x + 5, p.z); if (p.dead || ++t > 110 * 60) { ok = false; break; } } }
    if (ok) { best = L; miss = 0; } else miss++;
  } return best;
}
export default function main(a: string[]): void {
  const n = Number(a[0] ?? 4), from = Number(a[2] ?? 8); for (const cls of a[1] && a[1] !== 'all' ? [a[1] as ClassId] : CLASS_IDS) {
    const avg = (on: string[]): number => Array.from({ length: n }, (_, i) => deepest(cls, i * 7 + 3, on, from)).reduce((x, y) => x + y, 0) / n; const base = avg([]); console.log(`\n## ${cls} ${PICK[cls]}：不带 ${base.toFixed(1)} 层`); const got = SEALS.map((d) => ({ d, v: avg([d.id]) - base }));
    for (const { d, v } of got.sort((x, y) => x.d.slot - y.d.slot)) console.log(`${d.name} ${v >= 0 ? '+' : ''}${v.toFixed(1)}`); const top = [0, 1, 2, 3, 4].map((k) => got.filter((g) => g.d.slot === k).sort((x, y) => y.v - x.v)[0]!.d); console.log(`五键配齐（${top.map((d) => d.name).join('、')}）+${(avg(top.map((d) => d.id)) - base).toFixed(1)}`);
  }
}
