import type { DialogueDef, QuestDef, QuestStep } from '../../data/types';
import { DB, need } from '../../data/registry';
import { xpNeed } from '../../data/curves';
import { clamp, dirOf, dx, dz, hyp } from '../../core/math';
import { Rng } from '../../core/rng';
import type { Actor } from '../actor';
import type { Sim, WorldObject } from '../sim';
import { grantXp } from '../hero';
import { spawnDrop } from '../loot';
import { dropScroll, giftText, giveCharm } from '../scrolls';
import { addObject, monsterOf, removeObjects, rouse, spawnUnit, spawnWave, walkTo } from './spawn';
import type { Guide } from '../world_api';
import type { World } from './world';

interface Pt { x: number; z: number; dir?: number }
/** 守一处：离开多远算出圈，出圈多少秒中断；清完一波喘多久。 */
export const BOUND = 24, GRACE = 10; const BREATH = 1.5;
const waveCount = (st: QuestStep): number => Math.max(3, Math.round((st.time! - 4) / (st.waves?.every ?? 12)));
/** 当前区内一个任务步骤的运行状态；离区即弃（护送/计时重来，计数保留在 hero.quests）。 */
export interface Run { quest: QuestDef; si: number; step: QuestStep; objs: WorldObject[]; units: Set<number>; spots: Pt[]; t: number; waveT: number; on: boolean; miss: number; tries: number; order: number; home: Pt; unit: Actor | null; nav: { path: Pt[] | null }; supplyT: number; flee: number; talked: boolean }

export class Quests {
  runs = new Map<string, Run>(); private busy = false; /** 每个任务上回指着谁：远近相当时不来回跳。 */ private aim = new Map<string, number>();
  constructor(private w: World) {}
  private get sim(): Sim { return this.w.sim; }
  state(id: string): { step: number; progress: number; done: boolean } | undefined { return this.sim.hero.quests[id]; }
  done(id: string): boolean { return !!this.state(id)?.done; }
  /** 任务是否已推进到（或越过）第 step 步。 */
  reached(id: string, step: number): boolean { const s = this.state(id); return !!s && (s.done || s.step >= step); }

  accept(id: string): void {
    const h = this.sim.hero, q = DB.quests.get(id); if (!q || h.quests[id]) return; h.quests[id] = { step: 0, progress: 0, done: false }; this.emit(q, 'started'); this.begin(q);
  }
  /** 头目倒了，话还没说完：说完、绘卷放完才算这一步了结，任务栏、光门、下一步都等着。读档回来，走到他倒下的地方再听一遍。 */
  due: string | null = null;
  private fell(id: string, si: number): string { return `fell:${id}:${si}`; }
  /** 本区的首领已倒、只差听完。 */
  fallen(): boolean { const h = this.sim.hero; return Object.entries(h.quests).some(([id, S]) => { const st = DB.quests.get(id)?.steps[S.step]; return !S.done && st?.kind === 'boss' && st.area === this.sim.map.def.id && !!h.seen[this.fell(id, S.step)]; }); }
  private hear(q: QuestDef): void {
    const S = this.state(q.id)!, d = q.steps[S.step]!.onDone, c = d?.scroll; if (d?.dialogue) this.w.tell(d.dialogue); else if (c && !this.sim.hero.seen['cine:' + c]) this.w.show(c, 3.2); else { this.advance(q); return; }
    this.sim.hero.seen[this.fell(q.id, S.step)] = true; this.due = q.id;
  }
  /** 自动任务：前置满足即接。 */
  auto(): void { /* 打完无相到天亮之间不接支线，天亮进镇再接 */ const late = this.w.home.night || (this.done('m3_3') && !this.done('m3_home')); for (const q of DB.quests.values()) if (q.auto && !(late && q.kind !== 'main') && !this.state(q.id) && (q.requires ?? []).every((r) => this.done(r))) this.accept(q.id); }
  emit(q: QuestDef, state: 'started' | 'progress' | 'step' | 'done'): void { const s = this.state(q.id)!; const st = q.steps[Math.min(s.step, q.steps.length - 1)]; this.sim.bus.emit('quest:update', { quest: q.id, step: s.step, progress: s.progress, goal: st?.count ?? 1, state }); }

  /** 让一个步骤就位：不在本区则什么都不做。 */
  /** 已在账上的任务在本区就位。 */
  wake(id: string): void { const q = DB.quests.get(id); if (q && this.state(id) && !this.state(id)!.done) this.begin(q); }
  private begin(q: QuestDef): void {
    const s = this.state(q.id)!; const step = q.steps[s.step]; if (step?.at === 'seat') s.progress = 0; /* 夜路回回从渡口走起 */ /* 旧档数过的比现在要的多：剩最后一个 */ if (step?.count) s.progress = Math.min(s.progress, step.count - 1); if (!step || this.runs.get(q.id)?.si === s.step) return; const here = this.sim.map?.def.id; if (!here || this.sim.debug.noSpawn) return;
    if (step.kind === 'reach') { if (step.target === here) this.sim.after(0, () => this.advance(q)); return; }
    if (step.area && step.area !== here || step.kind === 'event') return;
    const r: Run = { quest: q, si: s.step, step, objs: [], units: new Set(), spots: [], t: 0, waveT: 0, on: false, miss: 0, order: 0, tries: 0, home: { x: 0, z: 0 }, unit: null, nav: { path: null }, supplyT: 6, flee: 0, talked: false };
    this.runs.set(q.id, r); this.place(r);
    if (step.onStart?.dialogue && !this.sim.hero.seen['step:' + q.id + s.step]) { this.sim.hero.seen['step:' + q.id + s.step] = true; if (step.kind !== 'defend' && !(step.kind === 'survive' && step.prop && step.at)) this.w.say(step.onStart.dialogue); }
    if (step.onStart?.scroll && !this.sim.hero.seen['cine:' + step.onStart.scroll]) this.w.show(step.onStart.scroll);
    if (step.onStart?.spawn) spawnWave(this.sim, step.onStart.spawn, this.sim.player.x, this.sim.player.z);
  }

