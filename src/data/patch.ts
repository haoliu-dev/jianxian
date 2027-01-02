import type { Effect, EffectKind, PowerDef, SkillDef } from './types';
/** 特效、本命改技能用的工具。不假设效果在第几段第几条，因此能互相叠加。 */
export type Eff<K extends EffectKind> = Extract<Effect, { kind: K }>;
const isEff = (v: unknown): v is Effect => !!v && typeof v === 'object' && typeof (v as { kind?: unknown }).kind === 'string';
function walk(l: readonly Effect[], f: (e: Effect) => void): void {
  for (const e of l) { f(e); for (const v of Object.values(e)) if (Array.isArray(v)) { for (const x of v) { if (Array.isArray(x)) walk(x.filter(isEff), f); } walk(v.filter(isEff), f); } else if (v && typeof v === 'object' && Array.isArray((v as { do?: unknown }).do)) walk((v as { do: Effect[] }).do, f); }
}
/** 技能里（含嵌套、引导、蓄满）所有某类效果。 */
export function effs<K extends EffectKind>(s: SkillDef, kind: K): Eff<K>[] {
  const out: Eff<K>[] = []; const f = (e: Effect): void => { if (e.kind === kind) out.push(e as Eff<K>); };
  for (const g of s.recast ? [...s.stages, s.recast.action] : s.stages) { for (const t of g.timeline) walk(t.do, f); walk(g.channel?.do ?? [], f); walk(g.charge?.full ?? [], f); } return out;
}
/** 在每一段的首个出手点追加效果。 */
export function append(s: SkillDef, ...e: Effect[]): void { for (const g of s.stages) g.timeline[0]?.do.push(...e); }
/** 包一层描述：原描述 + 追加说明。 */
export function note(s: SkillDef, text: string): void { const d = s.desc; s.desc = (x) => d(x) + text; }
export const pct = (v: number): string => (v * 100).toFixed(1).replace(/\.0$/, '') + '%';
const KEY = { primary: '普攻', core: '战技', ultimate: '绝技', mobility: '闪避' } as const;
/** 旧仙器原来改的招已经没有了，能力并成那个键的伤害；旧存档里掷出的数可能大得多，按上限截住。附魔灵卷上线后整张表会换掉 */
export const keyed = (key: keyof typeof KEY, max = 0.3): { roll: { min: number; max: number; pct: true }; desc: (r: number) => string; power: (r: number) => PowerDef } => {
  const min = Math.round(max * 60) / 100, v = (r: number): number => Math.min(max, Math.max(min, r)); return { roll: { min, max, pct: true }, desc: (r) => `${KEY[key]}伤害提高 ${pct(v(r))}。`, power: (r) => ({ mods: [{ stat: `tag:${key}`, value: v(r) }] }) };
};
