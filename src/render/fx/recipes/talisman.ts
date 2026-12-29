import type { Fx, FxEvent, FxModule, ProjectileVisual, ZoneVisual } from '../system';
import { bolt, dust, flame, ink, inward, per, rocks, sparks, VOLT, type P3, type Volt } from '../kit';

/**
 * 符修特效。材质语言：
 *   火=纸符起火、焦痕、火星；雷=折线电柱、地面电网；冰=实体冰锥与霜纹；
 *   印=青铜实体+鎏金阵纹+扬尘；纸=飘散的黄纸朱砂符。
 */
const s1 = Math.sin, c1 = Math.cos, TAU = 6.2832;
const num = (e: FxEvent, k: string, d: number): number => Number(e.params?.[k] ?? d);
/** 散落的纸屑 */
const scraps = (f: Fx, x: number, y: number, z: number, n: number, r: number, color = 0xe8c87a): void => f.emit({ tex: 'paper', n, x, y, z, spread: r * 0.4, speed: [r * 0.6, r * 1.8], up: [1, 4], gravity: 4, drag: 2, size: [0.08, 0.17], life: [0.5, 1.1], color, add: 0, spin: 9, alpha: 0.95 });

/** 天雷落点：电柱 + 电环 + 焦痕 */
function strike(f: Fx, e: FxEvent, volt: Volt, big = 1): void {
  const y = f.groundY(e.x, e.z), s = e.scale, [core, halo] = VOLT[volt];
  bolt(f, [e.x + Math.random() * 2 - 1, y + 9, e.z - 1.2], [e.x, y + 0.1, e.z], 0.42, 0.11 * big, 0.2, volt);
  for (let i = 0; i < 2 * big; i++) { const a = Math.random() * TAU; bolt(f, [e.x, y + 0.2, e.z], [e.x + s1(a) * s, y + 0.15, e.z + c1(a) * s], 0.22, 0.05, 0.16, volt); }
  f.shader('ring', { x: e.x, z: e.z, scale: s * 1.15, life: 0.3, color: halo, color2: core, bright: 1.6, params: [0.28, 0.8, 0, 0] });
  sparks(f, e.x, y + 0.2, e.z, 8 * big, core); f.decal('scorch', e.x, e.z, s * 0.55, 0x05060a, 0.65, 5); f.light(e.x, y + 1.6, e.z, core, 55 * big, 8 + s, 0.18);
}
/** 雷链：起点→目标的一段。params.n 为第几跳 */
function arc(f: Fx, e: FxEvent, volt: Volt, w: number): void {
  const tx = num(e, 'tx', e.x), tz = num(e, 'tz', e.z), y0 = f.groundY(e.x, e.z) + 1.25, y1 = f.groundY(tx, tz) + 1.1, [core] = VOLT[volt];
  bolt(f, [e.x, y0, e.z], [tx, y1, tz], 0.3, w, 0.22, volt); if (w > 0.1) bolt(f, [e.x, y0, e.z], [tx, y1, tz], 0.55, 0.045, 0.16, volt);
  f.emit({ tex: 'flare', n: 1, x: tx, y: y1, z: tz, size: [w * 6, w * 6], life: [0.14, 0.14], color: core, bright: 2.4 }); sparks(f, tx, y1, tz, 5, core, 5, 3); f.light(tx, y1, tz, core, 26, 6, 0.14);
}
/** 飞行的火符：实体黄纸在前，火舌在后 */
function fireTalisman(size: number, core: number, tail: number, rate: number): ProjectileVisual {
  return {
    draw(f, p, x, y, z, dt) {
      f.solid('paper', x, y, z, 0.15, p.dir, s1(f.time * 14 + p.id) * 0.5, 1.35 * size, 0xffffff, 1.5); const bx = x - s1(p.dir) * 0.3 * size, bz = z - c1(p.dir) * 0.3 * size;
      f.sprite('glow', bx, y, bz, 0.3 * size, tail, 0.7, 1.2); f.sprite('glow', bx, y, bz, 0.13 * size, core, 0.9, 2.6);
      per(dt, rate, () => f.emit({ tex: 'glow', x: bx, y, z: bz, spread: 0.12, dir: p.dir + Math.PI, cone: 0.5, speed: [1, 3], up: [0.2, 1.2], size: [0.1 * size, 0.24 * size], grow: -0.35, life: [0.16, 0.34], color: tail, color2: core, bright: 1.4, stretch: 0.05 }));
      per(dt, rate * 0.25, () => f.emit({ tex: 'ember', x: bx, y, z: bz, up: [0.5, 1.8], speed: [0, 1], size: [0.02, 0.045], life: [0.3, 0.6], color: core, bright: 4 })); f.lights.add(x, y, z, tail, 13, 4.5);
    },
    hit(f, x, y, z, wall) { sparks(f, x, y, z, wall ? 5 : 8, core, 6, 4); f.emit({ tex: 'glow', n: 5, x, y, z, spread: 0.3, up: [0.6, 2], speed: [0.5, 2], size: [0.18, 0.36], grow: -0.4, life: [0.18, 0.36], color: tail, bright: 1.4 }); scraps(f, x, y, z, 2, 1, 0x3a2414); f.light(x, y, z, tail, 20, 4.5, 0.14); },
  };
}
/** 贴地飞行的实体冰锥 */
function iceSpike(size: number, tint: number, glow: number, bright: number): ProjectileVisual {
  return {
    draw(f, p, x, y, z, dt) { f.solid('spike', x, y - 0.25, z, 0, p.dir, p.id * 1.7, 1.55 * size, tint, bright); f.sprite('glow', x, y - 0.25, z, 0.32 * size, glow, 0.45, 1.1); per(dt, 26, () => f.emit({ tex: 'smoke', x, y: y - 0.3, z, spread: 0.15, size: [0.12, 0.26], grow: 0.5, life: [0.2, 0.45], color: 0x9fd4ff, add: 0.5, alpha: 0.28 })); if (Math.random() < dt * 9) f.decal('frost', x, z, 0.5 * size, 0xa8dcff, 0.45, 2.2); },
    hit(f, x, y, z) { f.emit({ tex: 'shard', n: 4, x, y, z, speed: [1, 4], up: [1, 3.5], gravity: 13, size: [0.06, 0.15], life: [0.25, 0.5], color: tint, add: 0.35, bright: 1.6, spin: 8 }); },
  };
}
/** 天降实体大印。size 与判定半径一致 */
function sealFall(k: number, R: number, trail: number, plate: number, glow: number): ProjectileVisual {
  return {
    draw(f, p, x, y, z, dt) { const g = f.groundY(x, z), s = p.def.radius * p.ctx.size * k, h = Math.max(0, y - g - 0.9); f.solid('seal', x, g + h, z, 0, 0.35, 0, s, 0xffffff, 1.15); f.sprite('streak', x, g + h + s * 2.6, z, s * 1.7, trail, 0.32, 1); per(dt, 50, () => f.emit({ tex: 'smoke', x, y: g + h + s, z, spread: s * 1.1, size: [0.3, 0.7], grow: 0.5, life: [0.2, 0.4], color: 0x1a1812, add: 0, alpha: 0.4 })); f.lights.add(x, g + h + 0.5, z, trail, 30, 9); },
    hit(f, x, _y, z) {
      const y = f.groundY(x, z); f.linger(0.55, (t) => f.solid('seal', x, y - Math.max(0, t - 0.7) * R * 3, z, 0, 0.35, 0, R * k, 0xffffff, 1.15)); f.shader('ring', { x, z, scale: R * 1.25, life: 0.42, color: trail, color2: 0xfff0c8, bright: 1.5, params: [0.24, 1, 0, 0] }); f.decal('crack', x, z, R * 0.95, 0x040302, 0.95, 12); f.decal('seal', x, z, R * 0.62, plate, 0.85, 2.6, 0.35, 1, 1.5); f.decal('circle', x, z, R, glow, 0.5, 1.4, 0, 1, 1);
      rocks(f, x, y, z, Math.round(7 * R), R * 0.8); dust(f, x, y, z, Math.round(5 * R), R); f.light(x, y + 1.5, z, trail, 60, 7 + R, 0.24);
    },
  };
}
/** 天火。r 与判定半径一致；big 为流星陨火 */
const meteor = (r: number, big: boolean): ProjectileVisual => ({
  draw(f, p, x, y, z, dt) { const s = big ? 0.75 : 0.3; f.sprite('glow', x, y, z, s * 1.5, 0xff5a14, 0.75, 1.1); f.sprite('glow', x, y, z, s * 0.7, 0xffc060, 0.95, 2.6); if (big) f.sprite('smoke', x, y + 0.5, z, 1.1, 0x140a06, 0.7, 1, 0, f.time * 3); f.sprite('streak', x + 0.12, y + s * 3.4, z - 0.2, s * 2.6, 0xff6a20, 0.5, 1.1); per(dt, big ? 60 : 22, () => { f.emit({ tex: 'glow', x, y: y + 0.2, z, spread: s * 0.5, up: [1, 4], size: [s * 0.35, s * 0.8], grow: -0.5, life: [0.18, 0.4], color: 0xff6418, color2: 0xc02004, bright: 1.2 }); }); f.lights.add(x, y, z, 0xff7a2a, big ? 34 : 12, big ? 8 : 5); void p; },
  hit(f, x, _y, z) {
    const y = f.groundY(x, z); f.shader('ring', { x, z, scale: r * 1.15, life: 0.32, color: 0xff6a1c, color2: 0xffe0a0, bright: 1.4, params: [0.3, 1, 0, 0] }); f.decal('scorch', x, z, r * 0.8, 0x050302, 0.75, 6); f.decal('scorch', x, z, r * 0.6, 0xff5a18, 0.5, 1.4, 1, 1, 1.4);
    sparks(f, x, y + 0.2, z, big ? 18 : 6, 0xffb050, big ? 9 : 5, big ? 9 : 6); for (let i = 0; i < (big ? 14 : 5); i++) flame(f, x, y, z, r * 0.6); f.light(x, y + 0.8, z, 0xff8030, big ? 60 : 18, 4 + r * 2, 0.2); if (big) { rocks(f, x, y, z, 16, r, 0x2a1c14); dust(f, x, y, z, 10, r, 0x1c1410); f.decal('crack', x, z, r * 0.9, 0x040302, 0.9, 9); }
  },
});
/** 雷池：边界电网 + 池内游走电蛇 */
function sea(volt: Volt, plate: number, extra?: (f: Fx, x: number, y: number, z: number, R: number, dt: number) => void): ZoneVisual {
  const [core, halo] = VOLT[volt]; const R0 = (z: { def: { shape: { kind: string; r?: number } }; size: number }): number => (z.def.shape.r ?? 7) * z.size;
  return {
    spawn(f, z) { const R = R0(z); f.decal('circle', z.x, z.z, R, 0x04050c, 0.6, z.dur + 0.4); f.decal('array', z.x, z.z, R, plate, 0.42, z.dur + 0.2, 0, 1, 1); f.decal('ring', z.x, z.z, R * 1.02, halo, 0.8, z.dur + 0.2, 0, 1, 1.4); f.shader('ring', { x: z.x, z: z.z, scale: R * 1.15, life: 0.55, color: halo, color2: core, bright: 1.6, params: [0.2, 1, 0, 0] }); },
    draw(f, z, x, y, zz, dt) {
      const R = R0(z); per(dt, 13, () => { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * R * 0.94, b = a + (Math.random() - 0.5), q = Math.min(R * 0.98, r + 1 + Math.random() * 1.4); bolt(f, [x + s1(a) * r, y + 0.12, zz + c1(a) * r], [x + s1(b) * q, y + 0.12, zz + c1(b) * q], 0.3, 0.055, 0.2, volt); });
      per(dt, 4.5, () => { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * R * 0.9, px = x + s1(a) * r, pz = zz + c1(a) * r; bolt(f, [px + Math.random() - 0.5, y + 7, pz - 0.8], [px, y + 0.1, pz], 0.4, 0.08, 0.17, volt); sparks(f, px, y + 0.15, pz, 5, core, 5, 4); f.light(px, y + 1, pz, core, 34, 7, 0.13); f.decal('scorch', px, pz, 0.6, 0x05060a, 0.6, 3); });
      per(dt, 22, () => { const a = Math.random() * TAU; f.emit({ tex: 'glow', x: x + s1(a) * R, y: y + 0.1, z: zz + c1(a) * R, up: [0.6, 2.4], size: [0.05, 0.12], life: [0.25, 0.5], color: core, bright: 2, stretch: 0.08 }); }); per(dt, 5, () => f.emit({ tex: 'smoke', x, y: y + 4.6, z: zz, spread: R * 0.7, size: [0.9, 1.6], grow: 0.3, life: [0.7, 1.4], color: 0x0c0c18, add: 0, alpha: 0.24 }));
      f.lights.add(x, y + 1.6, zz, halo, 22, R * 1.4); extra?.(f, x, y, zz, R, dt);
    },
    end(f, x, y, z) { ink(f, x, y + 0.4, z, 10, 6); },
  };
}

