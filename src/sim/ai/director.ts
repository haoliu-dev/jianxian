import type { Actor } from '../actor';
/** 攻击令牌：限制同时出手的敌人数，保证可读性与压迫节奏。 */
export class Director {
  maxMelee = 4; maxRanged = 3; private melee = new Set<Actor>(); private ranged = new Set<Actor>(); /** 招式 id → 同族小怪下次可用的时刻 */ readonly shared = new Map<string, number>();
  request(a: Actor, type: 'melee' | 'ranged' | 'none'): boolean { if (type === 'none') return true; const s = type === 'melee' ? this.melee : this.ranged; const cost = a.elite ? 0 : 1; if (s.size + cost > (type === 'melee' ? this.maxMelee : this.maxRanged) + (a.elite ? 99 : 0)) return false; s.add(a); return true; }
  cool(a: Actor): void { this.release(a); }
  release(a: Actor): void { this.melee.delete(a); this.ranged.delete(a); }
  get active(): number { return this.melee.size + this.ranged.size; }
  clear(): void { this.melee.clear(); this.ranged.clear(); this.shared.clear(); }
}
