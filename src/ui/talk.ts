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
/**
 * 话说完要不要顺手开铺。平时：开。这段话推进了任务：不开，后头可能接着过场，铺子等玩家自己再来问。
 * 任务对白或过场刚完，手还在连按的也不算“来问”：停手 0.7 秒再按才开，免得一路按 A 的人直接进了烬渊。
 */
export class ShopManners {
  private moved = false; private until = 0;
  begin(): void { this.moved = false; } quest(): void { this.moved = true; }
  /** 对白说完：能不能顺手开铺 */
  end(now: number): boolean { if (this.moved) this.pause(now); return !this.moved; }
  pause(now: number): void { this.until = now + 700; }
  /** 玩家来问：能不能开。没停手就接着等 */
  ask(now: number): boolean { if (now >= this.until) return true; this.pause(now); return false; }
}
