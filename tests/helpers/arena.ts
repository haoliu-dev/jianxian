import { EventBus, type EventMap } from '../../src/core/events';
import { DB, need } from '../../src/data/registry';
import type { ClassId, Element, ItemInstance, SkillTag, SlotId } from '../../src/data/types';
import type { Actor } from '../../src/sim/actor';
import { makeCtx } from '../../src/sim/actions';
import { strike } from '../../src/sim/combat';
import { refreshHero, SLOT } from '../../src/sim/hero';
import { emptyIntent, type Intent } from '../../src/sim/player';
import { Sim } from '../../src/sim/sim';
import { newUid } from '../../src/sim/itemgen';
import { installDummy } from '../fixtures/dummy';
installDummy();

type Hit = EventMap['hit'];
/** 可控试验场：空旷处、无刷怪、靶子不动、随机数可钉死，因此每个数字都能手算核对。 */
export class Arena {
  readonly bus = new EventBus(); readonly sim: Sim; hits: Hit[] = []; heals: EventMap['heal'][] = []; ox = 0; oz = 0;
  constructor(readonly cls: ClassId = 'sword', next: number | null = 0.5, level = 60) {
    const s = (this.sim = new Sim(this.bus, 11)); s.debug.noSpawn = true; s.debug.freezeAI = true; s.newHero(cls); s.hero.guardAuto = false; s.hero.level = level; s.enterArea('qingming_road', 11); s.objects = []; s.innate.cursed = () => {}; (s.innate as unknown as { raise(): void }).raise = () => {}; // 单件单测不掺咒缠与剑势；要测的用 curses()、edges()
    let best = -1; for (const p of s.map.spine) { const d = s.map.grid.dist(p.x, p.z); if (d > best) { best = d; this.ox = p.x; this.oz = p.z; } } this.flat(); s.player.teleport(this.ox, this.oz); s.player.facing = 0;
    s.hero.equip = { weapon: this.item('weapon') }; if (next !== null) this.pin(next); this.refresh(); this.bus.on('hit', (e) => this.hits.push(e)); this.bus.on('heal', (e) => this.heals.push(e)); this.idle(2);
  }
  /** 打开符修的咒缠 */
  curses(): this { delete (this.sim.innate as { cursed?: unknown }).cursed; return this; }
  /** 打开剑修的剑势 */
  edges(): this { delete (this.sim.innate as unknown as { raise?: unknown }).raise; return this; }
  get p(): Actor { return this.sim.player; }
  /** 抹平地形：无墙、无寻路，几何判定可手算。 */
  private flat(): void { const g = this.sim.map.grid; Object.assign(g, { dist: () => 50, clear: () => true, resolve: () => undefined, nearest: (x: number, z: number) => ({ x, z }) }); }
  pin(v: number): void { this.sim.rng.next = () => v; }
  refresh(): void { refreshHero(this.sim); this.p.life = this.p.maxLife; }
  item(slot: string, o: Partial<ItemInstance> = {}): ItemInstance { const s = slot.replace(/\d$/, ''); const b = o.base ? need(DB.itemBases, o.base) : [...DB.itemBases.values()].find((q) => q.slot === s && (!q.cls || q.cls === this.cls))!; return { uid: newUid(), base: b.id, quality: 'legendary', ilvl: 60, name: 'x', affixes: [], ...(s === 'weapon' ? { damage: [900, 1100] as [number, number] } : {}), ...o }; }
  equip(slot: SlotId, o: Partial<ItemInstance>): this { this.sim.hero.equip[slot] = this.item(slot, o); this.refresh(); return this; }
  legendary(id: string, roll?: number): this { const l = need(DB.legendaries, id), s = need(DB.itemBases, l.base).slot; return this.equip(s === 'ring' ? 'ring1' : s, { legendary: id, base: l.base, roll: roll ?? l.roll?.max ?? 0 }); }
  set(id: string, n: number): this { const d = need(DB.sets, id); for (const p of d.pieces.slice(0, n)) { const s = need(DB.itemBases, p.base).slot as SlotId; this.sim.hero.equip[s] = this.item(s, { base: p.base, quality: 'set', set: id, setPiece: p.id }); } this.refresh(); return this; }
  /** 靶子：护甲抗性清零、血量极高、不会动。dx,dz 相对场地中心。 */
  dummy(dx: number, dz: number, o: { life?: number; tier?: 'trash' | 'blue' | 'miniboss' } = {}): Actor { const m = this.sim.spawnMonster('walking_corpse', this.ox + dx, this.oz + dz, { level: 60, tier: o.tier ?? 'trash' }); const s = m.stats; s.setBase('maxLife', o.life ?? 1e12); m.life = m.maxLife; s.setBase('armor', 0); for (const e of ['cold', 'holy', 'fire', 'lightning', 'poison', 'physical'] as const) s.setBase(`res:${e}`, 0); s.setBase('moveSpeed', 0); m.mass = 50; m.hidden = false; this.idle(1); return m; }
  idle(n: number, f?: (i: number) => void): void { for (let i = 0; i < n; i++) { this.sim.step(emptyIntent()); f?.(i); } }
  run(sec: number): this { this.idle(Math.round(sec * 60)); return this; }
  /** 用 slot 键位施放 skill，瞄准相对中心的点，等到动作结束。 */
  cast(skill: string, dx = 0, dz = 2, o: { hold?: number; wait?: number; free?: boolean } = {}): this {
    const h = this.sim.hero, slot = SLOT[need(DB.skills, skill).category]; if (slot === SLOT.ultimate) h.momentum = 100; if (h.slots[slot]?.skill !== skill) { h.slots[slot] = { skill, rune: h.runes[skill] ?? null }; refreshHero(this.sim); } if (o.free !== false) { const c = h.cds.get(skill); if (c) { c.charges = c.max; c.t = 0; } if (h.cls !== 'monk' || this.p.resource < 50) this.p.resource = this.p.stats.get('maxResource'); }
    const mk = (): Intent => { const it = emptyIntent(); it.aimX = this.ox + dx; it.aimZ = this.oz + dz; return it; }; let i = mk(); i.pressed[slot] = true; i.held[slot] = !!o.hold; this.sim.step(i); for (let k = 0; k < 90 && (this.p.action || this.p.dash); k++) { i = mk(); i.held[slot] = k < (o.hold ?? 0) * 60; this.sim.step(i); } return o.wait ? this.run(o.wait) : this;
  }
  /** 主角直接命中一次（绕过技能）。 */
  hit(t: Actor, o: { skill?: string; tags?: SkillTag[]; el?: Element; gain?: number } = {}): number { const c = makeCtx(this.p, o.skill ?? 'probe', o.tags ?? [], 0, t.x, t.z, t); c.gain = o.gain ?? 0; return strike(this.sim, c, t, { coef: 1, element: o.el ?? 'physical', knock: 1 }); }
  /** 敌人命中主角一次，返回实际伤害。 */
  hurt(by: Actor, o: { el?: Element; melee?: boolean; coef?: number } = {}): number { by.stats.setBase('weaponDamage', 100); by.stats.setBase('critChance', 0); this.p.invuln = 0; return strike(this.sim, makeCtx(by, 'mob', [], 0, this.p.x, this.p.z, this.p), this.p, { coef: o.coef ?? 1, element: o.el ?? 'physical', stagger: 0 }, { melee: o.melee ?? false }); }
  hurtBy(by: Actor, n: number, gap = 0.4): void { for (let i = 0; i < n; i++) { this.hurt(by, { melee: true }); this.run(gap); } }
  by(key: string): Hit[] { return this.hits.filter((h) => h.skill === key); }
  sum(key?: string): number { return this.hits.filter((h) => h.byPlayer && (key === undefined || h.skill === key)).reduce((s, h) => s + h.amount, 0); }
  /** 去掉武器/伤害桶/暴击/浮动后，单次命中反推的伤害系数。 */
  coef(h: Hit, next = 0.5, extra = 1): number { const s = this.p.stats; return h.amount / (s.get('weaponDamage') * (1 + s.get('damage')) * (1 + s.get(`dmg:${h.element}`)) * (h.crit ? 1 + s.get('critDamage') : 1) * (0.92 + 0.16 * next) * extra); }
}
