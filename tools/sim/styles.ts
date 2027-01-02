import fs from 'node:fs';
import type { ClassId } from '../../src/data/types';
import { DB } from '../../src/data/registry';
import { angDiff, dirOf, dx, dz, hyp } from '../../src/core/math';
import { MOMENTUM } from '../../src/data/curves';
import type { Actor } from '../../src/sim/actor';
import { Bot } from '../../src/sim/bot';
import { inShape } from '../../src/sim/effects';
import { cdOf, costOf, refreshHero, setVariant, skillDef, SLOT } from '../../src/sim/hero';
import { emptyIntent, type Intent } from '../../src/sim/player';
import type { Sim } from '../../src/sim/sim';
import { load, type Row } from './act1';
import { stage } from './stage';

/**
 * 三套打法互换（GDD §18.1 验收）：同一批标准存档，三派各用「穿插闪避 / 控场拉距 / 站桩硬扛」打同样的怪群与守关。
 * 用法：node tools/sim/run.mjs styles <存档文件> [每格场数] [pack|boss|all] [职业|all] [打法|all] [哪些门口,逗号]
 *       node tools/sim/run.mjs styles sink <存档文件> [场数]     不闪不控不喝药站在怪群里，看几秒倒
 */
export type Style = 'weave' | 'kite' | 'stand';
const CN: Record<Style, string> = { weave: '穿插闪避', kite: '控场拉距', stand: '站桩硬扛' }, CLS: ClassId[] = ['sword', 'talisman', 'monk'], NAME = { sword: '剑修', talisman: '符修', monk: '体修' } as const, OWN: Record<ClassId, Style> = { sword: 'weave', talisman: 'kite', monk: 'stand' };
/** 会反应的玩家：威胁亮出 SEE 秒后才看得见，每个威胁有 MISS 的概率漏看 */
const SEE = 0.22, MISS = 0.12;
interface Threat { left: number; x: number; z: number; src: Actor | undefined; big: boolean }

