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
  h1HandMax: 7,
  h1Plays: 3,
  /** Hall I and II: opening turns on which they draw nothing. */
  h1Skip: 0,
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
  h2From: 3,
  /** Hall III: turns before a broken seal can be placed again. */
  h3Recharge: 3,
  /** Hall IV: added to every charge you make (fees, Tutoring, Fines, Typhoons). */
  h4Add: 2,
  /** Hall V: turns between peeks. A peek takes one card and skips that turn's draw. */
  h5Every: 3,
  /** Hall VII: turns before the appeal token is ready again. */
  h7Recharge: 4,
  /** Hall VII: the token only answers charges (fees, fines, typhoons). */
  h7PayOnly: 1,
  /** Hall VII: the first turn on which the token is ready. */
  h7Start: 0,
  /** Hall IX: Typhoon amount (Fines and Tutoring charge everyone). */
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
  h1: { id: "h1", numeral: "I", name: "Hall I", title: "Early Riser", colour: "#e0262f", ink: "#fff", text: (t) => `Draw ${t.h1Draw} cards at the start of every turn instead of 2. Your hand holds ${t.h1HandMax}.` },
  h2: { id: "h2", numeral: "II", name: "Hall II", title: "Overachiever", colour: "#f39a35", ink: "#2b1600", text: (t) => `From your ${ord(t.h2From)} turn on, make ${t.h2Plays} plays a turn instead of 3. Your hand holds ${t.h2HandMax}.` },
  h3: { id: "h3", numeral: "III", name: "Hall III", title: "Warden's Seal", colour: "#2f9a55", ink: "#fff", active: true, text: (t) => `Place your seal on one of your groups (free; you may move it on your turn). It stops the next Waitlist Snipe, Add/Drop, Credit Transfer or Priority Enrolment aimed at that group, then breaks. A new seal is ready ${t.h3Recharge} turns later.` },
  h4: { id: "h4", numeral: "IV", name: "Hall IV", title: "Rent Hike", colour: "#8f5bdc", ink: "#fff", text: (t) => `Every charge you make costs ${t.h4Add} cr more: Office Hours, Private Tutoring, Library Fines and Typhoon Signals.` },
  h5: { id: "h5", numeral: "V", name: "Hall V", title: "Grapevine", colour: "#2f86d6", ink: "#fff", active: true, text: (t) => `At the start of your turn, instead of drawing 2, peek at a classmate's hand and take one card from it. Ready again every ${t.h5Every} turns.` },
  h6: { id: "h6", numeral: "VI", name: "Hall VI", title: "Bursary", colour: "#d6a21e", ink: "#2b1d00", text: () => `You pay half of any Office Hours or Private Tutoring charged to you, rounded up.` },
  h7: { id: "h7", numeral: "VII", name: "Hall VII", title: "Student Union", colour: "#1fa6a0", ink: "#fff", active: true, text: (t) => `Hold a free appeal token from the start: it cancels ${t.h7PayOnly ? "a charge against you (Office Hours, Tutoring, a Fine or a Typhoon)" : "a card played against you"}. Ready again ${t.h7Recharge} turns after you use it.` },
  h8: { id: "h8", numeral: "VIII", name: "Hall VIII", title: "High Table", colour: "#c2417a", ink: "#fff", text: () => `Whenever you complete a group, or take a completed one, nobody can take from it or swap into it until your next turn.` },
  h9: { id: "h9", numeral: "IX", name: "Hall IX", title: "Debt Collector", colour: "#37414f", ink: "#fff", text: (t) => `Your Library Fines and Private Tutoring charge every classmate, not just one. Your Typhoon Signals charge ${t.h9Typhoon} cr instead of 2.` },
};

function ord(n: number) {
  return n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;
}

export const hallText = (h: HallId) => HALLS[h].text(TUNE);
