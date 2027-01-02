import { U } from '../../globals';
import { dust, inward, rocks, sparks } from '../kit';
import type { Fx, FxModule } from '../system';

/** 化境：三派变身的进出场、身上的样子、换过的招。剑金、符紫电、体金身 */
const s1 = Math.sin, c1 = Math.cos, TAU = 6.2832, H = Math.PI / 2, GOLD = 0xffb640, PALE = 0xfff0c4, HOT = 0xffe8b0, VIOLET = 0x8a50ff;
type P3 = readonly [number, number, number];
/** 一闪而过的细电：每道 [起, 止]，三米以上的用细的，不到三米的用粗的。最久 0.15 秒，中途换一次折法 */
function zap(f: Fx, lines: (readonly [P3, P3])[], time = 0.14): void {
  const t = Math.min(0.15, time), seed = Math.random() * 6; f.linger(t, (k) => lines.forEach(([a, b], i) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 0.01; f.solid(L > 3 ? 'zap' : 'zaplet', a[0], a[1], a[2], Math.asin(-dy / L), Math.atan2(dx, dz), seed + i * 2 + (k > 0.5 ? 2.2 : 0), L, 0xffffff, 2.2 - k * 1.2); }));
}
/** 落地一点亮斑 */
const spot = (f: Fx, x: number, y: number, z: number, s = 0.5): void => { f.emit({ tex: 'glow', n: 1, x, y: y + 0.15, z, size: [s, s], life: [0.14, 0.14], color: 0xe0d0ff, bright: 2.6 }); };
/** 天师离地多高，主角身子和身周的符一起抬 */
export const HOVER = 0.55;
/** 一圈剑从地里拔起、冲天、再散开 */
function erupt(f: Fx, x: number, z: number, n: number, R: number, time: number, size: number): void {
  const y = f.groundY(x, z); f.linger(time, (k) => { const r = R * (0.25 + 0.75 * Math.sqrt(k)), up = k < 0.5 ? k * 2 : 1, a0 = k * 2.4; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + a0; f.sword(x + s1(a) * r, y + up * 2.6 - 0.4, z + c1(a) * r, 0.25 + k * 1.1, a, 0, size * Math.min(1, (1 - k) * 4), 0xffd890, 3); } });
}
export const fx: FxModule = {
  recipes: {
    /** 剑修入境：万剑出土，金光直冲 */
    /** 六级化境开了：脚下一圈金光荡开，身周金点往上升 */
    form_open(f, e) { const y = f.groundY(e.x, e.z); f.shader('ring', { x: e.x, z: e.z, scale: 4, life: 0.9, color: GOLD, color2: PALE, bright: 1.4, params: [0.16, 1, 0, 0] }); f.decal('array', e.x, e.z, 2.6, GOLD, 0.7, 1.2, 0, 1, 1.3); f.emit({ tex: 'glow', n: 18, x: e.x, y: y + 0.2, z: e.z, spread: 1.2, up: [1.5, 3.5], size: [0.1, 0.24], life: [0.6, 1.1], color: PALE, bright: 1.6 }); },
    /** 收势的样子由 form_off_* 画，这个只给教程听 */
    form_end() {},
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
    /** 符修入境：八道紫雷围身劈落，符纸冲天 */
    form_on_talisman(f, e) {
      const y = f.groundY(e.x, e.z); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5, x = e.x + s1(a) * 5, z = e.z + c1(a) * 5; zap(f, [[[x + 1.2, y + 10, z - 1], [x, y + 0.1, z]]], 0.15); spot(f, x, y, z, 0.8); f.decal('scorch', x, z, 0.9, 0x05060a, 0.7, 4); }
      f.decal('array', e.x, e.z, 7, 0xa070ff, 1, 1.8, 0, 1, 2); f.shader('column', { x: e.x, z: e.z, scale: 1.5, life: 0.95, color: VIOLET, color2: 0xffffff, params: [12, 0.05, 0, 0], bright: 2 }); for (const [s, l] of [[16, 0.8], [9, 0.55]] as const) f.shader('ring', { x: e.x, z: e.z, scale: s, life: l, color: VIOLET, color2: 0xffffff, bright: 2, params: [0.14, 1, 0, 0] });
      f.linger(1.1, (k) => { const r = 0.9 + 5 * Math.sqrt(k); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + k * 4; f.solid('paper', e.x + s1(a) * r, y + 0.4 + k * (2 + (i % 4)), e.z + c1(a) * r, 1.3, a, k * 5, 1.9 * Math.min(1, (1 - k) * 4), 0xffe6b0, 1.8); } }); sparks(f, e.x, y + 1, e.z, 40, 0xc8b0ff, 13, 8); f.light(e.x, y + 2, e.z, 0xa080ff, 130, 16, 0.6);
    },
    form_off_talisman(f, e) { const y = f.groundY(e.x, e.z); f.shader('ring', { x: e.x, z: e.z, scale: 7.5, life: 0.6, color: VIOLET, color2: 0xffffff, bright: 1.4, params: [0.12, 0.9, 0, 0] }); zap(f, [0, 1, 2].map((i) => { const a = (i / 3) * TAU; return [[e.x, y + 1.2, e.z], [e.x + s1(a) * 4, y + 0.15, e.z + c1(a) * 4]] as const; })); f.emit({ tex: 'paper', n: 16, x: e.x, y: y + 1.4, z: e.z, spread: 0.8, speed: [1, 4], up: [1, 3], gravity: 3, drag: 2, size: [0.1, 0.2], life: [0.6, 1.2], color: 0xe8c87a, add: 0, spin: 9 }); f.light(e.x, y + 1.4, e.z, 0xa080ff, 30, 8, 0.3); },
    /** 一道紫雷落下 */
    storm_bolt(f, e) {
      const y = f.groundY(e.x, e.z), s = e.scale; const a = Math.random() * TAU; zap(f, [[[e.x + Math.random() * 2.4 - 1.2, y + 7.5, e.z - 1.2], [e.x, y + 0.1, e.z]], [[e.x, y + 0.2, e.z], [e.x + s1(a) * Math.min(1.8, s), y + 0.15, e.z + c1(a) * Math.min(1.8, s)]]]); spot(f, e.x, y, e.z);
      f.shader('ring', { x: e.x, z: e.z, scale: s * 1.1, life: 0.28, color: VIOLET, color2: 0xffffff, bright: 1.3, params: [0.2, 0.9, 0, 0] }); sparks(f, e.x, y + 0.2, e.z, 5, 0xd8c8ff, 7, 5); f.decal('scorch', e.x, e.z, Math.min(1.4, s * 0.5), 0x05060a, 0.6, 2); f.light(e.x, y + 1.5, e.z, 0xa080ff, 34, 8, 0.16);
    },
    /** 冻住整屏的那一刻：霜环外推，头顶雷云聚拢 */
    storm_gather(f, e) { const R = e.scale, y = f.groundY(e.x, e.z); f.decal('array', e.x, e.z, R, 0xa070ff, 0.9, 1.1, 0, 1, 1.6); f.decal('frost', e.x, e.z, R, 0xa8dcff, 0.6, 2.6); f.shader('ring', { x: e.x, z: e.z, scale: R * 1.1, life: 0.34, color: 0x5aa8f0, color2: 0xf0fcff, bright: 1.8, params: [0.2, 0.8, 0, 0] }); f.emit({ tex: 'smoke', n: 22, x: e.x, y: y + 6.5, z: e.z - 1, spread: R * 0.7, size: [1.4, 2.6], grow: 0.4, life: [0.5, 0.9], color: 0x14101f, add: 0, alpha: 0.4 }); zap(f, [0, 1].map((i) => { const a = i * 2.6, b = a + 1.6; return [[e.x + s1(a) * R * 0.5, y + 6.5, e.z + c1(a) * R * 0.5], [e.x + s1(b) * R * 0.6, y + 6.5, e.z + c1(b) * R * 0.6]] as const; })); },
    /** 万雷齐落：没挨着人的地方也劈 */
    storm_all(f, e) { const R = e.scale, y = f.groundY(e.x, e.z); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6, r = R * (0.45 + 0.12 * (i % 3)), x = e.x + s1(a) * r, z = e.z + c1(a) * r; zap(f, [[[x + 0.8, y + 10, z - 1.4], [x, y + 0.1, z]]], 0.15); spot(f, x, y, z, 0.7); f.decal('scorch', x, z, 0.9, 0x05060a, 0.6, 3); } f.shader('ring', { x: e.x, z: e.z, scale: R * 1.15, life: 0.5, color: VIOLET, color2: 0xffffff, bright: 1.9, params: [0.16, 1, 0, 0] }); f.light(e.x, y + 4, e.z, 0xb090ff, 170, 22, 0.35); },
    /** 体修入境：地裂三重，金柱冲天，法相自身后拔起 */
    form_on_monk(f, e) {
      const y = f.groundY(e.x, e.z); f.decal('array', e.x, e.z, 7, 0xffc46a, 1, 1.8, 0, 1, 2); for (let i = 0; i < 3; i++) f.decal('crack', e.x, e.z, 8 - i * 1.8, i ? 0xffa030 : 0x040302, 0.95, i ? 1.6 : 5, i * 1.3, i ? 1 : 0, i ? 2.2 : 1); f.shader('column', { x: e.x, z: e.z, scale: 2.6, life: 1, color: 0xe09a30, color2: HOT, bright: 2, params: [11, 0.15, 0, 0] });
      for (const [s, l] of [[16, 0.8], [10, 0.6], [6, 0.45]] as const) f.shader('ring', { x: e.x, z: e.z, scale: s, life: l, color: GOLD, color2: HOT, bright: 2, params: [0.18, 1, 0, 0] }); f.shader('dome', { x: e.x, z: e.z, scale: 2.2, life: 0.5, color: 0xd09a30, color2: 0xfff0c8, bright: 1.1 });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, x = e.x + s1(a) * 4.5, z = e.z + c1(a) * 4.5; rocks(f, x, f.groundY(x, z), z, 5, 1.4, 0x5a4c38); f.shader('column', { x, z, scale: 0.6, life: 0.5 + (i % 3) * 0.08, color: 0xffb040, color2: HOT, bright: 0.9, params: [2.6, 0.3, 0, 0] }); } dust(f, e.x, y, e.z, 30, 5); sparks(f, e.x, y + 1, e.z, 40, 0xffc860, 13, 10); f.light(e.x, y + 2.5, e.z, 0xffc860, 150, 18, 0.6);
    },
    form_off_monk(f, e) { const y = f.groundY(e.x, e.z); f.shader('ring', { x: e.x, z: e.z, scale: 7.5, life: 0.6, color: GOLD, color2: HOT, bright: 1.5, params: [0.14, 0.9, 0, 0] }); dust(f, e.x, y, e.z, 20, 3); f.emit({ tex: 'ember', n: 50, x: e.x, y: y + 2.2, z: e.z, spread: 1.3, speed: [0.5, 2], up: [0.5, 2.5], size: [0.04, 0.09], life: [0.6, 1.2], color: 0xffc860, bright: 3 }); f.light(e.x, y + 1.6, e.z, 0xffc870, 34, 8, 0.3); },
    /** 拳落处一圈冲击波 */
    dharma_wave(f, e) {
      const s = e.scale, y = f.groundY(e.x, e.z), big = Number(e.params?.heavy ?? 0) > 0; f.shader('ring', { x: e.x, z: e.z, scale: s * 1.12, life: 0.36, color: 0xffa828, color2: HOT, bright: big ? 2 : 1.5, params: [0.24, 1, 0, 0] }); f.decal('crack', e.x, e.z, s * 0.62, 0x050302, 0.9, 1.2); f.decal('crack', e.x, e.z, s * 0.58, 0xffb040, 0.85, 0.7, 1, 1, 1.9); f.shader('burst', { x: e.x, z: e.z, scale: s * 0.55, life: 0.32, color: 0xd08a20, color2: HOT, bright: 1.1, params: [0.5, Math.random() * 9, 0, 0] });
      rocks(f, e.x, y, e.z, big ? 18 : 8, s * 0.5, 0x5a4c38); dust(f, e.x, y, e.z, big ? 12 : 6, s * 0.5); sparks(f, e.x, y + 0.6, e.z, big ? 16 : 8, 0xffc860, 9, 6); if (big) f.shader('column', { x: e.x, z: e.z, scale: 1.2, life: 0.4, color: 0xffb040, color2: HOT, bright: 1.1, params: [3.5, 0.3, 0, 0] }); f.light(e.x, y + 1.4, e.z, 0xffc060, big ? 60 : 30, 8, 0.2);
    },
    /** 一只金掌从天上压下来 */
    dharma_palm(f, e) {
      const y = f.groundY(e.x, e.z), px = e.x + s1(e.dir) * 3.2, pz = e.z + c1(e.dir) * 3.2; f.decal('circle', e.x, e.z, e.scale, 0x0a0602, 0.45, 0.5); f.linger(0.36, (k) => { const q = Math.min(1, k / 0.5), h = 9 * (1 - q * q), a = k < 0.72 ? 1 : (1 - k) / 0.28; f.solid('palm', px, y + 0.45 + h, pz, 0.12 * (1 - q), e.dir, 0, 2.4 * (0.35 + 0.65 * a) * Math.min(1, a * 3), 0xffffff, 1.25); f.ground('circle', px, pz, 3 * q, 0, 0x0a0602, 0.35 * a, 0); });
      f.light(e.x, y + 4, e.z, 0xffc860, 70, 14, 0.3);
    },
    /** 化作一尊金像直线碾过去 */
    dharma_rush(f, e) {
      const y = f.groundY(e.x, e.z), L = Number(e.params?.len ?? 12), sx = s1(e.dir), sz = c1(e.dir); for (const [o, w, l, c] of [[0, 4, 0.45, 0xffa828], [0, 1.3, 0.36, HOT], [2.4, 0.5, 0.4, 0xffc860], [-2.4, 0.5, 0.4, 0xffc860]] as const) f.shader('beam', { x: e.x + sz * o, y: 1.1, z: e.z - sx * o, dir: e.dir, scale: L * 1.08, life: l, color: c, color2: HOT, params: [w / L * 1.6, 0, 0, 0], bright: 1.2 });
      for (let i = 1; i <= 7; i++) { const x = e.x + sx * L * i / 7, z = e.z + sz * L * i / 7; f.decal('crack', x, z, 2.4, 0x050302, 0.9, 1.6, i); f.decal('crack', x, z, 2.2, 0xffb040, 0.8, 0.8, i, 1, 1.8); rocks(f, x, f.groundY(x, z), z, 5, 1.8, 0x5a4c38); } f.light(e.x + sx * L / 2, y + 1.6, e.z + sz * L / 2, 0xffc870, 70, 11, 0.3);
    },
  },
  projectiles: {
    /** 带电的火符：黄纸在前，金火裹着紫电 */
    storm_talisman: {
      draw(f, p, x, y, z, dt) { const sx = s1(p.dir), sz = c1(p.dir), y0 = y + 0.1; f.solid('paper', x, y0, z, 0.15, p.dir, s1(f.time * 14 + p.id) * 0.5, 1.9, 0xfff0c0, 1.9); f.sprite('glow', x - sx * 0.35, y0, z - sz * 0.35, 0.42, 0xff9a28, 0.75, 1.5); f.sprite('glow', x - sx * 0.3, y0, z - sz * 0.3, 0.18, 0xffffff, 0.9, 2.6); for (let i = 1; i <= 4; i++) f.sprite('glow', x - sx * i * 0.42, y0, z - sz * i * 0.42, 0.28 - i * 0.045, i % 2 ? VIOLET : 0xffb040, 0.6, 1.8); if (Math.random() < dt * 20) zap(f, [[[x, y0, z], [x - sx * 1.1 + Math.random() - 0.5, y0 + Math.random() * 0.6 - 0.2, z - sz * 1.1 + Math.random() - 0.5]]], 0.08); f.glow(x, y, z, 0xc090ff, 18, 5); },
      hit(f, x, y, z) { sparks(f, x, y, z, 7, 0xffd090, 7, 4); f.light(x, y, z, 0xffb060, 20, 4.5, 0.14); },
    },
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
  zones: {
    /** 雷池：紫电铺地，池里不断有雷落下 */
    storm_pool: {
      spawn(f, z) { const R = (z.def.shape as { r: number }).r * z.size; f.decal('circle', z.x, z.z, R, 0x0a0616, 0.5, z.dur + 0.3); f.shader('ring', { x: z.x, z: z.z, scale: R * 1.2, life: 0.5, color: VIOLET, color2: 0xffffff, bright: 1.8, params: [0.2, 1, 0, 0] }); },
      draw(f, z, x, y, zz, dt) {
        const R = (z.def.shape as { r: number }).r * z.size, k = Math.min(1, z.life * 2); f.ground('array', x, zz, R, f.time * 0.3, 0xa070ff, k); f.ground('shadow', x, zz, R * 0.85, 0, 0x7a40f0, 0.55 * k); f.footRing(x, zz, R, 0xc0a8ff, 0.7 * k); if (Math.random() < dt * 12 * k) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * R * 0.9, b = a + 0.9; zap(f, [[[x + s1(a) * r, y + 0.15, zz + c1(a) * r], [x + s1(b) * R * 0.85, y + 0.15, zz + c1(b) * R * 0.85]]], 0.12); }
        if (Math.random() < dt * 3 * k) { const a = Math.random() * TAU, r = Math.random() * R * 0.8, X = x + s1(a) * r, Z = zz + c1(a) * r; zap(f, [[[X + 0.6, y + 7, Z - 0.8], [X, y + 0.1, Z]]], 0.12); spot(f, X, y, Z); f.light(X, y + 1, Z, 0xa080ff, 26, 6, 0.12); } f.glow(x, y + 1.2, zz, 0xa080ff, 20, R * 1.5);
      },
    },
  },
  attach: {
    /** 金刚：法相头后一轮大佛光，脚下金阵。法相本身是 render/toon.ts 的 DHARMA，立在画面里主角的后方 */
    dharma_aura(f, a, x, y, z, h, dt) {
      if (!a.status('form_avatar')) return; const Y = y + h * 1.95, Z = z - 1.5, t = f.time;
      for (let i = 0; i < 40; i++) { const q = (i / 40) * TAU + t * 0.3, r = 1.25 + (i % 2) * 0.12; f.sprite('glow', x + s1(q) * r, Y + c1(q) * r, Z, i % 2 ? 0.1 : 0.16, 0xff9c20, 0.9, 1.6); } for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU - t * 0.45; f.sprite('rune', x + s1(q) * 0.95, Y + c1(q) * 0.95, Z, 0.15, 0xffc860, 0.85, 1.5); } f.sprite('glow', x, Y, Z - 0.1, 1.7, 0xd07810, 0.32, 0.9);
      f.footRing(x, z, 2, 0xffb040, 0.55); f.ground('array', x, z, 2.1, t * 0.2, 0xffc060, 0.6); f.glow(x, y + 2.6, z, 0xffc060, 30, 9); if (Math.random() < dt * 30) { const q = Math.random() * TAU; f.emit({ tex: 'ember', x: x + s1(q) * 1.3, y: y + 0.2, z: z + c1(q) * 1.3, up: [2, 5], size: [0.04, 0.08], life: [0.5, 0.9], color: 0xffc860, bright: 2.6 }); }
    },
    /** 天师：离地悬着，一圈大符绕身、一圈小符贴地，衣袂和双眼都走着电 */
    storm_aura(f, a, x, y, z, h, dt) {
      if (!a.status('form_talisman')) return; const up = HOVER + s1(f.time * 2.2) * 0.07, Y = y + up, t = f.time, d = a.facing;
      for (let i = 0; i < 8; i++) { const q = t * 1.5 + (i / 8) * TAU, r = 1.3, py = Y + h * (0.5 + 0.1 * s1(t * 2 + i * 1.6)); f.solid('paper', x + s1(q) * r, py, z + c1(q) * r, 1.57, q, 0, 1.55, 0xffe0a0, 2); f.sprite('glow', x + s1(q) * r, py, z + c1(q) * r, 0.3, VIOLET, 0.5, 1.5); }
      for (let i = 0; i < 12; i++) { const q = -t * 2.2 + (i / 12) * TAU; f.solid('paper', x + s1(q) * 1.9, y + 0.35, z + c1(q) * 1.9, 1.2, q, 0, 1.1, 0xd8c8ff, 1.8); }
      f.ground('array', x, z, 2.3, t * 0.5, 0xa070ff, 0.9); f.ground('array', x, z, 1.2, -t * 0.9, 0xd8c0ff, 0.9); f.footRing(x, z, 2.35, 0xb090ff, 0.5); f.sprite('glow', x, y + 0.3, z, 0.9, VIOLET, 0.5, 1.2);
      for (const q of [-1, 1]) f.sprite('glow', x + s1(d) * 0.16 + c1(d) * q * 0.06, Y + h * 0.9, z + c1(d) * 0.16 - s1(d) * q * 0.06, 0.09, 0xe8dcff, 1, 4); // 双眼
      if (Math.random() < dt * 14) { const q = Math.random() * TAU, q2 = q + 1 + Math.random(); zap(f, [[[x + s1(q) * 0.35, Y + h * Math.random(), z + c1(q) * 0.35], [x + s1(q2), Y + h * Math.random() * 0.8, z + c1(q2)]]], 0.1); } if (Math.random() < dt * 5) { const q = Math.random() * TAU; zap(f, [[[x, Y + 0.1, z], [x + s1(q) * 2.2, y + 0.1, z + c1(q) * 2.2]]], 0.12); } f.glow(x, y + 1.5, z, 0xa080ff, 20, 7);
    },
    /** 剑翼：身后左右各六柄展开成翼，另有十二柄绕身飞旋。快收势时一柄柄熄掉 */
    sword_wings(f, a, x, y, z, h, dt) {
      const t = a.status('form_sword'), d = a.facing, bx = x - s1(d) * 0.28, bz = z - c1(d) * 0.28, beat = s1(f.time * 3.2) * 0.1; if (!t) return;
      for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { const yaw = d + q * (1.75 + i * 0.06), tilt = 0.45 + i * 0.27 + beat * (1 + i * 0.25), r = 0.3 + i * 0.05; f.sword(bx + s1(yaw) * r, y + h * (0.86 - i * 0.05), bz + c1(yaw) * r, tilt, yaw, 0, 1.5 - i * 0.1, 0xffc050, 2.5); }
      for (let i = 0; i < 12; i++) { const q = f.time * 3 + (i / 12) * TAU, r = 1.32 + 0.05 * s1(f.time * 2 + i); f.sword(x + s1(q) * r, y + h * (0.5 + 0.18 * s1(f.time * 2.4 + i * 1.7)), z + c1(q) * r, H, q + H + 0.15, 0, 0.78, 0xffae30, 2.1); f.sprite('glow', x + s1(q) * r, y + h * (0.5 + 0.18 * s1(f.time * 2.4 + i * 1.7)), z + c1(q) * r, 0.2, 0xff9a18, 0.6, 1.6); }
      const H0 = U.uHero.value; f.sprite('glow', H0.x, H0.y + 0.1, H0.z, 1.5, 0xffa828, 0.35, 1, 1); f.footRing(x, z, 1.5, 0xffc860, 0.55); f.glow(x, y + 1.3, z, 0xffc060, 16, 7); if (Math.random() < dt * 26) { const q = Math.random() * TAU; f.emit({ tex: 'ember', x: x + s1(q) * 0.9, y: y + 0.2, z: z + c1(q) * 0.9, up: [2, 4], size: [0.03, 0.06], life: [0.4, 0.7], color: 0xffd080, bright: 2.2 }); }
    },
  },
};
