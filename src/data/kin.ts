import type { ClassId, ItemSlot } from './types';

type Trio = Record<ClassId, readonly string[]>;
const T = (sword: string, talisman: string, monk: string, pre = 'leg_'): Trio => { const f = (s: string): string[] => s.split(' ').map((x) => pre + x); return { sword: f(sword), talisman: f(talisman), monk: f(monk) }; };

/** 换门派时套装换成哪一套：同一行是一家，按部位一件对一件。新套装要在这里补上去处。 */
export const SET_KIN: readonly Record<ClassId, string>[] = [
  { sword: 'set_lingxiao', talisman: 'set_leibu', monk: 'set_budong' },
  { sword: 'set_duanyue', talisman: 'set_zhiyi', monk: 'set_xiangmo' },
];
/** 换门派时仙器换成哪一件：同部位里挑，先挑排位相同的。那派没有专属的部位给通用仙器；通用仙器人人能穿，照旧是它自己。 */
export const LEG_KIN: Record<ItemSlot, Trio> = {
  weapon: T('wuming duanzhang wangu yinghuo', 'lihuo yinlei dianjing', 'beng sheli'),
  offhand: T('guiyuan tingyu zhuyou', 'xuanbing zhenyue fentian', 'fumo xuesha'),
  head: T('luoxian', 'leimu', 'shihou'),
  chest: T('wushang', 'zhiren', 'tiebu'),
  bracer: T('duopo yinguo', 'yinguo duopo', 'qinlong'),
  belt: T('panlong', 'tunyun', 'qianjun'),
  boots: T('yuedong', 'canying', 'jingang'),
  amulet: T('kunlong youlong', 'lingquan', 'faxiang'),
  ring: T('shijin dingfeng tianyi', 'leichi wuxing', 'liedi bumie'),
};
