// ─────────────────────────────────────────────────────────────────────────────
//  Rooms. The host's browser holds the true game, runs the bots and sends each
//  friend only what they may see, sealed with their own key. Friends send
//  their moves back. Everyone is known by a lasting player id, so a refresh
//  (even the host's) picks the game up where it was.
// ─────────────────────────────────────────────────────────────────────────────
import { type Action, type GameState, IllegalAction, apply, newGame, viewFor } from "./engine/game";
import { botAction } from "./bot";
import { openTransport, type NetMsg, type Transport } from "../../src/net/transport";
import { cryptoOk, deriveKey, makeKeys, open, seal, type KeyPair } from "../../src/net/crypto";

export interface Seat {
  pid: string;
  name: string;
  bot?: boolean;
  host?: boolean;
  /** Last time we heard from this friend (host side). */
  seen?: number;
}

export interface Client {
  readonly isHost: boolean;
  readonly online: boolean;
  code: string;
  seats: Seat[];
  started: boolean;
  me: number;
  view: GameState | null;
  status: string;
  error: string | null;
  subscribe(fn: () => void): () => void;
  act(a: Action): void;
  leave(): void;
  // host only
  addBot?(): void;
  removeSeat?(i: number): void;
  start?(): void;
  rematch?(): void;
}

const PREFIX = "redbird-v1-";
const LS_PID = "redbird.pid";
const LS_NAME = "redbird.name";
const LS_HOST = "redbird.host";
const LS_GUEST = "redbird.guest";

export function myPid(): string {
  let id = "";
  try {
    id = localStorage.getItem(LS_PID) ?? "";
    if (!id) {
      id = "p" + Math.random().toString(36).slice(2, 12);
      localStorage.setItem(LS_PID, id);
    }
  } catch {
    id = "p" + Math.random().toString(36).slice(2, 12);
  }
  return id;
}
export function myName(): string {
  try {
    return localStorage.getItem(LS_NAME) ?? "";
  } catch {
    return "";
  }
}
export function saveName(n: string) {
  try {
    localStorage.setItem(LS_NAME, n);
  } catch {
    /* ignore */
  }
}

export function roomCode(): string {
  const A = "ABCDEFGHJKMNPQRSTUVWXYZ";
  return Array.from({ length: 5 }, () => A[Math.floor(Math.random() * A.length)]).join("");
}

const BOT_NAMES = ["Bot Wing", "Bot Ka Yan", "Bot Raj", "Bot Mei", "Bot Tsz Hin", "Bot Priya", "Bot Hugo"];

// ── host ───────────────────────────────────────────────────────────────────
interface Saved {
  code: string;
  seats: Seat[];
  started: boolean;
  state: GameState | null;
  online: boolean;
  at: number;
}

export class HostRoom implements Client {
  readonly isHost = true;
  code: string;
  seats: Seat[];
  started = false;
  me = 0;
  view: GameState | null = null;
  status = "";
  error: string | null = null;
  state: GameState | null = null;
  private t: Transport | null = null;
  private keys: KeyPair | null = null;
  private peerOf = new Map<string, string>(); // pid → transport id
  private keyOf = new Map<string, CryptoKey>(); // pid → AES key
  private subs = new Set<() => void>();
  private timer: number | null = null;
  private beat: number | null = null;
  private off: (() => void) | null = null;
  private disposed = false;
  private lastPush = 0;

  constructor(
    public readonly online: boolean,
    me: { pid: string; name: string },
    opts: { code?: string; bots?: number; restore?: Saved } = {},
  ) {
    if (opts.restore) {
      this.code = opts.restore.code;
      this.seats = opts.restore.seats;
      this.started = opts.restore.started;
      this.state = opts.restore.state;
    } else {
      this.code = opts.code ?? roomCode();
      this.seats = [{ pid: me.pid, name: me.name, host: true }];
      for (let i = 0; i < (opts.bots ?? 0); i++) this.pushBot();
    }
    this.me = Math.max(0, this.seats.findIndex((s) => s.pid === me.pid));
    if (online) this.connect();
    if (this.state) this.after();
  }

  static saved(): Saved | null {
    try {
      const raw = localStorage.getItem(LS_HOST);
      if (!raw) return null;
      const s = JSON.parse(raw) as Saved;
      if (Date.now() - s.at > 1000 * 60 * 60 * 12) return null;
      if (s.state?.phase === "over") return null;
      return s;
    } catch {
      return null;
    }
  }
  static forget() {
    try {
      localStorage.removeItem(LS_HOST);
    } catch {
      /* ignore */
    }
  }

  private async connect() {
    this.status = "Opening the room…";
    this.emit();
    if (cryptoOk()) this.keys = await makeKeys().catch(() => null);
    const t = await openTransport(this.code, { prefix: PREFIX, channel: "redbird-", liveRoom: false });
    if (this.disposed) return t.close();
    this.t = t;
    this.off = t.onMessage((m) => this.onMsg(m));
    this.status = t.kind === "Supabase realtime" ? "" : `Playing over ${t.kind}. Friends on other devices may not reach you.`;
    this.beat = window.setInterval(() => {
      if (!this.started) this.sendLobby();
      else if (Date.now() - this.lastPush > 8000) this.pushAll();
    }, 2500);
    this.sendLobby();
    this.emit();
  }

