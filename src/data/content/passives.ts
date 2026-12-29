import { defineContent, type ClassId, type PassiveDef, type PowerDef, type StatusDef } from '../types';

/**
 * 三派心法各 12 条 + 本命一条（剑修本命在 sword/skills.ts）。
 * 解锁等级刻意落在技能/符纹的空档上：1–47 级每 1–2 级都有新东西，之后由境界、丹药与道行接上。
 */
const LV = [6, 11, 15, 23, 28, 29, 32, 34, 37, 41, 46, 52];
const set = (cls: ClassId, rows: [string, string, string, string, PowerDef][]): PassiveDef[] => rows.map(([k, name, desc, icon, power], i) => ({ id: `${cls === 'sword' ? 'sw' : cls === 'talisman' ? 'ta' : 'mo'}_p_${k}`, cls, name, desc, icon, unlock: LV[i]!, power }));
const buff = (id: string, name: string, desc: string, duration: number, power: PowerDef, icon: string, o: Partial<StatusDef> = {}): StatusDef => ({ id, name, desc, kind: 'buff', duration, power, icon, ...o });
const NOVA = (coef: number, element: 'lightning' | 'cold', r: number) => ({ kind: 'strike' as const, anchor: 'origin' as const, shape: { kind: 'circle' as const, r }, damage: { coef, element, weight: 'light' as const } });