  // ═════ 摆放 ═════
  /** at → 具体坐标。同一地标的多个物体排成弧，朝向主路。 */
  spotsFor(at: QuestStep['at'], n: number, salt: string, track = false): Pt[] {
    const m = this.sim.map, g = m.grid, rng = new Rng(`${m.def.id}:${m.seed}:${salt}`), out: Pt[] = []; const near = (x: number, z: number, r = 0.9): Pt => g.nearest(x, z, r, 14) ?? { x, z };
    if (at === 'eave') { const p = m.markersOf('landmark').flatMap((k) => m.props.filter((o) => o.def === 'vale_pavilion' && hyp(o.x - k.x, o.z - k.z) < 6)).sort((a, b) => Math.abs(this.alongSpine(a) - m.spine.length * 0.5) - Math.abs(this.alongSpine(b) - m.spine.length * 0.5))[0]; if (p) return [near(p.x, p.z + 0.7, 0.45)]; at = 'landmark'; }
    if (at === 'seat') { const k = m.markersOf('npc').find((p) => p.data === 'wumu'); if (k) return [near(k.x, k.z, 0.45)]; at = 'landmark'; }
    if (at === 'door') { const l = this.doors(n); if (l.length === n) return l; at = 'path'; }
    if (at === 'path' || at === undefined && n > 3) { const sp = m.spine, [lo, hi] = track ? [0.06, 0.46] : [0.14, 0.86]; const near = (x: number, z: number): Pt => g.nearest(x, z, 1.9, 9) ?? g.nearest(x, z, 0.9, 14) ?? { x, z }; for (let i = 0; i < n; i++) { const p = sp[Math.floor(sp.length * (lo + ((hi - lo) * (i + 0.5)) / n))]!; const a = rng.range(0, 6.28); out.push(near(p.x + dx(a) * p.w * 0.4, p.z + dz(a) * p.w * 0.4)); } return out; }
    let marks = at === 'branch' ? rng.shuffle([...m.markersOf('branch')]) : at === 'start' ? m.markersOf('start') : at === 'end' ? m.markersOf('end') : m.markersOf('landmark'); if (at === 'branch' && n < marks.length) marks = marks.slice(0, n);
    if (!marks.length) { const p = m.spine[Math.floor(m.spine.length * (at === 'end' ? 0.94 : at === 'start' ? 0.06 : 0.55))]!; marks = [{ id: '', kind: 'landmark', x: p.x, z: p.z, dir: 0 }]; }
    // 地标取主路中段那一个，多出来的物体围着它
    if (at !== 'branch') marks = [marks[Math.floor((marks.length - 1) / 2)]!]; const per = Math.ceil(n / marks.length);
    for (let i = 0; i < n; i++) { const k = marks[i % marks.length]!, j = Math.floor(i / marks.length); if (per === 1) { const a = rng.range(0, 6.28); out.push(near(k.x + dx(a) * 2.6, k.z + dz(a) * 2.6)); } else { const a = -1.2 + (2.4 * j) / Math.max(1, per - 1) + Math.PI; out.push(near(k.x + dx(a) * 4.6, k.z + dz(a) * 4.6)); } }
    return out;
  }
  /** 主街旁的房子：从村口起每隔三十来步挑一栋，先挑门脸正对镜头的，背对的不要；返回门板的位置与朝向。 */
  private doors(n: number): Pt[] {
    const m = this.sim.map, sp = m.spine, L = [0]; for (let i = 1; i < sp.length; i++) L.push(L[i - 1]! + hyp(sp[i]!.x - sp[i - 1]!.x, sp[i]!.z - sp[i - 1]!.z)); type D = Pt & { L: number; bad: number };
    const all = m.props.filter((p) => /^burnt_house/.test(p.def)).flatMap((p): D[] => { const f = p.rot, x = p.x + dx(f) * 2.45, z = p.z + dz(f) * 2.45, i = this.alongSpine({ x: p.x + dx(f) * 5, z: p.z + dz(f) * 5 }), k = sp[i]!, off = hyp(k.x - x, k.z - z), w = this.w.foothold(x, z, 3), hit = m.props.some((o) => { if (o === p || !DB.props.get(o.def)?.radius) return false; const a = o.x - x, b = o.z - z, side = a * dz(f) - b * dx(f), fore = a * dx(f) + b * dz(f); return Math.abs(side) < 1.4 && fore > -1.3 && fore < 0.5; }); return off < 26 && dz(f) > -0.5 && w && hyp(w.x - x, w.z - z) < 2.5 ? [{ x, z, dir: f, L: L[i]!, bad: (dz(f) > 0.7 ? 0 : 1000) + (off < 8 ? 0 : 25) + (hit ? 600 : 0) + (w && hyp(w.x - x, w.z - z) < 2.1 ? 0 : 60) }] : []; }).sort((p, q) => p.L - q.L);
    // 站得到门前两米半内(再远就敲不着)是死条件；先要门板朝着镜头，再求离主街近、每隔三十来米一户
    let best: D[] = [], low = 1e9; const pick = (from: number, l: D[], cost: number): void => { if (cost >= low) return; if (l.length === n) { best = l; low = cost; return; } const was = l.at(-1); for (let i = from; i < all.length; i++) { const d = all[i]!, gap = d.L - (was?.L ?? -10); if (was && hyp(d.x - was.x, d.z - was.z) < 9) continue; pick(i + 1, [...l, d], cost + d.bad + Math.abs(gap - 33)); } }; pick(0, [], 0); return best;
  }
  /** 门板上不长树、不堆石头：挨着门的、不挡路的杂物收走，门前的木箱也收走，免得挡着敲不着。 */
  private sweep(l: readonly Pt[]): void {
    const m = this.sim.map; removeObjects(this.sim, this.sim.objects.filter((o) => o.kind === 'breakable' && l.some((p) => hyp(o.x - p.x - dx(p.dir ?? 0) * 1.5, o.z - p.z - dz(p.dir ?? 0) * 1.5) < 3))); for (const { x, z, dir: f = 0 } of l) for (let i = m.props.length - 1; i >= 0; i--) { const o = m.props[i]!; if (DB.props.get(o.def)?.radius !== 0 || /^burnt_house/.test(o.def)) continue; const a = o.x - x, b = o.z - z, fore = a * dx(f) + b * dz(f); if (Math.abs(a * dz(f) - b * dx(f)) < 1.6 && fore > -1.4 && fore < 1.2) m.props.splice(i, 1); }
  }
  private still: { key: string; at: (Pt & { r: number })[] } = { key: '', at: [] };
  /** 有戏要演的地方：敲门、出殡没过去之前，跟前不出奇遇。 */
  hushed(x: number, z: number): boolean {
    const m = this.sim.map, live = [...DB.quests.values()].flatMap((q) => { const S = this.state(q.id); return S && !S.done ? q.steps.flatMap((st, si) => (si >= S.step && st.area === m.def.id && st.prop && (st.at === 'door' || (st.kind === 'survive' && st.at)) ? [{ q, st, si }] : [])) : []; }), key = `${m.def.id}:${m.seed}:${live.map((l) => l.q.id + l.si)}`;
    if (key !== this.still.key) this.still = { key, at: live.flatMap(({ q, st, si }) => this.spotsFor(st.at, st.at === 'door' ? st.count ?? 1 : 1, q.id + si).map((p) => ({ ...p, r: st.at === 'door' ? 18 : 28 }))) };
    return this.still.at.some((p) => hyp(p.x - x, p.z - z) < p.r);
  }
  private object(r: Run, p: Pt, label: string, data = '', prop?: string): WorldObject { const o = addObject(this.sim, { kind: 'custom', def: prop ?? r.step.prop ?? 'quest_mark', x: p.x, z: p.z, dir: p.dir ?? 0, label, data: `q:${r.quest.id}:${data}`, radius: 0.7 }); r.objs.push(o); return o; }
  private place(r: Run): void {
    const s = this.sim, st = r.step, q = r.quest, S = this.state(q.id)!, n = st.count ?? 1; const spot = (k: number): Pt[] => this.spotsFor(st.at, k, q.id + r.si, st.kind === 'track');
    switch (st.kind) {
      case 'interact': { const l = spot(n); if (st.at === 'door') this.sweep(l); l.forEach((p, i) => { if (i >= S.progress || st.time) this.object(r, p, st.label ?? st.text, String(i)).used = st.at === 'door' && i > S.progress; }); if (st.time) S.progress = 0; break; }
      case 'track': { r.spots = st.at === 'seat' ? this.w.home.way() : this.trail(r, n - S.progress); r.spots.forEach((p, i) => { this.object(r, p, st.label ?? st.text, String(i)).life = i ? 0 : 1; }); r.objs.forEach((o, i) => { const k = r.spots[i + 1] ?? r.spots[i - 1], s = r.spots[i + 1] ? 1 : -1; if (k && hyp(k.x - o.x, k.z - o.z) > 0.1) o.dir = dirOf((k.x - o.x) * s, (k.z - o.z) * s); }); break; }
      case 'puzzle': { S.progress = 0; const names = st.order!, l = spot(names.length); const rng = new Rng(s.map.seed + q.id); let mix = names; for (let i = 0; i < 9 && mix.every((x, k) => x === names[k]); i++) mix = rng.shuffle([...names]); l.forEach((p, i) => this.object(r, p, `${st.label ?? ''}·${mix[i]}`, mix[i])); break; }
      case 'talk': case 'choice': { if (!s.actors.some((a) => a.kind === 'npc' && a.defId === st.target && !a.dead)) { const p = spot(1)[0]!; this.w.addNpc(st.target, p.x, p.z, 0); } break; }
      case 'kill': if (st.tier && st.target !== 'any') this.named(r, spot(1)[0]!, st.tier); else if (st.at) { r.home = this.spotsFor(st.at, 1, q.id + r.si, true)[0]!; this.band(r); } break;
      case 'chase': r.home = spot(1)[0]!; this.runner(r); this.ambush(r.home); break;
      case 'boss': { this.w.spawnBoss();
        const b = s.map.marker('boss'); if (b) this.ambush(b);
        break; }
      case 'defend': { r.home = spot(1)[0]!; const o = this.object(r, r.home, st.label ?? st.text); o.radius = 1; this.ambush(r.home); break; }
      case 'survive': if (st.prop && st.at) this.cortege(r, spot(1)[0]!); break;
      case 'escort': this.escortee(r); if (r.unit && st.waves?.every) this.ambush(r.unit); break;
      default: break;
    }
  }
  /** 停在路上的一队：物件居中，两排纸人分立抬杠两侧，谁也不动，等人走近。 */
  private cortege(r: Run, p: Pt): void {
    const s = this.sim, u = 0 /* 轿帘朝镜头，字才看得见 */, g = s.map.grid.nearest(p.x, p.z, 1.6, 8) ?? p; r.home = { x: g.x, z: g.z }; const o = this.object(r, { ...g, dir: u }, '', 'still'); o.radius = 0; o.used = true;
    spawnWave(s, 'paper_doll:8', g.x, g.z, { r0: 1, r1: 3, idle: true }).forEach((a, i) => { const f = [3.1, 2, -2, -3.1][i >> 1]!, w = i % 2 ? 0.85 : -0.85, q = s.map.grid.nearest(g.x + dx(u) * f + dz(u) * w, g.z + dz(u) * f - dx(u) * w, 0.4, 3) ?? g; a.teleport(q.x, q.z); a.facing = a.pfacing = u; a.ai!.mode = 'ambush'; a.ai!.mem.ambushR = 0; a.ai!.homeX = q.x; a.ai!.homeZ = q.z; r.units.add(a.id); });
  }
  /** 去下一处的路上别空着：每隔二十来步，没怪的地方伏一队。 */
  private ambush(b: Pt): void {
    const s = this.sim, P = s.player, path = s.map.grid.findPath(P.x, P.z, b.x, b.z, 0.5, 80000); if (!path) return; let run = 0, px = P.x, pz = P.z;
    for (const k of path) { const L = hyp(k.x - px, k.z - pz), n = Math.max(1, Math.ceil(L / 4)); for (let i = 1; i <= n; i++) { const x = px + ((k.x - px) * i) / n, z = pz + ((k.z - pz) * i) / n; run += L / n; if (run < 24 || hyp(b.x - x, b.z - z) < 24) continue; if (s.enemiesIn(P, x, z, 13).length > 2) { run = 6; continue; } run = 0; spawnWave(s, 'any:7', x, z, { r0: 0.5, r1: 4, idle: true }); } px = k.x; pz = k.z; }
  }
  /** 踪迹从主角脚下铺到下一步要去的地方：贴着路、间距均匀，永远在前头。 */
  private trail(r: Run, n: number): Pt[] {
    const m = this.sim.map, g = m.grid, P = this.sim.player, nx = r.quest.steps[r.si + 1], to = nx && (!nx.area || nx.area === m.def.id) && nx.at ? nx : null, end = this.spotsFor(to?.at ?? r.step.at ?? 'end', 1, r.quest.id + (to ? r.si + 1 : r.si))[0]!;
    const path = [{ x: P.x, z: P.z }, ...(g.findPath(P.x, P.z, end.x, end.z, 0.6, 400000) ?? g.findPath(P.x, P.z, end.x, end.z, 0.42, 400000) ?? [end])]; let total = 0; for (let i = 1; i < path.length; i++) total += hyp(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z);
    // 末一处停在目的地几步外（镇上那张凳子要走得更近些）：捡起它就看见要找的人
    const gap = Math.max(4, total - (r.step.at === 'seat' ? 2.6 : 4)) / n, out: Pt[] = []; let run = 0, k = 1; for (let i = 1; i < path.length && out.length < n; i++) { const a = path[i - 1]!, b = path[i]!, L = hyp(b.x - a.x, b.z - a.z); while (out.length < n && run + L >= gap * k - 1e-6) { const u = L ? (gap * k - run) / L : 0, x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u; out.push(g.nearest(x, z, 1.3, 5) ?? g.nearest(x, z, 0.6, 8) ?? { x, z }); k++; } run += L; }
    while (out.length < n) out.push(out.at(-1) ?? end); return out;
  }
  /** 拦路的一伙：人数就是要放倒的数，都堵在一处，只算他们。 */
  private band(r: Run): void { for (const a of spawnWave(this.sim, `${r.step.target}:${(r.step.count ?? 1) - this.state(r.quest.id)!.progress}`, r.home.x, r.home.z, { r0: 0.6, r1: 3.4, idle: true })) r.units.add(a.id); }
  private left(r: Run): Actor[] { return [...r.units].map((i) => this.sim.byId.get(i)).filter((a): a is Actor => !!a && !a.dead); }
  private alongSpine(p: Pt): number { let b = 0, bd = 1e9; this.sim.map.spine.forEach((q, i) => { const d = hyp(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = i; } }); return b; }
  private named(r: Run, p: Pt, tier: 'gold' | 'miniboss'): void {
    const s = this.sim, st = r.step; const c = s.map.grid.nearest(p.x, p.z, 1.2, 12) ?? p; const a = s.spawnMonster(monsterOf(st.target), c.x, c.z, { tier, affixes: tier === 'gold' ? s.rollAffixes(3, 'gold') : [], pack: 90000 + r.si }); if (st.name) a.name = st.name; r.units.add(a.id); r.unit = a; r.home = c;
    const mate = s.map.def.packs.length ? spawnWave(s, 'any:5', c.x, c.z, { r0: 1.5, r1: 4, idle: true, pack: 90000 + r.si }) : []; void mate;
  }
  private runner(r: Run): void { const s = this.sim, st = r.step; const a = s.spawnMonster(monsterOf(st.target), r.home.x, r.home.z, { pack: 0 }); a.name = st.name ?? a.name; s.toughen(a, 14 * 0.5 ** r.tries); a.stats.setBase('moveSpeed', Math.max(4.6, 6.1 - r.tries * 0.5)); a.ai = null; a.noLoot = false; a.scale *= 1.1; r.units.add(a.id); r.unit = a; r.on = false; r.t = 0; r.nav.path = null; }
  private escortee(r: Run): void {
    const s = this.sim, st = r.step, lamp = !DB.npcs.has(st.target); const end = this.spotsFor(st.at, 1, r.quest.id + 'dst')[0]!; r.spots = [end];
    // 从同一 NPC 现处出发；否则从主路上离终点约 60 米处
    const old = s.actors.find((a) => a.kind === 'npc' && a.defId === st.target && !a.dead); let p: Pt | null = old ? { x: old.x, z: old.z } : null; if (old) this.w.removeNpc(old);
    if (!lamp && old) { const sp = s.map.spine, a = this.alongSpine(old), b = this.alongSpine(end), k = sp[Math.round((a + b) / 2)]!; r.spots = [s.map.grid.nearest(k.x, k.z, 0.8, 8) ?? k]; }
    if (!p) { const sp = s.map.spine, e = this.alongSpine(end); let k = e, L = 0; const step = e > sp.length / 2 ? -1 : 1; while (k + step >= 0 && k + step < sp.length && L < 70) { L += hyp(sp[k]!.x - sp[k + step]!.x, sp[k]!.z - sp[k + step]!.z); k += step; } p = s.map.grid.nearest(sp[k]!.x, sp[k]!.z, 0.8, 8) ?? sp[k]!; }
    // 等你的时候打不着，也没人盯；走到跟前才算数
    r.home = p; const n = DB.npcs.get(st.target); r.unit = spawnUnit(s, { id: st.target, name: n?.name ?? st.label ?? '', ...(n ? { model: n.model, ...(this.w.npcScale(st.target)) } : { radius: 0.3, height: 0.6 }), x: p.x, z: p.z, hits: 70, speed: 3.6 }); r.unit.waiting = true; r.units.add(r.unit.id); if (lamp) { const o = this.object(r, p, '', 'follow', st.prop ?? 'river_lamp'); o.radius = 0; o.used = false; } r.on = false; r.waveT = 6; r.nav.path = null;
  }

