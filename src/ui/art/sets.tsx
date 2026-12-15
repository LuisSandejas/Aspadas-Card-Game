// Card sets. The Kapuluan set (an homage to the peoples of the islands) is the
// default; the Castoria set keeps the old knights and kings of the mainland.
import { createContext, useContext } from "react";
import { type Card, kindOf, tierOf } from "../../engine/cards";
import { SUIT_THEME, VINTAGE, type SuitTheme } from "./palette";
import * as EU from "./Figures";
import { PH_FIGURES as PH } from "./FiguresPH";
import type { Suit } from "../../engine/cards";

export type CardSetId = "kapuluan" | "castoria";

export const CARD_SETS: Record<CardSetId, { name: string; blurb: string }> = {
  kapuluan: { name: "Kapuluan", blurb: "The islanders: timawa and bagani, babaylan and datu, drawn after the old codex plates." },
  castoria: { name: "Castoria", blurb: "The mainland crown: pikemen, knights in steel, queens and kings upon carven thrones." },
};

const Ctx = createContext<CardSetId>("kapuluan");
export const CardSetProvider = Ctx.Provider;
export const useCardSet = () => useContext(Ctx);

type Role = "t1" | "t2" | "t3" | "J" | "Q" | "K" | "A" | "X";

export function roleOf(c: Card): Role {
  switch (kindOf(c)) {
    case "joker": return "X";
    case "ace": return "A";
    case "royal": return c.rank as "J" | "Q" | "K";
    default: return (["t1", "t1", "t2", "t3"] as Role[])[tierOf(c)];
  }
}

const NAMES: Record<CardSetId, Record<Role, string>> = {
  kapuluan: { t1: "Timawa", t2: "Mamamana", t3: "Bagani", J: "Babaylan", Q: "Dayang", K: "Datu", A: "Espiya", X: "Sunog" },
  castoria: { t1: "Infantry", t2: "Foot Archers", t3: "Knights", J: "Medic", Q: "Officer", K: "Commander", A: "Spy", X: "Scorched Earth" },
};

/** Plain words for what each card is, for the Codex and the zoomed card. */
const MEANING: Record<CardSetId, Record<Role, string>> = {
  kapuluan: { t1: "Freemen of the barangay", t2: "Archers of the coast", t3: "Proven champions", J: "Healer and seer", Q: "Lady of the maginoo", K: "Lord of the barangay", A: "Spy beneath the salakot", X: "The fire that spares none" },
  castoria: { t1: "Foot soldiers", t2: "Bowmen of the valleys", t3: "Sworn swords", J: "Field surgeon", Q: "Blade of the house", K: "Voice of the crown", A: "Agent in the enemy camp", X: "Burnt fields" },
};

const LORE: Record<CardSetId, Record<Role, string>> = {
  kapuluan: {
    t1: "Spear and kalasag, a red putong for courage, and the whole village at their backs.",
    t2: "They learned the bow on the shore, where the fish rise quick and the gulls rise quicker.",
    t3: "Only one who has proven himself in battle may wear the red cloth of the bagani.",
    J: "She speaks with the anito and binds the wounded with leaf and prayer alike.",
    Q: "Her gold is counted by the strand, and her blade by the foes it has humbled.",
    K: "Beneath his parasol the datu hears every grievance, and settles most with a glance.",
    A: "Who looks twice at a farmer under a wide hat? That is the whole of his art.",
    X: "When the kubo burns, every family carries what it can into the open.",
  },
  castoria: {
    t1: "Poor bloody infantry, with pikes, prayers and not much else.",
    t2: "Yew bows from the river valleys; they sing before they loose.",
    t3: "Sworn swords of the great houses, heavy as the oaths they keep.",
    J: "Field surgeons who walk the carnage with lantern and thread.",
    Q: "The house's blade: she finds the weakest link and cuts it.",
    K: "When the King speaks, every banner answers.",
    A: "Welcomed into your camp with open arms, and open ledgers.",
    X: "Burn the fields. Burn the bridges. Let no one keep a reserve.",
  },
};

export const unitTitle = (c: Card, set: CardSetId) => NAMES[set][roleOf(c)];
export const unitMeaning = (c: Card, set: CardSetId) => MEANING[set][roleOf(c)];
export const unitLore = (c: Card, set: CardSetId) => LORE[set][roleOf(c)];
export const tierTitle = (tier: 1 | 2 | 3, set: CardSetId) => NAMES[set][(["t1", "t2", "t3"] as Role[])[tier - 1]];

export function themeOf(set: CardSetId, suit: Suit | "X"): SuitTheme {
  return (set === "kapuluan" ? VINTAGE : SUIT_THEME)[suit];
}

export function FigureFor({ card, set }: { card: Card; set: CardSetId }) {
  const suit = card.suit ?? "X";
  const r = roleOf(card);
  if (set === "kapuluan") {
    const F = { t1: PH.Timawa, t2: PH.Mamamana, t3: PH.Bagani, J: PH.Babaylan, Q: PH.Dayang, K: PH.Datu, A: PH.Espiya, X: PH.Sunog }[r];
    return <F suit={suit} />;
  }
  const F = { t1: EU.Infantry, t2: EU.Archer, t3: EU.Knight, J: EU.Medic, Q: EU.Queen, K: EU.King, A: EU.Spy, X: EU.Scorched }[r];
  return <F suit={suit} />;
}
