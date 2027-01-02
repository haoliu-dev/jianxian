/**
 * WebAudio 底层：总线、音效精灵包、声部池（限流/优先级/抢占）、2.5D 声像与距离衰减、共享混响、压低(ducking)。
 * 信号流： voice → [sfx|ui] ─┐
 *          voice.send → reverb ┤→ master → limiter → out
 *          music → duck ──────┤
 *          amb → duck ────────┘
 */
import { metaOf } from './table';
import type { Cue } from './table';

export type Bus = 'master' | 'music' | 'sfx' | 'ambience' | 'ui';
/** public/assets/audio/audio.json，由 tools/audio/manifest.py 生成；同样并入 assets/manifest.json 的 audio 字段。 */
export interface AudioEntry {
  file: string; bus: 'music' | 'sfx' | 'ui' | 'amb'; loop: boolean; gain: number;
  /** 循环体在文件中的 [起点, 长度] 秒；首尾各有环绕余量，编码器延迟不影响接缝。 */
  region?: [number, number];
  /** 精灵：各变体相对定位脉冲的 [起点, 时长]。 */
  clips?: [number, number][];
}
export interface AudioManifest { version: number; packs: Record<string, { file: string; mark: number }>; audio: Record<string, AudioEntry & { pack?: string }> }

const MAX_VOICES = 44;
/** 各总线满档增益：音效留出余量给重击，音乐/环境/界面补回限幅后级的衰减。 */
const MAKEUP: Record<Bus, number> = { master: 1.11, sfx: 1.08, music: 1.75, ambience: 1.75, ui: 1.6 };
const RIGHT_REF = 13;        // 离听者这么多米时声像到最边
interface Voice { id: string; pri: number; t0: number; end: number; src: AudioBufferSourceNode; g: GainNode }
interface Pack { buf: AudioBuffer | null; origin: number; loading: Promise<void> | null; failed: boolean }

export class AudioEngine {
  readonly ctx: AudioContext;
  readonly manifest: AudioManifest;
  readonly base: string;
  private out: Record<Bus, GainNode>;
  private vol: Record<Bus, number> = { master: 0.9, music: 0.7, sfx: 0.9, ambience: 0.7, ui: 0.8 };
  readonly musicIn: GainNode; readonly ambIn: GainNode; readonly musicTone: BiquadFilterNode;
  private revIn: GainNode; private bed: GainNode; private revOut: GainNode; private conv: ConvolverNode; private revKey = '';
  private packs = new Map<string, Pack>();
  private voices: Voice[] = [];
  private lastAt = new Map<string, number>();
  private lastVar = new Map<string, number>();
  private duckUntil = 0; private duckGain = 1;
  private clearEnd = 0; private clearDb = 0;
  /** 听者与镜头右方向（单位向量，地面平面）。 */
  lx = 0; lz = 0; rx = 1; rz = 0;
  /** 全局播放速率（慢动作时 <1）。 */
  timeScale = 1;
  stats = { played: 0, dropped: 0, stolen: 0, unknown: new Set<string>() };

  constructor(ctx: AudioContext, manifest: AudioManifest, base: string) {
    this.ctx = ctx; this.manifest = manifest; this.base = base;
    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -5; lim.ratio.value = 16; lim.knee.value = 4; lim.attack.value = 0.002; lim.release.value = 0.14;
    const master = g(this.vol.master);
    master.connect(lim).connect(g(0.72)).connect(ctx.destination);                          // 抵消压缩器自带的约 +2.8 dB 补偿，峰值不顶到 0 dB
    this.out = { master, music: g(this.vol.music), sfx: g(this.vol.sfx), ambience: g(this.vol.ambience), ui: g(this.vol.ui) };
    for (const b of ['music', 'sfx', 'ambience', 'ui'] as const) this.out[b].connect(master);
    this.musicIn = g(); this.ambIn = g();
    this.musicTone = ctx.createBiquadFilter(); this.musicTone.type = 'lowpass'; this.musicTone.frequency.value = 20000; this.musicTone.Q.value = 0.4;
    this.musicIn.connect(this.musicTone).connect(this.out.music); this.ambIn.connect(this.out.ambience);
    this.revIn = g(); this.revOut = g(0.5); this.conv = ctx.createConvolver();
    this.bed = g(); this.bed.connect(this.out.sfx);
    this.revIn.connect(this.conv).connect(this.revOut).connect(this.bed);
    for (const p of Object.keys(manifest.packs)) this.packs.set(p, { buf: null, origin: 0, loading: null, failed: false });
  }

