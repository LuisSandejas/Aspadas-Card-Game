// ─────────────────────────────────────────────────────────────────────────────
//  STORY DATA — placeholder lore for "On The Periphery".
//  Every name, line and chapter below is a stand-in written to fit the design
//  doc (two Castorian armies, Hispanic suit identities). Replace freely with
//  the canon characters: the game reads everything from this file.
// ─────────────────────────────────────────────────────────────────────────────
import type { CommandId } from "../engine/generals";
import type { Level } from "../ai/ai";
import type { Suit } from "../engine/cards";

export interface PortraitSpec {
  skin: string;
  hair: string;
  headwear: "crown" | "hood" | "helm" | "circlet" | "cap" | "veil" | "tricorn" | "none";
  beard?: boolean;
  longHair?: boolean;
  scar?: boolean;
  robe: string;
  trim: string;
  eyes?: string;
}

export interface General {
  id: string;
  name: string;
  title: string;
  house: string;
  suit: Suit | "X";
  command: CommandId;
  portrait: PortraitSpec;
  bio: string;
  lines: {
    intro: string;
    roundWin: string[];
    roundLose: string[];
    win: string;
    lose: string;
    pass: string[];
  };
}

export const GENERALS: Record<string, General> = {
  garza: {
    id: "garza",
    name: "Benigno Garza",
    title: "Captain of the Border Watch",
    house: "The Periphery Garrison",
    suit: "B",
    command: "siege",
    portrait: { skin: "#d9ab7e", hair: "#5b4a3c", headwear: "cap", beard: true, scar: true, robe: "#5a4a33", trim: "#9c7b4a" },
    bio: "Thirty winters guarding a border nobody in the capital remembers. He drills recruits with a deck of cards and a bad temper.",
    lines: {
      intro: "So the capital sends a child to hold my wall. Sit. Deal. Let's see what they taught you.",
      roundWin: ["Ha! The wall holds.", "Again, and slower this time."],
      roundLose: ["Hm. Not bad, pup.", "You'll pay for that one."],
      win: "Back to the barracks. Come find me when you've learned to count.",
      lose: "…Fine. The wall is yours, Commander. Don't make me regret it.",
      pass: ["I'll hold here.", "Your move, pup."],
    },
  },
  rodrigo: {
    id: "rodrigo",
    name: "Rodrigo Ferrán",
    title: "“El Leñador”, Marshal of the Clubs",
    house: "House Bastos of the Bosque Negro",
    suit: "B",
    command: "siege",
    portrait: { skin: "#c99467", hair: "#2e2018", headwear: "helm", beard: true, robe: "#3d5a32", trim: "#a38a4c" },
    bio: "A woodcutter who became a warlord. His men carry oak clubs because steel, he says, is for people who can afford to miss.",
    lines: {
      intro: "The forest toll is paid in blood or in cards. I prefer cards — they bleed less on the table.",
      roundWin: ["Timber!", "Another tree falls."],
      roundLose: ["You swing well, for a city-born.", "Grrh. The oak bends, it does not break."],
      win: "The forest keeps what it takes. Go home.",
      lose: "Hah! Take the road, then. And take my axes with you — you'll need them.",
      pass: ["Let them come to the trees.", "Enough. I hold."],
    },
  },
  ysabel: {
    id: "ysabel",
    name: "Ysabel de Marañón",
    title: "The Gilded Marquesa",
    house: "House Oros of Puerto Áureo",
    suit: "O",
    command: "tribute",
    portrait: { skin: "#f0cfaa", hair: "#9c4a22", headwear: "tricorn", longHair: true, robe: "#8a5a14", trim: "#e3c06a" },
    bio: "Merchant-princess of the golden port. Every soldier has a price, she insists, and she has never once been wrong.",
    lines: {
      intro: "Darling, wars are won in ledgers. Let me show you how expensive you are.",
      roundWin: ["Bought and paid for.", "Gold never misses."],
      roundLose: ["An investment. Nothing more.", "How… costly."],
      win: "Charming. I'll send you an invoice.",
      lose: "Well! You're worth more than I priced you. Shall we discuss terms?",
      pass: ["I never overpay.", "The market will come to me."],
    },
  },
  ines: {
    id: "ines",
    name: "Inés de la Torre",
    title: "Keeper of the Archive",
    house: "House Libros of Sapiencia",
    suit: "L",
    command: "archives",
    portrait: { skin: "#e2bb92", hair: "#1e1a1f", headwear: "circlet", longHair: true, robe: "#22385e", trim: "#a7bfe6" },
    bio: "She has read every battle ever fought in Castoria — twice. She plays as if she has already read this one.",
    lines: {
      intro: "I have catalogued four hundred and six ways this ends. Let us see which chapter you are.",
      roundWin: ["As foretold.", "Footnote: you lost."],
      roundLose: ["Interesting. An unrecorded variation.", "I shall have to revise."],
      win: "Your defeat will be indexed under ‘predictable’.",
      lose: "Remarkable. I will need a new shelf for you, Commander.",
      pass: ["The rest is already written.", "I yield the page."],
    },
  },
  anselmo: {
    id: "anselmo",
    name: "Fray Anselmo",
    title: "The Chalice-Bearer",
    house: "House Copas of San Cáliz",
    suit: "C",
    command: "sanctuary",
    portrait: { skin: "#d8a882", hair: "#cfc6b8", headwear: "hood", beard: true, robe: "#6e1a1c", trim: "#e6b45a" },
    bio: "Warrior-abbot of the cliff monastery. He blesses his knights before battle and buries them after, and has never lost his faith in either.",
    lines: {
      intro: "Kneel if you wish, Commander. The chalice does not mind who drinks — only who spills.",
      roundWin: ["Blessed are the steadfast.", "Faith endures."],
      roundLose: ["A trial, and a fair one.", "I will pray for my knights."],
      win: "Go in peace. Return in humility.",
      lose: "The chalice passes to you. Carry it gently.",
      pass: ["I keep vigil.", "We have done enough."],
    },
  },
  sombra: {
    id: "sombra",
    name: "Valdemar Sombra",
    title: "The Pale Regent",
    house: "The Throne of Castoria",
    suit: "X",
    command: "siege",
    portrait: { skin: "#d8d2c8", hair: "#ece8df", headwear: "crown", longHair: true, robe: "#1d1a22", trim: "#c9a24a", eyes: "#b31d1d" },
    bio: "Regent to a king nobody has seen in a decade. He plays every hand as if the deck belongs to him — and perhaps it does.",
    lines: {
      intro: "The Periphery sends its champion. How quaint. Every card in that deck was printed with my seal.",
      roundWin: ["Kneel.", "The crown remembers."],
      roundLose: ["A spark. I have snuffed many.", "…Insolent."],
      win: "Castoria thanks you for your service. Guards.",
      lose: "Impossible. The cards… the cards were mine…",
      pass: ["I have no need to hurry.", "Continue. Amuse me."],
    },
  },
};

