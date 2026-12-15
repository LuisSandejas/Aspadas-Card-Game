// Story data for "On The Periphery".
// The Periphery is an island realm at the edge of the Castorian empire. Its
// generals are drawn in homage to the peoples of the old Philippine islands:
// the datu and the dayang, the bagani and the babaylan. Every name, line and
// chapter here may be replaced with the canon tale; the game reads it all
// from this file.
import type { CommandId } from "../engine/generals";
import type { Level } from "../ai/ai";
import type { Suit } from "../engine/cards";

export interface PortraitSpec {
  skin: string;
  hair: string;
  headwear: "crown" | "hood" | "helm" | "circlet" | "cap" | "veil" | "tricorn" | "none" | "putong" | "salakot" | "sampaguita" | "knot";
  /** Gold ear ornaments, after the old plates. */
  earrings?: boolean;
  /** Pintados: tattoo lines at the neck and shoulders. */
  tattoo?: boolean;
  /** Gold kamagi chains at the throat. */
  gold?: boolean;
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
    name: "Kapitan Tomas Garza",
    title: "Keeper of the Bantayan",
    house: "The Watch of the Southern Shore",
    suit: "B",
    command: "siege",
    portrait: { skin: "#a8724c", hair: "#2a1d13", headwear: "putong", scar: true, earrings: true, robe: "#6b3a22", trim: "#c99a3e" },
    bio: "Thirty monsoons has he kept the stone watchtower above the sea, lighting the fire whenever sails were sighted. He trains his young warriors with a worn deck of baraha and a short temper.",
    lines: {
      intro: "So the lowlands send a child to hold my tower. Sit, then. Deal. Let us see what your elders taught you.",
      roundWin: ["Ha! The tower stands.", "Again, and slower this time."],
      roundLose: ["Hm. Not so poor a hand, young one.", "You shall pay for that."],
      win: "Back to the shore with you. Return when you have learned to count.",
      lose: "Well then. The tower is yours, anak. Do not make me rue the day.",
      pass: ["I shall hold here.", "Your move, young one."],
    },
  },
  rodrigo: {
    id: "rodrigo",
    name: "Bagani Kidlat",
    title: "Thunder of the Molave Wood",
    house: "The Clubs of the Black Forest",
    suit: "B",
    command: "felling",
    portrait: { skin: "#8d5b3c", hair: "#16100c", headwear: "putong", tattoo: true, earrings: true, longHair: true, robe: "#8e2a1e", trim: "#d8a84a" },
    bio: "A woodcutter who rose to be the red turbaned champion of the hill folk. His warriors bear clubs of hardwood, for steel, he says, is for those who can afford to miss.",
    lines: {
      intro: "The toll of the forest is paid in blood or in cards. I favour cards. They bleed less upon the mat.",
      roundWin: ["The molave falls!", "Another tree comes down."],
      roundLose: ["You swing well, for one born by the sea.", "The hardwood bends. It does not break."],
      win: "The forest keeps what it takes. Go home.",
      lose: "Ha! Take the road, then, and take my clubs with you. You shall have need of them.",
      pass: ["Let them come to the trees.", "Enough. I hold."],
    },
  },
  ysabel: {
    id: "ysabel",
    name: "Dayang Ysabel Masagana",
    title: "The Golden Lady of the Port",
    house: "The Coin Houses of Puerto Aureo",
    suit: "O",
    command: "tribute",
    portrait: { skin: "#c58e62", hair: "#1c1410", headwear: "knot", gold: true, earrings: true, longHair: true, robe: "#7a2a4a", trim: "#e3c06a" },
    bio: "Daughter of traders who sailed to Champa and back, she wears her fortune in gold chains about her throat. Every sword has its price, she says, and she has never once been wrong.",
    lines: {
      intro: "Dear one, wars are won in ledgers. Let me show you how costly you are.",
      roundWin: ["Bought and paid for.", "Gold never misses."],
      roundLose: ["A small outlay. Nothing more.", "How very costly."],
      win: "Charming. I shall send you my reckoning.",
      lose: "Well now! You are worth more than I weighed you. Shall we speak of terms?",
      pass: ["I never pay too much.", "The market shall come to me."],
    },
  },
  ines: {
    id: "ines",
    name: "Lakambini Ines Malaya",
    title: "Keeper of the Bamboo Scrolls",
    house: "The Learned of Sapiencia",
    suit: "L",
    command: "archives",
    portrait: { skin: "#b98258", hair: "#1e1a1f", headwear: "sampaguita", earrings: true, longHair: true, robe: "#22385e", trim: "#a7bfe6" },
    bio: "She has read every battle ever carved in the old script upon bamboo, and read each of them twice. She plays as though she has already read this one.",
    lines: {
      intro: "I have written down four hundred and six ways this ends. Let us see which tale you are.",
      roundWin: ["As it was written.", "A small note: you lost."],
      roundLose: ["Curious. A tale not yet set down.", "I shall have to write anew."],
      win: "Your defeat shall be filed beneath the word foreseen.",
      lose: "Remarkable. I shall need a new bundle of bamboo for you.",
      pass: ["The rest is already written.", "I yield the page."],
    },
  },
  anselmo: {
    id: "anselmo",
    name: "Apo Liwayway",
    title: "The Babaylan of the Mountain",
    house: "The Shrine upon Mount Makiling",
    suit: "C",
    command: "sanctuary",
    portrait: { skin: "#9a6544", hair: "#cfc6b8", headwear: "sampaguita", longHair: true, gold: true, robe: "#6e1a1c", trim: "#e6b45a" },
    bio: "Healer and priestess of the high shrine, she blesses the warriors before the battle and mends them after, and has kept faith with both the living and the ancestors.",
    lines: {
      intro: "Sit, child of the lowlands. The bowl does not mind who drinks from it. Only who spills.",
      roundWin: ["Blessed are the steadfast.", "The ancestors endure."],
      roundLose: ["A trial, and a fair one.", "I shall pray for my warriors."],
      win: "Go in peace. Return with a humbler heart.",
      lose: "The bowl passes to you. Carry it gently.",
      pass: ["I keep my vigil.", "We have done enough."],
    },
  },
  sombra: {
    id: "sombra",
    name: "Gobernador Valdemar Sombra",
    title: "The Pale Regent",
    house: "The Throne of Castoria",
    suit: "X",
    command: "seal",
    portrait: { skin: "#d8d2c8", hair: "#ece8df", headwear: "crown", longHair: true, robe: "#1d1a22", trim: "#c9a24a", eyes: "#b31d1d" },
    bio: "Regent of the far empire, who rules the islands from behind the walls of his stone city. He plays every hand as though the deck were his own, and perhaps it is.",
    lines: {
      intro: "So the islands send their champion. How quaint. Every card in that deck was printed beneath my seal.",
      roundWin: ["Kneel.", "The crown remembers."],
      roundLose: ["A spark. I have snuffed many.", "Insolence."],
      win: "The empire thanks you for your service. Guards.",
      lose: "Impossible. The cards. The cards were mine.",
      pass: ["I have no need to hurry.", "Go on. Amuse me."],
    },
  },
};

