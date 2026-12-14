// Rules text, generated from the active ruleset so cards never lie.
import { type Card, kindOf } from "../engine/cards";
import type { Ruleset } from "../engine/rules";

export function suitText(suit: "O" | "C" | "L" | "B", r: Ruleset): string {
  switch (suit) {
    case "O":
      return r.orosHire
        ? "Deploy another card from your hand — or hire the top card of the Draw Pile."
        : `Immediately deploy ${r.orosOptional ? "up to one" : "one"} extra card from your hand.`;
    case "C":
      return r.copasBless
        ? "Bless one of your Numbered cards: it can't be harmed and its power is doubled."
        : "Protect one of your Numbered cards from all harm this round.";
    case "L":
      return `Look at the top ${r.librosLook} cards of the Draw Pile. Keep 1; the rest go to the bottom.`;
    case "B":
      return r.bastosRoyals ? "Stun an enemy Numbered or Royal card, reducing it to 1 power." : "Stun an enemy Numbered card, reducing it to 1 power.";
  }
}

export function abilityText(c: Card, r: Ruleset): string {
  switch (kindOf(c)) {
    case "numbered":
      return suitText(c.suit as "O", r);
    case "ace":
      return `Planted in the enemy camp (+${r.power.A} to them). You draw ${r.spyDraw} cards.`;
    case "joker":
      return r.jokerSelf === 2
        ? "Every general must deploy 2 cards from hand. No abilities fire."
        : `Your foes must deploy 2 cards from hand, you ${r.jokerSelf}. No abilities fire.`;
    case "royal":
      if (c.rank === "J") return "Return any card from your discard pile to your hand.";
      if (c.rank === "Q") return "Strike down one unprotected enemy card on the field.";
      return "Decree any suit's ability and trigger it now.";
  }
}

export const KIND_LORE: Record<string, string> = {
  Infantry: "Poor bloody infantry — pikes, prayers and not much else.",
  "Foot Archers": "Yew bows from the river valleys; they sing before they loose.",
  Knights: "Sworn swords of the great houses, heavy as the oaths they keep.",
  Medic: "Field surgeons who walk the carnage with lantern and thread.",
  Officer: "The house's blade: she finds the weakest link and cuts it.",
  Commander: "When the King speaks, every banner answers.",
  Spy: "Welcomed into your camp with open arms — and open ledgers.",
  "Scorched Earth": "Burn the fields. Burn the bridges. Let no one keep a reserve.",
};
