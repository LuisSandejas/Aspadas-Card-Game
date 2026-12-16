// ─────────────────────────────────────────────────────────────────────────────
//  RED BIRD DIARIES: the rules engine
//  A pure state machine. The host owns the true state; every player sees a
//  redacted view (viewFor). Every move is checked here, so the UI never has to
//  be trusted.
// ─────────────────────────────────────────────────────────────────────────────
import { COLOUR, DEFS, type Colour, type DeckMode, bankable, deckKeys, isFree, isTutor, placeColours } from "./cards";
import { HALLS, HALL_IDS, type HallId, TUNE } from "./halls";

export const HAND_MAX = 7;
export const PLAYS = 3;

export interface Rules {
  deck: DeckMode;
  /** Halls (power-ups) on or off. */
  halls: boolean;
}
export const DEFAULT_RULES: Rules = { deck: "classic", halls: false };

export interface Group {
  id: string;
  colour: Colour;
  cards: string[];
  distinction?: string;
  deans?: string;
  /** No Mercy: a Study Pod, +2 cr on any group. */
  pod?: string;
  /** Hall VIII: guarded while its owner's turn count equals this. */
  guard?: number;
  /** Hall VIII: the player who last saw this group complete. */
  doneBy?: number;
}

export interface Player {
  id: string;
  name: string;
  bot?: boolean;
  hand: string[];
  transcript: string[];
  groups: Group[];
  /** Turns this player has begun. */
  turns?: number;
  /** Halls: the one joined (null while choosing), and the three on offer. */
  hall?: HallId | null;
  offer?: HallId[];
  /** Halls: the turn count from which an active power may be used again. */
  ready?: number;
  /** Hall III: the group under the seal. */
  seal?: string | null;
  /** Hall V: whose hand this player is looking at, and on which of their turns. */
  peek?: { target: number; turn: number } | null;
  /** Hall V: peeks taken this game. */
  peeks?: number;
  /** Colours this player has ever completed. */
  finished?: Colour[];
  /** Hall V: this turn's draw, held back while they choose to draw or peek. */
  held?: number;
  /** Hall V: has already taken a card from this turn's peek. */
  took?: boolean;
}

/** No Mercy: a debt chip, owed by `from` to `to`, settled from the hand on `from`'s next turn. */
export interface Debt {
  from: number;
  to: number;
  amount: number;
}

export type Hit =
  | { kind: "pay"; from: number; to: number; amount: number; source: string; label: string; rent?: boolean }
  | { kind: "transfer"; from: number; to: number; groupId: string; source: string }
  | { kind: "snipe"; from: number; to: number; cardId: string; source: string; any?: boolean }
  | { kind: "swap"; from: number; to: number; mine: string; theirs: string; source: string }
  | { kind: "claw"; from: number; to: number; picks: string[]; source: string }
  | { kind: "raid"; from: number; to: number; source: string };

export type Pending =
  | { kind: "turn"; p: number }
  | { kind: "appeal"; p: number; hit: Hit; appeals: number }
  | { kind: "pay"; p: number; to: number; amount: number; label: string }
  | { kind: "settle"; p: number; to: number; amount: number }
  | { kind: "place"; p: number; card: string; options: Colour[] }
  | { kind: "discard"; p: number; count: number };

export type Action =
  | { type: "bank"; card: string }
  | { type: "place"; card: string; colour: Colour }
  | { type: "move"; card: string; colour: Colour }
  | { type: "transfer"; card: string; target: number; groupId: string }
  | { type: "snipe"; card: string; target: number; cardId: string }
  | { type: "priority"; card: string; target: number; cardId: string }
  | { type: "adddrop"; card: string; target: number; mine: string; theirs: string }
  | { type: "fine"; card: string; target: number }
  | { type: "typhoon"; card: string }
  | { type: "allnighter"; card: string }
  | { type: "distinction"; card: string; groupId: string }
  | { type: "deans"; card: string; groupId: string }
  | { type: "pod"; card: string; groupId: string }
  | { type: "clawback"; card: string; target: number; picks: string[] }
  | { type: "raid"; card: string; target: number }
  | { type: "oh"; card: string; groupId: string; surges: string[]; target?: number }
  | { type: "end" }
  | { type: "appeal"; card: string }
  | { type: "accept" }
  | { type: "pay"; cards: string[] }
  | { type: "settle"; cards: string[] }
  | { type: "receive"; colour: Colour }
  | { type: "discard"; cards: string[] }
  | { type: "hall"; hall: HallId }
  | { type: "seal"; groupId: string }
  | { type: "peek"; target: number }
  | { type: "take"; card: string }
  | { type: "draw" };

/** Played instead of a card id, an appeal from the Hall VII token. */
export const TOKEN = "hall";

/** What happened, for the log and for the table's animations. */
export interface GameEvent {
  n: number;
  t:
    | "start"
    | "turn"
    | "draw"
    | "bank"
    | "place"
    | "move"
    | "action"
    | "oh"
    | "appeal"
    | "cancel"
    | "pay"
    | "nopay"
    | "transfer"
    | "snipe"
    | "swap"
    | "receive"
    | "honour"
    | "discard"
    | "shuffle"
    | "graduate"
    | "hall"
    | "seal"
    | "block"
    | "peek"
    | "debt"
    | "settle"
    | "claw"
    | "raid"
    | "admin";
  p?: number;
  to?: number;
  key?: string;
  keys?: string[];
  amount?: number;
  hall?: HallId;
  text: string;
}

export interface GameState {
  players: Player[];
  /** Card id → card key. In a view, only the cards that player may see. */
  deck: Record<string, string>;
  draw: string[];
  discard: string[];
  turn: number;
  plays: number;
  pending: Pending | null;
  hits: Hit[];
  /** Cards waiting for their receiver to choose a colour. */
  placing: { p: number; card: string }[];
  phase: "pick" | "play" | "over";
  winner: number | null;
  log: GameEvent[];
  n: number;
  rng: number;
  rules: Rules;
  /** No Mercy debt chips. */
  debts: Debt[];
  /** No Mercy: the turn player still has chips to settle before playing. */
  settling?: boolean;
  /** Hall IV: the turn player has charged their first fee. */
  ohUsed?: boolean;
  /** A new id for each game, so a rematch is never taken for an old state. */
  gid?: string;
  /** In a view: how many cards are in the draw pile. */
  drawCount?: number;
}

export class IllegalAction extends Error {}
const fail = (m: string): never => {
  throw new IllegalAction(m);
};

// ── helpers ────────────────────────────────────────────────────────────────
export const keyOf = (s: GameState, id: string) => s.deck[id];
export const defOf = (s: GameState, id: string) => DEFS[s.deck[id]];
export const valueOf = (s: GameState, id: string) => DEFS[s.deck[id]]?.value ?? 0;
export const hallOf = (s: GameState, p: number): HallId | null => (s.rules?.halls ? (s.players[p]?.hall ?? null) : null);
export const has = (s: GameState, p: number, h: HallId) => hallOf(s, p) === h;
export const turnsOf = (s: GameState, p: number) => s.players[p].turns ?? 0;
/** Is this player's active hall power ready (Hall III seal, V peek, VII token)? */
export const powerReady = (s: GameState, p: number) => turnsOf(s, p) >= (s.players[p].ready ?? 0);

