import { defineContent } from '../../types';
/** 丹药（随境界自动换新）。 */
export default defineContent({
  potions: [
    { id: 'zhuji', name: '筑基丹', desc: '立即回复 45% 气血，并在 4 秒内再回复 20%', heal: 0.45, charges: 4, killsPerCharge: 13, unlockRealm: 1, extra: [{ kind: 'repeat', count: 4, interval: 1, do: [{ kind: 'heal', pct: 0.05 }] }] },
    { id: 'jindan', name: '九转金丹', desc: '立即回复 50% 气血，并在 3 秒内再回复 15%', heal: 0.5, charges: 4, killsPerCharge: 12, unlockRealm: 2, extra: [{ kind: 'repeat', count: 3, interval: 1, do: [{ kind: 'heal', pct: 0.05 }] }] },
    { id: 'yuanying', name: '元婴护心丹', desc: '立即回复 55% 气血，并使战技与闪避冷却缩短 2 秒', heal: 0.55, charges: 4, killsPerCharge: 12, unlockRealm: 3, extra: [{ kind: 'cooldown', skill: 'all', reduce: 2 }] },
    { id: 'huashen', name: '化神散', desc: '立即回复 60% 气血；携带 5 枚；震退 4 米内敌人', heal: 0.6, charges: 5, killsPerCharge: 11, unlockRealm: 4, extra: [{ kind: 'fx', id: 'gold_nova', anchor: 'self', scale: 4 }, { kind: 'knock', anchor: 'self', shape: { kind: 'circle', r: 4 }, dist: 3, dir: 'away' }] },
    { id: 'dujie', name: '渡劫丹', desc: '立即回复 65% 气血；携带 5 枚；携带时全抗性提高 5%', heal: 0.65, charges: 5, killsPerCharge: 10, unlockRealm: 5, power: { mods: [{ stat: 'resAll', value: 0.05 }] } },
    { id: 'dacheng', name: '大乘烬丹', desc: '立即回复 75% 气血；携带 6 枚；携带时伤害提高 5%', heal: 0.75, charges: 6, killsPerCharge: 10, unlockRealm: 6, power: { mods: [{ stat: 'damage', value: 0.05 }] } },
  ],
});
