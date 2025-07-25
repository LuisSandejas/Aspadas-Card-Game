// Card Suits
export enum Suit {
  Oros = "Oros",      // ♦
  Copas = "Copas",    // ♥
  Libros = "Libros",  // ♠
  Bastos = "Bastos"   // ♣
}

// Card Types
export enum CardType {
  Numbered = "Numbered",
  Royal = "Royal",
  Ace = "Ace",
  Joker = "Joker"
}

// Card Ranks
export type NumberRank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type RoyalRank = "Jack" | "Queen" | "King";
export type AceRank = "Ace";
export type JokerRank = "Joker";
export type Rank = NumberRank | RoyalRank | AceRank | JokerRank;

export interface Card {
  suit?: Suit; // Jokers have no suit
  type: CardType;
  rank: Rank;
  power: number;
  ability?: string; // Description or key for ability
  id: string; // Unique identifier for React keys, etc.
}

// Power value mapping
export function getCardPower(type: CardType, rank: Rank): number {
  if (type === CardType.Numbered) {
    if ([2, 3, 4].includes(rank as number)) return 1;
    if ([5, 6, 7].includes(rank as number)) return 2;
    if ([8, 9, 10].includes(rank as number)) return 4;
  }
  if (type === CardType.Royal) {
    if (rank === "Jack") return 6;
    if (rank === "Queen") return 8;
    if (rank === "King") return 10;
  }
  if (type === CardType.Ace) return 5;
  if (type === CardType.Joker) return 0;
  return 0;
}

// Ability summary mapping (for reference)
export function getCardAbility(type: CardType, rank: Rank): string | undefined {
  if (type === CardType.Numbered) return "Triggers suit ability";
  if (type === CardType.Royal) {
    if (rank === "Jack") return "Recover 1 card from your discard pile";
    if (rank === "Queen") return "Discard one opponent card";
    if (rank === "King") return "Trigger any suit ability";
  }
  if (type === CardType.Ace) return "Played to opponent's field, you draw 2 cards";
  if (type === CardType.Joker) return "Both players immediately play 2 cards (no abilities)";
  return undefined;
}

// Suit ability summary
export const suitAbilities: Record<Suit, string> = {
  [Suit.Oros]: "Immediately play another card (chainable if next is also a Numbered Oros)",
  [Suit.Copas]: "Choose a deployed card to protect for the round (turn sideways to mark)",
  [Suit.Libros]: "Look at top 2 draw cards → keep 1, bottom the other",
  [Suit.Bastos]: "Stun 1 enemy Numbered card (set to 1 POWER and move to 1 POWER pile)"
}; 