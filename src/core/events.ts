/**
 * 全局事件契约。sim 是唯一的游戏性事件来源；render / audio / ui 只订阅，绝不回写 sim。
 * 坐标：米，地面平面 (x, z)。时间：sim 秒。所有事件在 sim tick 内同步派发。
 *
 * 音频建议映射：
 *  - 'skill:cast' 按 skillId(+stage) 挥击/施法起手；'skill:release' 是出伤/放出那一帧（剑风、砸地、放箭）。
 *  - 'hit' 按 element + weight + surface 叠一层命中声；crit 加料；killed 时由 'actor:death' 接手。
 *  - 'sfx' 数据表里显式写的声音 id（见 docs/EXTEND.md 音效 id 约定）。
 *  - 'music:state' 决定探索/战斗分层；intensity 0..1 每 0.5s 更新一次。
 */
import type { ClassId, Element, HitWeight, ItemQuality, SlotId, Surface } from '../data/types/common';

export type ActorId = number;
export type ActorKind = 'player' | 'monster' | 'minion' | 'npc';
export type Tier = 'trash' | 'blue' | 'gold' | 'minion_of_gold' | 'miniboss' | 'boss';

export type DropKind = 'item' | 'ember' | 'orb';
export interface EventMap {
  // ───── 战斗 ─────
  /** 动作开始（前摇第一帧）。actorDef: 职业 id 或怪物 id。stage: 连段序号 0 起。rate: 播放倍率(攻速)。 */
  'skill:cast': { actor: ActorId; kind: ActorKind; actorDef: string; skill: string; stage: number; x: number; z: number; dir: number; rate: number; /** 护身自动张开：没有姿势，不算玩家亲手放的 */ auto?: true };
  /** 护身自动施放被切换 */
  'guard:auto': { on: boolean };
  /** 动作的命中/释放帧。 */
  'skill:release': { actor: ActorId; kind: ActorKind; actorDef: string; skill: string; stage: number; x: number; z: number; dir: number };
  'skill:end': { actor: ActorId; skill: string; interrupted: boolean };
  /** 玩家按了技能但放不出。 */
  'skill:denied': { skill: string; reason: 'cooldown' | 'resource' | 'locked' | 'cc' | 'empty' | 'full' | 'momentum' };
  /** 技能冷却转好 / 充能 +1。 */
  'skill:ready': { skill: string; charges: number };
  /** 一次伤害结算（含 DoT，dot=true 时不要播重音效）。dir: 受力方向弧度。combo: 本次施放同时命中的序号 0 起，用于限流。 */
  'hit': {
    source: ActorId; target: ActorId; targetKind: ActorKind; targetDef: string; skill: string;
    amount: number; crit: boolean; element: Element; weight: HitWeight; surface: Surface;
    x: number; z: number; dir: number; dot: boolean; killed: boolean; blocked: boolean; combo: number; byPlayer: boolean; /** 连斩热度 0..1，40 连封顶，断连归零：声光随它加码 */ hype: number;
  };
  'miss': { target: ActorId; x: number; z: number; reason: 'dodge' | 'immune' | 'iframe' };
  'heal': { target: ActorId; amount: number; x: number; z: number; source: 'potion' | 'orb' | 'hit' | 'drink' | 'skill' | 'regen' };
  'shield:break': { target: ActorId; x: number; z: number };
  /** 异常状态施加/结束（statusId 见 data/statuses）。 */
  'status:add': { target: ActorId; status: string; duration: number; x: number; z: number };
  'status:remove': { target: ActorId; status: string };
  /** style: 尸体表现。normal 倒地；launch 击飞；shatter 碎裂(冰/纸/石)；burst 爆开；ash 焚成灰。 */
  'actor:death': { actor: ActorId; kind: ActorKind; def: string; tier: Tier; x: number; z: number; dir: number; force: number; style: 'normal' | 'launch' | 'shatter' | 'burst' | 'ash'; element: Element; surface: Surface; overkill: number };
  'actor:spawn': { actor: ActorId; kind: ActorKind; def: string; tier: Tier; x: number; z: number };
  /** 怪群首次发现玩家（每群一次）。 */
  'actor:aggro': { actor: ActorId; def: string; tier: Tier; pack: number; x: number; z: number };
  /** 敌方前摇预警出现。lethal=致命级大招，需要醒目提示音。 */
  'telegraph': { actor: ActorId; def: string; skill: string; x: number; z: number; time: number; lethal: boolean };
  'stagger': { actor: ActorId; def: string; x: number; z: number; heavy: boolean };
  /** 角色落脚（render 按动画触发）。surface: 地面材质 id。 */
  'step': { actor: ActorId; kind: ActorKind; def: string; x: number; z: number; ground: string; wet: number };

