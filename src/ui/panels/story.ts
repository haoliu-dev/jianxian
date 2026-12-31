import type { CinematicDef, DialogueDef, NpcDef } from '../../data/types';
import { DB } from '../../data/registry';
import type { Sim } from '../../sim/sim';
import { btn, type Ui, type View } from '../core';
import { esc } from '../dom';
import { glyph } from '../glyph';
import { bust, portrait } from '../portrait';

const SERVICE: Record<string, string> = { smith: 'smith', waypoint: 'map', rift: 'rift' };
export const serviceOf = (n: NpcDef): { panel: string; arg?: string } | null => { for (const s of n.services ?? []) { const p = SERVICE[s]; if (p) return s === 'waypoint' ? { panel: p, arg: 'world' } : { panel: p }; } return null; };
const nameOf = (who: string, s: Sim): string => (who === 'hero' ? s.hero.name : who === 'narrator' ? '' : (DB.npcs.get(who)?.name ?? DB.bosses.get(who)?.name ?? DB.monsters.get(who)?.name ?? DB.voices.get(who)?.name ?? ''));

/** 对白框：打字机 → 点一次显全 → 再点下一句；选项在末句后出现。 */
export function dialogueView(ui: Ui, sim: () => Sim, after: (npc: string | null) => void): View & { play(d: DialogueDef, npc?: string | null): void } {
  let d: DialogueDef | null = null, i = 0, n = 0, t = 0, choosing = false, from: string | null = null, done = false, quiet = false; const total = (): number => d?.lines[i]?.text.length ?? 0;
  const line = (): void => { const l = d!.lines[i]; n = 0; t = 0; if (l) ui.bus.emit('dialogue:line', { npc: d!.npc, speaker: l.who, text: l.text, index: i }); };
  function finish(c: number): void { const s = sim(), dd = d!; /* 关键对话和指认说完就回到场上，不顺手开铺子 */ quiet ||= !!dd.key || dd.id.startsWith('ask:'); ui.bus.emit('dialogue:end', { npc: dd.npc, dialogue: dd.id }); const next = s.world.finishDialogue(dd, c), nd = next ? DB.dialogues.get(next) : undefined; if (nd) { start(nd); return; } done = true; ui.close('dialogue', true); const f = quiet ? null : from; from = null; after(f); }
  function start(x: DialogueDef): void { d = x; i = 0; choosing = false; done = false; ui.bus.emit('dialogue:start', { npc: x.npc, dialogue: x.id }); if (!x.lines.length) { if (x.choices?.length) choosing = true; else { finish(-1); return; } } else line(); if (ui.isOpen('dialogue')) ui.refresh(); else ui.push(v); }
  function adv(): void { if (!d || choosing) return; if (n < total()) { n = total(); draw(); return; } if (i < d.lines.length - 1) { i++; line(); ui.refresh(); return; } if (d.choices?.length) { choosing = true; ui.refresh(); ui.hints(); ui.focus('.ch'); return; } finish(-1); }
  function skip(): void { if (!d || choosing) return; i = Math.max(0, d.lines.length - 1); n = total(); if (d.choices?.length) { choosing = true; ui.refresh(); ui.hints(); ui.focus('.ch'); } else finish(-1); }
  let root: HTMLElement | null = null; const draw = (): void => { const e = root?.querySelector<HTMLElement>('.dt'); if (!e || !d) return; const s = d.lines[i]?.text ?? ''; e.innerHTML = `${esc(s.slice(0, n))}<span class="hid">${esc(s.slice(n))}</span>`; root!.querySelector('.nx')?.classList.toggle('on', n >= s.length && !choosing); };
  const v: View & { play(d: DialogueDef, npc?: string | null): void } = { id: 'dialogue', title: '', kind: 'bottom', modal: true, sticky: true,
    /* 立绘占半边，白底深框，选项紧贴在对白下面。只有一项 = 出手，长按 */
    render() { const s = sim(), l = d?.lines[i], who = l?.who ?? d?.npc ?? '', nm = nameOf(who, s), me = who === 'hero', im = who === 'narrator' ? '' : me ? portrait('hero_' + s.hero.cls) : bust(who, who === d?.npc ? d.face : undefined), C = d?.choices ?? [];
      return `${im ? `<img class="lh${me ? ' me' : ''}" src="${im}" alt="">` : ''}<div class="kd${im ? '' : ' nop'}${me ? ' me' : ''}"><div class="dlgbox${who === 'narrator' ? ' nar' : ''}" data-act="next">${nm ? `<h3>${esc(nm)}</h3>` : ''}<p class="dt"></p><span class="nx">${glyph('ok')}</span></div><div class="chs n${Math.min(C.length, 4)}">${choosing ? C.map((c, k) => `<button class="ch" data-act="pick:${k}"${C.length === 1 ? ' data-hold="600"' : ''}>${C.length === 1 ? glyph('ok') : ''}<span>${esc(c.text)}</span>${C.length === 1 ? '<small>按住</small>' : ''}</button>`).join('') : ''}</div></div>${choosing ? '' : `<button class="skp nonav kbmonly" data-act="skip">${glyph('back')}跳过</button>`}`; },
    after(r) { root = r; draw(); }, frame(dt) { if (!d || choosing || n >= total()) return; t += dt * 34; if (t >= 1) { const k = Math.floor(t); t -= k; const c = d.lines[i]!.text[n] ?? ''; n = Math.min(total(), n + k); if ('，。？！——…'.includes(c)) t -= c === '，' ? 3 : 7; draw(); } },
    act: { next: () => { adv(); return false; }, skip: () => { skip(); return false; }, pick: (k) => { ui.snd('confirm'); choosing = false; finish(Number(k)); return false; } },
    key(k) { if (choosing) return k === 'back' || k === 'start'; if (k === 'ok' || k === 'skip' || k === 'right') { adv(); return true; } if (k === 'back' || k === 'start') { skip(); return true; } return k !== 'okUp'; },
    close() { if (!done && d) { /* 被外力关闭也要结账，避免任务卡住 */ done = true; ui.bus.emit('dialogue:end', { npc: d.npc, dialogue: d.id }); sim().world.finishDialogue(d, d.choices?.length ? 0 : -1); } d = null; root = null; }, hints: () => (choosing ? [['ok', d?.choices?.length === 1 ? '按住出手' : '选定']] : [['ok', '继续'], ['back', '跳过']]),
    play(x, npc = null) { from = npc; quiet = false; start(x); } };
  return v;
}
/** 绘卷：一行一幅画，慢慢横移，底下一句。按一下翻页，按住 B 跳过。缺图就只剩黑底一句。 */
export function cinematicView(ui: Ui, sim: () => Sim): View & { play(c: CinematicDef, end: () => void): void } {
  let c: CinematicDef | null = null, lines: CinematicDef['lines'] = [], i = 0, t = 0, end: () => void = () => {}, root: HTMLElement | null = null, over = false, hold = 0;
  const src = (a: string): string => `${import.meta.env.BASE_URL}assets/scroll/${a}.webp`;
  const fin = (): void => { if (over) return; over = true; root?.classList.add('out'); const e = end, id = c!.id; ui.bus.emit('cinematic:line', { id, index: -1 }); setTimeout(() => { ui.close('cinematic', true); ui.bus.emit('cinematic', { id, phase: 'end' }); e(); }, 700); };
  const show = (): void => {
    const b = root?.querySelector<HTMLElement>('.scr'), l = lines[i]; if (!b || !l) return; for (const o of b.querySelectorAll('img:not(.bye)')) { if (o.getAttribute('src') === (l.art ? src(l.art) : '')) continue; o.classList.add('bye'); setTimeout(() => o.remove(), 1200); }
    if (l.art && !b.querySelector('img:not(.bye)')) { const m = document.createElement('img'); m.alt = ''; m.style.setProperty('--d', `${l.hold + 1.5}s`); if (i % 2) m.classList.add('rv'); m.onerror = () => m.remove(); m.src = src(l.art); b.appendChild(m); } const n = lines[i + 1]; if (n?.art) new Image().src = src(n.art);
    const p = root!.querySelector<HTMLElement>('.scap')!; p.textContent = l.text; p.classList.remove('in'); void p.offsetWidth; p.classList.add('in'); ui.bus.emit('cinematic:line', { id: c!.id, index: i, art: l.art });
  };
  const nx = (): void => { if (++i >= lines.length) { i = lines.length; fin(); } else { t = 0; show(); } };
  const v: View & { play(c: CinematicDef, end: () => void): void } = { id: 'cinematic', title: '', kind: 'screen', modal: true, sticky: true, render: () => `<div class="scr"></div>${c?.title ? `<h1>${c.title}</h1>` : ''}<p class="scap"></p><button class="skp nonav" data-act="skip"><i></i>${glyph('back')}<span class="padonly">按住</span>跳过</button>`, after(r) { if (root === r && r.querySelector('.scap')?.textContent) return; root = r; r.onclick = (e) => { if (!(e.target as HTMLElement).closest('.skp')) nx(); }; show(); },
    frame(dt, r) { if (!c || over || i >= lines.length) return; t += dt; if (t > lines[i]!.hold) nx(); hold = ui.input.holding(1) ? hold + dt : 0; r.querySelector<HTMLElement>('.skp')?.style.setProperty('--h', String(Math.min(1, hold / 0.6))); if (hold >= 0.6) fin(); }, act: { skip: () => { fin(); return false; } },
    key(k) { if (k === 'ok' || k === 'skip') { if (!over) nx(); } else if (k === 'back' || k === 'start') { if (ui.input.device !== 'pad') fin(); } return true; }, close() { root = null; }, hints: () => [['ok', '翻页']],
    play(x, e) { c = x; lines = x.lines.filter((l) => !l.cls || l.cls === sim().hero.cls); i = 0; t = 0; hold = 0; over = false; end = e; root = null; if (!lines.length) { e(); return; } ui.push(v); } }; return v;
}
export function loreView(ui: Ui): View & { show(t: string, s: string, k?: string): void } { let h: [string, string, string] = ['', '', '']; const v: View & { show(t: string, s: string, k?: string): void } = { id: 'lore', title: '拾遗', kind: 'center', modal: true, cls: 'loreview bare', render: () => `<div class="paper"><span class="seal">${h[2] || '残碑'}</span><h3>${h[0]}</h3>${h[1].split('\n').map((l) => `<p class="qd">${l}</p>`).join('')}<div class="btns">${btn('ok', '收起', { c: 'ink' })}</div></div>`, act: { ok: () => { ui.close('lore'); return false; } }, key: (k) => { if (k === 'skip' || k === 'back') { ui.close('lore'); return true; } return false; }, hints: () => [['ok', '收起']], show(t, s, k = '残碑') { h = [t, s, k]; } }; return v; }
