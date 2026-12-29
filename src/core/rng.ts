/** sfc32：可序列化的种子随机。sim 与世界生成只用它，不用 Math.random。 */
export class Rng {
  private a = 0; private b = 0; private c = 0; private d = 0;
  constructor(seed: number | string) {
    let h = 2166136261 >>> 0;
    const s = String(seed);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    const next = () => { h += 0x6d2b79f5; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) >>> 0; };
    this.a = next(); this.b = next(); this.c = next(); this.d = next();
    for (let i = 0; i < 8; i++) this.next();
  }
  /** [0,1) */
  next(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0; this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0; this.c = (this.c << 21) | (this.c >>> 11); this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  /** 整数，含两端 */
  int(a: number, b: number): number { return a + Math.floor(this.next() * (b - a + 1)); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.next() * list.length)]!; }
  weighted<T>(list: readonly T[], w: (t: T) => number): T {
    let sum = 0; for (const t of list) sum += w(t);
    let r = this.next() * sum;
    for (const t of list) { r -= w(t); if (r < 0) return t; }
    return list[list.length - 1]!;
  }
  shuffle<T>(list: T[]): T[] { for (let i = list.length - 1; i > 0; i--) { const j = this.int(0, i); const t = list[i]!; list[i] = list[j]!; list[j] = t; } return list; }
  /** 近似正态，均值 0 方差约 1/3 */
  gauss(): number { return this.next() + this.next() + this.next() + this.next() - 2; }
  get state(): [number, number, number, number] { return [this.a, this.b, this.c, this.d]; }
  set state(s: [number, number, number, number]) { [this.a, this.b, this.c, this.d] = s; }
}
