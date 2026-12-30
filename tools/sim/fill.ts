import { EventBus } from '../../src/core/events';
import { DB } from '../../src/data/registry';
import type { ClassId } from '../../src/data/types';
import { StoryBot } from '../../src/sim/bot';
import { costOf, resourceInfo, SLOT } from '../../src/sim/hero';
import { Sim } from '../../src/sim/sim';

/** 真实主线里攒满一次绝技要多久：从新档照主线走，按等级段报交战秒、实际秒，以及慢在哪。
 *  交战 = 14 米内有醒着的怪。用法：node tools/sim/run.mjs fill [每派几局] [到几级] [职业] */
const BAND = [[6, 7], [8, 12], [13, 17], [18, 22], [23, 60]] as const, med = (l: number[]): number => [...l].sort((a, b) => a - b)[l.length >> 1] ?? NaN;
export default function main(a: string[]): void {
  const n = Number(a[0] ?? 3), top = Number(a[1] ?? 21);
  for (const cls of ['sword', 'talisman', 'monk'] as ClassId[]) { if (a[2] && a[2] !== cls) continue;
    const B = BAND.map(() => ({ eng: [] as number[], wall: [] as number[], sec: 0, act: 0, prim: 0, core: 0, cost: 0, kills: 0, ult: 0, idle: 0 })), first: string[] = [], boss: string[] = [];
    for (let k = 1; k <= n; k++) {
      const s = new Sim(new EventBus(), `fill-${k}`), bot = new StoryBot(); s.newHero(cls); let exit: [string, string | undefined] | null = null, eng = 0, t0 = 0, e0 = 0, full = 0, had = false; const b = () => B[BAND.findIndex(([, hi]) => s.hero.level <= hi)]!, seen = new Map<number, number>();
      s.bus.on('player:momentum', (e) => { if (s.hero.level < 6) return; if (e.filled) { if (!first[k - 1]) first[k - 1] = `${(eng - e0).toFixed(0)}/${(s.time - t0).toFixed(0)}`; else { b().eng.push(eng - e0); b().wall.push(s.time - t0); } full = eng; } else if (e.delta < 0) { b().ult++; b().idle += eng - full; e0 = eng; t0 = s.time; } });
      s.bus.on('skill:cast', (e) => { if (e.kind !== 'player') return; const d = DB.skills.get(e.skill); if (d?.category === 'primary') b().prim++; if (d?.category === 'core') { b().core++; b().cost += costOf(s, e.skill) / resourceInfo(cls).max; } });
      s.bus.on('actor:death', (e) => { if (e.kind === 'monster') { b().kills++; const h = seen.get(e.actor); if (h !== undefined) boss.push(`${DB.monsters.get(e.def)?.name ?? e.def}${s.hero.level}级 ${(s.time - h).toFixed(0)}s`); } });
      s.bus.on('hit', (e) => { const t = s.byId.get(e.target); if (e.byPlayer && t && (t.tier === 'miniboss' || t.boss) && !seen.has(e.target)) seen.set(e.target, s.time); });
      s.onExit = (x, p) => { exit = [x, p]; }; s.enterArea('qingming_road');
      for (let i = 0; i < 60 * 60 * 60 && s.hero.level < top; i++) {
        s.step(bot.next(s)); if (exit) { const [x, p] = exit as [string, string | undefined]; exit = null; s.enterArea(x, undefined, p); }
        const P = s.player; if (!had && s.hero.slots[SLOT.ultimate]) { had = true; e0 = eng; t0 = s.time; } if (s.actors.some((m) => m.kind === 'monster' && !m.good && !m.dead && m.ai && m.ai.mode !== 'idle' && m.ai.mode !== 'ambush' && Math.abs(m.x - P.x) < 14 && Math.abs(m.z - P.z) < 14)) { eng += 1 / 60; b().sec += 1 / 60; if (P.action) b().act += 1 / 60; }
      }
    }
    console.log(`${cls} 解锁后首次攒满 交战/实际秒 ${first.join(' ')} | ${boss.join('、')}`);
    B.forEach((q, i) => { if (q.eng.length) console.log(`  ${BAND[i]!.join('–')} 级 攒满 ${q.eng.length} 次：交战 中位 ${med(q.eng).toFixed(1)}s 最长 ${Math.max(...q.eng).toFixed(0)}s，实际 中位 ${med(q.wall).toFixed(0)}s 最长 ${Math.max(...q.wall).toFixed(0)}s | 每交战秒 普攻 ${(q.prim / q.sec).toFixed(2)} 范围 ${(q.core / q.sec).toFixed(2)}(${(q.cost / q.sec * 100).toFixed(0)}% 资源) 击杀 ${(q.kills / q.sec).toFixed(2)} 出招时间占 ${(q.act / q.sec * 100).toFixed(0)}% | 满后闲置 ${(q.idle / Math.max(1, q.ult)).toFixed(1)}s`); });
  }
}
