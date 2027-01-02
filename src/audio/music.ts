/** 分层音乐状态机：懒加载、同步叠层、强度驱动的战斗层、曲间交叉淡变、Boss/渡劫切换、短句(胜利/死亡)与环境循环。 */
import type { EventMap } from '../core/events';
import { PHONE } from '../input/device';
import type { AudioEngine } from './engine';
import { SPACE, STAGED, SUITES, ambienceOf, stageOf, suiteOf } from './table';
import type { AmbienceId, SuiteId } from './table';

type State = EventMap['music:state'];
interface Layer { src: AudioBufferSourceNode; gain: GainNode }
interface Playing { suite: SuiteId; explore: Layer; combat: Layer | null; out: GainNode; t0: number; len: number }
const KEEP = PHONE ? 3 : 5;           // 解码后的整曲约 20–40 MB/首，仅缓存最近几首；手机内存紧，只留正在放的两层与下一段

/** 强度 → 两层增益。等响思路：战斗层满时探索层退到旋律底色。 */
export function layerGains(intensity: number, mode: State['mode']): { explore: number; combat: number } {
  const x = mode === 'combat' ? Math.max(0.45, intensity) : 0;
  const k = Math.min(1, Math.max(0, (x - 0.1) / 0.5)), c = k * k * (3 - 2 * k);
  return { explore: 1 - 0.55 * c, combat: c };
}

export class MusicDirector {
  private e: AudioEngine;
  private cache = new Map<string, Promise<AudioBuffer>>();
  private cur: Playing | null = null;
  private want: SuiteId | null = null;
  private pos = new Map<SuiteId, number>();
  private mode: State['mode'] = 'silence'; private stage = 0; private last: State | null = null;
  private calmAt = 0; private combatLv = 0;
  private amb: { id: AmbienceId; l: Layer } | null = null; private wantAmb: AmbienceId | null = null;
  constructor(e: AudioEngine) { this.e = e; }

  private buffer(id: string): Promise<AudioBuffer> {
    let p = this.cache.get(id);
    if (p) { this.cache.delete(id); this.cache.set(id, p); return p; }
    p = this.e.fetchBuffer(this.e.manifest.audio[id]!.file); p.catch(() => this.cache.delete(id));
    this.cache.set(id, p);
    if (this.cache.size > KEEP) this.cache.delete(this.cache.keys().next().value!);
    return p;
  }
  /** 提前解码（进 Boss 房前可调用）。 */
  preload(track: string): void { const s: { explore: string; combat?: string } = SUITES[stageOf(suiteOf(track), this.stage)]; void this.buffer(s.explore).catch(() => {}); if (s.combat) void this.buffer(s.combat).catch(() => {}); }

  /** 头目进入第 n 阶段(0 起)：有分段曲的立刻换段，并提前解码下一段。 */
  phase(n: number): void {
    this.stage = n; const s = this.last; if (!s || s.mode !== 'boss' || !STAGED[suiteOf(s.track)]) return;
    this.apply(s); const next = SUITES[stageOf(suiteOf(s.track), n + 1)]; void this.buffer(next.explore).catch(() => {});
  }

