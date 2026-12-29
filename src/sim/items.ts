import type { ItemInstance, RolledAffix } from '../data/types';
import { QUALITY_NAME } from '../data/types';
import { DB } from '../data/registry';
export { affixPool, affixRange, newUid, rollAffix, rollItem, setUid, type RollOpts } from './itemgen';
export { compareEquip, equipBest, evaluate, isUpgrade, upgradeScore, type Compare, type Power } from './itemeval';

/** roll 在区间中的位置 0..1（负向词缀亦然）。 */
export const rollQuality01 = (a: RolledAffix): number => (a.max === a.min ? 1 : Math.max(0, Math.min(1, (a.value - a.min) / (a.max - a.min))));
const num = (id: string, v: number): string => { const d = DB.affixes.get(id); return d?.pct ? (v * 100).toFixed(1).replace(/\.0$/, '') + '%' : v.toLocaleString('zh-CN'); };
export function describeAffix(a: RolledAffix): string { const d = DB.affixes.get(a.id); return d ? d.text.replace('{v}', num(a.id, a.value)) : ''; }
/** 该词缀在此物等的可能区间，如「3.5%–5.5%」。 */
export const describeRange = (a: RolledAffix): string => (a.min === a.max ? '' : `${num(a.id, a.min)}–${num(a.id, a.max)}`);
export const qualityLabel = (it: ItemInstance): string => (it.ancient ? '上古' : '') + QUALITY_NAME[it.quality];
