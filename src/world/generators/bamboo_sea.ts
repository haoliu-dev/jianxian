import { Rng } from '../../core/rng';
import { fbm2, hyp, smooth } from '../../core/math';
import { DB } from '../../data/registry';
import { AreaMap, type Generator } from '../map';
import { addDeck, addProp, carve, finishGrid, paintTerrain, placePacks, placeRewards, scatterProps, shapeTerrain, spline, type PathPoint } from '../build';

/**
 * 竹海回廊：几道横贯的长廊首尾相折，廊与廊之间隔着密竹。
 * 竹薄处长着竹障，斩断便是捷径，砍下去还能砸倒一溜追兵；藏箱的竹窝也要砍进去。越往深处，碧竹越少、赤竹越多。
 * params: rows 廊数, gap 廊距, width 廊半宽
 */
const gen: Generator = (def, seed) => {
  const rng = new Rng(`${def.id}:${seed}`), [W, D] = def.layout.size, map = new AreaMap(def, seed, W, D), g = map.grid, P = def.layout.params ?? {}, ns = rng.int(1, 1e6), R = Number(P.rows ?? 4), gap = Number(P.gap ?? 27), w = Number(P.width ?? 4), X = W / 2 - 26, flip = rng.chance(0.5) ? 1 : -1, z0 = D / 2 - 26;
  // ── 长廊：每廊起伏三次，廊尾转角处开阔 ──
  const ctrl: PathPoint[] = [], turns: { x: number; z: number }[] = [], row = (j: number): number => z0 - j * gap;
  for (let j = 0; j < R; j++) { const s = (j % 2 ? -1 : 1) * flip; for (let i = 0; i <= 4; i++) ctrl.push({ x: s * (-X + (2 * X * i) / 4) + (i % 4 ? rng.range(-3, 3) : 0), z: row(j) + (i % 4 ? rng.range(-3.6, 3.6) : 0), w: w * rng.range(1, 1.16) }); if (j < R - 1) { turns.push({ x: s * (X + 1), z: row(j) - gap / 2 }); ctrl.push({ x: s * (X + 4), z: row(j) - gap / 2, w: w * 1.15 }); } }
  const last = ctrl[ctrl.length - 1]!, end = { x: last.x * 0.45, z: last.z - 25 }; ctrl.push({ x: last.x * 0.9, z: last.z - 12, w: w * 1.1 }, { ...end, w });
  const main = spline(ctrl); for (const p of main) carve(map, p.x, p.z, p.w, ns, 0.14); const s0 = main[0]!; carve(map, s0.x, s0.z, 9.5, ns); for (const t of turns) carve(map, t.x, t.z, 9.6, ns + 1, 0.2); carve(map, end.x, end.z, 16, ns, 0.08);
  const clear: { x: number; z: number }[] = []; for (let j = 0; j < R; j++) { const p = main[Math.floor(main.length * ((j + 0.55) / R) * 0.9)]!; carve(map, p.x, p.z, 7.8, ns + 2, 0.22); clear.push({ x: p.x, z: p.z }); }
  // ── 竹障：先量两廊之间的竹带，在带里开窄缝，缝里立障 ──
  const cuts: { x: number; z: number; rot: number }[] = [];
  const slit = (ax: number, az: number, bx: number, bz: number, n: number): boolean => {
    const L = hyp(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; let a = -1, b = -1; for (let t = 0; t < L; t += 0.25) { const on = g.walk[g.cz(az + uz * t) * g.cols + g.cx(ax + ux * t)]; if (!on && a < 0) a = t; if (!on) b = t; else if (a >= 0) break; } if (a < 0 || b - a < 1.6 || b - a > 15) return false;
    for (let t = a - 1.5; t <= b + 1.5; t += 0.5) { const x = ax + ux * t, z = az + uz * t; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const c = g.cx(x) + i, r = g.cz(z) + j; if (g.inside(c, r) && hyp(g.wx(c) - x, g.wz(r) - z) < 1.6) g.walk[r * g.cols + c] = 1; } }
    for (let k = 0; k < n; k++) { const t = a + ((b - a) * (k + 0.5)) / n; cuts.push({ x: ax + ux * t, z: az + uz * t, rot: Math.atan2(ux, uz) }); } return true;
  };
  const near = (x: number, j: number): PathPoint => main.reduce((b, p) => (Math.abs(p.z - row(j)) < 6 && Math.abs(p.x - x) < Math.abs(b.x - x) ? p : b), { x: 1e9, z: row(j), w }); const nests: { x: number; z: number }[] = [];
  for (let j = 0; j < R - 1; j++) for (const k of rng.shuffle([-0.62, 0, 0.62]).slice(0, 2)) { const a = near(k * X + rng.range(-3, 3), j), b = near(a.x, j + 1); slit(a.x, a.z, b.x, b.z, 2); }
  // 竹窝：廊边的小空地，只能砍进去
  for (let t = 0; t < 80 && nests.length < 5; t++) { const j = rng.int(0, R - 1), a = near(rng.range(-X, X) * 0.85, j), s = rng.chance(0.6) ? -1 : 1, q = { x: a.x + rng.range(-2, 2), z: a.z + s * (a.w + 7.4) }; if (Math.abs(q.z) > D / 2 - 11 || nests.some((o) => hyp(o.x - q.x, o.z - q.z) < 18) || cuts.some((o) => hyp(o.x - q.x, o.z - q.z) < 7)) continue; let ok = true; for (let i = 0; i < 16; i++) if (g.walk[g.cz(q.z + Math.sin(i * 0.393) * 4.4) * g.cols + g.cx(q.x + Math.cos(i * 0.393) * 4.4)]) ok = false; if (!ok) continue; carve(map, q.x, q.z, 3.3, ns + 3, 0.1); if (slit(a.x, a.z, q.x, q.z, 1)) nests.push(q); }
  finishGrid(map, s0.x, s0.z); shapeTerrain(map, ns); paintTerrain(map, ns, [main], 0.3); map.spine = main;
  // ── 赤色蔓延：由南到北、由浅入深 ──
  // 先把坐标揉皱再取值：交界犬牙交错、夹着小块飞地，不会顺着噪声格子走出直线
  const red = (x: number, z: number): number => { const u = x + (fbm2(x * 0.26 + z * 0.18, z * 0.26 - x * 0.18, ns + 23, 2) - 0.5) * 20, v = z + (fbm2(x * 0.26 - z * 0.18, z * 0.26 + x * 0.18, ns + 31, 2) - 0.5) * 20; return smooth(0.47, 0.56, (z0 + 6 - v) / (R * gap) + (fbm2(u * 0.05 + v * 0.033, v * 0.05 - u * 0.033, ns + 5, 2) - 0.5) * 0.5); };
  for (let j = 0; j < map.hr; j++) for (let i = 0; i < map.hc; i++) map.paint[(j * map.hc + i) * 4 + 1] = red(i - W / 2, j - D / 2) * 235;
  const m = map.markers, dir0 = Math.atan2(main[4]!.x - s0.x, main[4]!.z - s0.z);
  m.push({ id: 'start', kind: 'start', x: s0.x, z: s0.z, dir: dir0 }, { id: 'end', kind: 'end', x: end.x, z: end.z + 1, dir: Math.PI }, { id: 'exit', kind: 'exit', x: end.x + 10, z: end.z - 6, dir: 0 }); if (def.waypoint) { const q = g.nearest(s0.x + 4.6, s0.z - 2, 1.5, 6) ?? s0; m.push({ id: 'waypoint', kind: 'waypoint', x: q.x, z: q.z, dir: 0 }); }
  [0.36, 0.72].forEach((t, k) => { const p = main[Math.floor(main.length * t)]!; m.push({ id: `cp${k}`, kind: 'checkpoint', x: p.x + 2.2, z: p.z, dir: 0 }); });
  // ── 地标：转角处歇脚竹寮与赤竹母根，尽头一株巨根 ──
  for (const c of cuts) { addProp(map, 'bam_cut_broken', c.x, c.z, c.rot, 1); addProp(map, 'bam_cut', c.x, c.z, c.rot, 1.08); }
  turns.forEach((t, k) => { if (k % 2 === 0) addDeck(map, 'bam_lodge', t.x, t.z - 5, 0, [3, 2.3]); else addProp(map, 'bam_root', t.x, t.z - 4.4, 0); m.push({ id: `lm${k}`, kind: 'landmark', x: t.x, z: t.z + 1, dir: 0 }); });
  addProp(map, 'bam_root', end.x, end.z - 11.4, 0, 1.45); for (const a of [-1, 1]) addProp(map, 'bam_root', end.x + a * 13, end.z - 3.5, -a * 0.9, 0.8);
  clear.forEach((c, k) => { const q = g.nearest(c.x + rng.range(-4, 4), c.z - 5, 1.6, 5); if (q) m.push({ id: `br${k}`, kind: 'branch', x: q.x, z: q.z, dir: 0 }); });
  placeRewards(map, [main], rng, nests); for (const n of nests) if (!m.some((k) => k.kind === 'chest' && hyp(k.x - n.x, k.z - n.z) < 5)) for (let i = 0; i < 3; i++) addProp(map, 'jar', n.x + rng.range(-2, 2), n.z + rng.range(-1.6, 1.6));
  // ── 密竹：廊外成片；镜头一侧(南)只留矮笋竹篱，不挡视线 ──
  const step = 1.85, big = map.props.filter((k) => /lodge|root/.test(k.def)); for (let z = -D / 2 + 3; z < D / 2 - 2; z += step) for (let x = -W / 2 + 3; x < W / 2 - 2; x += step) {
    const px = x + rng.range(-0.8, 0.8), pz = z + rng.range(-0.8, 0.8), d = g.dist(px, pz); if (d > (rng.chance(0.4) ? 0.5 : -0.3) || d < -9.5 || cuts.some((c) => hyp(c.x - px, c.z - pz) < 2.2) || big.some((k) => hyp(k.x - px, k.z - pz) < 4)) continue;
    if ([2, 3.6, 5.2].some((k) => g.dist(px, pz - k) > 0.2)) { if (d < -0.7 && rng.chance(0.62)) addProp(map, red(px, pz) > 0.5 ? 'bam_red' : 'bam_pair', px, pz, rng.next() * 6.28, rng.range(0.36, 0.52), false); else if (rng.chance(0.6)) addProp(map, rng.pick(red(px, pz) > 0.5 ? ['bam_shoots', 'rock_small', 'rock_small', 'rock_small', 'vale_rock'] : ['bam_shoots', 'vale_bush', 'vale_bush', 'vale_grass', 'vale_grass', 'vale_rock']), px, pz, rng.next() * 6.28, rng.range(0.6, 1), false); continue; }
    // 前三排是墙，用大丛；后头被挡住，疏种轻的双竿
    if (rng.chance((d < -5 ? 0.78 : d < -3 ? 0.35 : 0) + (d < -3 && red(px, pz) > 0.5 ? 0.18 : 0))) continue; addProp(map, red(px, pz) > 0.5 ? 'bam_red' : d < -3 || (d > -2.2 && rng.chance(0.35)) ? 'bam_pair' : 'bam_grove', px, pz, rng.next() * 6.28, rng.range(0.85, 1.12), false);
  }
  // 路边疏竹：每七八步一竿探进来；镜头一侧隔几步立段竹篱
  let acc = 0; for (let i = 6; i < main.length - 6; i++) {
    const p = main[i]!, q = main[i - 1]!; acc += hyp(p.x - q.x, p.z - q.z); if (acc < 4.2) continue; acc = rng.range(-1.2, 1.2); const L = hyp(p.x - q.x, p.z - q.z) || 1, nx = -(p.z - q.z) / L, nz = (p.x - q.x) / L, s = nz > 0 ? -1 : 1, o = p.w + rng.range(0.1, 1.5), x = p.x + nx * s * o, z = p.z + nz * s * o; if (m.some((k) => hyp(k.x - x, k.z - z) < 3.4) || cuts.some((c) => hyp(c.x - x, c.z - z) < 3.4)) continue;
    // 路两旁一团团的笋、花、矮丛，走两步就有东西看；都是矮的，不挡打斗
    for (const e of [-1, 1]) { if (rng.chance(0.12)) continue; const cx = p.x + nx * e * (p.w * rng.range(0.62, 1.2)), cz = p.z + nz * e * (p.w * rng.range(0.62, 1.2)); if (m.some((k) => hyp(k.x - cx, k.z - cz) < 2.6) || cuts.some((c) => hyp(c.x - cx, c.z - cz) < 2.6)) continue; for (let j = rng.int(4, 6); j > 0; j--) addProp(map, rng.pick(red(cx, cz) > 0.5 ? ['bam_shoots', 'rock_small', 'rock_small', 'rock_small'] : ['vale_grass', 'vale_flowers', 'vale_flowers', 'vale_bush', 'vale_grass', 'rock_small']), cx + rng.range(-1.5, 1.5), cz + rng.range(-1.1, 1.1), rng.next() * 6.28, rng.range(0.6, 1), false); }
    addProp(map, red(x, z) > 0.5 ? 'bam_red' : 'bam_pair', x, z, rng.next() * 6.28, rng.range(0.75, 0.95)); if (rng.chance(0.5)) addProp(map, 'bam_shoots', x + rng.range(-1.4, 1.4), z + rng.range(0.6, 1.5), rng.next() * 6.28, rng.range(0.7, 1), false); const fx = p.x - nx * s * (p.w + 0.6), fz = p.z - nz * s * (p.w + 0.6); if (Math.abs(nz) > 0.75 && rng.chance(0.75) && g.dist(fx, fz) < 0.4 && !cuts.some((c) => hyp(c.x - fx, c.z - fz) < 4)) addProp(map, 'bam_fence', fx, fz, Math.atan2(-(p.z - q.z), p.x - q.x), 1, false);
  }
  scatterProps(map, def.props.filter((r) => DB.props.has(r.prop)), rng); placePacks(map, [main], rng);
  for (let i = 0; i < 260; i++) { const p = rng.pick(main); map.decals.push({ id: 'leaves', x: p.x + rng.range(-p.w, p.w), z: p.z + rng.range(-p.w, p.w), rot: rng.next() * 6.28, scale: rng.range(1, 2.4) }); }
  return map;
};
export default gen;
