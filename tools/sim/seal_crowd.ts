import { SEAL } from '../../src/data/seals';
import { diffAt } from '../../src/data/curves';
import { need, DB } from '../../src/data/registry';
import { hyp } from '../../src/core/math';
import { CLASS_IDS, type ClassId } from '../../src/data/types';
import type { Intent } from '../../src/sim/player';
import type { Sim } from '../../src/sim/sim';
import { setPower } from '../../src/sim/powers';
import { resetSeals } from '../../src/sim/behaviors/seals';
import { cdOf, costOf, SLOT } from '../../src/sim/hero';
import { BUILDS, dress } from './builds';
import { Duelist } from './duelist';
import { stage } from './stage';
import { PICK } from './seal_guard';

/** 绝技渊印在怪群里值不值：60 级成套流派连打六队烬渊怪包(杂兵·蓝·杂兵·金·杂兵·金)，气血药水灵力一路带下去，同种子各打一遍。
 *  「等怪多」一组把绝技留到 7 米内至少 5 只再放。用法: seal_crowd [种子数=24] [职业|all] [层,层=10,25,40] [印,印] */
const WAVES = ['normal', 'blue', 'normal', 'gold', 'normal', 'gold'] as const;
class Holder extends Duelist {
  private held = 0; constructor(private wait: boolean) { super(0.12); }
  override next(s: Sim): Intent { const it = super.next(s), p = s.player; if (this.wait && it.pressed[SLOT.ultimate]) { if (s.enemiesIn(p, p.x, p.z, 7).length < 5 && ++this.held < 60) { it.pressed[SLOT.ultimate] = it.held[SLOT.ultimate] = false; const l = s.hero.slots[SLOT.core], k = l && cdOf(s, l.skill).charges > 0 && p.resource >= costOf(s, l.skill) ? SLOT.core : SLOT.primary; it.pressed[k] = it.held[k] = true; } else this.held = 0; } return it; }
}
interface Row { clear: number; dead: number; t: number[]; kills: number; time: number; hurt: number; pot: number }
function run(cls: ClassId, L: number, n: number, id: string, wait: boolean, show: boolean): Row {
  const r: Row = { clear: 0, dead: 0, t: [], kills: 0, time: 0, hurt: 0, pot: 0 }, rnd = Math.random;
  for (let i = 0; i < n; i++) {
    const s = dress(BUILDS.find((b) => b.name === PICK[cls])!, 11 + i * 17); s.debug.noSpawn = true; for (const a of DB.areas.values()) if (a.act > 0) s.hero.seen['area:' + a.id] = true;
    const rf = (s.world as unknown as { rf: { open(l: number): { seed: number } } }).rf.open(L); s.enterArea('rift', rf.seed); s.diff = diffAt(L); const p = s.player, packs = s.map.def.packs.map((k) => need(DB.packs, k)).filter((k) => !k.ambush); p.life = p.maxLife; const pot = (s.hero.potions = Math.round(p.stats.get('potionCharges'))); s.hero.cds.clear(); resetSeals(); if (id) setPower(p, 'seal:' + id, SEAL.get(id)!.power);
    let x = i * 7919 + 1; Math.random = () => ((x = (x * 48271) % 2147483647) / 2147483647); s.bus.on('hit', (e) => { if (e.target === p.id) r.hurt += e.amount / p.maxLife / n; }); const bot = new Holder(wait); let k = 0, w = 0;
    for (; w < WAVES.length && !p.dead && k < 240 * 60; w++) {
      const at = s.map.packs[(i * 5 + w * 3) % s.map.packs.length]!, h = s.map.grid.nearest(at.x, at.z - 9, 0.6, 9) ?? at; for (const a of s.actors) if (a.kind === 'monster' && !a.good) s.despawn(a); s.zones = s.zones.filter((z) => z.ctx.src.good); s.projectiles = []; p.teleport(h.x, h.z);
      const foes = s.spawnPack({ ...at, pack: packs[(i + w * 7) % packs.length]!.id, rank: WAVES[w]!, monster: undefined }); const line = stage(s, foes, true); if (show && !i && w < 2) console.log(line); foes.forEach((f) => s.wake(f)); const left = (): number => foes.filter((f) => !f.dead).length;
      while (left() && !p.dead && k < 240 * 60) { s.step(bot.next(s)); k++; } r.kills += foes.length - left();
    }
    Math.random = rnd; r.time += k; r.pot += (pot - s.hero.potions) / n; if (p.dead) r.dead++; else if (w === WAVES.length && k < 240 * 60) { r.clear++; r.t.push(k / 60); }
  } return r;
}
const med = (l: number[]): string => (l.length ? [...l].sort((a, b) => a - b)[l.length >> 1]!.toFixed(0) : '—');
export default function main(a: string[]): void {
  const n = Number(a[0] ?? 24), layers = (a[2] ?? '10,25,40').split(',').map(Number), ids = (a[3] ?? 'dingyuan,shoushi').split(',');
  for (const cls of a[1] && a[1] !== 'all' ? [a[1] as ClassId] : CLASS_IDS) for (const L of layers) {
    console.log(`\n## ${cls} 第 ${L} 层`); for (const id of ['', ...ids]) for (const wait of [false, true]) { const r = run(cls, L, n, id, wait, !id && !wait); console.log(`${id ? SEAL.get(id)!.name : '不带'}·${wait ? '等怪多' : '平常打'}  清完 ${r.clear}/${n}  死 ${r.dead}  清完用时 ${med(r.t)} 秒  每分钟杀 ${(r.kills / (r.time / 3600)).toFixed(0)}  承伤 ${(r.hurt * 100).toFixed(0)}%  喝药 ${r.pot.toFixed(1)}`); }
  }
}
