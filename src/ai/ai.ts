// ─────────────────────────────────────────────────────────────────────────────
//  ASPADAS AI generals.
//   • Recruit  — plays the board greedily, rarely passes on purpose.
//   • Veteran  — Gwent-style card-economy heuristics: when to bleed, when to pass.
//   • Warlord  — determinized Monte Carlo: samples the hidden cards and plays
//                out hundreds of futures with the Veteran policy.
//  AIs only ever see a redacted view (viewFor) — they never cheat.
// ─────────────────────────────────────────────────────────────────────────────
import { type Card, type Suit, createDeck, isNumbered, kindOf } from "../engine/cards";
import { basePower } from "../engine/rules";
import {
  type Action, type GameState, type Target, HIDDEN, applyMut, canCommand, cloneState,
  canDeploy, enemyTeam, rechargeOf, findField, legalActions, powerOf, teamPower, teamSeats,
} from "../engine/game";

export type Level = "recruit" | "veteran" | "warlord";

/** Average value of an extra card in hand, in power units. */
const CARD = 3.5;

interface Ctx {
  P: Params;
  s: GameState;
  seat: number;
  team: 0 | 1;
  rnd: () => number;
  noise: number;
}

// ── valuation helpers ───────────────────────────────────────────────────────
function holdValue(c: Card, s: GameState): number {
  const r = s.rules;
  switch (kindOf(c)) {
    case "royal":
      return c.rank === "K" ? r.power.K + 3 : c.rank === "Q" ? r.power.Q + 4 : r.power.J + (s.round > 1 ? 3 : 2);
    case "ace":
      return 4;
    case "joker":
      return 2.5;
    case "numbered": {
      const p = basePower(c, r);
      const bonus = c.suit === "L" ? (s.draw.length ? 3.2 : 0) : c.suit === "B" ? 2 : c.suit === "O" ? (r.orosHire ? 3 : 0.8) : 0.8 + r.copasBonus + (r.copasBless ? 3 : 0);
      return p + bonus;
    }
  }
}

function bestStun(ctx: Ctx): { gain: number; t?: Target } {
  let best = { gain: 0 } as { gain: number; t?: Target };
  for (const p of teamSeats(ctx.s, enemyTeam(ctx.team)))
    for (const fc of p.field)
      if ((isNumbered(fc.card) || (ctx.s.rules.bastosRoyals && kindOf(fc.card) === "royal")) && !fc.prot && !fc.stunned) {
        const g = powerOf(fc, ctx.s.rules) - 1;
        if (g > best.gain || !best.t) best = { gain: g, t: { seat: p.seat, id: fc.card.id } };
      }
  return best;
}

function bestBanish(ctx: Ctx): { gain: number; t?: Target } {
  let best = { gain: -1 } as { gain: number; t?: Target };
  for (const p of teamSeats(ctx.s, enemyTeam(ctx.team)))
    for (const fc of p.field)
      if (!fc.prot) {
        const g = powerOf(fc, ctx.s.rules);
        if (g > best.gain) best = { gain: g, t: { seat: p.seat, id: fc.card.id } };
      }
  return best.t ? best : { gain: 0 };
}

function suitValue(ctx: Ctx, suit: Suit, exclude?: Card): number {
  const s = ctx.s;
  switch (suit) {
    case "L": return s.draw.length >= 1 ? CARD + (s.draw.length >= 2 ? 0.6 : 0) : 0;
    case "B": return bestStun(ctx).gain;
    case "O": {
      if (s.rules.orosHire && s.draw.length) return 3.2;
      const others = s.seats[ctx.seat].hand.filter((c) => c !== exclude);
      return others.length ? 0.9 : 0;
    }
    case "C": {
      // protection matters when the enemy still holds stuns / officers
      const mine = teamSeats(s, ctx.team).flatMap((p) => p.field).filter((f) => isNumbered(f.card) && !f.prot);
      const top = Math.max(0, ...mine.map((f) => powerOf(f, s.rules)));
      return (top >= 4 ? 1.2 : top >= 2 ? 0.6 : 0.2) + (top > 0 ? s.rules.copasBonus : 0) + (s.rules.copasBless ? Math.max(top, 2) : 0);
    }
  }
}

