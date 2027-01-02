import type { Actor } from '../sim/actor';
import type { WorldObject } from '../sim/sim';

/** 战场清场：打完的东西各留多久。敌情和预警要一眼看清，尸体、空箱、血迹让路。 */
export const CLEAR = { hold: 1, fade: 0.4, max: 2, boss: 2.3, mark: 2 };

/** 尸体化烬进度 0..1。躺稳后 1 秒开始散；被击飞的从落地算起，全程不超过 2 秒。头目的裂光与爆散演完再散。 */
export function corpseFade(a: Pick<Actor, 'deadT' | 'airT' | 'deathStyle' | 'tier'>): number {
  if (a.deathStyle === 'ash') return Math.min(1, a.deadT / 1.1);
  const from = a.tier === 'boss' ? CLEAR.boss : Math.min(CLEAR.max - CLEAR.fade, a.airT + CLEAR.hold);
  return Math.max(0, Math.min(1, (a.deadT - from) / CLEAR.fade));
}
/** 空箱收走时的缩放：1 完好，0 已不见 */
export const objectScale = (o: Pick<WorldObject, 'goneAt'>, now: number): number => { if (!o.goneAt || now < o.goneAt) return 1; const k = Math.min(1, (now - o.goneAt) / CLEAR.fade); return 1 - k * k; };
/** 地上痕迹的寿命：血、焦痕、裂纹、冰霜 2 秒内淡完。发光的阵纹和持续区域的底纹是在提示范围，照原样。 */
export const markLife = (life: number, glow: number, lasting: boolean): number => glow || lasting ? life : Math.min(life, CLEAR.mark);

interface P3 { x: number; y: number; z: number }
/** 大家伙挡在镜头与主角之间时最多隐去几成：淡到看得见后面的人，又还认得出是谁 */
export const VEIL = { most: 0.5, /** 个头到这么大才淡：小怪挡着有主角自己的剪影就够了 */ radius: 0.85, height: 2.6 };
/** 立在 (x,z)、脚底 y、高 h、粗 r 的身子，是否拦住镜头望向主角的视线。hero 为主角胸口 */
export function inWay(cam: P3, hero: P3, x: number, y: number, z: number, h: number, r: number): boolean {
  const dx = hero.x - cam.x, dz = hero.z - cam.z, L2 = dx * dx + dz * dz; if (L2 < 0.01) return false; const t = ((x - cam.x) * dx + (z - cam.z) * dz) / L2; if (t <= 0 || (1 - t) * Math.sqrt(L2) < 0.35) return false;
  const px = cam.x + dx * t - x, pz = cam.z + dz * t - z; if (px * px + pz * pz > (r + 0.45) ** 2) return false; /* 前后都占着地方：进出两头里有一头低于头顶就算挡住 */ const near = Math.min(1, t + r / Math.sqrt(L2)), low = cam.y + (hero.y - 0.7 - cam.y) * near; return low < y + h + 0.1 && cam.y + (hero.y - cam.y) * t > y - 0.5;
}
/** 网点镂空：不透明的身子按屏幕像素隐去几成，不用排序。k 为隐去几成 */
export const GLSL_VEIL = `if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) < k) discard;`;
