import type { ClassId } from '../../src/data/types';
import { DB, need } from '../../src/data/registry';
import { STOP } from '../../src/data/curves';
import { Bot } from '../../src/sim/bot';
import { rollItem } from '../../src/sim/itemgen';
import { refreshHero } from '../../src/sim/hero';
import { fighter } from './class_compare';

/** 同种子、同装备、同一段怪群的成对对照：拾烬占伤害比、主角顿帧占比。改前=拆掉触发间隔 / 顿帧不设上限；改后=现行数值。用法 run.mjs ab_feel [种子数] */
interface Out { ember: number; stop: number; kills: number }
type Mode = 'now' | 'noIcd' | 'noCap';
function run(cls: ClassId, lv: number, seed: number, mode: Mode): Out {
  const L = need(DB.legendaries, 'leg_shijin'), power = L.power, keep = { ...STOP };
  if (mode === 'noIcd') L.power = (r) => { const q = power(r); for (const t of q.triggers ?? []) delete t.icd; return q; }; if (mode === 'noCap') Object.assign(STOP, { cap: 1e9, rate: 1e9 });
  const s = fighter(cls, lv, seed), p = s.player, b = new Bot(); b.autoEquip = false; s.hero.equip.ring1 = rollItem(s, lv, { legendary: 'leg_shijin', quality: 'legendary' }); refreshHero(s); if (mode === 'noCap') p.stopFuel = 1e9;
  let ember = 0, tot = 0, stop = 0, busy = 0, kills = 0, wave = 0, since = 0; s.bus.on('hit', (h) => { if (!h.byPlayer) return; tot += h.amount; if (h.skill.includes('leg_shijin')) ember += h.amount; }); s.bus.on('actor:death', (e) => { if (e.kind === 'monster') kills++; });
  for (let i = 0; i < 90 * 60; i++) {
    p.life = p.maxLife; if (++since > 480 || s.actors.filter((m) => !m.good && !m.dead).length <= 2) { wave++; since = 0; for (let k = 0; k < 14; k++) { const u = wave * 1.7 + k * 2.4, r = 4.5 + (k % 5) * 0.6; s.wake(s.spawnMonster('bandit_blade', p.x + Math.cos(u) * r, p.z + Math.sin(u) * r, { level: lv })); } }
    s.step(b.next(s)); if (p.action || p.hitstop > 0) { busy++; if (p.hitstop > 0) stop++; }
  }
  L.power = power; Object.assign(STOP, keep); return { ember: ember / tot, stop: stop / busy, kills: kills / 90 };
}
export default function main(a: string[]): void {
  const n = Number(a[0] ?? 3); void DB; const f = (x: number): string => (x * 100).toFixed(1) + '%';
  for (const lv of [25, 45, 60]) for (const c of ['sword', 'talisman', 'monk'] as const) {
    const col = (m: Mode, q: keyof Out): number[] => Array.from({ length: n }, (_, i) => run(c, lv, i * 17 + 5, m)[q]), avg = (l: number[]): number => l.reduce((x, y) => x + y, 0) / n, sh = (l: number[]): string => `${f(avg(l))}（${l.map(f).join(' ')}）`;
    console.log(`${lv} 级 ${c.padEnd(8)} 拾烬 ${sh(col('noIcd', 'ember'))} → ${sh(col('now', 'ember'))}` + (c === 'talisman' ? '' : `  顿帧 ${sh(col('noCap', 'stop'))} → ${sh(col('now', 'stop'))}`) + `  击杀/秒 ${avg(col('now', 'kills')).toFixed(1)}`);
  }
}
