// 真实对局混音录制：60 怪混战，三派各一段，抓取主输出(无声卡虚拟输出，不受本机设备影响)到 .tmp/audio/mix_<派>.webm，再由 mix_qa.py 画谱。用法: tools/lock.sh node tools/audio/combat_mix.mjs [sword talisman monk] [act2]  加 act2 则换成幕二六妖，并在混战中插播警声，量它们盖不盖得过怪群
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame } from '../browser.mjs';
mkdirSync('.tmp/audio', { recursive: true });
const args = process.argv.slice(2), act2 = args.includes('act2'), CLS = args.filter((a) => a !== 'act2');
const SET = act2 ? "[['bamboo_fiend',14],['snake_archer',8],['gold_toad',8],['crab_general',8],['moth_spirit',14],['koi_spirit',8]]" : "[['bandit_blade',12],['weasel_spirit',8],['mushroom_spirit',8],['boar_brute',6],['paper_doll',10],['lantern_spirit',6],['terracotta_guard',7],['stone_guardian',3]]";
const MORE = act2 ? "[['bamboo_fiend',14],['moth_spirit',10],['crab_general',8]]" : "[['bandit_blade',14],['paper_doll',10],['terracotta_guard',8]]";
for (const cls of CLS.length ? CLS : ['sword', 'talisman', 'monk']) {
  const g = await openGame({ size: '1280x720', quality: 'medium', seed: 11 });
  try {
    await g.page.evaluate(() => { const AC = window.AudioContext; window.AudioContext = class extends AC { constructor(o) { super({ ...o, sinkId: { type: 'none' } }); } }; const c = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AudioDestinationNode && d.context instanceof AC && !window.__rec) { const m = d.context.createMediaStreamDestination(); c.call(this, m); const r = new MediaRecorder(m.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 256000 }); window.__chunks = []; r.ondataavailable = (e) => __chunks.push(e.data); window.__rec = r; } return c.call(this, d, ...a); }; });
    await g.page.mouse.move(640, 300); await g.page.keyboard.press('ShiftLeft'); await g.page.mouse.click(640, 200); await g.sleep(3);
    await g.ev(`await G.cls('${cls}',14);G.along(.3);G.clear();G.god();G.resource()`); await g.sleep(1.5);
    const dbg = () => g.ev('const a=G.game.audio.debug();return {...a}'); console.log(cls, JSON.stringify(await dbg()).slice(0, 400));
    const t0 = (await dbg()).position; await g.sleep(.5); if ((await dbg()).position === t0) throw new Error('音频时钟没有走动，录音无效');
    await g.ev('window.__rec.start(1000); window.__T=performance.now(); window.__log=[]; for(const n of ["hit","actor:death","drop:pickup","drop:land"]) G.game.bus.on(n,(e)=>window.__log.push([+((performance.now()-window.__T)/1000).toFixed(3),n,e.kind??e.weight??"",e.surface??"",e.quality??""]))'); await g.sleep(4);
    // 8 种妖怪各若干，围成一圈，共 60
    await g.ev(`let k=0;for(const [id,n] of ${SET})G.spawn(id,n,4+(k++%4)*1.5);G.bot(true)`);
    let mx = 0; for (let i = 0; i < 16; i++) { await g.sleep(1); const s = await g.ev('return {n:G.game.sim.actors.filter(a=>!a.dead&&a.kind==="monster").length,v:G.game.audio.debug().voices}'); mx = Math.max(mx, s.v ?? 0); if (i % 5 === 0) console.log(i, JSON.stringify(s)); const W = { 2: ['fx', 'cast_break'], 3: ['fx', 'poise_break'], 4: ['fx', 'ice_warn'], 6: ['fx', 'lift_warn'], 9: ['fx', 'nine_hush'], 11: ['fx', 'nine_bite'], 13: ['status:add', 'nine_open'] }[i]; if (act2 && W) await g.ev(`const P=G.game.sim.player;__log.push([+((performance.now()-__T)/1000).toFixed(3),'warn','${W[1]}']);G.game.bus.emit('${W[0]}',{id:'${W[1]}',status:'${W[1]}',target:0,duration:1,x:P.x,z:P.z,y:0,dir:0,scale:1,actor:0})`);
      if (i === 8) await g.ev(`for(const [id,n] of ${MORE})G.spawn(id,n,5)`); }
    await g.ev('return new Promise(r=>{__rec.onstop=r;__rec.stop()})').catch(() => {}); await g.sleep(.5);
    const b64 = await g.page.evaluate(async () => { const b = new Uint8Array(await new Blob(__chunks).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); });
    const out = cls + (act2 ? '_act2' : ''); writeFileSync(`.tmp/audio/mix_${out}.webm`, Buffer.from(b64, 'base64')); writeFileSync(`.tmp/audio/mix_${out}.json`, JSON.stringify(await g.page.evaluate(() => __log)));
    if (cls === 'sword') await g.shot('.tmp/audio/mix.jpg');
    console.log(cls, 'maxVoices', mx, JSON.stringify(await dbg()).slice(0, 700), JSON.stringify(await g.ev('return G.stats()')).slice(0, 300), g.errors.slice(0, 4));
  } finally { await g.close(); }
}
process.exit(0);