  subscribe(fn: () => void) {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }
  private emit() {
    for (const f of this.subs) f();
  }

  private pushBot() {
    const used = new Set(this.seats.map((s) => s.name));
    const name = BOT_NAMES.find((n) => !used.has(n)) ?? `Bot ${this.seats.length}`;
    this.seats.push({ pid: "bot" + Math.random().toString(36).slice(2, 8), name, bot: true });
  }
  addBot() {
    if (this.started || this.seats.length >= 5) return;
    this.pushBot();
    this.changed();
  }
  removeSeat(i: number) {
    if (this.started || i === this.me) return;
    const s = this.seats[i];
    if (!s) return;
    this.seats.splice(i, 1);
    if (!s.bot) this.send({ t: "kicked", to: this.peerOf.get(s.pid) });
    this.changed();
  }

  private changed() {
    this.save();
    this.sendLobby();
    this.emit();
  }

  private send(m: NetMsg) {
    this.t?.send(m);
  }
  private sendLobby() {
    this.send({ t: "lobby", code: this.code, started: this.started, seats: this.seats.map(({ pid, name, bot, host }) => ({ pid, name, bot, host })) });
  }

  start() {
    if (this.seats.length < 2) {
      this.error = "You need at least one more player.";
      this.emit();
      return;
    }
    this.state = newGame({ players: this.seats.map((s) => ({ id: s.pid, name: s.name, bot: s.bot })) });
    this.started = true;
    this.after();
  }

  rematch() {
    this.start();
  }

  act(a: Action) {
    if (!this.state) return;
    this.applyFor(this.me, a);
  }

  private applyFor(seat: number, a: Action): string | null {
    if (!this.state) return "no game";
    try {
      this.state = apply(this.state, seat, a);
      this.error = null;
      this.after();
      return null;
    } catch (e) {
      const msg = e instanceof IllegalAction ? e.message : "Something went wrong with that move.";
      if (!(e instanceof IllegalAction)) console.error(e);
      if (seat === this.me) {
        this.error = msg;
        this.emit();
      }
      return msg;
    }
  }

  private after() {
    if (!this.state) return;
    this.view = viewFor(this.state, this.me);
    this.save();
    this.emit();
    this.pushAll();
    this.scheduleBot();
  }

  private save() {
    try {
      const s: Saved = { code: this.code, seats: this.seats, started: this.started, state: this.state, online: this.online, at: Date.now() };
      localStorage.setItem(LS_HOST, JSON.stringify(s));
    } catch {
      /* storage full or unavailable */
    }
  }

  private scheduleBot() {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    const s = this.state;
    if (!s || s.phase !== "play" || !s.pending) return;
    const seat = this.seats[s.pending.p];
    if (!seat?.bot) return;
    const d = s.pending;
    const delay = d.kind === "turn" ? (s.plays === 0 ? 1300 : 1050) : d.kind === "appeal" ? 1100 : d.kind === "pay" ? 1000 : 650;
    const n = s.n;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (this.disposed || !this.state || this.state.n !== n) return;
      const p = this.state.pending!.p;
      const a = botAction(viewFor(this.state, p), p);
      if (this.applyFor(p, a)) this.applyFor(p, { type: "end" });
    }, delay);
  }

  private async pushAll() {
    if (!this.t || !this.state) return;
    this.lastPush = Date.now();
    for (let i = 0; i < this.seats.length; i++) {
      const st = this.seats[i];
      if (st.bot || i === this.me) continue;
      const peer = this.peerOf.get(st.pid);
      if (!peer) continue;
      const v = viewFor(this.state, i);
      v.log = v.log.slice(-40);
      const raw = JSON.stringify(v);
      const key = this.keyOf.get(st.pid);
      const data = key ? await seal(key, raw) : raw;
      this.send({ t: "state", to: peer, enc: !!key, data, seat: i, seats: this.seats.map(({ pid, name, bot, host }) => ({ pid, name, bot, host })), code: this.code });
    }
  }

  private async onMsg(m: NetMsg) {
    const from = m.from!;
    if (m.t === "hello") {
      const pid = String(m.pid ?? "");
      if (!pid) return;
      let idx = this.seats.findIndex((s) => s.pid === pid);
      if (idx < 0) {
        if (this.started) return void this.send({ t: "full", to: from, why: "That game has already begun." });
        if (this.seats.length >= 5) return void this.send({ t: "full", to: from, why: "That room is full." });
        this.seats.push({ pid, name: String(m.name ?? "Friend").slice(0, 20) || "Friend" });
        idx = this.seats.length - 1;
      } else if (!this.started && m.name) this.seats[idx].name = String(m.name).slice(0, 20);
      this.seats[idx].seen = Date.now();
      this.peerOf.set(pid, from);
      if (m.pub && this.keys) {
        try {
          this.keyOf.set(pid, await deriveKey(this.keys, m.pub as JsonWebKey));
        } catch {
          this.keyOf.delete(pid);
        }
      }
      this.send({ t: "welcome", to: from, pub: this.keys?.pub ?? null, seat: idx });
      this.changed();
      if (this.started) this.pushAll();
    } else if (m.t === "act") {
      const pid = String(m.pid ?? "");
      const seat = this.seats.findIndex((s) => s.pid === pid);
      if (seat < 0 || !this.state) return;
      this.peerOf.set(pid, from);
      const err = this.applyFor(seat, m.action as Action);
      if (err) this.send({ t: "nack", to: from, error: err });
    } else if (m.t === "bye") {
      const pid = String(m.pid ?? "");
      const i = this.seats.findIndex((s) => s.pid === pid);
      if (i >= 0 && !this.started) {
        this.seats.splice(i, 1);
        this.changed();
      }
    } else if (m.t === "resync") {
      this.pushAll();
    }
  }

  leave() {
    this.disposed = true;
    if (this.timer !== null) clearTimeout(this.timer);
    if (this.beat !== null) clearInterval(this.beat);
    this.send({ t: "closed" });
    this.off?.();
    this.t?.close();
    // A game against bots stays saved, to resume from the menu.
    if (this.online || this.state?.phase === "over") HostRoom.forget();
  }
}