  // ═════ 推进 ═════
  progress(q: QuestDef, n = 1): void { const s = this.state(q.id)!, st = q.steps[s.step]!; if (this.due === q.id) return; s.progress += n; /* 要停下来说的话：说完才有下一步 */ const say = st.onDone?.dialogue; if (s.progress >= (st.order?.length ?? st.count ?? 1)) { if (say && !DB.dialogues.get(say)!.air) this.hear(q); else this.advance(q); } else this.emit(q, 'progress'); }
  advance(q: QuestDef, told = false): void {
    const s = this.state(q.id)!; if (s.done) return; const st = q.steps[s.step]!, r = this.runs.get(q.id); if (r) { this.clear(r); if (st.wreck) { addObject(this.sim, { kind: 'custom', def: st.wreck, ...r.home, radius: 0, used: true, label: '' }); this.sim.bus.emit('fx', { id: 'chest_appear', ...r.home, y: 0, dir: 0, scale: 1.6, actor: 0 }); } } this.runs.delete(q.id); s.step++; s.progress = 0;
    if (!told) { if (st.onDone?.dialogue) this.w.say(st.onDone.dialogue); if (st.onDone?.scroll && !this.sim.hero.seen['cine:' + st.onDone.scroll]) this.w.show(st.onDone.scroll, 3.2); }
    if (s.step >= q.steps.length) { s.done = true; this.w.home.dawn(() => this.reward(q)); this.emit(q, 'done'); this.sim.count('quest:' + q.id); this.w.questDone(q); this.auto(); } else { this.emit(q, 'step'); this.begin(q); const nx = q.steps[s.step]!, P = this.sim.player, m = this.sim.map; if (nx.area && nx.area !== m.def.id && DB.areas.get(nx.area)?.kind === 'town') { const g = m.grid.nearest(P.x + 2.6, P.z - 1.4, 1, 8) ?? P; this.w.homeGate(g.x, g.z); } } this.w.refreshGates(); this.w.relief(); this.w.maybeBoss();
  }
  private clear(r: Run): void {
    const s = this.sim; if (r.step.target === 'bamboo_bloom') this.w.field.wilt(); /* 敲开的门留在原处 */ if (r.step.at === 'door') for (const o of r.objs) { o.used = true; o.label = o.data = ''; } else removeObjects(s, r.objs); for (const id of r.units) { const a = s.byId.get(id); if (!a || a.dead || !a.good) continue; if (a.kind === 'minion') { const n = DB.npcs.get(a.defId); if (n) { s.despawn(a); const g = this.w.addNpc(n.id, a.x, a.z, a.facing); if (g) g.mass = 2; /* 到站的人常停在窄桥上：挤得开，不当柱子 */ } else s.despawn(a); } }
  }
  private reward(q: QuestDef): void {
    const s = this.sim, h = s.hero, R = q.rewards, p = s.player, k = R.scaled ? xpNeed(h.level) : 1; if (R.xp) grantXp(s, Math.round(R.xp * k)); const ember = R.ember ?? 0; h.ember += ember;
    if (R.item === 'charm') giveCharm(s, p.x, p.z + 1); else if (R.item) for (let i = 0; i < 2; i++) dropScroll(s, h.level, 0, p.x, p.z + 1, i, !i); s.bus.emit('notice', { text: `「${q.name}」了结${ember ? `　余烬 +${ember}` : ''}`, tone: 'epic' });
  }
  fail(r: Run, restart = true): void {
    const s = this.sim, f = r.step.fail; if (f) { s.bus.emit('voice', { id: 'narrator', name: '', text: f.text }); if (f.spawn) spawnWave(s, f.spawn, s.player.x, s.player.z, { r0: 5, r1: 9 }); } this.state(r.quest.id)!.progress = 0; this.emit(r.quest, 'progress');
    if (!restart) return; removeObjects(s, r.objs); for (const id of r.units) { const a = s.byId.get(id); if (a && !a.dead) s.despawn(a); } const n: Run = { ...r, tries: r.tries + 1, objs: [], units: new Set(), t: 0, waveT: 0, on: false, order: 0, unit: null, nav: { path: null } }; this.runs.set(r.quest.id, n); this.place(n);
  }

