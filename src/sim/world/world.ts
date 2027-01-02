import type { AreaDef, CinematicDef, DialogueDef, QuestDef } from '../../data/types';
import { DB, need } from '../../data/registry';
import { dx, dz, hyp } from '../../core/math';
import type { EventMap } from '../../core/events';
import type { AreaMap, FlowField, Marker } from '../../world';
import type { Actor } from '../actor';
import type { Drop } from '../loot';
import type { Result } from '../crafting';
import { makeCtx } from '../actions';
import { strike } from '../combat';
import { BasicWorld, type CaseView, type EventView, type Guide, type QuestView, type RiftOffer, type RiftView, type Verdict, type Waypoint } from '../world_api';
import type { Sim, WorldObject } from '../sim';
import { Cases } from './cases';
import { Events, type Ev } from './events';
import { chatter } from '../chatter';
import { tellSuits } from '../itemeval';
import { Fog } from './fog';
import { Home, nightOf } from './home';
import { Quests, type Run } from './quests';
import { Rift, deepest, offerAt, type RiftRun } from './rift';
import { giftText } from './seals';
import { Field, spill } from './field';
import { addObject, monsterOf, removeObjects, spawnUnit, spawnWave, walkTo } from './spawn';

/** 主角的世界侧存档。 */
export interface WorldSave { seeds: Record<string, number>; fog: Record<string, string>; cp: { area: string; x: number; z: number } | null; portal: { area: string; x: number; z: number } | null; /** 开过的箱子(区域:种子:位置) → 开时的游玩秒数 */ opened?: Record<string, number>; /** 没走完的秘境；选中的层；从哪儿进的渊，出来就回哪儿 */ rift?: RiftRun | null; pick?: number; away?: { area: string; x: number; z: number; dir: number } | null }
export const newWorldSave = (): WorldSave => ({ seeds: {}, fog: {}, cp: null, portal: null });
export interface Trap { x: number; z: number; dir: number; kind: 'spikes' | 'fire'; phase: number; up: number; hit: Set<number> }
interface Gate { obj: WorldObject; undo: Map<number, number>; quest: string; step: number }
/** 离开一区后短时保留现场：回城卖货再回来，怪、箱、掉落照旧。 */
interface Instance { id: string; seed: number; map: AreaMap; flow: FlowField; actors: Actor[]; objects: WorldObject[]; drops: Drop[]; runs: Map<string, Run>; events: Ev[]; gates: Gate[]; traps: Trap[]; boss: number; at: number }
const KEEP = 3, KEEP_SEC = 900, CHANNEL = 2.2, RECALL_WAIT = 1.5, AFTERGLOW = 5;
/** 发现主角时的喊话，每句不过八字。 */
const HAIL: Record<string, string[]> = { bandit_blade: ['留下买路钱！', '又来个送钱的！', '弟兄们，上！'], paper_doll: ['该喝药了。', '留下来陪我们。', '还差一口人。'] };
const no = (reason: string): { ok: false; reason: string } => ({ ok: false, reason }), OK = { ok: true } as const;

/** 剧情/任务/事件/传送的运行时。规则见 docs/STORY.md §6，UI 契约见 world_api.ts。 */
export class World extends BasicWorld {
  readonly q = new Quests(this); readonly ev = new Events(this); readonly rf = new Rift(this); readonly cs = new Cases(this); readonly home = new Home(this); fog!: Fog; traps: Trap[] = []; bossId = 0;
  private reach: { map: AreaMap; n: number; seen: Uint8Array } | null = null;
  /** 旁白叠在能走能打的画面上，不黑屏。 */
  narrate(c: CinematicDef): void { for (const l of c.lines) if (!l.cls || l.cls === this.sim.hero.cls) this.lines.push({ id: 'narrator', name: '', text: l.text, time: l.hold }); }
  /** 与主角脚下连通的可走格。封门、围死的夹角都算走不到；图或封门变了才重算。 */
  private reached(): Uint8Array | null {
    const s = this.sim, g = s.map.grid, R = 0.42, c = this.reach; if (c && c.map === s.map && c.n === this.gates.length) return c.seen; const q = g.nearest(s.player.x, s.player.z, R); if (!q) return null;
    const seen = new Uint8Array(g.cols * g.rows), st = [g.cz(q.z) * g.cols + g.cx(q.x)]; seen[st[0]!] = 1; while (st.length) { const k = st.pop()!; for (const d of [1, -1, g.cols, -g.cols]) { const n = k + d; if (n < 0 || n >= seen.length || seen[n] || g.sdf[n]! < R) continue; seen[n] = 1; st.push(n); } } this.reach = { map: s.map, n: this.gates.length, seen }; return seen;
  }
  /** 离 (x,z) 最近、主角走得到的一点；max 米内没有则 null。 */
  foothold(x: number, z: number, max = 16): { x: number; z: number } | null {
    const l = this.reached(), g = this.sim.map.grid; if (!l) return { x, z }; const cx = g.cx(x), cz = g.cz(z), at = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < g.cols && j < g.rows && !!l[j * g.cols + i]; if (at(cx, cz)) return { x, z };
    let b: { x: number; z: number } | null = null, bd = 1e9; const N = Math.ceil(max / g.cell); for (let r = 1; r <= N && (r - 1) * g.cell < bd; r++) for (let i = -r; i <= r; i++) for (const [u, v] of [[i, -r], [i, r], [-r, i], [r, i]] as const) { if (!at(cx + u, cz + v)) continue; const px = g.wx(cx + u), pz = g.wz(cz + v), d = hyp(px - x, pz - z); if (d < bd) { bd = d; b = { x: px, z: pz }; } } return b;
  }
  /** 任务指引与补怪只认走得到的地方。 */
  reachable(x: number, z: number): boolean { return !!this.foothold(x, z, 1.2); }
  private insts: Instance[] = []; private gates: Gate[] = []; private lines: { id: string; name: string; text: string; time?: number }[] = []; private lineT = 0; /** wait>0：回城已记住，等收招站稳 */ private chan: { t: number; x: number; z: number; wait: number } | null = null; private root = ''; private next = ''; private barkT = 4; private trapSrc: Actor | null = null;
  /** 当前正在播的字幕对白之外，正等 UI 处理的对白 id（无头 bot 读它）。 */
  asking: string | null = null;
  constructor(override readonly sim: Sim) { super(sim); this.field = new Field(sim); }
  get save(): WorldSave { return (this.sim.hero.world ??= newWorldSave()); }

