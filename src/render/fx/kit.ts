import type { Actor } from '../../sim/actor';
import type { Fx } from './system';

/** 几份配方共用的笔法。三种电色：蓝=寻常天雷，金=天罚，紫=牵引/雷池。 */
export type P3 = [number, number, number];
export const VOLT = { blue: [0x9ab8ff, 0x3a60ff], gold: [0xffc850, 0xe08a08], violet: [0xc8b0ff, 0x6030e0], jade: [0xa8ffe0, 0x18a078], white: [0xffffff, 0xa8c4b8] } as const;
export type Volt = keyof typeof VOLT;

/** 折线电光：先折成大段，每段三层光丝叠出白芯彩边。 */
export function bolt(f: Fx, a: P3, b: P3, jag: number, size: number, life: number, volt: Volt = 'blue'): void {
  const [core, halo] = VOLT[volt]; const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), k = Math.max(2, Math.round(L / 0.9)); let p = a;
  for (let i = 1; i <= k; i++) {
    const u = i / k, w = i === k ? 0 : jag, r = (): number => (Math.random() - 0.5) * 2 * w; const q: P3 = [a[0] + (b[0] - a[0]) * u + r(), a[1] + (b[1] - a[1]) * u + r() * 0.5, a[2] + (b[2] - a[2]) * u + r()];
    // 每段一根拉长的光丝：外晕定色，芯子近白；段间略微交叠，拐角不断开
    const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 0.01, v = 0.02, seg = (w: number, color: number, bright: number, alpha: number, l: number): void => f.emit({ tex: 'glow', x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, z: (p[2] + q[2]) / 2, vel: [(q[0] - p[0]) / d * v, (q[1] - p[1]) / d * v, (q[2] - p[2]) / d * v], size: [w, w], life: [l * 0.75, l], color, bright, alpha, stretch: (d * 0.95) / v });
    const g = volt === 'gold'; seg(size * (g ? 5 : 3.4), halo, g ? 1.5 : 0.9, g ? 0.95 : 0.75, life); seg(size * 1.5, core, 2, 0.9, life); seg(size * (g ? 0.5 : 0.8), g ? 0xfff0b0 : 0xffffff, g ? 3 : 5, 1, life); // 金雷若用白芯，白天里看着就是普攻的白
    p = q;
  }
}
/** 一簇火舌：外焰橙红、芯子亮黄、偶尔飞火星。 */
export function flame(f: Fx, x: number, y: number, z: number, r: number): void {
  const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, k = 1 - 0.5 * d / Math.max(0.3, r);
  f.emit({ tex: 'glow', x: px, y: y + 0.1, z: pz, up: [1.2 * k, 2.6 * k], size: [0.16, 0.3], grow: -0.35, life: [0.25, 0.5], color: 0xff6418, color2: 0xc01c04, bright: 1.3, stretch: 0.12 });
  f.emit({ tex: 'glow', x: px, y: y + 0.08, z: pz, up: [0.8 * k, 1.6 * k], size: [0.07, 0.13], grow: -0.2, life: [0.15, 0.3], color: 0xffc060, bright: 3, stretch: 0.1 });
  if (Math.random() < 0.12) f.emit({ tex: 'ember', x: px, y: y + 0.3, z: pz, up: [2, 4], size: [0.02, 0.05], life: [0.5, 1], color: 0xffa040, bright: 5 });
}
/** 护身罩：三派护身共用。翠色罩壳扣在身上，脚下一圈实线；五招里只有护身有罩。 */
export function ward(f: Fx, a: Actor, x: number, z: number, h: number, dt: number): void { if (Math.floor(f.time / 0.5) !== Math.floor((f.time - dt) / 0.5)) f.shader('dome', { x, z, follow: a, scale: h * 0.82, life: 1, color: 0x18a068, color2: 0xa8ffd8, bright: 0.95 }); f.footRing(x, z, h * 0.8, 0x2fe098, 0.8); }
/** 每秒 rate 次的泊松触发，逐帧绘制里用 */
export const per = (dt: number, rate: number, fn: () => void): void => { for (let k = dt * rate; k > 0; k--) if (Math.random() < k) fn(); };
/** 一把向外的火星/电星 */
export const sparks = (f: Fx, x: number, y: number, z: number, n: number, color: number, speed = 7, up = 5): void => f.emit({ tex: 'spark', n, x, y, z, speed: [speed * 0.35, speed], up: [up * 0.25, up], gravity: 14, size: [0.03, 0.06], life: [0.2, 0.5], color, bright: 5, stretch: 0.05 });
/** 贴地扬尘 */
export const dust = (f: Fx, x: number, y: number, z: number, n: number, r: number, color = 0x2c2822): void => f.emit({ tex: 'smoke', n, x, y: y + 0.15, z, spread: r * 0.4, speed: [r * 0.8, r * 2], size: [0.3, 0.6], grow: 1, life: [0.35, 0.8], color, add: 0, alpha: 0.5, drag: 3 });
/** 崩起的碎石 */
export const rocks = (f: Fx, x: number, y: number, z: number, n: number, r: number, color = 0x453f38): void => f.emit({ tex: 'shard', n, x, y: y + 0.2, z, spread: r * 0.5, speed: [1, 2 + r], up: [4, 7 + r], gravity: 22, size: [0.07, 0.22], life: [0.5, 1.1], color, add: 0, spin: 10, bounce: true });
/** 墨点四溅 */
export const ink = (f: Fx, x: number, y: number, z: number, n: number, speed: number, size = 0.4): void => f.emit({ tex: 'ink', n, x, y, z, spread: 0.2, speed: [speed * 0.3, speed], up: [0, 1.6], size: [size * 0.5, size], grow: 0.4, life: [0.25, 0.6], color: 0x0c1218, add: 0, alpha: 0.8, drag: 4, spin: 3 });
/** 从 r 处向中心收拢的笔触 */
export const inward = (f: Fx, x: number, y: number, z: number, r: number, n: number, color: number, life = 0.3): void => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, d = r * (0.6 + Math.random() * 0.4); f.emit({ tex: 'brush', x: x + Math.sin(a) * d, y: y + Math.random() * 0.7, z: z + Math.cos(a) * d, dir: a + Math.PI, cone: 0.15, speed: [d / life * 0.7, d / life * 0.95], size: [0.14, 0.3], life: [life * 0.8, life], color, bright: 1.4, stretch: 0.05, alpha: 0.8 }); } };
