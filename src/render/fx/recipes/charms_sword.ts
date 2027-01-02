import type { Fx, FxModule } from '../system';
import type { Zone } from '../../../sim/projectiles';

/** 剑修特效卷统一用青色：绝技是金、剑气是蓝，只有特效卷带出来的剑是青的，一眼分得出是哪张响了。 */
const QING = 0x10e8d0, PALE = 0xc8fff6, H = Math.PI / 2, s1 = Math.sin, c1 = Math.cos;
const ring = (f: Fx, x: number, z: number, r: number, life = 0.4, thin = 0.16, bright = 2): void => f.shader('ring', { x, z, scale: r * 1.12, life, color: QING, color2: PALE, bright, params: [thin, 1, 0, 0] });
const spray = (f: Fx, x: number, y: number, z: number, n: number, s: number): void => f.emit({ tex: 'spark', n, x, y, z, speed: [s * 0.5, s], up: [1, 4], gravity: 9, size: [0.035, 0.07], life: [0.2, 0.5], color: QING, bright: 5, stretch: 0.06 });
const flare = (f: Fx, x: number, y: number, z: number, size: number): void => { f.emit({ tex: 'flare', n: 1, x, y, z, size: [size, size], life: [0.16, 0.2], color: QING, bright: 4.5 }); f.light(x, y, z, QING, 34, 8, 0.22); };
const N = 10, radius = (z: Zone): number => (z.def.shape as { r: number }).r * z.size;
/** 一圈插地的大剑，剑间三道光索：里面的出不去 */
function fence(f: Fx, z: Zone, x: number, zz: number, ropes: boolean): void {
  const R = radius(z), at = (i: number): [number, number] => { const a = (i / N) * 6.283 + z.id; return [x + s1(a) * R, zz + c1(a) * R]; }, out = Math.min(1, z.life * 5);
  for (let i = 0; i < N; i++) {
    const [px, pz] = at(i), y = f.groundY(px, pz), drop = Math.max(0, 1 - Math.max(0, z.t - i * 0.018) * 8) * 7; f.sword(px, y + 1.6 + drop, pz, Math.PI, 0, 0, 2.2, QING, 2.8 * out); if (!ropes || z.t < 0.26) continue;
    const [qx, qz] = at(i + 1), L = Math.hypot(qx - px, qz - pz), yaw = Math.atan2(qx - px, qz - pz), p = Math.atan2(y - f.groundY(qx, qz), L); for (const h of [0.55, 1.1, 1.65]) f.solid('rail', px, y + h, pz, p, yaw, 0, L, i % 2 ? QING : 0x58ffe8, 1.5 * out);
  }
}
/** 青色大飞剑：身后拖一条长尾，落点炸一圈 */
const flying = { draw(f: Fx, p: import('../../../sim/projectiles').Projectile, x: number, y: number, z: number, dt: number) { const X = s1(p.dir), Z = c1(p.dir); f.sword(x - X * 0.9, y, z - Z * 0.9, H, p.dir, f.time * 9 + p.id, 1.75, QING, 3.2); for (let i = 1; i <= 8; i++) f.sprite('glow', x - X * i * 0.42, y, z - Z * i * 0.42, 0.3 - i * 0.03, QING, 0.75 - i * 0.07, 2.2); if (Math.random() < dt * 30) f.emit({ tex: 'streak', x, y, z, dir: p.dir, cone: 0.1, speed: [2, 5], size: [0.2, 0.4], life: [0.12, 0.25], color: PALE, bright: 2 }); f.glow(x, y, z, QING, 14, 5); },
  hit(f: Fx, x: number, y: number, z: number) { ring(f, x, z, 1.15, 0.28, 0.24); flare(f, x, y, z, 1.05); spray(f, x, y, z, 9, 8); } };

