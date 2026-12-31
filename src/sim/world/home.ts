import type { AreaDef, DialogueDef } from '../../data/types';
import { DB } from '../../data/registry';
import { dirOf, hyp } from '../../core/math';
import type { Intent } from '../player';
import type { Sim } from '../sim';
import { addObject } from './spawn';
import type { World } from './world';

const nights = new Map<string, AreaDef>();
/** 同一座镇子的夜里。 */
export const nightOf = (d: AreaDef): AreaDef => { let n = nights.get(d.id); if (!n) nights.set(d.id, (n = { ...d, theme: { ...d.theme, ...d.night } })); return n; };
interface Stop { x: number; z: number; r: number; who: string; lines: string[]; heard: boolean }
/** 起名：名字随选项走，见 content/story/cases.ts 的 k_extra。 */
const NAMES: [string, string][] = [['named_asi', '阿四'], ['named_dongzhi', '冬至'], ['named_yusheng', '余生']];
/** 片名落下以后，夜景至少静几秒；之后玩家一动才天亮。 */
const REST = 4;

/**
 * 终幕的两头：御座前那盏灯归谁（没打死它之前、通关以后都能改选），与名字都还了之后自己走回来的那一夜。
 * 夜里从渡口走到无目的凳子：河灯一盏一盏亮，挨家走过，各说各的，一句说完才轮到下一句，不用按键。
 * 只有韩十七拦一下：多出来的那口还没名字，当场起一个。
 */
export class Home {
  /** 落幕之后往哪儿走：镇上的哪个标记。等话说完、绘卷放完才动身。 */
  bound = ''; private stops: Stop[] = []; private lamps: { x: number; z: number }[] = [];
  /** 等着说的话；同一刻只有一个人开口。 */
  private queue: { k: Stop; text: string }[] = []; private nextAt = 0;
  private restAt = -1; private stirred = false; private atDawn: (() => void)[] = [];
  constructor(private w: World) {}
  private get sim(): Sim { return this.w.sim; }
  get night(): boolean { const d = this.sim.map?.def; return !!d && nights.get(d.id) === d; }
  enter(): void { this.stops = []; this.queue = []; this.lamps = []; this.restAt = -1; this.nextAt = 0; if (this.night) this.dress(); else { const l = this.atDawn; this.atDawn = []; if (l.length) this.sim.after(0.6, () => { for (const f of l) f(); }); } this.lamp(); }
  tick(): void {
    const s = this.sim; if (this.bound && !this.w.telling) { const at = this.bound; this.bound = ''; this.w.go([...DB.areas.values()].find((a) => a.kind === 'town')!.id, at); }
    if (!this.stops.length || s.tick % 6 || this.w.telling) return; const P = s.player;
    { /* 依着门次来：抄近路从凳子旁边过，坐着的那位先不作声 */ const k = this.stops.find((q) => !q.heard); if (k && hyp(k.x - P.x, k.z - P.z) <= k.r) { k.heard = true; if (k.who === 'hanshiqi' && !s.hero.seen['flag:named']) { this.halt(k); return; } for (const text of k.lines) this.queue.push({ k, text }); } }
    if (!this.queue.length || s.time < this.nextAt || this.w.speaking) return; const { k, text } = this.queue.shift()!, name = DB.npcs.get(k.who)?.name; this.nextAt = s.time + 1.8 + text.length * 0.1 + (this.queue[0]?.k === k ? 0 : 0.8); if (name) s.bus.emit('bark', { x: k.x, z: k.z, text, name }); else this.w.voice('narrator', '', text);
  }
  /** 还有人在说，或话刚落。 */
  get talking(): boolean { return this.queue.length > 0 || this.sim.time < this.nextAt || this.w.speaking || this.stops.some((k) => !k.heard && k.who === 'wumu'); }
  /** 韩十七拦路：户籍上还空着一格。起了名，那桩谜案当场了结，赏天亮给。 */
  private halt(k: Stop): void { const seen = this.sim.hero.seen, a = this.sim.actors.find((q) => q.kind === 'npc' && q.defId === k.who); if (a) a.facing = dirOf(this.sim.player.x - a.x, this.sim.player.z - a.z); this.queue = []; seen['open:c_extra'] = seen['case:c_extra'] = true; this.w.say('k_extra'); this.nextAt = this.sim.time + 1; }

