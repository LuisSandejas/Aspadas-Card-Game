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
    name: "Tribute of Gold",
    text: "Hire two swords: send the top 2 cards of the Draw Pile into the field, powers and all.",
  },
  sanctuary: {
    id: "sanctuary",
    suit: "C",
    name: "Sanctuary",
    text: "Raise up every stunned card on your side and shield all your Numbered cards this round. The mightiest among them is Blessed. Draw 1 card.",
  },
  archives: {
    id: "archives",
    suit: "L",
    name: "The Old Scrolls",
    text: "Draw 1 card. Then read the top 3 cards of the Draw Pile: keep 1, and send the rest to the bottom.",
  },
  siege: {
    id: "siege",
    suit: "B",
    name: "Rain of Arrows",
    text: "Draw 1 card, then stun as many as 3 enemy cards, Numbered or Royal.",
  },
};