  // ═════ 进出区域 ═════
  seedOf(area: string): number { if (area === 'rift') return this.rf.run?.seed ?? 1; return (this.save.seeds[area] ??= this.sim.rng.int(1, 1e9)); }
  /** Sim.enterArea 开头：收起旧区，尝试取回新区。 */
  swap(id: string, seed: number): Instance | null {
    const s = this.sim; this.persist(); this.pend = null; this.gateQ = null; this.sitT = 0; this.q.due = null; this.chan = null; this.trapSrc = null; this.lines = [];
    if (s.map) { this.insts = this.insts.filter((i) => i.id !== s.map.def.id); this.insts.push({ id: s.map.def.id, seed: s.areaSeed, map: s.map, flow: s.flow, actors: s.actors.filter((a) => a !== s.player && !(a.good && a.owner)), objects: s.objects, drops: s.drops, runs: this.q.runs, events: this.ev.list, gates: this.gates, traps: this.traps, boss: this.bossId, at: s.time }); }
    const home = this.save.away?.area; /* 人在渊里时，进来的那处一直留着：刷得再久，回去还是原样 */ this.insts = this.insts.filter((i) => (i.id === home || s.time - i.at < KEEP_SEC) && (i.id !== id || DB.areas.get(id)?.kind !== 'town' || i.map.def === this.areaOf(id))); while (this.insts.length > KEEP) this.insts.splice(this.insts.findIndex((i) => i.id !== home), 1); const k = this.insts.findIndex((i) => i.id === id && i.seed === seed); if (k < 0) return null; const i = this.insts.splice(k, 1)[0]!;
    for (const a of i.actors) if (a.ai && a.kind === 'monster' && !a.dead && a.ai.mode !== 'ambush') { a.ai.mode = 'idle'; a.ai.homeX = a.x; a.ai.homeZ = a.z; } return i;
  }
  /** 开过的箱子随存档走，与留存现场同样久：读档不能反复开同一只。 */
  private chestKey(x: number, z: number): string { return `${this.sim.map.def.id}:${this.sim.areaSeed}:${Math.round(x)},${Math.round(z)}`; }
  opened(o: { x: number; z: number }): void { if (this.sim.map.def.kind === 'rift') return; const now = this.sim.hero.playTime, l = (this.save.opened ??= {}); for (const [k, t] of Object.entries(l)) if (now - t > KEEP_SEC) delete l[k]; l[this.chestKey(o.x, o.z)] = now; }
  wasOpened(x: number, z: number): boolean { const t = this.save.opened?.[this.chestKey(x, z)]; return t !== undefined && this.sim.hero.playTime - t < KEEP_SEC; }
  /** 开新档/换档：丢弃一切现场。 */
  forget(): void { this.insts = []; this.rf.wake(); this.q.runs = new Map(); this.ev.list = []; }
  override get quiet(): boolean { return this.home.night; }
  override areaOf(id: string): AreaDef { if (id === 'rift') return this.rf.area() ?? need(DB.areas, id); const d = need(DB.areas, id), S = this.q.state('m3_home'); return d.night && S && !S.done ? nightOf(d) : d; }
  arrive(at: string | undefined, from: string | null): { x: number; z: number; dir: number } {
    const m = this.sim.map, st = m.marker('start') ?? { x: 0, z: 0, dir: 0 }, S = this.save, A = S.away; if (m.def.kind === 'rift') { const p = this.rf.run?.at, g = p && at !== 'start' && m.grid.nearest(p.x, p.z, 0.6, 10); return g ? { x: g.x, z: g.z, dir: 0 } : st; } S.away = null; if (A?.area === m.def.id && (at === 'away' || at === 'cp')) return { x: A.x, z: A.z, dir: A.dir }; if (at === 'cp' && this.save.cp?.area === m.def.id) return { ...this.save.cp, dir: 0 }; if (at === 'return' && this.save.portal?.area === m.def.id) { const p = this.save.portal; this.save.portal = null; return { ...p, dir: 0 }; }
    let k: Marker | undefined; if (at && at !== 'start') k = m.markers.find((q) => q.id === at || q.kind === at); if (!k && from && !at) { const e = m.def.exits.find((q) => q.to === from); if (e) k = m.markers.find((q) => q.kind === e.at || q.id === e.at); } if (!k || k.kind === 'start') return st;
    if (k.id === 'dock' && this.home.night) return this.home.ashore(k);
    // 离出口两三步，朝区内
    let b = m.spine[0] ?? st, bd = 1e9; for (const p of m.spine) { const d = Math.abs(hyp(p.x - k.x, p.z - k.z) - 3.4); if (d < bd) { bd = d; b = p; } } const g = m.grid.nearest(b.x, b.z, 0.6, 6) ?? k; return { x: g.x, z: g.z, dir: Math.atan2(g.x - k.x, g.z - k.z) };
  }
  /** Sim.enterArea 结尾：布置任务、事件、NPC。 */
  entered(kept: Instance | null, first: boolean): void {
    const s = this.sim, m = s.map, def = m.def; this.fog = new Fog(m, this.save.fog[def.id]); if (def.kind === 'town') this.fog.data.fill(1); this.folk = []; this.field.enter();
    s.after(1, () => tellSuits(s));
    if (kept) { this.q.runs = kept.runs; this.ev.list = kept.events; this.gates = kept.gates; this.traps = kept.traps; this.bossId = kept.boss; for (const [id, r] of [...kept.runs]) { const S = this.q.state(id); if (!S || S.done || S.step !== r.si) kept.runs.delete(id); } }
    else { this.q.runs = new Map(); this.ev.list = []; this.gates = []; this.bossId = 0; this.traps = m.markersOf('trap').map((k, i) => ({ x: k.x, z: k.z, dir: k.dir, kind: k.data === 'fire' ? 'fire' : 'spikes', phase: (i * 0.37) % 1, up: 0, hit: new Set() })); if (!s.debug.noSpawn) { this.townsfolk(); this.ev.populate(); this.exitObjects(); } }
    // 结局落幕，人已经站在镇上祭坛边：下一件事就在眼前
    if (!this.hooked) { this.hooked = true; s.bus.on('actor:aggro', (e) => this.hail(e)); s.bus.on('cinematic', (e) => { if (e.phase === 'end') { this.film = 0; this.cs.scrolled(e.id); this.home.rest(e.id); } if (e.phase === 'end' && e.id === 'interlude_2') this.settle(); }); }
    // 旧存档里步骤数变少了的任务，停在最后一步
    for (const [id, S] of Object.entries(s.hero.quests)) { const q = DB.quests.get(id); if (q && !S.done && S.step >= q.steps.length) { S.step = q.steps.length - 1; S.progress = 0; } }
    // 渡石都立在进门几步：旧存档走过的地方一并点亮
    for (const a of DB.areas.values()) if (a.waypoint && a.id !== def.id && s.hero.seen['area:' + a.id]) s.hero.seen['wp:' + a.id] = true;
    if (def.kind === 'town') s.hero.seen['flag:drizzle'] = !!s.hero.seen['flag:paper_told'] && s.rng.chance(0.25);
    if (s.debug.noSpawn) return; this.settle(); this.home.enter(); this.cs.enter(); this.rf.enter(); if (this.save.portal && def.kind === 'town') this.portalObject(); this.relief(); this.refreshGates(); const runs = this.q.runs; this.q.auto(); for (const [id, S] of Object.entries(s.hero.quests)) if (!S.done && !runs.has(id)) this.q.wake(id); this.maybeBoss();
    if (first) { const t = DB.areaTexts.get(def.id); if (t?.first) this.voice('narrator', '', t.first); }
  }
  /** 南廊尽头那副空甲：轮到陪末班去交班时就靠在那里；交完班，末班挨着它坐下，往后每次来都在。 */
  static readonly BLINK = 0.52; private sitT = 0;
  relief(): void {
    const s = this.sim, S = this.q.state('m3_2'); if (s.map?.def.id !== 'tiangong_ruin' || !S || !S.done && S.step < 2 || s.debug.noSpawn) return; const have = (d: string): boolean => s.objects.some((o) => o.def === d), e = this.q.spotsFor('branch', 1, 'm3_2dst')[0]!, /* 让开箱子、线索和柱子，横枪的枪尾伸出去 1.6 米；只看图上的标记，箱子开没开都落在同一处 */ busy = [...s.map.markers.filter((k) => k.kind !== 'branch'), ...[...DB.cases.values()].flatMap((k) => k.clues).filter((c) => c.area === s.map.def.id && typeof c.at === 'string').map((c) => this.q.spotsFor(c.at as 'branch', 1, 'clue:' + c.id)[0]!)], l = [0, 2.6, 3.6].flatMap((r) => (r ? [0, 1, 2, 3, 4, 5, 6, 7] : [0]).map((i) => s.map.grid.nearest(e.x + Math.sin(i * 0.785) * r, e.z + Math.cos(i * 0.785) * r, 1.8, 1.5))).filter((k) => !!k), p = l.find((k) => busy.every((b) => hyp(b.x - k.x, b.z - k.z) > 2.6)) ?? l[0] ?? e, put = (def: string): void => { if (!have(def)) addObject(s, { kind: 'custom', def, x: p.x, z: p.z, dir: -0.7, radius: 0, used: true, label: '' }); };
    put('guard_empty'); if (S.done || S.step > 2) put('guard_rest');
  }
  /** 他坐下：黑的那一刻人换成静物，亮起来停一停，再给下一个目标。 */
  private sitDown(): void {
    const s = this.sim, o = s.objects.find((k) => k.def === 'guard_empty'), c = o ?? s.player; this.sitT = s.time + 2.2; this.hush(); this.speak(DB.dialogues.get('q32_sit')!); s.cine = { x: c.x, z: c.z, until: s.time + 2.2, dist: 9 }; s.bus.emit('story:beat', { id: 'blink', x: c.x, z: c.z });
    s.after(World.BLINK, () => { for (const a of s.actors.filter((k) => k.defId === 'last_guard' && !k.dead)) this.removeNpc(a); if (o && !s.objects.some((k) => k.def === 'guard_rest')) addObject(s, { kind: 'custom', def: 'guard_rest', x: o.x, z: o.z, dir: o.dir, radius: 0, used: true, label: '' }); });
  }
  private exitObjects(): void { const m = this.sim.map; for (const e of m.def.exits) { const k = m.markers.find((q) => q.kind === e.at || q.id === e.at); if (k && DB.areas.has(e.to)) addObject(this.sim, { kind: 'exit', def: 'exit', x: k.x, z: k.z, dir: k.dir, radius: 1.2, label: e.label, data: e.to }); } if (m.def.id === 'qixia_town') { const k = m.markers.find((q) => q.id === 'rift')!; addObject(this.sim, { kind: 'custom', def: 'rift_altar', x: k.x, z: k.z, radius: 1.4, label: '烬渊', data: 'rift' }); } for (const k of m.markersOf('waypoint')) addObject(this.sim, { kind: 'waypoint', def: 'waypoint', x: k.x, z: k.z, dir: k.dir, radius: 1, label: '渡石', data: m.def.id }); }
  private portalObject(): void { const m = this.sim.map, k = m.markers.find((q) => q.id === 'portal') ?? m.marker('start')!; if (!this.sim.objects.some((o) => o.data === 'return')) addObject(this.sim, { kind: 'exit', def: 'portal', x: k.x, z: k.z, radius: 1, label: '回 ' + (DB.areas.get(this.save.portal!.area)?.name ?? ''), data: 'return' }); }
  /** 存档前写回迷雾等。 */
  persist(): void { const s = this.sim, r = this.rf.run, P = s.player; if (r && s.map?.def.kind === 'rift' && s.areaSeed === r.seed && !P.dead) r.at = { x: P.x, z: P.z }; if (!s.map || !this.fog || s.map.def.kind === 'rift' || s.map.def.kind === 'town') return; this.save.fog[s.map.def.id] = this.fog.save(); }

