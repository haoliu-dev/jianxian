import type { EventBus } from '../core/events';
import { DB } from '../data/registry';
import { resourceInfo } from '../sim/hero';
import type { Input } from '../input/input';
import type { Sim } from '../sim/sim';
import { withKeys } from './glyph';
interface Hint { id: string; text: () => string; ok?: () => boolean; max?: number }
const KEY = 'jinxiaolu.hints';
/** 情境教程：碰到什么讲什么，每条只出现一次，做到了就收。不打断操作。 */
export class Tutorial {
  enabled = true; /** 头目战中，或升级说明正亮着：提示先让位，正讲的那条放回队首，随后再讲 */ hold = false; /** 有人在说话：正讲的照讲，新的先不开口 */ later = false; private seen: Record<string, 1> = {}; private cur: Hint | null = null; private t = 0; private wait = 1.5; private queue: Hint[] = []; private done = new Set<string>(); private moved = 0; private lx = 0; private lz = 0;
  constructor(private e: HTMLElement, bus: EventBus, private input: Input, private sim: () => Sim) {
    try { this.seen = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, 1>; } catch { /* 读不到就从头教 */ } const pad = (): boolean => input.device === 'pad', D = (k: string) => () => this.done.has(k); const use = (): void => { this.done.add('use'); };
    bus.on('skill:cast', (e) => { if (e.kind !== 'player') return; if (e.auto) { this.push({ id: 'guardauto', text: () => (this.sim().hero.cls === 'sword' ? '挨打时移形会自动闪开，长按 {guard} 可关。自己掐准了闪才算识破' : '护身挨打时会自动放，长按 {guard} 可关。要顶住重招，得提前自己按'), max: 11 }); this.first('guardauto'); return; } this.done.add('cast'); if (DB.skills.get(e.skill)?.category === 'core') this.done.add('core'); if (DB.skills.get(e.skill)?.category === 'ultimate') this.done.add('ult'); }); bus.on('player:dodge', () => { this.done.add('dodge'); }); bus.on('player:potion', () => { this.done.add('potion'); }); bus.on('player:momentum', (e) => { if (e.filled) this.push({ id: 'ultimate', text: () => '势已满。{ultimate} 放绝技清场', ok: D('ult'), max: 10 }); }); bus.on('ui:panel', (e) => { if (e.open) this.done.add('ui:' + e.panel); }); bus.on('object:interact', use); bus.on('shrine:use', use); bus.on('chest:open', use);
    bus.on('actor:aggro', (e) => { this.push({ id: 'attack', text: () => (pad() ? '{primary} 普攻攒资源；{core} 范围攻击花资源' : input.wasd ? '左键普攻攒资源；{core} 范围攻击花资源' : '左键点敌人攒资源；{core} 范围攻击花资源'), ok: D('core'), max: 12 }); if (e.tier === 'blue' || e.tier === 'gold') this.push({ id: 'elite', text: () => '有名字的精英：先看血条下的词缀，再动手。必掉好东西', max: 8 }); });
    bus.on('telegraph', (e) => { const p = this.sim().player; if (Math.hypot(e.x - p.x, e.z - p.z) < 7) this.push({ id: 'dodge', text: () => '地上亮圈是落点，血红双圈最要命。{dodge} 闪避，途中不受伤', ok: D('dodge'), max: 8 }); }); bus.on('player:hurt', () => { const p = this.sim().player; if (p.life / p.maxLife < 0.45) this.push({ id: 'potion', text: () => '{potion} 服丹回血。多杀敌，丹药自会回充', ok: D('potion'), max: 8 }); });
    bus.on('fx', (e) => { if (e.id !== 'riposte_ready') return; this.push({ id: 'riposte', text: () => '识破！剑势已满，趁剑亮着出招必定暴击：{core} 或绝技最疼', max: 8 }); this.first('riposte'); if (this.cur && this.cur.id !== 'riposte' && this.queue[0]?.id === 'riposte') { this.queue.splice(1, 0, this.cur); this.cur = null; this.wait = 0; /* 剑只亮两秒，正讲的先让一让 */ } }); bus.on('fx', (e) => { if (e.id !== 'mo_slip') return; this.push({ id: 'slip', text: () => '让得好！躲开红圈后 20 秒内，金刚震都带护盾', max: 8 }); this.first('slip'); }); bus.on('drop:pickup', (e) => { if (e.kind === 'item' && e.upgrade) this.push({ id: 'wear', text: () => '战利品会自己飞进行囊。{wear} 换上更强的，{bag} 打开行囊细看', max: 12 }); }); bus.on('player:level', (e) => { if (e.unlockedSkills.length) this.push({ id: 'skills', text: () => '学到新招。同一个键上有两招时，{skills} 功法里可随时切换', ok: D('ui:skills'), max: 12 }); if (e.unlockedRunes.length) this.push({ id: 'runes', text: () => '符纹会改变招式的用法，头一枚已替你附上。{skills} 里可随时更换', max: 10 }); });
    bus.on('quest:update', (e) => { if (e.state === 'started') this.push({ id: 'quest', text: () => '跟着金圈标记走。迷路就按下 {guide}，照亮去路', ok: D('guide'), max: 9 }); });
  }
  did(k: string): void { this.done.add(k); }
  private push(h: Hint): void { if (!this.enabled || this.sim().world.quiet || this.seen[h.id] || this.cur?.id === h.id || this.queue.some((q) => q.id === h.id)) return; this.queue.push(h); }
  /** 刚发生的先讲 */
  private first(id: string): void { const i = this.queue.findIndex((q) => q.id === id); if (i > 0) this.queue.unshift(...this.queue.splice(i, 1)); }
  update(dt: number): void {
    const s = this.sim(), p = s.player; this.moved += Math.min(1, Math.hypot(p.x - this.lx, p.z - this.lz)); this.lx = p.x; this.lz = p.z; if (!this.enabled) { if (this.cur) this.end(); return; }
    this.push({ id: 'move', text: () => (this.input.device === 'pad' ? '{move} 行走' : this.input.wasd ? '{up}{left}{down}{right} 行走，鼠标瞄准' : '左键点地行走，按住不放便一直走'), ok: () => this.moved > 8, max: 14 }); const h = s.hero; if (p.resource > 60 && this.done.has('cast') && !this.done.has('core') && s.combatT > 0) this.push({ id: 'core', text: () => `${resourceInfo(h.cls).name}够了，{core} 放范围攻击`, ok: () => this.done.has('core'), max: 9 });
     const n = s.atHand(); if (n) this.push({ id: 'use', text: () => '{interact} 与眼前之物打交道', ok: () => this.done.has('use'), max: 7 });
    if (this.hold) { if (this.cur) { this.queue.unshift(this.cur); this.cur = null; this.wait = 0.6; this.e.classList.remove('on'); } return; }
    if (this.cur) { this.t += dt; if ((this.cur.ok?.() && this.t > 1.2) || this.t > (this.cur.max ?? 9)) this.end(); return; } if ((this.wait -= dt) > 0 || this.later) return; const q = this.queue.shift(); if (!q || q.ok?.()) { if (q) this.mark(q.id); return; } this.cur = q; this.t = 0; this.e.innerHTML = `<p>${withKeys(q.text())}</p>`; this.e.classList.add('on');
  }
  private mark(id: string): void { this.seen[id] = 1; try { localStorage.setItem(KEY, JSON.stringify(this.seen)); } catch { /* 存不下就下次再教 */ } }
  private end(): void { if (this.cur) this.mark(this.cur.id); this.cur = null; this.wait = 1.6; this.e.classList.remove('on'); }
  reset(): void { this.seen = {}; try { localStorage.removeItem(KEY); } catch { /* 无妨 */ } }
}
