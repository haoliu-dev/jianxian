/** 字号把关：常显文字按 1080p 折算不小于 22px；字不出框、不互相压。用法: tools/lock.sh node tools/textsize.mjs [输出目录] */
import { openGame } from './browser.mjs';
const out = process.argv[2] ?? '.tmp/shots'; let bad = 0;
for (const size of (process.env.SZ ?? '1600x900,1280x720').split(',')) {
  const g = await openGame({ size, quality: 'low' }), { ev, sleep } = g, H = +size.split('x')[1], T = size.split('x')[0];
  const scan = async (name, root) => {
    const r = await ev(`const R=document.querySelector(${JSON.stringify(root)});if(!R)return null;const small={},over=[];const vb=R.getBoundingClientRect();for(const e of R.querySelectorAll('*')){const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!own||e.closest('svg'))continue;const c=getComputedStyle(e),b=e.getBoundingClientRect();if(!b.width||c.visibility==='hidden'||+c.opacity===0||!e.checkVisibility({opacityProperty:true}))continue;const px=parseFloat(c.fontSize)*1080/${H};if(px<21.9){const k=(e.className||e.tagName)+'@'+(e.parentElement.className||e.parentElement.tagName);small[k]=px.toFixed(1)+' '+e.textContent.trim().slice(0,10)}
      const x=document.createRange();x.selectNodeContents(e);const t=x.getBoundingClientRect(),sc=e.closest('[data-scroll]')?.getBoundingClientRect();if(sc&&(b.bottom>sc.bottom||b.top<sc.top))continue;let p=e;while(p&&p!==R&&!(getComputedStyle(p).borderTopWidth!=='0px'||p.matches('section,.cell')))p=p.parentElement;const q=(p??R).getBoundingClientRect();if(t.right>q.right+2||t.left<q.left-2||t.bottom>q.bottom+3||t.right>innerWidth+1||t.bottom>innerHeight+1)over.push((e.className||e.tagName)+'@'+(p?.className||'')+' '+e.textContent.trim().slice(0,12))}return{small,over:[...new Set(over)]}`);
    if (!r) { console.log(size, name, '没有'); return; } const n = Object.keys(r.small).length; bad += n + r.over.length; console.log(size, name, n ? '字小 ' + JSON.stringify(r.small).slice(0, 900) : '', r.over.length ? '出框 ' + r.over.slice(0, 14).join(' | ') : '', !n && !r.over.length ? 'PASS' : ''); await g.shot(`${out}/ts_${name}_${T}.jpg`);
  };
  try {
    await ev('G.god();G.setLevel(40);for(const q of ["legendary","rare","set"])G.give(q,6)'); if (process.env.SUB) await ev(`G.game.set("sub","${process.env.SUB}")`); await sleep(1); await ev('G.game.hud.ui.closeAll()'); await sleep(.3); await scan('hud', '.hud');
    for (const [p, tabs] of [['bag', []], ['skills', ['', 'passives', 'seals']], ['paragon', []], ['quests', []], ['map', []], ['menu', []], ['settings', ['*']], ['rift', []]]) {
      await ev(`G.game.hud.ui.closeAll();G.game.hud.ui.open("${p}")`); await sleep(.4); let L = tabs; if (tabs[0] === '*') L = await ev(`return G.game.hud.ui.get("${p}")?.tabs?.().map(t=>t.id)??[""]`); if (!L.length) L = [''];
      for (const t of L) { if (t) { await ev(`const u=G.game.hud.ui;u.get("${p}").tab="${t}";u.refresh()`); await sleep(.3); } await scan(p + (t ? '_' + t : ''), '.view'); }
    }
    /* 祭坛开着、跳得了层的样子 */ await ev('G.game.hud.ui.closeAll();const w=G.sim.world,o=w.rift();w.rift=()=>({...o,unlocked:true,best:10,maxLayer:11,fast:{sec:150,max:4}});G.game.hud.ui.open("rift")'); await sleep(.4); await scan('altar', '.view');
  } catch (e) { bad++; console.log('ERR', e.message.slice(0, 500)); } console.log([...new Set(g.errors)].slice(0, 3).join('\n').slice(0, 500)); await g.close();
}
console.log('问题', bad); process.exit(bad ? 1 : 0);