  // ═════ NPC ═════
  private townsfolk(): void { const s = this.sim; for (const k of s.map.markersOf('npc')) if (k.data && this.present(k.data)) this.addNpc(k.data, k.x, k.z, k.dir); }
  // 闲逛镇民：只走动，不搭话。镇子有人气，灯才值得守
  readonly field: Field;
  struck(f: (o: WorldObject) => boolean): void { this.field.perils.struck(f); }
  broken(o: WorldObject, dir: number): void { this.field.broken(o, dir); if (/lamp|lantern/.test(o.def)) spill(this.sim, o.x, o.z); }
  private folk: { a: Actor; nav: { path: { x: number; z: number }[] | null }; to: Marker | null; wait: number }[] = [];
  private stroll(dt: number): void {
    if (this.home.night) return; const s = this.sim, spots = s.map.markersOf('stroll'); if (!spots.length || s.debug.noSpawn) return;
    if (!this.folk.length) { let l = s.actors.filter((a) => a.defId === 'villager' && !a.dead); if (!l.length) l = s.rng.shuffle([...spots]).slice(0, 7).map((k, i) => { const g = s.map.grid.nearest(k.x, k.z, 0.4, 5) ?? k; return spawnUnit(s, { id: 'villager', name: '镇民', model: i % 3 === 2 ? 'npc_villager_old' : 'npc_villager', x: g.x, z: g.z, speed: 1.3, scale: 0.94 + (i % 4) * 0.03 }); }); this.folk = l.map((a) => ({ a, nav: { path: null }, to: null, wait: s.rng.range(0, 7) })); }
    for (const f of this.folk) { const { a } = f; if (f.wait > 0) { f.wait -= dt; a.wantX = a.wantZ = 0; continue; } f.to ??= s.rng.pick(spots.filter((k) => !this.folk.some((o) => o.to === k) && hyp(k.x - a.x, k.z - a.z) > 3)); if (walkTo(s, a, f.nav, f.to.x, f.to.z, 1.25, dt)) { f.to = null; f.nav.path = null; f.wait = s.rng.range(4, 11); a.wantX = a.wantZ = 0; } }
  }
  /** 无目幕二末连夜离镇，还了名才回来；阿生被救下就住进镇里。 */
  private present(id: string): boolean { if (id === 'double') return !this.home.night && this.q.done('m3_home') && !!this.sim.hero.seen['flag:named']; if (this.home.night) return false; if (id === 'weidu') return this.q.reached('m1_3', 6); if (id === 'wumu') return this.act() !== 3; return id !== 'asheng' || !!this.sim.hero.seen['flag:asheng_saved']; }
  /** 镇上谁在谁不在，进镇与幕间落幕时对一遍；无目走了，留下凳子和一盏热茶。 */
  private settle(): void {
    const s = this.sim, m = s.map; if (m?.def.kind !== 'town' || s.debug.noSpawn) return; for (const k of m.markersOf('npc')) if (k.data) { const a = s.actors.find((o) => o.kind === 'npc' && o.defId === k.data && !o.dead); if (a && !this.present(k.data)) this.removeNpc(a); else if (!a && this.present(k.data)) this.addNpc(k.data, k.x, k.z, k.dir); }
    if (this.present('double') && !s.actors.some((o) => o.defId === 'double' && !o.dead)) this.home.settleIn();
    const k = m.markersOf('npc').find((q) => q.data === 'wumu'), seat = s.objects.find((o) => o.data === 'seat'); if (!k || this.home.night) return; if (this.present('wumu')) { if (seat) removeObjects(s, [seat]); } else if (!seat) addObject(s, { kind: 'custom', def: 'town_table_set', x: k.x, z: k.z, dir: k.dir, radius: 0.9, label: '无目的凳子', data: 'seat' });
  }
  npcScale(id: string): { scale?: number } { return id === 'xiaoman' ? { scale: 0.68 } : {}; }
  addNpc(id: string, x: number, z: number, dir: number): Actor | null {
    const n = DB.npcs.get(id); if (!n) return null; const s = this.sim, g = s.map.grid.nearest(x, z, 0.35, 6) ?? { x, z }; const a = spawnUnit(s, { id, name: n.name, model: n.model, x: g.x, z: g.z, fixed: true, ...this.npcScale(id) }); a.facing = a.pfacing = dir; addObject(s, { kind: 'npc', def: id, x: g.x, z: g.z, dir, radius: 0.5, label: n.name, data: String(a.id) }); return a;
  }
  removeNpc(a: Actor): void { removeObjects(this.sim, this.sim.objects.filter((o) => o.kind === 'npc' && o.data === String(a.id))); this.sim.despawn(a); }
  dropNpc(id: string): void { const a = this.sim.actors.find((o) => o.kind === 'npc' && o.defId === id && !o.dead); if (a) { this.sim.bus.emit('fx', { id: 'summon_end', x: a.x, z: a.z, y: 0, dir: 0, scale: 1, actor: a.id }); this.removeNpc(a); } }