export function playsFor(s: GameState, p: number): number {
  if (has(s, p, "h1")) return TUNE.h1Plays;
  return has(s, p, "h2") && turnsOf(s, p) >= TUNE.h2From ? TUNE.h2Plays : PLAYS;
}
/** Plays left for the turn player. */
export const playsLeft = (s: GameState) => playsFor(s, s.turn) - s.plays;
export function handMax(s: GameState, p: number): number {
  if (has(s, p, "h1")) return TUNE.h1HandMax;
  if (has(s, p, "h2")) return TUNE.h2HandMax;
  return HAND_MAX;
}
function drawFor(s: GameState, p: number): number {
  const t = turnsOf(s, p);
  if (has(s, p, "h1")) return t <= TUNE.h1Skip ? 0 : TUNE.h1Draw;
  if (has(s, p, "h2")) return t <= TUNE.h2Skip ? 0 : TUNE.h2Draw;
  return 2;
}

/** Cards that count toward the group: a Free Elective alone counts for nothing,
 *  and in No Mercy a group counts at most one Free Elective. */
export function validCount(s: GameState, g: Group): number {
  const real = g.cards.filter((c) => !isFree(s.deck[c])).length;
  if (!real) return 0;
  const free = g.cards.length - real;
  return real + (s.rules?.deck === "nomercy" ? Math.min(1, free) : free);
}
export const isComplete = (s: GameState, g: Group) => validCount(s, g) >= COLOUR[g.colour].need;

export function fee(s: GameState, g: Group): number {
  const n = Math.min(validCount(s, g), COLOUR[g.colour].need);
  if (n <= 0) return 0;
  return COLOUR[g.colour].ladder[n - 1] + (g.distinction ? 3 : 0) + (g.deans ? 4 : 0) + (g.pod ? 2 : 0);
}

/** Colours in which this player holds a completed group (duplicates count once). */
export function completedColours(s: GameState, p: number): Colour[] {
  const set = new Set<Colour>();
  for (const g of s.players[p].groups) if (isComplete(s, g)) set.add(g.colour);
  return [...set];
}

export const findGroup = (pl: Player, gid: string) => pl.groups.find((g) => g.id === gid);
export function groupOfCard(pl: Player, card: string): Group | undefined {
  return pl.groups.find((g) => g.cards.includes(card));
}
export function groupOfBonus(pl: Player, card: string): Group | undefined {
  return pl.groups.find((g) => g.distinction === card || g.deans === card || g.pod === card);
}

/** Everything on the table this player could hand over, and its worth. */
export function payables(s: GameState, p: number): string[] {
  const pl = s.players[p];
  const out = [...pl.transcript];
  for (const g of pl.groups) {
    for (const c of g.cards) if (!isFree(s.deck[c])) out.push(c);
    if (g.deans) out.push(g.deans);
    if (g.distinction && !g.deans) out.push(g.distinction);
    if (g.pod) out.push(g.pod);
  }
  return out;
}
export const tableWorth = (s: GameState, p: number) => payables(s, p).reduce((a, c) => a + valueOf(s, c), 0);
/** No Mercy: hand cards that may settle a debt (a Free Elective may not). */
export const settleables = (s: GameState, p: number) => s.players[p].hand.filter((c) => s.deck[c] && !isFree(s.deck[c]));
export const debtsOf = (s: GameState, p: number) => (s.debts ?? []).filter((d) => d.from === p);

/** Hall VIII: is this group guarded right now? */
export const guarded = (s: GameState, owner: number, g: Group | undefined) => !!g && g.guard !== undefined && has(s, owner, "h8") && g.guard === turnsOf(s, owner) && isComplete(s, g);
/** Is this hit stopped by the target's Hall VIII guard? */
export function guardBlocks(s: GameState, h: Hit): boolean {
  const t = s.players[h.to];
  if (h.kind === "transfer") return guarded(s, h.to, findGroup(t, h.groupId));
  if (h.kind === "snipe") return guarded(s, h.to, groupOfCard(t, h.cardId));
  if (h.kind === "swap") return guarded(s, h.to, groupOfCard(t, h.theirs));
  return false;
}
/** Hall V: may this player still take a card from the hand they peeked at? */
export const canTake = (s: GameState, p: number) => {
  const pl = s.players[p];
  return has(s, p, "h5") && !!pl.peek && pl.peek.turn === turnsOf(s, p) && s.turn === p && !pl.took && s.players[pl.peek.target]?.hand.length > 0;
};

/** Is this hit stopped by the target's Hall III seal? */
export function sealBlocks(s: GameState, h: Hit): boolean {
  const t = s.players[h.to];
  if (!has(s, h.to, "h3") || !t.seal) return false;
  if (h.kind === "transfer") return h.groupId === t.seal;
  if (h.kind === "snipe") return groupOfCard(t, h.cardId)?.id === t.seal;
  if (h.kind === "swap") return groupOfCard(t, h.theirs)?.id === t.seal;
  return false;
}

function nextRand(s: GameState): number {
  // mulberry32
  let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle<T>(s: GameState, a: T[]) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand(s) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
}

let gidN = 0;
const newGid = (s: GameState) => `g${s.n}_${++gidN}_${Math.floor(nextRand(s) * 1e6)}`;

function log(s: GameState, e: Omit<GameEvent, "n">) {
  s.n++;
  s.log.push({ ...e, n: s.n });
  if (s.log.length > 220) s.log.splice(0, s.log.length - 160);
}
const nm = (s: GameState, p: number) => s.players[p].name;
const cn = (s: GameState, id: string) => DEFS[s.deck[id]]?.name ?? "a card";

// ── setup ──────────────────────────────────────────────────────────────────
export interface NewGameOpts {
  players: { id: string; name: string; bot?: boolean }[];
  seed?: number;
  first?: number;
  rules?: Partial<Rules>;
  /** Halls already chosen (for tests and the simulation); skips the choosing. */
  halls?: (HallId | null)[];
}

export function newGame(o: NewGameOpts): GameState {
  if (o.players.length < 2 || o.players.length > 5) fail("2 to 5 players");
  const rules: Rules = { ...DEFAULT_RULES, ...(o.rules ?? {}) };
  if (o.halls) rules.halls = true;
  const s: GameState = {
    players: o.players.map((p) => ({ id: p.id, name: p.name, bot: p.bot, hand: [], transcript: [], groups: [], turns: 0 })),
    deck: {},
    draw: [],
    discard: [],
    turn: 0,
    plays: 0,
    pending: null,
    hits: [],
    placing: [],
    phase: "play",
    winner: null,
    log: [],
    n: 0,
    rng: (o.seed ?? Math.floor(Math.random() * 2 ** 31)) | 0,
    rules,
    debts: [],
  };
  s.gid = `G${Math.floor(nextRand(s) * 1e9).toString(36)}`;
  deckKeys(rules.deck).forEach((k, i) => (s.deck[`c${i}`] = k));
  s.draw = Object.keys(s.deck);
  shuffle(s, s.draw);
  for (let r = 0; r < 5; r++) for (const p of s.players) p.hand.push(s.draw.shift()!);
  s.turn = o.first ?? Math.floor(nextRand(s) * s.players.length);
  log(s, { t: "start", p: s.turn, text: `The term begins${rules.deck === "nomercy" ? " with No Mercy" : ""}. ${nm(s, s.turn)} goes first.` });
  if (rules.halls) {
    if (o.halls) {
      s.players.forEach((p, i) => (p.hall = o.halls![i] ?? null));
      return startPlay(s);
    }
    // Three halls on offer to each player, spread so friends rarely share one.
    let bag: HallId[] = [];
    for (const p of s.players) {
      const offer: HallId[] = [];
      while (offer.length < 3) {
        if (!bag.length) {
          bag = HALL_IDS.filter((h) => !offer.includes(h));
          shuffle(s, bag);
        }
        const h = bag.shift()!;
        if (!offer.includes(h)) offer.push(h);
      }
      p.offer = offer;
      p.hall = null;
    }
    s.phase = "pick";
    return s;
  }
  beginTurn(s);
  return s;
}