  // ═════ 夜里怎么走 ═════
  /** 慢慢走：不闪避、不出招、不喝药，只有脚步。 */
  stroll(it: Intent): Intent { if (this.restAt >= 0 && this.sim.time - this.restAt > REST && (hyp(it.moveX, it.moveZ) > 0.15 || it.smart || it.dodge || it.potion || it.interact || it.pressed.some(Boolean))) this.stirred = true; const off = it.held.map(() => false); return { ...it, held: off, pressed: off, dodge: false, potion: false, hover: 0, interact: null }; }
  /** 片名落下，夜还在：先静着，等玩家自己动。 */
  rest(film: string): void { if (film === 'ending_home' && this.night) { this.restAt = this.sim.time; this.stirred = false; } }
  get resting(): boolean { return this.restAt >= 0 && !this.stirred; }
  /** 夜里挣下的赏，天亮了再发。 */
  dawn(f: () => void): void { if (this.night) this.atDawn.push(f); else f(); }
  /** 一路的河灯：韩十七、白芷、阿生家门前，末一盏在凳子跟前。 */
  way(): { x: number; z: number }[] { return this.lamps; }
  /** 第 i 盏能不能收：门前那位得先开过口。 */
  greeted(i: number): boolean { return !!this.stops[i + 1]?.heard; }
  /** 下船的地方：码头里头三四米，朝着镇子。 */
  ashore(k: { x: number; z: number }): { x: number; z: number; dir: number } { const m = this.sim.map, to = m.markersOf('npc').find((q) => q.data === 'wumu')!, p = m.grid.findPath(k.x, k.z, to.x, to.z, 0.6, 200000)?.find((q) => hyp(q.x - k.x, q.z - k.z) > 1) ?? to, u = dirOf(p.x - k.x, p.z - k.z), g = m.grid.nearest(k.x + Math.sin(u) * 3.4, k.z + Math.cos(u) * 3.4, 0.5, 4) ?? k; return { x: g.x, z: g.z, dir: u }; }
  /** 沿路摆人：都站在自家门前。魏渡在岸边，韩十七捧着户籍册，白芷端着汤，阿生家亮着灯，无目站在自己的凳子旁边。 */
  private dress(): void {
    const s = this.sim, m = s.map, g = m.grid, seen = s.hero.seen, of = (id: string): { x: number; z: number; dir: number } => m.markersOf('npc').find((k) => k.data === id)!, k0 = of('wumu'), /* 往里挪一步，免得渡石的碑顶挡住坐着的人 */ seat = { x: k0.x - 0.9, z: k0.z - 0.7, dir: k0.dir };
    const put = (who: string, p: { x: number; z: number; dir: number }, lines: string[], r = 6.5): void => { if (DB.npcs.has(who) && !s.actors.some((a) => a.kind === 'npc' && a.defId === who && !a.dead)) this.w.addNpc(who, p.x, p.z, p.dir); this.stops.push({ x: p.x, z: p.z, r, who, lines, heard: false }); };
    put('weidu', of('weidu'), [seen['done:c_tag'] ? '四十一个，齐了。开船。' : '四十个，齐了。开船。'], 9); put('hanshiqi', of('hanshiqi'), ['四十四口，齐了。'], 3.6); put('baizhi', of('baizhi'), ['汤咸了。', '……咸了！']);
    if (seen['flag:asheng_saved']) put('asheng', of('asheng'), ['娘，面里有两个蛋。']); else put('narrator', of('asheng'), ['#青瓦房里有人应了一声：「哎。」']);
    if (!s.objects.some((o) => o.data === 'seat')) { addObject(s, { kind: 'custom', def: 'town_table_set', x: seat.x, z: seat.z, dir: seat.dir, radius: 0, used: true, label: '', data: 'seat' }); if (DB.props.has('seated_you')) /* 坐在条凳上，背朝镜头 */ addObject(s, { kind: 'custom', def: 'seated_you', x: seat.x + Math.sin(seat.dir) * 0.72, z: seat.z + Math.cos(seat.dir) * 0.72, dir: seat.dir, radius: 0, used: true, label: '', data: 'seat' }); }
    const w = g.nearest(seat.x - 1.9, seat.z - 1.1, 0.4, 4) ?? seat; put('wumu', { ...w, dir: dirOf(seat.x - w.x, seat.z - w.z) }, ['我的凳子有人坐。没事，我站会儿。'], 5);
    if (seen['flag:lamp_shared'] && !s.objects.some((o) => o.data === 'fate')) { const q = g.nearest(w.x - 0.9, w.z + 0.4, 0.3, 3) ?? w; addObject(s, { kind: 'custom', def: 'lantern', x: q.x, z: q.z, radius: 0, used: true, label: '', data: 'fate' }); }
    const by = (id: string): { x: number; z: number } => { const k = of(id); return g.nearest(k.x + Math.sin(k.dir) * 2.2, k.z + Math.cos(k.dir) * 2.2, 0.6, 5) ?? k; }; this.lamps = [by('hanshiqi'), by('baizhi'), by('asheng'), g.nearest(seat.x - 0.2, seat.z + 2.6, 0.5, 4) ?? seat];
  }
  /** 天亮以后，它住在镇上：叫你起的那个名字。 */
  settleIn(): void { const m = this.sim.map, k = m.markersOf('npc').find((q) => q.data === 'wumu')!, n = DB.npcs.get('double')!; n.name = NAMES.find(([f]) => this.sim.hero.seen['flag:' + f])?.[1] ?? '那一口'; const g = m.grid.nearest(k.x - 3.2, k.z - 0.6, 0.4, 5) ?? k; this.w.addNpc('double', g.x, g.z, 0.5); }

