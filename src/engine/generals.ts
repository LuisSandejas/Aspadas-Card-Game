// Generals' once-per-match Commands (War Council ruleset). Using a Command is
// your action for the turn. Story/characters for each general live in
// src/data/story.ts — this file is pure mechanics.
import type { Suit } from "./cards";

export type CommandId = "tribute" | "sanctuary" | "archives" | "siege";

export interface CommandDef {
  id: CommandId;
  suit: Suit;
  name: string;
  text: string;
}

export const COMMANDS: Record<CommandId, CommandDef> = {
  tribute: {
    id: "tribute",
    suit: "O",
    name: "Royal Tribute",
    text: "Hire two mercenaries: deploy the top 2 cards of the Draw Pile, abilities and all.",
  },
  sanctuary: {
    id: "sanctuary",
    suit: "C",
    name: "Sanctuary",
    text: "Restore every stunned card on your side and protect all of your Numbered cards this round; your strongest one is Blessed. Draw 1 card.",
  },
  archives: {
    id: "archives",
    suit: "L",
    name: "The Archives",
    text: "Draw 1 card. Then look at the top 3 cards of the Draw Pile: keep 1, the rest go to the bottom.",
  },
  siege: {
    id: "siege",
    suit: "B",
    name: "Siege Volley",
    text: "Draw 1 card, then stun up to 3 enemy cards (Numbered or Royal).",
  },
};