export interface Chapter {
  id: string;
  num: string;
  title: string;
  place: string;
  /** position on the campaign map, 0–100 */
  x: number;
  y: number;
  foe: string;
  level: Level;
  rules: "war" | "classic";
  /** Opponent bonus cards at the start (boss perk). */
  foeBonus?: number;
  intro: string[];
  outro: string;
  unlocks?: string;
}

export const CAMPAIGN: Chapter[] = [
  {
    id: "c1", num: "I", title: "Smoke on the Border", place: "Watchtower of Linde", x: 16, y: 74,
    foe: "garza", level: "recruit", rules: "war",
    intro: [
      "The Periphery — the ragged edge of Castoria, where maps run out of names.",
      "You arrive at the old watchtower with a commission, a borrowed horse and a deck of fifty-four cards.",
      "Captain Garza has held this wall for thirty winters. He will not hand it to you. You will have to take it.",
    ],
    outro: "Garza grunts, slides his cards across the table and salutes. The Border Watch rides with you now.",
  },
  {
    id: "c2", num: "II", title: "The Woodsman's Toll", place: "Bosque Negro", x: 34, y: 52,
    foe: "rodrigo", level: "veteran", rules: "war",
    intro: [
      "The only road north runs through the Bosque Negro, and the Bosque Negro belongs to Rodrigo Ferrán.",
      "His clubs have broken three armies that tried to pass. His toll is simple: beat him, or turn back.",
    ],
    outro: "El Leñador laughs until the trees shake. ‘Take the road, Commander. Take my axes too.’",
    unlocks: "siege",
  },
  {
    id: "c3", num: "III", title: "Gold Has No Banner", place: "Puerto Áureo", x: 58, y: 70,
    foe: "ysabel", level: "veteran", rules: "war",
    intro: [
      "Puerto Áureo glitters on the bay — a city where loyalty is sold by the pound.",
      "The Marquesa has hired half the mercenaries in Castoria. If you can't outbid her, you'll have to outplay her.",
    ],
    outro: "Ysabel signs a contract in gold ink. Her treasury — and her mercenaries — are yours, for a reasonable fee.",
    unlocks: "tribute",
  },
  {
    id: "c4", num: "IV", title: "Ink and Iron", place: "The Archive of Sapiencia", x: 72, y: 40,
    foe: "ines", level: "veteran", rules: "war",
    intro: [
      "In the white city of Sapiencia, the Archive keeps every secret in Castoria — including the Regent's.",
      "Its Keeper will open the vaults to no one who cannot surprise her. No one has, in eleven years.",
    ],
    outro: "Inés closes her book. ‘Unrecorded,’ she murmurs, and hands you a key to the vaults.",
    unlocks: "archives",
  },
  {
    id: "c5", num: "V", title: "The Last Vigil", place: "Abbey of San Cáliz", x: 52, y: 22,
    foe: "anselmo", level: "warlord", rules: "war",
    intro: [
      "The cliff abbey guards the mountain pass to the capital. Its abbot guards the abbey.",
      "Fray Anselmo does not hate you. He simply believes the Regent's peace is better than your war.",
    ],
    outro: "The abbot pours two cups of wine and drinks one. ‘The pass is open. God help you on the other side.’",
    unlocks: "sanctuary",
  },
  {
    id: "c6", num: "VI", title: "The Pale Throne", place: "Castoria, the Capital", x: 82, y: 14,
    foe: "sombra", level: "warlord", rules: "war", foeBonus: 1,
    intro: [
      "The capital's bells have not rung in ten years. Tonight they ring for you.",
      "In the throne room the Pale Regent waits with a fresh deck, a crown that is not his, and an extra card up his sleeve.",
      "Win, and the Periphery is no longer the edge of anything.",
    ],
    outro: "The crown rolls across the marble. Outside, for the first time in ten years, the bells ring for a new dawn.",
  },
];