function startPlay(s: GameState): GameState {
  s.phase = "play";
  for (const [i, p] of s.players.entries()) {
    p.offer = undefined;
    p.ready = p.hall === "h7" ? TUNE.h7Start : 0;
    p.seal = null;
    if (p.hall) log(s, { t: "hall", p: i, hall: p.hall, text: `${p.name} joins ${HALLS[p.hall].name}: ${HALLS[p.hall].title}.` });
  }
  beginTurn(s);
  return s;
}

/** Fill in what an older saved game lacks, so it still plays. */
export function upgrade(s: GameState): GameState {
  if (!s.rules) s.rules = { ...DEFAULT_RULES };
  if (!s.debts) s.debts = [];
  for (const p of s.players) if (p.turns === undefined) p.turns = 0;
  return s;
}

function drawCards(s: GameState, p: number, k: number) {
  let got = 0;
  for (let i = 0; i < k; i++) {
    if (!s.draw.length && s.discard.length) {
      s.draw = s.discard.splice(0);
      shuffle(s, s.draw);
      log(s, { t: "shuffle", text: "The discard pile is shuffled into a new draw pile." });
    }
    const c = s.draw.shift();
    if (!c) break;
    s.players[p].hand.push(c);
    got++;
  }
  log(s, { t: "draw", p, amount: got, text: `${nm(s, p)} draws ${got} card${got === 1 ? "" : "s"}.` });
}

function beginTurn(s: GameState) {
  s.plays = 0;
  s.ohUsed = false;
  const p = s.turn;
  const pl = s.players[p];
  pl.turns = (pl.turns ?? 0) + 1;
  pl.peek = null;
  log(s, { t: "turn", p, text: `${nm(s, p)}'s turn.` });
  pl.took = false;
  const n = pl.hand.length === 0 ? 5 : drawFor(s, p);
  // Hall V: with the power ready, the draw waits while they choose to draw or peek and take.
  const owes = s.rules.deck === "nomercy" && (s.debts ?? []).some((d) => d.from === p);
  if (has(s, p, "h5") && powerReady(s, p) && pl.hand.length > 0 && !owes && s.players.some((o, i) => i !== p && o.hand.length > 0)) pl.held = n;
  else drawCards(s, p, n);
  s.settling = s.rules.deck === "nomercy";
  advance(s);
}

// ── the course area ────────────────────────────────────────────────────────
function addToArea(s: GameState, p: number, card: string, colour: Colour) {
  const pl = s.players[p];
  const open = pl.groups.filter((g) => g.colour === colour && !isComplete(s, g)).sort((a, b) => b.cards.length - a.cards.length);
  if (open.length) open[0].cards.push(card);
  else pl.groups.push({ id: newGid(s), colour, cards: [card] });
  normalize(s, p);
}

function removeFromArea(s: GameState, p: number, card: string): boolean {
  const pl = s.players[p];
  const g = groupOfCard(pl, card);
  if (g) {
    g.cards = g.cards.filter((c) => c !== card);
    normalize(s, p);
    return true;
  }
  const b = groupOfBonus(pl, card);
  if (b) {
    if (b.distinction === card) b.distinction = undefined;
    if (b.deans === card) b.deans = undefined;
    if (b.pod === card) b.pod = undefined;
    normalize(s, p);
    return true;
  }
  return false;
}

/** Keep the area honest after any change: unfinished groups of one colour
 *  are merged into each other (so a group that lost a card is refilled from a
 *  spare group of the same colour), and honours stay only on completed groups. */
function normalize(s: GameState, p: number) {
  const pl = s.players[p];
  for (const colour of new Set(pl.groups.map((g) => g.colour))) {
    for (;;) {
      const open = pl.groups.filter((g) => g.colour === colour && g.cards.length > 0 && !isComplete(s, g)).sort((a, b) => b.cards.length - a.cards.length);
      if (open.length < 2) break;
      const into = open[0];
      const from = open[open.length - 1];
      // Move a real course first, so a Free Elective is never stranded alone.
      const card = from.cards.find((c) => !isFree(s.deck[c])) ?? from.cards[0];
      from.cards = from.cards.filter((c) => c !== card);
      into.cards.push(card);
      if (from.distinction && !into.distinction) (into.distinction = from.distinction), (from.distinction = undefined);
      if (from.deans && !into.deans) (into.deans = from.deans), (from.deans = undefined);
      if (from.pod && !into.pod && from.cards.length === 0) (into.pod = from.pod), (from.pod = undefined);
    }
  }
  for (const g of pl.groups) {
    const ok = isComplete(s, g) && COLOUR[g.colour].honours;
    if (!ok || !g.distinction) {
      if (g.deans) {
        pl.transcript.push(g.deans);
        g.deans = undefined;
      }
    }
    if (!ok && g.distinction) {
      pl.transcript.push(g.distinction);
      g.distinction = undefined;
    }
    if (g.pod && g.cards.length === 0) {
      pl.transcript.push(g.pod);
      g.pod = undefined;
    }
  }
  pl.groups = pl.groups.filter((g) => g.cards.length > 0);
  if (pl.seal && !pl.groups.some((g) => g.id === pl.seal)) pl.seal = null;
}

// ── flow ───────────────────────────────────────────────────────────────────
function checkGraduation(s: GameState): boolean {
  if (s.phase === "over") return true;
  const N = s.players.length;
  for (let i = 0; i < N; i++) {
    const p = (s.turn + i) % N;
    if (completedColours(s, p).length >= 3) {
      s.phase = "over";
      s.winner = p;
      s.pending = null;
      log(s, { t: "graduate", p, text: `${nm(s, p)} has three completed course groups and GRADUATES!` });
      return true;
    }
  }
  return false;
}

/** Hall VIII: the first completion of each colour draws cards. */
function checkFirsts(s: GameState) {
  for (const [i, pl] of s.players.entries()) {
    const done = completedColours(s, i);
    const seen = (pl.finished ??= []);
    for (const c of done) if (!seen.includes(c)) seen.push(c);
    // Hall VIII: a group that has just become complete in this player's area is guarded until their next turn.
    for (const g of pl.groups) {
      if (!isComplete(s, g)) {
        g.doneBy = undefined;
        continue;
      }
      if (g.doneBy === i) continue;
      g.doneBy = i;
      if (has(s, i, "h8")) {
        g.guard = turnsOf(s, i);
        log(s, { t: "hall", p: i, hall: "h8", text: `High Table! ${pl.name}'s ${COLOUR[g.colour].short} group is guarded until their next turn.` });
      }
    }
  }
}

const hasAppealCard = (s: GameState, p: number) => s.players[p].hand.some((c) => s.deck[c] === "A_appeal");
/** Hall VII: may this player answer this hit with the token? */
export const tokenReady = (s: GameState, p: number, h: Hit) => has(s, p, "h7") && h.to === p && powerReady(s, p) && (!TUNE.h7PayOnly || h.kind === "pay");
export const canAppeal = (s: GameState, p: number, h: Hit) => hasAppealCard(s, p) || tokenReady(s, p, h);

