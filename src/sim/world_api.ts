import type { AreaDef, CaseDef, DialogueDef, NpcDef, QuestDef, RealmDef } from '../data/types';
import { DB, need } from '../data/registry';
import type { Result } from './crafting';
import type { Sim } from './sim';
import { startTrial, trialBar } from './trial';
import { SEAL, SEALS, type SealDef } from '../data/seals';
import { guardOf } from './world/guardian';
import { nextGift, nextSeal, pickSeal, wearSeal } from './world/seals';

/**
 * 剧情/任务/传送/秘境的「UI ←→ 世界」契约（语义见 docs/STORY.md §6）。
 * UI 只通过 sim.world 读状态、发命令；world 运行时实现 WorldApi 后赋给 sim.world 即可接管，BasicWorld 是数据驱动的最小实现。
 *  - 主动弹对白：emit('ui:open', { panel: 'dialogue', arg: 对白id })；与 NPC 交互 UI 会自己取 dialogueFor。
 *  - 台词/闲话/字幕：emit 'voice' / 'bark' / 'cinematic'(start)；字幕播完 UI 发 'cinematic'(end)。
 *  - 任务推进：写 hero.quests 并 emit 'quest:update'；事件走 'event:state'。HUD 追踪栏每帧读 quests()/event()。
 */
export interface QuestView { def: QuestDef; step: number; /** 正在追问什么（追踪栏第一行），支线可能没有 */ ask?: string; /** 为什么要做这一步（第二行） */ why?: string; text: string; progress: number; goal: number; done: boolean; timeLeft?: number; target?: { x: number; z: number } | null }
export interface EventView { id: string; name: string; text: string; progress: number; goal: number; timeLeft?: number }
/**
 * 指路（GDD §14.2）。每个未了结的任务恰好一条，任何步骤都不缺（唯一例外：要进秘境的那一步，人在野外时没有，随处能进）。x,z 必在主角当前所在的区、且走得到；
 * 目标在别区时指向该走的出口或渡石，what='exit'，area 是最终要去的区。r=0 为精确点，否则是「在这一带」的半径（米）。
 * kind 决定画法：point 定点 / npc 人 / search 范围搜寻(先画圈，久寻不着再指 near) / kill 清怪(圈) / boss 点名的敌人 / escort 护送(人未跟上指人，跟上指终点) / hold 守住此处 / exit 出口。
 * near 是最近一个未完成项的准确位置（清怪=最近那只，搜寻=最近那处）；id 是它的物体或角色 id，没有则 0。next 是跨区时下一跳的区。
 */
export interface Guide { quest: string; tone: 'main' | 'side' | 'turnin'; tracked: boolean; kind: 'point' | 'npc' | 'search' | 'kill' | 'boss' | 'escort' | 'hold' | 'exit'; x: number; z: number; r: number; near: { x: number; z: number }; id: number; what: 'use' | 'kill' | 'talk' | 'go' | 'stay' | 'exit'; area: string; next?: { area: string; name: string }; label: string }
/** 谜案。found 为已得线索 id；ready=三条齐了可以指认，named=指对了还没与当事人说开，closed=结案。 */
export interface CaseView { def: CaseDef; found: string[]; state: 'open' | 'ready' | 'named' | 'closed' }
/** 指认的结果。指错：who 说一句 text。指对：scroll 是随即开演的绘卷，先收掉案卷板。 */
export interface Verdict { right: boolean; who: string; text: string; scroll: string | null }
export interface Waypoint { area: string; name: string; subtitle: string; act: number; unlocked: boolean; current: boolean }
/** 秘境：pick 是选中的层；bar 是此刻进不去的原因；inside 人在渊里；from 是出去回到哪儿。running 是没走完的一局，人在渊里渊外都有。 */
export interface RiftView { unlocked: boolean; best: number; maxLayer: number; pick: number; bar: string | null; inside: boolean; from: string; running: { layer: number; progress: number; timeLeft?: number; name: string; falls: number; /** 此刻该做什么 */ text?: string } | null }
/** 某一层的账：grade 0 轻松 1 相当 2 凶险 3 九死一生；sure 件保底仙器，ancient 上古几率，fine 词条至少掷到几成，ember 打一局约得的余烬；first 是首次通过另给的。 */
export interface RiftOffer { layer: number; guard: string | null; grade: 0 | 1 | 2 | 3; sure: number; ancient: number; fine: number; ember: number; first: { gift: string; seal: boolean; /** 过了这层最深可选到哪 */ open: number } | null }
/** 渊印：def 见 src/data/seals.ts；offer 非空表示有三选一没选；gate 是往下最近的一道关（left=0 即下一层就是）。 */
export interface SealView { list: { def: SealDef; owned: boolean; on: boolean }[]; offer: SealDef[]; owed: number; gone: boolean; gate: { layer: number; name: string; left: number; /** 首通必得什么 */ gift: string; /** 下一枚渊印在第几层守关，集齐了是 null */ seal: number | null } }
export interface WorldApi {
  /** 这一刻的区：名字还了的那一夜，镇子是夜里的。 */
  areaOf(id: string): AreaDef; act(): number;
  /** 进区标题下那行小字，默认本区。给多出来的那一口起过名，镇上就是四十四口。 */
  subtitle(id?: string): string;
  /** 结尾那段夜路：界面让位，只留小地图与指引。 */
  readonly quiet: boolean;
  quests(): QuestView[];
  guides(): Guide[];
  tracked(): string | null; track(id: string): void;
  event(): EventView | null;
  /** 该 NPC 眼下要说的话；bark 只是闲聊。null = 无话可说。 */
  dialogueFor(npc: string): DialogueDef | null;
  /** 是否有未看过的 story（HUD/小地图打惊叹号用）。 */
  hasNews(npc: string): boolean;
  /** 一段对白结束。choice 为所选下标(无选项 -1)；返回要接着播的对白 id。 */
  finishDialogue(d: DialogueDef, choice: number): string | null;
  waypoints(): Waypoint[]; travel(area: string): Result;
  /** 找到过线索的谜案；leads 为该区还没找到的线索数（地图边标「此地还有一条」，不标点）。 */
  cases(): CaseView[]; accuse(id: string, option: string): Verdict; leads(area: string): number;
  /** 胸口的火 0..1，越近线索越亮；drizzle 为镇上此刻下着小雨。 */
  heat(): number; drizzle(): boolean;
  /** 传送回城 / 从城里回到原处。 */
  recall(): Result;
  rift(): RiftView; riftAt(layer: number): RiftOffer; /** 记下选中的层，不动身 */ pickRift(layer: number): void; startRift(layer: number): Result; /** 放弃在走的这一局，进度作废；人在渊里就一并送出去 */ quitRift(): Result; /** 接着走这一局，站回离开时的地方 */ backToRift(): Result; /** 出渊，回进来的地方；没走完的留着 */ leaveRift(): Result;
  /** 渊印：随时可换，渊内外都行。pickSeal 从 offer 里选一枚并立刻换上。 */
  seals(): SealView; pickSeal(id: string): Result; wearSeal(id: string): Result;
  /** 可挑战的下一境界；locked 为不可开始的原因。 */
  /** locked：等级不够；bar：此时此地不宜 */ trial(): { realm: RealmDef; locked: string | null; bar: string | null } | null; startTrial(): Result;
}
const no = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

