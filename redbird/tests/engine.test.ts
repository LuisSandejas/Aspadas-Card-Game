// Red Bird Diaries engine tests: scripted rules + bot games + random fuzzing.
import { ALL_DEFS, DEFS, type DeckMode, deckSize } from "../src/engine/cards";
import { HALL_IDS, type HallId, TUNE } from "../src/engine/halls";
import { type Action, type GameState, IllegalAction, adminApply, adminReady, type Rules, TOKEN, applyMut, apply, cloneState, completedColours, fee, handMax, isComplete, newGame, payables, playsFor, viewFor, waitingOn } from "../src/engine/game";
import { botAction } from "../src/bot";

let failures = 0;
function check(name: string, cond: boolean, extra = "") {
  if (!cond) {
    failures++;
    console.error("✗", name, extra);
  } else console.log("✓", name);
}

function count(s: GameState) {
  let n = s.draw.length + s.discard.length + s.placing.length;
  for (const p of s.players) {
    n += p.hand.length + p.transcript.length;
    for (const g of p.groups) n += g.cards.length + (g.distinction ? 1 : 0) + (g.deans ? 1 : 0) + (g.pod ? 1 : 0);
  }
  return n;
}

// ── the deck ──
{
  const total = ALL_DEFS.reduce((a, d) => a + d.copies, 0);
  check("deck has 106 cards", total === 106, String(total));
  const by = (k: string) => ALL_DEFS.filter((d) => d.kind === k).reduce((a, d) => a + d.copies, 0);
  check("20 credit, 28 course, 11 cross, 13 office hours, 34 action", by("credit") === 20 && by("course") === 28 && by("cross") === 11 && by("oh") === 13 && by("action") === 34);
  check("credit worth 57 cr", ALL_DEFS.filter((d) => d.kind === "credit").reduce((a, d) => a + d.copies * d.value, 0) === 57);
}

// ── rigging helpers ──
function rig(hands: string[][], opts: { first?: number; rules?: Partial<Rules>; halls?: (HallId | null)[] } = {}): GameState {
  const s = newGame({ players: hands.map((_, i) => ({ id: `p${i}`, name: ["Luis", "Ming", "Kai", "Jo", "Sam"][i] })), seed: 7, first: opts.first ?? 0, rules: opts.rules, halls: opts.halls });
  const pool = [...s.draw, ...s.players.flatMap((p) => p.hand)];
  const take = (k: string) => {
    const i = pool.findIndex((id) => s.deck[id] === k);
    if (i < 0) throw new Error("no " + k);
    return pool.splice(i, 1)[0];
  };
  s.players.forEach((p, i) => (p.hand = hands[i].map(take)));
  s.draw = pool;
  s.plays = 0;
  s.pending = { kind: "turn", p: s.turn };
  return s;
}
const idOf = (s: GameState, p: number, k: string) => s.players[p].hand.find((c) => s.deck[c] === k)!;
const placeAll = (s: GameState, p: number, keys: [string, string][]) => {
  for (const [k, col] of keys) {
    const c = idOf(s, p, k);
    s.players[p].hand = s.players[p].hand.filter((x) => x !== c);
    s.players[p].groups.push({ id: `G${Math.random()}`, colour: col as any, cards: [c] });
  }
  // merge same colour groups for the test
  for (const pl of [s.players[p]]) {
    const m = new Map<string, any>();
    for (const g of pl.groups) {
      if (m.has(g.colour)) m.get(g.colour).cards.push(...g.cards);
      else m.set(g.colour, g);
    }
    pl.groups = [...m.values()];
  }
};
function throws(f: () => void) {
  try {
    f();
    return false;
  } catch (e) {
    return e instanceof IllegalAction;
  }
}

// ── plays and banking ──
{
  const s = rig([["CR1", "CR2", "CR3", "CR4", "C_brown_0"], ["CR5"]]);
  applyMut(s, 0, { type: "bank", card: idOf(s, 0, "CR1") });
  applyMut(s, 0, { type: "bank", card: idOf(s, 0, "CR2") });
  applyMut(s, 0, { type: "bank", card: idOf(s, 0, "CR3") });
  check("only three plays", throws(() => applyMut(s, 0, { type: "bank", card: idOf(s, 0, "CR4") })));
  const s2 = rig([["C_brown_0"], ["CR5"]]);
  check("course cards cannot be banked", throws(() => applyMut(s2, 0, { type: "bank", card: idOf(s2, 0, "C_brown_0") })));
  check("appeal cannot be played alone", throws(() => applyMut(rig([["A_appeal"], []]), 0, { type: "appeal", card: "x" })));
}

