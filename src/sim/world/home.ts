import type { AreaDef, DialogueDef } from '../../data/types';
import { DB } from '../../data/registry';
import { dirOf, hyp } from '../../core/math';
import type { Sim } from '../sim';
import { addObject } from './spawn';
import type { World } from './world';

const nights = new Map<string, AreaDef>();
/** 同一座镇子的夜里。 */
export const nightOf = (d: AreaDef): AreaDef => { let n = nights.get(d.id); if (!n) nights.set(d.id, (n = { ...d, theme: { ...d.theme, ...d.night } })); return n; };
interface Stop { x: number; z: number; r: number; who: string; lines: string[]; heard: boolean }

/**
 * 终幕的两头：御座前那盏灯归谁（没打死它之前、通关以后都能改选），与名字都还了之后自己走回来的那一夜。
 * 夜里从渡口走到无目的凳子，一路五处，走近了各说各的，不拦人、不用按键。
 */
export class Home {
  /** 落幕之后往哪儿走：镇上的哪个标记。等话说完、绘卷放完才动身。 */
  bound = ''; private stops: Stop[] = [];
  constructor(private w: World) {}
  private get sim(): Sim { return this.w.sim; }
  get night(): boolean { const d = this.sim.map?.def; return !!d && nights.get(d.id) === d; }
  enter(): void { this.stops = []; if (this.night) this.dress(); this.lamp(); }
  tick(): void {
    const s = this.sim; if (this.bound && !this.w.telling) { const at = this.bound; this.bound = ''; this.w.go([...DB.areas.values()].find((a) => a.kind === 'town')!.id, at); }
    if (!this.stops.length || s.tick % 6) return; const P = s.player;
    for (const k of this.stops) { if (k.heard || hyp(k.x - P.x, k.z - P.z) > k.r) continue; k.heard = true; const name = DB.npcs.get(k.who)?.name; k.lines.forEach((text, i) => s.after(i * 2.2, () => { if (name) s.bus.emit('bark', { x: k.x, z: k.z, text, name }); else this.w.voice('narrator', '', text); })); }
  }
  /** 下船的地方：码头里头三四米，朝着镇子。 */
  ashore(k: { x: number; z: number }): { x: number; z: number; dir: number } { const m = this.sim.map, to = m.markersOf('npc').find((q) => q.data === 'wumu')!, p = m.grid.findPath(k.x, k.z, to.x, to.z, 0.6, 200000)?.find((q) => hyp(q.x - k.x, q.z - k.z) > 1) ?? to, u = dirOf(p.x - k.x, p.z - k.z), g = m.grid.nearest(k.x + Math.sin(u) * 3.4, k.z + Math.cos(u) * 3.4, 0.5, 4) ?? k; return { x: g.x, z: g.z, dir: u }; }
  /** 沿路摆人：魏渡在船边，白芷端着汤，阿生家亮着灯，无目站在自己的凳子旁边。 */
  private dress(): void {
    const s = this.sim, m = s.map, g = m.grid, seen = s.hero.seen, k0 = m.markersOf('npc').find((k) => k.data === 'wumu')!, /* 往里挪一步，免得渡石的碑顶挡住坐着的人 */ seat = { x: k0.x - 0.9, z: k0.z - 0.7, dir: k0.dir }, from = m.markers.find((k) => k.id === 'dock') ?? m.marker('start')!;
    const path = [{ x: from.x, z: from.z }, ...(g.findPath(from.x, from.z, seat.x, seat.z, 0.6, 200000) ?? [seat])], L = [0]; for (let i = 1; i < path.length; i++) L.push(L[i - 1]! + hyp(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z));
    const by = (k: number, side: number): { x: number; z: number; dir: number } => { const D = L.at(-1)! * k; let i = 1; while (i < path.length - 1 && L[i]! < D) i++; const a = path[i - 1]!, b = path[i]!, u = Math.min(1, (D - L[i - 1]!) / Math.max(0.1, L[i]! - L[i - 1]!)), x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u, f = dirOf(b.x - a.x, b.z - a.z), q = g.nearest(x + Math.cos(f) * side, z - Math.sin(f) * side, 0.45, 5) ?? { x, z }; return { ...q, dir: dirOf(x - q.x, z - q.z) }; };
    const put = (who: string, p: { x: number; z: number; dir: number }, lines: string[], r = 7.5): void => { if (DB.npcs.has(who) && !s.actors.some((a) => a.kind === 'npc' && a.defId === who && !a.dead)) this.w.addNpc(who, p.x, p.z, p.dir); this.stops.push({ x: p.x, z: p.z, r, who, lines, heard: false }); };
    put('weidu', by(0.2, 2.4), ['四十一个，齐了。开船。']); put('baizhi', by(0.46, -2.4), ['汤咸了。', '……咸了！']);
    if (seen['flag:asheng_saved']) put('asheng', by(0.7, 2.4), ['娘，面里有两个蛋。']); else put('narrator', by(0.7, 2.4), ['#青瓦房里有人应了一声：「哎。」']);
    if (!s.objects.some((o) => o.data === 'seat')) { addObject(s, { kind: 'custom', def: 'town_table_set', x: seat.x, z: seat.z, dir: seat.dir, radius: 0, used: true, label: '', data: 'seat' }); if (DB.props.has('seated_you')) /* 坐在条凳上，背朝镜头 */ addObject(s, { kind: 'custom', def: 'seated_you', x: seat.x + Math.sin(seat.dir) * 0.72, z: seat.z + Math.cos(seat.dir) * 0.72, dir: seat.dir, radius: 0, used: true, label: '', data: 'seat' }); }
    const w = g.nearest(seat.x - 1.9, seat.z - 1.1, 0.4, 4) ?? seat; put('wumu', { ...w, dir: dirOf(seat.x - w.x, seat.z - w.z) }, ['我的凳子有人坐。没事，我站会儿。'], 12);
    if (seen['flag:lamp_shared'] && !s.objects.some((o) => o.data === 'fate')) { const q = g.nearest(w.x - 0.9, w.z + 0.4, 0.3, 3) ?? w; addObject(s, { kind: 'custom', def: 'lantern', x: q.x, z: q.z, radius: 0, used: true, label: '', data: 'fate' }); }
  }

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
