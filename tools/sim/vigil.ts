import { EventBus } from '../../src/core/events';
import { StoryBot } from '../../src/sim/bot';
import { Sim } from '../../src/sim/sim';
import type { ClassId } from '../../src/data/types';

/** 守钟节奏：三派从新档走到荒祠村守钟，报总时长、最长没怪的间隔、杀敌数。用法: node tools/sim/run.mjs vigil [种子=1] */
export default function run(args: string[]): void {
  const rows = (['sword', 'talisman', 'monk'] as ClassId[]).map((cls) => {
    const bus = new EventBus(), s = new Sim(bus, args[0] ?? '1'), bot = new StoryBot(); let door: [string, string | undefined] | null = null, t = 0, kills = 0, gap = 0, worst = 0, fails = 0, gaps = ''; s.newHero(cls); s.onExit = (a, p) => { door = [a, p]; }; s.enterArea('qingming_road');
    const run = () => { const r = s.world.q.runs.get('m1_2'); return r?.step.kind === 'defend' ? r : null; }; bus.on('actor:death', (e) => { if (e.kind === 'monster' && run()?.on) kills++; if (e.kind === 'player' && run()) fails++; });
    for (let i = 0; i < 60 * 3600; i++) {
      s.step(bot.next(s)); if (door) { const [a, p] = door as [string, string | undefined]; door = null; s.enterArea(a, undefined, p); } const r = run(); if (!r?.on) { if (t && !r) break; continue; }
      // 没怪：钟周围 22 米内没有一只醒着的妖怪
      t++; const live = s.enemiesIn(s.player, r.home.x, r.home.z, 22).some((a) => a.ai?.mode !== 'idle' && a.ai?.mode !== 'ambush'); if (live) { if (gap > 180) gaps += (gap / 60).toFixed(1) + ' '; gap = 0; } else worst = Math.max(worst, ++gap);
    }
    return { 职业: cls, 级: s.hero.level, 总时长秒: +(t / 60).toFixed(1), 最长没怪秒: +(worst / 60).toFixed(1), '超3秒的空场': gaps, 杀敌: kills, 中途倒下: fails };
  }); console.table(rows);
}
