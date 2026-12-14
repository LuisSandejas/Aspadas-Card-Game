// Suit / special-card / luck snapshot across rule variants. npx tsx sim/suits.ts [games]
import { WAR, type Ruleset } from "../src/engine/rules";
import { applyMut, newGame, viewFor } from "../src/engine/game";
import { heuristicAction, makeRng } from "../src/ai/ai";
import { kindOf, type Card } from "../src/engine/cards";
import type { CommandId } from "../src/engine/generals";
const G = +(process.argv[2] ?? 3000);
const CM: CommandId[] = ["tribute", "sanctuary", "archives", "siege"];
const key = (c: Card) => { const k = kindOf(c); return k === "numbered" ? c.suit! : k === "royal" ? c.rank as string : k === "ace" ? "A" : "X"; };
const KEYS = ["L", "B", "C", "O", "J", "Q", "K", "A", "X"];
function run(name: string, r: Ruleset) {
  const st: Record<string, { w: number; n: number }> = {}; const gen: Record<string, { w: number; n: number }> = {};
  let draws = 0, close = 0, rN = 0;
  for (let g = 0; g < G; g++) {
    const rnd = makeRng(g + 5);
    const cm = [CM[g % 4], CM[Math.floor(g / 4) % 4]];
    const s = newGame({ rules: r, players: [{ name: "a", command: cm[0] }, { name: "b", command: cm[1] }], seed: 3000 + g });
    let hands: Card[][] | null = null;
    while (s.phase !== "over") { if (!hands && s.phase === "play") hands = s.seats.map((p) => p.hand.slice()); const seat = s.pending!.seat; applyMut(s, seat, heuristicAction(viewFor(s, seat), seat, "veteran", rnd)); }
    for (const x of s.results) { rN++; if (Math.abs(x.power[0] - x.power[1]) <= 3) close++; }
    if (s.winner === "draw") { draws++; continue; }
    for (let seat = 0; seat < 2; seat++) {
      const won = s.winner === seat ? 1 : 0;
      for (const c of hands![seat]) { const k = key(c); (st[k] ??= { w: 0, n: 0 }); st[k].w += won; st[k].n++; }
      if (cm[0] !== cm[1]) { (gen[cm[seat]] ??= { w: 0, n: 0 }); gen[cm[seat]].w += won; gen[cm[seat]].n++; }
    }
  }
  const f = (e?: { w: number; n: number }) => (e ? (100 * e.w / e.n).toFixed(0).padStart(3) : "  -");
  const suitSpread = Math.max(...["L", "B", "C", "O"].map((k) => st[k].w / st[k].n)) - Math.min(...["L", "B", "C", "O"].map((k) => st[k].w / st[k].n));
  console.log(`${name.padEnd(30)} ${KEYS.map((k) => k + f(st[k])).join(" ")} | gen ${CM.map((c) => c.slice(0, 4) + f(gen[c])).join(" ")} | spread ${(100 * suitSpread).toFixed(1)} close ${(100 * close / rN).toFixed(0)} stale ${(100 * draws / G).toFixed(1)}`);
}
const v = (o: any): Ruleset => ({ ...WAR, ...o, power: { ...WAR.power, ...(o.power ?? {}) } });
const runs: [string, Ruleset][] = (process.argv[3] ? JSON.parse(process.argv[3]) : [
  ["war base", {}],
  ["hire", { orosHire: true }],
  ["copas+1", { copasBonus: 1 }],
  ["copas+2", { copasBonus: 2 }],
  ["bastosRoyals", { bastosRoyals: true }],
  ["jokerSelf1", { jokerSelf: 1 }],
  ["hire+copas1+bRoy+j1", { orosHire: true, copasBonus: 1, bastosRoyals: true, jokerSelf: 1 }],
  ["hire+copas2+bRoy+j1", { orosHire: true, copasBonus: 2, bastosRoyals: true, jokerSelf: 1 }],
  ["hire+copas2+bRoy+j1+Q8", { orosHire: true, copasBonus: 2, bastosRoyals: true, jokerSelf: 1, power: { Q: 8 } }],
]).map(([n, o]: [string, any]) => [n, v(o)]);
for (const [n, r] of runs) run(n, r);
