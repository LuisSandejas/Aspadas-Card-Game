// ─────────────────────────────────────────────────────────────────────────────
//  The wire for Red Bird rooms. Every message goes two ways at once:
//    · Supabase Realtime broadcast, for friends on other devices. The socket
//      is watched: when it drops (a phone asleep, a train tunnel, a flaky
//      network) it is joined again by itself, and what was sent meanwhile is
//      sent once it is back.
//    · a BroadcastChannel, for other tabs of this browser.
//  Each message carries an id, so one that arrives both ways is read once.
// ─────────────────────────────────────────────────────────────────────────────
import { SUPABASE } from "../../src/net/config";

export interface NetMsg {
  t: string;
  from?: string;
  to?: string;
  [k: string]: unknown;
}

export interface Link {
  readonly selfId: string;
  /** "online" once Supabase has joined the room; "local" while only this browser can hear. */
  readonly state: "online" | "local";
  send(msg: NetMsg): void;
  onMessage(fn: (m: NetMsg) => void): () => void;
  /** Called each time the online channel (re)joins. */
  onUp(fn: () => void): () => void;
  close(): void;
}

const rid = () => Math.random().toString(36).slice(2, 10);
/** Supabase takes large broadcasts; a whole table fits in one or two pieces. */
const MAX = 12000;

class Supa {
  private ws: WebSocket | null = null;
  private joined = false;
  private queue: { s: string; at: number }[] = [];
  private ref = 0;
  private joinRef = "";
  private hb: number | undefined;
  private retry = 0;
  private timer: number | undefined;
  private joinTimer: number | undefined;
  private closed = false;
  private topic: string;
  private wake = () => this.poke();

  constructor(
    room: string,
    prefix: string,
    private onRaw: (s: string) => void,
    private onJoin: () => void,
  ) {
    this.topic = `realtime:${prefix}${room}`;
    this.open();
    window.addEventListener("online", this.wake);
    document.addEventListener("visibilitychange", this.wake);
  }

  get up() {
    return this.joined;
  }

  private open() {
    if (this.closed) return;
    clearTimeout(this.timer);
    let ws: WebSocket;
    try {
      ws = new WebSocket(`${SUPABASE.url.replace(/^http/, "ws")}/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE.key)}&vsn=1.0.0`);
    } catch {
      return this.later();
    }
    this.ws = ws;
    this.joined = false;
    // A join that never answers is as good as a closed socket.
    this.joinTimer = window.setTimeout(() => !this.joined && ws.close(), 9000);
    ws.onopen = () => {
      clearInterval(this.hb);
      this.hb = window.setInterval(() => this.frame("phoenix", "heartbeat", {}), 25000);
      this.joinRef = this.frame(this.topic, "phx_join", { config: { broadcast: { self: false, ack: false }, presence: { key: rid() }, private: false } });
    };
    ws.onerror = () => ws.close();
    ws.onclose = () => {
      if (this.ws !== ws) return;
      clearInterval(this.hb);
      clearTimeout(this.joinTimer);
      this.joined = false;
      this.later();
    };
    ws.onmessage = (e) => {
      let m: { topic?: string; event?: string; ref?: string; payload?: any };
      try {
        m = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (m.topic !== this.topic) return;
      if (m.event === "phx_reply" && m.ref === this.joinRef) {
        clearTimeout(this.joinTimer);
        if (m.payload?.status !== "ok") return ws.close();
        this.joined = true;
        this.retry = 0;
        // What waited while we were away; anything older than half a minute is stale.
        const now = Date.now();
        const q = this.queue.filter((x) => now - x.at < 30000);
        this.queue = [];
        for (const x of q) this.push(x.s);
        this.onJoin();
      } else if (m.event === "phx_error" || m.event === "phx_close") {
        ws.close();
      } else if (m.event === "broadcast" && m.payload?.event === "m") {
        const s = m.payload.payload?.s;
        if (typeof s === "string") this.onRaw(s);
      }
    };
  }

  private later() {
    if (this.closed) return;
    clearTimeout(this.timer);
    const delay = Math.min(10000, 600 * 2 ** this.retry++);
    this.timer = window.setTimeout(() => this.open(), delay);
  }

  /** Back in view or back online: try now rather than wait for the timer. */
  private poke() {
    if (this.closed || document.visibilityState === "hidden") return;
    const ws = this.ws;
    if (this.joined && ws && ws.readyState === WebSocket.OPEN) return;
    if (ws && ws.readyState === WebSocket.CONNECTING) return;
    this.retry = 0;
    this.open();
  }

  private frame(topic: string, event: string, payload: object): string {
    const ref = String(++this.ref);
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ topic, event, payload, ref }));
    return ref;
  }
  private push(s: string) {
    this.frame(this.topic, "broadcast", { type: "broadcast", event: "m", payload: { s } });
  }

  send(s: string) {
    if (this.joined && this.ws?.readyState === WebSocket.OPEN) this.push(s);
    else {
      this.queue.push({ s, at: Date.now() });
      if (this.queue.length > 300) this.queue.splice(0, this.queue.length - 300);
    }
  }

  close() {
    this.closed = true;
    clearTimeout(this.timer);
    clearTimeout(this.joinTimer);
    clearInterval(this.hb);
    window.removeEventListener("online", this.wake);
    document.removeEventListener("visibilitychange", this.wake);
    try {
      if (this.joined) this.frame(this.topic, "phx_leave", {});
      this.ws?.close();
    } catch {
      /* already closed */
    }
  }
}

