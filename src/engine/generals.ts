// Generals' Commands (War Council ruleset). Using a Command is your action for
// the turn; a spent Command comes back once its general has sent 7 more cards
// from hand (once a match, see commandRecharge in rules.ts). Story/characters
// for each general live in src/data/story.ts — this file is pure mechanics.
import type { Suit } from "./cards";

export type CommandId = "tribute" | "sanctuary" | "archives" | "siege" | "felling" | "seal";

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
    text: "Draw 1 card (2 if no more than one enemy card can be stunned), then stun as many as 3 enemy cards, Numbered or Royal.",
  },
  felling: {
    id: "felling",
    suit: "B",
    name: "Fell the Molave",
    text: "Draw 2 cards, then cut down one enemy card that bears no shield, Numbered or Royal, and send it to their discard.",
  },
  seal: {
    id: "seal",
    suit: "O",
    name: "The Regent's Seal",
    text: "Draw 1 card, then seize the mightiest enemy card that bears no shield and bring it over to your side, power and all.",
  },
};
