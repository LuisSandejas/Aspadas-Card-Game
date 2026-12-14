// ─────────────────────────────────────────────────────────────────────────────
//  ASPADAS audio — everything is synthesised live with WebAudio (no files):
//  soft card foley, suit signatures, fanfares, fire, and a generative score of
//  Karplus-Strong "guitar" plucks in Phrygian dominant over a warm drone.
// ─────────────────────────────────────────────────────────────────────────────

type Sfx =
  | "hover" | "select" | "slide" | "place" | "coin" | "bless" | "page" | "club" | "sword" | "fanfare"
  | "spy" | "fire" | "draw" | "pass" | "roundWin" | "roundLose" | "victory" | "defeat" | "click" | "error" | "shuffle" | "horn";

class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfxBus!: GainNode;
  musicBus!: GainNode;
  reverb!: ConvolverNode;
  noise!: AudioBuffer;
  settings = { master: 0.8, sfx: 0.9, music: 0.45, muted: false };
  private musicTimer: number | null = null;
  private musicOn = false;
  private drone: { stop: () => void } | null = null;
  private pluckCache = new Map<number, AudioBuffer>();

  constructor() {
    try {
      const raw = localStorage.getItem("aspadas.audio");
      if (raw) Object.assign(this.settings, JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }

  /** Must be called from a user gesture. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new Ctx();
    } catch {
      return;
    }
    const c = this.ctx!;
    this.master = c.createGain();
    this.sfxBus = c.createGain();
    this.musicBus = c.createGain();
    this.reverb = c.createConvolver();
    this.reverb.buffer = this.impulse(2.6, 2.2);
    const rvGain = c.createGain();
    rvGain.gain.value = 0.28;
    this.sfxBus.connect(this.master);
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.reverb);
    this.musicBus.connect(this.reverb);
    this.reverb.connect(rvGain).connect(this.master);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;
    this.master.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.apply();
    if (this.musicOn) this.startMusic();
  }

  apply() {
    if (!this.ctx) return;
    const m = this.settings.muted ? 0 : this.settings.master;
    this.master.gain.setTargetAtTime(m, this.ctx.currentTime, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx, this.ctx.currentTime, 0.05);
    this.musicBus.gain.setTargetAtTime(this.settings.music * 0.6, this.ctx.currentTime, 0.3);
    try {
      localStorage.setItem("aspadas.audio", JSON.stringify(this.settings));
    } catch {
      /* ignore */
    }
  }

  set(k: keyof AudioEngine["settings"], v: number | boolean) {
    (this.settings as any)[k] = v;
    this.apply();
  }

  private impulse(sec: number, decay: number) {
    const c = this.ctx!;
    const len = Math.floor(c.sampleRate * sec);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  // ── primitives ────────────────────────────────────────────────────────────
  private env(g: GainNode, t: number, a: number, peak: number, d: number) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  private noiseBurst(t: number, dur: number, type: BiquadFilterType, f0: number, f1: number, q: number, peak: number, out: AudioNode = this.sfxBus) {
    const c = this.ctx!;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const bf = c.createBiquadFilter();
    bf.type = type;
    bf.Q.value = q;
    bf.frequency.setValueAtTime(f0, t);
    bf.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    this.env(g, t, Math.min(0.02, dur / 4), peak, dur);
    src.connect(bf).connect(g).connect(out);
    src.start(t, Math.random());
    src.stop(t + dur + 0.1);
  }

  private tone(t: number, freq: number, dur: number, type: OscillatorType, peak: number, opts: { a?: number; glide?: number; detune?: number; lp?: number; out?: AudioNode } = {}) {
    const c = this.ctx!;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (opts.glide) o.frequency.exponentialRampToValueAtTime(opts.glide, t + dur);
    if (opts.detune) o.detune.value = opts.detune;
    const g = c.createGain();
    this.env(g, t, opts.a ?? 0.005, peak, dur);
    let node: AudioNode = o;
    if (opts.lp) {
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = opts.lp;
      node.connect(f);
      node = f;
    }
    node.connect(g).connect(opts.out ?? this.sfxBus);
    o.start(t);
    o.stop(t + (opts.a ?? 0.005) + dur + 0.05);
  }

  private bell(t: number, freq: number, peak: number) {
    // simple FM bell
    const c = this.ctx!;
    const car = c.createOscillator();
    const mod = c.createOscillator();
    const mg = c.createGain();
    car.frequency.value = freq;
    mod.frequency.value = freq * 3.5;
    mg.gain.setValueAtTime(freq * 2.2, t);
    mg.gain.exponentialRampToValueAtTime(1, t + 0.8);
    mod.connect(mg).connect(car.frequency);
    const g = c.createGain();
    this.env(g, t, 0.002, peak, 0.9);
    car.connect(g).connect(this.sfxBus);
    car.start(t);
    mod.start(t);
    car.stop(t + 1);
    mod.stop(t + 1);
  }

  /** Karplus–Strong plucked string, cached per frequency. */
  private pluckBuffer(freq: number): AudioBuffer {
    const key = Math.round(freq * 10);
    const hit = this.pluckCache.get(key);
    if (hit) return hit;
    const c = this.ctx!;
    const sr = c.sampleRate;
    const len = Math.floor(sr * 2.4);
    const buf = c.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    const N = Math.max(2, Math.round(sr / freq));
    const ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = (Math.random() * 2 - 1) * 0.8;
    let idx = 0;
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const cur = ring[idx];
      const nxt = 0.996 * 0.5 * (cur + prev);
      prev = cur;
      ring[idx] = nxt;
      d[i] = cur;
      idx = (idx + 1) % N;
    }
    // soften attack
    for (let i = 0; i < 64; i++) d[i] *= i / 64;
    this.pluckCache.set(key, buf);
    return buf;
  }

  private pluck(t: number, freq: number, peak: number, out: AudioNode) {
    const c = this.ctx!;
    const src = c.createBufferSource();
    src.buffer = this.pluckBuffer(freq);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2400;
    const g = c.createGain();
    g.gain.value = peak;
    const pan = c.createStereoPanner();
    pan.pan.value = (Math.random() - 0.5) * 0.6;
    src.connect(lp).connect(g).connect(pan).connect(out);
    src.start(t);
  }

  // ── public SFX ────────────────────────────────────────────────────────────
  play(name: Sfx) {
    if (!this.ctx || this.settings.muted) return;
    const t = this.ctx.currentTime + 0.005;
    switch (name) {
      case "hover":
        this.noiseBurst(t, 0.05, "bandpass", 3200, 2400, 2, 0.04);
        break;
      case "click":
        this.tone(t, 880, 0.05, "triangle", 0.06);
        this.noiseBurst(t, 0.03, "highpass", 4000, 3000, 1, 0.05);
        break;
      case "select":
        this.noiseBurst(t, 0.12, "bandpass", 1800, 3600, 1.2, 0.12);
        this.tone(t, 660, 0.08, "sine", 0.04);
        break;
      case "slide":
        this.noiseBurst(t, 0.22, "bandpass", 900, 3800, 0.9, 0.22);
        break;
      case "draw":
        this.noiseBurst(t, 0.16, "bandpass", 2400, 1200, 1.1, 0.16);
        break;
      case "shuffle":
        for (let i = 0; i < 9; i++) this.noiseBurst(t + i * 0.045, 0.06, "bandpass", 2600, 1600, 1, 0.12);
        break;
      case "place":
        this.tone(t, 110, 0.22, "sine", 0.45, { glide: 55 });
        this.noiseBurst(t, 0.09, "lowpass", 1600, 400, 0.7, 0.3);
        break;
      case "coin":
        this.bell(t, 1318, 0.12);
        this.bell(t + 0.07, 1760, 0.1);
        this.bell(t + 0.16, 2093, 0.08);
        break;
      case "bless": {
        const ch = [392, 494, 587, 784];
        ch.forEach((f, i) => {
          this.tone(t + i * 0.04, f, 1.3, "sawtooth", 0.035, { a: 0.35, lp: 1400, detune: (i - 1.5) * 6 });
          this.tone(t + i * 0.04, f * 1.003, 1.3, "triangle", 0.04, { a: 0.35 });
        });
        this.bell(t + 0.2, 1568, 0.06);
        break;
      }
      case "page":
        this.noiseBurst(t, 0.09, "highpass", 3000, 6000, 0.7, 0.18);
        this.noiseBurst(t + 0.08, 0.16, "bandpass", 5000, 1800, 0.8, 0.14);
        break;
      case "club":
        this.tone(t, 70, 0.3, "sine", 0.7, { glide: 38 });
        this.noiseBurst(t, 0.14, "lowpass", 900, 120, 1, 0.5);
        this.noiseBurst(t + 0.01, 0.06, "bandpass", 2400, 900, 2, 0.15);
        break;
      case "sword":
        this.noiseBurst(t, 0.18, "highpass", 2000, 9000, 0.6, 0.18);
        this.bell(t + 0.05, 2637, 0.08);
        this.tone(t + 0.05, 3951, 0.5, "sine", 0.03);
        break;
      case "fanfare": {
        const n = [392, 523, 659, 784];
        n.forEach((f, i) => this.tone(t + i * 0.11, f, 0.35 + (i === 3 ? 0.5 : 0), "sawtooth", 0.07, { a: 0.02, lp: 2200 }));
        this.tone(t + 0.33, 196, 0.9, "sawtooth", 0.05, { lp: 900 });
        break;
      }
      case "horn":
        this.tone(t, 196, 1.0, "sawtooth", 0.08, { a: 0.12, lp: 900 });
        this.tone(t, 294, 1.0, "sawtooth", 0.05, { a: 0.14, lp: 900 });
        break;
      case "spy":
        this.noiseBurst(t, 0.4, "bandpass", 400, 2400, 0.5, 0.15);
        this.tone(t + 0.1, 220, 0.3, "triangle", 0.05, { glide: 164 });
        break;
      case "fire":
        this.noiseBurst(t, 1.4, "lowpass", 400, 120, 0.6, 0.35);
        for (let i = 0; i < 22; i++) this.noiseBurst(t + Math.random() * 1.3, 0.02, "highpass", 3000 + Math.random() * 3000, 2000, 1, 0.08 + Math.random() * 0.1);
        this.tone(t, 55, 1.2, "sawtooth", 0.08, { lp: 200 });
        break;
      case "pass":
        this.tone(t, 330, 0.25, "triangle", 0.08);
        this.tone(t + 0.12, 247, 0.4, "triangle", 0.07);
        break;
      case "roundWin": {
        [523, 659, 784, 1047].forEach((f, i) => this.tone(t + i * 0.09, f, 0.6, "triangle", 0.09));
        this.tone(t, 262, 1.2, "sawtooth", 0.04, { lp: 1200, a: 0.05 });
        break;
      }
      case "roundLose":
        [392, 349, 311, 262].forEach((f, i) => this.tone(t + i * 0.14, f, 0.5, "triangle", 0.07));
        break;
      case "victory": {
        const seq = [392, 523, 659, 784, 659, 784, 1047];
        seq.forEach((f, i) => this.tone(t + i * 0.13, f, i === seq.length - 1 ? 1.6 : 0.3, "sawtooth", 0.06, { lp: 2400 }));
        [262, 330, 392].forEach((f) => this.tone(t + 0.78, f, 1.8, "sawtooth", 0.04, { lp: 1500, a: 0.1 }));
        break;
      }
      case "defeat":
        [294, 277, 262, 220].forEach((f, i) => this.tone(t + i * 0.35, f, 0.9, "sawtooth", 0.05, { lp: 900, a: 0.08 }));
        break;
      case "error":
        this.tone(t, 160, 0.15, "square", 0.04, { lp: 800 });
        break;
    }
  }

  // ── generative score ──────────────────────────────────────────────────────
  setMusic(on: boolean) {
    this.musicOn = on;
    if (!this.ctx) return;
    if (on) this.startMusic();
    else this.stopMusic();
  }

  private startMusic() {
    if (!this.ctx || this.musicTimer !== null) return;
    const c = this.ctx;
    // drone: root + fifth, slowly breathing
    const g = c.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(0.05, c.currentTime, 2);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 420;
    const lfo = c.createOscillator();
    const lfoG = c.createGain();
    lfo.frequency.value = 0.07;
    lfoG.gain.value = 160;
    lfo.connect(lfoG).connect(lp.frequency);
    const os = [73.42, 110, 146.83].map((f, i) => {
      const o = c.createOscillator();
      o.type = i === 1 ? "triangle" : "sawtooth";
      o.frequency.value = f;
      o.detune.value = (i - 1) * 5;
      o.connect(lp);
      o.start();
      return o;
    });
    lp.connect(g).connect(this.musicBus);
    lfo.start();
    this.drone = {
      stop: () => {
        g.gain.setTargetAtTime(0, c.currentTime, 0.8);
        setTimeout(() => {
          os.forEach((o) => o.stop());
          lfo.stop();
        }, 3000);
      },
    };
    // D Phrygian dominant: D Eb F# G A Bb C
    const scale = [0, 1, 4, 5, 7, 8, 10];
    const root = 146.83;
    const freqOf = (deg: number, oct: number) => root * Math.pow(2, (scale[((deg % 7) + 7) % 7] + 12 * (oct + Math.floor(deg / 7))) / 12);
    let step = 0;
    let phrase = 0;
    const tick = () => {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + 0.05;
      const beat = 0.36;
      // a rasgueado-ish strum every 8 steps, arpeggios between
      if (step % 16 === 0) {
        const chord = phrase % 4 === 3 ? [1, 3, 5] : phrase % 4 === 2 ? [6, 1, 3] : [0, 2, 4];
        chord.forEach((d, i) => this.pluck(t + i * 0.035, freqOf(d, 0), 0.32, this.musicBus));
        this.pluck(t, freqOf(chord[0], -1), 0.4, this.musicBus);
        phrase++;
      } else if (Math.random() < 0.55) {
        const deg = [0, 1, 2, 3, 4, 5, 4, 2, 1, 0][Math.floor(Math.random() * 10)] + (Math.random() < 0.3 ? 7 : 0);
        this.pluck(t, freqOf(deg, 0), 0.18 + Math.random() * 0.1, this.musicBus);
      }
      step++;
      this.musicTimer = window.setTimeout(tick, beat * 1000 * (step % 2 ? 1.1 : 0.9));
    };
    this.musicTimer = window.setTimeout(tick, 400);
  }

  private stopMusic() {
    if (this.musicTimer !== null) clearTimeout(this.musicTimer);
    this.musicTimer = null;
    this.drone?.stop();
    this.drone = null;
  }
}

export const audio = new AudioEngine();
export type { Sfx };
