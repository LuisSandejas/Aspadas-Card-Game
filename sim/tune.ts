// Self-play tuner for the Veteran policy: coordinate descent on Params.
//   npx tsx sim/tune.ts [rules] [gamesPerEval] [sweeps]
import { CLASSIC } from "./legacy";
import { RULESETS } from "../src/engine/rules";
import { applyMut, newGame, viewFor } from "../src/engine/game";
import { DEFAULT_PARAMS, heuristicAction, makeRng, type Params } from "../src/ai/ai";
import type { CommandId } from "../src/engine/generals";

const [rid = "war", gamesArg = "3000", sweepsArg = "3"] = process.argv.slice(2);
const rules = rid === "classic" ? CLASSIC : RULESETS[rid];
const G = +gamesArg;
const CMDS: CommandId[] = ["tribute", "sanctuary", "archives", "siege"];

function duel(A: Params, B: Params | "recruit", n: number, seed0: number): number {
  let score = 0;
  for (let g = 0; g < n; g++) {
    for (const flip of [false, true]) {
      const rnd = makeRng(seed0 + g * 2 + (flip ? 1 : 0));
      const s = newGame({ rules, players: [{ name: "a", command: CMDS[g % 4] }, { name: "b", command: CMDS[(g + 1) % 4] }], seed: seed0 + g, opener: g % 2 });
      const aSeat = flip ? 1 : 0;
      while (s.phase !== "over") {
        const seat = s.pending!.seat;
        const v = viewFor(s, seat);
        const act = seat === aSeat ? heuristicAction(v, seat, "veteran", rnd, A)
          : B === "recruit" ? heuristicAction(v, seat, "recruit", rnd, DEFAULT_PARAMS) : heuristicAction(v, seat, "veteran", rnd, B);
        applyMut(s, seat, act);
      }
      score += s.winner === "draw" ? 0.5 : s.winner === aSeat ? 1 : 0;
    }
  }
  return score / (2 * n);
}

const steps: Record<keyof Params, number> = {
  holdEarly: 0.2, holdMust: 0.15, holdFinal: 0.1, cardW: 0.75, cardFinal: 0.75, passLead: 2, passAdv: 1,
  bigLead: 3, concede: 2, spentCap: 1, mpConcede: 2, chaseSlack: 1, minPlay: 1, mustPassLead: 4, cmdReserve: 1,
};

let best: Params = { ...DEFAULT_PARAMS };
const base0 = { ...DEFAULT_PARAMS };
console.log(`tuning on ${rules.name}; start vs recruit ${(duel(best, "recruit", G / 2, 1) * 100).toFixed(1)}%`);
for (let sweep = 0; sweep < +sweepsArg; sweep++) {
  for (const k of Object.keys(steps) as (keyof Params)[]) {
    for (const dir of [1, -1]) {
      const cand = { ...best, [k]: +(best[k] + dir * steps[k]).toFixed(3) };
      const seed = 50000 + sweep * 1000 + Object.keys(steps).indexOf(k) * 10;
      const r = duel(cand, best, G / 2, seed);
      if (r > 0.515) {
        // confirm on fresh seeds to avoid chasing noise
        const r2 = duel(cand, best, G / 2, seed + 777777);
        if (r2 > 0.505) {
          best = cand;
          console.log(`  ${k} → ${cand[k]}  (${(r * 100).toFixed(1)}%, confirm ${(r2 * 100).toFixed(1)}%)`);
          break;
        }
      }
    }
  }
  console.log(`sweep ${sweep + 1}: vs original ${(duel(best, base0, G / 2, 99) * 100).toFixed(1)}% · vs recruit ${(duel(best, "recruit", G / 2, 3) * 100).toFixed(1)}%`);
}
console.log(JSON.stringify(best));