  // ───── 投射物/区域/通用 cue ─────
  'projectile:spawn': { id: number; visual: string; owner: ActorId; x: number; z: number };
  'projectile:hit': { id: number; visual: string; x: number; z: number; wall: boolean };
  'zone:spawn': { id: number; visual: string; x: number; z: number; radius: number; duration: number };
  'zone:tick': { id: number; visual: string; x: number; z: number };
  'zone:end': { id: number; visual: string; x: number; z: number };
  /** 数据驱动的特效 cue。render 按 id 找 recipe；params 自由。 */
  'fx': { id: string; x: number; z: number; y: number; dir: number; scale: number; actor: ActorId; params?: Record<string, number | string> };
  /** 数据驱动的声音 cue。x/z 缺省 = 2D 声。 */
  'sfx': { id: string; x?: number; z?: number; gain?: number; pitch?: number };
  /** 镜头震动，strength 0..1。 */
  'shake': { strength: number; duration: number; x: number; z: number; dir?: number };
  /** 全局慢动作（精英/Boss 击杀等）。 */
  'slowmo': { scale: number; duration: number };

  // ───── 玩家 ─────
  'player:dodge': { x: number; z: number; dir: number; charges: number };
  'player:hurt': { amount: number; pct: number; element: Element; x: number; z: number; dir: number };
  'player:lowlife': { on: boolean };
  'player:death': { x: number; z: number; by: string };
  'player:respawn': { x: number; z: number };
  'player:potion': { charges: number };
  'player:resourceFull': { on: boolean };
  /** 势每次涨或花。filled 只在刚满那一下为真。 */
  'player:momentum': { value: number; delta: number; filled: boolean };
  'player:xp': { amount: number; total: number; need: number };
  /** autoRunes：本级自动附上的首枚符纹 */
  'player:level': { level: number; unlockedSkills: string[]; unlockedRunes: string[]; autoRunes?: string[] };
  /** 境界：trial 渡劫各阶段。 */
  'player:realm': { realm: number; phase: 'ready' | 'start' | 'success' | 'fail' };
  /** 连斩计数（3 秒内连续击杀），归零时 count=0 且带 best。 */
  'player:streak': { count: number; best: number; bonusXp: number };
  /** 换了门派：人已经换好。better 是离开这段时间替他存下、正穿在身上的件数 */
  'player:class': { from: ClassId; to: ClassId; better: number; x: number; z: number };
  'player:loadout': { reason: 'skill' | 'rune' | 'equip' | 'passive' | 'level' };

  // ───── 掉落/物品 ─────
  'drop:spawn': { id: number; kind: DropKind; quality: ItemQuality | null; ancient: boolean; x: number; z: number; fromX: number; fromZ: number };
  /** 掉落物落地（弹跳结束第一下触地），品质落地音在这里播。 */
  'drop:land': { id: number; kind: DropKind; quality: ItemQuality | null; ancient: boolean; x: number; z: number };
  /** 停留结束，起飞扑向主角。 */
  'drop:fly': { id: number; kind: DropKind; quality: ItemQuality | null; x: number; z: number };
  /** 飞抵主角入身。chain：连续拾取同类的序号(音调上行)。物品带 uid；upgrade 比身上强；ember > 0 表示没有留下，已化为余烬。 */
  'drop:pickup': { id: number; kind: DropKind; quality: ItemQuality | null; amount: number; name: string; x: number; z: number; chain: number; uid: number; upgrade: boolean; ember: number; /** 空着的部位已自动穿上 */ worn?: boolean };
  /** 身上加行囊刚凑齐一整套（还没全穿上）。每套每档只说一次。 */
  'suit:full': { set: string };
  /** 过关三选一；没选会一直留着，祭坛处可补选。 */
  'seal:offer': { layer: number; seals: string[] };
  /** 换上一枚渊印。slot 0 普攻 1 范围 2 护身 3 绝技 4 身法。 */
  'seal:wear': { seal: string; slot: number };
  'item:equip': { slot: SlotId; quality: ItemQuality };
  'item:salvage': { count: number };
  'item:craft': { quality: ItemQuality | null };

