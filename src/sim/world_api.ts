import type { DialogueDef, NpcDef, QuestDef, RealmDef } from '../data/types';
import { DB } from '../data/registry';
import type { Result } from './crafting';
import type { Sim } from './sim';

/**
 * 剧情/任务/传送/秘境的「UI ←→ 世界」契约（语义见 docs/STORY.md §6）。
 * UI 只通过 sim.world 读状态、发命令；world 运行时实现 WorldApi 后赋给 sim.world 即可接管，BasicWorld 是数据驱动的最小实现。
 *  - 主动弹对白：emit('ui:open', { panel: 'dialogue', arg: 对白id })；与 NPC 交互 UI 会自己取 dialogueFor。
 *  - 台词/闲话/字幕：emit 'voice' / 'bark' / 'cinematic'(start)；字幕播完 UI 发 'cinematic'(end)。
 *  - 任务推进：写 hero.quests 并 emit 'quest:update'；事件走 'event:state'。HUD 追踪栏每帧读 quests()/event()。
 */
export interface QuestView { def: QuestDef; step: number; text: string; progress: number; goal: number; done: boolean; timeLeft?: number; target?: { x: number; z: number } | null }
export interface EventView { id: string; name: string; text: string; progress: number; goal: number; timeLeft?: number }
export interface Waypoint { area: string; name: string; subtitle: string; act: number; unlocked: boolean; current: boolean }
export interface BountyView { quests: QuestView[]; done: number; claimable: boolean }
export interface RiftView { unlocked: boolean; best: number; maxLayer: number; running: { greater: boolean; layer: number; progress: number; timeLeft?: number; name: string } | null }
export interface WorldApi {
  act(): number;
  quests(): QuestView[];
  tracked(): string | null; track(id: string): void;
  event(): EventView | null;
  /** 该 NPC 眼下要说的话；bark 只是闲聊。null = 无话可说。 */
  dialogueFor(npc: string): DialogueDef | null;
  /** 是否有未看过的 story（HUD/小地图打惊叹号用）。 */
  hasNews(npc: string): boolean;
  /** 一段对白结束。choice 为所选下标(无选项 -1)；返回要接着播的对白 id。 */
  finishDialogue(d: DialogueDef, choice: number): string | null;
  waypoints(): Waypoint[]; travel(area: string): Result;
  /** 传送回城 / 从城里回到原处。 */
  recall(): Result;
  bounties(): BountyView; rollBounties(): Result; claimBounties(): Result;
  rift(): RiftView; startRift(greater: boolean, layer: number): Result;
  setDifficulty(id: string): Result;
  /** 可挑战的下一境界；locked 为不可开始的原因。 */
  trial(): { realm: RealmDef; locked: string | null } | null; startTrial(): Result;
}
const no = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

