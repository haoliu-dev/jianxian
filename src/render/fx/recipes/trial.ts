import { DB } from '../../../data/registry';
import type { FxModule } from '../system';
import { bolt, dust, ink, inward, per, rocks, sparks } from '../kit';

/** 天劫、心魔、破境与境界外观。材质语言：劫雷=紫白，劫云=浓墨，破境=各境界本色。 */
const TAU = 6.2832, s1 = Math.sin, c1 = Math.cos;
const realmColor = (id: number): number => DB.realms.get(String(id))?.aura.color ?? 0x9fdcff;
export const fx: FxModule = {
  recipes: {
    /** 劫雷落地：粗电柱、地面电网、焦坑 */
    trib_bolt(f, e) {
      const y = f.groundY(e.x, e.z), R = e.scale; bolt(f, [e.x + 1.4, y + 13, e.z - 2], [e.x, y, e.z], 0.7, 0.3, 0.26, 'violet'); bolt(f, [e.x - 1, y + 13, e.z - 2], [e.x, y, e.z], 0.9, 0.12, 0.2, 'blue');
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.random(); bolt(f, [e.x, y + 0.2, e.z], [e.x + s1(a) * R * 1.2, y + 0.15, e.z + c1(a) * R * 1.2], 0.3, 0.07, 0.22, 'violet'); }
      f.shader('ring', { x: e.x, z: e.z, scale: R * 1.4, life: 0.4, color: 0x7040e0, color2: 0xe0d0ff, bright: 1.6, params: [0.3, 1, 0, 0] }); f.decal('scorch', e.x, e.z, R * 0.95, 0x05040a, 0.85, 7); f.decal('crack', e.x, e.z, R * 0.9, 0x8050ff, 0.7, 0.7, 0, 1, 1.4); rocks(f, e.x, y, e.z, 8, R); dust(f, e.x, y, e.z, 7, R * 0.8); sparks(f, e.x, y + 0.3, e.z, 16, 0xc8b0ff, 9, 7); f.light(e.x, y + 2, e.z, 0xa080ff, 90, 12, 0.24);
    },
    /** 心魔从自己的影子里站起来 */
    trib_heart(f, e) { const y = f.groundY(e.x, e.z); inward(f, e.x, y + 1, e.z, 4, 26, 0xa060ff, 0.5); f.decal('ink', e.x, e.z, 3.2, 0x08040c, 0.9, 8); f.shader('burst', { x: e.x, z: e.z, scale: 3.6, life: 0.7, color: 0x301050, color2: 0xa060ff, params: [0.9, 0.3, 0, 0], bright: 0.8 }); f.shader('column', { x: e.x, z: e.z, scale: 1.4, life: 0.8, color: 0x6030c0, color2: 0xd0b0ff, params: [5, 0.1, 0, 0], bright: 1 }); ink(f, e.x, y + 1, e.z, 16, 5, 0.8); },
    trib_fail(f, e) { const y = f.groundY(e.x, e.z); ink(f, e.x, y + 1, e.z, 20, 6, 0.9); f.decal('ink', e.x, e.z, 3, 0x06080c, 0.8, 6); f.shader('ring', { x: e.x, z: e.z, scale: 5, life: 0.6, color: 0x40485a, color2: 0x9aa4b8, bright: 0.8, params: [0.3, 1, 0, 0] }); },
    /** 破境：脚下阵起，光柱冲天，三圈气浪，云气外卷 */
    trib_ascend(f, e) {
      const y = f.groundY(e.x, e.z), a = f.actor(e.actor), c = realmColor(f.realm);
      f.decal('array', e.x, e.z, 5, c, 0.95, 4, 0, 1, 1.4); f.shader('column', { x: e.x, z: e.z, scale: 2.6, life: 1.8, color: c, color2: 0xffffff, params: [11, 0.12, 0, 0], bright: 1.3, follow: a }); f.light(e.x, y + 3, e.z, c, 120, 18, 1.2);
      f.linger(1.6, (k, dt) => { per(dt, 60, () => { const q = Math.random() * TAU, r = 1 + Math.random() * 4; f.emit({ tex: 'spark', x: e.x + s1(q) * r, y: y + 0.2, z: e.z + c1(q) * r, up: [4, 10], size: [0.05, 0.12], life: [0.6, 1.2], color: c, bright: 2.4, stretch: 0.05 }); }); if (k < 0.75) per(dt, 5, () => f.shader('ring', { x: e.x, z: e.z, scale: 4 + k * 8, life: 0.7, color: c, color2: 0xffffff, bright: 1.1, params: [0.2, 1, 0, 0] })); });
      f.emit({ tex: 'smoke', n: 26, x: e.x, y: y + 0.4, z: e.z, spread: 1, speed: [5, 9], drag: 2.4, size: [0.6, 1.2], grow: 1.4, life: [0.9, 1.6], color: 0xd8e4ea, add: 0.1, alpha: 0.35 }); f.emit({ tex: 'petal', n: 24, x: e.x, y: y + 2, z: e.z, spread: 3, up: [1, 3], gravity: 1.2, drag: 1, size: [0.1, 0.2], life: [1.6, 3], color: c, add: 0.2, spin: 4 });
    },
  },
  zones: {
    /** 劫场边界：雷纹地圈 + 盘旋的劫云 + 不时爬过的电弧 */
    trib_field: { draw(f, z, x, y, zz, dt) {
      const R = 13, t = f.time, k = Math.min(1, z.t * 0.8); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU - t * 0.05; f.sprite('rune', x + s1(a) * R, y + 0.35, zz + c1(a) * R, 0.3, 0xa080ff, 0.75 * k, 1.8); }
      for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + t * 0.06, r = R + 0.5 + s1(t * 0.7 + i * 2.1) * 0.35; f.sprite('ink', x + s1(a) * r, y + 0.7 + s1(t + i) * 0.2, zz + c1(a) * r, 1.15 + s1(i * 3.3) * 0.3, 0x10101c, 0.42 * k, 1, 0); }
      per(dt, 14, () => { const a = Math.random() * TAU, b = a + 0.4; bolt(f, [x + s1(a) * R, y + 0.7, zz + c1(a) * R], [x + s1(b) * R, y + 0.7, zz + c1(b) * R], 0.4, 0.06, 0.2, 'violet'); });
      // 心魔裹着墨气走：与主角同貌，靠黑烟、紫圈和一对眼分辨
      const m = f.demon; if (m) { const g = f.groundY(m.x, m.z), h = m.height, e = [s1(m.facing), c1(m.facing)] as const; per(dt, 34, () => f.emit({ tex: 'ink', x: m.x, y: g + 0.3 + Math.random() * h * 0.8, z: m.z, spread: 0.35, up: [0.8, 2], size: [0.18, 0.36], grow: 0.5, life: [0.35, 0.7], color: 0x0c0616, add: 0, alpha: 0.75, spin: 2 })); per(dt, 14, () => f.emit({ tex: 'ember', x: m.x, y: g + 0.4, z: m.z, spread: 0.5, up: [1, 2.6], size: [0.03, 0.06], life: [0.5, 0.9], color: 0xb060ff, bright: 3 })); f.footRing(m.x, m.z, 0.95, 0xa040ff, 0.75); for (const q of [-0.07, 0.07]) f.sprite('glow', m.x + e[0] * 0.2 + e[1] * q, g + h * 0.92, m.z + e[1] * 0.2 - e[0] * q, 0.07, 0xe060ff, 1, 4); }
      per(dt, 9, () => { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * R; f.emit({ tex: 'spark', x: x + s1(a) * r, y: y + 0.1, z: zz + c1(a) * r, up: [1, 3], size: [0.03, 0.06], life: [0.6, 1.1], color: 0xa890ff, bright: 2 }); });
    } },
  },
  attach: {
    /** 境界外观：气机绕身，境界越高越盛 */
    realm_aura(f, a, x, y, z, _h, dt) {
      const id = f.realm, c = realmColor(id), t = f.time, I = DB.realms.get(String(id))?.aura.intensity ?? 0.3; per(dt, 3 + I * 9, () => f.emit({ tex: 'spark', x, y: y + 0.15, z, spread: 0.65, up: [0.6, 1.6], size: [0.03, 0.06], life: [0.6, 1.2], color: c, bright: 1.6 }));
      if (id >= 2 && a.life > 0) for (let i = 0; i < Math.min(4, id - 1); i++) { const q = t * 1.6 + (i / Math.min(4, id - 1)) * TAU, r = 0.75; f.sprite('glow', x + s1(q) * r, y + 0.95 + s1(q * 1.7 + i) * 0.25, z + c1(q) * r, 0.075, c, 0.8, 1.8); }
      if (id >= 5) f.ground('array', x, z, 1.15, -t * 0.35, c, 0.28, 0.6);
    },
  },
};
