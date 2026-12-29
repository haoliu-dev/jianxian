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
export function addOutline(s: THREE.Mesh): void {
  if (s.name.endsWith('_line')) return; const o = s.clone() as THREE.Mesh; o.name = s.name + '_line'; o.material = line; o.castShadow = o.receiveShadow = false; o.frustumCulled = false; if ((s as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).bind((s as THREE.SkinnedMesh).skeleton, (s as THREE.SkinnedMesh).bindMatrix); s.parent!.add(o);
}