  // ═════ 台词 ═════
  voice(id: string, name: string, text: string, time?: number): void { this.lines.push({ id, name, text, ...(time ? { time } : {}) }); }
  /** 还没播出的话作废：人已经选了，别再催。 */
  hush(): void { this.lines = []; this.lineT = 0; }
  /** 播一段对白：旁白与战斗中的无选项对白走字幕，其余请 UI 弹出。 */
  say(id: string): void {
    const d = need(DB.dialogues, id); if (d.air) { this.speak(d); return; } if (d.key && this.sim.combatT > 0) { this.tell(id); return; } const cap = !d.choices && (d.npc === 'narrator' || this.sim.combatT > 0); if (!cap) { this.asking = id; this.sim.bus.emit('ui:open', { panel: 'dialogue', arg: id }); return; }
    this.sim.hero.seen['dlg:' + id] = true; for (const l of d.lines) this.voice(l.who, l.who === 'hero' ? this.sim.hero.name : DB.npcs.get(l.who)?.name ?? '', l.text);
  }
  /** 头目倒下后的话：先让他倒完。 */
  tell(id: string): void { this.pend = { id, t: 2.4 }; }
  /** 正有话要说、正在说、或绘卷还没放完。这段时间不推进、不出光门、不许走。 */
  get speaking(): boolean { return this.lines.length > 0 || this.lineT > 0; }
  get telling(): boolean { return this.sim.time < this.sitT || !!this.pend || !!this.asking || !!this.cue || this.film > 0; }
  /** 绘卷正放着：放映时世界停着，界面放完发 end；没有界面时四秒自己落幕。 */
  private film = 0; private gateQ: { x: number; z: number } | null = null;
  /** 关键对话等这一阵打完再开口：头目刚倒下，先让他倒完。 */
  private pend: { id: string; t: number } | null = null;
  /** 边走边说：逐句排队走字幕，不停手。 */
  private speak(d: DialogueDef): void { this.sim.hero.seen['dlg:' + d.id] = true; this.cs.hear(d.id); for (const l of d.lines) this.voice(l.who, l.who === 'hero' ? this.sim.hero.name : DB.npcs.get(l.who)?.name ?? '', l.text); }
  /** 放一支绘卷。看过即记下，案卷板可重看。 */
  show(id: string, t = 0): void { this.sim.hero.seen['cine:' + id] = true; this.cue = { id, t }; }
  override cases(): CaseView[] { return this.cs.list(); }
  override accuse(id: string, option: string): Verdict { return this.cs.accuse(id, option); }
  override leads(area: string): number { return this.cs.leads(area); }
  override heat(): number { return this.cs.heat(); }
  override drizzle(): boolean { return this.sim.map?.def.kind === 'town' && !!this.sim.hero.seen['flag:drizzle']; }
  /** 开铺子的镇民出了镇：只说任务里的话，镇上的闲话留到镇上说。 */
  private away(npc: string): boolean { return this.sim.map?.def.kind !== 'town' && !!DB.npcs.get(npc)?.services?.some((k) => k === 'waypoint' || k === 'rift'); }
  override dialogueFor(npc: string): DialogueDef | null { const c = this.cs.scripted(npc); return this.q.scripted(npc) ?? this.home.lampTalk(npc) ?? (c ? DB.dialogues.get(c) ?? null : null) ?? (this.away(npc) ? null : super.dialogueFor(npc)); }
  override hasNews(npc: string): boolean { return !!this.q.scripted(npc) || this.home.lampTalk(npc)?.id === 'k9' || !!this.cs.scripted(npc) || (!this.away(npc) && super.hasNews(npc)); }
  override finishDialogue(d: DialogueDef, choice: number): string | null {
    if (this.next !== d.id) this.root = d.id; this.asking = null; const had = new Set(Object.keys(this.sim.hero.quests)); let n = super.finishDialogue(d, choice); /* 同一段话三派各有说法的，挑自己那份 */ const own = `${n}_${this.sim.hero.cls}`; if (n && DB.dialogues.has(own)) n = own; const g = n ? DB.dialogues.get(n) : undefined; if (g?.air) { this.speak(g); n = null; } this.next = n ?? '';
    const act = d.choices?.[choice]?.action; if (act?.startsWith('accuse:')) { const [, k = '', o = ''] = act.split(':'), v = this.cs.accuse(k, o); if (v.text) this.voice(v.who, DB.npcs.get(v.who)?.name ?? '', v.text); } if (act?.startsWith('swap:')) this.home.settle(act); if (d.id === 'k9') this.home.kindle(); if (d.id === 'q32_relief') this.sitDown(); if (d.key) this.cs.told(d.id); if (d.onEnd?.scroll) this.show(d.onEnd.scroll); if (act?.startsWith('spawn:')) spawnWave(this.sim, act.slice(6), this.sim.player.x, this.sim.player.z, { r0: 5, r1: 9 }); if (d.onEnd?.startQuest && !had.has(d.onEnd.startQuest)) this.q.wake(d.onEnd.startQuest); if (!n) this.q.dialogueDone(this.root, choice); return n;
  }

