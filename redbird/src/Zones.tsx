// Everyone's side of the table: course groups as stacked cards, the bank as
// a pile of notes, and the cards played lately.
import { motion } from "framer-motion";
import { DebtChip, TokenIcon } from "./art";
import { Card, CardFace } from "./Card";
import { COLOUR, DEFS } from "./engine/cards";
import { type GameEvent, type GameState, type Group, completedColours, fee, guarded, isComplete, validCount, valueOf } from "./engine/game";
import { seatColour, seatToken } from "./seats";
import { HallBadge } from "./Halls";

export type Size = "mine" | "table" | "mini";

export function Stars({ n }: { n: number }) {
  return (
    <span className="stars" aria-label={`${n} of 3 requirements complete`}>
      {[0, 1, 2].map((i) => (
        <i key={i} className={i < n ? "on" : ""} />
      ))}
    </span>
  );
}

/** A course group, its cards stacked so every title shows. `still`: a copy shown in a
 *  sheet or modal, which must not borrow the table cards' identity (or the table's
 *  cards would hide behind it). */
export function GroupView({
  s,
  g,
  size = "table",
  onCard,
  pickable,
  still = false,
  sealed = false,
}: {
  s: GameState;
  g: Group;
  size?: Size;
  onCard?: (id: string) => void;
  pickable?: (id: string) => boolean;
  still?: boolean;
  sealed?: boolean;
}) {
  const info = COLOUR[g.colour];
  const done = isComplete(s, g);
  const owner = g.guard === undefined ? -1 : s.players.findIndex((pl) => pl.groups.some((x) => x.id === g.id));
  const guard = owner >= 0 && guarded(s, owner, g);
  const cards = [...g.cards, ...(g.distinction ? [g.distinction] : []), ...(g.deans ? [g.deans] : []), ...(g.pod ? [g.pod] : [])];
  return (
    <div className={`group z-${size} ${done ? "done" : ""} ${sealed ? "sealed" : ""} ${guard ? "guarded" : ""}`} style={{ ["--c" as string]: info.hex, ["--n" as string]: cards.length }}>
      <div className="g-head">
        <span className="g-name">{info.short}</span>
        <span className="g-count">
          {validCount(s, g)}/{info.need}
        </span>
        <span className="g-fee">{fee(s, g)} cr</span>
      </div>
      <div className="cascade">
        {cards.map((c, i) => {
          const can = onCard && (!pickable || pickable(c));
          return (
            <div key={c} className="cc" style={{ ["--i" as string]: i }}>
              <Card id={still ? undefined : c} layout={!still} k={s.deck[c]} as={g.colour} className={i >= g.cards.length ? "honour" : ""} onClick={can ? () => onCard!(c) : undefined} dim={!!pickable && !pickable(c)} />
            </div>
          );
        })}
      </div>
      {done && <div className="g-done">Complete</div>}
      {guard && <div className="g-guard">Guarded</div>}
      {sealed && (
        <div className="g-seal" aria-label="Warden's Seal">
          <span />
        </div>
      )}
    </div>
  );
}

/** The bank: banked cards fanned like a pile of notes, with the total on top. */
export function BankStack({ s, p, size = "table", onOpen }: { s: GameState; p: number; size?: Size; onOpen?: () => void }) {
  const t = s.players[p].transcript;
  const total = t.reduce((a, c) => a + valueOf(s, c), 0);
  const shown = [...t].sort((a, b) => valueOf(s, b) - valueOf(s, a)).slice(0, 12);
  return (
    <button className={`bank z-${size}`} onClick={onOpen} disabled={!onOpen}>
      <div className="bank-head">
        <span>Bank</span>
        <b>{total} cr</b>
      </div>
      <div className="bank-fan" style={{ ["--n" as string]: Math.max(1, shown.length) }}>
        {shown.map((c, i) => (
          <div key={c} className="bf" style={{ ["--i" as string]: i }}>
            <Card k={s.deck[c]} layout={false} />
          </div>
        ))}
        {!shown.length && <div className="bank-empty">Empty</div>}
        {t.length > shown.length && <span className="more">+{t.length - shown.length}</span>}
      </div>
    </button>
  );
}

/** The debt chips a player owes (No Mercy). */
export function Debts({ s, p }: { s: GameState; p: number }) {
  const ds = (s.debts ?? []).filter((d) => d.from === p);
  if (!ds.length) return null;
  const total = ds.reduce((a, d) => a + d.amount, 0);
  return (
    <span className="debts" aria-label={`Owes ${total} cr in debt chips`}>
      {ds.slice(0, 3).map((d, i) => (
        <DebtChip key={i} size={22} />
      ))}
      <b>{total}</b>
    </span>
  );
}

