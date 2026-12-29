import { describe, expect, it } from 'vitest';
import { DB } from '../src/data/registry';
import type { Effect, PowerDef } from '../src/data/types';
import { skillDef, refreshHero } from '../src/sim/hero';
import type { FxModule } from '../src/render/fx/system';
import { Arena } from './helpers/arena';

const mods = Object.values(import.meta.glob<{ fx: FxModule }>('../src/render/fx/recipes/*.ts', { eager: true })).map((m) => m.fx);
const has = (k: 'recipes' | 'projectiles' | 'zones' | 'attach', id: string): boolean => mods.some((m) => m && m[k] && id in m[k]!);
describe('装备引用的表现 id 都已注册', () => {
  const miss = new Set<string>(); const chk = (w: string, k: Parameters<typeof has>[0], id?: string): void => { if (id && !has(k, id)) miss.add(`${w} ${k}:${id}`); };
  const walk = (w: string, x: unknown): void => { if (Array.isArray(x)) { for (const e of x) walk(w, e); return; } if (!x || typeof x !== 'object') return; const e = x as Effect; if (e.kind === 'fx') chk(w, 'recipes', e.id); if (e.kind === 'projectile') chk(w, 'projectiles', e.visual); if (e.kind === 'zone') chk(w, 'zones', e.visual); for (const v of Object.values(x)) walk(w, v); };
  const pw = (w: string, p: PowerDef): void => { walk(w, p.triggers); walk(w, p.aura); };
  it('仙器/套装/传说宝石/丹药/状态', () => {
    for (const l of DB.legendaries.values()) pw(l.id, l.power(l.roll?.max ?? 0)); for (const s of DB.sets.values()) for (const b of s.bonuses) pw(s.id + b.count, b.power); for (const p of DB.potions.values()) walk(p.id, p.extra);
    for (const st of DB.statuses.values()) if (/^(it|set|lg|elx)_/.test(st.id)) { chk(st.id, 'attach', st.fx); if (st.power) pw(st.id, st.power); }
    for (const cls of ['sword', 'talisman', 'monk'] as const) { const a = new Arena(cls); for (const l of [...DB.legendaries.values()].filter((q) => q.cls === cls)) { a.legendary(l.id); refreshHero(a.sim); for (const s of DB.skills.values()) if (s.cls === cls) walk(l.id + '>' + s.id, skillDef(a.sim, s.id).stages); } }
    expect([...miss]).toEqual([]);
  });
});