export interface Chapter {
  id: string;
  num: string;
  title: string;
  place: string;
  /** position on the campaign map, from 0 to 100 */
  x: number;
  y: number;
  foe: string;
  level: Level;
  /** Opponent bonus cards at the start (boss perk). */
  foeBonus?: number;
  intro: string[];
  outro: string;
  unlocks?: string;
}

export const CAMPAIGN: Chapter[] = [
  {
    id: "c1", num: "I", title: "Smoke upon the Shore", place: "Bantayan of Linde", x: 16, y: 74,
    foe: "garza", level: "recruit",
    unlocks: "siege",
    intro: [
      "Hear me, traveler. Here lies the Periphery, the ragged edge of the empire, where the maps run out of names and the islands begin.",
      "You come to the old stone watchtower with a borrowed banca, a sealed letter and a deck of fifty four cards.",
      "Kapitan Garza has kept this tower for thirty monsoons. He will not give it to you. You must take it.",
    ],
    outro: "Garza grunts, slides his cards across the mat and raises his spear in salute. The Watch of the Shore sails with you now.",
  },
  {
    id: "c2", num: "II", title: "The Toll of the Wood", place: "The Molave Wood", x: 34, y: 52,
    foe: "rodrigo", level: "veteran",
    intro: [
      "The only road north winds through the Molave Wood, and the Molave Wood belongs to Bagani Kidlat.",
      "His clubs have broken three hosts that sought to pass. His toll is simple: best him, or turn back.",
    ],
    outro: "Kidlat laughs until the trees shake. \u201cTake the road, little one. Take my warriors too.\u201d",
    unlocks: "felling",
  },
  {
    id: "c3", num: "III", title: "Gold Has No Banner", place: "Puerto Aureo", x: 58, y: 70,
    foe: "ysabel", level: "veteran",
    intro: [
      "Puerto Aureo glitters upon the bay, a city of junks and outriggers where loyalty is sold by the weight.",
      "The Dayang has hired half the swords of the islands. If you cannot outbid her, you must outplay her.",
    ],
    outro: "Ysabel seals a pact in golden ink. Her treasury and her hired swords are yours, for a fair price.",
    unlocks: "tribute",
  },
  {
    id: "c4", num: "IV", title: "Ink and Iron", place: "Sapiencia", x: 72, y: 40,
    foe: "ines", level: "veteran",
    intro: [
      "In the white city of Sapiencia, the Scroll House keeps every secret of the islands, even those of the Regent.",
      "Its Keeper opens the vaults to none who cannot surprise her. None have, in eleven years.",
    ],
    outro: "Ines closes her bundle of bamboo. \u201cNot yet written,\u201d she murmurs, and gives you the key to the vaults.",
    unlocks: "archives",
  },
  {
    id: "c5", num: "V", title: "The Last Vigil", place: "The Shrine of Makiling", x: 52, y: 22,
    foe: "anselmo", level: "warlord",
    intro: [
      "The mountain shrine guards the pass to the walled city. Its babaylan guards the shrine.",
      "Apo Liwayway bears you no hatred. She only believes the Regent's peace is kinder than your war.",
    ],
    outro: "The babaylan pours two cups of tuba and drinks one. \u201cThe pass is open. May the ancestors walk with you.\u201d",
    unlocks: "sanctuary",
  },
  {
    id: "c6", num: "VI", title: "The Pale Throne", place: "The Walled City", x: 82, y: 14,
    foe: "sombra", level: "warlord", foeBonus: 1,
    unlocks: "seal",
    intro: [
      "The bells of the walled city have not rung in ten years. Tonight they ring for you.",
      "In the hall of the throne the Pale Regent waits with a fresh deck, a crown that is not his, and one card more hidden in his sleeve.",
      "Win, and the Periphery shall no longer be the edge of anything.",
    ],
    outro: "The crown rolls across the stone floor. Without, for the first time in ten years, the bells ring for a new dawn over the islands.",
  },
];

