import * as THREE from 'three';

/**
 * 半卡通角色着色（manifest 里 shade:'toon' 的模型）。先让标准材质算完全部光照，再把辐照度压成
 * 影/中/亮三阶并保底亮度：角色在明亮山河与地牢里都保持干净色块。与 tools/blender/fx/toon.py 同参。
 */
export const GLSL_TOON = /* glsl */ `
{ vec3 alb = diffuseColor.rgb, dc = max(material.diffuseContribution, vec3(.002)) * RECIPROCAL_PI; vec3 E = reflectedLight.directDiffuse / dc, A = reflectedLight.indirectDiffuse / dc; vec3 W = vec3(.3, .59, .11);
  float e = dot(E, W), key = max(uSun, .7), x = e / key; float mid = smoothstep(.10, .24, x), hi = smoothstep(.55, .70, x); float lv = clamp(dot(A, W) * .55 + key * .30, .42, 1.05);
  vec3 hue = mix(vec3(1.), E / max(e, .001), .35 * mid); vec3 ramp = mix(mix(vec3(.60, .67, .92), vec3(.90, .94, 1.), mid), vec3(1.05, 1.02, .98), hi);
  float metal = clamp(1. - dot(material.diffuseContribution, W) / max(dot(alb, W), .002), 0., 1.); vec3 spec = reflectedLight.directSpecular;
  reflectedLight.directDiffuse = alb * ramp * hue * lv; reflectedLight.indirectDiffuse = vec3(0.); reflectedLight.indirectSpecular *= metal * .5;
  reflectedLight.directSpecular = min(spec, vec3(1.2)) * mix(.025, .9, metal) + alb * metal * smoothstep(.12, .5, dot(spec, W)) * .7; }`;
export const GLSL_TOON_HEAD = '#define TOON_RIM\nuniform float uSun;';
/** 场景主光强度与描边半宽(裁剪空间)，toonFrame 每帧写入，主角与怪物共用 */
export const SUN = { value: 0 }, LINE = { value: new THREE.Vector2(.002, .0035) };
export function toonFrame(sun: number): void { SUN.value = sun; LINE.value.set(2.5 / innerWidth, 2.5 / innerHeight); }
/** 把三阶着色接到标准材质的片元程序上 */
export const toonify = (f: string): string => f.replace('#include <common>', '#include <common>\n' + GLSL_TOON_HEAD).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + GLSL_TOON);
/** p: 视空间位置, n: 视空间法线, back: 深度后推(米)。后推让壳体藏到自身后面，只留外轮廓；线宽按屏幕像素恒定 1.25px */
export const GLSL_LINE = /* glsl */ `uniform vec2 uLine; vec4 lineClip(vec3 p, vec3 n, float k, float back){ vec4 c = projectionMatrix * vec4(p, 1.), b = projectionMatrix * vec4(p.xy, p.z - back, 1.); c.z = b.z / b.w * c.w; c.xy += n.xy / max(length(n.xy), .15) * uLine * k * c.w; return c; }`;

