import type { ActorId, ActorKind, Tier, EventBus } from '../core/events';
import type { ClassId, EliteAffixDef, ItemInstance, MonsterDef, PackDef, ProjectileEffect, PropDef, SlotId, SummonEffect, ZoneEffect, Surface } from '../data/types';
import { land, tickGuard, type Guard } from './world/landing';
import { DB, need } from '../data/registry';
import { BOLD, MOMENTUM, SLOW, STOP, TIER, diffAt, type Diff, monsterDamage, riftBulk, riftElite, eliteLife, monsterLife, monsterXp } from '../data/curves';
import { Rng } from '../core/rng';
import { clamp, dirOf, dx, dz, hyp, turnTo } from '../core/math';
import { AreaMap, FlowField, generateArea, type Marker, type PackSpawn } from '../world';
import { Actor, type Ctx } from './actor';
import type { Trial } from './trial';
import { KNOCK_K, push, type DmgInfo } from './combat';
import { barge, bowl, tickPoise } from './impact';
import { beginDash, finish, tickAction, tickDash, type DashOpt } from './actions';
import { runEffects } from './effects';
import { Innate } from './innate';
import { fire, setPower, tickIntervals, updatePowers } from './powers';
import { addStatus, removeStatus, tickStatuses } from './statuses';
import { createProjectile, tickProjectile, tickZone, type Projectile, type Telegraph, type Zone } from './projectiles';
import { Hero, SLOT, autoSlot, cdOf, cooldownOf, grantXp, potionOf, refreshHero, resourceInfo } from './hero';
import { AutoGuard } from './autoguard';
import { PlayerControl, emptyIntent, type Intent } from './player';
import { Director } from './ai/director';
import { newAI, tickAI } from './ai';
import { collectDrops, dropEmber, dropFor, dropItem, rollQuality, spawnDrop, stow, tickDrops, type Drop } from './loot';
import { unshelf, type Result } from './crafting';
import { OPEN, settleMail, switchBar, switchClass } from './switch';
import { compareItem, fitsClass } from './itemeval';
import { bossDeath, tickBoss, tickMiniboss } from './boss';
import { reveal } from './ai';
import { World } from './world/world';
import { applySeals } from './world/seals';
import { clearAway, monsterOf } from './world/spawn';

export const DT = 1 / 60;
/** 场景里可交互/可破坏的东西。 */
export interface WorldObject { id: number; kind: 'breakable' | 'chest' | 'shrine' | 'lore' | 'checkpoint' | 'exit' | 'npc' | 'waypoint' | 'custom'; def: string; x: number; z: number; dir: number; radius: number; used: boolean; life: number; label: string; data: string; prop: number; scale: number; /** 用完要收走的物件：开始消散的时刻 */ goneAt?: number }
export interface SimDebug { god: boolean; freezeAI: boolean; noSpawn: boolean }

/** 会缩、会飞、会躲、挨不着打的胎子，在烬渊当了精英就少给些血，免得比别的多磨一倍 */
const SHY: Record<string, number> = { mushroom_spirit: 0.4, stone_guardian: 0.7, crab_general: 0.65, boar_brute: 0.8, heaven_colossus: 0.5, gold_toad: 0.7, mirror_spirit: 0.4, snake_archer: 0.6, koi_spirit: 0.8, fallen_immortal: 0.45, snow_ape: 0.8, moth_spirit: 0.75, crane_swordsman: 0.85, weasel_spirit: 0.85 };
export class Sim {
  time = 0; tick = 0; readonly rng: Rng; map!: AreaMap; flow!: FlowField; private flowT = 0; areaSeed = 1;
  actors: Actor[] = []; readonly byId = new Map<ActorId, Actor>(); goods: Actor[] = []; player!: Actor; hero = new Hero();
  projectiles: Projectile[] = []; zones: Zone[] = []; telegraphs: Telegraph[] = []; drops: Drop[] = []; objects: WorldObject[] = [];
  readonly control = new PlayerControl(); /** 护身自动施放 */ readonly ward = new AutoGuard(); /** 三派本命 */ readonly innate = new Innate(this); readonly director = new Director(); diff: Diff = diffAt(1);
  /** 剧情/传送/秘境运行时；UI 只经由它读写世界状态。 */
  readonly world = new World(this);
  debug: SimDebug = { god: false, freezeAI: false, noSpawn: false };
  private ids = 1; private timers: { at: number; fn: () => void }[] = []; private packs = 0; private slowT = 0; private slowK = 1;
  private hash = new Map<number, Actor[]>(); /** 过场：镜头对准某处，主角不可操作且无敌。render 读它。 */ cine: { x: number; z: number; until: number; dist: number } | null = null; respawnT = 0; checkpoint = { x: 0, z: 0 }; combatT = 0; intensity = 0; private musicT = 0; private lowLife = false; private full = false; private cheatT = 0;

  constructor(readonly bus: EventBus, seed: number | string = 1) { this.rng = new Rng(`sim:${seed}`); }
  nextId(): number { return this.ids++; }

  // ═════ 生命周期 ═════
  newHero(cls: ClassId, name = '无名'): void { this.world.forget(); this.hero = new Hero(); this.hero.cls = cls; this.hero.name = name; this.hero.seen[OPEN] = true; autoSlot(this, [...DB.skills.values()].filter((s) => s.cls === cls && s.unlock <= 1).map((s) => s.id)); const w = [...DB.itemBases.values()].filter((b) => b.slot === 'weapon' && b.cls === cls).sort((a, b) => a.minLevel - b.minLevel)[0]; if (w) this.hero.equip.weapon = { uid: 0, base: w.id, quality: 'magic', ilvl: 1, name: w.name, damage: [7, 11], affixes: [] }; }
  /** seed 缺省用该存档的固定种子；at 为到达处(标记 id/kind、'cp' 上次存魂处、'return' 回城符原处)。 */
  enterArea(id: string, seed = this.world.seedOf(id), at?: string): void {
    this.trial = null;
    const def = this.world.areaOf(id), from = this.map?.def.id ?? null; if (this.map) { collectDrops(this); settleMail(this, 99); this.bus.emit('area:leave', { area: this.map.def.id }); } const kept = this.world.swap(id, seed); this.areaSeed = seed; this.map = kept?.map ?? generateArea(def, seed); this.flow = kept?.flow ?? new FlowField(this.map.grid);
    this.actors = []; this.byId.clear(); this.projectiles = []; this.zones = []; this.telegraphs = []; this.drops = []; this.objects = []; this.timers = []; if (kept) { this.objects = kept.objects; this.drops = kept.drops; } this.director.clear(); this.control.reset(); this.ward.reset(); this.innate.reset(); this.respawnT = 0; this.combatT = 0; this.intensity = 0; this.musicT = 0; /* 头一步就换好本区的曲子与混响：备混响要算十几毫秒，让它落在载入画面后面 */
    this.diff = diffAt(def.kind === 'rift' ? this.world.rift().running?.layer ?? 1 : 1); this.director.maxRanged = this.diff.layer >= BOLD ? 5 : 3;
    const old = this.player as Actor | undefined; const p = new Actor(this.nextId(), 'player', this.hero.cls, null, this.hero.name, true); p.surface = 'flesh'; p.mass = 1.6; p.radius = 0.42; this.player = p; this.add(p); refreshHero(this); applySeals(this); p.life = old && !old.dead ? Math.min(p.maxLife, (old.life / old.maxLife) * p.maxLife) : p.maxLife; p.resource = resourceInfo(this.hero.cls).start; this.hero.potions = Math.round(p.stats.get('potionCharges'));
    if (kept) for (const a of kept.actors) this.add(a);
    const s = this.world.arrive(at, from); p.teleport(s.x, s.z); p.facing = p.pfacing = s.dir; this.checkpoint = { x: s.x, z: s.z }; if (!kept) { this.buildObjects(); if (!this.debug.noSpawn) for (const k of this.map.packs) this.spawnPack(k); }
    this.flow.compute(p.x, p.z); this.refreshLists(); const first = !this.hero.seen['area:' + id]; this.hero.seen['area:' + id] = true; this.hero.area = id; this.bus.emit('area:enter', { area: id, name: def.name, first }); this.world.entered(kept, first); this.refreshLists(); land(this); this.refreshLists();
  }
  private buildObjects(): void {
    for (const pr of this.map.props) { const d = need(DB.props, pr.def); if (d.breakable) this.objects.push({ id: this.nextId(), kind: 'breakable', def: pr.def, x: pr.x, z: pr.z, dir: pr.rot, radius: d.radius * pr.scale, used: false, life: d.breakable.life, label: '', data: '', prop: pr.id, scale: pr.scale }); }
    const mk = (m: Marker, kind: WorldObject['kind'], def: string, radius: number, label: string): void => { this.objects.push({ id: this.nextId(), kind, def, x: m.x, z: m.z, dir: m.dir, radius, used: false, life: 1, label, data: m.data ?? '', prop: 0, scale: 1 }); };
    const shrines = [...DB.shrines.values()];
    for (const m of this.map.markers) { if (m.kind === 'chest') { if (!this.world.wasOpened(m.x, m.z)) mk(m, 'chest', m.data === 'rich' ? 'chest_rich' : 'chest', 0.7, m.data === 'rich' ? '描金箱' : '木箱'); } else if (m.kind === 'shrine' && shrines.length) { const s = this.rng.pick(shrines); mk({ ...m, data: s.id }, 'shrine', 'shrine', 0.7, s.name); } else if (m.kind === 'lore' && m.data && DB.lore.has(m.data)) mk(m, 'lore', 'stele', 0.5, DB.lore.get(m.data)!.title); else if (m.kind === 'checkpoint') mk(m, 'checkpoint', 'checkpoint', 0.6, '引魂灯'); }
  }
  add(a: Actor): void { this.actors.push(a); this.byId.set(a.id, a); }
  refreshLists(): void {
    this.goods = this.actors.filter((a) => a.good && !a.dead && !a.waiting && a.kind !== 'npc'); this.hash.clear(); for (const a of this.actors) { if (a.dead) continue; const k = key(a.x, a.z); const l = this.hash.get(k); if (l) l.push(a); else this.hash.set(k, [a]); }
  }