/** Immediate board swing + future card value of deploying `c` right now. */
function playValue(ctx: Ctx, c: Card): { imm: number; cards: number } {
  const s = ctx.s;
  const r = s.rules;
  const k = kindOf(c);
  if (k === "ace") return { imm: -r.power.A, cards: Math.min(r.spyDraw, s.draw.length) };
  if (k === "joker") return { imm: 0, cards: 0 };
  let imm = basePower(c, r);
  let cards = 0;
  if (k === "numbered") {
    if (c.suit === "B") imm += bestStun(ctx).gain;
    else if (c.suit === "L") cards += s.draw.length ? 1 : 0;
    else if (c.suit === "O") imm += suitValue(ctx, "O", c);
    else if (c.suit === "C") imm += suitValue(ctx, "C") + 0.3;
  } else if (c.rank === "Q") imm += bestBanish(ctx).gain;
  else if (c.rank === "J") cards += s.teams[ctx.team].discard.length ? 1 : 0;
  else if (c.rank === "K") {
    const opts = (["L", "B", "O", "C"] as Suit[]).map((x) => (x === "L" ? { imm: 0, cards: suitValue(ctx, x) ? 1 : 0 } : { imm: suitValue(ctx, x, c), cards: 0 }));
    const best = opts.reduce((a, b) => (a.imm + a.cards * CARD >= b.imm + b.cards * CARD ? a : b));
    imm += best.imm;
    cards += best.cards;
  }
  return { imm, cards };
}

function commandValue(ctx: Ctx): { imm: number; cards: number } {
  const s = ctx.s;
  const p = s.seats[ctx.seat];
  switch (p.command) {
    case "tribute": return { imm: Math.min(2, s.draw.length) * 3.5, cards: 0 };
    case "archives": return { imm: 0.8, cards: Math.min(2, s.draw.length) };
    case "siege": {
      const gains: number[] = [];
      for (const q of teamSeats(s, enemyTeam(ctx.team)))
        for (const fc of q.field) if ((isNumbered(fc.card) || (s.rules.bastosRoyals && kindOf(fc.card) === "royal")) && !fc.prot && !fc.stunned) gains.push(powerOf(fc, s.rules) - 1);
      gains.sort((a, b) => b - a);
      return { imm: (gains[0] ?? 0) + (gains[1] ?? 0) + (gains[2] ?? 0), cards: s.draw.length ? 1 : 0 };
    }
    case "felling": {
      const g: number[] = [];
      for (const q of teamSeats(s, enemyTeam(ctx.team)))
        for (const fc of q.field) if (!fc.prot && kindOf(fc.card) !== "ace") g.push(powerOf(fc, s.rules));
      g.sort((a, b) => b - a);
      return { imm: g[0] ?? 0, cards: Math.min(2, s.draw.length) };
    }
    case "seal": {
      let best = 0;
      for (const q of teamSeats(s, enemyTeam(ctx.team)))
        for (const fc of q.field) if (!fc.prot && kindOf(fc.card) !== "ace") best = Math.max(best, powerOf(fc, s.rules));
      return { imm: best * 2, cards: s.draw.length ? 1 : 0 };
    }
    case "sanctuary": {
      let v = 0;
      for (const q of teamSeats(s, ctx.team))
        for (const fc of q.field) {
          if (fc.stunned) v += basePower(fc.card, s.rules) - 1;
          else if (isNumbered(fc.card) && !fc.prot) v += powerOf(fc, s.rules) * 0.25;
        }
      return { imm: v, cards: s.draw.length ? 1 : 0 };
    }
    default: return { imm: 0, cards: 0 };
  }
}

