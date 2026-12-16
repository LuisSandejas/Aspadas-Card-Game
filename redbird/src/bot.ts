// A study buddy who plays to win: places courses, chases its nearest
// graduation, charges fees when they bite, appeals when it hurts, and pays
// with what it needs least.
import { COLOUR, DEFS, type Colour, placeColours, isFree } from "./engine/cards";
import { type HallId, TUNE } from "./engine/halls";
import {
  type Action,
  type GameState,
  type Group,
  TOKEN,
  canTake,
  guarded,
  completedColours,
  handMax,
  has,
  playsFor,
  powerReady,
  settleables,
  tokenReady,
  fee,
  groupOfBonus,
  groupOfCard,
  isComplete,
  ohGroups,
  payables,
  tableWorth,
  validCount,
} from "./engine/game";

const key = (s: GameState, id: string) => s.deck[id] ?? "";
const val = (s: GameState, id: string) => DEFS[key(s, id)]?.value ?? 0;
const others = (s: GameState, p: number) => s.players.map((_, i) => i).filter((i) => i !== p);

/** Best open count of a colour for player p (cards toward the next completion). */
function progress(s: GameState, p: number, c: Colour): number {
  const gs = s.players[p].groups.filter((g) => g.colour === c && !isComplete(s, g));
  return gs.reduce((m, g) => Math.max(m, validCount(s, g) || g.cards.length), 0);
}
const doneColour = (s: GameState, p: number, c: Colour) => completedColours(s, p).includes(c);

/** How much a course card of colour c is worth to player p right now. */
function courseWorth(s: GameState, p: number, c: Colour): number {
  const need = COLOUR[c].need;
  if (doneColour(s, p, c)) return 0.4; // a second group counts for nothing toward graduating
  const have = progress(s, p, c);
  const left = need - have;
  let v = 2 + have * 2 + (left === 1 ? 6 : 0);
  if (left === 1 && completedColours(s, p).length === 2) v += 40; // this graduates
  return v;
}

function bestColour(s: GameState, p: number, card: string): Colour {
  const opts = placeColours(key(s, card));
  if (isFree(key(s, card))) {
    // Only where a real card already sits.
    // No Mercy counts one Free Elective per group, so skip groups that hold one.
    const one = s.rules?.deck === "nomercy";
    const real = opts.filter((c) =>
      s.players[p].groups.some((g) => g.colour === c && !isComplete(s, g) && g.cards.some((x) => !isFree(key(s, x))) && !(one && g.cards.some((x) => isFree(key(s, x))))),
    );
    if (real.length) return real.sort((a, b) => courseWorth(s, p, b) - courseWorth(s, p, a))[0];
  }
  return opts.slice().sort((a, b) => courseWorth(s, p, b) - courseWorth(s, p, a))[0];
}

function handOf(s: GameState, p: number, k: string) {
  return s.players[p].hand.filter((c) => key(s, c) === k);
}

/** The hall a bot joins, from those on offer. */
const HALL_PREF: Record<HallId, number> = { h1: 5, h2: 6, h3: 3, h4: 4, h5: 2, h6: 3, h7: 4, h8: 4, h9: 3 };
export function botHall(offer: HallId[], rnd = Math.random): HallId {
  return offer.slice().sort((a, b) => HALL_PREF[b] + rnd() * 3 - (HALL_PREF[a] + rnd() * 3))[0];
}

export function botAction(s: GameState, p: number): Action {
  if (s.phase === "pick") return { type: "hall", hall: botHall(s.players[p].offer ?? ["h1"]) };
  const d = s.pending!;
  switch (d.kind) {
    case "settle":
      return { type: "settle", cards: settleChoice(s, p, d.amount) };
    case "turn":
      return turn(s, p);
    case "appeal":
      return appeal(s, p);
    case "pay":
      return { type: "pay", cards: payChoice(s, p, d.amount) };
    case "place":
      return { type: "receive", colour: d.options.slice().sort((a, b) => courseWorth(s, p, b) - courseWorth(s, p, a))[0] };
    case "discard": {
      const ranked = s.players[p].hand.slice().sort((a, b) => keepScore(s, p, a) - keepScore(s, p, b));
      return { type: "discard", cards: ranked.slice(0, d.count) };
    }
  }
}

function sealWorth(s: GameState, p: number, g: Group): number {
  return (isComplete(s, g) ? 30 : validCount(s, g) * 3) + fee(s, g);
}
const sealed = (s: GameState, t: number, gid: string) => (has(s, t, "h3") && s.players[t].seal === gid) || guarded(s, t, s.players[t].groups.find((g) => g.id === gid));

