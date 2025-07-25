import type { Card, Rank } from "./cardTypes";
import { CardType, Suit, getCardPower, getCardAbility } from "./cardTypes";

// Generate the full 54-card deck
export function createDeck(): Card[] {
  const deck: Card[] = [];
  // Numbered cards (2-10) for each suit
  for (const suit of Object.values(Suit)) {
    for (let rank = 2; rank <= 10; rank++) {
      deck.push({
        suit,
        type: CardType.Numbered,
        rank: rank as Rank,
        power: getCardPower(CardType.Numbered, rank as Rank),
        ability: getCardAbility(CardType.Numbered, rank as Rank),
        id: `${suit}-${rank}`
      });
    }
    // Royals: Jack, Queen, King
    ["Jack", "Queen", "King"].forEach((royal) => {
      deck.push({
        suit,
        type: CardType.Royal,
        rank: royal as Rank,
        power: getCardPower(CardType.Royal, royal as Rank),
        ability: getCardAbility(CardType.Royal, royal as Rank),
        id: `${suit}-${royal}`
      });
    });
    // Ace
    deck.push({
      suit,
      type: CardType.Ace,
      rank: "Ace",
      power: getCardPower(CardType.Ace, "Ace"),
      ability: getCardAbility(CardType.Ace, "Ace"),
      id: `${suit}-Ace`
    });
  }
  // Two Jokers
  for (let i = 1; i <= 2; i++) {
    deck.push({
      type: CardType.Joker,
      rank: "Joker",
      power: getCardPower(CardType.Joker, "Joker"),
      ability: getCardAbility(CardType.Joker, "Joker"),
      id: `Joker-${i}`
    });
  }
  return deck;
}

// Fisher-Yates shuffle
export function shuffleDeck(deck: Card[]): Card[] {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Deal n cards to each player
export function dealCards(deck: Card[], numPlayers: number, handSize: number): { hands: Card[][], drawPile: Card[] } {
  const hands: Card[][] = Array.from({ length: numPlayers }, () => []);
  let deckIndex = 0;
  for (let i = 0; i < handSize; i++) {
    for (let p = 0; p < numPlayers; p++) {
      hands[p].push(deck[deckIndex++]);
    }
  }
  const drawPile = deck.slice(deckIndex);
  return { hands, drawPile };
} 