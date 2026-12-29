import type { AreaDef, PropRule } from '../data/types';
import { DB, need } from '../data/registry';
import { Rng } from '../core/rng';
import { TAU, clamp01, fbm2, hyp, noise2, smooth } from '../core/math';
import type { AreaMap } from './map';

/** 各生成器共用的拼装步骤。典型顺序：画 walk → finishGrid → shapeTerrain → 放地标/props → scatterProps → placePacks。 */

export interface PathPoint { x: number; z: number; w: number }
/** Catmull-Rom 细分控制点。 */
export function spline(pts: PathPoint[], step = 1.5): PathPoint[] {
  const out: PathPoint[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!, p1 = pts[i]!, p2 = pts[i + 1]!, p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    const n = Math.max(2, Math.ceil(hyp(p2.x - p1.x, p2.z - p1.z) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z), w: p1.w + (p2.w - p1.w) * t });
    }
  }
  out.push(pts[pts.length - 1]!); return out;
}
/** 刷一个带噪声边缘的圆形可走区。 */
export function carve(map: AreaMap, x: number, z: number, r: number, seed: number, rough = 0.28): void {
  const g = map.grid; const R = r * (1 + rough) + 1;
  const c0 = Math.max(6, g.cx(x - R)), c1 = Math.min(g.cols - 7, g.cx(x + R)), r0 = Math.max(6, g.cz(z - R)), r1 = Math.min(g.rows - 7, g.cz(z + R));
  for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) {
    const wx = g.wx(i), wz = g.wz(j); const k = 1 + (fbm2(wx * 0.16, wz * 0.16, seed, 3) - 0.5) * 2 * rough;
    if (hyp(wx - x, wz - z) < r * k) g.walk[j * g.cols + i] = 1;
  }
}
/** 清掉与起点不连通的小块并重建距离场。 */
export function finishGrid(map: AreaMap, sx: number, sz: number): void {
  const g = map.grid; const seen = new Uint8Array(g.walk.length); const st = [g.cz(sz) * g.cols + g.cx(sx)]; seen[st[0]!] = 1; let n = 0;
  while (st.length) { const k = st.pop()!; n++; for (const d of [1, -1, g.cols, -g.cols]) { const q = k + d; if (q >= 0 && q < seen.length && !seen[q] && g.walk[q]) { seen[q] = 1; st.push(q); } } }
  g.walk.set(seen); map.walkableArea = n * g.cell * g.cell; g.rebuild();
}
/**
 * 根据距离场塑形：可走区缓起伏；镜头(+Z)一侧的边界下切，背侧抬升，保证主角不被山挡住。
 */
