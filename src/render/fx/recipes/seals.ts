import type { Fx, FxModule } from '../system';
import { KEY_COLOR } from '../../../data/seals';

/** 渊印：颜色跟着键走（普攻白、范围蓝、护身翠、绝技金、身法紫）。留在地上的一律细线，绝不像敌方预警。 */
const [WHITE, BLUE, JADE, GOLD, VIOLET] = KEY_COLOR;
const ring = (f: Fx, x: number, z: number, r: number, color: number, life = 0.4, thin = 0.12): void => { f.shader('ring', { x, z, scale: r * 1.12, life, color, color2: 0xffffff, bright: 1.9, params: [thin, 1, 0, 0] }); };
const spray = (f: Fx, x: number, z: number, color: number, n: number, s: number): void => { const y = f.groundY(x, z); f.emit({ tex: 'spark', n, x, y: y + 0.9, z, speed: [s * 0.5, s], up: [1, 4], gravity: 9, size: [0.03, 0.06], life: [0.2, 0.5], color, bright: 4.5, stretch: 0.05 }); };
const flare = (f: Fx, x: number, z: number, color: number, size: number, h = 1.1): void => { f.emit({ tex: 'flare', n: 1, x, y: f.groundY(x, z) + h, z, size: [size, size], life: [0.16, 0.2], color, bright: 4.5 }); f.light(x, f.groundY(x, z) + 1.2, z, color, 34, 8, 0.22); };

export const fx: FxModule = {
  recipes: {
    /** 聚潮：一圈白线向里收 */
    seal_gather(f, e) { const y = f.groundY(e.x, e.z); for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283, r = e.scale * (0.75 + Math.random() * 0.3), x = e.x + Math.sin(a) * r, z = e.z + Math.cos(a) * r; f.emit({ tex: 'streak', x, y: y + 0.5 + Math.random() * 0.6, z, dir: a + Math.PI, cone: 0.05, speed: [r * 3.4, r * 4.2], up: [0, 0.2], size: [0.2, 0.34], life: [0.2, 0.26], color: WHITE, bright: 3, stretch: 0.09 }); } f.shader('ring', { x: e.x, z: e.z, scale: e.scale * 1.05, grow: -0.85, life: 0.28, color: 0xb8c8ff, color2: 0xffffff, bright: 1.7, params: [0.1, 1, 0, 0] }); flare(f, e.x, e.z, WHITE, 1.4); },
    seal_crack(f, e) { spray(f, e.x, e.z, WHITE, 4 + Number(e.params?.n ?? 1) * 4, 5); },
    seal_pop(f, e) { flare(f, e.x, e.z, WHITE, 3); ring(f, e.x, e.z, e.scale, BLUE, 0.4, 0.3); spray(f, e.x, e.z, WHITE, 30, 11); spray(f, e.x, e.z, BLUE, 18, 8); },
    seal_refund(f, e) { ring(f, e.x, e.z, e.scale, BLUE, 0.35, 0.25); const y = f.groundY(e.x, e.z); f.emit({ tex: 'ember', n: 16, x: e.x, y: y + 0.3, z: e.z, spread: 0.7, up: [2, 4.5], size: [0.06, 0.13], life: [0.3, 0.6], color: BLUE, bright: 4 }); },
    seal_echo(f, e) { ring(f, e.x, e.z, e.scale, BLUE, 0.5, 0.2); const y = f.groundY(e.x, e.z); f.emit({ tex: 'glow', n: 6, x: e.x, y: y + 0.9, z: e.z, spread: 0.3, up: [0.2, 0.8], size: [0.4, 0.8], life: [0.4, 0.8], color: BLUE, bright: 1.3 }); },
    /** 还报：挨得越多，环越厚、碎光越多 */
    seal_repay(f, e) { const k = Number(e.params?.k ?? 0.3); ring(f, e.x, e.z, e.scale, JADE, 0.5, 0.18 + k * 0.4); ring(f, e.x, e.z, e.scale * 0.6, 0xc8ffe4, 0.32, 0.12); flare(f, e.x, e.z, JADE, 2.2 + k * 2); spray(f, e.x, e.z, JADE, 24 + Math.round(k * 40), 14); },
    seal_stride(f, e) { ring(f, e.x, e.z, e.scale, JADE, 0.4, 0.3); flare(f, e.x, e.z, JADE, 1.3); spray(f, e.x, e.z, JADE, 24, 9); },
    seal_reap(f, e) { flare(f, e.x, e.z, GOLD, 1.3); const y = f.groundY(e.x, e.z); f.emit({ tex: 'ember', n: 26, x: e.x, y: y + 0.6, z: e.z, spread: 0.6, up: [2, 6], size: [0.07, 0.16], life: [0.5, 1], color: GOLD, bright: 4.5 }); },
    seal_still(f, e) { ring(f, e.x, e.z, e.scale, GOLD, 0.6, 0.2); ring(f, e.x, e.z, e.scale * 0.55, GOLD, 0.4, 0.14); flare(f, e.x, e.z, GOLD, 1.2); },
    seal_trace(f, e) { flare(f, e.x, e.z, VIOLET, 1.5, 0.5); ring(f, e.x, e.z, e.scale, VIOLET, 0.3, 0.1); },
    seal_graze(f, e) { flare(f, e.x, e.z, 0xffffff, 3.6); flare(f, e.x, e.z, VIOLET, 2.4); ring(f, e.x, e.z, e.scale, VIOLET, 0.35, 0.16); spray(f, e.x, e.z, VIOLET, 26, 12); },
  },
  zones: {
    /** 留痕：贴地一道细紫圈，三枚剑光绕圈飞 */
    seal_trace: { spawn(f, z) { const s = z.def.shape; if (s.kind === 'circle') f.decal('ring', z.x, z.z, s.r * z.size, VIOLET, 0.55, z.dur, 0, 1, 1.1); }, draw(f, z, x, y, zz, dt) { const s = z.def.shape; if (s.kind !== 'circle') return; const R = s.r * z.size * 0.92, out = Math.min(1, (z.dur - z.t) * 3); for (let i = 0; i < 3; i++) { const a = f.time * 5.5 + i * 2.094, px = x + Math.sin(a) * R, pz = zz + Math.cos(a) * R; f.sprite('streak', px, y + 0.35, pz, 0.75 * out, VIOLET, 0.95, 3, 0.3, a + 1.571); if (Math.random() < dt * 40) f.emit({ tex: 'spark', x: px, y: y + 0.35, z: pz, up: [0.2, 1], size: [0.03, 0.06], life: [0.2, 0.4], color: VIOLET, bright: 3 }); } } },
  },
  attach: {
    /** 破绽印：头顶一到三枚菱光，满三枚转蓝，提示该放范围了 */
    seal_crack(f, a, x, y, z, h) { const n = a.status('seal_crack')?.stacks ?? 0, full = n >= 3; for (let i = 0; i < n; i++) f.sprite('shard', x + (i - (n - 1) / 2) * 0.52, y + h + 0.85, z, full ? 0.36 + Math.sin(f.time * 14) * 0.05 : 0.28, full ? BLUE : WHITE, 1, full ? 1.9 : 1.15); },
  },
};
