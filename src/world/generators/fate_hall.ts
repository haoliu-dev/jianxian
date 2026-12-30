import { Rng } from '../../core/rng';
import { hyp } from '../../core/math';
import { DB } from '../../data/registry';
import { AreaMap, type Generator } from '../map';
import { addProp, carveBox, finishGrid, placePacks, placeRewards, type PathPoint } from '../build';
import { route, type Cell } from '../lattice';

const C = 4, U = 28, E = Math.PI / 2;
/**
 * 司命殿：四米一格的方正大殿，命簿架当墙，横平竖直，左右对称。每殿一盏熄灯、两条垂天金锁。
 * params: gx,gz；nodes 主殿数；sides 偏殿；loops
 */
const gen: Generator = (def, seed) => {
  const rng = new Rng(`${def.id}:${seed}`), P = def.layout.params ?? {}, gx = Number(P.gx ?? 3), gz = Number(P.gz ?? 3), W = gx * U + 40, D = gz * U + 92, map = new AreaMap(def, seed, W, D), g = map.grid, ns = rng.int(1, 1e6), rt = route(rng, gx, gz, Number(P.nodes ?? 6), Number(P.sides ?? 2), Number(P.loops ?? 1));
  const at = (c: Cell): { x: number; z: number } => ({ x: (c.i - (gx - 1) / 2) * U, z: (c.j - (gz - 1) / 2) * U + 24 }), cell = new Set<string>(), K = (i: number, j: number): string => i + ',' + j; let zc = 0; { const p = at(rt.main[0]!); zc = p.z; } const x0 = at(rt.main[0]!).x;
  /** 以格为单位铺地：中心 (x,z)，半宽 a 格、半深 b 格。 */
  const lay = (x: number, z: number, a: number, b: number): void => { const ci = Math.round((x - x0) / C), cj = Math.round((z - zc) / C); for (let i = -a; i <= a; i++) for (let j = -b; j <= b; j++) cell.add(K(ci + i, cj + j)); };
  const M = rt.main.map(at), S = rt.side.map((s) => ({ from: M[s.at]!, ...at(s.cell) })); M.forEach((p) => lay(p.x, p.z, 2, 2)); S.forEach((p) => lay(p.x, p.z, 1, 2));
  const pass = (a: { x: number; z: number }, b: { x: number; z: number }, w: number): void => { const n = Math.round(hyp(b.x - a.x, b.z - a.z) / C), hor = Math.abs(b.x - a.x) > 1; for (let i = 0; i <= n; i++) lay(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, hor ? 0 : w, hor ? w : 0); };
  for (let k = 1; k < M.length; k++) pass(M[k - 1]!, M[k]!, 1); for (const s of S) pass(s.from, s, 0); for (const [a, b] of rt.loops) pass(at(a), at(b), 0);
  const last = M[M.length - 1]!, end = { x: last.x, z: last.z - 9 * C }; pass(last, end, 1); lay(end.x, end.z, 4, 4);
  const X = (i: number): number => x0 + i * C, Z = (j: number): number => zc + j * C, cells = [...cell].map((s) => s.split(',').map(Number) as [number, number]); for (const [i, j] of cells) carveBox(map, X(i) - 2.05, Z(j) - 2.05, X(i) + 2.05, Z(j) + 2.05);
  const s0 = M[0]!; finishGrid(map, s0.x, s0.z); map.heights.fill(0); for (let j = 0; j < map.hr; j++) for (let i = 0; i < map.hc; i++) map.paint[(j * map.hc + i) * 4 + 3] = (i * 7 + j * 13 + ns) % 5 ? 0 : 60;
  const main: PathPoint[] = [], line = (a: { x: number; z: number }, b: { x: number; z: number }): void => { const n = Math.ceil(hyp(b.x - a.x, b.z - a.z) / 1.6); for (let i = 0; i <= n; i++) main.push({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n, w: 6 }); }; for (let k = 1; k < M.length; k++) line(M[k - 1]!, M[k]!); line(last, end); map.spine = main;
  map.branches = S.map((s) => { const o: PathPoint[] = [], n = 14; for (let i = 0; i <= n; i++) o.push({ x: s.from.x + ((s.x - s.from.x) * i) / n, z: s.from.z + ((s.z - s.from.z) * i) / n, w: 4 }); return o; });
  const m = map.markers, mid = M[Math.floor((M.length - 1) / 2)]!; m.push({ id: 'start', kind: 'start', x: s0.x, z: s0.z + 4, dir: Math.PI }, { id: 'boss', kind: 'boss', x: end.x, z: end.z, dir: 0 }, { id: 'end', kind: 'end', x: end.x, z: end.z + 12, dir: Math.PI }, { id: 'lm0', kind: 'landmark', x: mid.x, z: mid.z + 1, dir: 0 }); if (def.waypoint) m.push({ id: 'waypoint', kind: 'waypoint', x: s0.x + 5, z: s0.z + 5, dir: 0 });
  for (const [k, p] of [M[Math.round(M.length * 0.45)]!, last].entries()) m.push({ id: 'cp' + k, kind: 'checkpoint', x: p.x - 6, z: p.z + 5.5, dir: 0 }); S.forEach((s, k) => m.push({ id: 'br' + k, kind: 'branch', x: s.x, z: s.z, dir: 0 }));
  // ── 月白石道：从入殿一直铺到星盘，岔路窄一半 ──
  const strip = (l: PathPoint[], w: number): void => { for (const p of l) for (let j = Math.floor(p.z + D / 2 - w); j <= p.z + D / 2 + w + 1; j++) for (let i = Math.floor(p.x + W / 2 - w); i <= p.x + W / 2 + w + 1; i++) { if (i < 0 || j < 0 || i >= map.hc || j >= map.hr) continue; const v = Math.min(1, Math.max(0, w + 0.5 - Math.max(Math.abs(i - W / 2 - p.x), Math.abs(j - D / 2 - p.z)))) * 255, k = (j * map.hc + i) * 4; if (v > map.paint[k]!) map.paint[k] = v; } }; strip(main, 2.1); for (const b of map.branches) strip(b, 1.1);
  // ── 命簿架围成墙：远侧三面高架，近侧矮阶栏 ──
  const has = (id: string): boolean => DB.props.has(id), put = (id: string, x: number, z: number, r = 0, s = 1): boolean => { if (!has(id) || m.some((k) => k.kind !== 'boss' && hyp(k.x - x, k.z - z) < 2.2)) return false; addProp(map, id, x, z, r, s); return true; }, wall = (id: string, x: number, z: number, r: number): void => { if (has(id)) addProp(map, id, x, z, r); };
  for (const [i, j] of cells) { if (!cell.has(K(i, j - 1))) wall('fate_shelf', X(i), Z(j) - 2.2, 0); if (!cell.has(K(i - 1, j))) wall('fate_shelf', X(i) - 2.2, Z(j), E); if (!cell.has(K(i + 1, j))) wall('fate_shelf', X(i) + 2.2, Z(j), -E); if (!cell.has(K(i, j + 1))) wall('fate_shelf_low', X(i), Z(j) + 2.2, Math.PI); }
  // ── 殿中：四柱、双锁、一灯；左右对称 ──
  const lamp = (x: number, z: number): void => { m.push({ id: 'lamp' + m.length, kind: 'lamp', x, z, dir: 0 }); };
  M.forEach((p, k) => { for (const a of [-1, 1]) put('fate_column', p.x + a * 7.6, p.z - 7.6); /* 柱只立远侧：近侧的柱头会糊住半个屏幕 */ if (k) for (const a of [-1, 1]) put('fate_chain', p.x + a * 4.4, p.z + (k % 2 ? -4.2 : 3), k); if (k) lamp(p.x + (k % 2 ? 2.6 : -2.6), p.z - 8); if (k) for (const a of [-1, 1]) for (const b of [-1, 0, 1]) if (!cell.has(K(Math.round((p.x - x0) / C) + a * 3, Math.round((p.z - zc) / C)))) put('fate_shelf_low', p.x + a * 7.4, p.z + b * 3.6 + 0.4, -a * E); if (k % 2 === 0) put('fate_well', p.x - (k ? 0 : 6), p.z - (k ? 5.6 : 5)); }); S.forEach((s) => { lamp(s.x, s.z - 7); for (const a of [-1, 1]) put('fate_chain', s.x + a * 3.6, s.z + 3, a); });
  // ── 长廊：贴墙一步一柱，中间净宽八米不动 ──
  for (let k = 1; k <= M.length; k++) { const a = M[k - 1]!, b = M[k] ?? end, vert = Math.abs(b.x - a.x) < 1, L = vert ? Math.abs(b.z - a.z) : Math.abs(b.x - a.x), s = vert ? Math.sign(b.z - a.z) : Math.sign(b.x - a.x); for (let t = 11.5; t < L - (k === M.length ? 18.5 : 11); t += 6) for (const q of vert ? [-1, 1] : [-1]) { const x = vert ? a.x + q * 5.2 : a.x + s * t, z = vert ? a.z + s * t : a.z - 5.2; if (g.dist(x, z) > 0.3 && g.dist(x, z) < 1.8) put('fate_column', x, z); } }
  // ── 终殿：日蚀星盘铺在脚下，空座在北，八柱四锁 ──
  if (has('fate_dial')) { map.props.push({ id: map.props.length + 1, def: 'fate_dial', x: end.x, z: end.z, rot: 0, scale: 1.45, y: 0 }); map.decks.push({ x: end.x, z: end.z, rot: 0, hx: 8.8, hz: 0, y: 0.15, arch: 0 }); } wall('fate_throne', end.x, end.z - 14.6, 0); for (const a of [-1, 1]) { for (const b of [-1, 0]) put('fate_column', end.x + a * 15.4, end.z + b * 11); for (const b of [-1, 1]) put('fate_chain', end.x + a * 11.4, end.z + b * 8.4, a * b); lamp(end.x + a * 6.6, end.z - 14.4); }
  placeRewards(map, [main.slice(0, Math.floor(main.length * 0.8)), ...map.branches], rng, S); placePacks(map, [main.slice(0, Math.floor(main.length * 0.82)), ...map.branches], rng); map.packs = map.packs.filter((p) => hyp(p.x - end.x, p.z - end.z) > 22);
  for (let i = 0; i < 46; i++) { const p = rng.pick(main); map.decals.push({ id: 'stain', x: p.x + rng.range(-7, 7), z: p.z + rng.range(-7, 7), rot: rng.next() * 6.28, scale: rng.range(0.8, 2) }); } return map;
};
export default gen;
