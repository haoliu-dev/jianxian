import { readFileSync, writeFileSync } from 'node:fs';
import { EventBus } from '../../src/core/events';
import { DB } from '../../src/data/registry';
import type { ClassId } from '../../src/data/types';
import { StoryBot } from '../../src/sim/bot';
import { PARAGON_GROUPS, spendParagon, temperAll } from '../../src/sim/crafting';
import { refreshHero } from '../../src/sim/hero';
import { equipBest, equipBestView, evaluate } from '../../src/sim/itemeval';
import { deserialize, serialize } from '../../src/sim/save';
import { Sim } from '../../src/sim/sim';
import { giftText } from '../../src/sim/world/seals';
import { passiveSlots } from '../../src/sim/world_api';

/** 通关存档连着往下打：每局一行，看多久、换上几件、任务栏当时写的下一件、有没有变强。连败三局就算到墙。
 *  境界、心法、道行按等级自动补满，三选一拿第一枚。存档是 Row[]（hero.boss_wuxiang）或上一段的输出。
 *  用法：node tools/sim/run.mjs deep <存档.json> <行号> [到几层=40] [最多几局=8] [输出存档] */
export default function main(a: string[]): void {
  const raw = JSON.parse(readFileSync(a[0]!, 'utf8')) as { hero: Record<string, Parameters<typeof deserialize>[1]> }[], save = raw[Number(a[1] ?? 0)]!.hero.boss_wuxiang!, top = Number(a[2] ?? 40), max = Number(a[3] ?? 8);
  const bus = new EventBus(), s = new Sim(bus, `deep-${a[1]}-${save.savedAt}`), bot = new StoryBot(); deserialize(s, save); bot.autoEquip = false; bot.wantRift = true; const cls: ClassId = s.hero.cls; let exit: [string, string | undefined] | null = null, deaths = 0, dry = 0; 
  s.onExit = (x, p) => { exit = [x, p]; }; bus.on('actor:death', (e) => { if (e.kind === 'player') deaths++; }); s.hero.quests.m3_3 = { ...s.hero.quests.m3_3!, done: true }; for (const q of ['m3_home', 'm3_4']) s.hero.quests[q] = { step: 9, progress: 0, done: true }; s.hero.quests.m3_5 ??= { step: 0, progress: 0, done: false };
  const grow = (): void => { const H = s.hero; for (const r of DB.realms.values()) if (r.level <= H.level) H.realm = Math.max(H.realm, r.id); const l = [...DB.passives.values()].filter((p) => !p.id.endsWith('_innate') && (!p.cls || p.cls === cls) && !H.passives.includes(p.id)), free = passiveSlots(H.realm) - H.passives.filter(Boolean).length; if (free > 0) H.passives = [...H.passives.filter(Boolean), ...l.slice(0, free).map((p) => p.id)]; for (const g of PARAGON_GROUPS) for (const p of DB.paragon.values()) if (p.group === g) spendParagon(s, p.id, 99); refreshHero(s); };
  s.enterArea('qixia_town'); let fails = 0;
  for (let n = 0; n < max && fails < 3 && (s.hero.stats.rift_best ?? 0) < top; n++) {
    grow(); if (s.map.def.id !== 'qixia_town') s.enterArea('qixia_town'); const layer = (s.hero.stats.rift_best ?? 0) + 1, text = giftText(s), P = evaluate(s), t0 = s.time, done = s.hero.stats.rifts ?? 0; deaths = 0; s.world.startRift(layer);
    let up = 0, forge = 0, set = ''; const tidy = (): void => { const v = equipBestView(s); if (v.set) set = `${v.set.name}${v.set.count}件 伤害${Math.round(v.damage * 100)}% 坚韧${Math.round(v.toughness * 100)}%`; up += equipBest(s); const t = temperAll(s); if (t.ok) forge += t.count; }, seals = s.hero.seals.own.length;
    for (let i = 0; i < 60 * 600 && (s.hero.stats.rifts ?? 0) === done; i++) { s.step(bot.next(s)); if (exit) { const [x, p] = exit as [string, string | undefined]; exit = null; s.enterArea(x, undefined, p); } if (i % 600 === 0) tidy(); }
    const ok = (s.hero.stats.rifts ?? 0) > done, sec = s.time - t0; for (let i = 0; i < 240; i++) s.step(bot.next(s)); tidy(); exit = null; while (s.hero.seals.offer.length) s.world.pickSeal(s.hero.seals.offer[0]!); const got = s.hero.seals.own.length - seals; if (ok) fails = 0; else fails++; dry = up || forge || got ? 0 : dry + 1;
    console.log(`| ${cls} | ${layer} | ${ok ? '' : '未过 '}${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')} | ${deaths} | ${up}${set ? `（${set}）` : ''} | ${forge} | ${got ? '渊印' : ''} | ${text} | ${(P.damage / 1e3).toFixed(0)}k/${(P.toughness / 1e3).toFixed(0)}k | ${dry >= 3 ? '连续 ' + dry + ' 局无进展' : ''} |`);
  }
  if (a[4]) writeFileSync(a[4], JSON.stringify([{ hero: { boss_wuxiang: serialize(s) } }]));
}
