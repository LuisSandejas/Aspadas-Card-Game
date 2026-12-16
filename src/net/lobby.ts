// ─────────────────────────────────────────────────────────────────────────────
//  Online lobby: a host seats friends (or AI) and runs the authoritative match;
//  guests receive encrypted, redacted views and send their actions back.
// ─────────────────────────────────────────────────────────────────────────────
import type { Action } from "../engine/game";
import type { CommandId } from "../engine/generals";
import { decodeView, encodeView } from "./wire";
import { cryptoOk, deriveKey, makeKeys, open, seal, type KeyPair } from "./crypto";
import type { NetMsg, Transport } from "./transport";
import { LocalMatch, RemoteMatch, type MatchMeta, type SeatInfo } from "../game/match";
import type { GameState } from "../engine/game";
import type { PortraitSpec } from "../data/story";
import type { Level } from "../ai/ai";

export interface LobbySeat {
  kind: "host" | "open" | "ai" | "friend";
  name: string;
  portrait?: PortraitSpec;
  command: CommandId | null;
  level?: Level;
  peer?: string;
  /** A companion's public key and seat token (kept by the host only), so they may rejoin. */
  pub?: JsonWebKey;
  token?: string;
}

/** What the host keeps of its table, so a refresh of the host's page can carry on. */
export interface HostSave {
  code: string;
  rulesId: string;
  seats: LobbySeat[];
}

export interface LobbyState {
  code: string;
  rulesId: string;
  seats: LobbySeat[];
  started: boolean;
}

export class HostLobby {
  state: LobbyState;
  keys: KeyPair | null = null;
  peerKeys = new Map<string, CryptoKey>();
  match: LocalMatch | null = null;
  private subs = new Set<() => void>();
  private off: () => void;
  private beat: number;

  constructor(public t: Transport, code: string, host: { name: string; portrait: PortraitSpec; command: CommandId | null }, rulesId: string, size: 2 | 4) {
    this.state = {
      code,
      rulesId,
      started: false,
      seats: Array.from({ length: size }, (_, i) =>
        i === 0 ? { kind: "host", name: host.name, portrait: host.portrait, command: host.command } : { kind: "open", name: "Open seat", command: null },
      ),
    };
    this.off = t.onMessage((m) => this.onMsg(m));
    if (cryptoOk()) makeKeys().then((k) => (this.keys ??= k));
    this.beat = window.setInterval(() => {
      if (this.state.started) this.match?.pushAll();
      else this.broadcast();
    }, 3000);
  }

  subscribe(fn: () => void) {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }
  private changed() {
    for (const f of this.subs) f();
    this.broadcast();
  }

  broadcast() {
    this.t.send({ t: "lobby", lobby: { ...this.state, seats: this.state.seats.map(({ token: _t, pub: _p, ...s }) => s) } });
  }

  setSeat(i: number, s: Partial<LobbySeat>) {
    this.state.seats[i] = { ...this.state.seats[i], ...s };
    this.changed();
  }

  setRules(id: string) {
    this.state.rulesId = id;
    this.changed();
  }

  /** The table as it stands, for the host's saved battle. */
  saveInfo(): HostSave {
    return { code: this.state.code, rulesId: this.state.rulesId, seats: this.state.seats.map((x) => ({ ...x })) };
  }

  /** Called whenever a companion rejoins, so the saved seats follow. */
  onSeatsChanged: (() => void) | null = null;

