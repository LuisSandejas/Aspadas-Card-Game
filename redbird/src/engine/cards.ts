// ─────────────────────────────────────────────────────────────────────────────
//  RED BIRD DIARIES: the cards
//  Classic, 106: Credit 20 + Course 28 + Cross-listed 11 + Office Hours 13 + Action 34
//  No Mercy, 113: the same, without Distinction and Dean's List, with an extra
//  Exam Week Surge and the harsh cards: Priority Enrolment, Bursary Clawback,
//  Locker Raid and Study Pod.
// ─────────────────────────────────────────────────────────────────────────────

export type Colour = "brown" | "lightblue" | "pink" | "orange" | "black" | "palegreen" | "red" | "yellow" | "green" | "darkblue";
export const COLOURS: Colour[] = ["brown", "lightblue", "pink", "orange", "black", "palegreen", "red", "yellow", "green", "darkblue"];

export interface ColourInfo {
  name: string;
  short: string;
  need: number;
  /** Office Hours fee for 1, 2, 3… cards in the group. Its length is `need`. */
  ladder: number[];
  hex: string;
  ink: string;
  /** Distinction and Dean's List may sit on this colour. */
  honours: boolean;
}

export const COLOUR: Record<Colour, ColourInfo> = {
  brown: { name: "Humanities Common Core", short: "Humanities", need: 2, ladder: [1, 2], hex: "#8a5a3b", ink: "#fff", honours: true },
  lightblue: { name: "Language", short: "Language", need: 3, ladder: [1, 2, 3], hex: "#7cc6ec", ink: "#10324a", honours: true },
  pink: { name: "Social Science", short: "Social Sci", need: 3, ladder: [1, 2, 4], hex: "#e978b4", ink: "#3d0f27", honours: true },
  orange: { name: "Life Science", short: "Life Sci", need: 3, ladder: [1, 3, 5], hex: "#f39a35", ink: "#3d2205", honours: true },
  black: { name: "Science Labs", short: "Sci Labs", need: 4, ladder: [1, 2, 3, 4], hex: "#2b2d33", ink: "#fff", honours: false },
  palegreen: { name: "Research", short: "Research", need: 2, ladder: [1, 2], hex: "#b9dc8f", ink: "#1f3410", honours: false },
  red: { name: "Engineering", short: "Engineering", need: 3, ladder: [2, 3, 6], hex: "#d8342c", ink: "#fff", honours: true },
  yellow: { name: "Business", short: "Business", need: 3, ladder: [2, 4, 6], hex: "#f6cd2e", ink: "#3b2e00", honours: true },
  green: { name: "Mathematics", short: "Maths", need: 3, ladder: [2, 4, 7], hex: "#2f9a55", ink: "#fff", honours: true },
  darkblue: { name: "Artificial Intelligence", short: "AI", need: 2, ladder: [3, 8], hex: "#1f3f9a", ink: "#fff", honours: true },
};

export type Kind = "credit" | "course" | "cross" | "oh" | "action";
export type ActionId = "transfer" | "appeal" | "snipe" | "adddrop" | "fine" | "typhoon" | "allnighter" | "distinction" | "deans" | "surge" | "priority" | "clawback" | "raid" | "pod";
export type DeckMode = "classic" | "nomercy";

export interface CardDef {
  key: string;
  kind: Kind;
  name: string;
  /** Course code, as in the course catalogue. */
  code?: string;
  value: number;
  /** Copies in the classic deck. */
  copies: number;
  /** Copies in the No Mercy deck, when different. */
  nm?: number;
  /** Course: its one colour. Cross-listed and Office Hours: its two colours. */
  colours?: Colour[];
  /** Free Elective and Private Tutoring: any colour. */
  any?: boolean;
  action?: ActionId;
  flavour?: string;
}

const defs: CardDef[] = [];
const add = (d: CardDef) => defs.push(d);

