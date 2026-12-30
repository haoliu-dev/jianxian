import { expect, it } from 'vitest';
import { markRun } from './helpers/markbot';

/** 日常 1 个种子；发版前 GUIDE_SEEDS=10 跑满。 */
const SEEDS = Number(process.env.GUIDE_SEEDS ?? 1);
it('只跟屏幕标记走：从开局到裘三倒下，不寻路、不按 V，一步不卡', () => {
  for (let i = 0; i < SEEDS; i++) { const r = markRun('mk' + i), w = `种子${i} ${r.steps.map((s) => `${s.id}:${s.t.toFixed(0)}`).join(' ')}`; expect(r.end, w).toBe('ok'); expect(r.steps.find((s) => s.id === 'm1_1#4')!.t, w).toBeLessThan(120); expect(r.doors[0], w).toBeLessThan(100); expect(r.stuck, w + ' 顶墙').toBeLessThan(30); expect(r.flips, w + ' 箭头来回跳').toBeLessThan(12); }
}, 900_000);
