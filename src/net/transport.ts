// Transports for online play. All share one small interface, and messages
// are plain JSON objects, cut into pieces of under 3 KB when they run long.
//   RoomTransport       the live room of the hosting page, when it offers one
//   SupabaseTransport   Supabase Realtime broadcast, shared with B-Side
//   SocketTransport     the bundled WebSocket relay (npm start)
//   ChannelTransport    BroadcastChannel, for two tabs upon one machine
import { CHANNEL_PREFIX, SUPABASE } from "./config";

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
  kind = "channel of this browser";
  private ch: BroadcastChannel;
  constructor(room: string, prefix = "aspadas-") {
    super();
    this.ch = new BroadcastChannel(`${prefix}${room}`);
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
  kind = "relay";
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

/**
 * Supabase Realtime, spoken in the Phoenix protocol over one WebSocket, the
 * same way the B-Side client speaks it: join a public broadcast channel,
 * beat the heart every 25 seconds, and pass messages as broadcasts.
 */
export class SupabaseTransport extends Base {
  kind = "Supabase realtime";
  private ws: WebSocket;
  private topic: string;
  private ref = 0;
  private joinRef = "";
  private joined = false;
  private queue: string[] = [];
  private hb: number | undefined;
  readonly ready: Promise<boolean>;
  constructor(url: string, key: string, room: string, prefix = CHANNEL_PREFIX) {
    super();
    this.topic = `realtime:${prefix}${room}`;
    this.ws = new WebSocket(`${url.replace(/^http/, "ws")}/realtime/v1/websocket?apikey=${encodeURIComponent(key)}&vsn=1.0.0`);
    this.ready = new Promise((res) => {
      const fail = window.setTimeout(() => res(false), 6000);
      this.ws.onopen = () => {
        this.hb = window.setInterval(() => this.frame("phoenix", "heartbeat", {}), 25000);
        this.joinRef = this.frame(this.topic, "phx_join", { config: { broadcast: { self: false, ack: false }, presence: { key: this.selfId }, private: false } });
      };
      this.ws.onerror = () => {
        clearTimeout(fail);
        res(false);
      };
      this.ws.onclose = () => {
        clearInterval(this.hb);
        this.joined = false;
      };
      this.ws.onmessage = (e) => {
        let m: { topic?: string; event?: string; ref?: string; payload?: any };
        try {
          m = JSON.parse(String(e.data));
        } catch {
          return;
        }
        if (m.topic !== this.topic) return;
        if (m.event === "phx_reply" && m.ref === this.joinRef) {
          clearTimeout(fail);
          const ok = m.payload?.status === "ok";
          this.joined = ok;
          if (ok) {
            for (const q of this.queue) this.frame(this.topic, "broadcast", { type: "broadcast", event: "m", payload: { s: q } });
            this.queue = [];
          }
          res(ok);
        } else if (m.event === "broadcast" && m.payload?.event === "m") {
          const s = m.payload.payload?.s;
          if (typeof s === "string") this.receive(s);
        }
      };
    });
  }
  private frame(topic: string, event: string, payload: object): string {
    const ref = String(++this.ref);
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ topic, event, payload, ref }));
    return ref;
  }
  protected raw(s: string) {
    if (this.joined) this.frame(this.topic, "broadcast", { type: "broadcast", event: "m", payload: { s } });
    else this.queue.push(s);
  }
  close() {
    clearInterval(this.hb);
    try {
      this.frame(this.topic, "phx_leave", {});
      this.ws.close();
    } catch {
      /* already closed */
    }
  }
}

async function openSupabase(room: string, prefix?: string): Promise<SupabaseTransport | null> {
  if (!SUPABASE.url || !SUPABASE.key || typeof WebSocket === "undefined") return null;
  try {
    const t = new SupabaseTransport(SUPABASE.url, SUPABASE.key, room, prefix);
    if (await t.ready) return t;
    t.close();
  } catch {
    /* unreachable from here */
  }
  return null;
}

/** The live room of the hosting page, when one is offered. */
export class RoomTransport extends Base {
  kind = "live room";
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

/** Try a relay, and give up if it does not answer quickly. */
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
 * Choose the best transport for this page, in this order: the live room of
 * the hosting page, then Supabase, then a relay (same origin /ws, or the
 * relay named in ?relay=), and last of all a channel between two tabs.
 */
export async function openTransport(code: string, opts: { prefix?: string; channel?: string; liveRoom?: boolean } = {}): Promise<Transport> {
  if (opts.liveRoom !== false) {
    const room = await RoomTransport.open(code);
    if (room) return room;
  }
  if (new URLSearchParams(location.search).get("net") !== "local") {
    const sb = await openSupabase(code, opts.prefix);
    if (sb) return sb;
  }
  const q = new URLSearchParams(location.search).get("relay");
  const candidates: string[] = [];
  if (q) candidates.push(q);
  if (location.protocol === "http:" || location.protocol === "https:") candidates.push(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
  for (const url of candidates) {
    const s = await probeSocket(url, code);
    if (s) return s;
  }
  return new ChannelTransport(code, opts.channel);
}
