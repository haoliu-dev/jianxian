import { afterEach, expect, it, vi } from 'vitest';
import { markRun } from './helpers/markbot';

/** 日常 1 个种子；发版前 GUIDE_SEEDS=10 跑满。 */
const SEEDS = Number(process.env.GUIDE_SEEDS ?? 1);
/** 路线按每帧毫秒数分摊着铺：换成假时钟，同一种子每次结果都一样，不随机器忙闲变。快=一帧铺一大片，慢=一帧只铺最少的一份。 */
const clock = (tick: number): void => { let t = 0; vi.spyOn(performance, 'now').mockImplementation(() => (t += tick)); };
afterEach(() => void vi.restoreAllMocks());
for (const [name, tick] of [['快机器', 0.05], ['慢机器', 2]] as const) it(`只跟屏幕标记走（${name}）：从开局到裘三倒下，不寻路、不按 V，一步不卡`, () => {
  clock(tick);
  for (let i = 0; i < SEEDS; i++) { const r = markRun('mk' + i), w = `种子${i} ${r.steps.map((s) => `${s.id}:${s.t.toFixed(0)}`).join(' ')}`; expect(r.end, w).toBe('ok'); expect(r.steps.find((s) => s.id === 'm1_1#4')!.t, w).toBeLessThan(120); expect(r.doors[0], w).toBeLessThan(100); expect(r.stuck, w + ' 顶墙').toBeLessThan(30); expect(r.flips, w + ' 箭头来回跳').toBeLessThan(12); }
}, 900_000);
