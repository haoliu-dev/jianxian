import { U } from '../../globals';
import { inward, sparks } from '../kit';
import type { Fx, FxModule } from '../system';

/** 化境：三派变身的进出场、身上的样子、换过的招。剑金、符紫电、体金身 */
const s1 = Math.sin, c1 = Math.cos, TAU = 6.2832, H = Math.PI / 2, GOLD = 0xffb640, PALE = 0xfff0c4;
/** 一圈剑从地里拔起、冲天、再散开 */
function erupt(f: Fx, x: number, z: number, n: number, R: number, time: number, size: number): void {
  const y = f.groundY(x, z); f.linger(time, (k) => { const r = R * (0.25 + 0.75 * Math.sqrt(k)), up = k < 0.5 ? k * 2 : 1, a0 = k * 2.4; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + a0; f.sword(x + s1(a) * r, y + up * 2.6 - 0.4, z + c1(a) * r, 0.25 + k * 1.1, a, 0, size * Math.min(1, (1 - k) * 4), 0xffd890, 3); } });
}
export const fx: FxModule = {
  recipes: {
    /** 剑修入境：万剑出土，金光直冲 */
    form_on_sword(f, e) {
      const y = f.groundY(e.x, e.z); erupt(f, e.x, e.z, 12, 3.2, 0.9, 1.5); erupt(f, e.x, e.z, 18, 7.5, 1.1, 1.1); f.decal('array', e.x, e.z, 7, 0xffc860, 1, 1.6, 0, 1, 2); f.shader('column', { x: e.x, z: e.z, scale: 1.5, life: 0.95, color: GOLD, color2: 0xffffff, params: [12, 0.05, 0, 0], bright: 2 });
      for (const [s, l] of [[16, 0.8], [9, 0.55]] as const) f.shader('ring', { x: e.x, z: e.z, scale: s, life: l, color: GOLD, color2: 0xffffff, bright: 2, params: [0.14, 1, 0, 0] }); inward(f, e.x, y + 1, e.z, 5, 26, 0xffd070, 0.35); sparks(f, e.x, y + 1, e.z, 40, 0xffd880, 13, 8);
      f.emit({ tex: 'flare', x: e.x, y: y + 1.3, z: e.z, size: [4.2, 4.2], life: [0.28, 0.28], color: 0xffe8b0, bright: 2.6, fadeIn: 0 }); f.light(e.x, y + 2, e.z, 0xffc870, 120, 16, 0.6);
    },
    /** 收势：剑归匣，余波一圈 */
    form_off_sword(f, e) { const y = f.groundY(e.x, e.z); f.shader('ring', { x: e.x, z: e.z, scale: 7.5, life: 0.6, color: GOLD, color2: 0xffffff, bright: 1.4, params: [0.12, 0.9, 0, 0] }); f.linger(0.5, (k) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + k * 3, r = 2.2 * (1 - k); f.sword(e.x + s1(a) * r, y + 1.1 + k * 0.8, e.z + c1(a) * r, H, a + Math.PI, 0, 0.9 * (1 - k * 0.6), 0xffe0a0, 2); } }); f.light(e.x, y + 1.4, e.z, 0xffc870, 30, 8, 0.3); },
    /** 万剑归宗：头顶铺开一片剑，齐齐压下 */
    sword_legion(f, e) { const R = e.scale, y = f.groundY(e.x, e.z); f.decal('array', e.x, e.z, R, 0xffc860, 0.9, 1.5, 0, 1, 1.6); f.shader('ring', { x: e.x, z: e.z, scale: R * 1.15, life: 0.45, color: GOLD, color2: PALE, bright: 1.5, params: [0.1, 0.8, 0, 0] }); f.linger(0.34, (k) => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = R * Math.sqrt((i + 0.5) / 26); f.sword(e.x + s1(a) * r, y + 8.5 - k * 2, e.z + c1(a) * r, Math.PI, a, 0, 1.1 * Math.min(1, k * 4), 0xffd890, 2.4); } }); f.light(e.x, y + 3, e.z, 0xffc870, 50, 12, 0.5); },
    /** 化作一道剑光 */
    light_rush(f, e) {
      const y = f.groundY(e.x, e.z), L = Number(e.params?.len ?? 10), sx = s1(e.dir), sz = c1(e.dir); for (const [o, w, l, c] of [[0, 2.6, 0.42, GOLD], [0, 0.8, 0.32, 0xfffbea], [1.5, 0.3, 0.36, 0xffd890], [-1.5, 0.3, 0.36, 0xffd890]] as const) f.shader('beam', { x: e.x + sz * o, y: 0.95, z: e.z - sx * o, dir: e.dir, scale: L * 1.1, life: l, color: c, color2: 0xffffff, params: [w / L, 0, 0, 0], bright: 1.5 });
      for (let i = 1; i <= 6; i++) sparks(f, e.x + sx * L * i / 6, y + 0.9, e.z + sz * L * i / 6, 5, 0xffd880, 7, 4); f.light(e.x + sx * L / 2, y + 1.4, e.z + sz * L / 2, 0xffc870, 60, 10, 0.25);
    },
  },
  projectiles: {
    /** 长剑气：一弯金月，弯口后面拖着三道长痕 */
    sword_gale: {
      draw(f, p, x, y, z, dt) {
        const d = p.dir, sx = s1(d), sz = c1(d), R = 2.3 * p.ctx.size, v = (p.def.speed ?? 20) * dt; if (Math.floor(p.dist / 2.2) !== Math.floor((p.dist - v) / 2.2)) f.shader('slash', { x: x - sx * R * 0.6, y: 0.95, z: z - sz * R * 0.6, dir: d, scale: R * 1.25, life: 0.24, color: GOLD, color2: 0xffffff, bright: 1.3, params: [2.5, 0.45, Math.floor(p.dist / 2.2) % 2, 1] });
        for (let i = -9; i <= 9; i++) { const u = i / 9, a = d + u * 1.25, px = x + s1(a) * R - sx * 1.5, pz = z + c1(a) * R - sz * 1.5, k = 1 - Math.abs(u) * 0.75; f.sprite('glow', px, y - 0.1, pz, 0.32 * k + 0.05, GOLD, 0.5, 1.3); f.sprite('glow', px + sx * 0.1, y - 0.1, pz + sz * 0.1, 0.12 * k + 0.02, 0xfffbea, 0.9, 2.4); }
        for (const o of [-0.7, 0, 0.7]) for (let i = 1; i <= 4; i++) f.sprite('glow', x + sz * o * R * 0.8 - sx * i * 0.55, y - 0.1, z - sx * o * R * 0.8 - sz * i * 0.55, 0.2 - i * 0.035, GOLD, 0.45, 1.5); f.glow(x, y, z, 0xffc060, 30, 8);
      },
      hit: (f, x, y, z) => sparks(f, x, y, z, 8, 0xffe0a0, 7, 4),
    },
    flying_sword_gold: { draw(f, p, x, y, z, dt) { f.sword(x - s1(p.dir) * 0.6, y, z - c1(p.dir) * 0.6, H, p.dir, f.time * 9 + p.id, 1.05, 0xffdc98, 3); for (let i = 1; i <= 4; i++) f.sprite('glow', x - s1(p.dir) * i * 0.4, y, z - c1(p.dir) * i * 0.4, 0.2 - i * 0.03, GOLD, 0.55, 2); if (Math.random() < dt * 20) f.emit({ tex: 'ember', x, y, z, size: [0.03, 0.06], life: [0.15, 0.3], color: 0xffd080, bright: 2 }); }, hit(f, x, y, z) { sparks(f, x, y, z, 5, 0xffe0a0, 6, 3); } },
  },
  attach: {
    /** 剑翼：身后左右各六柄展开成翼，另有十二柄绕身飞旋。快收势时一柄柄熄掉 */
    sword_wings(f, a, x, y, z, h, dt) {
      const t = a.status('form_sword'), d = a.facing, bx = x - s1(d) * 0.28, bz = z - c1(d) * 0.28, beat = s1(f.time * 3.2) * 0.1; if (!t) return;
      for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { const yaw = d + q * (1.75 + i * 0.06), tilt = 0.45 + i * 0.27 + beat * (1 + i * 0.25), r = 0.3 + i * 0.05; f.sword(bx + s1(yaw) * r, y + h * (0.86 - i * 0.05), bz + c1(yaw) * r, tilt, yaw, 0, 1.5 - i * 0.1, 0xffc050, 2.5); }
      for (let i = 0; i < 12; i++) { const q = f.time * 3 + (i / 12) * TAU, r = 1.32 + 0.05 * s1(f.time * 2 + i); f.sword(x + s1(q) * r, y + h * (0.5 + 0.18 * s1(f.time * 2.4 + i * 1.7)), z + c1(q) * r, H, q + H + 0.15, 0, 0.78, 0xffae30, 2.1); f.sprite('glow', x + s1(q) * r, y + h * (0.5 + 0.18 * s1(f.time * 2.4 + i * 1.7)), z + c1(q) * r, 0.2, 0xff9a18, 0.6, 1.6); }
      const H0 = U.uHero.value; f.sprite('glow', H0.x, H0.y + 0.1, H0.z, 1.5, 0xffa828, 0.35, 1, 1); f.footRing(x, z, 1.5, 0xffc860, 0.55); f.glow(x, y + 1.3, z, 0xffc060, 16, 7); if (Math.random() < dt * 26) { const q = Math.random() * TAU; f.emit({ tex: 'ember', x: x + s1(q) * 0.9, y: y + 0.2, z: z + c1(q) * 0.9, up: [2, 4], size: [0.03, 0.06], life: [0.4, 0.7], color: 0xffd080, bright: 2.2 }); }
    },
  },
};
