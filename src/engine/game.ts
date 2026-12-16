// ─────────────────────────────────────────────────────────────────────────────
//  ASPADAS rules engine — pure, deterministic, framework-free.
//  Supports 1v1 (2 seats) and 2v2 (4 seats: teams alternate A1 B1 A2 B2).
//
//  The engine is a state machine. At any moment there is exactly one
//  `pending` Decision owned by one seat; the game advances only when that
//  seat submits an Action through `apply()`. Card effects are queued and
//  resolved in order, so nested abilities (Oros → King → Bastos …) resolve
//  naturally before the turn ends.
// ─────────────────────────────────────────────────────────────────────────────
import { type Card, type Suit, createDeck, isNumbered, kindOf, cardName, SUIT_INFO } from "./cards";
import { type Ruleset, basePower } from "./rules";
import { type CommandId, COMMANDS } from "./generals";

export interface FieldCard {
  card: Card;
  stunned: boolean;
  prot: boolean;
  /** Deployed by a Joker — no abilities fired. */
  conscript: boolean;
  /** Seat that deployed it (differs from the field's owner for Spies). */
  by: number;
  /** Blessed by Copas (War Council): power doubled. */
  blessed?: boolean;
}

export interface Seat {
  seat: number;
  team: 0 | 1;
  name: string;
  command: CommandId | null;
  /** The Command has been given and is not yet recharged. */
  commandUsed: boolean;
  /** Cards sent from hand since the Command was last given (counts towards its recharge). */
  cmdCharge?: number;
  /** Times the Command has been given this match. */
  cmdUses?: number;
  hand: Card[];
  field: FieldCard[];
  passed: boolean;
  /** Espiyas sent from hand this round. */
  spies?: number;
}

export interface TeamState {
  wins: number;
  discard: Card[];
}

export interface Target { seat: number; id: string }

export type Decision =
  | { kind: "muster"; seat: number; max: number }
  | { kind: "turn"; seat: number }
  | { kind: "extra"; seat: number; optional: boolean; hire: boolean }
  | { kind: "protect" | "stun" | "banish"; seat: number; targets: Target[]; optional: boolean; then?: Effect }
  | { kind: "study"; seat: number; options: Card[] }
  | { kind: "recover"; seat: number; options: Card[] }
  | { kind: "decree"; seat: number }
  | { kind: "conscript"; seat: number; count: number };

export type Effect =
  | { t: "suit"; seat: number; suit: Suit }
  | { t: "royal"; seat: number; rank: "J" | "Q" | "K" }
  | { t: "joker"; seat: number }
  | { t: "conscriptNext" }
  | { t: "siege"; seat: number; left: number }
  | { t: "fell"; seat: number; left: number }
  | { t: "study"; seat: number; n: number }
  | { t: "extra"; seat: number; optional: boolean }
  | { t: "hireTop"; seat: number }
  | { t: "endTurn"; seat: number };

export type Action =
  | { type: "muster"; ids: string[] }
  | { type: "play"; id: string }
  | { type: "pass" }
  | { type: "command" }
  | { type: "skip" }
  | { type: "target"; target: Target }
  | { type: "pick"; id: string }
  | { type: "suit"; suit: Suit }
  | { type: "conscript"; ids: string[] }
  | { type: "hire" };

export type EventType =
  | "deal" | "muster" | "roundStart" | "play" | "spy" | "draw" | "pass" | "autopass"
  | "protect" | "stun" | "banish" | "study" | "recover" | "decree" | "joker" | "conscript"
  | "command" | "recharge" | "skip" | "hire" | "roundEnd" | "matchEnd";

export interface GameEvent {
  n: number;
  type: EventType;
  seat?: number;
  /** Card(s) involved (stripped from views when private to another seat). */
  ids?: string[];
  target?: Target;
  suit?: Suit;
  /** Seat that alone may see `ids`. */
  priv?: number;
  text: string;
  round?: number;
  power?: [number, number];
  winner?: 0 | 1 | null;
}

export interface RoundResult { power: [number, number]; winner: 0 | 1 | null }

export interface GameState {
  rules: Ruleset;
  seats: Seat[];
  teams: [TeamState, TeamState];
  draw: Card[];
  round: number;
  phase: "muster" | "play" | "over";
  turn: number;
  opener: number;
  /** Team that opened round 1. */
  firstTeam: 0 | 1;
  queue: Effect[];
  pending: Decision | null;
  conscript: null | { jokerSeat: number; order: number[]; idx: number; chosen: Record<number, Card[]> };
  results: RoundResult[];
  winner: 0 | 1 | "draw" | null;
  rng: number;
  log: GameEvent[];
  n: number;
}

