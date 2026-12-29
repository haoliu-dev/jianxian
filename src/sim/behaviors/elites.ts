import { hyp } from '../../core/math';
import { runEffects } from '../effects';
import type { Behavior } from './index';

export const behaviors: Record<string, Behavior> = {
  /** 冰封：在玩家脚下预警后冰爆 */
  elite_frost(sim, c) { const p = sim.player; if (p.dead || c.src.ai?.mode === 'idle' || hyp(p.x - c.src.x, p.z - c.src.z) > 15) return; runEffects(sim, [{ kind: 'telegraph', anchor: 'target', shape: { kind: 'circle', r: 2.6 }, time: 1.2, do: [{ kind: 'fx', id: 'frost_burst', anchor: 'origin', scale: 2.6 }, { kind: 'strike', anchor: 'origin', shape: { kind: 'circle', r: 2.6 }, damage: { coef: 1.2, element: 'cold', weight: 'medium', statuses: [{ id: 'freeze', duration: 1.2 }, { id: 'chill' }] } }] }], { ...c, target: p }); },
  elite_blink(sim, c) { const p = sim.player, d = hyp(p.x - c.src.x, p.z - c.src.z); if (p.dead || d > 16 || d < 3 || c.src.ai?.mode === 'idle' || c.src.action || !c.src.canAct) return; runEffects(sim, [{ kind: 'blink', range: d, to: 'behindTarget' }], { ...c, target: p }); },
};