export const PLAYER_PORTRAITS: PortraitSpec[] = [
  { skin: "#e8c39b", hair: "#3b2618", headwear: "none", robe: "#5b1d1f", trim: "#d4a948" },
  { skin: "#c58e62", hair: "#1c1410", headwear: "none", longHair: true, robe: "#22385e", trim: "#d4a948" },
  { skin: "#8d5b3c", hair: "#16100c", headwear: "helm", robe: "#3d5a32", trim: "#d4a948" },
  { skin: "#f0d2b4", hair: "#b8753a", headwear: "circlet", longHair: true, robe: "#6e4a10", trim: "#f3d78f" },
  { skin: "#a8724c", hair: "#2a1d13", headwear: "hood", beard: true, robe: "#2b2a33", trim: "#c9a24a" },
  { skin: "#e2b48a", hair: "#7a7268", headwear: "cap", beard: true, scar: true, robe: "#7b5333", trim: "#d4a948" },
];

export const RANKS = [
  { xp: 0, title: "Recruit" },
  { xp: 100, title: "Sergeant" },
  { xp: 300, title: "Lieutenant" },
  { xp: 600, title: "Captain" },
  { xp: 1000, title: "Colonel" },
  { xp: 1600, title: "General" },
  { xp: 2500, title: "Marshal" },
  { xp: 4000, title: "Lord Protector" },
];

export const TIPS = [
  "You keep your hand between rounds. Winning a round with one card fewer than your foe is often a victory in disguise.",
  "Passing is permanent for the round — but a Joker can still drag a passed general back into the fire.",
  "Spies give your opponent power now and you cards for later. Plant them in rounds you mean to lose.",
  "A Copas Blessing doubles a card's power and makes it immune to Bastos and Officers. Bless your Knights.",
  "Medics recover from your discard pile — including Spies the enemy planted on your side.",
  "If your opponent passes ahead, you only need to beat them by one. Count before you commit.",
  "A tie is a loss for both. There are no ties in war.",
  "Oros can hire the top card of the Draw Pile — a free soldier that costs you nothing from your hand.",
  "Kings can decree any suit. A King decreeing Bastos can stun an enemy Royal.",
  "The Draw Pile is shared. Libros can bury the card your opponent was hoping for.",
];
