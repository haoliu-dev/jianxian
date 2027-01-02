import type { EventBus } from '../core/events';
import { DB } from '../data/registry';
import type { Input } from '../input/input';
import type { Sim } from '../sim/sim';
import type { ClassId } from '../data/types/common';
import { withKeys } from './glyph';
interface Hint { id: string; text: () => string; ok?: () => boolean; max?: number; /** 不止讲一次，seen 里记讲过几回 */ many?: boolean }
/** 手指操作时的说法：屏小又正打着，每句十来个字 */
const BRIEF: Record<string, string | ((c: ClassId) => string)> = {
  move: '左手按在哪，都能推着走', use: '走近了，点{interact}', attack: '按住{primary}，会自己找敌人', aim: (c) => `按住${c === 'sword' ? '{core}' : '{ultimate}'}拖动，可以瞄准`, elite: '精英：先看血条下的词缀',
  dodge: (c) => (c === 'monk' ? '亮圈要落招，{core}能顶' : '亮圈要落招，快{dodge}'), potion: '血少了，点{potion}', ultimate: '能量满了，放{ultimate}', shatter: '碎符！先冻住，再用火打', vajra: '金身把挨的打还了回去', ward: '护体自动替你挡了一下',
  might: (c) => ({ sword: '剑势涨了，换着键打更快', talisman: '符阵涨了，先冻再换键打', monk: '战意涨了，敌人越多越高' })[c], riposte: '识破！快放{core}或{ultimate}', wear: '有更强的，点右上卡片', skills: '学到新招，{bag}里能看', six: '本命点亮一重，自动生效', quest: '跟着金圈走，迷路点{guide}',
};
/** 不急的，手机上等打完再讲 */
const CALM = new Set(['quest', 'wear', 'skills', 'six', 'use', 'aim']);
/** 识破的长句讲过几回后，只剩两个字 */
const SHORT = 3;
const KEY = 'jinxiaolu.hints';
/** 情境教程：碰到什么讲什么，每条只出现一次，做到了就收。不打断操作。 */
export class Tutorial {
  enabled = true; /** 头目战中，或升级说明正亮着：提示先让位，正讲的那条放回队首，随后再讲 */ hold = false; /** 有人在说话：正讲的照讲，新的先不开口 */ later = false; private seen: Record<string, number> = {}; private cur: Hint | null = null; private t = 0; private wait = 1.5; private queue: Hint[] = []; private done = new Set<string>(); private moved = 0; private lx = 0; private lz = 0;
  constructor(private e: HTMLElement, bus: EventBus, private input: Input, private sim: () => Sim) {
    try { this.seen = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number>; } catch { /* 读不到就从头教 */ } const pad = (): boolean => input.device === 'pad', D = (k: string) => () => this.done.has(k); const use = (): void => { this.done.add('use'); };
    bus.on('skill:cast', (e) => { if (e.kind !== 'player') return; this.done.add('cast'); if (input.device === 'touch') this.push({ id: 'aim', text: () => '按住技能键拖动，可以瞄准', max: 6 }); const c = DB.skills.get(e.skill)?.category; if (c === 'core') this.done.add('core'); if (c === 'ultimate') this.done.add('ult'); }); bus.on('player:dodge', () => { this.done.add('dodge'); }); bus.on('player:potion', () => { this.done.add('potion'); }); bus.on('player:momentum', (e) => { if (e.filled) this.push({ id: 'ultimate', text: () => '能量满了。{ultimate} 放绝技', ok: D('ult'), max: 10 }); }); bus.on('ui:panel', (e) => { if (e.open) this.done.add('ui:' + e.panel); }); bus.on('object:interact', use); bus.on('shrine:use', use); bus.on('chest:open', use);
    bus.on('actor:aggro', (e) => { this.push({ id: 'attack', text: () => `${pad() ? '{primary}' : '左键'} 普攻，{core} 战技。打中攒能量，满了放绝技`, ok: D('core'), max: 12 }); if (e.tier === 'blue' || e.tier === 'gold') this.push({ id: 'elite', text: () => '有名字的精英：先看血条下的词缀，再动手。必掉好东西', max: 8 }); });
    bus.on('telegraph', (e) => { const p = this.sim().player; if (Math.hypot(e.x - p.x, e.z - p.z) < 7) this.push({ id: 'dodge', text: () => (this.sim().hero.cls === 'monk' ? '地上亮圈是落点。{core} 开金身硬扛，{dodge} 撞出去' : '地上亮圈是落点，血红双圈最要命。{dodge} 闪开，途中不受伤'), ok: D('dodge'), max: 8 }); }); bus.on('player:hurt', () => { const p = this.sim().player; if (p.life / p.maxLife < 0.45) this.push({ id: 'potion', text: () => '{potion} 服丹回血。多杀敌，丹药自会回充', ok: D('potion'), max: 8 }); });
    bus.on('fx', (e) => { if (e.id === 'hex_burst') this.push({ id: 'shatter', text: () => '碎符！先用 {core} 冻住，再用火去打：疼得多，还溅到旁边', max: 8 }); if (e.id === 'vajra') this.push({ id: 'vajra', text: () => '金身把挨的打整笔还了回去。敌人打得越重，还得越重', max: 8 }); if (e.id.startsWith('ward_')) this.push({ id: 'ward', text: () => '护体替你挡了一下，不用按。血条旁小盾亮着就是歇好了', max: 8 }); });
    bus.on('fx', (e) => { if (e.id === 'might_up') this.push({ id: 'might', text: () => ({ sword: '剑势涨了，越高伤害越重。换着键打涨得快，停手才掉', talisman: '符阵涨了，越高伤害越重。先冻住再换着键打，涨得快', monk: '战意涨了，越高伤害越重。敌人越多涨得越高，离开才掉' })[this.sim().hero.cls], max: 10 }); });
    bus.on('fx', (e) => { if (e.id !== 'riposte_ready') return; const n = this.seen.riposte ?? 0; if (n >= SHORT) { if (!this.cur) this.push({ id: 'riposte', text: () => '识破！', max: 0.9, many: true }); } else this.push({ id: 'riposte', text: () => '识破！剑势立时满，下一招必定暴击：{core} 或绝技最疼', max: 4, many: true }); this.first('riposte'); if (this.cur && this.cur.id !== 'riposte' && this.queue[0]?.id === 'riposte') { this.queue.splice(1, 0, this.cur); this.cur = null; this.wait = 0; /* 剑只亮两秒，正讲的先让一让 */ } }); bus.on('drop:pickup', (e) => { if (e.kind === 'item' && e.upgrade) this.push({ id: 'wear', text: () => '战利品会自己飞进行囊。{wear} 换上更强的，{bag} 打开行囊细看', max: 12 }); }); bus.on('player:level', (e) => { if (e.unlockedSkills.length) this.push({ id: 'skills', text: () => '学到新招。{skills} 功法里一页看完四招', ok: D('ui:skills'), max: 9 }); if (e.unlockedSix.length) this.push({ id: 'six', text: () => '本命点亮了一重，自动生效，不用选', max: 8 }); });
    bus.on('quest:update', (e) => { if (e.state === 'started') this.push({ id: 'quest', text: () => '跟着金圈标记走。迷路就按下 {guide}，照亮去路', ok: D('guide'), max: 9 }); });
  }
  private brief(q: Hint): string { const l = q.text(), b = l.length < 6 ? l : BRIEF[q.id]; return typeof b === 'function' ? b(this.sim().hero.cls) : (b ?? l); }
  did(k: string): void { this.done.add(k); }
  private push(h: Hint): void { if (!this.enabled || this.sim().world.quiet || (this.seen[h.id] && !h.many) || this.cur?.id === h.id || this.queue.some((q) => q.id === h.id)) return; this.queue.push(h); }
  /** 刚发生的先讲 */
  private first(id: string): void { const i = this.queue.findIndex((q) => q.id === id); if (i > 0) this.queue.unshift(...this.queue.splice(i, 1)); }
  update(dt: number): void {
    const s = this.sim(), p = s.player; this.moved += Math.min(1, Math.hypot(p.x - this.lx, p.z - this.lz)); this.lx = p.x; this.lz = p.z; if (!this.enabled) { if (this.cur) this.end(); return; }
    this.push({ id: 'move', text: () => (this.input.device === 'pad' ? '{move} 行走' : this.input.wasd ? '{up}{left}{down}{right} 行走，鼠标瞄准' : '左键点地行走，按住不放便一直走'), ok: () => this.moved > 8, max: 14 });
     const n = s.atHand(); if (n) this.push({ id: 'use', text: () => '{interact} 与眼前之物打交道', ok: () => this.done.has('use'), max: 7 });
    if (this.hold || s.might.formT > 0) { // 变身那几秒什么都不讲
       if (this.cur) { this.queue.unshift(this.cur); this.cur = null; this.wait = 0.6; this.e.classList.remove('on'); } return; }
    const touch = this.input.device === 'touch', busy = touch && s.combatT > 0; if (this.cur && busy && CALM.has(this.cur.id)) { this.queue.unshift(this.cur); this.cur = null; this.wait = 0.6; this.e.classList.remove('on'); }
    if (this.cur) { this.t += dt; if ((this.cur.ok?.() && this.t > 1.2) || this.t > (this.cur.max ?? 9)) this.end(); return; } if ((this.wait -= dt) > 0 || this.later) return; const i = busy ? this.queue.findIndex((x) => !CALM.has(x.id)) : 0, q = i < 0 ? undefined : this.queue.splice(i, 1)[0]; if (!q || q.ok?.()) { if (q) this.mark(q.id); return; } this.cur = q; this.t = 0; this.e.innerHTML = `<p>${withKeys(touch ? this.brief(q) : q.text())}</p>`; this.e.classList.add('on');
  }
  private mark(id: string): void { this.seen[id] = (this.seen[id] ?? 0) + 1; try { localStorage.setItem(KEY, JSON.stringify(this.seen)); } catch { /* 存不下就下次再教 */ } }
  private end(): void { if (this.cur) this.mark(this.cur.id); this.cur = null; this.wait = 1.6; this.e.classList.remove('on'); }
  reset(): void { this.seen = {}; try { localStorage.removeItem(KEY); } catch { /* 无妨 */ } }
}