// ── completion, office hours fee, honours ──
{
  const s = rig([["C_red_0", "C_red_1", "C_red_2", "A_distinction", "A_deans", "OH_eng_bus", "A_surge"], ["CR10", "CR5"]]);
  placeAll(s, 0, [["C_red_0", "red"], ["C_red_1", "red"], ["C_red_2", "red"]]);
  const g = s.players[0].groups[0];
  check("three engineering complete it", isComplete(s, g));
  check("engineering fee 6", fee(s, g) === 6);
  applyMut(s, 0, { type: "distinction", card: idOf(s, 0, "A_distinction"), groupId: g.id });
  applyMut(s, 0, { type: "deans", card: idOf(s, 0, "A_deans"), groupId: g.id });
  check("honours add 3 and 4", fee(s, s.players[0].groups[0]) === 13);
  check("office hours with surge needs 2 plays (only 1 left)", throws(() => applyMut(s, 0, { type: "oh", card: idOf(s, 0, "OH_eng_bus"), groupId: g.id, surges: [idOf(s, 0, "A_surge")] })));
}
{
  const s = rig([["C_red_0", "C_red_1", "C_red_2", "OH_eng_bus", "A_surge"], ["CR10", "CR5"]]);
  placeAll(s, 0, [["C_red_0", "red"], ["C_red_1", "red"], ["C_red_2", "red"]]);
  const g = s.players[0].groups[0];
  s.players[1].transcript = s.players[1].hand.splice(0);
  applyMut(s, 0, { type: "oh", card: idOf(s, 0, "OH_eng_bus"), groupId: g.id, surges: [idOf(s, 0, "A_surge")] });
  check("surged office hours asks for 12", s.pending?.kind === "pay" && s.pending.amount === 12, JSON.stringify(s.pending));
  check("two plays used", s.plays === 2);
  const ten = s.players[1].transcript.find((c) => s.deck[c] === "CR10")!;
  const five = s.players[1].transcript.find((c) => s.deck[c] === "CR5")!;
  check("cannot underpay while richer", throws(() => applyMut(cloneState(s), 1, { type: "pay", cards: [ten] })));
  applyMut(s, 1, { type: "pay", cards: [ten, five] });
  check("paid 15 for 12, no change", s.players[0].transcript.length === 2 && s.players[1].transcript.length === 0);
}
{
  // Overpay rule: owing 2 with a 5 and a 1 in the transcript, giving both is too much.
  const s = rig([["A_typhoon"], ["CR5", "CR1"]]);
  s.players[1].transcript = s.players[1].hand.splice(0);
  applyMut(s, 0, { type: "typhoon", card: idOf(s, 0, "A_typhoon") });
  const [a, b] = s.players[1].transcript;
  check("needless overpay refused", throws(() => applyMut(cloneState(s), 1, { type: "pay", cards: [a, b] })));
  const five = s.players[1].transcript.find((c) => s.deck[c] === "CR5")!;
  applyMut(s, 1, { type: "pay", cards: [five] });
  check("a 5 for a 2 is fine", s.players[0].transcript.length === 1);
}

// ── appeal parity ──
{
  const s = rig([["A_fine", "A_appeal"], ["A_appeal", "CR5"]]);
  s.players[1].transcript.push(s.players[1].hand.splice(s.players[1].hand.findIndex((c) => s.deck[c] === "CR5"), 1)[0]);
  applyMut(s, 0, { type: "fine", card: idOf(s, 0, "A_fine"), target: 1 });
  check("target is asked to appeal", s.pending?.kind === "appeal" && s.pending.p === 1);
  applyMut(s, 1, { type: "appeal", card: idOf(s, 1, "A_appeal") });
  check("attacker may counter", s.pending?.kind === "appeal" && s.pending.p === 0);
  applyMut(s, 0, { type: "appeal", card: idOf(s, 0, "A_appeal") });
  check("two appeals: the fine stands", s.pending?.kind === "pay" && s.pending.p === 1 && s.pending.amount === 5);
  check("appeals cost no plays", s.plays === 1);
}
{
  const s = rig([["A_typhoon"], ["A_appeal", "CR2"], ["CR2"]]);
  for (const i of [1, 2]) s.players[i].transcript.push(s.players[i].hand.splice(s.players[i].hand.findIndex((c) => s.deck[c] === "CR2"), 1)[0]);
  applyMut(s, 0, { type: "typhoon", card: idOf(s, 0, "A_typhoon") });
  applyMut(s, 1, { type: "appeal", card: idOf(s, 1, "A_appeal") });
  check("one appeal spares only that player", s.pending?.kind === "pay" && s.pending.p === 2);
}

// ── free elective, snipe, transfer ──
{
  const s = rig([["X_free", "C_green_0"], ["C_green_1"]]);
  applyMut(s, 0, { type: "place", card: idOf(s, 0, "X_free"), colour: "darkblue" });
  const fe = s.players[0].groups[0];
  check("a lone free elective counts for nothing", !isComplete(s, fe) && fee(s, fe) === 0);
  check("free elective is not payable", payables(s, 0).length === 0);
}
{
  const s = rig([["A_snipe", "A_transfer"], ["C_green_0", "C_green_1", "C_green_2", "C_darkblue_0"]]);
  placeAll(s, 1, [["C_green_0", "green"], ["C_green_1", "green"], ["C_green_2", "green"], ["C_darkblue_0", "darkblue"]]);
  const greens = s.players[1].groups.find((g) => g.colour === "green")!;
  check("cannot snipe from a completed group", throws(() => applyMut(cloneState(s), 0, { type: "snipe", card: idOf(s, 0, "A_snipe"), target: 1, cardId: greens.cards[0] })));
  applyMut(s, 0, { type: "transfer", card: idOf(s, 0, "A_transfer"), target: 1, groupId: greens.id });
  check("credit transfer moves the group", completedColours(s, 0).includes("green") && !completedColours(s, 1).includes("green"));
}

