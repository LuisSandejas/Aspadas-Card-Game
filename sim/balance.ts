// ─────────────────────────────────────────────────────────────────────────────
//  ASPADAS balance simulator.
//    npm run sim -- [--rules war|classic] [--games 4000] [--set power.A=4,muster=0]
//                   [--report all|cards|skill|generals]
//  Runs AI-vs-AI matches and reports:
//    • skill gap   — Warlord/Veteran vs Recruit (is it strategy or luck?)
//    • opener edge — does going first in round 1 matter?
//    • card impact — win rate when a card is in the opening hand (mirror match)
//    • generals    — command matchup matrix (War Council)
// ─────────────────────────────────────────────────────────────────────────────
import { type Card, kindOf, SUIT_INFO } from "../src/engine/cards";
import { CLASSIC } from "./legacy";
import { RULESETS, type Ruleset } from "../src/engine/rules";
import { applyMut, newGame, viewFor, type GameState } from "../src/engine/game";
import { chooseAction, makeRng, type Level } from "../src/ai/ai";
import type { CommandId } from "../src/engine/generals";

const args = Object.fromEntries(
  process.argv.slice(2).reduce<[string, string][]>((acc, a, i, arr) => {
    if (a.startsWith("--")) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith("--") ? arr[i + 1] : "1"]);
    return acc;
  }, []),
);

function withOverrides(base: Ruleset, set?: string): Ruleset {
  const r: any = JSON.parse(JSON.stringify(base));
  if (!set) return r;
  for (const kv of set.split(",")) {
    const [path, raw] = kv.split("=");
    const keys = path.split(".");
    let o = r;
    for (const k of keys.slice(0, -1)) o = o[k];
    const v = raw === "true" ? true : raw === "false" ? false : isNaN(+raw) ? raw : +raw;
    o[keys[keys.length - 1]] = v;
  }
  r.id += "*";
  return r;
}

const rules = withOverrides(args.rules === "classic" ? CLASSIC : RULESETS[args.rules ?? "war"], args.set);
const GAMES = +(args.games ?? 3000);
const report = args.report ?? "all";

export interface MatchOut {
  winner: 0 | 1 | "draw";
  opener: number;
  hands: Card[][];
  plays: number;
  rounds: number;
  margin: number[];
  commands: number;
}

export function playMatch(r: Ruleset, levels: Level[], seed: number, commands: (CommandId | null)[] = [null, null]): MatchOut {
  const rnd = makeRng(seed * 31 + 7);
  const s: GameState = newGame({ rules: r, players: levels.map((_, i) => ({ name: `P${i}`, command: commands[i] })), seed });
  const opener = s.opener;
  let hands: Card[][] | null = s.phase === "play" ? s.seats.map((p) => p.hand.slice()) : null;
  let plays = 0, cmdUses = 0;
  while (s.phase !== "over") {
    const seat = s.pending!.seat;
    const a = chooseAction(viewFor(s, seat), seat, levels[seat], rnd);
    applyMut(s, seat, a);
    if (!hands && s.phase === "play") hands = s.seats.map((p) => p.hand.slice());
    if (a.type === "play") plays++;
    if (a.type === "command") cmdUses++;
  }
  return { winner: s.winner!, opener, hands: hands!, plays, rounds: s.results.length, margin: s.results.map((x) => Math.abs(x.power[0] - x.power[1])), commands: cmdUses };
}

const pct = (x: number) => (100 * x).toFixed(1).padStart(5) + "%";

function series(r: Ruleset, a: Level, b: Level, n: number, cmds: (CommandId | null)[] = [null, null], seed0 = 1) {
  let wa = 0, draws = 0, cmd = 0;
  for (let g = 0; g < n; g++) {
    // alternate seats to cancel seat bias
    const flip = g % 2 === 1;
    const lv: Level[] = flip ? [b, a] : [a, b];
    const cm = flip ? [cmds[1], cmds[0]] : cmds;
    const m = playMatch(r, lv, seed0 + g, cm);
    cmd += m.commands;
    if (m.winner === "draw") draws++;
    else if ((m.winner === 0) !== flip) wa++;
  }
  return { a: wa / n, draw: draws / n, cmd: cmd / n };
}

console.log(`\n══ ASPADAS balance — ruleset "${rules.name}" (${rules.id}) ══`);
console.log(JSON.stringify({ ...rules, name: undefined, blurb: undefined }));

