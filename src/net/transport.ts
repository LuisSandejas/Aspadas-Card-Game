// ─────────────────────────────────────────────────────────────────────────────
//  Transports for online play. All share one tiny interface; messages are
//  plain JSON objects. Large messages are chunked to stay under 3 KB each.
//   • RoomTransport      — the artifact host's live "room" (no server needed)
//   • SocketTransport    — the bundled WebSocket relay (npm start)
//   • ChannelTransport   — BroadcastChannel, for two tabs on one machine
// ─────────────────────────────────────────────────────────────────────────────

export interface NetMsg {
  t: string;
  from?: string;
  to?: string;
  [k: string]: unknown;
}

export interface Transport {
  readonly kind: string;
  readonly selfId: string;
  send(msg: NetMsg): void;
  onMessage(fn: (msg: NetMsg) => void): () => void;
  close(): void;
}

const MAX = 2800;
const rid = () => Math.random().toString(36).slice(2, 10);

abstract class Base implements Transport {
  abstract kind: string;
  selfId = rid();
  private fns = new Set<(m: NetMsg) => void>();
  private parts = new Map<string, string[]>();
  protected abstract raw(s: string): void;

  send(msg: NetMsg) {
    const s = JSON.stringify({ ...msg, from: this.selfId });
    if (s.length <= MAX) return this.raw(s);
    const id = rid();
    const n = Math.ceil(s.length / MAX);
    for (let i = 0; i < n; i++) this.raw(JSON.stringify({ t: "chunk", from: this.selfId, to: msg.to, id, i, n, d: s.slice(i * MAX, (i + 1) * MAX) }));
  }

  protected receive(s: string | object) {
    let m: NetMsg;
    try {
      m = typeof s === "string" ? JSON.parse(s) : (s as NetMsg);
    } catch {
      return;
    }
    if (!m || typeof m !== "object" || typeof m.t !== "string") return;
    if (m.from === this.selfId) return;
    if (m.to && m.to !== this.selfId) return;
    if (m.t === "chunk") {
      const key = `${m.from}:${m.id}`;
      const arr = this.parts.get(key) ?? new Array(m.n as number).fill(null);
      arr[m.i as number] = m.d as string;
      this.parts.set(key, arr);
      if (arr.every((x) => x !== null)) {
        this.parts.delete(key);
        this.receive(arr.join(""));
      }
      return;
    }
    for (const f of this.fns) f(m);
  }

  onMessage(fn: (m: NetMsg) => void) {
    this.fns.add(fn);
    return () => this.fns.delete(fn);
  }

  abstract close(): void;
}

export class ChannelTransport extends Base {
  kind = "Same-browser channel";
  private ch: BroadcastChannel;
  constructor(room: string) {
    super();
    this.ch = new BroadcastChannel(`aspadas-${room}`);
    this.ch.onmessage = (e) => this.receive(e.data);
  }
  protected raw(s: string) {
    this.ch.postMessage(s);
  }
  close() {
    this.ch.close();
  }
}

export class SocketTransport extends Base {
  kind = "Relay server";
  private ws: WebSocket;
  private queue: string[] = [];
  constructor(url: string, room: string) {
    super();
    this.ws = new WebSocket(`${url}${url.includes("?") ? "&" : "?"}room=${encodeURIComponent(room)}`);
    this.ws.onopen = () => {
      for (const q of this.queue) this.ws.send(q);
      this.queue = [];
    };
    this.ws.onmessage = (e) => this.receive(String(e.data));
  }
  protected raw(s: string) {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(s);
    else this.queue.push(s);
  }
  close() {
    this.ws.close();
  }
}

/** The artifact platform's live room (see README → Multiplayer). */
export class RoomTransport extends Base {
  kind = "Claude room";
  private named: any;
  private off: (() => void) | null = null;
  private constructor() {
    super();
  }
  static async open(room: string): Promise<RoomTransport | null> {
    const w = window as any;
    if (!w.claude?.use) return null;
    try {
      const lobby = await Promise.race([w.claude.use("room"), new Promise((r) => setTimeout(() => r(null), 8000))]);
      if (!lobby) return null;
      const t = new RoomTransport();
      t.named = await lobby.join(`aspadas-${room}`.toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 48));
      t.off = t.named.on("aspadas", (m: any) => t.receive(m.data));
      return t;
    } catch {
      return null;
    }
  }
  protected raw(s: string) {
    this.named?.emit("aspadas", s).catch(() => {});
  }
  close() {
    this.off?.();
    this.named?.leave?.().catch(() => {});
  }
}

export async function roomAvailable(): Promise<boolean> {
  const w = window as any;
  if (!w.claude?.use) return false;
  try {
    const r = await Promise.race([w.claude.use("room"), new Promise((res) => setTimeout(() => res(null), 4000))]);
    return !!r;
  } catch {
    return false;
  }
}

/** Probe a relay; resolves null if it can't connect quickly. */
function probeSocket(url: string, room: string): Promise<SocketTransport | null> {
  return new Promise((res) => {
    let t: SocketTransport;
    try {
      t = new SocketTransport(url, room);
    } catch {
      return res(null);
    }
    const ws = (t as any).ws as WebSocket;
    const timer = setTimeout(() => {
      t.close();
      res(null);
    }, 2500);
    ws.addEventListener("open", () => {
      clearTimeout(timer);
      res(t);
    });
    ws.addEventListener("error", () => {
      clearTimeout(timer);
      res(null);
    });
  });
}

/**
 * Pick the best transport for this page:
 *   artifact room → bundled relay (same origin /ws, or ?relay=wss://…) → two-tab channel.
 */
export async function openTransport(code: string): Promise<Transport> {
  const room = await RoomTransport.open(code);
  if (room) return room;
  const q = new URLSearchParams(location.search).get("relay");
  const candidates: string[] = [];
  if (q) candidates.push(q);
  if (location.protocol === "http:" || location.protocol === "https:") candidates.push(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
  for (const url of candidates) {
    const s = await probeSocket(url, code);
    if (s) return s;
  }
  return new ChannelTransport(code);
}
