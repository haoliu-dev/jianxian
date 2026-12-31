import type { WorldEventDef } from '../../data/types';
import { DB } from '../../data/registry';
import { xpNeed } from '../../data/curves';
import { dirOf, dx, dz, hyp } from '../../core/math';
import { Rng } from '../../core/rng';
import type { Actor } from '../actor';
import type { Sim, WorldObject } from '../sim';
import { grantXp } from '../hero';
import { dropEmber, spawnDrop } from '../loot';
import { addObject, clearAway, monsterOf, removeObjects, spawnUnit, spawnWave, walkTo } from './spawn';
import type { World } from './world';

/** 一次随机事件的现场。脚本只写自己的规则；进出场、字幕、计时、奖励由 Events 统一处理。 */
export interface Ev { def: WorldEventDef; x: number; z: number; state: 'wait' | 'offered' | 'on' | 'over'; t: number; waveT: number; prog: number; goal: number; objs: WorldObject[]; units: number[]; unit: Actor | null; m: Record<string, number>; nav: { path: { x: number; z: number }[] | null }; /** 跟前有戏要演，先收着 */ held?: boolean }
interface C { pack: number; def(label: string): string; w: World; s: Sim; e: Ev; n(k: string, d?: number): number; str(k: string, d?: string): string; win(): void; lose(): void; wave(spec?: string, cap?: number): Actor[]; obj(def: string, label: string, dx: number, dz: number, data?: string): WorldObject; say(text: string): void }
/** auto：走近多少米自动开始；缺省须触碰主物体。 */
interface Script { auto?: number; setup(c: C): void; start?(c: C): void; tick?(c: C, dt: number): void; kill?(c: C, a: Actor): void; use?(c: C, o: WorldObject, key: string): void; over?(c: C, win: boolean): void }
/** 小鬼的口袋漏了几成（百分数）。 */
const leak = (a: Actor): number => Math.round(100 * (1 - Math.max(0, a.life) / a.maxLife));
/** 口袋漏空：满额给余烬，算成。 */
function emptied(c: C, a: Actor): void { dropEmber(c.s, c.s.hero.level, 8, 14, a.x, a.z, 0); c.s.count('thieves'); c.e.prog = 100; c.win(); }
const alive = (c: C): Actor[] => c.e.units.map((i) => c.s.byId.get(i)).filter((a): a is Actor => !!a && !a.dead);

