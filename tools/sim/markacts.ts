import fs from 'node:fs';
import { CLASS_IDS, type ClassId } from '../../src/data/types';
import type { SaveData } from '../../src/sim/save';
import { actSaves, markAct, type ActNo } from '../../tests/helpers/markbot';

/** 只看屏幕箭头推摇杆，三派走完各幕：到没到、顶墙最久几秒、停在哪。常规测试只留一局短的，全量在这里跑。
 *  用法: markacts [幕=2,3] [种子数=5] [职业=all] [时钟步=2] [存档缓存目录]。时钟步 2 等于慢机器(每帧只铺最少一份路线)，0.05 等于快机器；固定时钟，结果可复现。 */
const CN: Record<ClassId, string> = { sword: '剑修', talisman: '符修', monk: '体修' };
export default function main(a: string[]): void {
  const acts = (a[0] ?? '2,3').split(',').map(Number) as ActNo[], n = Number(a[1] ?? 5), only = a[2] ?? 'all', tick = Number(a[3] ?? 2), dir = a[4]; let t = 0; performance.now = () => (t += tick); let bad = 0, all = 0;
  for (const cls of CLASS_IDS) for (let k = 0; k < n; k++) {
    if (only !== 'all' && only !== cls) continue; const seed = `ma${k}`, f = dir && `${dir}/act_${cls}_${k}.json`; let sv: Partial<Record<ActNo, SaveData>> = f && fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as typeof sv) : {}; if (acts.some((x) => !sv[x])) { sv = actSaves(cls, seed, [1, 2, 3]); if (f) fs.writeFileSync(f, JSON.stringify(sv)); }
    for (const act of acts) { all++; if (!sv[act]) { bad++; console.log(`第${act}幕 ${CN[cls]} 种子${k} 没有存档`); continue; } const r = markAct(act, sv[act]!, seed); if (r.end !== 'ok') bad++; const S = r.stops.filter((q) => q.sec >= 6).sort((x, y) => y.sec - x.sec).slice(0, 3);
      console.log(`第${act}幕 ${CN[cls]} 种子${k} ${r.end === 'ok' ? '到达' : r.end} ${(r.t / 60).toFixed(1)}分 顶墙最长${r.worst}秒 共${r.jam}秒 箭头急转${r.flips} 寻路帧${r.auto} 最慢一步 ${[...r.steps].sort((x, y) => y.t - x.t).slice(0, 2).map((q) => `${q.id}:${q.t.toFixed(0)}秒`).join(' ')}${S.length ? ' 停在 ' + S.map((q) => `${q.area}/${q.seed}(${q.x.toFixed(1)},${q.z.toFixed(1)})${q.sec}秒`).join(' ') : ''}`); }
  }
  console.log(`共 ${all} 局，没走到 ${bad} 局`);
}
