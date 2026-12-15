// Quick skill-ladder check: npm exec tsx sim/skill.ts -- A B N [rules]
import { CLASSIC } from "./legacy";
import { RULESETS } from "../src/engine/rules";
import { applyMut, newGame, viewFor } from "../src/engine/game";
import { chooseAction, makeRng, type Level } from "../src/ai/ai";
const [a, b, n, r] = process.argv.slice(2);
const rules = !r || r === "classic" ? CLASSIC : RULESETS[r];
let wa = 0, d = 0; const N = +n; const t0 = Date.now();
for (let g = 0; g < N; g++) {
  const flip = g % 2 === 1; const lv = (flip ? [b, a] : [a, b]) as Level[];
  const rnd = makeRng(g * 13 + 5);
  const s = newGame({ rules, players: [{ name: "x", command: "archives" }, { name: "y", command: "archives" }], seed: 777 + g });
  while (s.phase !== "over") { const seat = s.pending!.seat; applyMut(s, seat, chooseAction(viewFor(s, seat), seat, lv[seat], rnd)); }
  if (s.winner === "draw") d++; else if ((s.winner === 0) !== flip) wa++;
}
console.log(`${a} vs ${b}: ${(100 * wa / N).toFixed(1)}% (draws ${(100 * d / N).toFixed(1)}%) n=${N} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
