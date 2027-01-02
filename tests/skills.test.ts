import { describe, expect, it } from 'vitest';
import { DB, need } from '../src/data/registry';
import type { ClassId, Effect, PowerDef } from '../src/data/types';
import { cooldownOf, refreshHero, sixOf, skillDef, skillsOf } from '../src/sim/hero';
import { setPower } from '../src/sim/powers';
import { emptyIntent } from '../src/sim/player';
import type { FxModule } from '../src/render/fx/system';
import { effs } from '../src/data/patch';
import { Arena } from './helpers/arena';

const CLS = ['sword', 'talisman', 'monk'] as ClassId[];
const near = (a: number, b: number, tol = 0.03): void => { expect(Math.abs(a - b) / Math.max(1e-6, Math.abs(b)), `${a} vs ${b}`).toBeLessThan(tol); };
const coefs = (a: Arena, id: string): number[] => a.by(id).map((h) => Math.round(a.coef(h, 0) * 100) / 100);
/** 低一级、高一级各开一个场子，看这一重改了什么 */
const pair = (cls: ClassId, lv: number): [Arena, Arena] => [new Arena(cls, 0, lv - 1), new Arena(cls, 0, lv)];

describe('四招', () => {
  const mods = Object.values(import.meta.glob<{ fx: FxModule }>('../src/render/fx/recipes/*.ts', { eager: true })).map((m) => m.fx); const has = (k: 'recipes' | 'projectiles' | 'zones' | 'attach', id: string): boolean => mods.some((m) => m[k] && id in m[k]!);
  it('每派四招，一键一招；每句话不超过四十字、数字不超过三个', () => {
    for (const cls of CLS) { const l = skillsOf(cls); expect(l.map((d) => d.category)).toEqual(['primary', 'core', 'ultimate', 'mobility']); }
    for (const cls of CLS) for (const p of sixOf(cls)) { expect(p.desc.length, p.name + p.desc).toBeLessThanOrEqual(30); expect((p.desc.match(/[\d.]+/g) ?? []).length, p.name).toBeLessThanOrEqual(2); }
  });
  for (const cls of CLS) it(`${cls} 全部放得出、描述无空洞、表现已注册`, () => {
    const miss = new Set<string>(); const walk = (w: string, x: unknown): void => { if (Array.isArray(x)) { for (const e of x) walk(w, e); return; } if (!x || typeof x !== 'object') return; const e = x as Effect; const chk = (k: Parameters<typeof has>[0], id: string): void => { if (!has(k, id)) miss.add(`${w} ${k}:${id}`); }; if (e.kind === 'fx') chk('recipes', e.id); if (e.kind === 'chain') chk('recipes', e.visual); if (e.kind === 'projectile') chk('projectiles', e.visual); if (e.kind === 'zone') chk('zones', e.visual); if (e.kind === 'status') { const st = need(DB.statuses, e.id); if (st.fx) chk('attach', st.fx); if (st.power) walk(w, (st.power as PowerDef).triggers); } for (const v of Object.values(x)) walk(w, v); };
    for (const lv of [5, 60]) for (const { id } of skillsOf(cls)) {
      const a = new Arena(cls, null, lv), d = skillDef(a.sim, id); expect(d.desc(d), id).not.toMatch(/NaN|undefined|null|灵力|真气|金纹|符纹|变式/); walk(id, d.stages); walk(id, d.recast?.action);
      a.sim.debug.freezeAI = false; for (const [x, z] of [[0, 3], [1.4, 4], [-1.5, 3.4]] as const) a.dummy(x, z).stats.setBase('moveSpeed', 0); a.sim.debug.god = true; a.cast(id, 0, 3.4, { wait: 3 }); expect(a.hits.filter((h) => h.byPlayer).length, `${id} ${lv}级`).toBeGreaterThan(id === 'ta_blink' ? -1 : 0);
    }
    expect([...miss]).toEqual([]);
  });
});

