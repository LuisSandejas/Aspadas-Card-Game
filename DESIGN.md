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
| **Generals' Commands**, coming back once after 7 more cards from hand | adds a planning layer and identity for each general, and a reason to keep fighting |
| Oros may **hire** the top card of the Draw Pile instead of spending from hand | Oros holder rate 43 → ~52 |
| Copas **Blesses**: protected *and* doubled | makes Copas a real tempo play and counter to Bastos |
| Bastos can stun Royals | a counter to the Officer and Commander |
| Joker: your foes commit 2 cards, you commit 1 | makes the Joker a real weapon rather than mutual destruction |
| Spy draws 2 | as written; it is the release valve for card economy |
| **One Espiya per general each round** | ends the "throw every spy in round 1" line (see below) |

**Final War Council:** luck **52.3%**, opener **52.4%**, 3-round matches **51.9%**, close rounds 29.0%, stalemates 3.3%. The deal still matters a little, which keeps the game exciting, but decisions now decide most games. Half of all matches go to a tense decider.

### Commands (Veteran against Veteran, each Command against the other five, n = 3,000; `npx tsx sim/commands.ts`)

| Command | general | win rate |
|---|---|---|
| Tribute of Gold (Oros) | Dayang Ysabel | 49.1% |
| The Old Scrolls (Libros) | Lakambini Ines | 52.0% |
| Sanctuary (Copas) | Apo Liwayway | 46.1% |
| Rain of Arrows (Bastos) | Kapitan Garza | 45.9% |
| Fell the Molave (Bastos) | Bagani Kidlat | 56.8% |
| The Regent's Seal (Oros) | Gobernador Sombra | 49.2% |

Kidlat and Sombra once shared Rain of Arrows with Garza, so half the generals played alike. Each now has a Command of their own. Fell the Molave was first "draw 1, cut down 1" (43%), then "draw 1, cut down 2" (43%), and only "draw 2, cut down 1" brought it level: in this game a card in hand is worth more than a blow struck. The AI now also holds the Commands that only bend the present battle (Rain of Arrows, Fell the Molave, the Seal) for the deciding rounds instead of firing them in round 1.

Siege was buffed twice: it now draws a card and stuns up to 3, including Royals. Its remaining shortfall is mostly an AI artefact, because the heuristic fires it early instead of holding it for a stacked enemy board. Human players who time it well should find it strong. A general with a Command beats one without about 73% of the time (The Archives, tested), so in War Council every general carries one.

### Command recharge (`npx tsx sim/recharge.ts 3000 0,7` and `… 800 0,7 4` for 2v2)

A spent Command now comes back once its general has sent 7 more cards from hand into the field (cards played on a turn or through Oros; hires and Joker conscripts do not count). The count carries across rounds. Each Command may come back **once**, so a general gives it at most twice a match. The same rule holds in 2v2: every general counts their own cards.

| rule (2 players, n = 3,000 per Command) | spread of Command win rates | Commands per general |
|---|---|---|
| once a match (as it was) | 45.9% to 56.8% | 1.00 |
| recharge 7, without end | 28.3% to 74.5% | 2.3 to 3.4 |
| recharge 14, without end | 33.4% to 64.9% | 1.3 to 1.9 |
| recharge 7, once | 39.8% to 58.9% | 2.00 |
| **recharge 7, once, and Rain of Arrows draws 2 when it has at most one target** | **43.6% to 55.3%** | 2.00 |

Without a cap the Commands that draw cards (The Old Scrolls, Fell the Molave) became engines and won three games in four; raising the number did not help, because what matters is how many extra Commands a match holds, not when they come. Capping it at one return keeps the old balance and still pays a general for spending cards. Rain of Arrows lost the most from a second use (it often fires into an empty field), so it now draws an extra card when at most one enemy card stands open to it. Final numbers with recharge, 2 players: Tribute 45.5%, Sanctuary 43.6%, Old Scrolls 55.3%, Rain of Arrows 52.4%, Fell the Molave 54.9%, Seal 48.3%. In 2v2 (n = 800): 47.0 / 43.1 / 53.3 / 48.9 / 60.1 / 49.9; Fell the Molave runs a little strong there, as it already did with one use (56.4%). The AI holds a Command less tightly while it can still come back.

### The Espiya dump

Players found a line: send every Espiya in round 1, give that round away, and win rounds 2 and 3 on a fatter hand. `sim/spies.ts` plays that line against the Veteran (4,000 deals, same deals both ways):

| rule | holder of 2+ Espiyas, normal play | same holder, dumping | overall luck |
|---|---|---|---|
| as it stood | 65.2% | 60.7% | 52.6% |
| **one Espiya per round** | **55.9%** | **50.3%** | 55.0% |
| hand limit of 10 at round's end | 65.2% | 49.3% | |
| Espiya draws only 1 | 46.6% | 39.5% | |

A hand of spies was simply too strong, dumped or not. One Espiya a round brings it back near even while keeping spies worth holding. The hand limit stopped the dump but left spies just as strong, and drawing 1 made them dead cards. Stalemates also fell from 3.1% to 1.8%.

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