// ── Credit (20) ──
add({ key: "CR1", kind: "credit", name: "Seminar", value: 1, copies: 6, flavour: "An hour of nodding along." });
add({ key: "CR2", kind: "credit", name: "Lab Session", value: 2, copies: 5, flavour: "Goggles on. Credits in." });
add({ key: "CR3", kind: "credit", name: "Core Course Credit", value: 3, copies: 3, flavour: "The backbone of the degree." });
add({ key: "CR4", kind: "credit", name: "Heavy Course Credit", value: 4, copies: 3, flavour: "Four credits, four all nighters." });
add({ key: "CR5", kind: "credit", name: "Summer Term", value: 5, copies: 2, flavour: "While everyone else is at the beach." });
add({ key: "CR10", kind: "credit", name: "Overload Semester", value: 10, copies: 1, flavour: "Seven courses. No regrets. Some regrets." });

// ── Course (28) ──
const course = (colour: Colour, list: [string, string][]) => {
  const v = { brown: 1, lightblue: 1, pink: 2, orange: 2, black: 2, palegreen: 2, red: 3, yellow: 3, green: 4, darkblue: 4 }[colour];
  list.forEach(([code, name], i) => add({ key: `C_${colour}_${i}`, kind: "course", code, name, value: v, copies: 1, colours: [colour] }));
};
course("brown", [["HUMA 1000", "Cultures and Values"], ["HUMA 2104", "Music of the World"]]);
course("lightblue", [["LANG 1002", "English for University Studies"], ["LANG 2030", "Technical Communication"], ["LANG 1120", "Putonghua I"]]);
course("pink", [["ECON 2103", "Principles of Microeconomics"], ["ECON 2113", "Principles of Macroeconomics"], ["SOSC 1980", "Introduction to Psychology"]]);
course("orange", [["LIFS 1901", "General Biology I"], ["LIFS 2040", "Cell Biology"], ["LIFS 2720", "Biochemistry I"]]);
course("black", [["PHYS 1001", "Physics Laboratory"], ["CHEM 1050", "Laboratory for General Chemistry I"], ["LIFS 1930", "General Biology Laboratory"], ["OCES 1001", "Ocean Science Laboratory"]]);
course("palegreen", [["UROP 1100", "Undergraduate Research Opportunities"], ["UROP 2100", "Summer Research Internship"]]);
course("red", [["COMP 2011", "Programming with C++"], ["COMP 2012", "OOP and Data Structures"], ["ELEC 1100", "Introduction to Electro-Robotics"]]);
course("yellow", [["ACCT 2010", "Principles of Accounting I"], ["FINA 3103", "Intermediate Investments"], ["MGMT 2110", "Organizational Behavior"]]);
course("green", [["MATH 2421", "Probability"], ["MATH 3033", "Real Analysis"], ["MATH 3121", "Abstract Algebra"]]);
course("darkblue", [["COMP 4211", "Machine Learning"], ["COMP 4471", "Deep Learning in Computer Vision"]]);

// ── Cross-listed (11) ──
add({ key: "X_ai_math", kind: "cross", code: "COMP 4331", name: "Data Mining", value: 4, copies: 1, colours: ["darkblue", "green"] });
add({ key: "X_math_labs", kind: "cross", code: "PHYS 3142", name: "Computational Physics", value: 4, copies: 1, colours: ["green", "black"] });
add({ key: "X_lang_labs", kind: "cross", code: "LANG 4030", name: "Scientific Writing", value: 4, copies: 1, colours: ["lightblue", "black"] });
add({ key: "X_res_labs", kind: "cross", code: "UROP 1000", name: "Lab Research Assistant", value: 2, copies: 1, colours: ["palegreen", "black"] });
add({ key: "X_lang_hum", kind: "cross", code: "HUMA 2410", name: "Chinese Literature", value: 1, copies: 1, colours: ["lightblue", "brown"] });
add({ key: "X_soc_life", kind: "cross", code: "SOSC 2770", name: "Health Psychology", value: 2, copies: 2, colours: ["pink", "orange"] });
add({ key: "X_eng_bus", kind: "cross", code: "FINA 4380", name: "FinTech", value: 3, copies: 2, colours: ["red", "yellow"] });
add({ key: "X_free", kind: "cross", name: "Free Elective", value: 0, copies: 2, any: true, flavour: "Anything counts." });

