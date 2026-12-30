import { SEAL, SEALS } from '../../src/data/seals';
import { CLASS_IDS, type ClassId } from '../../src/data/types';
import { diffAt } from '../../src/data/curves';
import { Bot } from '../../src/sim/bot';
import { cdOf, SLOT } from '../../src/sim/hero';
import type { Intent } from '../../src/sim/player';
import { setPower } from '../../src/sim/powers';
import type { Sim } from '../../src/sim/sim';
import { resetSeals } from '../../src/sim/behaviors/seals';
import { BUILDS, dress } from './builds';

/** 渊印值几层：60 级成套机器人从 from 层起逐层往下打，每层三波怪群加一只金精英，110 秒内清完且不死才算过；连败两层为止，报最深一层的平均。
 *  缺成长，绝对层数偏低：dress() 的角色没有境界、心法、道行、部位强化，只能看带与不带的差。
 *  机器人会照渊印那句话改打法（见 Reader），不带印的一方用同一个机器人。不含守关头目。用法: seals [种子数=4] [职业|all] [from=8] */
const PICK: Record<ClassId, string> = { sword: '剑气回响', talisman: '五雷天师', monk: '血煞法相' };
const LIMIT = 110;
/** 读得懂渊印的机器人 */
export class Reader extends Bot {
  constructor(private on: Set<string>, private dashy = false) { super(); this.autoEquip = false; }
  override next(s: Sim): Intent {
    const it = super.next(s), p = s.player, foe = s.nearestEnemy(p, p.x, p.z, 9); if (it.dodge || !foe) return it; const on = this.on, near = s.enemiesIn(p, p.x, p.z, 4), mv = s.hero.slots[SLOT.mobility];
    if (on.has('pozhan') && foe.elite && (foe.status('seal_crack')?.stacks ?? 0) < 3 && Math.hypot(foe.x - p.x, foe.z - p.z) < 4 && p.resource < p.stats.get('maxResource') * 0.9) it.pressed[SLOT.core] = it.held[SLOT.core] = false;
    if (on.has('shoufang') && it.pressed[SLOT.core]) { let best = 0; for (const m of near.concat(s.enemiesIn(p, p.x, p.z, 8))) { const d = Math.hypot(m.x - p.x, m.z - p.z) || 1, ux = (m.x - p.x) / d, uz = (m.z - p.z) / d, k = s.enemiesIn(p, p.x, p.z, 9).filter((q) => (q.x - p.x) * ux + (q.z - p.z) * uz > 0 && Math.abs((q.x - p.x) * uz - (q.z - p.z) * ux) < 1.4).length; if (k > best) { best = k; it.aimX = m.x; it.aimZ = m.z; it.hover = 0; } } }
    const free = !!p.status('seal_stride'), n = mv ? cdOf(s, mv.skill).charges : 0;
    if (mv && near.length >= (foe.elite ? 1 : 3) && (free && n > 0 || (on.has('liuhen') || this.dashy) && n > 0 && s.zones.filter((z) => z.def.visual === 'seal_trace').length < 2)) { it.dodge = true; it.hover = 0; it.smart = false; it.aimX = foe.x; it.aimZ = foe.z; }
    return it;
  }
}
function floor(cls: ClassId, seed: number, on: string[]): (L: number) => { ok: boolean; t: number } {
  resetSeals(); const s = dress(BUILDS.find((b) => b.name === PICK[cls])!, seed), p = s.player, b = new Reader(new Set(on), cls === 'monk'); s.debug.noSpawn = true; Object.assign(s.map.grid, { dist: () => 50, clear: () => true, resolve: () => undefined }); const hx = p.x, hz = p.z; for (const id of on) setPower(p, 'seal:' + id, SEAL.get(id)!.power);
  return (L) => {
    s.diff = diffAt(L); p.dead = false; p.life = p.maxLife; s.hero.potions = 4; s.hero.momentum = 0; p.resource = p.stats.get('maxResource') / 2; for (const a of [...s.actors]) if (!a.good) s.despawn(a); s.telegraphs = []; s.projectiles = []; s.zones = []; p.teleport(hx, hz); let t = 0;
    for (let w = 0; w < 4; w++) { const n = w === 3 ? 1 : 12; for (let i = 0; i < n; i++) { const m = s.spawnMonster(i % 6 === 5 ? 'dummy_archer' : 'bandit_blade', hx + Math.cos(i * 2.4) * (4 + (i % 4)), hz + Math.sin(i * 2.4) * (4 + (i % 4)), { level: 60, tier: w === 3 ? 'gold' : i === 0 ? 'blue' : 'trash' }); s.wake(m); }
      while (s.actors.some((m) => !m.good && !m.dead)) { s.step(b.next(s)); s.drops = []; if (t % 60 === 59) for (const m of s.actors) if (!m.good && !m.dead && Math.hypot(m.x - p.x, m.z - p.z) > 10) m.teleport(p.x + 5, p.z); if (p.dead || ++t > LIMIT * 60) return { ok: false, t: t / 60 }; } }
    return { ok: true, t: t / 60 };
  };
}
function deepest(cls: ClassId, seed: number, on: string[], from: number): number { const go = floor(cls, seed, on); let miss = 0, best = from - 1; for (let L = from; L < from + 40 && miss < 2; L++) if (go(L).ok) { best = L; miss = 0; } else miss++; return best; }
export default function main(a: string[]): void {
  const n = Number(a[0] ?? 4), from = Number(a[2] ?? 8); for (const cls of a[1] && a[1] !== 'all' ? [a[1] as ClassId] : CLASS_IDS) {
    const avg = (on: string[], f = from): number => Array.from({ length: n }, (_, i) => deepest(cls, i * 7 + 3, on, f)).reduce((x, y) => x + y, 0) / n; const base = avg([]), f = Math.max(from, Math.floor(base) - 4); console.log(`\n## ${cls} ${PICK[cls]}：不带 ${base.toFixed(1)} 层`); const got = SEALS.map((d) => ({ d, v: avg([d.id], f) - base }));
    for (const { d, v } of got) console.log(`${d.name} ${v >= 0 ? '+' : ''}${v.toFixed(1)}`); const top = [0, 1, 2, 4].map((k) => got.filter((g) => g.d.slot === k).sort((x, y) => y.v - x.v)[0]!.d); console.log(`每键配齐（${top.map((d) => d.name).join('、')}）+${(avg(top.map((d) => d.id), f) - base).toFixed(1)}`);
  }
}
