/** 按下交谈键该做什么：说话、开铺，还是把方才那句再说一遍。纯函数，不碰界面。 */
import { DB } from '../data/registry';
import type { DialogueDef } from '../data/types';
import type { Sim } from '../sim/sim';
import { serviceOf } from './panels/story';

/** 铺子只开在镇上：同一个人在野外、在终战门口，只说话不办事。 */
export const shopOf = (s: Sim, npc: string): { panel: string; arg?: string } | null => { const n = DB.npcs.get(npc); return n && s.map.def.kind === 'town' ? serviceOf(n) : null; };
/** 他对你说过的最后一句。存档里的 seen 按说过的先后排。 */
export function lastWord(s: Sim, npc: string): string | null {
  const K = Object.keys(s.hero.seen); for (let i = K.length - 1; i >= 0; i--) { if (!K[i]!.startsWith('dlg:')) continue; const d = DB.dialogues.get(K[i]!.slice(4)), L = d?.npc === npc ? d.lines : []; for (let j = L.length - 1; j >= 0; j--) if (L[j]!.who === npc && !L[j]!.text.startsWith('#')) return L[j]!.text; }
  return null;
}
export type Reply = { say: DialogueDef } | { open: { panel: string; arg?: string } } | { again: string };
export function reply(s: Sim, npc: string): Reply | null {
  const shop = shopOf(s, npc), n = DB.npcs.get(npc), keeper = !!n && !!serviceOf(n);
  if (s.world.hasNews(npc) || !keeper) { const d = s.world.dialogueFor(npc); if (d) return { say: d }; }
  if (shop) return { open: shop }; const w = keeper ? lastWord(s, npc) : null; return w ? { again: w } : null;
}
