// ─────────────────────────────────────────────────────────────────────────────
//  RED BIRD DIARIES: the rules engine
//  A pure state machine. The host owns the true state; every player sees a
//  redacted view (viewFor). Every move is checked here, so the UI never has to
//  be trusted.
// ─────────────────────────────────────────────────────────────────────────────
import { COLOUR, DEFS, type Colour, bankable, deckKeys, isFree, isTutor, placeColours } from "./cards";

export const HAND_MAX = 7;
export const PLAYS = 3;

export interface Group {
  id: string;
  colour: Colour;
  cards: string[];
  distinction?: string;
  deans?: string;
}

export interface Player {
  id: string;
  name: string;
  bot?: boolean;
  hand: string[];
  transcript: string[];
  groups: Group[];
}

export type Hit =
  | { kind: "pay"; from: number; to: number; amount: number; source: string; label: string }
  | { kind: "transfer"; from: number; to: number; groupId: string; source: string }
  | { kind: "snipe"; from: number; to: number; cardId: string; source: string }
  | { kind: "swap"; from: number; to: number; mine: string; theirs: string; source: string };

export type Pending =
  | { kind: "turn"; p: number }
  | { kind: "appeal"; p: number; hit: Hit; appeals: number }
  | { kind: "pay"; p: number; to: number; amount: number; label: string }
  | { kind: "place"; p: number; card: string; options: Colour[] }
  | { kind: "discard"; p: number; count: number };

export type Action =
  | { type: "bank"; card: string }
  | { type: "place"; card: string; colour: Colour }
  | { type: "move"; card: string; colour: Colour }
  | { type: "transfer"; card: string; target: number; groupId: string }
  | { type: "snipe"; card: string; target: number; cardId: string }
  | { type: "adddrop"; card: string; target: number; mine: string; theirs: string }
  | { type: "fine"; card: string; target: number }
  | { type: "typhoon"; card: string }
  | { type: "allnighter"; card: string }
  | { type: "distinction"; card: string; groupId: string }
  | { type: "deans"; card: string; groupId: string }
  | { type: "oh"; card: string; groupId: string; surges: string[]; target?: number }
  | { type: "end" }
  | { type: "appeal"; card: string }
  | { type: "accept" }
  | { type: "pay"; cards: string[] }
  | { type: "receive"; colour: Colour }
  | { type: "discard"; cards: string[] };

/** What happened, for the log and for the table's animations. */
export interface GameEvent {
  n: number;
  t: "start" | "turn" | "draw" | "bank" | "place" | "move" | "action" | "oh" | "appeal" | "cancel" | "pay" | "nopay" | "transfer" | "snipe" | "swap" | "receive" | "honour" | "discard" | "shuffle" | "graduate";
  p?: number;
  to?: number;
  key?: string;
  keys?: string[];
  amount?: number;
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
  phase: "play" | "over";
  winner: number | null;
  log: GameEvent[];
  n: number;
  rng: number;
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

/** Cards that count toward the group: a Free Elective alone counts for nothing. */
export function validCount(s: GameState, g: Group): number {
  return g.cards.some((c) => !isFree(s.deck[c])) ? g.cards.length : 0;
}
export const isComplete = (s: GameState, g: Group) => validCount(s, g) >= COLOUR[g.colour].need;

export function fee(s: GameState, g: Group): number {
  const n = Math.min(validCount(s, g), COLOUR[g.colour].need);
  if (n <= 0) return 0;
  return COLOUR[g.colour].ladder[n - 1] + (g.distinction ? 3 : 0) + (g.deans ? 4 : 0);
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
  return pl.groups.find((g) => g.distinction === card || g.deans === card);
}

/** Everything on the table this player could hand over, and its worth. */
export function payables(s: GameState, p: number): string[] {
  const pl = s.players[p];
  const out = [...pl.transcript];
  for (const g of pl.groups) {
    for (const c of g.cards) if (!isFree(s.deck[c])) out.push(c);
    if (g.deans) out.push(g.deans);
    if (g.distinction && !g.deans) out.push(g.distinction);
  }
  return out;
}
export const tableWorth = (s: GameState, p: number) => payables(s, p).reduce((a, c) => a + valueOf(s, c), 0);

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
}