// ── guest ──────────────────────────────────────────────────────────────────
export class GuestRoom implements Client {
  readonly isHost = false;
  readonly online = true;
  seats: Seat[] = [];
  started = false;
  me = -1;
  view: GameState | null = null;
  status = "Looking for the room…";
  error: string | null = null;
  private t: Transport | null = null;
  private keys: KeyPair | null = null;
  private key: CryptoKey | null = null;
  private subs = new Set<() => void>();
  private hello: number | null = null;
  private off: (() => void) | null = null;
  private disposed = false;
  private lastState = 0;

  constructor(
    public code: string,
    private who: { pid: string; name: string },
  ) {
    try {
      localStorage.setItem(LS_GUEST, JSON.stringify({ code, at: Date.now() }));
    } catch {
      /* ignore */
    }
    this.connect();
  }

  static saved(): string | null {
    try {
      const raw = localStorage.getItem(LS_GUEST);
      if (!raw) return null;
      const s = JSON.parse(raw);
      return Date.now() - s.at < 1000 * 60 * 60 * 12 ? s.code : null;
    } catch {
      return null;
    }
  }

  private async connect() {
    if (cryptoOk()) this.keys = await makeKeys().catch(() => null);
    const t = await openTransport(this.code, { prefix: PREFIX, channel: "redbird-", liveRoom: false });
    if (this.disposed) return t.close();
    this.t = t;
    this.off = t.onMessage((m) => this.onMsg(m));
    const say = () => {
      // Keep saying hello until seated, and now and then after, so a host that refreshed finds us again.
      if (this.me < 0 || Date.now() - this.lastState > 7000) t.send({ t: "hello", pid: this.who.pid, name: this.who.name, pub: this.keys?.pub ?? null });
    };
    say();
    this.hello = window.setInterval(say, 2000);
  }

  subscribe(fn: () => void) {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }
  private emit() {
    for (const f of this.subs) f();
  }

  private async onMsg(m: NetMsg) {
    if (m.t === "welcome") {
      this.me = m.seat as number;
      if (m.pub && this.keys) {
        try {
          this.key = await deriveKey(this.keys, m.pub as JsonWebKey);
        } catch {
          this.key = null;
        }
      }
      this.status = this.started ? "" : "You're in! Waiting for the host to start.";
      this.emit();
    } else if (m.t === "lobby") {
      this.seats = m.seats as Seat[];
      this.started = !!m.started;
      const i = this.seats.findIndex((s) => s.pid === this.who.pid);
      if (i >= 0) this.me = i;
      this.emit();
    } else if (m.t === "state") {
      let raw = m.data as string;
      if (m.enc) {
        if (!this.key) return;
        try {
          raw = await open(this.key, raw);
        } catch {
          return;
        }
      }
      this.view = JSON.parse(raw) as GameState;
      this.me = m.seat as number;
      this.seats = m.seats as Seat[];
      this.started = true;
      this.status = "";
      this.lastState = Date.now();
      this.emit();
    } else if (m.t === "nack") {
      this.error = String(m.error ?? "That move was refused.");
      this.emit();
    } else if (m.t === "full") {
      this.status = String(m.why ?? "That room is full.");
      this.emit();
    } else if (m.t === "kicked") {
      this.status = "The host removed you from the room.";
      this.forget();
      this.emit();
    } else if (m.t === "closed") {
      this.status = "The host closed the room.";
      this.forget();
      this.emit();
    }
  }

  act(a: Action) {
    this.error = null;
    this.t?.send({ t: "act", pid: this.who.pid, action: a });
  }

  private forget() {
    try {
      localStorage.removeItem(LS_GUEST);
    } catch {
      /* ignore */
    }
  }

  leave() {
    this.disposed = true;
    if (this.hello !== null) clearInterval(this.hello);
    this.t?.send({ t: "bye", pid: this.who.pid });
    this.off?.();
    this.t?.close();
    this.forget();
  }
}