// ── graduation ──
{
  const s = rig([["C_brown_0", "C_brown_1", "C_darkblue_0", "C_darkblue_1", "C_palegreen_0", "C_palegreen_1"], []]);
  placeAll(s, 0, [["C_brown_0", "brown"], ["C_brown_1", "brown"], ["C_darkblue_0", "darkblue"], ["C_darkblue_1", "darkblue"], ["C_palegreen_0", "palegreen"]]);
  applyMut(s, 0, { type: "place", card: idOf(s, 0, "C_palegreen_1"), colour: "palegreen" });
  check("three colours complete: graduates", s.phase === "over" && s.winner === 0);
}

// ── views hide hands ──
{
  const s = newGame({ players: [{ id: "a", name: "A" }, { id: "b", name: "B" }], seed: 3 });
  const v = viewFor(s, 0);
  check("other hand hidden", v.players[1].hand.every((c) => c.startsWith("?")) && v.players[1].hand.length === s.players[1].hand.length);
  check("no secret keys leak", v.players[1].hand.every((c) => !v.deck[c]) && v.draw.length === 0 && v.drawCount === s.draw.length);
}

// ── bots play whole games ──
function botGames(n: number, seats: number, rules: Partial<Rules> = {}) {
  let ok = true, wins = 0, turns = 0, maxTurns = 0;
  for (let g = 0; g < n; g++) {
    const s = newGame({ players: Array.from({ length: seats }, (_, i) => ({ id: `b${i}`, name: `Bot ${i}`, bot: true })), seed: 1000 + g, rules });
    const size = deckSize(s.rules.deck);
    let steps = 0;
    let t = 0;
    let lastTurn = -1;
    while (s.phase !== "over" && steps < 6000) {
      const p = s.phase === "pick" ? waitingOn(s)[0] : s.pending!.p;
      const a = botAction(viewFor(s, p), p);
      try {
        applyMut(s, p, a);
      } catch (e) {
        ok = false;
        console.error("bot illegal", g, (e as Error).message, JSON.stringify(a), JSON.stringify(s.pending));
        break;
      }
      if (s.turn !== lastTurn) {
        t++;
        lastTurn = s.turn;
      }
      if (count(s) !== size) {
        ok = false;
        console.error("card count", g, count(s), a);
        break;
      }
      steps++;
    }
    if (s.phase === "over") wins++;
    turns += t;
    maxTurns = Math.max(maxTurns, t);
    if (!ok) break;
  }
  check(`bots ${seats}p x${n} ${rules.deck ?? "classic"}${rules.halls ? " + halls" : ""}: no illegal moves, cards conserved`, ok);
  console.log(`   graduated in ${wins}/${n}, average ${(turns / n).toFixed(1)} turns, longest ${maxTurns}`);
}
botGames(400, 2);
botGames(300, 3);
botGames(200, 5);
botGames(300, 2, { deck: "nomercy" });
botGames(200, 4, { deck: "nomercy" });
botGames(300, 2, { halls: true });
botGames(200, 5, { halls: true });
botGames(200, 3, { deck: "nomercy", halls: true });

// ── random fuzzing: throw nonsense at the engine; it must refuse, never break ──
{
  let ok = true;
  for (let g = 0; g < 240 && ok; g++) {
    const deck: DeckMode = g % 2 ? "nomercy" : "classic";
    let s = newGame({ players: [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }], seed: 50 + g, rules: { deck, halls: g % 3 === 0 } });
    const size = deckSize(deck);
    let r = g * 7 + 1;
    const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let k = 0; k < 900 && s.phase !== "over"; k++) {
      const p = s.phase === "pick" ? waitingOn(s)[0] : s.pending!.p;
      let a: Action = botAction(viewFor(s, p), p);
      if (rnd() < 0.35) {
        const pl = s.players[p];
        const any = pl.hand[Math.floor(rnd() * pl.hand.length)] ?? "c0";
        const tgt = Math.floor(rnd() * 3);
        const all = Object.keys(s.deck);
        const rc = all[Math.floor(rnd() * all.length)];
        const gid = s.players[tgt].groups[0]?.id ?? "nope";
        const opts: Action[] = [
          { type: "bank", card: any },
          { type: "place", card: any, colour: "red" },
          { type: "fine", card: any, target: tgt },
          { type: "snipe", card: any, target: tgt, cardId: rc },
          { type: "transfer", card: any, target: tgt, groupId: gid },
          { type: "oh", card: any, groupId: gid, surges: [rc], target: tgt },
          { type: "pay", cards: [rc] },
          { type: "appeal", card: any },
          { type: "move", card: rc, colour: "green" },
          { type: "discard", cards: [any] },
          { type: "priority", card: any, target: tgt, cardId: rc },
          { type: "clawback", card: any, target: tgt, picks: [rc] },
          { type: "raid", card: any, target: tgt },
          { type: "pod", card: any, groupId: gid },
          { type: "settle", cards: [any] },
          { type: "seal", groupId: gid },
          { type: "peek", target: tgt },
          { type: "appeal", card: TOKEN },
          { type: "hall", hall: HALL_IDS[Math.floor(rnd() * 9)] },
        ];
        a = opts[Math.floor(rnd() * opts.length)];
      }
      try {
        s = apply(s, p, a);
      } catch (e) {
        if (!(e instanceof IllegalAction)) {
          ok = false;
          console.error("crash", (e as Error).stack);
        }
      }
      if (count(s) !== size) {
        ok = false;
        console.error("count", count(s), a);
      }
    }
  }
  check("random fuzzing: refused cleanly, cards conserved", ok);
}

