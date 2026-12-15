// Engine tests: scripted rule checks + randomized fuzzing with invariants.
import { WAR, type Ruleset } from "../src/engine/rules";
import { CLASSIC } from "../sim/legacy";
import { newGame, apply, applyMut, legalActions, viewFor, teamPower, cloneState, type GameState } from "../src/engine/game";
import { chooseAction, makeRng } from "../src/ai/ai";

let failures = 0;
function check(name: string, cond: boolean, extra = "") {
  if (!cond) { failures++; console.error("✗", name, extra); } else console.log("✓", name);
}

function totalCards(s: GameState) {
  let n = s.draw.length + s.teams[0].discard.length + s.teams[1].discard.length;
  for (const p of s.seats) n += p.hand.length + p.field.length;
  if (s.conscript) for (const k of Object.keys(s.conscript.chosen)) n += s.conscript.chosen[+k].length;
  return n;
}

// Build a rigged game: give seat 0 and seat 1 specific hands.
function rig(rules: Ruleset, h0: string[], h1: string[], drawTop: string[] = []): GameState {
  const s = newGame({ rules: { ...rules, muster: 0 }, players: [{ name: "A" }, { name: "B" }], seed: 1, opener: 0 });
  const pool = [...s.seats[0].hand, ...s.seats[1].hand, ...s.draw];
  const take = (id: string) => { const i = pool.findIndex((c) => c.id === id); if (i < 0) throw new Error(id); return pool.splice(i, 1)[0]; };
  s.seats[0].hand = h0.map(take);
  s.seats[1].hand = h1.map(take);
  const top = drawTop.map(take);
  s.draw = [...top, ...pool];
  return s;
}

// ── one Espiya a round (War Council) ──
{
  let s = rig(WAR, ["OA", "CA", "L5"], ["C10", "B9", "O2"]);
  s = apply(s, 0, { type: "play", id: "OA" });
  check("espiya drew two", s.seats[0].hand.length === 4);
  s = apply(s, 1, { type: "play", id: "O2" });
  if (s.pending?.kind === "extra") s = apply(s, 1, { type: "skip" });
  check("second espiya not offered", !legalActions(s).some((a) => a.type === "play" && a.id === "CA"));
  let threw = false;
  try { apply(s, 0, { type: "play", id: "CA" }); } catch { threw = true; }
  check("second espiya refused", threw);
}