function keepScore(s: GameState, p: number, c: string): number {
  const d = DEFS[key(s, c)];
  if (!d) return 0;
  if (d.kind === "course" || d.kind === "cross") return 20 + (d.colours?.[0] ? courseWorth(s, p, d.colours[0]) : 0);
  if (d.action === "appeal") return 30;
  if (d.action === "transfer" || d.action === "priority") return 40;
  if (d.action === "raid") return 28;
  return d.value;
}

function appeal(s: GameState, p: number): Action {
  const d = s.pending as Extract<GameState["pending"], { kind: "appeal" }>;
  const h = d.hit;
  const token = tokenReady(s, p, h);
  const appealCard = handOf(s, p, "A_appeal")[0] ?? (token ? TOKEN : undefined);
  if (!appealCard) return { type: "accept" };
  const defending = d.appeals % 2 === 0; // I am the target
  let hurts = 0;
  if (h.kind === "transfer") hurts = 50;
  else if (h.kind === "pay") hurts = Math.min(h.amount, tableWorth(s, h.to)) * (defending ? 1.4 : 1);
  else if (h.kind === "snipe") {
    const g = groupOfCard(s.players[h.to], h.cardId);
    hurts = g ? 2 + validCount(s, g) * 2 : 2;
  } else if (h.kind === "swap") hurts = 4;
  else if (h.kind === "claw") hurts = h.picks.reduce((a, c) => a + val(s, c), 0) * (defending ? 1.4 : 1);
  else if (h.kind === "raid") hurts = 3 + s.players[h.to].hand.length * 1.5;
  if (h.kind === "snipe" && h.any) {
    const g = groupOfCard(s.players[h.to], h.cardId);
    if (g && isComplete(s, g)) hurts += 20;
  }
  // A token recharges; spend it a little more freely than a card.
  const threshold = (defending ? 4 : 5) - (appealCard === TOKEN ? 1 : 0);
  return hurts >= threshold ? { type: "appeal", card: appealCard } : { type: "accept" };
}

/** Pay at least `amount` while giving up as little as possible. */
export function payChoice(s: GameState, p: number, amount: number): string[] {
  const items = payables(s, p);
  const worth = items.reduce((a, c) => a + val(s, c), 0);
  if (worth <= amount) return items;
  const pl = s.players[p];
  const cost = (c: string) => {
    const v = val(s, c);
    if (pl.transcript.includes(c)) return v;
    if (groupOfBonus(pl, c)) return v + 2;
    const g = groupOfCard(pl, c)!;
    const k = key(s, c);
    const colourHere = g.colour;
    let pen = 3 + courseWorth(s, p, colourHere);
    if (isComplete(s, g)) pen += 25;
    return v + pen + (DEFS[k].kind === "cross" ? 1 : 0);
  };
  const cap = amount + 12;
  const INF = 1e9;
  const best: { c: number; pick: number[] }[] = Array.from({ length: cap + 1 }, () => ({ c: INF, pick: [] }));
  best[0] = { c: 0, pick: [] };
  items.forEach((it, i) => {
    const v = val(s, it);
    const ci = cost(it);
    for (let t = cap; t >= 0; t--) {
      if (best[t].c >= INF) continue;
      const nt = Math.min(cap, t + v);
      const nc = best[t].c + ci;
      if (nc < best[nt].c) best[nt] = { c: nc, pick: [...best[t].pick, i] };
    }
  });
  let choice: number[] | null = null;
  let bc = INF;
  for (let t = amount; t <= cap; t++) if (best[t].c < bc) {
    bc = best[t].c;
    choice = best[t].pick;
  }
  let pick = (choice ?? items.map((_, i) => i)).map((i) => items[i]);
  // Respect the "no needless overpaying" rule.
  for (let guard = 0; guard < 20; guard++) {
    const total = pick.reduce((a, c) => a + val(s, c), 0);
    const removable = pick.filter((c) => total - val(s, c) >= amount).sort((a, b) => cost(b) - cost(a));
    if (!removable.length) break;
    pick = pick.filter((c) => c !== removable[0]);
  }
  return pick;
}

