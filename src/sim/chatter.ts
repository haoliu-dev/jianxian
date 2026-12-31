import type { Actor } from './actor';
import type { Sim } from './sim';

/** 小怪闲话的总闸：全场同时只有一只怪开口，同一句三分钟内不说第二遍；能说的都说过了就闭嘴。 */
export const REPEAT = 180;
interface Log { said: Map<string, number>; until: number }
const logs = new WeakMap<Sim, Log>(), spent = new WeakMap<Actor, Set<string>>();
const log = (s: Sim): Log => { let l = logs.get(s); if (!l) logs.set(s, (l = { said: new Map(), until: -1 })); return l; };
/** 头顶气泡挂多久(与 hud 一致) */
export const airtime = (text: string): number => 2.4 + text.length * 0.12;
/** 挑一句没说过的喊出来；场上有人在说、或都说过了，返回 false。 */
export function chatter(s: Sim, x: number, z: number, lines: readonly string[]): boolean {
  const l = log(s); if (l.until > s.time) return false; const ok = lines.filter((t) => (l.said.get(t) ?? -1e9) + REPEAT <= s.time); if (!ok.length) return false;
  const text = s.rng.pick(ok); l.said.set(text, s.time); l.until = s.time + airtime(text); s.bus.emit('bark', { x, z, text }); return true;
}
/** 头目开口的这几秒，小怪不插嘴。 */
export const hush = (s: Sim, until: number): void => { const l = log(s); l.until = Math.max(l.until, until); };
/** 头目这一场里还没说过的一句；都说过了就没有。 */
export function fresh(s: Sim, a: Actor, lines: readonly string[]): string[] { let u = spent.get(a); if (!u) spent.set(a, (u = new Set())); const ok = lines.filter((t) => !u.has(t)); if (!ok.length) return []; const t = s.rng.pick(ok); u.add(t); return [t]; }
/** 倒下重来是新的一场，话从头说 */
export const renew = (a: Actor): void => { spent.delete(a); };
