import { Rng } from '../../core/rng';
import { fbm2, hyp } from '../../core/math';
import { DB } from '../../data/registry';
import { AreaMap, type Generator } from '../map';
import { addProp, carveBox, finishGrid, placePacks, placeRewards, scatterProps, type PathPoint } from '../build';
import { route, type Cell } from '../lattice';

const U = 30, E = Math.PI / 2;
/**
 * 水城：一座座石坪浮在水上，坪间架石桥。桥窄而干，桥边浅水宽却拖脚、藏鱼；
 * 死路与近道不架桥，只有一串发光莲叶：踏上去越走越快，掉下去就慢慢蹚。
 * params: gx,gz 坪数；nodes 主路坪数；sides 莲径小坪；loops 莲径近道
 */
const gen: Generator = (def, seed) => {
  const rng = new Rng(`${def.id}:${seed}`), P = def.layout.params ?? {}, gx = Number(P.gx ?? 3), gz = Number(P.gz ?? 4), W = gx * U + 40, D = gz * U + 74, map = new AreaMap(def, seed, W, D), g = map.grid, ns = rng.int(1, 1e6), rt = route(rng, gx, gz, Number(P.nodes ?? 8), Number(P.sides ?? 3), Number(P.loops ?? 2)), dry = new Uint8Array(map.hc * map.hr);
  const at = (c: Cell): { x: number; z: number } => ({ x: (c.i - (gx - 1) / 2) * U, z: (c.j - (gz - 1) / 2) * U + 14 }); const has = (id: string): boolean => DB.props.has(id), put = (id: string, x: number, z: number, r = 0, s = 1, solid = true): void => { if (has(id)) addProp(map, id, x, z, r, s, solid); }, afloat = (id: string, x: number, z: number, r = 0, s = 1): void => { if (has(id)) map.props.push({ id: map.props.length + 1, def: id, x, z, rot: r, scale: s, y: 0 }); };
  // ── 石坪：dry 记干地，外圈再放三步浅水 ──
  interface Plat { x: number; z: number; hx: number; hz: number } const plats: Plat[] = [];
  const plat = (x: number, z: number, hx: number, hz: number, ring = 2.6): Plat => { const p = { x, z, hx, hz }; plats.push(p); carveBox(map, x - hx - ring, z - hz - ring, x + hx + ring, z + hz + ring, ns, 0.9); for (let j = 0; j < map.hr; j++) for (let i = 0; i < map.hc; i++) { const a = Math.abs(i - W / 2 - x) - hx, b = Math.abs(j - D / 2 - z) - hz, n = (fbm2(i * 0.4, j * 0.4, ns, 2) - 0.5) * 1.6; if (a < n && b < n && a + b > -hx * 2) if (!(a > -1.5 && b > -1.5)) dry[j * map.hc + i] = 1; } return p; };
  const M = rt.main.map(at), pm = M.map((p, k) => plat(p.x, p.z, k === Math.round(M.length / 2) ? 6.8 : rng.range(4.5, 5.3), k === Math.round(M.length / 2) ? 6.4 : rng.range(4.3, 5))); const last = M[M.length - 1]!, end = { x: last.x, z: last.z - U - 3 }, pe = plat(end.x, end.z, 9.4, 8.6), s0 = { x: M[0]!.x, z: M[0]!.z + 2 };
  const sp = rt.side.map((s) => { const c = at(s.cell); return { from: M[s.at]!, p: plat(c.x, c.z, 4.6, 4.4, 2.6) }; });
  // ── 桥：4 米一节，首尾搭在坪沿；远侧有栏，近侧矮缘可一步下水：桥上窄，桥连水就宽了 ──
  const main: PathPoint[] = [{ x: s0.x, z: s0.z, w: 6 }], line = (a: { x: number; z: number }, b: { x: number; z: number }): void => { const L = hyp(b.x - a.x, b.z - a.z), n = Math.ceil(L / 1.6); for (let i = 1; i <= n; i++) main.push({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n, w: 6 }); };
  const daises: { x: number; z: number }[] = []; const bridge = (a: Plat, b: Plat): void => {
    const hor = Math.abs(a.x - b.x) > Math.abs(a.z - b.z), s = Math.sign(hor ? b.x - a.x : b.z - a.z), p0 = hor ? a.x + s * a.hx : a.z + s * a.hz, p1 = hor ? b.x - s * b.hx : b.z - s * b.hz, L = Math.abs(p1 - p0) + 2, n = Math.max(1, Math.round(L / 4)), mid = (p0 + p1) / 2, k = L / (n * 4);
    carveBox(map, hor ? Math.min(p0, p1) - 2 : a.x - 3.4, hor ? a.z - 3.4 : Math.min(p0, p1) - 2, hor ? Math.max(p0, p1) + 2 : a.x + 8.4, hor ? a.z + 8.4 : Math.max(p0, p1) + 2, ns + 2, 0.8);
    for (let i = 0; i < n; i++) { const q = mid + (i - (n - 1) / 2) * 4 * k, x = hor ? q : a.x, z = hor ? a.z : q; if (has('sunk_bridge')) map.props.push({ id: map.props.length + 1, def: 'sunk_bridge', x, z, rot: hor ? 0 : E, scale: 1, y: 0 }); }
    map.decks.push({ x: hor ? mid : a.x, z: hor ? a.z : mid, rot: hor ? 0 : E, hx: L / 2 + 0.3, hz: 1.5, y: 0.28, arch: 0 }); if (n > 1) daises.push({ x: hor ? mid : a.x, z: hor ? a.z : mid }); rails.push({ x: hor ? mid : a.x, z: hor ? a.z : mid, hor, L: L - 2.4 });
  }; const rails: { x: number; z: number; hor: boolean; L: number }[] = [];
  for (let k = 1; k < pm.length; k++) { bridge(pm[k - 1]!, pm[k]!); line(M[k - 1]!, M[k]!); } bridge(pm[pm.length - 1]!, pe); line(last, end);
  // ── 碎坪：每座石坪斜角上散着两三块小坪，隔一步浅水，几步就能绕着打 ──
  const isles: Plat[] = []; [...pm, pe].forEach((p) => { for (const [a, b] of rng.shuffle([[-1, -1], [1, -1], [-1, 1], [1, 1]] as [number, number][]).slice(0, 3)) isles.push(plat(p.x + a * (p.hx + rng.range(3.6, 4.6)), p.z + b * (p.hz + rng.range(2.2, 3.4)), rng.range(1.9, 2.6), rng.range(1.7, 2.3), 1.6)); });
  // ── 莲径：两步一叶，叶间是能蹚的浅水，外头深不见底 ──
  const lotus = (a: { x: number; z: number }, b: { x: number; z: number }): PathPoint[] => { const L = hyp(b.x - a.x, b.z - a.z), n = Math.round(L / 2.5), out: PathPoint[] = []; for (let i = 0; i <= n; i++) { const t = i / n, u = Math.sin(t * Math.PI * 2) * 1.8, x = a.x + (b.x - a.x) * t - ((b.z - a.z) / L) * u, z = a.z + (b.z - a.z) * t + ((b.x - a.x) / L) * u; out.push({ x, z, w: 3 }); for (let r = -5; r <= 5; r++) for (let c = -5; c <= 5; c++) { const C = g.cx(x) + c, Z = g.cz(z) + r; if (g.inside(C, Z) && hyp(g.wx(C) - x, g.wz(Z) - z) < 2) g.walk[Z * g.cols + C] = 1; } if (dry[Math.round(z + D / 2) * map.hc + Math.round(x + W / 2)]) continue; map.pads.push({ id: map.pads.length + 1, x, z }); } return out; };
  const branches = sp.map((s) => lotus(s.from, s.p)); for (const [a, b] of rt.loops) branches.push(lotus(at(a), at(b)));
  finishGrid(map, s0.x, s0.z); for (const r of rails) for (const s of [-1]) g.stampBox(r.hor ? r.x : r.x + s * 1.47, r.hor ? r.z + s * 1.47 : r.z, 0, r.hor ? r.L / 2 : 0.13, r.hor ? 0.13 : r.L / 2);
  // ── 地形：坪面与桥同高，浅水没脚踝，再外沉入深水 ──
  map.shallow = new Uint8Array(map.hc * map.hr); for (let j = 0; j < map.hr; j++) for (let i = 0; i < map.hc; i++) { const k = j * map.hc + i, x = i - W / 2, z = j - D / 2, d = g.dist(x, z), on = !!dry[k]; map.heights[k] = on ? 0.27 + (fbm2(x * 0.3, z * 0.3, ns, 2) - 0.5) * 0.06 : d > -0.4 ? -0.4 : -0.4 - Math.min(2.4, (-d - 0.4) * 0.9); map.shallow[k] = on ? 0 : 1; const n = fbm2(x * 0.16, z * 0.16, ns + 7, 3); map.paint[k * 4] = on ? 255 : 0; map.paint[k * 4 + 1] = on ? Math.max(0, (n - 0.55) * 1200) : 0; map.paint[k * 4 + 3] = on ? Math.max(0, (0.5 - n) * 900) : 0; }
  for (const p of map.pads) { afloat('sunk_lotus', p.x, p.z, rng.next() * 6.28, rng.range(0.95, 1.15)); map.decks.push({ x: p.x, z: p.z, rot: 0, hx: 1.05, hz: 0, y: 0.06, arch: 0 }); }
  // 桥心一座发光莲台：踏过去脚下生风
  if (has('sunk_dais')) for (const d of daises) { afloat('sunk_dais', d.x, d.z); map.decks.push({ x: d.x, z: d.z, rot: 0, hx: 2, hz: 0, y: 0.3, arch: 0 }); map.pads.push({ id: map.pads.length + 1, x: d.x, z: d.z }); }
  map.spine = main; map.branches = branches.slice(0, sp.length); const m = map.markers;
  m.push({ id: 'start', kind: 'start', x: s0.x, z: s0.z, dir: Math.PI }, { id: 'end', kind: 'end', x: end.x, z: end.z + 1, dir: Math.PI }, { id: 'exit', kind: 'exit', x: end.x + 6.4, z: end.z - 5, dir: 0 }); if (def.waypoint) m.push({ id: 'waypoint', kind: 'waypoint', x: s0.x + 4.6, z: s0.z - 1, dir: 0 });
  const c = pm[Math.round(M.length / 2)]!; m.push({ id: 'lm0', kind: 'landmark', x: c.x, z: c.z + 1, dir: 0 }); for (const [k, i] of [Math.max(1, Math.round(M.length * 0.3)), Math.min(M.length - 1, Math.round(M.length * 0.8))].entries()) m.push({ id: `cp${k}`, kind: 'checkpoint', x: pm[i]!.x + 4, z: pm[i]!.z + 3, dir: 0 }); sp.forEach((s, k) => m.push({ id: `br${k}`, kind: 'branch', x: s.p.x, z: s.p.z, dir: 0 }));
  // ── 楼阁压坪北沿，月窗墙隔东西，近水处漂莲灯 ──
  put('sunk_gate', s0.x, s0.z - pm[0]!.hz - 1.6, 0); for (const a of [-1, 0, 1]) put('sunk_tower', end.x + a * 9.4, end.z - 11 - (a ? 0 : 1), 0, a ? 0.9 : 1.15); put('sunk_bell', c.x, c.z - 5.8, 0);
  pm.forEach((p, k) => { const busy = (sx: number, sz: number): boolean => [pm[k - 1], pm[k + 1] ?? pe].some((q) => q && (sx ? Math.sign(Math.round((q.x - p.x) / 9)) === sx : Math.sign(Math.round((q.z - p.z) / 9)) === sz)) || sp.some((s) => s.from === M[k] && (sx ? Math.sign(Math.round((s.p.x - p.x) / 9)) === sx : Math.sign(Math.round((s.p.z - p.z) / 9)) === sz));
    if (k && p !== c && !busy(0, -1)) put('sunk_tower', p.x + rng.range(-3, 3), p.z - p.hz - 1.2, 0, rng.range(0.85, 1)); for (const s of [-1, 1]) if (!busy(s, 0) && rng.chance(0.92)) put('sunk_moonwall', p.x + s * (p.hx - 0.4), p.z - 2, E);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { const x = p.x + a * (p.hx - 1), z = p.z + b * (p.hz - 1); if (m.some((o) => hyp(o.x - x, o.z - z) < 3)) continue; if (rng.chance(0.75)) put('stone_lantern_lit', x, z, 0, 0.9); else if (rng.chance(0.5)) put('jar', x, z); }
    // 水下还在宴客：红灯笼串从坪这头挂到那头，酒桌没撤
    if (k % 2 === (p === c ? k % 2 : 1)) put('town_lantern_string', p.x, p.z + p.hz * 0.45, 0, 1); if (k && rng.chance(0.75)) { const s = (rng.chance(0.5) ? 1 : -1); put('town_table_set', p.x + s * p.hx * 0.55, p.z - p.hz * 0.3, rng.range(-0.4, 0.4)); }
    for (let i = 0; i < 5; i++) { const a = rng.next() * 6.28, q = g.nearest(p.x + Math.sin(a) * (p.hx + 2), p.z + Math.cos(a) * (p.hz + 2), 0.9, 3); if (q && map.water(q.x, q.z) && !map.pads.some((o) => hyp(o.x - q.x, o.z - q.z) < 2.4)) afloat('lotus_lamp', q.x, q.z, a); } });
  for (const [a, b] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]] as const) put('stone_lantern_lit', end.x + a * 8.2, end.z + b * 7.4);
  // 小坪上各有一景：北侧立月窗墙，南侧只放矮的灯与酒坛
  const spot = (x: number, z: number, r: number): boolean => m.every((o) => hyp(o.x - x, o.z - z) > r) && !map.pads.some((o) => hyp(o.x - x, o.z - z) < r) && !map.decks.some((o) => Math.abs(o.x - x) < (o.rot ? o.hz : o.hx) + r && Math.abs(o.z - z) < (o.rot ? o.hx : o.hz || o.hx) + r);
  isles.forEach((p, k) => { const main = pm.concat(pe).reduce((a, b) => (hyp(a.x - p.x, a.z - p.z) < hyp(b.x - p.x, b.z - p.z) ? a : b)), n = p.z < main.z; if (n && k % 3 && spot(p.x, p.z - p.hz + 0.2, 2.4)) put('sunk_moonwall', p.x, p.z - p.hz + 0.2, 0, 0.9); else if (spot(p.x, p.z, 1.4)) put('stone_lantern_lit', p.x + (p.x > main.x ? 0.9 : -0.9), p.z, 0, 0.9); if (rng.chance(0.4) && spot(p.x, p.z + 0.6, 1.4)) put('jar', p.x + rng.range(-0.8, 0.8), p.z + 0.5); });
  // 水街：桥与坪的两旁贴着半沉的楼，窗里还亮着；只落在走不到的深水里
  const house = (x: number, z: number, s: number): void => { for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (g.dist(x + a * s, z + b * 0.85 * s) > -0.3) return; if (map.props.some((o) => o.def === 'sunk_tower' && Math.abs(o.x - x) < 8.4 && Math.abs(o.z - z) < 7.4)) return; put('sunk_tower', x, z, 0, s, false); };
  for (const r of rails) { if (r.hor) for (const t of [-0.25, 0.25]) house(r.x + r.L * t, r.z - 7.7, 0.9); else for (const s of [-1, 1]) for (const t of [-0.32, 0.3]) house(r.x + (s > 0 ? 13 : -8.3), r.z + r.L * t, 0.9); } [...pm, ...sp.map((s) => s.p)].forEach((p) => { for (const o of [6.3, 7.6]) house(p.x, p.z - p.hz - o, 0.95); for (const s of [-1, 1]) for (const b of [1, -3, -7]) for (const o of [7.3, 8.8]) house(p.x + s * (p.hx + o), p.z + b, 0.9); });
  // 深水里的莲与半沉的楼：近岸密、远处疏
  for (let i = 0; i < 1500; i++) { const x = rng.range(-W / 2 + 3, W / 2 - 3), z = rng.range(-D / 2 + 3, D / 2 - 3), d = g.dist(x, z); if (d < -12 || (d > -0.8 && (!map.water(x, z) || d > 2.4 || rng.chance(0.45) || !spot(x, z, 1.5)))) continue; if (d < -7 && rng.chance(0.1) && [3, 6, 9].every((k) => g.dist(x, z - k) < -1) && !map.props.some((o) => o.def === 'sunk_tower' && hyp(o.x - x, o.z - z) < 12)) put('sunk_tower', x, z, rng.pick([0, E, -E]), 0.85, false); else afloat(d > -5 && rng.chance(0.4) ? 'sunk_lotus' : 'vale_lotus', x, z, rng.next() * 6.28, rng.range(0.7, 1.3)); }
  placeRewards(map, [main, ...branches.slice(0, sp.length)], rng, sp.map((s) => ({ x: s.p.x, z: s.p.z }))); scatterProps(map, def.props.filter((r) => has(r.prop)), rng); placePacks(map, [main, ...branches.slice(0, sp.length)], rng);
  // 锦鲤只在水里等人
  for (const p of map.packs) { if (!DB.packs.get(p.pack)?.members.some((k) => k.monster === 'koi_spirit') || map.water(p.x, p.z)) continue; let bx = 0, bz = 0, bd = 16; for (let x = -15; x <= 15; x++) for (let z = -15; z <= 15; z++) { const d = hyp(x, z); if (d < bd && map.water(p.x + x, p.z + z) && g.dist(p.x + x, p.z + z) > 1.3) { bd = d; bx = x; bz = z; } } p.x += bx; p.z += bz; }
  return map;
};
export default gen;