  private async onMsg(m: NetMsg) {
    if (m.t === "hello" && this.state.started) {
      // A companion who refreshed their page asks for their seat again.
      const from = m.from!;
      const idx = typeof m.token === "string" ? this.state.seats.findIndex((x) => x.kind === "friend" && x.token === m.token) : -1;
      if (idx < 0) {
        this.t.send({ t: "full", to: from });
        return;
      }
      const seat = this.state.seats[idx];
      if (m.pub && this.keys) {
        try {
          this.peerKeys.set(from, await deriveKey(this.keys, m.pub as JsonWebKey));
        } catch {
          this.peerKeys.delete(from);
        }
      } else this.peerKeys.delete(from);
      if (seat.peer && seat.peer !== from) this.peerKeys.delete(seat.peer);
      this.state.seats[idx] = { ...seat, peer: from, pub: (m.pub as JsonWebKey) ?? undefined };
      const ctl = this.match?.meta.seats[idx]?.ctl;
      if (ctl && ctl.kind === "remote") ctl.peer = from;
      this.onSeatsChanged?.();
      this.t.send({ t: "welcome", to: from, seat: idx, pub: this.keys?.pub ?? null });
      this.match?.pushAll();
      return;
    }
    if (m.t === "hello" && !this.state.started) {
      const from = m.from!;
      let idx = this.state.seats.findIndex((s) => s.peer === from || (typeof m.token === "string" && s.kind === "friend" && s.token === m.token));
      if (idx < 0) idx = this.state.seats.findIndex((s) => s.kind === "open");
      if (idx < 0) {
        this.t.send({ t: "full", to: from });
        return;
      }
      if (m.pub && this.keys) {
        try {
          this.peerKeys.set(from, await deriveKey(this.keys, m.pub as JsonWebKey));
        } catch {
          /* fall back to plaintext */
        }
      }
      this.state.seats[idx] = {
        kind: "friend",
        name: String(m.name ?? "Friend").slice(0, 24),
        portrait: m.portrait as PortraitSpec,
        command: (m.command as CommandId) ?? null,
        peer: from,
        pub: (m.pub as JsonWebKey) ?? undefined,
        token: typeof m.token === "string" ? m.token.slice(0, 64) : undefined,
      };
      this.t.send({ t: "welcome", to: from, seat: idx, pub: this.keys?.pub ?? null });
      this.changed();
    } else if (m.t === "act" && this.match) {
      const seat = this.state.seats.findIndex((s) => s.peer === m.from);
      if (seat >= 0) this.match.remoteAct(seat, m.action as Action);
    } else if (m.t === "resync" && this.match) {
      if (this.state.seats.some((x) => x.peer === m.from)) this.match.pushAll();
    } else if (m.t === "bye") {
      const i = this.state.seats.findIndex((s) => s.peer === m.from);
      if (i >= 0 && !this.state.started) this.setSeat(i, { kind: "open", name: "Open seat", peer: undefined, command: null });
    }
  }

  start(): LocalMatch {
    const seats: SeatInfo[] = this.state.seats.map((s) => ({
      name: s.name,
      portrait: s.portrait ?? { skin: "#d9ab7e", hair: "#3b2618", headwear: "hood", robe: "#3a3a3a", trim: "#c9a24a" },
      command: s.command,
      ctl: s.kind === "host" ? { kind: "local" } : s.kind === "friend" ? { kind: "remote", peer: s.peer! } : { kind: "ai", level: s.level ?? "veteran" },
    }));
    const meta: MatchMeta = { mode: "online", rulesId: this.state.rulesId, seats };
    const match = new LocalMatch(meta);
    this.attach(match);
    match.start();
    this.changed();
    return match;
  }

  private attach(match: LocalMatch) {
    const meta = match.meta;
    this.match = match;
    this.state.started = true;
    const publicMeta = { ...meta, seats: meta.seats.map((s) => ({ ...s, ctl: { kind: "remote", peer: "" } })) };
    match.net = {
      label: this.t.kind,
      push: async (seat, view) => {
        const peer = this.state.seats[seat].peer!;
        const raw = encodeView(view, seat);
        const key = this.peerKeys.get(peer);
        const data = key ? await seal(key, raw) : raw;
        this.t.send({ t: "state", to: peer, enc: !!key, data, meta: publicMeta, seat });
      },
    };
  }

  /**
   * Carry on a battle this page hosted before it was reloaded. The companions'
   * pages are still open; they are told the host's new key and sent the state.
   */
  static async resume(t: Transport, save: HostSave, meta: MatchMeta, state: GameState, me: number): Promise<HostLobby> {
    const host = save.seats.find((x) => x.kind === "host")!;
    const lobby = new HostLobby(t, save.code, { name: host.name, portrait: host.portrait!, command: host.command }, save.rulesId, save.seats.length as 2 | 4);
    lobby.state.seats = save.seats.map((x) => ({ ...x }));
    if (cryptoOk()) {
      lobby.keys = await makeKeys();
      for (const x of lobby.state.seats)
        if (x.kind === "friend" && x.peer && x.pub)
          try {
            lobby.peerKeys.set(x.peer, await deriveKey(lobby.keys, x.pub));
          } catch {
            /* that companion falls back to plain text until they rejoin */
          }
    }
    const match = new LocalMatch(meta, { state, me });
    lobby.attach(match);
    for (const x of lobby.state.seats) if (x.kind === "friend" && x.peer) lobby.t.send({ t: "rekey", to: x.peer, pub: lobby.keys?.pub ?? null });
    match.start();
    return lobby;
  }

