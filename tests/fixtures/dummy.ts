import { DB } from '../../src/data/registry';
import type { MonsterDef } from '../../src/data/types';
/** 基准靶：一切伤害断言与平衡曲线的参照物。与游戏内怪物表无关，怪物怎么改都不影响数字。 */
const corpse: MonsterDef = {
  id: 'walking_corpse', name: '木桩', act: 0, role: 'trash', surface: 'flesh', life: 1.35, damage: 1.05, xp: 1, speed: 2.7, radius: 0.42, height: 1.75, mass: 1.15, poise: 16, ai: { brain: 'melee', aggro: 11 },
  skills: [{ id: 'corpse_claw', range: [0, 1.5], cooldown: 1.5, action: { anim: 'attack1', duration: 1.05, timeline: [{ at: 0.55, do: [{ kind: 'strike', shape: { kind: 'arc', r: 2, angle: 100 }, damage: { coef: 1, element: 'physical', weight: 'medium' } }] }], lunge: { dist: 0.7, from: 0.4, to: 0.56 } } }],
};
const archer: MonsterDef = { ...corpse, id: 'dummy_archer', role: 'ranged', life: 1.05, speed: 3.1, ai: { brain: 'ranged', aggro: 14, prefer: 8, flee: 3.5, strafe: 0.3 }, skills: [{ id: 'dummy_bolt', range: [2, 11], cooldown: 2.4, token: 'ranged', action: { anim: 'attack1', duration: 1.1, timeline: [{ at: 0.6, do: [{ kind: 'projectile', visual: 'foxfire', speed: 9, radius: 0.35, range: 14, damage: { coef: 1, element: 'fire' } }] }] } }] };
export function installDummy(): void { if (!DB.monsters.has(corpse.id)) DB.monsters.set(corpse.id, corpse); DB.monsters.set(archer.id, archer); }
