import { need, DB } from '../data/registry';
import { fbm2, hyp, smooth } from '../core/math';
import { Rng } from '../core/rng';
import { addProp, type PathPoint } from './build';
import type { AreaMap } from './map';

/** 明亮山谷的布景：崖壁/梯田靠背、溪瀑石桥、茶田、烬灾焦土、云海奇峰。只在 edge='vale' 的山道上用。 */

/** 次地面通道留给烬灾焦土。 */
export function clearVeg(map: AreaMap): void { for (let k = 0; k < map.paint.length; k += 4) map.paint[k + 1] = 0; }

/** 地标：观景亭带可踩台基。 */
export function placeLandmark(map: AreaMap, id: string, x: number, z: number, rot: number): void {
  const y = map.height(x, z); addProp(map, id, x, z, rot); if (id !== 'vale_pavilion') return; map.props[map.props.length - 1]!.y = y; map.decks.push({ x, z, rot, hx: 2.7, hz: 0, y: y + (need(DB.props, id).walk ?? 0.4) - 0.04, arch: 0 });
}
const outer = (map: AreaMap, id: string, x: number, z: number, rot: number, scale: number, y: number): void => { map.props.push({ id: map.props.length + 1, def: id, x, z, rot, scale, y }); };

export function dressValley(map: AreaMap, main: PathPoint[], clear: PathPoint[], rng: Rng): void {
  const g = map.grid, falls: { x: number; z: number }[] = [];
  // 溪瀑：挑走向偏横的两段主路，瀑布落在北崖，溪水穿路南去，桥架在路上，两侧可涉水
  for (const at of [0.3, 0.68]) {
    let bi = -1, bs = -1; for (let i = Math.floor(main.length * (at - 0.13)); i < main.length * (at + 0.13); i++) { const a = main[Math.max(0, i - 3)]!, b = main[Math.min(main.length - 1, i + 3)]!, dx = Math.abs(b.x - a.x), dz = Math.abs(b.z - a.z); const s = dx / (dx + dz + 0.01) - (map.markers.some((m) => hyp(m.x - main[i]!.x, m.z - main[i]!.z) < 11) ? 1 : 0); if (s > bs) { bs = s; bi = i; } }
    if (bi < 0 || bs < 0.5) continue; const p = main[bi]!, a = main[Math.max(0, bi - 3)]!, b = main[Math.min(main.length - 1, bi + 3)]!; stream(map, p, Math.atan2(-(b.z - a.z), b.x - a.x), rng, falls);
  }
  // 北侧靠背：崖壁为主，间以三叠茶梯田
  const gate = map.props.find((p) => p.def === 'gate'); // 牌坊柱脚也占格，别当成谷边在它身后立崖
  let terr = 0; for (let x = -map.width / 2 + 8; x < map.width / 2 - 8; x += 7.4) for (let z = -map.depth / 2 + 9; z < map.depth / 2 - 6; z += 0.5) {
    if (!(g.dist(x, z) > 0.4 && g.dist(x, z - 0.5) <= 0.4)) continue; const nx = g.dist(x + 1.5, z - 0.6) - g.dist(x - 1.5, z - 0.6), nz = g.dist(x, z + 0.9) - g.dist(x, z - 2.1), r = Math.atan2(nx, Math.max(0.01, nz)); if (nz < 0.8 || Math.abs(r) > 1.1 || (gate && hyp(gate.x - x, gate.z - z) < 9) || falls.some((f) => hyp(f.x - x, f.z - z) < 6.5)) continue; const y = map.height(x, z + 1) - 0.15;
    if (g.dist(x, z - 8) < -6 && terr-- <= 0 && rng.chance(0.55)) { outer(map, 'vale_terraces', x - Math.sin(r) * 4.6, z - Math.cos(r) * 4.6, r, 1, y); terr = 2; } else if (rng.chance(0.78)) outer(map, 'vale_cliff', x - Math.sin(r) * 2.3, z - Math.cos(r) * 2.3, r + rng.range(-0.1, 0.1), rng.range(0.92, 1.12), y - rng.range(0, 0.9));
  }
  // 茶田：第二处空地外沿五垄
  const tea = clear[1]; if (tea) for (let j = 0; j < 5; j++) for (let i = -2; i <= 2; i++) { const x = tea.x + i * 3.05, z = tea.z + 0.32 * tea.w + j * 1.75; if (g.dist(x, z) > 1.2 && map.paintAt(x, z, 0) < 0.3 && !map.markers.some((m) => hyp(m.x - x, m.z - z) < 4)) addProp(map, 'vale_tea_row', x, z, 0); }
  // 烬灾侵蚀：第三处空地整片焦黑，枯木与余烬
  const bl = clear[2] ?? clear[clear.length - 1]; if (bl) { const R = bl.w * 1.05; for (let j = 0; j < map.hr; j++) for (let i = 0; i < map.hc; i++) { const x = i - map.width / 2, z = j - map.depth / 2, d = hyp(x - bl.x, z - bl.z); if (d > R * 1.7) continue; const v = 1 - smooth(R * 0.75, R * 1.15, d + (fbm2(x * 0.17, z * 0.17, 61, 3) - 0.5) * R * 1.1), k = (j * map.hc + i) * 4; map.paint[k + 1] = v * smooth(0.2, 2.2, g.dist(x, z)) * 255; map.paint[k] = map.paint[k]! * (1 - v * 0.75); }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + rng.range(-0.2, 0.2), r = bl.w * rng.range(0.55, 1.05), q = g.nearest(bl.x + Math.sin(a) * r, bl.z + Math.cos(a) * r, 0.5, 5); if (q && !wet(map, q.x, q.z, 0.8) && !map.decks.some((o) => hyp(o.x - q.x, o.z - q.z) < o.hx + 1)) addProp(map, i % 3 === 0 ? 'burnt_debris' : i % 3 === 1 ? 'burnt_tree_a' : 'burnt_tree_b', q.x, q.z, rng.next() * 6.28, rng.range(0.8, 1.05)); } }
  for (const l of [main, ...map.branches]) dressPath(map, l, main, rng);
  // 补空坡：八米内没有立着的东西就种一丛花树
  const solid = map.props.filter((p) => need(DB.props, p.def).radius * p.scale > 0.35 || need(DB.props, p.def).tall).map((p) => ({ x: p.x, z: p.z })); const BLOOM = ['vale_maple', 'vale_ginkgo_b', 'vale_maple', 'vale_ginkgo'];
  for (let z = -map.depth / 2 + 8; z < map.depth / 2 - 8; z += 3.5) for (let x = -map.width / 2 + 8; x < map.width / 2 - 8; x += 3.5) {
    const X = x + rng.range(-1.4, 1.4), Z = z + rng.range(-1.4, 1.4), d = g.dist(X, Z); if (d < -5 || (d > -0.6 && d < 1.7) || map.paintAt(X, Z, 0) > 0.3 || map.paintAt(X, Z, 1) > 0.2 || wet(map, X, Z, 1.4) || map.markers.some((m) => hyp(m.x - X, m.z - Z) < 4.6) || [3, 5, 7].some((k) => map.paintAt(X, Z - k, 0) > 0.4) || solid.some((o) => hyp(o.x - X, o.z - Z) < 5.4) || map.decks.some((o) => hyp(o.x - X, o.z - Z) < 5)) continue;
    addProp(map, rng.pick(BLOOM), X, Z, rng.next() * 6.28, rng.range(0.78, 1)); solid.push({ x: X, z: Z }); for (let i = 0; i < 7; i++) { const a = rng.next() * 6.28, q = rng.range(0.9, 2.8), u = X + Math.sin(a) * q, w = Z + Math.cos(a) * q; if (map.paintAt(u, w, 0) < 0.3 && !wet(map, u, w, 0.2)) addProp(map, rng.chance(0.65) ? 'vale_flowers' : i ? 'vale_grass' : 'vale_bush', u, w, rng.next() * 6.28, rng.range(0.8, 1.6)); }
  }
  // 云海奇峰：峰顶压在路面以下，不挡镜头
  let n = 0; const peaks: { x: number; z: number }[] = []; for (let t = 0; t < 900 && n < 16; t++) { const x = rng.range(-map.width / 2 - 14, map.width / 2 + 14), z = rng.range(-map.depth / 2, map.depth / 2 + 16); const inside = Math.abs(x) < map.width / 2 && Math.abs(z) < map.depth / 2; if ((inside && (map.height(x, z) > -11 || g.dist(x, z) > -8)) || peaks.some((p) => hyp(p.x - x, p.z - z) < 17)) continue; peaks.push({ x, z }); const hi = rng.chance(0.55), s = rng.range(0.7, 1.05); outer(map, hi ? 'vale_peak_a' : 'vale_peak_b', x, z, rng.next() * 6.28, s, -(hi ? 26 : 17) * s - rng.range(0.5, 4)); n++; }
}