export interface PlayerSetup { name: string; command?: CommandId | null }

// ── RNG (mulberry32) ────────────────────────────────────────────────────────
export function nextRand(s: { rng: number }): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function shuffle<T>(arr: T[], s: { rng: number }): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand(s) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Setup ───────────────────────────────────────────────────────────────────
export function newGame(opts: { rules: Ruleset; players: PlayerSetup[]; seed?: number; opener?: number }): GameState {
  const n = opts.players.length;
  if (n !== 2 && n !== 4) throw new Error("ASPADAS is played 1v1 or 2v2");
  const rngBox = { rng: (opts.seed ?? Math.floor(Math.random() * 2 ** 31)) | 0 };
  const deck = n === 4 ? [...createDeck(), ...createDeck("b")] : createDeck();
  const draw = shuffle(deck, rngBox);
  const seats: Seat[] = opts.players.map((p, i) => ({
    seat: i,
    team: (i % 2) as 0 | 1,
    name: p.name,
    command: opts.rules.commands ? p.command ?? null : null,
    commandUsed: false,
    hand: [],
    field: [],
    passed: false,
  }));
  for (let k = 0; k < opts.rules.handSize; k++) for (const s of seats) s.hand.push(draw.shift()!);
  const opener = opts.opener ?? (nextRand(rngBox) < 0.5 ? 0 : 1);
  if (opts.rules.secondBonus > 0)
    for (const p of seats) if (p.team !== seats[opener].team) p.hand.push(...draw.splice(0, opts.rules.secondBonus));
  const s: GameState = {
    rules: opts.rules,
    seats,
    teams: [{ wins: 0, discard: [] }, { wins: 0, discard: [] }],
    draw,
    round: 1,
    phase: opts.rules.muster > 0 ? "muster" : "play",
    turn: opener,
    opener,
    firstTeam: seats[opener].team,
    queue: [],
    pending: null,
    conscript: null,
    results: [],
    winner: null,
    rng: rngBox.rng,
    log: [],
    n: 0,
  };
  log(s, { type: "deal", text: `Each general takes up ${opts.rules.handSize} cards. The coin falls in favour of ${seats[opener].name}.` });
  if (s.phase === "muster") s.pending = { kind: "muster", seat: 0, max: musterMax(s, 0) };
  else startRound(s);
  return s;
}

function musterMax(s: GameState, seat: number) {
  return s.rules.muster + (s.seats[seat].team !== s.seats[s.opener].team ? s.rules.secondMuster : 0);
}

// ── Queries ─────────────────────────────────────────────────────────────────
export const powerOf = (fc: FieldCard, r: Ruleset) => {
  const p = fc.stunned ? Math.min(1, basePower(fc.card, r)) : basePower(fc.card, r);
  return (fc.blessed && r.copasBless ? p * 2 : p) + (fc.prot && r.copasBonus ? r.copasBonus : 0);
};

export function seatPower(s: GameState, seat: number): number {
  return s.seats[seat].field.reduce((a, fc) => a + powerOf(fc, s.rules), 0);
}

export function teamPower(s: GameState, team: 0 | 1): number {
  return s.seats.filter((p) => p.team === team).reduce((a, p) => a + seatPower(s, p.seat), 0);
}

export const teamSeats = (s: GameState, team: 0 | 1) => s.seats.filter((p) => p.team === team);
export const enemyTeam = (t: 0 | 1) => (1 - t) as 0 | 1;

/** Cards a general must send from hand to win back a spent Command (0 = once a match). */
export const rechargeOf = (r: Ruleset) => r.commandRecharge ?? 0;

/** May this general's spent Command still come back this match? */
export function canRecharge(s: GameState, seat: number): boolean {
  const p = s.seats[seat];
  if (!s.rules.commands || !p.command || rechargeOf(s.rules) <= 0) return false;
  const most = s.rules.commandRecharges ?? Infinity;
  return (p.cmdUses ?? 0) <= most;
}

/** A card left the hand by its general's own choice: count it towards the Command's return. */
function chargeCommand(s: GameState, seat: number) {
  const p = s.seats[seat];
  const need = rechargeOf(s.rules);
  if (!s.rules.commands || !p.command || !p.commandUsed || need <= 0 || !canRecharge(s, seat)) return;
  p.cmdCharge = (p.cmdCharge ?? 0) + 1;
  if (p.cmdCharge >= need) {
    p.commandUsed = false;
    p.cmdCharge = 0;
    log(s, { type: "recharge", seat, text: `${p.name} has fought hard enough to give the Command of ${COMMANDS[p.command].name} once more.` });
  }
}

