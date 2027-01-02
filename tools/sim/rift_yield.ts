import { Hint, Mash, Own, follow } from './balance';
import { EventBus } from '../../src/core/events';
import { DB } from '../../src/data/registry';
import { StoryBot } from '../../src/sim/bot';
import { diffAt, monsterDamage, monsterLife } from '../../src/data/curves';
import { evaluate } from '../../src/sim/itemeval';
import { cdOf, refreshHero, SLOT } from '../../src/sim/hero';
import type { Intent } from '../../src/sim/player';
import { deserialize, serialize } from '../../src/sim/save';
import { Sim } from '../../src/sim/sim';
import { SLOTS } from '../../src/data/types';
import { BUILDS, dress } from './builds';

/** 赶路时两次闪避都满着，就往前闪一次 */
const hop = (s: Sim, it: Intent): Intent => { const l = s.hero.slots[SLOT.mobility], p = s.player; if (l && (it.moveX || it.moveZ) && cdOf(s, l.skill).charges > 1) { it.dodge = true; it.aimX = p.x + it.moveX * 8; it.aimZ = p.z + it.moveZ * 8; } return it; };
const GRADE = ['轻松', '相当', '凶险', '九死一生'], PICK = ['剑修', '符修', '体修'];
/** 秘境每分钟收获：三派各一身满级（境界、道行补满，六件强化到同一级），同一层打几局，列用时、倒下几次、每分钟几张灵卷、几张特效、多少余烬与经验。
 *  都当作早就过了这一层，不含首通。用法: node tools/sim/run.mjs rift_yield [层,层…=1,10,20,30,40] [局数=3] [强化=12] [剑修|符修|体修|all] [最长几分钟=8] [own|hint|mash] */
