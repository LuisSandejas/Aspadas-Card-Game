// Red Bird Diaries engine tests: scripted rules + bot games + random fuzzing.
import { ALL_DEFS, DEFS } from "../src/engine/cards";
import { type Action, type GameState, IllegalAction, applyMut, apply, cloneState, completedColours, fee, isComplete, newGame, payables, viewFor } from "../src/engine/game";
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
    for (const g of p.groups) n += g.cards.length + (g.distinction ? 1 : 0) + (g.deans ? 1 : 0);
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
function rig(hands: string[][], opts: { first?: number } = {}): GameState {
  const s = newGame({ players: hands.map((_, i) => ({ id: `p${i}`, name: ["Luis", "Ming", "Kai", "Jo", "Sam"][i] })), seed: 7, first: opts.first ?? 0 });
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
function botGames(n: number, seats: number) {
  let ok = true, wins = 0, turns = 0, maxTurns = 0;
  for (let g = 0; g < n; g++) {
    const s = newGame({ players: Array.from({ length: seats }, (_, i) => ({ id: `b${i}`, name: `Bot ${i}`, bot: true })), seed: 1000 + g });
    let steps = 0;
    let t = 0;
    let lastTurn = -1;
    while (s.phase === "play" && steps < 6000) {
      const p = s.pending!.p;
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
      if (count(s) !== 106) {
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
  check(`bots ${seats}p x${n}: no illegal moves, cards conserved`, ok);
  console.log(`   graduated in ${wins}/${n}, average ${(turns / n).toFixed(1)} turns, longest ${maxTurns}`);
}
botGames(400, 2);
botGames(300, 3);
botGames(200, 5);

// ── random fuzzing: throw nonsense at the engine; it must refuse, never break ──
{
  let ok = true;
  for (let g = 0; g < 150 && ok; g++) {
    let s = newGame({ players: [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }], seed: 50 + g });
    let r = g * 7 + 1;
    const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let k = 0; k < 900 && s.phase === "play"; k++) {
      const p = s.pending!.p;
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
      if (count(s) !== 106) {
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
if (failures) {
  console.error(`\n${failures} failure(s)`);
  process.exit(1);
}
console.log("\nAll Red Bird tests passed.");
