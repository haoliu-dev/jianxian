import type { MonsterDef, SpawnSpec } from '../../data/types';
import { DB } from '../../data/registry';
import { dx, dz, hyp } from '../../core/math';
import { monsterDamage } from '../../data/curves';
import { Actor } from '../actor';
import type { Sim, WorldObject } from '../sim';

/** 数据引用的怪缺席时（内容还在补）先用身板相近的旧怪顶上，正主一登记就自动换回；再没有就用第一种杂兵，不让任务卡死。 */
export const STAND: Record<string, string> = { snow_ape: 'boar_brute', crane_swordsman: 'bandit_blade', heaven_remnant: 'terracotta_guard', mirror_spirit: 'lantern_spirit', fallen_immortal: 'snake_archer', heaven_colossus: 'stone_guardian', boss_wuxiang: 'stone_guardian' };
export const monsterOf = (id: string): string => (DB.monsters.has(id) ? id : DB.monsters.has(STAND[id] ?? '') ? STAND[id]! : DB.monsters.has('paper_doll') ? 'paper_doll' : [...DB.monsters.keys()][0]!);

/** 找一处能走到主角身边的落点：环带内、与 (x,z) 连通。 */
export function ringSpot(sim: Sim, x: number, z: number, r0: number, r1: number, radius = 0.6): { x: number; z: number } {
  const g = sim.map.grid; let alt: { x: number; z: number } | null = null;
  for (let i = 0; i < 24; i++) {
    const a = sim.rng.range(0, 6.283), r = sim.rng.range(r0, r1), px = x + dx(a) * r, pz = z + dz(a) * r; if (!g.free(px, pz, radius)) continue;
    if (g.clear(x, z, px, pz, 0.2)) return { x: px, z: pz }; if (!alt && sim.flow.distance(px, pz) < r1 * 2.2) alt = { x: px, z: pz };
  }
  return alt ?? g.nearest(x, z, radius, 8) ?? { x, z };
}
/** 展开刷怪串。一批里每两帧现身三只，出场的动静不挤在同一帧。any=本区怪组随机成员，blue/gold=本区精英。返回新怪；它们已进入战斗。 */
export function spawnWave(sim: Sim, spec: SpawnSpec, x: number, z: number, o: { r0?: number; r1?: number; idle?: boolean; pack?: number } = {}): Actor[] {
  const out: Actor[] = [], rng = sim.rng, r0 = o.r0 ?? 9, r1 = o.r1 ?? 13, packs = sim.map.def.packs.map((p) => DB.packs.get(p)).filter((p) => !!p);
  const member = (): string => { const p = rng.weighted(packs, (q) => q.weight); return rng.weighted(p.members, (m) => m.count[0] + m.count[1]).monster; };
  for (const part of spec.split(',')) {
    const [id = '', n = '1'] = part.trim().split(':'); const c = Number(n) || 1; if (!packs.length && /^(any|gold|blue)$/.test(id)) continue;
    // 同一批从两三个方向来，成股而不是均匀撒点
    const hubs = Array.from({ length: Math.max(1, Math.min(3, Math.ceil(c / 4))) }, () => ringSpot(sim, x, z, r0, r1));
    for (let i = 0; i < c; i++) {
      const h = hubs[i % hubs.length]!, q = sim.map.grid.nearest(h.x + rng.range(-1.8, 1.8), h.z + rng.range(-1.8, 1.8), 0.5, 5) ?? h; const elite = id === 'gold' || id === 'blue' ? id : null;
      const a = sim.spawnMonster(elite || id === 'any' ? member() : monsterOf(id), q.x, q.z, { ...(elite ? { tier: elite, affixes: sim.rollAffixes(elite === 'gold' ? (sim.hero.level >= 10 ? 3 : 2) : 1, elite) } : {}), pack: o.pack ?? 0 });
      if (o.idle) { a.facing = Math.atan2(x - q.x, z - q.z); } else if (out.length < 3) rouse(sim, a); else { a.hidden = true; sim.after((Math.floor(out.length / 3) * 2) / 60, () => { if (!a.dead) rouse(sim, a); }); } out.push(a);
    }
  }
  return out;
}
/** 让一只怪立即投入战斗（带出场动作）。 */
export function rouse(sim: Sim, a: Actor): void { a.hidden = false; a.spawnT = 0.5; if (a.ai) { a.ai.mode = 'chase'; a.ai.t = 0; } sim.bus.emit('actor:spawn', { actor: a.id, kind: a.kind, def: a.defId, tier: a.tier, x: a.x, z: a.z }); }

