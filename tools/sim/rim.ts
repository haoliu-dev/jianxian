import { DB } from '../../src/data/registry'; import { generateArea } from '../../src/world';
/** 图幅边缘抽查：离能走到的地方 16 米内，地面到了直边还没沉下去(落差不足 8 米)的有多少格，并给出最该看的站位。 */
export default function run(): void {
  for (const d of DB.areas.values()) { let cut = 0, near = 99, top = ''; for (let s = 1; s <= 3; s++) { let m; try { m = generateArea(d, s); } catch (e) { console.log(d.id, String(e).slice(0, 80)); break; }
    const { hc, hr, heights: H, grid: g } = m; for (let j = 0; j < hr; j++) for (let i = 0; i < hc; i++) { if (i && j && i < hc - 1 && j < hr - 1) continue; const x = i - m.width / 2, z = j - m.depth / 2; let b = 99, bx = 0, bz = 0; for (let v = -16; v <= 16; v += 2) for (let u = -16; u <= 16; u += 2) { const r = Math.hypot(u, v); if (r < b && r <= 16 && g.dist(x + u, z + v) > 0.4) { b = r; bx = x + u; bz = z + v; } } if (b > 16) continue; if (m.height(bx, bz) - H[j * hc + i]! < 8) { cut++; if (b < near) { near = b; top = `种子${s} 站(${bx.toFixed(0)},${bz.toFixed(0)}) 边(${x.toFixed(0)},${z.toFixed(0)}) 落差${(m.height(bx, bz) - H[j * hc + i]!).toFixed(1)}`; } } } }
    console.log(d.id.padEnd(18), d.theme.edge.padEnd(6), d.theme.cloudsea ? '云海' : d.theme.water ? '水面' : '', '平切格', cut, cut ? `最近 ${near.toFixed(0)}m ${top}` : ''); }
}