if (report === "all" || report === "skill") {
  const n = Math.max(60, Math.floor(GAMES / 25));
  const t0 = Date.now();
  const vr = series(rules, "veteran", "recruit", Math.floor(GAMES / 3));
  console.log(`\n▸ Skill: Veteran vs Recruit   ${pct(vr.a)} (draws ${pct(vr.draw)})`);
  if (!args.fast) {
    const wv = series(rules, "warlord", "veteran", n, [null, null], 9000);
    console.log(`▸ Skill: Warlord vs Veteran   ${pct(wv.a)} (draws ${pct(wv.draw)}, n=${n}, ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
}

if (report === "all" || report === "cards") {
  // Mirror Veteran matches; per opening-hand card: win rate of its holder.
  const stat = new Map<string, { w: number; n: number }>();
  let openerW = 0, decisive = 0, draws = 0, plays = 0, rounds = 0, margin = 0, mN = 0;
  const powerBins = new Map<number, { w: number; n: number }>();
  for (let g = 0; g < GAMES; g++) {
    const m = playMatch(rules, ["veteran", "veteran"], 100000 + g);
    plays += m.plays; rounds += m.rounds;
    for (const x of m.margin) { margin += x; mN++; }
    if (m.winner === "draw") { draws++; continue; }
    decisive++;
    if (m.winner === m.opener) openerW++;
    for (let seat = 0; seat < 2; seat++) {
      const won = m.winner === seat ? 1 : 0;
      const seen = new Set<string>();
      for (const c of m.hands[seat]) {
        const key = cardKey(c);
        if (seen.has(key)) continue;
        seen.add(key);
        const e = stat.get(key) ?? { w: 0, n: 0 };
        e.w += won; e.n++;
        stat.set(key, e);
      }
      const raw = m.hands[seat].reduce((a, c) => a + rawPower(c, rules), 0) - m.hands[1 - seat].reduce((a, c) => a + rawPower(c, rules), 0);
      const bin = Math.max(-30, Math.min(30, Math.round(raw / 10) * 10));
      const b = powerBins.get(bin) ?? { w: 0, n: 0 };
      b.w += won; b.n++;
      powerBins.set(bin, b);
    }
  }
  console.log(`\n▸ Mirror (Veteran×Veteran, n=${GAMES})`);
  console.log(`  opener wins ${pct(openerW / decisive)} · stalemates ${pct(draws / GAMES)} · avg rounds ${(rounds / GAMES).toFixed(2)} · avg cards played ${(plays / GAMES).toFixed(1)} · avg round margin ${(margin / mN).toFixed(1)}`);
  console.log(`  opening-hand raw power edge → win rate (luck check):`);
  for (const k of [...powerBins.keys()].sort((a, b) => a - b)) {
    const b = powerBins.get(k)!;
    console.log(`    ${String(k).padStart(4)}: ${pct(b.w / b.n)}  (n=${b.n})`);
  }
  console.log(`  card in opening hand → holder win rate:`);
  const order = [...stat.entries()].sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n);
  for (const [k, e] of order) console.log(`    ${k.padEnd(22)} ${pct(e.w / e.n)}  (n=${e.n})`);
}

if (rules.commands && (report === "all" || report === "generals")) {
  const ids: CommandId[] = ["tribute", "sanctuary", "archives", "siege", "felling", "seal"];
  const n = Math.max(200, Math.floor(GAMES / 6));
  console.log(`\n▸ Generals (Veteran mirror, row vs column, n=${n} each)`);
  console.log("              " + ids.map((x) => x.padStart(10)).join(""));
  const totals: Record<string, number[]> = {};
  let cmdSum = 0, cmdN = 0;
  for (const a of ids) {
    let line = a.padEnd(14);
    for (const b of ids) {
      if (a === b) { line += "         —"; continue; }
      const r = series(rules, "veteran", "veteran", n, [a, b], 5000);
      (totals[a] ??= []).push(r.a);
      cmdSum += r.cmd; cmdN++;
      line += pct(r.a).padStart(10);
    }
    console.log(line);
  }
  for (const a of ids) console.log(`  ${a.padEnd(10)} avg ${pct(totals[a].reduce((x, y) => x + y, 0) / totals[a].length)}`);
  console.log(`  Commands given per match (both sides): ${(cmdSum / cmdN).toFixed(2)}`);
  const none = series(rules, "veteran", "veteran", n, ["archives", null], 7000);
  console.log(`  (archives vs no general: ${pct(none.a)})`);
}

function cardKey(c: Card): string {
  const k = kindOf(c);
  if (k === "joker") return "Joker";
  if (k === "numbered") {
    const t = (c.rank as number) <= 4 ? "2-4" : (c.rank as number) <= 7 ? "5-7" : "8-10";
    return `${SUIT_INFO[c.suit!].name} ${t}`;
  }
  return `${{ J: "Jack", Q: "Queen", K: "King", A: "Ace" }[c.rank as "J"]} (any)`;
}

function rawPower(c: Card, r: Ruleset): number {
  const k = kindOf(c);
  if (k === "numbered") return (c.rank as number) <= 4 ? r.power.t1 : (c.rank as number) <= 7 ? r.power.t2 : r.power.t3;
  if (k === "ace") return 0;
  if (k === "joker") return 0;
  return r.power[c.rank as "J" | "Q" | "K"];
}
