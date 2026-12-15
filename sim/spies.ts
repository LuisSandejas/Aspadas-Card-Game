// The "spy dump" study.  npx tsx sim/spies.ts [games]
// A player who throws every Espiya into round 1, then passes and gives the
// round away, hoping to outlast the foe in rounds 2 and 3 on a fatter hand.
// Measured against the plain Veteran under each candidate rule.
import { WAR, type Ruleset } from "../src/engine/rules";
import { applyMut, legalActions, newGame, viewFor, type GameState } from "../src/engine/game";
import { heuristicAction, makeRng } from "../src/ai/ai";
import { kindOf } from "../src/engine/cards";
import type { Action } from "../src/engine/game";
import type { CommandId } from "../src/engine/generals";

const G = +(process.argv[2] ?? 3000);
const CM: CommandId[] = ["tribute", "sanctuary", "archives", "siege"];

function dumper(s: GameState, seat: number, rnd: () => number): Action {
  const d = s.pending!;
  if (s.round === 1 && d.kind === "turn") {
    const spy = s.seats[seat].hand.find((c) => kindOf(c) === "ace");
    const acts = legalActions(s);
    if (spy && acts.some((a) => a.type === "play" && a.id === spy.id)) return { type: "play", id: spy.id };
    return { type: "pass" };
  }
  if (s.round === 1 && d.kind === "extra" && d.optional) return { type: "skip" };
  return heuristicAction(viewFor(s, seat), seat, "veteran", rnd);
}

function study(name: string, r: Ruleset) {
  let score = 0, base = 0, many = 0, manyS = 0, manyB = 0, spiesR1 = 0, cardEdge = 0, withSpy = 0, withSpyScore = 0;
  for (let g = 0; g < G; g++) {
    const rnd = makeRng(g + 5);
    const me = g % 2;
    const s = newGame({ rules: r, players: [{ name: "a", command: CM[g % 4] }, { name: "b", command: CM[g % 4] }], seed: 4000 + g });
    let thrown = 0;
    let dealt = -1;
    let edgeSeen = false;
    while (s.phase !== "over") {
      const seat = s.pending!.seat;
      if (dealt < 0 && s.phase === "play") dealt = s.seats[me].hand.filter((c) => kindOf(c) === "ace").length;
      if (s.round === 2 && !edgeSeen) {
        edgeSeen = true;
        cardEdge += s.seats[me].hand.length - s.seats[1 - me].hand.length;
      }
      const a = seat === me ? dumper(s, seat, rnd) : heuristicAction(viewFor(s, seat), seat, "veteran", rnd);
      if (seat === me && s.round === 1 && a.type === "play") thrown++;
      applyMut(s, seat, a);
    }
    const pts = s.winner === "draw" ? 0.5 : s.winner === me ? 1 : 0;
    score += pts;
    spiesR1 += thrown;
    if (thrown > 0) { withSpy++; withSpyScore += pts; }
    // Baseline: the same deal, both Veteran.
    const b = newGame({ rules: r, players: [{ name: "a", command: CM[g % 4] }, { name: "b", command: CM[g % 4] }], seed: 4000 + g });
    while (b.phase !== "over") { const seat = b.pending!.seat; applyMut(b, seat, heuristicAction(viewFor(b, seat), seat, "veteran", rnd)); }
    const bp = b.winner === "draw" ? 0.5 : b.winner === me ? 1 : 0;
    base += bp;
    if (dealt >= 2) { many++; manyS += pts; manyB += bp; }
  }
  const P = (x: number) => (100 * x).toFixed(1).padStart(5);
  console.log(`${name.padEnd(40)} dumper ${P(score / G)}%  (when it had a spy ${P(withSpyScore / Math.max(1, withSpy))}%)  same seat as Veteran ${P(base / G)}%  spies thrown ${(spiesR1 / G).toFixed(2)}  hand edge at R2 ${(cardEdge / G).toFixed(2)}  | dealt 2+ spies (${many}): dumper ${P(manyS / many)}% vs Veteran ${P(manyB / many)}%`);
}

const v = (o: Partial<Ruleset>): Ruleset => ({ ...WAR, ...o });
const runs: [string, Ruleset][] = [
  ["War Council as it stands", WAR],
  ["one Espiya per general each round", v({ spyPerRound: 1 } as any)],
  ["hand limit 10 at round's end", v({ handCap: 10 } as any)],
  ["Espiya draws 1", v({ spyDraw: 1 })],
];
const only = process.argv[3];
for (const [n, r] of runs) if (!only || n.includes(only)) study(n, r);