export const PLAYER_PORTRAITS: PortraitSpec[] = [
  { skin: "#b07a4f", hair: "#1c1410", headwear: "putong", earrings: true, robe: "#8e2a1e", trim: "#d4a948" },
  { skin: "#c58e62", hair: "#1c1410", headwear: "knot", longHair: true, gold: true, robe: "#22385e", trim: "#d4a948" },
  { skin: "#8d5b3c", hair: "#16100c", headwear: "salakot", tattoo: true, robe: "#3d5a32", trim: "#d4a948" },
  { skin: "#d0a074", hair: "#2a1d13", headwear: "sampaguita", longHair: true, earrings: true, robe: "#6e4a10", trim: "#f3d78f" },
  { skin: "#9a6544", hair: "#2a1d13", headwear: "putong", tattoo: true, earrings: true, robe: "#2b2a33", trim: "#c9a24a" },
  { skin: "#b98258", hair: "#5a4a3c", headwear: "salakot", scar: true, robe: "#7b5333", trim: "#d4a948" },
];

export const RANKS = [
  { xp: 0, title: "Timawa" },
  { xp: 100, title: "Mandirigma" },
  { xp: 300, title: "Bagani" },
  { xp: 600, title: "Kapitan" },
  { xp: 1000, title: "Maharlika" },
  { xp: 1600, title: "Datu" },
  { xp: 2500, title: "Rajah" },
  { xp: 4000, title: "Lakan" },
];

export const TIPS = [
  "You keep your hand between rounds. To win a round with one card fewer than your foe is often a victory in disguise.",
  "Once you pass, you are done for the round. Yet a Joker may still drag a resting general back into the fire.",
  "An Ace gives your foe power now and gives you cards for later. Send them forth in rounds you mean to lose.",
  "A blessing of Copas doubles a card's power and shields it from Bastos and from Queens. Bless your mightiest.",
  "A Jack may raise any card from your discard pile, even an Ace your foe slipped into your camp.",
  "If your foe passes while ahead, you need only best them by one. Count before you commit.",
  "A tie is ruin for both. In war there is no sharing of the field.",
  "Oros may hire the top card of the Draw Pile, a sword that costs you nothing from your hand.",
  "A King may decree any suit. A King who decrees Bastos may stun even an enemy Royal.",
  "The Draw Pile is shared by all. Libros may bury the very card your foe was hoping for.",
];
