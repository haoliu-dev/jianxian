import { SEAL } from '../../src/data/seals';
import { diffAt } from '../../src/data/curves';
import { CLASS_IDS, type ClassId } from '../../src/data/types';
import type { Intent } from '../../src/sim/player';
import type { Sim } from '../../src/sim/sim';
import { setPower } from '../../src/sim/powers';
import { inShape } from '../../src/sim/effects';
import { resetSeals } from '../../src/sim/behaviors/seals';
import { cdOf, SLOT } from '../../src/sim/hero';
import { spawnGuard } from '../../src/sim/world/guardian';
import { hero, Duelist } from './duelist';

/** 保命渊印在守关头目(第 5 层葛玄同)上值不值：成长档 60 级角色，先找不带印约五成胜率的难度，再每枚同种子各打一遍，看胜率、承伤、喝药。
 *  机器人照渊印那句话打，不带印的一方用同一套走位。用法: seal_guard [种子数=12] [职业|all] [印,印] [难度层,省去找难度] */
class Reader extends Duelist {
  private held = 0; constructor(private on: string) { super(0.12); }
  override next(s: Sim): Intent {
    const it = super.next(s), p = s.player, b = s.actors.find((a) => a.boss && !a.dead); if (!b) return it; const mv = s.hero.slots[SLOT.mobility], ready = !!mv && cdOf(s, mv.skill).charges > 0;
    const hot = s.telegraphs.filter((t) => !t.src.good && !t.dead && inShape(t.shape, t.x + Math.sin(t.dir) * t.forward, t.z + Math.cos(t.dir) * t.forward, t.dir, p.x, p.z, p.radius));
    // 擦身：护身在冷却、又有身法可用时，站住等到招式将落才闪
    if (this.on === 'cashen' && ready && hot.length) { const l = s.hero.slots[SLOT.guard]; if (l && cdOf(s, l.skill).charges < 1) { const left = Math.min(...hot.map((t) => t.time - t.t)); it.moveX = it.moveZ = 0; if (left < 0.22) { it.dodge = true; it.aimX = p.x + (p.x - b.x) * 3; it.aimZ = p.z + (p.z - b.z) * 3; } return it; } }
    // 定渊：绝技留到头目起手，最多留 6 秒
    if (this.on === 'dingyuan' && it.pressed[SLOT.ultimate]) { const cast = s.telegraphs.some((t) => t.src === b && !t.dead); if (!cast && ++this.held < 45) { it.pressed[SLOT.ultimate] = it.held[SLOT.ultimate] = false; it.pressed[SLOT.core] = it.held[SLOT.core] = true; } else this.held = 0; }
    // 踏罡：护身后的两次白送的身法拿来贴身出手
    if (p.status('seal_stride') && ready && !hot.length) { it.dodge = true; it.smart = false; it.hover = 0; it.moveX = it.moveZ = 0; it.aimX = b.x; it.aimZ = b.z; }
    return it;
  }
}
interface Row { win: number; t: number; hurt: number; pot: number; fx: number }
function run(cls: ClassId, L: number, n: number, id: string): Row {
  const r: Row = { win: 0, t: 0, hurt: 0, pot: 0, fx: 0 }, rnd = Math.random;
  for (let i = 0; i < n; i++) {
    const s = hero(cls, 60, 11 + i * 17); s.debug.noSpawn = true; s.hero.seen['area:qingming_road'] = true; const rf = (s.world as unknown as { rf: { open(l: number): { seed: number } } }).rf.open(5); s.enterArea('rift', rf.seed); s.diff = diffAt(L); const p = s.player, m = s.map.packs[Math.floor(s.map.packs.length * 0.5)] ?? s.map.marker('start')!; p.teleport(m.x, m.z); p.life = p.maxLife; s.hero.potions = Math.round(p.stats.get('potionCharges')); s.hero.cds.clear(); resetSeals(); if (id) setPower(p, 'seal:' + id, SEAL.get(id)!.power);
    let x = i * 7919 + 1; Math.random = () => ((x = (x * 48271) % 2147483647) / 2147483647); const b = spawnGuard(s, 5), bot = new Reader(id), pot = s.hero.potions; s.bus.on('hit', (e) => { if (e.target === p.id) r.hurt += e.amount / p.maxLife / n; }); s.bus.on('fx', (e) => { if (/^seal_(stride|still|graze)$/.test(e.id)) r.fx += 1 / n; }); let k = 0; for (; k < 360 * 60 && !p.dead && !b.dead; k++) s.step(bot.next(s)); Math.random = rnd; r.t += k / 60 / n; r.pot += (pot - s.hero.potions) / n; if (b.dead) r.win++;
  } return r;
}
const show = (n: number, r: Row): string => `胜 ${r.win}/${n}  ${r.t.toFixed(0)} 秒  承伤 ${(r.hurt * 100).toFixed(0)}%  喝药 ${r.pot.toFixed(1)}  触发 ${r.fx.toFixed(1)}`;
export default function main(a: string[]): void {
  const n = Number(a[0] ?? 12), ids = (a[2] ?? 'tagang,dingyuan,cashen').split(',');
  for (const cls of a[1] && a[1] !== 'all' ? [a[1] as ClassId] : CLASS_IDS) {
    let lo = 1, hi = 40, L = Number(a[3] ?? 0), base: Row | null = null; if (!L) for (let k = 0; k < 5; k++) { L = Math.round((lo + hi) / 2); base = run(cls, L, n, ''); if (Math.abs(base.win / n - 0.5) < 0.13) break; if (base.win > n / 2) lo = L; else hi = L; }
    base ??= run(cls, L, n, ''); console.log(`\n## ${cls} 难度同第 ${L} 层\n不带  ${show(n, base)}`); for (const id of ids) console.log(`${SEAL.get(id)!.name}  ${show(n, run(cls, L, n, id))}`);
  }
}