const SUNK = -1.6;
/** 崖口(布完景后收尾)：崖下与崖坡上的花草撤掉；沿走得到的边沿(没有崖壁靠背处)错落压一圈灌木山石，里外一眼分得清。只摆样子，不另占路。 */
export function lip(map: AreaMap): void {
  const g = map.grid, keep = map.props.filter((p) => p.y !== undefined || /cliff|terr|water|peak/.test(p.def) || (map.height(p.x, p.z) > SUNK && (map.height(p.x, p.z) < 1 || map.paintAt(p.x, p.z, 2) < 0.4))); keep.forEach((p, i) => { p.id = i + 1; }); map.props.splice(0, map.props.length, ...keep);
  const rng = new Rng(`lip:${map.seed}`), put: { x: number; z: number; r: number }[] = [], cliffs = keep.filter((p) => /cliff|terr/.test(p.def));
  for (let z = -map.depth / 2 + 4; z < map.depth / 2 - 4; z += 0.7) for (let x = -map.width / 2 + 4; x < map.width / 2 - 4; x += 0.7) {
    const d = g.dist(x, z); if (d > -0.1 || d < -0.7) continue; let nx = g.dist(x - 0.6, z) - g.dist(x + 0.6, z), nz = g.dist(x, z - 0.6) - g.dist(x, z + 0.6); const l = hyp(nx, nz); if (l < 0.3) continue; nx /= l; nz /= l;
    if (Math.abs(map.height(x + nx * 3.6, z + nz * 3.6)) < 2.8 || cliffs.some((o) => hyp(o.x - x, o.z - z) < 4.4) || g.dist(x - nx * 1.8, z - nz * 1.8) < 0.3 || put.some((o) => hyp(o.x - x, o.z - z) < o.r) || wet(map, x, z, 0.6) || map.decks.some((o) => hyp(o.x - x, o.z - z) < o.hx + 0.6)) continue;
    const k = rng.next(), id = k < 0.5 ? 'vale_bush' : k < 0.85 ? 'vale_rock' : ''; put.push({ x, z, r: id ? 1.9 : 1.3 }); if (id) outer(map, id, x, z, rng.next() * 6.28, id === 'vale_rock' ? rng.range(0.42, 0.66) : rng.range(0.6, 0.9), Math.min(map.height(x, z), map.height(x - nx * 1.3, z - nz * 1.3)) - 0.1);
  }
}
const wet = (map: AreaMap, x: number, z: number, r: number): boolean => map.streams.some((s) => s.some((q) => hyp(q.x - x, q.z - z) < q.w + r));
/** 沿路每五六米一处小景，左右交替：花树、茶垄、山石、花丛。路面与会战处留空。 */
function dressPath(map: AreaMap, line: PathPoint[], main: PathPoint[], rng: Rng): void {
  const g = map.grid, spots: { x: number; z: number; r: number }[] = map.props.map((p) => ({ x: p.x, z: p.z, r: /cliff|terr|water|pav/.test(p.def) ? 2.6 : 1 })); for (const m of map.markers) spots.push({ x: m.x, z: m.z, r: 3.2 });
  const put = (id: string, x: number, z: number, r: number, s: number, rot = rng.next() * 6.28): boolean => { const d = g.dist(x, z); if (d < -1.2 || (r > 0.4 && d > 0 && d < 1.5) || map.paintAt(x, z, 0) > 0.35 || map.paintAt(x, z, 1) > 0.25 || wet(map, x, z, r) || spots.some((q) => hyp(q.x - x, q.z - z) < q.r + r)) return false; addProp(map, id, x, z, rot, s); spots.push({ x, z, r }); return true; };
  const soft = (x: number, z: number, n: number): void => { for (let i = 0; i < n; i++) { const a = rng.next() * 6.28, q = rng.range(0.7, 2.6), X = x + Math.sin(a) * q, Z = z + Math.cos(a) * q; if (g.dist(X, Z) > -1 && map.paintAt(X, Z, 0) < 0.3 && map.paintAt(X, Z, 1) < 0.25 && !wet(map, X, Z, 0.2)) addProp(map, rng.chance(0.55) ? 'vale_flowers' : 'vale_grass', X, Z, rng.next() * 6.28, rng.range(1.1, 1.7)); } };
  const TREES = ['vale_maple', 'vale_ginkgo_b', 'vale_pine', 'vale_maple', 'vale_ginkgo', 'vale_ginkgo_b']; let acc = 3, side = rng.chance(0.5) ? 1 : -1, n = rng.int(0, 5);
  for (let i = 3; i < line.length - 2; i++) {
    const a = line[i - 1]!, p = line[i]!; acc += hyp(p.x - a.x, p.z - a.z); if (acc < 3.4) continue; acc = rng.range(-0.6, 0.6); side = -side; const L = hyp(p.x - a.x, p.z - a.z) || 1, nx = (-(p.z - a.z) / L) * side, nz = ((p.x - a.x) / L) * side;
    // 从路缘往外找第一处立得住的地方；南侧的树再退远些，免得树冠压住战斗
    const at = (o: number): [number, number] => [p.x + nx * (p.w * 0.55 + o), p.z + nz * (p.w * 0.55 + o)]; n++;
    if (line === main && n % 7 === 3 && Math.abs(nz) > 0.45) { let ok = 0; for (let j = 0; j < 3; j++) for (let k = -1; k <= 1; k++) if (put('vale_tea_row', p.x + nx * 3 + k * 3.05, p.z + nz * (p.w * 0.55 + 1.6) + Math.sign(nz) * j * 1.7, 0.41, 1, 0)) ok++; if (ok > 2) continue; }
    if (n % 5 === 1) { const [x, z] = at(rng.range(1.6, 3)); if (put('vale_rock', x, z, 0.9, rng.range(0.55, 0.95))) { put('vale_bush', x + rng.range(-1.8, 1.8), z + 1.3, 0.5, rng.range(0.8, 1.1)); soft(x, z, 9); continue; } }
    if (nz > 0.35 && rng.chance(0.45)) { const [x, z] = at(1.4); if (put('vale_bush', x, z, 0.5, rng.range(0.8, 1.1))) soft(x, z, 11); continue; } const far = nz > 0.35 ? 5 : 0.9; for (let o = far; o < far + 6; o += 0.6) { const [x, z] = at(o); if (!put(TREES[n % TREES.length]!, x, z, 1.5, rng.range(0.82, 1.05))) continue; if (rng.chance(0.6)) put('vale_bush', x + rng.range(-2.2, 2.2), z + rng.range(0.8, 1.8), 0.5, rng.range(0.7, 1)); soft(x, z, 9); break; }
  }
}