describe('本命六重', () => {
  it('八、十五、二十二、三十、四十、五十级各亮一重，升到就有', () => { for (const cls of CLS) { expect(sixOf(cls).map((p) => p.unlock)).toEqual([8, 15, 22, 30, 40, 50]); const a = new Arena(cls, 0, 30); expect(sixOf(cls).filter((p) => a.p.powers.has('passive:' + p.id)).length).toBe(4); } });
  it('剑修：叠影再斩一道、惊鸿残影炸开、回风飞出旋风、万仞飞剑追落', () => {
    const [a, b] = pair('sword', 8); for (const x of [a, b]) { x.dummy(0, 5); x.cast('sw_wave', 0, 5, { wait: 1 }); } expect([a, b].map((x) => x.by('sw_wave').length)).toEqual([1, 2]); near(b.by('sw_wave')[1]!.amount / b.by('sw_wave')[0]!.amount, 0.5);
    const [c, d] = pair('sword', 22); for (const x of [c, d]) { x.dummy(1.9, -1.9); x.cast('sw_dash', 0, 6, { wait: 1 }); } expect(c.hits.length).toBe(0); expect(coefs(d, 'sw_dash')).toEqual([2.4]);
    const [e, f] = pair('sword', 30); for (const x of [e, f]) { x.dummy(0, 11); for (let i = 0; i < 3; i++) x.cast('sw_flow', 0, 11, { wait: i === 2 ? 1 : 0 }); } expect(f.by('sw_flow').length).toBeGreaterThan(e.by('sw_flow').length);
    const [g, h] = pair('sword', 40); for (const x of [g, h]) { x.dummy(0, 5); x.cast('sw_heaven', 0, 5, { wait: 4 }); } expect(g.by('sw_heaven').length).toBe(1); expect(h.by('sw_heaven').length).toBeGreaterThan(8);
  });
  it('符修：三昧一次三道、双生落点也留符、霜环推得更远、烬土整片起爆', () => {
    const [a, b] = pair('talisman', 8); expect([a, b].map((x) => effs(skillDef(x.sim, 'ta_fire'), 'projectile')[0]!.count ?? 1)).toEqual([1, 3]);
    const [c, d] = pair('talisman', 22); for (const x of [c, d]) x.cast('ta_blink', 8, 0, { wait: 0.3 }); expect([c, d].map((x) => x.sim.zones.filter((z) => z.def.tag === 'ta_snare').length)).toEqual([1, 2]);
    const [e, f] = pair('talisman', 30); for (const x of [e, f]) { x.dummy(0, 7); x.cast('ta_frost', 0, 2, { wait: 0.3 }); } expect([e, f].map((x) => x.by('ta_frost').length)).toEqual([0, 1]);
    const [g, h] = pair('talisman', 40); for (const x of [g, h]) { x.dummy(0, 6); x.cast('ta_rain', 0, 6, { wait: 4 }); } expect([g, h].map((x) => coefs(x, 'ta_rain').some((k) => Math.abs(k - 12) < 0.1))).toEqual([false, true]);
  });
  it('体修：余震再震一圈、移花弹回箭矢、寂灭再轰一圈', () => {
    const [a, b] = pair('monk', 8); for (const x of [a, b]) { x.dummy(0, 2); for (let i = 0; i < 3; i++) x.cast('mo_fist', 0, 2, { wait: i === 2 ? 0.8 : 0 }); } expect(b.by('mo_fist').length).toBe(a.by('mo_fist').length + 1);
    const [c, d] = pair('monk', 30); for (const x of [c, d]) { const m = x.dummy(0, 8); x.cast('mo_iron'); x.sim.spawnProjectile({ kind: 'projectile', visual: 'ice_shard', speed: 14, radius: 0.4, range: 14, damage: { coef: 1, element: 'cold' } }, { src: m, skill: 'mob', tags: [], x: m.x, z: m.z, dir: Math.PI, aimX: x.p.x, aimZ: x.p.z, mult: 1, size: 1, depth: 0, gain: 0, gained: { n: 0 } }); x.run(1.4); } expect([c, d].map((x) => x.hits.filter((h) => h.byPlayer).length > 0)).toEqual([false, true]);
    const [e, f] = pair('monk', 40); for (const x of [e, f]) { x.dummy(0, 3); x.cast('mo_quell', 0, 3, { wait: 1.6 }); } expect([e, f].map((x) => x.by('mo_quell').length)).toEqual([1, 2]);
  });
});

describe('改写四键的力量', () => {
  it('灵卷最后改，看得到本命改过的样子', () => { const a = new Arena('talisman', 0, 8); setPower(a.p, 'charm:primary', { skills: [{ skill: 'ta_fire', apply: (s) => { for (const p of effs(s, 'projectile')) p.count = (p.count ?? 1) + 1; } }] }); refreshHero(a.sim); expect(effs(skillDef(a.sim, 'ta_fire'), 'projectile')[0]!.count).toBe(4); });
  it('冷却缩短照算到战技上', () => { const a = new Arena('monk', 0, 10), c = cooldownOf(a.sim, 'mo_iron'); setPower(a.p, 'charm:core', { mods: [{ stat: 'cd:mo_iron', value: 0.25 }] }); near(cooldownOf(a.sim, 'mo_iron') / c, 0.75); });
});

describe('手感', () => {
  // 贴身 2 米放一个精英，朝 +z 冲；deg 是精英偏离冲向的角度。返回冲出多远、有没有震开
  const bell = (deg: number, d = 2): { far: number; rang: boolean; a: Arena } => { const a = new Arena('monk', 0, 22), r = (deg * Math.PI) / 180; a.dummy(Math.sin(r) * d, Math.cos(r) * d, { tier: 'miniboss' }); a.cast('mo_charge', 0, 8, { wait: 0.6 }); return { far: a.p.z - a.oz, rang: coefs(a, 'mo_charge').some((c) => Math.abs(c - 3.9) < 0.05), a }; };
  it('撞钟：背身、侧身能从贴身精英旁脱开，冲满全程', () => { for (const deg of [180, 135, 90, -90]) { const b = bell(deg); expect(b.far, `${deg}度`).toBeGreaterThan(7.5); expect(b.rang, `${deg}度`).toBe(false); } });
  it('撞钟：正面、斜前方的精英照样撞停并震开', () => { for (const deg of [0, 30, 45, -45]) { const b = bell(deg); expect(b.far, `${deg}度`).toBeLessThan(3); expect(b.rang, `${deg}度`).toBe(true); } });
  it('撞钟：起步时与精英重叠，也能冲出去、不卡住', () => { const b = bell(0, 0); expect(b.far).toBeGreaterThan(7.5); expect(b.a.p.dash).toBeNull(); expect(b.a.p.action).toBeNull(); const x = b.a.p.x; b.a.cast('mo_charge', 8, b.a.p.z - b.a.oz, { wait: 0.6 }); expect(b.a.p.x - x).toBeGreaterThan(7); });
  it('顿帧中按下的技能不会被吞', () => { const a = new Arena('monk'); a.p.hitstop = 8; const it = emptyIntent(); it.aimX = a.ox; it.aimZ = a.oz + 3; it.pressed[0] = true; a.sim.step(it); a.idle(10); expect(a.p.action?.id).toBe('mo_fist'); });
});
