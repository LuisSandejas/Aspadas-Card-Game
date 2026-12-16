// Command recharge sweep.  npx tsx sim/recharge.ts [games] [recharge values, comma separated]
// Each Command against every other, Veteran against Veteran, seats alternating,
// for each recharge value (0 = once a match). Reports win rate and Commands given.
import { WAR } from "../src/engine/rules";
import { applyMut, newGame, viewFor } from "../src/engine/game";
import { heuristicAction, makeRng } from "../src/ai/ai";
import { COMMANDS, type CommandId } from "../src/engine/generals";
const G = +(process.argv[2] ?? 1800);
const VALUES = (process.argv[3] ?? "0,7").split(",").map(Number);
const SEATS = +(process.argv[4] ?? 2);
const ALL = Object.keys(COMMANDS) as CommandId[];
for (const k of VALUES) {
  const rules = { ...WAR, commandRecharge: k };
  const rows: string[] = [];
  let spread: number[] = [];
  let allUses = 0, allPlays = 0, allGames = 0;
  for (const c of ALL) {
    let w = 0, uses = 0, plays = 0;
    for (let g = 0; g < G; g++) {
      const rnd = makeRng(g + 101);
      const other = ALL.filter((x) => x !== c)[g % (ALL.length - 1)];
      const me = g % 2;
      const cmds = Array.from({ length: SEATS }, (_, i) => (i % 2 === me ? c : other));
      const s = newGame({ rules, players: cmds.map((command, i) => ({ name: "p" + i, command })), seed: 300 + g });
      while (s.phase !== "over") {
        const seat = s.pending!.seat;
        const a = heuristicAction(viewFor(s, seat), seat, "veteran", rnd);
        if (s.seats[seat].team === me) { if (a.type === "command") uses++; }
        if (a.type === "play") plays++;
        applyMut(s, seat, a);
      }
      w += s.winner === "draw" ? 0.5 : s.winner === me ? 1 : 0;
    }
    spread.push(w / G);
    allUses += uses; allPlays += plays; allGames += G;
    rows.push(`  ${COMMANDS[c].name.padEnd(20)} ${(100 * w / G).toFixed(1).padStart(5)}%   Commands given ${(uses / G / (SEATS / 2)).toFixed(2)} per general`);
  }
  console.log(`\nrecharge ${k || "off (once a match)"}  (${SEATS} seats, n=${G} per Command)`);
  console.log(rows.join("\n"));
  console.log(`  spread ${(100 * Math.min(...spread)).toFixed(1)}% to ${(100 * Math.max(...spread)).toFixed(1)}% · cards played per match ${(allPlays / allGames).toFixed(1)}`);
}
