import type { ClassId } from './common';
import type { ActionDef, StatusApply, TriggerDef } from './effects';
import type { SkillTag, StatMod } from './stats';

/** 五键职能，与 hero.slots 下标一一对应：0 普攻 / 1 范围 / 2 护身 / 3 绝技 / 4 身法（GDD §14.1）。 */
export const SLOT_CATS = ['primary', 'core', 'guard', 'ultimate', 'mobility'] as const;
export type SkillCategory = (typeof SLOT_CATS)[number];

export interface SkillDef {
  id: string;                       // 例 sw_flow；前缀 sw_/ta_/mo_
  cls: ClassId;
  name: string;
  /** 一句气质短文。 */
  flavor?: string;
  /** 用最终 def 渲染描述，数字从 s 里取，保证描述与效果一致。 */
  desc: (s: SkillDef) => string;
  icon: string;                     // ui/icons 里的程序图标 id
  color: number;                    // 主色，图标/光效
  /** 决定它落在哪个键；tags 里须带同名标签。绝技不写 cooldown，只看势；身法不写 cooldown/charges，只看 dodgeRecharge/dodgeCharges。 */
  category: SkillCategory;
  tags: SkillTag[];
  unlock: number;
  cost?: number;
  /** 每个命中目标的资源获得（首个全额，后续 25%）。 */
  gain?: number;
  /** 施放即得的资源。 */
  gainOnCast?: number;
  cooldown?: number;
  charges?: number;
  /** direction 朝瞄准方向；point 指定地面点；self 自身；target 需要目标(无则朝向)。 */
  targeting: 'direction' | 'point' | 'self' | 'target';
  /** 施放距离上限；键鼠点怪时会自动走到该距离内再放。 */
  range: number;
  /** 单段或连段。 */
  stages: ActionDef[];
  /** 按住是否自动重复，缺省 true（大招/位移应 false）。 */
  repeat?: boolean;
  /** 施放后 window 秒内可再放一次，用 action，不耗充能与资源。home=瞄准点改为初次施放处。 */
  recast?: { window: number; action: ActionDef; home?: boolean };
  /** 被控制时也能施放（解控技）。 */
  unstoppable?: boolean;
  /** 允许在移动中瞬发（不占动作）。 */
  instant?: boolean;
  runes: RuneDef[];
}

export interface RuneDef {
  id: string;                       // 例 sw_flow_a
  name: string;
  desc: string;
  unlock: number;
  /** 在 SkillDef 的深拷贝上就地修改。可改任何字段：换形状、加效果、改标签。 */
  apply: (s: SkillDef) => void;
  /** 选用该符纹时额外生效的能力。 */
  power?: PowerDef;
}

/** 「能力」：所有长期生效的东西的统一表达（被动/仙器/套装/宝石/状态/词缀/境界）。 */
export interface PowerDef {
  mods?: StatMod[];
  triggers?: TriggerDef[];
  /** 修改技能定义（在符纹之后应用）。skill='*' 对全部技能。 */
  skills?: { skill: string; apply: (s: SkillDef) => void }[];
  /** 光环：半径内敌/友持续获得状态。 */
  aura?: { radius: number; to: 'enemies' | 'allies'; status: StatusApply }[];
  /** 行为开关，由 sim 特定处读取（如 'swordsLinger'）。新增标志须在 EXTEND.md 登记。 */
  flags?: Record<string, number>;
  /** 按运行时状态动态给的属性（每 0.1s 重算）。 */
  dynamic?: { per: 'enemiesNear' | 'missingLife' | 'resource' | 'minions' | 'streak' | 'speed' | 'shield'; radius?: number; max: number; mod: StatMod }[];
}

export interface PassiveDef { id: string; cls: ClassId; name: string; desc: string; icon: string; unlock: number; power: PowerDef }

export interface StatusDef {
  id: string; name: string; desc: string;
  kind: 'buff' | 'debuff' | 'cc';
  duration: number;
  maxStacks?: number;
  /** refresh 刷新时长；stack 叠层并刷新；extend 累加时长(上限 2×)。 */
  stacking?: 'refresh' | 'stack' | 'extend';
  /** 控制效果。 */
  cc?: 'stun' | 'freeze' | 'fear' | 'root' | 'silence' | 'taunt';
  /** 每层的能力。 */
  power?: PowerDef;
  /** 持续伤害：每秒 coef × 施加者武器伤 × 层数。 */
  dot?: { element: import('./common').Element; coef: number; interval: number };
  /** 目标身上的减速 0..1 / 受伤加成（每层）。 */
  slow?: number;
  vulnerable?: number;
  hidden?: boolean;                 // 不显示图标
  icon?: string;
  /** 渲染表现：身体染色与附着特效 id。 */
  tint?: number;
  fx?: string;
  onEnd?: import('./effects').Effect[];
}
