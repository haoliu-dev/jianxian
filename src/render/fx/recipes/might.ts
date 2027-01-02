import { U } from '../../globals';
import { dust, inward, rocks, sparks } from '../kit';
import type { Fx, FxModule } from '../system';

/** 气势、护体与伏魔震落地：三派共用的一组。剑青、符紫、体金，三级一律转金 */
const s1 = Math.sin, c1 = Math.cos, TAU = 6.2832;
/** 从脚下拔起的一圈光丝 */
function rise(f: Fx, n: number, r: number, color: number, tall: number): void { const H = U.uHero.value, y = f.groundY(H.x, H.z); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; f.emit({ tex: 'streak', x: H.x + s1(a) * r, y: y + 0.1, z: H.z + c1(a) * r, up: [tall, tall * 1.6], size: [0.2, 0.42], life: [0.22, 0.4], color, bright: 2.2, stretch: 0.12 }); } }
export const fx: FxModule = {
  recipes: {
    /** 升一级：脚下一圈、光丝拔起，级越高越大；三级金光满身 */
    might_up(f, e) {
      const n = e.scale, a = f.actor(e.actor), base = a?.defId === 'monk' ? 0xffb040 : a?.defId === 'talisman' ? 0xb08cff : 0x6fc0ff, c = n >= 3 ? 0xffc040 : base, y = f.groundY(e.x, e.z);
      f.shader('ring', { x: e.x, z: e.z, scale: 1.6 + n * 0.8, life: 0.34, color: c, color2: 0xffffff, bright: 1 + n * 0.35, params: [0.2, 0.8, 0, 0] }); rise(f, 6 + n * 5, 0.5 + n * 0.14, c, 2.6 + n); f.light(e.x, y + 1.3, e.z, c, 14 + n * 12, 5 + n, 0.25);
      if (n >= 3) { f.decal('array', e.x, e.z, 2.4, 0xffc860, 0.8, 0.7, 0, 1, 1.5); f.emit({ tex: 'flare', x: e.x, y: y + 1.2, z: e.z, size: [1.6, 1.6], life: [0.16, 0.16], color: 0xffe0a0, bright: 2.4, fadeIn: 0 }); }
    },
    /** 剑修护体：原地留一个淡影，人没事 */
    ward_shade(f, e) { const y = f.groundY(e.x, e.z); f.shader('ring', { x: e.x, z: e.z, scale: 2, life: 0.3, color: 0x6fc0ff, color2: 0xffffff, bright: 1.3, params: [0.16, 0.9, 0, 0] }); f.linger(0.45, (k) => { const a = 1 - k; for (let i = 0; i < 6; i++) f.sprite('smoke', e.x + c1(e.dir) * k * 0.9, y + 0.25 + i * 0.25, e.z - s1(e.dir) * k * 0.9, 0.26 + k * 0.2, 0x5fb0ff, 0.6 * a, 1.6, 0.7); }); },
    /** 符修护体：寒气贴地推开一圈 */
    ward_frost(f, e) { const y = f.groundY(e.x, e.z), s = e.scale; f.shader('ring', { x: e.x, z: e.z, scale: s * 1.1, life: 0.42, color: 0x5aa8f0, color2: 0xf0fcff, bright: 1.3, params: [0.28, 0.6, 0, 0] }); f.decal('frost', e.x, e.z, s * 0.85, 0xa8dcff, 0.5, 2); f.emit({ tex: 'smoke', n: 14, x: e.x, y: y + 0.3, z: e.z, spread: 0.3, speed: [4, 8], drag: 3, size: [0.3, 0.6], grow: 0.8, life: [0.3, 0.6], color: 0xa8dcff, add: 0.5, alpha: 0.4 }); f.light(e.x, y + 1, e.z, 0x80c8ff, 26, 7, 0.22); },
    /** 体修护体：一口金钟扣下 */
    ward_gold(f, e) { f.shader('dome', { x: e.x, z: e.z, scale: 1.9, life: 0.6, color: 0xd09a30, color2: 0xfff0c8, bright: 0.65 }); f.shader('ring', { x: e.x, z: e.z, scale: 2.4, life: 0.34, color: 0xffb030, color2: 0xfff2c8, bright: 1.3, params: [0.2, 0.9, 0, 0] }); inward(f, e.x, f.groundY(e.x, e.z) + 0.6, e.z, 2, 12, 0xffc860, 0.24); },
    /** 伏魔震：地面整片塌裂，金浪一层层推出去，碎石冲天 */
    quell_slam(f, e) {
      const s = e.scale, y = f.groundY(e.x, e.z); for (let i = 0; i < 3; i++) f.shader('ring', { x: e.x, z: e.z, scale: s * (1.1 - i * 0.25), life: 0.5 + i * 0.08, color: 0xffa828, color2: 0xfff2c8, bright: 1.9 - i * 0.4, params: [0.26, 1, 0, 0] });
      f.shader('burst', { x: e.x, z: e.z, scale: s, life: 0.6, color: 0xd08a20, color2: 0xffe8b0, bright: 1.2, params: [0.6, Math.random() * 9, 0, 0] }); f.decal('crack', e.x, e.z, s * 0.9, 0x050302, 0.95, 1.6, Math.random() * 6); f.decal('crack', e.x, e.z, s * 0.85, 0xffb040, 0.9, 1.8, Math.random() * 6, 1, 2); f.decal('array', e.x, e.z, s * 0.6, 0xffc860, 0.8, 0.8, 0, 1, 1.4);
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, x = e.x + s1(a) * s * 0.6, z = e.z + c1(a) * s * 0.6; rocks(f, x, f.groundY(x, z), z, 4, 1.2, 0x5a4c38); f.shader('column', { x, z, scale: 0.5, life: 0.4 + (i % 3) * 0.06, color: 0xffb040, color2: 0xfff0c8, bright: 0.8, params: [1.8, 0.35, 0, 0] }); }
      dust(f, e.x, y, e.z, 22, s * 0.55); sparks(f, e.x, y + 0.5, e.z, 26, 0xffc860, 11, 8); f.emit({ tex: 'flare', x: e.x, y: y + 0.8, z: e.z, size: [3.4, 3.4], life: [0.18, 0.18], color: 0xfff0c0, bright: 2.4, fadeIn: 0 }); f.light(e.x, y + 1.6, e.z, 0xffc060, 90, 13, 0.4);
    },
  },
  attach: {
    /** 符阵：几级就有几圈符绕身，三级转金 */
    hex_ring(f, a, x, y, z, h) { const n = a.status('ta_rings')?.stacks ?? 1, top = n >= 3; for (let j = 0; j < n; j++) { const k = 4 + j * 2, r = 0.72 + j * 0.2, dir = j % 2 ? -1 : 1; for (let i = 0; i < k; i++) { const q = f.time * (1.3 + n * 0.3) * dir + (i / k) * TAU; f.solid('paper', x + s1(q) * r, y + h * (0.32 + j * 0.22), z + c1(q) * r, 1.57, q, 0, 0.95, top ? 0xffe0a0 : 0xd8c8ff, top ? 2 : 1.4); } } if (top) f.footRing(x, z, 1.1, 0xffc860, 0.45); },
    /** 战意：身周的金焰，级越高越旺 */
    mo_zeal(f, a, x, y, z, h, dt) { const n = a.status('mo_zeal')?.stacks ?? 1; for (let k = dt * (10 + n * 14); k > 0; k--) if (Math.random() < k) { const q = Math.random() * TAU, r = 0.45 + n * 0.06; f.emit({ tex: 'glow', x: x + s1(q) * r, y: y + 0.1 + Math.random() * h * 0.5, z: z + c1(q) * r - 0.1, up: [1 + n * 0.5, 1.8 + n * 0.9], size: [0.09 + n * 0.02, 0.16 + n * 0.04], grow: -0.22, life: [0.25, 0.5], color: n >= 3 ? 0xffb020 : 0xd07818, color2: 0xffe090, bright: 1 + n * 0.25, stretch: 0.1 }); } if (n >= 2) f.footRing(x, z, 0.8 + n * 0.15, 0xffb040, 0.25 + n * 0.08); },
  },
};