const S: Record<string, Script> = {
  ev_defend: {
    setup(c) { c.obj('ev_' + c.str('object', 'incense'), c.def('守一炷香'), 0, 0, 'go'); }, start(c) { c.e.unit = spawnUnit(c.s, { id: 'ev_object', name: c.e.def.name, x: c.e.x, z: c.e.z, hits: c.n('life', 10) * 8, radius: 0.6, fixed: true }); c.e.units.push(c.e.unit.id); c.e.goal = c.e.def.time ?? 60; c.s.bus.emit('fx', { id: 'event_ring', x: c.e.x, z: c.e.z, y: 0, dir: 0, scale: c.n('radius', 7), actor: 0 }); },
    tick(c) { c.e.prog = Math.floor(c.e.t); if (c.e.t >= c.e.goal) c.win(); }, kill(c, a) { if (a === c.e.unit) c.lose(); },
  },
  ev_cursed_chest: {
    setup(c) { c.obj('chest_cursed', c.def('揭开封条'), 0, 0, 'go'); }, start(c) { c.e.goal = c.n('bonusKills', 40); c.e.m.waves = c.n('waves', 4); c.e.m.done = 0; c.e.waveT = 0.6; },
    tick(c) { if (c.e.m.done! >= c.e.m.waves! && !alive(c).length) c.win(); }, kill(c) { c.e.prog++; }, over(c, win) { if (win && c.e.prog >= c.e.goal) { c.say('多杀的那几个，箱子记在账上。'); c.w.rewardChest('rich', c.e.x + 1.8, c.e.z); } },
  },
  ev_altar: {
    setup(c) { c.obj('altar_blood', c.def('献血借寿'), 0, 0, 'go'); },
    start(c) { const P = c.s.player; P.life = Math.max(1, P.life - P.maxLife * c.n('cost', 0.3)); const sh = c.s.rng.pick([...DB.shrines.values()]); if (sh) { c.s.addStatus(P, P, sh.status, c.n('duration', 60)); c.s.bus.emit('notice', { text: `${sh.name}：${sh.desc}`, tone: 'good' }); } c.s.bus.emit('fx', { id: 'blood_nova', x: c.e.x, z: c.e.z, y: 0, dir: 0, scale: 3, actor: P.id }); spawnWave(c.s, `blue:${c.n('elite', 1)},any:4`, c.e.x, c.e.z); c.win(); },
  },
  ev_thief: {
    auto: 9, setup(c) { const a = c.s.spawnMonster(monsterOf(c.str('model', 'paper_doll')), c.e.x, c.e.z, {}); a.name = '搬财小鬼'; c.s.toughen(a, c.n('life', 14)); a.stats.setBase('moveSpeed', c.n('speed', 6.4)); a.ai = null; a.scale *= 0.85; a.noLoot = true; c.e.unit = a; c.e.units.push(a.id); c.e.m.drop = 1; c.e.goal = 100; },
    tick(c, dt) { const a = c.e.unit!, P = c.s.player, s = c.s; c.e.x = a.x; c.e.z = a.z; c.e.prog = leak(a); const k = a.life / a.maxLife; while (k < c.e.m.drop! - c.n('dropEvery', 0.08)) { c.e.m.drop! -= c.n('dropEvery', 0.08); dropEmber(s, s.hero.level, 0.3, 1, a.x, a.z, 0); }
      if (c.e.t > c.n('portalAt', 22)) { s.bus.emit('fx', { id: 'summon_end', x: a.x, z: a.z, y: 0, dir: 0, scale: 1, actor: a.id }); s.despawn(a); return leak(a) >= 100 ? emptied(c, a) : c.lose(); } // 口袋越跑越沉，越跑越慢
      if (hyp(a.x - P.x, a.z - P.z) > 15) { a.wantX = a.wantZ = 0; c.e.nav.path = null; return; } // 甩开太远就停下来回头张望，等你追
      c.e.m.f = (c.e.m.f ?? 3) - dt; if (a.stunned || a.rooted || a.staggerT > 0) return; if (c.e.m.f < 0) { a.wantX = a.wantZ = 0; if (c.e.m.f < -0.8) { c.e.m.f = s.rng.range(2, 3.4); c.e.nav.path = null; } return; }
      if (!c.e.nav.path) { let b: { x: number; z: number } | null = null, bs = -1e9; for (let i = 0; i < 12; i++) { const u = dirOf(a.x - P.x, a.z - P.z) + s.rng.range(-1.6, 1.6), g = s.map.grid.nearest(a.x + dx(u) * 13, a.z + dz(u) * 13, 0.6, 4); if (!g || c.w.q.hushed(g.x, g.z)) continue; const v = hyp(g.x - P.x, g.z - P.z); if (v > bs) { bs = v; b = g; } } c.e.nav.path = b ? s.map.grid.findPath(a.x, a.z, b.x, b.z, 0.4, 6000) : null; }
      const p = c.e.nav.path?.at(-1); if (p && walkTo(s, a, c.e.nav, p.x, p.z, a.stats.get('moveSpeed') * Math.max(0.55, 1 - c.e.t * 0.022) * (1 - a.slow), dt)) c.e.nav.path = null; },
    // 没打死也不白追：打掉几成血，就撒几成余烬
    over(c, win) { const a = c.e.unit; if (win || !a) return; const k = leak(a), n = Math.round(0.14 * k); if (n) dropEmber(c.s, c.s.hero.level, 0.08 * k, n, a.x, a.z, 0); c.s.bus.emit('notice', { text: k ? `小鬼跑了，口袋漏下 ${k}%` : '小鬼跑了，口袋没破', tone: k ? 'good' : 'info' }); },
    kill(c, a) { if (a === c.e.unit) emptied(c, a); },
  },
};