/** Resolve whatever can resolve without a decision, then stop at the next one. */
function advance(s: GameState) {
  let guard = 0;
  while (s.phase === "play") {
    if (++guard > 1000) throw new Error("engine loop guard");
    if (checkGraduation(s)) return;
    if (s.pending && s.pending.kind !== "turn") return;
    checkFirsts(s);
    if (s.placing.length) {
      const { p, card } = s.placing[0];
      const options = placeColours(s.deck[card]);
      if (options.length === 1) {
        s.placing.shift();
        addToArea(s, p, card, options[0]);
        log(s, { t: "receive", p, key: s.deck[card], text: `${cn(s, card)} joins ${nm(s, p)}'s ${COLOUR[options[0]].short}.` });
        continue;
      }
      s.pending = { kind: "place", p, card, options };
      return;
    }
    if (s.hits.length) {
      const hit = s.hits[0];
      if (!hitStillValid(s, hit)) {
        s.hits.shift();
        continue;
      }
      if (guardBlocks(s, hit)) {
        s.hits.shift();
        log(s, { t: "block", p: hit.to, to: hit.from, hall: "h8", text: `High Table! ${nm(s, hit.to)}'s new group is guarded until their next turn.` });
        continue;
      }
      if (sealBlocks(s, hit)) {
        s.hits.shift();
        const t = s.players[hit.to];
        t.seal = null;
        t.ready = turnsOf(s, hit.to) + TUNE.h3Recharge;
        log(s, { t: "block", p: hit.to, to: hit.from, hall: "h3", text: `The Warden's Seal holds! ${nm(s, hit.from)} cannot take from ${t.name}'s group. The seal breaks.` });
        continue;
      }
      if (canAppeal(s, hit.to, hit)) {
        s.pending = { kind: "appeal", p: hit.to, hit, appeals: 0 };
        return;
      }
      s.hits.shift();
      resolveHit(s, hit);
      continue;
    }
    // No Mercy: debts are settled at the start of the debtor's turn, before any play.
    if (s.settling) {
      const debt = (s.debts ?? []).find((d) => d.from === s.turn);
      if (debt) {
        if (settleables(s, s.turn).length === 0) {
          s.debts.splice(s.debts.indexOf(debt), 1);
          log(s, { t: "settle", p: s.turn, to: debt.to, amount: 0, text: `${nm(s, s.turn)} has nothing in hand to settle a debt chip with. It is torn up.` });
          continue;
        }
        s.pending = { kind: "settle", p: s.turn, to: debt.to, amount: debt.amount };
        return;
      }
      s.settling = false;
    }
    // Back to the player whose turn it is.
    s.pending = { kind: "turn", p: s.turn };
    return;
  }
}

function hitStillValid(s: GameState, h: Hit): boolean {
  const t = s.players[h.to];
  if (h.kind === "transfer") {
    const g = findGroup(t, h.groupId);
    return !!g && isComplete(s, g);
  }
  if (h.kind === "snipe") {
    const g = groupOfCard(t, h.cardId);
    return !!g && (!!h.any || !isComplete(s, g));
  }
  if (h.kind === "swap") {
    const g1 = groupOfCard(t, h.theirs);
    const g2 = groupOfCard(s.players[h.from], h.mine);
    return !!g1 && !isComplete(s, g1) && !!g2 && !isComplete(s, g2);
  }
  if (h.kind === "claw") return h.picks.some((c) => t.transcript.includes(c));
  if (h.kind === "raid") return t.hand.length > 0;
  return true;
}

/** What this player is charged, after their hall: Hall VI pays half of any rent, rounded up. */
function charged(s: GameState, p: number, amount: number, rent = false) {
  return has(s, p, "h6") && rent ? Math.ceil(amount / 2) : amount;
}
function addDebt(s: GameState, from: number, to: number, amount: number) {
  if (amount <= 0) return;
  s.debts.push({ from, to, amount });
  log(s, { t: "debt", p: from, to, amount, text: `${nm(s, from)} cannot cover it and hands ${nm(s, to)} a debt chip for ${amount} cr.` });
}

function resolveHit(s: GameState, h: Hit) {
  const A = s.players[h.from];
  const T = s.players[h.to];
  switch (h.kind) {
    case "pay": {
      const amount = charged(s, h.to, h.amount, !!h.rent);
      if (amount <= 0) {
        if (h.amount > 0) log(s, { t: "nopay", p: h.to, to: h.from, hall: "h6", text: `${T.name}'s bursary covers it: nothing to pay.` });
        return;
      }
      if (tableWorth(s, h.to) <= 0) {
        if (s.rules.deck === "nomercy") return addDebt(s, h.to, h.from, amount);
        log(s, { t: "nopay", p: h.to, to: h.from, text: `${T.name} has nothing on the table, and pays nothing.` });
        return;
      }
      s.pending = { kind: "pay", p: h.to, to: h.from, amount, label: h.label };
      return;
    }
    case "transfer": {
      const g = findGroup(T, h.groupId)!;
      T.groups = T.groups.filter((x) => x !== g);
      g.id = newGid(s);
      A.groups.push(g);
      normalize(s, h.to);
      normalize(s, h.from);
      log(s, { t: "transfer", p: h.from, to: h.to, keys: g.cards.map((c) => s.deck[c]), text: `Credit Transfer! ${A.name} takes ${T.name}'s completed ${COLOUR[g.colour].short} group.` });
      return;
    }
    case "snipe": {
      removeFromArea(s, h.to, h.cardId);
      log(s, { t: "snipe", p: h.from, to: h.to, key: s.deck[h.cardId], text: `${A.name} ${h.any ? "takes" : "snipes"} ${cn(s, h.cardId)} from ${T.name}.` });
      s.placing.push({ p: h.from, card: h.cardId });
      return;
    }
    case "swap": {
      removeFromArea(s, h.to, h.theirs);
      removeFromArea(s, h.from, h.mine);
      log(s, { t: "swap", p: h.from, to: h.to, keys: [s.deck[h.mine], s.deck[h.theirs]], text: `Add/Drop: ${A.name} swaps ${cn(s, h.mine)} for ${T.name}'s ${cn(s, h.theirs)}.` });
      s.placing.push({ p: h.from, card: h.theirs }, { p: h.to, card: h.mine });
      return;
    }
    case "claw": {
      const got = h.picks.filter((c) => T.transcript.includes(c));
      T.transcript = T.transcript.filter((c) => !got.includes(c));
      A.transcript.push(...got);
      const total = got.reduce((a, c) => a + valueOf(s, c), 0);
      log(s, { t: "claw", p: h.from, to: h.to, keys: got.map((c) => s.deck[c]), amount: total, text: `Bursary Clawback: ${A.name} takes ${total} cr from ${T.name}'s bank.` });
      return;
    }
    case "raid": {
      const got = T.hand.splice(0);
      A.hand.push(...got);
      log(s, { t: "raid", p: h.from, to: h.to, amount: got.length, text: `Locker Raid! ${A.name} empties ${T.name}'s locker: ${got.length} card${got.length === 1 ? "" : "s"}.` });
      return;
    }
  }
}

function endTurn(s: GameState) {
  s.turn = (s.turn + 1) % s.players.length;
  s.pending = null;
  beginTurn(s);
}

// ── validation helpers for plays ───────────────────────────────────────────
function takeFromHand(s: GameState, p: number, card: string) {
  const pl = s.players[p];
  const i = pl.hand.indexOf(card);
  if (i < 0) fail("that card is not in your hand");
  pl.hand.splice(i, 1);
}
function needPlays(s: GameState, n: number) {
  if (s.plays + n > playsFor(s, s.turn)) fail(n > 1 ? `that needs ${n} plays` : "no plays left this turn");
}
function expectKey(s: GameState, p: number, card: string, pred: (k: string) => boolean, what: string) {
  if (!s.players[p].hand.includes(card)) fail("that card is not in your hand");
  if (!pred(s.deck[card])) fail(`that is not ${what}`);
}
function otherPlayer(s: GameState, p: number, t: number) {
  if (!Number.isInteger(t) || t < 0 || t >= s.players.length || t === p) fail("choose another player");
}
const othersInOrder = (s: GameState, p: number) => {
  const N = s.players.length;
  return Array.from({ length: N - 1 }, (_, i) => (p + 1 + i) % N);
};
const noMercy = (s: GameState) => s.rules?.deck === "nomercy";

