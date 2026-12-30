import { expect, it } from 'vitest';
import { DB } from '../src/data/registry';
import { RouteField } from '../src/render/route';
import { generateArea } from '../src/world';

it('引路：每个区从起点到每个要紧地标都走得到，全程不穿墙、不回头', () => {
  expect(DB.areas.size).toBeGreaterThan(8); for (const def of DB.areas.values()) {
    const map = generateArea(def, 7), g = map.grid, s = map.marker('start') ?? map.markers[0]!, f = new RouteField();
    for (const t of map.markers.filter((k) => ['exit', 'boss', 'end', 'landmark'].includes(k.kind)).slice(0, 5)) {
      f.start(g, t.x, t.z, false); f.step(1e9); let d = f.distance(s.x, s.z); expect(d, `${def.id} ${t.kind}`).toBeLessThan(1e4); let p = { x: s.x, z: s.z };
      for (let i = 0; i < 60 && d > 1.5; i++) { const path = f.path(p.x, p.z, 15); for (const q of path.slice(1)) expect(g.dist(q.x, q.z), `${def.id} 穿墙`).toBeGreaterThan(0.2); p = path[path.length - 1]!; const n = f.distance(p.x, p.z); expect(n, `${def.id} 没靠近`).toBeLessThan(d); d = n; }
      expect(d).toBeLessThanOrEqual(1.5);
    }
  }
});

it('主角站得住的地方都查得到去路：贴着墙也不会退回直指目标、指进岩壁', () => {
  const bad: string[] = []; for (const def of DB.areas.values()) for (const seed of [7, 7919, 224819668, 473621975]) {
    const map = generateArea(def, seed), g = map.grid, f = new RouteField(), t = map.marker('start') ?? map.markers[0]!, R = 0.42, q = g.nearest(t.x, t.z, R)!, seen = new Uint8Array(g.cols * g.rows), st = [g.cz(q.z) * g.cols + g.cx(q.x)]; f.start(g, t.x, t.z, false); f.step(1e9);
    seen[st[0]!] = 1; let n = 0, miss = 0; while (st.length) { const k = st.pop()!, x = g.wx(k % g.cols), z = g.wz(Math.floor(k / g.cols)); n++; if (f.distance(x, z) === Infinity || f.path(x, z, 15).length < 2) miss++; for (const d of [1, -1, g.cols, -g.cols]) { const m = k + d; if (m >= 0 && m < seen.length && !seen[m] && g.sdf[m]! >= R) { seen[m] = 1; st.push(m); } } }
    if (miss) bad.push(`${def.id}#${seed} ${miss}/${n} 格没有去路`);
  }
  expect(bad).toEqual([]);
}, 120_000);

it('人在窄缝里：去路从脚下起，不隔着墙指', () => {
  for (const [seed, x, z, tx, tz] of [[736368959, 33.3795, -27.4307, 6.08, -37.1], [405922744, -28.2803, -42.2371, 23.5, -40.6]] as const) {
    const g = generateArea(DB.areas.get('huangci_village')!, seed).grid, f = new RouteField(); f.start(g, tx, tz, false); f.step(1e9); const a = f.path(x, z, 15)[1]!; expect(g.clear(x, z, a.x, a.z, 0.4), `${seed} 起步指向 ${a.x.toFixed(1)},${a.z.toFixed(1)}`).toBe(true);
  }
});
