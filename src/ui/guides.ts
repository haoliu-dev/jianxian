import type { Sim } from '../sim/sim';
import type { Guide } from '../sim/world_api';

export type { Guide }; export type Tone = Guide['tone'];
/** 走到这么近就收起屏幕标记，看目标本身的光 */
export const NEAR = 6;
/** 搜寻类任务在圈里找这么久还没着落，就直接指向最近的一处 */
const SEEK = 15;
/** 三类目标的统一配色：主线金、支线青、可交还绿。形状另有区别（圆点／三角／对勾），不只靠颜色。 */
export const TONE: Record<Tone, { css: string; hex: number; name: string }> = { main: { css: '#ffd24a', hex: 0xffcf5a, name: '主线' }, side: { css: '#46e0ff', hex: 0x4fd8ff, name: '支线' }, turnin: { css: '#6bf26a', hex: 0x70f070, name: '可交还' } };

let last: { sim: Sim; map: unknown; t: number; g: Guide[]; tr: string | null } | null = null; let hunt = { key: '', t: 0, at: 0 };
/** 各任务此刻的去处；一秒更新十次，屏幕标记、小地图、追踪栏、世界引路共用同一份。 */
export function guides(sim: Sim): Guide[] {
  if (!sim.map) return []; const tr = sim.world.tracked(); if (last && last.sim === sim && last.map === sim.map && last.tr === tr && Math.abs(sim.time - last.t) < 0.1) return last.g;
  const g = sim.world.guides().map((q) => (q.tracked && q.kind === 'search' ? seek(sim, q) : q)); last = { sim, map: sim.map, t: sim.time, g, tr }; return g;
}
function seek(sim: Sim, g: Guide): Guide {
  const S = sim.hero.quests[g.quest], key = `${g.quest}:${S?.step}:${S?.progress}`, dt = Math.max(0, Math.min(1, sim.time - hunt.at)); if (hunt.key !== key) hunt = { key, t: 0, at: sim.time }; hunt.at = sim.time;
  if (Math.hypot(g.x - sim.player.x, g.z - sim.player.z) < g.r + 2) hunt.t += dt; return hunt.t > SEEK ? { ...g, ...g.near, r: 0 } : g;
}
export const mainGuide = (sim: Sim): Guide | null => guides(sim).find((g) => g.tracked) ?? null;
export const metres = (sim: Sim, g: { x: number; z: number }): number => Math.round(Math.hypot(g.x - sim.player.x, g.z - sim.player.z));
/** 与地图同形的小标，图例、追踪栏、屏幕标记共用 */
export const toneIcon = (t: Tone): string => `<svg class="gi" viewBox="-12 -12 24 24" style="color:${TONE[t].css}"><circle r="9.5" fill="#0a0b0db0" stroke="currentColor" stroke-width="2.6"/>${t === 'main' ? '<circle r="4.4" fill="currentColor"/>' : t === 'side' ? '<path d="M0-5.6 5 3.8-5 3.8Z" fill="currentColor"/>' : '<path d="M-4.6 0-1 3.8 5-3.8" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>'}</svg>`;
