import type { ClassId } from './common';
import type { PowerDef, SkillCategory } from './skills';

/** 附魔特效：只能附在管那个键的那件装备上，改那一招的打法。得过就一直在，重复的升品。见 src/data/charms/ */
export interface CharmDef {
  id: string; cls: ClassId; key: SkillCategory; name: string;
  /** 白送的基础款，不占掉落 */
  base?: boolean;
  /** 一句话，三十字以内、最多两个数字 */
  text: string;
  /** ui/icons 的母题 */
  icon: string;
  /** 两到四个字：适合什么时候戴。同一个键的三张各不相同 */
  tag: string;
  /** k 为品级倍率：一品 1，每升一品多一成半 */
  power: (k: number) => PowerDef;
}
