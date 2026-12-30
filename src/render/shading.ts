import * as THREE from 'three';

/**
 * 全局风格化明暗：把标准材质的朗伯项换成「两阶半」柔和台阶——暗面、过渡、亮面都是干净色块，避免写实的灰泥渐变。
 * 改的是 three 的公共着色片段，场景件/地形/怪物/主角一起生效；须在任何材质编译前导入。
 */
const K = 'lights_physical_pars_fragment', src = THREE.ShaderChunk[K], from = 'vec3 irradiance = dotNL * directLight.color;';
if (!src.includes(from)) throw new Error('three 版本变更：找不到朗伯项，更新 shading.ts');
THREE.ShaderChunk[K] = src.replace(from, 'float tone = smoothstep(.02, .3, dotNL) * .62 + smoothstep(.42, .72, dotNL) * .3; vec3 irradiance = mix(dotNL, tone, .72) * directLight.color;');
/** 点光池恒有九盏(数量不变才不重编译)，但一个像素往往只落在一两盏的范围内：照不到的那几盏不再白算整套高光。它们本来就乘零，画面逐点不变。 */
const L = 'lights_fragment_begin', chunk = THREE.ShaderChunk[L], at = chunk.indexOf('getPointLightInfo'), re = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', i = at < 0 ? -1 : chunk.indexOf(re, at);
if (i < 0) throw new Error('three 版本变更：找不到点光循环，更新 shading.ts');
THREE.ShaderChunk[L] = chunk.slice(0, i) + 'if ( directLight.visible ) { ' + re + ' }' + chunk.slice(i + re.length);
