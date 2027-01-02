import fs from 'node:fs';
import { hyp } from '../../src/core/math';
import { EventBus } from '../../src/core/events';
import { diffAt, ENERGY } from '../../src/data/curves';
import type { ClassId } from '../../src/data/types';
import type { Actor } from '../../src/sim/actor';
import { Bot } from '../../src/sim/bot';
import { cdOf, skillDef, SLOT } from '../../src/sim/hero';
import { held } from '../../src/sim/might';
import { easy } from '../../src/ui/mightbar';
import { emptyIntent, type Intent } from '../../src/sim/player';
import { deserialize, type SaveData } from '../../src/sim/save';
import { Sim } from '../../src/sim/sim';

/** 三派强弱总表：同一批存档打同样的怪群与头目。basic＝基本操作（普攻、好了就放，看见圈会闪），mash＝乱按，hint＝照屏幕提示按，own＝本派打法，fist＝只按普攻。每格一行，也写成 JSON 供两版对照；10.2 版只有 basic。
 *  用法：node tools/sim/run.mjs balance <输出.json> <存档,存档…> [每格场数=3] [职业|all] [fist,basic,mash,hint,own|all] [场景,…|all]
 *  场景：f16 f28 野外怪群，b1 b2 b3 三幕头目，r10 r20 r30 满级秘境怪群，m16 m28 野外赶路连打九波（隔五秒一波，看几波变身一次），g30 g60 打不死的怪群（看变身倍数） */
