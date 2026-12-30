import fs from 'node:fs';
import { EventBus } from '../../src/core/events';
import { DB } from '../../src/data/registry';
import { CLASS_IDS, type ClassId } from '../../src/data/types';
import { StoryBot } from '../../src/sim/bot';
import { refreshHero } from '../../src/sim/hero';
import { deserialize, serialize, type SaveData } from '../../src/sim/save';
import { Sim } from '../../src/sim/sim';
import type { Row } from './act1';
import { Duelist, hero } from './duelist';
import { stage } from './stage';

/** 真实精英怪包打多久：随机词缀、随从、随行杂兵都按游戏的刷怪规则来，主角会受伤会喝药。每只从首击量到倒下。
 *  用法: elites <存档目录> [每档场数=30] [职业|all]。12 级现走主线，25/38 级用头目门口的存档，50 级用自然掉落的主角。 */
const AT: [number, string, string][] = [[12, 'zhenhun_tomb', ''], [25, 'xuezhu_sea', 'mb_bamboo'], [38, 'duantian_ridge', 'boss_wuxiang'], [50, 'siming_hall', '']];
const CN: Record<ClassId, string> = { sword: '剑修', talisman: '符修', monk: '体修' };
/** 从新档走主线，升到 lv 级时存下来 */
function walk(cls: ClassId, seed: number, lv: number): SaveData {
  const s = new Sim(new EventBus(), `el-${seed}`), bot = new StoryBot(); let exit: [string, string | undefined] | null = null; s.newHero(cls); s.onExit = (a, p) => { exit = [a, p]; }; s.enterArea('qingming_road');
  for (let i = 0; i < 60 * 60 * 60 && s.hero.level < lv; i++) { s.step(bot.next(s)); if (exit) { const [a, p] = exit as [string, string | undefined]; exit = null; s.enterArea(a, undefined, p); } }
  if (s.hero.level < lv) throw new Error(`${cls} ${seed} 一小时没走到 ${lv} 级`); return serialize(s);
}
const q = (l: number[], p: number): number => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * p))] ?? NaN;
export default function main(a: string[]): void {
  const dir = a[0]!, n = Number(a[1] ?? 30), only = a[2] ?? 'all', rnd = Math.random; console.log('| 级 | 职业 | 金：中位 / p90 秒 | 金：没打赢 | 金：每场药 | 蓝：中位 / p90 秒 | 蓝：没打赢 |\n|---|---|---|---|---|---|---|'); const notes: string[] = [];
  for (const [lv, area, door] of AT) for (const cls of CLASS_IDS) {
    if (only !== 'all' && only !== cls) continue; const packs = [...DB.packs.values()].filter((p) => p.area === area && !p.ambush && (p.minLevel ?? 0) <= lv);
    const saves = lv === 12 ? Array.from({ length: 6 }, (_, i) => walk(cls, i * 13 + 5, lv)) : door ? (JSON.parse(fs.readFileSync(`${dir}/hero_${cls}.json`, 'utf8')) as Row[]).flatMap((r) => r.hero[door] ?? []) : Array.from({ length: 6 }, (_, i) => serialize(hero(cls, lv, 11 + i * 17)));
    const out = { gold: { t: [] as number[], lost: 0, pot: 0 }, blue: { t: [] as number[], lost: 0, pot: 0 } };
    for (const rank of ['gold', 'blue'] as const) for (let k = 0; k < n; k++) {
      const s = new Sim(new EventBus(), `el-${cls}-${lv}-${k}`), o = out[rank]; s.debug.noSpawn = true; s.newHero(cls); deserialize(s, JSON.parse(JSON.stringify(saves[k % saves.length])) as SaveData); s.hero.level = lv; s.enterArea(area, k); refreshHero(s);
      const at = s.map.packs[(k * 7) % s.map.packs.length]!, foes = s.spawnPack({ ...at, pack: s.rng.weighted(packs, (p) => p.weight).id, rank, monster: undefined }), p = s.player, h = s.map.grid.nearest(at.x, at.z - 9, 0.6, 9) ?? at; p.teleport(h.x, h.z); p.life = p.maxLife; s.hero.potions = Math.round(p.stats.get('potionCharges')); s.hero.cds.clear(); const pot = s.hero.potions;
      let x = k * 7919 + 1; Math.random = () => ((x = (x * 48271) % 2147483647) / 2147483647); const line = stage(s, foes, true); if (!k) notes.push(`${rank === 'gold' ? '金' : '蓝'} ${line}`); const mark = foes.filter((f) => f.tier === rank), first = new Map<number, number>(); foes.forEach((f) => s.wake(f));
      s.bus.on('hit', (e) => { if (e.byPlayer && !first.has(e.target)) first.set(e.target, s.time); }); s.bus.on('actor:death', (e) => { if (mark.some((m) => m.id === e.actor)) o.t.push(s.time - (first.get(e.actor) ?? s.time)); });
      const bot = new Duelist(); for (let i = 0; i < 90 * 60 && !p.dead && mark.some((m) => !m.dead); i++) s.step(bot.next(s)); Math.random = rnd; if (mark.some((m) => !m.dead)) o.lost++; o.pot += (pot - s.hero.potions) / n;
    }
    const f = (o: typeof out.gold): string => `${q(o.t, 0.5).toFixed(1)} / ${q(o.t, 0.9).toFixed(1)}`; console.log(`| ${lv} | ${CN[cls]} | ${f(out.gold)} | ${out.gold.lost}/${n} | ${out.gold.pot.toFixed(1)} | ${f(out.blue)} | ${out.blue.lost}/${n} |`);
  }
  console.log('\n每组第一场：\n' + notes.join('\n'));
}
