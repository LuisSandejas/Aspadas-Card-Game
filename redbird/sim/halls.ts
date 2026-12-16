// Hall balance: bot against bot, thousands of two-player games.
//   npx tsx redbird/sim/halls.ts [games per pairing] [classic|nomercy] [vs|rr|all]
// "vs": each hall against a player with no hall (seats and first player alternate).
// "rr": every hall against every other hall.
// "mp": four-player games, one seat with the hall and three without.
import { HALL_IDS as ALL_HALLS, HALLS, TUNE, type HallId } from "../src/engine/halls";
import { type GameState, applyMut, newGame, viewFor } from "../src/engine/game";
import type { DeckMode } from "../src/engine/cards";
import { botAction } from "../src/bot";

const N = Number(process.argv[2] ?? 1500);
const deck = (process.argv[3] ?? "classic") as DeckMode;
const mode = process.argv[4] ?? "all";
// Try numbers without editing the engine: TUNE='{"h1HandMax":5}' ONLY=h1,h2 npx tsx redbird/sim/halls.ts
Object.assign(TUNE, JSON.parse(process.env.TUNE ?? "{}"));
const HALL_IDS = process.env.ONLY ? (process.env.ONLY.split(",") as HallId[]) : ALL_HALLS;

function play(halls: (HallId | null)[], seed: number, first: number): { winner: number | null; turns: number } {
  const s: GameState = newGame({
    players: halls.map((_, i) => ({ id: `b${i}`, name: `Bot ${i}`, bot: true })),
    seed,
    first,
    rules: { deck, halls: true },
    halls,
  });
  let steps = 0;
  while (s.phase === "play" && steps < 8000) {
    const p = s.pending!.p;
    const a = botAction(viewFor(s, p), p);
    try {
      applyMut(s, p, a);
    } catch (e) {
      try {
        applyMut(s, p, { type: "end" });
      } catch {
        throw new Error(`stuck: ${(e as Error).message} ${JSON.stringify(a)} ${JSON.stringify(s.pending)}`);
      }
    }
    steps++;
  }
  return { winner: s.winner, turns: s.players.reduce((a, p) => a + (p.turns ?? 0), 0) };
}

/** Win rate of seat A (hall a) against seat B (hall b), seats and first player alternating. */
function duel(a: HallId | null, b: HallId | null, n: number, salt: number) {
  let wa = 0,
    wb = 0,
    draws = 0,
    turns = 0;
  for (let g = 0; g < n; g++) {
    const swap = g % 2 === 1;
    const halls = swap ? [b, a] : [a, b];
    const first = Math.floor(g / 2) % 2;
    const r = play(halls, 91_000 + salt * 7919 + g, first);
    turns += r.turns;
    if (r.winner === null) draws++;
    else if ((r.winner === 0) !== swap) wa++;
    else wb++;
  }
  return { rate: wa / Math.max(1, wa + wb), draws, turns: turns / n };
}

const pct = (x: number) => (x * 100).toFixed(1).padStart(5) + "%";
const label = (h: HallId | null) => (h ? `${HALLS[h].name.padEnd(9)} ${HALLS[h].title}` : "no hall");
const t0 = Date.now();

if (mode === "vs" || mode === "all") {
  const base = duel(null, null, N, 0);
  console.log(`\n${deck}: ${N} games per row. Baseline mirror (no hall v no hall): seat A ${pct(base.rate)}, ${base.turns.toFixed(1)} turns a game.`);
  console.log("Hall                         win v no hall   (95% ±)   turns");
  for (const [i, h] of HALL_IDS.entries()) {
    const r = duel(h, null, N, i + 1);
    const ci = 1.96 * Math.sqrt((r.rate * (1 - r.rate)) / N);
    console.log(`${label(h).padEnd(28)} ${pct(r.rate)}         ±${(ci * 100).toFixed(1)}%    ${r.turns.toFixed(1)}${r.draws ? `  (${r.draws} unfinished)` : ""}`);
  }
}

if (mode === "mp" || mode === "all") {
  const M = Math.max(200, Math.floor(N / 2));
  console.log(`\n${deck}: four players, the hall in one seat (rotating), ${M} games each. Fair share is 25%.`);
  for (const h of HALL_IDS) {
    let w = 0;
    for (let g = 0; g < M; g++) {
      const seat = g % 4;
      const halls: (HallId | null)[] = [null, null, null, null];
      halls[seat] = h;
      const r = play(halls, 55_000 + g * 13 + HALL_IDS.indexOf(h) * 100_003, Math.floor(g / 4) % 4);
      if (r.winner === seat) w++;
    }
    console.log(`${label(h).padEnd(28)} ${pct(w / M)}`);
  }
}

if (mode === "rr" || mode === "all") {
  const M = Math.max(100, Math.floor(N / 3));
  console.log(`\n${deck}: hall v hall, ${M} games per pairing. Row's win rate against column.`);
  console.log("      " + HALL_IDS.map((h) => HALLS[h].numeral.padStart(6)).join(""));
  const score: Record<string, number[]> = {};
  for (const [i, a] of HALL_IDS.entries()) {
    const row: string[] = [];
    for (const [j, b] of HALL_IDS.entries()) {
      if (i === j) {
        row.push("    --");
        continue;
      }
      if (j < i) {
        const r = 1 - score[`${b}${a}`][0];
        row.push(pct(r).padStart(6));
        (score[a] ??= []).push(r);
        continue;
      }
      const r = duel(a, b, M, 1000 + i * 10 + j).rate;
      score[`${a}${b}`] = [r];
      (score[a] ??= []).push(r);
      row.push(pct(r).padStart(6));
    }
    console.log(HALLS[a].numeral.padEnd(6) + row.join(""));
  }
  console.log("\nAverage against the other halls:");
  for (const h of HALL_IDS) console.log(`${label(h).padEnd(28)} ${pct(score[h].reduce((x, y) => x + y, 0) / score[h].length)}`);
}
console.log(`\n(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
