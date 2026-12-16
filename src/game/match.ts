// ─────────────────────────────────────────────────────────────────────────────
//  Match controllers. The UI only ever talks to a MatchClient:
//   • LocalMatch  — runs the engine here: AI seats, hot-seat humans, and
//                   (as host) remote seats over the network
//   • RemoteMatch — a guest's mirror of a match hosted elsewhere
// ─────────────────────────────────────────────────────────────────────────────
import { PACE_FACTOR, getPace } from "./pace";
import type { Action, GameState } from "../engine/game";
import { apply, newGame, viewFor, IllegalAction } from "../engine/game";
import { RULESETS, type Ruleset } from "../engine/rules";
import type { CommandId } from "../engine/generals";
import { chooseAction, makeRng, type Level } from "../ai/ai";
import type { PortraitSpec } from "../data/story";
import WarlordWorker from "@warlord";

export type SeatCtl = { kind: "local" } | { kind: "ai"; level: Level } | { kind: "remote"; peer: string };

export interface SeatInfo {
  name: string;
  portrait: PortraitSpec;
  generalId?: string;
  command: CommandId | null;
  ctl: SeatCtl;
}

export type Mode = "campaign" | "skirmish" | "hotseat" | "online" | "daily" | "tutorial";

export interface MatchMeta {
  mode: Mode;
  rulesId: string;
  seats: SeatInfo[];
  chapterId?: string;
  foeBonus?: number;
  seed?: number;
}

export interface Snapshot {
  view: GameState;
  me: number;
  meta: MatchMeta;
  myTurn: boolean;
  curtain: string | null;
  thinking: number | null;
  net?: string;
}

export interface MatchClient {
  snap(): Snapshot;
  subscribe(fn: () => void): () => void;
  act(a: Action): void;
  reveal(): void;
  dispose(): void;
}

export function rulesOf(meta: MatchMeta): Ruleset {
  return RULESETS[meta.rulesId] ?? RULESETS.war;
}

// ── Warlord worker pool (1 worker, lazily created) ──────────────────────────
let worker: Worker | null = null;
let wid = 0;
const waiting = new Map<number, (a: Action | null) => void>();
function warlordAsync(view: GameState, seat: number): Promise<Action | null> {
  try {
    if (!worker) {
      worker = new WarlordWorker();
      worker.onmessage = (e) => {
        const cb = waiting.get(e.data.id);
        waiting.delete(e.data.id);
        cb?.(e.data.action ?? null);
      };
      worker.onerror = () => {
        for (const cb of waiting.values()) cb(null);
        waiting.clear();
        worker = null;
      };
    }
    const id = ++wid;
    return new Promise((res) => {
      waiting.set(id, res);
      worker!.postMessage({ id, view, seat, seed: Math.floor(Math.random() * 1e9), budget: 420 });
      setTimeout(() => {
        if (waiting.has(id)) {
          waiting.delete(id);
          res(null);
        }
      }, 12000);
    });
  } catch {
    return Promise.resolve(null);
  }
}

// ── Local (authoritative) match ─────────────────────────────────────────────
export interface HostNet {
  push(seat: number, view: GameState): void;
  label: string;
}

export class LocalMatch implements MatchClient {
  s: GameState;
  meta: MatchMeta;
  me: number;
  curtain: string | null = null;
  thinking: number | null = null;
  private subs = new Set<() => void>();
  private timer: number | null = null;
  private disposed = false;
  private cached: Snapshot | null = null;
  private rnd = makeRng(Math.floor(Math.random() * 1e9));
  net: HostNet | null = null;
  /** Called after every change of state (the battle is saved here). */
  onChange: ((m: LocalMatch) => void) | null = null;

  constructor(meta: MatchMeta, resume?: { state: GameState; me: number }) {
    this.meta = meta;
    if (resume) {
      // Pick the battle up where it was left.
      this.s = resume.state;
      const locals = this.localSeats();
      this.me = locals.includes(resume.me) ? resume.me : (locals[0] ?? 0);
      // At a shared table, hand the device over again before any hand is shown.
      const d = this.s.pending;
      if (locals.length > 1 && d && locals.includes(d.seat)) {
        this.me = d.seat;
        this.curtain = this.meta.seats[d.seat].name;
      }
      return;
    }
    const rules = rulesOf(meta);
    this.s = newGame({
      rules,
      players: meta.seats.map((p) => ({ name: p.name, command: p.command })),
      seed: meta.seed,
    });
    if (meta.foeBonus) {
      for (const p of this.s.seats) if (meta.seats[p.seat].ctl.kind === "ai") p.hand.push(...this.s.draw.splice(0, meta.foeBonus));
    }
    const locals = meta.seats.map((p, i) => (p.ctl.kind === "local" ? i : -1)).filter((i) => i >= 0);
    this.me = locals[0] ?? 0;
    if (locals.length > 1 && this.s.pending && this.s.pending.seat !== this.me && locals.includes(this.s.pending.seat)) this.me = this.s.pending.seat;
  }

  start() {
    this.changed();
  }

  private localSeats() {
    return this.meta.seats.map((p, i) => (p.ctl.kind === "local" ? i : -1)).filter((i) => i >= 0);
  }

  snap(): Snapshot {
    if (!this.cached) {
      const d = this.s.pending;
      this.cached = {
        view: viewFor(this.s, this.me),
        me: this.me,
        meta: this.meta,
        myTurn: !this.curtain && !!d && d.seat === this.me && this.meta.seats[this.me].ctl.kind === "local",
        curtain: this.curtain,
        thinking: this.thinking,
        net: this.net?.label,
      };
    }
    return this.cached;
  }

