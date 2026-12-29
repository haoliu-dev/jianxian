import type { ActionDef, AnimId, DamageSpec, Effect, Element, HitWeight, MonsterSkillDef, Shape, StatusApply } from './types';
/** 写怪物招式的速记。预警一律先画圈再结算，圈画多大判定就多大。 */
export const circle = (r: number): Shape => ({ kind: 'circle', r });
export const arc = (r: number, angle: number): Shape => ({ kind: 'arc', r, angle });
export const line = (len: number, width: number): Shape => ({ kind: 'line', len, width });
/** 内径到外径的圆环 */
export const donut = (inner: number, outer: number): Shape => ({ kind: 'ring', r: (inner + outer) / 2, width: outer - inner });

export interface HitOpt { knock?: number; up?: number; st?: StatusApply[]; stagger?: number }
const WT = (c: number): HitWeight => (c >= 3 ? 'massive' : c >= 1.6 ? 'heavy' : c >= 0.6 ? 'medium' : 'light');
export function dmg(coef: number, element: Element = 'physical', o: HitOpt = {}): DamageSpec {
  return { coef, element, weight: WT(coef), ...(o.knock !== undefined ? { knock: o.knock } : {}), ...(o.up !== undefined ? { up: o.up } : {}), ...(o.stagger !== undefined ? { stagger: o.stagger } : {}), ...(o.st ? { statuses: o.st } : {}) };
}
export const fx = (id: string, scale = 1, params?: Record<string, number | string>, o: Partial<Extract<Effect, { kind: 'fx' }>> = {}): Effect => ({ kind: 'fx', id, scale, ...(params ? { params } : {}), ...o });
/** 以原点结算（用在 telegraph/onEnd/onLand 里） */
export const hitAt = (shape: Shape, d: DamageSpec): Effect => ({ kind: 'strike', anchor: 'origin', shape, damage: d });
/** 以自身结算（用在动作 timeline 里） */
export const hitSelf = (shape: Shape, d: DamageSpec, turn?: number): Effect => ({ kind: 'strike', shape, damage: d, ...(turn !== undefined ? { turn } : {}) });
export const shake = (strength: number): Effect => ({ kind: 'shake', strength });
export const call = (fn: string, args: Record<string, number | string | boolean> = {}): Effect => ({ kind: 'call', fn, args });
/** 地面预警 → time 秒后在原地执行 */
export const tele = (shape: Shape, time: number, run: Effect[], o: Partial<Extract<Effect, { kind: 'telegraph' }>> = {}): Effect => ({ kind: 'telegraph', shape, time, do: run, ...o });
/** 按形状给一份默认爆发特效 */
export function boomFx(s: Shape, el: Element): Effect {
  const c = EL[el]; const base = { anchor: 'origin' as const };
  if (s.kind === 'line') return fx('line_burst', 1, { len: s.len, width: s.width, el, ...c }, base);
  if (s.kind === 'ring') return fx('ring_burst', s.r, { width: s.width, el, ...c }, base);
  if (s.kind === 'arc') return fx('arc_burst', s.r, { angle: s.angle, el, ...c }, base);
  return fx('mob_burst', s.r, { el, ...c }, base);
}
export const EL: Record<Element, { color: number; color2: number }> = {
  physical: { color: 0x9a7040, color2: 0xffe0a0 }, fire: { color: 0xff4a10, color2: 0xffd890 }, lightning: { color: 0x4a78ff, color2: 0xeaf2ff },
  cold: { color: 0x3a90d8, color2: 0xe4f6ff }, poison: { color: 0x5a8a1c, color2: 0xd8f080 }, holy: { color: 0xc08a2a, color2: 0xfff0c0 },
};
/** 预警 + 默认特效 + 伤害 一条龙 */
export const blast = (s: Shape, time: number, d: DamageSpec, o: Partial<Extract<Effect, { kind: 'telegraph' }>> & { also?: Effect[]; shake?: number } = {}): Effect => {
  const { also, shake: k, ...rest } = o; return tele(s, time, [boomFx(s, d.element), hitAt(s, d), ...(k ? [shake(k)] : []), ...(also ?? [])], rest);
};
/** 一招：at 为出手点（即前摇长度），tail 为收招（玩家的反击窗口）。 */
export function move(anim: AnimId, at: number, tail: number, run: Effect[], more: Partial<ActionDef> & { also?: { at: number; do: Effect[] }[] } = {}): ActionDef {
  const { also, ...rest } = more; return { anim, duration: at + tail, timeline: [{ at, do: run }, ...(also ?? [])], ...rest };
}
export type SK = MonsterSkillDef;

type TO = Partial<Extract<Effect, { kind: 'telegraph' }>> & { also?: Effect[]; shake?: number };
/** 一串圆依次向前推进 */
export const march = (r: number, n: number, step: number, gap: number, time: number, d: DamageSpec, o: TO & { from?: number } = {}): Effect[] => { const { from = step, ...q } = o; return Array.from({ length: n }, (_, i) => blast(circle(r), time, d, { ...q, forward: from + step * i, delay: (q.delay ?? 0) + gap * i })); };
/** 从中心放射 n 条直线 */
export const spokes = (n: number, len: number, width: number, time: number, d: DamageSpec, o: TO & { offset?: number } = {}): Effect[] => { const { offset = 0, ...q } = o; return Array.from({ length: n }, (_, i) => blast(line(len, width), time, d, { ...q, turn: offset + (360 / n) * i })); };
/** 同心圆环：inner 起，每环宽 w，依次炸开（往里走或往外走） */
export const rings = (inner: number, w: number, n: number, gap: number, time: number, d: DamageSpec, o: TO & { inward?: boolean } = {}): Effect[] => { const { inward, ...q } = o; return Array.from({ length: n }, (_, i) => { const k = inward ? n - 1 - i : i; const a = inner + w * k; return blast(a <= 0 ? circle(w) : donut(a, a + w), time, d, { ...q, delay: (q.delay ?? 0) + gap * i }); }); };
/** 在 anchor 周围撒点轰炸；seek 为落在主角身边的概率 */
export const rain = (r: number, n: number, radius: number, gap: number, time: number, d: DamageSpec, o: TO & { seek?: number; at?: 'self' | 'aim' | 'target' | 'origin' } = {}): Effect => { const { seek = 0.3, at = 'target', ...q } = o; return { kind: 'scatter', count: n, radius, interval: gap, anchor: at, seekEnemies: seek, do: [blast(circle(r), time, d, { ...q, anchor: 'origin' })] }; };
/** 贴身一挥：预警 + 弧光 */
export const swing = (r: number, angle: number, d: DamageSpec, color?: number, flip = 0): Effect[] => [hitSelf(arc(r, angle), d), fx('claw_arc', r, { angle, ...(color !== undefined ? { color } : {}), flip })];
