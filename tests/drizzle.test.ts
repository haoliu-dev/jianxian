import { describe, expect, it } from 'vitest';
import { hardGrid } from '../src/render/weather';
import { DB } from '../src/data/registry';
import { generateArea } from '../src/world';

describe('晴天小雨的水圈', () => {
  it('石板路、桥面和水面起圈, 草地不起', () => {
    const map = generateArea(DB.areas.get('qixia_town')!, 11), g = hardGrid(map), at = (x: number, z: number): [number, number] => { const k = (Math.round(z + map.depth / 2) * map.hc + Math.round(x + map.width / 2)) * 2; return [g[k]!, g[k + 1]!]; };
    let road = 0, lawn = 0; for (let j = 0; j < map.hr; j++) for (let i = 0; i < map.hc; i++) { const x = i - map.width / 2, z = j - map.depth / 2, near = map.decks.some((d) => Math.hypot(d.x - x, d.z - z) < d.hx + d.hz + 2) || map.streams.some((s) => s.some((q) => Math.hypot(q.x - x, q.z - z) < q.w + 2)); if (near || map.grid.dist(x, z) < 1) continue; const p = map.paintAt(x, z, 0); if (p > 0.9) { road++; expect(at(x, z)[1]).toBe(1); } else if (p < 0.1) { lawn++; expect(at(x, z)[1]).toBe(0); } }
    expect(road).toBeGreaterThan(20); expect(lawn).toBeGreaterThan(20);
    for (const d of map.decks) { const [y, h] = at(d.x, d.z); expect(h).toBe(1); expect(y).toBeGreaterThan(d.y - 0.1); }
  });
});