// ── apply ──────────────────────────────────────────────────────────────────
export function cloneState(s: GameState): GameState {
  return structuredCloneSafe(s);
}
function structuredCloneSafe<T>(x: T): T {
  return JSON.parse(JSON.stringify(x));
}

/** Apply an action for player `p`; returns a new state. */
export function apply(state: GameState, p: number, a: Action): GameState {
  const s = cloneState(state);
  applyMut(s, p, a);
  return s;
}

/** Who still has a decision to make. While halls are chosen, that may be several players. */
export function waitingOn(s: GameState): number[] {
  if (s.phase === "pick") return s.players.map((p, i) => (p.hall ? -1 : i)).filter((i) => i >= 0);
  if (s.phase === "play" && s.pending) return [s.pending.p];
  return [];
}

export function applyMut(s: GameState, p: number, a: Action): void {
  if (!a || typeof a !== "object") fail("that cannot be done now");
  if (s.phase === "pick") {
    if (a.type !== "hall") fail("choose your hall first");
    const pl = s.players[p];
    if (!pl) fail("no such player");
    if (pl.hall) fail("you have already chosen");
    const ha = a as { type: "hall"; hall: HallId };
    if (!pl.offer?.includes(ha.hall)) fail("that hall is not on offer");
    pl.hall = ha.hall;
    s.n++; // let every view see that something changed
    if (s.players.every((x) => x.hall)) startPlay(s);
    return;
  }
  if (s.phase !== "play") fail("the game is over");
  const d = s.pending;
  if (!d) fail("nothing to decide");
  if (d!.p !== p) fail("it is not your decision");
  const me = s.players[p];
  switch (d!.kind) {
    case "turn":
      return turnAction(s, p, a);

    case "appeal": {
      const hit = d!.hit;
      if (a.type === "appeal") {
        const viaToken = a.card === TOKEN;
        if (viaToken) {
          if (!tokenReady(s, p, hit)) fail("your Student Union token is not ready");
          me.ready = turnsOf(s, p) + TUNE.h7Recharge;
        } else {
          expectKey(s, p, a.card, (k) => k === "A_appeal", "an Academic Appeal");
          takeFromHand(s, p, a.card);
          s.discard.push(a.card);
        }
        const appeals = d!.appeals + 1;
        log(s, {
          t: "appeal",
          p,
          key: viaToken ? undefined : "A_appeal",
          hall: viaToken ? "h7" : undefined,
          text: viaToken ? `${me.name} calls on the Student Union to appeal!` : `${me.name} plays an Academic Appeal!${appeals > 1 ? " The appeal is appealed." : ""}`,
        });
        const next = appeals % 2 === 1 ? hit.from : hit.to;
        if (canAppeal(s, next, hit)) {
          s.pending = { kind: "appeal", p: next, hit, appeals };
          return;
        }
        return finishAppeal(s, hit, appeals);
      }
      if (a.type === "accept") return finishAppeal(s, hit, d!.appeals);
      return fail("play an Academic Appeal, or accept");
    }

    case "pay": {
      if (a.type !== "pay") fail("choose what to pay");
      const pa = a as { type: "pay"; cards: string[] };
      const all = payables(s, p);
      const pick = [...new Set(pa.cards ?? [])];
      for (const c of pick) if (!all.includes(c)) fail("you cannot pay with that card");
      const total = pick.reduce((x, c) => x + valueOf(s, c), 0);
      const worth = all.reduce((x, c) => x + valueOf(s, c), 0);
      if (total < d!.amount) {
        if (total < worth || pick.length < all.length) fail(`you owe ${d!.amount} cr; give at least that much, or everything you have`);
      } else {
        const smallest = Math.min(...pick.map((c) => valueOf(s, c)));
        if (total - smallest >= d!.amount) fail("that is more than you need to give");
      }
      const creditor = s.players[d!.to];
      const keys: string[] = [];
      // Remove first, so honours fall to the right transcript before we hand things over.
      const toTranscript: string[] = [];
      const toArea: string[] = [];
      for (const c of pick) {
        keys.push(s.deck[c]);
        if (me.transcript.includes(c)) {
          me.transcript = me.transcript.filter((x) => x !== c);
          toTranscript.push(c);
        } else if (groupOfBonus(me, c)) {
          removeFromArea(s, p, c);
          toTranscript.push(c);
        } else {
          removeFromArea(s, p, c);
          toArea.push(c);
        }
      }
      // A course card's removal can drop honours into the debtor's transcript; that is theirs to keep.
      creditor.transcript.push(...toTranscript);
      for (const c of toArea) s.placing.push({ p: d!.to, card: c });
      log(s, { t: "pay", p, to: d!.to, amount: total, keys, text: total ? `${me.name} pays ${creditor.name} ${total} cr (${d!.label}).` : `${me.name} has nothing to give.` });
      const short = d!.amount - total;
      const to = d!.to;
      s.pending = null;
      if (noMercy(s) && short > 0) addDebt(s, p, to, short);
      return advance(s);
    }

    case "settle": {
      if (a.type !== "settle") fail("choose cards from your hand to settle the debt");
      const sa = a as { type: "settle"; cards: string[] };
      const all = settleables(s, p);
      const pick = [...new Set(sa.cards ?? [])];
      for (const c of pick) if (!all.includes(c)) fail(isFree(s.deck[c] ?? "") ? "a Free Elective cannot settle a debt" : "you cannot settle with that card");
      const total = pick.reduce((x, c) => x + valueOf(s, c), 0);
      const worth = all.reduce((x, c) => x + valueOf(s, c), 0);
      if (total < d!.amount) {
        if (total < worth || pick.length < all.length) fail(`you owe ${d!.amount} cr; hand over at least that much, or everything you can`);
      } else {
        const smallest = Math.min(...pick.map((c) => valueOf(s, c)));
        if (total - smallest >= d!.amount) fail("that is more than you need to give");
      }
      const to = d!.to;
      const creditor = s.players[to];
      const i = s.debts.findIndex((x) => x.from === p && x.to === to);
      if (i >= 0) s.debts.splice(i, 1);
      for (const c of pick) takeFromHand(s, p, c);
      // The creditor plays them at once: courses join their area, the rest is banked.
      for (const c of pick) {
        const k = DEFS[s.deck[c]].kind;
        if (k === "course" || k === "cross") s.placing.push({ p: to, card: c });
        else creditor.transcript.push(c);
      }
      log(s, { t: "settle", p, to, amount: total, keys: pick.map((c) => s.deck[c]), text: `${me.name} settles a debt chip: ${pick.length} card${pick.length === 1 ? "" : "s"} (${total} cr) from hand to ${creditor.name}.` });
      s.pending = null;
      return advance(s);
    }

    case "place": {
      if (a.type !== "receive") fail("choose a colour for the card");
      const ra = a as { type: "receive"; colour: Colour };
      if (!d!.options.includes(ra.colour)) fail("that card cannot go there");
      s.placing.shift();
      addToArea(s, p, d!.card, ra.colour);
      log(s, { t: "receive", p, key: s.deck[d!.card], text: `${cn(s, d!.card)} joins ${me.name}'s ${COLOUR[ra.colour].short}.` });
      s.pending = null;
      return advance(s);
    }

    case "discard": {
      if (a.type !== "discard") fail("choose cards to discard");
      const da = a as { type: "discard"; cards: string[] };
      const pick = [...new Set(da.cards ?? [])];
      if (pick.length !== d!.count) fail(`discard exactly ${d!.count}`);
      for (const c of pick) takeFromHand(s, p, c);
      s.discard.push(...pick);
      log(s, { t: "discard", p, keys: pick.map((c) => s.deck[c]), text: `${me.name} discards ${pick.length} card${pick.length === 1 ? "" : "s"}.` });
      return endTurn(s);
    }
  }
}

