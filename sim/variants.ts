// Rule-variant study: luck vs skill vs drama.  npx tsx sim/variants.ts [games]
import { WAR, type Ruleset } from "../src/engine/rules";
import { CLASSIC } from "./legacy";
import { applyMut, newGame, viewFor } from "../src/engine/game";
import { heuristicAction, makeRng } from "../src/ai/ai";
import { kindOf, type Card } from "../src/engine/cards";
import type { CommandId } from "../src/engine/generals";
const G = +(process.argv[2] ?? 2000);
const CM: CommandId[] = ["tribute", "sanctuary", "archives", "siege"];
const raw = (c: Card, r: Ruleset) => { const k = kindOf(c); if (k === "numbered") { const n = c.rank as number; return n <= 4 ? r.power.t1 : n <= 7 ? r.power.t2 : r.power.t3; } if (k === "royal") return r.power[c.rank as "J"]; return k === "ace" ? r.power.A * 0.3 : 2; };
function study(name: string, r: Ruleset) {
  let fav = 0, favN = 0, opener = 0, dec = 0, rounds = 0, draws = 0, three = 0, skill = 0, close = 0, rN = 0;
  for (let g = 0; g < G; g++) {
    const rnd = makeRng(g + 17);
    const s = newGame({ rules: r, players: [{ name: "a", command: CM[g % 4] }, { name: "b", command: CM[(g + 2) % 4] }], seed: 9000 + g });
    let hands: number[] | null = null; const op0 = s.opener;
    while (s.phase !== "over") {
      if (!hands && s.phase === "play") hands = s.seats.map((p) => p.hand.reduce((a, c) => a + raw(c, r), 0));
      const seat = s.pending!.seat; applyMut(s, seat, heuristicAction(viewFor(s, seat), seat, "veteran", rnd));
    }
    rounds += s.results.length; if (s.results.length === 3) three++;
    for (const x of s.results) { rN++; if (Math.abs(x.power[0] - x.power[1]) <= 3) close++; }
    if (s.winner === "draw") { draws++; continue; }
    dec++; if (s.winner === op0) opener++;
    if (hands![0] !== hands![1]) { favN++; if ((hands![0] > hands![1]) === (s.winner === 0)) fav++; }
    // skill: veteran vs recruit, alternating seats
    const flip = g % 2;
    const s2 = newGame({ rules: r, players: [{ name: "a", command: CM[g % 4] }, { name: "b", command: CM[g % 4] }], seed: 70000 + g });
    while (s2.phase !== "over") { const seat = s2.pending!.seat; applyMut(s2, seat, heuristicAction(viewFor(s2, seat), seat, seat === flip ? "veteran" : "recruit", rnd)); }
    skill += s2.winner === "draw" ? 0.5 : s2.winner === flip ? 1 : 0;
  }
  const P = (x: number) => (100 * x).toFixed(1).padStart(5);
  console.log(`${name.padEnd(34)} luck(fav wins) ${P(fav / favN)}  skill(vet>rec) ${P(skill / dec)}  opener ${P(opener / dec)}  3-round ${P(three / G)}  close rounds ${P(close / rN)}  stalemate ${P(draws / G)}`);
}
const v = (base: Ruleset, o: any): Ruleset => ({ ...base, ...o, power: { ...base.power, ...(o.power ?? {}) } });
const runs: [string, Ruleset][] = [
  ["Tabletop Classic (as written)", CLASSIC],
  ["Classic + 2-card muster", v(CLASSIC, { muster: 2 })],
  ["flatter curve 2/3/5 J6 Q7 K8 A3", v(CLASSIC, { power: { t1: 2, t2: 3, t3: 5, J: 6, Q: 7, K: 8, A: 3 } })],
  ["…+ draw 1 per round", v(CLASSIC, { roundDraw: 1, power: { t1: 2, t2: 3, t3: 5, J: 6, Q: 7, K: 8, A: 3 } })],
  ["…+ generals, muster, loser opens", v(WAR, { orosHire: false, copasBless: false, bastosRoyals: false, jokerSelf: 2, openerSkipsDraw: false })],
  ["War Council (final): + Oros hire, Copas bless, Bastos royals, Joker 1", WAR],
  ["(rejected) + opener skips R2 draw if won R1", v(WAR, { openerSkipsDraw: "ifWon" })],
];
for (const [n, r] of runs) study(n, r);
