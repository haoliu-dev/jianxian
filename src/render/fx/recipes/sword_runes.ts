import type { Fx, FxModule, ProjectileVisual } from '../system';
import { ink, inward, per, sparks } from '../kit';

/** 剑修 c/d 符纹的专属表现；基础剑法在 sword.ts。材质语言：剑气=青白锐线+墨，金=宗门旧法，星=冷白。 */
const H = Math.PI / 2, TAU = 6.2832, s1 = Math.sin, c1 = Math.cos;
/** 弯月剑气，颜色可换 */
const moon = (c: number, c2: number): ProjectileVisual => ({
  draw(f, p, x, y, z, dt) { const d = p.dir; for (let i = -10; i <= 10; i++) { const u = i / 10, a = d + u * 1.45, r = 1.5 * p.ctx.size, px = x + s1(a) * r - s1(d) * 0.9, pz = z + c1(a) * r - c1(d) * 0.9, k = 1 - Math.abs(u) * 0.8; f.sprite('glow', px, y - 0.1, pz, 0.26 * k + 0.04, c, 0.4, 1); f.sprite('glow', px + s1(d) * 0.07, y - 0.1, pz + c1(d) * 0.07, 0.09 * k + 0.02, c2, 0.85, 2.2); } per(dt, 30, () => f.emit({ tex: 'ink', x, y: y - 0.6, z, spread: 1, dir: d, cone: 0.4, speed: [2, 5], size: [0.2, 0.45], grow: 0.4, life: [0.2, 0.4], color: 0x0c1418, add: 0, alpha: 0.6 })); f.lights.add(x, y, z, c, 26, 7); },
  hit: (f, x, y, z) => sparks(f, x, y, z, 7, c2, 6, 3),
});
function swordArray(f: Fx, x: number, y: number, z: number, t: number, size: number): void { const R = 4.3 * size, drop = Math.max(0, 1 - t * 5) * 6; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; f.sword(x + s1(a) * R, y + 1.05 + drop, z + c1(a) * R, Math.PI, a, 0, 1.1, 0xb8f0d8, 2); } for (let i = 0; i < 3; i++) { const a = f.time * (3 + i) + i * 2.1, r = R * (0.35 + 0.25 * i); f.sword(x + s1(a) * r, y + 0.5, z + c1(a) * r, H, a + 1.57, 0, 0.8, 0xc8ffe8, 2.4); } }