  // ═════ 事件入口 ═════
  /** 主角触碰任务物体。返回 true 表示已处理。 */
  use(o: WorldObject): boolean {
    if (!o.data.startsWith('q:')) return false; const [, id = '', key = ''] = o.data.split(':'); const r = this.runs.get(id); if (!r) return true; const s = this.sim, st = r.step, S = this.state(id)!; if (key === 'follow' || key === 'still') return true;
    if (st.kind === 'interact') { o.used = true; if (st.time && !r.on) { r.on = true; r.t = 0; } s.bus.emit('sfx', { id: 'quest_touch', x: o.x, z: o.z }); this.beat(r, o, Number(key)); /* 末一户扑出来的要先放倒，东西在他们身上 */ if (r.units.size) { r.on = true; this.emit(r.quest, 'progress'); return true; } this.progress(r.quest); const t = r.objs.some((k) => !k.used) && this.target(id); if (t) this.ambush(t); }
    else if (st.kind === 'track') this.pick(r, r.objs.indexOf(o));
    else if (st.kind === 'puzzle') { if (key === st.order![S.progress]) { o.used = true; s.bus.emit('sfx', { id: 'quest_touch', x: o.x, z: o.z }); this.progress(r.quest); } else { for (const q of r.objs) q.used = false; S.progress = 0; if (st.fail) { s.bus.emit('voice', { id: 'narrator', name: '', text: st.fail.text }); if (st.fail.spawn) spawnWave(s, st.fail.spawn, o.x, o.z, { r0: 5, r1: 9 }); } this.emit(r.quest, 'progress'); } }
    else if (st.kind === 'defend' && !r.on) { const again = r.order > 0; r.on = true; r.miss = 0; r.waveT = BREATH; o.used = true; r.unit = spawnUnit(s, { id: st.target, name: st.label ?? '', x: o.x, z: o.z, hits: 90, radius: 0.9, fixed: true }); r.units.add(r.unit.id); if (st.onStart?.dialogue && !again) this.w.say(st.onStart.dialogue); this.emit(r.quest, 'progress'); }
    return true;
  }
  /** 敲开一户：门开、一句话，里头有东西就扑到跟前（先有半秒起手），再亮下一户。 */
  private beat(r: Run, o: WorldObject, i: number): void {
    const s = this.sim, b = r.step.beats?.[i], open = o.def + '_open'; if (DB.props.has(open)) o.def = open; if (b) { this.w.voice('narrator', '', b.text); if (b.spawn) for (const a of spawnWave(s, b.spawn, o.x + dx(o.dir) * 1.6, o.z + dz(o.dir) * 1.6, { r0: 0.2, r1: 1.4 })) if (i === (r.step.count ?? 1) - 1) r.units.add(a.id); }
    if (r.step.at !== 'door') return; const n = r.objs.find((k) => k.used && Number(k.data.split(':')[2]) === i + 1); if (n) n.used = false;
  }
  /** 当场做的抉择：做了就算，人走、怪来、余烬落袋，都在眼前。 */
  private act(r: Run, c: NonNullable<QuestStep['acts']>[number]): void {
    const s = this.sim, h = s.hero, P = s.actors.find((a) => a.kind === 'npc' && a.defId === r.step.target && !a.dead) ?? s.player; h.seen['flag:' + c.flag] = true; h.stats['flag:' + c.flag] = 1; r.talked = true; this.w.hush(); s.bus.emit('sfx', { id: 'quest_touch', x: P.x, z: P.z }); this.w.say(c.dialogue);
    if (c.ember) { const e = Math.round(c.ember * (1 + h.level / 12)); h.ember += e; s.bus.emit('notice', { text: `凉烬化在你手里　余烬 +${e}`, tone: 'good' }); } if (c.spawn) spawnWave(s, c.spawn, P.x, P.z, { r0: 3, r1: 7 }); this.w.dropNpc(r.step.target); this.advance(r.quest);
  }
  /** 拾起第 i 处踪迹（连同前头漏掉的），下一处随即亮起。 */
  private pick(r: Run, i: number): void {
    const got = r.objs.slice(0, i + 1), o = got.at(-1), s = this.sim; if (!o) return; removeObjects(s, got); r.objs = r.objs.slice(i + 1); const nx = r.objs[0], q = r.quest, n = r.step.count ?? 1;
    s.bus.emit('fx', { id: 'quest_pick', x: o.x, z: o.z, y: 0.6, dir: 0, scale: 1, actor: s.player.id }); s.bus.emit('sfx', { id: 'quest_touch', x: o.x, z: o.z }); if (r.step.at !== 'seat') s.bus.emit('notice', { text: `${r.step.label ?? '踪迹'}　${Math.min(n, this.state(q.id)!.progress + got.length)} / ${n}`, tone: 'good' });
    if (nx) { nx.life = 1; s.bus.emit('fx', { id: 'quest_pick', x: nx.x, z: nx.z, y: 1, dir: 0, scale: 1, actor: 0 }); } if (r.step.at === 'seat') { if (nx) this.state(q.id)!.progress++; else this.hear(q); } else this.progress(q, got.length);
  }
  kill(a: Actor): void {
    for (const r of [...this.runs.values()]) {
      const st = r.step, q = r.quest;
      if (a.good) { if (r.unit === a && (st.kind === 'escort' || st.kind === 'defend')) this.fail(r); continue; }
      if (st.kind === 'kill') { if (st.tier && st.target !== 'any' ? r.units.has(a.id) : (st.target === 'any' || a.defId === monsterOf(st.target)) && (!st.tier || a.tier === st.tier) && (!st.at || r.units.has(a.id))) this.progress(q); }
      else if (st.kind === 'chase' && r.unit === a) this.progress(q);
      else if (st.kind === 'collect' && st.drop && (st.drop.from === 'any' || a.defId === monsterOf(st.drop.from))) { if (this.sim.rng.chance(st.drop.chance) || ++r.miss >= 3) { r.miss = 0; const S = this.state(q.id)!; this.sim.bus.emit('notice', { text: `${st.label ?? '物证'}　${Math.min(S.progress + 1, st.count ?? 1)} / ${st.count ?? 1}`, tone: 'good' }); this.sim.bus.emit('fx', { id: 'quest_pick', x: a.x, z: a.z, y: 0.6, dir: 0, scale: 1, actor: this.sim.player.id }); this.progress(q); } }
      else if (st.kind === 'boss' && (a.boss || a.defId === monsterOf(st.target)) && a.pack === 80000) this.hear(q);
    }
  }
  /** 秘境通关等一次性事件。 */
  event(target: string): void { for (const [id, S] of Object.entries(this.sim.hero.quests)) { const q = DB.quests.get(id), st = q?.steps[S.step]; if (q && !S.done && st?.kind === 'event' && st.target === target) { if (st.endless) this.emit(q, 'progress'); else this.progress(q); } } }
  /** 烬渊步骤的任务栏文字：在外头说第几层、从哪进；在里头说眼下该打谁、往哪出。 */
  riftText(text: string): string { const r = this.w.rf.run; if (r && this.sim.map?.def.id === 'rift') return r.phase === 'fill' ? ((this.sim.hero.stats.rift_best ?? 0) >= 5 ? giftText(this.sim) : '击败妖怪，引出守渊者') : r.phase === 'guard' ? '击败守渊者' : '到光门前选下一层，或离开'; return text.replace('下一层', `第${this.w.rf.pick}层`); }
  /** talk/choice 步骤指定的对白。 */
  scripted(npc: string): DialogueDef | null { const here = this.sim.map?.def.id; for (const [id, S] of Object.entries(this.sim.hero.quests)) { if (S.done) continue; const st = DB.quests.get(id)?.steps[S.step]; if (st && (st.kind === 'talk' || st.kind === 'choice') && st.target === npc && (!st.area || st.area === here) && st.dialogue) return need(DB.dialogues, st.dialogue); } return null; }
  /** 一条脚本对白链播完。 */
  dialogueDone(root: string, choice = -1): void { for (const [id, S] of Object.entries(this.sim.hero.quests)) { const q = DB.quests.get(id), st = q?.steps[S.step]; if (q && !S.done && st && (st.kind === 'talk' || st.kind === 'choice') && st.dialogue === root) { const r = this.runs.get(id), c = st.acts?.[choice]; if (!st.acts) this.advance(q); else if (r && c) this.act(r, c); return; } } }
  /** 主角倒下：计时类步骤重来。 */
  heroDied(): void { for (const r of [...this.runs.values()]) if (r.on && /survive|defend|escort|chase/.test(r.step.kind)) this.fail(r); else if (r.on && r.step.time) this.fail(r); }