export class BasicWorld implements WorldApi {
  private chatAt = new Map<string, number>(); protected trackId: string | null = null;
  constructor(protected sim: Sim) {}
  act(): number { const q = this.sim.hero.quests; return q.m3_3?.done ? 4 : q.m2_3?.done ? 3 : q.m1_3?.done ? 2 : 1; }
  quests(): QuestView[] { const out: QuestView[] = []; for (const [id, s] of Object.entries(this.sim.hero.quests)) { const def = DB.quests.get(id); if (!def) continue; const st = def.steps[Math.min(s.step, def.steps.length - 1)]; out.push({ def, step: s.step, text: st?.text ?? '', progress: s.progress, goal: st?.count ?? 1, done: s.done }); } return out; }
  tracked(): string | null { const l = this.quests().filter((q) => !q.done && q.def.kind !== 'bounty'); return l.some((q) => q.def.id === this.trackId) ? this.trackId : (l.find((q) => q.def.kind === 'main') ?? l[0])?.def.id ?? null; }
  track(id: string): void { this.trackId = id; }
  event(): EventView | null { return null; }
  /** 对白可用条件（STORY.md §6）。 */
  protected ok(d: DialogueDef): boolean { const w = d.when, h = this.sim.hero; if (!w) return true; const q = (id: string) => h.quests[id]; return (w.act === undefined || w.act === this.act()) && (!w.cls || w.cls === h.cls) && (!w.questActive || (!!q(w.questActive) && !q(w.questActive)!.done)) && (!w.questDone || !!q(w.questDone)?.done) && (!w.questStep || (q(w.questStep[0])?.step === w.questStep[1] && !q(w.questStep[0])!.done)) && (!w.seen || !!h.seen['dlg:' + w.seen]) && (!w.flag || !!h.seen['flag:' + w.flag]) && (!w.notFlag || !h.seen['flag:' + w.notFlag]); }
  private stories(npc: string): DialogueDef[] { return [...DB.dialogues.values()].filter((d) => d.npc === npc && (d.kind ?? 'story') === 'story' && !this.sim.hero.seen['dlg:' + d.id] && this.ok(d)).sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0)); }
  hasNews(npc: string): boolean { return this.stories(npc).length > 0; }
  dialogueFor(npc: string): DialogueDef | null { const s = this.stories(npc)[0]; if (s) return s; const c = [...DB.dialogues.values()].filter((d) => d.npc === npc && d.kind === 'chat' && this.ok(d)); if (!c.length) return null; const i = (this.chatAt.get(npc) ?? -1) + 1; this.chatAt.set(npc, i); return c[i % c.length]!; }
  finishDialogue(d: DialogueDef, choice: number): string | null { const h = this.sim.hero; h.seen['dlg:' + d.id] = true; const c = d.choices?.[choice]; if (c?.action?.startsWith('flag:')) { const f = c.action.slice(5); h.seen['flag:' + f] = true; h.stats['flag:' + f] = 1; } if (d.onEnd?.startQuest && !h.quests[d.onEnd.startQuest]) { h.quests[d.onEnd.startQuest] = { step: 0, progress: 0, done: false }; const q = DB.quests.get(d.onEnd.startQuest); this.sim.bus.emit('quest:update', { quest: d.onEnd.startQuest, step: 0, progress: 0, goal: q?.steps[0]?.count ?? 1, state: 'started' }); } if (d.onEnd?.open) this.sim.bus.emit('ui:open', { panel: d.onEnd.open }); return c?.goto ?? null; }
  waypoints(): Waypoint[] { return [...DB.areaTexts.values()].map((t) => { const a = DB.areas.get(t.id); return { area: t.id, name: t.name, subtitle: t.subtitle, act: a?.act ?? actOf(t.id), unlocked: !!a && (a.kind === 'town' || !!this.sim.hero.seen['area:' + t.id]), current: this.sim.map?.def.id === t.id }; }); }
  travel(area: string): Result { if (!this.waypoints().find((w) => w.area === area)?.unlocked) return no('此处尚未踏足'); if (this.sim.combatT > 0) return no('敌人在侧，不能传送'); if (!this.sim.onExit) return no('渡口无人'); this.sim.onExit(area); return { ok: true }; }
  recall(): Result { const t = [...DB.areas.values()].find((a) => a.kind === 'town'); if (!t) return no('回镇的路还没有通'); return this.travel(t.id); }
  bounties(): BountyView { const q = this.quests().filter((x) => x.def.kind === 'bounty'), done = q.filter((x) => x.done).length; return { quests: q, done, claimable: q.length > 0 && done === q.length }; }
  rollBounties(): Result { const h = this.sim.hero; if (this.bounties().quests.length) return no('手上的案子还没有办完'); const pool = [...DB.quests.values()].filter((q) => q.kind === 'bounty' && q.act <= Math.min(3, this.act())); for (let i = 0; i < 5 && pool.length; i++) { const q = pool.splice(this.sim.rng.int(0, pool.length - 1), 1)[0]!; h.quests[q.id] = { step: 0, progress: 0, done: false }; } return { ok: true }; }
  claimBounties(): Result { const h = this.sim.hero, b = this.bounties(); if (!b.claimable) return no('案子还没有办完'); for (const q of b.quests) delete h.quests[q.def.id]; return { ok: true }; }
  rift(): RiftView { const best = this.sim.hero.stats.grift_best ?? 0; return { unlocked: this.act() >= 4, best, maxLayer: Math.max(1, best + 1), running: null }; }
  startRift(_greater: boolean, _layer: number): Result { return no('烬渊还没有打开'); }
  setDifficulty(id: string): Result { const d = DB.difficulties.get(id); if (!d) return no('没有这个难度'); if ((d.minLevel ?? 0) > this.sim.hero.level) return no(`需要 ${d.minLevel} 级`); if (d.tier > 0 && this.act() < 4) return no('主线完结后开放'); if (this.sim.combatT > 0) return no('敌人在侧，不能更改'); this.sim.hero.difficulty = id; this.sim.diff = d; return { ok: true }; }
  trial(): { realm: RealmDef; locked: string | null } | null { const r = [...DB.realms.values()].sort((a, b) => a.id - b.id).find((x) => x.id > this.sim.hero.realm); return r ? { realm: r, locked: this.sim.hero.level < r.level ? `需要 ${r.level} 级` : null } : null; }
  startTrial(): Result { return no('劫云未聚'); }
}
const actOf = (id: string): number => (/town/.test(id) ? 0 : /qingming|huangci|zhenhun/.test(id) ? 1 : /xuezhu|chenshui|gumu/.test(id) ? 2 : 3);
export const REALM_NAMES = ['炼气', '筑基', '金丹', '元婴', '化神', '渡劫', '大乘'] as const;
export const npcServices = (n: NpcDef): string[] => n.services ?? [];

/** 成就：每秒由循环层调用一次；取最大值类的统计键在这里补齐。 */
export function checkAchievements(sim: Sim): void {
  const h = sim.hero, s = h.stats, top = (k: string, v: number): void => { if (v > (s[k] ?? 0)) s[k] = v; }; top('level', h.level); top('realm', h.realm); top('streak_best', h.bestStreak); s.lore = [...DB.lore.keys()].filter((k) => h.seen['lore:' + k]).length;
  for (const a of DB.achievements.values()) if (!h.achievements[a.id] && (s[a.stat] ?? 0) >= a.goal) { h.achievements[a.id] = true; sim.bus.emit('achievement', { id: a.id }); }
}
