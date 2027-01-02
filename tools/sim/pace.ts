import { EventBus } from '../../src/core/events';
import { CHARM, RANK_ZH } from '../../src/data/charms';
import { SLOTS, type ClassId } from '../../src/data/types';
import { StoryBot } from '../../src/sim/bot';
import { temperAll, temperAllView, temperCap } from '../../src/sim/crafting';
import { wearCharm } from '../../src/sim/scrolls';
import { Sim } from '../../src/sim/sim';

/** 成长节奏：机器人从新档走主线，随后逐层刷秘境，每 5 分钟一行；末尾加 rift 则跳过主线直接下去。得了新特效当场换上，攒够一级就强化。
 *  用法: node tools/sim/run.mjs pace [职业=sword] [种子=1] [分钟=60] [rift] */
export default function run(args: string[]): void {
  const cls = (args[0] ?? 'sword') as ClassId, seed = args[1] ?? '1', mins = Number(args[2] ?? 60), bus = new EventBus(), s = new Sim(bus, seed), bot = new StoryBot(); bot.autoEquip = false; s.newHero(cls);
  const zero = () => ({ kills: 0, elite: 0, scroll: 0, up: 0, charm: [] as string[], tip: 0, temper: 0, ember: 0, deaths: 0 }); let r = zero(); const rows: object[] = [], gaps: number[] = [], ups: number[] = []; let last = 0, lastUp = 0; const door: { to: [string, string | undefined] | null } = { to: null };
  bus.on('actor:death', (e) => { if (e.kind === 'monster') { r.kills++; if (e.tier !== 'trash' && e.tier !== 'minion_of_gold') r.elite++; } else if (e.kind === 'player') r.deaths++; });
  bus.on('drop:pickup', (e) => { r.ember += e.kind === 'ember' ? e.amount : e.ember; if (e.kind === 'scroll') { r.scroll++; if (e.up) { r.up++; ups.push(s.time - lastUp); lastUp = s.time; } } });
  bus.on('charm:gain', (e) => { const c = CHARM.get(e.charm)!; r.charm.push(c.name + (e.rank > 1 ? RANK_ZH[e.rank] : '新')); gaps.push(s.time - last); last = s.time; if (e.rank === 1 && c.cls === s.hero.cls) wearCharm(s, e.charm); });
  s.onExit = (a, p) => { door.to = [a, p]; }; s.enterArea('qingming_road'); if (args[3] === 'rift') { for (const q of ['m1_1', 'm1_2', 'm1_3']) s.hero.quests[q] = { step: 99, progress: 0, done: true }; s.enterArea('qixia_town'); }
  for (let i = 1; i <= mins * 3600; i++) {
    bot.wantRift = s.map.def.id === 'rift'; s.step(bot.next(s)); if (door.to) { const [a, p] = door.to; door.to = null; s.enterArea(a, undefined, p); } if (s.tick % 300 === 0) { const v = temperAllView(s); if (v.count && v.damage + v.toughness * 0.5 >= 0.06) { r.tip++; r.temper += v.count; temperAll(s); } }
    if (s.hero.quests.m1_3?.done && s.tick % 480 === 0 && (args[3] === 'rift' || s.hero.quests.m3_3?.done) && (s.map.def.id !== 'rift' || s.world.rf.run?.phase === 'done')) { if (s.map.def.id !== 'qixia_town') s.enterArea('qixia_town'); s.world.startRift((s.hero.stats.rift_best ?? 0) + 1); }
    if (i % 18000 === 0) { rows.push({ 分: i / 3600, 级: s.hero.level, 已过层: s.hero.stats.rift_best ?? 0, 地点: s.map.def.id, 击杀: r.kills, 精英: r.elite, 死: r.deaths, 灵卷: r.scroll, 附上: r.up, 特效: r.charm.join(' '), 余烬: r.ember, 提示强化: r.tip, 强化级数: r.temper, 强化均: +(SLOTS.reduce((a, k) => a + s.hero.gear[k].temper, 0) / 6).toFixed(1), 上限: temperCap(s) }); r = zero(); }
  }
  console.table(rows); const say = (n: string, l: number[]): void => { const q = [...l].sort((a, b) => a - b); console.log(`${n}：${q.length} 次，中位 ${((q[q.length >> 1] ?? 0) / 60).toFixed(1)} 分，平均 ${(q.reduce((a, b) => a + b, 0) / Math.max(1, q.length) / 60).toFixed(1)} 分，最长 ${((q.at(-1) ?? 0) / 60).toFixed(1)} 分`); }; say('特效卷间隔', gaps); say('灵卷附上间隔', ups);
}