export function shapeTerrain(map: AreaMap, seed: number): void {
  const { hc, hr, heights: H, grid: g, def } = map; const edge = def.theme.edge, relief = def.theme.relief;
  for (let j = 0; j < hr; j++) for (let i = 0; i < hc; i++) {
    const x = i - map.width / 2, z = j - map.depth / 2; let d = g.dist(x, z);
    if (i < 2 || j < 2 || i > hc - 3 || j > hr - 3) d = -8;
    let h = (fbm2(x * 0.045, z * 0.045, seed + 5, 3) - 0.5) * 2 * relief;
    if (d < 0.6) {
      const o = 0.6 - d, e = 1.2; const gz = g.dist(x, z + e) - g.dist(x, z - e);
      const north = smooth(-1.2, 1.2, gz);                       // 1 = 内侧在 +Z，即此处位于路的北侧(远离镜头)
      const rough = 0.7 + fbm2(x * 0.13, z * 0.13, seed + 9, 3) * 0.8;
      if (edge === 'hill') h += (Math.min(o, 14) * 0.95 * rough) * north - (Math.min(o, 9) * 0.75 * rough) * (1 - north);
      else if (edge === 'cliff') h += Math.min(o, 3) * 0.7 * north * rough - Math.min(o * 2.2, 16) * (1 - north * 0.9);
      else if (edge === 'void') h -= Math.min(o * o * 1.5, 30);
      else if (edge === 'water') h -= Math.min(o * 0.45, 2.2);
      else if (edge === 'wall') h += 0;
    }
    H[j * hc + i] = h;
  }
  for (let it = 0; it < 2; it++) blur(H, hc, hr);
}
function blur(a: Float32Array, w: number, h: number): void {
  const t = new Float32Array(a);
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; a[k] = (t[k]! * 4 + (t[k - 1]! + t[k + 1]! + t[k - w]! + t[k + w]!) * 2 + t[k - w - 1]! + t[k - w + 1]! + t[k + w - 1]! + t[k + w + 1]!) / 16; }
}
/** 默认涂色：沿 spine 铺路，场地边缘次地面，坡面岩石，低洼积水。 */
export function paintTerrain(map: AreaMap, seed: number, paths: PathPoint[][], roadW = 0.42): void {
  const { hc, hr, paint: P } = map; const road = new Float32Array(hc * hr);
  for (const path of paths) for (const p of path) {
    const R = Math.ceil(p.w * roadW + 3);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const c = Math.round(p.x + map.width / 2) + i, r = Math.round(p.z + map.depth / 2) + j; if (c < 0 || r < 0 || c >= hc || r >= hr) continue;
      const x = c - map.width / 2, z = r - map.depth / 2; const n = (fbm2(x * 0.2, z * 0.2, seed + 3, 3) - 0.5) * 2.4;
      const v = 1 - smooth(p.w * roadW - 0.8, p.w * roadW + 1.4, hyp(x - p.x, z - p.z) + n); const k = r * hc + c; if (v > road[k]!) road[k] = v;
    }
  }
  for (let j = 0; j < hr; j++) for (let i = 0; i < hc; i++) {
    const k = j * hc + i, x = i - map.width / 2, z = j - map.depth / 2; const d = map.grid.dist(x, z);
    const slope = i > 0 && j > 0 && i < hc - 1 && j < hr - 1 ? hyp(map.heights[k + 1]! - map.heights[k - 1]!, map.heights[k + hc]! - map.heights[k - hc]!) * 0.5 : 0;
    const veg = clamp01(smooth(0.42, 0.62, fbm2(x * 0.09, z * 0.09, seed + 21, 3)) + (1 - smooth(-0.5, 3.2, d)) * 0.85);
    const rock = smooth(0.42, 0.95, slope + (noise2(x * 0.3, z * 0.3, seed + 31) - 0.5) * 0.35);
    const wet = d > 0.4 ? smooth(0.56, 0.72, fbm2(x * 0.11, z * 0.11, seed + 41, 3)) : 0;
    P[k * 4] = road[k]! * 255; P[k * 4 + 1] = veg * (1 - road[k]! * 0.85) * 255; P[k * 4 + 2] = rock * 255; P[k * 4 + 3] = wet * 255;
  }
}

export function addProp(map: AreaMap, def: string, x: number, z: number, rot = 0, scale = 1, collide = true): void {
  const p = need(DB.props, def); map.props.push({ id: map.props.length + 1, def, x, z, rot, scale });
  if (collide && p.radius > 0 && !p.breakable) map.grid.stampCircle(x, z, p.radius * scale);
}
/** 按规则散布场景件。先大后小，避开标记点与路心。 */
export function scatterProps(map: AreaMap, rules: PropRule[], rng: Rng): void {
  const g = map.grid; const taken = new Map<number, { x: number; z: number; r: number }[]>();
  const key = (x: number, z: number) => Math.floor((x + 500) / 4) * 1000 + Math.floor((z + 500) / 4);
  const put = (x: number, z: number, r: number) => { const k = key(x, z); (taken.get(k) ?? taken.set(k, []).get(k)!).push({ x, z, r }); };
  const near = (x: number, z: number, r: number) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of taken.get(key(x + i * 4, z + j * 4)) ?? []) if (hyp(o.x - x, o.z - z) < o.r + r) return true; return false; };
  for (const p of map.props) put(p.x, p.z, need(DB.props, p.def).radius * p.scale + 0.3);
  for (const m of map.markers) put(m.x, m.z, m.kind === 'lore' ? 1.6 : 3.4);
  for (const rule of rules) {
    const def = need(DB.props, rule.prop); const total = Math.round((rule.density * map.width * map.depth) / 100); const [s0, s1] = rule.scale ?? [0.85, 1.2];
    for (let n = 0; n < total; n++) {
      const x = rng.range(-map.width / 2 + 3, map.width / 2 - 3), z = rng.range(-map.depth / 2 + 3, map.depth / 2 - 3); const d = g.dist(x, z);
      const road = map.paintAt(x, z, 0); const w = rule.where;
      const ok = w === 'any' ? d > -9 : w === 'path' ? d > 0.8 && road > 0.4 : w === 'field' ? d > 0.7 && road < 0.35 : w === 'edge' ? d > -1.6 && d < 0.9 : d < -0.8 && d > -14;
      if (!ok) continue; if (def.tall && w !== 'path' && rng.next() < 0.85 && (g.dist(x, z - 2.5) > 0.3 || g.dist(x, z - 5) > 0.3)) continue; // 高物少放在路南侧，免得挡住战斗
      const cl = rule.cluster ? rng.int(Math.ceil(rule.cluster / 2), rule.cluster) : 1;
      for (let c = 0; c < cl; c++) {
        const a = rng.next() * TAU, q = c ? rng.range(0.4, 0.5 + cl * 0.34) : 0; const px = x + Math.sin(a) * q, pz = z + Math.cos(a) * q; const s = rng.range(s0, s1); const r = def.radius * s;
        if (near(px, pz, r + (rule.minGap ?? (def.radius > 0 ? 0.35 : 0)))) continue;
        // 挡路件不得堵窄道
        const dd = g.dist(px, pz); if (def.radius > 0.25 && dd > 0 && dd < r + 1.5 && w !== 'edge') continue; if (def.radius > 0.25 && w === 'edge' && dd > 0.9) continue;
        addProp(map, rule.prop, px, pz, rng.next() * TAU, s); if (def.radius > 0) put(px, pz, r);
      }
    }
  }
}

