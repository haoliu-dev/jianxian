import { afterEach, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/events';
import { way } from '../src/ui/way';
import { Sim } from '../src/sim/sim';
import { actStart, markAct, markRun } from './helpers/markbot';

/** 日常 1 个种子；发版前 GUIDE_SEEDS=10 跑满。 */
const SEEDS = Number(process.env.GUIDE_SEEDS ?? 1);
/** 路线按每帧毫秒数分摊着铺：换成假时钟，同一种子每次结果都一样，不随机器忙闲变。快=一帧铺一大片，慢=一帧只铺最少的一份。 */
const clock = (tick: number): void => { let t = 0; vi.spyOn(performance, 'now').mockImplementation(() => (t += tick)); };
afterEach(() => void vi.restoreAllMocks());
for (const [name, tick] of [['快机器', 0.05], ['慢机器', 2]] as const) it(`只跟屏幕标记走（${name}）：从开局到裘三倒下，不寻路、不按 V，一步不卡`, () => {
  clock(tick);
  for (let i = 0; i < SEEDS; i++) { const r = markRun('mk' + i), w = `种子${i} ${r.steps.map((s) => `${s.id}:${s.t.toFixed(0)}`).join(' ')}`; expect(r.end, w).toBe('ok'); expect(r.steps.find((s) => s.id === 'm1_1#4')!.t, w).toBeLessThan(120); expect(r.doors[0], w).toBeLessThan(100); expect(r.stuck, w + ' 顶墙').toBeLessThan(30); expect(r.flips, w + ' 箭头来回跳').toBeLessThan(12); }
}, 900_000);
/** 第二、三幕各一局短样本（伤害放大，只验路不验难度）；三派多种子带真存档的全量：node tools/sim/run.mjs markacts 1,2,3 8 all 2 */
for (const [act, cn, cls] of [[2, '第二幕', 'talisman'], [3, '第三幕', 'monk']] as const) it(`只跟屏幕标记走：${cn}从镇上接任务到这一幕了结，一步不卡`, () => {
  clock(2); const r = markAct(act, actStart(cls, 'mk0', act), 'mk0', 300, 20), w = r.steps.map((s) => `${s.id}:${s.t.toFixed(0)}`).join(' ') + JSON.stringify(r.stops); expect(r.end, w).toBe('ok'); expect(r.worst, w + ' 顶墙').toBeLessThan(15); expect(r.flips, w + ' 箭头来回跳').toBeLessThan(12);
}, 600_000);

it('从不点地的手柄玩家，箭头也认得挡脚的石碑和箱子', () => {
  clock(2); const s = new Sim(new EventBus(), 'mk0'); s.newHero('sword'); s.enterArea('zhenhun_tomb', 901751697); const g = s.map.grid, o = s.objects.find((q) => (q.kind === 'lore' || q.kind === 'chest') && q.radius > 0)!; expect(g.solid).toBeNull();
  for (let i = 0; i < 60; i++) { s.time += 1 / 60; way(s); } expect(g.solid && g.solid[g.cz(o.z) * g.cols + g.cx(o.x)], '挡脚处').toBeLessThan(0);
});
