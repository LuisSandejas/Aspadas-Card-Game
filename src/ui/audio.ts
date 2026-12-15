// The sounds of Aspadas.
//
// Music: real recordings by Kevin MacLeod (incompetech.com), licensed under
// Creative Commons Attribution 4.0, played as a quiet playlist for each scene.
// Every track fades in, fades out before its last bars, and is followed by a
// rest of silence, so nothing ever stops short or loops back with a jolt.
//
// Sounds: real foley from Kenney's Casino Audio and RPG Audio packs (CC0):
// cards laid on cloth, a deck riffled, pages turned, coins and steel.

export type Sfx =
  | "hover" | "select" | "slide" | "place" | "coin" | "bless" | "page" | "club" | "sword" | "fanfare"
  | "spy" | "fire" | "draw" | "pass" | "roundWin" | "roundLose" | "victory" | "defeat" | "click" | "error" | "shuffle" | "horn";

export type Scene = "menu" | "map" | "battle" | "boss" | "quiet";

const BASE = `${import.meta.env.BASE_URL}audio/`;

const PLAYLISTS: Record<Exclude<Scene, "quiet">, string[]> = {
  menu: ["menu", "dawn"],
  map: ["map", "menu"],
  battle: ["battle1", "battle2", "battle3"],
  boss: ["boss", "battle3"],
};

/** Each sound is a list of takes; one is chosen at random each time, and its pitch is nudged a little. */
const SFX: Record<Sfx, { takes: string[]; vol: number; pitch?: number; layer?: Sfx[] }> = {
  hover: { takes: ["card-slide-1", "card-slide-2"], vol: 0.12, pitch: 0.06 },
  click: { takes: ["card-place-3", "card-place-4"], vol: 0.35, pitch: 0.05 },
  select: { takes: ["card-slide-3", "card-slide-5"], vol: 0.45, pitch: 0.05 },
  slide: { takes: ["card-shove-1", "card-shove-2"], vol: 0.6, pitch: 0.05 },
  place: { takes: ["card-place-1", "card-place-2"], vol: 0.85, pitch: 0.04 },
  draw: { takes: ["card-slide-1", "card-slide-2", "card-slide-3"], vol: 0.55, pitch: 0.06 },
  shuffle: { takes: ["card-shuffle"], vol: 0.7 },
  coin: { takes: ["handleCoins", "handleCoins2", "chips-collide-1"], vol: 0.6, pitch: 0.05 },
  bless: { takes: ["chips-stack-2", "chip-lay-1"], vol: 0.5, pitch: 0.04 },
  page: { takes: ["bookFlip1", "bookFlip2", "bookFlip3"], vol: 0.55, pitch: 0.05 },
  club: { takes: ["chop", "dropLeather"], vol: 0.7, pitch: 0.05 },
  sword: { takes: ["drawKnife1", "drawKnife2"], vol: 0.55, pitch: 0.04 },
  spy: { takes: ["cloth1", "cloth3"], vol: 0.7, pitch: 0.05 },
  fire: { takes: ["knifeSlice"], vol: 0.35, layer: [] },
  pass: { takes: ["card-fan-1", "card-fan-2"], vol: 0.5, pitch: 0.04 },
  roundWin: { takes: ["chips-collide-3"], vol: 0.6, layer: ["coin"] },
  roundLose: { takes: ["doorClose_1"], vol: 0.45 },
  fanfare: { takes: ["chips-handle-2"], vol: 0.6, layer: ["coin"] },
  horn: { takes: ["cards-pack-take-out-1"], vol: 0.7, layer: ["shuffle"] },
  victory: { takes: ["bookClose"], vol: 0.4 },
  defeat: { takes: ["bookClose"], vol: 0.4 },
  error: { takes: ["metalClick"], vol: 0.35 },
};