  apply(s: State): void {
    const prev = this.mode; this.mode = s.mode; this.last = s;
    if (s.mode === 'silence') { this.want = null; this.fadeOut(1.5); this.setAmbience(s.ambience); return; }
    const suite = s.mode === 'boss' ? stageOf(suiteOf(s.track, s.mode), this.stage) : suiteOf(s.track, s.mode);
    if (suite !== this.want) { this.want = suite; void this.switchTo(suite, s.mode === 'boss' || s.mode === 'trial' ? 0.5 : prev === 'boss' ? 4 : 2.5); }
    this.setAmbience(s.ambience); this.intensity(s.intensity, s.mode);
  }
  private intensity(v: number, mode: State['mode']): void {
    const now = this.e.ctx.currentTime;
    let g = layerGains(v, mode);
    if (g.combat > 0) this.calmAt = now + 3.5;                                  // 脱战后留 3.5 秒余势，避免抽吸
    else if (now < this.calmAt) g = { explore: 1 - 0.55 * this.combatLv, combat: this.combatLv };
    const up = g.combat > this.combatLv; this.combatLv = g.combat;
    this.amb?.l.gain.gain.setTargetAtTime(mode === 'explore' ? 1 : 0.55, now, 0.8);
    if (!this.cur) return;
    if (this.cur.combat) { this.cur.combat.gain.gain.setTargetAtTime(g.combat, now, up ? 0.35 : 1.6); this.cur.explore.gain.gain.setTargetAtTime(g.explore, now, up ? 0.5 : 1.6); }
  }
  private async switchTo(suite: SuiteId, fade: number): Promise<void> {
    const def: { explore: string; combat?: string } = SUITES[suite], M = this.e.manifest.audio;
    let bufs: AudioBuffer[];
    try { bufs = await Promise.all([this.buffer(def.explore), ...(def.combat ? [this.buffer(def.combat)] : [])]); } catch (err) { console.warn('[audio]', err); return; }
    if (this.want !== suite) return;                                            // 加载期间又换了曲
    this.fadeOut(fade);
    const ctx = this.e.ctx, t = ctx.currentTime + 0.06, [a, len] = M[def.explore]!.region!, off = suite.startsWith('boss') || suite === 'tribulation' ? 0 : (this.pos.get(suite) ?? 0) % len;
    const out = ctx.createGain(); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(M[def.explore]!.gain, t + Math.max(0.05, fade * 0.8)); out.connect(this.e.musicIn);
    const mk = (b: AudioBuffer, v: number): Layer => {
      const src = ctx.createBufferSource(), gain = ctx.createGain(); src.buffer = b; src.loop = true; src.loopStart = a; src.loopEnd = a + len; gain.gain.value = v;
      src.connect(gain).connect(out); src.start(t, a + off); return { src, gain };
    };
    const c = this.combatLv;
    this.cur = { suite, out, t0: t - off, len, explore: mk(bufs[0]!, def.combat ? 1 - 0.55 * c : 1), combat: bufs[1] ? mk(bufs[1], c) : null };
  }
  private fadeOut(sec: number): void {
    const p = this.cur; if (!p) return; this.cur = null;
    const now = this.e.ctx.currentTime; this.pos.set(p.suite, Math.max(0, now - p.t0));
    p.out.gain.cancelScheduledValues(now); p.out.gain.setTargetAtTime(0, now, sec / 4);
    for (const l of [p.explore, p.combat]) l?.src.stop(now + sec * 1.6 + 0.2);
    setTimeout(() => p.out.disconnect(), (sec * 1.6 + 0.6) * 1000);
  }
  /** 胜利/死亡短句：压低当前音乐后叠放。 */
  async stinger(id: 'victory' | 'death'): Promise<void> {
    try {
      const b = await this.buffer(id), s = this.e.ctx.createBufferSource(), g = this.e.ctx.createGain(); s.buffer = b; g.gain.value = this.e.manifest.audio[id]!.gain;
      this.e.duck(-16, b.duration * 0.75); s.connect(g).connect(this.e.musicTone); s.start();
    } catch (err) { console.warn('[audio]', err); }
  }
  setAmbience(raw: string): void {
    const id = ambienceOf(raw); if (id === this.wantAmb) return; this.wantAmb = id;
    const now = this.e.ctx.currentTime;
    if (id) { const [s, w] = SPACE[id]; this.e.setSpace(s, w); }
    const old = this.amb; this.amb = null;
    if (old) { old.l.gain.gain.setTargetAtTime(0, now, 0.7); old.l.src.stop(now + 4); }
    if (!id) return;
    const ent = this.e.manifest.audio['amb_' + id]!, [a, len] = ent.region!;
    this.e.fetchBuffer(ent.file).then((b) => {
      if (this.wantAmb !== id) return;
      const c = this.e.ctx, src = c.createBufferSource(), gain = c.createGain(); src.buffer = b; src.loop = true; src.loopStart = a; src.loopEnd = a + len; gain.gain.value = 0; gain.gain.setTargetAtTime(ent.gain, c.currentTime, 0.8);
      src.connect(gain).connect(this.e.ambIn); src.start(0, a + Math.random() * len); this.amb = { id, l: { src, gain } };
    }).catch((err: unknown) => { this.wantAmb = null; console.warn('[audio]', err); });
  }
  get debug(): { suite: string | null; combat: number; ambience: string | null; position: number } {
    return { suite: this.cur?.suite ?? null, combat: this.combatLv, ambience: this.amb?.id ?? null, position: this.cur ? (this.e.ctx.currentTime - this.cur.t0) % this.cur.len : 0 };
  }
}
