import type { Fx, FxModule } from '../system';
import { KEY_COLOR } from '../../../data/charms';

/** 附魔特效：颜色跟着键走（普攻白、战技蓝、绝技金、闪避紫）。留在地上的一律细线，绝不像敌方预警。 */
const { primary: WHITE, core: BLUE, ultimate: GOLD, mobility: VIOLET } = KEY_COLOR;
/** 剑修的特效卷一律青色，见 charms_sword.ts */
const QING = 0x10e8d0;
const ring = (f: Fx, x: number, z: number, r: number, color: number, life = 0.4, thin = 0.12): void => { f.shader('ring', { x, z, scale: r * 1.12, life, color, color2: 0xffffff, bright: 1.9, params: [thin, 1, 0, 0] }); };
const spray = (f: Fx, x: number, z: number, color: number, n: number, s: number): void => { const y = f.groundY(x, z); f.emit({ tex: 'spark', n, x, y: y + 0.9, z, speed: [s * 0.5, s], up: [1, 4], gravity: 9, size: [0.03, 0.06], life: [0.2, 0.5], color, bright: 4.5, stretch: 0.05 }); };
const flare = (f: Fx, x: number, z: number, color: number, size: number, h = 1.1): void => { f.emit({ tex: 'flare', n: 1, x, y: f.groundY(x, z) + h, z, size: [size, size], life: [0.16, 0.2], color, bright: 4.5 }); f.light(x, f.groundY(x, z) + 1.2, z, color, 34, 8, 0.22); };

