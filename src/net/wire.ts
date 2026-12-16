// Compact wire format for redacted game views (fits the 4 KiB room limit).
import { cardFromId, type Card } from "../engine/cards";
import { RULESETS, type Ruleset } from "../engine/rules";
import { HIDDEN, type FieldCard, type GameState } from "../engine/game";

const ids = (cs: Card[]) => cs.map((c) => c.id).join(",");
const unids = (s: string): Card[] => (s ? s.split(",").map(cardFromId) : []);
const hidden = (n: number, tag: string): Card[] => Array.from({ length: n }, (_, i) => ({ id: `${HIDDEN}${tag}${i}`, suit: null, rank: "X" }) as Card);

function packField(f: FieldCard[]): string {
  return f.map((x) => `${x.card.id}.${(x.stunned ? 1 : 0) | (x.prot ? 2 : 0) | (x.conscript ? 4 : 0) | (x.blessed ? 8 : 0)}.${x.by}`).join(",");
}
function unpackField(s: string): FieldCard[] {
  if (!s) return [];
  return s.split(",").map((p) => {
    const [id, fl, by] = p.split(".");
    const f = +fl;
    return { card: cardFromId(id), stunned: !!(f & 1), prot: !!(f & 2), conscript: !!(f & 4), blessed: !!(f & 8), by: +by };
  });
}

export function encodeView(v: GameState, me: number): string {
  const o = {
    r: v.rules.id,
    s: v.seats.map((p) => [p.name, p.command, p.commandUsed ? 1 : 0, p.seat === me ? ids(p.hand) : p.hand.length, packField(p.field), p.passed ? 1 : 0, p.cmdCharge ?? 0, p.spies ?? 0, p.cmdUses ?? 0]),
    t: v.teams.map((t) => [t.wins, ids(t.discard)]),
    d: v.draw.length,
    g: [v.round, v.phase, v.turn, v.opener, v.firstTeam, v.winner, v.n],
    p: v.pending,
    c: v.conscript ? [v.conscript.jokerSeat, v.conscript.order, v.conscript.idx, Object.fromEntries(Object.entries(v.conscript.chosen).map(([k, cs]) => [k, ids(cs)]))] : null,
    x: v.results,
    l: v.log.slice(-10),
  };
  return JSON.stringify(o);
}

export function decodeView(raw: string, rules?: Ruleset): GameState {
  const o = JSON.parse(raw);
  const r = rules ?? RULESETS[o.r] ?? RULESETS.war;
  const seats = o.s.map((x: any[], i: number) => ({
    seat: i,
    team: (i % 2) as 0 | 1,
    name: x[0],
    command: x[1],
    commandUsed: !!x[2],
    hand: typeof x[3] === "number" ? hidden(x[3], `h${i}.`) : unids(x[3]),
    field: unpackField(x[4]),
    passed: !!x[5],
    cmdCharge: x[6] ?? 0,
    spies: x[7] ?? 0,
    cmdUses: x[8] ?? 0,
  }));
  return {
    rules: r,
    seats,
    teams: o.t.map((t: any[]) => ({ wins: t[0], discard: unids(t[1]) })),
    draw: hidden(o.d, "d"),
    round: o.g[0],
    phase: o.g[1],
    turn: o.g[2],
    opener: o.g[3],
    firstTeam: o.g[4],
    winner: o.g[5],
    n: o.g[6],
    queue: [],
    pending: o.p,
    conscript: o.c ? { jokerSeat: o.c[0], order: o.c[1], idx: o.c[2], chosen: Object.fromEntries(Object.entries(o.c[3]).map(([k, s]) => [k, unids(s as string)])) } : null,
    results: o.x,
    rng: 0,
    log: o.l,
  } as GameState;
}
