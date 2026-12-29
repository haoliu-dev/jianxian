import { Rng } from '../../core/rng';
import { hyp } from '../../core/math';
import { DB } from '../../data/registry';
import { AreaMap, type Generator } from '../map';
import { addProp, carve, finishGrid, paintTerrain, placePacks, placeRewards, scatterProps, shapeTerrain, spline, type PathPoint } from '../build';

/**
 * 雪岭：一条仙道串起几处冻湖雪坪，北面靠崖、南面临空。每处雪坪中间一片能踩裂的冰，仙人石像与坠宫各镇一处。
 * params: fields 雪坪数；width 道宽；pockets 岔谷数；ice 每坪冰面数
 */
const gen: Generator = (def, seed) => {
  const rng = new Rng(`${def.id}:${seed}`), [W, D] = def.layout.size, map = new AreaMap(def, seed, W, D), g = map.grid, P = def.layout.params ?? {}, ns = rng.int(1, 1e6);
  const nF = Number(P.fields ?? 6), w = Number(P.width ?? 5.2), flip = rng.chance(0.5) ? 1 : -1, z0 = D / 2 - 24, z1 = -D / 2 + 30;
  const F: PathPoint[] = Array.from({ length: nF }, (_, k) => ({ x: k === 0 ? rng.range(-6, 6) : (k % 2 ? 1 : -1) * flip * rng.range(0.17, 0.27) * W, z: z0 + ((z1 - z0) * k) / (nF - 1) + (k % (nF - 1) ? rng.range(-3, 3) : 0), w: k === 0 ? 10 : k === nF - 1 ? 15 : rng.range(11, 13.5) }));
  const ctrl: PathPoint[] = []; F.forEach((p, k) => { ctrl.push({ x: p.x, z: p.z, w }); const q = F[k + 1]; if (q) ctrl.push({ x: (p.x + q.x) / 2 + rng.range(-3, 3), z: (p.z + q.z) / 2 + rng.range(-4, 4), w }); }); const main = spline(ctrl);
  for (const p of main) carve(map, p.x, p.z, p.w, ns, 0.22); F.forEach((p, k) => carve(map, p.x, p.z, p.w, ns + k, 0.2));
  // 岔谷：往坪外侧拐，尽头一小块雪窝
  const pockets: PathPoint[][] = []; for (let k = 1; k < nF - 1 && pockets.length < Number(P.pockets ?? 3); k++) { const p = F[k]!, s = Math.sign(p.x) || 1, x = p.x + s * rng.range(24, 28), z = p.z + rng.range(-7, 5); if (Math.abs(x) > W / 2 - 15) continue; const l = spline([{ x: p.x, z: p.z, w: 4.2 }, { x: (p.x + x) / 2, z: (p.z + z) / 2 + rng.range(-3, 3), w: 4 }, { x, z, w: 5 }]); for (const q of l) carve(map, q.x, q.z, q.w, ns, 0.2); carve(map, x, z, 8.4, ns + 9, 0.2); pockets.push(l); }
  // 东西相邻的坪之间一条近道
  const s0 = F[0]!, e = F[nF - 1]!; finishGrid(map, s0.x, s0.z); shapeTerrain(map, ns); paintTerrain(map, ns, [main, ...pockets], 0.5); for (let i = 1; i < map.paint.length; i += 4) map.paint[i] = 0;
  map.spine = main; map.branches = pockets; const m = map.markers, mid = F[Math.floor((nF - 1) / 2)]!;
  m.push({ id: 'start', kind: 'start', x: s0.x, z: s0.z + 3, dir: Math.PI }, { id: 'end', kind: 'end', x: e.x, z: e.z + 1, dir: Math.PI }, { id: 'exit', kind: 'exit', x: e.x + 6.5, z: e.z - 9, dir: 0 }, { id: 'lm0', kind: 'landmark', x: mid.x, z: mid.z + 3, dir: 0 }); if (def.waypoint) m.push({ id: 'waypoint', kind: 'waypoint', x: s0.x + 4.6, z: s0.z + 1, dir: 0 });
  for (const [i, k] of [Math.floor(nF * 0.4), nF - 2].entries()) m.push({ id: 'cp' + i, kind: 'checkpoint', x: F[k]!.x - 5, z: F[k]!.z + 5, dir: 0 }); pockets.forEach((l, k) => { const q = l[l.length - 1]!; m.push({ id: 'br' + k, kind: 'branch', x: q.x, z: q.z, dir: 0 }); });
  const has = (id: string): boolean => DB.props.has(id), free = (x: number, z: number, r: number): boolean => !m.some((k) => hyp(k.x - x, k.z - z) < r) && !map.hazards.some((h) => hyp(h.x - x, h.z - z) < h.r + r - 0.6), put = (id: string, x: number, z: number, r = 0, s = 1, solid = true): boolean => { if (!has(id) || !free(x, z, 2.8)) return false; addProp(map, id, x, z, r, s, solid); return true; };
  // ── 冰面：围着坪心排开，道心留一条实地 ──
  F.forEach((p, k) => { if (!k) return; const n = Number(P.ice ?? 4) + (k === nF - 1 ? 1 : 0), a0 = rng.range(0, 6.28); for (let i = 0; i < n; i++) for (let t = 0; t < 12; t++) { const a = a0 + (i / n) * 6.28 + rng.range(-0.4, 0.4), R = p.w * rng.range(0.38, 0.62), x = p.x + Math.sin(a) * R, z = p.z + Math.cos(a) * R, r = 2.1 * rng.range(1.05, 1.4); if (g.dist(x, z) < r * 0.8 || m.some((q) => hyp(q.x - x, q.z - z) < r + 1.4) || map.hazards.some((h) => hyp(h.x - x, h.z - z) < h.r + r + 0.5)) continue; map.hazards.push({ id: map.hazards.length + 1, kind: 'ice', x, z, r, rot: rng.next() * 6.28, st: 0, t: 0, load: 0 }); break; } });
  for (const h of map.hazards) { const y = map.height(h.x, h.z), R = Math.ceil(h.r + 1); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const c = Math.round(h.x + W / 2) + i, r = Math.round(h.z + D / 2) + j; if (c < 0 || r < 0 || c >= map.hc || r >= map.hr || hyp(c - W / 2 - h.x, r - D / 2 - h.z) > h.r + 0.7) continue; map.heights[r * map.hc + c] = y; } }
  // ── 地标：石首、石手、坠宫各镇一坪的北侧 ──
  const L = rng.shuffle(['snow_head', 'snow_hand', 'snow_palace']); F.forEach((p, k) => { if (!k) return; const id = k === nF - 1 ? 'snow_palace' : L[(k - 1) % 3]!; for (let t = 0; t < 20; t++) { const x = p.x + rng.range(-0.4, 0.4) * p.w, z = p.z - p.w * rng.range(0.72, 0.95); if (free(x, z, 5) && put(id, x, z, rng.range(-0.35, 0.35), 1)) break; } for (let t = 0, n = 0; t < 30 && n < 4; t++) { const a = rng.next() * 6.28, x = p.x + Math.sin(a) * p.w * 0.72, z = p.z + Math.cos(a) * p.w * 0.72; if (g.dist(x, z) > 1.2 && free(x, z, 4.4) && !map.props.some((q) => hyp(q.x - x, q.z - z) < 5.5) && put(n < 2 ? 'snow_pillar' : 'snow_rock', x, z, rng.next() * 6.28)) n++; } });
  // ── 北缘雪崖：一段接一段贴着边走 ──
  if (has('snow_cliff')) for (let x = -W / 2 + 6; x < W / 2 - 6; x += 7) for (let z = -D / 2 + 6; z < D / 2 - 6; z += 0.5) { if (!(g.dist(x, z) > 0.2 && g.dist(x, z - 0.5) <= 0.2)) continue; const nx = g.dist(x + 2, z - 0.4) - g.dist(x - 2, z - 0.4), nz = g.dist(x, z + 0.9) - g.dist(x, z - 1.8), r = Math.atan2(nx, Math.max(0.01, nz)); if (nz < 0.8 || Math.abs(r) > 1 || !free(x, z, 3.4) || map.props.some((q) => q.def === 'snow_palace' && hyp(q.x - x, q.z - z) < 8)) continue; map.props.push({ id: map.props.length + 1, def: 'snow_cliff', x: x - Math.sin(r) * 1.4, z: z - Math.cos(r) * 1.4, rot: r, scale: rng.range(0.95, 1.2), y: map.height(x, z + 1) - 0.3 }); }
  // ── 雪松：崖上成林，南沿只留矮的 ──
  for (let i = 0; i < 2600; i++) { const x = rng.range(-W / 2 + 4, W / 2 - 4), z = rng.range(-D / 2 + 4, D / 2 - 4), d = g.dist(x, z); if (d > -0.4 || d < -9) continue; const south = [2, 4, 6].some((k) => g.dist(x, z - k) > 0.3); if (south && (d < -2.4 || !rng.chance(0.22))) continue; if (map.props.some((q) => /^snow_(pine|head|hand|palace)/.test(q.def) && hyp(q.x - x, q.z - z) < (/palace|head/.test(q.def) ? 5.5 : 2.6))) continue; addProp(map, south || rng.chance(0.4) ? 'snow_pine_b' : 'snow_pine', x, z, rng.next() * 6.28, rng.range(0.8, 1.15), false); }
  for (let i = 0; i < 900; i++) { const x = rng.range(-W / 2 + 4, W / 2 - 4), z = rng.range(-D / 2 + 4, D / 2 - 4), d = g.dist(x, z); if (d < -0.5 || d > 1.8 || !free(x, z, 3) || map.props.some((q) => q.def === 'snow_rock' && hyp(q.x - x, q.z - z) < 4.5)) continue; put('snow_rock', x, z, rng.next() * 6.28, rng.range(0.6, 1.1)); }
  placeRewards(map, [main, ...pockets], rng, pockets.map((l) => l[l.length - 1]!)); scatterProps(map, def.props.filter((r) => has(r.prop)), rng); placePacks(map, [main, ...pockets], rng); return map;
};
export default gen;
