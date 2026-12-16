// Room-style bot loop: who acts comes from waitingOn, and a failed move falls back to end/accept.
import { type Rules, apply, newGame, viewFor, waitingOn } from "../src/engine/game";
import { botAction } from "../src/bot";
const N = +(process.argv[2] ?? 300);
const rules: Partial<Rules> = { deck: (process.argv[3] as any) ?? "nomercy", halls: process.argv[4] !== "0" };
let stalls = 0, fails = 0;
for (let g = 0; g < N; g++) {
  const seats = 2 + (g % 4);
  let s = newGame({ players: Array.from({ length: seats }, (_, i) => ({ id: `b${i}`, name: `B${i}`, bot: true })), seed: 5000 + g, rules });
  let steps = 0;
  while (s.phase !== "over" && steps++ < 5000) {
    const p = waitingOn(s)[0];
    const a = botAction(viewFor(s, p), p);
    const tries = [a, { type: "end" }, { type: "accept" }] as any[];
    let done = false;
    for (const t of tries) {
      try {
        s = apply(s, p, t);
        done = true;
        break;
      } catch (e) {
        if (t === a) {
          fails++;
          if (fails < 6) console.log("bot fail", g, (e as Error).message, JSON.stringify(a), JSON.stringify(s.pending));
        }
      }
    }
    if (!done) {
      stalls++;
      console.log("STALL", g, JSON.stringify(s.pending), JSON.stringify(a));
      break;
    }
  }
}
console.log(`${N} games, ${fails} failed bot moves, ${stalls} stalls`);