/** 沿路径与分支布怪。首包离起点近(10 秒内首战)，精英均匀分布在中后段。 */
export function placePacks(map: AreaMap, paths: PathPoint[][], rng: Rng): void {
  const def = map.def; const packs = def.packs.map((id) => need(DB.packs, id)); const [lv] = def.level;
  const avail = packs.filter((p) => (p.minLevel ?? 0) <= lv + 3); const spots: { x: number; z: number; t: number }[] = []; const start = map.marker('start')!;
  const avg = avail.reduce((s, p) => s + p.members.reduce((q, m) => q + (m.count[0] + m.count[1]) / 2, 0), 0) / Math.max(1, avail.length);
  const want = Math.max(4, Math.round((def.density * map.walkableArea) / 100 / avg)); const gap = Math.max(9, Math.sqrt(map.walkableArea / want) * 0.72);
  const main = paths[0]!;
  // 固定首包：沿主路约 13m
  let acc = 0; for (let i = 1; i < main.length; i++) { acc += hyp(main[i]!.x - main[i - 1]!.x, main[i]!.z - main[i - 1]!.z); if (acc > 24) { spots.push({ x: main[i]!.x, z: main[i]!.z, t: 0 }); break; } }
  for (let tries = 0; tries < want * 60 && spots.length < want; tries++) {
    const pi = rng.chance(0.68) ? 0 : rng.int(0, paths.length - 1); const path = paths[pi]!; const i = rng.int(0, path.length - 1); const p = path[i]!;
    const a = rng.next() * TAU, q = rng.next() * p.w * 0.75; const x = p.x + Math.sin(a) * q, z = p.z + Math.cos(a) * q;
    if (map.grid.dist(x, z) < 1.6 || hyp(x - start.x, z - start.z) < 17) continue;
    if (spots.some((s) => hyp(s.x - x, s.z - z) < gap)) continue;
    spots.push({ x, z, t: pi === 0 ? i / path.length : 0.55 });
  }
  const order = spots.slice(1).sort((a, b) => a.t - b.t); const elites = new Set<object>(); const { blue, gold } = def.elites;
  const total = blue + gold; const list = order.filter((s) => s.t > 0.1);
  for (let e = 0; e < total && list.length; e++) { const s = list[Math.min(list.length - 1, Math.floor(((e + rng.range(0.2, 0.8)) / total) * list.length))]!; elites.add(s); }
  let ei = 0; const eliteN = elites.size;
  spots.forEach((s, i) => {
    const el = elites.has(s); const pool = avail.filter((p) => !el || p.elite !== false);
    const pack = i === 0 ? avail[0]! : rng.weighted(pool, (p) => p.weight);
    // 首个精英必为蓝，金在后段
    const rank = !el ? 'normal' : ++ei > eliteN - gold ? 'gold' : 'blue';
    map.packs.push({ pack: pack.id, x: s.x, z: s.z, rank });
  });
}
export function basePaths(def: AreaDef, seed: number): { rng: Rng } { return { rng: new Rng(`${def.id}:${seed}`) }; }
