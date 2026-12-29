import type { Fx, FxModule } from '../system';
/** 折线电光：先折成大段再沿段密排光点，远看是一条连续的闪电。 */
function bolt(f: Fx, a: [number, number, number], b: [number, number, number], jag: number, size: number, life: number): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), k = Math.max(2, Math.round(L / 0.9)); let p = a; for (let i = 1; i <= k; i++) { const u = i / k, w = i === k ? 0 : jag, r = (): number => (Math.random() - 0.5) * 2 * w, q: [number, number, number] = [a[0] + (b[0] - a[0]) * u + r(), a[1] + (b[1] - a[1]) * u + r() * 0.5, a[2] + (b[2] - a[2]) * u + r()]; const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(1, Math.ceil(d / (size * 0.75))); for (let j = 0; j < n; j++) { const v = j / n, x = p[0] + (q[0] - p[0]) * v, y = p[1] + (q[1] - p[1]) * v, z = p[2] + (q[2] - p[2]) * v; f.emit({ tex: 'glow', x, y, z, size: [size, size * 1.2], life: [life * 0.7, life], color: 0x9ab8ff, bright: 4 }); if (j % 3 === 0) f.emit({ tex: 'glow', x, y, z, size: [size * 3, size * 3.6], life: [life * 0.6, life], color: 0x3a60ff, bright: 0.7 }); } p = q; }
}
/** 一簇火舌：外焰橙红、芯子亮黄、偶尔飞火星。 */
function flame(f: Fx, x: number, y: number, z: number, r: number): void {
  const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, k = 1 - 0.5 * d / Math.max(0.3, r);
  f.emit({ tex: 'glow', x: px, y: y + 0.1, z: pz, up: [1.2 * k, 2.6 * k], size: [0.16, 0.3], grow: -0.35, life: [0.25, 0.5], color: 0xff6418, color2: 0xc01c04, bright: 1.3, stretch: 0.12 });
  f.emit({ tex: 'glow', x: px, y: y + 0.08, z: pz, up: [0.8 * k, 1.6 * k], size: [0.07, 0.13], grow: -0.2, life: [0.15, 0.3], color: 0xffc060, bright: 3, stretch: 0.1 });
  if (Math.random() < 0.12) f.emit({ tex: 'ember', x: px, y: y + 0.3, z: pz, up: [2, 4], size: [0.02, 0.05], life: [0.5, 1], color: 0xffa040, bright: 5 });
}
/** 仙器/套装/宝石专用特效。尺寸全部随 scale 或 zone.size，与判定圈一致。 */
export const fx: FxModule = {
  recipes: {
    /** 天雷：一道自上而下的电柱 + 地面电环 */
    thunder_strike(f, e) { const y = f.groundY(e.x, e.z), s = e.scale; bolt(f, [e.x + Math.random() * 2 - 1, y + 11, e.z - 1], [e.x, y + 0.1, e.z], 0.45, 0.15, 0.24); f.shader('ring', { x: e.x, z: e.z, scale: s * 1.25, life: 0.34, color: 0x5080ff, color2: 0xf0f6ff, bright: 2.2, params: [0.3, 0.8, 0, 0] }); f.emit({ tex: 'spark', n: 14, x: e.x, y: y + 0.2, z: e.z, speed: [3, 9], up: [2, 7], gravity: 14, size: [0.03, 0.06], life: [0.2, 0.45], color: 0xa8c4ff, bright: 5, stretch: 0.05 }); f.decal('scorch', e.x, e.z, s * 0.6, 0x05060a, 0.7, 6); f.light(e.x, y + 1.6, e.z, 0x90b0ff, 90, 11, 0.22); },
    gold_nova(f, e) { const y = f.groundY(e.x, e.z), s = e.scale; f.shader('ring', { x: e.x, z: e.z, scale: s * 1.12, life: 0.42, color: 0xd09a30, color2: 0xfff2c8, bright: 1.8, params: [0.2, 1, 0, 0] }); f.emit({ tex: 'ember', n: 18, x: e.x, y: y + 0.5, z: e.z, spread: 0.5, speed: [s, s * 1.8], up: [0.4, 2.4], drag: 2.5, size: [0.04, 0.09], life: [0.3, 0.7], color: 0xffd070, bright: 4 }); f.light(e.x, y + 1.2, e.z, 0xffc860, 46, s * 1.8, 0.25); },
    gold_spark(f, e) { const y = f.groundY(e.x, e.z); f.emit({ tex: 'flare', n: 1, x: e.x, y: y + 1.3, z: e.z, size: [0.8, 0.8], life: [0.2, 0.2], color: 0xffe0a0, bright: 3.5 }); f.emit({ tex: 'spark', n: 8, x: e.x, y: y + 1.2, z: e.z, speed: [2, 6], up: [0, 3], size: [0.03, 0.05], life: [0.2, 0.4], color: 0xffd890, bright: 4, stretch: 0.05 }); },
    venom_burst(f, e) { const y = f.groundY(e.x, e.z), s = e.scale; f.shader('burst', { x: e.x, z: e.z, scale: s * 1.15, life: 0.5, color: 0x4f7a18, color2: 0xd0f070, params: [0.6, Math.random() * 9, 0, 0] }); f.emit({ tex: 'smoke', n: 8, x: e.x, y: y + 0.5, z: e.z, spread: s * 0.4, up: [0.3, 1.2], size: [0.3, 0.6], grow: 0.5, life: [0.4, 0.8], color: 0x7a9a30, add: 0.2, alpha: 0.4 }); },
    /** 因果锁链：params.tx/tz 为落点 */
    chain_arc(f, e) { const p = e.params ?? {}, tx = Number(p.tx ?? e.x), tz = Number(p.tz ?? e.z), dx = tx - e.x, dz = tz - e.z, L = Math.hypot(dx, dz), y = f.groundY(tx, tz) + 1.1; bolt(f, [e.x, y, e.z], [tx, y, tz], 0.28, 0.09, 0.2); f.emit({ tex: 'flare', n: 1, x: tx, y, z: tz, size: [0.7, 0.7], life: [0.16, 0.16], color: 0xc8d8ff, bright: 3 }); },
  },
  projectiles: {
    ice_shard: { draw(f, p, x, y, z, dt) { f.sprite('shard', x, y, z, 0.42, 0xbfe6ff, 1, 2.6, 0.6, p.dir); f.sprite('glow', x, y, z, 0.3, 0x60b8ff, 0.6, 1.6); if (Math.random() < dt * 30) f.emit({ tex: 'smoke', x, y, z, size: [0.12, 0.25], life: [0.15, 0.35], color: 0x9fd4ff, add: 0.6, alpha: 0.35 }); }, hit(f, x, y, z) { f.emit({ tex: 'shard', n: 5, x, y, z, speed: [1, 4], up: [1, 3], gravity: 12, size: [0.06, 0.13], life: [0.2, 0.45], color: 0xcfeeff, bright: 2 }); } },
  },
  zones: {
    fire_patch: { spawn(f, z) { f.decal('scorch', z.x, z.z, 1.6 * z.size, 0x050302, 0.75, z.dur + 1.5); f.decal('scorch', z.x, z.z, 1.4 * z.size, 0xff5a18, 0.5, z.dur, 1, 1, 1.4); }, draw(f, z, x, y, zz, dt) { for (let k = dt * 46; k > 0; k--) if (Math.random() < k) flame(f, x, y, zz, 1.3 * z.size); } },
    /** 地缝：沿 dir 的一条裂口，长宽取自判定形状 */
    fissure: { spawn(f, z) { const s = z.def.shape; if (s.kind !== 'line') return; const L = s.len * z.size; for (let i = 0; i < 4; i++) { const u = (i + 0.5) / 4 * L; f.decal('crack', z.x + Math.sin(z.dir) * u, z.z + Math.cos(z.dir) * u, s.width * z.size * 0.75, 0x0a0402, 0.9, z.dur + 1.5); } }, draw(f, z, x, y, zz, dt) { const s = z.def.shape; if (s.kind !== 'line' ) return; for (let k = dt * 70; k > 0; k--) { if (Math.random() > k) continue; const u = Math.random() * s.len * z.size, w = (Math.random() - 0.5) * s.width * z.size * 0.7; flame(f, x + Math.sin(z.dir) * u + Math.cos(z.dir) * w, y, zz + Math.cos(z.dir) * u - Math.sin(z.dir) * w, 0.12); } } },
    seal_ground: { spawn(f, z) { f.decal('seal', z.x, z.z, 1.9 * z.size, 0xb87a28, 0.5, z.dur + 0.3, 0, 1, 0.8); f.decal('ring', z.x, z.z, 4 * z.size, 0xd8a040, 0.6, z.dur + 0.3, 0, 1, 1); f.decal('circle', z.x, z.z, 4 * z.size, 0x100802, 0.4, z.dur + 0.3); } },
    /** 随身剑阵：不留地面贴花，剑环跟随主角 */
    sword_array_follow: { draw(f, z, x, y, zz) { const R = 4.3 * z.size, drop = Math.max(0, 1 - z.t * 5) * 6; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + f.time * 0.6; f.sword(x + Math.sin(a) * R, y + 1.05 + drop, zz + Math.cos(a) * R, Math.PI, a, 0, 1.15, 0x8fe8c8, 2); f.sprite('glow', x + Math.sin(a) * R, y + 0.15, zz + Math.cos(a) * R, 0.4, 0x5fe0b8, 0.5, 1.4); } } },
  },
};
