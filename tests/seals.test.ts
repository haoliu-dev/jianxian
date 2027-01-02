import { describe, expect, it } from 'vitest';
import { need, DB } from '../src/data/registry';
import { SEAL, SEALS } from '../src/data/seals';
import { SLOT, cdOf, refreshHero } from '../src/sim/hero';
import { poiseMax } from '../src/sim/impact';
import { setPower } from '../src/sim/powers';
import { rollItem } from '../src/sim/itemgen';
import { deserialize, serialize } from '../src/sim/save';
import { StoryBot } from '../src/sim/bot';
import { emptyIntent } from '../src/sim/player';
import { DT, Sim } from '../src/sim/sim';
import { EventBus } from '../src/core/events';
import { resetSeals } from '../src/sim/behaviors/seals';
import { compareItem } from '../src/sim/itemeval';
import type { SlotId } from '../src/data/types';
import { giftText, giveGift, nextGift, offerSeals, pickSeal, wearSeal } from '../src/sim/world/seals';
import { Arena } from './helpers/arena';

const wear = (id: string, cls: 'sword' | 'talisman' | 'monk' = 'sword', lv = 60): { a: Arena; b: Arena } => { resetSeals(); const a = new Arena(cls, 0.5, lv), b = new Arena(cls, 0.5, lv); setPower(a.p, 'seal:' + id, SEAL.get(id)!.power); return { a, b }; };
const far = (m: { x: number; z: number }, o: { x: number; z: number }): number => Math.hypot(m.x - o.x, m.z - o.z);