// ── situation ───────────────────────────────────────────────────────────────
function situation(ctx: Ctx) {
  const s = ctx.s;
  const myP = teamPower(s, ctx.team);
  const opP = teamPower(s, enemyTeam(ctx.team));
  const mine = teamSeats(s, ctx.team);
  const theirs = teamSeats(s, enemyTeam(ctx.team));
  const myH = mine.reduce((a, p) => a + p.hand.length, 0);
  const opH = theirs.reduce((a, p) => a + p.hand.length, 0);
  const enemiesPassed = theirs.every((p) => p.passed);
  const myWins = s.teams[ctx.team].wins;
  const opWins = s.teams[enemyTeam(ctx.team)].wins;
  const decisive = opWins >= 1 || s.round >= s.rules.maxRounds;
  const spent = mine.reduce((a, p) => a + p.field.filter((f) => f.by === p.seat).length, 0);
  return { myP, opP, lead: myP - opP, myH, opH, enemiesPassed, myWins, opWins, decisive, spent };
}

type Candidate = { a: Action; score: number; imm: number; cards: number; card?: Card };

/** Tunable policy knobs — optimised by self-play (sim/tune.ts). */
export interface Params {
  holdEarly: number;   // weight on keeping strong cards in a non-decisive round
  holdMust: number;    // … in a must-win round that is not the last
  holdFinal: number;   // … in the final round
  cardW: number;       // value of +1 card (non-final)
  cardFinal: number;   // value of +1 card in the final round
  passLead: number;    // ahead by ≥ this with no card advantage → pass (round 1)
  passAdv: number;     // … "no card advantage" means cardAdv ≤ this
  bigLead: number;     // ahead by ≥ this → pass regardless
  concede: number;     // behind by ≥ this with card disadvantage → concede round
  spentCap: number;    // spent ≥ this many cards and still behind → stop
  mpConcede: number;   // holding match point, behind by ≥ this → let the round go
  chaseSlack: number;  // when opponent passed: accept ending ≥ this many cards behind
  minPlay: number;     // don't play a card scoring below this in a non-decisive round
  mustPassLead: number;// must-win but not final: pass when ahead by ≥ this and card adv ≤ 0
  cmdReserve: number;  // reluctance to spend the Command early
}

export const DEFAULT_PARAMS: Params = {
  holdEarly: 0.6, holdMust: 0.45, holdFinal: 0.1, cardW: 3.5, cardFinal: 2.6,
  passLead: 999, passAdv: 0, bigLead: 12, concede: 999, spentCap: 999, mpConcede: 999,
  chaseSlack: 1, minPlay: -999, mustPassLead: 99, cmdReserve: 2.2,
};

let ACTIVE: Params = DEFAULT_PARAMS;

const TEMPO_HOLD = 0.7;

function phaseOf(ctx: Ctx, sit: ReturnType<typeof situation>): "early" | "must" | "final" {
  const s = ctx.s;
  if (s.round >= s.rules.maxRounds || (sit.myWins >= 1 && sit.opWins >= 1)) return "final";
  if (sit.opWins >= 1) return "must";
  return "early";
}