  dispose() {
    clearInterval(this.beat);
    this.off();
    this.t.send({ t: "bye" });
    this.t.close();
    this.match?.dispose();
  }
}

export class GuestLobby {
  lobby: LobbyState | null = null;
  seat = -1;
  match: RemoteMatch | null = null;
  status = "Seeking the host";
  keys: KeyPair | null = null;
  key: CryptoKey | null = null;
  private subs = new Set<() => void>();
  private off: () => void;
  private hello: number;

  /** Proof of this guest's seat, should the page be reloaded mid battle. */
  token: string;
  /** Called once the host has given this guest a seat. */
  onSeated: ((seat: number) => void) | null = null;

  private lastAsk = 0;

  constructor(public t: Transport, private me: { name: string; portrait: PortraitSpec; command: CommandId | null }, rejoin?: { token: string }) {
    this.off = t.onMessage((m) => this.onMsg(m));
    this.token = rejoin?.token ?? Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
    if (rejoin) this.status = "Finding your seat again";
    const say = () => {
      if (this.seat < 0) this.t.send({ t: "hello", name: me.name, portrait: me.portrait, command: me.command, pub: this.keys?.pub ?? null, token: this.token });
    };
    (cryptoOk() ? makeKeys().then((k) => (this.keys = k)) : Promise.resolve()).finally(say);
    this.hello = window.setInterval(say, 2000);
  }

  subscribe(fn: () => void) {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }
  private changed() {
    for (const f of this.subs) f();
  }

  private async onMsg(m: NetMsg) {
    if (m.t === "welcome") {
      this.seat = m.seat as number;
      if (m.pub && this.keys) {
        try {
          this.key = await deriveKey(this.keys, m.pub as JsonWebKey);
        } catch {
          this.key = null;
        }
      }
      this.status = "You are seated. The host shall soon begin.";
      this.onSeated?.(this.seat);
      this.changed();
      if (this.match) this.t.send({ t: "resync" });
    } else if (m.t === "rekey") {
      // The host reloaded its page and made a new key.
      if (m.pub && this.keys) {
        try {
          this.key = await deriveKey(this.keys, m.pub as JsonWebKey);
        } catch {
          this.key = null;
        }
      } else this.key = null;
      this.t.send({ t: "resync" });
    } else if (m.t === "full") {
      this.status = "That table is full.";
      this.changed();
    } else if (m.t === "lobby") {
      this.lobby = m.lobby as LobbyState;
      this.changed();
    } else if (m.t === "state") {
      let raw = m.data as string;
      if (m.enc) {
        try {
          if (!this.key) throw new Error("no key");
          raw = await open(this.key, raw);
        } catch {
          // Our keys no longer match (the host reloaded and we missed its new
          // key): ask for the seat again, which agrees a fresh key.
          if (Date.now() - this.lastAsk > 4000) {
            this.lastAsk = Date.now();
            this.t.send({ t: "hello", name: this.me.name, portrait: this.me.portrait, command: this.me.command, pub: this.keys?.pub ?? null, token: this.token });
          }
          return;
        }
      }
      const view = decodeView(raw);
      const meta = m.meta as MatchMeta;
      this.seat = m.seat as number;
      if (!this.match) {
        this.match = new RemoteMatch(meta, this.seat, view, (a) => this.t.send({ t: "act", action: a }), this.t.kind);
        this.changed();
      } else this.match.update(view);
    }
  }

  dispose() {
    clearInterval(this.hello);
    this.off();
    this.t.send({ t: "bye" });
    this.t.close();
    this.match?.dispose();
  }
}

export function roomCode(): string {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  return Array.from({ length: 5 }, () => A[Math.floor(Math.random() * A.length)]).join("");
}