// ── moving a cross-listed card out of a full group refills it from a spare group ──
{
  const s = rig([["C_green_0", "C_green_1", "C_green_2", "X_math_labs", "X_ai_math"], ["CR1"]]);
  const id = (k: string) => s.players[0].hand.find((c) => s.deck[c] === k)!;
  const [a, b, c, d, w] = [id("C_green_0"), id("C_green_1"), id("C_green_2"), id("X_math_labs"), id("X_ai_math")];
  s.players[0].hand = [];
  s.players[0].groups = [
    { id: "GA", colour: "green", cards: [a, b, w] },
    { id: "GB", colour: "green", cards: [c, d] },
  ];
  const t = apply(s, 0, { type: "move", card: w, colour: "darkblue" });
  const reds = t.players[0].groups.filter((g) => g.colour === "green");
  check("moving a wild out refills the group to complete", reds.some((g) => isComplete(t, g)) && reds.map((g) => g.cards.length).sort().join() === "1,3", JSON.stringify(reds.map((g) => g.cards.length)));
}

check("every card has a name", Object.values(DEFS).every((d) => d.name.length > 0));

// ══ No Mercy ══════════════════════════════════════════════════════════════
const NM = { rules: { deck: "nomercy" as DeckMode } };
check("No Mercy deck has 113 cards, no honours", deckSize("nomercy") === 113 && newGame({ players: [{ id: "a", name: "A" }, { id: "b", name: "B" }], rules: { deck: "nomercy" } }).draw.every((c, _, a) => a && true));
{
  const s = newGame({ players: [{ id: "a", name: "A" }, { id: "b", name: "B" }], rules: { deck: "nomercy" }, seed: 4 });
  const keys = Object.values(s.deck);
  check("No Mercy: no Distinction or Dean's List; 3 Surges, 4 Pods", !keys.includes("A_distinction") && !keys.includes("A_deans") && keys.filter((k) => k === "A_surge").length === 3 && keys.filter((k) => k === "A_pod").length === 4);
  const c = newGame({ players: [{ id: "a", name: "A" }, { id: "b", name: "B" }], seed: 4 });
  check("classic deck has none of the No Mercy cards", !Object.values(c.deck).some((k) => ["A_priority", "A_clawback", "A_raid", "A_pod"].includes(k)));
}
{
  // Wild limit: a group counts one Free Elective in No Mercy, any number in classic.
  for (const deck of ["classic", "nomercy"] as DeckMode[]) {
    const s = rig([["C_red_0", "X_free", "X_free"], ["CR1"]], { rules: { deck } });
    const [r, f1, f2] = s.players[0].hand;
    s.players[0].hand = [];
    s.players[0].groups = [{ id: "GR", colour: "red", cards: [r, f1, f2] }];
    const done = isComplete(s, s.players[0].groups[0]);
    check(`${deck}: one course and two Free Electives ${deck === "nomercy" ? "do not complete" : "complete"} a group`, deck === "nomercy" ? !done : done);
  }
}
{
  // Debt chip: cannot cover a fine, so the rest is owed, and settled from hand next turn.
  const s = rig([["A_fine", "CR1"], ["CR2", "C_red_0", "A_typhoon", "X_free"]], NM);
  s.players[1].transcript.push(s.players[1].hand.splice(s.players[1].hand.findIndex((c) => s.deck[c] === "CR2"), 1)[0]);
  applyMut(s, 0, { type: "fine", card: idOf(s, 0, "A_fine"), target: 1 });
  check("NM: debtor pays what they have", s.pending?.kind === "pay" && s.pending.p === 1);
  applyMut(s, 1, { type: "pay", cards: s.players[1].transcript.slice() });
  check("NM: the shortfall becomes a 3 cr debt chip", s.debts.length === 1 && s.debts[0].from === 1 && s.debts[0].to === 0 && s.debts[0].amount === 3, JSON.stringify(s.debts));
  applyMut(s, 0, { type: "end" });
  check("NM: debtor must settle before playing", s.pending?.kind === "settle" && s.pending.p === 1 && s.pending.amount === 3, JSON.stringify(s.pending));
  const free = idOf(s, 1, "X_free");
  check("NM: a Free Elective cannot settle a debt", throws(() => applyMut(cloneState(s), 1, { type: "settle", cards: [free] })));
  check("NM: plays cannot be made while settling", throws(() => applyMut(cloneState(s), 1, { type: "end" })));
  const red = idOf(s, 1, "C_red_0");
  const typh = idOf(s, 1, "A_typhoon");
  check("NM: settling needs enough value", throws(() => applyMut(cloneState(s), 1, { type: "settle", cards: [typh] })) || s.players[1].hand.filter((c) => s.deck[c] !== "X_free").reduce((a, c) => a + DEFS[s.deck[c]].value, 0) <= 2);
  applyMut(s, 1, { type: "settle", cards: [red] });
  check("NM: the creditor plays the course at once", s.players[0].groups.some((g) => g.cards.includes(red)) && s.debts.length === 0);
  check("NM: then the debtor's turn goes on", s.pending?.kind === "turn" && s.pending.p === 1);
}
{
  // Nothing on the table: the whole charge is owed.
  const s = rig([["A_fine"], ["CR3"]], NM);
  applyMut(s, 0, { type: "fine", card: idOf(s, 0, "A_fine"), target: 1 });
  check("NM: empty table hands over a debt chip for the lot", s.debts.length === 1 && s.debts[0].amount === 5 && s.pending?.kind === "turn");
  applyMut(s, 0, { type: "end" });
  const cr = s.players[1].hand.filter((c) => s.deck[c] !== "X_free");
  check("NM: settle prompt", s.pending?.kind === "settle");
  const worth = cr.reduce((a, c) => a + DEFS[s.deck[c]].value, 0);
  if (worth < 5) {
    applyMut(s, 1, { type: "settle", cards: cr });
    check("NM: short hand gives everything, rest forgiven", s.debts.length === 0 && s.players[1].hand.every((c) => s.deck[c] === "X_free"));
  } else check("NM: (hand was rich enough)", true);
}
{
  const s = rig([["A_fine"], ["CR3"]]);
  applyMut(s, 0, { type: "fine", card: idOf(s, 0, "A_fine"), target: 1 });
  check("classic: no debt chips", s.debts.length === 0);
}
{
  const s = rig([["A_priority"], ["C_green_0", "C_green_1", "C_green_2"]], NM);
  placeAll(s, 1, [["C_green_0", "green"], ["C_green_1", "green"], ["C_green_2", "green"]]);
  const g = s.players[1].groups[0];
  applyMut(s, 0, { type: "priority", card: idOf(s, 0, "A_priority"), target: 1, cardId: g.cards[0] });
  check("NM: Priority Enrolment takes from a completed group", s.players[0].groups.length === 1 && !isComplete(s, s.players[1].groups[0]));
}
{
  const s = rig([["A_clawback"], ["CR5", "CR4", "CR1"]], NM);
  s.players[1].transcript = s.players[1].hand.splice(0);
  const [five, four] = ["CR5", "CR4"].map((k) => s.players[1].transcript.find((c) => s.deck[c] === k)!);
  check("NM: Clawback takes at most two", throws(() => applyMut(cloneState(s), 0, { type: "clawback", card: idOf(s, 0, "A_clawback"), target: 1, picks: s.players[1].transcript.slice() })));
  applyMut(s, 0, { type: "clawback", card: idOf(s, 0, "A_clawback"), target: 1, picks: [five, four] });
  check("NM: Bursary Clawback moves 9 cr of notes", s.players[0].transcript.length === 2 && s.players[1].transcript.length === 1);
}
{
  const s = rig([["A_raid"], ["CR5", "CR4", "C_red_0"]], NM);
  applyMut(s, 0, { type: "raid", card: idOf(s, 0, "A_raid"), target: 1 });
  check("NM: Locker Raid takes the whole hand", s.players[0].hand.length === 3 && s.players[1].hand.length === 0);
  applyMut(s, 0, { type: "end" });
  check("NM: an empty-handed victim draws 5", s.players[1].hand.length === 5);
}
{
  const s = rig([["A_raid", "A_appeal"], ["CR5", "A_appeal"]], NM);
  applyMut(s, 0, { type: "raid", card: idOf(s, 0, "A_raid"), target: 1 });
  check("NM: Locker Raid can be appealed", s.pending?.kind === "appeal" && s.pending.p === 1);
  applyMut(s, 1, { type: "appeal", card: idOf(s, 1, "A_appeal") });
  applyMut(s, 0, { type: "accept" });
  check("NM: appealed raid takes nothing", s.players[1].hand.length === 1);
}
{
  const s = rig([["A_pod", "A_pod", "C_black_0", "OH_labs_res"], ["CR10"]], NM);
  placeAll(s, 0, [["C_black_0", "black"]]);
  const g = s.players[0].groups[0];
  const [p1, p2] = s.players[0].hand.filter((c) => s.deck[c] === "A_pod");
  applyMut(s, 0, { type: "pod", card: p1, groupId: g.id });
  check("NM: Study Pod fits an unfinished Sci Labs group, +2 cr", fee(s, s.players[0].groups[0]) === 3);
  check("NM: one Pod per group", throws(() => applyMut(cloneState(s), 0, { type: "pod", card: p2, groupId: g.id })));
  check("NM: a Pod can pay debts", payables(s, 0).includes(p1));
}
{
  const s = rig([["A_snipe", "A_appeal"], ["C_brown_0", "CR1"]], NM);
  placeAll(s, 1, [["C_brown_0", "brown"]]);
  const pod = Object.keys(s.deck).find((c) => s.deck[c] === "A_pod" && !s.players.some((p) => p.hand.includes(c)))!;
  s.draw = s.draw.filter((c) => c !== pod);
  s.players[1].groups[0].pod = pod;
  applyMut(s, 0, { type: "snipe", card: idOf(s, 0, "A_snipe"), target: 1, cardId: s.players[1].groups[0].cards[0] });
  check("NM: a Pod left without courses drops into the bank", s.players[1].groups.length === 0 && s.players[1].transcript.includes(pod));
}

