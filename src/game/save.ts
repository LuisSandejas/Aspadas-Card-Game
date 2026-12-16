// A battle in progress, kept in this browser so that a refresh does not lose
// it. The whole game state is saved after every move (it holds every hand, so
// it stays on this device and is never sent anywhere). A mark in
// sessionStorage tells a refresh of the same tab apart from a later visit: a
// refresh drops you straight back into the battle, a later visit offers to
// resume it from the title.
import type { GameState } from "../engine/game";
import type { MatchMeta } from "./match";
import type { HostSave } from "../net/lobby";

/** How the battle was begun, in a form that survives JSON. */
export type SavedCtx =
  | { kind: "campaign"; chapterId: string }
  | { kind: "skirmish"; o: { foe: string; level: "recruit" | "veteran" | "warlord"; format: 2 | 4 } }
  | { kind: "daily" }
  | { kind: "training" }
  | { kind: "hotseat"; o: { format: "1v1" | "coop" | "2v2"; names: string[]; level: "recruit" | "veteran" | "warlord" } }
  | { kind: "online" };

export interface SavedBattle {
  v: 1;
  at: number;
  state: GameState;
  meta: MatchMeta;
  me: number;
  ctx: SavedCtx;
  /** What the battle screen tallies for medals (spies sent, rounds won …). */
  ui?: unknown;
  /** The host of an online table keeps its seats, so its companions can carry on. */
  host?: HostSave;
}

export interface GuestSave {
  code: string;
  token: string;
  seat: number;
}

const KEY = "aspadas.battle.v1";
const LIVE = "aspadas.battle.live";
const GUEST = "aspadas.guest.v1";
/** A battle older than this is not offered again. */
const MAX_AGE = 3 * 864e5;

const store = {
  get(k: string, s: Storage = localStorage) {
    try {
      return s.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string, s: Storage = localStorage) {
    try {
      s.setItem(k, v);
    } catch {
      /* private mode or full: play on without saving */
    }
  },
  del(k: string, s: Storage = localStorage) {
    try {
      s.removeItem(k);
    } catch {
      /* ignore */
    }
  },
};

export function saveBattle(b: Omit<SavedBattle, "v" | "at">) {
  store.set(KEY, JSON.stringify({ v: 1, at: Date.now(), ...b }));
  store.set(LIVE, "1", sessionStorage);
}

export function loadBattle(): SavedBattle | null {
  const raw = store.get(KEY);
  if (!raw) return null;
  try {
    const b = JSON.parse(raw) as SavedBattle;
    if (b.v !== 1 || !b.state?.seats || !b.meta?.seats || Date.now() - b.at > MAX_AGE) throw new Error("stale");
    return b;
  } catch {
    store.del(KEY);
    return null;
  }
}

/** Was this tab in the middle of a battle just before it was reloaded? */
export function wasLive(): boolean {
  return store.get(LIVE, sessionStorage) === "1";
}

export function clearBattle() {
  store.del(KEY);
  store.del(LIVE, sessionStorage);
}

export function saveGuest(g: GuestSave) {
  store.set(GUEST, JSON.stringify(g), sessionStorage);
}

export function loadGuest(): GuestSave | null {
  const raw = store.get(GUEST, sessionStorage);
  if (!raw) return null;
  try {
    const g = JSON.parse(raw) as GuestSave;
    return g.code && g.token ? g : null;
  } catch {
    return null;
  }
}

export function clearGuest() {
  store.del(GUEST, sessionStorage);
}