export function PlayerZone({ s, p, active, onOpen, me, onHall }: { s: GameState; p: number; active: boolean; onOpen: () => void; me: number; onHall: (p: number) => void }) {
  const pl = s.players[p];
  const done = completedColours(s, p).length;
  return (
    <section className={`zone opp ${active ? "active" : ""}`} style={{ ["--pc" as string]: seatColour(p) }} data-seat={p}>
      <header className="zone-head" onClick={onOpen}>
        <span className="tok">
          <TokenIcon token={seatToken(p)} size={20} />
        </span>
        <span className="zone-name">{pl.name}</span>
        <HallBadge s={s} p={p} onOpen={onHall} size={24} />
        <Debts s={s} p={p} />
        <span className="hand-count">
          <span className="mini-backs">
            {pl.hand.slice(0, 7).map((_, i) => (
              <i key={i} style={{ left: i * 4 }} />
            ))}
          </span>
          {pl.hand.length}
        </span>
        <Stars n={done} />
        {p === me && <span className="badge you">you</span>}
      </header>
      <div className="zone-body">
        <BankStack s={s} p={p} size="mini" onOpen={onOpen} />
        <div className="groups">
          {pl.groups.map((g) => (
            <GroupView key={g.id} s={s} g={g} size="mini" sealed={!!pl.seal && pl.seal === g.id} />
          ))}
          {!pl.groups.length && <div className="none">No courses yet</div>}
        </div>
      </div>
    </section>
  );
}

const VERB: Partial<Record<GameEvent["t"], string>> = {
  bank: "banked",
  place: "enrolled",
  action: "played",
  oh: "charged",
  honour: "earned",
  settle: "settled",
  appeal: "appealed",
  move: "moved",
};

/** The most recent card played, with a line saying who did what. */
export function lastPlay(s: GameState, me: number): { key: string; caption: string } | null {
  for (let i = s.log.length - 1; i >= 0; i--) {
    const e = s.log[i];
    if (e.key && VERB[e.t] && DEFS[e.key] && e.p !== undefined) {
      const who = e.p === me ? "You" : s.players[e.p].name;
      return { key: e.key, caption: `${who} ${VERB[e.t]}` };
    }
  }
  return null;
}

/** The last cards played, by anyone. */
export function PlayedFeed({ s, me, onOpen }: { s: GameState; me: number; onOpen: () => void }) {
  const items = s.log.filter((e) => e.key && VERB[e.t] && DEFS[e.key] && e.p !== undefined).slice(-7);
  return (
    <button className="feed" onClick={onOpen}>
      <div className="feed-head">Recent plays</div>
      <div className="feed-row">
        {items.map((e) => (
          <motion.div key={e.n} className="feed-item" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} style={{ ["--pc" as string]: seatColour(e.p!) }}>
            <div className="card feed-card">
              <CardFace k={e.key!} />
            </div>
            <span>
              {e.p === me ? "You" : s.players[e.p!].name.replace(/^Bot /, "")} {VERB[e.t]}
            </span>
          </motion.div>
        ))}
        {!items.length && <span className="feed-none">Nothing played yet</span>}
      </div>
    </button>
  );
}

/** Every card in the discard pile, newest first, and the diary of the term. */
export function PlayedModal({ s, me, onClose }: { s: GameState; me: number; onClose: () => void }) {
  const discards = [...s.discard].reverse();
  const plays = s.log.filter((e) => e.key && VERB[e.t] && DEFS[e.key] && e.p !== undefined).reverse();
  return (
    <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: "none", transition: { duration: 0.14 } }} onClick={onClose}>
      <motion.div className="sheet wide" initial={{ y: 30 }} animate={{ y: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3>Cards played this term</h3>
          <button className="x" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="step">By player, newest first</div>
        <div className="played-list">
          {plays.map((e) => (
            <div key={e.n} className="pl-item" style={{ ["--pc" as string]: seatColour(e.p!) }}>
              <div className="card pl-card">
                <CardFace k={e.key!} />
              </div>
              <span className="who">{e.p === me ? "You" : s.players[e.p!].name}</span>
              <span className="what">{VERB[e.t]}</span>
            </div>
          ))}
        </div>
        <div className="step">Discard pile ({discards.length})</div>
        <div className="played-list">
          {discards.map((c) => (
            <div key={c} className="pl-item">
              <div className="card pl-card">
                <CardFace k={s.deck[c]} />
              </div>
            </div>
          ))}
          {!discards.length && <p className="hint">Empty.</p>}
        </div>
      </motion.div>
    </motion.div>
  );
}

export function AreaPeek({ s, p, me, onClose }: { s: GameState; p: number; me: number; onClose: () => void }) {
  const pl = s.players[p];
  const total = pl.transcript.reduce((a, c) => a + valueOf(s, c), 0);
  return (
    <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: "none", transition: { duration: 0.14 } }} onClick={onClose}>
      <motion.div className="sheet wide" initial={{ y: 30 }} animate={{ y: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3 style={{ color: seatColour(p) }}>
            <TokenIcon token={seatToken(p)} size={24} /> {p === me ? "Your table" : pl.name}
          </h3>
          <button className="x" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="peek-row">
          <span>{pl.hand.length} cards in hand</span>
          <span>
            Bank <b>{total} cr</b>
          </span>
          <Stars n={completedColours(s, p).length} />
        </div>
        <div className="step">Courses</div>
        <div className="area">
          {pl.groups.map((g) => (
            <GroupView key={g.id} s={s} g={g} size="table" still sealed={!!pl.seal && pl.seal === g.id} />
          ))}
          {!pl.groups.length && <p className="hint">No courses yet.</p>}
        </div>
        <div className="step">Bank</div>
        <div className="played-list">
          {pl.transcript.map((c) => (
            <div key={c} className="pl-item">
              <div className="card pl-card">
                <CardFace k={s.deck[c]} />
              </div>
            </div>
          ))}
          {!pl.transcript.length && <p className="hint">Nothing banked.</p>}
        </div>
      </motion.div>
    </motion.div>
  );
}