export function newGame(o: NewGameOpts): GameState {
  if (o.players.length < 2 || o.players.length > 5) fail("2 to 5 players");
  const s: GameState = {
    players: o.players.map((p) => ({ id: p.id, name: p.name, bot: p.bot, hand: [], transcript: [], groups: [] })),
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
  };
  deckKeys().forEach((k, i) => (s.deck[`c${i}`] = k));
  s.draw = Object.keys(s.deck);
  shuffle(s, s.draw);
  for (let r = 0; r < 5; r++) for (const p of s.players) p.hand.push(s.draw.shift()!);
  s.turn = o.first ?? Math.floor(nextRand(s) * s.players.length);
  log(s, { t: "start", p: s.turn, text: `The term begins. ${nm(s, s.turn)} goes first.` });
  beginTurn(s);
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
  const p = s.turn;
  log(s, { t: "turn", p, text: `${nm(s, p)}'s turn.` });
  drawCards(s, p, s.players[p].hand.length === 0 ? 5 : 2);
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
  }
  pl.groups = pl.groups.filter((g) => g.cards.length > 0);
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

const hasAppeal = (s: GameState, p: number) => s.players[p].hand.some((c) => s.deck[c] === "A_appeal");

/** Resolve whatever can resolve without a decision, then stop at the next one. */
function advance(s: GameState) {
  let guard = 0;
  while (s.phase === "play") {
    if (++guard > 1000) throw new Error("engine loop guard");
    if (checkGraduation(s)) return;
    if (s.pending && s.pending.kind !== "turn") return;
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
      if (hasAppeal(s, hit.to)) {
        s.pending = { kind: "appeal", p: hit.to, hit, appeals: 0 };
        return;
      }
      s.hits.shift();
      resolveHit(s, hit);
      continue;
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
    return !!g && !isComplete(s, g);
  }
  if (h.kind === "swap") {
    const g1 = groupOfCard(t, h.theirs);
    const g2 = groupOfCard(s.players[h.from], h.mine);
    return !!g1 && !isComplete(s, g1) && !!g2 && !isComplete(s, g2);
  }
  return true;
}