/** No Mercy: settle a debt chip from the hand, giving up what we need least. */
export function settleChoice(s: GameState, p: number, amount: number): string[] {
  const items = settleables(s, p);
  const worth = items.reduce((a, c) => a + val(s, c), 0);
  if (worth <= amount) return items;
  const cost = (c: string) => keepScore(s, p, c) + val(s, c) * 0.5;
  const cap = amount + 10;
  const INF = 1e9;
  const best: { c: number; pick: number[] }[] = Array.from({ length: cap + 1 }, () => ({ c: INF, pick: [] }));
  best[0] = { c: 0, pick: [] };
  items.forEach((it, i) => {
    const v = val(s, it);
    const ci = cost(it);
    for (let t = cap; t >= 0; t--) {
      if (best[t].c >= INF) continue;
      const nt = Math.min(cap, t + v);
      const nc = best[t].c + ci;
      if (nc < best[nt].c) best[nt] = { c: nc, pick: [...best[t].pick, i] };
    }
  });
  let choice: number[] | null = null;
  let bc = INF;
  for (let t = amount; t <= cap; t++)
    if (best[t].c < bc) {
      bc = best[t].c;
      choice = best[t].pick;
    }
  let pick = (choice ?? items.map((_, i) => i)).map((i) => items[i]);
  for (let guard = 0; guard < 20; guard++) {
    const total = pick.reduce((a, c) => a + val(s, c), 0);
    const removable = pick.filter((c) => total - val(s, c) >= amount).sort((a, b) => cost(b) - cost(a));
    if (!removable.length) break;
    pick = pick.filter((c) => c !== removable[0]);
  }
  return pick;
}

/** Do we know (from a Hall V peek) that this player holds an Appeal? */
const knownAppeal = (s: GameState, t: number) => s.players[t].hand.some((c) => s.deck[c] === "A_appeal");
/** How much the bot shies away from a target it knows can appeal. */
const shy = (s: GameState, t: number) => (knownAppeal(s, t) ? 0.35 : 1);

