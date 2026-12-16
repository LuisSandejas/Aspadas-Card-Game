// ─────────────────────────────────────────────────────────────────────────────
//  Rooms. The host's browser holds the true game, runs the bots and sends each
//  friend only what they may see, sealed with their own key. Friends send
//  their moves back. Everyone is known by a lasting player id, so a refresh
//  (even the host's) picks the game up where it was.
//
//  Moves are never lost quietly: a friend's move carries an id and is sent
//  again until the host's next table arrives; the host plays each id once.
// ─────────────────────────────────────────────────────────────────────────────
import { type Action, type AdminOp, DEFAULT_RULES, type GameState, IllegalAction, type Rules, adminApply, apply, newGame, upgrade, viewFor, waitingOn } from "./engine/game";
import { botAction } from "./bot";
import { type Link, type NetMsg, openLink } from "./net";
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
  rules: Rules;
  status: string;
  error: string | null;
  /** A guest who has not heard from the host for a while. */
  readonly stale: boolean;
  subscribe(fn: () => void): () => void;
  act(a: Action): void;
  leave(): void;
  // host only
  addBot?(): void;
  removeSeat?(i: number): void;
  setRules?(r: Partial<Rules>): void;
  start?(): void;
  rematch?(): void;
}

const PREFIX = "redbird-v2-";
const LS_PID = "redbird.pid";
const SS_PID = "redbird.tabpid";
const LS_NAME = "redbird.name";
const LS_HOST = "redbird.host";
const LS_GUEST = "redbird.guest";
const LS_LIVE = "redbird.live";
const LS_RULES = "redbird.rules";

