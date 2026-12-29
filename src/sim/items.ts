import type { ItemInstance, RolledAffix } from '../data/types';
import { QUALITY_NAME } from '../data/types';
import { DB } from '../data/registry';
export { affixPool, affixRange, newUid, rollAffix, rollItem, setUid, type RollOpts } from './itemgen';
export { compareEquip, evaluate, type Compare, type Power } from './itemeval';

/** roll 在区间中的位置 0..1（负向词缀亦然）。 */
export const rollQuality01 = (a: RolledAffix): number => (a.max === a.min ? 1 : Math.max(0, Math.min(1, (a.value - a.min) / (a.max - a.min))));
/** 粗略评分：排序与自动装备用。界面的升降箭头请用 compareEquip（真实换装计算）。 */
export function itemScore(it: ItemInstance): number { let s = (it.damage ? (it.damage[0] + it.damage[1]) * 2.2 : 0) + (it.armor ?? 0) * 0.5; for (const a of it.affixes) { const d = DB.affixes.get(a.id); if (d) s += (d.tier === 'major' ? 1.6 : 0.8) * (0.6 + 0.4 * rollQuality01(a)) * (it.ancient ? 1.3 : 1) * (8 + it.ilvl * 1.6); } if (it.legendary || it.set) s *= 1.35; return s; }
const num = (id: string, v: number): string => { const d = DB.affixes.get(id); return d?.pct ? (v * 100).toFixed(1).replace(/\.0$/, '') + '%' : v.toLocaleString('zh-CN'); };
export function describeAffix(a: RolledAffix): string { const d = DB.affixes.get(a.id); return d ? d.text.replace('{v}', num(a.id, a.value)) : ''; }
/** 该词缀在此物等的可能区间，如「3.5%–5.5%」。 */
export const describeRange = (a: RolledAffix): string => (a.min === a.max ? '' : `${num(a.id, a.min)}–${num(a.id, a.max)}`);
export const qualityLabel = (it: ItemInstance): string => (it.ancient ? '上古' : '') + QUALITY_NAME[it.quality];
