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
