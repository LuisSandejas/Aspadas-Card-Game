// ─────────────────────────────────────────────────────────────────────────────
//  RED BIRD DIARIES: the Halls
//  With Halls on, every player joins one of nine residence halls at the start
//  of the term. Each hall gives one lasting power. The numbers live in TUNE so
//  the balance simulation (redbird/sim/halls.ts) can adjust them in one place.
// ─────────────────────────────────────────────────────────────────────────────

export type HallId = "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "h7" | "h8" | "h9";
export const HALL_IDS: HallId[] = ["h1", "h2", "h3", "h4", "h5", "h6", "h7", "h8", "h9"];

/** Every number a hall uses. Tuned with the bot simulation. */
export const TUNE = {
  /** Hall I: cards drawn at the start of each turn, and the hand limit that comes with it. */
  h1Draw: 3,
  h1HandMax: 6,
  h1Plays: 3,
  /** Hall I and II: opening turns on which they draw nothing. */
  h1Skip: 2,
  h2Skip: 0,
  /** Hall I: cards to discard at the end of each turn (draw 3, keep the best). */
  h1Discard: 0,
  /** Hall II: plays a turn, and how many cards it draws at the start of a turn. */
  h2Plays: 4,
  h2Draw: 2,
  h2HandMax: 6,
  /** Hall II: the extra play may not enrol a course. */
  h2NoCourse: 0,
  /** Hall II: the first of your turns with the extra play. */
  h2From: 6,
  /** Hall III: turns before a broken seal can be placed again. */
  h3Recharge: 3,
  /** Hall IV: the first Office Hours each turn (without a Surge) charges this many times its fee. */
  h4Mult: 2,
  /** Hall IV: the most the hike adds to a fee. */
  h4Cap: 1,
  /** Hall V: turns between peeks; cards drawn when peeking. */
  h5Every: 2,
  h5Draw: 1,
  /** Hall V: draw only on every this-many-th peek. */
  h5DrawEvery: 3,
  /** Hall VI: taken off every charge against you. */
  h6Discount: 1,
  /** Hall VII: turns before the appeal token is ready again. */
  h7Recharge: 4,
  /** Hall VII: the token only answers charges (fees, fines, typhoons). */
  h7PayOnly: 1,
  /** Hall VII: the first turn on which the token is ready. */
  h7Start: 4,
  /** Hall VIII: cards drawn when one of your colours is completed for the first time. */
  h8Draw: 1,
  /** Hall IX: Library Fine and Typhoon amounts. */
  h9Fine: 6,
  h9Typhoon: 3,
};

export interface HallInfo {
  id: HallId;
  numeral: string;
  name: string;
  /** The power, in a few words. */
  title: string;
  /** The rule, in full. */
  text: (t: typeof TUNE) => string;
  colour: string;
  ink: string;
  /** Does the power need a button on the table? */
  active?: boolean;
}

export const HALLS: Record<HallId, HallInfo> = {
  h1: { id: "h1", numeral: "I", name: "Hall I", title: "Early Riser", colour: "#e0262f", ink: "#fff", text: (t) => `Draw ${t.h1Draw} cards at the start of your turn instead of 2. The catch: you sleep through your first ${t.h1Skip === 1 ? "turn" : `${t.h1Skip} turns`} and draw nothing then. Your hand holds ${t.h1HandMax}.` },
  h2: { id: "h2", numeral: "II", name: "Hall II", title: "Overachiever", colour: "#f39a35", ink: "#2b1600", text: (t) => `From your ${ord(t.h2From)} turn on, make ${t.h2Plays} plays a turn instead of 3. Your hand holds ${t.h2HandMax}.` },
  h3: { id: "h3", numeral: "III", name: "Hall III", title: "Warden's Seal", colour: "#2f9a55", ink: "#fff", active: true, text: (t) => `Place your seal on one of your groups (free; you may move it on your turn). It stops the next Waitlist Snipe, Add/Drop, Credit Transfer or Priority Enrolment aimed at that group, then breaks. A new seal is ready ${t.h3Recharge} turns later.` },
  h4: { id: "h4", numeral: "IV", name: "Hall IV", title: "Rent Hike", colour: "#8f5bdc", ink: "#fff", text: (t) => `The first Office Hours or Private Tutoring you charge each turn costs ${t.h4Cap} cr more (at most double). Never on top of an Exam Week Surge.` },
  h5: { id: "h5", numeral: "V", name: "Hall V", title: "Grapevine", colour: "#2f86d6", ink: "#fff", active: true, text: (t) => `Once every ${t.h5Every} turns, peek at one classmate's hand. It does not use a play.${t.h5Draw ? ` Every ${ord(t.h5DrawEvery)} peek also draws you ${t.h5Draw} card${t.h5Draw === 1 ? "" : "s"}.` : ""}` },
  h6: { id: "h6", numeral: "VI", name: "Hall VI", title: "Bursary", colour: "#d6a21e", ink: "#2b1d00", text: (t) => `Every charge against you is ${t.h6Discount} cr lower: Office Hours, Private Tutoring, Library Fines and Typhoons.` },
  h7: { id: "h7", numeral: "VII", name: "Hall VII", title: "Student Union", colour: "#1fa6a0", ink: "#fff", active: true, text: (t) => `From your ${ord(t.h7Start)} turn, hold a free appeal token: it cancels ${t.h7PayOnly ? "a charge against you (Office Hours, Tutoring, a Fine or a Typhoon)" : "a card played against you"}. Ready again ${t.h7Recharge} turns after you use it.` },
  h8: { id: "h8", numeral: "VIII", name: "Hall VIII", title: "High Table", colour: "#c2417a", ink: "#fff", text: (t) => `The first time you complete a group in each colour, draw ${t.h8Draw} card${t.h8Draw === 1 ? "" : "s"}.` },
  h9: { id: "h9", numeral: "IX", name: "Hall IX", title: "Debt Collector", colour: "#37414f", ink: "#fff", text: (t) => `Your Library Fines charge ${t.h9Fine} cr instead of 5, and your Typhoon Signals ${t.h9Typhoon} cr instead of 2.` },
};

function ord(n: number) {
  return n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;
}

export const hallText = (h: HallId) => HALLS[h].text(TUNE);