function finishAppeal(s: GameState, hit: Hit, appeals: number) {
  s.pending = null;
  s.hits.shift();
  if (appeals % 2 === 1) {
    log(s, { t: "cancel", p: hit.to, to: hit.from, text: `Appeal upheld: ${s.players[hit.to].name} is spared.` });
  } else {
    resolveHit(s, hit);
  }
  advance(s);
}

function turnAction(s: GameState, p: number, a: Action) {
  const me = s.players[p];
  if (me.held && a.type !== "peek") {
    const n = me.held;
    me.held = 0;
    drawCards(s, p, n);
    if (a.type === "draw") return advance(s);
  }
  switch (a.type) {
    case "draw":
      return fail("you have already drawn this turn");

    case "take": {
      if (!canTake(s, p)) fail("you can take one card after a peek");
      const t = s.players[me.peek!.target];
      if (!t.hand.includes(a.card)) fail("that card is not in their hand");
      t.hand = t.hand.filter((c) => c !== a.card);
      me.hand.push(a.card);
      me.took = true;
      log(s, { t: "peek", p, to: me.peek!.target, hall: "h5", text: `${me.name} takes a card from ${t.name}'s hand.` });
      return advance(s);
    }

    case "end": {
      // Hall I draws 3 and lets one go at the end of the turn.
      const early = has(s, p, "h1") ? Math.min(TUNE.h1Discard, me.hand.length) : 0;
      const over = Math.max(early, me.hand.length - handMax(s, p));
      if (over > 0) {
        s.pending = { kind: "discard", p, count: over };
        return;
      }
      return endTurn(s);
    }

    case "move": {
      const g = groupOfCard(me, a.card);
      if (!g) fail("that card is not in your course area");
      const k = s.deck[a.card];
      if (DEFS[k].kind !== "cross") fail("only cross-listed cards can be moved");
      if (!placeColours(k).includes(a.colour)) fail("that card cannot count as that colour");
      if (g!.colour === a.colour) fail("it already counts as that colour");
      g!.cards = g!.cards.filter((c) => c !== a.card);
      normalize(s, p);
      addToArea(s, p, a.card, a.colour);
      log(s, { t: "move", p, key: k, text: `${me.name} moves ${cn(s, a.card)} to ${COLOUR[a.colour].short}.` });
      return advance(s);
    }

    case "seal": {
      if (!has(s, p, "h3")) fail("only Hall III has a seal");
      if (!me.seal && !powerReady(s, p)) fail("your new seal is not ready yet");
      const g = findGroup(me, a.groupId);
      if (!g) fail("choose one of your groups");
      if (me.seal === a.groupId) fail("the seal is already there");
      me.seal = a.groupId;
      log(s, { t: "seal", p, hall: "h3", text: `${me.name} places the Warden's Seal on ${COLOUR[g!.colour].short}.` });
      return advance(s);
    }

    case "peek": {
      if (!has(s, p, "h5")) fail("only Hall V can peek");
      if (!me.held) fail("you can only peek at the start of your turn, instead of drawing");
      otherPlayer(s, p, a.target);
      if (!s.players[a.target].hand.length) fail("their hand is empty");
      me.held = 0;
      me.took = false;
      me.peek = { target: a.target, turn: turnsOf(s, p) };
      me.ready = turnsOf(s, p) + TUNE.h5Every;
      me.peeks = (me.peeks ?? 0) + 1;
      log(s, { t: "peek", p, to: a.target, hall: "h5", text: `${me.name} skips the draw and hears through the grapevine what ${nm(s, a.target)} is holding.` });
      return advance(s);
    }

    case "bank": {
      needPlays(s, 1);
      expectKey(s, p, a.card, bankable, "a card that can be banked");
      takeFromHand(s, p, a.card);
      me.transcript.push(a.card);
      s.plays++;
      log(s, { t: "bank", p, key: s.deck[a.card], amount: valueOf(s, a.card), text: `${me.name} banks ${cn(s, a.card)} (${valueOf(s, a.card)} cr).` });
      return advance(s);
    }

    case "place": {
      needPlays(s, 1);
      expectKey(s, p, a.card, (k) => DEFS[k].kind === "course" || DEFS[k].kind === "cross", "a course card");
      if (has(s, p, "h2") && TUNE.h2NoCourse && s.plays >= PLAYS) fail("your extra play cannot enrol a course");
      if (!placeColours(s.deck[a.card]).includes(a.colour)) fail("that card cannot count as that colour");
      takeFromHand(s, p, a.card);
      addToArea(s, p, a.card, a.colour);
      s.plays++;
      log(s, { t: "place", p, key: s.deck[a.card], text: `${me.name} enrols in ${cn(s, a.card)} (${COLOUR[a.colour].short}).` });
      return advance(s);
    }

    case "allnighter": {
      needPlays(s, 1);
      expectKey(s, p, a.card, (k) => k === "A_allnighter", "an All-Nighter");
      takeFromHand(s, p, a.card);
      s.discard.push(a.card);
      s.plays++;
      log(s, { t: "action", p, key: "A_allnighter", text: `${me.name} pulls an All-Nighter at the Learning Commons.` });
      drawCards(s, p, 2);
      return advance(s);
    }

    case "distinction":
    case "deans": {
      needPlays(s, 1);
      const key = a.type === "distinction" ? "A_distinction" : "A_deans";
      expectKey(s, p, a.card, (k) => k === key, a.type === "distinction" ? "a Distinction" : "a Dean's List");
      const g = findGroup(me, a.groupId);
      if (!g || !isComplete(s, g)) fail("it must go on one of your completed groups");
      if (!COLOUR[g!.colour].honours) fail("Science Labs and Research cannot hold honours");
      if (a.type === "distinction" && g!.distinction) fail("that group already has a Distinction");
      if (a.type === "deans" && !g!.distinction) fail("a Dean's List needs a Distinction first");
      if (a.type === "deans" && g!.deans) fail("that group already has a Dean's List");
      takeFromHand(s, p, a.card);
      if (a.type === "distinction") g!.distinction = a.card;
      else g!.deans = a.card;
      s.plays++;
      log(s, { t: "honour", p, key, text: `${me.name} earns ${a.type === "distinction" ? "a Distinction" : "a place on the Dean's List"} in ${COLOUR[g!.colour].short}!` });
      return advance(s);
    }

    case "pod": {
      needPlays(s, 1);
      expectKey(s, p, a.card, (k) => k === "A_pod", "a Study Pod");
      const g = findGroup(me, a.groupId);
      if (!g || validCount(s, g) < 1) fail("put it on one of your course groups");
      if (g!.pod) fail("that group already has a Study Pod");
      takeFromHand(s, p, a.card);
      g!.pod = a.card;
      s.plays++;
      log(s, { t: "honour", p, key: "A_pod", text: `${me.name} books a Study Pod for ${COLOUR[g!.colour].short}: its fee rises by 2 cr.` });
      return advance(s);
    }

    case "fine":
    case "typhoon": {
      needPlays(s, 1);
      const key = a.type === "fine" ? "A_fine" : "A_typhoon";
      expectKey(s, p, a.card, (k) => k === key, a.type === "fine" ? "a Library Fine" : "a Typhoon Signal");
      const nine = has(s, p, "h9");
      if (a.type === "fine" && !nine) otherPlayer(s, p, a.target);
      takeFromHand(s, p, a.card);
      s.discard.push(a.card);
      s.plays++;
      const hike = has(s, p, "h4") ? TUNE.h4Add : 0;
      if (a.type === "fine" && nine) {
        const amt = 5 + hike;
        log(s, { t: "action", p, key, amount: amt, hall: "h9", text: `${me.name} plays Library Fine on everyone: ${amt} cr each.` });
        for (const t of othersInOrder(s, p)) s.hits.push({ kind: "pay", from: p, to: t, amount: amt, source: a.card, label: "Library Fine" });
      } else if (a.type === "fine") {
        const amt = 5 + hike;
        log(s, { t: "action", p, to: a.target, key, amount: amt, text: `${me.name} plays Library Fine on ${nm(s, a.target)}: ${amt} cr.` });
        s.hits.push({ kind: "pay", from: p, to: a.target, amount: amt, source: a.card, label: "Library Fine" });
      } else {
        const amt = (nine ? TUNE.h9Typhoon : 2) + hike;
        log(s, { t: "action", p, key, amount: amt, text: `Typhoon Signal No. 8! Everyone pays ${me.name} ${amt} cr.` });
        for (const t of othersInOrder(s, p)) s.hits.push({ kind: "pay", from: p, to: t, amount: amt, source: a.card, label: "Typhoon Signal No. 8" });
      }
      return advance(s);
    }

    case "transfer": {
      needPlays(s, 1);
      expectKey(s, p, a.card, (k) => k === "A_transfer", "a Credit Transfer");
      otherPlayer(s, p, a.target);
      const g = findGroup(s.players[a.target], a.groupId);
      if (!g || !isComplete(s, g)) fail("Credit Transfer takes a completed group");
      if (guarded(s, a.target, g)) fail("High Table guards that group until their next turn");
      takeFromHand(s, p, a.card);
      s.discard.push(a.card);
      s.plays++;
      log(s, { t: "action", p, to: a.target, key: "A_transfer", text: `${me.name} files a Credit Transfer for ${nm(s, a.target)}'s ${COLOUR[g!.colour].short} group.` });
      s.hits.push({ kind: "transfer", from: p, to: a.target, groupId: a.groupId, source: a.card });
      return advance(s);
    }

    case "snipe":
    case "priority": {
      needPlays(s, 1);
      const any = a.type === "priority";
      expectKey(s, p, a.card, (k) => k === (any ? "A_priority" : "A_snipe"), any ? "a Priority Enrolment" : "a Waitlist Snipe");
      otherPlayer(s, p, a.target);
      const g = groupOfCard(s.players[a.target], a.cardId);
      if (!g) fail("choose a course card from their area");
      if (!any && isComplete(s, g!)) fail("you cannot snipe from a completed group");
      if (guarded(s, a.target, g)) fail("High Table guards that group until their next turn");
      takeFromHand(s, p, a.card);
      s.discard.push(a.card);
      s.plays++;
      log(s, { t: "action", p, to: a.target, key: any ? "A_priority" : "A_snipe", text: `${me.name} plays ${any ? "Priority Enrolment" : "Waitlist Snipe"} on ${nm(s, a.target)}'s ${cn(s, a.cardId)}.` });
      s.hits.push({ kind: "snipe", from: p, to: a.target, cardId: a.cardId, source: a.card, any });
      return advance(s);
    }

    case "adddrop": {
      needPlays(s, 1);
      expectKey(s, p, a.card, (k) => k === "A_adddrop", "an Add/Drop");
      otherPlayer(s, p, a.target);
      const mine = groupOfCard(me, a.mine);
      const theirs = groupOfCard(s.players[a.target], a.theirs);
      if (!mine || !theirs) fail("choose one of your courses and one of theirs");
      if (isComplete(s, mine!) || isComplete(s, theirs!)) fail("neither card may come from a completed group");
      if (guarded(s, a.target, theirs)) fail("High Table guards that group until their next turn");
      takeFromHand(s, p, a.card);
      s.discard.push(a.card);
      s.plays++;
      log(s, { t: "action", p, to: a.target, key: "A_adddrop", text: `${me.name} plays Add/Drop on ${nm(s, a.target)}.` });
      s.hits.push({ kind: "swap", from: p, to: a.target, mine: a.mine, theirs: a.theirs, source: a.card });
      return advance(s);
    }

    case "clawback": {
      needPlays(s, 1);
      expectKey(s, p, a.card, (k) => k === "A_clawback", "a Bursary Clawback");
      otherPlayer(s, p, a.target);
      const picks = [...new Set(a.picks ?? [])];
      const bank = s.players[a.target].transcript;
      if (!picks.length || picks.length > 2) fail("choose one or two cards from their bank");
      if (!picks.every((c) => bank.includes(c))) fail("choose cards from their bank");
      takeFromHand(s, p, a.card);
      s.discard.push(a.card);
      s.plays++;
      log(s, { t: "action", p, to: a.target, key: "A_clawback", text: `${me.name} plays Bursary Clawback on ${nm(s, a.target)}'s bank.` });
      s.hits.push({ kind: "claw", from: p, to: a.target, picks, source: a.card });
      return advance(s);
    }

    case "raid": {
      needPlays(s, 1);
      expectKey(s, p, a.card, (k) => k === "A_raid", "a Locker Raid");
      otherPlayer(s, p, a.target);
      if (!s.players[a.target].hand.length) fail("their locker is empty");
      takeFromHand(s, p, a.card);
      s.discard.push(a.card);
      s.plays++;
      log(s, { t: "action", p, to: a.target, key: "A_raid", text: `${me.name} plays Locker Raid on ${nm(s, a.target)}.` });
      s.hits.push({ kind: "raid", from: p, to: a.target, source: a.card });
      return advance(s);
    }

    case "oh": {
      const surges = [...new Set(a.surges ?? [])];
      if (surges.length > 2) fail("at most two Exam Week Surges");
      needPlays(s, 1 + surges.length);
      expectKey(s, p, a.card, (k) => DEFS[k].kind === "oh", "an Office Hours card");
      for (const x of surges) expectKey(s, p, x, (k) => k === "A_surge", "an Exam Week Surge");
      const key = s.deck[a.card];
      const g = findGroup(me, a.groupId);
      if (!g || validCount(s, g) < 1) fail("choose one of your course groups");
      if (!isTutor(key) && !DEFS[key].colours!.includes(g!.colour)) fail("that group's colour is not on this card");
      const tutor = isTutor(key);
      if (tutor && !has(s, p, "h9")) otherPlayer(s, p, a.target ?? -1);
      // Hall IV: every charge costs more.
      const hike = has(s, p, "h4");
      s.ohUsed = true;
      const amount = fee(s, g!) * 2 ** surges.length + (hike ? TUNE.h4Add : 0);
      takeFromHand(s, p, a.card);
      for (const x of surges) takeFromHand(s, p, x);
      s.discard.push(a.card, ...surges);
      s.plays += 1 + surges.length;
      const label = `${tutor ? "Private Tutoring" : "Office Hours"}: ${COLOUR[g!.colour].short}${surges.length ? `, Surge ×${2 ** surges.length}` : ""}${hike ? ", Rent Hike" : ""}`;
      const all = !tutor || has(s, p, "h9");
      const targets = all ? othersInOrder(s, p) : [a.target!];
      log(s, {
        t: "oh",
        p,
        to: all ? undefined : a.target,
        key,
        keys: surges.map(() => "A_surge"),
        amount,
        hall: hike ? "h4" : undefined,
        text: tutor && all ? `${me.name} charges everyone for Private Tutoring in ${COLOUR[g!.colour].short}: ${amount} cr.` : tutor ? `${me.name} charges ${nm(s, a.target!)} for Private Tutoring in ${COLOUR[g!.colour].short}: ${amount} cr.` : `${me.name} holds Office Hours in ${COLOUR[g!.colour].short}: everyone pays ${amount} cr.`,
      });
      for (const t of targets) s.hits.push({ kind: "pay", from: p, to: t, amount, source: a.card, label, rent: true });
      return advance(s);
    }

    case "appeal":
      return fail("an Academic Appeal can only answer a card played against you. You may bank it.");
    default:
      return fail("that cannot be done now");
  }
}

