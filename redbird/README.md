# Red Bird Diaries

A campus card game of credits, courses and cunning for 2 to 5 players. Bank
credits, build course groups, charge Office Hours, snipe a classmate's seat,
and be the first to complete three groups of different colours.

## Play

- **Play with Friends**: create a room and share the link or the five letter
  code. The host can fill empty seats with bots and starts the term. A refresh
  (yours or the host's) picks the game up where it was.
- **Play against Bots**: one to four bot classmates, on your own device. The
  game is saved, so you can resume it from the menu.

Both modes have two settings, chosen in the menu or by the host in the lobby:

- **Deck**: Classic, or **No Mercy**, which adds Priority Enrolment, Bursary
  Clawback, Locker Raid and Study Pods, a third Exam Week Surge, debt chips
  for charges you cannot cover, and a one Free Elective per group limit.
- **Halls**: each player joins one of nine halls at the start, each with its
  own power. Tap a crest on a mat to read it.

## Develop

```
npm run dev:redbird     # http://localhost:5174/redbird/
npm run test:redbird    # rules tests, bot games and fuzzing
npm run build:redbird   # dist-redbird/
```

- `src/engine/` holds the rules: a pure state machine that checks every move.
  Every player sees only `viewFor(state, seat)`.
- `src/bot.ts` is the bot classmate.
- `src/room.ts` runs rooms: the host's browser holds the game and sends each
  friend their own sealed view.
- `src/engine/halls.ts` holds the nine Hall powers and their tuning numbers.
  `npx tsx redbird/sim/halls.ts 2000 classic all` plays bot games to check
  their balance.
- `src/net.ts` is the link between browsers: Supabase Realtime with reconnects,
  plus a BroadcastChannel for tabs on one machine (`?net=local` uses only the
  latter).
- `src/art.tsx` draws every icon, the card back and the tokens as SVG.

## Credits

Sound effects by Kenney (kenney.nl), CC0.
Fonts: Barlow and Barlow Condensed, SIL Open Font License 1.1.

A fan-made game. Not affiliated with any university. Course codes and
titles are used to name cards and may not match the current catalogue.
