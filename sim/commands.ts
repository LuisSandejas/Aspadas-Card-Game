// Command balance.  npx tsx sim/commands.ts [games]
// Each Command against every other, Veteran against Veteran, seats alternating.
import { WAR } from "../src/engine/rules";
import { applyMut, newGame, viewFor } from "../src/engine/game";
import { heuristicAction, makeRng } from "../src/ai/ai";
import { COMMANDS, type CommandId } from "../src/engine/generals";
const G = +(process.argv[2] ?? 3000);
const ALL = Object.keys(COMMANDS) as CommandId[];
for (const c of ALL) {
  let w = 0;
  for (let g = 0; g < G; g++) {
    const rnd = makeRng(g + 101);
    const other = ALL.filter((x) => x !== c)[g % (ALL.length - 1)];
    const me = g % 2;
    const cmds = me === 0 ? [c, other] : [other, c];
    const s = newGame({ rules: WAR, players: [{ name: "a", command: cmds[0] }, { name: "b", command: cmds[1] }], seed: 300 + g });
    while (s.phase !== "over") { const seat = s.pending!.seat; applyMut(s, seat, heuristicAction(viewFor(s, seat), seat, "veteran", rnd)); }
    w += s.winner === "draw" ? 0.5 : s.winner === me ? 1 : 0;
  }
  console.log(`${COMMANDS[c].name.padEnd(20)} ${(100 * w / G).toFixed(1)}%`);
}