  // ───── 世界/任务 ─────
  'area:enter': { area: string; name: string; first: boolean };
  'area:leave': { area: string };
  'object:interact': { id: number; kind: string; def: string; x: number; z: number };
  'object:break': { id: number; def: string; surface: Surface; x: number; z: number };
  'chest:open': { id: number; tier: 'common' | 'rich' | 'cursed' | 'boss'; x: number; z: number };
  'shrine:use': { id: number; buff: string; x: number; z: number };
  'checkpoint': { id: number; x: number; z: number };
  'event:state': { id: string; name: string; state: 'offered' | 'started' | 'progress' | 'success' | 'failed' | /** 收场，不论成败 */ 'ended'; progress: number; goal: number };
  'quest:update': { quest: string; step: number; progress: number; goal: number; state: 'started' | 'progress' | 'step' | 'done' };
  'dialogue:start': { npc: string; dialogue: string };
  'dialogue:line': { npc: string; speaker: string; text: string; index: number };
  'dialogue:end': { npc: string; dialogue: string };
  'lore:read': { id: string; title: string; text: string };
  'boss:start': { actor: ActorId; def: string; name: string; title: string };
  'boss:phase': { actor: ActorId; def: string; phase: number };
  'boss:end': { def: string; victory: boolean };
  /** 回城符。wait=按下时还在出招/走动，先记住；channel=站稳开始引导；cancel 必带 reason：busy=等了 1.5 秒没等到空档，其余为引导中被打断 */
  'portal': { phase: 'wait' | 'channel' | 'open' | 'cancel' | 'arrive'; x: number; z: number; reason?: 'busy' | 'cast' | 'move' | 'hurt' | 'dead' };
  'thunder': { x: number; z: number; delay: number; intensity: number };
  /** 音乐：track = 区域曲目 id；intensity 0 探索..1 激战；mode boss 时播 boss 曲。 */
  'music:state': { track: string; ambience: string; mode: 'title' | 'explore' | 'combat' | 'boss' | 'trial' | 'silence'; intensity: number };
  /** 世界层请求 UI 打开面板。panel: 'dialogue'(arg=对白 id) 'npc'(arg=NPC id) 或任意面板 id。 */
  'ui:open': { panel: string; arg?: string };
  /** 字幕台词：Boss/小头目/心魔/事件旁白。time 缺省按字数算。 */
  'voice': { id: string; name: string; text: string; time?: number };
  /** NPC 闲话气泡（世界坐标）。 */
  /** name：谁说的，写在话前头 */ 'bark': { x: number; z: number; text: string; name?: string };
  /** 播放字幕演出（CinematicDef id）；UI 播完或被跳过后发 end。 */
  'cinematic': { id: string; phase: 'start' | 'end' };
  /** 绘卷翻到第几幅；略过或放完的那一刻先发一次 index = -1 */
  'cinematic:line': { id: string; index: number; art?: string };
  /** 谜案：拾得线索（n/total 为已得/共几条）；near 是胸口的火亮到头的那一下；named 指对了，绘卷随后就放；done 结案。 */
  'clue:found': { case: string; clue: string; text: string; art: string; n: number; total: number };
  'clue:near': { x: number; z: number };
  'case:named': { case: string }; 'case:done': { case: string };
  /** 剧情里要画面配合的一刻。xiaoman_rain：镇上下一场晴天小雨。 */
  /** blink：画面黑一下再亮，黑的时候换场上的东西（BLINK 秒后最黑）。 */
  'story:beat': { id: 'xiaoman_rain' | 'blink'; x: number; z: number };
  'game:save': { slot: number; ok: boolean };
  'notice': { text: string; tone: 'info' | 'good' | 'bad' | 'epic' };

  // ───── UI / 系统（UI 层发出） ─────
  'ui:sound': { id: 'hover' | 'click' | 'confirm' | 'back' | 'open' | 'close' | 'tab' | 'error' | 'equip' | 'coin' | 'stamp' };
  'ui:panel': { panel: string; open: boolean };
  'settings:change': { key: string; value: number | string | boolean };
  'game:pause': { paused: boolean };
  'input:device': { device: 'kbm' | 'pad' };
}

export type EventName = keyof EventMap;
export type Handler<K extends EventName> = (e: EventMap[K]) => void;

export class EventBus {
  private map = new Map<EventName, Array<(e: never) => void>>();
  private any: Array<(name: EventName, e: unknown) => void> = [];

  on<K extends EventName>(name: K, fn: Handler<K>): () => void {
    let list = this.map.get(name);
    if (!list) this.map.set(name, (list = []));
    list.push(fn as (e: never) => void);
    return () => this.off(name, fn);
  }
  off<K extends EventName>(name: K, fn: Handler<K>): void {
    const list = this.map.get(name);
    if (!list) return;
    // 复制后替换，派发途中取消订阅也安全
    this.map.set(name, list.filter((f) => f !== (fn as (e: never) => void)));
  }
  onAny(fn: (name: EventName, e: unknown) => void): () => void {
    this.any.push(fn);
    return () => { this.any = this.any.filter((f) => f !== fn); };
  }
  emit<K extends EventName>(name: K, e: EventMap[K]): void {
    const list = this.map.get(name);
    if (list) for (let i = 0; i < list.length; i++) (list[i] as Handler<K>)(e);
    for (let i = 0; i < this.any.length; i++) this.any[i]!(name, e);
  }
  clear(): void { this.map.clear(); this.any.length = 0; }
}
