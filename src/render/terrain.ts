import * as THREE from 'three';
import type { AreaMap } from '../world';
import { assets } from './assets';
import { GLSL_NOISE, U } from './globals';

/**
 * 地形材质库：每种地材是一段 GLSL，给定可平铺坐标 p(0..1)，返回 vec4(颜色, 高度) 并写 rough。
 * 可用 tex 指定 manifest.textures 里的底图，glsl 里以 T（rgb+高度）取得。
 * 用 tn(p,频率)/tv(p,频率)/tv3 取可平铺噪声/细胞。新增地材=在 GROUND 加一项。
 */
export const GROUND: Record<string, { scale: number; glsl: string; tex?: string; /** 铺出来的石道：按两米一块、隔行错半块的砖缝整块取舍，不从砖中间切 */ crisp?: boolean; /** 涂到六成处压灰压暗(路中央)，涂满处(边沿)原色 */ pale?: boolean }> = {
  mud: { scale: 4.2, glsl: `float a = tn(p, 4.), b = tn(p + .37, 11.), c = tn(p + .71, 34.); float peb = 1. - smoothstep(.0, .42, tv(p, 15.)); peb *= step(.52, tn(p + .2, 7.)); float h = a * .5 + b * .28 + c * .16 + peb * .34; vec3 col = mix(vec3(.13, .105, .082), vec3(.30, .245, .185), a * .7 + c * .35); col = mix(col, vec3(.34, .32, .29) * (.7 + c * .5), peb * .75); col *= .72 + b * .5; rough = mix(.92, .7, 1. - h); return vec4(col, h);` },
  litter: { scale: 4.2, tex: 'ground_leaves', glsl: `float a = tn(p, 4.), b = tn(p + .37, 11.), c = tn(p + .71, 34.); float peb = (1. - smoothstep(0., .38, tv(p + .3, 20.))) * step(.58, tn(p + .2, 7.)); float h = a * .4 + b * .28 + c * .16 + peb * .3; vec3 col = mix(vec3(.115, .10, .085), vec3(.27, .235, .19), a * .7 + c * .35); col = mix(col, vec3(.31, .30, .28) * (.7 + c * .5), peb * .7); col *= .72 + b * .5; float l = smoothstep(.42, .62, tn(p + .11, 4.)); vec3 lf = T.rgb * 1.35; lf = mix(vec3(dot(lf, vec3(.33))), lf, .7); col = mix(col, lf, l); h = mix(h, .2 + T.a * .7, l * .8); rough = mix(.92, .7, 1. - h); return vec4(col, h);` },
  cobble: { scale: 3.4, glsl: `vec2 q = p + (vec2(tn(p, 5.), tn(p + .5, 5.)) - .5) * .05; vec3 v = tv3(q, 19.); float bury = smoothstep(.34, .56, tn(p + .81, 5.) * .75 + v.z * .25); float gap = smoothstep(.0, .3 + tn(p + .6, 9.) * .2, v.y - v.x) * mix(.25, 1., bury); float dome = 1. - smoothstep(0., .75, v.x); float n = tn(p, 40.), m = tn(p + .3, 14.); float h = .16 + gap * (.3 + dome * .22 + v.z * .22) + n * .1; vec3 col = mix(vec3(.20, .19, .175), vec3(.33, .31, .28), v.z * v.z) * (.68 + m * .5 + n * .18); col = mix(vec3(.17, .155, .13) * (.7 + n * .6), col, gap); col = mix(col, vec3(.17, .2, .12), smoothstep(.55, .8, tn(p + .8, 6.)) * .55 * (1. - dome * .5)); rough = mix(.95, .68, gap); return vec4(col, h);` },
  slab: { scale: 4.0, glsl: `vec2 g = p * vec2(4., 6.); g.x += mod(floor(g.y), 2.) * .5; vec2 id = floor(g), f = fract(g); float e = min(min(f.x, 1. - f.x) * 1.5, min(f.y, 1. - f.y)); float r = hash2(mod(id, vec2(4., 6.))); float gap = smoothstep(.02, .07, e + (tn(p, 22.) - .5) * .05); float n = tn(p, 30.), m = tn(p + .4, 9.); float crack = smoothstep(.86, .95, 1. - abs(tn(p + r, 7.) * 2. - 1.)) * step(.5, r); float h = gap * (.6 + r * .2 + m * .12) - crack * .3 + n * .06; vec3 col = mix(vec3(.27, .265, .26), vec3(.40, .385, .36), r) * (.66 + m * .5 + n * .2) * (1. - crack * .5); col = mix(vec3(.08, .075, .07), col, gap); rough = mix(.95, .6, gap); return vec4(col, h);` },
  grass: { scale: 4.0, tex: 'ground_grass', glsl: `float a = tn(p, 5.), c = tn(p + .6, 50.); rough = .95; return vec4(T.rgb * (1.05 + a * .5 + c * .25), T.a);` },
  gravel: { scale: 4.0, tex: 'ground_gravel', glsl: `rough = .88; return vec4(T.rgb * 1.4, T.a);` },
  flagstone: { scale: 4.0, tex: 'ground_slab', glsl: `rough = .8; return vec4(T.rgb * 1.3, T.a);` },
  scorched: { scale: 4.0, tex: 'ground_scorched', glsl: `rough = .9; return vec4(T.rgb * 1.4, T.a);` },
  leafbed: { scale: 4.0, tex: 'ground_leaves', glsl: `rough = .9; return vec4(T.rgb * 1.4, T.a);` },
  rock: { scale: 6.0, glsl: `float a = tn(p, 3.), b = 1. - abs(tn(p + .2, 7.) * 2. - 1.), c = tn(p + .5, 26.); vec3 v = tv3(p, 4.); float h = a * .4 + b * .35 + c * .12 + (v.y - v.x) * .25; vec3 col = mix(vec3(.15, .155, .165), vec3(.36, .355, .345), a * .5 + b * .5) * (.62 + c * .6); col = mix(col, vec3(.15, .18, .11), smoothstep(.55, .75, tn(p + .9, 5.)) * .6); rough = .82; return vec4(col, h);` },
  snow: { scale: 5.0, glsl: `float a = tn(p, 3.), b = tn(p + .3, 12.), c = tn(p + .7, 60.); float h = a * .6 + b * .3 + c * .06; vec3 col = mix(vec3(.55, .62, .72), vec3(.86, .89, .93), a * .6 + b * .4) * (.92 + c * .12); rough = .75; return vec4(col, h);` },
  ash: { scale: 4.5, glsl: `float a = tn(p, 5.), b = tn(p + .3, 17.), c = tn(p + .6, 50.); float peb = 1. - smoothstep(0., .4, tv(p, 18.)); peb *= step(.6, tn(p + .1, 9.)); float h = a * .45 + b * .3 + peb * .3; vec3 col = mix(vec3(.10, .095, .095), vec3(.27, .255, .245), a * .5 + b * .5) * (.7 + c * .55); col = mix(col, vec3(.07), peb * .7); rough = .96; return vec4(col, h);` },
  swamp: { scale: 4.4, glsl: `float a = tn(p, 4.), b = tn(p + .3, 13.), c = tn(p + .6, 40.); float h = a * .6 + b * .3; vec3 col = mix(vec3(.07, .085, .06), vec3(.20, .21, .13), a * .6 + b * .4) * (.7 + c * .5); rough = mix(.35, .9, a); return vec4(col, h);` },
  tomb: { scale: 2.0, tex: 'ground_tomb', glsl: `rough = 0.72; return vec4(T.rgb * 1.35, T.a);` },
  tombdirt: { scale: 3.0, tex: 'ground_tombdirt', glsl: `rough = 0.92; return vec4(T.rgb * 1.35, T.a);` },
  ashfield: { scale: 4.0, tex: 'ground_ash', glsl: `rough = 0.94; return vec4(T.rgb * 1.35, T.a);` },
  bamboofloor: { scale: 4.0, tex: 'ground_bamboo', glsl: `rough = 0.9; return vec4(T.rgb * 1.35, T.a);` },
  silt: { scale: 4.0, tex: 'ground_silt', glsl: `rough = 0.7; return vec4(T.rgb * 1.3, T.a);` },
  drowned: { scale: 4.0, tex: 'ground_drowned', glsl: `rough = 0.6; return vec4(T.rgb * 1.35, T.a);` },
  flesh: { scale: 4.0, tex: 'ground_flesh', glsl: `rough = 0.45; return vec4(T.rgb * 1.3, T.a);` },
  snowfield: { scale: 5.0, tex: 'ground_snowfield', glsl: `rough = 0.8; return vec4(T.rgb * vec3(.86, .92, 1.), T.a);` },
  icedrift: { scale: 6.5, pale: true, tex: 'ground_snowfield', glsl: `rough = 0.45; return vec4(T.rgb * vec3(.50, .72, .96), T.a);` },
  frostslab: { scale: 5.0, tex: 'ground_frostslab', glsl: `rough = 0.6; float l = dot(T.rgb, vec3(.3, .5, .2)); return vec4(mix(vec3(l), T.rgb, .5) * vec3(.76, .80, .86), T.a);` },
  skytile: { scale: 4.0, tex: 'ground_skytile', glsl: `rough = 0.5; return vec4(T.rgb, T.a);` },
  fatepath: { scale: 4.0, crisp: true, tex: 'ground_fatetile', glsl: `rough = 0.35; float l = dot(T.rgb, vec3(.3, .5, .2)); vec3 s = mix(vec3(.05, .05, .07), vec3(.35, .385, .46) + l * .3, smoothstep(.03, .12, l)); return vec4(s * (1. - .3 * smoothstep(.06, .2, T.r - T.b)), T.a);` },
  fatetile: { scale: 4.0, tex: 'ground_fatetile', glsl: `rough = 0.4; return vec4(T.rgb, T.a);` },
  snowrock: { scale: 4.0, tex: 'ground_snowrock', glsl: `rough = 0.8; return vec4(T.rgb * 1.25, T.a);` },
  ice: { scale: 4.0, tex: 'ground_ice', glsl: `rough = 0.25; return vec4(T.rgb * 1.2, T.a);` },
  jade: { scale: 4.0, tex: 'ground_jade', glsl: `rough = 0.45; return vec4(T.rgb * 1.3, T.a);` },
  heavenash: { scale: 4.0, tex: 'ground_heavenash', glsl: `rough = 0.85; return vec4(T.rgb * 1.3, T.a);` },
  marsh: { scale: 4.0, tex: 'ground_swamp', glsl: `rough = 0.6; return vec4(T.rgb * 1.35, T.a);` },
  // —— 亮场景手绘地材：大色块、少噪点 ——
  meadow: { scale: 6.0, tex: 'ground_meadow', glsl: `float a = tn(p, 3.); rough = .95; vec3 g = mix(T.rgb, vec3(.34, .46, .19), .12) * (.94 + a * .2); return vec4(g, T.a);` },
  moonshoal: { scale: 4.5, tex: 'ground_shoal', glsl: `rough = .8; float l = dot(T.rgb, vec3(.3, .5, .2)); return vec4(mix(vec3(l), T.rgb, .4) * vec3(.30, .52, .60), T.a);` },
  shoal: { scale: 4.5, tex: 'ground_shoal', glsl: `rough = .8; return vec4(T.rgb * 1.05, T.a);` },
  teasoil: { scale: 4.0, tex: 'ground_teasoil', glsl: `rough = .95; return vec4(T.rgb * 1.1, T.a);` },
  warmslab: { scale: 1.9, tex: 'ground_warmslab', glsl: `rough = .78; return vec4(T.rgb * .95, T.a);` },
  bamfloor: { scale: 3.1, tex: 'ground_bamfloor', glsl: `rough = .95; vec3 c = T.rgb; float l = dot(c, vec3(.3, .6, .1)); return vec4(mix(vec3(l), c, .9) * vec3(.8, .86, .78) * mix(.82, 1.42, smoothstep(.54, .68, tn(p + .3, 5.)) * smoothstep(.35, .6, tn(p + .7, 2.))), T.a);` },
  redleaf: { scale: 3.1, tex: 'ground_redleaf', glsl: `rough = .92; return vec4(T.rgb * .92, T.a);` },
  moonslab: { scale: 2.6, tex: 'ground_moonslab', glsl: `rough = .42; float l = dot(T.rgb, vec3(.3, .5, .2)); return vec4(mix(vec3(l), T.rgb, .5) * vec3(.78, .84, .88), T.a);` },
  myceltrail: { scale: 2.4, tex: 'ground_mycel', glsl: `rough = .82; vec3 c = T.rgb; float l = dot(c, vec3(.3, .5, .2)); return vec4(mix(vec3(l), c, .45) * vec3(.62, .56, .6) + vec3(.035, .03, .04), T.a);` },
  mycelglow: { scale: 3.6, tex: 'ground_mycel', glsl: `rough = .75; vec3 c = T.rgb; float l = dot(c, vec3(.3, .5, .2)), v = smoothstep(.42, .7, tn(p, 5.)); return vec4(mix(c * .6, vec3(.10, .34, .24) * (.35 + l * 1.7), .45 + v * .35), T.a);` },
  mycel: { scale: 3.6, tex: 'ground_mycel', glsl: `rough = .8; vec3 c = T.rgb; float l = dot(c, vec3(.3, .5, .2)); return vec4(mix(vec3(l), c, .9) * .8, T.a);` },
  lawn: { scale: 7.0, glsl: `float a = tn(p, 3.), b = tn(p + .3, 9.), c = tn(p + .6, 46.); float s = smoothstep(.44, .56, a * .7 + b * .3), d = smoothstep(.6, .68, b * .6 + a * .4); vec3 col = mix(vec3(.34, .45, .17), vec3(.42, .52, .20), s); col = mix(col, vec3(.55, .59, .26), d * .5); col *= .92 + c * .16; float h = a * .4 + b * .25 + c * .12; rough = .95; return vec4(col, h);` },
  sunpath: { scale: 9.0, glsl: `vec2 q = p + (vec2(tn(p, 4.), tn(p + .5, 4.)) - .5) * .06; vec3 v = tv3(q, 22.); float bury = smoothstep(.60, .70, tn(p + .81, 5.) * .7 + v.z * .3); float st = smoothstep(.05, .16, v.y - v.x) * bury; float a = tn(p, 5.), c = tn(p + .3, 34.); vec3 dirt = mix(vec3(.54, .44, .30), vec3(.64, .54, .38), smoothstep(.4, .6, a)); vec3 stone = mix(vec3(.58, .55, .47), vec3(.70, .67, .58), v.z); vec3 col = mix(dirt, stone, st) * (.93 + c * .14); col = mix(col, vec3(.62, .55, .34), smoothstep(.6, .7, tn(p + .15, 6.)) * (1. - st) * .6); float h = .25 + st * .5 + a * .15 + c * .06; rough = .85; return vec4(col, h);` },
  ashroad: { scale: 7.0, glsl: `float a = tn(p, 4.), b = tn(p + .3, 9.), c = tn(p + .6, 42.); vec3 v = tv3(p + (vec2(a, b) - .5) * .05, 34.); vec3 dirt = mix(vec3(.40, .31, .25), vec3(.58, .46, .35), smoothstep(.36, .62, a * .6 + b * .4)); float ash = smoothstep(.50, .62, b * .6 + tn(p + .12, 6.) * .4); vec3 col = mix(dirt, mix(vec3(.24, .20, .21), vec3(.36, .31, .31), c), ash * .85); float peb = smoothstep(.10, .2, v.y - v.x) * step(.93, v.z); col = mix(col, vec3(.46, .38, .33), peb * .8); vec3 w = tv3(p + .37, 52.); float coal = smoothstep(.08, .18, w.y - w.x) * step(.86, w.z) * smoothstep(.45, .6, b); col = mix(col, vec3(.13, .10, .11), coal * .8); col *= .86 + c * .28; rough = .93; return vec4(col, .22 + a * .2 + peb * .4 + c * .08);` },
  paving: { scale: 5.6, glsl: `vec2 g = p * vec2(4., 6.); g.x += mod(floor(g.y), 2.) * .5; vec2 id = floor(g), f = fract(g); float e = min(min(f.x, 1. - f.x) * 1.5, min(f.y, 1. - f.y)); float r = hash2(mod(id, vec2(4., 6.))); float gap = smoothstep(.02, .06, e + (tn(p, 18.) - .5) * .05); float c = tn(p, 40.), m = tn(p + .4, 5.); vec3 col = mix(vec3(.52, .46, .38), vec3(.66, .59, .48), r * .6 + smoothstep(.4, .6, m) * .4) * (.94 + c * .12); col = mix(mix(vec3(.38, .33, .25), vec3(.42, .46, .22), smoothstep(.45, .6, m)), col, gap); float h = gap * (.6 + r * .14) + c * .05; rough = mix(.95, .7, gap); return vec4(col, h);` },
  karst: { scale: 7.0, glsl: `float a = tn(p, 3.), b = 1. - abs(tn(p + .2, 5.) * 2. - 1.), st = tn(vec2(p.x + tn(p, 3.) * .1, p.y) * vec2(1., 1.) + .4, 9.), c = tn(p + .5, 38.); float s = smoothstep(.42, .55, a * .5 + st * .5); vec3 col = mix(vec3(.40, .45, .47), vec3(.66, .67, .63), s); col = mix(col, vec3(.80, .77, .68), smoothstep(.72, .84, b) * .6); col = mix(col, vec3(.38, .47, .22), smoothstep(.56, .64, tn(p + .9, 4.)) * .75) * (.93 + c * .14); float h = a * .4 + b * .3 + st * .2; rough = .88; return vec4(col, h);` },
  valecliff: { scale: 7.0, glsl: `float a = tn(p, 3.), b = 1. - abs(tn(p + .2, 5.) * 2. - 1.), st = tn(vec2(p.x + tn(p, 3.) * .1, p.y) * vec2(1., 1.) + .4, 9.), c = tn(p + .5, 38.); float s = smoothstep(.42, .55, a * .5 + st * .5); vec3 col = mix(vec3(.31, .26, .22), vec3(.50, .42, .34), s); col = mix(col, vec3(.58, .49, .39), smoothstep(.72, .84, b) * .6); col = mix(col, vec3(.27, .36, .15), smoothstep(.56, .64, tn(p + .9, 4.)) * .75) * (.93 + c * .14); float h = a * .4 + b * .3 + st * .2; rough = .88; return vec4(col, h);` }, // 山道崖坡：与崖壁同色的暖褐石，不会被看成雾
  goldleaf: { scale: 4.6, glsl: `vec3 v = tv3(p, 15.), w = tv3(p + .43, 11.); float l = 1. - smoothstep(.22, .4, v.x), k = 1. - smoothstep(.22, .42, w.x); float a = tn(p, 4.), c = tn(p + .2, 34.); float dens = smoothstep(.36, .6, a); vec3 base = mix(vec3(.44, .48, .20), vec3(.58, .49, .26), smoothstep(.42, .58, tn(p + .6, 3.))); vec3 lc = mix(vec3(.88, .62, .16), vec3(.80, .34, .12), step(.66, v.z)), kc = mix(vec3(.80, .56, .18), vec3(.93, .74, .28), w.z); vec3 col = mix(base, kc, k * dens); col = mix(col, lc, l * dens) * (.93 + c * .14); float h = .2 + max(l, k) * dens * .3 + a * .15; rough = .85; return vec4(col, h);` },
  duskearth: { scale: 5.6, glsl: `float a = tn(p, 4.), b = tn(p + .3, 11.), c = tn(p + .6, 40.); float s = smoothstep(.42, .56, a * .65 + b * .35); vec3 col = mix(vec3(.46, .36, .30), vec3(.64, .51, .38), s); float cr = smoothstep(.0, .05, tv3(p, 9.).y - tv3(p, 9.).x); col *= mix(.72, 1., mix(1., cr, smoothstep(.5, .6, tn(p + .8, 4.)))) * (.93 + c * .14); col = mix(col, vec3(.72, .58, .30), smoothstep(.62, .7, b) * .6); float h = a * .4 + b * .3 + cr * .15; rough = .92; return vec4(col, h);` },
  leaves: { scale: 3.2, glsl: `vec3 v = tv3(p, 16.), w = tv3(p + .43, 13.); float l = 1. - smoothstep(.25, .5, v.x), k = 1. - smoothstep(.25, .5, w.x); float n = tn(p, 30.), a = tn(p, 5.); float h = l * (.4 + v.z * .4) + k * .3 + n * .1; vec3 lc = mix(vec3(.34, .07, .045), vec3(.42, .20, .08), v.z), kc = mix(vec3(.22, .05, .05), vec3(.30, .13, .07), w.z); vec3 col = mix(vec3(.085, .065, .05), kc, k * .9); col = mix(col, lc, l) * (.6 + n * .6 + a * .2); rough = .8; return vec4(col, h);` },
};
const LIB = /* glsl */ `
float hash1(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float hash2(vec2 p){ return hash1(p * 17.3 + 4.7); }
float vn(vec2 p, float per){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 j = mod(i, per), k = mod(i + 1., per); return mix(mix(hash1(j + per), hash1(vec2(k.x, j.y) + per), f.x), mix(hash1(vec2(j.x, k.y) + per), hash1(k + per), f.x), f.y); }
float tn(vec2 p, float s){ float a = .5, r = 0., n = 0.; s = floor(s); for (int i = 0; i < 4; i++) { r += a * vn(p * s, s); n += a; a *= .5; s *= 2.; } return r / n; }
vec3 tv3(vec2 p, float s){ s = floor(s); p *= s; vec2 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = mod(i + g, s); vec2 o = vec2(hash1(c + 3.1), hash1(c + 9.7)) * .8 + .1; float d = length(g + o - f); if (d < a) { b = a; a = d; id = hash1(c + 21.); } else if (d < b) b = d; } return vec3(a, b, id); }
float tv(vec2 p, float s){ return tv3(p, s).x; }`;