export const fx: FxModule = {
  recipes: {
    // ── 雷 ──
    bolt_strike: (f, e) => strike(f, e, 'blue'),
    bolt_strike_s(f, e) { const y = f.groundY(e.x, e.z), x = e.x + (Math.random() - 0.5) * 0.7, z = e.z + (Math.random() - 0.5) * 0.7; bolt(f, [x + 0.8, y + 6.5, z - 0.8], [x, y + 0.1, z], 0.38, 0.075, 0.15); sparks(f, x, y + 0.2, z, 5, 0xa8c4ff); f.light(x, y + 1, z, 0x90b0ff, 26, 6, 0.12); },
    bolt_strike_gold(f, e) { strike(f, e, 'gold'); f.decal('array', e.x, e.z, e.scale * 0.9, 0xffc46a, 0.7, 0.6, 0, 1, 1.4); },
    bolt_strike_pull(f, e) { strike(f, e, 'violet'); inward(f, e.x, f.groundY(e.x, e.z) + 0.3, e.z, e.scale * 1.3, 18, 0xb090ff, 0.26); f.decal('array', e.x, e.z, e.scale, 0x8060e0, 0.6, 0.6, 0, 1, 1.2); },
    thunder_cast(f, e) { const y = f.groundY(e.x, e.z), x = e.x + s1(e.dir) * 0.5, z = e.z + c1(e.dir) * 0.5; for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + f.time; bolt(f, [x + s1(a) * 0.8, y + 0.5 + i * 0.5, z + c1(a) * 0.8], [x, y + 1.5, z], 0.12, 0.035, 0.14); } f.decal('array', e.x, e.z, 1.3, 0x6f90ff, 0.55, 0.5, 0, 1, 1.2); scraps(f, x, y + 1.4, z, 3, 1.2); },
    thunder_chain: (f, e) => arc(f, e, 'blue', 0.1),
    thunder_chain_grow: (f, e) => { const n = num(e, 'n', 0); arc(f, e, n >= 2 ? 'gold' : 'blue', 0.08 + n * 0.05); },
    thunder_net: (f, e) => arc(f, e, 'violet', 0.065),
    thunder_chain_soul: (f, e) => arc(f, e, 'jade', 0.09),
    mana_wisp(f, e) { const y = f.groundY(e.x, e.z) + 1; f.emit({ tex: 'glow', n: 4, x: e.x, y, z: e.z, spread: 0.3, up: [1.5, 3.5], size: [0.07, 0.14], life: [0.4, 0.7], color: 0x70e8d0, bright: 2.6, stretch: 0.06, drag: 1.5 }); },
    storm_call(f, e) { const y = f.groundY(e.x, e.z), s = e.scale; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, x = e.x + s1(a) * s, z = e.z + c1(a) * s; bolt(f, [x, y + 9, z - 0.6], [x, y + 0.1, z], 0.45, 0.1, 0.26, 'violet'); f.solid('paper', x, y + 1, z, 1.2, a, 0, 2, 0xffffff, 1.6); } f.shader('burst', { x: e.x, z: e.z, scale: s * 1.1, life: 0.7, color: 0x4030a0, color2: 0xd8d0ff, bright: 1.1, params: [0.7, Math.random() * 9, 0, 0] }); f.light(e.x, y + 3, e.z, 0xa090ff, 120, 16, 0.4); },
    heaven_bolt(f, e) {
      const y = f.groundY(e.x, e.z), s = e.scale; for (let i = 0; i < 5; i++) bolt(f, [e.x + (Math.random() - 0.5) * 5, y + 13, e.z - 2], [e.x + (Math.random() - 0.5) * 0.8, y + 0.1, e.z + (Math.random() - 0.5) * 0.8], 0.6, i ? 0.12 : 0.26, 0.42, i % 2 ? 'violet' : 'blue');
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + Math.random() * 0.4; bolt(f, [e.x, y + 0.3, e.z], [e.x + s1(a) * s, y + 0.15, e.z + c1(a) * s], 0.55, 0.075, 0.38, 'violet'); }
      f.shader('column', { x: e.x, z: e.z, scale: 1.4, life: 0.6, color: 0x8080ff, color2: 0xf0f0ff, bright: 2, params: [9, 0.1, 0, 0] }); f.shader('ring', { x: e.x, z: e.z, scale: s * 1.2, life: 0.55, color: 0x7060ff, color2: 0xf0f0ff, bright: 2, params: [0.2, 1, 0, 0] }); f.shader('burst', { x: e.x, z: e.z, scale: s * 1.15, life: 0.75, color: 0x4038b0, color2: 0xd8d8ff, bright: 1.3, params: [0.8, Math.random() * 9, 0, 0] });
      f.decal('scorch', e.x, e.z, s * 0.75, 0x040408, 0.9, 10); f.decal('crack', e.x, e.z, s * 0.7, 0x9090ff, 0.8, 1.6, 0, 1, 1.8); rocks(f, e.x, y, e.z, 34, s * 0.7); sparks(f, e.x, y + 0.4, e.z, 40, 0xc8d0ff, 14, 11); f.light(e.x, y + 3, e.z, 0xb0b0ff, 200, 22, 0.5);
    },
    // ── 火 ──
    burn_spread(f, e) { const y = f.groundY(e.x, e.z) + 0.6; f.shader('ring', { x: e.x, z: e.z, scale: e.scale * 1.1, life: 0.34, color: 0xff6a1c, color2: 0xffd890, bright: 1.1, params: [0.22, 0.4, 0, 0] }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.random() * 0.3; f.emit({ tex: 'ember', n: 2, x: e.x, y, z: e.z, dir: a, cone: 0.15, speed: [6, 10], drag: 3, size: [0.05, 0.1], life: [0.25, 0.45], color: 0xff9a40, bright: 3, stretch: 0.05 }); } },
    fire_circle(f, e) { const s = e.scale; f.decal('array', e.x, e.z, s, 0xff7a30, 0.55, 4.2, 0, 1, 1.1); f.decal('ring', e.x, e.z, s * 1.02, 0xff5a18, 0.7, 4.2, 0, 1, 1.2); f.decal('circle', e.x, e.z, s, 0x0c0402, 0.35, 4.4); const y = f.groundY(e.x, e.z); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; flame(f, e.x + s1(a) * s, y, e.z + c1(a) * s, 0.15); } },
    inferno(f, e) { const y = f.groundY(e.x, e.z), s = e.scale; f.shader('burst', { x: e.x, z: e.z, scale: s * 1.2, life: 0.8, color: 0xc84810, color2: 0xffd890, bright: 1.4, params: [0.7, Math.random() * 9, 0, 0] }); f.shader('ring', { x: e.x, z: e.z, scale: s * 1.25, life: 0.5, color: 0xff6a1c, color2: 0xffe8b0, bright: 1.7, params: [0.2, 1, 0, 0] }); f.shader('column', { x: e.x, z: e.z, scale: s * 0.6, life: 0.8, color: 0xff6a20, color2: 0xffe0a0, bright: 1.3, params: [5, 0.25, 0, 0] }); for (let i = 0; i < 46; i++) flame(f, e.x, y, e.z, s * 0.85); f.decal('crack', e.x, e.z, s * 0.85, 0xff6a20, 0.8, 2, 0, 1, 1.8); f.decal('scorch', e.x, e.z, s * 0.9, 0x050302, 0.85, 10); rocks(f, e.x, y, e.z, 24, s * 0.7, 0x2a1c14); sparks(f, e.x, y + 0.4, e.z, 30, 0xffb050, 11, 12); f.light(e.x, y + 2, e.z, 0xff8030, 130, 16, 0.4); },
    // ── 冰 ──
    frost_seal(f, e) { const y = f.groundY(e.x, e.z), s = e.scale; f.decal('frost', e.x, e.z, s * 1.2, 0x9fdcff, 0.75, 2.8); f.decal('array', e.x, e.z, s * 0.8, 0x70c0ff, 0.6, 0.7, 0, 1, 1.2); f.shader('ring', { x: e.x, z: e.z, scale: s * 1.3, life: 0.35, color: 0x60b0f0, color2: 0xe8f8ff, bright: 1.2, params: [0.3, 0.3, 0, 0] }); f.emit({ tex: 'smoke', n: 12, x: e.x, y: y + 0.2, z: e.z, spread: 0.4, speed: [3, 7], drag: 3, size: [0.25, 0.5], grow: 0.8, life: [0.35, 0.7], color: 0xa8dcff, add: 0.45, alpha: 0.32 }); f.light(e.x, y + 1.2, e.z, 0x80c8ff, 34, 8, 0.24); },
    frost_ring(f, e) { const y = f.groundY(e.x, e.z), s = e.scale; f.shader('ring', { x: e.x, z: e.z, scale: s * 1.08, life: 0.55, color: 0x5aa8f0, color2: 0xf0fcff, bright: 1.6, params: [0.34, 0.6, 0, 0] }); f.shader('ring', { x: e.x, z: e.z, scale: s * 0.9, life: 0.6, color: 0x3a80d0, color2: 0xd0f0ff, bright: 0.9, params: [0.2, 0.2, 0, 0] }); f.decal('frost', e.x, e.z, s * 0.95, 0xa8dcff, 0.6, 3.5); for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; f.emit({ tex: 'shard', x: e.x + s1(a), y: y + 0.3, z: e.z + c1(a), dir: a, cone: 0.1, speed: [s * 2.1, s * 2.7], up: [0.5, 2], gravity: 6, drag: 1.6, size: [0.12, 0.26], life: [0.35, 0.6], color: 0xc8ecff, add: 0.35, bright: 1.5, spin: 6 }); } f.light(e.x, y + 1.4, e.z, 0x80c8ff, 60, 13, 0.35); },
    // ── 纸 / 印 / 其他 ──
    paper_return(f, e) { const y = f.groundY(e.x, e.z); scraps(f, e.x, y + 1, e.z, 12, 1.8); inward(f, e.x, y + 0.5, e.z, 1.8, 10, 0x80e8c8, 0.22); f.decal('array', e.x, e.z, 1.2, 0x5fe0b8, 0.6, 0.6, 0, 1, 1.2); },
    paper_burst(f, e) { const y = f.groundY(e.x, e.z), s = e.scale; scraps(f, e.x, y + 0.8, e.z, 18, s); f.decal('array', e.x, e.z, s, 0xffc46a, 0.6, 0.8, 0, 1, 1.1); f.shader('ring', { x: e.x, z: e.z, scale: s * 1.1, life: 0.35, color: 0xc9a35a, color2: 0xfff0d0, bright: 1, params: [0.2, 0.5, 0, 0] }); },
    paper_slash(f, e) { f.shader('slash', { x: e.x, y: 0.9, z: e.z, dir: e.dir, scale: 1.8, life: 0.24, color: 0xe06a50, color2: 0xfff0e0, bright: 0.55, params: [3.4, 0.45, Math.random() < 0.5 ? 1 : 0, Math.random() * 3] }); },
    seal_mark(f, e) { const s = e.scale; f.decal('array', e.x, e.z, s, 0xffc46a, 0.65, 0.75, 0, 1, 1.2); f.decal('circle', e.x, e.z, s, 0x0a0804, 0.5, 0.8); inward(f, e.x, f.groundY(e.x, e.z), e.z, s, 12, 0xffc46a, 0.34); },
    empower(f, e) { const y = f.groundY(e.x, e.z); f.shader('ring', { x: e.x, z: e.z, scale: 1.8, life: 0.3, color: 0x5fe0b8, color2: 0xf0fff8, bright: 1.2, params: [0.25, 0.3, 0, 0] }); f.emit({ tex: 'streak', n: 6, x: e.x, y: y + 0.6, z: e.z, spread: 0.5, up: [3, 6], size: [0.15, 0.3], life: [0.2, 0.4], color: 0x9fffe0, bright: 2, stretch: 0.06 }); },
    zone_shift(f, e) { inward(f, e.x, f.groundY(e.x, e.z), e.z, 3, 16, 0x80e8c8, 0.28); f.shader('ring', { x: e.x, z: e.z, scale: 4, life: 0.4, color: 0x5fb8a0, color2: 0xe8fff8, bright: 1.1, params: [0.18, 0.5, 0, 0] }); },
    reflect(f, e) { const y = f.groundY(e.x, e.z) + 1.1; f.emit({ tex: 'flare', n: 1, x: e.x, y, z: e.z, size: [0.7, 0.7], life: [0.14, 0.14], color: 0xffe0a0, bright: 2.4 }); f.emit({ tex: 'petal', n: 7, x: e.x, y, z: e.z, speed: [2, 5], up: [0.5, 2.5], gravity: 5, drag: 1, size: [0.08, 0.15], life: [0.35, 0.7], color: 0xffb0b8, add: 0.3, spin: 8 }); sparks(f, e.x, y, e.z, 6, 0xffe0a0); },
  },
  projectiles: {
    fire_talisman: fireTalisman(1, 0xffd080, 0xff6418, 34),
    fire_talisman_s: fireTalisman(0.75, 0xffd080, 0xff6418, 20),
    fire_talisman_pin: fireTalisman(1.05, 0xffb060, 0xd02c08, 26),
    fire_talisman_soul: fireTalisman(1, 0xc8fff0, 0x28b89a, 34),
    ice_spike: iceSpike(1, 0xd0ecff, 0x60b0ff, 1.5),
    ice_spike_deep: iceSpike(1.3, 0x90c4ff, 0x3a70e0, 1.4),
    ice_spike_jade: iceSpike(1.1, 0xb8ffe4, 0x40d0a0, 1.5),
    mountain_seal: sealFall(0.5, 3.5, 0xffc46a, 0xffc46a, 0xc08030),
    mountain_seal_s: sealFall(0.46, 2.6, 0xffc46a, 0xffc46a, 0xc08030),
    mountain_seal_red: sealFall(0.5, 3.5, 0xff6a40, 0xe03a1c, 0xb02810),
    mountain_seal_big: sealFall(0.56, 5, 0xffd890, 0xffd890, 0xd09040),
    fire_rain: meteor(1.5, false),
    fire_meteor: meteor(2.6, true),
    paper_coin: { draw(f, p, x, y, z, dt) { f.solid('coin', x, y, z, f.time * 18, p.dir + 0.4, 0, 1.5, 0xffffff, 1.2); per(dt, 14, () => f.emit({ tex: 'paper', x, y, z, size: [0.05, 0.09], life: [0.2, 0.4], color: 0xe8d8a8, add: 0, alpha: 0.7, spin: 8, gravity: 2 })); }, hit: (f, x, y, z) => scraps(f, x, y, z, 4, 1, 0xe8d8a8) },
  },
  zones: {
    /** 附骨：符钉在身上，越临近起爆越亮 */
    fire_pin: { draw(f, z, x, y, zz, dt) { const k = Math.min(1, z.t / z.dur); f.solid('paper', x, y + 1.35 + k * 0.1, zz + 0.3, 1.25, 0, s1(f.time * 30) * 0.12 * k, 1.5, 0xffffff, 1.2 + k * 2); f.sprite('glow', x, y + 1.35, zz + 0.3, 0.3 + k * 0.35, 0xff5a18, 0.4 + k * 0.4, 1.2 + k); per(dt, 8 + k * 34, () => flame(f, x, y + 1.1, zz + 0.2, 0.2)); f.footRing(x, zz, 2.5 * z.size * (1 - k * 0.15), 0xff6a20, 0.16 + k * 0.3); } },
    bolt_scar: { spawn(f, z) { f.decal('scorch', z.x, z.z, 1.5 * z.size, 0x04060c, 0.75, z.dur + 1); f.decal('crack', z.x, z.z, 1.5 * z.size, 0x6a90ff, 0.7, z.dur, 0, 1, 1.5); f.decal('ring', z.x, z.z, 1.8 * z.size, 0x3a60ff, 0.5, z.dur, 0, 1, 1); }, draw(f, z, x, y, zz, dt) { const R = 1.8 * z.size; per(dt, 9, () => { const a = Math.random() * TAU, b = a + 1.5 + Math.random() * 2; const p: P3 = [x + s1(a) * R * 0.9, y + 0.1, zz + c1(a) * R * 0.9], q: P3 = [x + s1(b) * R * 0.9, y + 0.1 + Math.random() * 0.8, zz + c1(b) * R * 0.9]; bolt(f, p, q, 0.25, 0.045, 0.14); }); f.lights.add(x, y + 0.6, zz, 0x6080ff, 8, 4); } },
    paper_shadow: { spawn(f, z) { scraps(f, z.x, f.groundY(z.x, z.z) + 1, z.z, 7, 1.2); }, draw(f, z, x, y, zz) { const k = z.t / z.dur; for (let i = 0; i < 5; i++) f.solid('paper', x + s1(f.time * 9 + i * 1.3) * 0.16, y + 0.3 + i * 0.33, zz + 0.05, 1.45, 0.3 * s1(f.time * 6 + i), 1.57, 1.25, 0xffffff, 1 + k * 1.6); f.sprite('glow', x, y + 0.9, zz, 0.6 + k * 0.4, 0xff6a20, 0.15 + k * 0.5, 1); f.footRing(x, zz, 3 * z.size, 0xff7a30, 0.12 + k * 0.25); } },
    thunder_sea: sea('blue', 0x5060d0),
    thunder_sea_jade: sea('jade', 0x30a080, (f, x, y, z, R, dt) => per(dt, 14, () => f.emit({ tex: 'glow', x, y: y + 0.2, z, spread: R * 0.8, up: [1, 2.4], size: [0.05, 0.1], life: [0.6, 1.1], color: 0x90ffd8, bright: 2 }))),
    thunder_sea_cage: sea('violet', 0x6040c0, (f, x, y, z, R) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + f.time * 0.12; f.solid('paper', x + s1(a) * R, y + 1.05 + s1(f.time * 2 + i) * 0.08, z + c1(a) * R, 1.57, a, 0, 1.7, 0xffffff, 1.3); f.sprite('streak', x + s1(a) * R, y + 1, z + c1(a) * R, 0.75, 0x8060ff, 0.28, 1.1); } }),
    thunder_gather: { spawn(f, z) { const R = 7 * z.size; f.decal('array', z.x, z.z, R, 0x8080ff, 0.6, z.dur + 0.1, 0, 1, 1.4); f.decal('circle', z.x, z.z, R, 0x04040c, 0.6, z.dur + 0.3); f.decal('ring', z.x, z.z, R, 0x7070ff, 0.8, z.dur + 0.1, 0, 1, 1.4); }, draw(f, z, x, y, zz, dt) { const k = z.t / z.dur, R = 7 * z.size; per(dt, 26 + k * 40, () => { const a = Math.random() * TAU, r = R * (0.5 + Math.random() * 0.5); f.emit({ tex: 'glow', x: x + s1(a) * r, y: y + 0.2, z: zz + c1(a) * r, dir: a + Math.PI, cone: 0.1, speed: [r * 1.6, r * 2.4], up: [1, 4], size: [0.05, 0.12], life: [0.25, 0.42], color: 0xb0b0ff, bright: 2.6, stretch: 0.06 }); }); per(dt, 9, () => bolt(f, [x + (Math.random() - 0.5) * 5, y + 8, zz - 1], [x + (Math.random() - 0.5) * 3, y + 5 - k * 2, zz], 0.4, 0.06, 0.14, 'violet')); f.sprite('glow', x, y + 5.5 - k * 1.5, zz, 0.6 + k * 1.3, 0x8080ff, 0.5, 1.2); f.sprite('glow', x, y + 5.5 - k * 1.5, zz, 0.2 + k * 0.5, 0xe8e8ff, 0.9, 2.4); f.lights.add(x, y + 3, zz, 0x9090ff, 20 + k * 60, 13); } },
  },
  attach: {
    taunt(f, _a, x, y, z, h) { const b = s1(f.time * 9) * 0.05; f.sprite('flare', x, y + h + 0.45 + b, z, 0.24, 0xff4a30, 0.9, 1.8); f.sprite('rune', x, y + h + 0.45 + b, z, 0.2, 0xffc080, 0.9, 1.6); },
    frost_armor(f, _a, x, y, z, h, dt) { for (let i = 0; i < 5; i++) { const a = f.time * 1.5 + (i / 5) * TAU; f.solid('spike', x + s1(a) * 0.72, y + h * 0.5 + s1(f.time * 2 + i) * 0.08, z + c1(a) * 0.72, -1.4, a, 0, 0.62, 0xc8ecff, 1.3); } if (Math.random() < dt * 8) f.emit({ tex: 'smoke', x, y: y + 0.4, z, spread: 0.5, size: [0.2, 0.4], life: [0.4, 0.8], color: 0x9fd4ff, add: 0.5, alpha: 0.22 }); },
    seal_mark(f, _a, x, y, z, h) { f.sprite('rune', x, y + h * 0.62, z + 0.35, 0.3 + s1(f.time * 5) * 0.03, 0xff4a28, 0.9, 1.8); f.footRing(x, z, 0.85, 0xe03a1c, 0.4); },
  },
};