// ── queries for the UI and the bot ─────────────────────────────────────────
/** Groups of mine an Office Hours card could charge for. */
export function ohGroups(s: GameState, p: number, card: string): Group[] {
  const k = s.deck[card];
  return s.players[p].groups.filter((g) => validCount(s, g) >= 1 && (isTutor(k) || DEFS[k].colours!.includes(g.colour)));
}
/** Can this card be played for its effect right now (ignoring play count)? */
export function playable(s: GameState, p: number, card: string): boolean {
  const k = s.deck[card];
  const d = DEFS[k];
  if (!d) return false;
  const others = othersInOrder(s, p);
  switch (d.kind) {
    case "credit":
      return false;
    case "course":
    case "cross":
      return true;
    case "oh":
      return ohGroups(s, p, card).length > 0;
    case "action":
      switch (d.action) {
        case "appeal":
        case "surge":
          return false;
        case "allnighter":
        case "fine":
        case "typhoon":
          return true;
        case "transfer":
          return others.some((t) => s.players[t].groups.some((g) => isComplete(s, g)));
        case "snipe":
          return others.some((t) => s.players[t].groups.some((g) => !isComplete(s, g)));
        case "priority":
          return others.some((t) => s.players[t].groups.length > 0);
        case "adddrop":
          return s.players[p].groups.some((g) => !isComplete(s, g)) && others.some((t) => s.players[t].groups.some((g) => !isComplete(s, g)));
        case "distinction":
          return s.players[p].groups.some((g) => isComplete(s, g) && COLOUR[g.colour].honours && !g.distinction);
        case "deans":
          return s.players[p].groups.some((g) => isComplete(s, g) && !!g.distinction && !g.deans);
        case "pod":
          return s.players[p].groups.some((g) => validCount(s, g) >= 1 && !g.pod);
        case "clawback":
          return others.some((t) => s.players[t].transcript.length > 0);
        case "raid":
          return others.some((t) => s.players[t].hand.length > 0);
      }
  }
  return false;
}

