import { writeFileSync } from 'node:fs';
import { EventBus } from '../../src/core/events';
import { DB } from '../../src/data/registry';
import { StoryBot } from '../../src/sim/bot';
import { Sim } from '../../src/sim/sim';
import type { ClassId } from '../../src/data/types';

/** 第二、三幕主线逐步节奏：每步用时、最长无敌人间隔(16 米内没有活怪)、杀/分，三派各跑若干种子取平均。用法: node tools/sim/run.mjs acts [种子数=2] [输出.json] */
export default function run(args: string[]): void {
  interface Row { t: number; gap: number; over: number; kills: number; n: number; deaths: number; where: string } const all: Record<string, Record<string, Row>> = {}, area: Record<string, Record<string, Row>> = {}; const mix: Record<string, Record<string, number>> = {};
  for (const cls of ['sword', 'talisman', 'monk'] as ClassId[]) for (let k = 1; k <= Number(args[0] ?? 2); k++) {
    const bus = new EventBus(), s = new Sim(bus, String(k)), bot = new StoryBot(); let door: [string, string | undefined] | null = null, gap = 0, key = ''; const step: Record<string, Row> = {}, zone: Record<string, Row> = {}; s.newHero(cls); s.onExit = (a, p) => { door = [a, p]; }; s.enterArea('qingming_road');
    const both = (f: (r: Row) => void): void => { if (!key) return; const a = s.map.def.id; f((step[key] ??= { t: 0, gap: 0, over: 0, kills: 0, n: 1, deaths: 0, where: '' })); f((zone[a] ??= { t: 0, gap: 0, over: 0, kills: 0, n: 1, deaths: 0, where: '' })); };
    bus.on('actor:death', (e) => { if (e.kind !== 'monster') return; both((r) => r.kills++); const a = s.map.def.id; if (/^m[23]/.test(key)) { const m = (mix[a] ??= {}); m[e.def] = (m[e.def] ?? 0) + 1; } }); bus.on('player:death', () => both((r) => r.deaths++));
    const falls: Record<string, number> = {}; bus.on('voice', (e) => { for (const id of ['m1_1', 'm2_2', 'm3_2']) if (DB.quests.get(id)!.steps.some((q) => q.kind === 'escort' && q.fail?.text === e.text)) falls[id] = (falls[id] ?? 0) + 1; });
    for (let i = 0; i < 7200 * 60 && !s.hero.quests.m3_3?.done; i++) {
      s.step(bot.next(s)); if (door) { const [a, p] = door as [string, string | undefined]; door = null; gap = 0; s.enterArea(a, undefined, p); }
      const id = s.world.tracked() ?? '', S = s.hero.quests[id]; key = S && /^m[23]_/.test(id) ? `${id}#${S.step}` : ''; const P = s.player, town = s.map.def.kind === 'town' || !!s.cine || !!s.world.bossId && !!s.byId.get(s.world.bossId) && !s.byId.get(s.world.bossId)!.dead && Math.hypot(s.byId.get(s.world.bossId)!.x - P.x, s.byId.get(s.world.bossId)!.z - P.z) < 30;
      if (town || s.enemiesIn(P, P.x, P.z, 16).length) gap = 0; else gap += 1 / 60; both((r) => { r.t += 1 / 60; if (gap > r.gap) { r.gap = gap; r.where = `${P.x.toFixed(0)},${P.z.toFixed(0)}`; } if (gap > 8) r.over += 1 / 60; });
    }
    console.log(cls, k, s.hero.quests.m3_3?.done ? '通' : '未通 ' + key, (s.time / 60).toFixed(1) + '分', 'Lv' + s.hero.level, '护送倒下: 小满', falls.m1_1 ?? 0, '河灯', falls.m2_2 ?? 0, '末班', falls.m3_2 ?? 0);
    for (const [src, dst] of [[step, all], [zone, area]] as const) for (const [q, r] of Object.entries(src)) { const o = ((dst[q] ??= {})[cls] ??= { t: 0, gap: 0, over: 0, kills: 0, n: 0, deaths: 0, where: '' }); o.t += r.t; if (r.gap > o.gap) { o.gap = r.gap; o.where = r.where; } o.over += r.over; o.kills += r.kills; o.deaths += r.deaths; o.n++; }
  }
  const show = (m: typeof all, nm: (k: string) => string): void => { console.table(Object.fromEntries(Object.entries(m).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [nm(k), Object.fromEntries((['sword', 'talisman', 'monk'] as const).flatMap((c) => { const r = v[c]; return r ? [[c[0] + ' 秒', Math.round(r.t / r.n)], [c[0] + ' 最长空', +r.gap.toFixed(1)], [c[0] + ' 超8空秒', Math.round(r.over / r.n)], [c[0] + ' 杀/分', Math.round((r.kills / r.t) * 60)]] : []; }))]))); };
  show(all, (k) => { const [q, i] = k.split('#') as [string, string]; return k + ' ' + (DB.quests.get(q)!.steps[Number(i)]?.text ?? '').slice(0, 10); }); show(area, (k) => DB.areas.get(k)?.name ?? k);
  for (const [a, m] of Object.entries(mix)) { const T = Object.values(m).reduce((x, y) => x + y, 0); console.log(DB.areas.get(a)?.name ?? a, Object.entries(m).sort((x, y) => y[1] - x[1]).map(([d, n]) => `${DB.monsters.get(d)?.name ?? d} ${Math.round((n / T) * 100)}%`).join('  ')); }
  if (args[1]) writeFileSync(args[1], JSON.stringify({ all, area, mix }));
}