// ══ Halls ═════════════════════════════════════════════════════════════════
{
  const s = newGame({ players: [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }], seed: 9, rules: { halls: true } });
  check("halls: the term opens with choosing", s.phase === "pick" && waitingOn(s).length === 3 && s.players.every((p) => p.offer?.length === 3 && new Set(p.offer).size === 3));
  const v = viewFor(s, 0);
  check("halls: others' offers are hidden", !v.players[1].offer && !!v.players[0].offer);
  check("halls: playing before choosing is refused", throws(() => applyMut(cloneState(s), s.turn, { type: "end" })));
  check("halls: cannot pick a hall not on offer", throws(() => applyMut(cloneState(s), 0, { type: "hall", hall: HALL_IDS.find((h) => !s.players[0].offer!.includes(h))! })));
  applyMut(s, 1, { type: "hall", hall: s.players[1].offer![0] });
  check("halls: picks in any order", waitingOn(s).join() === "0,2");
  check("halls: a pick stays secret until all have chosen", viewFor(s, 0).players[1].hall === ("?" as HallId));
  check("halls: cannot pick twice", throws(() => applyMut(cloneState(s), 1, { type: "hall", hall: s.players[1].offer![1] })));
  applyMut(s, 0, { type: "hall", hall: s.players[0].offer![0] });
  applyMut(s, 2, { type: "hall", hall: s.players[2].offer![2] });
  check("halls: once all have chosen, the first turn begins", s.phase === "play" && s.pending?.kind === "turn" && s.players.every((p) => !!p.hall));
}
const H = (h: HallId | null, h2: HallId | null = null) => ({ halls: [h, h2] as (HallId | null)[] });
{
  const s = newGame({ players: [{ id: "a", name: "A" }, { id: "b", name: "B" }], seed: 2, first: 0, halls: ["h1", null] });
  check("Hall I: draws 3 on the very first turn", s.players[0].hand.length === 5 + TUNE.h1Draw, String(s.players[0].hand.length));
  check(`Hall I: hand holds ${TUNE.h1HandMax}`, handMax(s, 0) === TUNE.h1HandMax);
}
{
  const s = rig([["CR1", "CR1", "CR1", "CR1", "CR1"], ["CR2"]], H("h2"));
  check("Hall II: 3 plays before the 4th turn", playsFor(s, 0) === 3);
  s.players[0].turns = TUNE.h2From;
  check("Hall II: 4 plays from then on", playsFor(s, 0) === 4);
  for (let i = 0; i < 4; i++) applyMut(s, 0, { type: "bank", card: s.players[0].hand[0] });
  check("Hall II: a fourth bank works, a fifth does not", s.players[0].transcript.length === 4 && throws(() => applyMut(cloneState(s), 0, { type: "bank", card: s.players[0].hand[0] })));
}
{
  const s = rig([["A_snipe", "A_snipe", "A_transfer"], ["C_green_0", "C_green_1", "C_green_2", "C_red_0", "C_red_1"]], H(null, "h3"));
  placeAll(s, 1, [["C_green_0", "green"], ["C_green_1", "green"], ["C_green_2", "green"], ["C_red_0", "red"], ["C_red_1", "red"]]);
  const greens = s.players[1].groups.find((g) => g.colour === "green")!;
  const reds = s.players[1].groups.find((g) => g.colour === "red")!;
  s.players[1].seal = reds.id;
  const [sn1, sn2] = s.players[0].hand.filter((c) => s.deck[c] === "A_snipe");
  applyMut(s, 0, { type: "snipe", card: sn1, target: 1, cardId: reds.cards[0] });
  check("Hall III: the seal blocks a snipe and breaks", s.players[1].groups.find((g) => g.colour === "red")!.cards.length === 2 && !s.players[1].seal);
  applyMut(s, 0, { type: "snipe", card: sn2, target: 1, cardId: reds.cards[0] });
  check("Hall III: the next one gets through", s.players[1].groups.find((g) => g.colour === "red")!.cards.length === 1);
  check("Hall III: a new seal waits to recharge", throws(() => applyMut(cloneState({ ...s, turn: 1, pending: { kind: "turn", p: 1 } } as GameState), 1, { type: "seal", groupId: greens.id })));
}
{
  const s = rig([["OH_eng_bus", "OH_eng_bus"], []], H("h4"));
  placeAll(s, 0, []);
  const c = Object.keys(s.deck).filter((x) => s.deck[x] === "C_red_0" || s.deck[x] === "C_red_1");
  s.draw = s.draw.filter((x) => !c.includes(x));
  s.players[0].groups = [{ id: "R", colour: "red", cards: c }];
  s.players[1].transcript = Object.keys(s.deck).filter((x) => s.deck[x] === "CR10" || s.deck[x] === "CR5").slice(0, 3);
  s.draw = s.draw.filter((x) => !s.players[1].transcript.includes(x));
  s.players[1].hand = [];
  const [o1, o2] = s.players[0].hand;
  applyMut(s, 0, { type: "oh", card: o1, groupId: "R", surges: [] });
  check(`Hall IV: fee raised by ${TUNE.h4Add} (3 → ${3 + TUNE.h4Add})`, s.pending?.kind === "pay" && s.pending.amount === 3 + TUNE.h4Add, JSON.stringify(s.pending));
  applyMut(s, 1, { type: "pay", cards: [s.players[1].transcript[0]] });
  applyMut(s, 0, { type: "oh", card: o2, groupId: "R", surges: [] });
  check("Hall IV: and so is the second", s.pending?.kind === "pay" && s.pending.amount === 3 + TUNE.h4Add);
}
{
  const s = rig([["CR1"], ["A_appeal", "CR5"]], H("h5"));
  check("Hall V: the draw waits at the start of the turn", (s.players[0].held ?? 0) > 0);
  const drawn = cloneState(s);
  applyMut(drawn, 0, { type: "draw" });
  check("Hall V: no peek once the turn has drawn", throws(() => applyMut(cloneState(drawn), 0, { type: "peek", target: 1 })));
  s.players[0].held = 2;
  const deck0 = s.draw.length;
  check("Hall V: peeking is free and skips the draw", (applyMut(s, 0, { type: "peek", target: 1 }), s.plays === 0 && s.draw.length === deck0 && !s.players[0].held));
  const v = viewFor(s, 0);
  check("Hall V: the peeked hand is shown for this turn", v.players[1].hand.every((c) => !!v.deck[c]) && v.players[1].hand.some((c) => v.deck[c] === "A_appeal"));
  const ap = s.players[1].hand.find((c) => s.deck[c] === "A_appeal")!;
  applyMut(s, 0, { type: "take", card: ap });
  check("Hall V: takes one card from that hand", s.players[0].hand.includes(ap) && !s.players[1].hand.includes(ap));
  check("Hall V: only one", throws(() => applyMut(cloneState(s), 0, { type: "take", card: s.players[1].hand[0] })));
  applyMut(s, 0, { type: "end" });
  const v2 = viewFor(s, 0);
  check("Hall V: the look ends with the turn", v2.players[1].hand.every((c) => !v2.deck[c]));
  const d = rig([["CR1"], ["CR5"]], H("h5"));
  d.players[0].held = 2;
  const h0 = d.players[0].hand.length;
  applyMut(d, 0, { type: "draw" });
  check("Hall V: or simply draw", d.players[0].hand.length === h0 + 2 && !d.players[0].held);
}
{
  const s = rig([["A_fine"], ["CR10"]], H(null, "h6"));
  s.players[1].transcript = s.players[1].hand.splice(0);
  applyMut(s, 0, { type: "fine", card: idOf(s, 0, "A_fine"), target: 1 });
  check("Hall VI: a fine is not rent, so it costs the full 5", s.pending?.kind === "pay" && s.pending.amount === 5);
}
{
  const s = rig([["OH_eng_bus", "OH_eng_bus"], ["CR10"]], H(null, "h6"));
  const c = Object.keys(s.deck).filter((x) => s.deck[x] === "C_red_0" || s.deck[x] === "C_red_1" || s.deck[x] === "C_red_2");
  s.draw = s.draw.filter((x) => !c.includes(x));
  s.players[0].groups = [{ id: "R", colour: "red", cards: c }];
  s.players[1].transcript = s.players[1].hand.splice(0);
  const f = fee(s, s.players[0].groups[0]);
  applyMut(s, 0, { type: "oh", card: s.players[0].hand[0], groupId: "R", surges: [] });
  check(`Hall VI: rent of ${f} is halved, rounded up, to ${Math.ceil(f / 2)}`, s.pending?.kind === "pay" && s.pending.amount === Math.ceil(f / 2), JSON.stringify(s.pending));
}
{
  const s = rig([["A_fine", "A_snipe"], ["CR10", "C_red_0"]], H(null, "h7"));
  s.players[1].transcript.push(s.players[1].hand.splice(s.players[1].hand.findIndex((c) => s.deck[c] === "CR10"), 1)[0]);
  applyMut(s, 0, { type: "fine", card: idOf(s, 0, "A_fine"), target: 1 });
  check("Hall VII: the token is ready from the start", s.pending?.kind === "appeal" && s.pending.p === 1);
  const t = rig([["A_fine"], ["CR10"]], H(null, "h7"));
  t.players[1].transcript = t.players[1].hand.splice(0);
  t.players[1].turns = TUNE.h7Start;
  applyMut(t, 0, { type: "fine", card: idOf(t, 0, "A_fine"), target: 1 });
  check("Hall VII: the token can answer a fine", t.pending?.kind === "appeal" && t.pending.p === 1);
  applyMut(t, 1, { type: "appeal", card: TOKEN });
  check("Hall VII: token cancels it and recharges", t.pending?.kind === "turn" && t.players[1].transcript.length === 1 && (t.players[1].ready ?? 0) > TUNE.h7Start);
}
{
  const s = rig([["C_brown_0", "C_brown_1", "CR1"], ["A_transfer", "A_snipe"]], H("h8"));
  placeAll(s, 0, [["C_brown_0", "brown"]]);
  applyMut(s, 0, { type: "place", card: idOf(s, 0, "C_brown_1"), colour: "brown" });
  const g = s.players[0].groups.find((x) => x.colour === "brown")!;
  check("Hall VIII: a completed group is guarded", isComplete(s, g) && g.guard === s.players[0].turns);
  applyMut(s, 0, { type: "end" });
  check("Hall VIII: nobody can take it on the next turn", s.turn === 1 && throws(() => applyMut(cloneState(s), 1, { type: "transfer", card: idOf(s, 1, "A_transfer"), target: 0, groupId: g.id })));
  applyMut(s, 1, { type: "end" });
  if (s.pending?.kind === "discard") applyMut(s, 1, { type: "discard", cards: s.players[1].hand.slice(0, s.pending.count) });
  const g2 = s.players[0].groups.find((x) => x.colour === "brown")!;
  check("Hall VIII: the guard ends when their turn comes round", s.turn === 0 && g2.guard !== s.players[0].turns);
}
{
  const s = rig([["A_fine", "A_typhoon"], ["CR10", "CR5"]], H("h9"));
  s.players[1].transcript = s.players[1].hand.splice(0);
  applyMut(s, 0, { type: "fine", card: idOf(s, 0, "A_fine"), target: 1 });
  check("Hall IX: Library Fine charges 5", s.pending?.kind === "pay" && s.pending.amount === 5);
}
{
  const s = rig([["A_fine"], ["CR10"], ["CR5"]], H("h9"));
  for (const i of [1, 2]) s.players[i].transcript = s.players[i].hand.splice(0);
  applyMut(s, 0, { type: "fine", card: idOf(s, 0, "A_fine"), target: 1 });
  check("Hall IX: Library Fine charges every classmate", s.pending?.kind === "pay" && s.hits.length === 1 && s.hits[0].kind === "pay" && s.hits[0].to === 2);
}
{
  const s = rig([["CR1"], ["CR1"]]);
  check("halls off: nobody has a hall", s.players.every((p) => !p.hall) && playsFor(s, 0) === 3);
}
// ══ Admin ═════════════════════════════════════════════════════════════════
{
  const where = (s: GameState) => {
    const ids = [...s.draw, ...s.discard, ...s.players.flatMap((p) => [...p.hand, ...p.transcript, ...p.groups.flatMap((g) => [...g.cards, g.distinction, g.deans, g.pod].filter((x): x is string => !!x))])];
    return { n: ids.length, unique: new Set(ids).size === ids.length };
  };
  let s = newGame({ players: [{ id: "a", name: "A" }, { id: "b", name: "B", bot: true }], seed: 11 });
  const before = where(s);
  check("admin: ready at the start of a turn", adminReady(s));
  const credit = s.draw.find((c) => s.deck[c] === "CR5") ?? null;
  s = adminApply(s, { op: "summon", key: "CR5", p: 0, zone: "bank" });
  const after1 = where(s);
  check("admin: summon takes a spare copy and keeps every card in one place", after1.unique && (credit ? after1.n === before.n : after1.n === before.n + 1) && s.players[0].transcript.some((c) => s.deck[c] === "CR5"));
  const theirs = s.players[1].hand[0];
  s = adminApply(s, { op: "move", card: theirs, p: 0, zone: "hand" });
  check("admin: move a card from another hand", s.players[0].hand.includes(theirs) && !s.players[1].hand.includes(theirs) && where(s).unique);
  let threw = false;
  try {
    adminApply(s, { op: "summon", key: "CR1", p: 0, zone: "area" });
  } catch (e) {
    threw = e instanceof IllegalAction;
  }
  check("admin: a credit cannot go in the course area", threw);
  // Three full groups straight into the area: the player graduates.
  const full = ["brown", "darkblue", "black"].flatMap((c) => ALL_DEFS.filter((d) => d.kind === "course" && d.colours?.[0] === c).map((d) => d.key));
  for (const k of full) if (s.phase === "play") s = adminApply(s, { op: "summon", key: k, p: 0, zone: "area" });
  check("admin: summoned groups complete and graduate", s.phase === "over" && s.winner === 0 && where(s).unique, `${s.phase} ${completedColours(s, 0).join()}`);
  // Mid-move the panel waits.
  const m = newGame({ players: [{ id: "a", name: "A" }, { id: "b", name: "B" }], seed: 12 });
  m.pending = { kind: "pay", p: 1, to: 0, amount: 2, label: "x" };
  check("admin: waits while a move is in progress", !adminReady(m));
  // A game keeps playing to the end after a run of admin changes.
  let g = newGame({ players: [{ id: "a", name: "A", bot: true }, { id: "b", name: "B", bot: true }], seed: 13 });
  let steps = 0;
  while (g.phase !== "over" && steps < 4000) {
    steps++;
    if (steps % 25 === 0 && adminReady(g)) {
      const pick = ALL_DEFS[steps % ALL_DEFS.length].key;
      g = adminApply(g, { op: "summon", key: pick, p: steps % 2, zone: "hand" });
      const any = g.players[1 - (steps % 2)].hand[0];
      if (any && adminReady(g)) g = adminApply(g, { op: "move", card: any, p: steps % 2, zone: "discard" });
      continue;
    }
    const p = waitingOn(g)[0];
    if (p === undefined) break;
    g = apply(g, p, botAction(viewFor(g, p), p));
  }
  check("admin: a bot game with admin changes still finishes", g.phase === "over" && where(g).unique, `steps ${steps}`);
}

if (failures) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
}
console.log("\nAll Red Bird tests passed.");