  // ═════ 每帧 ═════
  tick(dt: number): void { if (this.due && !this.w.telling && !this.w.home.resting) { const q = DB.quests.get(this.due)!, S = this.state(q.id)!; this.due = null; if (!S.done) { delete this.sim.hero.seen[this.fell(q.id, S.step)]; this.advance(q, true); } } if (this.busy) return; this.busy = true; try { for (const r of [...this.runs.values()]) this.one(r, dt); if (this.sim.tick % 15 === 0) this.fillRoad(); } finally { this.busy = false; } }
  private wave(r: Run, x: number, z: number, dt: number, cap = 26): void {
    const w = r.step.waves; if (!w || (r.waveT -= dt) > 0) return; r.waveT = w.every; const s = this.sim; if (s.enemiesIn(s.player, x, z, 20).length > cap) return; spawnWave(s, w.spawn, x, z);
  }
  /** 守一处：清完就来下一波，时钟跟着拨快；波数固定，越往后越多，末波带精英，清完收工。
   *  只数自己放出来的怪：墙那头没醒的、追丢了的都不算，免得空等。 */
  private rush(r: Run, x: number, z: number, dt: number, cap = 26): void {
    const w = r.step.waves, T = r.step.time!, s = this.sim, P = s.player; if (!w) return; const N = waveCount(r.step); r.waveT -= dt; const fresh = r.waveT > w.every - 4;
    let left = 0; for (const id of r.units) { const a = s.byId.get(id); if (a && !a.dead && !a.good && (fresh || Math.min(hyp(a.x - x, a.z - z), hyp(a.x - P.x, a.z - P.z)) < 16)) left++; }
    if (r.order >= N) { if (!left) r.t = T; return; }
    if (left <= 2 && r.waveT > BREATH) { r.t += r.waveT - BREATH; r.waveT = BREATH; } r.t = Math.min(r.t, T - 0.5); if (r.waveT > 0) return; r.waveT = w.every; if (left > cap) return;
    r.order++; const got: Actor[] = [], add = (spec: string): void => { for (const a of spawnWave(s, spec, x, z)) { r.units.add(a.id); got.push(a); } }; add(w.spawn); if (r.order > 2) add(`any:${Math.min(8, r.order + 1)}`); if (r.order === N) add('blue:1'); if (r.step.target === 'bamboo_bloom') this.bloom(r, got);
  }
  /** 竹花开时：竹子冒出来挡在你和竹妖之间，砍倒便砸它们一片。竹王在远处骂。 */
  private bloom(r: Run, got: readonly Actor[]): void {
    const s = this.sim, P = s.player, used: number[] = []; for (const a of got) { const u = dirOf(a.x - P.x, a.z - P.z); if (used.length > 1) break; if (used.some((v) => Math.cos(v - u) > 0.4)) continue; /* 正对着那一处长不出来，就往两旁、远近挪一挪 */ const v = [0, 0.35, -0.35, 0.7, -0.7].flatMap((k) => [4.4, 3.6, 5.2].map((d) => [u + k, d] as const)).find(([k, d]) => this.w.field.grow(P.x + dx(k) * d, P.z + dz(k) * d, k)); if (v) used.push(v[0]); }
    if (r.order === 1) s.bus.emit('notice', { text: '朝妖怪那边砍竹子，倒下去砸一片', tone: 'good' }); const t = ({ 2: '刚冒头的你也砍？那都是我孙子。', 3: '你拿我孙子，砸我孙子？', 6: '别得意。竹海尽头，我等着你。' } as Record<number, string>)[r.order]; if (t) s.bus.emit('voice', { id: 'mb_bamboo', name: '竹王·千节', text: t });
  }
  /** 出圈太久：钟停了，守过的几波照算，回来再敲便接着守。 */
  private lapse(r: Run): void {
    const s = this.sim, o = r.objs[0]; r.on = false; r.miss = 0; if (r.unit) s.despawn(r.unit); r.unit = null; if (o) o.used = false;
    s.bus.emit('notice', { text: `${r.step.label ?? ''}停了，回去再点一次，接着守`, tone: 'bad' }); this.emit(r.quest, 'progress');
  }
  /** 正在守的那一处：圈心、半径；出圈时 left 为余下秒数。 */
  hold(): { x: number; z: number; r: number; left: number | null; label: string } | null { for (const r of this.runs.values()) if (r.step.kind === 'defend' && r.on) return { ...r.home, r: BOUND, left: r.miss > 0 ? Math.max(0, GRACE - r.miss) : null, label: r.step.label ?? '' }; return null; }
  /** 守一处的任务栏文字：第几波、出圈倒数、停了怎么接。 */
  holdText(id: string): string | null {
    const r = this.runs.get(id), st = r?.step; if (r?.on && st?.kind === 'interact' && st.hold) return st.hold; if (r?.on && st?.kind === 'survive') return `${st.hold ?? st.text}　第 ${Math.max(1, r.order)} / ${waveCount(st)} 波`; if (!r || st?.kind !== 'defend') return null; const l = st.label ?? '', N = waveCount(st); if (r.on && r.miss > 0) return `回到${l}旁的圈里，${Math.ceil(GRACE - r.miss - 0.01)} 秒后中断`;
    return r.on ? `守在${l}旁，别出圈　第 ${Math.max(1, r.order)} / ${N} 波` : r.order ? `回去再点一次${l}，接着守第 ${r.order} 波` : null;
  }
  private one(r: Run, dt: number): void {
    const s = this.sim, st = r.step, P = s.player, q = r.quest; if (P.dead || this.due === q.id) return; const d = (p: Pt): number => hyp(p.x - P.x, p.z - P.z);
    switch (st.kind) {
      case 'track': if (st.at === 'seat') { /* 一盏一盏来；末一盏等人把话说完 */ if (r.objs[0] && d(r.objs[0]) < 2.8 && !this.w.telling && this.w.home.greeted(r.spots.length - r.objs.length) && !(r.objs.length < 2 && this.w.home.talking)) this.pick(r, 0); break; } for (let i = r.objs.length - 1; i >= 0; i--) if (d(r.objs[i]!) < 2.8) { this.pick(r, i); break; } break;
      case 'survive':
        if (st.prop && st.at && !r.on) {
          // 走到跟前，或先动了手：转过脸来，一拍之后才扑
          const l = [...r.units].map((i) => s.byId.get(i)).filter((a): a is Actor => !!a); if (!r.talked) { if (d(r.home) > 6 && l.every((a) => !a.dead && a.life >= a.maxLife)) return; r.talked = true; r.t = 0; if (st.onStart?.dialogue) this.w.say(st.onStart.dialogue); for (const a of l) if (!a.dead) a.facing = dirOf(P.x - a.x, P.z - a.z); s.bus.emit('sfx', { id: 'gate_open', ...r.home }); s.cine = { ...r.home, until: s.time + 1.8, dist: 12 }; }
          if ((r.t += dt) < 1.9) return; for (const a of l) if (!a.dead) rouse(s, a); r.on = true; r.t = 0; r.waveT = 6; this.emit(q, 'progress'); return;
        }
        if (!r.on) { if ((r.t += dt) > (st.target === 'bamboo_bloom' ? 0.8 : 2.5)) { r.on = true; r.t = 0; r.waveT = 0; this.emit(q, 'progress'); } return; }
        r.t += dt; this.rush(r, P.x, P.z, dt, 34);
        // 石台在碎：主角脚下先抖后坠，得换地方站；追过来的妖怪站在上头，就一起下去
        if (st.crumble && r.order && (r.supplyT -= dt) <= 0) { r.supplyT = this.w.field.perils.crumble(P.x, P.z) ? st.crumble * (r.order > 2 ? 0.8 : 1) : 0.4; if (!r.talked && r.supplyT > 0.5) { r.talked = true; s.bus.emit('notice', { text: '脚下一抖就走开，把妖怪留在裂块上', tone: 'good' }); } }
        if (r.t >= st.time!) { if (st.crumble) { this.w.field.perils.mend(); for (const id of r.units) { const a = s.byId.get(id); if (a && !a.dead) s.despawn(a); } } this.progress(q); } break;
      case 'defend': {
        if (!r.on) return; if (d(r.home) > BOUND) { if (!r.miss) s.bus.emit('notice', { text: `离${st.label ?? '这里'}太远，${GRACE} 秒内回到圈里`, tone: 'bad' }); if ((r.miss += dt) > GRACE) this.lapse(r); return; } r.miss = 0; r.t += dt; this.rush(r, r.home.x, r.home.z, dt); if (r.t >= st.time!) this.progress(q, st.count ?? 1); break;
      }
      case 'escort': {
        const a = r.unit; if (!a || a.dead) return; const L = d(a); const o = r.objs[0]; if (o) { o.x = a.x; o.z = a.z; } const threat = s.enemiesIn(P, a.x, a.z, 4.5).length > 0;
        if (!r.on) { a.wantX = a.wantZ = 0; if (L < 7) { r.on = true; a.waiting = false; r.waveT = 5; if (!st.waves?.every) { r.home = { x: a.x, z: a.z }; this.calm(P, r.spots[0]!); } this.emit(q, 'progress'); } return; }
        a.life = a.maxLife; const e = r.spots[0]!;
        // 人跟着你走，你到她就到；灯自己漂，路上有怪会等你
        if (a.defId !== 'river_lamp') { if (st.waves?.every) this.wave(r, a.x, a.z, dt, 18); else this.halts(r, e); r.supplyT = L > 6 ? r.supplyT - dt : 3; if (L > 16 || r.supplyT < 0) { r.supplyT = 3; const g = s.map.grid.nearest(P.x - dx(P.facing) * 3, P.z - dz(P.facing) * 3, 0.4, 5); if (g) a.teleport(g.x, g.z); r.nav.path = null; } if (L > 2.6) { if ((r.miss -= dt) <= 0) { r.miss = 0.3; r.nav.path = null; } walkTo(s, a, r.nav, P.x, P.z, Math.max(5.6, P.stats.get('moveSpeed')) * (L > 5 ? 1.35 : 1), dt); } else a.wantX = a.wantZ = 0; if (hyp(P.x - e.x, P.z - e.z) < 5 && L < 9) this.progress(q); break; }
        if (L > 12) { a.wantX = a.wantZ = 0; return; } this.wave(r, a.x, a.z, dt, 18); if (walkTo(s, a, r.nav, e.x, e.z, threat ? 1.2 : a.stats.get('moveSpeed'), dt)) this.progress(q); break;
      }
      case 'chase': {
        const a = r.unit; if (!a || a.dead) return; if (!r.on) { a.wantX = a.wantZ = 0; if (d(a) < 11 || a.life < a.maxLife) { r.on = true; r.t = 0; r.flee = 3; } return; } r.t += dt; if (r.t > (st.time ?? 50)) { a.life = a.maxLife; const h = r.home; s.despawn(a); this.fail(r); void h; return; }
        // 逃 3–4 秒，停下喘 1.1 秒：追得上，但得追
        r.flee -= dt; if (a.stunned || a.rooted || a.staggerT > 0) return; if (r.flee < 0) { a.wantX = a.wantZ = 0; if (r.flee < -1.1) { r.flee = s.rng.range(2.6, 4); r.nav.path = null; } return; }
        if (!r.nav.path) { let best: Pt | null = null, bs = -1e9; for (let i = 0; i < 14; i++) { const u = dirOf(a.x - P.x, a.z - P.z) + s.rng.range(-1.7, 1.7), L = s.rng.range(9, 17); const g = s.map.grid.nearest(a.x + dx(u) * L, a.z + dz(u) * L, 0.6, 4); if (!g) continue; const v = hyp(g.x - P.x, g.z - P.z) - hyp(g.x - r.home.x, g.z - r.home.z) * 0.55; if (v > bs) { bs = v; best = g; } } r.nav.path = best ? s.map.grid.findPath(a.x, a.z, best.x, best.z, 0.4, 6000) : null; }
        const p = r.nav.path?.at(-1); if (p && walkTo(s, a, r.nav, p.x, p.z, a.stats.get('moveSpeed') * (1 - a.slow), dt)) r.nav.path = null; if (s.tick % 90 === 0) spawnDrop(s, { kind: 'ember', amount: 1, name: '余烬' }, a.x, a.z); break;
      }
      case 'interact': if (r.units.size) { if (!this.left(r).length) this.progress(q); break; } if (st.time && r.on) { r.t += dt; if (r.t > st.time) this.fail(r); } break;
      case 'kill': {
        if (st.tier && st.target !== 'any') { const a = r.unit; if (a && !a.dead && a.ai?.mode !== 'idle' && d(a) < 26) { r.t += dt; if (st.waves) { if (!r.on) { r.on = true; r.waveT = st.waves.every * 0.6; } this.wave(r, a.x, a.z, dt, 14); } } else if (!a || a.dead) { if ((r.supplyT -= dt) < 0) { r.supplyT = 6; this.named(r, r.home, st.tier); } } break; }
        if (st.at) { if (!this.left(r).length && (r.supplyT -= dt) < 0) { r.supplyT = 6; this.band(r); } break; } this.supply(r, st.target, dt); break;
      }
      case 'boss': if (!this.due && this.fallen() && !this.w.telling) { const b = s.map.marker('boss'); if (b && d(b) < 10) this.hear(q); } break;
      case 'collect': this.supply(r, st.drop?.from ?? 'any', dt); break;
      default: break;
    }
  }
  private bare = 0;
  /** 路上不空：第二、三幕里连着三秒身边没怪，就把远处一队没醒的挪到前头路上（画面之外）。只挪不加。 */
  private fillRoad(): void {
    const s = this.sim, P = s.player, m = s.map; if (m.def.act < 2 || m.def.kind === 'town' || m.def.kind === 'rift' || P.dead || s.enemiesIn(P, P.x, P.z, 18).length) { this.bare = 0; return; } if ((this.bare += 0.25) < 3) return;
    const g = this.guides().find((k) => k.tracked), run = g && this.runs.get(g.quest); if (!g || run?.on && /escort|defend|survive/.test(run.step.kind) || hyp(g.near.x - P.x, g.near.z - P.z) < 20) return; this.bare = 1;
    const path = m.grid.findPath(P.x, P.z, g.near.x, g.near.z, 0.5, 120000); if (!path) return; let L = 0, px = P.x, pz = P.z, c: Pt | null = null; const ahead: Pt[] = []; for (const k of path) { const d = hyp(k.x - px, k.z - pz), n = Math.max(1, Math.ceil(d / 3)); for (let i = 1; i <= n; i++) { const q = { x: px + ((k.x - px) * i) / n, z: pz + ((k.z - pz) * i) / n }; L += d / n; ahead.push(q); if (!c && L > 24 && hyp(q.x - P.x, q.z - P.z) > 21) c = q; } px = k.x; pz = k.z; if (L > 36) break; } if (!c) return;
    // 前头二十几步内本就有怪，不必挪
    if (ahead.some((q, i) => i < 11 && s.enemiesIn(P, q.x, q.z, 9).length)) return;
    const packs = new Map<number, Actor[]>(); for (const a of s.actors) if (a.kind === 'monster' && !a.dead && !a.good && a.pack && a.pack < 70000) packs.set(a.pack, [...(packs.get(a.pack) ?? []), a]); let best: Actor[] | null = null, bd = 1e9;
    for (const l of packs.values()) { const a = l[0]!, d = hyp(a.x - c.x, a.z - c.z); if (l.length < 2 || d > bd || l.some((b) => b.ai?.mode !== 'idle' || b.elite || b.hidden || hyp(b.x - P.x, b.z - P.z) < 28)) continue; bd = d; best = l; }
    best?.forEach((a, i) => { const u = i * 2.4, q = m.grid.nearest(c!.x + dx(u) * 0.75 * Math.sqrt(i), c!.z + dz(u) * 0.75 * Math.sqrt(i), a.radius + 0.1, 5) ?? c!; a.teleport(q.x, q.z); a.facing = dirOf(P.x - q.x, P.z - q.z); if (a.ai) { a.ai.homeX = a.ai.goalX = q.x; a.ai.homeZ = a.ai.goalZ = q.z; } });
  }
  /** 陪走的路上只留两处遭遇：走到三分之一、三分之二时，前头各拦一队。 */
  private halts(r: Run, e: Pt): void {
    const s = this.sim, P = s.player, D = hyp(e.x - r.home.x, e.z - r.home.z), left = hyp(e.x - P.x, e.z - P.z); if (r.order > 1 || left > D * (1 - (r.order + 1) / 3)) return; r.order++;
    const path = s.map.grid.findPath(P.x, P.z, e.x, e.z, 0.5, 80000) ?? [e]; let c = path[0]!, L = 0, px = P.x, pz = P.z; for (const k of path) { L += hyp(k.x - px, k.z - pz); px = k.x; pz = k.z; c = k; if (L > 9) break; } spawnWave(s, r.step.waves!.spawn, c.x, c.z, { r0: 0.5, r1: 3.5 });
  }
  /** 清掉这条路上还没醒的怪，把地方留给安排好的遭遇。画面里看得见的不动。 */
  private calm(a: Pt, b: Pt): void {
    const s = this.sim, path = s.map.grid.findPath(a.x, a.z, b.x, b.z, 0.5, 80000); if (!path) return; for (const m of [...s.actors]) if (m.kind === 'monster' && !m.dead && !m.good && !m.elite && m.ai?.mode === 'idle' && hyp(m.x - a.x, m.z - a.z) > 24 && path.some((k) => hyp(k.x - m.x, k.z - m.z) < 10)) s.despawn(m);
  }
  /** 本区目标怪已打光而计数未满：在前方补一小队，任务不会卡死。 */
  private supply(r: Run, target: string, dt: number): void { if ((r.supplyT -= dt) > 0) return; r.supplyT = 5; const s = this.sim, id = monsterOf(target); if (r.step.tier === 'gold') { if (!s.actors.some((a) => !a.dead && !a.good && a.tier === 'gold' && this.w.reachable(a.x, a.z))) spawnWave(s, 'gold:1,any:5', s.player.x, s.player.z, { r0: 12, r1: 17 }); return; } const n = s.actors.filter((a) => a.kind === 'monster' && !a.dead && (target === 'any' || a.defId === id) && this.w.reachable(a.x, a.z)).length; if (n < 3) spawnWave(s, target === 'any' ? 'any:8' : `${target}:6`, s.player.x, s.player.z, { r0: 12, r1: 17 }); }

