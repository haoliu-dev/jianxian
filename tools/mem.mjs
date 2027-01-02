/** 内存把关：按路线来回切区，强制回收后量 JS 堆、缓冲、显存（逐次登记建与删的贴图、缓冲、渲染面）、仍攥着的位图，并分出三派模型各占多少。
 *  LOCK_NAME=cpu tools/lock.sh node tools/shot.mjs --script tools/mem.mjs [--route a,b,c] [--laps 3] [--size 844x390] [--quality low]   正式构建加 DIST=目录 */
const HOOK = () => {
  const T = (window.__vram = { tex: 0, buf: 0, rb: 0, nt: 0, nb: 0 }), P = WebGL2RenderingContext.prototype, size = new WeakMap(), bound = {}, per = new Map();
  const BPP = (f) => ({ 0x8058: 4, 0x8c43: 4, 0x1908: 4, 0x8051: 3, 0x8c41: 3, 0x1907: 3, 0x881a: 8, 0x8814: 16, 0x822d: 2, 0x822e: 4, 0x8229: 1, 0x822b: 2, 0x8c3a: 4, 0x81a6: 4, 0x88f0: 4, 0x8cac: 4, 0x81a5: 2, 0x822f: 4, 0x8230: 8 })[f] ?? 4;
  const set = (o, kind, b) => { if (!o) return; const was = size.get(o) ?? 0; size.set(o, b); T[kind] += b - was; };
  const wrap = (n, f) => { const o = P[n]; P[n] = function (...a) { const r = o.apply(this, a); try { f.call(this, a, r); } catch { /* 只是统计 */ } return r; }; };
  let unit = 0; const texs = {}; wrap('activeTexture', ([u]) => { unit = u; }); wrap('bindTexture', ([t, x]) => { texs[unit + ':' + t] = x; }); const cur = (t) => texs[unit + ':' + (t >= 0x8515 && t <= 0x851a ? 0x8513 : t)];
  wrap('texStorage2D', ([t, l, f, w, h]) => set(cur(t), 'tex', w * h * BPP(f) * (l > 1 ? 4 / 3 : 1) * (t === 0x8513 ? 6 : 1))); wrap('texStorage3D', ([t, l, f, w, h, d]) => set(cur(t), 'tex', w * h * d * BPP(f) * (l > 1 ? 4 / 3 : 1)));
  wrap('texImage2D', (a) => { if (a[1]) return; const w = a.length > 6 ? a[3] : a[5]?.width, h = a.length > 6 ? a[4] : a[5]?.height; set(cur(a[0]), 'tex', w * h * BPP(a[2])); }); wrap('generateMipmap', ([t]) => { const x = cur(t); if (x && !per.has(x)) { per.set(x, 1); } });
  wrap('createTexture', () => { T.nt++; }); wrap('deleteTexture', ([x]) => { if (x) { set(x, 'tex', 0); T.nt--; } }); wrap('bindBuffer', ([t, b]) => { bound[t] = b; }); wrap('bufferData', ([t, d]) => set(bound[t], 'buf', typeof d === 'number' ? d : d?.byteLength ?? 0)); wrap('createBuffer', () => { T.nb++; }); wrap('deleteBuffer', ([b]) => { if (b) { set(b, 'buf', 0); T.nb--; } });
  let rb; wrap('bindRenderbuffer', ([, x]) => { rb = x; }); wrap('renderbufferStorageMultisample', ([, s, f, w, h]) => set(rb, 'rb', w * h * BPP(f) * Math.max(1, s))); wrap('renderbufferStorage', ([, f, w, h]) => set(rb, 'rb', w * h * BPP(f))); wrap('deleteRenderbuffer', ([x]) => set(x, 'rb', 0));
};
export default async (g, a) => {
  const P = g.page, route = (a.route ?? 'qixia_town,gumu_nest,huangci_village').split(','), laps = Number(a.laps ?? 3); await P.addInitScript(HOOK); await P.reload(); while (!(await P.evaluate(() => window.__ready === true))) await g.sleep(0.2);
  const cdp = await P.context().newCDPSession(P); await cdp.send('HeapProfiler.enable'); const M = (x) => (x / 1048576).toFixed(0).padStart(5);
  const bytes = `const mips=4/3,seen=new Set();const walk=(r)=>{let b=0,geo=0;r.traverse(o=>{if(!o.isMesh)return;const G0=o.geometry;if(!seen.has(G0)){seen.add(G0);for(const k in G0.attributes)geo+=G0.attributes[k].array?.byteLength??0;geo+=G0.index?.array.byteLength??0}for(const m of [].concat(o.material))for(const t of [...Object.values(m),...Object.values(m.uniforms??{}).map(u=>u?.value)])if(t?.isTexture&&!seen.has(t)){seen.add(t);b+=(t.image?.width??0)*(t.image?.height??0)*4*mips}});return [b/1048576,geo/1048576]};`;
  const line = async (tag) => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); const h = await cdp.send('Runtime.getHeapUsage'), v = await g.ev('return {...window.__vram,...G.stats()}'); console.log(tag.padEnd(22), 'JS堆', M(h.usedSize), '缓冲', M(h.backingStorageSize ?? 0), '回收前读数', String(v.heapMB).padStart(4), '| 显存 贴图', M(v.tex), '缓冲', M(v.buf), '渲染面', M(v.rb), '贴图数', v.nt, 'three贴图', v.textures, '几何', v.geometries, '着色器', v.programs); return h; };
  console.log('单位 MB'); await line('开局');
  const B = await g.ev(`${bytes}const V=G.game.view,o={};for(const [k,b] of V.bodies)o[k]=walk(b.root).map(x=>+x.toFixed(1));o['场景件']=walk(V.props.group).map(x=>+x.toFixed(1));o['地形']=walk(V.terrain.group).map(x=>+x.toFixed(1));o['全场景余下']=walk(V.scene).map(x=>+x.toFixed(1));return o`); console.log('贴图估算/几何 (MB，按先后去重):', JSON.stringify(B));
  for (let l = 0; l < laps; l++) for (const r of route) { await g.ev(`await G.go('${r}')`); await g.sleep(1); await line(`第${l + 1}圈 ${r}`); }
};
