import type { Sim } from '../sim/sim';
import type { Fx } from './fx/system';

/** 胸口那团火：平时是一点微光；离线索越近越亮、火星越密、脚下暖光越大，凭“越来越亮”就能找对方向。
 *  火浮在身前靠镜头一侧，转身也不会被头发挡住；脚下只铺柔光，不画圈，免得像敌人的预警。 */
export class HeartFire {
  private k = 0; private beat = 0;
  draw(fx: Fx, sim: Sim, x: number, y: number, z: number, dt: number): void {
    // 打起来时让位给招式
    const want = sim.world.heat() * (sim.combatT > 0 ? 0.35 : 1); this.k += (want - this.k) * Math.min(1, dt * 5); const k = this.k; this.beat += dt * (2.2 + k * 7);
    const p = 0.86 + 0.14 * Math.sin(this.beat), X = x + 0.3, Z = z + 0.4, Y = y + 1.12 + Math.sin(this.beat * 0.5) * 0.04, s = (0.16 + k * 0.17) * p;
    fx.sprite('glow', X, Y, Z, s * (2 + k * 0.8), 0xff6a14, 0.4 + k * 0.15, 1 + k * 0.6, 0.6); fx.sprite('ember', X, Y, Z, s, 0xf0560c, 0.95, 1.1, 0.1); fx.sprite('ember', X, Y + s * 0.45, Z, s * 0.62, 0xff8a1c, 0.95, 1.3, 0.1); fx.sprite('ember', X, Y - s * 0.08, Z, s * 0.52, 0xffe9b8, 1, 1.7, 0.3);
    if (Math.random() < dt * (1.2 + k * 26)) fx.emit({ tex: 'ember', x: X, y: Y, z: Z, spread: 0.08 + k * 0.12, up: [0.5, 1.1 + k * 1.1], speed: [0.1, 0.4], size: [0.025, 0.04 + k * 0.03], life: [0.4, 0.8 + k * 0.4], color: 0xff7a20, add: 0.4, bright: 2.2 });
    if (k > 0.03) { fx.ground('shadow', x, z, 0.9 + k * 0.9, 0, 0xffa03c, k * (0.24 + 0.08 * p), 1); fx.glow(X, Y, Z, 0xff8a3a, 4 + k * 14, 2.6 + k * 1.8); }
  }
}
