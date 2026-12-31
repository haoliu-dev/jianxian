import type { CaseDef, ClueDef } from '../../data/types';
import { DB } from '../../data/registry';
import { clamp, hyp } from '../../core/math';
import type { Actor } from '../actor';
import { rollItem } from '../itemgen';
import { spawnDrop } from '../loot';
import type { Sim, WorldObject } from '../sim';
import type { CaseView, Verdict } from '../world_api';
import { addObject, removeObjects } from './spawn';
import type { World } from './world';

/** 胸口的火：离线索多远开始亮、多近亮到头、多近自己拾起。 */
export const HEAT = { far: 14, near: 4, take: 2.8 };
/** 已删的支线：做到一半的旧档按此折成余烬，再乘 1+等级/12。油纸衣并进谜案，不折。 */
const RETIRED: Record<string, number> = { s_lamp: 12, s_nail: 12, s_toad: 12, s_coffin: 12, s_coat: 0, s_wei: 0, s_extra: 25 };
interface Lead { o: WorldObject; k: CaseDef; c: ClueDef }

/**
 * 谜案：线索散在野外、镇上与小头目身上，任意次序拾得；三条齐了由玩家指认，指对放小绘卷，再与当事人说开，结案给仙器。
 * 进度全在 hero.seen：clue:<案>:<线索>、case:<案>（指对）、done:<案>（结案）。
 */