export class StyleBot extends Bot {
  private seed: number; private noted = new Map<object, boolean>(); private n = 0; private dir = 1;
  constructor(private style: Style, seed = 1, /** 只普攻、不喝药、不用任何键 */ private bare = false) { super(); this.seed = seed * 7919 + 13; }
  private rnd(): number { this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff; return this.seed / 0x7fffffff; }
  private spot(k: object): boolean { let v = this.noted.get(k); if (v === undefined) this.noted.set(k, (v = this.rnd() > MISS)); return v; }
  /** 看得见的、会落到 (x,z) 的招里最急的一个 */
  private threat(s: Sim, x: number, z: number): Threat | null {
    const p = s.player, R = p.radius + 0.25; let best: Threat | null = null; const put = (t: Threat): void => { if (!best || t.left < best.left) best = t; };
    for (const t of s.telegraphs) if (!t.src.good && !t.dead && t.t > SEE && inShape(t.shape, t.x + dx(t.dir) * t.forward, t.z + dz(t.dir) * t.forward, t.dir, x, z, R) && !t.holes?.some((h) => hyp(h.x - x, h.z - z) < h.r) && this.spot(t)) put({ left: t.time - t.t, x: t.x, z: t.z, src: t.src, big: !t.quiet });
    for (const a of s.actors) { const q = a.action; if (a.good || a.dead || a.hidden || !q?.ms || q.released || q.ms.telegraph || q.t / q.rate < SEE) continue; const d = hyp(x - a.x, z - a.z); if (d < Math.min(4, q.ms.range[1]) + a.radius + R && Math.abs(angDiff(a.facing, dirOf(x - a.x, z - a.z))) < 1 && this.spot(q)) put({ left: ((q.def.timeline[0]?.at ?? 0) - q.t) / q.rate, x: a.x, z: a.z, src: a, big: false }); }
    for (const q of s.projectiles) if (!q.ctx.src.good && !q.def.lob && !q.def.sky && q.speed > 0) { const u = (x - q.x) * dx(q.dir) + (z - q.z) * dz(q.dir), w = Math.abs((x - q.x) * dz(q.dir) - (z - q.z) * dx(q.dir)); if (u > 0 && u < q.speed * 0.6 && w < R + q.radius && q.t > SEE && this.spot(q)) put({ left: u / q.speed, x: q.x, z: q.z, src: q.ctx.src, big: false }); }
    return best;
  }
  private danger(s: Sim, x: number, z: number): number { let n = this.threat(s, x, z) ? 3 : 0; const p = s.player; for (const k of s.zones) if (!k.ctx.src.good && k.def.damage && inShape(k.def.shape, k.x, k.z, k.dir, x, z, p.radius + 0.2, k.size)) n += 2; return n; }
  /** 找个能站的地方：want 给每个落点打分，越小越好 */
  private step(s: Sim, it: Intent, want: (x: number, z: number, d: number) => number, hold: number): boolean {
    const p = s.player, g = s.map.grid; let b = { v: hold, x: 0, z: 0 }; for (let i = 0; i < 16; i++) for (const d of [1, 2.2, 3.6]) { const a = (i / 16) * 6.283, x = p.x + dx(a) * d, z = p.z + dz(a) * d; if (!g.clear(p.x, p.z, x, z, p.radius)) continue; const v = want(x, z, d) + this.danger(s, x, z) * 3; if (v < b.v) b = { v, x: x - p.x, z: z - p.z }; }
    if (b.v >= hold) return false; const L = hyp(b.x, b.z); it.smart = it.smartPressed = false; it.moveX = b.x / L; it.moveZ = b.z / L; return true;
  }
  override next(s: Sim): Intent {
    const it = emptyIntent(), p = s.player, h = s.hero; this.n++; if (p.dead) return it;
    const foes = s.enemiesIn(p, p.x, p.z, 22).filter((a) => !a.hidden && a.ai?.mode !== 'ambush' && !(a.invuln > 1)); if (!foes.length) return it;
    const gap = (a: Actor): number => hyp(a.x - p.x, a.z - p.z) - a.radius, hard = (a: Actor): boolean => a.elite || !!a.boss; foes.sort((a, b) => gap(a) - gap(b)); const near = foes.filter((a) => gap(a) < 4.5).length;
    const can = (i: number): boolean => { const l = h.slots[i]; if (!l) return false; if (i === SLOT.ultimate) return h.momentum >= MOMENTUM.max; return cdOf(s, l.skill).charges > 0 && p.resource >= costOf(s, l.skill); }, rng = (i: number): number => skillDef(s, h.slots[i]!.skill).range;
    const press = (i: number): void => { if (i === SLOT.mobility) it.dodge = true; else it.pressed[i] = it.held[i] = true; }, aim = (a: Actor): void => { it.aimX = a.x; it.aimZ = a.z; it.hover = a.id; };
    const ctl = (a: Actor): boolean => a.stunned || a.rooted, lit = !!p.status('sw_riposte');
    const fire = (foe: Actor, core = true): void => {
      aim(foe); const big = foes.some(hard), pack = s.countEnemies(p, foe.x, foe.z, 4), d = gap(foe);
      if (can(SLOT.ultimate) && d < rng(SLOT.ultimate) && (lit || h.cls !== 'sword') && (big || pack >= 4)) return press(SLOT.ultimate);
      if (core && can(SLOT.core) && d < rng(SLOT.core) && (this.n % 3 === 0)) return press(SLOT.core);
      it.smart = true; if (!s.control.lock || s.byId.get(s.control.lock)?.dead !== false) it.smartPressed = true;
    };
    const target = foes.find((a) => hard(a) && gap(a) < 9 && !a.status('nine_guard')) ?? foes[0]!;
    if (this.bare) { aim(foes[0]!); it.smart = true; if (!s.control.lock || s.byId.get(s.control.lock)?.dead !== false) it.smartPressed = true; return it; }
    if (p.life / p.maxLife < 0.4 && h.potions > 0) it.potion = true; if (p.action?.def.channel && p.action.skill) it.held[SLOT[p.action.skill.category]] = true;
    const br = foes.find((a) => a.flags.braced && a.action && gap(a) < 16);
    if (this.style === 'stand') { // 不躲不闪：护身好了就开，抡到死
      if (can(SLOT.guard) && !p.action && (br ? ((br.action!.def.timeline[0]?.at ?? 0) - br.action!.t) / br.action!.rate < 0.9 : gap(foes[0]!) < 3)) { aim(foes[0]!); press(SLOT.guard); return it; }
      if (br && gap(br) < 7) { aim(br); if (can(SLOT.core) && gap(br) < rng(SLOT.core)) { press(SLOT.core); return it; } if (can(SLOT.ultimate) && gap(br) < rng(SLOT.ultimate)) { press(SLOT.ultimate); return it; } }
      if (can(SLOT.mobility) && gap(target) > 5 && !p.action && h.cls !== 'talisman') { aim(target); it.hover = 0; press(SLOT.mobility); return it; } fire(h.cls === 'talisman' ? foes[0]! : target); return it;
    }
    const th = this.threat(s, p.x, p.z);
    if (this.style === 'weave') { // 贴身打，掐着落下那一刻闪，闪完爆发
      if (th && th.left < 0.34 && p.invuln <= 0.05) { const f = th.src && gap(th.src) < 8 ? th.src : target; if (can(SLOT.mobility) && (th.big || h.slots[SLOT.guard] === null || !can(SLOT.guard))) { const u = dirOf(f.x - p.x, f.z - p.z) + (gap(f) < 3 ? 0.35 * this.dir : Math.PI / 2); this.dir = -this.dir; it.aimX = p.x + dx(u) * 6; it.aimZ = p.z + dz(u) * 6; press(SLOT.mobility); return it; } if (can(SLOT.guard)) { aim(f); press(SLOT.guard); return it; } if (can(SLOT.mobility)) { const u = dirOf(p.x - th.x, p.z - th.z); it.aimX = p.x + dx(u) * 6; it.aimZ = p.z + dz(u) * 6; press(SLOT.mobility); return it; } }
      if (th && !p.action && !can(SLOT.mobility) && !can(SLOT.guard) && this.step(s, it, (_x, _z, d) => d * 0.3, 8)) return it;
      if (!p.action && this.danger(s, p.x, p.z) >= 2 && !th && this.step(s, it, (_x, _z, d) => d * 0.3, 5)) return it;
      if (br && gap(br) < 7 && can(SLOT.core)) { aim(br); press(SLOT.core); return it; } fire(target); return it;
    }
    // ── 控场拉距：怪贴上来就定住，退开再打；冻着的先炸 ──
    const loose = foes.filter((a) => !ctl(a)), close = loose[0]; const open = (x: number, z: number): number => { let v = 0; for (const a of loose) { const d = hyp(a.x - x, a.z - z) - a.radius; if (d < 7) v += (7 - d) * (hard(a) ? 1.6 : 1) / Math.max(1, loose.length ** 0.5); } return v; };
    if (br && can(SLOT.core) && gap(br) < rng(SLOT.core)) { aim(br); press(SLOT.core); return it; }
    const mob = loose.filter((a) => gap(a) < 4.2); if (can(SLOT.guard) && (mob.length >= 3 || mob.some(hard) || (mob.length && p.life < p.maxLife * 0.6))) { aim(mob[0]!); press(SLOT.guard); return it; }
    if ((th && th.left < 0.3 && th.big || close && gap(close) < 1.6 && loose.filter((a) => gap(a) < 3).length >= 2) && can(SLOT.mobility)) { let b = 1e9, u = 0; const R = rng(SLOT.mobility); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, x = p.x + dx(a) * R, z = p.z + dz(a) * R; if (!s.map.grid.free(x, z, p.radius)) continue; const v = open(x, z) + this.danger(s, x, z); if (v < b) { b = v; u = a; } } it.aimX = p.x + dx(u) * 6; it.aimZ = p.z + dz(u) * 6; press(SLOT.mobility); return it; }
    if (!p.action && (th || this.danger(s, p.x, p.z) >= 2) && this.step(s, it, (x, z, d) => d * 0.2 + open(x, z) * 0.3, 8)) return it;
    const shot = foes.find((a) => ctl(a) && gap(a) < 11) ?? target; if (!p.action && close && gap(close) < 4 && p.hurtT < 9 && this.n % 50 < 26 && this.step(s, it, (x, z, d) => open(x, z) + d * 0.1, open(p.x, p.z) - 0.4)) return it;
    fire(shot); return it;
  }
}

