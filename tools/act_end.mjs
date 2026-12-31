/** 两幕收尾与护送标记的实玩把关：虚拟手柄连按 A 跳完对白与过场，人必须还在镇里、没开烬渊；闲话说尽也不弹面板。用法: tools/lock.sh node tools/act_end.mjs */
import { openGame } from './browser.mjs';
const g = await openGame({ size: process.env.SZ ?? '1600x900' }); const { ev, sleep } = g; let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const tap = async (i, h = 0.07, r = 0.07) => { await ev(`__p.buttons[${i}]={pressed:true,value:1}`); await sleep(h); await ev(`__p.buttons[${i}]={pressed:false,value:0}`); await sleep(r); };
const clean = async () => { for (let i = 0; i < 20 && (await ev('return G.game.hud.ui.any')); i++) { await ev('G.game.hud.ui.closeAll()'); await sleep(0.2); } await ev('G.sim.cine=null'); };
const near = (npc) => ev(`const o=G.sim.actors.find(a=>a.kind==="npc"&&a.defId==="${npc}");G.teleport(o.x+1.1,o.z+.4);const P=G.sim.player,k=G.sim.actors.filter(a=>a.kind==="npc"&&a!==o);return G.sim.atHand()?.label`);
try {
  await ev('window.__p={id:"Xbox 360 Controller (XInput STANDARD GAMEPAD)",axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),connected:true};navigator.getGamepads=()=>[__p];window.L=[];G.game.bus.on("ui:panel",e=>{if(e.open)L.push(e.panel)});G.game.bus.on("cinematic",e=>L.push(e.id+":"+e.phase))'); await sleep(1.5); await tap(10); await clean(); await ev('G.god()');
  const at = () => ev('return {area:G.sim.map.def.id,rift:!!G.sim.world.rift().running,any:G.game.hud.ui.any,hit:OKS}'), isOpen = (p) => ev(`return G.game.hud.ui.isOpen("${p}")`);
  // 记下面板里真正执行了几次确认
  await ev('window.OKS=0;const u=G.game.hud.ui,f=u.fire.bind(u);u.fire=(e,...a)=>{if(e.closest(".v-rift,.v-map"))OKS++;return f(e,...a)};const r=u.onRef;u.onRef=(k,h,e)=>{OKS++;return r(k,h,e)}');
  const setup = async (q) => { await ev(`for(const k of Object.keys(G.sim.hero.seen))if(/^(dlg|cine):/.test(k))delete G.sim.hero.seen[k];for(const k of Object.keys(G.sim.hero.quests))delete G.sim.hero.quests[k];await G.go('qixia_town','${q}')`); await sleep(2.5); await clean(); };
  const hit = async (how, ms) => { const t = Date.now(); if (how === '键盘' && (await ev('return G.game.hud.ui.any'))) await g.page.keyboard.press('Enter', { delay: 40 }); else if (how === '键盘') await g.page.keyboard.press('KeyE', { delay: 40 }); else await tap(0, (await ev('return !!document.querySelector(".chs .ch[data-hold]")')) ? 0.75 : 0.05, 0); /* 只有一项的出手要按住 */ await sleep(Math.max(0.01, (ms - (Date.now() - t)) / 1000)); };
  if (process.argv[2] !== 'ally') for (const ms of [130, 300, 850]) {
    for (const [quest, film] of [['m2_3', 'interlude_2']]) { // 两幕收尾：没听过的闲话都留着
      const k = await ev(`let k=-1;G.DB.quests.get("${quest}").steps.forEach((s,i)=>{if(s.kind==="talk"&&s.target==="wumu")k=i});return k`); await setup(`${quest}:${k}`); await near('wumu'); await sleep(1.2); await ev('L.length=0;OKS=0');
      const T = Date.now(); let end = 0; while (Date.now() - T < 150000) { await hit('手柄', ms); if (!end && (await ev('return L')).includes(film + ':end')) end = Date.now(); if (end && Date.now() - end > 20000) break; }
      const l = await ev('return L'), s = await at(); console.log(quest, ms, l.join(' '), JSON.stringify(s)); ok(l.includes(film + ':start') && l.includes(film + ':end'), `${quest} ${ms}ms 过场放完`); ok(!s.rift && s.area === 'qixia_town' && !l.includes('rift') && !s.hit, `${quest} ${ms}ms 过场后又连按 20 秒，没开烬渊，人在镇里`); await g.shot(`.tmp/shots/ae_${quest}_${ms}.jpg`); await clean();
    }
    for (const npc of ['weidu', 'wumu']) for (const how of ms === 300 ? ['手柄', '键盘'] : ['手柄']) { // 平时闲话：一路按到底，只说话，不弹面板
      await setup(npc === 'wumu' ? 'm2_1:1' : 'm3_2:0'); /* 第三幕无目已离镇 */ await near(npc); await sleep(1.2); await ev('L.length=0;OKS=0'); const T = Date.now(); while (Date.now() - T < 25000) await hit(how, ms); const l = await ev('return L'), s = await at(); console.log(npc, how, ms, l.join(' ')); ok(!l.includes('map') && !l.includes('rift') && !s.hit && s.area === 'qixia_town', `${npc} ${how} ${ms}ms 连按 25 秒，没弹面板`); await clean();
    }
  }
  if (process.argv[2] !== 'ally') { // 下烬渊去摸祭坛
    await setup('m2_1:1'); await ev('const o=G.sim.objects.find(k=>k.data==="rift");G.teleport(o.x+1.2,o.z+1.4)'); await sleep(1.3); await tap(0); for (let i = 0; i < 20 && !(await isOpen('rift')); i++) await sleep(0.02); ok(await isOpen('rift'), '摸祭坛，烬渊面板开'); await tap(0); await sleep(4); const s = await at(); ok(s.rift && s.area === 'rift', '接着按 A 顺利入层');
  }
  for (const [area, quest, target, n, lv] of [['tiangong_ruin', 'm3_2', 'last_guard', 'guard', 40], ['qingming_road', 'm1_1', 'xiaoman', 'xiaoman', 5]]) {
    await ev(`G.setLevel(${lv});const k=G.DB.quests.get("${quest}").steps.findIndex(s=>s.kind==="escort");await G.go("${area}","${quest}:"+k)`); await sleep(2); await clean(); await ev(`const u=G.sim.actors.find(a=>a.defId==="${target}"&&!a.dead);G.teleport(u.x+2,u.z+1);window.U=u`); await sleep(2.5); await clean();
    await ev(`G.sim.debug.freezeAI=false;const P=G.sim.player,u=G.sim.actors.find(a=>a.defId==="${target}"&&!a.dead);for(let i=0;i<9;i++){const w=i*.7,q=G.sim.map.grid.nearest(u.x+Math.sin(w)*3.2,u.z+Math.cos(w)*3.2,.5,5);const m=G.sim.spawnMonster("${n === 'guard' ? 'heaven_remnant' : 'bandit_blade'}",q.x,q.z,i===4?{tier:"blue"}:{});if(m.ai)m.ai.mode="chase"}`); await sleep(1.6);
    console.log(target, await ev('return [...document.querySelectorAll(".ally")].map(e=>[e.className,e.innerText,e.style.transform])')); ok(await ev('return !!document.querySelector(".ally.on")'), target + ' 有友方标记'); await g.shot(`.tmp/shots/ally_${n}1.jpg`); await tap(3); await sleep(0.5); await g.shot(`.tmp/shots/ally_${n}2.jpg`); await ev('G.clear()');
  }
} catch (e) { bad++; console.log('ERR', e.message.slice(0, 500)); }
console.log([...new Set(g.errors)].slice(0, 4).join('\n').slice(0, 800)); console.log('失败', bad); await g.close(); process.exit(bad ? 1 : 0);