export function canCommand(s: GameState, seat: number): boolean {
  const p = s.seats[seat];
  if (!s.rules.commands || !p.command || p.commandUsed) return false;
  return true;
}

/** May this card leave the hand now? (The Espiya limit is the only bar.) */
export function canDeploy(s: GameState, seat: number, c: Card): boolean {
  const lim = s.rules.spyPerRound ?? 0;
  return !(lim > 0 && kindOf(c) === "ace" && (s.seats[seat].spies ?? 0) >= lim);
}

function stunTargets(s: GameState, seat: number): Target[] {
  const out: Target[] = [];
  for (const p of teamSeats(s, enemyTeam(s.seats[seat].team)))
    for (const fc of p.field)
      if ((isNumbered(fc.card) || (s.rules.bastosRoyals && kindOf(fc.card) === "royal")) && !fc.prot && !fc.stunned)
        out.push({ seat: p.seat, id: fc.card.id });
  return out;
}

function protectTargets(s: GameState, seat: number): Target[] {
  const out: Target[] = [];
  for (const p of teamSeats(s, s.seats[seat].team))
    for (const fc of p.field) if (isNumbered(fc.card) && !fc.prot) out.push({ seat: p.seat, id: fc.card.id });
  return out;
}

function banishTargets(s: GameState, seat: number): Target[] {
  const out: Target[] = [];
  for (const p of teamSeats(s, enemyTeam(s.seats[seat].team)))
    for (const fc of p.field) if (!fc.prot) out.push({ seat: p.seat, id: fc.card.id });
  return out;
}

function fellTargets(s: GameState, seat: number): Target[] {
  return banishTargets(s, seat).filter((x) => kindOf(findField(s, x)!.card) !== "ace");
}

export function findField(s: GameState, t: Target): FieldCard | undefined {
  return s.seats[t.seat]?.field.find((f) => f.card.id === t.id);
}

// ── Cloning ─────────────────────────────────────────────────────────────────
export function cloneState(s: GameState): GameState {
  return {
    ...s,
    seats: s.seats.map((p) => ({ ...p, hand: p.hand.slice(), field: p.field.map((f) => ({ ...f })) })),
    teams: [
      { wins: s.teams[0].wins, discard: s.teams[0].discard.slice() },
      { wins: s.teams[1].wins, discard: s.teams[1].discard.slice() },
    ],
    draw: s.draw.slice(),
    queue: s.queue.slice(),
    pending: s.pending ? { ...s.pending } : null,
    conscript: s.conscript
      ? { ...s.conscript, order: s.conscript.order.slice(), chosen: { ...s.conscript.chosen } }
      : null,
    results: s.results.slice(),
    log: s.log.slice(-80),
  };
}

// ── Logging ─────────────────────────────────────────────────────────────────
function log(s: GameState, e: Omit<GameEvent, "n">) {
  s.n++;
  s.log.push({ ...e, n: s.n, round: s.round });
  if (s.log.length > 160) s.log.splice(0, s.log.length - 120);
}

// ── Core flow ───────────────────────────────────────────────────────────────
function startRound(s: GameState) {
  s.phase = "play";
  for (const p of s.seats) { p.passed = false; p.spies = 0; }
  if (s.round > 1 && s.rules.roundDraw > 0)
    for (const p of s.seats) {
      if (s.round === 2 && p.team === s.firstTeam &&
        (s.rules.openerSkipsDraw === true || (s.rules.openerSkipsDraw === "ifWon" && s.results[0]?.winner === s.firstTeam))) continue;
      if (s.rules.drawLoserOnly && s.results[s.results.length - 1]?.winner === p.team) continue;
      drawCards(s, p.seat, s.rules.roundDraw, true);
    }
  s.turn = s.opener;
  s.queue = [];
  s.pending = null;
  log(s, { type: "roundStart", seat: s.opener, text: `Round ${s.round} begins, and ${s.seats[s.opener].name} leads the charge.` });
  advance(s);
}

function drawCards(s: GameState, seat: number, k: number, quiet = false): Card[] {
  const got = s.draw.splice(0, Math.min(k, s.draw.length));
  s.seats[seat].hand.push(...got);
  if (!quiet || got.length)
    log(s, {
      type: "draw",
      seat,
      ids: got.map((c) => c.id),
      priv: seat,
      text: got.length ? `${s.seats[seat].name} draws ${got.length} card${got.length > 1 ? "s" : ""}.` : `The Draw Pile is exhausted.`,
    });
  return got;
}