// ── Office Hours (13) ──
const oh = (key: string, a: Colour, b: Colour) => add({ key, kind: "oh", name: `Office Hours: ${COLOUR[a].short} / ${COLOUR[b].short}`, value: 1, copies: 2, colours: [a, b], flavour: "Your classmates pay for your help." });
oh("OH_hum_lang", "brown", "lightblue");
oh("OH_soc_life", "pink", "orange");
oh("OH_eng_bus", "red", "yellow");
oh("OH_ai_math", "darkblue", "green");
oh("OH_labs_res", "black", "palegreen");
add({ key: "OH_tutor", kind: "oh", name: "Private Tutoring", value: 3, copies: 3, any: true, flavour: "One-on-one rates apply." });

// ── Action (34) ──
const act = (key: ActionId, name: string, value: number, copies: number, flavour: string, nm?: number) => add({ key: `A_${key}`, kind: "action", action: key, name, value, copies, flavour, nm });
act("transfer", "Credit Transfer", 5, 2, "Their completed requirement now counts for you.");
act("appeal", "Academic Appeal", 4, 3, "Appeal approved. That never happened.");
act("snipe", "Waitlist Snipe", 3, 3, "Someone dropped. You got the seat.");
act("adddrop", "Add/Drop", 3, 3, "Swap one of your courses for one of theirs.");
act("fine", "Library Fine", 3, 3, "Overdue again? Pay 5 cr.");
act("typhoon", "Typhoon Signal No. 8", 2, 3, "Classes cancelled! Everyone pays 2 cr for the hotpot.");
act("allnighter", "All-Nighter at the Learning Commons", 1, 10, "Draw 2. Sleep is optional.");
act("distinction", "Distinction", 3, 3, "+3 cr Office Hours fee.", 0);
act("deans", "Dean's List", 4, 2, "+4 cr more. Needs a Distinction.", 0);
act("surge", "Exam Week Surge", 1, 2, "Everyone needs help. Double the fee.", 3);

// ── No Mercy only (12) ──
act("priority", "Priority Enrolment", 3, 0, "Final-year students register first. Even for your seat.", 3);
act("clawback", "Bursary Clawback", 3, 0, "The scholarship office would like a word.", 2);
act("raid", "Locker Raid", 3, 0, "Everything in the locker is fair game.", 2);
act("pod", "Study Pod", 2, 0, "Booked a pod at the Learning Commons. Fees just went up.", 4);

export const DEFS: Record<string, CardDef> = Object.fromEntries(defs.map((d) => [d.key, d]));
export const ALL_DEFS = defs;

export const copiesIn = (d: CardDef, mode: DeckMode) => (mode === "nomercy" && d.nm !== undefined ? d.nm : d.copies);

/** The full deck as keys, one per physical card (106 classic, 113 No Mercy). */
export function deckKeys(mode: DeckMode = "classic"): string[] {
  const out: string[] = [];
  for (const d of defs) for (let i = 0; i < copiesIn(d, mode); i++) out.push(d.key);
  return out;
}
export const deckSize = (mode: DeckMode) => deckKeys(mode).length;

export const isFree = (key: string) => key === "X_free";
export const isTutor = (key: string) => key === "OH_tutor";
/** Colours a course or cross-listed card may sit in. */
export function placeColours(key: string): Colour[] {
  const d = DEFS[key];
  if (d.any) return COLOURS.slice();
  return d.colours ?? [];
}
/** May this card go into a transcript as currency? */
export const bankable = (key: string) => {
  const k = DEFS[key].kind;
  return k === "credit" || k === "oh" || k === "action";
};
