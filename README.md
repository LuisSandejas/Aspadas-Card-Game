# ASPADAS

*On the Periphery — a game of kings, coin & cards.*

ASPADAS is a two-to-four player strategy card game played with a Spanish-suited deck: **Oros** (coins), **Copas** (cups), **Libros** (books) and **Bastos** (clubs). It is set in the borderlands of Castoria. Each match is a best-of-three war of attrition in which **your hand is your whole army**: every card you spend to win a round is one you won't have in the next.

The whole game, with art, fonts, sound, AI and netcode, builds into **one self-contained HTML file**.

## Play

| Mode | What it is |
|---|---|
| **Campaign** | Six chapters across the map of Castoria, each against a named general with their own Command, voice lines and AI. Wins unlock new Commands. |
| **Skirmish** | Any general at any difficulty (Recruit / Veteran / Warlord), 1v1 or 2v2 with an AI ally, either ruleset. |
| **Daily Siege** | The same seeded deal for everyone each day. Win to keep your streak. |
| **Play with Friends** | Pass-and-play on one device (1v1, 2 friends vs 2 AI, or full 2v2), or an **online room** with a five-letter code. |
| **How to Play / Codex** | An illustrated primer, a training battle, every card, both rulebooks and the generals' bios. |

Progress (rank, XP, medals, unlocked Commands, daily streak) is saved in the browser.

**Controls:** tap a card to select it and tap again to deploy it (or press Enter). Press and hold, or right-click, any card to read it. The ☰ menu has sound settings and concede; the scroll icon opens the battle Chronicle.

## Rules (short version)

- Each general holds 10 cards. On your turn, **deploy** one card, use your general's once-per-match **Command**, or **pass**. Passing is permanent for the round.
- When everyone has passed, the side with the most power wins the round. **A tie is a loss for both.** Win two rounds to win the match.
- Numbered cards trigger their suit: Oros deploys another card or hires one from the Draw Pile; Copas blesses (protects and doubles); Libros studies the Draw Pile; Bastos stuns an enemy card to 1 power.
- Jack = Medic (recover from your discard), Queen = Officer (strike down an enemy card), King = Commander (trigger any suit), Ace = Spy (goes to the enemy's side; you draw 2), Joker = Scorched Earth (everyone must commit cards with no abilities).

The full rules for both rulesets are in the in-game Codex. Two rulesets ship:

- **War Council** (default): the tuned version. See [DESIGN.md](DESIGN.md) for what changed and the simulation data behind each change.
- **Tabletop Classic**: the original paper rules exactly as written in the design doc.

## Multiplayer

The host's browser runs the authoritative match. Every other player receives only their own redacted view of the game, encrypted end to end (ECDH P-256 → AES-GCM), so no client — and no relay — ever holds the opponents' hands. 2v2 tables can mix friends and AI generals.

The game picks a connection automatically:

1. **Inside Claude (artifact):** a private live room. Friends need to open the shared artifact with at least **Contributor/editor** access; view-only visitors can't send moves.
2. **Self-hosted:** `npm run build && npm start` serves the game together with a tiny WebSocket relay at `/ws` (default port 8080). Share the URL and a room code. To use a relay on another host, add `?relay=wss://your-host/ws` to the page URL.
3. **Fallback:** two tabs of the same browser can play each other (handy for testing).

## Develop

```bash
npm install
npm run dev        # Vite dev server (http://localhost:5173, card gallery at #gallery)
npm test           # rules-engine tests + 2p/4p fuzzing with card-conservation invariants
npm run sim -- --rules war --games 4000     # balance report (see DESIGN.md)
npm run build      # typecheck + single-file build → dist/index.html
npm start          # serve dist/ + multiplayer relay
```

Layout:

```
src/engine/   pure, deterministic rules engine (cards, rulesets, Commands, game state machine)
src/ai/       Recruit/Veteran heuristic AI + Warlord Monte-Carlo search (runs in a Web Worker)
src/game/     match controllers: local/AI/hot-seat host and remote guest
src/net/      transports (artifact room, WebSocket relay, BroadcastChannel), wire format, crypto, lobby
src/data/     story, generals, campaign, ranks, medals, profile storage
src/ui/       React + framer-motion UI, all-vector art, WebAudio sound and music
sim/          balance simulator, variant studies, AI tuner
server/       Node relay + static server
tests/        engine tests
```

## Story & art

- **Story placeholders.** All characters, chapter text and voice lines in `src/data/story.ts` are written to fit the design doc (two Castorian armies, Hispanic suit identities). They are placeholders, ready to be replaced with the canon of *On The Periphery*. The game reads everything from that one file.
- **Art.** All illustrations are hand-built vector SVG in an inked, woodcut/tarot style (`src/ui/art/`), with procedurally generated parchment. Nothing is pixel art, so everything stays crisp at any resolution.
- **Sound.** Every sound effect and the music are synthesised live with WebAudio. There are no audio files.

## Licences

Code © the project owner. Bundled fonts — Cinzel, Cinzel Decorative and EB Garamond — are used under the SIL Open Font License 1.1.
