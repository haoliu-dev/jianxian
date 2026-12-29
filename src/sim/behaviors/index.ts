import type { Ctx } from '../actor';
import type { Sim } from '../sim';

/**
 * 自定义行为。src/sim/behaviors/<任意>.ts 导出 `behaviors: Record<string, Behavior>` 即自动注册，
 * 供 { kind:'call', fn } 、Boss arena、世界事件脚本使用。
 */
export type Behavior = (sim: Sim, ctx: Ctx, args: Record<string, number | string | boolean>) => void;
const mods = import.meta.glob<{ behaviors?: Record<string, Behavior> }>(['./*.ts', '!./index.ts'], { eager: true });
let table: Map<string, Behavior> | null = null;
export function behavior(id: string): Behavior {
  if (!table) { table = new Map(); for (const m of Object.values(mods)) for (const [k, f] of Object.entries(m.behaviors ?? {})) { if (table.has(k)) throw new Error(`重复行为 ${k}`); table.set(k, f); } }
  const f = table.get(id); if (!f) throw new Error(`未注册行为 ${id}`); return f;
}