function allPassed(s: GameState) {
  return s.seats.every((p) => p.passed);
}

function nextSeat(s: GameState, from: number): number {
  const N = s.seats.length;
  for (let i = 1; i <= N; i++) {
    const k = (from + i) % N;
    if (!s.seats[k].passed) return k;
  }
  return -1;
}

/** Resolve queued effects until a decision is needed or the round/match ends. */
function advance(s: GameState) {
  let guard = 0;
  while (s.phase === "play" && !s.pending) {
    if (++guard > 500) throw new Error("engine loop guard");
    const e = s.queue.shift();
    if (e) {
      resolve(s, e);
      continue;
    }
    // No pending effects: begin the current seat's turn.
    if (allPassed(s)) {
      endRound(s);
      continue;
    }
    const p = s.seats[s.turn];
    if (p.passed) {
      s.turn = nextSeat(s, s.turn);
      continue;
    }
    if (p.hand.length === 0 && !canCommand(s, p.seat)) {
      p.passed = true;
      log(s, { type: "autopass", seat: p.seat, text: `${p.name} has no cards left to give, and so holds the line.` });
      if (!allPassed(s)) s.turn = nextSeat(s, p.seat);
      continue;
    }
    s.pending = { kind: "turn", seat: p.seat };
  }
}

function deploy(s: GameState, seat: number, card: Card, conscript = false) {
  const p = s.seats[seat];
  const k = kindOf(card);
  if (k === "ace" && !conscript) {
    p.spies = (p.spies ?? 0) + 1;
    // Spy: planted in the enemy camp (next enemy seat in turn order), then draw.
    const N = s.seats.length;
    let host = (seat + 1) % N;
    while (s.seats[host].team === p.team) host = (host + 1) % N;
    s.seats[host].field.push({ card, stunned: false, prot: false, conscript, by: seat });
    log(s, { type: "spy", seat, ids: [card.id], target: { seat: host, id: card.id }, text: `${p.name} slips the ${cardName(card)} into the camp of ${s.seats[host].name}.` });
    drawCards(s, seat, s.rules.spyDraw);
    return;
  }
  p.field.push({ card, stunned: false, prot: false, conscript, by: seat });
  if (!conscript)
    log(s, { type: "play", seat, ids: [card.id], text: `${p.name} sends the ${cardName(card)} into the field.` });
  if (conscript) return;
  if (k === "numbered") s.queue.unshift({ t: "suit", seat, suit: card.suit! });
  else if (k === "royal") s.queue.unshift({ t: "royal", seat, rank: card.rank as "J" | "Q" | "K" });
  else if (k === "joker") s.queue.unshift({ t: "joker", seat });
}

function resolve(s: GameState, e: Effect) {
  switch (e.t) {
    case "endTurn": {
      if (allPassed(s)) return endRound(s);
      s.turn = nextSeat(s, e.seat);
      return;
    }
    case "suit":
      return resolveSuit(s, e.seat, e.suit);
    case "hireTop": {
      const card = s.draw.shift();
      if (!card) return;
      log(s, { type: "hire", seat: e.seat, ids: [card.id], text: `${s.seats[e.seat].name} buys a sword for hire: the ${cardName(card)}!` });
      deploy(s, e.seat, card);
      return;
    }
    case "extra": {
      if (s.seats[e.seat].hand.length > 0) s.pending = { kind: "extra", seat: e.seat, optional: e.optional, hire: false };
      return;
    }
    case "royal": {
      if (e.rank === "J") {
        const opts = s.teams[s.seats[e.seat].team].discard;
        if (opts.length) s.pending = { kind: "recover", seat: e.seat, options: opts.slice() };
        else log(s, { type: "skip", seat: e.seat, text: `The healer searches among the fallen, but finds none to raise.` });
      } else if (e.rank === "Q") {
        const t = banishTargets(s, e.seat);
        if (t.length) s.pending = { kind: "banish", seat: e.seat, targets: t, optional: false };
        else log(s, { type: "skip", seat: e.seat, text: `The Queen's blade finds no foe within reach.` });
      } else {
        s.pending = { kind: "decree", seat: e.seat };
      }
      return;
    }
    case "joker": {
      const N = s.seats.length;
      const order = Array.from({ length: N }, (_, i) => (e.seat + i) % N);
      s.conscript = { jokerSeat: e.seat, order, idx: 0, chosen: {} };
      log(s, { type: "joker", seat: e.seat, text: `The land burns! Every general must cast cards into the fire.` });
      s.queue.unshift({ t: "conscriptNext" });
      return;
    }
    case "conscriptNext": {
      const c = s.conscript!;
      while (c.idx < c.order.length) {
        const seat = c.order[c.idx];
        const count = Math.min(seat === c.jokerSeat ? s.rules.jokerSelf : 2, s.seats[seat].hand.length);
        if (count > 0) {
          s.pending = { kind: "conscript", seat, count };
          return;
        }
        c.idx++;
      }
      // Everyone has chosen — reveal simultaneously.
      for (const seat of c.order) {
        const cards = c.chosen[seat] ?? [];
        for (const card of cards) s.seats[seat].field.push({ card, stunned: false, prot: false, conscript: true, by: seat });
        if (cards.length)
          log(s, { type: "conscript", seat, ids: cards.map((x) => x.id), text: `${s.seats[seat].name} is driven to commit ${cards.map(cardName).join(" and ")}.` });
      }
      s.conscript = null;
      return;
    }
    case "fell": {
      if (e.left <= 0) return;
      const t = fellTargets(s, e.seat);
      if (t.length) s.pending = { kind: "banish", seat: e.seat, targets: t, optional: false, then: { t: "fell", seat: e.seat, left: e.left - 1 } };
      return;
    }
    case "siege": {
      if (e.left <= 0) return;
      const t = stunTargets(s, e.seat);
      if (t.length) s.pending = { kind: "stun", seat: e.seat, targets: t, optional: true, then: { t: "siege", seat: e.seat, left: e.left - 1 } };
      return;
    }
    case "study": {
      const look = s.draw.slice(0, e.n);
      if (look.length === 0) {
        log(s, { type: "skip", seat: e.seat, text: `The Draw Pile lies empty, and there is naught to study.` });
        return;
      }
      if (look.length === 1) {
        drawCards(s, e.seat, 1);
        return;
      }
      s.pending = { kind: "study", seat: e.seat, options: look };
      return;
    }
  }
}

