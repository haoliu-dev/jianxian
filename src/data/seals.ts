import type { PowerDef } from './types';

/** 烬渊渊印：只在渊内有效。每枚改一个键的打法，不加纯数值；同键两枚二选一，随时换。change 是它改变的打法，给界面当副标题。 */
export interface SealDef { id: string; /** 0 普攻 / 1 范围 / 2 护身 / 3 绝技 / 4 身法 */ slot: number; name: string; desc: string; change: string; power: PowerDef }
/** 五键五色，与技能特效一致 */
export const KEY_COLOR = [0xe8eeff, 0x4a9cff, 0x4fdc98, 0xffc54a, 0xb070ff] as const;
export const SEAL_KEYS = ['普攻', '范围', '护身', '绝技', '身法'] as const;
const on = (e: NonNullable<PowerDef['triggers']>[number]['on'], fn: string, x: Partial<NonNullable<PowerDef['triggers']>[number]> = {}): NonNullable<PowerDef['triggers']>[number] => ({ on: e, ...x, do: [{ kind: 'call', fn }] });

export const SEALS: readonly SealDef[] = [
  { id: 'jumo', slot: 0, name: '聚潮', change: '先拢后放', desc: '每第三次普攻，把 6 米内的小怪拉到目标身边撞作一团，拉来越多撞得越重。', power: { triggers: [on('cast', 'seal_gather', { if: { tag: 'primary' }, count: 3 })] } },
  { id: 'pozhan', slot: 0, name: '破绽', change: '三普攻一范围', desc: '普攻打中精英或头目叠一道印，叠满三道后，下一次范围攻击将其引爆：造成 1600% 伤害并大削韧性。', power: { triggers: [on('hit', 'seal_crack', { if: { tag: 'primary', targetElite: true }, icd: 0.12 }), on('hit', 'seal_crack_pop', { if: { tag: 'core', targetStatus: 'seal_crack' } })] } },
  { id: 'shoufang', slot: 1, name: '收放', change: '等怪围拢再放', desc: '一次范围攻击打中 4 个以上敌人，返还全部消耗（每 3 秒至多一次）。', power: { triggers: [on('cast', 'seal_refund_arm', { if: { tag: 'core' } }), on('hit', 'seal_refund', { if: { tag: 'core' } })] } },
  { id: 'huixiang', slot: 1, name: '回响', change: '放完就走，引怪回原地', desc: '范围攻击 1.2 秒后在原地再来一次，造成其 40% 的伤害。', power: { triggers: [on('cast', 'seal_echo', { if: { tag: 'core' } })] } },
  { id: 'huanbao', slot: 2, name: '还报', change: '主动去挨打', desc: '施放护身 4 秒后，震伤 8 米内的敌人；这 4 秒里每挨一下都还得更重，最重四倍。', power: { triggers: [on('cast', 'seal_repay', { if: { tag: 'guard' } }), on('hurt', 'seal_repay_take', { if: { selfStatus: 'seal_repay' } })] } },
  { id: 'tagang', slot: 2, name: '踏罡', change: '护身即突进', desc: '施放护身后 4 秒内，前两次身法不耗次数，落地震伤 3 米内的敌人，并得一层护盾。', power: { triggers: [on('cast', 'seal_stride', { if: { tag: 'guard' } }), on('cast', 'seal_stride_step', { if: { tag: 'mobility', selfStatus: 'seal_stride' } })] } },
  { id: 'shoushi', slot: 3, name: '收势', change: '先放绝技再收割', desc: '被绝技打中的敌人，3 秒内倒下任意一个，就返还七成势。', power: { triggers: [on('hit', 'seal_reap_mark', { if: { tag: 'ultimate' } }), on('kill', 'seal_reap')] } },
  { id: 'dingyuan', slot: 3, name: '定渊', change: '扎进怪堆放', desc: '绝技出手时震住 8 米内的敌人：小怪断招并定身 2 秒，精英与头目大削韧性。', power: { triggers: [on('cast', 'seal_still', { if: { tag: 'ultimate' } })] } },
  { id: 'liuhen', slot: 4, name: '留痕', change: '拿落点布阵', desc: '身法落点留下一圈剑气，3 秒内不断割伤圈中的敌人，至多同时 3 圈。', power: { triggers: [on('cast', 'seal_trace', { if: { tag: 'mobility' } })] } },
  { id: 'cashen', slot: 4, name: '擦身', change: '贴着招式躲', desc: '在招式落下前一刻闪开，护身立即转好，出招的精英或头目大削韧性（每 8 秒至多一次）。', power: { triggers: [on('dodge', 'seal_graze')] } },
];
export const SEAL = new Map(SEALS.map((s) => [s.id, s]));
