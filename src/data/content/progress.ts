import { defineContent } from '../types';
export default defineContent({
  difficulties: [
    { id: 'mortal', name: '凡尘', tier: 0, life: 1, damage: 1, loot: 1, xp: 1, gold: 1, legendary: 1 },
    { id: 'peril', name: '险境', tier: 1, life: 1.8, damage: 1.35, loot: 1.2, xp: 1.4, gold: 1.4, legendary: 1.6 },
    { id: 'demon', name: '魔劫', tier: 2, life: 3.2, damage: 1.8, loot: 1.4, xp: 2, gold: 2, legendary: 2.4 },
  ],
  potions: [{ id: 'basic', name: '回春丹', desc: '立即回复 45% 气血', heal: 0.45, charges: 4, killsPerCharge: 14, unlockRealm: 0 }],
});