// ── scripted rules ──
{
  let s = rig(CLASSIC, ["B9", "O2", "L5"], ["C10", "K".replace("K", "OK")]);
  s = apply(s, 0, { type: "play", id: "B9" }); // Bastos: no enemy numbered → skip
  check("bastos with no targets skips", s.pending?.kind === "turn" && s.pending.seat === 1);
  s = apply(s, 1, { type: "play", id: "C10" }); // Copas: protect own
  check("copas asks protect", s.pending?.kind === "protect");
  s = apply(s, 1, { type: "target", target: { seat: 1, id: "C10" } });
  s = apply(s, 0, { type: "play", id: "O2" }); // Oros: extra mandatory in classic
  check("oros grants extra deployment", s.pending?.kind === "extra" && s.pending.optional === false);
  let threw = false; try { apply(s, 0, { type: "skip" }); } catch { threw = true; }
  check("classic oros extra is mandatory", threw);
  s = apply(s, 0, { type: "play", id: "L5" }); // Libros via Oros chain
  check("libros offers 2 cards", s.pending?.kind === "study" && s.pending.options.length === 2);
  const keep = (s.pending as any).options[0].id;
  s = apply(s, 0, { type: "pick", id: keep });
  check("libros kept card in hand", s.seats[0].hand.some((c) => c.id === keep));
  check("turn passes to B after chain", s.pending?.kind === "turn" && s.pending.seat === 1);
  check("power A = 4+1+2", teamPower(s, 0) === 7, String(teamPower(s, 0)));
}
{
  let s = rig(CLASSIC, ["B9", "QQ".replace("QQ", "BQ")], ["C10", "OA"]);
  s = apply(s, 0, { type: "play", id: "B9" });
  s = apply(s, 1, { type: "play", id: "C10" });
  s = apply(s, 1, { type: "target", target: { seat: 1, id: "C10" } });
  s = apply(s, 0, { type: "play", id: "BQ" });
  check("queen cannot target protected card", s.pending?.kind === "turn"); // only target was protected → skip
  s = apply(s, 1, { type: "play", id: "OA" });
  check("ace lands on enemy side", s.seats[0].field.some((f) => f.card.id === "OA"));
  check("ace draws 2", s.seats[1].hand.length === 2);
}
{
  let s = rig(CLASSIC, ["X1", "O9", "C9", "B2", "O3"], ["L9", "LK", "C3"]);
  s = apply(s, 0, { type: "play", id: "B2" });
  s = apply(s, 1, { type: "pass" });
  s = apply(s, 0, { type: "play", id: "X1" });
  check("joker asks joker-player first", s.pending?.kind === "conscript" && s.pending.seat === 0);
  s = apply(s, 0, { type: "conscript", ids: ["O9", "C9"] });
  check("joker forces passed opponent", s.pending?.kind === "conscript" && s.pending.seat === 1);
  const v = viewFor(s, 1);
  check("conscript choice hidden from opponent", (v.conscript!.chosen[0] ?? []).length === 0);
  s = apply(s, 1, { type: "conscript", ids: ["LK", "C3"] });
  check("conscripts have no abilities (no decree)", s.pending?.kind === "turn" && s.pending.seat === 0);
  check("powers after joker", teamPower(s, 0) === 1 + 0 + 4 + 4 && teamPower(s, 1) === 10 + 1, `${teamPower(s, 0)} ${teamPower(s, 1)}`);
}
{
  // ties are losses for both
  let s = rig(CLASSIC, ["O5", "C5"], ["L6", "B6"]);
  s = apply(s, 0, { type: "pass" });
  s = apply(s, 1, { type: "pass" });
  check("tie gives nobody a win", s.teams[0].wins === 0 && s.teams[1].wins === 0 && s.round === 2);
  check("hands kept across rounds", s.seats[0].hand.length === 2);
}

// ── fuzz: random + AI games, both modes ──
function fuzz(rules: Ruleset, seats: 2 | 4, games: number, mode: "random" | "ai") {
  let ok = true;
  for (let g = 0; g < games; g++) {
    const rnd = makeRng(g * 7919 + seats);
    let s = newGame({ rules, players: Array.from({ length: seats }, (_, i) => ({ name: "P" + i, command: (["tribute", "sanctuary", "archives", "siege"] as const)[(g + i) % 4] })), seed: g });
    const N = totalCards(s);
    let steps = 0;
    while (s.phase !== "over") {
      if (++steps > 2000) { ok = false; console.error("stuck", g); break; }
      const seat = s.pending!.seat;
      let a;
      if (mode === "random") {
        const acts = legalActions(s);
        a = acts[Math.floor(rnd() * acts.length)];
        if (a.type === "muster") a = { type: "muster" as const, ids: s.seats[seat].hand.filter(() => rnd() < 0.2).map((c) => c.id) };
      } else a = chooseAction(viewFor(s, seat), seat, "veteran", rnd);
      applyMut(s, seat, a);
      if (totalCards(s) !== N) { ok = false; console.error("card count changed", g, totalCards(s), N, a); break; }
      s = cloneState(s);
    }
  }
  check(`fuzz ${rules.id} ${seats}p ${mode} x${games}`, ok);
}
fuzz(CLASSIC, 2, 400, "random");
fuzz(WAR, 2, 400, "random");
fuzz(WAR, 4, 200, "random");
fuzz(CLASSIC, 2, 200, "ai");
fuzz(WAR, 4, 100, "ai");

if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log("\nAll engine tests passed.");