function makeId() {
  return "p" + Math.random().toString(36).slice(2, 12);
}
/** This browser's lasting player id (a tab that joins its own host's room gets one of its own). */
export function myPid(): string {
  try {
    const tab = sessionStorage.getItem(SS_PID);
    if (tab) return tab;
  } catch {
    /* ignore */
  }
  let id = "";
  try {
    id = localStorage.getItem(LS_PID) ?? "";
    if (!id) {
      id = makeId();
      localStorage.setItem(LS_PID, id);
    }
  } catch {
    id = makeId();
  }
  return id;
}
/** Is another tab of this browser hosting this room right now? */
export function hostedElsewhere(code: string): boolean {
  try {
    const raw = localStorage.getItem(LS_LIVE);
    if (!raw) return false;
    const l = JSON.parse(raw) as { code: string; at: number; tab: string };
    return l.code === code && Date.now() - l.at < 6000 && l.tab !== tabId;
  } catch {
    return false;
  }
}
const tabId = Math.random().toString(36).slice(2);
/** The player id to join `code` with: a fresh one for this tab when this browser is that room's host. */
export function pidFor(code: string): string {
  if (hostedElsewhere(code)) {
    try {
      let id = sessionStorage.getItem(SS_PID);
      if (!id) {
        id = makeId();
        sessionStorage.setItem(SS_PID, id);
      }
      return id;
    } catch {
      return makeId();
    }
  }
  return myPid();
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
export function savedRules(): Rules {
  try {
    const r = JSON.parse(localStorage.getItem(LS_RULES) ?? "{}");
    return { deck: r.deck === "nomercy" ? "nomercy" : "classic", halls: !!r.halls };
  } catch {
    return { ...DEFAULT_RULES };
  }
}
export function saveRules(r: Rules) {
  try {
    localStorage.setItem(LS_RULES, JSON.stringify(r));
  } catch {
    /* ignore */
  }
}

export function roomCode(): string {
  const A = "ABCDEFGHJKMNPQRSTUVWXYZ";
  return Array.from({ length: 5 }, () => A[Math.floor(Math.random() * A.length)]).join("");
}
/** A room code from anything a person might paste: a link, a code with spaces, lower case. */
export function parseCode(raw: string | null | undefined): string {
  if (!raw) return "";
  let s = raw.trim();
  const m = s.match(/[?&#]room=([A-Za-z]{5})/);
  if (m) s = m[1];
  return s.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
}

const BOT_NAMES = ["Bot Wing", "Bot Ka Yan", "Bot Raj", "Bot Mei", "Bot Tsz Hin", "Bot Priya", "Bot Hugo"];
const seatsOut = (seats: Seat[]) => seats.map(({ pid, name, bot, host }) => ({ pid, name, bot, host }));

// ── host ───────────────────────────────────────────────────────────────────
interface Saved {
  code: string;
  seats: Seat[];
  started: boolean;
  state: GameState | null;
  online: boolean;
  rules?: Rules;
  at: number;
}

export class HostRoom implements Client {
  readonly isHost = true;
  readonly stale = false;
  code: string;
  seats: Seat[];
  started = false;
  me = 0;
  view: GameState | null = null;
  rules: Rules;
  status = "";
  error: string | null = null;
  state: GameState | null = null;
  private t: Link | null = null;
  private keys: KeyPair | null = null;
  private peerOf = new Map<string, string>(); // pid → link id
  private keyOf = new Map<string, CryptoKey>(); // pid → AES key
  private done = new Map<string, string[]>(); // pid → move ids already played
  private subs = new Set<() => void>();
  private timer: number | null = null;
  private beat: number | null = null;
  private offs: (() => void)[] = [];
  private disposed = false;
  private lastPush = 0;
  private chain: Promise<void> = Promise.resolve();

  constructor(
    public readonly online: boolean,
    me: { pid: string; name: string },
    opts: { code?: string; bots?: number; restore?: Saved; rules?: Rules } = {},
  ) {
    if (opts.restore) {
      this.code = opts.restore.code;
      this.seats = opts.restore.seats;
      this.started = opts.restore.started;
      this.state = opts.restore.state ? upgrade(opts.restore.state) : null;
      this.rules = opts.restore.rules ?? this.state?.rules ?? { ...DEFAULT_RULES };
    } else {
      this.code = opts.code ?? roomCode();
      this.seats = [{ pid: me.pid, name: me.name, host: true }];
      this.rules = opts.rules ?? savedRules();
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
    if (this.disposed) return;
    const t = openLink(this.code, PREFIX);
    this.t = t;
    this.offs.push(t.onMessage((m) => this.queue(m)));
    // Each time the room is (re)joined, tell everyone the host is here, so friends speak up at once.
    this.offs.push(t.onUp(() => this.hostUp()));
    this.hostUp();
    const started = Date.now();
    this.beat = window.setInterval(() => {
      this.markLive();
      if (!this.started) this.sendLobby();
      else if (Date.now() - this.lastPush > 4500) this.pushAll();
      const s = t.state === "online" ? "" : Date.now() - started > 9000 ? "Can't reach the online server yet; still trying. Friends in other tabs of this browser can join." : "Opening the room…";
      if (s !== this.status) {
        this.status = s;
        this.emit();
      }
    }, 2000);
    this.markLive();
    // A refresh is not another tab: let go of the live mark as the page goes, so it restores as host.
    const gone = () => this.unmarkLive();
    window.addEventListener("pagehide", gone);
    this.offs.push(() => window.removeEventListener("pagehide", gone));
  }

  private unmarkLive() {
    try {
      const l = JSON.parse(localStorage.getItem(LS_LIVE) ?? "{}");
      if (l.tab === tabId) localStorage.removeItem(LS_LIVE);
    } catch {
      /* ignore */
    }
  }

  private markLive() {
    try {
      localStorage.setItem(LS_LIVE, JSON.stringify({ code: this.code, at: Date.now(), tab: tabId }));
    } catch {
      /* ignore */
    }
  }

  private hostUp() {
    this.send({ t: "host-up", code: this.code });
    this.sendLobby();
    if (this.started) this.pushAll();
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
    const peer = this.peerOf.get(s.pid);
    if (!s.bot && peer) this.send({ t: "kicked", to: peer });
    this.changed();
  }
  setRules(r: Partial<Rules>) {
    if (this.started && this.state?.phase !== "over") return;
    this.rules = { ...this.rules, ...r };
    saveRules(this.rules);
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
    this.send({ t: "lobby", code: this.code, started: this.started, rules: this.rules, seats: seatsOut(this.seats) });
  }

  start() {
    if (this.seats.length < 2) {
      this.error = "You need at least one more player.";
      this.emit();
      return;
    }
    this.state = newGame({ players: this.seats.map((s) => ({ id: s.pid, name: s.name, bot: s.bot })), rules: this.rules });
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
      const s: Saved = { code: this.code, seats: this.seats, started: this.started, state: this.state, online: this.online, rules: this.rules, at: Date.now() };
      localStorage.setItem(LS_HOST, JSON.stringify(s));
    } catch {
      /* storage full or unavailable */
    }
  }

  private scheduleBot() {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    const s = this.state;
    if (!s || s.phase === "over") return;
    const bot = waitingOn(s).find((p) => this.seats[p]?.bot);
    if (bot === undefined) return;
    const d = s.pending;
    const fast = new URLSearchParams(location.search).has("fast") ? 0.15 : 1;
    const delay = fast * (s.phase === "pick" ? 700 : !d ? 650 : d.kind === "turn" ? (s.plays === 0 ? 1300 : 1050) : d.kind === "appeal" ? 1100 : d.kind === "pay" || d.kind === "settle" ? 1000 : 650);
    const n = s.n;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (this.disposed || !this.state || this.state.n !== n) return;
      const p = waitingOn(this.state).find((i) => this.seats[i]?.bot);
      if (p === undefined) return;
      const a = botAction(viewFor(this.state, p), p);
      if (this.applyFor(p, a)) {
        // A bot that slips never holds the table up.
        if (this.applyFor(p, { type: "end" })) this.applyFor(p, { type: "accept" });
      }
    }, delay);
  }

  private async pushTo(i: number) {
    const st = this.seats[i];
    if (!this.t || !this.state || !st || st.bot || i === this.me) return;
    const peer = this.peerOf.get(st.pid);
    if (!peer) return;
    const v = viewFor(this.state, i);
    v.log = v.log.slice(-40);
    const raw = JSON.stringify(v);
    const key = this.keyOf.get(st.pid);
    const data = key ? await seal(key, raw) : raw;
    this.send({ t: "state", to: peer, enc: !!key, data, seat: i, n: this.state.n, gid: this.state.gid, seats: seatsOut(this.seats), rules: this.rules, code: this.code });
  }

  private async pushAll() {
    if (!this.t || !this.state) return;
    this.lastPush = Date.now();
    for (let i = 0; i < this.seats.length; i++) await this.pushTo(i);
  }

  /** Messages are handled one at a time, in the order they came. */
  private queue(m: NetMsg) {
    this.chain = this.chain.then(() => this.onMsg(m)).catch((e) => console.error(e));
  }

  private async onMsg(m: NetMsg) {
    if (this.disposed) return;
    const from = m.from!;
    if (m.t === "hello") {
      const pid = String(m.pid ?? "");
      if (!pid) return;
      let idx = this.seats.findIndex((s) => s.pid === pid);
      if (idx < 0) {
        if (this.started) return void this.send({ t: "full", to: from, why: "That game has already begun. Ask the host for a rematch to get a seat." });
        if (this.seats.length >= 5) return void this.send({ t: "full", to: from, why: "That room is full." });
        let name = String(m.name ?? "Friend").slice(0, 16) || "Friend";
        if (this.seats.some((s) => s.name === name)) name = `${name.slice(0, 13)} ${this.seats.length + 1}`;
        this.seats.push({ pid, name });
        idx = this.seats.length - 1;
      } else if (!this.started && m.name && !this.seats[idx].host) this.seats[idx].name = String(m.name).slice(0, 16);
      this.seats[idx].seen = Date.now();
      this.peerOf.set(pid, from);
      if (m.pub && this.keys) {
        try {
          this.keyOf.set(pid, await deriveKey(this.keys, m.pub as JsonWebKey));
        } catch {
          this.keyOf.delete(pid);
        }
      } else this.keyOf.delete(pid);
      this.send({ t: "welcome", to: from, pub: this.keyOf.has(pid) ? (this.keys?.pub ?? null) : null, seat: idx });
      this.changed();
      if (this.started) await this.pushTo(idx);
    } else if (m.t === "act") {
      const pid = String(m.pid ?? "");
      const seat = this.seats.findIndex((s) => s.pid === pid);
      if (seat < 0 || !this.state) return;
      this.peerOf.set(pid, from);
      const aid = String(m.aid ?? "");
      const done = this.done.get(pid) ?? [];
      if (aid && done.includes(aid)) return void (await this.pushTo(seat));
      if (aid) this.done.set(pid, [...done.slice(-30), aid]);
      const err = this.applyFor(seat, m.action as Action);
      if (err) {
        this.send({ t: "nack", to: from, aid, error: err });
        await this.pushTo(seat);
      }
    } else if (m.t === "bye") {
      const pid = String(m.pid ?? "");
      const i = this.seats.findIndex((s) => s.pid === pid);
      if (i >= 0 && !this.started && !this.seats[i].host) {
        this.seats.splice(i, 1);
        this.changed();
      }
    } else if (m.t === "resync") {
      const pid = String(m.pid ?? "");
      const i = this.seats.findIndex((s) => s.pid === pid);
      if (i >= 0) {
        this.peerOf.set(pid, from);
        await this.pushTo(i);
      }
    }
  }

  /** Admin tools touch only games against bots, never a table shared with other people. */
  get adminAllowed(): boolean {
    return this.seats.every((st, i) => i === this.me || !!st.bot);
  }
  admin(op: AdminOp): string | null {
    if (!this.state) return "No game is running.";
    if (!this.adminAllowed) return "Admin tools work only in games against bots.";
    try {
      this.state = adminApply(this.state, op);
      this.error = null;
      this.after();
      return null;
    } catch (e) {
      if (!(e instanceof IllegalAction)) console.error(e);
      return e instanceof IllegalAction ? e.message : "That did not work.";
    }
  }

  leave() {
    this.disposed = true;
    if (this.timer !== null) clearTimeout(this.timer);
    if (this.beat !== null) clearInterval(this.beat);
    this.send({ t: "closed" });
    this.offs.forEach((f) => f());
    this.t?.close();
    this.unmarkLive();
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
  rules: Rules = { ...DEFAULT_RULES };
  status = "Looking for the room…";
  error: string | null = null;
  private t: Link | null = null;
  private keys: KeyPair | null = null;
  private key: CryptoKey | null = null;
  private subs = new Set<() => void>();
  private hello: number | null = null;
  private offs: (() => void)[] = [];
  private disposed = false;
  private lastState = 0;
  private lastHost = 0;
  private born = Date.now();
  private sent: { aid: string; action: Action; at: number; tries: number; n: number } | null = null;
  private chain: Promise<void> = Promise.resolve();
  private gone = false;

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

  get stale() {
    return this.started && !this.gone && Date.now() - this.lastState > 12000;
  }

  private sayHello() {
    this.t?.send({ t: "hello", pid: this.who.pid, name: this.who.name, pub: this.keys?.pub ?? null });
  }

  private async connect() {
    if (cryptoOk()) this.keys = await makeKeys().catch(() => null);
    if (this.disposed) return;
    const t = openLink(this.code, PREFIX);
    this.t = t;
    this.offs.push(t.onMessage((m) => this.queue(m)));
    this.offs.push(t.onUp(() => this.sayHello()));
    this.sayHello();
    let wasStale = false;
    this.hello = window.setInterval(() => {
      if (this.gone) return;
      // Keep saying hello until seated, and whenever the host has gone quiet, so a host that refreshed finds us again.
      if (this.me < 0 || Date.now() - this.lastState > 7000) this.sayHello();
      // A move the host has not answered goes again (the host plays each move once).
      const s = this.sent;
      if (s && Date.now() - s.at > 1500) {
        if (s.tries >= 6) this.sent = null;
        else {
          s.tries++;
          s.at = Date.now();
          t.send({ t: "act", pid: this.who.pid, aid: s.aid, action: s.action });
        }
      }
      if (this.me < 0 && !this.lastHost && Date.now() - this.born > 10000 && this.status === "Looking for the room…") {
        this.status = t.state === "online" ? "No host answers for that code yet. Check the code, or ask your host to open the room." : "Can't reach the online server yet; still trying…";
        this.emit();
      }
      if (this.stale !== wasStale) {
        wasStale = this.stale;
        this.emit();
      }
    }, 1500);
  }

  subscribe(fn: () => void) {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }
  private emit() {
    for (const f of this.subs) f();
  }

  private queue(m: NetMsg) {
    this.chain = this.chain.then(() => this.onMsg(m)).catch((e) => console.error(e));
  }

  private async onMsg(m: NetMsg) {
    if (this.disposed) return;
    if (m.t === "host-up") {
      this.lastHost = Date.now();
      if (!this.gone) this.sayHello();
    } else if (m.t === "welcome") {
      this.lastHost = Date.now();
      this.me = m.seat as number;
      if (m.pub && this.keys) {
        try {
          this.key = await deriveKey(this.keys, m.pub as JsonWebKey);
        } catch {
          this.key = null;
        }
      } else this.key = null;
      this.status = this.started ? "" : "You're in! Waiting for the host to start.";
      this.emit();
      // Ask for the table again, now that we can read it.
      if (this.started) this.t?.send({ t: "resync", pid: this.who.pid });
    } else if (m.t === "lobby") {
      this.lastHost = Date.now();
      this.seats = m.seats as Seat[];
      if (m.rules) this.rules = m.rules as Rules;
      const i = this.seats.findIndex((s) => s.pid === this.who.pid);
      if (i >= 0) this.me = i;
      if (!m.started && this.started) {
        // the host went back to the lobby
        this.started = false;
        this.view = null;
      }
      if (m.started && !this.view && i >= 0) this.t?.send({ t: "resync", pid: this.who.pid });
      this.emit();
    } else if (m.t === "state") {
      let raw = m.data as string;
      if (m.enc) {
        if (!this.key) return void this.sayHello();
        try {
          raw = await open(this.key, raw);
        } catch {
          // sealed with a key we no longer share (the host refreshed): introduce ourselves again
          return void this.sayHello();
        }
      }
      const v = JSON.parse(raw) as GameState;
      // An older table that arrived late is ignored; a new game always wins.
      if (this.view && v.gid === this.view.gid && v.n < this.view.n) return;
      this.view = v;
      this.me = m.seat as number;
      this.seats = m.seats as Seat[];
      if (m.rules) this.rules = m.rules as Rules;
      this.started = true;
      this.status = "";
      this.lastState = this.lastHost = Date.now();
      if (this.sent && v.n !== this.sent.n) this.sent = null;
      this.emit();
    } else if (m.t === "nack") {
      if (this.sent && (!m.aid || m.aid === this.sent.aid)) this.sent = null;
      this.error = String(m.error ?? "That move was refused.");
      this.emit();
    } else if (m.t === "full") {
      this.status = String(m.why ?? "That room is full.");
      this.emit();
    } else if (m.t === "kicked") {
      this.status = "The host removed you from the room.";
      this.gone = true;
      this.forget();
      this.emit();
    } else if (m.t === "closed") {
      this.status = "The host closed the room.";
      this.gone = true;
      this.forget();
      this.emit();
    }
  }

  act(a: Action) {
    this.error = null;
    const aid = Math.random().toString(36).slice(2, 10);
    this.sent = { aid, action: a, at: Date.now(), tries: 0, n: this.view?.n ?? -1 };
    this.t?.send({ t: "act", pid: this.who.pid, aid, action: a });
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
    this.offs.forEach((f) => f());
    this.t?.close();
    this.forget();
  }
}