  subscribe(fn: () => void) {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }

  private emit() {
    this.cached = null;
    for (const f of this.subs) f();
  }

  act(a: Action) {
    const d = this.s.pending;
    if (!d || d.seat !== this.me || this.curtain) return;
    this.applyFor(this.me, a);
  }

  /** Remote seats submit here (host side). */
  remoteAct(seat: number, a: Action) {
    const d = this.s.pending;
    if (!d || d.seat !== seat || this.meta.seats[seat].ctl.kind !== "remote") return;
    this.applyFor(seat, a);
  }

  private applyFor(seat: number, a: Action) {
    try {
      this.s = apply(this.s, seat, a);
    } catch (e) {
      if (!(e instanceof IllegalAction)) console.error(e);
      return;
    }
    this.changed();
  }

  reveal() {
    if (!this.curtain) return;
    this.curtain = null;
    if (this.s.pending) this.me = this.s.pending.seat;
    this.emit();
  }

  /** Called after every state change: route the next decision. */
  private changed() {
    if (this.disposed) return;
    const d = this.s.pending;
    // hot-seat: hand over the device between local humans
    const locals = this.localSeats();
    if (d && locals.length > 1 && locals.includes(d.seat) && d.seat !== this.me) {
      this.curtain = this.meta.seats[d.seat].name;
    }
    this.thinking = d && this.meta.seats[d.seat].ctl.kind !== "local" ? d.seat : null;
    if (this.net) for (let i = 0; i < this.meta.seats.length; i++) if (this.meta.seats[i].ctl.kind === "remote") this.net.push(i, viewFor(this.s, i));
    this.emit();
    try {
      this.onChange?.(this);
    } catch (e) {
      console.warn("could not save the battle", e);
    }
    if (d && this.meta.seats[d.seat].ctl.kind === "ai" && this.s.phase !== "over") this.scheduleAi(d.seat);
  }

  pushAll() {
    if (this.net) for (let i = 0; i < this.meta.seats.length; i++) if (this.meta.seats[i].ctl.kind === "remote") this.net.push(i, viewFor(this.s, i));
  }

  private scheduleAi(seat: number) {
    if (this.timer !== null) clearTimeout(this.timer);
    const ctl = this.meta.seats[seat].ctl as { kind: "ai"; level: Level };
    const d = this.s.pending!;
    const big = d.kind === "turn";
    const last = this.s.log[this.s.log.length - 1];
    const roundJustStarted = !!last && last.type === "roundStart";
    // Let the eye follow: a full turn takes its time, a follow up choice (a
    // target, a hire) a little less, and a table of four moves slower still
    // because three generals may act before you.
    const many = this.meta.seats.length > 2 ? 1.25 : 1;
    const afterOther = !!last && last.seat !== undefined && last.seat !== seat && !roundJustStarted ? 350 : 0;
    const base = (big ? 1500 + Math.random() * 700 : 1050) * many + afterOther;
    const delay = base * PACE_FACTOR[getPace()] + (roundJustStarted ? 1900 : 0);
    const n = this.s.n;
    const started = performance.now();
    const run = async () => {
      const view = viewFor(this.s, seat);
      let a: Action | null = null;
      if (ctl.level === "warlord" && (d.kind === "turn" || d.kind === "extra" || d.kind === "conscript")) a = await warlordAsync(view, seat);
      if (!a) a = chooseAction(view, seat, ctl.level === "warlord" ? "veteran" : ctl.level, this.rnd);
      const wait = Math.max(0, delay - (performance.now() - started));
      this.timer = window.setTimeout(() => {
        if (this.disposed || this.s.n !== n) return;
        this.applyFor(seat, a!);
      }, wait);
    };
    this.timer = window.setTimeout(run, ctl.level === "warlord" ? 0 : Math.min(delay, 200));
  }

  dispose() {
    this.disposed = true;
    if (this.timer !== null) clearTimeout(this.timer);
    this.subs.clear();
  }
}

// ── Remote (guest) match ────────────────────────────────────────────────────
export class RemoteMatch implements MatchClient {
  view: GameState;
  meta: MatchMeta;
  me: number;
  status = "";
  private subs = new Set<() => void>();
  private cached: Snapshot | null = null;
  private sendAct: (a: Action) => void;
  private retry: number | null = null;
  label: string;

  constructor(meta: MatchMeta, me: number, first: GameState, sendAct: (a: Action) => void, label: string) {
    this.meta = meta;
    this.me = me;
    this.view = first;
    this.sendAct = sendAct;
    this.label = label;
  }

  update(v: GameState) {
    if (v.n < this.view.n) return;
    if (this.retry !== null) clearTimeout(this.retry);
    this.retry = null;
    this.view = v;
    this.cached = null;
    for (const f of this.subs) f();
  }

  snap(): Snapshot {
    if (!this.cached) {
      const d = this.view.pending;
      this.cached = {
        view: this.view,
        me: this.me,
        meta: this.meta,
        myTurn: !!d && d.seat === this.me,
        curtain: null,
        thinking: d && d.seat !== this.me ? d.seat : null,
        net: this.label,
      };
    }
    return this.cached;
  }

  subscribe(fn: () => void) {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }

  act(a: Action) {
    const n = this.view.n;
    let tries = 0;
    const send = () => {
      this.sendAct(a);
      if (++tries < 4)
        this.retry = window.setTimeout(() => {
          if (this.view.n === n) send();
        }, 2500);
    };
    send();
  }

  reveal() {}
  dispose() {
    if (this.retry !== null) clearTimeout(this.retry);
    this.subs.clear();
  }
}
