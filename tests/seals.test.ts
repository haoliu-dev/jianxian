import { describe, expect, it } from 'vitest';
import { SEAL, SEALS } from '../src/data/seals';
import { SLOT, cdOf } from '../src/sim/hero';
import { poiseMax } from '../src/sim/impact';
import { setPower } from '../src/sim/powers';
import { deserialize, serialize } from '../src/sim/save';
import { StoryBot } from '../src/sim/bot';
import { emptyIntent } from '../src/sim/player';
import { DT, Sim } from '../src/sim/sim';
import { EventBus } from '../src/core/events';
import { resetSeals } from '../src/sim/behaviors/seals';
import { GIFTS, offerSeals, pickSeal, wearSeal } from '../src/sim/world/seals';
import { Arena } from './helpers/arena';

const wear = (id: string, cls: 'sword' | 'talisman' | 'monk' = 'sword'): { a: Arena; b: Arena } => { resetSeals(); const a = new Arena(cls), b = new Arena(cls); setPower(a.p, 'seal:' + id, SEAL.get(id)!.power); return { a, b }; };
const far = (m: { x: number; z: number }, o: { x: number; z: number }): number => Math.hypot(m.x - o.x, m.z - o.z);

describe('渊印', () => {
  it('十枚，每键两枚，文案都写了打法', () => { expect(SEALS).toHaveLength(10); for (let i = 0; i < 5; i++) expect(SEALS.filter((s) => s.slot === i)).toHaveLength(2); for (const s of SEALS) expect(s.change.length).toBeGreaterThan(2); });
  it('聚潮：第三次普攻把散开的小怪拉拢', () => { const { a, b } = wear('jumo'); const d = [a, b].map((x) => { const t = x.dummy(0, 2), m = x.dummy(5, 2); m.mass = 1; for (let i = 0; i < 3; i++) x.cast('sw_flow', 0, 2, { wait: 0.3 }); return far(m, t); }); expect(d[0]!).toBeLessThan(2); expect(d[1]!).toBeGreaterThan(3.5); });
  it('破绽：普攻叠满三道，范围攻击引爆并大削韧性', () => { const { a } = wear('pozhan'); const t = a.dummy(0, 2, { tier: 'miniboss' }); for (let i = 0; i < 3; i++) a.cast('sw_flow', 0, 2, { wait: 0.2 }); expect(t.status('seal_crack')?.stacks).toBe(3); const was = t.staggerAcc; a.cast('sw_wave', 0, 2, { wait: 0.4 }); expect(t.status('seal_crack')).toBeFalsy(); const h = a.by('seal:pozhan'); expect(h).toHaveLength(1); expect(a.coef(h[0]!)).toBeCloseTo(16, 0); expect(t.staggerAcc - was > poiseMax(t) * 0.3 || t.poiseT > 0).toBe(true); });
  it('收放：打中四个才返本，三秒内只返一次', () => { const { a } = wear('shoufang'); for (let i = 0; i < 6; i++) a.dummy((i - 3) * 0.3, 3); const s = a.sim; let got = 0; s.bus.on('fx', (e) => { if (e.id === 'seal_refund') got++; }); a.cast('sw_wave', 0, 3, { wait: 0.5 }); expect(got).toBe(1); a.cast('sw_wave', 0, 3, { wait: 0.5 }); expect(got).toBe(1); a.run(3); a.cast('sw_wave', 0, 3, { wait: 0.5 }); expect(got).toBe(2); });
  it('回响：1.2 秒后原地再来一次，四成', () => { const { a, b } = wear('huixiang'); for (const x of [a, b]) { x.dummy(0, 3); x.cast('sw_wave', 0, 3, { wait: 2 }); } const h = a.by('sw_wave'); expect(b.by('sw_wave')).toHaveLength(1); expect(h).toHaveLength(2); expect(h[1]!.amount / h[0]!.amount).toBeCloseTo(0.4, 1); });
  for (const [cls, g] of [['sword', 'sw_wheel'], ['talisman', 'ta_doll'], ['monk', 'mo_iron']] as const) it(`还报：${cls} 护身后挨打越多还得越重，没挨打只还个底`, () => {
    const { a, b } = wear('huanbao', cls); setPower(b.p, 'seal:huanbao', SEAL.get('huanbao')!.power); const e = a.dummy(0, 6); a.cast(g, 0, 2); a.p.life = a.p.maxLife; a.hurt(e, { coef: a.p.maxLife / 400 }); a.p.life = a.p.maxLife; a.run(4.2); expect(a.by('seal:huanbao')).toHaveLength(1); expect(a.coef(a.by('seal:huanbao')[0]!)).toBeGreaterThan(4);
    b.dummy(0, 6); b.cast(g, 0, 2); b.run(4.2); expect(b.coef(b.by('seal:huanbao')[0]!)).toBeCloseTo(14, 0);
  });
  it('踏罡：护身后两次身法不耗次数，第三次照耗', () => { const { a } = wear('tagang'); const c = cdOf(a.sim, 'sw_dash'); a.cast('sw_wheel', 0, 2); for (const left of [c.max, c.max, c.max - 1]) { a.cast('sw_dash', 0, 3, { free: false }); expect(cdOf(a.sim, 'sw_dash').charges).toBe(left); } });
  it('收势：绝技收人返七成势，没收到不返', () => { const { a, b } = wear('shoushi'); a.dummy(0, 3, { life: 1 }); b.dummy(0, 3); setPower(b.p, 'seal:shoushi', SEAL.get('shoushi')!.power); for (const x of [a, b]) x.cast('sw_heaven', 0, 3, { wait: 9 }); expect(a.sim.hero.momentum).toBeGreaterThan(55); expect(b.sim.hero.momentum).toBeLessThan(5); });
  it('定渊：小怪断招定身，精英只削韧性', () => { const { a } = wear('dingyuan'); const t = a.dummy(0, 6), e = a.dummy(4, 5, { tier: 'miniboss' }); a.cast('sw_focus', 0, -4, { wait: 0.05 }); expect(t.rooted).toBe(true); expect(e.rooted).toBe(false); expect(e.staggerAcc).toBeGreaterThan(poiseMax(e) * 0.3); });
  it('擦身：出招的头目大削韧性，踏罡：落地得护盾', () => {
    const t = (id: string): { a: Arena; e: ReturnType<Arena['dummy']>; threat: () => void } => { const { a } = wear(id), e = a.dummy(3, 4, { tier: 'miniboss' }); return { a, e, threat: () => { a.sim.telegraphs.push({ id: a.sim.nextId(), shape: { kind: 'circle', r: 2 }, x: a.p.x, z: a.p.z, dir: 0, t: 0.8, time: 1, src: e, skill: 'x', lethal: false, quiet: false, follow: false, forward: 0, dead: false }); } }; };
    const g = t('cashen'); g.threat(); g.a.cast('sw_dash', 0, -3, { wait: 0.01 }); expect(g.e.staggerAcc).toBeGreaterThan(poiseMax(g.e) * 0.2);
    const k = t('tagang'); k.a.cast('sw_wheel', 0, 2); k.a.p.shield = 0; k.a.cast('sw_dash', 0, 3, { wait: 0.5 }); expect(k.a.p.shield).toBeGreaterThan(0);
  });
  it('留痕：落点一圈剑气，三秒内持续割伤，至多三圈', () => { const { a } = wear('liuhen'); const s = a.sim; a.cast('sw_dash', 0, 3, { wait: 0.2 }); expect(s.zones.filter((z) => z.def.visual === 'seal_trace')).toHaveLength(1); a.sim.spawnMonster('walking_corpse', a.p.x + 1, a.p.z, { level: 60 }).stats.setBase('maxLife', 1e12); a.run(1.2); expect(a.by('seal:liuhen').length).toBeGreaterThan(1); for (let i = 0; i < 4; i++) a.cast('sw_dash', 0, 3, { wait: 0.05 }); expect(s.zones.filter((z) => z.def.visual === 'seal_trace' && z.life > 0).length).toBeLessThanOrEqual(3); });
  it('擦身：招式落下前一刻闪开护身立即转好，八秒一次', () => {
    const { a } = wear('cashen'); const s = a.sim, m = a.dummy(0, 1.5); const threat = (left: number): void => { s.telegraphs.push({ id: s.nextId(), shape: { kind: 'circle', r: 2 }, x: a.p.x, z: a.p.z, dir: 0, t: 1 - left, time: 1, src: m, skill: 'x', lethal: false, quiet: false, follow: false, forward: 0, dead: false }); };
    const used = (): boolean => { a.run(0.05); return cdOf(s, 'sw_wheel').charges === 0; }; a.cast('sw_wheel', 0, 2); expect(used()).toBe(true); threat(0.9); a.cast('sw_dash', 0, 3); expect(used()).toBe(true); s.telegraphs = []; threat(0.2); a.cast('sw_dash', 0, 3); expect(used()).toBe(false); a.cast('sw_wheel', 0, 2, { free: false }); threat(0.2); a.cast('sw_dash', 0, 3); expect(used()).toBe(true);
  });
});

