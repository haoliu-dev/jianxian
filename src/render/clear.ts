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
