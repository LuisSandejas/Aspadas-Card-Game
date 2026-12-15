// Sound for Red Bird Diaries.
//
// Music: Kevin MacLeod (incompetech.com), Creative Commons Attribution 4.0.
//   Menu: "Life of Riley". At the table: "Carefree", "Sneaky Snitch",
//   "Local Forecast - Elevator", "Monkeys Spinning Monkeys", "Fluffing a Duck".
//   Graduation: "Happy Happy Game Show".
// Sounds: Kenney's Interface, Casino and RPG audio packs (CC0).

export type Sfx =
  | "click" | "select" | "hover" | "error" | "open" | "close" | "draw" | "place" | "bank" | "coin" | "stamp" | "gavel"
  | "shuffle" | "night" | "sparkle" | "door" | "zip" | "turn" | "receive" | "storm" | "surge" | "back" | "cheer";

export type Scene = "menu" | "game" | "quiet";

const BASE = `${import.meta.env.BASE_URL}audio/`;
const PLAYLIST: Record<Exclude<Scene, "quiet">, string[]> = {
  menu: ["menu"],
  game: ["game1", "game2", "game3", "game4", "game5"],
};

const SFX: Record<Sfx, { takes: string[]; vol: number; pitch?: number; layer?: { s: string; d: number; v: number }[] }> = {
  click: { takes: ["click_002"], vol: 0.5, pitch: 0.05 },
  select: { takes: ["select_002", "select_005"], vol: 0.45, pitch: 0.06 },
  hover: { takes: ["tick_002"], vol: 0.2, pitch: 0.08 },
  error: { takes: ["error_004"], vol: 0.45 },
  open: { takes: ["maximize_006"], vol: 0.4 },
  close: { takes: ["minimize_003"], vol: 0.35 },
  back: { takes: ["back_002"], vol: 0.4 },
  draw: { takes: ["card-slide-1", "card-fan-1"], vol: 0.6, pitch: 0.06 },
  place: { takes: ["card-place-1", "card-place-2", "card-place-3"], vol: 0.8, pitch: 0.05 },
  bank: { takes: ["chips-stack-2", "chip-lay-1"], vol: 0.65, pitch: 0.05 },
  coin: { takes: ["handleCoins", "handleCoins2", "chips-collide-1"], vol: 0.65, pitch: 0.05 },
  stamp: { takes: ["dropLeather"], vol: 0.9, layer: [{ s: "metalLatch", d: 0.06, v: 0.5 }] },
  gavel: { takes: ["dropLeather"], vol: 0.9, layer: [{ s: "dropLeather", d: 0.32, v: 0.8 }, { s: "bong_001", d: 0.6, v: 0.5 }] },
  shuffle: { takes: ["card-shuffle"], vol: 0.6 },
  night: { takes: ["glass_002"], vol: 0.5, layer: [{ s: "maximize_003", d: 0.5, v: 0.4 }] },
  sparkle: { takes: ["glass_005"], vol: 0.55, layer: [{ s: "confirmation_004", d: 0.2, v: 0.5 }] },
  door: { takes: ["pluck_001"], vol: 0.6, layer: [{ s: "handleCoins", d: 0.35, v: 0.5 }] },
  zip: { takes: ["switch_003", "card-shove-1"], vol: 0.6, pitch: 0.05 },
  turn: { takes: ["confirmation_002"], vol: 0.55 },
  receive: { takes: ["drop_002", "drop_004"], vol: 0.55, pitch: 0.05 },
  storm: { takes: ["doorClose_1"], vol: 0.6 },
  surge: { takes: ["question_002"], vol: 0.6, layer: [{ s: "pluck_002", d: 0.15, v: 0.6 }] },
  cheer: { takes: ["confirmation_004"], vol: 0.6, layer: [{ s: "glass_005", d: 0.2, v: 0.5 }] },
};

class Audio2 {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private noise!: AudioBuffer;
  settings = { music: true, sfx: true, volume: 0.8 };
  private buffers = new Map<string, AudioBuffer | Promise<AudioBuffer | null>>();
  private scene: Scene = "menu";
  private deck: { el: HTMLAudioElement; gain: GainNode } | null = null;
  private order: Record<string, number> = {};
  private rest: number | null = null;
  private subs = new Set<() => void>();

  constructor() {
    try {
      const raw = localStorage.getItem("redbird.audio");
      if (raw) Object.assign(this.settings, JSON.parse(raw));
    } catch {
      /* ignore */
    }
    if (typeof document !== "undefined")
      document.addEventListener("visibilitychange", () => {
        if (!this.ctx) return;
        if (document.hidden) this.ctx.suspend().catch(() => {});
        else this.ctx.resume().catch(() => {});
      });
  }

