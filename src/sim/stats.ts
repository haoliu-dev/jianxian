import type { StatId, StatMod } from '../data/types';

interface Agg { flat: number; inc: number; more: number }
/** 属性表：若干来源(key→mods×层数)汇总，惰性缓存。 */
export class StatSheet {
  readonly base = new Map<string, number>();
  private src = new Map<string, { mods: readonly StatMod[]; n: number }>();
  private agg = new Map<string, Agg>();
  private cache = new Map<string, number>();
  private dirty = true;
  version = 0;
  setBase(s: StatId, v: number): void { if (this.base.get(s) !== v) { this.base.set(s, v); this.touch(); } }
  set(key: string, mods: readonly StatMod[], n = 1): void { this.src.set(key, { mods, n }); this.touch(); }
  remove(key: string): void { if (this.src.delete(key)) this.touch(); }
  removePrefix(p: string): void { for (const k of [...this.src.keys()]) if (k.startsWith(p)) this.src.delete(k); this.touch(); }
  private touch(): void { this.dirty = true; this.version++; }
  private build(): void {
    this.dirty = false; this.agg.clear(); this.cache.clear();
    for (const { mods, n } of this.src.values()) for (const m of mods) {
      let a = this.agg.get(m.stat); if (!a) this.agg.set(m.stat, (a = { flat: 0, inc: 0, more: 1 }));
      if (m.kind === 'inc') a.inc += m.value * n; else if (m.kind === 'more') a.more *= Math.pow(1 + m.value, n); else a.flat += m.value * n;
    }
  }
  get(s: StatId): number {
    if (this.dirty) this.build();
    const c = this.cache.get(s); if (c !== undefined) return c;
    const b = this.base.get(s) ?? 0, a = this.agg.get(s);
    const v = a ? (b + a.flat) * (1 + a.inc) * a.more : b; this.cache.set(s, v); return v;
  }
  /** 角色面板用：列出某属性的来源。 */
  breakdown(s: StatId): { key: string; mod: StatMod; stacks: number }[] { const o: { key: string; mod: StatMod; stacks: number }[] = []; for (const [key, v] of this.src) for (const mod of v.mods) if (mod.stat === s) o.push({ key, mod, stacks: v.n }); return o; }
}