  // ═════ 生成 ═════
  spawnMonster(id: string, x: number, z: number, o: { level?: number; tier?: Tier; affixes?: string[]; pack?: number; good?: boolean; owner?: number; kind?: ActorKind } = {}): Actor {
    id = monsterOf(id);
    let d: MonsterDef = need(DB.monsters, id); if (d.base) { id = d.base; o = { tier: 'miniboss', ...o }; } else if (o.tier === 'miniboss') { let v: MonsterDef | undefined; for (const m of DB.monsters.values()) if (m.base === id && (!v || m.area === this.map.def.id)) v = m; d = v ?? d; } const kind = o.kind ?? 'monster'; const a = new Actor(this.nextId(), kind, id, d, d.name, o.good ?? false); a.tier = o.tier ?? (DB.bosses.has(id) ? 'boss' : 'trash'); const T = TIER[a.tier]; a.fixedLevel = o.level !== undefined;
    a.surface = d.surface; a.scale = (d.scale ?? 1) * T.scale; a.radius = d.radius * T.scale; a.height = d.height * a.scale; a.mass = d.mass; a.pack = o.pack ?? 0; a.owner = o.owner ?? 0; const s = a.stats;
    this.setMonsterLevel(a, o.level ?? this.monsterLevel()); s.setBase('moveSpeed', d.speed); s.setBase('attackSpeed', 1); s.setBase('critDamage', 0.5);
    for (const [e, v] of Object.entries(d.resist ?? {})) s.setBase(`res:${e}` as 'res:fire', v); if (d.power) setPower(a, 'def', d.power); if (d.onDeath) a.onDeath = d.onDeath;
    for (const af of o.affixes ?? []) { a.affixes.push(af); setPower(a, 'affix:' + af, need(DB.eliteAffixes, af).power); } if (a.tier === 'blue' || a.tier === 'gold') a.name = this.eliteName(a);
    a.life = a.maxLife; a.teleport(x, z); a.facing = a.pfacing = this.rng.range(-3.1, 3.1); a.ai = newAI(this, a); if (d.ambush && kind === 'monster') a.hidden = !d.ambush.statue; const b = DB.bosses.get(d.id); if (b) a.boss = { def: b, phase: 0, trans: 0, started: false, signAt: 0, signed: false, bank: 0 }; else if (d.signs) a.mini = { def: { phases: [{ at: 1, sign: d.signs[0] }, { at: 0.5, sign: d.signs[1] }] }, phase: 0, signAt: 0, signed: false, bank: 0 }; this.add(a); return a;
  }
  /** 按等级写基础属性，保持当前气血比例。 */
  setMonsterLevel(a: Actor, lv: number): void { const d = a.def!, T = TIER[a.tier], s = a.stats, k = a.level ? a.life / a.maxLife : 1, R = this.map?.def.kind === 'rift'; a.level = lv; s.setBase('maxLife', monsterLife(lv) * (a.tier === 'blue' || a.tier === 'gold' ? (R ? riftElite : Math.pow(d.life, 0.12)) * (d.shield ? 0.6 : (d.armor ?? 0) >= 0.3 ? 0.8 : 1.15) : a.tier === 'minion_of_gold' ? Math.pow(R ? riftBulk(d.life) : d.life, 0.4) : R && a.tier === 'trash' ? riftBulk(d.life) : d.life) * T.life * eliteLife(a.tier, lv) * this.diff.life * (a.elite && this.diff.layer > 1 ? SHY[d.id] ?? 1 : 1) * a.lifeK); s.setBase('weaponDamage', monsterDamage(lv) * d.damage * T.damage * this.diff.damage); s.setBase('armor', (d.armor ?? 0.15) * 50 * lv); a.life = a.maxLife * k; }
  monsterLevel(): number { const [lo, hi] = this.map.def.level; return this.hero.level >= 60 ? 60 : clamp(this.hero.level, lo, hi); }
  private eliteName(a: Actor): string { const X = ['裂喉', '噬灯', '无舌', '拾骨', '夜啼', '蚀月', '哭丧', '啮魂', '断指', '烬瞳']; return a.affixes.map((f) => DB.eliteAffixes.get(f)?.name ?? '').slice(0, 2).join('·') + ' ' + (a.tier === 'gold' ? this.rng.pick(X) + '·' : '') + a.def!.name; }
  rollAffixes(n: number, kind: 'blue' | 'gold'): string[] { const pool = [...DB.eliteAffixes.values()].filter((a) => (a.minLevel ?? 0) <= this.hero.level && (!a.kinds || a.kinds.includes(kind))); const out: EliteAffixDef[] = []; while (out.length < n) { const c = pool.filter((p) => !out.includes(p) && !out.some((o) => o.excludes?.includes(p.id) || p.excludes?.includes(o.id))); if (!c.length) break; out.push(this.rng.pick(c)); } return out.map((o) => o.id); }
  /** 按怪包定义刷一群。返回成员。 */
  spawnPack(p: PackSpawn): Actor[] {
    const pack: PackDef = need(DB.packs, p.pack); const id = ++this.packs, rng = this.rng, out: Actor[] = []; const place = (i: number, n: number, back: boolean) => { const a = rng.range(0, 6.28), f = pack.formation ?? 'cluster'; let r = Math.sqrt(rng.next()) * (1.6 + Math.sqrt(n) * 0.85), x = p.x + dx(a) * r, z = p.z + dz(a) * r; if (f === 'ring') { const q = (i / n) * 6.28; r = 2.5 + n * 0.15; x = p.x + dx(q) * r; z = p.z + dz(q) * r; } else if (f === 'line') { x = p.x + (i - n / 2) * 1.2; z = p.z + rng.range(-0.5, 0.5); } else if (f === 'front_back') z += back ? -3 : 2; return this.map.grid.nearest(x, z, 0.6, 8) ?? { x: p.x, z: p.z }; };
    const list = pack.members.flatMap((m, mi) => new Array<{ id: string; back: boolean }>(rng.int(m.count[0], m.count[1])).fill({ id: m.monster, back: mi > 0 }));
    if (p.rank === 'blue') { const lead = pack.members[0]!.monster; const af = this.rollAffixes(this.hero.level >= 12 ? 2 : 1, 'blue'); const n = rng.int(2, 3); for (let i = 0; i < n; i++) { const q = place(i, n, false); out.push(this.spawnMonster(lead, q.x, q.z, { tier: 'blue', affixes: af, pack: id })); } list.length = Math.ceil(list.length * 0.55); }
    else if (p.rank === 'gold') { const lead = pack.members[0]!.monster; const af = this.rollAffixes(this.hero.level >= 25 ? 4 : this.hero.level >= 10 ? 3 : 2, 'gold'); const q = place(0, 1, false); out.push(this.spawnMonster(p.monster ?? lead, q.x, q.z, { tier: 'gold', affixes: af, pack: id })); for (let i = 0; i < 4; i++) { const w = place(i, 4, false); out.push(this.spawnMonster(lead, w.x, w.z, { tier: 'minion_of_gold', pack: id })); } list.length = Math.ceil(list.length * 0.4); }
    else if ((p.rank === 'boss' || p.rank === 'miniboss') && p.monster) out.push(this.spawnMonster(p.monster, p.x, p.z, { tier: p.rank, pack: id }));
    list.forEach((m, i) => { const q = place(i, list.length, m.back); out.push(this.spawnMonster(m.id, q.x, q.z, { pack: id })); }); if (pack.ambush) for (const m of out) { m.hidden = !m.def?.ambush?.statue; m.ai!.mode = 'ambush'; m.ai!.mem.ambushR = pack.ambush; } return out;
  }
  summon(src: Actor, e: SummonEffect, x: number, z: number): Actor { const m = this.spawnMonster(e.unit, x, z, { level: src.level, good: src.good, owner: src.id, kind: src.good ? 'minion' : 'monster', pack: src.pack }); m.noLoot = true; if (e.duration) m.expire = this.time + e.duration; if (e.inheritDamage) { m.stats.setBase('weaponDamage', src.stats.get('weaponDamage') * e.inheritDamage * (1 + src.stats.get('minionDamage') + src.stats.get('damage') / 2)); m.stats.setBase('critChance', src.stats.get('critChance')); m.stats.setBase('critDamage', src.stats.get('critDamage')); } m.stats.setBase('moveSpeed', m.stats.get('moveSpeed') * (1 + src.stats.get('minionSpeed'))); m.stats.setBase('attackSpeed', 1 + src.stats.get('minionSpeed')); if (e.lifeMult) m.stats.setBase('maxLife', src.maxLife * e.lifeMult * (1 + src.stats.get('minionLife'))); if (e.mirror) m.form = 'mirror:' + src.defId; m.life = m.maxLife; m.hidden = false; m.spawnT = 0.35; m.ai!.mode = 'chase'; this.bus.emit('actor:spawn', { actor: m.id, kind: m.kind, def: m.defId, tier: m.tier, x, z }); return m; }
  /** 怪在被惊动时才按主角当前等级定级（区域上下限内），边打边升级也不会碾压。 */
  /** 单独加厚(或削薄)一只怪。 */
  toughen(a: Actor, k: number): void { a.lifeK *= k; a.stats.setBase('maxLife', a.maxLife * k); a.life = a.maxLife; }
  scaleToHero(a: Actor): void { if (a.kind === 'monster' && !a.fixedLevel && a.level !== this.monsterLevel()) this.setMonsterLevel(a, this.monsterLevel()); }
  wake(a: Actor): void {
    if (!a.ai || a.ai.mode !== 'idle' && a.ai.mode !== 'ambush') return; const first = !this.actors.some((o) => o.pack === a.pack && a.pack && !o.dead && o.ai && o.ai.mode !== 'idle' && o.ai.mode !== 'ambush' && o !== a);
    for (const o of this.actors) if (o.ai && !o.dead && (o === a || (a.pack && o.pack === a.pack)) && o.ai.mode === 'idle') { this.scaleToHero(o); o.ai.mode = 'alert'; o.ai.t = 0; o.ai.mem.react = o === a ? 0.18 : this.rng.range(0.15, 0.55); } if (first) this.bus.emit('actor:aggro', { actor: a.id, def: a.defId, tier: a.tier, pack: a.pack, x: a.x, z: a.z });
  }
  despawn(a: Actor): void { a.dead = true; a.corpse = false; a.deadT = 1e9; a.expire = 0; this.director.release(a); }
  revive(b: Actor, pct: number, _by: Actor): void { if (!b.dead) return; b.dead = false; b.corpse = false; b.deadT = b.airT = 0; b.life = b.maxLife * pct; b.statuses = []; b.stunned = b.frozen = b.rooted = b.feared = false; b.slow = 0; b.staggerT = 0; b.shove = 0; b.y = 0; b.vy = 0; b.noLoot = true; b.revived = true; b.raisedBy = _by.id; b.hidden = false; b.spawnT = 0.7; if (b.ai) { b.ai.mode = 'chase'; } this.bus.emit('actor:spawn', { actor: b.id, kind: b.kind, def: b.defId, tier: b.tier, x: b.x, z: b.z }); }
  /** 变身：form 写入 actor，配合状态 form:<id>（数据里定义数值与技能修改）。 */
  /** 召唤物到时或被顶替：触发到时效果后消散。 */
  expire(a: Actor): void { this.bus.emit('fx', { id: 'summon_end', x: a.x, z: a.z, y: 0, dir: 0, scale: a.scale, actor: a.id }); const x = a.onExpire; this.despawn(a); if (x) runEffects(this, x.do, { ...x.ctx, x: a.x, z: a.z, depth: 1, gained: { n: 0 }, gain: 0 }); }
  transform(a: Actor, form: string, duration: number): void { a.form = form; this.addStatus(a, a, 'form_' + form, duration); this.bus.emit('fx', { id: 'transform_' + form, x: a.x, z: a.z, y: 0, dir: a.facing, scale: 1, actor: a.id }); }

