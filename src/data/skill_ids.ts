import type { ClassId } from './types';
/** 三派技能 id 约定（与 docs/SKILL_IDS.md 一致）。词缀/仙器按这里引用；DB.skills 中的实现必须使用相同 id。 */
export interface SkillRef { id: string; cls: ClassId; name: string; unlock: number }
const T = (cls: ClassId, rows: [string, string, number][]): SkillRef[] => rows.map(([id, name, unlock]) => ({ id, cls, name, unlock }));
export const SKILL_REFS: readonly SkillRef[] = [
  ...T('sword', [['sw_flow', '流云三式', 1], ['sw_flying', '御剑刺', 8], ['sw_wave', '剑气斩', 1], ['sw_rain', '万剑归宗', 10], ['sw_dash', '游龙步斩', 1], ['sw_wheel', '移形', 1], ['sw_array', '剑阵·困龙', 12], ['sw_focus', '凝锋', 6], ['sw_heaven', '天外飞仙', 16]]),
  ...T('talisman', [['ta_fire', '离火符', 1], ['ta_bolt', '引雷诀', 8], ['ta_chain', '五雷正法', 1], ['ta_frost', '玄冰咒', 10], ['ta_blink', '风遁符', 1], ['ta_doll', '纸人傀儡', 3], ['ta_seal', '镇岳印', 12], ['ta_rain', '焚天火雨', 6], ['ta_storm', '雷池·九霄', 16]]),
  ...T('monk', [['mo_fist', '崩拳', 1], ['mo_palm', '裂地掌', 8], ['mo_quake', '伏魔震', 1], ['mo_sweep', '横扫千军', 10], ['mo_charge', '金刚冲', 1], ['mo_roar', '狮吼', 12], ['mo_iron', '铁布衫', 3], ['mo_drag', '擒龙', 6], ['mo_avatar', '法相天地', 16]]),
];
