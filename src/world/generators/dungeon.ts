import { Rng } from '../../core/rng';
import { fbm2, hyp } from '../../core/math';
import { AreaMap, type Generator } from '../map';
import { addDeck, addProp, finishGrid, placePacks, placeRewards, scatterProps, spline, type PathPoint } from '../build';
import { route, type Cell } from '../lattice';

const L = 4, U = 9; // 4 米一格；9 格一个房位
type Kind = 'start' | 'plain' | 'hall' | 'army' | 'coffins' | 'altar' | 'urns' | 'pit';
interface Room { x0: number; z0: number; w: number; h: number; kind: Kind; cx: number; cz: number }

/**
 * 房间式地牢：粗格蜿蜒主链 + 死路侧室 + 回环，墙按 4 米模数拼，近侧矮墙不挡视线。
 * params: gx,gz 房位数；rooms 主链房数；sides 侧室；loops 回环；set 件套前缀(dun)；bossSeal Boss 场中央件
 */
const gen: Generator = (def, seed) => {
  const rng = new Rng(`${def.id}:${seed}`), P = def.layout.params ?? {}, gx = Number(P.gx ?? 4), gz = Number(P.gz ?? 4), nRooms = Number(P.rooms ?? 8), S = String(P.set ?? 'dun');
  const boss = !!def.boss, top = boss ? 12 : 0, C = gx * U + 4, R = gz * U + 4 + top, map = new AreaMap(def, seed, C * L, R * L), F = new Uint8Array(C * R); const wx = (i: number): number => i * L - (C * L) / 2, wz = (j: number): number => j * L - (R * L) / 2; const on = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < C && j < R && F[j * C + i]! > 0;
  const box = (x: number, z: number, w: number, h: number, v = 1): void => { for (let j = z; j < z + h; j++) for (let i = x; i < x + w; i++) if (i > 0 && j > 0 && i < C - 1 && j < R - 1) F[j * C + i] = v; };
  const mid = Math.floor(nRooms / 2), rt = route(rng, gx, gz, nRooms, Number(P.sides ?? 5), Number(P.loops ?? 2), mid + 1), M = rt.main; const kinds: Kind[] = ['army', 'coffins', 'urns', 'plain', 'altar', 'coffins', 'army']; let kn = rng.int(0, 6);
  const mk = (c: Cell, kind: Kind, big: boolean): Room => { const w = big ? 7 : rng.int(5, 7), h = big ? 7 : rng.int(5, 6), x0 = 2 + c.i * U + rng.int(1, 8 - w), z0 = 2 + top + c.j * U + rng.int(1, 8 - h); box(x0, z0, w, h); if (!big && kind !== 'start' && rng.chance(0.4)) for (const [a, b] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]] as const) F[(z0 + b) * C + x0 + a] = 0; else if (!big && w >= 6 && h >= 6 && rng.chance(0.4)) box(x0 + 2, z0 + 2, w - 4, h - 4, 0); return { x0, z0, w, h, kind, cx: wx(x0 + w / 2), cz: wz(z0 + h / 2) }; };
  const rooms: Room[] = M.map((c, k) => mk(c, k === 0 ? 'start' : k === mid ? 'hall' : kinds[kn++ % 7]!, k === mid)), sides = rt.side.map((s) => mk(s.cell, kinds[kn++ % 7]!, false)); const at = (c: Cell): Room => { const k = M.findIndex((m) => m.i === c.i && m.j === c.j); return k >= 0 ? rooms[k]! : sides[rt.side.findIndex((s) => s.cell.i === c.i && s.cell.j === c.j)]!; };
  // ── 过道：两房重叠的行/列里取一道，宽 2 格；门洞处宽 1 格 ──
  const doors: { x: number; z: number; rot: number; gate: string }[] = [], cors: { x: number; z: number; rot: number; len: number; wide: number; gate: boolean }[] = [];
  const link = (a: Room, b: Room, wide: number, gate = ''): PathPoint[] => {
    const hor = Math.abs(a.cx - b.cx) > Math.abs(a.cz - b.cz); if (hor ? a.x0 > b.x0 : a.z0 > b.z0) return link(b, a, wide, gate).reverse(); const lo = hor ? Math.max(a.z0, b.z0) : Math.max(a.x0, b.x0), hi = hor ? Math.min(a.z0 + a.h, b.z0 + b.h) : Math.min(a.x0 + a.w, b.x0 + b.w); const s = rng.int(lo + (hi - lo > wide + 1 ? 1 : 0), Math.max(lo, hi - wide - (hi - lo > wide + 1 ? 1 : 0))), e0 = hor ? a.x0 + a.w : a.z0 + a.h, e1 = hor ? b.x0 : b.z0;
    // 八角房缺角时补一格，保证接得上
    if (hor) box(e0 - 2, s, e1 - e0 + 4, wide); else box(s, e0 - 2, wide, e1 - e0 + 4); const c = (s + wide / 2), m = (e0 + e1) / 2; const x = wx(hor ? m : c), z = wz(hor ? c : m); cors.push({ x, z, rot: hor ? Math.PI / 2 : 0, len: (e1 - e0) * L, wide, gate: !!gate }); if (gate) doors.push({ x, z, rot: hor ? Math.PI / 2 : 0, gate });
    const p = (q: number): PathPoint => ({ x: wx(hor ? q : c), z: wz(hor ? c : q), w: wide * 1.7 }); return [p(e0), p(m), p(e1)];
  };
  const line: PathPoint[] = [], brs: PathPoint[][] = []; const node = (r: Room): PathPoint => ({ x: r.cx, z: r.cz, w: Math.min(r.w, r.h) * L * 0.46 });
  rooms.forEach((r, k) => { if (k) line.push(...link(rooms[k - 1]!, r, k === mid + 1 ? 1 : 2, k === mid + 1 ? 'gate1' : '')); line.push(node(r)); }); rt.side.forEach((s, k) => { const a = rooms[s.at]!, b = sides[k]!; brs.push([node(a), ...link(a, b, rng.chance(0.5) ? 1 : 2), node(b)]); }); for (const [a, b] of rt.loops) link(at(a), at(b), 1);
  let arena = { x: 0, z: 0 }; if (boss) { const l = rooms[rooms.length - 1]!, i = Math.round(l.x0 + l.w / 2 - 0.5), a0 = Math.max(1, Math.min(C - 11, i - 4)); box(a0, 1, 9, 9); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [8, 0], [7, 0], [8, 1], [0, 8], [8, 8], [0, 7], [1, 8], [7, 8], [8, 7]] as const) F[(1 + b) * C + a0 + a] = 0; const lane = Math.max(a0 + 2, Math.min(a0 + 6, i)); box(lane, 9, 1, l.z0 - 9 + 1); arena = { x: wx(a0 + 4.5), z: wz(5.5) }; const z = wz(l.z0 - 0.5); doors.push({ x: wx(lane + 0.5), z, rot: 0, gate: 'gate2' }); line.push({ x: wx(lane + 0.5), z, w: 1.7 }, { x: wx(lane + 0.5), z: wz(9.5), w: 1.7 }, { ...arena, w: 15 }); }
  // ── 地面、距离场 ──
  const g = map.grid; for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) if (on(Math.floor((g.wx(i) + (C * L) / 2) / L), Math.floor((g.wz(j) + (R * L) / 2) / L))) g.walk[j * g.cols + i] = 1; const st = rooms[0]!; finishGrid(map, st.cx, st.cz + ((st.h * L) / 2 - 2)); const ns = rng.int(1, 1e6);
  for (let j = 0; j < map.hr; j++) for (let i = 0; i < map.hc; i++) { const x = i - map.width / 2, z = j - map.depth / 2, d = g.dist(x, z), k = (j * map.hc + i) * 4; map.heights[j * map.hc + i] = d > 0 ? (fbm2(x * 0.1, z * 0.1, ns, 2) - 0.5) * def.theme.relief : 0; map.paint[k + 1] = Math.min(255, Math.max(0, (fbm2(x * 0.13, z * 0.13, ns + 4, 3) - 0.5) * 900 + (d < 1.6 ? 120 : 0))); map.paint[k + 3] = Math.max(0, (fbm2(x * 0.16, z * 0.16, ns + 9, 3) - 0.56) * 1200); }
  const path = spline(line, 1.5), branches = brs.map((b) => spline(b, 1.5)); map.spine = path; map.branches = branches; for (const p of path) if (p.w < 5 || rng.chance(0.5)) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const i = Math.round(p.x + map.width / 2) + a, j = Math.round(p.z + map.depth / 2) + b; if (i >= 0 && j >= 0 && i < map.hc && j < map.hr) map.paint[(j * map.hc + i) * 4] = Math.max(map.paint[(j * map.hc + i) * 4]!, 210 - (Math.abs(a) + Math.abs(b)) * 40); }
  // ── 墙：背侧高、近侧矮 ──
  const tall = new Map<number, number>(), vtx = (i: number, j: number, v: number, dir: number): void => { const k = j * 512 + i, o = tall.get(k) ?? 0; tall.set(k, o | v | dir); }; const wall = (x: number, z: number, rot: number, low: boolean): void => { const r = rng.next(); addProp(map, low ? `${S}_wall_low` : r < 0.09 ? `${S}_wall_mural` : r < 0.15 ? `${S}_wall_broken` : `${S}_wall`, x, z, rot); };
  const slots: { x: number; z: number; face: number; i: number; j: number; low: boolean }[] = [];
  for (let j = 1; j < R; j++) for (let i = 1; i < C; i++) {
    const n = on(i, j - 1), s = on(i, j), w = on(i - 1, j); if (n !== s) { const low = n, x = wx(i + 0.5), z = wz(j); wall(x, z, low ? Math.PI : 0, low); vtx(i, j, low ? 1 : 2, 4); vtx(i + 1, j, low ? 1 : 2, 8); slots.push({ x, z: z + (low ? -1 : 1) * 1.15, face: low ? Math.PI : 0, i, j: low ? j - 1 : j, low }); }
    if (w !== s) { const x = wx(i), z = wz(j + 0.5); wall(x, z, s ? Math.PI / 2 : -Math.PI / 2, false); vtx(i, j, 2, 16); vtx(i, j + 1, 2, 32); slots.push({ x: x + (s ? 1 : -1) * 1.15, z, face: s ? Math.PI / 2 : -Math.PI / 2, i: s ? i : i - 1, j, low: false }); }
  }
  for (const [k, v] of tall) { const d = v & 60; if (d === 12 || d === 48) continue; addProp(map, v & 2 ? `${S}_pier` : `${S}_pier_low`, wx(k % 512), wz(Math.floor(k / 512))); }
  for (const c of cors) if (c.wide === 1 && !c.gate && c.len >= 8) addProp(map, `${S}_arch`, c.x, c.z, c.rot);
  // ── 标记 ──
  const m = map.markers, s0 = { x: st.cx, z: st.cz + (st.h * L) / 2 - 3.2 }; const S0 = g.nearest(s0.x, s0.z, 1.4, 8) ?? s0; m.push({ id: 'start', kind: 'start', x: S0.x, z: S0.z, dir: Math.PI }); if (def.waypoint) { const w = g.nearest(S0.x + 5.5, S0.z - 3, 1.6, 6) ?? S0; m.push({ id: 'waypoint', kind: 'waypoint', x: w.x, z: w.z, dir: 0 }); }
  const last = rooms[rooms.length - 1]!; m.push({ id: 'end', kind: 'end', x: last.cx, z: last.cz, dir: Math.PI }); if (boss) m.push({ id: 'boss', kind: 'boss', x: arena.x, z: arena.z + 3.4, dir: 0 }); const hall = rooms[mid]!; m.push({ id: 'lm0', kind: 'landmark', x: hall.cx, z: hall.cz, dir: 0 }); for (const d of doors) m.push({ id: d.gate, kind: 'gate', x: d.x, z: d.z, dir: d.rot });
  sides.forEach((r, k) => { const q = g.nearest(r.cx, r.cz, 1.2, 10) ?? { x: r.cx, z: r.cz }; m.push({ id: `br${k}`, kind: 'branch', x: q.x, z: q.z, dir: 0 }); }); const cps = boss ? [mid - 1, rooms.length - 1] : [mid]; cps.forEach((k, n) => { const r = rooms[k]!, q = g.nearest(r.cx + 3, r.cz + 2, 1.4, 8) ?? { x: r.cx, z: r.cz }; m.push({ id: `cp${n}`, kind: 'checkpoint', x: q.x, z: q.z, dir: 0 }); });
  // ── 陈设 ──
  if (boss && P.bossSeal) addDeck(map, String(P.bossSeal), arena.x, arena.z, 0, 3.2); const inRoom = (r: Room, i: number, j: number): boolean => i >= r.x0 && j >= r.z0 && i < r.x0 + r.w && j < r.z0 + r.h; const clear = (x: number, z: number, r: number): boolean => !m.some((k) => hyp(k.x - x, k.z - z) < r) && !doors.some((d) => hyp(d.x - x, d.z - z) < 4.5);
  /** 靠墙格位旁边是过道口就不摆，免得堵门。 */
  const mouth = (r: Room, i: number, j: number): boolean => { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (on(i + a, j + b) && !inRoom(r, i + a, j + b)) return true; return false; };
  for (const r of [...rooms, ...sides]) {
    const my = rng.shuffle(slots.filter((s) => inRoom(r, s.i, s.j) && !mouth(r, s.i, s.j) && clear(s.x, s.z, 2.4))); let lit = r.kind === 'hall' ? 4 : 2; const used: { x: number; z: number }[] = []; const ok = (s: { x: number; z: number }): boolean => used.every((u) => hyp(u.x - s.x, u.z - s.z) > 2.6);
    for (const s of my) if (lit > 0 && !s.low && used.every((u) => hyp(u.x - s.x, u.z - s.z) > 9)) { addProp(map, `${S}_brazier`, s.x, s.z, s.face); used.push(s); lit--; }
    if (r.kind === 'hall' || r.kind === 'army' && rng.chance(0.4)) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { const x = r.cx + a * (r.w * L * 0.5 - 6.4), z = r.cz + b * (r.h * L * 0.5 - 6.4); if (g.dist(x, z) > 2) addProp(map, `${S}_pillar`, x, z); }
    const pick: Record<Kind, string[]> = { start: ['figurine', 'candles', 'urns'], plain: ['bones', 'urns', 'rubble', 'candles'], hall: ['figurine', 'figurine', 'candles'], army: ['figurine', 'figurine', 'figurine', 'figurine_broken'], coffins: ['coffin_upright', 'coffin_upright', 'bones', 'candles'], altar: ['candles', 'chains', 'figurine'], urns: ['urns', 'urns', 'bones', 'figurine_broken'], pit: [] }; const n = r.kind === 'plain' ? 0.35 : 0.62;
    for (const s of my) { if (!ok(s) || rng.next() > n) continue; const k = rng.pick(pick[r.kind]); if (s.low && /figurine$|coffin/.test(k)) continue; if (k === 'chains') { if (!s.low) continue; addProp(map, `${S}_chains`, s.x, s.z, s.face); } else if (k === 'figurine' && r.kind === 'army') for (const o of [-1.1, 0, 1.1]) addProp(map, `${S}_figurine`, s.x + Math.cos(s.face) * o, s.z - Math.sin(s.face) * o, s.face); else addProp(map, `${S}_${k}`, s.x, s.z, s.face + (/bones|urns|rubble|candles/.test(k) ? rng.range(-0.5, 0.5) : 0)); used.push(s); }
    if (r.kind === 'coffins') for (let a = -1; a <= 1; a++) for (const b of [-1, 1]) { const x = r.cx + a * 4.6, z = r.cz + b * 3.6; if (g.dist(x, z) > 2.4 && clear(x, z, 3) && rng.chance(0.75)) addProp(map, `${S}_sarcophagus`, x, z, rng.chance(0.5) ? 0 : Math.PI); }
  }
  if (boss) for (let k = 0; k < 8; k++) { const a = (k + 0.5) * 0.7854, q = g.nearest(arena.x + Math.sin(a) * 16.6, arena.z + Math.cos(a) * 16.6, 0.9, 5); if (q) addProp(map, `${S}_brazier`, q.x, q.z, a); }
  // ── 机关：主路后半的宽过道 ──
  let tn = 0; for (const c of cors) { if (c.wide !== 2 || c.len < 8 || tn >= 3 || hyp(c.x - S0.x, c.z - S0.z) < 30 || rng.chance(0.35)) continue; tn++; const ca = Math.cos(c.rot), sa = Math.sin(c.rot); if (tn === 2) { for (const o of [-2, 2]) { const x = c.x - ca * 3.1 + sa * o, z = c.z + sa * 3.1 + ca * o, f = c.rot + Math.PI / 2; addProp(map, `${S}_trap_firehead`, x, z, f); m.push({ id: `trap${m.length}`, kind: 'trap', x, z, dir: f, data: 'fire' }); } } else for (const o of [-2.2, 2.2]) for (const q of [-1, 1]) { if ((o > 0) === (q > 0) && rng.chance(0.4)) continue; m.push({ id: `trap${m.length}`, kind: 'trap', x: c.x + ca * q * 1.5 + sa * o, z: c.z - sa * q * 1.5 + ca * o, dir: c.rot, data: 'spikes' }); } }
  // 残碑与奖励、怪包
  const pre = boss ? path.slice(0, Math.floor(path.length * 0.86)) : path; placeRewards(map, [pre, ...branches], rng, sides.map((r) => ({ x: r.cx, z: r.cz }))); scatterProps(map, def.props, rng); placePacks(map, [pre, ...branches, ...branches], rng);
  for (let i = 0; i < 160; i++) { const p = rng.pick(rng.pick([path, ...branches])), x = p.x + rng.range(-p.w, p.w), z = p.z + rng.range(-p.w, p.w); if (g.dist(x, z) > 0.8) map.decals.push({ id: rng.pick(['stain', 'scorch']), x, z, rot: rng.next() * 6.28, scale: rng.range(1, 2.6) }); }
  return map;
};
export default gen;