describe('渊印', () => {
  it('八枚：每键两枚，文案都写了打法', () => { expect([0, 1, 2, 3].map((i) => SEALS.filter((s) => s.slot === i).length)).toEqual([2, 2, 2, 2]); for (const s of SEALS) expect(s.change.length).toBeGreaterThan(2); });
  it('聚潮：第三次普攻把散开的小怪拉拢', () => { const { a, b } = wear('jumo'); const d = [a, b].map((x) => { const t = x.dummy(0, 2), m = x.dummy(5, 2); m.mass = 1; for (let i = 0; i < 3; i++) x.cast('sw_flow', 0, 2, { wait: 0.3 }); return far(m, t); }); expect(d[0]!).toBeLessThan(2); expect(d[1]!).toBeGreaterThan(3.5); });
  it('破绽：普攻叠满三道，战技引爆并大削韧性', () => { const { a } = wear('pozhan'); const t = a.dummy(0, 2, { tier: 'miniboss' }); for (let i = 0; i < 3; i++) a.cast('sw_flow', 0, 2, { wait: 0.2 }); expect(t.status('seal_crack')?.stacks).toBe(3); const was = t.staggerAcc; a.cast('sw_wave', 0, 2, { wait: 0.4 }); expect(t.status('seal_crack')).toBeFalsy(); const h = a.by('seal:pozhan'); expect(h).toHaveLength(1); expect(a.coef(h[0]!)).toBeCloseTo(16, 0); expect(t.staggerAcc - was > poiseMax(t) * 0.3 || t.poiseT > 0).toBe(true); });
  it('收放：打中四个才返本，三秒内只返一次', () => { const { a } = wear('shoufang'); for (let i = 0; i < 6; i++) a.dummy((i - 3) * 0.3, 3); const s = a.sim; let got = 0; s.bus.on('fx', (e) => { if (e.id === 'seal_refund') got++; }); a.cast('sw_wave', 0, 3, { wait: 0.5 }); expect(got).toBe(1); a.cast('sw_wave', 0, 3, { wait: 0.5 }); expect(got).toBe(1); a.run(3); a.cast('sw_wave', 0, 3, { wait: 0.5 }); expect(got).toBe(2); });
  it('回响：1.2 秒后原地再来一次，四成', () => { const { a, b } = wear('huixiang', 'sword', 7); for (const x of [a, b]) { x.dummy(0, 3); x.cast('sw_wave', 0, 3, { wait: 2 }); } const h = a.by('sw_wave'); expect(b.by('sw_wave')).toHaveLength(1); expect(h).toHaveLength(2); expect(h[1]!.amount / h[0]!.amount).toBeCloseTo(0.4, 1); });
  for (const [cls, g] of [['sword', 'sw_heaven'], ['talisman', 'ta_rain'], ['monk', 'mo_quell']] as const) it(`还报：${cls} 四秒后围着的越多炸得越重，八米外的不算`, () => {
    const { a, b } = wear('huanbao', cls); setPower(b.p, 'seal:huanbao', SEAL.get('huanbao')!.power); for (let i = 0; i < 5; i++) a.dummy(i - 2, 5); a.cast(g, 0, 2); a.run(4.2); expect(a.by('seal:huanbao')).toHaveLength(5); expect(a.coef(a.by('seal:huanbao')[0]!)).toBeCloseTo(35, 0);
    b.dummy(0, 5); b.dummy(0, 30); b.cast(g, 0, 2); b.run(4.2); expect(b.coef(b.by('seal:huanbao')[0]!)).toBeCloseTo(18.2, 0);
  });
  it('踏罡：绝技后两次闪避不耗次数，第三次照耗', () => { const { a } = wear('tagang'); const c = cdOf(a.sim, 'sw_dash'); a.cast('sw_heaven', 0, 2); for (const left of [c.max, c.max, c.max - 1]) { a.cast('sw_dash', 0, 3, { free: false }); expect(cdOf(a.sim, 'sw_dash').charges).toBe(left); } });
  it('擦身：出招的头目大削韧性，踏罡：落地伤人、不给护盾', () => {
    const t = (id: string): { a: Arena; e: ReturnType<Arena['dummy']>; threat: () => void } => { const { a } = wear(id), e = a.dummy(3, 4, { tier: 'miniboss' }); return { a, e, threat: () => { a.sim.telegraphs.push({ id: a.sim.nextId(), shape: { kind: 'circle', r: 2 }, x: a.p.x, z: a.p.z, dir: 0, t: 0.8, time: 1, src: e, skill: 'x', lethal: false, quiet: false, follow: false, forward: 0, dead: false }); } }; };
    const g = t('cashen'); g.threat(); g.a.cast('sw_dash', 0, -3, { wait: 0.01 }); expect(g.e.staggerAcc).toBeGreaterThan(poiseMax(g.e) * 0.2);
    const k = t('tagang'); for (let i = 0; i < 25; i++) k.a.dummy((i % 5) * 3 - 6, Math.floor(i / 5) * 3 - 6); k.a.cast('sw_heaven', 0, 2); k.a.cast('sw_dash', 0, 3, { wait: 0.5 }); expect(k.a.by('seal:tagang').length).toBeGreaterThan(0); expect(k.a.p.shield).toBe(0);
  });
  it('留痕：落点一圈剑气，三秒内持续割伤，至多三圈', () => { const { a } = wear('liuhen'); const s = a.sim; a.cast('sw_dash', 0, 3, { wait: 0.2 }); expect(s.zones.filter((z) => z.def.visual === 'seal_trace')).toHaveLength(1); a.sim.spawnMonster('walking_corpse', a.p.x + 1, a.p.z, { level: 60 }).stats.setBase('maxLife', 1e12); a.run(1.2); expect(a.by('seal:liuhen').length).toBeGreaterThan(1); for (let i = 0; i < 4; i++) a.cast('sw_dash', 0, 3, { wait: 0.05 }); expect(s.zones.filter((z) => z.def.visual === 'seal_trace' && z.life > 0).length).toBeLessThanOrEqual(3); });
  it('擦身：招式落下前一刻闪开战技立即转好，八秒一次', () => {
    const { a } = wear('cashen'); const s = a.sim, m = a.dummy(0, 1.5); const threat = (left: number): void => { s.telegraphs.push({ id: s.nextId(), shape: { kind: 'circle', r: 2 }, x: a.p.x, z: a.p.z, dir: 0, t: 1 - left, time: 1, src: m, skill: 'x', lethal: false, quiet: false, follow: false, forward: 0, dead: false }); };
    const used = (): boolean => { a.run(0.05); return cdOf(s, 'sw_wave').charges === 0; }; a.cast('sw_wave', 0, 2); expect(used()).toBe(true); threat(0.9); a.cast('sw_dash', 0, 3); expect(used()).toBe(true); s.telegraphs = []; threat(0.2); a.cast('sw_dash', 0, 3); expect(used()).toBe(false); a.cast('sw_wave', 0, 2, { free: false }); threat(0.2); a.cast('sw_dash', 0, 3); expect(used()).toBe(true);
  });
});