function resolveSuit(s: GameState, seat: number, suit: Suit) {
  const p = s.seats[seat];
  switch (suit) {
    case "O": {
      const hire = s.rules.orosHire && s.draw.length > 0;
      if (p.hand.length > 0 || hire) s.pending = { kind: "extra", seat, optional: s.rules.orosOptional, hire };
      else log(s, { type: "skip", seat, text: `Oros: no cards remain to send forth.` });
      return;
    }
    case "C": {
      const t = protectTargets(s, seat);
      if (t.length) s.pending = { kind: "protect", seat, targets: t, optional: false };
      return;
    }
    case "L":
      s.queue.unshift({ t: "study", seat, n: s.rules.librosLook });
      return;
    case "B": {
      const t = stunTargets(s, seat);
      if (t.length) s.pending = { kind: "stun", seat, targets: t, optional: false };
      else log(s, { type: "skip", seat, text: `Bastos: no foe stands within reach of the clubs.` });
      return;
    }
  }
}

function endRound(s: GameState) {
  const power: [number, number] = [teamPower(s, 0), teamPower(s, 1)];
  const winner: 0 | 1 | null = power[0] > power[1] ? 0 : power[1] > power[0] ? 1 : null;
  if (winner !== null) s.teams[winner].wins++;
  s.results.push({ power, winner });
  const wName = winner === null ? null : teamName(s, winner);
  log(s, {
    type: "roundEnd",
    power,
    winner,
    text: winner === null ? `Round ${s.round} ends ${power[0]} to ${power[1]}. A tie, and in war a tie is ruin for both.` : `Round ${s.round} goes to ${wName}, ${Math.max(...power)} to ${Math.min(...power)}.`,
  });
  // Clear the field into each side's discard pile.
  for (const p of s.seats) {
    s.teams[p.team].discard.push(...p.field.map((f) => f.card));
    p.field = [];
    p.passed = false;
  }
  s.queue = [];
  s.pending = null;
  const cap = s.rules.handCap ?? 0;
  if (cap > 0)
    for (const p of s.seats)
      if (p.hand.length > cap) {
        p.hand.sort((a, b) => basePower(b, s.rules) - basePower(a, s.rules));
        const cut = p.hand.splice(cap);
        s.teams[p.team].discard.push(...cut);
        log(s, { type: "skip", seat: p.seat, text: `${p.name} cannot carry so many, and leaves ${cut.length} behind.` });
      }
  const [w0, w1] = [s.teams[0].wins, s.teams[1].wins];
  if (w0 >= 2 || w1 >= 2 || s.round >= s.rules.maxRounds) {
    s.phase = "over";
    s.winner = w0 > w1 ? 0 : w1 > w0 ? 1 : "draw";
    log(s, { type: "matchEnd", winner: s.winner === "draw" ? null : s.winner, text: s.winner === "draw" ? `Both hosts lie broken, and neither may claim the field.` : `${teamName(s, s.winner)} holds the field, and the war is won!` });
    return;
  }
  s.round++;
  const prevOpenerTeam = s.seats[s.opener].team;
  let team: 0 | 1;
  if (s.rules.opener === "loser" && winner !== null) team = enemyTeam(winner);
  else if (s.rules.opener === "alternate") team = enemyTeam(prevOpenerTeam);
  else team = nextRand(s) < 0.5 ? 0 : 1;
  s.opener = team; // seat 0 / seat 1 lead their team's turn order
  startRound(s);
}

