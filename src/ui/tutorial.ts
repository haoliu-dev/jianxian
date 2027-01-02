import type { EventBus } from '../core/events';
import { DB } from '../data/registry';
import type { Input } from '../input/input';
import type { Sim } from '../sim/sim';
import { ENERGY } from '../data/curves';
import { SLOT } from '../sim/hero';
import { FORMS } from '../sim/might';
import type { ClassId } from '../data/types/common';
import { withKeys } from './glyph';
interface Hint { id: string; text: () => string; ok?: () => boolean; max?: number; /** 不止讲一次，seen 里记讲过几回 */ many?: boolean }
/** 手指操作时的说法：屏小又正打着，每句十来个字 */
const BRIEF: Record<string, string | ((c: ClassId) => string)> = {
  move: '左手按在哪，都能推着走', use: '走近了，点{interact}', attack: (c) => ({ sword: '按住{primary}连打，{core}放剑气', talisman: '按住{primary}连打，{core}冻敌人', monk: '按住{primary}连打，{core}能硬扛' })[c], aim: (c) => `按住${c === 'sword' ? '{core}' : '{ultimate}'}拖动，可以瞄准`, elite: '精英：先看血条下的词缀',
  dodge: (c) => (c === 'monk' ? '亮圈要落招，{core}能顶' : '亮圈要落招，快{dodge}'), potion: '血少了，点{potion}', ultimate: (c) => (c === 'talisman' ? '能量满了，先冻住再放{ultimate}' : '能量满了，放{ultimate}'), shatter: '碎符！先冻住，再用火打', vajra: '金身把挨的打还了回去', ward: '护体自动替你挡了一下',
  form_on: (c) => `化境·${FORMS[c]?.name ?? ''}：四招变强，放开打`, form_open: () => '化境开了，外圈已满，打中就变身', form: (c) => `化境收了，回气后靠${FEAT[c]}再攒`,
  might: (c) => ({ sword: '剑势涨了，换着键打更快', talisman: '符阵涨了，先冻再换键打', monk: '战意涨了，换着键打才到顶' })[c], riposte: '识破！快放{core}或{ultimate}', scroll: '更高的灵卷自己附上', charm: '改一个键的打法，点右上卡片', skills: '学到新招，{bag}里能看', six: '本命点亮一重，自动生效', quest: '跟着金圈走，迷路点{guide}',
};
/** 开打第一句：本派左右两键各管什么 */
const FIRST: Record<ClassId, string> = { sword: '出剑，{core} 放剑气', talisman: '扔火符，{core} 冻住身边敌人', monk: '出拳，{core} 开金身硬扛' };
/** 各派最能注外圈的那一手 */
export const FEAT: Record<ClassId, string> = { sword: '识破后接战技', talisman: '冻住就放绝技', monk: '金身挨够再按一次' };
/** 不急的，打完再讲 */
const CALM = new Set(['quest', 'scroll', 'charm', 'skills', 'six', 'use', 'aim']);
/** 先讲谁：数小的先。四个键排在最前，指路在后；没写的算 5 */
const ORDER: Record<string, number> = { riposte: 0, potion: 1, attack: 1, dodge: 2, ultimate: 3, move: 4, quest: 6, aim: 7, skills: 8, six: 8, wear: 8, use: 8 }, rank = (h: Hint): number => ORDER[h.id] ?? 5;
/** 累计露面这么久就算讲过，被打断也不从头再来 */
export const ENOUGH = 3;
/** 露面不到这么久，等于没讲 */
const GLANCE = 1;
/** 一直没遇上红圈、能量也没满，打了这么久就主动讲 */
const TELL = { dodge: 10, ultimate: 12 };
/** 四个键没讲之前，指路先等这么久 */
const GUIDE_AFTER = 20;
/** 识破的长句讲过几回后，只剩两个字 */
const SHORT = 3;
const KEY = 'jinxiaolu.hints';
/** 情境教程：碰到什么讲什么，每条只出现一次，做到了就收。不打断操作。 */
export class Tutorial {
  enabled = true; /** 头目战中，或升级说明正亮着：提示先让位，讲过的时间记着，随后接着讲 */ hold = false; /** 只是升级说明、台词、地名亮着：正讲的那句讲满三秒再让 */ soft = false; /** 第一次变身，当场要说的那句 */ private debut: Hint | null = null; /** 这一局已经露过面的：同一句不讲第二遍 */ private told = new Set<string>(); /** 有人在说话：正讲的照讲，新的先不开口 */ later = false; private seen: Record<string, number> = {}; private cur: Hint | null = null; private t = 0; private wait = 1.5; private queue: Hint[] = []; private done = new Set<string>(); private moved = 0; private lx = 0; private lz = 0; /** 每条已经露面几秒 */ private shown = new Map<string, number>(); /** 打了几秒、学会绝技后打了几秒、没打架几秒 */ private fought = 0; private armed = 0; private idle = 0;
  constructor(private e: HTMLElement, bus: EventBus, private input: Input, private sim: () => Sim) {
    try { this.seen = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number>; } catch { /* 读不到就从头教 */ } const pad = (): boolean => input.device === 'pad', D = (k: string) => () => this.done.has(k); const use = (): void => { this.done.add('use'); };
    bus.on('skill:cast', (e) => { if (e.kind !== 'player') return; this.done.add('cast'); if (input.device === 'touch') this.push({ id: 'aim', text: () => '按住技能键拖动，可以瞄准', max: 6 }); const c = DB.skills.get(e.skill)?.category; if (c === 'core') this.done.add('core'); if (c === 'ultimate') this.done.add('ult'); }); bus.on('player:dodge', () => { this.done.add('dodge'); }); bus.on('player:potion', () => { this.done.add('potion'); }); this.keys = { dodge: { id: 'dodge', text: () => ({ sword: '见亮圈就 {dodge} 闪开，途中不受伤', talisman: '被围就 {dodge} 瞬移：留下的符把小怪拽成一团定住，{core} 连它们一起冻', monk: '见亮圈：{core} 硬扛，{dodge} 撞出去' })[this.sim().hero.cls], ok: D('dodge'), max: 6 }, ultimate: { id: 'ultimate', text: () => (this.sim().hero.cls === 'talisman' ? `${this.full ? '能量满了' : '打中攒能量，满了'}先 {core} 冻住，再 {ultimate} 放绝技` : this.full ? '能量满了，{ultimate} 放绝技' : '打中攒能量，满了按 {ultimate} 放绝技'), ok: D('ult'), max: 6 } }; bus.on('ui:panel', (e) => { if (e.open) this.done.add('ui:' + e.panel); }); bus.on('object:interact', use); bus.on('shrine:use', use); bus.on('chest:open', use);
    bus.on('actor:aggro', (e) => { this.push({ id: 'attack', text: () => `${pad() ? '{primary}' : '左键'} ${FIRST[this.sim().hero.cls]}`, ok: D('core'), max: 6 }); if (e.tier === 'blue' || e.tier === 'gold') this.push({ id: 'elite', text: () => '精英：先看血条下的词缀。必掉好东西', max: 8 }); });
    bus.on('telegraph', (e) => { const p = this.sim().player; if (Math.hypot(e.x - p.x, e.z - p.z) < 7) this.push(this.keys.dodge); }); bus.on('player:hurt', () => { const p = this.sim().player; if (p.life / p.maxLife < 0.45) this.push({ id: 'potion', text: () => '{potion} 服丹回血，多杀敌会回充', ok: D('potion'), max: 8 }); });
    bus.on('fx', (e) => { if (e.id === 'hex_burst') this.push({ id: 'shatter', text: () => '碎符！先 {core} 冻住，再用火打，疼得多', max: 8 }); if (e.id === 'vajra') this.push({ id: 'vajra', text: () => '金身把挨的打还了回去，挨得越重还得越重', max: 8 }); if (e.id.startsWith('ward_')) this.push({ id: 'ward', text: () => '护体自动替你挡了一下，不用按', max: 8 }); });
    bus.on('fx', (e) => { if (e.id === 'might_up') this.push({ id: 'might', text: () => ({ sword: '剑势涨了，伤害更重。换着键打涨得快', talisman: '符阵涨了，伤害更重。先冻住再打涨得快', monk: '战意涨了，伤害更重。人多涨得快，换键打才到顶' })[this.sim().hero.cls], max: 10 }); });
    bus.on('fx', (e) => { if (e.id !== 'riposte_ready') return; const n = this.seen.riposte ?? 0; if (n >= SHORT) { if (!this.cur) this.push({ id: 'riposte', text: () => '识破！', max: 0.9, many: true }); } else this.push({ id: 'riposte', text: () => '识破！下一招必定暴击，快放 {core}', max: 4, many: true }); if (this.cur && this.cur.id !== 'riposte' && this.queue.some((q) => q.id === 'riposte')) { this.pause(); this.wait = 0; /* 剑只亮两秒，正讲的先让一让 */ } }); bus.on('drop:pickup', (e) => { if (e.kind === 'scroll' && e.up) this.push({ id: 'scroll', text: () => '更高的灵卷自己附上，{bag} 看人物', ok: D('ui:char'), max: 8 }); if (e.kind === 'charm') this.push({ id: 'charm', text: () => '特效卷改一个键的打法，{wear} 当场换上', max: 9 }); }); bus.on('player:level', (e) => { if (e.unlockedSkills.length) this.push({ id: 'skills', text: () => '学到新招，{skills} 功法里看', ok: D('ui:skills'), max: 9 }); if (e.unlockedSix.length) this.push({ id: 'six', text: () => '本命点亮了一重，自动生效', max: 8 }); });
    bus.on('fx', (e) => { if (e.id === 'form_open') this.push({ id: 'form_open', text: () => `化境开了，头一圈送满，打中跟前的怪就变身；往后靠${FEAT[this.sim().hero.cls]}注`, max: 9 }); });
    bus.on('player:form', (e) => { if (e.on) { if (this.enabled && !this.sim().world.quiet && !this.seen.form_on) this.debut = { id: 'form_on', text: () => `化境·${e.name}：四招全变强，放开打`, max: 5 }; return; } this.debut = null; if ( this.sim().player.dead) return; /* 解锁那句还没轮到就已经变过身了：并成这一句 */ if (this.queue.some((q) => q.id === 'form_open')) { this.queue = this.queue.filter((q) => q.id !== 'form_open'); this.mark('form_open'); } this.push({ id: 'form', text: () => `方才是化境·${e.name}。气势回二级，回气后靠${FEAT[this.sim().hero.cls]}再攒`, max: 9 }); });
    bus.on('quest:update', (e) => { if (e.state === 'started') this.push({ id: 'quest', text: () => '跟着金圈走，迷路按 {guide}', ok: D('guide'), max: 9 }); });
  }
  private brief(q: Hint): string { const l = q.text(), b = l.length < 6 ? l : BRIEF[q.id]; return typeof b === 'function' ? b(this.sim().hero.cls) : (b ?? l); }
  did(k: string): void { this.done.add(k); }
  private push(h: Hint): void { if (!this.enabled || this.sim().world.quiet || ((this.seen[h.id] || this.told.has(h.id)) && !h.many) || this.cur?.id === h.id || this.queue.some((q) => q.id === h.id)) return; this.queue.push(h); }
  /** 闪避与绝技两课：碰上了就讲，久没碰上也讲 */
  private keys!: { dodge: Hint; ultimate: Hint };
  private get full(): boolean { return this.sim().hero.momentum >= ENERGY.max; }
  /** 让位：露面够久的算讲过，没够的下一局再讲；一闪就没了的才放回去。转瞬即过的(识破)不留到以后 */
  private pause(wait = 0.6): void { const c = this.cur; if (!c) return; this.shown.set(c.id, this.t); if (this.t >= (c.many ? 0.5 : ENOUGH)) this.mark(c.id); else if (!c.many && this.t < GLANCE) { this.told.delete(c.id); this.queue.unshift(c); } this.cur = null; this.wait = wait; this.e.classList.remove('on'); }
  /** 下一条讲谁：打着的时候只讲打得上的，四个键在前 */
  private next(busy: boolean): Hint | undefined { let b = -1; this.queue.forEach((q, i) => { if (busy && CALM.has(q.id) || q.id === 'quest' && !this.seen.attack && !this.done.has('guide') && this.idle < GUIDE_AFTER) return; if (b < 0 || rank(q) < rank(this.queue[b]!)) b = i; }); return b < 0 ? undefined : this.queue.splice(b, 1)[0]; }
  /** 该主动讲的键 */
  private lessons(dt: number, busy: boolean): void {
    const h = this.sim().hero, u = !!h.slots[SLOT.ultimate]; if (!busy) { this.idle += dt; return; } this.idle = 0; this.fought += dt; if (u) this.armed += dt;
    if (this.seen.attack && this.fought > TELL.dodge && h.slots[SLOT.mobility]) this.push(this.keys.dodge); if (u && (this.full || this.armed > TELL.ultimate)) this.push(this.keys.ultimate);
  }
  update(dt: number): void {
    const s = this.sim(), p = s.player, touch = this.input.device === 'touch', busy = s.combatT > 0; this.moved += Math.min(1, Math.hypot(p.x - this.lx, p.z - this.lz)); this.lx = p.x; this.lz = p.z; if (!this.enabled) { if (this.cur) this.end(); return; } this.lessons(dt, busy);
    this.push({ id: 'move', text: () => (this.input.device === 'pad' ? '{move} 行走' : this.input.wasd ? '{up}{left}{down}{right} 行走，鼠标瞄准' : '左键点地行走，按住不放便一直走'), ok: () => this.moved > 8, max: 14 });
     const n = s.atHand(); if (n) this.push({ id: 'use', text: () => '{interact} 与眼前之物打交道', ok: () => this.done.has('use'), max: 7 });
    if (s.might.formT > 0 && (this.soft || !this.hold)) { if (this.debut) { this.pause(); this.say(this.debut, touch); this.debut = null; } if (this.cur?.id === 'form_on') { if ((this.t += dt) > 5) this.end(); return; } }
    if ((this.hold && !(this.soft && this.cur && this.t < ENOUGH)) || s.might.formT > 0) { /* 变身那几秒别的都不讲 */ this.pause(); this.queue = this.queue.filter((q) => !q.many); return; }
    if (this.cur && busy && (CALM.has(this.cur.id) || (rank(this.cur) > 3 && (this.t < GLANCE || this.t >= ENOUGH) && this.queue.some((q) => rank(q) <= 3)))) this.pause();
    if (this.cur) { this.t += dt; if ((this.cur.ok?.() && this.t > 1.2) || this.t > (this.cur.max ?? 9)) this.end(); return; }
    if ((this.wait -= dt) > 0 || this.later) return; const q = this.next(busy); if (!q) return; if (q.ok?.()) { this.mark(q.id); return; }
    this.say(q, touch);
  }
  private say(q: Hint, touch: boolean): void { this.cur = q; if (!q.many) this.told.add(q.id); this.t = this.shown.get(q.id) ?? 0; this.e.innerHTML = `<p>${withKeys(touch ? this.brief(q) : q.text())}</p>`; this.e.classList.add('on'); }
  private mark(id: string): void { this.seen[id] = (this.seen[id] ?? 0) + 1; try { localStorage.setItem(KEY, JSON.stringify(this.seen)); } catch { /* 存不下就下次再教 */ } }
  private end(): void { if (this.cur) this.mark(this.cur.id); this.cur = null; this.wait = 1.6; this.e.classList.remove('on'); }
  reset(): void { this.seen = {}; this.shown.clear(); this.told.clear(); this.debut = null; this.done.clear(); this.fought = this.armed = 0; try { localStorage.removeItem(KEY); } catch { /* 无妨 */ } }
}
