import type { Fx, FxModule } from '../system';
import { KEY_COLOR } from '../../../data/charms';

/** 附魔特效：颜色跟着键走（普攻白、战技蓝、绝技金、闪避紫）。留在地上的一律细线，绝不像敌方预警。 */
const { primary: WHITE, core: BLUE, ultimate: GOLD } = KEY_COLOR;
const ring = (f: Fx, x: number, z: number, r: number, color: number, life = 0.4, thin = 0.12): void => { f.shader('ring', { x, z, scale: r * 1.12, life, color, color2: 0xffffff, bright: 1.9, params: [thin, 1, 0, 0] }); };
const spray = (f: Fx, x: number, z: number, color: number, n: number, s: number): void => { const y = f.groundY(x, z); f.emit({ tex: 'spark', n, x, y: y + 0.9, z, speed: [s * 0.5, s], up: [1, 4], gravity: 9, size: [0.03, 0.06], life: [0.2, 0.5], color, bright: 4.5, stretch: 0.05 }); };
const flare = (f: Fx, x: number, z: number, color: number, size: number, h = 1.1): void => { f.emit({ tex: 'flare', n: 1, x, y: f.groundY(x, z) + h, z, size: [size, size], life: [0.16, 0.2], color, bright: 4.5 }); f.light(x, f.groundY(x, z) + 1.2, z, color, 34, 8, 0.22); };

export const fx: FxModule = {
  recipes: {
    /** 擒龙：一圈白线向里收 */
    charm_gather(f, e) { const y = f.groundY(e.x, e.z); for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283, r = e.scale * (0.75 + Math.random() * 0.3), x = e.x + Math.sin(a) * r, z = e.z + Math.cos(a) * r; f.emit({ tex: 'streak', x, y: y + 0.5 + Math.random() * 0.6, z, dir: a + Math.PI, cone: 0.05, speed: [r * 3.4, r * 4.2], up: [0, 0.2], size: [0.2, 0.34], life: [0.2, 0.26], color: WHITE, bright: 3, stretch: 0.09 }); } f.shader('ring', { x: e.x, z: e.z, scale: e.scale * 1.05, grow: -0.85, life: 0.28, color: 0xb8c8ff, color2: 0xffffff, bright: 1.7, params: [0.1, 1, 0, 0] }); flare(f, e.x, e.z, WHITE, 1.4); },
    charm_crack(f, e) { spray(f, e.x, e.z, WHITE, 4 + Number(e.params?.n ?? 1) * 4, 5); },
    charm_pop(f, e) { flare(f, e.x, e.z, WHITE, 3); ring(f, e.x, e.z, e.scale, BLUE, 0.4, 0.3); spray(f, e.x, e.z, WHITE, 30, 11); spray(f, e.x, e.z, BLUE, 18, 8); },
    charm_echo(f, e) { ring(f, e.x, e.z, e.scale, BLUE, 0.5, 0.2); const y = f.groundY(e.x, e.z); f.emit({ tex: 'glow', n: 6, x: e.x, y: y + 0.9, z: e.z, spread: 0.3, up: [0.2, 0.8], size: [0.4, 0.8], life: [0.4, 0.8], color: BLUE, bright: 1.3 }); },
    /** 血煞：身前一弧血浪，只在空中，不落地 */
    charm_blood(f, e) { for (const [s, l, b] of [[1, 0.34, 1.5], [0.72, 0.26, 1]] as const) f.shader('slash', { x: e.x, y: 0.8, z: e.z, dir: e.dir, scale: e.scale * s, life: l, color: 0xc01820, color2: 0xff9a80, bright: b, params: [1.3, 0.6, 1, Math.random() * 3] }); const y = f.groundY(e.x, e.z); for (let i = -6; i <= 6; i++) { const a = e.dir + i * 0.19, r = e.scale * 0.6; f.emit({ tex: 'ink', x: e.x + Math.sin(a) * r, y: y + 0.9, z: e.z + Math.cos(a) * r, dir: a, cone: 0.3, speed: [5, 9], up: [1, 3], gravity: 10, size: [0.1, 0.26], life: [0.3, 0.5], color: 0x8a0a10, add: 0, alpha: 0.9 }); } },
    /** 镜湖：滑倒处溅起碎冰 */
    charm_slip(f, e) { spray(f, e.x, e.z, 0xbfe6ff, 7, 4); },
    /** 降魔：一枚金印砸下 */
    charm_seal(f, e) { f.decal('seal', e.x, e.z, e.scale * 0.8, GOLD, 0.95, 0.6, e.dir, 1, 1.7); ring(f, e.x, e.z, e.scale, GOLD, 0.35, 0.2); flare(f, e.x, e.z, GOLD, 1.6, 0.6); spray(f, e.x, e.z, GOLD, 8, 7); },
    /** 还报：挨得越多，环越厚、碎光越多 */
    charm_repay(f, e) { const k = Number(e.params?.k ?? 0.3); ring(f, e.x, e.z, e.scale, GOLD, 0.5, 0.18 + k * 0.4); ring(f, e.x, e.z, e.scale * 0.6, 0xc8ffe4, 0.32, 0.12); flare(f, e.x, e.z, GOLD, 2.2 + k * 2); spray(f, e.x, e.z, GOLD, 24 + Math.round(k * 40), 14); },
  },
  zones: {
    /** 镜湖：一片淡冰，边上一圈细白线，偶尔泛一点光 */
    charm_ice: { draw(f, z, x, y, zz, dt) { const R = (z.def.shape as { r: number }).r * z.size, k = Math.min(1, z.life, z.t * 4); f.ground('frost', x, zz, R * 1.1, 0.4, 0x9fd8ff, 0.5 * k); f.ground('ring', x, zz, R, 0, 0xe8f8ff, 0.35 * k); if (Math.random() < dt * 5 * k) { const a = Math.random() * 6.283, r = Math.random() * R * 0.9; f.emit({ tex: 'glow', x: x + Math.sin(a) * r, y: y + 0.12, z: zz + Math.cos(a) * r, size: [0.1, 0.2], life: [0.3, 0.6], color: 0xdff4ff, bright: 2 }); } } },
  },
  attach: {
    /** 降魔：几枚金印绕身，数得清 */
    charm_xiangmo(f, a, x, y, z, h) { const n = a.status('charm_xiangmo')?.stacks ?? 0; for (let i = 0; i < n; i++) { const q = (i / n) * 6.283 + f.time * 1.6; f.sprite('rune', x + Math.sin(q) * 1.05, y + h * 0.62, z + Math.cos(q) * 1.05, 0.3, GOLD, 1, 2); } },
    /** 破绽印：头顶一到三枚菱光，满三枚转蓝，提示该放范围了 */
    charm_crack(f, a, x, y, z, h) { const n = a.status('charm_crack')?.stacks ?? 0, full = n >= 3; for (let i = 0; i < n; i++) f.sprite('shard', x + (i - (n - 1) / 2) * 0.52, y + h + 0.85, z, full ? 0.36 + Math.sin(f.time * 14) * 0.05 : 0.28, full ? BLUE : WHITE, 1, full ? 1.9 : 1.15); },
  },
};