export function teamName(s: GameState, team: 0 | 1): string {
  const ps = teamSeats(s, team);
  return ps.length === 1 ? ps[0].name : ps.map((p) => p.name).join(" & ");
}

// ── Actions ─────────────────────────────────────────────────────────────────
export class IllegalAction extends Error {}

function takeFromHand(p: Seat, id: string): Card {
  const i = p.hand.findIndex((c) => c.id === id);
  if (i < 0) throw new IllegalAction(`card ${id} not in hand`);
  return p.hand.splice(i, 1)[0];
}

/** Apply an action for `seat`; returns a NEW state (input is not mutated). */
export function apply(state: GameState, seat: number, a: Action): GameState {
  const s = cloneState(state);
  applyMut(s, seat, a);
  return s;
}

/** In-place variant for simulations. */
export function applyMut(s: GameState, seat: number, a: Action): void {
  const d = s.pending;
  if (!d) throw new IllegalAction("no decision pending");
  if (d.seat !== seat) throw new IllegalAction(`not seat ${seat}'s decision`);
  const p = s.seats[seat];
  switch (d.kind) {
    case "muster": {
      if (a.type !== "muster") throw new IllegalAction("expected muster");
      const ids = [...new Set(a.ids)].slice(0, d.max);
      const back = ids.map((id) => takeFromHand(p, id));
      s.draw.push(...back);
      const fresh = s.draw.splice(0, back.length);
      p.hand.push(...fresh);
      log(s, { type: "muster", seat, ids: fresh.map((c) => c.id), priv: seat, text: back.length ? `${p.name} musters ${back.length} fresh recruit${back.length > 1 ? "s" : ""}.` : `${p.name} keeps their ranks as dealt.` });
      s.pending = null;
      const nxt = seat + 1;
      if (nxt < s.seats.length) s.pending = { kind: "muster", seat: nxt, max: musterMax(s, nxt) };
      else startRound(s);
      return;
    }
    case "turn": {
      s.pending = null;
      if (a.type === "play") {
        const pre = p.hand.find((c) => c.id === a.id);
        if (pre && !canDeploy(s, seat, pre)) {
          s.pending = d;
          throw new IllegalAction("only one Espiya may be sent each round");
        }
        const card = takeFromHand(p, a.id);
        s.queue = [{ t: "endTurn", seat }];
        deploy(s, seat, card);
        chargeCommand(s, seat);
      } else if (a.type === "pass") {
        p.passed = true;
        log(s, { type: "pass", seat, text: `${p.name} passes, and holds the line.` });
        s.queue = [{ t: "endTurn", seat }];
      } else if (a.type === "command") {
        if (!canCommand(s, seat)) {
          s.pending = d;
          throw new IllegalAction("command unavailable");
        }
        p.commandUsed = true;
        p.cmdCharge = 0;
        p.cmdUses = (p.cmdUses ?? 0) + 1;
        const cmd = COMMANDS[p.command!];
        log(s, { type: "command", seat, text: `${p.name} gives the Command: ${cmd.name}!` });
        s.queue = [{ t: "endTurn", seat }];
        switch (cmd.id) {
          case "tribute": {
            // Hire two mercenaries straight from the Draw Pile (abilities fire).
            s.queue.unshift({ t: "hireTop", seat }, { t: "hireTop", seat });
            break;
          }
          case "sanctuary": {
            let best: FieldCard | null = null;
            for (const q of teamSeats(s, p.team))
              for (const fc of q.field) {
                fc.stunned = false;
                if (isNumbered(fc.card)) {
                  fc.prot = true;
                  if (!best || basePower(fc.card, s.rules) > basePower(best.card, s.rules)) best = fc;
                }
              }
            if (best && s.rules.copasBless) best.blessed = true;
            drawCards(s, seat, 1);
            break;
          }
          case "archives":
            drawCards(s, seat, 1);
            s.queue.unshift({ t: "study", seat, n: 3 });
            break;
          case "siege":
            // With little to shoot at, the arrows are not wasted: draw one more.
            drawCards(s, seat, stunTargets(s, seat).length <= 1 ? 2 : 1);
            s.queue.unshift({ t: "siege", seat, left: 3 });
            break;
          case "felling": {
            drawCards(s, seat, 2);
            if (!fellTargets(s, seat).length) log(s, { type: "skip", seat, text: `The axes ring, but no foe stands within reach.` });
            s.queue.unshift({ t: "fell", seat, left: 1 });
            break;
          }
          case "seal": {
            drawCards(s, seat, 1);
            let best: { q: Seat; fc: FieldCard } | null = null;
            for (const q of teamSeats(s, enemyTeam(p.team)))
              for (const fc of q.field)
                if (!fc.prot && kindOf(fc.card) !== "ace" && (!best || powerOf(fc, s.rules) > powerOf(best.fc, s.rules))) best = { q, fc };
            if (best && powerOf(best.fc, s.rules) > 0) {
              best.q.field.splice(best.q.field.indexOf(best.fc), 1);
              p.field.push(best.fc);
              log(s, { type: "banish", seat, ids: [best.fc.card.id], target: { seat, id: best.fc.card.id }, text: `By the Regent's seal, the ${cardName(best.fc.card)} of ${best.q.name} now kneels to ${p.name}.` });
            } else log(s, { type: "skip", seat, text: `The seal is pressed, but there is nothing worth the taking.` });
            break;
          }
        }
      } else {
        s.pending = d;
        throw new IllegalAction("expected play, pass or command");
      }
      break;
    }
    case "extra": {
      if (a.type === "skip") {
        if (!d.optional && (p.hand.some((c) => canDeploy(s, seat, c)) || d.hire)) throw new IllegalAction("this deployment is mandatory");
        s.pending = null;
        log(s, { type: "skip", seat, text: `${p.name} keeps the coin in the purse.` });
      } else if (a.type === "play") {
        const pre = p.hand.find((c) => c.id === a.id);
        if (pre && !canDeploy(s, seat, pre)) throw new IllegalAction("only one Espiya may be sent each round");
        const card = takeFromHand(p, a.id);
        s.pending = null;
        deploy(s, seat, card);
        chargeCommand(s, seat);
      } else if (a.type === "hire" && d.hire && s.draw.length) {
        const card = s.draw.shift()!;
        s.pending = null;
        log(s, { type: "hire", seat, ids: [card.id], text: `${p.name} spends Oros and hires a sword from the Draw Pile: the ${cardName(card)}!` });
        deploy(s, seat, card);
      } else throw new IllegalAction("expected play, hire or skip");
      break;
    }
    case "protect":
    case "stun":
    case "banish": {
      if (a.type === "skip" && d.optional) {
        s.pending = null;
        break;
      }
      if (a.type !== "target") throw new IllegalAction("expected target");
      const ok = d.targets.some((t) => t.seat === a.target.seat && t.id === a.target.id);
      if (!ok) throw new IllegalAction("invalid target");
      const fc = findField(s, a.target)!;
      const owner = s.seats[a.target.seat];
      s.pending = null;
      if (d.kind === "protect") {
        fc.prot = true;
        if (s.rules.copasBless) fc.blessed = true;
        log(s, { type: "protect", seat, target: a.target, ids: [fc.card.id], text: `${p.name} blesses the ${cardName(fc.card)}. No harm may touch it this round.` });
      } else if (d.kind === "stun") {
        fc.stunned = true;
        log(s, { type: "stun", seat, target: a.target, ids: [fc.card.id], text: `${p.name} stuns the ${cardName(fc.card)} of ${owner.name}, and it falls to 1 power.` });
      } else {
        owner.field = owner.field.filter((f) => f !== fc);
        s.teams[owner.team].discard.push(fc.card);
        log(s, { type: "banish", seat, target: a.target, ids: [fc.card.id], text: d.then?.t === "fell" ? `The axes of ${p.name} bring down the ${cardName(fc.card)} of ${owner.name}.` : `The Queen of ${p.name} strikes down the ${cardName(fc.card)} of ${owner.name}.` });
      }
      if (d.then) s.queue.unshift(d.then);
      break;
    }
    case "study": {
      if (a.type !== "pick") throw new IllegalAction("expected pick");
      const pick = d.options.find((c) => c.id === a.id);
      if (!pick) throw new IllegalAction("invalid pick");
      s.draw.splice(0, d.options.length);
      p.hand.push(pick);
      s.draw.push(...d.options.filter((c) => c !== pick));
      s.pending = null;
      log(s, { type: "study", seat, ids: [pick.id], priv: seat, text: `${p.name} reads the top ${d.options.length} cards and keeps but one.` });
      break;
    }
    case "recover": {
      if (a.type !== "pick") throw new IllegalAction("expected pick");
      const disc = s.teams[p.team].discard;
      const i = disc.findIndex((c) => c.id === a.id);
      if (i < 0) throw new IllegalAction("invalid pick");
      const [c] = disc.splice(i, 1);
      p.hand.push(c);
      s.pending = null;
      log(s, { type: "recover", seat, ids: [c.id], text: `The Jack of ${p.name} raises the ${cardName(c)} and returns it to the ranks.` });
      break;
    }
    case "decree": {
      if (a.type !== "suit") throw new IllegalAction("expected suit");
      s.pending = null;
      log(s, { type: "decree", seat, suit: a.suit, text: `The King of ${p.name} decrees the power of ${SUIT_INFO[a.suit].name}.` });
      resolveSuit(s, seat, a.suit);
      break;
    }
    case "conscript": {
      if (a.type !== "conscript") throw new IllegalAction("expected conscript");
      const ids = [...new Set(a.ids)];
      if (ids.length !== d.count) throw new IllegalAction(`choose exactly ${d.count}`);
      s.conscript!.chosen[seat] = ids.map((id) => takeFromHand(p, id));
      s.conscript!.idx++;
      s.pending = null;
      s.queue.unshift({ t: "conscriptNext" });
      break;
    }
  }
  advance(s);
}