  // ═════ 契约：只读视图 ═════
  override quests(): QuestView[] { return super.quests().filter((v) => !this.home.resting || v.def.id !== 'm3_home').map((v) => { const t = v.done ? null : this.q.target(v.def.id), left = this.q.timeLeft(v.def.id), st = v.def.steps[Math.min(v.step, v.def.steps.length - 1)]; const goal = st?.at === 'seat' ? 1 : st?.order?.length ?? st?.count ?? 1; return { ...v, ...(st?.endless && !v.done ? { why: giftText(this.sim) } : {}), text: st?.kind === 'event' ? this.q.riftText(st.text) : (!v.done && this.q.holdText(v.def.id)) || v.text, goal, target: t ? { x: t.x, z: t.z } : null, ...(left !== undefined ? { timeLeft: left } : {}) }; }); }
  override guides(): Guide[] { return this.home.resting ? [] : this.q.guides(); }
  /** 正守着的圈（画面画边界、界面报倒数）。 */
  hold(): ReturnType<Quests['hold']> { return this.q.hold(); }
  override event(): EventView | null { const T0 = this.sim.trial; if (T0) return { id: 'trial', name: `天劫·${T0.realm.name}`, text: T0.demon && !T0.demon.dead ? '把落雷引到心魔头上' : T0.left < 14 ? '撑过最后一阵' : '躲开落雷', progress: Math.floor(T0.t), goal: T0.T, timeLeft: T0.left }; const e = this.ev.current(); if (!e) return null; const T = e.def.time, k = e.def.script; return { id: e.def.id, name: e.def.name, text: e.def.desc + (k === 'ev_thief' ? `　已漏 ${e.prog}%` : ''), progress: e.prog, goal: k === 'ev_thief' || k === 'ev_defend' ? 1 : e.goal, ...(T && T < 1e4 ? { timeLeft: Math.max(0, T - e.t) } : {}) }; }
  override waypoints(): Waypoint[] { const seen = this.sim.hero.seen; return super.waypoints().map((w) => ({ ...w, unlocked: DB.areas.get(w.area)?.kind === 'town' ? !!seen['area:' + w.area] : !!seen['wp:' + w.area] })); }

  // ═════ 行路 ═════
  go(area: string, at?: string): void { const s = this.sim; s.after(0, () => s.onExit?.(area, at)); }
  override travel(area: string): Result { const w = this.waypoints().find((x) => x.area === area); if (!w?.unlocked) return no('此处尚未踏足'); if (w.current) return no('你就在这里'); if (this.telling) return no('先听他把话说完'); if (this.sim.combatT > 0 || this.sim.player.dead) return no('敌人在侧，不能传送'); this.go(area, 'waypoint'); return OK; }
  override recall(): Result {
    const s = this.sim, town = [...DB.areas.values()].find((a) => a.kind === 'town'); if (!town) return no('回镇的路还没有通'); if (s.player.dead) return no('先活过来'); if (s.map.def.id === town.id) { if (!this.save.portal) return no('没有可回的地方'); this.go(this.save.portal.area, 'return'); return OK; }
    if (!s.hero.seen['area:' + town.id] && !this.rf.inside) return no('还不认得回镇的路'); if (this.chan) return no('正在画符'); if (this.telling) return no('先听他把话说完'); const P = s.player; s.control.reset(); if (this.steady()) this.channel(); else { this.chan = { t: 0, x: P.x, z: P.z, wait: RECALL_WAIT }; s.bus.emit('portal', { phase: 'wait', x: P.x, z: P.z }); } return OK;
  }
  private steady(): boolean { const P = this.sim.player; return !P.action && !P.dash && P.hitstop <= 0 && P.staggerT <= 0 && hyp(P.wantX, P.wantZ) < 0.1; }
  private channel(): void { const P = this.sim.player; this.chan = { t: 0, x: P.x, z: P.z, wait: 0 }; this.sim.bus.emit('portal', { phase: 'channel', x: P.x, z: P.z }); }
  private tickRecall(c: NonNullable<World['chan']>, dt: number): void {
    const s = this.sim, P = s.player, stop = (reason: NonNullable<EventMap['portal']['reason']>): void => { this.chan = null; s.bus.emit('portal', { phase: 'cancel', x: P.x, z: P.z, reason }); };
    if (P.dead) return stop('dead');
    if (c.wait > 0) { if (this.steady()) this.channel(); else if ((c.wait -= dt) <= 0) stop('busy'); return; }
    if (P.action || P.dash) return stop('cast'); if (P.hurtT < dt * 2) return stop('hurt'); if (hyp(P.x - c.x, P.z - c.z) > 0.35) return stop('move');
    if ((c.t += dt) >= CHANNEL) { this.chan = null; /* 渊里画符是出渊，回进来的地方；镇上那道渡口另算 */ if (this.rf.inside) { s.bus.emit('portal', { phase: 'open', x: P.x, z: P.z }); this.leave(); return; } this.save.portal = { area: s.map.def.id, x: P.x, z: P.z }; s.bus.emit('portal', { phase: 'open', x: P.x, z: P.z }); this.go([...DB.areas.values()].find((a) => a.kind === 'town')!.id, 'portal'); }
  }
  /** 回城符引导进度 0..1，未引导为 null。 */
  get channeling(): number | null { return this.chan && this.chan.wait <= 0 ? Math.min(1, this.chan.t / CHANNEL) : null; }
  /** 去别的区该碰什么：隔着几区而渡石认得那边，就近走渡石；否则走下一扇门。 */
  wayTo(area: string): WorldObject | null {
    const s = this.sim, P = s.player, e = this.exitTowards(area), w = s.objects.find((o) => o.kind === 'waypoint'), L = (o: WorldObject): number => hyp(o.x - P.x, o.z - P.z); if (e && (e.data === area || e.data === 'town' || e.data === 'return')) { if (!w || L(e) < L(w) + 40) return e; }
    return w && this.waypoints().some((k) => k.area === area && k.unlocked) ? w : e ?? s.objects.filter((o) => o.kind === 'exit').sort((a, b) => L(a) - L(b))[0] ?? w ?? null;
  }
  /** 沿出口图走向目标区的第一扇门。 */
  exitTowards(area: string): WorldObject | null {
    const s = this.sim, here = s.map.def.id, P0 = this.save.portal, short = DB.areas.get(area)?.kind === 'town' ? 'town' : s.map.def.kind === 'town' && P0 && (P0.area === area || DB.areas.get(P0.area)?.exits.some((e) => e.to === area)) ? 'return' : '', gate = short && s.objects.find((o) => o.data === short && !o.used); if (gate) return gate; const open = (e: AreaDef['exits'][number]): boolean => !e.needQuest || this.q.done(e.needQuest); const prev = new Map<string, string>([[here, '']]), Q = [here]; while (Q.length) { const c = Q.shift()!; if (c === area) break; for (const e of DB.areas.get(c)?.exits ?? []) if (open(e) && !prev.has(e.to)) { prev.set(e.to, c); Q.push(e.to); } }
    if (!prev.has(area)) return null; let c = area; while (prev.get(c) !== here) { c = prev.get(c)!; if (!c) return null; } return s.objects.find((o) => o.kind === 'exit' && o.data === c) ?? null;
  }

