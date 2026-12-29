import type { Rng } from '../core/rng';

/** 粗格路线：自底行蜿蜒到顶行的主链、挂在主链上的死路、以及少量回环。房间式地牢与村落共用。 */
export interface Cell { i: number; j: number }
export interface Route { main: Cell[]; side: { from: Cell; cell: Cell; at: number }[]; loops: [Cell, Cell][] }
const D = [[0, -1], [1, 0], [-1, 0], [0, 1]] as const; const key = (c: Cell): number => c.i * 64 + c.j; const adj = (a: Cell, b: Cell): boolean => Math.abs(a.i - b.i) + Math.abs(a.j - b.j) === 1;
/** split：主链第 split 格之前与之后不许有回环相通（封门用）。 */
export function route(rng: Rng, gx: number, gz: number, len: number, sides: number, loops: number, split = -1): Route {
  let main: Cell[] = [], bs = 1e9;
  for (let t = 0; t < 600 && bs > 0; t++) {
    const p: Cell[] = [{ i: rng.int(0, gx - 1), j: gz - 1 }], used = new Set([key(p[0]!)]);
    while (p.length < len + 3) { const c = p[p.length - 1]!; if (c.j === 0 && p.length >= len) break; const o = D.map(([a, b]) => ({ i: c.i + a, j: c.j + b })).filter((n) => n.i >= 0 && n.j >= 0 && n.i < gx && n.j < gz && !used.has(key(n))); if (!o.length) break; const n = rng.weighted(o, (q) => (q.j < c.j ? 1.4 : q.j > c.j ? 0.35 : 1.5)); used.add(key(n)); p.push(n); }
    if (p[p.length - 1]!.j !== 0) continue; const s = Math.abs(p.length - len); if (s < bs) { bs = s; main = p; }
  }
  const used = new Set(main.map(key)), side: Route['side'] = [], cand = rng.shuffle(main.slice(1).flatMap((c, k) => D.map(([a, b]) => ({ from: c, at: k + 1, cell: { i: c.i + a, j: c.j + b } }))).filter((n) => n.cell.i >= 0 && n.cell.j >= 0 && n.cell.i < gx && n.cell.j < gz));
  for (const n of cand) { if (side.length >= sides) break; if (used.has(key(n.cell))) continue; used.add(key(n.cell)); side.push(n); }
  const at = (c: Cell): number => { const k = main.findIndex((m) => key(m) === key(c)); return k >= 0 ? k : side.find((s) => key(s.cell) === key(c))?.at ?? -1; }; const all = [...main, ...side.map((s) => s.cell)], links: [Cell, Cell][] = [];
  for (const a of all) for (const b of all) { if (key(a) >= key(b) || !adj(a, b)) continue; const ia = at(a), ib = at(b); const im = main.some((m) => m === a) && main.some((m) => m === b); if (im && Math.abs(ia - ib) === 1 || side.some((s) => s.cell === a && s.from === b || s.cell === b && s.from === a)) continue; if (split >= 0 && (ia < split) !== (ib < split)) continue; links.push([a, b]); }
  return { main, side, loops: rng.shuffle(links).slice(0, loops) };
}
