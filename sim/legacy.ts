// The first paper draft of the rules, kept only as the baseline the balance
// studies in DESIGN.md compare against. It is not playable in the game.
import type { Ruleset } from "../src/engine/rules";

export const CLASSIC: Ruleset = {
  id: "classic",
  name: "Tabletop Classic",
  blurb: "The first paper draft.",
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