  // ═════ 烬渊 ═════
  override rift(): RiftView { const r = this.rf.run, S = this.save, best = this.sim.hero.stats.rift_best ?? 0, on = r && r.phase !== 'done' ? r : null; return { unlocked: this.act() >= 2, best, maxLayer: deepest(best), pick: this.rf.pick, bar: this.riftBar(), inside: this.rf.inside, from: DB.areas.get(S.away?.area ?? '')?.name ?? '栖霞镇', running: on ? { layer: on.layer, progress: this.rf.progress, name: this.rf.name, falls: on.falls, text: this.q.riftText('') } : null }; }
  /** 追着的任务下一步就是入秘境 */
  riftNext(): boolean { const id = this.tracked(), S = id && this.sim.hero.quests[id]; return !!S && !this.rf.inside && DB.quests.get(id)?.steps[S.step]?.kind === 'event'; }
  /** 此刻为什么进不去 */
  private riftBar(): string | null {
    const s = this.sim; if (this.act() < 2) return '先了结古墓里那位'; if (s.player?.dead) return '先站起来'; if (s.trial) return '渡劫途中，脱不开身'; if (this.home.night || this.home.resting) return '先把这一夜走完'; if (this.telling || s.cine) return '先听他把话说完';
    if (s.actors.some((a) => !a.dead && !a.good && a.boss?.started)) return '头目当前，脱不开身'; return s.combatT > 0 ? '脱战三秒后可入' : null;
  }
  override riftAt(layer: number): RiftOffer { return offerAt(this.sim, layer); }
  override pickRift(layer: number): void { this.save.pick = layer; }
  override backToRift(): Result { const r = this.rf.run, bar = this.riftBar(); if (!r || r.phase === 'done' || this.rf.inside) return no('没有在走的一局'); if (bar) return no(bar); this.depart('resume'); return OK; }
  override startRift(layer: number): Result {
    const v = this.rift(), r = v.running; if (v.bar) return no(v.bar); if (r) return r.layer === layer ? this.backToRift() : no(`第 ${r.layer} 层还没走完`); if (layer < 1 || layer > v.maxLayer) return no(`最深可入第 ${v.maxLayer} 层`); this.save.pick = layer; this.depart('start', layer); return OK;
  }
  /** 记下从哪儿动身。已在渊里的，还算最初进来的地方。 */
  private depart(at: 'start' | 'resume', layer = 0): void { const P = this.sim.player; if (!this.rf.inside) this.save.away = { area: this.sim.map.def.id, x: P.x, z: P.z, dir: P.facing }; this.chan = null; if (layer) this.rf.open(layer); this.go('rift', at); }
  private leave(): void { const A = this.save.away; if (A) this.go(A.area, 'away'); else this.go([...DB.areas.values()].find((a) => a.kind === 'town')!.id, 'rift'); }
  override leaveRift(): Result { const s = this.sim; if (!this.rf.inside) return no('不在烬渊里'); if (s.player.dead) return no('先站起来'); if (s.combatT > 0) return no('脱战三秒后可离开'); this.leave(); return OK; }
  override quitRift(): Result {
    const r = this.rf.run; if (!r || r.phase === 'done') return no('没有在走的一局'); if (this.sim.player.dead) return no('先站起来'); this.rf.run = null; if (this.rf.inside) this.leave(); else this.insts = this.insts.filter((i) => i.id !== 'rift'); return OK;
  }

  // ═════ 触碰 ═════
  interact(o: WorldObject): boolean {
    const s = this.sim; if (o.data === 'rift') { s.bus.emit('ui:open', { panel: 'rift' }); return true; } if (o.data === 'seat') { this.interactSeat(); return true; } if (o.data === 'fate') { this.say('k10_lamp'); return true; } if (o.def === 'sunk_bell' && !o.used) this.field.toll(o); if (o.kind === 'custom') return this.q.use(o) || this.cs.use(o) || this.ev.use(o); if (o.kind === 'waypoint') { this.unlock(); s.bus.emit('ui:open', { panel: 'waypoints' }); return true; }
    if (o.kind === 'exit') { if (this.telling) { s.bus.emit('notice', { text: '先听他把话说完', tone: 'info' }); return true; } if (o.data === 'return') { if (this.save.portal) this.go(this.save.portal.area, 'return'); return true; } if (o.data === 'town') { this.save.portal = this.bossId ? null : { area: s.map.def.id, x: o.x, z: o.z }; this.go([...DB.areas.values()].find((a) => a.kind === 'town')!.id, 'portal'); return true; } const e = s.map.def.exits.find((k) => k.to === o.data); if (e?.needQuest && !this.q.done(e.needQuest)) { const q = DB.quests.get(e.needQuest); s.bus.emit('notice', { text: q ? `先了结「${q.name}」` : '此路未通', tone: 'bad' }); return true; } this.go(o.data, e?.arrive); return true; }
    return false;
  }
  private unlock(): void { const s = this.sim, k = 'wp:' + s.map.def.id; if (s.hero.seen[k]) return; s.hero.seen[k] = true; if (s.map.def.kind !== 'town') { s.bus.emit('notice', { text: `渡石认得你了：${s.map.def.name}`, tone: 'good' }); s.bus.emit('sfx', { id: 'quest_touch', x: s.player.x, z: s.player.z }); } }
  /** 事件/Boss 的奖励箱。 */
  rewardChest(kind: 'common' | 'rich' | 'cursed' | 'boss', x: number, z: number): void { const g = this.sim.map.grid.nearest(x, z + 1.6, 0.8, 6) ?? { x, z }; addObject(this.sim, { kind: 'chest', def: 'chest', x: g.x, z: g.z, radius: 0.7, label: kind === 'common' ? '木箱' : kind === 'cursed' ? '松了口的箱子' : '描金箱', data: kind === 'common' ? 'common' : 'rich' }); this.sim.bus.emit('fx', { id: 'chest_appear', x: g.x, z: g.z, y: 0, dir: 0, scale: 1, actor: 0 }); }

