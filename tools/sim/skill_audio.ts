import { DB } from '../../src/data/registry';
import { cuesFor, skillSfx } from '../../src/audio/table';
/** 列出每个技能（含符纹新增的表现）实际会响的声音，供人工核对。 */
export default function main(): void {
  const c = { cls: 'talisman', rnd: () => 0.1, trial: false }; const seen = new Set<string>();
  for (const s of DB.skills.values()) {
    console.log(`\n${s.id} ${s.name} ${JSON.stringify(skillSfx(s.id))}`);
    for (const r of [null, ...s.runes]) { const d = structuredCloneFn(s); r?.apply(d); const out: string[] = []; const go = (x: unknown): void => { if (Array.isArray(x)) { x.forEach(go); return; } if (!x || typeof x !== 'object') return; const e = x as Record<string, unknown>; const k = e.kind as string, id = (k === 'fx' ? e.id : e.visual) as string; if (id && !seen.has(k + id)) { seen.add(k + id); const b = { x: 0, z: 0, visual: id, id } as never; const n = (ev: string): string => cuesFor(ev as 'fx', b, c).map((q) => q.id).join('+') || '-'; out.push(k === 'fx' || k === 'chain' ? `${id}→${n('fx')}` : k === 'projectile' ? `P:${id}→${n('projectile:spawn')}/${n('projectile:hit')}` : k === 'zone' ? `Z:${id}→${n('zone:spawn')}/${n('zone:tick')}` : ''); } Object.values(e).forEach(go); }; go(d.stages); go(d.recast); if (out.length) console.log('  ' + (r?.name ?? '基础') + ': ' + out.filter(Boolean).join('  ')); }
  }
}
function structuredCloneFn<T>(v: T): T { if (Array.isArray(v)) return v.map((x) => structuredCloneFn(x)) as T; if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, structuredCloneFn(x)])) as T; return v; }
