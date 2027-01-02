import type { MonsterDef } from '../data/types/monsters';
import { DB } from '../data/registry';
import type { Sim } from '../sim/sim';
import { monsterOf } from '../sim/world/spawn';
import { switchOpen } from '../sim/switch';
import { guardOf } from '../sim/world/guardian';

/** 本区可能登场的全部角色，按登场把握从高到低排：在场者、怪包、头目、任务与事件点名的、他们各自的随从与变身。
 *  名单直接从数据里翻（凡写着怪物 id 或刷怪串的字段都算），新内容不必另行登记。 */
export function castOf(sim: Sim): MonsterDef[] {
  const out = new Map<string, MonsterDef>(), area = sim.map.def, h = sim.hero;
  const add = (d: MonsterDef | null | undefined): void => { if (!d || out.has(d.id)) return; if (d.model === 'hero_self') d = { ...d, model: 'self_' + h.cls }; out.set(d.id, d); walk([d.skills, d.onDeath, d.power, (d as { phases?: unknown }).phases]); if ((d.base ?? d.id) === 'boss_nine_infant') for (const [k, m] of DB.monsters) if (k.startsWith('nine_')) add(m); };
  const walk = (v: unknown): void => {
    if (typeof v === 'string') { if (v.length < 90) for (const w of v.split(/[,:]/)) if (DB.monsters.has(w)) add(DB.monsters.get(w)); }
    else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  /** 小头目：与 sim 同一条换装规则 */
  const mini = (base: string): void => { let v: MonsterDef | undefined; for (const m of DB.monsters.values()) if (m.base === base && (!v || m.area === area.id)) v = m; add(v ?? DB.monsters.get(base)); };
  /** 乡亲：与 sim 的 spawnUnit 同一套身份 */
  const npc = (id: string): void => { const n = DB.npcs.get(id); if (n?.model) add({ id: 'npc:' + n.id, name: n.name, act: 1, role: 'trash', surface: 'flesh', life: 1, damage: 0, xp: 0, speed: 3, radius: 0.4, height: 1.8, mass: 60, poise: 1, model: n.model, tint: 0x8a7a66, ai: { brain: 'melee', aggro: 0 }, skills: [] }); };
  /** 对白选项里的刷怪，顺着 goto 往下翻 */
  const said = new Set<string>(), talk = (id: string): void => { if (said.has(id)) return; said.add(id); for (const c of DB.dialogues.get(id)?.choices ?? []) { if (c.action?.startsWith('spawn:')) walk(c.action.slice(6)); if (c.goto) talk(c.goto); } };
  const pool = [...area.packs, ...sim.map.packs.map((p) => p.pack)].flatMap((p) => DB.packs.get(p)?.members.map((m) => monsterOf(m.monster)) ?? []);
  for (const a of sim.actors) add(a.def); pool.forEach((m) => add(DB.monsters.get(m))); walk(area.miniboss); if (area.boss) add(DB.monsters.get(monsterOf(area.boss)));
  if (area.kind === 'rift') { add(DB.bosses.get(guardOf(sim.world.rift().running?.layer ?? 0)?.id ?? '')); pool.forEach(mini); for (const t of DB.riftThemes.values()) if (area.id.includes(t.id) || area.name.includes(t.name) || area.packs.some((p) => t.packs.includes(p))) t.guardians.forEach(mini); }
  for (const q of DB.quests.values()) if (!h.quests[q.id]?.done) for (const s of q.steps) if (s.area === area.id) { if (s.kind === 'kill' || s.kind === 'chase' || s.kind === 'boss') { const t = monsterOf(s.target); if (s.target !== 'any') { if (s.tier === 'miniboss') mini(t); else add(DB.monsters.get(t)); } } if (DB.npcs.has(s.target)) npc(s.target); walk([s.waves, s.onStart?.spawn, s.fail?.spawn, s.drop?.from]); for (const t of [s.dialogue, s.onStart?.dialogue, s.onDone?.dialogue]) if (t) talk(t); }
  for (const p of new Set(sim.map.props.map((x) => x.def))) walk(DB.props.get(p)?.hatch);
  for (const e of area.events ?? []) { const d = DB.events.get(e); if (d) walk(d.params); if (d?.script === 'ev_thief' && !d.params?.model) add(DB.monsters.get('paper_doll')); }
  for (const s of DB.skills.values()) if ((s.cls === h.cls || switchOpen(h)) && h.level + 5 >= s.unlock) walk(s);
  if (area.kind !== 'town' && sim.world.trial()) add(DB.monsters.get('heart_' + h.cls)); // 天劫在野外就能起，心魔用主角的模子
  return [...out.values()];
}