export const fx: FxModule = {
  recipes: {
    /** 踏云：脚下一缕云气 */
    cloud_step(f, e) { const y = f.groundY(e.x, e.z); f.emit({ tex: 'smoke', n: 7, x: e.x, y: y + 0.2, z: e.z, spread: 0.3, dir: e.dir + Math.PI, cone: 0.9, speed: [2, 5], drag: 3, size: [0.2, 0.4], grow: 0.8, life: [0.3, 0.55], color: 0xa8d8e8, add: 0.35, alpha: 0.3 }); f.shader('beam', { x: e.x - s1(e.dir) * 2, y: 0.25, z: e.z - c1(e.dir) * 2, dir: e.dir, scale: 2.4, life: 0.28, color: 0x70b8d8, color2: 0xe8faff, params: [0.7, 0, 0, 0], bright: 0.5 }); },
    needle_burst(f, e) { const y = f.groundY(e.x, e.z) + 1; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; f.shader('beam', { x: e.x, y: 1, z: e.z, dir: a, scale: e.scale * 1.5, life: 0.3, color: 0x6fc4ff, color2: 0xf4fcff, params: [0.2, 0, 0, 0], bright: 0.9 }); } f.shader('ring', { x: e.x, z: e.z, scale: e.scale * 1.15, life: 0.32, color: 0x6fb4ff, color2: 0xf0faff, bright: 1.3, params: [0.24, 1, 0, 0] }); sparks(f, e.x, y, e.z, 16, 0xbfe8ff, 9, 5); ink(f, e.x, y, e.z, 8, 6, 0.5); f.light(e.x, y, e.z, 0x9fd8ff, 45, 7, 0.18); },
    star_fall(f, e) { inward(f, e.x, f.groundY(e.x, e.z) + 0.8, e.z, 3, 16, 0xc8e0ff, 0.3); f.decal('array', e.x, e.z, 1.8, 0x9fc4ff, 0.7, 0.9, 0, 1, 1.3); },
  },
  projectiles: {
    /** 长虹：一线剑气，长 3 米 */
    sword_line: { draw(f, p, x, y, z, dt) { const sx = s1(p.dir), sz = c1(p.dir), far = p.dist > 7.5; const c = far ? 0xffc46a : 0x5fb0ff; for (let i = 0; i < 16; i++) { const k = 1 - i / 16; f.sprite('glow', x - sx * i * 0.2, y - 0.05, z - sz * i * 0.2, 0.24 * k + 0.04, c, 0.5 * k, 1.2); if (i < 9) f.sprite('glow', x + sx * 0.3 - sx * i * 0.16, y - 0.05, z + sz * 0.3 - sz * i * 0.16, 0.1 * k + 0.02, 0xf0faff, 0.9, 2.6); } f.sword(x, y - 0.05, z, H, p.dir, 0, 1.25, 0xe8f8ff, 2.2); per(dt, 34, () => f.emit({ tex: 'brush', x, y, z, dir: p.dir, cone: 0.12, speed: [3, 9], size: [0.18, 0.4], life: [0.12, 0.26], color: c, bright: 1.1, alpha: 0.7, stretch: 0.03 })); f.lights.add(x, y, z, c, 22, 6); }, hit: (f, x, y, z) => sparks(f, x, y, z, 9, 0xd8f0ff, 9, 3) },
    sword_wave_moon: moon(0x8f9ae0, 0xf4f4ff),
    star_sword: { draw(f, p, x, y, z) { f.sword(x, y + 1.2, z, Math.PI, p.id, 0, 1.25, 0xc8dcff, 2.6); f.sprite('streak', x, y + 2.1, z, 1.7, 0x80a8ff, 0.55, 1.5); f.sprite('flare', x, y + 0.6, z, 0.4, 0xe8f0ff, 0.8, 1.8); }, hit(f, x, _y, z) { const y = f.groundY(x, z); f.shader('ring', { x, z, scale: 1.5, life: 0.24, color: 0x6f9cff, params: [0.35, 0.8, 0, 0] }); f.emit({ tex: 'flare', n: 3, x, y: y + 0.4, z, spread: 0.5, up: [1, 3], size: [0.12, 0.28], life: [0.2, 0.45], color: 0xd8e8ff, bright: 2 }); f.decal('crack', x, z, 0.65, 0x060504, 0.7, 5); f.light(x, y + 0.7, z, 0x90b8ff, 22, 5, 0.14); } },
  },
  zones: {
    sword_wheel_outer: { draw(f, z, x, y, zz, dt) { const R = 4.3 * z.size; for (let i = 0; i < 8; i++) { const a = -f.time * 5.2 + (i / 8) * TAU, px = x + s1(a) * R, pz = zz + c1(a) * R; f.sword(px, y + 0.8, pz, H, a - H - 0.35, 0, 1.2, 0xffd890, 2); for (let j = 1; j <= 3; j++) { const b = a + j * 0.075; f.sprite('glow', x + s1(b) * R, y + 0.8, zz + c1(b) * R, 0.15 - j * 0.03, 0xffb050, 0.5, 1.5); } } per(dt, 12, () => { const a = Math.random() * TAU; f.emit({ tex: 'brush', x: x + s1(a) * R, y: y + 0.8, z: zz + c1(a) * R, dir: a - H, cone: 0.2, speed: [3, 6], size: [0.18, 0.36], life: [0.12, 0.25], color: 0xffc46a, alpha: 0.55 }); }); } },
    /** 可移动的剑阵：地面纹逐帧画，搬走后不留残印 */
    sword_array_shift: { draw(f, z, x, y, zz, dt) { const k = Math.min(1, z.t * 5) * Math.min(1, z.life * 3); f.ground('array', x, zz, 4.6 * z.size, f.time * 0.15, 0x5fe0b8, 0.5 * k); f.ground('circle', x, zz, 4.5 * z.size, 0, 0x03100c, 0.4 * k, 0); f.ground('ring', x, zz, 4.5 * z.size, 0, 0xffc46a, 0.5 * k); swordArray(f, x, y, zz, z.t, z.size); per(dt, 20, () => f.emit({ tex: 'streak', x, y: y + 0.5, z: zz, spread: 3.9 * z.size, size: [0.4, 0.9], life: [0.06, 0.14], color: 0x9fffe0, bright: 2.6 })); f.lights.add(x, y + 1.5, zz, 0x5fe0b8, 20, 8); } },
  },
  attach: {
    needles(f, a, x, y, z, h) { const n = a.status('sw_needle')?.stacks ?? 1; for (let i = 0; i < n; i++) { const q = i * 1.257 + a.id; f.sword(x + s1(q) * 0.42, y + h * (0.5 + (i % 3) * 0.12), z + c1(q) * 0.42, H + 0.3, q + Math.PI, 0, 0.62, 0x9fdcff, 2.2 + (n === 4 ? 1.2 * Math.max(0, s1(f.time * 16)) : 0)); } },
    heart_mark(f, a, x, y, z, h) { const n = a.status('sw_heart')?.stacks ?? 1; for (let i = 0; i < n; i++) f.sprite('glow', x + (i - (n - 1) / 2) * 0.17, y + h + 0.32, z, 0.075, 0x8fe0ff, 0.95, 2.2); },
    trace(f, _a, x, y, z, h, dt) { per(dt, 16, () => f.emit({ tex: 'leaf', x, y: y + h * Math.random(), z, spread: 0.5, up: [0.3, 1.2], size: [0.06, 0.12], life: [0.3, 0.6], color: 0x9fe8d0, add: 0.4, spin: 6 })); f.footRing(x, z, 0.85, 0x8fe0d0, 0.4); },
    sheathed(f, _a, x, y, z, h, dt) { per(dt, 26, () => { const q = Math.random() * TAU, r = 1.5; f.emit({ tex: 'ink', x: x + s1(q) * r, y: y + h * Math.random(), z: z + c1(q) * r, dir: q + Math.PI, cone: 0.1, speed: [3, 5], size: [0.12, 0.3], life: [0.22, 0.34], color: 0x0c1218, add: 0, alpha: 0.75 }); }); f.footRing(x, z, 1.1, 0xffc46a, 0.45); },
    exile(f, _a, x, y, z, h, dt) { for (let i = 0; i < 3; i++) { const a = f.time * 1.3 + i * 2.094; f.sword(x + s1(a) * 0.95, y + h * 0.75 + s1(f.time * 2 + i) * 0.12, z + c1(a) * 0.95, Math.PI, a, 0, 0.7, 0xffe0a0, 2.2); } per(dt, 14, () => f.emit({ tex: 'ember', x, y: y + 0.2, z, spread: 0.7, up: [1, 3], size: [0.025, 0.05], life: [0.6, 1.1], color: 0xffe2a8, bright: 3 })); f.lights.add(x, y + 1.4, z, 0xffd890, 12, 5); },
  },
};