  setVolume(bus: Bus, v: number): void {
    const x = Math.min(1, Math.max(0, v)); this.vol[bus] = x;
    this.out[bus].gain.setTargetAtTime(x * x * MAKEUP[bus], this.ctx.currentTime, 0.03);   // 感知近似平方律
  }
  getVolume(bus: Bus): number { return this.vol[bus]; }

  async fetchBuffer(file: string): Promise<AudioBuffer> {
    const r = await fetch(this.base + file, { priority: /ui|common/.test(file) ? 'auto' : 'low' } as RequestInit);   // 声音晚到一会儿无妨，路先让给画面
    if (!r.ok) throw new Error(`音频加载失败 ${file}: ${r.status}`);
    return this.ctx.decodeAudioData(await r.arrayBuffer());
  }
  loadPack(name: string): Promise<void> {
    const p = this.packs.get(name);
    if (!p || p.buf || p.failed) return Promise.resolve();
    return (p.loading ??= this.fetchBuffer(this.manifest.packs[name]!.file).then((buf) => {
      // 找定位脉冲：不同浏览器对 AAC 前导延迟的裁剪不同，据此求真实原点
      const d = buf.getChannelData(0), n = Math.min(d.length, Math.floor(buf.sampleRate * 0.11));
      let k = 0, m = 0;
      for (let i = 0; i < n; i++) { const a = Math.abs(d[i]!); if (a > m) { m = a; k = i; } }
      p.origin = m > 0.2 ? k / buf.sampleRate : this.manifest.packs[name]!.mark; p.buf = buf;
    }).catch((e: unknown) => { p.failed = true; console.warn('[audio]', e); }).finally(() => { p.loading = null; }));
  }
  get ready(): boolean { return this.packs.get('common')?.buf != null; }