export const fx: FxModule = {
  recipes: {
    /** 擒龙：一圈白线向里收 */
    charm_gather(f, e) { const y = f.groundY(e.x, e.z); for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283, r = e.scale * (0.75 + Math.random() * 0.3), x = e.x + Math.sin(a) * r, z = e.z + Math.cos(a) * r; f.emit({ tex: 'streak', x, y: y + 0.5 + Math.random() * 0.6, z, dir: a + Math.PI, cone: 0.05, speed: [r * 3.4, r * 4.2], up: [0, 0.2], size: [0.2, 0.34], life: [0.2, 0.26], color: WHITE, bright: 3, stretch: 0.09 }); } f.shader('ring', { x: e.x, z: e.z, scale: e.scale * 1.05, grow: -0.85, life: 0.28, color: 0xb8c8ff, color2: 0xffffff, bright: 1.7, params: [0.1, 1, 0, 0] }); flare(f, e.x, e.z, WHITE, 1.4); },
    charm_crack(f, e) { spray(f, e.x, e.z, QING, 4 + Number(e.params?.n ?? 1) * 4, 5); },
    charm_pop(f, e) { flare(f, e.x, e.z, QING, 4.5); ring(f, e.x, e.z, e.scale * 1.4, QING, 0.5, 0.34); spray(f, e.x, e.z, 0xffffff, 20, 12); spray(f, e.x, e.z, QING, 36, 10); },
    /** 换影：原地立着一张比人高的纸人符，身上冒紫光，替你出手 */
    charm_echo(f, e) { const y = f.groundY(e.x, e.z); ring(f, e.x, e.z, 2.8, VIOLET, 0.6, 0.26); flare(f, e.x, e.z, VIOLET, 3.4, 1.4); spray(f, e.x, e.z, VIOLET, 18, 8); f.linger(1.3, (k) => { const a = Math.min(1, (1 - k) * 4), up = Math.min(1, k * 9), sway = Math.sin(k * 26) * 0.1; f.solid('paper', e.x, y + 1.25 * up, e.z, -1.5708, sway, 0, 3.5 * up * a, 0xe0b8ff, 1.5); for (let i = 0; i < 4; i++) f.sprite('glow', e.x, y + 0.4 + i * 0.55, e.z - 0.1, 0.75, VIOLET, 0.5 * a, 1.2); f.footRing(e.x, e.z, 1.2, VIOLET, 0.9 * a); }); },
    /** 跃冻：离开处一圈冰锥拔地而起，朝外张着，立一会儿才碎 */
    charm_leapfrost(f, e) { const y = f.groundY(e.x, e.z), R = e.scale; f.linger(1.5, (k) => { const h = Math.min(1, k * 11) * Math.min(1, (1 - k) * 5); for (let i = 0; i < 18; i++) { const o = i % 2, a = (i / 18) * 6.283, r = R * (o ? 0.56 : 0.86); f.solid('spike', e.x + Math.sin(a) * r, y + 0.5 * h, e.z + Math.cos(a) * r, -0.95, a, i, (o ? 1.6 : 2.3) * h, 0xb8e8ff, 1.5); } }); ring(f, e.x, e.z, R, 0x70c8ff, 0.5, 0.34); flare(f, e.x, e.z, 0x90d8ff, 3); f.emit({ tex: 'shard', n: 30, x: e.x, y: y + 0.6, z: e.z, spread: R * 0.5, speed: [3, 8], up: [3, 7], gravity: 12, size: [0.1, 0.24], life: [0.4, 0.8], color: 0xd0f0ff, bright: 2.2, spin: 7 }); },
    /** 涅槃：烧死的身上腾起一团赤火，火浪推开 */
    charm_phoenix(f, e) { const y = f.groundY(e.x, e.z); f.linger(0.62, (k) => { const open = Math.min(1, k * 4), a = Math.min(1, (1 - k) * 3), h = y + 0.9 + k * 2.6; for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { const t = 0.5 + i * 0.3 * open, L = (2.1 - i * 0.16) * open, c = [0xfff0b0, 0xffb030, 0xff7a18, 0xe04008]; for (let n = 0; n < 6; n++) { const u = (n + 1) / 6; f.sprite('glow', e.x + q * Math.sin(t + u * 0.35) * L * u, h + Math.cos(t + u * 0.35) * L * u - u * u * 0.3, e.z, 0.62 - u * 0.3, c[Math.min(3, Math.floor(u * 4))]!, a * 0.45, 1.3); } } f.sprite('flare', e.x, h + 0.5, e.z, 0.9 * a, 0xfff0b0, 1, 3); f.sprite('glow', e.x, h, e.z, 1.5, 0xff6a10, 0.55 * a, 1.6); }); ring(f, e.x, e.z, e.scale, 0xff6a10, 0.45, 0.36); f.emit({ tex: 'ember', n: 26, x: e.x, y: y + 0.7, z: e.z, spread: 0.4, speed: [e.scale, e.scale * 2.4], up: [1, 5], gravity: 4, size: [0.05, 0.11], life: [0.4, 0.8], color: 0xffa030, bright: 5 }); f.light(e.x, y + 1.5, e.z, 0xff8020, 60, 9, 0.3); },
    /** 血煞：身前一弧血浪，只在空中，不落地 */
    charm_blood(f, e) { const R = e.scale; for (const [s, l, b] of [[1.05, 0.44, 2.6], [0.74, 0.32, 1.9]] as const) f.shader('slash', { x: e.x, y: 0.8, z: e.z, dir: e.dir, scale: R * s, life: l, color: 0xe01018, color2: 0xffa890, bright: b, params: [2.4, 0.45, 1, Math.random() * 3] });
      f.linger(0.5, (k) => { const g = 1 - (1 - k) * (1 - k), h = Math.sin(Math.min(1, k * 1.15) * 3.14); for (let j = 0; j < 2; j++) for (let i = -5; i <= 5; i++) { const a = e.dir + (i + j * 0.5) * 0.22, r = 1.4 + (R - 1.4) * Math.max(0, g - j * 0.22), x = e.x + Math.sin(a) * r, z = e.z + Math.cos(a) * r; f.solid('spike', x, f.groundY(x, z) + 0.35 * h, z, -0.85, a, i, (2.6 - j * 0.8) * (i % 2 ? 0.7 : 1) * h, i % 3 ? 0x9c0a12 : 0xd01820, 1.25); } });
      const y = f.groundY(e.x, e.z); for (let i = -6; i <= 6; i++) { const a = e.dir + i * 0.19, r = R * 0.6; f.emit({ tex: 'drop', n: 3, x: e.x + Math.sin(a) * r, y: y + 0.9, z: e.z + Math.cos(a) * r, dir: a, cone: 0.3, speed: [5, 11], up: [2, 5], gravity: 12, size: [0.1, 0.26], life: [0.3, 0.6], color: 0xc00c14, add: 0, alpha: 0.95 }); } },
    /** 镜湖：滑倒处溅起碎冰 */
    charm_slip(f, e) { spray(f, e.x, e.z, 0xbfe6ff, 7, 4); },
    /** 降魔：一枚金印砸下 */
    charm_seal(f, e) { f.decal('seal', e.x, e.z, e.scale * 0.8, GOLD, 0.95, 0.6, e.dir, 1, 1.7); ring(f, e.x, e.z, e.scale, GOLD, 0.35, 0.2); flare(f, e.x, e.z, GOLD, 1.6, 0.6); spray(f, e.x, e.z, GOLD, 8, 7); },
    /** 还报：挨得越多，环越厚、碎光越多 */
    charm_repay(f, e) { const k = Number(e.params?.k ?? 0.3), y = f.groundY(e.x, e.z); ring(f, e.x, e.z, e.scale * 1.1, VIOLET, 0.6, 0.3 + k * 0.3); ring(f, e.x, e.z, e.scale * 0.6, 0xf0e0ff, 0.36, 0.2); flare(f, e.x, e.z, VIOLET, 3.4 + k * 3); spray(f, e.x, e.z, VIOLET, 30 + Math.round(k * 50), 15); f.shader('column', { x: e.x, z: e.z, scale: 0.9 + k * 0.5, life: 0.6, color: VIOLET, color2: 0xffffff, bright: 2, params: [9, 0.05, 0, 0] }); f.decal('crack', e.x, e.z, e.scale * 0.85, VIOLET, 0.9, 1.1, 1, 1, 2); f.light(e.x, y + 1.6, e.z, VIOLET, 70, 12, 0.35); },
    /** 还报：起点留一圈细紫线，里头一圈往外长，长满就炸 */
    charm_repay_mark(f, e) { const y = f.groundY(e.x, e.z); f.linger(2, (k) => { f.ground('ring', e.x, e.z, e.scale, 0, VIOLET, 0.75); f.ground('ring', e.x, e.z, e.scale * Math.max(0.08, k), 0, 0xe8d0ff, 0.95); const b = k > 0.75 ? 1 + Math.sin(k * 90) * 0.3 : 1; f.sprite('rune', e.x, y + 1.3, e.z, 0.55 * b, VIOLET, 1, 2.4); f.sprite('glow', e.x, y + 1.3, e.z, 0.9 * b, VIOLET, 0.5, 1.3); }); },
    /** 百衲：攒下的劲一下抖开，蓝白气浪推出去，身上罩一层 */
    charm_patch(f, e) { const y = f.groundY(e.x, e.z), R = e.scale; ring(f, e.x, e.z, R * 1.1, BLUE, 0.6, 0.4); ring(f, e.x, e.z, R * 0.7, 0xd8ecff, 0.42, 0.2); f.linger(0.55, (k) => { const g = 1 - (1 - k) * (1 - k), a = Math.min(1, (1 - k) * 3); for (let i = 0; i < 14; i++) { const q = (i / 14) * 6.283, r = 1.5 + (R - 1.5) * g, x = e.x + Math.sin(q) * r, z = e.z + Math.cos(q) * r; f.solid('spike', x, f.groundY(x, z) + 0.7, z, -0.25, q, i, 2.4 * a, 0x60b0ff, 2); } }); f.shader('dome', { x: e.x, z: e.z, scale: 2, life: 0.7, color: BLUE, color2: 0xffffff, bright: 0.9 }); spray(f, e.x, e.z, BLUE, 40, 14); f.light(e.x, y + 1.5, e.z, BLUE, 50, 11, 0.3); },
  },
  zones: {
    /** 镜湖：一片淡冰，边上一圈细白线，偶尔泛一点光 */
    charm_ice: { draw(f, z, x, y, zz, dt) { const R = (z.def.shape as { r: number }).r * z.size, k = Math.min(1, z.life, z.t * 4); f.ground('frost', x, zz, R * 1.1, 0.4, 0x9fd8ff, 0.5 * k); f.ground('ring', x, zz, R, 0, 0xe8f8ff, 0.35 * k); if (Math.random() < dt * 5 * k) { const a = Math.random() * 6.283, r = Math.random() * R * 0.9; f.emit({ tex: 'glow', x: x + Math.sin(a) * r, y: y + 0.12, z: zz + Math.cos(a) * r, size: [0.1, 0.2], life: [0.3, 0.6], color: 0xdff4ff, bright: 2 }); } } },
  },
  attach: {
    /** 降魔：几枚金印绕身，数得清 */
    charm_xiangmo(f, a, x, y, z, h) { const n = a.status('charm_xiangmo')?.stacks ?? 0; for (let i = 0; i < n; i++) { const q = (i / n) * 6.283 + f.time * 1.6; f.sprite('rune', x + Math.sin(q) * 1.05, y + h * 0.62, z + Math.cos(q) * 1.05, 0.3, GOLD, 1, 2); } },
    /** 破绽印：头顶一到三枚菱光，满三枚大亮，提示该放范围了 */
    charm_crack(f, a, x, y, z, h) { const n = a.status('charm_crack')?.stacks ?? 0, full = n >= 3; for (let i = 0; i < n; i++) f.sprite('shard', x + (i - (n - 1) / 2) * 0.52, y + h + 0.85, z, full ? 0.5 + Math.sin(f.time * 14) * 0.08 : 0.36, QING, 1, full ? 3 : 1.4); },
  },
};