export default defineContent({
  passives: [
    ...set('sword', [
      ['heart', '剑心通明', '暴击率提高 5%；暴击时回复 2 点剑意。', 'crit', { mods: [{ stat: 'critChance', value: 0.05 }], triggers: [{ on: 'crit', icd: 0.15, do: [{ kind: 'resource', amount: 2 }] }] }],
      ['swallow', '身轻如燕', '闪避或游龙步斩后 2.5 秒内，移动速度提高 20%，伤害提高 14%。', 'speed', { triggers: [{ on: 'dodge', do: [{ kind: 'status', to: 'self', id: 'sw_swift' }] }, { on: 'cast', if: { tag: 'mobility' }, do: [{ kind: 'status', to: 'self', id: 'sw_swift' }] }] }],
      ['ward', '剑气护体', '剑意越满受到的伤害越低，剑意满时降低 15%。', 'shield', { dynamic: [{ per: 'resource', max: 1, mod: { stat: 'damageReduction', value: 0.15 } }] }],
      ['vanguard', '破军', '对气血高于 80% 的敌人伤害提高 25%。', 'sword', { mods: [{ stat: 'dmgVsHealthy', value: 0.25 }] }],
      ['flight', '御剑术', '飞剑伤害提高 20%，投射物多穿透 1 名敌人。', 'swords', { mods: [{ stat: 'tag:flyingSword', value: 0.2 }, { stat: 'pierce', value: 1 }] }],
      ['point', '寸剑寸险', '对 5 米内敌人伤害提高 16%，受到的近战伤害降低 8%。', 'fist', { mods: [{ stat: 'dmgClose', value: 0.16 }, { stat: 'meleeReduction', value: 0.08 }] }],
      ['follow', '剑出法随', '施放核心技能使其余技能冷却缩短 0.4 秒。', 'hourglass', { triggers: [{ on: 'cast', if: { tag: 'core' }, icd: 0.2, do: [{ kind: 'cooldown', skill: 'all', reduce: 0.4 }] }] }],
      ['drink', '饮血剑', '暴击回复 0.6% 气血上限；气血低于一半时效果翻倍。', 'blood', { triggers: [{ on: 'crit', icd: 0.15, do: [{ kind: 'heal', pct: 0.006 }, { kind: 'heal', pct: 0.006, if: { lifeBelow: 0.5 } }] }] }],
      ['endless', '剑意不绝', '剑意上限 +25；击杀敌人回复 4 点剑意。', 'cycle', { mods: [{ stat: 'maxResource', value: 25 }, { stat: 'resourceOnKill', value: 4 }] }],
      ['guardian', '归剑护主', '受到致命伤害时不死，回复 30% 气血并震开 5 米内敌人。冷却 90 秒。', 'heart', { flags: { cheatDeath: 90, cheatHeal: 0.3 } }],
      ['afterrain', '剑雨余韵', '每施放 4 次核心技能，自行射出 6 柄追踪飞剑，每柄造成 90% 伤害。', 'sw_rain', { triggers: [{ on: 'cast', if: { tag: 'core' }, count: 4, do: [{ kind: 'projectile', visual: 'flying_sword', speed: 20, radius: 0.35, range: 16, count: 6, spread: 150, stagger: 0.05, homing: 420, anchor: 'self', damage: { coef: 0.9, element: 'physical', weight: 'light' } }] }] }],
      ['gate', '剑开天门', '暴击伤害提高 25%；剑意越满暴击伤害越高，剑意满时再提高 35%。', 'sword', { mods: [{ stat: 'critDamage', value: 0.25 }], dynamic: [{ per: 'resource', max: 1, mod: { stat: 'critDamage', value: 0.35 } }] }],
    ]),
    { id: 'talisman_innate', cls: 'talisman', name: '周天', desc: '灵力高于七成时施法加快 15%；低于三成时每秒多回 10 点灵力。', icon: 'cycle', unlock: 0, power: { triggers: [{ on: 'interval', every: 0.25, if: { resourceAtLeast: 0.7 }, do: [{ kind: 'status', to: 'self', id: 'ta_flow' }] }, { on: 'interval', every: 0.25, if: { resourceBelow: 0.3 }, do: [{ kind: 'resource', amount: 2.5 }] }] } },
    ...set('talisman', [
      ['gather', '聚灵', '灵力上限 +30，每秒多回 4 点灵力。', 'cycle', { mods: [{ stat: 'maxResource', value: 30 }, { stat: 'resourceRegen', value: 4 }] }],
      ['veil', '符影', '闪避或风遁符后 3 秒内伤害提高 15%。', 'speed', { triggers: [{ on: 'dodge', do: [{ kind: 'status', to: 'self', id: 'ta_veil' }] }, { on: 'cast', if: { tag: 'mobility' }, do: [{ kind: 'status', to: 'self', id: 'ta_veil' }] }] }],
      ['aegis', '玄灵护体', '施放核心技能获得 4% 气血上限的护盾，至多叠到 20%。', 'shield', { triggers: [{ on: 'cast', if: { tag: 'core' }, do: [{ kind: 'call', fn: 'it_add_shield', args: { pct: 0.04, max: 0.2, dur: 6 } }] }] }],
      ['phases', '五行相生', '以火、雷、冰命中敌人后，4 秒内伤害各提高 7%，三系齐备时共提高 21%。', 'lotus', { triggers: [{ on: 'hit', if: { element: 'fire' }, icd: 0.5, do: [{ kind: 'status', to: 'self', id: 'ta_ph_fire' }] }, { on: 'hit', if: { element: 'lightning' }, icd: 0.5, do: [{ kind: 'status', to: 'self', id: 'ta_ph_storm' }] }, { on: 'hit', if: { element: 'cold' }, icd: 0.5, do: [{ kind: 'status', to: 'self', id: 'ta_ph_cold' }] }] }],
      ['conduct', '引雷入骨', '感电的敌人死去时，落雷对 3.5 米内造成 150% 雷霆伤害。', 'shock', { triggers: [{ on: 'kill', if: { targetStatus: 'shock' }, icd: 0.3, do: [{ kind: 'fx', id: 'bolt_strike', anchor: 'origin' }, NOVA(1.5, 'lightning', 3.5)] }] }],
      ['afar', '隔岸观火', '对 5 米外敌人伤害提高 18%。', 'ta_fire', { mods: [{ stat: 'dmgFar', value: 0.18 }] }],
      ['frostskin', '寒魄', '对受控敌人伤害提高 20%；受击时冻住 3.5 米内敌人 1 秒，冷却 8 秒。', 'freeze', { mods: [{ stat: 'dmgVsCC', value: 0.2 }], triggers: [{ on: 'hurt', icd: 8, do: [{ kind: 'fx', id: 'frost_ring', anchor: 'self', scale: 3.5 }, { kind: 'status', to: 'enemies', radius: 3.5, anchor: 'self', id: 'freeze', duration: 1 }] }] }],
      ['host', '纸上谈兵', '召唤物伤害提高 30%，气血提高 40%；每有一具召唤物，自身受到的伤害降低 2%。', 'minion', { mods: [{ stat: 'minionDamage', value: 0.3 }, { stat: 'minionLife', value: 0.4 }], dynamic: [{ per: 'minions', max: 8, mod: { stat: 'damageReduction', value: 0.02 } }] }],
      ['insight', '灵犀', '冷却缩减 8%；暴击回复 4 点灵力。', 'hourglass', { mods: [{ stat: 'cooldown', value: 0.08 }], triggers: [{ on: 'crit', icd: 0.3, do: [{ kind: 'resource', amount: 4 }] }] }],
      ['scorch', '焚尽', '持续伤害提高 40%，异常状态延长 25%。', 'burn', { mods: [{ stat: 'dotDamage', value: 0.4 }, { stat: 'statusDuration', value: 0.25 }] }],
      ['substitute', '替劫符', '受到致命伤害时不死，回复 30% 气血并震开 5 米内敌人。冷却 90 秒。', 'heart', { flags: { cheatDeath: 90, cheatHeal: 0.3 } }],
      ['heaven', '天机', '每施放 5 次核心技能，最后一次会自行再放一遍，威力 100%。', 'ta_chain', { triggers: [{ on: 'cast', if: { tag: 'core' }, count: 5, do: [{ kind: 'call', fn: 'it_echo', args: { mult: 1, wait: 0.25 } }] }] }],
    ]),
    { id: 'monk_innate', cls: 'monk', name: '以血养怒', desc: '挨打积攒血怒，每损失 1% 气血得 1 点；血怒越高受到的伤害越低，至多降低 15%。', icon: 'fist', unlock: 0, power: { triggers: [{ on: 'hurt', do: [{ kind: 'call', fn: 'mo_rage', args: { per: 1, flat: 1, max: 25 } }] }], dynamic: [{ per: 'resource', max: 1, mod: { stat: 'damageReduction', value: 0.15 } }] } },
    ...set('monk', [
      ['bronze', '铜筋铁骨', '护甲提高 20%，气血上限提高 8%。', 'shield', { mods: [{ stat: 'armor', kind: 'inc', value: 0.2 }, { stat: 'maxLife', kind: 'inc', value: 0.08 }] }],
      ['feast', '以战养战', '近战命中回复 0.4% 气血上限；一次扫中越多回得越多。', 'blood', { triggers: [{ on: 'hit', if: { tag: 'melee' }, icd: 0.05, do: [{ kind: 'heal', pct: 0.004 }] }] }],
      ['kindle', '怒火中烧', '血怒越高伤害越高，血怒满时提高 20%。', 'burn', { dynamic: [{ per: 'resource', max: 1, mod: { stat: 'damage', value: 0.2 } }] }],
      ['crowd', '众矢之的', '5 米内每有一名敌人，受到的伤害降低 2%，至多 16%。', 'near', { dynamic: [{ per: 'enemiesNear', radius: 5, max: 8, mod: { stat: 'damageReduction', value: 0.02 } }] }],
      ['recoil', '反震', '荆棘 +50；受击时震开气劲，对 4 米内造成荆棘值 100% 的伤害，冷却 1 秒。', 'mo_iron', { mods: [{ stat: 'thorns', value: 50 }], triggers: [{ on: 'hurt', icd: 1, do: [{ kind: 'call', fn: 'it_thorns_nova', args: { mult: 1, r: 4 } }] }] }],
      ['earth', '震地', '核心技能伤害提高 15%，范围扩大 10%，击退提高 30%。', 'mo_quake', { mods: [{ stat: 'tag:core', value: 0.15 }, { stat: 'areaSize', value: 0.1 }, { stat: 'knockback', value: 0.3 }] }],
      ['rock', '磐石', '格挡率提高 15%，格挡值提高 40%。', 'guard', { mods: [{ stat: 'blockChance', value: 0.15 }, { stat: 'blockAmount', kind: 'inc', value: 0.4 }] }],
      ['valor', '血气方刚', '气血越低伤害越高，濒死时提高 35%；每秒多回复 12 点气血。', 'heart', { mods: [{ stat: 'lifeRegen', value: 12 }], dynamic: [{ per: 'missingLife', max: 1, mod: { stat: 'damage', value: 0.35 } }] }],
      ['lasting', '怒意长存', '脱战后血怒不再衰减，血怒上限 +25。', 'cycle', { mods: [{ stat: 'resourceRegen', value: 2.5 }, { stat: 'maxResource', value: 25 }] }],
      ['tiger', '伏虎', '对受控敌人伤害提高 20%，异常状态延长 25%。', 'stun', { mods: [{ stat: 'dmgVsCC', value: 0.2 }, { stat: 'statusDuration', value: 0.25 }] }],
      ['nirvana', '涅槃', '受到致命伤害时不死，回复 30% 气血并震开 5 米内敌人。冷却 90 秒。', 'lotus', { flags: { cheatDeath: 90, cheatHeal: 0.3 } }],
      ['vajra', '大力金刚', '护盾越厚伤害越高，护盾达到气血上限的一半时提高 30%。', 'mountain', { dynamic: [{ per: 'shield', max: 0.5, mod: { stat: 'damage', value: 0.6 } }] }],
    ]),
  ],
  statuses: [
    buff('sw_swift', '身轻如燕', '移动速度提高 20%，伤害提高 14%', 2.5, { mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.2 }, { stat: 'damage', value: 0.14 }] }, 'speed'),
    buff('ta_flow', '周天', '施法加快 15%', 0.6, { mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.15 }] }, 'cycle'),
    buff('ta_veil', '符影', '伤害提高 15%', 3, { mods: [{ stat: 'damage', value: 0.15 }] }, 'speed'),
    buff('ta_ph_fire', '相生·火', '伤害提高 7%', 4, { mods: [{ stat: 'damage', value: 0.07 }] }, 'burn'),
    buff('ta_ph_storm', '相生·雷', '伤害提高 7%', 4, { mods: [{ stat: 'damage', value: 0.07 }] }, 'shock'),
    buff('ta_ph_cold', '相生·冰', '伤害提高 7%', 4, { mods: [{ stat: 'damage', value: 0.07 }] }, 'freeze'),
  ],
});
