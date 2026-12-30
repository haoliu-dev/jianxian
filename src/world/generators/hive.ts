import { Rng } from '../../core/rng';
import { fbm2, hyp, smooth } from '../../core/math';
import { DB } from '../../data/registry';
import { AreaMap, type Generator } from '../map';
import { addProp, carve, finishGrid, paintTerrain, placePacks, placeRewards, scatterProps, shapeTerrain, spline, type PathPoint } from '../build';
import { route, type Cell } from '../lattice';

const U = 33;
/**
 * 巢室：圆滚滚的室由弯曲的肉隧道串起来，没有一堵直墙。
 * 每室都有几盏油灯和几团卵囊：卵囊走近会孵，灯打翻能烧——先打哪个，由你。
 * params: gx,gz；nodes 主室；sides 育卵室；loops；arena 首领场半径
 */
const gen: Generator = (def, seed) => {
  const rng = new Rng(`${def.id}:${seed}`), P = def.layout.params ?? {}, gx = Number(P.gx ?? 3), gz = Number(P.gz ?? 4), W = gx * U + 44, D = gz * U + 78, map = new AreaMap(def, seed, W, D), g = map.grid, ns = rng.int(1, 1e6), rt = route(rng, gx, gz, Number(P.nodes ?? 7), Number(P.sides ?? 4), Number(P.loops ?? 2)), A = Number(P.arena ?? 18);
  const jit = new Map<number, PathPoint>(), at = (c: Cell): PathPoint => { const k = c.i * 64 + c.j; let v = jit.get(k); if (!v) jit.set(k, (v = { x: (c.i - (gx - 1) / 2) * U + (c.j % 2 ? 6 : -6) + rng.range(-2.5, 2.5), z: (c.j - (gz - 1) / 2) * U + 18 + rng.range(-3, 3), w: rng.range(8.2, 10.4) })); return v; };
  const tunnel = (a: PathPoint, b: PathPoint, w: number): PathPoint[] => { const L = hyp(b.x - a.x, b.z - a.z) || 1, k = rng.range(3.5, 7) * (rng.chance(0.5) ? 1 : -1), nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L; const l = spline([{ x: a.x, z: a.z, w: 5 }, { x: a.x + (b.x - a.x) * 0.35 + nx * k, z: a.z + (b.z - a.z) * 0.35 + nz * k, w }, { x: a.x + (b.x - a.x) * 0.65 + nx * k * 0.6, z: a.z + (b.z - a.z) * 0.65 + nz * k * 0.6, w }, { x: b.x, z: b.z, w: 5 }]); for (const p of l) carve(map, p.x, p.z, Math.min(p.w, w), ns, 0.2); return l; };
  const rooms = rt.main.map(at); rooms.forEach((r, k) => carve(map, r.x, r.z, r.w, ns + k, 0.22)); const main: PathPoint[] = []; for (let k = 1; k < rooms.length; k++) main.push(...tunnel(rooms[k - 1]!, rooms[k]!, 5.1)); const lr = rooms[rooms.length - 1]!, end: PathPoint = { x: lr.x * 0.55, z: lr.z - A - 17, w: A }; main.push(...tunnel(lr, end, 5.1)); carve(map, end.x, end.z, A, ns, 0.04);
  const sides = rt.side.map((s) => { const b = at(s.cell); b.w = 6.6; carve(map, b.x, b.z, b.w, ns + 9, 0.25); return { b, l: tunnel(at(s.from), b, 3.1) }; }), loops = rt.loops.map(([a, b]) => tunnel(at(a), at(b), 3.2));
  const s0 = rooms[0]!; finishGrid(map, s0.x, s0.z); shapeTerrain(map, ns);
  // 洞壁外是抬起的岩台：北侧齐壁高，南侧只抬半人高，不挡镜头；祭池周围压平
  for (let j = 0; j < map.hr; j++) for (let i = 0; i < map.hc; i++) { const x = i - W / 2, z = j - D / 2, d = g.dist(x, z), k = j * map.hc + i; if (d < 0) { const n = smooth(-1, 1.6, g.dist(x, z + 1.5) - g.dist(x, z - 1.5) + 0.6); map.heights[k]! += smooth(0.7, 2.6, -d) * (0.5 + 1.9 * n) * (0.8 + fbm2(x * 0.15, z * 0.15, ns + 8, 2) * 0.5); } else { const q = hyp(x - end.x, z - end.z); map.heights[k] = map.heights[k]! * smooth(A * 0.85, A, q); } }
  paintTerrain(map, ns, [main, ...sides.map((s) => s.l)], 0.5);
  // 菌毯：室内厚、隧道薄；首领场留干净
  for (let j = 0; j < map.hr; j++) for (let i = 0; i < map.hc; i++) { const x = i - W / 2, z = j - D / 2, k = (j * map.hc + i) * 4; let r = 0; for (const q of [...rooms, ...sides.map((s) => s.b)]) r = Math.max(r, 1 - smooth(q.w * 0.55, q.w * 1.25, hyp(x - q.x, z - q.z) + (fbm2(x * 0.2, z * 0.2, ns + 3, 2) - 0.5) * 6)); const v = fbm2(x * 0.12, z * 0.12, ns + 6, 3); map.paint[k + 1] = smooth(0.52, 0.66, v + r * 0.08) * 210 * smooth(A - 3, A + 1, hyp(x - end.x, z - end.z)); }
  map.spine = main; map.branches = sides.map((s) => s.l); const m = map.markers, mid = rooms[Math.round((rooms.length - 1) / 2)]!;
  m.push({ id: 'start', kind: 'start', x: s0.x, z: s0.z + 2, dir: Math.PI }, { id: 'end', kind: 'end', x: end.x, z: end.z + A - 4, dir: Math.PI }, { id: 'boss', kind: 'boss', x: end.x, z: end.z, dir: 0 }, { id: 'exit', kind: 'exit', x: end.x + A * 0.62, z: end.z - A * 0.62, dir: 0 }, { id: 'lm0', kind: 'landmark', x: mid.x, z: mid.z, dir: 0 }); if (def.waypoint) m.push({ id: 'waypoint', kind: 'waypoint', x: s0.x + 4.4, z: s0.z - 1, dir: 0 });
  m.push({ id: 'cp0', kind: 'checkpoint', x: lr.x + 3.4, z: lr.z + 2, dir: 0 }); { const q = rooms[Math.round(rooms.length * 0.45)]!; if (q !== lr) m.push({ id: 'cp1', kind: 'checkpoint', x: q.x - 4, z: q.z + 3, dir: 0 }); } sides.forEach((s, k) => m.push({ id: `br${k}`, kind: 'branch', x: s.b.x, z: s.b.z, dir: 0 }));
  const has = (id: string): boolean => DB.props.has(id), put = (id: string, x: number, z: number, r = 0, s = 1, solid = true): boolean => { if (!has(id) || m.some((k) => hyp(k.x - x, k.z - z) < 2.8) || (id.startsWith('hive_eggs') && map.props.some((k) => k.def === 'hive_eggs' && hyp(k.x - x, k.z - z) < 4)) || (id === 'oil_lantern' && map.props.some((k) => (k.def === id && hyp(k.x - x, k.z - z) < 7.5) || (k.def === 'hive_mushroom' && hyp(k.x - x, k.z - z) < 2.4)))) return false; addProp(map, id, x, z, r, s, solid); return true; };
  // ── 巢壁：沿整圈边界首尾相接。北、东、西立高壁，镜头一侧(南)只砌矮壁 ──
  const seg: { x: number; z: number }[] = []; for (let z = -D / 2 + 5; z < D / 2 - 5; z += 0.5) for (let x = -W / 2 + 5; x < W / 2 - 5; x += 0.5) {
    const d = g.dist(x, z); if (d > 0.1 || d < -0.55 || seg.some((o) => hyp(o.x - x, o.z - z) < 3.1)) continue; let nx = 0, nz = 0; for (let a = 0; a < 16; a++) { const q = g.dist(x + Math.sin(a * 0.3927) * 1.8, z + Math.cos(a * 0.3927) * 1.8); nx += Math.sin(a * 0.3927) * q; nz += Math.cos(a * 0.3927) * q; } const l = hyp(nx, nz); if (l < 0.6) continue; nx /= l; nz /= l;
    if (hyp(x - end.x, z - end.z + A) < 6) continue; seg.push({ x, z }); const low = nz < 0.12, id = low ? 'hive_wall_low' : 'hive_wall', o = low ? 0.55 : 0.7; if (has(id)) map.props.push({ id: map.props.length + 1, def: id, x: x - nx * o, z: z - nz * o, rot: low ? Math.atan2(-nx, -nz) : Math.atan2(nx, nz), scale: rng.range(1, 1.14), y: Math.min(map.height(x, z), map.height(x + nx, z + nz)) - 0.12 });
  }
  // ── 壁后不是黑的：菌毯一路铺上去，巨伞、菌簇、毒潭挤满岩台 ──
  for (let z = -D / 2 + 3; z < D / 2 - 3; z += 2.5) for (let x = -W / 2 + 3; x < W / 2 - 3; x += 2.5) {
    const px = x + rng.range(-1, 1), pz = z + rng.range(-1, 1), d = g.dist(px, pz); if (d > -1.5 || d < -13 || hyp(px - end.x, pz - end.z + A) < 5) continue; const near = [2, 3.6, 5].some((k) => g.dist(px, pz - k) > 0), q = rng.next();
    if (q < 0.4) { if (has('hive_mushroom')) addProp(map, 'hive_mushroom', px, pz, rng.next() * 6.28, near ? rng.range(0.35, 0.55) : rng.range(0.8, 1.5), false); } else if (q < 0.78) { if (has('hive_shrooms')) addProp(map, 'hive_shrooms', px, pz, rng.next() * 6.28, rng.range(0.9, 1.7), false); } else if (q < 0.83 && d < -2.6 && has('hive_pool')) addProp(map, 'hive_pool', px, pz, rng.next() * 6.28, rng.range(0.7, 1.1), false);
  }
  // ── 室内：北半圈巨菌照明，南半圈矮菌；油灯靠中、卵囊靠边，两者挨着，火才有用 ──
  [...rooms, ...sides.map((s) => s.b)].forEach((r, k) => {
    for (let i = 0; i < 12; i++) { const a = Math.PI + (i / 11 - 0.5) * 4.2 + rng.range(-0.2, 0.2), q = g.nearest(r.x + Math.sin(a) * (r.w + 1), r.z + Math.cos(a) * (r.w + 1), 0.4, 5); if (q) { if (i % 3 === 1) put('hive_mushroom', q.x, q.z, a, rng.range(0.75, 1.05)); else put('hive_shrooms', q.x, q.z, a, rng.range(0.9, 1.3), false); } }
    for (let i = 0; i < 4; i++) { const a = rng.range(-1.4, 1.4), q = g.nearest(r.x + Math.sin(a) * r.w, r.z + Math.cos(a) * r.w, 0.4, 5); if (q) put('hive_shrooms', q.x, q.z, a, rng.range(0.8, 1.2), false); }
    const n = k === 0 ? 1 : 3; for (let i = 0; i < n + 1; i++) { const a = rng.range(0, 6.28), q = g.nearest(r.x + Math.sin(a) * r.w * 0.62, r.z + Math.cos(a) * r.w * 0.62, 1.4, 4); if (!q || !put('oil_lantern', q.x, q.z, a)) continue; if (i >= n) continue; const e = g.nearest(q.x + Math.sin(a) * 2.4, q.z + Math.cos(a) * 2.4, 1, 3); if (e && has('hive_eggs_burst')) { if (put('hive_eggs_burst', e.x, e.z, a, 1, false)) put('hive_eggs', e.x, e.z, a); } }
  });
  // 毒潭：淤在崖脚走不到的地方，只管把暗处照绿
  [...rooms, ...sides.map((s) => s.b)].forEach((r) => { for (let i = 0; i < 14; i++) { const a = rng.range(0, 6.28), x = r.x + Math.sin(a) * (r.w + 2.6), z = r.z + Math.cos(a) * (r.w + 2.6), d = g.dist(x, z); if (d < -0.4 && d > -2.4 && Math.cos(a) > -0.2) { put('hive_pool', x, z, a, rng.range(0.7, 1), false); break; } } });
  // 隧道两侧：三步一簇小菌、七步一柄巨伞，走到哪儿都有东西发光
  for (const l of [main, ...map.branches, ...loops]) { let run = 0, e = 1, n = 0; for (let i = 1; i < l.length; i++) { const p = l[i]!, o = l[i - 1]!, L = hyp(p.x - o.x, p.z - o.z) || 1; run += L; if (run < 2.7) continue; run = 0; e = -e; n++; const nx = (-(p.z - o.z) / L) * e, nz = ((p.x - o.x) / L) * e; let t = 0; while (t < 12 && g.dist(p.x + nx * t, p.z + nz * t) > 0.5) t += 0.4; const x = p.x + nx * t, z = p.z + nz * t; if (t < 1.6 || hyp(x - end.x, z - end.z) < A) continue; if (n % 3 === 1 && nz < 0.3) put('hive_mushroom', x + nx * 0.5, z + nz * 0.5, n, rng.range(0.6, 0.95)); else if (n % 11 === 5 && has('hive_eggs')) { put('hive_eggs_burst', x - nx, z - nz, n, 0.8, false); put('hive_eggs', x - nx, z - nz, n, 0.8); } else put('hive_shrooms', x, z, n, rng.range(0.75, 1.3), false); } }
  // 九首祭池嵌在场心，九只旧摇篮在北缘
  // (地形不抬，免得一米一格的地面从台面里顶出来；站高靠 decks)
  const flat = (id: string, y: number): void => { if (has(id)) map.props.push({ id: map.props.length + 1, def: id, x: end.x, z: end.z, rot: 0, scale: 1, y }); }; flat('hive_altar', 0.04); flat('hive_veins', 0.045); map.decks.push({ x: end.x, z: end.z, rot: 0, hx: 5.65, hz: 0, y: 0.1, arch: 0 }); if (has('hive_cradle')) addProp(map, 'hive_cradle', end.x, end.z - A + 1.2, 0, 1.15);
  // 首领场：圈内净空，圈外一圈菌与灯
  for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, x = end.x + Math.sin(a) * (A - 1.4), z = end.z + Math.cos(a) * (A - 1.4); if (g.dist(x, z) < 0.3 || g.dist(x, z) > 3.4) continue; put(i % 3 ? 'hive_shrooms' : Math.cos(a) < 0.3 ? 'hive_mushroom' : 'oil_lantern', x, z, a, 1, false); }
  const keep = map.props.length; placeRewards(map, [main.slice(0, Math.floor(main.length * 0.82)), ...map.branches], rng, sides.map((s) => s.b)); scatterProps(map, def.props.filter((r) => has(r.prop)), rng); map.props = map.props.filter((p, i) => i < keep || hyp(p.x - end.x, p.z - end.z) > 14.6);
  placePacks(map, [main.slice(0, Math.floor(main.length * 0.82)), ...map.branches, ...loops], rng); map.packs = map.packs.filter((p) => hyp(p.x - end.x, p.z - end.z) > A + 5);
  return map;
};
export default gen;