export class BasicWorld implements WorldApi {
  get quiet(): boolean { return false; }
  private chatAt = new Map<string, number>(); protected trackId: string | null = null;
  constructor(protected sim: Sim) {}
  areaOf(id: string): AreaDef { return need(DB.areas, id); }
  subtitle(id = this.sim.map.def.id): string { const t = DB.areaTexts.get(id)?.subtitle ?? DB.areas.get(id)?.subtitle ?? ''; return this.sim.hero.seen['flag:named'] ? t.replace('四十三口', '四十四口') : t; }
  act(): number { const q = this.sim.hero.quests; return q.m3_3?.done ? 4 : q.m2_3?.done ? 3 : q.m1_3?.done ? 2 : 1; }
  quests(): QuestView[] { const out: QuestView[] = []; for (const [id, s] of Object.entries(this.sim.hero.quests)) { const def = DB.quests.get(id); if (!def) continue; const st = def.steps[Math.min(s.step, def.steps.length - 1)]; out.push({ def, step: s.step, ...(st?.ask ?? def.ask ? { ask: (st?.ask ?? def.ask)! } : {}), ...(st?.why ? { why: st.why } : {}), text: st?.text ?? '', progress: s.progress, goal: st?.count ?? 1, done: s.done }); } return out; }
  guides(): Guide[] { return []; }
  tracked(): string | null { const l = this.quests().filter((q) => !q.done); return l.some((q) => q.def.id === this.trackId) ? this.trackId : (l.find((q) => q.def.kind === 'main') ?? l[0])?.def.id ?? null; }
  track(id: string): void { this.trackId = id; }
  event(): EventView | null { return null; }
  /** 对白可用条件（STORY.md §6）。 */
  protected ok(d: DialogueDef): boolean { const w = d.when, h = this.sim.hero; if (!w) return true; const q = (id: string) => h.quests[id]; return (w.act === undefined || w.act === this.act()) && (!w.cls || w.cls === h.cls) && (!w.questActive || (!!q(w.questActive) && !q(w.questActive)!.done)) && (!w.questDone || !!q(w.questDone)?.done) && (!w.questStep || (q(w.questStep[0])?.step === w.questStep[1] && !q(w.questStep[0])!.done)) && (!w.seen || !!h.seen['dlg:' + w.seen]) && (!w.flag || !!h.seen['flag:' + w.flag]) && (!w.notFlag || !h.seen['flag:' + w.notFlag]) && (!w.caseDone || !!h.seen['done:' + w.caseDone]); }
  private stories(npc: string): DialogueDef[] { return [...DB.dialogues.values()].filter((d) => d.npc === npc && (d.kind ?? 'story') === 'story' && !this.sim.hero.seen['dlg:' + d.id] && this.ok(d)).sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0)); }
  hasNews(npc: string): boolean { return this.stories(npc).length > 0; }
  dialogueFor(npc: string): DialogueDef | null { const s = this.stories(npc)[0]; if (s) return s; const c = [...DB.dialogues.values()].filter((d) => d.npc === npc && d.kind === 'chat' && this.ok(d)); if (!c.length) return null; const i = (this.chatAt.get(npc) ?? -1) + 1; this.chatAt.set(npc, i); return c[i % c.length]!; }
  finishDialogue(d: DialogueDef, choice: number): string | null { const h = this.sim.hero; h.seen['dlg:' + d.id] = true; const c = d.choices?.[choice]; if (c?.action?.startsWith('flag:')) { const f = c.action.slice(5); h.seen['flag:' + f] = true; h.stats['flag:' + f] = 1; } if (d.onEnd?.startQuest && !h.quests[d.onEnd.startQuest]) { h.quests[d.onEnd.startQuest] = { step: 0, progress: 0, done: false }; const q = DB.quests.get(d.onEnd.startQuest); this.sim.bus.emit('quest:update', { quest: d.onEnd.startQuest, step: 0, progress: 0, goal: q?.steps[0]?.count ?? 1, state: 'started' }); } if (d.onEnd?.open) this.sim.bus.emit('ui:open', { panel: d.onEnd.open }); return c?.goto ?? d.next ?? null; }
  waypoints(): Waypoint[] { return [...DB.areaTexts.values()].map((t) => { const a = DB.areas.get(t.id); return { area: t.id, name: t.name, subtitle: this.subtitle(t.id), act: a?.act ?? actOf(t.id), unlocked: !!a && (a.kind === 'town' || !!this.sim.hero.seen['area:' + t.id]), current: this.sim.map?.def.id === t.id }; }); }
  travel(area: string): Result { if (!this.waypoints().find((w) => w.area === area)?.unlocked) return no('此处尚未踏足'); if (this.sim.combatT > 0) return no('敌人在侧，不能传送'); if (!this.sim.onExit) return no('渡口无人'); this.sim.onExit(area); return { ok: true }; }
  recall(): Result { const t = [...DB.areas.values()].find((a) => a.kind === 'town'); if (!t) return no('回镇的路还没有通'); return this.travel(t.id); }
  rift(): RiftView { const best = this.sim.hero.stats.rift_best ?? 0; return { unlocked: false, best, maxLayer: Math.max(1, best + 1), pick: best + 1, bar: null, inside: false, from: '', running: null }; }
  riftAt(layer: number): RiftOffer { return { layer, guard: null, grade: 0, sure: 0, ancient: 0, fine: 0, ember: 0, first: null }; }
  pickRift(_layer: number): void {}
  leaveRift(): Result { return no('不在烬渊里'); }
  startRift(_layer: number): Result { return no('烬渊还没有打开'); }
  quitRift(): Result { return no('没有在走的一局'); }
  backToRift(): Result { return no('没有在走的一局'); }
  cases(): CaseView[] { return []; }
  accuse(_id: string, _option: string): Verdict { return { right: false, who: '', text: '', scroll: null }; }
  leads(_area: string): number { return 0; }
  heat(): number { return 0; }
  drizzle(): boolean { return false; }
  seals(): SealView { const S = this.sim.hero.seals, best = this.sim.hero.stats.rift_best ?? 0, next = best + 1, { layer, name: gift } = nextGift(this.sim); return { list: SEALS.map((def) => ({ def, owned: S.own.includes(def.id), on: S.on[def.slot] === def.id })), offer: S.offer.map((id) => SEAL.get(id)!), owed: S.owed ?? 0, gone: !!S.gone, gate: { layer, name: guardOf(layer)?.name ?? '', left: layer - next, gift, seal: nextSeal(this.sim) } }; }
  pickSeal(id: string): Result { return pickSeal(this.sim, id); }
  wearSeal(id: string): Result { return wearSeal(this.sim, id); }
  trial(): { realm: RealmDef; locked: string | null; bar: string | null } | null { const r = [...DB.realms.values()].sort((a, b) => a.id - b.id).find((x) => x.id > this.sim.hero.realm); return r ? { realm: r, locked: this.sim.hero.level < r.level ? `需要 ${r.level} 级` : null, bar: this.sim.map ? trialBar(this.sim) : null } : null; }
  startTrial(): Result { return startTrial(this.sim); }
}
const actOf = (id: string): number => (/town/.test(id) ? 0 : /qingming|huangci|zhenhun/.test(id) ? 1 : /xuezhu|chenshui|gumu/.test(id) ? 2 : 3);
export const REALM_NAMES = ['炼气', '筑基', '金丹', '元婴', '化神', '渡劫', '大乘'] as const;
/** 被动位：炼气 1 个，每破一境多 1 个，至多 4 个。 */
export const passiveSlots = (realm: number): number => Math.min(4, 1 + realm);
export const npcServices = (n: NpcDef): string[] => n.services ?? [];

