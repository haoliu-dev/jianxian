/**
 * 符修/体修技能的最小契约桩：只在 DB 里还没有真技能时补上，让装备能按 docs/SKILL_IDS.md 的结构被验证。
 * 真技能实现后这里自动让位；installPending() 返回仍由桩顶替的 id，即「待接」清单。
 */
import { DB } from '../../src/data/registry';
import type { ActionDef, Effect, MonsterDef, SkillDef, StatusDef } from '../../src/data/types';
import { SKILL_REFS } from '../../src/data/skill_ids';
const act = (...e: Effect[]): ActionDef => ({ anim: 'cast_point', duration: 0.5, cancelAt: 0.3, timeline: [{ at: 0.12, do: e }] });
type S = Partial<SkillDef> & Pick<SkillDef, 'id' | 'category' | 'tags' | 'targeting' | 'range' | 'stages'>;
const D: S[] = [
  { id: 'ta_fire', category: 'primary', tags: ['primary', 'ranged', 'projectile'], gain: 6, targeting: 'direction', range: 13, stages: [act({ kind: 'projectile', visual: 'fire_talisman', speed: 20, radius: 0.4, range: 13, bounce: 1, damage: { coef: 0.9, element: 'fire', statuses: [{ id: 'burn' }] } })] },
  { id: 'ta_bolt', category: 'primary', tags: ['primary', 'ranged'], gain: 7, targeting: 'point', range: 12, stages: [act({ kind: 'fx', id: 'bolt_strike', anchor: 'aim' }, { kind: 'strike', anchor: 'aim', shape: { kind: 'circle', r: 1.5 }, damage: { coef: 1.1, element: 'lightning', statuses: [{ id: 'shock', chance: 0.3 }] } })] },
  { id: 'ta_chain', category: 'core', tags: ['core', 'ranged', 'aoe'], cost: 40, targeting: 'target', range: 12, stages: [act({ kind: 'chain', visual: 'thunder_chain', jumps: 5, radius: 6, falloff: 0.92, damage: { coef: 2.2, element: 'lightning', statuses: [{ id: 'shock', chance: 0.4 }] } })] },
  { id: 'ta_frost', category: 'core', tags: ['core', 'ranged', 'projectile', 'aoe'], cost: 50, targeting: 'self', range: 6, stages: [act({ kind: 'projectile', visual: 'ice_spike', count: 12, spread: 360, speed: 18, radius: 0.5, range: 7, pierce: -1, damage: { coef: 1.8, element: 'cold', statuses: [{ id: 'chill' }, { id: 'freeze', chance: 0.25 }] } })] },
  { id: 'ta_blink', category: 'free', tags: ['mobility'], cooldown: 8, charges: 2, targeting: 'point', range: 8, repeat: false, stages: [act({ kind: 'blink', range: 8, onLeave: [{ kind: 'zone', visual: 'paper_shadow', anchor: 'origin', shape: { kind: 'circle', r: 3 }, duration: 0.6, interval: 0, onEnd: [{ kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 3 }, damage: { coef: 2, element: 'fire' } }] }] })] },
  { id: 'ta_doll', category: 'free', tags: ['summon'], cooldown: 14, targeting: 'self', range: 3, repeat: false, stages: [act({ kind: 'summon', unit: 'ta_doll', count: 3, max: 3, duration: 20, inheritDamage: 0.6, lifeMult: 0.4 })] },
  { id: 'ta_seal', category: 'free', tags: ['ranged', 'aoe', 'burst'], cooldown: 10, targeting: 'point', range: 12, repeat: false, stages: [act({ kind: 'projectile', visual: 'mountain_seal', anchor: 'aim', speed: 0, radius: 3.5, range: 0, sky: { height: 14, time: 0.45 }, damage: { coef: 5, element: 'physical', weight: 'massive', statuses: [{ id: 'stun', duration: 1.5 }] } })] },
  { id: 'ta_rain', category: 'free', tags: ['ranged', 'aoe', 'zone', 'projectile'], cost: 40, cooldown: 14, targeting: 'point', range: 13, repeat: false, stages: [act({ kind: 'scatter', anchor: 'aim', count: 24, radius: 5, interval: 0.15, seekEnemies: 0.4, do: [{ kind: 'projectile', visual: 'fire_rain', anchor: 'origin', speed: 0, radius: 1.5, range: 0, sky: { height: 13, time: 0.4 }, damage: { coef: 0.9, element: 'fire', statuses: [{ id: 'burn' }] } }] })] },
  { id: 'ta_storm', category: 'ultimate', tags: ['ultimate', 'aoe', 'zone'], cooldown: 50, targeting: 'point', range: 12, repeat: false, stages: [act({ kind: 'zone', visual: 'thunder_sea', anchor: 'aim', shape: { kind: 'circle', r: 7 }, duration: 8, interval: 0.4, damage: { coef: 1.6, element: 'lightning', statuses: [{ id: 'shock', chance: 0.3 }] } })] },
  { id: 'mo_fist', category: 'primary', tags: ['primary', 'melee'], gain: 7, targeting: 'direction', range: 2.4, stages: [0.9, 0.9].map((coef) => act({ kind: 'strike', shape: { kind: 'arc', r: 2.4, angle: 120 }, damage: { coef, element: 'physical' } })).concat(act({ kind: 'strike', shape: { kind: 'circle', r: 3.4 }, damage: { coef: 1.7, element: 'physical', weight: 'heavy', knock: 1.5 } })) },
  { id: 'mo_palm', category: 'primary', tags: ['primary', 'melee', 'aoe'], gain: 9, targeting: 'direction', range: 4.5, stages: [act({ kind: 'fx', id: 'palm_wave' }, { kind: 'strike', shape: { kind: 'line', len: 5, width: 2 }, damage: { coef: 1.3, element: 'physical' } })] },
  { id: 'mo_quake', category: 'core', tags: ['core', 'melee', 'aoe'], cost: 30, targeting: 'direction', range: 8, stages: [act({ kind: 'fx', id: 'quake_line' }, { kind: 'strike', shape: { kind: 'line', len: 9, width: 2.4 }, damage: { coef: 2.8, element: 'holy', weight: 'heavy' } })] },
  { id: 'mo_sweep', category: 'core', tags: ['core', 'melee', 'aoe'], cost: 25, targeting: 'self', range: 3.5, stages: [act({ kind: 'fx', id: 'sweep_ring', scale: 3.8 }, { kind: 'strike', shape: { kind: 'circle', r: 3.8 }, damage: { coef: 2.4, element: 'physical', weight: 'heavy' } })] },
  { id: 'mo_charge', category: 'free', tags: ['mobility', 'melee', 'dash'], cooldown: 8, charges: 2, targeting: 'direction', range: 8, repeat: false, stages: [act({ kind: 'dash', distance: 8, time: 0.28, iframe: true, width: 2.4, drag: true, damage: { coef: 1.8, element: 'physical', weight: 'heavy' } })] },
  { id: 'mo_roar', category: 'free', tags: ['defensive', 'aoe'], cooldown: 14, targeting: 'self', range: 7, repeat: false, stages: [act({ kind: 'strike', shape: { kind: 'circle', r: 8 }, damage: { coef: 0.6, element: 'holy', statuses: [{ id: 'fear', duration: 2 }] } }, { kind: 'status', to: 'self', id: 'mo_roar' })] },
  { id: 'mo_iron', category: 'free', tags: ['defensive'], cooldown: 16, targeting: 'self', range: 3, repeat: false, stages: [act({ kind: 'shield', pct: 0.35, duration: 6 }, { kind: 'status', to: 'self', id: 'mo_iron' })] },
  { id: 'mo_drag', category: 'free', tags: ['ranged', 'aoe'], cooldown: 9, targeting: 'direction', range: 11, repeat: false, stages: [act({ kind: 'strike', shape: { kind: 'line', len: 11, width: 3 }, damage: { coef: 1.2, element: 'physical' } }, { kind: 'knock', shape: { kind: 'line', len: 11, width: 3 }, dist: 9, dir: 'toward' })] },
  { id: 'mo_avatar', category: 'ultimate', tags: ['ultimate'], cooldown: 60, targeting: 'self', range: 3, repeat: false, stages: [act({ kind: 'transform', form: 'avatar', duration: 12 })] },
];
const ST: StatusDef[] = [
  { id: 'mo_roar', name: '狮吼', desc: '受到的伤害降低 30%', kind: 'buff', duration: 5, power: { mods: [{ stat: 'damageReduction', value: 0.3 }] } },
  { id: 'mo_iron', name: '铁布衫', desc: '荆棘提高', kind: 'buff', duration: 6, power: { mods: [{ stat: 'thorns', value: 500 }] } },
  { id: 'form_avatar', name: '法相天地', desc: '伤害提高 30%', kind: 'buff', duration: 12, power: { mods: [{ stat: 'damage', value: 0.3 }] } },
];
const DOLL: MonsterDef = { id: 'ta_doll', name: '纸人', act: 0, role: 'minion', surface: 'paper', life: 1, damage: 1, xp: 0, speed: 5.5, radius: 0.36, height: 1.6, mass: 0.6, poise: 20, ai: { brain: 'minion', aggro: 14 }, skills: [{ id: 'ta_doll_cut', range: [0, 1.4], cooldown: 1.1, token: 'none', action: { anim: 'attack1', duration: 0.7, timeline: [{ at: 0.3, do: [{ kind: 'strike', shape: { kind: 'arc', r: 1.8, angle: 100 }, damage: { coef: 1, element: 'physical', weight: 'light' } }] }] } }] };
let pending: string[] | null = null;
export function installPending(): string[] {
  if (pending) return pending; pending = [];
  for (const d of D) if (!DB.skills.has(d.id)) { const r = SKILL_REFS.find((s) => s.id === d.id)!; DB.skills.set(d.id, { cls: r.cls, name: r.name, unlock: r.unlock, desc: () => r.name, icon: 'seal', color: 0xffffff, runes: [], ...d }); pending.push(d.id); }
  for (const s of ST) if (!DB.statuses.has(s.id)) DB.statuses.set(s.id, s); if (!DB.monsters.has(DOLL.id)) DB.monsters.set(DOLL.id, DOLL); return pending;
}