  // ═════ 门与 Boss ═════
  refreshGates(): void {
    const s = this.sim, def = s.map?.def; if (!def?.gates || s.debug.noSpawn) return; for (const g of def.gates) { const have = this.gates.find((x) => x.quest === g.quest && x.step === g.step), closed = !this.q.reached(g.quest, g.step), k = s.map.markers.find((m) => m.id === g.at); if (!k) continue;
      if (closed && !have) { const undo = new Map<number, number>(); s.map.grid.stampBox(k.x, k.z, k.dir, 2.1, 0.5, undo); this.gates.push({ quest: g.quest, step: g.step, undo, obj: addObject(s, { kind: 'custom', def: g.prop, x: k.x, z: k.z, dir: k.dir, radius: 0, used: true, label: '', data: 'g:' + g.hint }) }); }
      else if (!closed && have) { for (const [i, v] of have.undo) s.map.grid.sdf[i] = v; removeObjects(s, [have.obj]); this.gates = this.gates.filter((x) => x !== have); s.bus.emit('fx', { id: 'gate_open', x: k.x, z: k.z, y: 0, dir: k.dir, scale: 1, actor: 0 }); s.bus.emit('sfx', { id: 'gate_open', x: k.x, z: k.z }); s.bus.emit('shake', { strength: 0.3, duration: 0.6, x: k.x, z: k.z }); } }
  }
  maybeBoss(): void { const d = this.sim.map?.def; if (!d?.boss || this.bossId || this.sim.debug.noSpawn || this.q.fallen()) return; if (d.bossGate && !this.q.reached(d.bossGate.quest, d.bossGate.step)) return; this.spawnBoss(); }
  spawnBoss(): void {
    const s = this.sim, d = s.map.def, k = s.map.marker('boss'); if (!d.boss || !k || this.bossId || this.q.fallen()) return; const real = DB.monsters.has(d.boss); const a = s.spawnMonster(monsterOf(d.boss), k.x, k.z, { tier: real ? 'boss' : 'miniboss', affixes: real ? [] : s.rollAffixes(2, 'gold'), pack: 80000 }); if (!real) { a.name = DB.bestiary.get(d.boss)?.name ?? a.name; s.toughen(a, 2.5 / (a.def?.life ?? 1)); } this.bossId = a.id;
  }

