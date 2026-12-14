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
import type { PortraitSpec } from "../data/story";
import type { Level } from "../ai/ai";

export interface LobbySeat {
  kind: "host" | "open" | "ai" | "friend";
  name: string;
  portrait?: PortraitSpec;
  command: CommandId | null;
  level?: Level;
  peer?: string;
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
    if (cryptoOk()) makeKeys().then((k) => (this.keys = k));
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
    this.t.send({ t: "lobby", lobby: { ...this.state, seats: this.state.seats.map((s) => ({ ...s, peer: s.peer })) } });
  }

  setSeat(i: number, s: Partial<LobbySeat>) {
    this.state.seats[i] = { ...this.state.seats[i], ...s };
    this.changed();
  }

  setRules(id: string) {
    this.state.rulesId = id;
    this.changed();
  }

  private async onMsg(m: NetMsg) {
    if (m.t === "hello" && !this.state.started) {
      const from = m.from!;
      let idx = this.state.seats.findIndex((s) => s.peer === from);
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
      this.state.seats[idx] = { kind: "friend", name: String(m.name ?? "Friend").slice(0, 24), portrait: m.portrait as PortraitSpec, command: (m.command as CommandId) ?? null, peer: from };
      this.t.send({ t: "welcome", to: from, seat: idx, pub: this.keys?.pub ?? null });
      this.changed();
    } else if (m.t === "act" && this.match) {
      const seat = this.state.seats.findIndex((s) => s.peer === m.from);
      if (seat >= 0) this.match.remoteAct(seat, m.action as Action);
    } else if (m.t === "resync" && this.match) {
      this.match.pushAll();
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
    this.match = match;
    this.state.started = true;
    const publicMeta = { ...meta, seats: seats.map((s) => ({ ...s, ctl: { kind: "remote", peer: "" } })) };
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
    match.start();
    this.changed();
    return match;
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
  status = "Looking for the host…";
  keys: KeyPair | null = null;
  key: CryptoKey | null = null;
  private subs = new Set<() => void>();
  private off: () => void;
  private hello: number;

  constructor(public t: Transport, me: { name: string; portrait: PortraitSpec; command: CommandId | null }) {
    this.off = t.onMessage((m) => this.onMsg(m));
    const say = () => {
      if (this.seat < 0) this.t.send({ t: "hello", name: me.name, portrait: me.portrait, command: me.command, pub: this.keys?.pub ?? null });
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
      this.status = "Seated. Waiting for the host to begin…";
      this.changed();
    } else if (m.t === "full") {
      this.status = "That table is full.";
      this.changed();
    } else if (m.t === "lobby") {
      this.lobby = m.lobby as LobbyState;
      this.changed();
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
