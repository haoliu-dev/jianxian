import type { CharmDef, ClassId, SkillCategory, SlotId } from '../types';
import { SLOT_CATS } from '../types';
import { SWORD } from './sword';
import { TALISMAN } from './talisman';
import { MONK } from './monk';
/** 三十六个特效：每派每键三个，头一个白送。得了便一直在，重复的升品。 */
export const CHARMS: readonly CharmDef[] = [...SWORD, ...TALISMAN, ...MONK];
export const CHARM: ReadonlyMap<string, CharmDef> = new Map(CHARMS.map((c) => [c.id, c]));
export const MAX_RANK = 5;
/** 第几品强几成 */
export const rankK = (rank: number): number => 1 + 0.15 * (rank - 1);
export const RANK_ZH = ['', '一品', '二品', '三品', '四品', '五品'] as const;
export const KEY_ZH: Record<SkillCategory, string> = { primary: '普攻', core: '战技', ultimate: '绝技', mobility: '闪避' };
/** 四键四色：普攻白、战技蓝、绝技金、闪避紫 */
export const KEY_COLOR: Record<SkillCategory, number> = { primary: 0xe8eeff, core: 0x4a9cff, ultimate: 0xffc54a, mobility: 0xb070ff };
/** 哪件装备管哪个键 */
export const PART_OF: Record<SkillCategory, SlotId> = { primary: 'weapon', core: 'offhand', ultimate: 'head', mobility: 'boots' };
export const charmsOf = (cls: ClassId, key?: SkillCategory): CharmDef[] => CHARMS.filter((c) => c.cls === cls && (!key || c.key === key));
export const baseCharm = (cls: ClassId, key: SkillCategory): CharmDef => CHARMS.find((c) => c.cls === cls && c.key === key && c.base)!;
export type Keyed = Record<SkillCategory, string>;
export const baseKeyed = (cls: ClassId): Keyed => Object.fromEntries(SLOT_CATS.map((k) => [k, baseCharm(cls, k).id])) as Keyed;