  // ═════ Sim 钩子 ═════
  onKill(a: Actor): void { this.rf.kill(a); for (const r of this.q.runs.values()) if (r.unit === a && r.step.voice) this.cs.drop(r.step.voice, a); this.q.kill(a); this.ev.kill(a); if (a.id === this.bossId && a.id) { this.unlock(); this.rewardChest('boss', a.x, a.z); const s = this.sim, k = s.map.marker('boss')!, g = s.map.grid.nearest(k.x + 4, k.z + 2, 1, 6) ?? k; this.homeGate(g.x, g.z); } }
  /** 下一步在镇上：就地开门，免走回头路。 */
  /** 没打架时站过的最后一处；撞上精英头目就记作还魂点，倒下后几步路便能再打。 */
  private calm = { x: 0, z: 0 }; private foeMark = 0;
  private rescue(): void {
    const s = this.sim, P = s.player; if (P.dead || s.map.def.kind === 'town') return; if (s.combatT <= 0 || hyp(P.x - this.calm.x, P.z - this.calm.z) > 45) this.calm = { x: P.x, z: P.z };
    for (const o of s.objects) { if (o.kind !== 'checkpoint' || hyp(o.x - P.x, o.z - P.z) > 4.5) continue; if (!o.used) s.interact(o.id); else s.checkpoint = { x: o.x, z: o.z + 1.5 }; }
    const big = s.actors.find((a) => !a.dead && !a.good && (a.boss || a.elite) && a.id !== this.foeMark && a.ai?.mode !== 'idle' && hyp(a.x - P.x, a.z - P.z) < 18); if (big) { this.foeMark = big.id; s.checkpoint = { ...this.calm }; }
  }
  homeGate(x: number, z: number): void { const s = this.sim, k = s.map.def.kind; if (k === 'town' || k === 'rift' || s.objects.some((o) => o.data === 'town' && !o.used)) return; if (this.telling) { this.gateQ = { x, z }; return; }
    // 别和宝箱叠在一处
    for (let i = 0; i < 12 && s.objects.some((o) => o.kind !== 'breakable' && hyp(o.x - x, o.z - z) < 3); i++) { const q = s.map.grid.nearest(x + Math.sin(i * 2.4) * (2 + i * 0.5), z + Math.cos(i * 2.4) * (2 + i * 0.5), 0.9, 3); if (q) { x = q.x; z = q.z; } }
    addObject(s, { kind: 'exit', def: 'portal', x, z, radius: 1, label: '回 栖霞镇', data: 'town' }); s.bus.emit('sfx', { id: 'quest_touch', x, z }); }
  onHeroDeath(): void { this.chan = null; this.rf.fall(); this.q.heroDied(); this.ev.heroDied(); }
  questDone(q: QuestDef): void {
    const s = this.sim, cine = q.id === 'm2_3' ? 'interlude_2' : q.id === 'm3_3' && !s.hero.seen['cine:ending_names'] ? 'ending_names' : null; if (q.id === 'm3_3') this.home.bound = 'dock'; if (q.id === 'm3_home') this.home.bound = 'rift'; if (q.id === 'm1_3') s.after(6, () => s.bus.emit('notice', { text: '秘境开了：打开行囊，点「入秘境」就能去', tone: 'epic' })); if (cine) { s.hero.seen['cine:' + cine] = true; this.cue = { id: cine, t: cine.startsWith('ending') ? AFTERGLOW : 0 }; } if (q.id !== 'm2_3') this.settle();
  }
  /** 等着上演的字幕。最后一战先让它炸开、东西落袋，再落幕。 */
  private cue: { id: string; t: number } | null = null; private hooked = false;
  tick(dt: number): void {
    if (this.cue && (this.cue.t -= dt) <= 0) { const id = this.cue.id; this.cue = null; this.film = 4; this.sim.bus.emit('cinematic', { id, phase: 'start' }); } else if (this.film > 0) this.film -= dt;
    this.home.tick();
    if (this.gateQ && !this.telling) { const g = this.gateQ; this.gateQ = null; this.homeGate(g.x, g.z); }
    if (this.pend && (this.pend.t -= dt) <= 0 && !this.sim.player.dead && (this.sim.combatT <= 0 || this.pend.t < -6)) { const id = this.pend.id; this.pend = null; this.asking = id; this.sim.bus.emit('ui:open', { panel: 'dialogue', arg: id }); }
    const s = this.sim, P = s.player; if ((this.lineT -= dt) <= 0 && this.lines.length) { const l = this.lines.shift()!; const T = l.time ?? 1.5 + l.text.length * 0.1; this.lineT = T; s.bus.emit('voice', { ...l, text: l.text.replace(/^#/, ''), time: T }); }
    if (s.debug.noSpawn || !this.fog) return; if (s.tick % 10 === 0) { this.rescue(); this.fog.reveal(P.x, P.z); const w = s.map.marker('waypoint'); if (w && hyp(w.x - P.x, w.z - P.z) < 12) this.unlock(); }
    if (this.chan) this.tickRecall(this.chan, dt);
    if (!s.guard) { this.q.tick(dt); this.ev.tick(dt); this.rf.tick(dt); this.field.tick(); this.tickTraps(); this.cs.tick(); if (s.tick % 10 === 0) this.signs(); } this.stroll(dt); this.barks(dt);
  }
  /** 刚被发现、还没交手时，一群里喊一句；二十秒内不喊第二句。 */
  private hailT = -99;
  private hail(e: EventMap['actor:aggro']): void { const s = this.sim, l = HAIL[e.def]; if (!l || s.combatT > 0 || s.time - this.hailT < 20) return; if (chatter(s, e.x, e.z, l)) this.hailT = s.time; }
  private interactSeat(): void { this.voice('narrator', '', '茶还是热的。灯没带走。'); }
  /** 路牌：打它跟前走过就亮一句，不用停下来读。 */
  private signs(): void { const s = this.sim, P = s.player; if (!this.home.night && !s.hero.seen['flag:seat']) { const o = s.objects.find((q) => q.data === 'seat'); if (o && hyp(o.x - P.x, o.z - P.z) < 5) { s.hero.seen['flag:seat'] = true; this.interactSeat(); } } for (const o of s.objects) { if (o.kind !== 'lore' || hyp(o.x - P.x, o.z - P.z) > 3.5) continue; const l = DB.lore.get(o.data); if (!l?.sign || s.hero.seen['lore:' + l.id]) continue; s.hero.seen['lore:' + l.id] = true; this.voice('narrator', '', l.text); } }
  private barks(dt: number): void { if (this.home.night || (this.barkT -= dt) > 0) return; this.barkT = 1; const s = this.sim, P = s.player; for (const o of s.objects) { if (o.kind !== 'npc' || hyp(o.x - P.x, o.z - P.z) > 7 || s.map.def.kind !== 'town' && this.q.scripted(o.def)) continue; const n = DB.npcs.get(o.def)!, l = [...(n.barksByAct?.[this.act()] ?? n.barks ?? []), ...[...DB.dialogues.values()].flatMap((d) => (d.air && d.kind === 'chat' && d.npc === o.def && this.ok(d) ? [d.lines[0]!.text] : []))]; if (!l.length) continue; this.barkT = s.rng.range(9, 16); s.bus.emit('bark', { x: o.x, z: o.z, text: s.rng.pick(l), name: n.name }); return; } }
  /** 机关一视同仁：怪踩上也挨。周期 3.4 秒，升起前 0.7 秒抖动示警(up 0..0.3)。 */
  private tickTraps(): void {
    const s = this.sim, P = s.player; if (!this.traps.length) return; if (!this.trapSrc) { const a = spawnUnit(s, { id: 'trap', name: '机关', x: 0, z: 0, fixed: true }); s.actors = s.actors.filter((x) => x !== a); s.byId.delete(a.id); (a as { good: boolean }).good = false; a.hidden = true; this.trapSrc = a; }
    for (const t of this.traps) { if (Math.abs(t.x - P.x) > 26 || Math.abs(t.z - P.z) > 22) { t.up = 0; continue; } const T = 3.4, k = ((s.time / T + t.phase) % 1) * T, rise = 2.1; const was = t.up; t.up = k < rise - 0.7 ? 0 : k < rise ? 0.3 * ((k - rise + 0.7) / 0.7) : k < T - 0.25 ? 1 : (T - k) / 0.25; if (was < 1 && t.up === 1) { t.hit.clear(); s.bus.emit('sfx', { id: t.kind === 'fire' ? 'trap_fire' : 'trap_spikes', x: t.x, z: t.z }); } if (t.up < 0.95) continue;
      const len = t.kind === 'fire' ? 6 : 1, cx = t.x + (t.kind === 'fire' ? dx(t.dir) * 3.4 : 0), cz = t.z + (t.kind === 'fire' ? dz(t.dir) * 3.4 : 0); for (const a of s.actors) { if (a.dead || a.hidden || a.kind === 'npc' || a.y > 0.4 || t.hit.has(a.id) || Math.abs(a.x - cx) + Math.abs(a.z - cz) > 9) continue; const rx = a.x - cx, rz = a.z - cz, u = rx * dx(t.dir) + rz * dz(t.dir), v = rx * dz(t.dir) - rz * dx(t.dir); if (Math.abs(u) > (t.kind === 'fire' ? len / 2 : 1.05) || Math.abs(v) > (t.kind === 'fire' ? 0.8 : 1.05)) continue; t.hit.add(a.id); const src = this.trapSrc; (src as { good: boolean }).good = !a.good; src.level = s.monsterLevel(); src.stats.setBase('weaponDamage', a.kind === 'player' ? a.maxLife * 0.16 : a.maxLife * 0.35); src.x = t.x; src.z = t.z; strike(s, { ...makeCtx(src, 'trap', [], t.dir, a.x, a.z, a), force: true }, a, { coef: 1, element: t.kind === 'fire' ? 'fire' : 'physical', weight: 'medium' }); } }
  }
}
