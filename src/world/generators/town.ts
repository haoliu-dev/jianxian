import { Rng } from '../../core/rng';
import { fbm2, hyp, smooth } from '../../core/math';
import { AreaMap, type Generator } from '../map';
import { addDeck, addProp, carveBox, finishGrid, scatterProps, shapeTerrain } from '../build';

const N = Math.PI, E = Math.PI / 2, WEST = -Math.PI / 2;
/** 栖霞镇：手工布局。中央祈福树，环街七人，南门通山道，西门通荒祠村，东渡口下水，北门上雪岭。 */
const gen: Generator = (def, seed) => {
  const rng = new Rng(`${def.id}:town`), map = new AreaMap(def, seed, 104, 100), g = map.grid; const X0 = -23, X1 = 24, Z0 = -19, Z1 = 23;
  carveBox(map, X0, Z0, X1, Z1, 7, 0.2); carveBox(map, -3, Z1 - 2, 3, Z1 + 7); carveBox(map, X0 - 7, 1, X0 + 2, 7); carveBox(map, X1 - 2, 4.6, 37, 7.4); finishGrid(map, 0, 17); shapeTerrain(map, 11);
  // 河岸：x>30 渐入水下
  for (let j = 0; j < map.hr; j++) for (let i = 0; i < map.hc; i++) { const x = i - map.width / 2, z = j - map.depth / 2, k = j * map.hc + i; const o = x - (25.9 + (fbm2(z * 0.12, 3, 5, 2) - 0.5) * 3); if (o > -2.5) map.heights[k] = map.heights[k]! * (1 - smooth(-2.5, 0, o)) - Math.min(1.9, Math.max(0, o * 0.55)); const r = hyp(x, z - 2), way = x < 0 ? 4.2 : 4.2 + Math.min(1, x / 14) * 1.8, road = Math.max(1 - smooth(5, 6.4, r + (fbm2(x * 0.24, z * 0.24, 9, 2) - 0.5) * 3), 1 - smooth(1.5, 2.7, Math.min(z > -8 ? Math.abs(x) : 99, Math.abs(z - way)) + (fbm2(x * 0.3, z * 0.3, 19, 2) - 0.5) * 1.4)); map.paint[k * 4] = road * 255; map.paint[k * 4 + 1] = 0; map.paint[k * 4 + 2] = 0; map.paint[k * 4 + 3] = Math.max(0, (fbm2(x * 0.13, z * 0.13, 31, 3) - 0.55) * 1100); }
  const p = (id: string, x: number, z: number, rot = 0, s = 1): void => addProp(map, id, x, z, rot, s); const mk = (id: string, kind: (typeof map.markers)[number]['kind'], x: number, z: number, dir = 0, data?: string): void => { map.markers.push({ id, kind, x, z, dir, ...(data ? { data } : {}) }); };
  // 一站式中庭：渡石居中，左秘境祭坛、右铁匠铺，都在七步以内；摊位、茶桌、花木把石板围成一圈
  p('town_prayer_tree', 0, -3.7); addDeck(map, 'town_rift_altar', -6.7, 0.2, 0.4, 1.7, false); p('town_smithy', 7.7, -3.4, -0.3); p('town_apothecary', -8, -8.4, 0.3); p('town_story_shed', -12.6, 11, 0.5);
  for (const [id, x, z, r] of [['town_house_a', -1.2, -12.6, 0.04], ['town_house_b', 7.2, -10.6, -0.12], ['town_house_c', 15, -7.6, -0.25], ['town_house_a', 15.8, -14.6, -0.1], ['town_house_c', -16.8, -11.6, 0.3], ['town_house_a', -18.6, 13.6, E], ['town_house_b', -9.4, 17.6, N], ['town_house_c', 9.8, 17.8, N], ['town_house_a', 18, 14.2, WEST], ['town_house_b', -17.8, -3.2, E]] as const) p(id, x, z, r);
  for (let x = X0 + 1; x <= X1 + 1; x += 5) { if (x !== 3) p('town_wall', x, Z0 - 1.2, N); if (Math.abs(x) > 5) p('town_wall', x, Z1 + 1.4, 0); } for (const s of [-1, 1]) p('town_wall', s * 6.1, Z1 + 1.4, 0); for (let z = Z0 + 1.5; z < Z1 + 1; z += 5) if (Math.abs(z - 4) > 5) p('town_wall', X0 - 1.2, z, WEST); for (const s of [-1, 1]) p('town_wall', X0 - 1.2, 4 + s * 6.1, WEST);
  p('town_gate', 0, Z1 + 1.4, 0); p('town_gate', 3, Z0 - 1.2, N); p('town_gate', X0 - 1.2, 4, WEST); for (const [x, z] of [[X0 - 1.2, Z0 - 1.2], [X0 - 1.2, Z1 + 1.4], [X1 + 1.8, Z0 - 1.2], [X1 + 1.8, Z1 + 1.4]] as const) p('town_wall_corner', x, z);
  // 渡口：台面与岸齐平，柱入水
  for (const x of [28.1, 34.4]) { map.props.push({ id: map.props.length + 1, def: 'town_dock', x, z: 6, rot: E, scale: 1, y: -0.3 }); map.decks.push({ x, z: 6, rot: 0, hx: 3.5, hz: 1.4, y: 0.14, arch: 0 }); } g.stampBox(31.5, 3.9, 0, 6, 0.3); g.stampBox(31.5, 8.1, 0, 6, 0.3); for (const [x, z, r] of [[33, 9.8, E], [29.8, 14.5, E + 0.5]] as const) map.props.push({ id: map.props.length + 1, def: 'town_boat', x, z, rot: r, scale: 1, y: -0.8 });
  const near: (readonly [string, number, number, number, number?])[] = [
    // 灯笼串跨在四条路口上
    ['town_lantern_string', 0, 8.6, 0], ['town_lantern_string', 0, 15.4, 0], ['town_lantern_string', -10.2, 4.2, E], ['town_lantern_string', -17, 4.2, E], ['town_lantern_string', 10.4, 5.6, E], ['town_lantern_string', 17.6, 6, E], ['town_brazier', 3.9, 13.6, 0], ['town_brazier', -3.9, 9.4, 0], ['town_brazier', 21.6, 2.8, 0], ['town_brazier', 21.6, 9.2, 0],
    // 摊位茶桌：正面都朝渡石
    ['town_stall', -6.1, 7.7, 2.3], ['town_stall', 7.2, 8.4, -2.4], ['town_table_set', 6.1, 3.1, 0.3], ['town_table_set', 8.6, 2, -0.5], ['town_table_set', -10.4, 8, 0.4], ['town_table_set', -14, 7.6, -0.3],
    ['town_barrels', 4.3, -1.1, 0.4], ['town_barrels', -4.4, 6, 2], ['town_barrels', 9.6, 9.2, 1.4], ['crate', 5, 6.6, 0.4], ['crate', 4.4, 7.3, 1.1], ['jar', -7.6, 5.4, 0], ['jar', -8.2, 6, 1], ['jar', 4.7, -5.9, 0], ['town_firewood', 11.6, -2, 0.2], ['town_drying_rack', -5.6, 12.2, 0.5], ['town_drying_rack', 6.8, 12.6, -0.5], ['town_drying_rack', 19.4, -2.6, 0.2], ['cart', 12.6, 10.6, 1.9], ['well', -13.6, 0.2, 0], ['town_firewood', -13.4, -7.4, 0], ['crate', 13.6, 13, 0.2], ['stone_lantern_lit', -4.2, 1.9, 0], ['stone_lantern_lit', 4.2, 1.2, 0],
    // 银杏红枫压着檐角，花丛沿石板边一路排开
    ['vale_ginkgo', -11.8, -3.6, 0, 0.95], ['vale_maple', -9.8, 11.4, 2, 0.85], ['vale_ginkgo_b', 10.8, 8, 1, 0.9], ['vale_maple', 12.4, -4.6, 1.2, 0.95], ['vale_maple', -4.6, -9.6, 3.1, 0.85], ['vale_ginkgo_b', 3.4, -8.6, 0.6, 0.85], ['vale_ginkgo', 13.6, 2.2, 2.2, 0.85], ['vale_ginkgo_b', -16.4, 9.4, 0.4, 0.8], ['vale_maple', -5, 14.8, 0.6, 0.9], ['vale_ginkgo_b', 5, 15, 1.8, 0.9], ['vale_ginkgo', -20.4, 8.2, 2.9, 0.9], ['vale_maple', -20.8, -8, 2.4], ['vale_ginkgo_b', -11.4, -14.8, 0.4], ['vale_ginkgo', 20.4, -10, 1.1], ['vale_ginkgo_b', -4, 20, 2], ['vale_maple', 4, 20, 0.2, 0.8], ['vale_maple', 21, 19.4, 1.4], ['vale_ginkgo_b', -20, 19.4, 0], ['vale_pine', 9.4, -15.6, 0], ['vale_pine', -7.4, -16.4, 2],
    ['vale_bush', -5.6, -5.2, 0, 0.8], ['vale_bush', 9.6, 5, 0, 0.7], ['vale_bush', -8.4, 14, 0], ['vale_bush', 8.4, 14.4, 0], ['vale_bush', -9.2, 2, 0, 0.7], ['vale_bush', 2.9, 14.4, 0, 0.8], ['vale_bush', -3.2, 11.8, 0, 0.7], ['vale_rock', 19.4, 11, 0.6, 0.8], ['vale_rock', -20.6, 0, 0, 0.8]];
  for (const [id, x, z, r, k] of near) p(id, x, z, r, k ?? 1);
  // 石板外缘的花边：花多草少，路口留空
  for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.283, r = 6.5 + rng.range(-0.3, 1.1), x = Math.sin(a) * r, z = 2 + Math.cos(a) * r; if (map.paintAt(x, z, 0) < 0.5 && g.dist(x, z) > -0.4) map.props.push({ id: map.props.length + 1, def: rng.chance(0.6) ? 'vale_flowers' : 'vale_grass', x, z, rot: rng.next() * 6.28, scale: rng.range(1, 1.6) }); }
  // 水岸
  for (let i = 0; i < 26; i++) { const z = rng.range(Z0 + 2, Z1 - 1), x = 25.2 + rng.range(-0.6, 1.6); if (z < 2 || z > 10.5) map.props.push({ id: map.props.length + 1, def: 'vale_reeds', x, z, rot: rng.next() * 6.28, scale: rng.range(0.7, 1.15) }); } for (let i = 0; i < 16; i++) { const z = rng.range(Z0, Z1); if (z < 1 || z > 17) map.props.push({ id: map.props.length + 1, def: 'vale_lotus', x: rng.range(28, 35), z, rot: rng.next() * 6.28, scale: rng.range(0.8, 1.3), y: def.theme.water?.y ?? -0.6 }); }
  for (const [id, x, z, k] of [['vale_peak_a', 46, -26, 0.8], ['vale_peak_b', 44, 14, 0.7], ['vale_peak_b', -40, -30, 0.8]] as const) map.props.push({ id: map.props.length + 1, def: id, x, z, rot: rng.next() * 6.28, scale: k, y: -9 });
  mk('start', 'start', 0, 12.4, N); mk('gate_s', 'exit', 0, Z1 + 5.4, N); mk('gate_w', 'exit', X0 - 5.4, 4, E); mk('dock', 'exit', 34.6, 6.25, WEST); mk('gate_n', 'exit', 3, Z0 + 2.4); mk('waypoint', 'waypoint', 0, 3); mk('portal', 'exit', 4.6, 10.9); /* 回程门在落点(0,9)的右手边：人都往北走，手柄四米内按交互也够不着它；南门大道留空 */ mk('end', 'end', 0, -8); mk('rift', 'landmark', -5.6, 2.4);
  for (const [id, x, z, d] of [['wumu', -1, 0, 0], ['ouyecan', 5.6, -0.4, -0.5], ['baizhi', -7.6, -4.9, 0.4], ['weidu', 23.2, 3.7, -0.9], ['hanshiqi', 7.8, 1.2, -0.9], ['xiaoman', -4.1, 7.3, 0.9], ['asheng', -13.4, 1.9, 0.6]] as const) mk('npc_' + id, 'npc', x, z, d, id);
  // 闲逛镇民歇脚的地方：摊前、井边、檐下、水岸。人会在离点 1.4 米内站住，所以都离常走的路 2.6 米以上（tests/world.test.ts 守着）
  for (const [i, [x, z]] of ([[-4, 14.2], [11.5, 14.2], [12.4, 12.2], [-11.6, -0.8], [-11.4, -5.2], [-0.8, -9.9], [2.8, 16.2], [-16, 0.7], [12.4, 0], [20.4, 10], [-15.2, 10.1], [10, -7.2], [-2.8, 19.6]] as const).entries()) mk('stroll' + i, 'stroll', x, z);
  (def.lore ?? []).forEach((id, i) => mk(`lore${i}`, 'lore', 4.6 + i * 3, 20.6, 0, id)); map.spine = [{ x: 0, z: 21, w: 5 }, { x: 0, z: 17, w: 5 }, { x: 0, z: 9, w: 7 }, { x: 0, z: 3, w: 8 }, { x: 4, z: -3, w: 7 }, { x: 4, z: -10, w: 5 }]; scatterProps(map, def.props, rng);
  for (let i = 0; i < 14; i++) map.decals.push({ id: 'stain', x: rng.range(X0 + 2, X1 - 2), z: rng.range(Z0 + 2, Z1 - 2), rot: rng.next() * 6.28, scale: rng.range(1, 2.4) }); return map;
};
export default gen;
