import './ui/style.css';
import { Game } from './game';
import { DB } from './data/registry';
import type { Quality } from './render/globals';
import { PHONE } from './input/device';
import { fontsReady, initTheme } from './ui/theme';

const q = new URLSearchParams(location.search), boot = document.getElementById('boot')!, name = boot.querySelector('h1')!, bar = boot.querySelector('i')!, msg = boot.querySelector('p')!;
let shown = true; const tip = (): string => { const l = [...DB.tips.values()]; return l.length ? l[Math.floor(Math.random() * l.length)]!.text : ''; };
/** 载入画面：区域名 + 进度 + 提示。每次重新出现时换一条提示。 */
const progress = (k: number, t: string): void => { if (!shown && k < 1) { shown = true; msg.textContent = tip(); } if (t) name.textContent = t; bar.style.width = `${k * 100}%`; if (k >= 1) shown = false; boot.classList.toggle('off', k >= 1); };
if (PHONE) document.body.classList.add('phone');
try {
  initTheme(); progress(0.2, ''); await fontsReady(); progress(0.6, ''); msg.textContent = tip();
  const seed = q.get('seed'), quality = q.get('quality'), fresh = q.has('fresh');
  const g = new Game({ canvas: document.getElementById('view') as HTMLCanvasElement, ui: document.getElementById('ui')!, progress, fresh, noSave: fresh, ...(seed ? { seed: Number(seed) } : {}), ...(quality ? { quality: quality as Quality } : {}) });
  if (import.meta.env.DEV || q.has('debug')) { const { debugApi } = await import('./debug'); (window as unknown as { __game: unknown }).__game = debugApi(g); }
  await g.start(); (window as unknown as { __ready: boolean }).__ready = true;
} catch (e) { console.error(e); boot.classList.remove('off'); msg.textContent = '天机紊乱：' + (e instanceof Error ? e.message : String(e)); }