function turn(s: GameState, p: number): Action {
  const me = s.players[p];
  const left = playsFor(s, p) - s.plays;
  const hand = me.hand;
  const end: Action = { type: "end" };
  if (left <= 0) return end;
  const opp = others(s, p);
  const myDone = completedColours(s, p);
  const HAND_MAX = handMax(s, p);

  // Hall V: peek and take from the leader instead of drawing, when they hold plenty; otherwise draw.
  if (me.held) {
    const t = opp.filter((i) => s.players[i].hand.length > 0).sort((a, b) => completedColours(s, b).length - completedColours(s, a).length || s.players[b].hand.length - s.players[a].hand.length)[0];
    if (t !== undefined && (s.players[t].hand.length >= 5 || completedColours(s, t).length >= 2)) return { type: "peek", target: t };
    return { type: "draw" };
  }
  if (canTake(s, p)) {
    const th = s.players[me.peek!.target].hand.filter((c) => !!s.deck[c]);
    const rank = (c: string) => {
      const k = key(s, c);
      const d = DEFS[k];
      return (k === "A_appeal" ? 20 : 0) + (k === "A_transfer" || k === "A_priority" ? 15 : 0) + (d.kind === "course" || d.kind === "cross" ? 6 : 0) + d.value;
    };
    const best = th.sort((a, b) => rank(b) - rank(a))[0];
    if (best) return { type: "take", card: best };
  }
  // Hall III: seal the group we would least like to lose.
  if (has(s, p, "h3") && !me.seal && powerReady(s, p) && me.groups.length) {
    const g = me.groups.slice().sort((a, b) => sealWorth(s, p, b) - sealWorth(s, p, a))[0];
    return { type: "seal", groupId: g.id };
  }
  if (has(s, p, "h3") && me.seal) {
    const cur = me.groups.find((g) => g.id === me.seal);
    const g = me.groups.slice().sort((a, b) => sealWorth(s, p, b) - sealWorth(s, p, a))[0];
    if (cur && g && g.id !== cur.id && sealWorth(s, p, g) > sealWorth(s, p, cur) + 4) return { type: "seal", groupId: g.id };
  }

  // Free rearranging: put a lone Free Elective beside a real card.
  for (const g of me.groups) {
    if (g.cards.length && g.cards.every((c) => isFree(key(s, c)))) {
      const c = g.cards[0];
      const target = bestColour(s, p, c);
      if (target !== g.colour) return { type: "move", card: c, colour: target };
    }
  }

  // 1. All-Nighter: more cards, more choices.
  const an = handOf(s, p, "A_allnighter")[0];
  if (an && hand.length <= 6) return { type: "allnighter", card: an };

  // 2. Credit Transfer the most useful completed group.
  const tr = handOf(s, p, "A_transfer")[0];
  if (tr) {
    let best: { t: number; g: Group; v: number } | null = null;
    for (const t of opp)
      for (const g of s.players[t].groups)
        if (isComplete(s, g)) {
          const v = ((myDone.includes(g.colour) ? 2 : 20) + fee(s, g) + (completedColours(s, t).length >= 2 ? 15 : 0)) * shy(s, t) * (sealed(s, t, g.id) ? 0 : 1);
          if (!best || v > best.v) best = { t, g, v };
        }
    if (best && best.v >= 8) return { type: "transfer", card: tr, target: best.t, groupId: best.g.id };
  }

  // 3. Enrol in courses.
  const noCourse = has(s, p, "h2") && !!TUNE.h2NoCourse && s.plays >= 3;
  const courses = noCourse
    ? []
    : hand.filter((c) => {
        const k = DEFS[key(s, c)].kind;
        return k === "course" || k === "cross";
      });
  if (courses.length) {
    const ranked = courses
      .map((c) => {
        const col = bestColour(s, p, c);
        return { c, col, v: courseWorth(s, p, col) };
      })
      .sort((a, b) => b.v - a.v);
    const top = ranked[0];
    // A Free Elective with nothing to sit beside waits in hand.
    if (!(isFree(key(s, top.c)) && !me.groups.some((g) => g.colour === top.col))) return { type: "place", card: top.c, colour: top.col };
  }

  // 4. Waitlist Snipe a card that moves me closest to graduating.
  const sn = handOf(s, p, "A_snipe")[0];
  if (sn) {
    let best: { t: number; c: string; v: number } | null = null;
    for (const t of opp)
      for (const g of s.players[t].groups)
        if (!isComplete(s, g))
          for (const c of g.cards) {
            const v = (Math.max(...placeColours(key(s, c)).map((col) => courseWorth(s, p, col))) + val(s, c) * 0.3) * shy(s, t) * (sealed(s, t, g.id) ? 0 : 1);
            if (!best || v > best.v) best = { t, c, v };
          }
    if (best && best.v >= 4) return { type: "snipe", card: sn, target: best.t, cardId: best.c };
  }

  // No Mercy: Priority Enrolment takes from any group, and breaking a finished one hurts most.
  const pr = handOf(s, p, "A_priority")[0];
  if (pr) {
    let best: { t: number; c: string; v: number } | null = null;
    for (const t of opp)
      for (const g of s.players[t].groups) {
        if (sealed(s, t, g.id)) continue;
        const breaks = isComplete(s, g) ? 8 + completedColours(s, t).length * 6 + fee(s, g) * 0.5 : 0;
        for (const c of g.cards) {
          if (isFree(key(s, c))) continue;
          const v = (Math.max(...placeColours(key(s, c)).map((col) => courseWorth(s, p, col))) + breaks + val(s, c) * 0.3) * shy(s, t);
          if (!best || v > best.v) best = { t, c, v };
        }
      }
    if (best && best.v >= 6) return { type: "priority", card: pr, target: best.t, cardId: best.c };
  }

  // No Mercy: Locker Raid the fullest locker.
  const raid = handOf(s, p, "A_raid")[0];
  if (raid) {
    const t = opp.slice().sort((a, b) => s.players[b].hand.length * shy(s, b) - s.players[a].hand.length * shy(s, a))[0];
    if (t !== undefined && s.players[t].hand.length >= 3) return { type: "raid", card: raid, target: t };
  }

  // No Mercy: Bursary Clawback the two best notes in the richest bank.
  const cl = handOf(s, p, "A_clawback")[0];
  if (cl) {
    const pickOf = (t: number) => s.players[t].transcript.slice().sort((a, b) => val(s, b) - val(s, a)).slice(0, 2);
    const t = opp.slice().sort((a, b) => pickOf(b).reduce((x, c) => x + val(s, c), 0) * shy(s, b) - pickOf(a).reduce((x, c) => x + val(s, c), 0) * shy(s, a))[0];
    const picks = t !== undefined ? pickOf(t) : [];
    if (picks.length && picks.reduce((x, c) => x + val(s, c), 0) >= 4) return { type: "clawback", card: cl, target: t, picks };
  }

  // 5. Honours on completed groups.
  const dist = handOf(s, p, "A_distinction")[0];
  if (dist) {
    const g = me.groups.find((g) => isComplete(s, g) && COLOUR[g.colour].honours && !g.distinction);
    if (g) return { type: "distinction", card: dist, groupId: g.id };
  }
  const deans = handOf(s, p, "A_deans")[0];
  if (deans) {
    const g = me.groups.find((g) => isComplete(s, g) && g.distinction && !g.deans);
    if (g) return { type: "deans", card: deans, groupId: g.id };
  }

  // No Mercy: a Study Pod on the group that charges most.
  const pod = handOf(s, p, "A_pod")[0];
  if (pod) {
    const g = me.groups.filter((g) => validCount(s, g) >= 1 && !g.pod).sort((a, b) => fee(s, b) + (isComplete(s, b) ? 3 : 0) - (fee(s, a) + (isComplete(s, a) ? 3 : 0)))[0];
    if (g && (isComplete(s, g) || validCount(s, g) >= 2)) return { type: "pod", card: pod, groupId: g.id };
  }

  // 6. Office Hours where it bites.
  const ohs = hand.filter((c) => DEFS[key(s, c)].kind === "oh");
  let bestOh: { card: string; g: Group; gain: number; target?: number } | null = null;
  const hike = has(s, p, "h4") ? TUNE.h4Add : 0;
  for (const c of ohs) {
    const tutor = key(s, c) === "OH_tutor";
    for (const g of ohGroups(s, p, c)) {
      const f = fee(s, g) + hike;
      if (tutor) {
        const rich = opp.slice().sort((a, b) => tableWorth(s, b) - tableWorth(s, a))[0];
        const gain = Math.min(f, tableWorth(s, rich));
        if (!bestOh || gain > bestOh.gain) bestOh = { card: c, g, gain, target: rich };
      } else {
        const gain = opp.reduce((a, t) => a + Math.min(f, tableWorth(s, t)), 0);
        if (!bestOh || gain > bestOh.gain) bestOh = { card: c, g, gain };
      }
    }
  }
  if (bestOh && bestOh.gain >= 3) {
    const surges = handOf(s, p, "A_surge").slice(0, Math.max(0, left - 1));
    // With a Rent Hike ready the hike applies instead (never both): keep the Surges for later.
    const useSurges = fee(s, bestOh.g) >= 3 && !hike ? surges : [];
    return { type: "oh", card: bestOh.card, groupId: bestOh.g.id, surges: useSurges, target: bestOh.target };
  }

  // 7. Fines and typhoons.
  const fine = handOf(s, p, "A_fine")[0];
  if (fine) {
    const rich = opp.slice().sort((a, b) => tableWorth(s, b) - tableWorth(s, a))[0];
    if (tableWorth(s, rich) >= 3 || s.rules?.deck === "nomercy") return { type: "fine", card: fine, target: rich };
  }
  const ty = handOf(s, p, "A_typhoon")[0];
  if (ty && (opp.reduce((a, t) => a + Math.min(2, tableWorth(s, t)), 0) >= 2 || s.rules?.deck === "nomercy")) return { type: "typhoon", card: ty };

  // 8. Add/Drop when their card would finish one of mine.
  const ad = handOf(s, p, "A_adddrop")[0];
  if (ad) {
    const mine = me.groups.filter((g) => !isComplete(s, g)).flatMap((g) => g.cards.map((c) => ({ c, g })));
    if (mine.length) {
      const give = mine.sort((a, b) => courseWorth(s, p, a.g.colour) - courseWorth(s, p, b.g.colour))[0];
      let best: { t: number; c: string; v: number } | null = null;
      for (const t of opp)
        for (const g of s.players[t].groups)
          if (!isComplete(s, g))
            for (const c of g.cards) {
              const v = Math.max(...placeColours(key(s, c)).map((col) => courseWorth(s, p, col)));
              if (!best || v > best.v) best = { t, c, v };
            }
      if (best && best.v >= courseWorth(s, p, give.g.colour) + 6) return { type: "adddrop", card: ad, target: best.t, mine: give.c, theirs: best.c };
    }
  }

  // 9. Bank money. Credits always; spare actions when the transcript is thin or the hand is crowded.
  const credits = hand.filter((c) => DEFS[key(s, c)].kind === "credit").sort((a, b) => val(s, b) - val(s, a));
  if (credits.length) return { type: "bank", card: credits[0] };
  const worth = me.transcript.reduce((a, c) => a + val(s, c), 0);
  const spare = hand
    .filter((c) => {
      const d = DEFS[key(s, c)];
      if (d.kind !== "oh" && d.kind !== "action") return false;
      if (d.action === "appeal" || d.action === "transfer") return hand.length > HAND_MAX + 1;
      return true;
    })
    .sort((a, b) => val(s, b) - val(s, a));
  if (spare.length && (worth < 8 || hand.length > HAND_MAX)) return { type: "bank", card: spare[0] };
  return end;
}
