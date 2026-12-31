/** 剧情数据的书写辅助。只供 content/story 使用。 */
import { goldDrop, xpNeed } from './curves';
import type { DialogueDef } from './types';

/** 台词速记：'>' 开头为主角，'#' 开头为旁白，'@id|' 开头为他人，其余归 npc。 */
export const say = (npc: string, lines: string[]): DialogueDef['lines'] => lines.map((l) => {
  if (l[0] === '>') return { who: 'hero', text: l.slice(1) };
  if (l[0] === '#') return { who: 'narrator', text: l.slice(1) };
  if (l[0] === '@') { const i = l.indexOf('|'); return { who: l.slice(1, i), text: l.slice(i + 1) }; }
  return { who: npc, text: l };
});
type Extra = Partial<Omit<DialogueDef, 'id' | 'npc' | 'lines' | 'when'>>;
/** 主动说一次的对白。 */
export const once = (id: string, npc: string, when: DialogueDef['when'], lines: string[], x: Extra = {}): DialogueDef => ({ id, npc, when, kind: 'story', once: true, priority: 10, lines: say(npc, lines), ...x });
/** 可循环的闲谈。 */
export const chat = (id: string, npc: string, when: DialogueDef['when'], lines: string[]): DialogueDef => ({ id, npc, when, kind: 'chat', priority: 0, lines: say(npc, lines) });
/** 只由任务或 goto 触发。 */
export const scene = (id: string, npc: string, lines: string[], x: Extra = {}): DialogueDef => ({ id, npc, kind: 'scripted', lines: say(npc, lines), ...x });

/** 边走边说：任务里的一两句，走字幕；quip 是镇民的一句，走头顶气泡。 */
export const air = (id: string, npc: string, lines: string[]): DialogueDef => scene(id, npc, lines, { air: true });
export const quip = (id: string, npc: string, when: DialogueDef['when'], line: string): DialogueDef => ({ ...chat(id, npc, when, [line]), air: true });
/** 关键对话。choices 一项 = 出手，两项 = 抉择。 */
export const key = (id: string, npc: string, lines: string[], choices: NonNullable<DialogueDef['choices']>, x: Extra = {}): DialogueDef => scene(id, npc, lines, { key: true, choices, ...x });

/** 主线奖励：该级升级所需的 f 倍经验、n 份基准灵石。 */
export const pay = (lv: number, f: number, n: number) => ({ xp: Math.round(xpNeed(lv) * f), gold: Math.round(goldDrop(lv) * n) });