function candidates(ctx: Ctx, includeCommand: boolean): Candidate[] {
  const P = ctx.P;
  const s = ctx.s;
  const p = s.seats[ctx.seat];
  const sit = situation(ctx);
  const ph = phaseOf(ctx, sit);
  const holdW = ph === "final" ? P.holdFinal : ph === "must" ? P.holdMust : P.holdEarly;
  const cardW = ph === "final" ? P.cardFinal : P.cardW;
  const out: Candidate[] = p.hand.filter((c) => canDeploy(s, ctx.seat, c)).map((c) => {
    const v = playValue(ctx, c);
    const score = v.imm + v.cards * cardW - holdW * holdValue(c, s) + (ctx.noise ? (ctx.rnd() - 0.5) * ctx.noise : 0);
    return { a: { type: "play", id: c.id }, score, imm: v.imm, cards: v.cards, card: c };
  });
  if (includeCommand && canCommand(s, ctx.seat)) {
    const v = commandValue(ctx);
    // Commands that only bend the present battle are worth far more in the deciding round.
    const tempo = p.command === "siege" || p.command === "felling" || p.command === "seal";
    const K = +(globalThis as any).process?.env?.CMD_K || TEMPO_HOLD;
    let reserve = ph === "final" ? 0 : (ph === "must" ? P.cmdReserve / 2 : P.cmdReserve) + (tempo ? v.imm * (ph === "must" ? K / 2 : K) : 0);
    // A Command that comes back after enough cards is cheaper to spend: the
    // more cards still to play, the likelier it returns before the end.
    const need = rechargeOf(s.rules);
    // (Giving it now must leave it able to return.)
    if (need > 0 && reserve > 0 && (p.cmdUses ?? 0) < (s.rules.commandRecharges ?? Infinity)) {
      const back = Math.min(1, p.hand.length / need);
      reserve *= 1 - 0.6 * back;
    }
    out.push({ a: { type: "command" }, score: v.imm + v.cards * cardW - reserve, imm: v.imm, cards: v.cards });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Cheapest single play that overtakes the enemy right now. */
function cheapestOvertake(ctx: Ctx, need: number): Candidate | null {
  const cs = candidates(ctx, true).filter((c) => c.imm >= need);
  if (!cs.length) return null;
  cs.sort((a, b) => (a.card ? holdValue(a.card, ctx.s) : 4) - (b.card ? holdValue(b.card, ctx.s) : 4));
  return cs[0];
}

function maxReach(ctx: Ctx): number {
  return candidates(ctx, true).reduce((a, c) => a + Math.max(0, c.imm) + c.cards * 2.5, 0);
}

// ── Turn policy ─────────────────────────────────────────────────────────────
function turnPolicy(ctx: Ctx, level: Level): Action {
  const P = ctx.P;
  const sit = situation(ctx);
  const cands = candidates(ctx, true);
  const pass: Action = { type: "pass" };
  if (!cands.length) return pass;
  const best = cands[0];
  const ph = phaseOf(ctx, sit);

  if (level === "recruit") {
    if (sit.enemiesPassed && sit.lead > 0) return pass;
    if (ph === "early" && sit.lead > 8 && ctx.rnd() < 0.6) return pass;
    if (ph === "early" && sit.lead < -12 && ctx.rnd() < 0.5) return pass;
    return cands[Math.floor(ctx.rnd() * Math.min(3, cands.length))].a;
  }

  if (sit.enemiesPassed) {
    if (sit.lead > 0) return pass;
    const need = -sit.lead + 1;
    const mustWin = ph !== "early" || sit.myWins >= 1;
    if (maxReach(ctx) < need) return pass; // hopeless — save the army
    const one = cheapestOvertake(ctx, need);
    if (one) return mustWin || sit.myH - 1 >= sit.opH - P.chaseSlack ? one.a : pass;
    if (mustWin) return best.a;
    const pos = cands.filter((c) => c.imm > 0).sort((a, b) => b.imm - a.imm);
    let sum = 0, k = 0;
    for (const c of pos) { sum += c.imm; k++; if (sum >= need) break; }
    if (sum >= need && sit.myH - k >= sit.opH - P.chaseSlack) return pos[0].a;
    return pass;
  }

  const cardAdv = sit.myH - sit.opH;
  if (ph === "final") {
    if (sit.lead > 0 && sit.opH === 0) return pass;
    return best.a;
  }
  if (ph === "must") {
    if (sit.lead >= P.mustPassLead && cardAdv <= 0) return pass;
    return best.a;
  }
  // early (round 1, or we hold match point)
  if (sit.lead > 0) {
    if (cardAdv <= P.passAdv && sit.lead >= P.passLead) return pass;
    if (sit.lead >= P.bigLead) return pass;
    if (best.score < P.minPlay) return pass;
    return best.a;
  }
  const deficit = -sit.lead;
  if (sit.myWins >= 1 && deficit >= P.mpConcede) return pass;
  if (cardAdv < 0 && deficit >= P.concede) return pass;
  if (sit.spent >= P.spentCap && cardAdv <= 0 && deficit > 0) return pass;
  return best.a;
}

// ── Sub-decisions ───────────────────────────────────────────────────────────
function decide(ctx: Ctx, level: Level): Action {
  const s = ctx.s;
  const d = s.pending!;
  const p = s.seats[ctx.seat];
  switch (d.kind) {
    case "muster": {
      const ranked = p.hand.slice().sort((a, b) => holdValue(a, s) - holdValue(b, s));
      const ids = ranked.filter((c) => holdValue(c, s) < 2.6).slice(0, d.max).map((c) => c.id);
      return { type: "muster", ids };
    }
    case "turn":
      return turnPolicy(ctx, level);
    case "extra": {
      if (d.hire && s.draw.length) {
        const want0 = turnPolicy(ctx, level);
        const c0 = want0.type === "play" ? p.hand.find((c) => c.id === want0.id) : undefined;
        if (!c0 || playValue(ctx, c0).imm < 5 || phaseOf(ctx, situation(ctx)) !== "final") return { type: "hire" };
      }
      const want = turnPolicy(ctx, level);
      if (want.type === "play") return want;
      const ok = p.hand.filter((c) => canDeploy(s, ctx.seat, c));
      if (d.optional || !ok.length) return { type: "skip" };
      const cheapest = ok.sort((a, b) => holdValue(a, s) - holdValue(b, s))[0];
      return { type: "play", id: cheapest.id };
    }
    case "protect": {
      const t = d.targets.slice().sort((a, b) => powerOf(findField(s, b)!, s.rules) - powerOf(findField(s, a)!, s.rules))[0];
      return { type: "target", target: t };
    }
    case "stun": {
      const t = d.targets.slice().sort((a, b) => powerOf(findField(s, b)!, s.rules) - powerOf(findField(s, a)!, s.rules))[0];
      if (d.optional && powerOf(findField(s, t)!, s.rules) <= 1) return { type: "skip" };
      return { type: "target", target: t };
    }
    case "banish": {
      const t = d.targets.slice().sort((a, b) => powerOf(findField(s, b)!, s.rules) - powerOf(findField(s, a)!, s.rules))[0];
      return { type: "target", target: t };
    }
    case "study":
    case "recover": {
      const c = d.options.slice().sort((a, b) => holdValue(b, s) - holdValue(a, s))[0];
      return { type: "pick", id: c.id };
    }
    case "decree": {
      const opts = (["L", "B", "O", "C"] as Suit[]).map((x) => ({ x, v: x === "L" ? (s.draw.length ? CARD : 0) : suitValue(ctx, x) }));
      opts.sort((a, b) => b.v - a.v);
      return { type: "suit", suit: opts[0].x };
    }
    case "conscript": {
      // Conscripts fight without abilities: throw raw power if we want this
      // round, throw our weakest cards otherwise.
      const sit = situation(ctx);
      const wantRound = sit.decisive || sit.lead >= -4;
      const score = (c: Card) => (wantRound ? basePower(c, s.rules) * 1.2 - holdValue(c, s) : -holdValue(c, s));
      const ids = p.hand.slice().sort((a, b) => score(b) - score(a)).slice(0, d.count).map((c) => c.id);
      return { type: "conscript", ids };
    }
  }
}

// ── Determinization for Monte Carlo ─────────────────────────────────────────
export function determinize(view: GameState, seat: number, rnd: () => number): GameState {
  const s = cloneState(view);
  const nDecks = s.seats.length === 4 ? 2 : 1;
  const all = nDecks === 2 ? [...createDeck(), ...createDeck("b")] : createDeck();
  const known = new Set<string>();
  for (const p of s.seats) {
    for (const fc of p.field) known.add(fc.card.id);
    for (const c of p.hand) if (!c.id.startsWith(HIDDEN)) known.add(c.id);
  }
  for (const t of s.teams) for (const c of t.discard) known.add(c.id);
  if (s.conscript) for (const k of Object.keys(s.conscript.chosen)) for (const c of s.conscript.chosen[+k]) known.add(c.id);
  if (s.pending && (s.pending.kind === "study" || s.pending.kind === "recover")) for (const c of s.pending.options) known.add(c.id);
  const unseen = all.filter((c) => !known.has(c.id));
  for (let i = unseen.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [unseen[i], unseen[j]] = [unseen[j], unseen[i]];
  }
  // Others' hidden conscript choices come out of the unseen pool.
  if (s.conscript)
    for (const k of Object.keys(s.conscript.chosen)) {
      const seatK = +k;
      if (seatK !== seat && s.conscript.chosen[seatK].length === 0 && s.conscript.order.indexOf(seatK) < s.conscript.idx)
        s.conscript.chosen[seatK] = unseen.splice(0, 2);
    }
  // Pending study options sit on top of the draw pile.
  const studyTop = s.pending && s.pending.kind === "study" && s.pending.seat === seat ? s.pending.options : [];
  for (const p of s.seats) p.hand = p.hand.map((c) => (c.id.startsWith(HIDDEN) ? unseen.pop()! : c));
  const rest = s.draw.length - studyTop.length;
  s.draw = [...studyTop, ...unseen.splice(0, Math.max(0, rest))];
  s.rng = Math.floor(rnd() * 2 ** 31);
  return s;
}

// ── Public API ──────────────────────────────────────────────────────────────
export function makeRng(seed: number) {
  let t = seed | 0;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let x = Math.imul(t ^ (t >>> 15), t | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function safe(ctx: Ctx, a: Action): Action {
  const legal = legalActions(ctx.s);
  const same = (x: Action) => JSON.stringify(x) === JSON.stringify(a);
  if (a.type === "muster" || a.type === "conscript" || legal.some(same)) return a;
  return legal[0];
}

/** Fast heuristic choice (no search). `view` should be viewFor(state, seat). */
export function heuristicAction(view: GameState, seat: number, level: Level, rnd: () => number = Math.random, params?: Params): Action {
  const ctx: Ctx = { P: params ?? ACTIVE, s: view, seat, team: view.seats[seat].team, rnd, noise: level === "recruit" ? 3 : 0 };
  return safe(ctx, decide(ctx, level === "warlord" ? "veteran" : level));
}

/** Play out the rest of the match with the Veteran policy; returns score for `team` (1 win, .5 draw, 0 loss). */
function rollout(s: GameState, team: 0 | 1, rnd: () => number, noise: number): number {
  let guard = 0;
  while (s.phase !== "over" && s.pending && guard++ < 400) {
    const seat = s.pending.seat;
    const ctx: Ctx = { P: ACTIVE, s, seat, team: s.seats[seat].team, rnd, noise };
    applyMut(s, seat, safe(ctx, decide(ctx, "veteran")));
  }
  if (s.winner === "draw") return 0.5;
  return s.winner === team ? 1 : 0;
}

/** Monte Carlo search over this seat's legal actions. */
export function warlordAction(view: GameState, seat: number, rnd: () => number = Math.random, budget = 360): Action {
  const d = view.pending!;
  // Only search the big decisions; sub-choices use the heuristic.
  if (d.kind !== "turn" && d.kind !== "extra" && d.kind !== "decree" && d.kind !== "conscript")
    return heuristicAction(view, seat, "veteran", rnd);
  let acts = legalActions(view);
  if (d.kind === "conscript" && acts.length > 12) {
    // too many pairs: keep heuristic pick + a few alternatives
    const h = heuristicAction(view, seat, "veteran", rnd);
    acts = [h, ...acts.sort(() => rnd() - 0.5).slice(0, 7)];
  }
  if (acts.length === 1) return acts[0];
  const team = view.seats[seat].team;
  const stats = acts.map(() => ({ w: 0, n: 0 }));
  const per = Math.max(12, Math.floor(budget / acts.length));
  for (let i = 0; i < per; i++) {
    const world = determinize(view, seat, rnd);
    for (let k = 0; k < acts.length; k++) {
      const s = cloneState(world);
      try {
        applyMut(s, seat, acts[k]);
      } catch {
        stats[k].n++;
        continue;
      }
      stats[k].w += rollout(s, team, rnd, 1.2);
      stats[k].n++;
    }
  }
  let bi = 0;
  for (let k = 1; k < acts.length; k++) if (stats[k].w / stats[k].n > stats[bi].w / stats[bi].n + 1e-9) bi = k;
  return acts[bi];
}

export function chooseAction(view: GameState, seat: number, level: Level, rnd: () => number = Math.random): Action {
  if (level === "warlord") return warlordAction(view, seat, rnd);
  return heuristicAction(view, seat, level, rnd);
}

/** Swap the default Veteran parameters (used by the tuner and by difficulty presets). */
export function setActiveParams(p: Params) {
  ACTIVE = p;
}
