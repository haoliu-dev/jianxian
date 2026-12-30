import fs from 'node:fs';
import { EventBus } from '../../src/core/events';
import type { ClassId } from '../../src/data/types';
import { Bot } from '../../src/sim/bot';
import { refreshHero } from '../../src/sim/hero';
import type { Intent } from '../../src/sim/player';
import { deserialize, type SaveData } from '../../src/sim/save';
import { Sim } from '../../src/sim/sim';
import { stage } from './stage';
import { Duelist } from './duelist';

/** 锁敌改动前后对照：同一批主线存档、同一批种子，鼠标机器人与手柄机器人各打一遍头目和怪群。两个版本的副本里各跑一次再比中位。
 *  手柄机器人不报目标，只按着普攻、离远了推摇杆靠近，打谁全凭自动锁敌。用法: aim_cmp <存档目录,含 hero_*.json 与 ck_*.json> [每派场数=10] [职业|all] [boss|crowd|all] */
const CLS: ClassId[] = ['sword', 'talisman', 'monk'], DOOR: Record<string, string> = { boss_corpse_immortal: 'm1_3#5', boss_nine_infant: 'm2_3#3', boss_wuxiang: 'm3_3#4' }, NAME: Record<string, string> = { boss_corpse_immortal: '葛玄同', boss_nine_infant: '九婴', boss_wuxiang: '无相' };
const med = (l: number[]): number => [...l].sort((x, y) => x - y)[l.length >> 1] ?? NaN;
/** 把鼠标意图改写成手柄意图 */
function padify(s: Sim, it: Intent): Intent {
  const p = s.player, t = it.hover ? s.byId.get(it.hover) : undefined, far = s.hero.cls === 'talisman' ? 11 : 4.5; if (it.dodge) { it.moveX = it.aimX - p.x; it.moveZ = it.aimZ - p.z; }
  if (t && it.smart) { it.held[0] = true; const d = Math.hypot(t.x - p.x, t.z - p.z); if (d - t.radius > far && !it.dodge) { it.moveX = (t.x - p.x) / d; it.moveZ = (t.z - p.z) / d; } } const l = Math.hypot(it.moveX, it.moveZ); if (l > 1) { it.moveX /= l; it.moveZ /= l; }
  it.assist = true; it.smart = it.smartPressed = false; it.hover = 0; const a = l > 0.15 ? Math.atan2(it.moveX, it.moveZ) : p.facing; it.aimX = p.x + Math.sin(a) * 7; it.aimZ = p.z + Math.cos(a) * 7; return it;
}
function load(cls: ClassId, sv: SaveData, seed: string): Sim { const s = new Sim(new EventBus(), seed); s.debug.noSpawn = true; s.newHero(cls); deserialize(s, JSON.parse(JSON.stringify(sv)) as SaveData); s.enterArea('zhenhun_tomb', 3); refreshHero(s); return s; }
function boss(s: Sim, id: string, pad: boolean): { won: boolean; t: number; taken: number } {
  const mk = s.map.marker('boss')!, p = s.player, bot = new Duelist(0.12); s.objects = s.objects.filter((k) => Math.hypot(k.x - mk.x, k.z - mk.z) > 40); p.teleport(mk.x, mk.z + 7); p.life = p.maxLife; s.hero.potions = Math.round(p.stats.get('potionCharges')); s.hero.cds.clear();
  const b = s.spawnMonster(id, mk.x, mk.z, { tier: 'boss', level: s.hero.level, pack: 1 }); s.wake(b); let t0 = 0, taken = 0; s.bus.on('hit', (e) => { if (e.target === p.id) taken += e.amount / p.maxLife; }); stage(s, [b], true);
  for (let i = 0; i < 60 * 400 && !p.dead && !b.dead; i++) { let it = bot.next(s); if (pad) it = padify(s, it); s.step(it); if (!t0 && b.life < b.maxLife) t0 = s.time; } return { won: b.dead, t: s.time - t0, taken };
}
function crowd(s: Sim, pad: boolean): number {
  const p = s.player, mk = s.map.marker('boss')!, bot = new Bot(), g = s.map.grid; bot.autoEquip = false; s.objects = []; s.debug.god = true; let tot = 0;
  for (let w = 0; w < 4; w++) { p.teleport(mk.x, mk.z); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 6 + (i % 5) * 0.8, q = g.nearest(mk.x + Math.cos(a) * r, mk.z + Math.sin(a) * r, 0.5, 6)!, m = s.spawnMonster(i % 7 === 6 ? 'dummy_archer' : 'walking_corpse', q.x, q.z, { level: s.hero.level, tier: i === 13 ? 'blue' : 'trash' }); s.wake(m); m.noLoot = true; }
    let t = 0; while (t < 60 * 60 && s.actors.some((a) => a.kind === 'monster' && !a.good && !a.dead)) { let it = bot.next(s); if (pad) it = padify(s, it); s.step(it); t++; } tot += t / 60; for (const a of [...s.actors]) if (a !== p && !a.good) s.despawn(a); }
  return tot / 4;
}
export default function main(a: string[]): void {
  let r0 = 1; Math.random = () => { r0 = (r0 * 16807) % 2147483647; return r0 / 2147483647; }; const dir = a[0]!, n = Number(a[1] ?? 10), only = a[2] ?? 'all', what = a[3] ?? 'all';
  for (const cls of CLS) { if (only !== 'all' && only !== cls) continue; const H = JSON.parse(fs.readFileSync(`${dir}/hero_${cls}.json`, 'utf8')) as { hero: Record<string, SaveData> }[], C = JSON.parse(fs.readFileSync(`${dir}/ck_${cls}.json`, 'utf8')) as { save: Record<string, SaveData> };
    for (const [id, door] of Object.entries(DOOR)) for (const [set, l] of [['甲', H.map((r) => r.hero[id]!).filter(Boolean)], ['乙', [C.save[door]!].filter(Boolean)]] as const) { if (!l.length) { console.log(`${cls} ${NAME[id]} ${set} 没有存档`); continue; }
      for (const pad of [false, true]) { const tag = `${cls} ${NAME[id]} 存档${set} ${pad ? '手柄' : '鼠标'}`;
        if (what !== 'crowd') { r0 = 7; const f = Array.from({ length: n }, (_, k) => boss(load(cls, l[k % l.length]!, `c-${k}`), id, pad)), w = f.filter((x) => x.won); console.log(`${tag} 头目 胜${w.length}/${n} 中位${med(w.map((x) => x.t)).toFixed(0)}秒 承伤${(med(f.map((x) => x.taken)) * 100).toFixed(0)}%`); }
        if (what !== 'boss') { r0 = 7; const c = Array.from({ length: what === 'crowd' ? n : Math.min(n, 4) }, (_, k) => crowd(load(cls, l[k % l.length]!, `g-${k}`), pad)); console.log(`${tag} 怪群 每波${med(c).toFixed(1)}秒`); } } } }
}