  // ═════ 目标指引（追踪栏、小地图、bot） ═════
  /** 离主角的路程；出了流场窗口就用直线加一截，隔墙的不会被当成最近 */
  private walk(x: number, z: number): number { const d = this.paced(x, z); return d < 1e8 ? d : hyp(x - this.sim.player.x, z - this.sim.player.z) + 30; }
  /** 流场量出的真路程；门、箱子嵌在墙里，量到它跟前站得住的那一点。量不到为 Infinity */
  private paced(x: number, z: number): number { const f = this.w.foothold(x, z, 6); return f ? this.sim.flow.distance(f.x, f.z) : Infinity; }
  /** 几处可去时指最近的一处，指了就不换；只有走近了别处、且确知少走 8 米以上才改指。估算的路程不作数，否则标记会在两处之间来回跳，跟着走就原地折返。 */
  private aimAt<T extends Pt & { id: number }>(id: string, l: readonly T[]): T | null {
    const was = l.find((o) => o.id === this.aim.get(id)); let b: T | null = null, bd = 1e9; for (const o of l) { const d = this.walk(o.x, o.z); if (d < bd) { bd = d; b = o; } }
    if (was && b && b !== was) { const d = this.paced(b.x, b.z); if (!(d < 24 && d + 8 < this.walk(was.x, was.z))) b = was; } if (b) this.aim.set(id, b.id); return b;
  }
  /** 当前步骤在本区的去处；不在本区时给出通往目标区的出口。 */
  target(id: string): { x: number; z: number; what: 'use' | 'kill' | 'talk' | 'go' | 'stay' | 'exit'; id: number } | null {
    const s = this.sim, S = this.state(id), q = DB.quests.get(id); if (!S || S.done || !q || !s.map) return null; const st = q.steps[S.step]!, P = s.player, here = s.map.def.id, area = st.kind === 'reach' ? st.target : st.area ?? here;
    if (area !== here) { const o = this.w.exitTowards(area); return o ? { x: o.x, z: o.z, what: 'exit', id: o.id } : null; } const r = this.runs.get(id); const near = (l: { x: number; z: number; id: number }[]) => this.aimAt(id, l);
    if (st.kind === 'talk' || st.kind === 'choice') { const o = s.objects.find((k) => k.kind === 'npc' && k.def === st.target); return o ? { x: o.x, z: o.z, what: 'talk', id: o.id } : null; } if (!r) return null;
    if (st.kind === 'escort' && r.unit && r.on && r.unit.defId !== 'river_lamp') return { ...r.spots[0]!, what: 'go', id: 0 }; if (st.kind === 'escort' && r.unit) return { x: r.unit.x, z: r.unit.z, what: 'stay', id: 0 }; if (st.kind === 'defend' && r.on) return { ...r.home, what: 'stay', id: 0 }; if (st.kind === 'survive' && st.prop && st.at && !r.on) return { ...r.home, what: 'go', id: 0 }; if (st.kind === 'survive') return { x: P.x, z: P.z, what: 'stay', id: 0 };
    if (st.kind === 'track' && r.objs[0]) { const o = r.objs[0]; return { x: o.x, z: o.z, what: 'use', id: o.id }; }
    if (st.kind === 'puzzle') { const o = r.objs.find((k) => k.data.endsWith(':' + st.order![S.progress])); return o ? { x: o.x, z: o.z, what: 'use', id: o.id } : null; }
    if (r.units.size && (st.kind === 'interact' || st.kind === 'kill' && st.at && !st.tier)) { const m = near(this.left(r)); if (m) return { x: m.x, z: m.z, what: 'kill', id: m.id }; }
    if (r.objs.length) { const o = near(r.objs.filter((k) => !k.used)); if (o) return { x: o.x, z: o.z, what: 'use', id: o.id }; }
    if (r.unit && !r.unit.dead) return { x: r.unit.x, z: r.unit.z, what: 'kill', id: r.unit.id }; if (st.kind === 'boss') { const m = s.map.marker('boss'); return m ? { x: m.x, z: m.z, what: 'kill', id: 0 } : null; }
    const t = st.kind === 'collect' ? st.drop?.from ?? 'any' : st.target, k = monsterOf(t); const m = near(s.actors.filter((a) => a.kind === 'monster' && !a.dead && (t === 'any' || a.defId === k) && (st.tier !== 'gold' || a.tier === 'gold') && this.w.reachable(a.x, a.z))); return m ? { x: m.x, z: m.z, what: 'kill', id: m.id } : null;
  }
  /** 指路：每个未了结的任务恰好一条，坐标必在本区、必走得到。只有“入秘境”这一步在野外没有。 */
  guides(): Guide[] { const out: Guide[] = []; if (!this.sim.map) return out; const tr = this.w.tracked(); for (const [id, S] of Object.entries(this.sim.hero.quests)) { const q = DB.quests.get(id), st = q?.steps[S.step]; if (!q || S.done || !st) continue; /* 秘境随处能进：在野外没有要走去的地方，不拿箭头往镇上赶人 */ if (st.kind === 'event' && !/town|rift/.test(this.sim.map.def.kind)) continue; const last = S.step === q.steps.length - 1 && S.step > 0 && (st.kind === 'talk' || st.kind === 'choice'); out.push({ quest: id, tone: last ? 'turnin' : q.kind === 'main' ? 'main' : 'side', tracked: id === tr, ...this.guide(q, st, S.progress) }); } return out; }
  private guide(q: QuestDef, st: QuestStep, prog: number): Omit<Guide, 'quest' | 'tone' | 'tracked'> {
    const s = this.sim, m = s.map, P = s.player, here = m.def.id, rift = st.kind === 'event' && here !== 'rift', area = st.kind === 'event' ? (rift ? 'qixia_town' : 'rift') : st.kind === 'reach' ? st.target : st.area ?? here;
    const at = (x: number, z: number): Pt => this.w.foothold(x, z, 40) ?? { x: P.x, z: P.z };
    // 人在烬渊里，不管追踪哪条任务，眼下都是先打穿这一层，再从光门出去
    if (here === 'rift') { const g = this.inRift(q.id, at); if (g) return g; }
    if (area !== here) { const o = this.w.wayTo(area), nm = (a: string): string => DB.areas.get(a)?.name ?? DB.areaTexts.get(a)?.name ?? ''; if (o) { const hop = o.kind === 'waypoint' || !DB.areas.has(o.data) ? area : o.data, near = at(o.x, o.z); return { kind: 'exit', ...near, near, id: o.id, r: 0, what: 'exit', area, next: { area: hop, name: nm(hop) }, label: (o.kind === 'waypoint' ? '渡石·' : '出口·') + (nm(hop) || o.label) }; } const k = m.marker('start') ?? P, near = at(k.x, k.z); return { kind: 'exit', ...near, near, id: 0, r: 4, what: 'exit', area, next: { area, name: nm(area) }, label: '回城' }; }
    if (st.kind === 'event') { const o = rift ? s.objects.find((k) => k.data === 'rift') : null; if (o) { const near = at(o.x, o.z); return { kind: 'point', ...near, near, id: o.id, r: 0, what: 'use', area, label: o.label }; } }
    const t = this.target(q.id), r = this.runs.get(q.id), many = (st.kind === 'kill' || st.kind === 'collect') && !st.name;
    const foe = (d: string): string => (d === 'any' ? '妖怪' : DB.monsters.get(monsterOf(d))?.name ?? DB.bestiary.get(d)?.name ?? '敌人');
    const label = st.kind === 'talk' || st.kind === 'choice' ? DB.npcs.get(st.target)?.name ?? st.label : st.kind === 'escort' ? (r?.on && r.unit?.defId !== 'river_lamp' ? '目的地' : DB.npcs.get(st.target)?.name ?? st.label) : st.kind === 'survive' ? (st.prop && st.at && !r?.on ? st.label : '守在这里') : st.kind === 'collect' ? foe(st.drop?.from ?? 'any') : st.kind === 'puzzle' ? `${st.label ?? ''}·${st.order?.[prog] ?? ''}` : st.name ?? (st.kind === 'kill' || st.kind === 'boss' ? (st.tier === 'gold' ? '金名精英' : foe(st.target)) : st.label);
    const hunt = st.kind === 'interact' && st.at === 'branch', kind: Guide['kind'] = many || st.kind === 'event' ? 'kill' : st.kind === 'talk' || st.kind === 'choice' ? 'npc' : st.kind === 'escort' ? 'escort' : st.kind === 'survive' || st.kind === 'defend' && r?.on ? 'hold' : hunt ? 'search' : st.kind === 'kill' || st.kind === 'boss' || st.kind === 'chase' ? 'boss' : 'point';
    if (t) { const near = at(t.x, t.z), a = (t.id * 2.4) % 6.28, c = hunt ? at(near.x + dx(a) * 4, near.z + dz(a) * 4) : near; return { kind, ...(hyp(c.x - near.x, c.z - near.z) < 8 && m.grid.clear(c.x, c.z, near.x, near.z, 0.4) ? c : near), near, id: t.id, r: hunt ? 9 : many ? 10 : t.what === 'stay' ? (st.kind === 'defend' ? BOUND : st.kind === 'survive' ? 12 : 0) : 0, what: st.kind === 'defend' && r?.on && r.miss > 0 ? 'go' : t.what, area, label: label ?? '目标' }; }
    // 没有现成的目标：有定点给定点，要杀的给前头路上会刷怪的一段
    if (st.at && !many) { const k = this.spotsFor(st.at, 1, q.id + this.state(q.id)!.step)[0]!, near = at(k.x, k.z); return { kind, ...near, near, id: 0, r: 6, what: 'go', area, label: label ?? '目标' }; }
    const sp = m.spine, i = this.alongSpine(P); let j = i, L = 0; while (j + 1 < sp.length && (L < 26 || j % 12)) { L += hyp(sp[j + 1]!.x - sp[j]!.x, sp[j + 1]!.z - sp[j]!.z); j++; } if (L < 8) j = Math.max(0, Math.floor(sp.length * 0.6)); let p = at(sp[j]!.x, sp[j]!.z); while (j > 0 && !this.w.reachable(p.x, p.z)) { j--; p = at(sp[j]!.x, sp[j]!.z); }
    return { kind, ...p, near: p, id: 0, r: 16, what: many || st.kind === 'event' ? 'kill' : 'go', area, label: label ?? '敌人' };
  }
  private inRift(id: string, at: (x: number, z: number) => Pt): Omit<Guide, 'quest' | 'tone' | 'tracked'> | null {
    const s = this.sim, P = s.player, run = this.w.rf.run, b = run?.phase === 'guard' ? s.byId.get(run.guardian) : null; const to = (o: { id: number; x: number; z: number }, g: Pick<Guide, 'kind' | 'r' | 'what' | 'area' | 'label' | 'next'>): Omit<Guide, 'quest' | 'tone' | 'tracked'> => { const near = at(o.x, o.z); return { ...near, near, id: o.id, ...g }; };
    if (run?.phase === 'done') { const o = s.objects.find((k) => k.def === 'portal' && !k.used); return o ? to(o, { kind: 'point', r: 0, what: 'use', area: 'rift', label: '光门' }) : null; }
    if (b && !b.dead) return to(b, { kind: 'boss', r: 0, what: 'kill', area: 'rift', label: '守渊者' });
    const n = this.aimAt(id, s.actors.filter((a) => a.kind === 'monster' && !a.dead && !a.good && this.w.reachable(a.x, a.z)));
    if (!n) return null; return to(n, { kind: 'kill', r: 10, what: 'kill', area: 'rift', label: '妖怪' });
  }
  timeLeft(id: string): number | undefined { const r = this.runs.get(id), t = r?.step.time; return r && t && !/^(defend|survive)$/.test(r.step.kind) && r.on ? Math.max(0, t - r.t) : undefined; }
  life(id: string): number | undefined { const u = this.runs.get(id)?.unit; return u?.good ? clamp(u.life / u.maxLife, 0, 1) : undefined; }
}