class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfxBus!: GainNode;
  musicBus!: GainNode;
  noise!: AudioBuffer;
  settings = { master: 0.8, sfx: 0.8, music: 0.45, muted: false };
  private buffers = new Map<string, AudioBuffer | Promise<AudioBuffer | null>>();
  private musicOn = false;
  private scene: Scene = "menu";
  private deck: { el: HTMLAudioElement; gain: GainNode; name: string } | null = null;
  private order: Record<string, number> = {};
  private restTimer: number | null = null;
  private stingerUntil = 0;

  constructor() {
    try {
      const raw = localStorage.getItem("aspadas.audio.v3");
      if (raw) Object.assign(this.settings, JSON.parse(raw));
    } catch {
      /* ignore */
    }
    // Lower everything while the tab is hidden, as a courtesy.
    if (typeof document !== "undefined")
      document.addEventListener("visibilitychange", () => {
        if (!this.ctx) return;
        if (document.hidden) this.ctx.suspend().catch(() => {});
        else this.ctx.resume().catch(() => {});
      });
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
    this.sfxBus.connect(this.master);
    this.musicBus.connect(this.master);
    this.master.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.apply();
    // warm the sounds used most, so the first card laid is never silent
    for (const k of ["card-place-1", "card-slide-1", "card-slide-3", "card-place-3", "card-shuffle", "bookFlip1"]) this.load(k);
    if (this.musicOn) this.nextTrack(true);
  }

  apply() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const m = this.settings.muted ? 0 : this.settings.master;
    this.master.gain.setTargetAtTime(m, now, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx, now, 0.05);
    this.musicBus.gain.setTargetAtTime(this.settings.music, now, 0.3);
    try {
      localStorage.setItem("aspadas.audio.v3", JSON.stringify(this.settings));
    } catch {
      /* ignore */
    }
  }

  set(k: keyof AudioEngine["settings"], v: number | boolean) {
    (this.settings as any)[k] = v;
    this.apply();
  }

  // ── samples ───────────────────────────────────────────────────────────────
  private load(name: string): Promise<AudioBuffer | null> {
    const hit = this.buffers.get(name);
    if (hit) return hit instanceof Promise ? hit : Promise.resolve(hit);
    const p = fetch(`${BASE}sfx/${name}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((b) => new Promise<AudioBuffer>((res, rej) => this.ctx!.decodeAudioData(b, res, rej)))
      .then((buf) => {
        this.buffers.set(name, buf);
        return buf;
      })
      .catch(() => null);
    this.buffers.set(name, p as Promise<AudioBuffer | null>);
    return p;
  }

  private sample(name: string, vol: number, pitch = 0, delay = 0) {
    const c = this.ctx!;
    const go = (buf: AudioBuffer | null) => {
      if (!buf || !this.ctx) return;
      const src = c.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitch;
      const g = c.createGain();
      g.gain.value = vol;
      const pan = c.createStereoPanner ? c.createStereoPanner() : null;
      if (pan) {
        pan.pan.value = (Math.random() - 0.5) * 0.3;
        src.connect(g).connect(pan).connect(this.sfxBus);
      } else src.connect(g).connect(this.sfxBus);
      src.start(c.currentTime + delay);
    };
    const hit = this.buffers.get(name);
    if (hit && !(hit instanceof Promise)) go(hit);
    else this.load(name).then(go);
  }

  /** A low crackle under the Joker's fire: the one sound still made by hand. */
  private crackle(dur: number) {
    const c = this.ctx!;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 500;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(lp).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + dur + 0.1);
    for (let i = 0; i < 14; i++) {
      const tt = t + Math.random() * dur * 0.9;
      const s = c.createBufferSource();
      s.buffer = this.noise;
      const hp = c.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 2500 + Math.random() * 3000;
      const gg = c.createGain();
      gg.gain.setValueAtTime(0.0001, tt);
      gg.gain.exponentialRampToValueAtTime(0.05 + Math.random() * 0.06, tt + 0.004);
      gg.gain.exponentialRampToValueAtTime(0.0001, tt + 0.03);
      s.connect(hp).connect(gg).connect(this.sfxBus);
      s.start(tt, Math.random());
      s.stop(tt + 0.05);
    }
  }

  play(name: Sfx) {
    if (!this.ctx || this.settings.muted) return;
    const s = SFX[name];
    if (!s) return;
    const take = s.takes[Math.floor(Math.random() * s.takes.length)];
    this.sample(take, s.vol, s.pitch ?? 0);
    s.layer?.forEach((l, i) => {
      const o = SFX[l];
      this.sample(o.takes[Math.floor(Math.random() * o.takes.length)], o.vol * 0.8, o.pitch ?? 0, 0.08 + i * 0.05);
    });
    if (name === "fire") this.crackle(1.6);
    if (name === "victory" || name === "defeat") this.stinger(name);
  }

  // ── music ─────────────────────────────────────────────────────────────────
  setMusic(on: boolean) {
    this.musicOn = on;
    if (!this.ctx) return;
    if (on && !this.deck) this.nextTrack(true);
    if (!on) this.fadeOutCurrent(1.2);
  }

  /** Change what the music is for. Battles get their own tracks; a change of scene crossfades. */
  setScene(s: Scene) {
    if (s === this.scene) return;
    const was = this.scene;
    this.scene = s;
    if (!this.ctx || !this.musicOn) return;
    // menu and map share a mood: let the current piece finish rather than cut it
    const calm = (x: Scene) => x === "menu" || x === "map";
    if (calm(was) && calm(s) && this.deck) return;
    if (performance.now() < this.stingerUntil) return;
    this.fadeOutCurrent(2.2);
    this.clearRest();
    if (s === "quiet") return;
    this.restTimer = window.setTimeout(() => this.nextTrack(false), 1800);
  }

  private clearRest() {
    if (this.restTimer !== null) window.clearTimeout(this.restTimer);
    this.restTimer = null;
  }

  private pick(scene: Exclude<Scene, "quiet">): string {
    const list = PLAYLISTS[scene];
    const i = (this.order[scene] ?? Math.floor(Math.random() * list.length)) % list.length;
    this.order[scene] = i + 1;
    return list[i];
  }

  private nextTrack(first: boolean) {
    if (!this.ctx || !this.musicOn || this.scene === "quiet") return;
    this.clearRest();
    this.startTrack(this.pick(this.scene as Exclude<Scene, "quiet">), first ? 4 : 3, false);
  }

  private startTrack(name: string, fadeIn: number, stinger: boolean) {
    const c = this.ctx!;
    const el = new Audio();
    el.src = `${BASE}music/${name}.mp3`;
    el.preload = "auto";
    el.crossOrigin = "anonymous";
    let gain: GainNode;
    try {
      const src = c.createMediaElementSource(el);
      gain = c.createGain();
      gain.gain.value = 0.0001;
      src.connect(gain).connect(this.musicBus);
    } catch {
      return;
    }
    const deck = { el, gain, name };
    this.deck = deck;
    const FADE_OUT = stinger ? 0.5 : 6;
    el.addEventListener("playing", () => {
      const t = c.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(1, t + fadeIn);
    }, { once: true });
    el.addEventListener("timeupdate", () => {
      if (this.deck !== deck || !isFinite(el.duration)) return;
      if (el.duration - el.currentTime < FADE_OUT && !(deck as any).fading) {
        (deck as any).fading = true;
        const t = c.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + FADE_OUT);
      }
    });
    el.addEventListener("ended", () => {
      if (this.deck !== deck) return;
      this.deck = null;
      // a breath of silence between pieces, as a minstrel would take
      const rest = stinger ? 2500 : 7000 + Math.random() * 7000;
      this.clearRest();
      this.restTimer = window.setTimeout(() => this.nextTrack(false), rest);
    });
    el.play().catch(() => {
      if (this.deck === deck) this.deck = null;
    });
  }

  private fadeOutCurrent(sec: number) {
    const d = this.deck;
    if (!d || !this.ctx) return;
    this.deck = null;
    const t = this.ctx.currentTime;
    d.gain.gain.cancelScheduledValues(t);
    d.gain.gain.setValueAtTime(Math.max(0.0001, d.gain.gain.value), t);
    d.gain.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    window.setTimeout(() => {
      d.el.pause();
      d.el.removeAttribute("src");
      d.el.load();
    }, sec * 1000 + 100);
  }

  private stinger(kind: "victory" | "defeat") {
    if (!this.musicOn) return;
    this.fadeOutCurrent(1.2);
    this.clearRest();
    this.stingerUntil = performance.now() + 9000;
    window.setTimeout(() => {
      if (!this.ctx) return;
      this.startTrack(kind, 0.4, true);
    }, 900);
    // once the stinger has spoken, the scene's own music returns
    this.scene = "quiet";
    window.setTimeout(() => {
      if (this.scene === "quiet") this.scene = "menu";
    }, 1000);
  }
}

export const audio = new AudioEngine();
