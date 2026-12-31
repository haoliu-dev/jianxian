import type { Ctx } from '../actor';
import type { Sim } from '../sim';

/**
 * 自定义行为。src/sim/behaviors/<任意>.ts 导出 `behaviors: Record<string, Behavior>` 即自动注册，
 * 供 { kind:'call', fn } 、Boss arena、世界事件脚本使用。
 */
export type Behavior = (sim: Sim, ctx: Ctx, args: Record<string, number | string | boolean>) => void;
/** 写成函数、用到时才取：行为文件会绕回来引用本文件，打包后排在它后面，模块一载入就取会拿到空的 */
const mods = () => import.meta.glob<{ behaviors?: Record<string, Behavior> }>(['./*.ts', '!./index.ts'], { eager: true });
let table: Map<string, Behavior> | null = null;
/** 整张建好才留下，中途出错不留半张表 */
export function behaviorTable(): Map<string, Behavior> {
  if (table) return table; const t = new Map<string, Behavior>(); for (const m of Object.values(mods())) for (const [k, f] of Object.entries(m.behaviors ?? {})) { if (t.has(k)) throw new Error(`重复行为 ${k}`); t.set(k, f); } return (table = t);
}
export function behavior(id: string): Behavior {
  const f = behaviorTable().get(id); if (!f) throw new Error(`未注册行为 ${id}`); return f;
}