let bakeCache: { key: string; col: THREE.WebGLArrayRenderTarget; nrm: THREE.WebGLArrayRenderTarget } | null = null;
/** 显卡上下文丢过之后，烘焙结果已空，下次进区重烘。 */
export function dropGround(): void { bakeCache = null; }
/** GPU 烘焙 4 层：颜色+高度、法线xy+粗糙。 */
function bakeGround(r: THREE.WebGLRenderer, ids: string[]): NonNullable<typeof bakeCache> {
  const key = ids.join(); if (bakeCache?.key === key) return bakeCache; bakeCache?.col.dispose(); bakeCache?.nrm.dispose(); const S = assets.slim ? 512 : 1024;
  const mk = () => { const t = new THREE.WebGLArrayRenderTarget(S, S, 4, { depthBuffer: false }); t.texture.generateMipmaps = true; t.texture.minFilter = THREE.LinearMipmapLinearFilter; t.texture.magFilter = THREE.LinearFilter; t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping; t.texture.anisotropy = 4; return t; }; const col = mk(), nrm = mk();
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad); const prev = r.getRenderTarget();
  ids.forEach((id, i) => {
    const g = GROUND[id]; if (!g) throw new Error(`未知地材 ${id}`); const fn = `${LIB}\nuniform sampler2D tx; vec4 m(vec2 p, out float rough){ vec4 T = textureGrad(tx, p, vec2(.001, 0.), vec2(0., .001)); ${g.glsl} }`; const tx = g.tex ? texCache.get(g.tex) ?? null : null;
    const run = (body: string, rt: THREE.WebGLArrayRenderTarget) => { const mat = new THREE.ShaderMaterial({ uniforms: { tx: { value: tx } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 vUv; ${fn}\nvoid main(){ ${body} }`, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); quad.material = mat; r.setRenderTarget(rt, i); r.render(scene, cam); mat.dispose(); };
    run('float ro; vec4 c = m(vUv, ro); gl_FragColor = vec4(c.rgb, clamp(c.a, 0., 1.));', col); run(`float ro, x; float e = 1. / ${S}.; float h = m(vUv, ro).a, hx = m(vUv + vec2(e, 0.), x).a, hy = m(vUv + vec2(0., e), x).a; vec2 n = clamp(vec2(h - hx, h - hy) * 7., -1., 1.); gl_FragColor = vec4(n * .5 + .5, ro, 1.);`, nrm);
  });
  r.setRenderTarget(prev); quad.geometry.dispose(); return (bakeCache = { key, col, nrm });
}

const texCache = new Map<string, THREE.Texture | null>();
/** 进区前预载该主题用到的底图。 */
export async function loadGround(ids: string[]): Promise<void> { await Promise.all(ids.map(async (i) => { const t = GROUND[i]?.tex; if (t && !texCache.has(t)) texCache.set(t, await assets.texture(t)); })); }

export class Terrain {
  readonly group = new THREE.Group(); private heightTex: THREE.DataTexture; private mat: THREE.MeshStandardMaterial; private geos: THREE.BufferGeometry[] = [];
  constructor(renderer: THREE.WebGLRenderer, readonly map: AreaMap) {
    const { hc, hr } = map; this.heightTex = new THREE.DataTexture(Uint16Array.from(map.heights, THREE.DataUtils.toHalfFloat), hc, hr, THREE.RedFormat, THREE.HalfFloatType); /* 半浮点的线性过滤是 WebGL2 必备能力；32 位浮点的在 iPad 上多半没有，会让贴地预警成台阶 */ this.heightTex.unpackAlignment = 2; this.heightTex.minFilter = this.heightTex.magFilter = THREE.LinearFilter; this.heightTex.needsUpdate = true; U.uHeightTex.value = this.heightTex; U.uHeightXf.value.set(map.width / 2 + 0.5, map.depth / 2 + 0.5, 1 / hc, 1 / hr);
    this.mat = this.material(renderer); const C = 24; for (let z = 0; z < hr - 1; z += C) for (let x = 0; x < hc - 1; x += C) this.chunk(x, z, Math.min(C, hc - 1 - x), Math.min(C, hr - 1 - z)); for (const l of map.ruts) this.rut(l);
  }
  /** 车辙：沿路两道压痕，时深时浅。 */
  private rut(line: { x: number; z: number; w: number }[]): void {
    const p: number[] = [], c: number[] = [], ix: number[] = []; for (const s of [-0.62, 0.62]) line.forEach((q, i) => { const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l, sw = Math.sin(i * 0.37) * 0.35, k = Math.max(0, Math.min(1, 0.55 + Math.sin(i * 0.51 + s) * 0.5)); const n = p.length / 3; for (const [e, al] of [[-0.24, 0], [0, 0.35 + k * 0.5], [0.24, 0]] as const) { const x = q.x + nx * (s + sw + e), z = q.z + nz * (s + sw + e); p.push(x, this.map.height(x, z) + 0.02, z); c.push(1, 1, 1, al); } if (i) for (const e of [0, 1]) ix.push(n - 3 + e, n + e, n - 2 + e, n - 2 + e, n + e, n + 1 + e); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(ix); g.computeVertexNormals(); this.geos.push(g); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x2a1d18, roughness: 1, transparent: true, vertexColors: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); m.receiveShadow = true; this.group.add(m);
  }
  private chunk(x0: number, z0: number, w: number, d: number): void {
    const { hc, hr, heights: H, paint: P, width, depth } = this.map; const n = (w + 1) * (d + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), pt = new Uint8Array(n * 4), out = new Uint8Array(n), dark = /wall|cave/.test(this.map.def.theme.edge); let k = 0; const at = (i: number, j: number) => H[Math.min(hr - 1, Math.max(0, j)) * hc + Math.min(hc - 1, Math.max(0, i))]!;
    for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++, k++) { const gx = x0 + i, gz = z0 + j; pos[k * 3] = gx - width / 2; pos[k * 3 + 1] = at(gx, gz); pos[k * 3 + 2] = gz - depth / 2; const nx = at(gx - 1, gz) - at(gx + 1, gz), nz = at(gx, gz - 1) - at(gx, gz + 1), l = Math.hypot(nx, 2, nz); nor[k * 3] = nx / l; nor[k * 3 + 1] = 2 / l; nor[k * 3 + 2] = nz / l; const q = (gz * hc + gx) * 4; pt[k * 4] = P[q]!; pt[k * 4 + 1] = P[q + 1]!; pt[k * 4 + 2] = P[q + 2]!; pt[k * 4 + 3] = P[q + 3]!; if (dark) out[k] = Math.max(0, Math.min(255, (-this.map.grid.dist(gx - width / 2, gz - depth / 2) - 0.2) * 150)); }
    const idx: number[] = []; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, e = c + 1; if ((i + j) & 1) idx.push(a, c, b, b, c, e); else idx.push(a, c, e, a, e, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aPaint', new THREE.BufferAttribute(pt, 4, true)); g.setAttribute('aOut', new THREE.BufferAttribute(out, 1, true)); g.setIndex(idx); g.computeBoundingSphere(); this.geos.push(g); const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.castShadow = false; this.group.add(m);
  }
  private tileTex?: THREE.DataTexture;
  /** 石道按砖取舍：砖心压在路上的整块铺，路沿外零星散几块。砖列与 fatetile 底图的砖缝对齐。 */
  private tiles(on: boolean): THREE.DataTexture {
    const { width: W, depth: D } = this.map, ox = Math.ceil(W / 4), oz = Math.ceil(D / 4), w = on ? ox * 2 + 2 : 1, h = on ? oz * 2 + 1 : 1, a = new Uint8Array(w * h);
    if (on) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const row = j - oz, v = this.map.paintAt((i - ox) * 2 + ((row & 1) === 0 ? 0 : 1), row * 2 + 1, 0), n = Math.sin(i * 12.99 + j * 78.23) * 43758.5; if (v > 0.6 || (v > 0.2 && n - Math.floor(n) < 0.24)) a[j * w + i] = 255; }
    const t = (this.tileTex = new THREE.DataTexture(a, w, h, THREE.RedFormat)); t.unpackAlignment = 1; t.needsUpdate = true; return t;
  }
  private material(r: THREE.WebGLRenderer): THREE.MeshStandardMaterial {
    const ids = this.map.def.theme.ground; const b = bakeGround(r, ids); const sc = ids.map((i) => 1 / GROUND[i]!.scale); const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { gCol: { value: b.col.texture }, gNrm: { value: b.nrm.texture }, gScale: { value: new THREE.Vector4(...(sc as [number, number, number, number])) }, gCrisp: { value: GROUND[ids[1]!]!.crisp ? 1 : 0 }, gTile: { value: this.tiles(!!GROUND[ids[1]!]!.crisp) }, gTileO: { value: new THREE.Vector2(this.map.width / 4, this.map.depth / 4).ceil() }, uNoise: U.uNoise, uWet: U.uWet, uTime: U.uTime, uRain: U.uRain });
      s.uniforms.gPale = { value: GROUND[ids[2]!]!.pale ? 1 : 0 }; s.uniforms.gBank = { value: ids[3] === 'valecliff' ? 1 : 0 };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPaint; attribute float aOut; varying float vOut; varying vec4 vPaint; varying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = aPaint; vOut = aOut; vW = position; vWN = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
        precision highp sampler2DArray; uniform sampler2DArray gCol; uniform sampler2DArray gNrm; uniform vec4 gScale; uniform float gCrisp; uniform sampler2D gTile; uniform vec2 gTileO; uniform float uWet; uniform float uTime; uniform float uRain; varying float vOut; varying vec4 vPaint; varying vec3 vW; varying vec3 vWN; ${GLSL_NOISE}
        uniform float gBank; uniform float gPale; vec3 gN; float gR; float gPud;
        vec2 ripple(vec2 p){ vec2 o = vec2(0.); for (int i = 0; i < 2; i++) { float s = float(i); vec2 q = p * (1.7 + s * .9) + s * 7.3; vec2 id = floor(q), f = fract(q) - .5; float h = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5); vec2 c = (vec2(h, fract(h * 17.3)) - .5) * .5; float t = fract(uTime * (.9 + h * .5) + h * 9.); vec2 d = f - c; float l = length(d); float w = sin((l - t * .42) * 46.) * smoothstep(.09, 0., abs(l - t * .42)) * (1. - t); o += d / (l + .001) * w; } return o; }`)
        .replace('#include <map_fragment>', /* glsl */ `
        vec2 wp = vW.xz; float mac = nz(wp * .013), mac2 = nz(wp * .041 + .3); vec4 w = vec4(0., vPaint.x, vPaint.y, vPaint.z); float brk = nz(wp * .037 + .17) * .6 + nz(wp * .16) * .4; float row = floor(wp.y * .5); w.y = gCrisp > 0. ? step(.5, texelFetch(gTile, ivec2(floor(wp.x * .5 + (mod(row, 2.) < .5 ? .5 : 0.)) + gTileO.x, row + gTileO.y), 0).r) * 3. : smoothstep(.42, .66, w.y + (brk - .5) * .8); w.x = max(0., 1. - w.y - w.z);
        w.x *= 1. - gBank * smoothstep(.3, .8, w.w); // 崖坡上草纹让干净
        // 陡坡岩石改用侧面投影，避免拉丝
        float steep = smoothstep(.82, .6, normalize(vWN).y); vec2 side = vec2(abs(vWN.x) > abs(vWN.z) ? wp.y : wp.x, vW.y * 1.1);
        vec2 u0 = wp * gScale.x, u1 = wp * gScale.y, u2 = wp * gScale.z, u3 = mix(wp, side, step(.5, steep)) * gScale.w;
        // 多数像素只有一两种地材：没铺到的层不取样(取样梯度须在分支外先算好)。权重不到 .004 的本来就不参与混合，画面逐点不变
        vec4 X0 = vec4(dFdx(wp), dFdy(wp)), X3 = vec4(dFdx(u3), dFdy(u3)), Z = vec4(0.), c0 = Z, c1 = Z, c2 = Z, c3 = Z; bvec4 on = greaterThanEqual(w, vec4(.004));
        if (on.x) c0 = textureGrad(gCol, vec3(u0, 0.), X0.xy * gScale.x, X0.zw * gScale.x); if (on.y) c1 = textureGrad(gCol, vec3(u1, 1.), X0.xy * gScale.y, X0.zw * gScale.y); if (on.z) c2 = textureGrad(gCol, vec3(u2, 2.), X0.xy * gScale.z, X0.zw * gScale.z); if (on.w) c3 = textureGrad(gCol, vec3(u3, 3.), X3.xy, X3.zw);
        c2.rgb = mix(c2.rgb, mix(vec3(dot(c2.rgb, vec3(.3, .5, .2))), c2.rgb, .42) * .88, gPale * (1. - smoothstep(.55, .7, vPaint.y)));
        // 高度混合：高处的材质先露头
        vec4 hh = vec4(c0.a, c1.a + .08, c2.a, c3.a) + w * 1.6; hh *= step(.004, w); float mx = max(max(hh.x, hh.y), max(hh.z, hh.w)) - .22; vec4 b = max(hh - mx, 0.); b /= dot(b, vec4(1.));
        vec3 alb = c0.rgb * b.x + c1.rgb * b.y + c2.rgb * b.z + c3.rgb * b.w; vec3 n0 = vec3(0.); if (b.x > 0.) n0 += textureGrad(gNrm, vec3(u0, 0.), X0.xy * gScale.x, X0.zw * gScale.x).xyz * b.x; if (b.y > 0.) n0 += textureGrad(gNrm, vec3(u1, 1.), X0.xy * gScale.y, X0.zw * gScale.y).xyz * b.y; if (b.z > 0.) n0 += textureGrad(gNrm, vec3(u2, 2.), X0.xy * gScale.z, X0.zw * gScale.z).xyz * b.z; if (b.w > 0.) n0 += textureGrad(gNrm, vec3(u3, 3.), X3.xy, X3.zw).xyz * b.w; float gh = c0.a * b.x + c1.a * b.y + c2.a * b.z + c3.a * b.w;
        alb = pow(alb, vec3(2.2)) * 1.5; alb *= mix(.74, 1.16, smoothstep(.22, .78, mac * .65 + mac2 * .35)); alb = mix(alb, alb * vec3(.86, .97, 1.08), smoothstep(.4, .7, mac2)); alb *= mix(.8, 1.08, smoothstep(.1, .75, gh)); gN = vec3((n0.xy - .5) * 2.4, 0.); gR = n0.z;
        // 湿润与水洼
        float damp = uWet * smoothstep(.25, .8, mac2 + .25); gPud = uWet * smoothstep(.56, .8, vPaint.w * .8 + mac2 * .42 - gh * .5) * smoothstep(.93, .985, normalize(vWN).y); alb *= mix(1., .58, damp); gR = mix(gR, gR * .55, damp); alb = mix(alb, alb * .3, gPud); gR = mix(gR, .06, gPud); gN *= 1. - gPud * .95; if (uRain > 0. && gPud > .1) gN.xy += ripple(wp) * .35 * gPud * uRain;
        gPud *= 1. - vOut; diffuseColor.rgb = alb * (1. - vOut);`)
        .replace('#include <emissivemap_fragment>', '{ vec3 vd = normalize(vViewPosition); vec3 rf = (viewMatrix * vec4(0., 1., 0., 0.)).xyz; float fr = pow(1. - clamp(dot(vd, normal), 0., 1.), 2.); totalEmissiveRadiance += vec3(.05, .08, .105) * gPud * (.1 + fr * 1.9) * (.1 + nz(wp * .09 + normal.xy * .6 + rf.xy * .1) * 1.5); }').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR, .05, 1.);').replace('#include <normal_fragment_maps>', '{ vec3 wn = normalize(vWN); vec3 t = normalize(vec3(wn.y, -wn.x, 0.)); vec3 bt = cross(t, wn); vec3 wN = normalize(wn + t * gN.x + bt * gN.y); normal = normalize((viewMatrix * vec4(wN, 0.)).xyz); }');
    }; m.customProgramCacheKey = () => 'terrain'; return m;
  }
  dispose(): void { this.group.removeFromParent(); for (const g of this.geos) g.dispose(); this.mat.dispose(); this.heightTex.dispose(); this.tileTex?.dispose(); }
}