/** 每个门口配三拨当地的怪，领头升成青名精英 */
const WAVES: Record<string, string[]> = {
  mb_papermaker: ['paper_doll:10 lantern_spirit:2', 'bandit_blade:8 mushroom_spirit:2', 'weasel_spirit:4 paper_doll:6'], boss_corpse_immortal: ['terracotta_guard:5 mushroom_spirit:2', 'paper_doll:13', 'bandit_blade:8 lantern_spirit:2'],
  mb_bamboo: ['bamboo_fiend:10', 'bamboo_fiend:7 snake_archer:2', 'bandit_blade:8 snake_archer:1'], mb_liu: ['crab_general:3 snake_archer:2', 'moth_spirit:10 lantern_spirit:2', 'koi_spirit:3 moth_spirit:7'],
  boss_nine_infant: ['moth_spirit:14', 'crab_general:3 moth_spirit:7', 'gold_toad:2 moth_spirit:6'], boss_wuxiang: ['heaven_remnant:7 fallen_immortal:1', 'crane_swordsman:8', 'mirror_spirit:3 heaven_remnant:5'],
};
/** 拉距的换上够得着远处的普攻，其余各用各的第一招 */
function arm(s: Sim, style: Style): void { const c = s.hero.cls; if (style === 'kite') { if (c === 'sword') setVariant(s, 'sw_flying'); if (c === 'monk') setVariant(s, 'mo_palm'); } }
const room = (s: Sim): { x: number; z: number } => { s.debug.noSpawn = true; s.enterArea('zhenhun_tomb', 3); const m = s.map.marker('boss')!; s.objects = s.objects.filter((k) => hyp(k.x - m.x, k.z - m.z) > 40); for (const a of [...s.actors]) if (a !== s.player && !a.good) s.despawn(a); return m; };
export interface Out { won: boolean; t: number; low: number; pots: number; taken: number }
function wave(s: Sim, m: { x: number; z: number }, l: string, k: number): Actor[] { const out: Actor[] = []; let i = 0; for (const g of l.split(' ')) { const [id, n] = g.split(':') as [string, string]; for (let j = 0; j < Number(n); j++, i++) { const a = i * 2.4 + k, r = 5.5 + (i % 4) * 0.9, q = s.map.grid.nearest(m.x + Math.cos(a) * r, m.z + Math.sin(a) * r, 0.6, 9) ?? m; const e = s.spawnMonster(id, q.x, q.z, { level: s.hero.level, pack: 9 + k, tier: i === 0 ? 'blue' : 'trash' }); e.noLoot = true; s.wake(e); out.push(e); } } return out; }
const clean = (s: Sim): void => { for (const a of [...s.actors]) if (a !== s.player && !a.good) s.despawn(a); s.zones = []; s.projectiles = []; s.telegraphs = []; };
export function pack(s: Sim, id: string, style: Style, seed: number): Out {
  arm(s, style); const m = room(s), p = s.player, bot = new StyleBot(style, seed), r: Out = { won: true, t: 0, low: 1, pots: 0, taken: 0 }; s.hero.potions = Math.round(p.stats.get('potionCharges')); r.pots = s.hero.potions; s.hero.cds.clear(); p.life = p.maxLife; const off = s.bus.on('player:hurt', (e) => { r.taken += e.pct; });
  for (let k = 0; k < 3; k++) { p.teleport(m.x, m.z); wave(s, m, WAVES[id]![k]!, seed * 3 + k); let t = 0; while (t++ < 60 * 90 && !p.dead && s.actors.some((a) => a.kind === 'monster' && !a.good && !a.dead && hyp(a.x - m.x, a.z - m.z) < 40)) { s.step(bot.next(s)); r.low = Math.min(r.low, p.life / p.maxLife); } r.t += t / 60; if (p.dead || t >= 60 * 90) { r.won = false; break; } clean(s); for (let i = 0; i < 90; i++) s.step(emptyIntent()); }
  off(); r.pots -= s.hero.potions; return r;
}
export function boss(s: Sim, id: string, style: Style, seed: number, max = 300): Out {
  arm(s, style); const m = room(s), p = s.player, bot = new StyleBot(style, seed), r: Out = { won: false, t: 0, low: 1, pots: 0, taken: 0 }; p.teleport(m.x, m.z + 7); p.life = p.maxLife; s.hero.potions = Math.round(p.stats.get('potionCharges')); r.pots = s.hero.potions; s.hero.cds.clear(); const off = s.bus.on('player:hurt', (e) => { r.taken += e.pct; });
  const b = s.spawnMonster(id, m.x, m.z, { tier: id.startsWith('mb') ? 'miniboss' : 'boss', level: s.hero.level, pack: 1 }); s.wake(b); stage(s, [b], true); let go = 0; for (let i = 0; i < 60 * max; i++) { s.step(bot.next(s)); if (!go && b.life < b.maxLife) go = s.time; r.low = Math.min(r.low, p.life / p.maxLife); if (p.dead || b.dead) break; } off(); r.won = b.dead; r.t = s.time - go; r.pots -= s.hero.potions; return r;
}
const mean = (l: number[]): number => (l.length ? l.reduce((x, y) => x + y, 0) / l.length : NaN), med = (l: number[]): number => { const a = [...l].sort((x, y) => x - y); return a.length ? (a[(a.length - 1) >> 1]! + a[a.length >> 1]!) / 2 : NaN; };
export default function main(a: string[]): void {
  void DB; void refreshHero;
  if (a[0] === 'sink') { const rows = JSON.parse(fs.readFileSync(a[1]!, 'utf8')) as Row[], n = Number(a[2] ?? 4);
    for (const id of Object.keys(WAVES)) for (const cls of CLS) { const g = rows.filter((r) => r.cls === cls && r.hero[id]); if (!g.length) continue; const l: number[] = [], lv: number[] = [];
      for (let k = 0; k < n; k++) { const s = load(g[k % g.length]!, id, k), m = room(s), p = s.player; s.hero.guardAuto = false; lv.push(s.hero.level); p.life = p.maxLife; p.teleport(m.x, m.z); for (const e of wave(s, m, WAVES[id]![k % 3]!, k)) { e.stats.setBase('maxLife', e.maxLife * 200); e.life = e.maxLife; } /* 打不死的一群，只看扛多久 */ const bot = new StyleBot('stand', k, true); let t = 0; while (t < 60 * 40 && !p.dead) { s.step(bot.next(s)); t++; } l.push(p.dead ? t / 60 : 99); }
      console.log(`${id.padEnd(22)} ${NAME[cls]} ${Math.round(mean(lv))} 级 站在怪群里只普攻：${l.map((v) => (v > 90 ? '活过40' : v.toFixed(0))).join(' ')} 秒`); } return; }
  const rows = JSON.parse(fs.readFileSync(a[0]!, 'utf8')) as Row[], n = Number(a[1] ?? 4), what = a[2] ?? 'all', oc = a[3] ?? 'all', os = a[4] ?? 'all', ids = a[5] ? a[5].split(',') : Object.keys(WAVES);
  const sum: Record<string, { w: number; n: number; t: number[] }> = {};
  for (const mode of ['pack', 'boss'] as const) { if (what !== 'all' && what !== mode) continue; for (const id of ids) { for (const cls of CLS) { if (oc !== 'all' && oc !== cls) continue; const g = rows.filter((r) => r.cls === cls && r.hero[id]); if (!g.length) continue;
    for (const st of ['weave', 'kite', 'stand'] as const) { if (os === 'own' ? OWN[cls] !== st : os !== 'all' && os !== st) continue; const l = Array.from({ length: n }, (_, k) => { const s = load(g[k % g.length]!, id, k); return mode === 'pack' ? pack(s, id, st, k + 1) : boss(s, id, st, k + 1); }), w = l.filter((r) => r.won);
      const key = `${mode} ${cls} ${st}`, q = (sum[key] ??= { w: 0, n: 0, t: [] }); q.w += w.length; q.n += n; q.t.push(med(w.map((r) => r.t)));
      console.log(`${mode === 'pack' ? '怪群' : '守关'} ${id.padEnd(21)} ${NAME[cls]}${OWN[cls] === st ? '*' : ' '}${CN[st]} 胜 ${String(w.length).padStart(2)}/${n} 用时 ${med(w.map((r) => r.t)).toFixed(0).padStart(4)}s 承伤 ${mean(l.map((r) => r.taken)).toFixed(1)} 最低 ${Math.round(mean(l.map((r) => r.low)) * 100)}% 药 ${mean(l.map((r) => r.pots)).toFixed(1)}`); } } } }
  console.log('\n合计'); for (const [k, q] of Object.entries(sum)) console.log(`${k.padEnd(24)} 胜率 ${Math.round((q.w / q.n) * 100)}%（${q.w}/${q.n}） 各处胜局用时中位 ${q.t.map((t) => (Number.isFinite(t) ? t.toFixed(0) : '—')).join(' / ')}`);
}
