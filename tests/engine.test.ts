// Engine tests: scripted rule checks + randomized fuzzing with invariants.
import { WAR, type Ruleset } from "../src/engine/rules";
import { CLASSIC } from "../sim/legacy";
import { newGame, apply, applyMut, legalActions, viewFor, teamPower, cloneState, type GameState } from "../src/engine/game";
import { chooseAction, makeRng } from "../src/ai/ai";
import { canCommand, canRecharge } from "../src/engine/game";
import { decodeView, encodeView } from "../src/net/wire";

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

// ── Command recharge: a spent Command returns after 7 more cards from hand ──
{
  // Settle any follow-up choice (a blessing, a reading) so the next turn comes round.
  const settle = (s: GameState): GameState => {
    let guard = 0;
    while (s.pending && s.pending.kind !== "turn" && s.phase !== "over" && guard++ < 20) {
      const d = s.pending;
      const acts = legalActions(s);
      const a = d.kind === "extra" ? { type: "skip" as const } : acts[0];
      s = apply(s, d.seat, a);
    }
    return s;
  };
  const copas = ["C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10"];
  const setup = (rules: Ruleset) => {
    const s = rig(rules, copas, ["O2", "B3"]);
    s.seats[0].command = "archives";
    s.seats[1].command = "tribute";
    return s;
  };
  let s = setup(WAR);
  check("recharge rule is 7 in War Council", WAR.commandRecharge === 7);
  s = apply(s, 0, { type: "play", id: "C2" });
  s = settle(s);
  check("plays before the first Command do not charge it", !s.seats[0].cmdCharge && canCommand(s, 0));
  s = apply(s, 1, { type: "pass" });
  s = apply(s, 0, { type: "command" });
  s = settle(s);
  check("command spent", s.seats[0].commandUsed && !canCommand(s, 0) && (s.seats[0].cmdCharge ?? 0) === 0);
  for (let i = 0; i < 6; i++) {
    const id = s.seats[0].hand.find((c) => c.suit === "C")!.id;
    s = settle(apply(s, 0, { type: "play", id }));
  }
  check("six plays: still spent, charge 6", s.seats[0].commandUsed && s.seats[0].cmdCharge === 6 && !legalActions(s).some((a) => a.type === "command"));
  check("charge survives cloning and redaction", viewFor(s, 1).seats[0].cmdCharge === 6);
  check("charge survives the wire", decodeView(encodeView(viewFor(s, 1), 1)).seats[0].cmdCharge === 6);
  const id7 = s.seats[0].hand.find((c) => c.suit === "C")!.id;
  s = settle(apply(s, 0, { type: "play", id: id7 }));
  check("seventh play recharges the Command", !s.seats[0].commandUsed && s.seats[0].cmdCharge === 0 && canCommand(s, 0));
  check("recharge is logged", s.log.some((e) => e.type === "recharge" && e.seat === 0));
  check("command offered again", legalActions(s).some((a) => a.type === "command"));
  s = settle(apply(s, 0, { type: "command" }));
  check("recharged command can be given again", s.seats[0].commandUsed && s.log.filter((e) => e.type === "command" && e.seat === 0).length === 2);
  check("War Council: a Command comes back only once", WAR.commandRecharges === 1 && !canRecharge(s, 0));
  // Hand the general more cards to play and confirm no third Command comes.
  const more = s.draw.filter((c) => c.suit === "C" || c.suit === "O").slice(0, 9).map((c) => c.id);
  s.seats[0].hand.push(...s.draw.filter((c) => more.includes(c.id)));
  s.draw = s.draw.filter((c) => !more.includes(c.id));
  for (let i = 0; i < 8 && s.pending?.seat === 0 && s.pending.kind === "turn" && s.seats[0].hand.length; i++)
    s = settle(apply(s, 0, legalActions(s).find((x) => x.type === "play") ?? { type: "pass" }));
  check("no third Command after the one recharge", s.seats[0].commandUsed && !canCommand(s, 0) && s.log.filter((x) => x.type === "recharge" && x.seat === 0).length === 1 && (s.seats[0].cmdCharge ?? 0) === 0, `${s.seats[0].cmdCharge} ${s.round}`);
}
{
  // Without a cap, the Command keeps coming back.
  const rules = { ...WAR, commandRecharges: undefined, commandRecharge: 2 };
  let s = rig(rules, ["C2", "C3", "C4", "C5", "C6", "C7", "C8"], ["O2"]);
  s.seats[0].command = "tribute";
  const go = (a: any) => {
    s = apply(s, s.pending!.seat, a);
    while (s.pending && s.pending.kind !== "turn" && s.phase !== "over") s = apply(s, s.pending.seat, legalActions(s).find((x) => x.type === "skip") ?? legalActions(s)[0]);
    if (s.pending?.seat === 1 && s.pending.kind === "turn") s = apply(s, 1, { type: "pass" });
    while (s.pending && s.pending.kind !== "turn" && s.phase !== "over") s = apply(s, s.pending.seat, legalActions(s).find((x) => x.type === "skip") ?? legalActions(s)[0]);
  };
  let uses = 0;
  for (let i = 0; i < 12 && s.pending?.seat === 0 && s.pending.kind === "turn"; i++) {
    if (canCommand(s, 0)) { go({ type: "command" }); uses++; }
    else {
      const play = legalActions(s).find((x) => x.type === "play");
      if (!play) break;
      go(play);
    }
  }
  check("uncapped recharge gives three or more Commands", uses >= 3, String(uses));
}
{
  // The charge is kept from round to round, and the Oros extra deployment counts.
  let s = rig(WAR, ["O2", "C3", "C4", "C5", "L6"], ["B9", "B8"]);
  s.seats[0].command = "siege";
  s = apply(s, 0, { type: "command" });
  if (s.pending?.kind === "stun") s = apply(s, 0, { type: "skip" });
  s = apply(s, 1, { type: "pass" });
  s = apply(s, 0, { type: "play", id: "O2" });
  check("oros offers an extra deployment", s.pending?.kind === "extra");
  s = apply(s, 0, { type: "play", id: "C3" });
  if (s.pending?.kind === "protect") s = apply(s, 0, { type: "target", target: (s.pending as any).targets[0] });
  check("both the Oros card and its extra count", s.seats[0].cmdCharge === 2, String(s.seats[0].cmdCharge));
  s = apply(s, 0, { type: "pass" });
  check("round 2 begins", s.round === 2);
  check("charge carried into round 2", s.seats[0].cmdCharge === 2 && s.seats[0].commandUsed);
}
{
  // A ruleset with no recharge keeps the old once-a-match Command.
  let s = rig({ ...WAR, commandRecharge: 0 }, ["C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10", "L2"], ["O2"]);
  s.seats[0].command = "tribute";
  s = apply(s, 0, { type: "command" });
  while (s.pending && s.pending.kind !== "turn") s = apply(s, s.pending.seat, legalActions(s).find((a) => a.type !== "play") ?? legalActions(s)[0]);
  if (s.pending?.seat === 1) s = apply(s, 1, { type: "pass" });
  for (let i = 0; i < 8 && s.pending?.seat === 0 && s.pending.kind === "turn"; i++) {
    s = apply(s, 0, { type: "play", id: s.seats[0].hand[0].id });
    while (s.pending && s.pending.kind !== "turn" && s.phase !== "over") s = apply(s, s.pending.seat, legalActions(s).find((a) => a.type === "skip") ?? legalActions(s)[0]);
  }
  check("no recharge when the rule is off", s.seats[0].commandUsed && !canCommand(s, 0));
}

{
  // Rain of Arrows draws an extra card when it has little to shoot at.
  let s = rig(WAR, ["C2", "C3"], ["O2"]);
  s.seats[0].command = "siege";
  const before = s.seats[0].hand.length;
  s = apply(s, 0, { type: "command" });
  check("rain of arrows with no targets draws 2", s.seats[0].hand.length === before + 2, String(s.seats[0].hand.length));
}

// ── fuzz: random + AI games, both modes ──
function fuzz(rules: Ruleset, seats: 2 | 4, games: number, mode: "random" | "ai") {
  let ok = true;
  for (let g = 0; g < games; g++) {
    const rnd = makeRng(g * 7919 + seats);
    let s = newGame({ rules, players: Array.from({ length: seats }, (_, i) => ({ name: "P" + i, command: (["tribute", "sanctuary", "archives", "siege", "felling", "seal"] as const)[(g + i) % 6] })), seed: g });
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