function stream(map: AreaMap, p: PathPoint, rot: number, rng: Rng, falls: { x: number; z: number }[]): void {
  const g = map.grid, X = (z: number): number => p.x + Math.sin((z - p.z) * 0.24) * 1.5; let z0 = p.z, z1 = p.z; while (g.dist(X(z0), z0) > 0.3 && p.z - z0 < 26) z0 -= 0.5; while (g.dist(X(z1), z1) > 0.3 && z1 - p.z < 26) z1 += 0.5; if (p.z - z0 < 3 || z1 - p.z < 3) return;
  const y = map.height(p.x, p.z), L = y - 0.24, W = 2.1, pts: PathPoint[] = []; for (let z = z0 - 0.5; z <= z1 + 7; z += 1) pts.push({ x: X(z), z, w: W * (0.85 + 0.3 * fbm2(z * 0.3, p.x, 3, 2)) });
  for (let j = 0; j < map.hr; j++) for (let i = 0; i < map.hc; i++) { const x = i - map.width / 2, z = j - map.depth / 2; if (Math.abs(x - p.x) > 7 || z < z0 - 1 || z > z1 + 8) continue; const o = Math.abs(x - X(z)), k = j * map.hc + i, h = map.heights[k]!; const bank = smooth(W * 0.55, W + 1.5, o); const lvl = z > z1 ? Math.min(L, h) : L; map.heights[k] = (lvl - 0.55) * (1 - bank) + (z > z1 ? h : Math.max(h, L + 0.12)) * bank; if (o < W + 1) { map.paint[k * 4] = map.paint[k * 4]! * smooth(W - 0.4, W + 1, o); map.paint[k * 4 + 3] = 255; } }
  map.streams.push(pts.map((q) => ({ x: q.x, z: q.z, w: q.w, y: q.z <= z1 + 0.5 ? L : Math.min(L, map.height(q.x, q.z) + 0.3) }))); outer(map, 'vale_waterfall', X(z0), z0 - 0.6, 0, 1, L - 0.05); falls.push({ x: X(z0), z: z0 });
  addProp(map, 'vale_bridge', p.x, p.z, rot); map.props[map.props.length - 1]!.y = y - 0.05; map.decks.push({ x: p.x, z: p.z, rot, hx: 4.05, hz: 1.45, y: y - 0.05, arch: 1.1 });
  for (let i = 0; i < 10; i++) { const z = rng.range(z0 + 3, z1), s = rng.chance(0.5) ? 1 : -1; if (Math.abs(z - p.z) < 3) continue; const x = X(z) + s * rng.range(W * 0.8, W + 0.6); if (i < 7) map.props.push({ id: map.props.length + 1, def: 'vale_reeds', x, z, rot: rng.next() * 6.28, scale: rng.range(0.55, 0.9) }); else outer(map, 'vale_lotus', X(z) + rng.range(-0.8, 0.8), z, rng.next() * 6.28, rng.range(0.55, 0.8), L); }
}
