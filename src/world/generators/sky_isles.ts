import { Rng } from '../../core/rng';
import { hyp } from '../../core/math';
import { DB } from '../../data/registry';
import { AreaMap, type Generator } from '../map';
import { addProp, finishGrid, placePacks, placeRewards, type PathPoint } from '../build';
import { route, type Cell } from '../lattice';

const U = 27, E = Math.PI / 2, VOID = -14;
/**
 * 云上：一座座圆玉台，主路架双幅飞桥；死路走青光踏台(稳)，近道全是橙的(踩上就坠，跑得快才过得去)。
 * 台外是空的：把妖怪打出沿，它就下去了。
 * params: gx,gz；nodes 主台数；sides 踏台小台；loops 橙光近道
 */
const gen: Generator = (def, seed) => {
  const rng = new Rng(`${def.id}:${seed}`), P = def.layout.params ?? {}, gx = Number(P.gx ?? 3), gz = Number(P.gz ?? 4), W = gx * U + 50, D = gz * U + 84, map = new AreaMap(def, seed, W, D), g = map.grid, rt = route(rng, gx, gz, Number(P.nodes ?? 8), Number(P.sides ?? 3), Number(P.loops ?? 2)); map.abyss = true; map.heights.fill(VOID);
  const at = (c: Cell): { x: number; z: number } => ({ x: (c.i - (gx - 1) / 2) * U, z: (c.j - (gz - 1) / 2) * U + 18 }), has = (id: string): boolean => DB.props.has(id), raw = (id: string, x: number, z: number, y: number, rot = 0, scale = 1): void => { if (has(id)) map.props.push({ id: map.props.length + 1, def: id, x, z, rot, scale, y }); };
  /** 一块台面：通行、站高、高度图三样一起铺。 */
  const floor = (x: number, z: number, hx: number, hz: number): void => { map.decks.push({ x, z, rot: 0, hx, hz, y: 0, arch: 0 }); const R = Math.max(hx, hz) + 1; for (let r = g.cz(z - R); r <= g.cz(z + R); r++) for (let c = g.cx(x - R); c <= g.cx(x + R); c++) { if (!g.inside(c, r)) continue; const a = g.wx(c) - x, b = g.wz(r) - z; if (hz ? Math.abs(a) < hx && Math.abs(b) < hz : hyp(a, b) < hx - 0.2) g.walk[r * g.cols + c] = 1; } for (let j = 0; j < map.hr; j++) for (let i = 0; i < map.hc; i++) { const a = i - W / 2 - x, b = j - D / 2 - z; if (hz ? Math.abs(a) < hx + 0.7 && Math.abs(b) < hz + 0.7 : hyp(a, b) < hx + 0.7) { const k = j * map.hc + i; map.heights[k] = 0; } } };
  interface Isle { x: number; z: number; R: number; doors: number[] } const isle = (x: number, z: number, R: number): Isle => { raw('sky_isle', x, z, 0.01, rng.next() * 6.28, R / 5); floor(x, z, R, 0); return { x, z, R, doors: [] }; };
  const mi = Math.round(rt.main.length / 2), M = rt.main.map((c, k) => { const p = at(c); return isle(p.x, p.z, k === mi ? 9.6 : k ? rng.range(7.4, 8.8) : 8); }), last = M[M.length - 1]!, end = isle(last.x, last.z - U - 6, 13); const S = rt.side.map((s) => { const p = at(s.cell); return { from: M[s.at]!, p: isle(p.x, p.z, 6.6) }; });
  // ── 飞桥：并排两幅，宽到能打架 ──
  const main: PathPoint[] = [], line = (a: Isle, b: Isle): void => { const L = hyp(b.x - a.x, b.z - a.z), n = Math.ceil(L / 1.6); for (let i = 0; i <= n; i++) main.push({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n, w: 5 }); };
  const bridge = (a: Isle, b: Isle): void => { const hor = Math.abs(a.x - b.x) > Math.abs(a.z - b.z), s = Math.sign(hor ? b.x - a.x : b.z - a.z), p0 = (hor ? a.x : a.z) + s * (a.R - 1.2), p1 = (hor ? b.x : b.z) - s * (b.R - 1.2), L = Math.abs(p1 - p0), n = Math.max(1, Math.ceil(L / 4)), c = (p0 + p1) / 2; for (let i = 0; i < n; i++) { const u = c + (i - (n - 1) / 2) * (L / n); if (hor) raw('sky_span', u, a.z, -0.03, 0); else raw('sky_span', a.x, u, -0.03, E); } if (hor) floor(c, a.z, L / 2 + 0.6, 4.1); else floor(a.x, c, 4.1, L / 2 + 0.6); a.doors.push(Math.atan2(b.x - a.x, b.z - a.z)); b.doors.push(Math.atan2(a.x - b.x, a.z - b.z)); };
  for (let k = 1; k < M.length; k++) { bridge(M[k - 1]!, M[k]!); line(M[k - 1]!, M[k]!); } bridge(last, end); line(last, end);
  // ── 踏台：两台沿之间一溜排开；risk 的那几块是橙的 ──
  const steps = (a: Isle, b: Isle, risk: (i: number, n: number) => boolean): PathPoint[] => { const L = hyp(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, d0 = a.R + 1.1, d1 = L - b.R - 1.1, n = Math.max(2, Math.ceil((d1 - d0) / 3.1) + 1), out: PathPoint[] = [{ x: a.x, z: a.z, w: 4 }]; for (let i = 0; i < n; i++) { const t = d0 + ((d1 - d0) * i) / (n - 1), x = a.x + ux * t, z = a.z + uz * t, bad = risk(i, n); floor(x, z, 1.75, 0); if (bad) map.hazards.push({ id: map.hazards.length + 1, kind: 'lift', x, z, r: 1.6, rot: rng.next() * 6.28, st: 0, t: 0, load: 0 }); else { raw('sky_lift', x, z, 0.02, rng.next() * 6.28); map.pads.push({ id: map.pads.length + 1, x, z }); } out.push({ x, z, w: 1.6 }); } out.push({ x: b.x, z: b.z, w: 4 }); a.doors.push(Math.atan2(ux, uz)); b.doors.push(Math.atan2(-ux, -uz)); return out; };
  const branches = S.map((s) => steps(s.from, s.p, () => false)); const node = (c: Cell): Isle | undefined => { const p = at(c); return [...M, ...S.map((s) => s.p)].find((q) => hyp(q.x - p.x, q.z - p.z) < 1); }; for (const [a, b] of rt.loops) { const p = node(a), q = node(b); if (p && q) branches.push(steps(p, q, (i, n) => i > 0 && i < n - 1)); }
  const s0 = M[0]!; finishGrid(map, s0.x, s0.z); g.risk = new Uint8Array(g.cols * g.rows); for (const h of map.hazards) for (let r = g.cz(h.z - 1.8); r <= g.cz(h.z + 1.8); r++) for (let c = g.cx(h.x - 1.8); c <= g.cx(h.x + 1.8); c++) if (g.inside(c, r)) g.risk[r * g.cols + c] = 1; map.spine = main; map.branches = branches.slice(0, S.length); const m = map.markers, c = M[mi]!;
  m.push({ id: 'start', kind: 'start', x: s0.x, z: s0.z + 2, dir: Math.PI }, { id: 'end', kind: 'end', x: end.x, z: end.z, dir: Math.PI }, { id: 'exit', kind: 'exit', x: end.x, z: end.z - 7.6, dir: 0 }, { id: 'lm0', kind: 'landmark', x: c.x, z: c.z + 1, dir: 0 }); if (def.waypoint) m.push({ id: 'waypoint', kind: 'waypoint', x: s0.x - 5, z: s0.z + 1.6, dir: 0 });
  for (const [k, i] of [Math.max(1, Math.round(M.length * 0.3)), M.length - 1].entries()) m.push({ id: 'cp' + k, kind: 'checkpoint', x: M[i]!.x + 3.6, z: M[i]!.z + 3.6, dir: 0 }); S.forEach((s, k) => m.push({ id: 'br' + k, kind: 'branch', x: s.p.x, z: s.p.z, dir: 0 }));
  // ── 台上：北沿立殿或天门，两角盘云柱，一株蟠桃；南沿偶有玉栏(有栏就打不下去) ──
  const clear = (I: Isle, a: number, w: number): boolean => I.doors.every((d) => Math.abs(Math.atan2(Math.sin(a - d), Math.cos(a - d))) > w), put = (id: string, x: number, z: number, r = 0, s = 1): boolean => { if (!has(id) || m.some((k) => hyp(k.x - x, k.z - z) < 2.4)) return false; addProp(map, id, x, z, r, s); map.props[map.props.length - 1]!.y = 0; return true; };
  const N = Math.PI, dress = (I: Isle, k: number): void => {
    for (const a of [N - 0.785, N + 0.785]) if (clear(I, a, 0.6)) put('sky_pillar', I.x + Math.sin(a) * (I.R - 0.9), I.z + Math.cos(a) * (I.R - 0.9));
    if (clear(I, N, 0.5) && I.R > 7) { if (k % 2) put('sky_hall', I.x, I.z - I.R + 1.6, 0, 0.85); else put('sky_peach', I.x + rng.range(-2, 2), I.z - I.R + 1.5, rng.next() * 6.28); } else for (const a of [N - 0.55, N + 0.55, N - 1.4]) if (clear(I, a, 0.42) && put('sky_peach', I.x + Math.sin(a) * (I.R - 1), I.z + Math.cos(a) * (I.R - 1), a, 0.9)) break;
    if (k % 3 === 1) for (let i = -1; i <= 1; i++) { const a = (i * 52 * N) / 180 * (5 / I.R), s = 1; if (clear(I, a, 0.85)) { const q = I.R - 0.45; put('sky_rail', I.x + Math.sin(a) * q, I.z + Math.cos(a) * q, a, s); } }
    // 祥云托底
    for (let i = 0; i < 7; i++) { const a = rng.next() * 6.28, r = I.R + rng.range(-0.5, 2.6); raw('sky_cloud', I.x + Math.sin(a) * r, I.z + Math.cos(a) * r, -rng.range(1.9, 3.4), rng.next() * 6.28, rng.range(0.8, 1.5)); }
  };
  // ── 断桥：没有去路的那一侧，原来也有桥。桥板一块低过一块，掉进云里 ──
  const dk = new Rng(`${def.id}:${seed}:deco`), broken = (I: Isle): void => { let n = 0; for (const a of dk.shuffle([0, E, -E, N, E / 2, -E / 2])) { if (n >= 2 || !clear(I, a, 0.62)) continue; const sx = Math.sin(a), cx = Math.cos(a); if ([...M, end, ...S.map((s) => s.p)].some((o) => o !== I && hyp(o.x - I.x - sx * (I.R + 8), o.z - I.z - cx * (I.R + 8)) < o.R + 5) || g.dist(I.x + sx * (I.R + 6), I.z + cx * (I.R + 6)) > -3) continue; n++; let r = I.R + 2.9, y = -1.3; for (let k = 0; k < 4; k++) { const o = dk.range(-0.5, 0.5) * k; raw('sky_deck', I.x + sx * r + cx * o, I.z + cx * r - sx * o, y, a + E + dk.range(-0.16, 0.16) * (k + 1), 1 - k * 0.06); r += 4.1 + k * 0.5; y -= 1.4 + k * 1.1; } } };
  M.forEach(broken); S.forEach((s) => broken(s.p)); broken(end);
  M.forEach(dress); S.forEach((s, k) => dress(s.p, k * 2)); dress({ ...end, doors: [...end.doors, N] }, 2); put('sky_gate', s0.x, s0.z - 3.4, 0, 0.9); put('sky_gate', end.x, end.z - 10.4, 0, 1.05); for (const a of [-1, 1]) { put('sky_hall', end.x + a * 9, end.z - 7.4, -a * 0.35, 0.9); put('sky_pillar', end.x + a * 11, end.z + 4.6); }
  // ── 远处：没人的碎台与残殿，沉在更低的云里 ──
  for (let i = 0; i < 700; i++) { const x = rng.range(-W / 2 + 4, W / 2 - 4), z = rng.range(-D / 2 + 4, D / 2 - 4), d = g.dist(x, z); if (d > -4) continue; if (d < -6.5 && i % 4 === 0 && !map.props.some((q) => /^sky_(hall|isle)$/.test(q.def) && hyp(q.x - x, q.z - z) < 13)) { const y = -rng.range(5, 10.5), s = rng.range(0.6, 0.95); raw('sky_isle', x, z, y, i, s); if (rng.chance(0.5)) raw('sky_hall', x, z - 0.6, y, 0, s * 0.8); else raw('sky_peach', x, z, y, i, s); } else if (i < 260) raw('sky_cloud', x, z, -rng.range(3, 8), rng.next() * 6.28, rng.range(1.2, 2.6)); }
  placeRewards(map, [main, ...map.branches], rng, S.map((s) => s.p)); placePacks(map, [main], rng); for (const s of S) if (!map.packs.some((p) => hyp(p.x - s.p.x, p.z - s.p.z) < 6)) map.packs.push({ pack: rng.pick(def.packs), x: s.p.x, z: s.p.z, rank: 'normal' }); return map;
};
export default gen;
