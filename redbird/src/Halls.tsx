// The Halls on the table: choosing one at the start of the term, the crest on
// each player's mat (tap it to read the power), and the Hall V peek.
import { motion } from "framer-motion";
import { useState } from "react";
import { HallCrest, TokenIcon } from "./art";
import { audio } from "./audio";
import { CardFace } from "./Card";
import { HALLS, type HallId, hallText } from "./engine/halls";
import { type Action, type GameState, canTake, powerReady, turnsOf } from "./engine/game";
import { seatColour, seatToken } from "./seats";

const known = (h: unknown): h is HallId => typeof h === "string" && h in HALLS;

/** Choosing a hall: three on offer, then a wait for the others. */
export function HallPick({ s, me, act }: { s: GameState; me: number; act: (a: Action) => void }) {
  const mine = s.players[me];
  const [sel, setSel] = useState<HallId | null>(null);
  const chosen = known(mine.hall) ? mine.hall : null;
  return (
    <motion.div className="scrim hall-pick" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <motion.div className="sheet hall-sheet" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 30 }}>
        {!chosen ? (
          <>
            <h3>Choose your hall</h3>
            <p className="hint">Your hall gives you one power for the whole term. Everyone sees it on your mat.</p>
            <div className="hall-opts">
              {(mine.offer ?? []).map((h) => (
                <button key={h} className={`hall-opt ${sel === h ? "on" : ""}`} style={{ ["--hc" as string]: HALLS[h].colour }} onClick={() => (audio.play("select"), setSel(h))}>
                  <HallCrest h={h} size={74} />
                  <span className="ho-name">{HALLS[h].name}</span>
                  <b className="ho-title">{HALLS[h].title}</b>
                  <span className="ho-text">{hallText(h)}</span>
                </button>
              ))}
            </div>
            <button className="btn primary big" disabled={!sel} onClick={() => sel && (audio.play("open"), act({ type: "hall", hall: sel }))}>
              {sel ? `Join ${HALLS[sel].name}` : "Pick one above"}
            </button>
          </>
        ) : (
          <>
            <h3>
              You joined {HALLS[chosen].name}: {HALLS[chosen].title}
            </h3>
            <div className="hall-chosen">
              <HallCrest h={chosen} size={90} />
              <p>{hallText(chosen)}</p>
            </div>
          </>
        )}
        <ul className="hall-wait">
          {s.players.map((p, i) => (
            <li key={i} style={{ ["--pc" as string]: seatColour(i) }}>
              <TokenIcon token={seatToken(i)} size={20} />
              <span>{i === me ? "You" : p.name}</span>
              <em>{p.hall ? "ready" : "choosing…"}</em>
            </li>
          ))}
        </ul>
      </motion.div>
    </motion.div>
  );
}

/** The crest on a player's mat. Tap it to read what it does. */
export function HallBadge({ s, p, onOpen, size = 26 }: { s: GameState; p: number; onOpen: (p: number) => void; size?: number }) {
  const h = s.players[p].hall;
  if (!s.rules?.halls || !known(h)) return null;
  const active = HALLS[h].active;
  const ready = active && powerReady(s, p) && (h !== "h3" || !s.players[p].seal);
  return (
    <button
      type="button"
      className={`hall-badge ${ready ? "ready" : ""}`}
      style={{ ["--hc" as string]: HALLS[h].colour }}
      aria-label={`${HALLS[h].name}: ${HALLS[h].title}`}
      onClick={(e) => {
        e.stopPropagation();
        audio.play("open");
        onOpen(p);
      }}
    >
      <HallCrest h={h} size={size} />
      <span className="hb-title">{HALLS[h].title}</span>
    </button>
  );
}

/** What a hall's power is, and where it stands. */
export function HallInfo({ s, p, me, onClose }: { s: GameState; p: number; me: number; onClose: () => void }) {
  const h = s.players[p].hall;
  if (!known(h)) return null;
  const pl = s.players[p];
  const wait = Math.max(0, (pl.ready ?? 0) - turnsOf(s, p));
  const status =
    h === "h3"
      ? pl.seal
        ? "The seal is on a group."
        : wait
          ? `A new seal is ready in ${wait} turn${wait === 1 ? "" : "s"}.`
          : "The seal is ready to place."
      : h === "h5" || h === "h7"
        ? wait
          ? `Ready again in ${wait} turn${wait === 1 ? "" : "s"}.`
          : "Ready."
        : null;
  return (
    <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: "none", transition: { duration: 0.12 } }} onClick={onClose}>
      <motion.div className="sheet small-sheet hall-info" initial={{ y: 20 }} animate={{ y: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3>{p === me ? "Your hall" : `${pl.name}'s hall`}</h3>
          <button className="x" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="hall-chosen">
          <HallCrest h={h} size={96} />
          <div>
            <div className="ho-name">{HALLS[h].name}</div>
            <b className="ho-title">{HALLS[h].title}</b>
            <p>{hallText(h)}</p>
            {status && <p className="hint">{status}</p>}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Hall V: the hand you heard about through the grapevine. */
export function PeekSheet({ s, me, onClose, act }: { s: GameState; me: number; onClose: () => void; act: (a: Action) => void }) {
  const t = s.players[me].peek?.target;
  if (t === undefined || t === null) return null;
  const hand = s.players[t].hand.filter((c) => s.deck[c]);
  const take = canTake(s, me);
  return (
    <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: "none", transition: { duration: 0.12 } }} onClick={onClose}>
      <motion.div className="sheet wide" initial={{ y: 30 }} animate={{ y: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3 style={{ color: seatColour(t) }}>
            <TokenIcon token={seatToken(t)} size={24} /> {s.players[t].name}'s hand
          </h3>
          <button className="x" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <p className="hint">{take ? "Tap one card to take it into your hand." : "Only you can see this, until the end of your turn."}</p>
        <div className="played-list">
          {hand.map((c) => (
            <div key={c} className="pl-item">
              {take ? (
                <button type="button" className="card pl-card tap take" onClick={() => (audio.play("select"), act({ type: "take", card: c }))} aria-label="Take this card">
                  <CardFace k={s.deck[c]} />
                </button>
              ) : (
                <div className="card pl-card">
                  <CardFace k={s.deck[c]} />
                </div>
              )}
            </div>
          ))}
          {!hand.length && <p className="hint">Their hand is empty.</p>}
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Is player p's view showing a peeked hand right now? */
export const peeking = (s: GameState, p: number) => {
  const pk = s.players[p]?.peek;
  return !!pk && pk.turn === turnsOf(s, p) && s.turn === p && s.players[pk.target]?.hand.some((c) => !!s.deck[c]);
};