describe('三选一与守关', () => {
  it('首次三枚各在不同键；选中即换上；同键随时互换；存档不丢；集齐后不再给', () => {
    const { sim: s } = new Arena(); const o = offerSeals(s); expect(new Set(o.map((i) => SEAL.get(i)!.slot)).size).toBe(3); expect(pickSeal(s, 'nope').ok).toBe(false); expect(wearSeal(s, o[0]!).ok).toBe(false); expect(pickSeal(s, o[0]!).ok).toBe(true); expect(s.hero.seals.offer).toHaveLength(0); expect(s.world.seals().list.filter((x) => x.on).map((x) => x.def.id)).toEqual([o[0]]);
    const two = SEALS.filter((x) => x.slot === SEAL.get(o[0]!)!.slot); s.hero.seals.own = two.map((x) => x.id); expect(wearSeal(s, two[1]!.id).ok).toBe(true); expect(s.hero.seals.on.filter(Boolean)).toEqual([two[1]!.id]);
    s.hero.seals.offer = ['jumo']; const d = JSON.parse(JSON.stringify(serialize(s))) as ReturnType<typeof serialize>, t = new Sim(new EventBus(), 1); deserialize(t, d); expect(t.hero.seals).toEqual(s.hero.seals); s.hero.seals.own = SEALS.map((x) => x.id); expect(offerSeals(s)).toHaveLength(0);
  });
  it('第五层：名号在祭坛可见，打倒守关者给渊印与一件没有的仙器；渊印只在渊内生效', () => {
    const s = new Sim(new EventBus(), 'gate'); s.newHero('sword'); for (const id of ['m1_1', 'm1_2', 'm1_3', 'm2_1', 'm2_2', 'm2_3']) s.hero.quests[id] = { step: 99, progress: 0, done: true }; s.hero.level = 45; s.hero.stats.rift_best = 4; s.hero.equip.weapon!.damage = [9e6, 9e6]; let exit: [string, string | undefined] | null = null; s.onExit = (a, p) => { exit = [a, p]; }; s.debug.god = true; s.enterArea('qixia_town');
    const g = s.world.seals().gate; expect(g).toMatchObject({ layer: 5, left: 0, gift: true }); expect(g.name.length).toBeGreaterThan(1); s.hero.seals.own = ['liuhen']; wearSeal(s, 'liuhen'); expect(s.player.powers.has('seal:liuhen')).toBe(false); expect(s.world.startRift(5).ok).toBe(true);
    const seen: string[] = [], legs: string[] = []; s.bus.on('seal:offer', (e) => seen.push(...e.seals)); s.bus.on('drop:spawn', (e) => { if (e.quality === 'legendary') legs.push('x'); }); const bot = new StoryBot(); bot.wantRift = true;
    const run = (sec: number, f = () => emptyIntent()): void => { for (let i = 0; i < sec / DT; i++) { s.step(f()); if (exit) { const [a, p] = exit; exit = null; s.enterArea(a, undefined, p); } } }; run(1); expect(s.map.def.id).toBe('rift'); expect(s.player.powers.has('seal:liuhen')).toBe(true); s.world.rf.run!.kills = 149;
    for (let k = 0; k < 60 && s.hero.seals.offer.length === 0; k++) run(5, () => bot.next(s)); run(3); expect(seen).toHaveLength(3); expect(seen).not.toContain('liuhen'); expect(legs.length).toBeGreaterThan(0); expect(s.hero.stats.rift_best).toBe(5); expect(GIFTS).toContain(5);
  }, 60000);
});
