import type { ItemInstance } from '../data/types';
import { QUALITY_NAME } from '../data/types';
export { newUid, rollItem, setUid, type RollOpts } from './itemgen';
export { compareItem, equipBest, evaluate, isUpgrade, statLines, upgradeScore, type Compare, type Power, type StatLine } from './itemeval';
export const qualityLabel = (it: ItemInstance): string => (it.ancient ? '上古' : '') + QUALITY_NAME[it.quality];
