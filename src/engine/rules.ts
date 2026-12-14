// ─────────────────────────────────────────────────────────────────────────────
//  Rulesets. "classic" is the tabletop rules exactly as written in the design
//  doc. "war" is the tuned digital ruleset; every change is justified in
//  DESIGN.md with numbers from the balance simulator (npm run sim).
// ─────────────────────────────────────────────────────────────────────────────
import type { Card } from "./cards";
import { kindOf, tierOf } from "./cards";

export interface Ruleset {
  id: string;
  name: string;
  blurb: string;
  handSize: number;
  /** Cards each general may send to the bottom of the deck and redraw before round 1. */
  muster: number;
  /** Cards drawn by every player at the start of rounds 2 and 3. */
  roundDraw: number;
  /** Power per card group. */
  power: { t1: number; t2: number; t3: number; J: number; Q: number; K: number; A: number; X: number };
  /** Oros: is the extra deployment optional? (Classic: you must deploy.) */
  orosOptional: boolean;
  /** Libros: look at N, keep 1. */
  librosLook: number;
  /** Ace (Spy): cards drawn. */
  spyDraw: number;
  /** Who opens rounds 2 and 3: "coin" (as written), "loser" of the last round, or "alternate". */
  opener: "coin" | "loser" | "alternate";
  /** Generals and their once-per-match Commands. */
  commands: boolean;
  maxRounds: number;
  /** Oros may instead "hire a mercenary": deploy the top card of the Draw Pile. */
  orosHire: boolean;
  /** Extra power a protected (Copas-blessed) card gains. */
  copasBonus: number;
  /** Copas "Blessing": the protected card's power is doubled (Sanctuary protects without blessing). */
  copasBless: boolean;
  /** Bastos may also stun Royals (Jack/Queen/King). */
  bastosRoyals: boolean;
  /** Cards the Joker's own player must commit (others commit 2). */
  jokerSelf: number;
  /** Extra cards dealt to the side that does NOT open round 1 (first-move compensation). */
  secondBonus: number;
  /** Extra Muster redraws for the side that does NOT open round 1. */
  secondMuster: number;
  /** The side that opened round 1 skips the round-2 draw (first-move compensation). */
  openerSkipsDraw: boolean | "ifWon";
  /** Round draw goes only to the side that lost the previous round (both on a tie). */
  drawLoserOnly: boolean;
}

export const CLASSIC: Ruleset = {
  id: "classic",
  name: "Tabletop Classic",
  blurb: "The rules exactly as played around Castorian campfires. No generals, no muster.",
  handSize: 10,
  muster: 0,
  roundDraw: 0,
  power: { t1: 1, t2: 2, t3: 4, J: 6, Q: 8, K: 10, A: 5, X: 0 },
  orosOptional: false,
  librosLook: 2,
  spyDraw: 2,
  opener: "coin",
  commands: false,
  maxRounds: 3,
  orosHire: false,
  copasBonus: 0,
  copasBless: false,
  bastosRoyals: false,
  jokerSelf: 2,
  secondBonus: 0,
  secondMuster: 0,
  openerSkipsDraw: false,
  drawLoserOnly: false,
};

// The tuned ruleset — values chosen from simulator sweeps (see DESIGN.md).
export const WAR: Ruleset = {
  id: "war",
  name: "War Council",
  blurb: "The tuned digital ruleset: generals with Commands, a 2-card Muster, a fresh draw each round and a flatter power curve that rewards tactics over lucky deals.",
  handSize: 10,
  muster: 2,
  roundDraw: 1,
  power: { t1: 2, t2: 3, t3: 5, J: 6, Q: 7, K: 8, A: 3, X: 0 },
  orosOptional: true,
  librosLook: 2,
  spyDraw: 2,
  opener: "loser",
  commands: true,
  maxRounds: 3,
  orosHire: true,
  copasBonus: 0,
  copasBless: true,
  bastosRoyals: true,
  jokerSelf: 1,
  secondBonus: 0,
  secondMuster: 0,
  openerSkipsDraw: false,
  drawLoserOnly: false,
};

export const RULESETS: Record<string, Ruleset> = { classic: CLASSIC, war: WAR };

export function basePower(c: Card, r: Ruleset): number {
  switch (kindOf(c)) {
    case "numbered": {
      const t = tierOf(c);
      return t === 1 ? r.power.t1 : t === 2 ? r.power.t2 : r.power.t3;
    }
    case "ace": return r.power.A;
    case "joker": return r.power.X;
    case "royal": return r.power[c.rank as "J" | "Q" | "K"];
  }
}
