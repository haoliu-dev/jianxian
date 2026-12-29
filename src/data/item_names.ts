import type { ItemSlot } from './types';
/** 灵品：以首条词缀起名「X之Y」。未列出的词缀用通用前缀。 */
export const MAGIC_WORD: Record<string, string> = {
  main: '悟道', vit: '续命', life_pct: '长寿', armor: '顽铁', armor_pct: '重铠', res_all: '辟邪', regen: '回春', life_hit: '饮血', life_kill: '啖魂', life_spend: '还精', thorns: '带刺', block: '拒敌', dodge: '泥鳅', red_elite: '镇将', red_melee: '挡刀', red_ranged: '避矢', red_dot: '祛毒', cc_red: '醒神', shield: '金钟', healing: '受福', r_phys: '厚皮', r_fire: '避火', r_lightning: '避雷', r_cold: '避寒', r_poison: '避蛊',
  crit: '见血', critdmg: '断喉', aspd: '急雨', damage: '凶煞', wpn_pct: '开锋', elite: '斩将', cc_dmg: '落井', low_dmg: '送终', high_dmg: '先声', close_dmg: '贴身', far_dmg: '望尘', dot: '附骨', area: '无涯', respen: '破障', st_dur: '缠绵', st_chance: '沾染', knock: '开山', d_phys: '崩铁', d_fire: '余烬', d_lightning: '惊雷', d_cold: '寒江', d_holy: '佛火',
  t_primary: '勤修', t_core: '开宗', t_ult: '绝学', t_mob: '惊鸿', t_sword: '御剑', t_melee: '搏命', t_zone: '画地', m_dmg: '役鬼', m_life: '养鬼', m_speed: '催鬼', cdr: '周天', cost: '归元', gain: '聚气', max_res: '纳海', res_regen: '涌泉', res_crit: '夺气', res_kill: '噬气', move: '踏风', dodge_cd: '无影', potion: '药王', potion_n: '多宝', orb: '血食', pickup: '贪手', gold: '点金', luck: '鸿运', xp: '求知',
};
/** 宝品：前词按首条主词缀的门类取，后词按部位取，如「断喉·夜哭」。 */
const THEME: Record<string, string[]> = {
  blade: ['断喉', '裂帛', '照影', '孤鸿', '无归', '残阳', '藏锋', '饮恨', '惊鹊', '一线', '斩念', '白虹'],
  fire: ['赤渊', '焚心', '烬余', '烛龙', '荧惑', '炊骨', '火宅', '丹砂'], cold: ['玄霜', '寒蝉', '冰魄', '雪葬', '断冰', '冷宫'], lightning: ['惊蛰', '霆火', '雷泽', '殛妖', '电母', '九霄'], holy: ['渡厄', '金刚', '般若', '佛火', '无垢'],
  guard: ['不动', '磐石', '听雨', '守夜', '镇魂', '长明', '负山', '枯荣', '不朽', '抱残'], life: ['饮血', '续命', '回春', '啖魂', '还阳', '朽木', '老药'], qi: ['周天', '归元', '沉渊', '涌泉', '无涯', '抱一', '虚舟'], step: ['折柳', '踏雪', '惊鸿', '夜行', '不留', '逐日'], soul: ['役鬼', '纸衣', '招魂', '人偶', '阴兵'], fate: ['鸿运', '贪狼', '摸金', '横财', '孤星'],
};
const BY: [RegExp, string][] = [[/^d_fire|^dot/, 'fire'], [/^d_cold/, 'cold'], [/^d_lightning/, 'lightning'], [/^d_holy/, 'holy'], [/^m_/, 'soul'], [/^(armor|res_|r_|block|red_|cc_red|shield|thorns)/, 'guard'], [/^(vit|life|regen|healing|potion|orb)/, 'life'], [/^(cdr|cost|gain|max_res|area)/, 'qi'], [/^(move|dodge|t_mob|pickup)/, 'step'], [/^(gold|luck|xp)/, 'fate']];
const TAIL: Record<ItemSlot, string[]> = {
  weapon: ['夜哭', '不语', '问天', '葬花', '封喉', '无名', '斩夜', '遗恨', '碎玉', '长歌'], offhand: ['藏魂', '回声', '纳川', '锁灵', '旧约', '无底', '半卷', '寄命'], head: ['低眉', '怒目', '蒙尘', '望乡', '遮天', '不仰'], chest: ['裹尸', '百衲', '寒衣', '负碑', '披麻', '无寿'], bracer: ['缚龙', '断脉', '扼腕', '摘星', '囚凤', '推山'],
  belt: ['悬命', '束魂', '系舟', '绞月', '盘蛇', '九结'], boots: ['踏骨', '无踪', '涉川', '归乡', '不回头', '踩莲'], amulet: ['含珠', '噤声', '垂泪', '佩环', '吞月', '旧心'], ring: ['盟誓', '指月', '负约', '捻花', '断弦', '同心'],
};
export function rareName(slot: ItemSlot, affix: string, pick: (l: readonly string[]) => string): string { const t = BY.find(([r]) => r.test(affix))?.[1] ?? 'blade'; return pick(THEME[t]!) + '·' + pick(TAIL[slot]); }