/** 反壳描边：只描外轮廓。 */
const line = ((): THREE.MeshBasicMaterial => {
  const m = new THREE.MeshBasicMaterial({ color: 0x101a30, side: THREE.BackSide });
  m.onBeforeCompile = (s) => { s.uniforms.uLine = LINE; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL_LINE).replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position = lineClip(mvPosition.xyz, normalize(normalMatrix * objectNormal), 1., .10);'); };
  m.customProgramCacheKey = () => 'toonline'; return m;
})();
function addOutline(s: THREE.Mesh): void {
  if (s.name.endsWith('_line')) return; const o = s.clone() as THREE.Mesh; o.name = s.name + '_line'; o.material = line; o.castShadow = o.receiveShadow = false; o.frustumCulled = false; if ((s as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).bind((s as THREE.SkinnedMesh).skeleton, (s as THREE.SkinnedMesh).bindMatrix); s.parent!.add(o);
}

/** 主角被首领、怪群、柱子挡住时透出的描边：只画比场景更深处的像素，边亮芯淡。
 *  次序：其他实体 → 这一层(3) → 主角本体(4) → 草(5)。本体最后画，自己挡自己不算；草遮脚也不算。 */
export const GHOST = { mark: 3, hero: 4, grass: 5 } as const;
const ghost = ((): THREE.MeshBasicMaterial => {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, depthFunc: THREE.GreaterDepth, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = (s) => {
    // 往镜头方向让出四十厘米再比深浅：贴着地、蹭着衣角的那点交叠不算被挡
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGN; varying vec3 vGV;').replace('#include <project_vertex>', '#include <project_vertex>\nvGN = normalize(normalMatrix * objectNormal); vGV = -mvPosition.xyz; { vec4 q = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + .4, 1.); gl_Position.z = q.z / q.w * gl_Position.w; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGN; varying vec3 vGV;').replace('#include <opaque_fragment>', 'float e = smoothstep(.42, .78, 1. - abs(dot(normalize(vGN), normalize(vGV)))), a = mix(.3, .95, e); gl_FragColor = vec4(mix(vec3(.03, .16, .30), vec3(.62, 1.25, 1.5), e) * a, a);');
  };
  m.customProgramCacheKey = () => 'heroghost'; return m;
})();
function addGhost(s: THREE.Mesh): void {
  const o = s.clone() as THREE.Mesh; o.name = s.name + '_ghost'; o.material = ghost; o.castShadow = o.receiveShadow = false; o.frustumCulled = false; o.renderOrder = GHOST.mark; if ((s as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).bind((s as THREE.SkinnedMesh).skeleton, (s as THREE.SkinnedMesh).bindMatrix); s.parent!.add(o);
}

/** 金刚法相：体修身后那尊金身，和主角共用一副骨头，所以同步出拳。foot 立在哪、w 显出几成；from 主角脚下 */
export const DHARMA = { foot: { value: new THREE.Vector4(0, 0, 0, 0) }, from: { value: new THREE.Vector3() }, mat: new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }) };
DHARMA.mat.visible = false; DHARMA.mat.customProgramCacheKey = () => 'herodharma';
DHARMA.mat.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, { uFoot: DHARMA.foot, uFrom: DHARMA.from });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uFoot; uniform vec3 uFrom; varying vec3 vGN; varying vec3 vGV; varying float vH;').replace('#include <project_vertex>', 'vec4 wp = modelMatrix * vec4(transformed, 1.); wp.xyz = uFoot.xyz + (wp.xyz - uFrom) * 1.28; vH = wp.y - uFoot.y; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition; vGN = normalize(normalMatrix * objectNormal); vGV = -mvPosition.xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uFoot; varying vec3 vGN; varying vec3 vGV; varying float vH;').replace('#include <opaque_fragment>', 'float e = smoothstep(.4, .95, 1. - abs(dot(normalize(vGN), normalize(vGV)))), a = mix(.2, .8, e) * uFoot.w * smoothstep(0., 1.4, vH); gl_FragColor = vec4(mix(vec3(.95, .42, .04), vec3(1.9, 1.05, .22), e) * a, a);');
};
export function addDharma(scene: THREE.Object3D): void {
  if (scene.userData.dharma) return; scene.userData.dharma = true; const all: THREE.SkinnedMesh[] = []; scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh && !/_(ghost|line)$/.test(o.name)) all.push(o as THREE.SkinnedMesh); });
  for (const s of all) { const o = s.clone() as THREE.SkinnedMesh; o.name = s.name + '_dharma'; o.material = DHARMA.mat; o.castShadow = o.receiveShadow = false; o.frustumCulled = false; o.renderOrder = GHOST.mark; o.bind(s.skeleton, s.bindMatrix); s.parent!.add(o); }
}

/** 给主角换上材质、描边与遮挡剪影。模型有缓存，换人再换回来拿到的是同一份：只穿一次，
 *  否则上回加的描边壳会被当成衣服再上一层材质，整个人发白；手里的剑也会被一起描边。 */
export function dressHero(scene: THREE.Object3D, toon: boolean, patch: (m: THREE.Material) => THREE.Material): void {
  if (scene.userData.dressed) return; scene.userData.dressed = true; const body: THREE.Mesh[] = [];
  scene.traverse((o) => { o.renderOrder = GHOST.hero; const s = o as THREE.Mesh; if (!s.isMesh) return; body.push(s); s.frustumCulled = false; s.castShadow = true; s.receiveShadow = !(toon && /^head/.test(s.name)); s.material = Array.isArray(s.material) ? s.material.map(patch) : patch(s.material); });
  if (toon) body.forEach(addOutline); body.forEach(addGhost);
}