export const fx: FxModule = {
  recipes: {
    /** 飞剑离身的一瞬 */
    charm_volley(f, e) { const y = f.groundY(e.x, e.z); ring(f, e.x, e.z, 1.5, 0.3, 0.2); flare(f, e.x, y + 1.3, e.z, 2.2); spray(f, e.x, y + 1.3, e.z, 8, 7); },
    /** 困龙起阵：一圈剑砸进地里 */
    charm_cage(f, e) { const R = e.scale; ring(f, e.x, e.z, R * 1.25, 0.42, 0.3, 2.4); f.decal('circle', e.x, e.z, R, 0x01100e, 0.5, 3); for (let i = 0; i < N; i++) { const a = (i / N) * 6.283, x = e.x + s1(a) * R, z = e.z + c1(a) * R; spray(f, x, f.groundY(x, z) + 0.2, z, 3, 6); } f.light(e.x, f.groundY(e.x, e.z) + 1.5, e.z, QING, 60, R * 3, 0.4); },
    /** 困龙收阵：一圈剑攒向阵心 */
    charm_cage_end(f, e) { const R = e.scale, y = f.groundY(e.x, e.z); f.linger(0.2, (k) => { for (let i = 0; i < N; i++) { const a = (i / N) * 6.283, r = R * (1 - k * k); f.sword(e.x + s1(a) * r, y + 1.25, e.z + c1(a) * r, H, a + Math.PI, 0, 1.7, QING, 3.4); } }); ring(f, e.x, e.z, R, 0.5, 0.34, 2.4); flare(f, e.x, y + 1.2, e.z, 4); spray(f, e.x, y + 1, e.z, 34, 13); f.decal('crack', e.x, e.z, R * 0.7, QING, 0.8, 0.7, e.dir, 1, 1.6); },
    /** 剑心、孤锋：剑影重现，五柄虚剑自原地升起 */
    charm_echo_sword(f, e) { const y = f.groundY(e.x, e.z); ring(f, e.x, e.z, 2.6, 0.5, 0.22); flare(f, e.x, y + 1.4, e.z, 1.5); f.linger(0.5, (k) => { for (let i = 0; i < 5; i++) { const u = i - 2; f.sword(e.x + u * 0.55, y + 1.5 + k * 1.1 - Math.abs(u) * 0.18, e.z, 0, 0, u * -0.22, 1.5, QING, 3 * (1 - k)); } }); spray(f, e.x, y + 1, e.z, 14, 7); },
  },
  projectiles: {
    charm_sword: flying,
  },
  zones: {
    /** 困龙 */
    charm_cage: { spawn(f, z) { f.play({ id: 'charm_cage', x: z.x, z: z.z, y: 0, dir: 0, scale: radius(z), actor: 0 }); }, draw(f, z, x, y, zz, dt) { const R = radius(z), k = Math.min(1, z.t * 5, z.life * 4); fence(f, z, x, zz, true); f.ground('array', x, zz, R * 1.02, f.time * 0.3, QING, 0.95 * k); f.ground('ring', x, zz, R * 1.08, 0, PALE, 0.9 * k); for (let i = 0; i < 2; i++) if (Math.random() < dt * 26) { const a = Math.random() * 6.283; f.emit({ tex: 'streak', x: x + s1(a) * R * 0.9, y: y + 0.4 + Math.random(), z: zz + c1(a) * R * 0.9, dir: a + Math.PI, cone: 0.05, speed: [R * 2.2, R * 3], size: [0.2, 0.36], life: [0.24, 0.32], color: QING, bright: 2.6, stretch: 0.08 }); } f.glow(x, y + 1.5, zz, QING, 30, 9); } },
    /** 落仙：地上的剑阵，不拦人，只有几柄剑贴地绕着割 */
    charm_array: { spawn(f, z) { ring(f, z.x, z.z, radius(z) * 1.1, 0.45, 0.2); }, draw(f, z, x, y, zz, dt) { const R = radius(z), k = Math.min(1, z.t * 5, z.life * 3); f.ground('circle', x, zz, R, 0, 0x01100e, 0.4 * k, 0); f.ground('array', x, zz, R * 1.02, f.time * 0.5, QING, 0.95 * k); for (let i = 0; i < 6; i++) { const a = f.time * 4 + (i / 6) * 6.283, r = R * (i % 2 ? 0.85 : 0.5); f.sword(x + s1(a) * r, y + 0.55, zz + c1(a) * r, H, a + 1.57, 0, 1.35, QING, 2.8 * k); } if (Math.random() < dt * 24) f.emit({ tex: 'streak', x, y: y + 0.5, z: zz, spread: R * 0.9, size: [0.4, 0.9], life: [0.06, 0.14], color: PALE, bright: 3 }); f.glow(x, y + 1.5, zz, QING, 26, 9); } },
    /** 归元：插在地上等着飞回来的剑 */
    charm_planted: { draw(f, z, x, y, zz) { const w = z.life < 0.35 ? s1(f.time * 60) * 0.06 : 0; f.sword(x, y + 1.15, zz, Math.PI - 0.12 + w, z.id * 1.7, 0, 1.5, QING, z.life < 0.4 ? 4 : 2.2); f.sprite('glow', x, y + 0.15, zz, 0.3, QING, 0.5, 1.6); } },
    /** 凌霄、盘龙认的残影：人影头顶悬三柄剑，说明它还在 */
    charm_shade: { spawn(f, z) { ring(f, z.x, z.z, 1.4, 0.4, 0.2); }, draw(f, z, x, y, zz) { const a = Math.min(1, z.life * 3), k = 1 - a; f.sprite('glow', x, y + 1.75, zz, 0.26 + k * 0.1, QING, 0.95 * a, 2); for (let i = 0; i < 6; i++) f.sprite('smoke', x, y + 0.28 + i * 0.26, zz, 0.3 + (i === 3 || i === 4 ? 0.14 : 0) + k * 0.2, QING, 0.8 * a, 1.2 + k * 1.5, 0.7); for (let i = 0; i < 3; i++) { const q = f.time * 2.4 + i * 2.094; f.sword(x + s1(q) * 0.8, y + 2.3 + s1(f.time * 3 + i) * 0.08, zz + c1(q) * 0.8, Math.PI, q, 0, 1, QING, 2.8 * a); } f.footRing(x, zz, 0.9, QING, 0.8 * a); } },
  },
  attach: {
    /** 不停：脚下拖一道青风 */
    charm_wind(f, a, x, y, z, h, dt) { f.footRing(x, z, 1.05, QING, 1); for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) { const q = f.time * 8 + j * 3.14 - i * 0.16; f.sprite('glow', x + s1(q) * 0.95, y + h * (0.28 + j * 0.34), z + c1(q) * 0.95, 0.2 - i * 0.018, i ? QING : PALE, 1 - i * 0.1, 2.4); } if (Math.random() < dt * 30) f.emit({ tex: 'streak', x, y: y + h * 0.5, z, spread: 0.4, size: [0.3, 0.6], life: [0.1, 0.2], color: PALE, bright: 2 }); },
  },
};
