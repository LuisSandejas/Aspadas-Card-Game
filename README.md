# ASPADAS

*On the Periphery: a tale of datus, coin and cards.*

ASPADAS is a two-to-four player strategy card game played with a Spanish-suited deck: **Oros** (coins), **Copas** (cups), **Libros** (books) and **Bastos** (clubs). It is set upon the Periphery, an island realm at the edge of the Castorian empire, and its people and art are an homage to the peoples of the old Philippine islands. Each match is a best-of-three war of attrition in which **your hand is your whole army**: every card you spend to win a round is one you won't have in the next.

The whole game, with art, fonts, sound, AI and netcode, builds into **one self-contained HTML file**, or into a small folder of files for the web (see [docs/DEPLOY.md](docs/DEPLOY.md)).

## Play

| Mode | What it is |
|---|---|
| **The Tale** | Six chapters across the islands of the Periphery, each against a named general with their own Command, voice lines and AI. Wins unlock new Commands. |
| **Skirmish** | Any general at any difficulty (Recruit / Veteran / Warlord), 1v1 or 2v2 with an AI ally. |
| **Siege of the Day** | The same seeded deal for everyone each day. Win to keep your streak. |
| **Play with Companions** | Pass-and-play on one device (1v1, 2 friends vs 2 AI, or full 2v2), or a table **from afar** with a five-letter code. |
| **How to Play / Codex** | An illustrated primer, a training battle, every card, the rules and the generals' bios. |

Progress (rank, XP, medals, unlocked Commands, daily streak) is saved in the browser.

**Controls:** tap a card to select it and tap again to deploy it (or press Enter). Press and hold, or right-click, any card to read it. The ☰ menu has sound settings and concede; the scroll icon opens the battle Chronicle.

## Rules (short version)

- Each general holds 10 cards. On your turn, **deploy** one card, use your general's **Command**, or **pass**. A spent Command comes back once you have sent 7 more cards from hand (once a match). Passing is permanent for the round.
- When everyone has passed, the side with the most power wins the round. **A tie is a loss for both.** Win two rounds to win the match.
- Numbered cards trigger their suit: Oros deploys another card or hires one from the Draw Pile; Copas blesses (protects and doubles); Libros studies the Draw Pile; Bastos stuns an enemy card to 1 power.
- Jack = Babaylan (raise a card from your discard), Queen = Dayang (strike down an enemy card), King = Datu (call forth any suit), Ace = Espiya (goes to the enemy's side; you draw 2; only one per general each round), Joker = Sunog (everyone must commit cards with no abilities).

The full rules are in the in-game Codex. The game plays one ruleset, the **War Council**, tuned from the original paper rules by simulation; see [DESIGN.md](DESIGN.md) for what changed and why. The paper rules survive only in `sim/legacy.ts`, as the baseline the simulator measures against.

## Card sets

Two decks of art ship, chosen under Settings:

- **Kapuluan** (default): timawa, mamamana, bagani, babaylan, dayang, datu, espiya and sunog, drawn as hand coloured engravings after the Boxer Codex (c. 1590): putong head cloths, bahag, the kalasag shield, the kampilan, gold kamagi chains, pintados tattoos, the salakot and the bahay kubo.
- **Castoria**: the knights, officers and commanders of the mainland crown.

## Multiplayer

The host's browser runs the authoritative match. Every other player receives only their own redacted view of the game, encrypted end to end (ECDH P-256 → AES-GCM), so no client, and no relay, ever holds the opponents' hands. 2v2 tables can mix friends and AI generals.

The game picks a connection automatically:

1. **Live room of the hosting page,** when the page that hosts the game offers one.
2. **Supabase Realtime** (the same project B-Side uses). Settings are in `src/net/config.ts`; only the publishable key is used. Override with `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`.
3. **Self-hosted relay:** `npm run build && npm start` serves the game together with a tiny WebSocket relay at `/ws` (default port 8080). Share the URL and a room code. To use a relay on another host, add `?relay=wss://your-host/ws` to the page URL.
4. **Fallback:** two tabs of the same browser can play each other (handy for testing).

## Develop

```bash
npm install
npm run dev        # Vite dev server (http://localhost:5173, card gallery at #gallery)
npm test           # rules-engine tests + 2p/4p fuzzing with card-conservation invariants
npm run sim -- --rules war --games 4000     # balance report (see DESIGN.md)
npm run build      # typecheck + single-file build → dist/index.html
npm run build:web  # typecheck + web build for the shared site → dist-web/ (served at /aspadas/)
npm run check:text # no dashes in any player facing words
npm start          # serve dist/ + multiplayer relay
```

Layout:

```
src/engine/   pure, deterministic rules engine (cards, rulesets, Commands, game state machine)
src/ai/       Recruit/Veteran heuristic AI + Warlord Monte-Carlo search (runs in a Web Worker)
src/game/     match controllers: local/AI/hot-seat host and remote guest
src/net/      transports (live room, Supabase, WebSocket relay, BroadcastChannel), wire format, crypto, lobby
src/data/     story, generals, campaign, ranks, medals, profile storage
src/ui/       React + framer-motion UI, vector art, a hand-inked map of the isles (art/Atlas.tsx), recorded music and sound (audio.ts)
sim/          balance simulator, variant studies, AI tuner
server/       Node relay + static server
portal/       the split loading page that leads to Aspadas or B-Side
tests/        engine tests
```

## Story & art

- **Story.** All characters, chapter text and voice lines live in `src/data/story.ts`, ready to be replaced with the canon of *On The Periphery*. The generals are an homage to the islands: a kapitan of the watchtower, a bagani of the hill folk, a dayang of the port, a keeper of the bamboo scrolls, a babaylan of the mountain shrine, and the Pale Regent of the empire. All in game text is written in an old, storyteller's tongue, with no dashes.
- **Art.** All illustrations are vector SVG in the manner of hand coloured engravings (`src/ui/art/`), with procedurally generated parchment. Nothing is pixel art, so everything stays crisp at any size.
- **Sound.** Recorded music, chosen per scene (the menu, the map, battle, the last chapter), fades in and out with a rest of silence between pieces, and victory and defeat each have their own short theme. Card, coin, cloth and blade sounds are real recordings with small variations in pitch so no two plays sound the same. Files live in `public/audio/`.
- **The map.** The isles are drawn in the manner of an old fantasy atlas: inked coastlines with water lines, hatched mountains, round tree forests, rivers, roads, a compass and red and black lettering. It is drawn once from a seed and kept as a picture for speed.

## Licences

Code © the project owner. Bundled fonts (IM Fell English, IM Fell English SC, Uncial Antiqua, Almendra, Almendra SC and EB Garamond) are used under the SIL Open Font License 1.1.

Music by Kevin MacLeod (incompetech.com): Teller of the Tales, Midnight Tale, Morning, Lord of the Land, Pippin the Hunchback, Angevin B, Tempting Secrets, Heroic Age and Dark Times. Licensed under Creative Commons Attribution 4.0 (creativecommons.org/licenses/by/4.0). Sound effects by Kenney (kenney.nl), CC0.
