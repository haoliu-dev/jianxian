import { EventBus } from '../../src/core/events';
import { StoryBot } from '../../src/sim/bot';
import { Sim } from '../../src/sim/sim';
import { equipBest, upgradeScore } from '../../src/sim/itemeval';
import { temperAll, temperCap } from '../../src/sim/crafting';
import type { ClassId } from '../../src/data/types';

/** 成长节奏：机器人从新档走主线，随后逐层刷烬渊，每 5 分钟一行；末尾加 rift 则跳过主线直接下烬渊。用法: node tools/sim/run.mjs pace [职业=sword] [种子=1] [分钟=60] [rift] */
export default function run(args: string[]): void {
  const cls = (args[0] ?? 'sword') as ClassId, seed = args[1] ?? '1', mins = Number(args[2] ?? 60), bus = new EventBus(), s = new Sim(bus, seed), bot = new StoryBot(); bot.autoEquip = false; s.newHero(cls);
  const zero = () => ({ kills: 0, elite: 0, drops: 0, up: 0, big: 0, hi: 0, scrap: 0, temper: 0, ember: 0, fuse: 0, deaths: 0 }); let r = zero(); const rows: object[] = [], gaps: number[] = []; let last = 0; const door: { to: [string, string | undefined] | null } = { to: null };
  bus.on('actor:death', (e) => { if (e.kind === 'monster') { r.kills++; if (e.tier !== 'trash' && e.tier !== 'minion_of_gold') r.elite++; } else if (e.kind === 'player') r.deaths++; }); bus.on('gem:fuse', () => r.fuse++);
  bus.on('drop:pickup', (e) => { if (e.kind === 'ember') r.ember += e.amount; if (e.kind !== 'item') return; r.drops++; r.ember += e.ember; if (e.ember) r.scrap++; if (e.quality === 'legendary' || e.quality === 'set') r.hi++; const it = s.hero.bag.find((b) => b?.uid === e.uid); if (it && upgradeScore(s, it) > 0.05) { r.big++; gaps.push(s.time - last); last = s.time; } });
  s.onExit = (a, p) => { door.to = [a, p]; }; s.enterArea('qingming_road'); if (args[3] === 'rift') { for (const q of ['m1_1', 'm1_2', 'm1_3']) s.hero.quests[q] = { step: 99, progress: 0, done: true }; s.enterArea('qixia_town'); }
  for (let i = 1; i <= mins * 3600; i++) {
    bot.wantRift = s.map.def.id === 'rift'; s.step(bot.next(s)); if (door.to) { const [a, p] = door.to; door.to = null; s.enterArea(a, undefined, p); } if (s.tick % 60 === 0) { r.up += equipBest(s); const t = temperAll(s); if (t.ok) r.temper += t.count; }
    if (s.hero.quests.m1_3?.done && s.tick % 480 === 0 && (s.map.def.id !== 'rift' || s.world.rf.run?.phase === 'done')) { if (s.map.def.id !== 'qixia_town') s.enterArea('qixia_town'); s.world.startRift(s.world.rift().maxLayer); }
    if (i % 18000 === 0) { const T = Object.values(s.hero.temper); rows.push({ 分: i / 3600, 级: s.hero.level, 层: s.world.rift().maxLayer, 击杀: r.kills, 精英: r.elite, 死: r.deaths, 掉件: r.drops, 橙青: r.hi, 换上: r.up, '强5%+': r.big, 化烬: r.scrap, 余烬: r.ember, 强化次数: r.temper, 强化均: +(T.reduce((a, b) => a + b, 0) / 10).toFixed(1), 上限: temperCap(s), 灵石: s.hero.gold, 合石: r.fuse }); r = zero(); }
  }
  console.table(rows); const late = gaps.filter((_, i) => i > 8).sort((a, b) => a - b); console.log(`值得换的装备(强 5% 以上)间隔：中位 ${((late[late.length >> 1] ?? 0) / 60).toFixed(1)} 分，平均 ${(late.reduce((a, b) => a + b, 0) / Math.max(1, late.length) / 60).toFixed(1)} 分`);
}