  subscribe(fn: () => void) {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }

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
    this.applySettings();
    for (const k of ["click_002", "card-place-1", "card-slide-1", "chips-stack-2", "handleCoins"]) this.load(k);
    if (this.settings.music) this.next(true);
  }

  private applySettings() {
    if (this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(this.settings.volume, t, 0.05);
      this.sfxBus.gain.setTargetAtTime(this.settings.sfx ? 1 : 0, t, 0.05);
      this.musicBus.gain.setTargetAtTime(this.settings.music ? 0.5 : 0, t, 0.3);
    }
    try {
      localStorage.setItem("redbird.audio", JSON.stringify(this.settings));
    } catch {
      /* ignore */
    }
    for (const f of this.subs) f();
  }

  toggle(k: "music" | "sfx") {
    this.settings[k] = !this.settings[k];
    this.applySettings();
    if (k === "music") {
      if (this.settings.music && !this.deck) this.next(true);
    }
  }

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
      src.connect(g).connect(this.sfxBus);
      src.start(c.currentTime + delay);
    };
    const hit = this.buffers.get(name);
    if (hit && !(hit instanceof Promise)) go(hit);
    else this.load(name).then(go);
  }

  /** A gust of wind and rain, made from noise, for the typhoon. */
  private wind(dur = 2.6) {
    const c = this.ctx!;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(1400, t + dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(380, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + dur + 0.1);
    // rain: a hiss above it
    const r = c.createBufferSource();
    r.buffer = this.noise;
    r.loop = true;
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 4000;
    const rg = c.createGain();
    rg.gain.setValueAtTime(0.0001, t);
    rg.gain.exponentialRampToValueAtTime(0.12, t + 0.4);
    rg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    r.connect(hp).connect(rg).connect(this.sfxBus);
    r.start(t, 0.7);
    r.stop(t + dur + 0.1);
  }

  play(name: Sfx) {
    if (!this.ctx || !this.settings.sfx) return;
    const s = SFX[name];
    if (!s) return;
    this.sample(s.takes[Math.floor(Math.random() * s.takes.length)], s.vol, s.pitch ?? 0);
    for (const l of s.layer ?? []) this.sample(l.s, l.v, 0, l.d);
    if (name === "storm") this.wind();
  }

  // ── music ──
  setScene(s: Scene) {
    if (s === this.scene) return;
    this.scene = s;
    if (!this.ctx || !this.settings.music) return;
    this.fade(1.6);
    this.clearRest();
    if (s !== "quiet") this.rest = window.setTimeout(() => this.next(false), 1400);
  }

  graduate() {
    if (!this.ctx) return;
    this.fade(0.8);
    this.clearRest();
    this.scene = "quiet";
    if (this.settings.music) window.setTimeout(() => this.start("graduate", 0.3, true), 500);
  }

  private clearRest() {
    if (this.rest !== null) clearTimeout(this.rest);
    this.rest = null;
  }

  private next(first: boolean) {
    if (!this.ctx || !this.settings.music || this.scene === "quiet") return;
    this.clearRest();
    const list = PLAYLIST[this.scene];
    const i = (this.order[this.scene] ?? Math.floor(Math.random() * list.length)) % list.length;
    this.order[this.scene] = i + 1;
    this.start(list[i], first ? 2.5 : 2, false);
  }

  private start(name: string, fadeIn: number, stinger: boolean) {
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
    const deck = { el, gain };
    this.deck = deck;
    let fading = false;
    const OUT = stinger ? 0.6 : 4;
    el.addEventListener(
      "playing",
      () => {
        const t = c.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(1, t + fadeIn);
      },
      { once: true },
    );
    el.addEventListener("timeupdate", () => {
      if (this.deck !== deck || !isFinite(el.duration) || fading) return;
      if (el.duration - el.currentTime < OUT) {
        fading = true;
        const t = c.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + OUT);
      }
    });
    el.addEventListener("ended", () => {
      if (this.deck !== deck) return;
      this.deck = null;
      if (stinger) {
        this.scene = "menu";
        this.rest = window.setTimeout(() => this.next(false), 3000);
        return;
      }
      this.rest = window.setTimeout(() => this.next(false), 4000 + Math.random() * 4000);
    });
    el.play().catch(() => {
      if (this.deck === deck) this.deck = null;
    });
  }

  private fade(sec: number) {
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
}

export const audio = new Audio2();
