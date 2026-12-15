# ASPADAS: design notes and balance

This document records how the War Council ruleset came out of the Tabletop Classic rules in the original draft (no longer playable in the game; kept in `sim/legacy.ts` as the baseline), and the simulation evidence for each change. The raw reports are in `docs/` (`sim-classic.txt`, `sim-war.txt`, `sim-variants.txt`). You can reproduce them with `npm run sim` and `npx tsx sim/variants.ts`.

## How it was measured

- **Engine.** `src/engine/game.ts` is a pure, seeded state machine, so millions of games can be simulated headless.
- **AI players.** Recruit and Veteran are heuristic players with tunable weights. Warlord is a determinized Monte-Carlo search (it samples the hidden cards, then plays out each candidate move with Veteran rollouts).
- **Metrics** (Veteran mirror unless stated):
  - **luck**: how often the player whose opening hand has more raw power wins. 50% would mean the deal doesn't matter; high means the deal decides the game.
  - **opener**: win rate of the player who moves first.
  - **3-round**: share of matches that go to a deciding third round (tension).
  - **close rounds**: share of rounds decided by 3 power or less.
  - **stalemate**: matches that end with neither side reaching two round wins.
  - **holder rate**: win rate of the player who was dealt a given card. This is a rough guide to card strength.

## Tabletop Classic: what the numbers said

| metric | Classic |
|---|---|
| luck (stronger deal wins) | **67.4%** |
| opener | 50.6% |
| 3-round matches | 40.9% |
| close rounds | 27.0% |
| stalemates | **9.0%** |

The written rules play, but two problems stood out:

1. **The deal decides too much.** The 1/2/4 power curve makes a hand full of 8–10s overwhelming. Two-thirds of games go to whoever was dealt more power.
2. **Hands run dry.** With no draws, about 9% of matches end with both players out of cards before anyone wins twice.

Suit strength was also uneven. Oros (forced extra deployment) lost games for its holder, at roughly 43% holder rate. Bastos had no answer to Royals. Copas was a weak, single-use shield.

## War Council: changes and why

| change | effect |
|---|---|
| Flatter power curve: 2/3/5 for the numbered tiers; J6, Q7, K8, A3 | luck 67 → 58, close rounds 27 → 40 |
| Draw 1 card at the start of rounds 2 and 3 | stalemates 9% → 2% |
| Muster: swap up to 2 cards before round 1 | softens bad deals; luck −1–2 points |
| Loser of a round opens the next | comeback lever; the 3-round share rises |
| **Generals' Commands**, once per match | adds a planning layer and identity for each general |
| Oros may **hire** the top card of the Draw Pile instead of spending from hand | Oros holder rate 43 → ~52 |
| Copas **Blesses**: protected *and* doubled | makes Copas a real tempo play and counter to Bastos |
| Bastos can stun Royals | a counter to the Officer and Commander |
| Joker: your foes commit 2 cards, you commit 1 | makes the Joker a real weapon rather than mutual destruction |
| Spy draws 2 | as written; it is the release valve for card economy |

**Final War Council:** luck **52.3%**, opener **52.4%**, 3-round matches **51.9%**, close rounds 29.0%, stalemates 3.3%. The deal still matters a little, which keeps the game exciting, but decisions now decide most games. Half of all matches go to a tense decider.

### Commands (Veteran mirror, n = 9,000)

| Command | win rate |
|---|---|
| Royal Tribute (Oros) | 50.5% |
| The Archives (Libros) | 52.1% |
| Sanctuary (Copas) | 47.5% |
| Siege Volley (Bastos) | 44.8% |

Siege was buffed twice: it now draws a card and stuns up to 3, including Royals. Its remaining shortfall is mostly an AI artefact, because the heuristic fires it early instead of holding it for a stacked enemy board. Human players who time it well should find it strong. A general with a Command beats one without about 73% of the time (The Archives, tested), so in War Council every general carries one.

### Things tried and rejected

- **Compensating the second player** (an extra card, skipping the opener's round-2 draw, an extra muster) overcorrected. The opener fell to 40–46%. With no compensation the opener edge is about 2 points, which was kept.
- **More aggressive AI passing** looked smart but lost games. The tuner found that the best AI rarely passes early, which is itself a design signal: in War Council, hand economy rewards *contesting* rounds over abandoning them.

## Design pillars

1. **Hand = army.** The fundamental decision is when to spend and when to concede a round, and every system (Spies, Medics, Joker conscription, draws) bends around that.
2. **Order matters.** Effects resolve in a strict queue (Oros → King → Bastos …), so sequencing a turn is a puzzle in itself.
3. **Readable at a glance.** Power totals per pile and per side, live seals, targeting glows, and a Chronicle of every action.
4. **Fair online.** Redacted views and E2E-encrypted state mean there is nothing to peek at in network traffic.

## Known limits

- The story text is placeholder lore written to fit the draft. Replace `src/data/story.ts` with the canon.
- AI difficulty gaps are modest between Recruit and Veteran, which share a brain with different noise. Warlord's search is the real step up.
