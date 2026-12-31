/** 按下交谈键该做什么：说话，还是把方才那句再说一遍。人只说话，办事找物件：下烬渊摸祭坛，赶路摸渡石。纯函数，不碰界面。 */
import { DB } from '../data/registry';
import type { DialogueDef } from '../data/types';
import type { Sim } from '../sim/sim';

/** 话说尽了就只重复最后一句的人，不拿旧话从头再讲一遍。结局以后各有新话，不再提当年。 */
const terse = (s: Sim, npc: string): boolean => !!DB.npcs.get(npc)?.services?.some((k) => k === 'waypoint' || k === 'rift') && s.world.act() < 4;
/** 他对你说过的最后一句。存档里的 seen 按说过的先后排。 */
export function lastWord(s: Sim, npc: string): string | null {
  const K = Object.keys(s.hero.seen); for (let i = K.length - 1; i >= 0; i--) { if (!K[i]!.startsWith('dlg:')) continue; const d = DB.dialogues.get(K[i]!.slice(4)), L = d?.npc === npc ? d.lines : []; for (let j = L.length - 1; j >= 0; j--) if (L[j]!.who === npc && !L[j]!.text.startsWith('#')) return L[j]!.text; }
  return null;
}
export type Reply = { say: DialogueDef } | { again: string };
export function reply(s: Sim, npc: string): Reply | null {
  if (s.world.hasNews(npc) || s.world.home.lampTalk(npc) || !terse(s, npc)) { const d = s.world.dialogueFor(npc); if (d) return { say: d }; }
  /* 还没跟他说过正经话：回一句镇上闲话，按了总有回应 */ const n = DB.npcs.get(npc), w = (terse(s, npc) ? lastWord(s, npc) : null) ?? (n?.barksByAct?.[s.world.act()] ?? n?.barks)?.[0]; return w ? { again: w } : null;
}
