import { U } from '../../globals';
import type { Fx, FxModule } from '../system';

/** 同时在飞的红丝；多了就不再加，免得糊屏 */
let until: number[] = [];
/** 血收回来：整个人泛一下红，隔着护罩也看得见 */
function blush(f: Fx, wait: number): void { const H = U.uHero.value, T = wait + 0.3; f.linger(T, (k) => { const u = (k * T - wait) / 0.3; if (u < 0) return; const a = Math.sin(Math.min(1, u * 1.15 + 0.12) * Math.PI) ** 0.8; for (const [h, r] of [[0.55, 1.05], [0.05, 1.25], [-0.5, 1]] as const) f.sprite('glow', H.x, H.y + h, H.z, r, 0xe81424, a * 0.6, 1.1, 0.1); }); }
export const fx: FxModule = {
  recipes: {
    /** 剑修饮血：红丝从敌人胸口甩出去，绕过主角身侧再收回胸口。贴身时弧甩得宽，露在剑光外面 */
    drink(f, e) {
      until = until.filter((t) => t > f.time && t < f.time + 1); const S = e.scale, big = S >= 1.4, ult = S >= 2.2, T = ult ? 0.6 : big ? 0.5 : 0.36, n = Math.min(ult ? 5 : big ? 3 : 1, (big ? 6 : 3) - until.length); if (n < 1) { if (big) blush(f, T); return; } for (let j = 0; j < n; j++) until.push(f.time + T);
      const x = e.x, z = e.z, y = f.groundY(x, z) + 1.15, w = big ? 0.2 : 0.1, side = Math.random() < 0.5 ? -1 : 1, H = U.uHero.value; if (big) blush(f, T * 0.86);
      for (let j = 0; j < n; j++) {
        const o = side * (j % 2 ? -1 : 1), spread = 1 + 0.22 * (j >> 1) + Math.random() * 0.15, up = 0.35 + 0.35 * (j % 3) + Math.random() * 0.2; let hit = false;
        f.linger(T * (1 - (j % 3) * 0.06), (k, dt) => {
          const dx = H.x - x, dz = H.z - z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, near = Math.max(0, Math.min(1, (4.2 - L) / 1.4)), bow = o * spread * (0.9 + 1.15 * near), tail = big ? 0.6 : 0.5, head = (1 + tail * 0.4) * k ** 1.35;
          // 三次曲线：先往敌人外侧甩，再从主角身侧(贴身时略过身后)绕回来
          const ax = x - ux * 0.5 * near + uz * bow, az = z - uz * 0.5 * near - ux * bow, bx = H.x + ux * 1.1 * near + uz * bow * 1.05, bz = H.z + uz * 1.1 * near - ux * bow * 1.05;
          const at = (u: number): [number, number, number] => { const q = 1 - u, a = q * q * q, b = 3 * q * q * u, c = 3 * q * u * u, d = u * u * u; return [a * x + b * ax + c * bx + d * H.x, a * y + b * (y + up) + c * (H.y + up) + d * H.y, a * z + b * az + c * bz + d * H.z]; };
          const len = L + Math.abs(bow) * 1.6, N = Math.max(14, Math.min(44, Math.ceil(len * tail / (w * 0.5))));
          for (const core of [false, true]) for (let M = core ? N * 3 : N, i = M; i >= 0; i--) { const u = head - (tail * i) / M; if (u < 0 || u > 1) continue; const a = 1 - i / (M + 1), [X, Y, Z] = at(u), r = w * (0.3 + 0.7 * a); if (core) f.sprite('ember', X, Y, Z, r * 0.7, i < M * 0.35 ? 0xffd0cc : 0xff3a48, 0.5 * Math.min(1, a * 1.5), 1.3, 0.1); else f.sprite('ember', X, Y, Z, r * 1.6, 0xa80a14, 0.9 * Math.min(1, a * 1.8), 1, 0); } // 先铺暗红底再画亮芯，芯点密三倍、各淡一半，才连成一线
          if (big && k > 0.15 && k < 0.85 && Math.random() < dt * 30) { const [X, Y, Z] = at(Math.min(1, head * 0.7)); f.emit({ tex: 'glow', x: X, y: Y, z: Z, spread: 0.08, size: [0.05, 0.1], life: [0.15, 0.3], color: 0xe01828, add: 0.15, alpha: 0.8 }); }
          if (!hit && k > 0.86) { hit = true; f.emit({ tex: 'ember', n: big ? 4 : 3, x: H.x, y: H.y + 0.1, z: H.z, spread: 0.25, up: [0.8, 2], speed: [0.3, 1], size: [0.03, 0.055], life: [0.2, 0.4], color: 0xff4a50, bright: 1.6 }); if (!big) f.emit({ tex: 'glow', x: H.x, y: H.y + 0.15, z: H.z, size: [0.36, 0.36], life: [0.16, 0.16], color: 0xff4048, bright: 1.5, add: 0.4, fadeIn: 0 }); }
        });
      }
    },
    /** 闪准了：身上一声剑鸣似的十字金光，一圈薄环 */
    riposte_ready(f, e) { const y = f.groundY(e.x, e.z); f.shader('ring', { x: e.x, z: e.z, scale: 2.2, life: 0.28, color: 0xffd46a, color2: 0xfffbe8, bright: 1.6, params: [0.14, 0.9, 0, 0] }); f.linger(0.26, (k) => { const H = U.uHero.value, a = 1 - k; f.sprite('flare', H.x, H.y + 0.5, H.z, 0.9 + 0.9 * k, 0xffe9a8, a, 2.2, 0.8, 0.5); }); f.light(e.x, y + 1.4, e.z, 0xffd070, 30, 5, 0.22); },
    /** 回锋：一弯金白大剑弧斜劈过敌人，一线剑光透体，碎金四溅 */
    riposte(f, e) {
      const sx = Math.sin(e.dir), sz = Math.cos(e.dir), x = e.x - sx * 1.7, z = e.z - sz * 1.7, y = f.groundY(e.x, e.z);
      for (const [t, r, l, c] of [[0.75, 3.9, 0.34, 0xffb937], [-0.55, 3.3, 0.26, 0xffe9ad]] as const) f.shader('slash', { x, y: 1.15, z, dir: e.dir, scale: r, life: l, color: c, color2: 0xffffff, bright: 0.95, tilt: t, params: [2.7, 0.34, t > 0 ? 0 : 1, 1.3] });
      f.shader('beam', { x, y: 1.1, z, dir: e.dir, scale: 5, life: 0.24, color: 0xffc040, color2: 0xfffdf2, params: [0.16, 0, 0, 0], bright: 1.3 });
      f.emit({ tex: 'flare', x: e.x, y: y + 1.2, z: e.z, size: [1.7, 1.7], life: [0.13, 0.13], color: 0xfff0c0, bright: 2.2, fadeIn: 0 }); f.emit({ tex: 'spark', n: 22, x: e.x, y: y + 1.1, z: e.z, dir: e.dir, cone: 1.5, speed: [5, 13], up: [0, 5], gravity: 12, size: [0.03, 0.06], life: [0.2, 0.5], color: 0xffd060, color2: 0xffffff, bright: 3, stretch: 0.03 }); f.light(e.x, y + 1.3, e.z, 0xffcc66, 55, 7, 0.2);
    },
    /** 碎符：冰壳连符一起炸开，冰片、紫电、火星各一把。半径收着，不抢敌人的圈 */
    hex_chain(f, e) { const y = f.groundY(e.x, e.z) + 1, k = Math.min(1, e.scale / 7); f.shader('ring', { x: e.x, z: e.z, scale: 5 + 3 * k, life: 0.4, color: 0x8fd8ff, color2: 0xffffff, bright: 1.3 + 0.6 * k, params: [0.16, 0.6, 0, 0] }); f.light(e.x, y, e.z, 0xbfeaff, 40 + 50 * k, 10, 0.28); },
    /** 风遁的符收拢：外圈的纸与风一起往里吸 */
    ta_gather(f, e) { const y = f.groundY(e.x, e.z) + 0.4; for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, r = e.scale * (0.55 + 0.45 * ((i * 7) % 5) / 4); f.emit({ tex: 'spark', n: 1, x: e.x + Math.sin(a) * r, y: y + (i % 4) * 0.35, z: e.z + Math.cos(a) * r, dir: a + Math.PI, cone: 0.1, speed: [r * 3.6, r * 4], size: [0.05, 0.09], life: [0.22, 0.26], color: 0x9a7bff, color2: 0xffffff, bright: 2.4, stretch: 0.05, drag: 0 }); } f.footRing(e.x, e.z, e.scale, 0x8f61ff, 0.5); },
    hex_burst(f, e) {
      const a = f.actor(e.actor), h = a?.height ?? 1.8, y = f.groundY(e.x, e.z) + h * 0.55; f.emit({ tex: 'flare', x: e.x, y, z: e.z, size: [1.5, 1.5], life: [0.14, 0.14], color: 0xe8f8ff, bright: 2.4, fadeIn: 0 });
      f.emit({ tex: 'shard', n: 16, x: e.x, y, z: e.z, spread: 0.35, speed: [2.5, 7], up: [1, 5], gravity: 14, size: [0.1, 0.24], life: [0.3, 0.6], color: 0xcfeeff, bright: 1.6, add: 0.4, spin: 11 }); f.emit({ tex: 'spark', n: 10, x: e.x, y, z: e.z, speed: [4, 9], up: [-1, 3], gravity: 9, size: [0.03, 0.06], life: [0.12, 0.3], color: 0xb89cff, bright: 2.6, stretch: 0.035 });
      f.shader('ring', { x: e.x, z: e.z, scale: 3 * e.scale, life: 0.3, color: 0x70c0ff, color2: 0xffffff, bright: 1.1, params: [0.18, 0.4, 0, 0] }); f.light(e.x, y, e.z, 0xa8dcff, 30, 6, 0.18);
    },
  },
};
