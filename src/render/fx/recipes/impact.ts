import type { Fx, FxModule } from '../system';

/** 沿预警圈的描边取点：圈是从外沿碎开的，形状要认得出来 */
function rim(kind: string, r: number, a: number, u: number): [number, number] {
  if (kind === 'line') { const L = u * (2 * r + 2 * a); return L < r ? [-a / 2, L] : L < r + a ? [L - r - a / 2, r] : L < 2 * r + a ? [a / 2, r - (L - r - a)] : [a / 2 - (L - 2 * r - a), 0]; }
  if (kind === 'arc' && a < 350) { const h = (a * Math.PI) / 360, L = u * (2 + 2 * h); if (L < 1) return [-Math.sin(h) * L * r, Math.cos(h) * L * r]; if (L < 1 + 2 * h) { const v = L - 1 - h; return [Math.sin(v) * r, Math.cos(v) * r]; } const q = 2 + 2 * h - L; return [Math.sin(h) * q * r, Math.cos(h) * q * r]; }
  const v = u * 6.283; return [Math.sin(v) * r, Math.cos(v) * r];
}
let stamp = 0, spent = 0;
/** 一次扫断五六只时后面的从简，屏上才不糊 */
const share = (f: Fx): number => { if (f.time - stamp > 0.05) { stamp = f.time; spent = 0; } return spent++ < 3 ? 1 : 0.4; };
export const fx: FxModule = {
  recipes: {
    /** 断招：地上的圈裂成碎片弹起来；没画圈的小招只在胸口崩一星 */
    cast_break(f, e) {
      const p = e.params ?? {}, y = f.groundY(e.x, e.z), k = share(f);
      if (p.quiet) { f.emit({ tex: 'shard', n: Math.round(6 * k), x: e.x, y: y + 1.1, z: e.z, spread: 0.2, speed: [1.5, 4], up: [2, 4], gravity: 15, size: [0.05, 0.1], life: [0.25, 0.45], color: 0xffd9a0, bright: 1.6, spin: 11 }); return; }
      const c = p.lethal ? 0xff4a38 : 0xffa04a, kind = String(p.kind ?? 'circle'), r = Number(p.r ?? 2), a = Number(p.a ?? 0), n = Math.round(Math.min(22, 10 + r * 3) * k), S = Math.sin(e.dir), C = Math.cos(e.dir);
      for (let i = 0; i < n; i++) { const [x, z] = rim(kind, r, a, (i + Math.random() * 0.8) / n), wx = e.x + x * C + z * S, wz = e.z - x * S + z * C; f.emit({ tex: 'shard', x: wx, y: f.groundY(wx, wz) + 0.1, z: wz, dir: Math.atan2(wx - e.x, wz - e.z), cone: 1.2, speed: [0.6, 2.6], up: [1.6, 4], gravity: 13, size: [0.1, 0.22], life: [0.3, 0.55], color: c, color2: 0xffe6c0, bright: 1.7, spin: 9 }); }
    },
    /** 韧性打空：一声闷裂，碎甲朝受力方向崩开，脚下一圈裂纹。头目更大 */
    poise_break(f, e) {
      const y = f.groundY(e.x, e.z), b = e.params?.boss ? 1 : 0, s = e.scale, h = b ? 1.7 : 1.1;
      f.shader('ring', { x: e.x, z: e.z, scale: 3 * s, life: 0.32, color: 0xffd9a0, bright: 1.5, params: [0.12, 0.6, 0, 0] });
      f.emit({ tex: 'flare', n: 1, x: e.x, y: y + h, z: e.z, size: [1.1 * s, 1.1 * s], life: [0.13, 0.13], color: 0xfff0d0, bright: 2.2, fadeIn: 0 });
      f.emit({ tex: 'shard', n: b ? 34 : 16, x: e.x, y: y + h, z: e.z, spread: 0.35 * s, dir: e.dir, cone: 3.4, speed: [2.5, 8 * s], up: [2, 6], gravity: 17, size: [0.07, 0.11 + 0.06 * s], life: [0.5, 1.1], color: 0xffd090, color2: 0x8a6a48, bright: 1.3, spin: 11, bounce: true });
      f.emit({ tex: 'smoke', n: b ? 10 : 5, x: e.x, y: y + 0.12, z: e.z, spread: 0.4 * s, speed: [1.5, 4 * s], size: [0.3, 0.6], grow: 1.1, life: [0.3, 0.6], color: 0x9a8a72, add: 0, alpha: 0.45, drag: 3 });
      if (b) f.decal('ring', e.x, e.z, 2.6, 0x2a2018, 0.7, 5); f.light(e.x, y + h, e.z, 0xffd9a0, b ? 40 : 18, b ? 8 : 5, 0.22);
    },
    /** 人撞人：两人之间扬一把尘 */
    bowl(f, e) { const y = f.groundY(e.x, e.z); f.emit({ tex: 'smoke', n: 3, x: e.x, y: y + 0.7, z: e.z, dir: e.dir, cone: 2.4, speed: [1, 3], size: [0.18, 0.34], grow: 0.9, life: [0.2, 0.38], color: 0xcfc0a4, add: 0, alpha: 0.5, drag: 3 }); f.emit({ tex: 'spark', n: 4, x: e.x, y: y + 0.9, z: e.z, dir: e.dir, cone: 2.2, speed: [3, 7], gravity: 12, size: [0.02, 0.04], life: [0.12, 0.25], color: 0xfff0d0, bright: 2.4, stretch: 0.03 }); },
  },
};