// ── Legal options (for AI, tests, UI hints) ─────────────────────────────────
export function legalActions(s: GameState): Action[] {
  const d = s.pending;
  if (!d) return [];
  const p = s.seats[d.seat];
  switch (d.kind) {
    case "muster":
      return [{ type: "muster", ids: [] }];
    case "turn": {
      const out: Action[] = p.hand.filter((c) => canDeploy(s, d.seat, c)).map((c) => ({ type: "play", id: c.id }) as Action);
      out.push({ type: "pass" });
      if (canCommand(s, d.seat)) out.push({ type: "command" });
      return out;
    }
    case "extra": {
      const ok = p.hand.filter((c) => canDeploy(s, d.seat, c));
      const out: Action[] = ok.map((c) => ({ type: "play", id: c.id }) as Action);
      if (d.hire && s.draw.length) out.push({ type: "hire" });
      if (d.optional || !ok.length) out.push({ type: "skip" });
      return out;
    }
    case "protect":
    case "stun":
    case "banish": {
      const out: Action[] = d.targets.map((t) => ({ type: "target", target: t }) as Action);
      if (d.optional) out.push({ type: "skip" });
      return out;
    }
    case "study":
    case "recover":
      return d.options.map((c) => ({ type: "pick", id: c.id }) as Action);
    case "decree":
      return (["O", "C", "L", "B"] as Suit[]).map((suit) => ({ type: "suit", suit }) as Action);
    case "conscript": {
      const ids = p.hand.map((c) => c.id);
      if (d.count === 1) return ids.map((id) => ({ type: "conscript", ids: [id] }) as Action);
      const out: Action[] = [];
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) out.push({ type: "conscript", ids: [ids[i], ids[j]] });
      return out;
    }
  }
}

// ── Redacted view (what one seat is allowed to know) ────────────────────────
export const HIDDEN = "?";

export function viewFor(s: GameState, seat: number | null): GameState {
  const v = cloneState(s);
  const hide = (cards: Card[], tag: string) => cards.map((_, i) => ({ id: `${HIDDEN}${tag}${i}`, suit: null, rank: "X" }) as Card);
  for (const p of v.seats) if (p.seat !== seat) p.hand = hide(p.hand, `h${p.seat}.`);
  v.draw = hide(v.draw, "d");
  v.rng = 0;
  if (v.pending && v.pending.seat !== seat) {
    if (v.pending.kind === "study" || v.pending.kind === "recover") v.pending = { ...v.pending, options: [] };
  }
  if (v.conscript) {
    const chosen: Record<number, Card[]> = {};
    for (const k of Object.keys(v.conscript.chosen)) chosen[+k] = +k === seat ? v.conscript.chosen[+k] : [];
    v.conscript = { ...v.conscript, chosen };
  }
  v.log = v.log.map((e) => (e.priv !== undefined && e.priv !== seat && e.ids ? { ...e, ids: undefined } : e));
  return v;
}