export class Events {
  list: Ev[] = []; private packN = 70000;
  constructor(private w: World) {}
  static scripts(): string[] { return Object.keys(S); }
  current(): Ev | null { return this.list.find((e) => e.state === 'on') ?? null; }
  /** 上一张图摆过的，这张图不摆：宁可少一处，也不连着见同一桩 */
  private last: string[] = [];
  /** 每次新生成一区时投放；同区不重复。 */
  populate(): void {
    this.list = []; const s = this.w.sim, m = s.map, marks = m.markersOf('event'); if (!marks.length || s.debug.noSpawn) return; const rng = new Rng(`ev:${m.def.id}:${m.seed}:${s.hero.stats.events ?? 0}`);
    const pool = rng.shuffle([...DB.events.values()].filter((e) => (m.def.events ? m.def.events.includes(e.id) : !e.areas || e.areas.includes(m.def.id) || m.def.kind === 'rift') && S[e.script] && !this.last.includes(e.id))); // 先专属后通用，保证不同区遇到的不一样
    pool.sort((a, b) => Number(!!b.areas) - Number(!!a.areas)); const own = pool.filter((e) => e.areas).slice(0, Math.ceil(marks.length * 0.6)), rest = pool.filter((e) => !own.includes(e)); marks.forEach((k, i) => { const d = i < own.length ? own[i] : rest[i - own.length]; if (d) this.put(d, k.x, k.z); }); this.last = this.list.map((e) => e.def.id);
  }
  put(def: WorldEventDef, x: number, z: number): Ev { const e: Ev = { def, x, z, state: 'wait', t: 0, waveT: 0, prog: 0, goal: 1, objs: [], units: [], unit: null, m: {}, nav: { path: null } }; this.list.push(e); if (!(e.held = this.w.q.hushed(x, z))) S[def.script]!.setup(this.ctx(e)); return e; }
  /** 戏场里的奇遇先收走；戏过去了，等玩家走开再摆回来。 */
  private hold(e: Ev, d: number): void {
    const s = this.w.sim; if (this.w.q.hushed(e.x, e.z) === !!e.held) return;
    if (e.held) { if (d > 18) { e.held = false; S[e.def.script]!.setup(this.ctx(e)); } return; }
    e.held = true; e.state = 'wait'; removeObjects(s, e.objs); e.objs = []; for (const i of e.units) { const a = s.byId.get(i); if (a && !a.dead) s.despawn(a); } e.units = []; e.unit = null;
  }
  private packs = new Map<Ev, number>();
  private ctx(e: Ev): C {
    const s = this.w.sim, P = e.def.params ?? {}; let pack = this.packs.get(e); if (!pack) this.packs.set(e, (pack = ++this.packN));
    return { w: this.w, s, e, pack, def: (l) => l, n: (k, d = 0) => Number(P[k] ?? d), str: (k, d = '') => String(P[k] ?? d), win: () => this.end(e, true), lose: () => this.end(e, false), say: (text) => s.bus.emit('voice', { id: 'narrator', name: '', text }),
      wave: (spec, cap = 24) => { const sp = spec ?? String(P.wave ?? ''); if (!sp || s.enemiesIn(s.player, e.x, e.z, 18).length > cap) return []; const l = spawnWave(s, sp, e.x, e.z, { r0: 7, r1: 12, pack }); for (const a of l) e.units.push(a.id); return l; },
      obj: (d, label, ox, oz, data = 'go') => { const g = ox || oz ? (s.map.grid.nearest(e.x + ox, e.z + oz, 0.4, 4) ?? { x: e.x + ox, z: e.z + oz }) : e; const o = addObject(s, { kind: 'custom', def: d, x: g.x, z: g.z, label, data: 'e:' + data, used: !label }); e.objs.push(o); return o; } };
  }
  private emit(e: Ev, state: 'offered' | 'started' | 'progress' | 'success' | 'failed' | 'ended'): void { this.w.sim.bus.emit('event:state', { id: e.def.id, name: e.def.name, state, progress: e.prog, goal: e.goal }); }
  private line(t?: string): void { if (t) this.w.sim.bus.emit('voice', { id: 'narrator', name: '', text: t }); }
  start(e: Ev): void { if (e.state === 'on' || e.state === 'over') return; e.state = 'on'; e.t = 0; e.waveT = Number(e.def.params?.every ?? 1e9) * 0.25; const go = e.objs.filter((o) => o.data === 'e:go'); if (/altar|chest|cauldron|incense|board/.test(go[0]?.def ?? '')) for (const o of go) o.used = true; else { removeObjects(this.w.sim, go); e.objs = e.objs.filter((o) => !go.includes(o)); } this.line(e.def.lines?.start); S[e.def.script]!.start?.(this.ctx(e)); if ((e.state as string) === 'on') this.emit(e, 'started'); }
  use(o: WorldObject): boolean { if (!o.data.startsWith('e:')) return false; const e = this.list.find((x) => x.objs.includes(o)); if (!e || e.state === 'over') return true; const key = o.data.slice(2); if (e.state !== 'on') this.start(e); if (key !== 'go') S[e.def.script]!.use?.(this.ctx(e), o, key); return true; }
  kill(a: Actor): void { for (const e of [...this.list]) if (e.state === 'on' && e.units.includes(a.id)) { const p = e.prog; S[e.def.script]!.kill?.(this.ctx(e), a); if (e.prog !== p && (e.state as string) === 'on') this.emit(e, 'progress'); } else if (e.state !== 'on' && e.state !== 'over' && e.units.includes(a.id)) this.start(e); }
  heroDied(): void { for (const e of [...this.list]) if (e.state === 'on') this.end(e, false); }
  private end(e: Ev, win: boolean): void {
    if (e.state === 'over') return; const s = this.w.sim, c = this.ctx(e); e.state = 'over'; S[e.def.script]!.over?.(c, win); this.line(win ? e.def.lines?.success : e.def.lines?.fail); this.emit(e, win ? 'success' : e.def.script === 'ev_thief' ? 'ended' : 'failed');
    for (const id of e.units) { const a = s.byId.get(id); if (a && !a.dead && a.good) { const n = DB.npcs.get(a.defId); s.despawn(a); if (n && win) this.w.addNpc(n.id, a.x, a.z, a.facing); } } for (const o of e.objs) { o.used = true; o.label = ''; if (o.def === 'chest_cursed') clearAway(s, o); }
    if (!win) return; const R = e.def.rewards, h = s.hero, k = R.scaled ? xpNeed(h.level) : 1; if (R.xp) grantXp(s, Math.round(R.xp * k)); s.count('events'); s.count('event:' + e.def.id); dropEmber(s, h.level, R.ember, 5, e.x, e.z, 0);
    if (R.chest) this.w.rewardChest(R.chest, e.x, e.z);
  }
  tick(dt: number): void {
    const s = this.w.sim, P = s.player; if (P.dead) return;
    for (const e of this.list) {
      if (e.state === 'over') continue; const d = hyp(e.x - P.x, e.z - P.z), X = S[e.def.script]!;
      if (e.state !== 'on') { this.hold(e, d); if (e.held) continue; if (e.state === 'wait' && d < 11) { e.state = 'offered'; this.line(e.def.lines?.offer); this.emit(e, 'offered'); } if (X.auto && d < X.auto && !this.current()) this.start(e); continue; }
      e.t += dt; const p = e.prog, c = this.ctx(e), every = Number(e.def.params?.every ?? 0); if (every && (e.waveT -= dt) <= 0) { e.waveT = every; if (e.m.waves === undefined || e.m.done! < e.m.waves) { c.wave(); if (e.m.waves !== undefined) e.m.done!++; } } // 清得快就来得快
      if (every && e.waveT > 0.9 && e.waveT < every - 1 && e.units.filter((i) => { const a = s.byId.get(i); return a && !a.dead && !a.good; }).length <= 1) { if (e.def.script === 'ev_defend') e.t += e.waveT - 0.9; e.waveT = 0.9; }
      X.tick?.(c, dt); if ((e.state as string) === 'on') { if (e.prog !== p) this.emit(e, 'progress'); if (hyp(e.x - P.x, e.z - P.z) > 45) this.end(e, false); }
    }
  }
}
