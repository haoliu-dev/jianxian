import { defineContent, type MonsterDef, type RealmDef } from '../types';

const R = (id: number, name: string, desc: string, color: number, intensity: number, bolts: number, power: RealmDef['power']): RealmDef => ({ id, name, level: id * 10, desc, power, aura: { color, intensity }, trial: { duration: 90, bolts, demonLevel: id * 10 } });
/** 心魔：外形与招式在渡劫时取自主角本人（src/sim/trial.ts），这里只有底子。 */
const heart = (cls: string, name: string, brain: string, prefer: number): MonsterDef => ({
  id: 'heart_' + cls, name, model: 'hero_' + cls, act: 0, role: 'boss', surface: 'flesh', life: 7, damage: 1, xp: 0, speed: 5.4, radius: 0.42, height: 1.8, mass: 2.6, poise: 90, tint: 0x3a2a4a, dropMult: 0, corpse: false, deathStyle: 'ash',
  ai: { brain, aggro: 60, prefer, flee: prefer > 4 ? 3.5 : 0, strafe: 0.6 }, lore: '它会你会的一切，只是不肯停。', skills: [],
});

export default defineContent({
  realms: [
    R(1, '筑基', '伤害提高 5%，气血提高 10%，每秒多回复 8 点气血。', 0x5fb8a0, 0.35, 5, { mods: [{ stat: 'damage', value: 0.05 }, { stat: 'maxLife', kind: 'inc', value: 0.1 }, { stat: 'lifeRegen', value: 8 }] }),
    R(2, '金丹', '伤害提高 8%，暴击率提高 3%，击杀敌人回复 2 点职业资源。', 0xc9a35a, 0.5, 6, { mods: [{ stat: 'damage', value: 0.08 }, { stat: 'critChance', value: 0.03 }, { stat: 'resourceOnKill', value: 2 }] }),
    R(3, '元婴', '暴击伤害提高 20%，受到的伤害降低 4%，气血提高 8%。', 0x6fb4ff, 0.6, 7, { mods: [{ stat: 'critDamage', value: 0.2 }, { stat: 'damageReduction', value: 0.04 }, { stat: 'maxLife', kind: 'inc', value: 0.08 }] }),
    R(4, '化神', '冷却缩减 8%，移动速度提高 5%，伤害提高 8%。', 0x9f9aff, 0.75, 8, { mods: [{ stat: 'cooldown', value: 0.08 }, { stat: 'moveSpeed', kind: 'inc', value: 0.05 }, { stat: 'damage', value: 0.08 }] }),
    R(5, '渡劫', '全抗性提高 8%；暴击时引下一道天雷，对 2.5 米内造成 200% 雷霆伤害，冷却 2 秒。', 0xb8d8ff, 0.9, 9, { mods: [{ stat: 'resAll', value: 0.08 }], triggers: [{ on: 'crit', icd: 2, do: [{ kind: 'fx', id: 'thunder_strike', anchor: 'origin', scale: 2.5 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 2.5 }, damage: { coef: 2, element: 'lightning', weight: 'medium' } }] }] }),
    R(6, '大乘', '伤害提高 15%，气血提高 15%，闪避次数加 1。', 0xffd98a, 1.1, 10, { mods: [{ stat: 'damage', value: 0.15 }, { stat: 'maxLife', kind: 'inc', value: 0.15 }, { stat: 'dodgeCharges', value: 1 }] }),
  ],
  monsters: [heart('sword', '心魔·剑', 'brute', 2), heart('talisman', '心魔·符', 'ranged', 7), heart('monk', '心魔·拳', 'brute', 2)],
});