  // ═════ 查询 ═════
  /** 以 a 的立场，圆内敌人（含体积前的中心判定，调用者自行加半径）。返回新数组。 */
  enemiesIn(a: Actor, x: number, z: number, r: number): Actor[] { return this.query(x, z, r, (o) => o.good !== a.good && !o.hidden && !o.waiting && o.kind !== 'npc'); }
  alliesIn(a: Actor, x: number, z: number, r: number): Actor[] { return this.query(x, z, r, (o) => o.good === a.good && o.kind !== 'npc'); }
  countEnemies(a: Actor, x: number, z: number, r: number): number { return this.enemiesIn(a, x, z, r).length; }
  private query(x: number, z: number, r: number, f: (o: Actor) => boolean): Actor[] { const out: Actor[] = []; const c0 = Math.floor((x - r) / H), c1 = Math.floor((x + r) / H), r0 = Math.floor((z - r) / H), r1 = Math.floor((z + r) / H); for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) { const l = this.hash.get(i * 4096 + j); if (l) for (const o of l) if (!o.dead && hyp(o.x - x, o.z - z) <= r && f(o)) out.push(o); } return out; }
  nearestEnemy(a: Actor, x: number, z: number, r: number, skip?: Set<number>): Actor | undefined { let best: Actor | undefined, bd = r; for (const o of this.enemiesIn(a, x, z, r)) { if (skip?.has(o.id)) continue; const d = hyp(o.x - x, o.z - z); if (d < bd) { bd = d; best = o; } } return best; }
  minionsOf(a: Actor): Actor[] { return this.actors.filter((o) => o.owner === a.id && !o.dead); }
  corpsesIn(x: number, z: number, r: number): Actor[] { return this.actors.filter((o) => o.dead && o.corpse && !o.good && hyp(o.x - x, o.z - z) < r).sort((a, b) => hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z)); }

  // ═════ 效果接口（effects/behaviors 调用） ═════
  after(sec: number, fn: () => void): void { this.timers.push({ at: this.time + sec, fn }); }
  spawnProjectile(def: ProjectileEffect, ctx: Ctx, shared?: Set<number>): Projectile { const p = createProjectile(this.nextId(), def, ctx, shared); this.projectiles.push(p); this.bus.emit('projectile:spawn', { id: p.id, visual: def.visual, owner: ctx.src.id, x: p.x, z: p.z }); return p; }
  spawnZone(def: ZoneEffect, ctx: Ctx): Zone { if (def.maxActive) { const mine = this.zones.filter((z) => z.ctx.src === ctx.src && z.def.visual === def.visual && z.life > 0); while (mine.length >= def.maxActive) mine.shift()!.life = 0; } const st = ctx.src.stats; const z: Zone = { id: this.nextId(), def, ctx: { ...ctx, shown: ctx.shown || !!def.arm, tags: ctx.tags.includes('zone') ? ctx.tags : [...ctx.tags, 'zone'] }, x: ctx.x, z: ctx.z, px: ctx.x, pz: ctx.z, dir: ctx.dir, pdir: ctx.dir, life: def.duration + (def.arm ?? 0), dur: def.duration, t: 0, acc: 0, size: ctx.size * (1 + st.get('areaSize')), armed: false }; this.zones.push(z); this.bus.emit('zone:spawn', { id: z.id, visual: def.visual, x: z.x, z: z.z, radius: (def.shape.kind === 'line' ? def.shape.len : def.shape.r) * z.size, duration: def.duration }); return z; }
  /** 预警分三等：致命(血红) > 重击、精英、头目(橙圈) > 小怪轻击(不画，只看抬手)。召唤物(act 0)照画 */
  addTelegraph(t: Omit<Telegraph, 'id' | 't' | 'dead' | 'forward' | 'quiet'> & { forward?: number; heavy?: boolean }): Telegraph { const { heavy, ...o } = t, trash = !!o.src.def?.act && (o.src.tier === 'trash' || o.src.tier === 'minion_of_gold'); const g: Telegraph = { forward: 0, ...o, quiet: trash && !heavy && !o.lethal, id: this.nextId(), t: 0, dead: false }; this.telegraphs.push(g); if (!g.quiet) this.bus.emit('telegraph', { actor: g.src.id, def: g.src.defId, skill: g.skill, x: g.x, z: g.z, time: g.time, lethal: g.lethal }); return g; }
  addStatus(src: Actor, t: Actor, id: string, duration?: number, stacks = 1): void { addStatus(this, src, t, id, duration, stacks); }
  removeStatus(t: Actor, id: string): void { removeStatus(this, t, id); }
  cancelAction(a: Actor, interrupted: boolean): void { if (a.action) finish(this, a, interrupted); if (a.dash && !a.dash.iframe) { a.dash = null; a.y = 0; } for (const g of this.telegraphs) if (g.follow && g.src === a) g.dead = true; }
  startDash(a: Actor, o: DashOpt): void { beginDash(a, o); }
  heal(a: Actor, v: number, source: 'potion' | 'orb' | 'hit' | 'drink' | 'skill' | 'regen', quiet = false): void { if (a.dead || v <= 0 || a.flags.noheal) return; const b = a.life; a.life = Math.min(a.maxLife, a.life + v); if (!quiet && a.life - b > 0) this.bus.emit('heal', { target: a.id, amount: a.life - b, x: a.x, z: a.z, source }); }
  addResource(a: Actor, v: number): void { if (a.kind !== 'player') return; const m = a.stats.get('maxResource'); a.resource = clamp(a.resource + v, 0, m); const f = a.resource >= m - 0.01; if (f !== this.full) { this.full = f; this.bus.emit('player:resourceFull', { on: f }); if (f) fire(this, a, 'resourceFull'); } }
  /** 势的唯一入口。每秒合计有上限，绝技动作与法相期间不涨；没学绝技前不涨。 */
  /** refund：绝技自己返还的，不占每秒上限 */
  addMomentum(v: number, refund = false): void { const h = this.hero; if (!h.slots[SLOT.ultimate] || !refund && (this.player.action?.skill?.category === 'ultimate' || !!this.player.status('form_avatar'))) return; v = Math.min(refund ? v : v * (1 + this.player.stats.get('momentumGain')), refund ? 1e9 : this.momFuel, MOMENTUM.max - h.momentum); if (v <= 0) return; if (!refund) this.momFuel -= v; h.momentum += v; const filled = h.momentum >= MOMENTUM.max - 1e-6; if (filled) h.momentum = MOMENTUM.max; this.bus.emit('player:momentum', { value: h.momentum, delta: v, filled }); }
  spendMomentum(): void { const h = this.hero, v = h.momentum; h.momentum = 0; this.momFuel = 0; this.bus.emit('player:momentum', { value: 0, delta: -v, filled: false }); }
  /** 主角一次出招首个命中：普攻每三下算打完一套；范围攻击按原价占比涨（省耗、免耗照涨，引导类按每跳的耗费）。 */
  landed(skill: string, tags: readonly string[]): void { if (tags.includes('primary')) { if (++this.setHits >= MOMENTUM.hits) { this.setHits = 0; this.addMomentum(MOMENTUM.set); } } else if (tags.includes('core')) { const c = this.player.action?.def.channel, cost = c ? c.cost * c.interval : DB.skills.get(skill)?.cost ?? 0; this.addMomentum((cost / resourceInfo(this.hero.cls).max) * MOMENTUM.core); } }
  private momFuel = 0; private setHits = 0;
  /** 'all' 与 'dodge'(当前身法) 之外按技能 id；绝技没有冷却，不受影响。 */
  reduceCooldown(skill: string, sec: number, pct: number, reset: boolean): void { const h = this.hero; const red = (c: { charges: number; t: number; max: number }) => { if (c.charges >= c.max) return; c.t = reset ? 0.001 : c.t - sec - c.t * pct; if (c.t <= 0) c.t = 0.001; }; if (skill === 'dodge') { const l = h.slots[SLOT.mobility]; if (l) red(cdOf(this, l.skill)); } else if (skill === 'potion') h.potions = Math.min(h.potions + 1, this.player.stats.get('potionCharges')); else if (skill === 'all') h.cds.forEach(red); else red(cdOf(this, skill)); }
  /** 剑修识破：四周慢到 k 倍 t 秒，只有主角和他放出去的剑照常快 */ hush(k: number, t: number): void { this.hushK = k; this.hushT = t; this.bus.emit('slowmo', { scale: k, duration: t }); }
  /** 四周还要慢多久；界面与画面可读 */ hushT = 0; private hushK = 1;
  slowmo(k: number, t: number): void { this.slowK = k; this.slowT = t; this.bus.emit('slowmo', { scale: k, duration: t }); }
  /** 循环层用：当前时间流速。 */
  get timeScale(): number { return this.slowT > 0 ? this.slowK : 1; }
  tickSlow(real: number): void { if (this.slowT > 0) this.slowT -= real; }
  count(stat: string, n = 1): void { this.hero.stats[stat] = (this.hero.stats[stat] ?? 0) + n; }
  /** 落地护体：玩家动手之前，怪看不见主角 */
  guard: Guard | null = null;
  /** 进行中的天劫 */
  trial: Trial | null = null;
  cheatDeath(a: Actor): boolean { if (this.trial && a === this.player) return this.trial.lethal(); if (!(a.flags.cheatDeath && this.time > this.cheatT)) return false; this.cheatT = this.time + a.flags.cheatDeath; a.invuln = Math.max(a.invuln, 1.5); this.bus.emit('fx', { id: 'cheat_death', x: a.x, z: a.z, y: 0, dir: 0, scale: 1, actor: a.id });
    const k = a.flags.cheatHeal; if (k) this.after(0, () => { a.life = Math.max(a.life, a.maxLife * k); for (const t of this.enemiesIn(a, a.x, a.z, 5)) push(t, t.x - a.x, t.z - a.z, 3); }); return true; }
  /** 敌方投射物是否被己方区域挡下。 */
  blocked(p: Projectile): boolean { if (p.ctx.src.good) return false; for (const z of this.zones) if (z.def.blocksProjectiles && z.ctx.src.good && z.armed && z.def.shape.kind === 'circle' && hyp(p.x - z.x, p.z - z.z) < z.def.shape.r * z.size) return true; return false; }

  kill(t: Actor, by: Actor, i: DmgInfo, force: number, over: number): void {
    t.life = 0; t.dead = true; t.deadT = t.airT = 0; t.hidden = false; t.deathDir = i.dir; this.director.release(t); if (t.action) t.action = null; t.dash = null; for (const g of this.telegraphs) if (g.follow && g.src === t) g.dead = true;
    let style: Actor['deathStyle'] = t.frozen ? 'shatter' : t.def?.deathStyle ?? 'normal'; if (style === 'normal') { if (i.element === 'fire' && i.dot) style = 'ash'; else if (!t.elite && t.mass < 2.5 && (force > 1.7 || over > 1.4)) style = 'launch'; } t.deathStyle = style; t.corpse = t.kind === 'monster' && t.def?.corpse !== false && !t.revived && style !== 'shatter' && style !== 'burst' && style !== 'ash';
    if (t.kind !== 'player' && t.mass < 100) { const k = clamp(force * 1.25 + over * 0.7, 0.3, 5) / Math.max(0.7, t.mass) * (t.elite ? 0.35 : 1); t.kx = dx(i.dir) * k * KNOCK_K * 0.75; t.kz = dz(i.dir) * k * KNOCK_K * 0.75; if (style === 'launch') { t.vy = clamp(3.2 + force * 0.9, 3, 7.5); t.shove = 2; } }
    this.bus.emit('actor:death', { actor: t.id, kind: t.kind, def: t.defId, tier: t.tier, x: t.x, z: t.z, dir: i.dir, force, style, element: i.element, surface: t.surface, overkill: over });
    const c: Ctx = { src: t, skill: 'death', tags: [], x: t.x, z: t.z, dir: t.facing, aimX: t.x, aimZ: t.z, target: by.dead ? undefined : by, mult: 1, size: 1, depth: 1, gain: 0, gained: { n: 0 }, force: true }; if (t.onDeath && !(t.owner && t.good)) runEffects(this, t.onDeath, c); fire(this, t, 'death', { target: by, x: t.x, z: t.z, depth: 1 });
    this.world.onKill(t); if (t.kind === 'player') { this.world.onHeroDeath(); this.hero.stats.deaths++; this.respawnT = 3.2; this.bus.emit('player:death', { x: t.x, z: t.z, by: by.name }); return; }
    const own = this.byId.get(t.owner); if (own) fire(this, own, 'summonDeath', { x: t.x, z: t.z }); if (t.good) return;
    const h = this.hero; h.stats.kills++; this.count('kill:' + t.defId); if (t.elite) this.count('elites'); if (!t.owner && DB.skills.get(i.skill)?.category !== 'ultimate') this.addMomentum(t.elite ? MOMENTUM.elite : MOMENTUM.kill); if (t.noLoot) return;
    h.streak++; h.streakT = 3; h.bestStreak = Math.max(h.bestStreak, h.streak); if (h.streak >= 5) this.bus.emit('player:streak', { count: h.streak, best: h.bestStreak, bonusXp: 0 });
    grantXp(this, monsterXp(t.level) * (t.def?.xp ?? 1) * TIER[t.tier].xp * this.diff.xp * clamp(1.15 - 0.15 * (h.level - t.level), 0.1, 1)); const P = this.player; if (P.stats.get('lifeOnKill') > 0) this.heal(P, P.stats.get('lifeOnKill'), 'hit', true); if (P.stats.get('resourceOnKill') > 0) this.addResource(P, P.stats.get('resourceOnKill'));
    const pot = Math.round(P.stats.get('potionCharges')); if (h.potions < pot && (h.killsToPotion += t.elite ? 5 : 1) >= potionOf(h).killsPerCharge) { h.killsToPotion = 0; h.potions++; this.bus.emit('player:potion', { charges: h.potions }); }
    fire(this, P, 'kill', { x: t.x, z: t.z, target: t, skill: i.skill, tags: DB.skills.get(i.skill)?.tags ?? [], killed: true, crit: i.crit, element: i.element, depth: i.depth }); if (t.boss) bossDeath(this, t); else dropFor(this, t); if (t.tier === 'gold' || t.tier === 'miniboss') this.slowmo(SLOW[t.tier].k, SLOW[t.tier].t); 
  }

  // ═════ 玩家交互 ═════
  usePotion(): boolean { const h = this.hero, a = this.player; if (h.potions <= 0 || h.potionCd > 0 || a.dead || a.life >= a.maxLife) return false; h.potions--; h.potionCd = 0.6; const d = potionOf(h); this.heal(a, a.maxLife * d.heal, 'potion'); if (d.extra) runEffects(this, d.extra, { src: a, skill: 'potion', tags: [], x: a.x, z: a.z, dir: a.facing, aimX: a.x, aimZ: a.z, mult: 1, size: 1, depth: 1, gain: 0, gained: { n: 0 } }); fire(this, a, 'potion'); this.bus.emit('player:potion', { charges: h.potions }); return true; }
  interactPos(id: number): { x: number; z: number; r: number } | null { const o = this.objects.find((q) => q.id === id && !q.used); return o ? { x: o.x, z: o.z, r: o.radius } : null; }
  private hand(o: WorldObject): { id: number; label: string; x: number; z: number } { return { id: o.id, label: o.label, x: o.x, z: o.z }; }
  /** 眼前够得着的那一件：屏幕上的提示和交互键都只认它，看不见提示就触发不了。 */
  atHand(): { id: number; label: string; x: number; z: number } | null {
    if (this.world.quiet) return null;
    const { x, z } = this.player, rank = (o: WorldObject): number => (o.id === aim ? 2 : o.kind === 'npc' ? 1 : 0), near = this.objects.filter((o) => !o.used && o.kind !== 'breakable' && hyp(o.x - x, o.z - z) - o.radius < 1.9); if (near.length < 2) return near[0] ? this.hand(near[0]) : null;
    /* 几样挨着时：眼下任务要找的那个 > 人 > 离得最近的 */ const id = this.world.tracked(), t = id ? this.world.q.target(id) : null, aim = t && t.what !== 'kill' ? t.id : 0; return this.hand(near.reduce((a, b) => (rank(b) - rank(a) || hyp(a.x - x, a.z - z) - a.radius - hyp(b.x - x, b.z - z) + b.radius) > 0 ? b : a));
  }
  nearestInteract(x: number, z: number, r: number): { id: number; label: string; x: number; z: number } | null { let best: { id: number; label: string; x: number; z: number } | null = null, bd = r; for (const o of this.objects) { if (o.used || o.kind === 'breakable') continue; const d = hyp(o.x - x, o.z - z) - o.radius; if (d < bd) { bd = d; best = { id: o.id, label: o.label, x: o.x, z: o.z }; } } return best; }
  interact(id: number): void {
    const o = this.objects.find((q) => q.id === id); if (!o || o.used) return; this.bus.emit('object:interact', { id, kind: o.kind, def: o.def, x: o.x, z: o.z });
    if (o.kind === 'chest') { o.used = true; this.world.opened(o); const rich = o.data === 'rich'; this.bus.emit('chest:open', { id, tier: rich ? 'rich' : 'common', x: o.x, z: o.z }); this.count('chests'); const lv = this.monsterLevel(); this.after(0.35, () => { const n = rich ? 2 : 1; for (let i = 0; i < n; i++) { let q = rollQuality(this, rich ? 3 : 1.6); if (rich && i === 0 && q === 'magic') q = 'rare'; dropItem(this, lv, q, o.x, o.z + 0.8, i); } clearAway(this, o); dropEmber(this, lv, rich ? 6 : 2, rich ? 7 : 4, o.x, o.z + 0.8, n); }); }
    else if (o.kind === 'shrine') { o.used = true; const s = need(DB.shrines, o.data); this.addStatus(this.player, this.player, s.status, s.duration); this.bus.emit('shrine:use', { id, buff: s.id, x: o.x, z: o.z }); this.bus.emit('notice', { text: `${s.name}：${s.desc}`, tone: 'good' }); this.count('shrines'); }
    else if (o.kind === 'lore') { const l = need(DB.lore, o.data); this.bus.emit('lore:read', { id: l.id, title: l.title, text: l.text }); this.hero.seen['lore:' + l.id] = true; }
    else if (o.kind === 'checkpoint') { o.used = true; this.checkpoint = { x: o.x, z: o.z + 1.5 }; if (this.map.def.kind !== 'rift') this.world.save.cp = { area: this.map.def.id, ...this.checkpoint }; this.player.life = this.player.maxLife; this.bus.emit('checkpoint', { id, x: o.x, z: o.z }); this.bus.emit('notice', { text: '引魂灯已燃，此处可还魂', tone: 'good' }); }
    else this.world.interact(o);
  }
  /** 由 game 层注入：切换区域。 */
  onExit: ((area: string, at?: string) => void) | null = null;
  hitObjects(_x: number, _z: number, f: (o: WorldObject) => boolean, _dir: number): void { this.world.struck(f); for (const o of this.objects) if (o.kind === 'breakable' && !o.used && Math.abs(o.x - _x) < 14 && Math.abs(o.z - _z) < 14 && f(o)) { if (--o.life > 0) continue; o.used = true; const d: PropDef = need(DB.props, o.def); const s: Surface = d.breakable!.surface; this.bus.emit('object:break', { id: o.id, def: o.def, surface: s, x: o.x, z: o.z }); this.count('breaks'); const k = d.breakable!.loot ?? 0.25; if (this.rng.chance(k * 0.3)) dropEmber(this, this.monsterLevel(), 0.5, 1, o.x, o.z, 1); if (d.breakable!.onBreak) runEffects(this, d.breakable!.onBreak, { src: this.player, skill: 'object', tags: [], x: o.x, z: o.z, dir: 0, aimX: o.x, aimZ: o.z, mult: 1, size: 1, depth: 1, gain: 0, gained: { n: 0 } }); this.world.broken(o, _dir); } }
  /** 穿上行囊第 i 格的物品；返回是否成功。 */
  equipFromBag(i: number, to?: SlotId): boolean { const h = this.hero, it = h.bag[i]; if (!it) return false; const b = need(DB.itemBases, it.base); if (!fitsClass(it, h.cls)) return false; const slot: SlotId = b.slot === 'ring' ? (to === 'ring1' || to === 'ring2' ? to : compareItem(this, it)!.slot) : b.slot; const on = h.equip[slot], old = (on?.lent ? unshelf(h, slot) : on) ?? null; it.isNew = false; h.equip[slot] = it; h.bag[i] = old && old.uid !== 0 ? old : null; refreshHero(this); this.bus.emit('item:equip', { slot, quality: it.quality }); this.bus.emit('player:loadout', { reason: 'equip' }); return true; }
  unequip(slot: SlotId): boolean { const h = this.hero, it = h.equip[slot]; if (!it || it.lent) return false; const i = h.bag.indexOf(null); if (i < 0) return false; h.bag[i] = it; delete h.equip[slot]; refreshHero(this); this.bus.emit('player:loadout', { reason: 'equip' }); return true; }
  /** 换成同等级的另一派，原地换，一帧内办完。接口与规则见 switch.ts */
  switchClass(cls: ClassId): Result<{ better: number }> { return switchClass(this, cls); }
  /** 现在不能换人的缘由；能换为 null */
  switchBar(cls?: ClassId): string | null { return switchBar(this, cls); }
  /** 收进行囊；满了先化掉最弱的一件。返回 false 表示全部上锁、这件已化为余烬。 */
  addToBag(it: ItemInstance): boolean { return stow(this, it); }

  // ═════ 主循环 ═════
  step(intent: Intent): void {
    if (this.world.quiet) intent = this.world.home.stroll(intent);
    const pd = DT, dt = this.hushT > 0 ? DT * this.hushK : DT; /* pd 主角的时间，dt 四周的时间 */ if (this.hushT > 0) this.hushT -= DT; this.time += dt; this.tick++; this.hero.playTime += pd; for (const a of this.actors) { a.px = a.x; a.pz = a.z; a.py = a.y; a.pfacing = a.facing; }
    if (this.cine) { if (this.time > this.cine.until) this.cine = null; else this.player.invuln = Math.max(this.player.invuln, 0.1); }
    if (this.timers.length) { const due: (() => void)[] = []; this.timers = this.timers.filter((t) => (t.at <= this.time ? (due.push(t.fn), false) : true)); for (const f of due) f(); }
    const P = this.player; if (P.dead) { P.wantX = P.wantZ = 0; if (this.respawnT > 0 && (this.respawnT -= dt) <= 0) this.respawn(); } else if (this.cine) this.control.watch(this, P, intent, pd); else { this.control.tick(this, P, intent, pd); this.ward.tick(this, P, intent, pd); } if (!P.dead) tickGuard(this, intent, dt);
    if ((this.flowT -= dt) <= 0) { this.flowT = 0.15; this.flow.compute(P.x, P.z); }
    const list = this.actors; for (let i = 0; i < list.length; i++) { const a = list[i]!; if (a === P || !a.ai || this.debug.freezeAI) continue; if (!a.boss && a.kind === 'monster' && Math.abs(a.x - P.x) + Math.abs(a.z - P.z) > 60) { a.wantX = a.wantZ = 0; continue; } if (a.boss) tickBoss(this, a, dt); else if (a.def?.base) tickMiniboss(this, a); if (a.hitstop <= 0) tickAI(this, a, dt); }
    let fighting = false; const dt0 = dt;
    for (let i = 0; i < list.length; i++) {
      const a = list[i]!, dt = a === P ? pd : dt0; if (a.dead) { this.tickCorpse(a, dt); continue; } if (this.time > a.expire) { this.expire(a); continue; }
      const held = a.hitstop > 0; if (held) { a.hitstop--; if (a !== P) continue; } else if (a === P) a.stopFuel = Math.min(STOP.cap, a.stopFuel + STOP.rate * dt); if (a.ai && a.kind === 'monster' && a.ai.mode !== 'idle' && a.ai.mode !== 'ambush') fighting = true;
      a.hurtT += dt; if (a.spawnT > 0) a.spawnT -= dt; if (a.invuln > 0) a.invuln -= dt; if (a.staggerT > 0) a.staggerT -= dt; tickPoise(a, dt); if (a.shove) bowl(this, a); if (a === P && a.dash?.iframe && a.dash.visual !== 'leap') barge(this, a); if (a.comboT > 0 && !a.action) a.comboT -= dt; if (a.shield > 0 && (a.shieldT -= dt) <= 0) a.shield = 0;
      if (a.stunned && a.action) finish(this, a, true); if (!held) { tickAction(this, a, dt); tickDash(this, a, dt); } if (a.action?.def.iframe) { const [f, t] = a.action.def.iframe; if (a.action.t >= f && a.action.t <= t) a.invuln = Math.max(a.invuln, 0.03); }
      this.move(a, dt); if (a.statuses.length) tickStatuses(this, a, dt); if (a.triggers.length) tickIntervals(this, a, dt); if ((this.tick + a.id) % 6 === 0 && (a.hasDynamic || a.auras.length)) updatePowers(this, a);
    }
    this.separate(); this.refreshLists();
    for (const p of this.projectiles) if (!p.dead) tickProjectile(this, p, p.ctx.src === P ? pd : dt); if (this.projectiles.some((p) => p.dead)) this.projectiles = this.projectiles.filter((p) => !p.dead);
    for (const z of this.zones) if (z.life > 0) tickZone(this, z, z.ctx.src === P ? pd : dt); for (const z of this.zones) if (z.life <= 0) { this.bus.emit('zone:end', { id: z.id, visual: z.def.visual, x: z.x, z: z.z }); if (z.def.onEnd && (!z.ctx.src.dead || z.ctx.force)) runEffects(this, z.def.onEnd, { ...z.ctx, x: z.x, z: z.z }); } if (this.zones.some((z) => z.life <= 0)) this.zones = this.zones.filter((z) => z.life > 0);
    for (const g of this.telegraphs) { g.t += g.follow && g.src.hitstop > 0 ? 0 : dt; if (g.follow && g.src.action) { const r = g.src.action, aim = r.ms?.telegraph?.anchor === 'aim'; g.dir = g.src.facing; g.x = aim ? r.aimX : g.src.x + dx(g.dir) * g.forward; g.z = aim ? r.aimZ : g.src.z + dz(g.dir) * g.forward; } if (g.t >= g.time || (g.src.dead && g.follow)) g.dead = true; } if (this.telegraphs.some((g) => g.dead)) this.telegraphs = this.telegraphs.filter((g) => !g.dead);
    // 兜底：被击退或闪进死角的，挪回走得通的地方。主角走不到的怪同理，免得隔墙干瞪眼、任务差一只
    if (this.tick % 30 === 0) for (const a of this.actors) if (!a.dead && !a.dash && a.mass < 1e5 && (this.map.grid.dist(a.x, a.z) < Math.min(0.1, a.radius * 0.4) || (a.kind === 'monster' && !a.boss && !a.hidden && this.map.grid.dist(a.x, a.z) < 0.46 && hyp(a.x - P.x, a.z - P.z) < 30 && !Number.isFinite(this.flow.distance(a.x, a.z))))) { const g = this.map.grid.nearest(a.x, a.z, Math.max(0.5, a.radius), 14); if (g) { a.x = g.x; a.z = g.z; } }
    this.trial?.tick(dt); this.world.tick(dt); if (!P.dead) this.tickPlayerMeta(P, pd); tickDrops(this, dt); if (this.hero.mail.length && this.combatT <= 0 && this.tick % 20 === 0) settleMail(this, 1); if (this.tick % 30 === 0 && this.actors.some((a) => a.dead && a !== P && a.deadT > 14)) this.reap();
    this.combatT = fighting ? 3 : Math.max(0, this.combatT - dt); if ((this.musicT -= dt) <= 0) { this.musicT = 0.5; const near = this.enemiesIn(P, P.x, P.z, 16).filter((e) => e.ai?.mode !== 'idle'); const boss = near.find((e) => e.boss); const want = this.combatT > 0 ? clamp(0.35 + near.reduce((s, e) => s + (e.elite ? 0.25 : 0.05), 0), 0, 1) : 0; this.intensity += (want - this.intensity) * 0.4; this.bus.emit('music:state', { track: boss?.boss ? boss.boss.def.music : this.map.def.music, ambience: this.map.def.ambience, mode: this.trial ? 'trial' : boss ? 'boss' : this.combatT > 0 ? 'combat' : 'explore', intensity: this.intensity }); }
  }
  private reap(): void { this.actors = this.actors.filter((a) => { if (a.dead && a !== this.player && a.deadT > 14) { this.byId.delete(a.id); return false; } return true; }); }
  private tickCorpse(a: Actor, dt: number): void { if (a.hitstop > 0) { a.hitstop--; return; } a.deadT += dt; if (a.shove) bowl(this, a); if (a.deadT < 1.4 && a.kind !== 'player') { a.x += a.kx * dt; a.z += a.kz * dt; const k = Math.exp(-(a.y > 0.05 ? 2.2 : KNOCK_K) * dt); a.kx *= k; a.kz *= k; this.gravity(a, dt); this.map.grid.resolve(a, a.radius * 0.6); if (a.y > 0.05) a.airT = a.deadT; } }
  private gravity(a: Actor, dt: number): void { if (a.dash?.height) return; if (a.def?.fly && !a.dead && a.staggerT <= 0 && !a.stunned) { a.y += ((a.dash || a.flags.grounded ? 0.15 : a.def.fly) - a.y) * Math.min(1, dt * 5); a.vy = 0; return; } if (a.y > 0 || a.vy > 0) { a.y += a.vy * dt; a.vy -= 22 * dt; if (a.y <= 0) { a.y = 0; if (a.dead && a.vy < -3) a.vy = -a.vy * 0.28; else a.vy = 0; } } }
  private move(a: Actor, dt: number): void {
    const can = !a.stunned && a.staggerT <= 0 && !a.dash && a.spawnT <= 0; const wx = can ? a.wantX : 0, wz = can ? a.wantZ : 0; const k = 1 - Math.exp(-(a.kind === 'player' ? 26 : 11) * dt); a.vx += (wx - a.vx) * k; a.vz += (wz - a.vz) * k; if (a.dash) a.vx = a.vz = 0;
    a.x += (a.vx + a.kx) * dt; a.z += (a.vz + a.kz) * dt; if (a.kx || a.kz) { const e = Math.exp(-KNOCK_K * dt); a.kx *= e; a.kz *= e; if (Math.abs(a.kx) + Math.abs(a.kz) < 0.05) a.kx = a.kz = 0; } this.gravity(a, dt);
    if (a.kind === 'player' && can && !a.action && hyp(wx, wz) > 0.3) a.facing = turnTo(a.facing, dirOf(wx, wz), 16 * dt); this.map.grid.resolve(a, a.radius);
    for (const o of this.near(a)) { const d = hyp(a.x - o.x, a.z - o.z), m = o.radius + a.radius * 0.8; if (d < m && d > 0.01) { const nx = (a.x - o.x) / d, nz = (a.z - o.z) / d; a.x += nx * (m - d); a.z += nz * (m - d); /* 正顶着箱子、祭坛走不动时顺势绕开：寻路网格里没有这些物件 */ const w = hyp(wx, wz), into = w > 0.3 ? -(wx * nx + wz * nz) / w : 0; if (into > 0.5) { const side = wx * nz - wz * nx >= 0 ? 1 : -1, v = w * into * dt * side; a.x += nz * v; a.z -= nx * v; } } }
  }
  private objHash: Map<number, WorldObject[]> | null = null; private objSrc: WorldObject[] | null = null;
  private blocks(o: WorldObject): boolean { return o.radius > 0 && !(o.kind === 'breakable' && this.map.walls?.has(o.id)) && o.kind !== 'exit' && o.kind !== 'npc' && o.kind !== 'waypoint'; }
  private solidSig = -1; private solidGrid: unknown = null;
  /** 把挡脚的物件告诉寻路，坛罐碎了、箱子摆出来都会更新 */
  refreshSolids(): void { let n = 0, h = 0; for (const o of this.objects) if (!(o.used && o.kind === 'breakable')) { n++; h = (h + o.id * 31) % 1e9; } const sig = h * 4096 + n; if (sig === this.solidSig && this.solidGrid === this.map.grid) return; this.solidSig = sig; this.solidGrid = this.map.grid; this.map.grid.setSolids(this.objects.filter((o) => this.blocks(o) && !(o.used && o.kind === 'breakable')), this.player.radius * 0.8 + 0.06); }
  private near(a: Actor): WorldObject[] { if (this.objSrc !== this.objects) { this.objSrc = this.objects; this.objHash = null; } if (!this.objHash) { this.objHash = new Map(); for (const o of this.objects) { if (!this.blocks(o)) continue; const k = key(o.x, o.z); (this.objHash.get(k) ?? this.objHash.set(k, []).get(k)!).push(o); } } const out: WorldObject[] = []; const c = Math.floor(a.x / H), r = Math.floor(a.z / H); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.objHash.get((c + i) * 4096 + r + j); if (l) for (const o of l) if (!(o.used && o.kind === 'breakable') && hyp(o.x - a.x, o.z - a.z) < o.radius + a.radius) out.push(o); } return out; }
  /** 正顶着镇民或护送的人走：顺势从他身边绕过去，近旁是墙就走另一侧。(nx,nz) 从对方指向主角。敌人不让路，被围就得打出去或闪出去。 */
  private sidle(o: Actor, nx: number, nz: number, m: number): void {
    const P = this.player, w = hyp(P.wantX, P.wantZ); if (!o.good || o.mass < 60 || w < 0.3) return; const into = -(P.wantX * nx + P.wantZ * nz) / w; if (into < 0.5) return; const to = this.control.path.at(-1); if (to && hyp(to.x - o.x, to.z - o.z) < m + 0.1) return; // 要去的地方就在他身上：站住即可，别绕着打转
    let side = P.wantX * nz - P.wantZ * nx >= 0 ? 1 : -1; const open = (k: number): boolean => this.map.grid.free(o.x - (P.wantZ / w) * k * m, o.z + (P.wantX / w) * k * m, P.radius); if (!open(side) && open(-side)) side = -side; const v = w * into * DT * side; P.x += nz * v; P.z -= nx * v;
  }
  private separate(): void {
    for (const a of this.actors) { if (a.dead || a.hidden || a.dash?.through || a.flags.swallowed) continue; const c = Math.floor(a.x / H), r = Math.floor(a.z / H);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.hash.get((c + i) * 4096 + r + j); if (!l) continue; for (const o of l) { if (o.id <= a.id || o.dead || o.hidden || o.dash?.through || o.flags.swallowed) continue; const ddx = o.x - a.x, ddz = o.z - a.z, m = (a.radius + o.radius) * 0.92; const q = ddx * ddx + ddz * ddz; if (q >= m * m) continue; const d = Math.sqrt(q) || 0.01; const p = (m - d) * 0.45; const ma = a.kind === 'player' ? 6 : a.mass * (a.action ? 2 : 1), mo = o.kind === 'player' ? 6 : o.mass * (o.action ? 2 : 1), s = ma + mo; const nx = q > 1e-6 ? ddx / d : 1, nz = q > 1e-6 ? ddz / d : 0; a.x -= nx * p * (mo / s) * 2; a.z -= nz * p * (mo / s) * 2; o.x += nx * p * (ma / s) * 2; o.z += nz * p * (ma / s) * 2; if (a === this.player) this.sidle(o, -nx, -nz, m); else if (o === this.player) this.sidle(a, nx, nz, m); } } this.map.grid.resolve(a, a.radius); }
  }
  private tickPlayerMeta(P: Actor, dt: number): void {
    this.innate.tick(P, dt);
    const h = this.hero, s = P.stats; for (const [id, c] of h.cds) if (c.charges < c.max) { if ((c.t -= dt) <= 0) { c.charges++; c.t = c.charges < c.max ? cooldownOf(this, id) : 0; this.bus.emit('skill:ready', { skill: id, charges: c.charges }); } }
    this.momFuel = Math.min(MOMENTUM.burst, this.momFuel + MOMENTUM.rate * Math.min(MOMENTUM.cap, 1 + s.get('momentumGain')) * dt); if (h.potionCd > 0) h.potionCd -= dt; const rg = s.get('resourceRegen'); if (rg && (rg > 0 || this.combatT <= 0)) this.addResource(P, rg * dt); if (this.tick % 15 === 0) this.heal(P, s.get('lifeRegen') * 0.25, 'regen', true);
    if (h.streak > 0 && (h.streakT -= dt) <= 0) { if (h.streak >= 5) { const bonus = Math.round(h.streak * monsterXp(h.level) * 0.12); grantXp(this, bonus); this.bus.emit('player:streak', { count: 0, best: h.streak, bonusXp: bonus }); } h.streak = 0; } const low = P.life / P.maxLife < 0.3; if (low !== this.lowLife) { this.lowLife = low; this.bus.emit('player:lowlife', { on: low }); }
  }
  respawn(): void { const p = this.player; p.dead = false; this.hero.potionCd = 0; this.hero.potions = Math.max(this.hero.potions, Math.round(p.stats.get('potionCharges'))); p.deadT = 0; for (const st of [...p.statuses]) this.removeStatus(p, st.def.id); p.life = p.maxLife; p.statuses = []; p.stunned = p.rooted = p.frozen = p.feared = p.silenced = false; p.slow = 0; p.vulnerable = 0; p.staggerT = 0; p.kx = p.kz = 0; p.invuln = 2; p.teleport(this.checkpoint.x, this.checkpoint.z); this.control.reset(); this.ward.reset(); this.innate.reset(); this.respawnT = 0; this.projectiles = []; this.zones = this.zones.filter((z) => z.ctx.src.good); for (const a of this.actors) if (a.ai && a.kind === 'monster' && !a.dead && a.ai.mode !== 'ambush') { a.ai.mode = 'idle'; if (a.id !== this.world.rf.run?.guardian) a.life = a.elite ? a.maxLife : a.life; const g = this.map.grid.nearest(a.ai.homeX, a.ai.homeZ, a.radius); if (g) a.teleport(g.x, g.z); } this.refreshLists(); land(this); this.refreshLists(); this.bus.emit('player:respawn', { x: p.x, z: p.z }); }
}
const H = 2.5; const key = (x: number, z: number) => Math.floor(x / H) * 4096 + Math.floor(z / H);
