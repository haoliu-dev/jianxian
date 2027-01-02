import type { PowerDef } from './types';

/** 烬渊渊印：只在渊内有效。每枚改一个键的打法，不加纯数值；同键两枚二选一，随时换。change 是它改变的打法，给界面当副标题。 */
export interface SealDef { id: string; /** 0 普攻 / 1 战技 / 2 绝技 / 3 闪避 */ slot: number; name: string; desc: string; change: string; power: PowerDef }
/** 四键四色，与技能特效一致 */
export const KEY_COLOR = [0xe8eeff, 0x4a9cff, 0xffc54a, 0xb070ff] as const;
export const SEAL_KEYS = ['普攻', '战技', '绝技', '闪避'] as const;
const on = (e: NonNullable<PowerDef['triggers']>[number]['on'], fn: string, x: Partial<NonNullable<PowerDef['triggers']>[number]> = {}): NonNullable<PowerDef['triggers']>[number] => ({ on: e, ...x, do: [{ kind: 'call', fn }] });

export const SEALS: readonly SealDef[] = [
  { id: 'jumo', slot: 0, name: '聚潮', change: '先拢后放', desc: '每第三次普攻把四周小怪拉到目标身边撞作一团，越多越重。', power: { triggers: [on('cast', 'seal_gather', { if: { tag: 'primary' }, count: 3 })] } },
  { id: 'pozhan', slot: 0, name: '破绽', change: '三普攻一战技', desc: '普攻给精英、头目叠印，满三道后用战技引爆：1600% 伤害，大削韧性。', power: { triggers: [on('hit', 'seal_crack', { if: { tag: 'primary', targetElite: true }, icd: 0.12 }), on('hit', 'seal_crack_pop', { if: { tag: 'core', targetStatus: 'seal_crack' } })] } },
  { id: 'shoufang', slot: 1, name: '收放', change: '等怪围拢再放', desc: '战技一次打中 4 个以上，冷却立减一半。', power: { triggers: [on('cast', 'seal_refund_arm', { if: { tag: 'core' } }), on('hit', 'seal_refund', { if: { tag: 'core' } })] } },
  { id: 'huixiang', slot: 1, name: '回响', change: '放完就走，引怪回原地', desc: '战技 1.2 秒后在原地再来一次，造成 40% 伤害。', power: { triggers: [on('cast', 'seal_echo', { if: { tag: 'core' } })] } },
  { id: 'huanbao', slot: 2, name: '还报', change: '放完再把怪引来', desc: '绝技放完 4 秒后再震一次，围着你的越多越重，最多四倍。', power: { triggers: [on('cast', 'seal_repay', { if: { tag: 'ultimate' } })] } },
  { id: 'tagang', slot: 2, name: '踏罡', change: '绝技接两次闪避', desc: '绝技后 4 秒内，前两次闪避不耗次数，落地震伤敌人。', power: { triggers: [on('cast', 'seal_stride', { if: { tag: 'ultimate' } }), on('cast', 'seal_stride_step', { if: { tag: 'mobility', selfStatus: 'seal_stride' } })] } },
  { id: 'liuhen', slot: 3, name: '留痕', change: '拿落点布阵', desc: '闪避落点留下一圈剑气，3 秒内不断割伤圈中的敌人。', power: { triggers: [on('cast', 'seal_trace', { if: { tag: 'mobility' } })] } },
  { id: 'cashen', slot: 3, name: '擦身', change: '贴着招式躲', desc: '敌招将落时闪开，战技立即转好，出招的精英头目大削韧性。', power: { triggers: [on('dodge', 'seal_graze')] } },
];
export const SEAL = new Map(SEALS.map((s) => [s.id, s]));