// ── views ──────────────────────────────────────────────────────────────────
export const HIDDEN = "?";

/** What player `p` may see: other hands become counts, the draw pile a number. */
export function viewFor(s: GameState, p: number): GameState {
  const v = cloneState(s);
  const seen = new Set<string>();
  const pk = s.players[p]?.peek;
  const peeking = pk && s.phase === "play" && s.turn === p && pk.turn === turnsOf(s, p) ? pk.target : -1;
  v.players.forEach((pl, i) => {
    if (i !== p && i !== peeking) pl.hand = pl.hand.map((_, j) => `${HIDDEN}${i}_${j}`);
    if (i !== p) pl.offer = undefined;
    // Halls stay secret until everyone has chosen.
    if (i !== p && s.phase === "pick") pl.hall = pl.hall ? ("?" as HallId) : null;
    for (const c of pl.hand) seen.add(c);
    for (const c of pl.transcript) seen.add(c);
    for (const g of pl.groups) {
      for (const c of g.cards) seen.add(c);
      if (g.distinction) seen.add(g.distinction);
      if (g.deans) seen.add(g.deans);
      if (g.pod) seen.add(g.pod);
    }
  });
  for (const c of v.discard) seen.add(c);
  for (const x of v.placing) seen.add(x.card);
  v.drawCount = v.draw.length;
  v.draw = [];
  const deck: Record<string, string> = {};
  for (const c of seen) if (s.deck[c]) deck[c] = s.deck[c];
  v.deck = deck;
  v.rng = 0;
  return v;
}

export function legalSummary(s: GameState, p: number): { plays: number; canAct: boolean } {
  return { plays: playsFor(s, s.turn) - s.plays, canAct: !!s.pending && s.pending.p === p };
}

// ── admin (host's own games only) ─────────────────────────────────────────
export type AdminZone = "hand" | "bank" | "area" | "draw" | "discard";
export type AdminOp =
  | { op: "summon"; key: string; p: number; zone: AdminZone; colour?: Colour }
  | { op: "move"; card: string; p: number; zone: AdminZone; colour?: Colour };

/** Admin changes are made only between moves, so no half-finished move is left pointing at a card. */
export const adminReady = (s: GameState) => s.phase === "play" && (!s.pending || s.pending.kind === "turn") && !s.hits.length && !s.placing.length;

/** Where may this card be put? */
export function adminZones(key: string): AdminZone[] {
  const out: AdminZone[] = ["hand"];
  if (bankable(key)) out.push("bank");
  const k = DEFS[key]?.kind;
  if (k === "course" || k === "cross") out.push("area");
  out.push("draw", "discard");
  return out;
}

function detach(s: GameState, card: string) {
  s.draw = s.draw.filter((c) => c !== card);
  s.discard = s.discard.filter((c) => c !== card);
  s.players.forEach((pl, i) => {
    pl.hand = pl.hand.filter((c) => c !== card);
    pl.transcript = pl.transcript.filter((c) => c !== card);
    removeFromArea(s, i, card);
  });
}

/** Summon a card (a spare copy from the piles first, else a new one) or move one, then keep everything consistent. */
export function adminApply(state: GameState, a: AdminOp): GameState {
  const s = cloneState(state);
  if (!adminReady(s)) fail("Wait for the current move to finish.");
  const pl = s.players[a.p];
  if (!pl) fail("No such player.");
  let card: string;
  if (a.op === "summon") {
    if (!DEFS[a.key]) fail("No such card.");
    const spare = s.draw.find((c) => s.deck[c] === a.key) ?? s.discard.find((c) => s.deck[c] === a.key);
    if (spare) card = spare;
    else {
      let i = 1;
      while (s.deck[`adm${i}`]) i++;
      card = `adm${i}`;
      s.deck[card] = a.key;
    }
  } else {
    card = a.card;
    if (!s.deck[card]) fail("No such card.");
  }
  const key = s.deck[card];
  if (!adminZones(key).includes(a.zone)) fail(`${cn(s, card)} cannot go there.`);
  let colour: Colour | undefined;
  if (a.zone === "area") {
    const opts = placeColours(key);
    colour = a.colour && opts.includes(a.colour) ? a.colour : opts[0];
    if (!colour) fail(`${cn(s, card)} cannot go in a course area.`);
  }
  detach(s, card);
  if (a.zone === "hand") pl.hand.push(card);
  else if (a.zone === "bank") pl.transcript.push(card);
  else if (a.zone === "area") addToArea(s, a.p, card, colour!);
  else if (a.zone === "draw") s.draw.unshift(card);
  else s.discard.push(card);
  for (let i = 0; i < s.players.length; i++) normalize(s, i);
  const where = a.zone === "draw" ? "the top of the draw pile" : a.zone === "discard" ? "the discard pile" : `${pl.name}'s ${a.zone === "hand" ? "hand" : a.zone === "bank" ? "transcript" : COLOUR[colour!].short}`;
  log(s, { t: "admin", key, text: `Admin: ${cn(s, card)} ${a.op === "summon" ? "summoned to" : "moved to"} ${where}.` });
  advance(s);
  return s;
}