/** NPC / 可被攻击的护送对象 / 守护物。AI 由世界层直接驱动。 */
export function spawnUnit(sim: Sim, o: { id: string; name: string; model?: string; height?: number; radius?: number; x: number; z: number; hits?: number; speed?: number; scale?: number; fixed?: boolean }): Actor {
  const def = o.model ? ({ id: 'npc:' + o.id, name: o.name, act: 1, role: 'trash', surface: 'flesh', life: 1, damage: 0, xp: 0, speed: 3, radius: 0.4, height: o.height ?? 1.8, mass: 60, model: o.model, tint: 0x8a7a66, ai: { brain: 'melee', aggro: 0 }, skills: [] } as unknown as MonsterDef) : null;
  const a = new Actor(sim.nextId(), o.hits ? 'minion' : 'npc', o.id, def, o.name, true); a.level = sim.monsterLevel(); a.surface = 'flesh'; a.mass = o.fixed ? 1e6 : 60; a.radius = o.radius ?? 0.4; a.scale = o.scale ?? 1; a.height = (o.height ?? 1.8) * a.scale; const s = a.stats;
  s.setBase('maxLife', (o.hits ?? 1) * monsterDamage(a.level) * sim.diff.damage); s.setBase('moveSpeed', o.speed ?? 3.1); a.life = a.maxLife; a.noLoot = true; a.teleport(o.x, o.z); sim.add(a); return a;
}
export function addObject(sim: Sim, o: Partial<WorldObject> & Pick<WorldObject, 'kind' | 'def' | 'x' | 'z' | 'label'>): WorldObject { const n: WorldObject = { id: sim.nextId(), dir: 0, radius: 0.6, used: false, life: 1, data: '', prop: 0, scale: 1, ...o }; sim.objects = [...sim.objects, n]; return n; }
export function removeObjects(sim: Sim, l: readonly WorldObject[]): void { if (l.length) sim.objects = sim.objects.filter((o) => !l.includes(o)); }
/** 沿路径行走；到达返回 true。 */
export function walkTo(sim: Sim, a: Actor, st: { path: { x: number; z: number }[] | null; stuck?: number; px?: number; pz?: number }, x: number, z: number, speed: number, dt: number): boolean {
  if (hyp(x - a.x, z - a.z) < 1.4) { a.wantX = a.wantZ = 0; return true; }
  // 卡在墙角：先按更宽的身位重找路；还不动就挪到前方落脚处。护送的人绝不能把主线卡死
  if (hyp(a.x - (st.px ?? 1e9), a.z - (st.pz ?? 1e9)) > 0.35) { st.px = a.x; st.pz = a.z; st.stuck = 0; } else if (!a.stunned && !a.rooted && (st.stuck = (st.stuck ?? 0) + dt) > 0.8) { const g = sim.map.grid; if (st.stuck < 0.8 + dt * 1.5) { st.path = g.findPath(a.x, a.z, x, z, a.radius + 0.3, 80000); } else if (st.stuck > 2.4) { const w = st.path?.[0] ?? { x, z }, L = hyp(w.x - a.x, w.z - a.z) || 1, q = g.nearest(a.x + ((w.x - a.x) / L) * Math.min(L, 1.4), a.z + ((w.z - a.z) / L) * Math.min(L, 1.4), a.radius + 0.1, 3); if (q) a.teleport(q.x, q.z); st.stuck = 0; st.path = null; } } st.path ??= sim.map.grid.findPath(a.x, a.z, x, z, a.radius, 80000) ?? [{ x, z }]; const p = st.path[0]; if (!p) { st.path = null; return false; }
  const d = hyp(p.x - a.x, p.z - a.z); if (d < (st.path.length > 1 ? 1.1 : 0.6)) { st.path.shift(); if (!st.path.length) st.path = null; return false; } const ux = (p.x - a.x) / d, uz = (p.z - a.z) / d; a.wantX = ux * speed; a.wantZ = uz * speed; const f = Math.atan2(ux, uz); let e = f - a.facing; while (e > Math.PI) e -= 6.2832; while (e < -Math.PI) e += 6.2832; a.facing += e * Math.min(1, dt * 7); return false;
}