export default function main(a: string[]): void {
  const layers = (a[0] ?? '1,10,20,30,40').split(',').map(Number), runs = Number(a[1] ?? 3), temper = Number(a[2] ?? 12), only = a[3] && a[3] !== 'all' ? a[3].split(',') : PICK, cap = Number(a[4] ?? 8);
  console.log(`强化 ${temper}，每层 ${runs} 局，超过 ${cap} 分钟算打不下来\n| 流派 | 层 | 估的难度 | 用时 | 倒下 | 灵卷/分 | 特效/分 | 余烬/分 | 经验/分 | 选层页写的余烬 | 一局实得 | 一局灵卷 平均/最多 |\n|---|---|---|---|---|---|---|---|---|---|---|---|`);
  for (const b of BUILDS.filter((x) => only.includes(x.name))) for (const layer of layers) {
    const T = { sec: 0, fall: 0, leg: 0, anc: 0, ember: 0, xp: 0, fail: 0, most: 0 }; let grade = 0, say = 0, k = ''; const Q = { boss: 0, road: 0, one: 0, few: 0, many: 0 }; let forms = 0, fed = 0, ov = 0, ft = 0, war = 0;
    for (let n = 0; n < runs; n++) {
      const d = dress(b, n * 11 + 3), H = d.hero; H.realm = Math.max(...[...DB.realms.values()].filter((r) => r.level <= H.level).map((r) => r.id)); H.paragonLevel = 60; for (const k of SLOTS) H.gear[k].temper = temper;
      refreshHero(d);
      for (const q of DB.quests.values()) H.quests[q.id] = { step: 99, progress: 0, done: true }; H.stats.rift_best = Math.max(layer, 50); for (const r of DB.areas.values()) H.seen['area:' + r.id] = true;
      const bus = new EventBus(), s = new Sim(bus, `yield-${layer}-${n}`), bot = new StoryBot(), own = a[5] === 'own' ? new Own(n + 1) : a[5] === 'mash' ? new Mash(n + 1) : a[5] === 'hint' ? new Hint() : null; if (own) own.autoEquip = false; deserialize(s, serialize(d)); s.enterArea('qixia_town'); bot.autoEquip = false; bot.wantRift = true;
      const leg0 = T.leg, o = s.world.riftAt(layer); grade = o.grade; { const E = evaluate(s), D = diffAt(layer); k = `${(E.damage / monsterLife(60) / D.life).toFixed(2)} ${(E.toughness / monsterDamage(60) / D.damage).toFixed(2)}`; } say = o.ember; bus.on('actor:death', (e) => { if (e.kind === 'player') T.fall++; });
      bus.on('player:form', (e) => { if (e.on) forms++; }); bus.on('drop:spawn', (e) => { if (e.kind === 'scroll') T.leg++; else if (e.kind === 'charm') T.anc++; }); bus.on('drop:pickup', (e) => { if (e.kind === 'ember') T.ember += e.amount; else T.ember += e.ember; });
      let to: [string, string | undefined] | null = null; s.onExit = (x, p) => { to = [x, p]; }; const go = s.world.startRift(layer); if (!go.ok) throw new Error(go.reason); const t0 = s.time, done = s.hero.stats.rifts ?? 0; let got = 0; bus.on('player:xp', (e) => { got += e.amount; });
      let i = 0; for (; i < 3600 * cap && (s.hero.stats.rifts ?? 0) === done; i++) { s.step(own && s.enemiesIn(s.player, s.player.x, s.player.z, 11).some((x) => x.invuln <= 1 && s.flow.distance(x.x, x.z) < 14) ? own.next(s) : own ? hop(s, bot.next(s)) : follow(s, bot.next(s))); { const p = s.player, n = s.enemiesIn(p, p.x, p.z, 12).length, k = s.world.rift().running?.progress === 1 ? 'boss' : !n ? 'road' : n > 3 ? 'many' : n > 1 ? 'few' : 'one'; Q[k] += 1 / 60; { const o = s.might.formT > 0 ? 0 : Math.max(0, s.might.over); if (o > ov) fed += o - ov; else if (s.might.formT > 0 && ov) fed += 1 - ov; ov = o; } if (k !== 'road') { war += 1 / 60; if (s.might.formT > 0) ft += 1 / 60; } } if (to) { const [x, p] = to as [string, string | undefined]; to = null; s.enterArea(x, undefined, p); } } const ok = (s.hero.stats.rifts ?? 0) > done; T.sec += s.time - t0; if (!ok) T.fail++; for (let k = 0; k < 150; k++) s.step(bot.next(s)); T.xp += got; T.most = Math.max(T.most, T.leg - leg0)
    }
    const m = T.sec / 60, f = (x: number, d = 1): string => (x / m).toFixed(d); console.log(`| ${b.name} | ${layer} | ${GRADE[grade]} ${k} | ${T.fail ? `${T.fail} 局没过 ` : ''}${Math.floor(m / runs)}:${String(Math.round((T.sec / runs) % 60)).padStart(2, '0')} | ${(T.fall / runs).toFixed(1)} | ${f(T.leg, 2)} | ${f(T.anc, 2)} | ${f(T.ember, 0)} | ${f(T.xp / 1e3, 0)}k | ${say} | ${Math.round(T.ember / runs)} | ${(T.leg / runs).toFixed(1)}/${T.most} |`);
    { const g = (v: number): string => (v / runs).toFixed(0) + 's'; console.log(`拆 ${b.name} ${layer} 一只 ${g(Q.one)} 两三只 ${g(Q.few)} 四只上 ${g(Q.many)} 赶路 ${g(Q.road)} 守渊者 ${g(Q.boss)} 全程 ${g(T.sec)} 倒 ${T.fall} 没过 ${T.fail} 变身 ${(forms / runs).toFixed(1)} 次 每 ${(war / Math.max(1, forms)).toFixed(0)}s 注满一圈要 ${(war / Math.max(0.01, fed)).toFixed(0)}s 占 ${Math.round((ft / war) * 100)}%`); }
  }
}
