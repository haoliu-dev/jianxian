import { Rng } from '../../core/rng';
import { TAU, dirOf, hyp } from '../../core/math';
import { AreaMap, type Generator } from '../map';
import { clearVeg, dressValley, lip, placeLandmark } from '../valley';
import { addProp, carve, finishGrid, paintTerrain, placePacks, placeRewards, scatterProps, shapeTerrain, spline, type PathPoint } from '../build';

/**
 * 蜿蜒山道：自南(起点)向北(终点)之字形上行，夹带空地与 3–5 条尽头有奖励的支路。
 * params: turns 折返数, width 路宽, clearings 空地数, branches 支路数, gate 起点牌坊 prop, landmark 空地地标 prop(逗号分隔), lantern 路灯 prop
 */
const gen: Generator = (def, seed) => {
  const rng = new Rng(`${def.id}:${seed}`); const [W, D] = def.layout.size; const map = new AreaMap(def, seed, W, D); const P = def.layout.params ?? {};
  const ns = rng.int(1, 1e6); const width = Number(P.width ?? 6.5), turns = Number(P.turns ?? 6), flip = rng.chance(0.5) ? 1 : -1;
  const ctrl: PathPoint[] = []; const top = -D / 2 + 26, bottom = D / 2 - 24;
  ctrl.push({ x: rng.range(-12, 12), z: bottom, w: width }); 
  for (let i = 1; i <= turns; i++) { const t = i / (turns + 1); ctrl.push({ x: (i % 2 ? 1 : -1) * flip * rng.range(0.2, 0.36) * W, z: bottom + (top - bottom) * t + rng.range(-7, 7), w: width * rng.range(0.8, 1.3) }); }
  ctrl.push({ x: rng.range(-15, 15), z: top, w: width * 1.3 });
  const main = spline(ctrl);
  for (const p of main) carve(map, p.x, p.z, p.w, ns);
  carve(map, main[0]!.x, main[0]!.z, 9.5, ns); carve(map, main[main.length - 1]!.x, main[main.length - 1]!.z, 13, ns);
  if (P.gate) carve(map, main[4]!.x, main[4]!.z, 8, ns); // 牌坊四柱都落在平地上
  // 空地
  const nClear = Number(P.clearings ?? 5); const clear: PathPoint[] = [];
  for (let i = 0; i < nClear; i++) { const p = main[Math.floor(main.length * ((i + 0.75 + rng.range(-0.15, 0.15)) / (nClear + 0.5)))]!; const r = rng.range(10, 14.5); carve(map, p.x, p.z, r, ns + 1, 0.35); clear.push({ x: p.x, z: p.z, w: r }); }
  // 支路：朝离主路更远的方向
  const branches: PathPoint[][] = []; const nBr = Number(P.branches ?? 4);
  for (let i = 0; i < nBr; i++) {
    let best: PathPoint[] | null = null, bs = -1;
    for (let t = 0; t < 24; t++) {
      const o = main[Math.floor(main.length * ((i + rng.range(0.15, 0.85)) / nBr))]!; const a = rng.next() * TAU, L = rng.range(26, 40); const ex = o.x + Math.sin(a) * L, ez = o.z + Math.cos(a) * L;
      if (Math.abs(ex) > W / 2 - 18 || Math.abs(ez) > D / 2 - 18) continue;
      let m = 1e9; for (const p of main) m = Math.min(m, hyp(p.x - ex, p.z - ez)); for (const b of branches) for (const p of b) m = Math.min(m, hyp(p.x - ex, p.z - ez));
      if (m > bs) { bs = m; const bend = rng.range(-9, 9); best = spline([{ x: o.x, z: o.z, w: 4.4 }, { x: (o.x + ex) / 2 + Math.cos(a) * bend, z: (o.z + ez) / 2 - Math.sin(a) * bend, w: 4 }, { x: ex, z: ez, w: 6 }]); }
    }
    if (!best) continue; branches.push(best); for (const p of best) carve(map, p.x, p.z, p.w, ns); const e = best[best.length - 1]!; carve(map, e.x, e.z, rng.range(8, 11), ns + 2);
  }
  const s0 = main[0]!, e0 = main[main.length - 1]!; finishGrid(map, s0.x, s0.z); shapeTerrain(map, ns);
  const paths = [main, ...branches]; paintTerrain(map, ns, paths); map.spine = main; const vale = def.theme.edge === 'vale'; if (vale) clearVeg(map);
  const dirAt = (i: number) => { const a = main[Math.max(0, i - 2)]!, b = main[Math.min(main.length - 1, i + 2)]!; return dirOf(b.x - a.x, b.z - a.z); };
  map.markers.push({ id: 'start', kind: 'start', x: s0.x, z: s0.z, dir: dirAt(2) }, { id: 'end', kind: 'end', x: e0.x, z: e0.z, dir: dirAt(main.length - 3) });
  const cp = main[Math.floor(main.length * 0.5)]!; map.markers.push({ id: 'cp1', kind: 'checkpoint', x: cp.x + 2.5, z: cp.z, dir: 0 });
  // 地标
  if (P.gate) { const d = dirAt(4); const q = main[4]!; addProp(map, String(P.gate), q.x, q.z, d, 1, false); for (const k of [-5.75, -3.3, 3.3, 5.75]) map.grid.stampCircle(q.x + Math.cos(d) * k, q.z - Math.sin(d) * k, 0.5); /* 牌坊四根柱脚 */ }
  const lm = String(P.landmark ?? '').split(',').filter(Boolean);
  clear.forEach((c, i) => { if (!lm.length) return; const a = rng.next() * TAU, q = c.w * 0.5; const p = map.grid.nearest(c.x + Math.sin(a) * q, c.z + Math.cos(a) * q, 2.5); if (p) { placeLandmark(map, lm[i % lm.length]!, p.x, p.z, rng.range(-0.6, 0.6)); map.markers.push({ id: `lm${i}`, kind: 'landmark', x: p.x, z: p.z, dir: 0 }); } });
  ends0(branches).forEach((e, k) => map.markers.push({ id: `br${k}`, kind: 'branch', x: e.x, z: e.z, dir: 0 })); map.branches = branches; if (def.waypoint) { const w = map.grid.nearest(s0.x + 4.5, s0.z - 1, 1.5, 6) ?? s0; map.markers.push({ id: 'waypoint', kind: 'waypoint', x: w.x, z: w.z, dir: 0 }); }
  if (vale) dressValley(map, main, clear, rng);
  placeRewards(map, [main, ...branches], rng, ends0(branches));
  // 路灯：沿路交错，给夜路节奏
  if (P.lantern) { let acc = 0, side = 1; for (let i = 6; i < main.length - 4; i++) { acc += hyp(main[i]!.x - main[i - 1]!.x, main[i]!.z - main[i - 1]!.z); if (acc < 15) continue; const d = dirAt(i), p = main[i]!; const off = p.w * 0.62; const x = p.x + Math.cos(d) * off * side, z = p.z - Math.sin(d) * off * side; if (map.grid.dist(x, z) > 0.4 && !map.streams.some((s) => s.some((o) => hyp(o.x - x, o.z - z) < o.w + 1)) && !map.markers.some((m) => hyp(m.x - x, m.z - z) < 3)) { addProp(map, String(P.lantern), x, z, d + (side > 0 ? -1 : 1) * 1.57); acc = rng.range(-3, 3); side = -side; } } }
  scatterProps(map, def.props, rng); placePacks(map, paths, rng);
  for (let i = 0; i < (def.theme.sky ? 24 : 130); i++) { const p = rng.pick(rng.pick(paths)); const a = rng.next() * TAU, q = rng.next() * p.w; map.decals.push({ id: rng.pick(def.theme.sky ? ['stain'] : ['leaves', 'leaves', 'stain', 'scorch']), x: p.x + Math.sin(a) * q, z: p.z + Math.cos(a) * q, rot: rng.next() * TAU, scale: rng.range(1, 2.8) }); }
  if (vale) lip(map); return map;
};
const ends0 = (b: PathPoint[][]): PathPoint[] => b.map((l) => l[l.length - 1]!);
export default gen;