function resolveHit(s: GameState, h: Hit) {
  const A = s.players[h.from];
  const T = s.players[h.to];
  switch (h.kind) {
    case "pay": {
      if (h.amount <= 0) return;
      if (tableWorth(s, h.to) <= 0) {
        log(s, { t: "nopay", p: h.to, to: h.from, text: `${T.name} has nothing on the table, and pays nothing.` });
        return;
      }
      s.pending = { kind: "pay", p: h.to, to: h.from, amount: h.amount, label: h.label };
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
      log(s, { t: "snipe", p: h.from, to: h.to, key: s.deck[h.cardId], text: `${A.name} snipes ${cn(s, h.cardId)} from ${T.name}.` });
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
  if (s.plays + n > PLAYS) fail(n > 1 ? `that needs ${n} plays` : "no plays left this turn");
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

export function applyMut(s: GameState, p: number, a: Action): void {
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
        expectKey(s, p, a.card, (k) => k === "A_appeal", "an Academic Appeal");
        takeFromHand(s, p, a.card);
        s.discard.push(a.card);
        const appeals = d!.appeals + 1;
        log(s, { t: "appeal", p, key: "A_appeal", text: `${me.name} plays an Academic Appeal!${appeals > 1 ? " The appeal is appealed." : ""}` });
        const next = appeals % 2 === 1 ? hit.from : hit.to;
        if (hasAppeal(s, next)) {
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
      const pick = [...new Set(pa.cards)];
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
      const pick = [...new Set(da.cards)];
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
  switch (a.type) {
    case "end": {
      const over = me.hand.length - HAND_MAX;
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
      g!.cards = g!.cards.filter((c) => c !== a.card);
      normalize(s, p);
      addToArea(s, p, a.card, a.colour);
      log(s, { t: "move", p, key: k, text: `${me.name} moves ${cn(s, a.card)} to ${COLOUR[a.colour].short}.` });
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

    case "fine":
    case "typhoon": {
      needPlays(s, 1);
      const key = a.type === "fine" ? "A_fine" : "A_typhoon";
      expectKey(s, p, a.card, (k) => k === key, a.type === "fine" ? "a Library Fine" : "a Typhoon Signal");
      if (a.type === "fine") otherPlayer(s, p, a.target);
      takeFromHand(s, p, a.card);
      s.discard.push(a.card);
      s.plays++;
      if (a.type === "fine") {
        log(s, { t: "action", p, to: a.target, key, amount: 5, text: `${me.name} plays Library Fine on ${nm(s, a.target)}: 5 cr.` });
        s.hits.push({ kind: "pay", from: p, to: a.target, amount: 5, source: a.card, label: "Library Fine" });
      } else {
        log(s, { t: "action", p, key, amount: 2, text: `Typhoon Signal No. 8! Everyone pays ${me.name} 2 cr.` });
        for (const t of othersInOrder(s, p)) s.hits.push({ kind: "pay", from: p, to: t, amount: 2, source: a.card, label: "Typhoon Signal No. 8" });
      }
      return advance(s);
    }

    case "transfer": {
      needPlays(s, 1);
      expectKey(s, p, a.card, (k) => k === "A_transfer", "a Credit Transfer");
      otherPlayer(s, p, a.target);
      const g = findGroup(s.players[a.target], a.groupId);
      if (!g || !isComplete(s, g)) fail("Credit Transfer takes a completed group");
      takeFromHand(s, p, a.card);
      s.discard.push(a.card);
      s.plays++;
      log(s, { t: "action", p, to: a.target, key: "A_transfer", text: `${me.name} files a Credit Transfer for ${nm(s, a.target)}'s ${COLOUR[g!.colour].short} group.` });
      s.hits.push({ kind: "transfer", from: p, to: a.target, groupId: a.groupId, source: a.card });
      return advance(s);
    }

    case "snipe": {
      needPlays(s, 1);
      expectKey(s, p, a.card, (k) => k === "A_snipe", "a Waitlist Snipe");
      otherPlayer(s, p, a.target);
      const g = groupOfCard(s.players[a.target], a.cardId);
      if (!g) fail("choose a course card from their area");
      if (isComplete(s, g!)) fail("you cannot snipe from a completed group");
      takeFromHand(s, p, a.card);
      s.discard.push(a.card);
      s.plays++;
      log(s, { t: "action", p, to: a.target, key: "A_snipe", text: `${me.name} plays Waitlist Snipe on ${nm(s, a.target)}'s ${cn(s, a.cardId)}.` });
      s.hits.push({ kind: "snipe", from: p, to: a.target, cardId: a.cardId, source: a.card });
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
      takeFromHand(s, p, a.card);
      s.discard.push(a.card);
      s.plays++;
      log(s, { t: "action", p, to: a.target, key: "A_adddrop", text: `${me.name} plays Add/Drop on ${nm(s, a.target)}.` });
      s.hits.push({ kind: "swap", from: p, to: a.target, mine: a.mine, theirs: a.theirs, source: a.card });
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
      if (tutor) otherPlayer(s, p, a.target ?? -1);
      const amount = fee(s, g!) * 2 ** surges.length;
      takeFromHand(s, p, a.card);
      for (const x of surges) takeFromHand(s, p, x);
      s.discard.push(a.card, ...surges);
      s.plays += 1 + surges.length;
      const label = `${tutor ? "Private Tutoring" : "Office Hours"}: ${COLOUR[g!.colour].short}${surges.length ? `, Surge ×${2 ** surges.length}` : ""}`;
      const targets = tutor ? [a.target!] : othersInOrder(s, p);
      log(s, {
        t: "oh",
        p,
        to: tutor ? a.target : undefined,
        key,
        keys: surges.map(() => "A_surge"),
        amount,
        text: tutor ? `${me.name} charges ${nm(s, a.target!)} for Private Tutoring in ${COLOUR[g!.colour].short}: ${amount} cr.` : `${me.name} holds Office Hours in ${COLOUR[g!.colour].short}: everyone pays ${amount} cr.`,
      });
      for (const t of targets) s.hits.push({ kind: "pay", from: p, to: t, amount, source: a.card, label });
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
        case "adddrop":
          return s.players[p].groups.some((g) => !isComplete(s, g)) && others.some((t) => s.players[t].groups.some((g) => !isComplete(s, g)));
        case "distinction":
          return s.players[p].groups.some((g) => isComplete(s, g) && COLOUR[g.colour].honours && !g.distinction);
        case "deans":
          return s.players[p].groups.some((g) => isComplete(s, g) && !!g.distinction && !g.deans);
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
  v.players.forEach((pl, i) => {
    if (i !== p) pl.hand = pl.hand.map((_, j) => `${HIDDEN}${i}_${j}`);
    for (const c of pl.hand) seen.add(c);
    for (const c of pl.transcript) seen.add(c);
    for (const g of pl.groups) {
      for (const c of g.cards) seen.add(c);
      if (g.distinction) seen.add(g.distinction);
      if (g.deans) seen.add(g.deans);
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
  // A pending appeal for someone else should not show what they could do.
  return v;
}

export function legalSummary(s: GameState, p: number): { plays: number; canAct: boolean } {
  return { plays: PLAYS - s.plays, canAct: !!s.pending && s.pending.p === p };
}
