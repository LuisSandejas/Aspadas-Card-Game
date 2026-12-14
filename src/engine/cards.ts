// ─────────────────────────────────────────────────────────────────────────────
//  ASPADAS — cards, suits and ranks
//  A 54-card deck: four Castorian suits × (2–10, Jack, Queen, King, Ace) + 2 Jokers
// ─────────────────────────────────────────────────────────────────────────────

export type Suit = "O" | "C" | "L" | "B";
export type Num = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type Rank = Num | "J" | "Q" | "K" | "A" | "X";

export interface Card {
  /** Unique within a match, e.g. "O7", "LK", "X1"; second deck (2v2) adds "b": "O7b". */
  id: string;
  suit: Suit | null;
  rank: Rank;
}

export const SUITS: Suit[] = ["O", "C", "L", "B"];
export const NUMS: Num[] = [2, 3, 4, 5, 6, 7, 8, 9, 10];

export const SUIT_INFO: Record<Suit, { name: string; meaning: string; virtue: string; glyph: string }> = {
  O: { name: "Oros", meaning: "Coins", virtue: "Wealth", glyph: "◈" },
  C: { name: "Copas", meaning: "Cups", virtue: "Faith", glyph: "♥" },
  L: { name: "Libros", meaning: "Books", virtue: "Knowledge", glyph: "♠" },
  B: { name: "Bastos", meaning: "Clubs", virtue: "Forces", glyph: "♣" },
};

export type Kind = "numbered" | "royal" | "ace" | "joker";

export function kindOf(c: Card): Kind {
  if (typeof c.rank === "number") return "numbered";
  if (c.rank === "A") return "ace";
  if (c.rank === "X") return "joker";
  return "royal";
}

export const isNumbered = (c: Card) => typeof c.rank === "number";

/** Tier of a numbered card: 1 (2–4), 2 (5–7), 3 (8–10). */
export function tierOf(c: Card): 0 | 1 | 2 | 3 {
  if (typeof c.rank !== "number") return 0;
  return c.rank <= 4 ? 1 : c.rank <= 7 ? 2 : 3;
}

export function unitName(c: Card): string {
  switch (c.rank) {
    case "J": return "Medic";
    case "Q": return "Officer";
    case "K": return "Commander";
    case "A": return "Spy";
    case "X": return "Scorched Earth";
  }
  const t = tierOf(c);
  return t === 1 ? "Infantry" : t === 2 ? "Foot Archers" : "Knights";
}

export function rankLabel(r: Rank): string {
  if (typeof r === "number") return String(r);
  return r === "X" ? "★" : r;
}

export function cardName(c: Card): string {
  if (c.rank === "X") return "Joker — Scorched Earth";
  const s = c.suit ? SUIT_INFO[c.suit].name : "";
  const r = typeof c.rank === "number" ? String(c.rank) : { J: "Jack", Q: "Queen", K: "King", A: "Ace" }[c.rank];
  return `${r} of ${s}`;
}

export function createDeck(tag = ""): Card[] {
  const deck: Card[] = [];
  for (const s of SUITS) {
    for (const n of NUMS) deck.push({ id: `${s}${n}${tag}`, suit: s, rank: n });
    for (const r of ["J", "Q", "K", "A"] as const) deck.push({ id: `${s}${r}${tag}`, suit: s, rank: r });
  }
  deck.push({ id: `X1${tag}`, suit: null, rank: "X" }, { id: `X2${tag}`, suit: null, rank: "X" });
  return deck;
}

/** Rebuild a card from its id (ids are self-describing — handy for networking). */
export function cardFromId(id: string): Card {
  const base = id.endsWith("b") ? id.slice(0, -1) : id;
  if (base[0] === "X") return { id, suit: null, rank: "X" };
  const suit = base[0] as Suit;
  const r = base.slice(1);
  const rank = (/^\d+$/.test(r) ? Number(r) : r) as Rank;
  return { id, suit, rank };
}