  // ═════ 那盏灯 ═════
  private get hall(): { step: number; done: boolean } | null { const S = this.w.q.state('m3_3'); return S && this.sim.map.def.id === DB.quests.get('m3_3')!.steps[3]!.area ? S : null; }
  /** 没打死它之前，无目守在御座前等你改主意；打完了，灯自己搁着。 */
  private lamp(): void {
    const s = this.sim, S = this.hall; if (!S || !S.done && S.step !== 4) return; const p = this.w.q.spotsFor('end', 1, 'm3_33')[0]!;
    if (S.done) { if (!s.objects.some((o) => o.data === 'fate')) addObject(s, { kind: 'custom', def: 'lantern', x: p.x, z: p.z, radius: 0.7, label: '末一盏灯', data: 'fate' }); } else if (!this.w.q.fallen() && !s.actors.some((a) => a.kind === 'npc' && a.defId === 'wumu' && !a.dead)) this.w.addNpc('wumu', p.x, p.z, 0);
  }
  lampTalk(npc: string): DialogueDef | null { const S = npc === 'wumu' ? this.hall : null, seen = this.sim.hero.seen; return !S || S.done || S.step !== 4 ? null : DB.dialogues.get(seen['flag:lamp_shared'] || seen['flag:lamp_kept'] ? 'k10_again' : 'k9') ?? null; }
  /** 'swap:甲:乙'：立甲去乙。 */
  settle(action: string): void { const [, a = '', b = ''] = action.split(':'), seen = this.sim.hero.seen; seen['flag:' + a] = true; delete seen['flag:' + b]; this.kindle(); }
  /** 火光从衣襟里亮起来。 */
  kindle(): void { const P = this.sim.player; this.sim.bus.emit('fx', { id: 'quest_pick', x: P.x, z: P.z, y: 1, dir: 0, scale: 1.8, actor: P.id }); this.sim.bus.emit('sfx', { id: 'quest_touch', x: P.x, z: P.z }); }
}