/** 基本操作的机器人：近处没怪就走向最近的一只，不沿路漂走 */
class Basic extends Bot { protected override foe(s: Sim): Actor | undefined { return super.foe(s) ?? s.nearestEnemy(s.player, s.player.x, s.player.z, 45); } }
/** 会打的人：走位与基本操作同一套，只在“什么时候按哪个键”上用本派的打法。反应 0.18 秒，看漏一成五 */
export class Own extends Basic {
  private q = 0; private saw = 0; private miss = false; /** 绝技攒满那一刻：留着等识破，五秒等不来就放 */ private full = 0; private seed: number; constructor(k: number) { super(); this.seed = k * 7919 + 13; }
  private rnd(): number { this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff; return this.seed / 0x7fffffff; }
  override next(s: Sim): Intent {
    const it = super.next(s), p = s.player, h = s.hero, foe = this.foe(s); this.q++; if (p.dead || !foe) return it; const { primary: P, core: C, ultimate: U, mobility: M } = SLOT, cls = h.cls, gap = (a: Actor): number => hyp(a.x - p.x, a.z - p.z) - a.radius;
    const ch = (i: number): number => { const l = h.slots[i]; return l ? cdOf(s, l.skill).charges : 0; }, last = (s.might as unknown as { last: number }).last, lv = s.might.level, full = lv >= 3, hard = foe.elite || !!foe.boss, foes = s.enemiesIn(p, p.x, p.z, 11).filter((a) => !a.hidden), rng = (i: number): number => skillDef(s, h.slots[i]!.skill).range;
    const at = (a: Actor): void => { it.aimX = a.x; it.aimZ = a.z; it.hover = a.id; }, go = (i: number, a: Actor = foe): Intent => { at(a); if (i === M) { const d = Math.max(0.1, hyp(a.x - p.x, a.z - p.z)); it.aimX = p.x + ((a.x - p.x) / d) * 7; it.aimZ = p.z + ((a.z - p.z) / d) * 7; it.dodge = true; } else it.pressed[i] = it.held[i] = true; return it; };
    if (s.innate.looming()) { if (!this.saw) { this.saw = this.q; this.miss = this.rnd() < 0.15; } } else this.saw = 0; const loom = this.saw > 0 && !this.miss && this.q - this.saw > 11;
    if (it.dodge || it.pressed[C] && foe.flags.braced) return it; it.pressed[C] = it.held[C] = it.pressed[U] = it.held[U] = false; if (this.q % 4 && !(cls === 'talisman' && ch(C) > 0)) { if (!(loom && cls !== 'talisman')) return it; }
    const ult = h.momentum >= ENERGY.max && !!h.slots[U] && gap(foe) < rng(U) && (hard || s.countEnemies(p, foe.x, foe.z, 4) >= 3);
    if (cls === 'sword') { if (loom && ch(M) > 0 && p.invuln <= 0) return go(M); const lit = !!p.status('sw_riposte'); if (!ult) this.full = this.q; if (ult && (lit || lv >= 2 && this.q - this.full > 300)) return go(U); if (lit && ch(C) > 0 && gap(foe) < 8) return go(C); if (ch(C) > 0 && last !== C && gap(foe) < 8) return go(C); if (last === P && ch(M) > 1 && gap(foe) < 5) return go(M); return it; }
    if (cls === 'talisman') { const H = s.might.beat(); if (H?.why === 'gather') return follow(s, it); if (H?.why === 'freeze' && s.innate.rune()) return go(C, foe); const ice = foes.find((a) => held(a)); if (!ult) this.full = this.q; const hot = ice ?? foes.find((a) => s.innate.chilled(a)); if (ult && (hot || this.q - this.full > 240)) return go(U, hot ?? foe); if (ice) { at(ice); return it; } const near = foes.filter((a) => gap(a) < rng(C) - 0.5); if (ch(C) > 0 && ch(M) > (hard ? 0 : 1) && p.life > p.maxLife * 0.5 && gap(foe) > rng(C) - 1 && gap(foe) < 11) return go(M); if (ch(C) > 0 && hard && gap(foe) > rng(C) - 1 && gap(foe) < rng(C) + 2.5 && p.life > p.maxLife * 0.35) { it.smart = it.smartPressed = false; const d = hyp(foe.x - p.x, foe.z - p.z); it.moveX = (foe.x - p.x) / d; it.moveZ = (foe.z - p.z) / d; return it; } if (ch(C) > 0 && near.length) return go(C, near[0]!); if (ch(M) > 1 && near.some((a) => gap(a) < (ch(C) > 0 || cdOf(s, h.slots[C]!.skill).t < 3.5 ? 2 : 6))) { const a = near[0]!; go(M, a); it.aimX = p.x * 2 - it.aimX; it.aimZ = p.z * 2 - it.aimZ; } return it; }
    const on = !!p.status('mo_iron'); if (on) { if (s.innate.ripe && !loom) return go(C); } else if (ch(C) > 0 && (loom && gap(foe) < 6 || foes.filter((a) => gap(a) < 3).length >= 2)) return go(C); if (ult && lv >= 2) return go(U); if (!on && last === P && ch(C) > 0 && hard && gap(foe) < 4) return go(C); if (last === P && ch(M) > 0 && lv >= 2 && gap(foe) < 5) return go(M); if (ch(M) > 1 && lv < 3 && foes.length >= 4 && foes.filter((a) => gap(a) > 3.5).length >= 3) return go(M, foes.find((a) => gap(a) > 3.5)); return it;
  }
}
/** 乱按的人：按住左键，约 0.45 秒随手碰一个好了的键，不看圈、不看提示 */
export class Mash extends Basic {
  private q = 0; private z: number; constructor(k: number) { super(); this.z = k * 6151 + 7; this.useSkills = this.dodge = false; }
  private rnd(): number { this.z = (this.z * 1103515245 + 12345) & 0x7fffffff; return this.z / 0x7fffffff; }
  override next(s: Sim): Intent {
    const it = super.next(s), p = s.player, foe = this.foe(s); if (p.dead || !foe || ++this.q % 27) return it; const d = hyp(foe.x - p.x, foe.z - p.z); if (d > 14) return it;
    const l = [SLOT.core, SLOT.ultimate, SLOT.mobility].filter((i) => ready(s, i)); if (l.length) press(s, it, l[Math.floor(this.rnd() * l.length)]!, foe, false); return it;
  }
}
/** 照屏幕提示打的人：亮哪个键按哪个键，反应四分之一秒；没写字就看哪格轻轻亮边，都没有就按住左键。喊“走开”就走开 */
export class Hint extends Basic {
  private key = ''; private n = 0; private free = 0; private was = 0; constructor() { super(); this.useSkills = this.dodge = false; }
  override next(s: Sim): Intent {
    const H = s.might.gauge.hint, key = H ? H.why + H.slot : ''; if (key !== this.key) { this.key = key; this.n = 0; } this.n++; this.walk = H?.why === 'walk' && this.n > 15;
    const it = super.next(s), p = s.player, foe = this.foe(s); if (p.dead || !foe) return it;
    if (!H || H.slot === SLOT.primary) { const e = easy(s), k = e[e.length - 1] ?? 0; if (k !== this.was) { this.was = k; this.free = 0; } if (++this.free > 15 && k && (this.free - 16) % 20 === 0) press(s, it, k, foe, false); else if (H) aimAt(it, s, foe); return it; }
    this.free = 0; if (H.slot < 0 || this.n < 15 || (this.n - 15) % 20) { if (H.why === 'shatter') aimAt(it, s, foe); return it; } const a = H.why === 'shatter' || H.why === 'burst' ? s.enemiesIn(p, p.x, p.z, 13).find(held) ?? foe : H.why === 'break' ? s.enemiesIn(p, p.x, p.z, 14).find((x) => x.flags.braced) ?? foe : foe; if (H.slot === SLOT.primary) aimAt(it, s, a); else press(s, it, H.slot, a, H.why === 'gather' || (H.why === 'dodge' && s.hero.cls === 'talisman')); return it;
  }
}
const ready = (s: Sim, i: number): boolean => { const l = s.hero.slots[i]; return !!l && (i === SLOT.ultimate ? s.hero.momentum >= ENERGY.max : cdOf(s, l.skill).charges > 0); };
const aimAt = (it: Intent, s: Sim, foe: Actor): void => { const a = s.enemiesIn(s.player, s.player.x, s.player.z, 13).find(held) ?? foe; it.aimX = a.x; it.aimZ = a.z; it.hover = a.id; };
/** 按一个键。闪避朝怪那边穿过去；away 时背着四周的怪闪开 */
function press(s: Sim, it: Intent, i: number, foe: Actor, away: boolean): void {
  const p = s.player; it.aimX = foe.x; it.aimZ = foe.z; it.hover = foe.id; if (i !== SLOT.mobility) { it.pressed[i] = it.held[i] = true; return; }
  const c = away ? s.enemiesIn(p, p.x, p.z, 7) : [foe], mx = c.reduce((x, a) => x + a.x, 0) / Math.max(1, c.length) - p.x, mz = c.reduce((x, a) => x + a.z, 0) / Math.max(1, c.length) - p.z, d = Math.max(0.1, hyp(mx, mz)) * (away ? -1 : 1); it.dodge = true; it.aimX = p.x + (mx / d) * 7; it.aimZ = p.z + (mz / d) * 7; it.hover = 0;
}
const CLS: ClassId[] = ['sword', 'talisman', 'monk'], CN = { sword: '剑', talisman: '符', monk: '体' } as const;
const RIFT = ['bamboo_fiend:8 snake_archer:2 crab_general:1', 'heaven_remnant:7 crane_swordsman:3', 'moth_spirit:9 mirror_spirit:2'];
const SCENE: Record<string, { door: string; boss?: string; waves?: string[]; layer?: number; /** 打不死的一群，只量变身前后每秒伤害 */ fat?: number; /** 一波一波来，中间隔几秒赶路 */ march?: number }> = {
  f16: { door: 'mb_papermaker', waves: ['paper_doll:10 lantern_spirit:2', 'bandit_blade:8 mushroom_spirit:2', 'weasel_spirit:4 paper_doll:6'] }, f28: { door: 'mb_liu', waves: ['crab_general:3 snake_archer:2', 'moth_spirit:10 lantern_spirit:2', 'koi_spirit:3 moth_spirit:7'] },
  b1: { door: 'boss_corpse_immortal', boss: 'boss_corpse_immortal' }, b2: { door: 'boss_nine_infant', boss: 'boss_nine_infant' }, b3: { door: 'boss_wuxiang', boss: 'boss_wuxiang' },
  m16: { door: 'mb_papermaker', march: 5, waves: ['paper_doll:10 lantern_spirit:2', 'bandit_blade:8 mushroom_spirit:2', 'weasel_spirit:4 paper_doll:6'] }, m28: { door: 'mb_liu', march: 5, waves: ['crab_general:3 snake_archer:2', 'moth_spirit:10 lantern_spirit:2', 'koi_spirit:3 moth_spirit:7'] },
  g30: { door: 'mb_liu', waves: ['bandit_blade:12'], fat: 500 }, g60: { door: 'r60', waves: ['bandit_blade:12'], fat: 500 },
  r10: { door: 'r60', waves: RIFT, layer: 10 }, r20: { door: 'r60', waves: RIFT, layer: 20 }, r30: { door: 'r60', waves: RIFT, layer: 30 },
};
interface Row { cls: ClassId; hero: Record<string, SaveData> }
interface Out { ok: boolean; t: number; dead: number; low: number; pots: number; ult: number; lv: number[]; /** 变身几次；平时、变身各打了多少伤害、多少秒（只算近旁有怪）；一次变身最多打掉头目几成 */ forms: number; bites: number[]; dmg: [number, number]; sec: [number, number]; bite: number }
export default async function main(a: string[]): Promise<void> {
  const rows = a[1]!.split(',').flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')) as Row[]), n = Number(a[2] ?? 3), oc = a[3] ?? 'all', os = a[4] ?? 'all', ids = a[5] && a[5] !== 'all' ? a[5].split(',') : Object.keys(SCENE), old = !fs.existsSync('src/sim/might.ts');
  const all: Record<string, { t: number; win: number; dead: number; n: number }> = {};
  const med = (l: number[]): number => { const q = [...l].sort((x, y) => x - y); return q.length ? q[q.length >> 1]! : NaN; }, mean = (l: number[]): number => l.reduce((x, y) => x + y, 0) / Math.max(1, l.length);
  for (const id of ids) for (const cls of CLS) { if (oc !== 'all' && oc !== cls) continue; const S = SCENE[id]!, g = rows.filter((r) => r.cls === cls && r.hero[S.door]); if (!g.length) continue;
    for (const st of old ? ['basic'] : ['fist', 'basic', 'mash', 'hint', 'own']) { if (os !== 'all' && !os.split(',').includes(st)) continue; const l: Out[] = [];
      for (let k = 0; k < n; k++) {
        const s = new Sim(new EventBus(), `bal-${k}`); deserialize(s, JSON.parse(JSON.stringify(g[k % g.length]!.hero[S.door])) as SaveData); s.debug.noSpawn = true; s.enterArea('zhenhun_tomb', 3); if (S.layer) s.diff = diffAt(S.layer); const m = s.map.marker('boss')!, p = s.player; s.objects = s.objects.filter((o) => hyp(o.x - m.x, o.z - m.z) > 40); for (const x of [...s.actors]) if (x !== p && !x.good) s.despawn(x);
        const bot: Bot = st === 'own' ? new Own(k + 1) : st === 'mash' ? new Mash(k + 1) : st === 'hint' ? new Hint() : new Basic(); bot.autoEquip = false; if (st === 'fist') bot.useSkills = false; const r: Out = { ok: true, t: 0, dead: 0, low: 1, pots: 0, ult: 0, lv: [0, 0, 0, 0], forms: 0, bites: [], dmg: [0, 0], sec: [0, 0], bite: 0 }; let from = 0; (s as { guard?: unknown }).guard = null; s.hero.potions = Math.round(p.stats.get('potionCharges')); r.pots = s.hero.potions; s.hero.cds.clear(); p.life = p.maxLife;
        s.bus.on('player:momentum', (e) => { if (e.delta < 0) r.ult++; }); const might = (s as unknown as { might?: { level: number; formT: number } }).might; let t = 0, off = -999; s.bus.on('hit', (e) => { if (!e.byPlayer || !might) return; const f = might.formT > 0 || t - off < 90 ? 1 : 0; /* 收势后一秒半里落下的还是变身时放的，算变身的 */ r.dmg[f] += e.amount; }); s.bus.on('player:form', (e) => { const b = s.actors.find((x) => x.boss); if (!e.on) off = t; if (e.on) { r.forms++; from = b ? b.life / b.maxLife : 0; } });
        const step = (): void => { s.step(bot.next(s)); t++; if (might) { r.lv[might.level]!++; if (might.formT > 0 || t - off >= 90) r.sec[might.formT > 0 ? 1 : 0] += 1 / 60; const b = (might.formT > 0 || t - off < 90) && S.boss ? s.actors.find((x) => x.boss) : null; if (b) { const k = from - b.life / b.maxLife; r.bite = Math.max(r.bite, k); r.bites[r.forms - 1] = Math.max(r.bites[r.forms - 1] ?? 0, k); } } r.low = Math.min(r.low, p.life / p.maxLife); };
        if (S.boss) { p.teleport(m.x, m.z + 7); const b = s.spawnMonster(S.boss, m.x, m.z, { tier: 'boss', level: s.hero.level, pack: 1 }); s.wake(b); while (t < 60 * 300 && !p.dead && !b.dead) step(); r.ok = b.dead; }
        else for (let c = 0; c < (S.march ? 9 : S.fat ? 1 : 3) && r.ok; c++) { p.teleport(m.x, m.z); S.waves!.forEach((w, j) => { if (S.march && j !== c % 3) return; let i = 0; for (const q of w.split(' ')) { const [mid, cnt] = q.split(':') as [string, string]; for (let u = 0; u < Number(cnt); u++, i++) { const an = i * 2.4 + k + j, rr = 5.5 + (i % 4) * 0.9, at = s.map.grid.nearest(m.x + Math.cos(an) * rr, m.z + Math.sin(an) * rr, 0.6, 9) ?? m, e: Actor = s.spawnMonster(mid, at.x, at.z, { level: s.hero.level, pack: 9 + j, tier: i === 0 ? (j ? 'blue' : 'gold') : 'trash' }); if (S.fat) { e.stats.setBase('maxLife', e.maxLife * S.fat); e.life = e.maxLife; } e.noLoot = true; s.wake(e); } } });
          const t0 = t; while (t - t0 < 60 * (S.fat ? 150 : 120) && !p.dead && s.actors.some((x) => x.kind === 'monster' && !x.good && !x.dead && hyp(x.x - m.x, x.z - m.z) < 40)) { if (S.fat) for (const x of s.actors) if (!x.good && !x.dead) x.life = x.maxLife; step(); } r.ok = !p.dead && (!!S.fat || t - t0 < 60 * 120); for (const x of [...s.actors]) if (x !== p && !x.good) s.despawn(x); s.zones = []; s.projectiles = []; s.telegraphs = []; if (r.ok) for (let i = 0; i < 60 * (S.march ?? 1); i++) s.step(emptyIntent()); }
        r.t = t / 60; r.dead = p.dead ? 1 : 0; r.pots -= s.hero.potions; l.push(r);
      }
      const w = l.filter((r) => r.ok), T = med((w.length ? w : l).map((r) => r.t)), L = [0, 1, 2, 3].map((i) => l.reduce((x, r) => x + r.lv[i]!, 0)), sum = Math.max(1, L.reduce((x, y) => x + y, 0)), ult = l.reduce((x, r) => x + r.ult, 0); all[`${id}|${cls}|${st}`] = { t: T, win: w.length, dead: l.reduce((x, r) => x + r.dead, 0), n };
      console.log(`总伤 ${(l.reduce((x, r) => x + r.dmg[0] + r.dmg[1], 0) / l.length).toExponential(2)} ${id.padEnd(3)} ${CN[cls]} ${st.padEnd(5)} 胜 ${w.length}/${n} 用时 ${T.toFixed(0).padStart(3)}s 倒 ${l.reduce((x, r) => x + r.dead, 0)} 最低 ${Math.round(mean(l.map((r) => r.low)) * 100)}% 药 ${mean(l.map((r) => r.pots)).toFixed(1)} 绝技每 ${ult ? (l.reduce((x, r) => x + r.t, 0) / ult).toFixed(0) : '—'}s 级 ${old ? '—' : L.map((x) => Math.round((x / sum) * 100)).join('/')}${old ? '' : ` 变身 ${mean(l.map((r) => r.forms)).toFixed(1)} 次 每 ${(l.reduce((x, r) => x + r.sec[0] + r.sec[1], 0) / Math.max(1, l.reduce((x, r) => x + r.forms, 0))).toFixed(0)}s 倍数 ${((l.reduce((x, r) => x + r.dmg[1], 0) / Math.max(1e-9, l.reduce((x, r) => x + r.sec[1], 0))) / (l.reduce((x, r) => x + r.dmg[0], 0) / Math.max(1e-9, l.reduce((x, r) => x + r.sec[0], 0)))).toFixed(1)} 占 ${Math.round(l.reduce((x, r) => x + r.sec[1], 0) / Math.max(1e-9, l.reduce((x, r) => x + r.sec[0] + r.sec[1], 0)) * 100)}% 每次平均 ${Math.round(100 * l.reduce((x, r) => x + r.bites.reduce((y, v) => y + v, 0), 0) / Math.max(1, l.reduce((x, r) => x + r.bites.length, 0)))}% 每场最重平均 ${Math.round((l.reduce((x, r) => x + r.bite, 0) / Math.max(1, l.filter((r) => r.bite > 0).length)) * 100)}% 最多 ${Math.round(Math.max(...l.map((r) => r.bite)) * 100)}%`}`);
    } }
  fs.writeFileSync(a[0]!, JSON.stringify(all));
}
/** 照提示按：聚（背着怪群闪开）、冻、炸。别的键照原样 */
export function follow(s: Sim, it: Intent): Intent {
  const H = s.might.beat(), p = s.player; if (s.hero.cls !== 'talisman' || !H || it.dodge) return it;
  const can = (k: number): boolean => cdOf(s, s.hero.slots[k]!.skill).charges > 0, far = s.enemiesIn(p, p.x, p.z, 15).filter((x) => !x.elite && !x.hidden);
  if (H.why !== 'gather' && far.length >= 4 && !far.some(held) && can(SLOT.mobility) && can(SLOT.core) && p.life > p.maxLife * 0.45) { /* 先走进怪堆再聚 */ far.sort((x, y) => hyp(x.x - p.x, x.z - p.z) - hyp(y.x - p.x, y.z - p.z)); const c = far.slice(0, 5), mx = c.reduce((x, e) => x + e.x, 0) / c.length - p.x, mz = c.reduce((x, e) => x + e.z, 0) / c.length - p.z, d = hyp(mx, mz); if (d > 2.5 && s.map.grid.clear(p.x, p.z, p.x + mx, p.z + mz, 0.4)) { it.smart = it.smartPressed = false; it.moveX = mx / d; it.moveZ = mz / d; it.pressed.fill(false); it.held.fill(false); return it; } }
  if (H.why === 'gather') { const c = s.enemiesIn(p, p.x, p.z, 7), mx = c.reduce((x, a) => x + a.x, 0) / c.length, mz = c.reduce((x, a) => x + a.z, 0) / c.length, d = Math.max(0.1, hyp(p.x - mx, p.z - mz)); it.dodge = true; it.aimX = p.x + ((p.x - mx) / d) * 6; it.aimZ = p.z + ((p.z - mz) / d) * 6; }
  else if (H.why === 'freeze') it.pressed[H.slot] = it.held[H.slot] = true;
  return it;
}