export class Cases {
  private objs: Lead[] = []; private near = 0; private after = '';
  constructor(private w: World) {}
  private get sim(): Sim { return this.w.sim; }
  has(k: CaseDef, c: ClueDef): boolean { return !!this.sim.hero.seen[`clue:${k.id}:${c.id}`]; }
  view(k: CaseDef): CaseView { const seen = this.sim.hero.seen, found = k.clues.filter((c) => this.has(k, c)).map((c) => c.id); return { def: k, found, state: seen['done:' + k.id] ? 'closed' : seen['case:' + k.id] ? 'named' : found.length >= k.clues.length ? 'ready' : 'open' }; }
  list(): CaseView[] { return [...DB.cases.values()].map((k) => this.view(k)).filter((v) => v.found.length > 0 || !!this.sim.hero.seen['open:' + v.def.id]); }
  /** 听见一句话，知道有这桩案子。没去找的人主线照走。 */
  hear(dialogue: string): void { for (const k of DB.cases.values()) if (k.opens === dialogue && !this.sim.hero.seen['open:' + k.id]) { this.sim.hero.seen['open:' + k.id] = true; this.sim.bus.emit('notice', { text: `谜案「${k.name}」　去岔路上找线索`, tone: 'good' }); } }
  leads(area: string): number { let n = 0; for (const k of DB.cases.values()) for (const c of k.clues) if (c.area === area && !this.has(k, c)) n++; return n; }
  /** 进区：旧档补账，摆好还没拾的线索。留存的现场里物件已在，只重新认领。 */
  enter(): void {
    this.migrate(); this.objs = []; this.near = 0; const s = this.sim, here = s.map.def.id; if (s.map.def.kind === 'rift' || this.w.home.night) return; for (const k of DB.cases.values()) if (s.hero.seen['owe:' + k.id]) s.after(0.6, () => { if (s.hero.seen['owe:' + k.id]) this.pay(k); });
    for (const k of DB.cases.values()) for (const c of k.clues) {
      if (c.area !== here || !c.at) continue; const data = `c:${k.id}:${c.id}`; let o = s.objects.find((q) => q.data === data); if (this.has(k, c)) { if (o) removeObjects(s, [o]); continue; }
      if (!o) { const p = typeof c.at === 'object' ? s.map.grid.nearest(c.at.x, c.at.z, 0.6, 8) ?? c.at : this.w.q.spotsFor(c.at, 1, 'clue:' + c.id)[0]!, f = this.w.foothold(p.x, p.z) ?? p; o = addObject(s, { kind: 'custom', def: c.prop ?? 'quest_mark', x: f.x, z: f.z, radius: 0.7, label: c.label, data }); }
      this.objs.push({ o, k, c });
    }
  }
  private spot(): { d: number; e: Lead } | null { const P = this.sim.player; let b: { d: number; e: Lead } | null = null; for (const e of this.objs) { const d = hyp(e.o.x - P.x, e.o.z - P.z); if (!b || d < b.d) b = { d, e }; } return b; }
  /** 0..1：离最近一条线索有多近。 */
  heat(): number { const b = this.spot(); return b ? clamp((HEAT.far - b.d) / (HEAT.far - HEAT.near), 0, 1) : 0; }
  tick(): void {
    const b = this.spot(); if (!b) return; const { o } = b.e; if (b.d <= HEAT.near && this.near !== o.id) { this.near = o.id; this.sim.bus.emit('clue:near', { x: o.x, z: o.z }); } else if (b.d > HEAT.far) this.near = 0;
    if (b.d < HEAT.take) this.find(b.e.k, b.e.c, o);
  }
  use(o: WorldObject): boolean { const e = this.objs.find((q) => q.o === o); if (e) this.find(e.k, e.c, o); return o.data.startsWith('c:'); }
  /** 小头目倒下：身上的线索必得。 */
  drop(voice: string, a: Actor): void { for (const k of DB.cases.values()) for (const c of k.clues) if (c.drop === voice && !this.has(k, c)) this.find(k, c, a); }
  private find(k: CaseDef, c: ClueDef, at: { x: number; z: number }): void {
    const s = this.sim, e = this.objs.find((q) => q.c === c); s.hero.seen[`clue:${k.id}:${c.id}`] = true; if (e) { removeObjects(s, [e.o]); this.objs = this.objs.filter((q) => q !== e); }
    s.bus.emit('fx', { id: 'quest_pick', x: at.x, z: at.z, y: 0.8, dir: 0, scale: 1.4, actor: s.player.id }); s.bus.emit('sfx', { id: 'quest_touch', x: at.x, z: at.z }); this.w.voice('narrator', '', c.text);
    const n = this.view(k).found.length, total = k.clues.length; s.bus.emit('clue:found', { case: k.id, clue: c.id, text: c.text, art: c.art, n, total }); s.bus.emit('notice', { text: n < total ? `谜案「${k.name}」　线索 ${n} / ${total}` : `线索齐了，去镇上问${DB.npcs.get(k.subject)?.name ?? ''}`, tone: 'good' });
  }
  /** 指认。指错只换来当事人一句，可以再指。 */
  accuse(id: string, option: string): Verdict {
    const k = DB.cases.get(id), o = k?.options.find((x) => x.id === option), s = this.sim, P = s.player; if (!k || !o || this.view(k).state !== 'ready') return { right: false, who: '', text: '', scroll: null };
    if (o.id !== k.answer) return { right: false, who: k.subject, text: o.reply ?? '', scroll: null };
    s.hero.seen['case:' + id] = true; if (s.actors.some((a) => a.defId === k.subject && a.kind === 'npc' && hyp(a.x - P.x, a.z - P.z) < 6)) this.after = k.scroll; s.bus.emit('case:named', { case: id }); this.w.show(k.scroll, 0.4); return { right: true, who: k.subject, text: '', scroll: k.scroll };
  }
  /** 当着本人的面指对了：绘卷一收，她就开口。 */
  scrolled(id: string): void { if (this.after !== id) return; this.after = ''; const k = [...DB.cases.values()].find((x) => x.scroll === id); if (k && this.view(k).state === 'named') this.w.say(k.dialogue); }
  /** 线索齐了去问当事人；指对之后找他说开。返回对白 id。 */
  scripted(npc: string): string | null { for (const k of DB.cases.values()) { if (k.subject !== npc) continue; const st = this.view(k).state; if (st === 'ready') return 'ask:' + k.id; if (st === 'named') return k.dialogue; } return null; }
  /** 与当事人说开：结案给赏。 */
  told(dialogue: string): void {
    const k = [...DB.cases.values()].find((x) => x.dialogue === dialogue), s = this.sim, P = s.player; if (!k || this.view(k).state !== 'named') return; s.hero.seen['done:' + k.id] = true; for (const c of k.clues) s.hero.seen[`clue:${k.id}:${c.id}`] = true;
    if (k.id === 'c_extra') s.hero.seen['flag:named'] = true;
    if (k.id === 'c_paper') { s.hero.seen['flag:paper_told'] = s.hero.seen['flag:drizzle'] = true; s.bus.emit('story:beat', { id: 'xiaoman_rain', x: P.x, z: P.z }); }
    /* 夜路上不报喜：赏记着，天亮再给 */ if (this.w.home.night) s.hero.seen['owe:' + k.id] = true; else this.pay(k);
  }
  private pay(k: CaseDef): void {
    const s = this.sim, P = s.player; delete s.hero.seen['owe:' + k.id];
    const it = rollItem(s, s.hero.level, { legendary: k.reward.legendary }); s.hero.seen['leg:' + k.reward.legendary] = true; s.count('legendary'); spawnDrop(s, { kind: 'item', item: it, quality: it.quality, name: it.name }, P.x, P.z + 1);
    s.bus.emit('notice', { text: `谜案「${k.name}」了结`, tone: 'epic' }); s.bus.emit('case:done', { case: k.id });
  }
  /** 旧档：过了的关口补上线索，删掉的支线照发赏钱，已结的不再结。进区时跑，改过的不会再改。 */
  private migrate(): void {
    const s = this.sim, h = s.hero, seen = h.seen, Q = h.quests, got = (...l: string[]): void => { for (const c of l) seen['clue:c_paper:' + c] = true; }, tag = (...l: string[]): void => { for (const c of l) seen['clue:c_tag:' + c] = true; };
    if (seen['flag:bz_burned'] && !seen['flag:bz_returned'] && !seen['flag:bz_reported']) seen['flag:bz_returned'] = true;
    const coat = Q.s_coat; if (coat && !seen['done:c_paper']) { if (coat.done && !seen['old:coat']) { got('a', 'b', 'c'); seen['case:c_paper'] = seen['done:c_paper'] = seen['flag:paper_told'] = true; } else if (!coat.done) { seen['old:coat'] = true; got('b'); if (coat.step > 0) got('a', 'c'); } }
    const wei = Q.s_wei; if (wei && !seen['done:c_tag'] && !seen['old:wei']) { if (wei.done) { tag('a', 'b', 'c'); seen['case:c_tag'] = seen['done:c_tag'] = true; } else { seen['old:wei'] = true; tag('b'); if (wei.step > 0) tag('a', 'c'); } }
    for (const [id, n] of Object.entries(RETIRED)) { const q = Q[id]; if (!q || q.done) continue; q.done = true; const e = Math.round(n * (1 + h.level / 12)); if (e) { h.ember += e; s.bus.emit('notice', { text: `旧差事了结　余烬 +${e}`, tone: 'good' }); } }
    if (this.w.q.reached('m1_2', 3)) got('b'); if (this.w.q.reached('m1_3', 6)) seen['flag:basket'] = true; if (this.w.q.reached('m2_2', 2)) seen['open:c_tag'] = true; if (this.w.q.reached('m2_2', 4)) tag('b');
    if (Q.s_sixteen?.done) seen['clue:c_lu:c'] = true; if (this.w.q.reached('m3_1', 1)) seen['open:c_extra'] = true; if (this.w.q.reached('m3_2', 4)) seen['clue:c_extra:c'] = true;
    // 名字早还过的老档：那一夜不必补走
    if (Q.m3_4 && !Q.m3_home) Q.m3_home = { step: DB.quests.get('m3_home')!.steps.length, progress: 0, done: true };
  }
}
/** 案卷板做好以前，用对白框指认：每桩案子一段四选一。 */
for (const k of DB.cases.values()) DB.dialogues.set('ask:' + k.id, { id: 'ask:' + k.id, npc: k.subject, kind: 'scripted', lines: [{ who: 'hero', text: k.blank }], choices: k.options.map((o) => ({ text: o.text, action: `accuse:${k.id}:${o.id}` })) });