  /** 播放一个 cue；返回是否真的发声。 */
  play(c: Cue): boolean {
    if (c.stops) for (const v of this.voices.filter((v) => v.id === c.stops)) this.kill(v, this.ctx.currentTime);
    if (!c.id) return false;
    const e = this.manifest.audio[c.id];
    if (!e?.clips || !e.pack) { if (!this.stats.unknown.has(c.id)) { this.stats.unknown.add(c.id); console.warn(`[audio] 未知音效 ${c.id}`); } return false; }
    if (this.ctx.state !== 'running') return false;
    const pack = this.packs.get(e.pack)!;
    if (!pack.buf) { void this.loadPack(e.pack); return false; }
    const m = metaOf(c.id), now = this.ctx.currentTime, when = now + (c.delay ?? 0);
    // 距离与声像
    let gain = (c.gain ?? 1) * e.gain, pan = 0, far = 0;
    if (!m.ui && c.x !== undefined && c.z !== undefined) {
      const dx = c.x - this.lx, dz = c.z - this.lz, d2 = dx * dx + dz * dz; far = Math.sqrt(d2);
      gain /= 1 + d2 / (m.ref * m.ref);
      pan = Math.max(-0.85, Math.min(0.85, (dx * this.rx + dz * this.rz) / RIGHT_REF * 0.8));
    }
    if (!m.ui && m.pri < 8) gain /= 1 + Math.max(0, this.voices.length - 6) * 0.04;   // 越挤越让：普通声随同屏声数递减，重击/预警/大事件不减
    if (gain < 0.02) return false;
    // 同音限流
    if (!c.delay) { const last = this.lastAt.get(c.id); if (last !== undefined && now - last < m.gap) { this.stats.dropped++; return false; } this.lastAt.set(c.id, now); }
    this.reap(now);
    let same = 0, oldest: Voice | null = null, weakest: Voice | null = null;
    for (const v of this.voices) {
      if (v.id === c.id) { same++; if (!oldest || v.t0 < oldest.t0) oldest = v; }
      if (!weakest || v.pri < weakest.pri || (v.pri === weakest.pri && v.t0 < weakest.t0)) weakest = v;
    }
    if (same >= m.max && oldest) this.kill(oldest, now);
    else if (this.voices.length >= MAX_VOICES && weakest) { if (weakest.pri > m.pri) { this.stats.dropped++; return false; } this.kill(weakest, now); }
    // 变体：不连续重复
    let i = Math.floor(Math.random() * e.clips.length);
    if (e.clips.length > 1 && i === this.lastVar.get(c.id)) i = (i + 1) % e.clips.length;
    this.lastVar.set(c.id, i);
    const [off, dur] = e.clips[i]!, rate = (c.rate ?? 1) * (1 + (Math.random() * 2 - 1) * m.jit) * (m.ui ? 1 : this.timeScale);
    const src = this.ctx.createBufferSource(); src.buffer = pack.buf; src.playbackRate.value = rate;
    const g = this.ctx.createGain(); g.gain.value = gain;
    let head: AudioNode = src;
    if (far > 14) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(1200, 14000 * Math.exp(-(far - 14) / 9)); head = head.connect(f); }
    head = head.connect(g);
    if (pan !== 0) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; head = head.connect(p); }
    head.connect(m.ui ? this.out.ui : m.pri < 8 ? this.bed : this.out.sfx);
    if (m.rev > 0) { const s = this.ctx.createGain(); s.gain.value = m.rev * (1 + Math.min(1, far / 18)); head.connect(s); s.connect(this.revIn); }
    src.start(when, Math.max(0, pack.origin + off - 0.0015), dur + 0.01);
    this.voices.push({ id: c.id, pri: m.pri, t0: when, end: when + (dur + 0.01) / rate, src, g });
    if (m.punch && gain > 0.3) this.clear(when, m.punch, m.hold);
    if (m.duck && gain > 0.35) this.duck(m.duck[0], m.duck[1] + (c.delay ?? 0));
    this.stats.played++;
    return true;
  }
  private kill(v: Voice, now: number): void {
    v.g.gain.cancelScheduledValues(now); v.g.gain.setValueAtTime(v.g.gain.value, now); v.g.gain.linearRampToValueAtTime(0, now + 0.015);
    try { v.src.stop(Math.max(now, v.t0) + 0.02); } catch { /* 已停 */ }
    const i = this.voices.indexOf(v); if (i >= 0) this.voices.splice(i, 1); this.stats.stolen++;
  }
  private reap(now: number): void { let w = 0; for (const v of this.voices) if (v.end > now) this.voices[w++] = v; this.voices.length = w; }
  get activeVoices(): number { this.reap(this.ctx.currentTime); return this.voices.length; }
  stopAll(): void { const now = this.ctx.currentTime; for (const v of [...this.voices]) this.kill(v, now); }

  /** 把音乐与环境压低 dB，持续 hold 秒后 0.9 秒恢复；更深的压低优先。 */
  duck(dB: number, hold: number): void {
    const now = this.ctx.currentTime, g = 10 ** (dB / 20);
    if (now < this.duckUntil && g > this.duckGain) return;
    this.duckGain = g; this.duckUntil = now + hold;
    for (const [n, k] of [[this.musicIn, 1], [this.ambIn, 1.15]] as const) {
      const p = n.gain, v = Math.min(1, g * k); p.cancelScheduledValues(now); p.setTargetAtTime(v, now, 0.025); p.setTargetAtTime(1, now + hold, 0.32);
    }
  }
  /** 重击开路：把其余战斗声与混响瞬间压下去再松开，“咚”才透得出来。 */
  private clear(at: number, dB: number, hold = 0.09): void {
    if (at < this.clearEnd && dB >= this.clearDb) return;                             // 警声正压着场时，普通重击不得提前松开
    this.clearEnd = at + hold; this.clearDb = dB;
    const p = this.bed.gain; p.cancelScheduledValues(at); p.setTargetAtTime(10 ** (dB / 20), at, 0.005); p.setTargetAtTime(1, at + hold, 0.07);
  }
  /** 音乐变闷：低血/暂停/慢动作。 */
  tone(freq: number, time = 0.25): void { this.musicTone.frequency.setTargetAtTime(freq, this.ctx.currentTime, time); }

  /** 切换空间混响：程序生成的指数衰减立体声噪声。 */
  setSpace(seconds: number, wet: number): void {
    const key = seconds.toFixed(1); this.revOut.gain.setTargetAtTime(wet, this.ctx.currentTime, 0.4);
    if (key === this.revKey) return; this.revKey = key;
    const sr = this.ctx.sampleRate, n = Math.floor(sr * seconds), b = this.ctx.createBuffer(2, n, sr), pre = Math.floor(sr * 0.012);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0;
      for (let i = pre; i < n; i++) { const t = (i - pre) / sr, x = (Math.random() * 2 - 1) * Math.exp(-6.9 * t / seconds), k = 0.65 * Math.exp(-2.2 * t / seconds) + 0.06; lp += (x - lp) * k; d[i] = lp * Math.min(1, t / 0.006); }
    }
    this.conv.buffer = b;
  }
}