class RoomLink implements Link {
  readonly selfId = rid();
  private fns = new Set<(m: NetMsg) => void>();
  private ups = new Set<() => void>();
  private parts = new Map<string, { arr: (string | null)[]; at: number }>();
  private seen = new Map<string, number>();
  private bc: BroadcastChannel | null = null;
  private sb: Supa | null = null;

  constructor(room: string, prefix: string, online: boolean) {
    try {
      this.bc = new BroadcastChannel(`${prefix}${room}`);
      this.bc.onmessage = (e) => this.receive(e.data);
    } catch {
      this.bc = null;
    }
    if (online && SUPABASE.url && SUPABASE.key && typeof WebSocket !== "undefined")
      this.sb = new Supa(room, prefix, (s) => this.receive(s), () => this.ups.forEach((f) => f()));
  }

  get state() {
    return this.sb?.up ? "online" : "local";
  }

  send(msg: NetMsg) {
    const mid = rid();
    const s = JSON.stringify({ ...msg, from: this.selfId, mid });
    const pieces: string[] = [];
    if (s.length <= MAX) pieces.push(s);
    else {
      const n = Math.ceil(s.length / MAX);
      for (let i = 0; i < n; i++) pieces.push(JSON.stringify({ t: "chunk", from: this.selfId, to: msg.to, mid, i, n, d: s.slice(i * MAX, (i + 1) * MAX) }));
    }
    for (const p of pieces) {
      try {
        this.bc?.postMessage(p);
      } catch {
        /* channel closed */
      }
      this.sb?.send(p);
    }
  }

  private receive(raw: unknown) {
    let m: NetMsg;
    try {
      m = typeof raw === "string" ? JSON.parse(raw) : (raw as NetMsg);
    } catch {
      return;
    }
    if (!m || typeof m !== "object" || typeof m.t !== "string") return;
    if (m.from === this.selfId) return;
    if (m.to && m.to !== this.selfId) return;
    const now = Date.now();
    if (m.t === "chunk") {
      const key = `${m.from}:${m.mid}`;
      if (this.seen.has(key)) return;
      const n = Number(m.n);
      if (!(n > 0 && n < 200)) return;
      const slot = this.parts.get(key) ?? { arr: new Array(n).fill(null), at: now };
      slot.arr[Number(m.i)] = String(m.d);
      this.parts.set(key, slot);
      if (slot.arr.every((x) => x !== null)) {
        this.parts.delete(key);
        this.receive(slot.arr.join(""));
      }
      if (this.parts.size > 50) for (const [k, v] of this.parts) if (now - v.at > 30000) this.parts.delete(k);
      return;
    }
    const key = `${m.from}:${m.mid}`;
    if (m.mid) {
      if (this.seen.has(key)) return;
      this.seen.set(key, now);
      if (this.seen.size > 600) for (const [k, at] of this.seen) if (now - at > 60000) this.seen.delete(k);
    }
    for (const f of this.fns) f(m);
  }

  onMessage(fn: (m: NetMsg) => void) {
    this.fns.add(fn);
    return () => this.fns.delete(fn);
  }
  onUp(fn: () => void) {
    this.ups.add(fn);
    return () => this.ups.delete(fn);
  }

  close() {
    this.fns.clear();
    this.ups.clear();
    this.sb?.close();
    try {
      this.bc?.close();
    } catch {
      /* fine */
    }
  }
}

/** Open the room's wire. `?net=local` keeps it to this browser (for testing). */
export function openLink(code: string, prefix = "redbird-v1-"): Link {
  const local = new URLSearchParams(location.search).get("net") === "local";
  return new RoomLink(code, prefix, !local);
}
