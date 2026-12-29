import { defineContent } from '../../types';
/** 秘境主题：怪组 + 守关首领。 */
const p = (a: string, ...ids: string[]): string[] => ids.map((i) => `${a}_${i}`);
export default defineContent({
  packs: [
    { id: 'rift_funeral_march', members: [{ monster: 'terracotta_guard', count: [4, 5] }, { monster: 'paper_doll', count: [8, 12] }, { monster: 'lantern_spirit', count: [2, 3] }], weight: 1, formation: 'front_back' },
    { id: 'rift_mountain_feast', members: [{ monster: 'weasel_spirit', count: [5, 6] }, { monster: 'mushroom_spirit', count: [2, 3] }, { monster: 'boar_brute', count: [1, 2] }], weight: 1 },
  ],
  riftThemes: [
    { id: 'funeral', name: '纸灯送葬', area: 'zhenhun_tomb', packs: ['rift_funeral_march', ...p('huangci_village', 'wedding', 'dolls'), ...p('zhenhun_tomb', 'phalanx', 'lamps', 'statue', 'ambush')], guardians: ['rg_corpse'] },
    { id: 'feast', name: '山精夜宴', area: 'huangci_village', packs: ['rift_mountain_feast', ...p('qingming_road', 'weasels', 'grove', 'raid'), ...p('huangci_village', 'boars', 'looters', 'spores')], guardians: ['rg_corpse'] },
  ],
});
