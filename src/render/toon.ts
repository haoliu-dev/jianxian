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
  reflectedLight.directSpecular = min(spec, vec3(1.2)) * mix(.10, .9, metal) + alb * metal * smoothstep(.12, .5, dot(spec, W)) * .7; }`;
export const GLSL_TOON_HEAD = 'uniform float uSun;';

/** 反壳描边：蒙皮后沿法线外扩，线宽随距离变化而保持约 1 像素。 */
const line = ((): THREE.MeshBasicMaterial => {
  const m = new THREE.MeshBasicMaterial({ color: 0x101a30, side: THREE.BackSide });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'transformed += normalize(objectNormal) * clamp(-(modelViewMatrix * vec4(transformed, 1.)).z * .00048, .0011, .0078);\n#include <project_vertex>'); };
  m.customProgramCacheKey = () => 'toonline'; return m;
})();
export function addOutline(s: THREE.Mesh): void {
  if (s.name.endsWith('_line')) return; const o = s.clone() as THREE.Mesh; o.name = s.name + '_line'; o.material = line; o.castShadow = o.receiveShadow = false; o.frustumCulled = false; if ((s as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).bind((s as THREE.SkinnedMesh).skeleton, (s as THREE.SkinnedMesh).bindMatrix); s.parent!.add(o);
}
