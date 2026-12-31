import type { AttrId } from './attrs';
import type { ItemSlot } from './types';
/** 灵品：以副属性起名「X之Y」。 */
export const MAGIC_WORD: Record<AttrId, string> = { atk: '凶煞', life: '续命', crit: '见血', critdmg: '断喉', aspd: '急雨', cdr: '周天', surge: '蓄势', mastery: '本命', move: '踏风' };
/** 宝品：前词按首条副属性取，后词按部位取，如「断喉·夜哭」。 */
const THEME: Record<AttrId, string[]> = {
  atk: ['裂帛', '照影', '孤鸿', '无归', '残阳', '藏锋', '斩念', '白虹'], crit: ['玄霜', '寒蝉', '冰魄', '雪葬', '断冰', '冷宫', '惊鹊', '一线'], critdmg: ['断喉', '饮恨', '赤渊', '焚心', '烛龙', '荧惑', '炊骨', '丹砂'], aspd: ['惊蛰', '霆火', '雷泽', '殛妖', '电母', '九霄'],
  life: ['饮血', '续命', '回春', '啖魂', '还阳', '朽木', '老药', '不动', '磐石', '听雨', '守夜', '镇魂', '长明', '负山', '枯荣', '不朽', '抱残'], cdr: ['周天', '归元', '无涯', '抱一', '虚舟'], surge: ['沉渊', '涌泉', '烬余', '火宅'], mastery: ['渡厄', '金刚', '般若', '佛火', '无垢'], move: ['折柳', '踏雪', '惊鸿', '夜行', '不留', '逐日'],
};
const TAIL: Record<ItemSlot, string[]> = {
  weapon: ['夜哭', '不语', '问天', '葬花', '封喉', '无名', '斩夜', '遗恨', '碎玉', '长歌'], offhand: ['藏魂', '回声', '纳川', '锁灵', '旧约', '无底', '半卷', '寄命'], head: ['低眉', '怒目', '蒙尘', '望乡', '遮天', '不仰'], chest: ['裹尸', '百衲', '寒衣', '负碑', '披麻', '无寿'], bracer: ['缚龙', '断脉', '扼腕', '摘星', '囚凤', '推山'],
  belt: ['悬命', '束魂', '系舟', '绞月', '盘蛇', '九结'], boots: ['踏骨', '无踪', '涉川', '归乡', '不回头', '踩莲'], amulet: ['含珠', '噤声', '垂泪', '佩环', '吞月', '旧心'], ring: ['盟誓', '指月', '负约', '捻花', '断弦', '同心'],
};
export function rareName(slot: ItemSlot, affix: AttrId, pick: (l: readonly string[]) => string): string { return pick(THEME[affix]) + '·' + pick(TAIL[slot]); }
