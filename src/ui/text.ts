// Rules text, drawn from the active ruleset so the cards never lie.
import { type Card, kindOf } from "../engine/cards";
import type { Ruleset } from "../engine/rules";

export function suitText(suit: "O" | "C" | "L" | "B", r: Ruleset): string {
  switch (suit) {
    case "O":
      return r.orosHire
        ? "Send another card forth from your hand, or hire the top card of the Draw Pile."
        : `Send forth ${r.orosOptional ? "as many as one" : "one"} more card from your hand at once.`;
    case "C":
      return r.copasBless
        ? "Bless one of your Numbered cards. No harm may touch it, and its power is doubled."
        : "Shield one of your Numbered cards from all harm this round.";
    case "L":
      return `Read the top ${r.librosLook} cards of the Draw Pile. Keep 1, and send the rest to the bottom.`;
    case "B":
      return r.bastosRoyals ? "Stun an enemy card, Numbered or Royal, so that it falls to 1 power." : "Stun an enemy Numbered card, so that it falls to 1 power.";
  }
}

export function abilityText(c: Card, r: Ruleset): string {
  switch (kindOf(c)) {
    case "numbered":
      return suitText(c.suit as "O", r);
    case "ace":
      return `Slipped into the enemy camp, where it lends them ${r.power.A}. You draw ${r.spyDraw} cards.${r.spyPerRound ? " But a general may send only one Espiya in a round." : ""}`;
    case "joker":
      return r.jokerSelf === 2
        ? "Every general must send 2 cards from hand into the field. No powers awaken."
        : `Your foes must send 2 cards from hand into the field, and you ${r.jokerSelf}. No powers awaken.`;
    case "royal":
      if (c.rank === "J") return "Raise any card from your discard pile and return it to your hand.";
      if (c.rank === "Q") return "Strike down one unshielded enemy card upon the field.";
      return "Decree the power of any suit and call it forth at once.";
  }
}