describe('三选一与守关', () => {
  it('首次三枚各在不同键；选中即换上；同键随时互换；存档不丢；集齐后不再给', () => {
    const { sim: s } = new Arena(); const o = offerSeals(s); expect(new Set(o.map((i) => SEAL.get(i)!.slot)).size).toBe(3); expect(pickSeal(s, 'nope').ok).toBe(false); expect(wearSeal(s, o[0]!).ok).toBe(false); expect(pickSeal(s, o[0]!).ok).toBe(true); expect(s.hero.seals.offer).toHaveLength(0); expect(s.world.seals().list.filter((x) => x.on).map((x) => x.def.id)).toEqual([o[0]]);
    const two = SEALS.filter((x) => x.slot === SEAL.get(o[0]!)!.slot); s.hero.seals.own = two.map((x) => x.id); expect(wearSeal(s, two[1]!.id).ok).toBe(true); expect(s.hero.seals.on.filter(Boolean)).toEqual([two[1]!.id]);
    s.hero.seals.offer = ['jumo']; const d = JSON.parse(JSON.stringify(serialize(s))) as ReturnType<typeof serialize>, t = new Sim(new EventBus(), 1); deserialize(t, d); expect(t.hero.seals).toEqual(s.hero.seals); s.hero.seals.offer = []; s.hero.seals.own = SEALS.map((x) => x.id); expect(offerSeals(s)).toHaveLength(0);
  });
  /** 存一份含已删渊印的旧档，读回来进镇，等补偿发下 */
  const old = (seals: Record<string, unknown>): { s: Sim; gifts: string[]; opened: string[]; view: () => ReturnType<Sim['world']['seals']> } => {
    const a = new Arena().sim, d = JSON.parse(JSON.stringify(serialize(a))) as ReturnType<typeof serialize>; d.hero.seals = seals; d.hero.level = 60; const s = new Sim(new EventBus(), 1), gifts: string[] = [], opened: string[] = []; s.bus.on('ui:open', (e) => opened.push(e.panel)); s.bus.on('drop:spawn', (e) => { if (e.quality === 'legendary') gifts.push('x'); }); deserialize(s, d); s.debug.noSpawn = true; s.enterArea('qixia_town'); for (let i = 0; i < 3 / DT; i++) s.step(emptyIntent()); return { s, gifts, opened, view: () => s.world.seals() };
  };
  it('旧档带着已删的渊印：摘下，每枚补一次三选一，选完一次接着给下一次', () => {
    const { s, gifts, opened, view } = old({ own: ['shoushi', 'jumo', 'dingyuan'], on: ['jumo', null, null, 'dingyuan', null], offer: [] }); const shown = (): number => opened.filter((x) => x === 'seals').length; expect(shown()).toBe(1); expect(view()).toMatchObject({ gone: true, owed: 1 }); s.enterArea('qixia_town'); for (let i = 0; i < 3 / DT; i++) s.step(emptyIntent()); expect(shown()).toBe(1); expect(s.hero.seals.own).toEqual(['jumo']); expect(s.hero.seals.on).toEqual(['jumo', null, null, null, null]); expect(view().offer).toHaveLength(3); expect(view().offer.every((d) => d && d.id !== 'jumo')).toBe(true);
    pickSeal(s, s.hero.seals.offer[0]!); expect(view().offer).toHaveLength(3); pickSeal(s, s.hero.seals.offer[0]!); expect(view().offer).toHaveLength(0); expect(s.hero.seals.own).toHaveLength(3); expect(view()).toMatchObject({ gone: false, owed: 0 }); expect(gifts).toHaveLength(0);
  });
  it('旧档的待选里有已删的：整组重发，仍是三枚能用的；原有待选完好的不动，补偿排在后面', () => {
    const a = old({ own: [], on: [null, null, null, null, null], offer: ['jumo', 'shoushi', 'liuhen'] }); expect(a.view().offer).toHaveLength(3); pickSeal(a.s, a.s.hero.seals.offer[0]!); expect(a.view().offer).toHaveLength(0);
    const b = old({ own: ['shoushi'], on: [null, null, null, 'shoushi', null], offer: ['jumo', 'huanbao', 'liuhen'] }); expect(b.s.hero.seals.offer).toEqual(['jumo', 'huanbao', 'liuhen']); const t = new Sim(new EventBus(), 1); deserialize(t, JSON.parse(JSON.stringify(serialize(b.s))) as ReturnType<typeof serialize>); expect(t.hero.seals.owed).toBe(1); pickSeal(b.s, 'jumo'); expect(b.view().offer).toHaveLength(3); pickSeal(b.s, b.s.hero.seals.offer[0]!); expect(b.s.hero.seals.own).toHaveLength(2); expect(b.view().offer).toHaveLength(0);
  });
  it('旧档十枚全齐：补两件不同的仙器；缺一枚的先补渊印再补仙器；再读一次档不重复补', () => {
    const all = SEALS.map((x) => x.id), on = [null, null, null, null, null], a = old({ own: [...all, 'shoushi', 'dingyuan'], on, offer: [] }); expect(a.gifts).toHaveLength(2); expect(a.view().offer).toHaveLength(0); expect(new Set([...a.s.hero.bag, ...Object.values(a.s.hero.equip), ...a.s.drops.map((d) => d.item)].flatMap((i) => i?.legendary ?? [])).size).toBe(2);
    const b = old({ own: [...all.slice(1), 'shoushi', 'dingyuan'], on, offer: [] }); expect(b.view().offer).toHaveLength(1); expect(b.gifts).toHaveLength(0); pickSeal(b.s, all[0]!); expect(b.gifts).toHaveLength(1);
    const again = old(JSON.parse(JSON.stringify(b.s.hero.seals)) as Record<string, unknown>); expect(again.gifts).toHaveLength(0); expect(again.view().offer).toHaveLength(0);
  });
  it('上次三选一没选又过一关：两次都留着', () => { const { sim: s } = new Arena(), first = [...offerSeals(s)]; expect(offerSeals(s)).toEqual(first); pickSeal(s, first[0]!); expect(s.hero.seals.offer).toHaveLength(3); pickSeal(s, s.hero.seals.offer[0]!); expect(s.hero.seals.offer).toHaveLength(0); });
  it('第五层：名号在祭坛可见，打倒守关者给渊印与一件没有的仙器；渊印只在渊内生效', () => {
    const s = new Sim(new EventBus(), 'gate'); s.newHero('sword'); for (const id of ['m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2', 'm2_3']) s.hero.quests[id] = { step: 99, progress: 0, done: true }; s.hero.level = 45; s.hero.stats.rift_best = 4; s.hero.equip.weapon!.damage = [9e6, 9e6]; let exit: [string, string | undefined] | null = null; s.onExit = (a, p) => { exit = [a, p]; }; s.debug.god = true; s.enterArea('qixia_town');
    const g = s.world.seals().gate; expect(g).toMatchObject({ layer: 5, left: 0, gift: '仙器' }); expect(g.name.length).toBeGreaterThan(1); s.hero.seals.own = ['liuhen']; wearSeal(s, 'liuhen'); expect(s.player.powers.has('seal:liuhen')).toBe(false); expect(s.world.startRift(5).ok).toBe(true);
    const seen: string[] = [], legs: string[] = []; s.bus.on('seal:offer', (e) => seen.push(...e.seals)); s.bus.on('drop:spawn', (e) => { if (e.quality === 'legendary') legs.push('x'); }); const bot = new StoryBot(); bot.wantRift = true;
    const run = (sec: number, f = () => emptyIntent()): void => { for (let i = 0; i < sec / DT; i++) { s.step(f()); if (exit) { const [a, p] = exit; exit = null; s.enterArea(a, undefined, p); } } }; run(1); expect(s.map.def.id).toBe('rift'); expect(s.player.powers.has('seal:liuhen')).toBe(true); s.world.rf.run!.kills = 149; s.hero.seals.own = [];
    for (let k = 0; k < 60 && s.hero.seals.offer.length === 0; k++) run(5, () => bot.next(s)); run(3); expect(seen).toHaveLength(3); expect(legs.length).toBeGreaterThan(0); expect(s.hero.stats.rift_best).toBe(5);
  }, 600_000);
  it('二十层往下：每道守关首通给件数最多那套里缺的一件，说得出名字；一套齐了给它的上古，再换下一套', () => {
    const { sim: s } = new Arena(), h = s.hero, D = need(DB.sets, 'set_duanyue'); h.level = 60; h.stats.rift_best = 22; for (const k of [0, 2]) h.bag[k] = rollItem(s, 60, { setPiece: D.pieces[k]!.id, ancientChance: 0 }); h.bag[5] = rollItem(s, 60, { setPiece: 'lx_head' });
    expect(nextGift(s)).toMatchObject({ layer: 25, piece: D.pieces[1]!.id, ancient: false }); expect(giftText(s)).toBe('断岳孤锋 2/6，下一件在第 25 层'); const got: string[] = [], names = new Set<string>();
    for (let L = 25; L <= 100; L += 5) { h.stats.rift_best = L - 1; const g = nextGift(s); expect(g.layer).toBe(L); expect(giftText(s)).toContain(`第 ${L} 层`); names.add(g.name); giveGift(s, g, 0, 0); const it = s.drops.pop()!.item!; expect(it.setPiece).toBe(g.piece); expect(!!it.ancient || !g.ancient).toBe(true); got.push(`${it.set}${g.ancient ? '古' : ''}`); h.bag[h.bag.indexOf(null)] = it; }
    expect(names.size).toBe(16); expect([...new Set(got)].slice(0, 3)).toEqual(['set_duanyue', 'set_duanyue古', 'set_lingxiao']);
  });
  it('上古首通件照手上那件做：同样词条、换上一定更强，不会被当成可拆', () => {
    const { sim: s } = new Arena('sword', null), h = s.hero, D = need(DB.sets, 'set_duanyue'); for (let k = 0; k < 20; k++) { h.level = 60; h.stats.rift_best = 34; for (const p of D.pieces) { const it = rollItem(s, 40 + k, { setPiece: p.id, ancientChance: 0 }); h.equip[need(DB.itemBases, it.base).slot as SlotId] = it; } refreshHero(s); const g = nextGift(s); expect(g.ancient).toBe(true); giveGift(s, g, 0, 0); const it = s.drops.pop()!.item!, on = Object.values(h.equip).find((x) => x.setPiece === g.piece)!; expect(it.affixes.map((a) => a.id)).toEqual(on.affixes.map((a) => a.id)); expect(it.main!.value).toBeGreaterThan(on.main!.value); h.bag[0] = it; expect(compareItem(s, it)).toMatchObject({ verdict: 'better', salvageable: false }); }
    h.equip = {}; const a = rollItem(s, 60, { setPiece: 'lx_head', ancientChance: 0 }), b = rollItem(s, 60, { setPiece: 'lx_head', ancientChance: 1 }); for (const r of [b.main!, ...b.affixes]) r.value = 0; h.equip.head = a; h.equip.boots = rollItem(s, 60, { setPiece: 'lx_boots' }); h.bag[0] = b; refreshHero(s); expect(compareItem(s, b)!.verdict).not.toBe('better'); expect(compareItem(s, b)!.salvageable).toBe(false);
  });
  it('任务栏与任务志：没有写死的酬赏就写下一件在哪一层', () => { const { sim: s } = new Arena(); s.hero.quests.m3_5 = { step: 0, progress: 0, done: false }; s.hero.stats.rift_best = 7; expect(s.world.quests().find((q) => q.def.id === 'm3_5')!.why).toBe('第 10 层首通，必得一件仙器'); });
});
