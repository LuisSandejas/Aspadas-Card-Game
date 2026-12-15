import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { TokenIcon } from "./art";
import { seatColour, seatToken } from "./seats";
import { SoundToggles } from "./Sound";
import { audio } from "./audio";
import { Card, CardFace, ruleOf } from "./Card";
import { COLOUR, DEFS, placeColours } from "./engine/cards";
import {
  type Action,
  type GameState,
  type Group,
  PLAYS,
  completedColours,
  fee,
  isComplete,
  ohGroups,
  playable,
  tableWorth,
  validCount,
  valueOf,
} from "./engine/game";
import { Effects } from "./Effects";
import { Graduation } from "./Graduation";
import { Prompts } from "./Prompts";
import type { Client } from "./room";


// ── groups ─────────────────────────────────────────────────────────────────
export function GroupView({
  s,
  g,
  small,
  onCard,
  pickable,
  highlight,
}: {
  s: GameState;
  g: Group;
  small?: boolean;
  onCard?: (id: string) => void;
  pickable?: (id: string) => boolean;
  highlight?: boolean;
}) {
  const info = COLOUR[g.colour];
  const done = isComplete(s, g);
  const n = validCount(s, g);
  return (
    <motion.div layout className={`group ${done ? "done" : ""} ${small ? "small" : ""} ${highlight ? "hl" : ""}`} style={{ ["--c" as string]: info.hex, ["--tx" as string]: info.ink }}>
      <div className="g-head">
        <span className="g-name">{info.short}</span>
        <span className="g-count">
          {n}/{info.need}
        </span>
        <span className="g-fee">{fee(s, g)} cr</span>
      </div>
      <div className="g-cards">
        {g.cards.map((c) => (
          <Card key={c} id={c} k={s.deck[c]} small onClick={onCard && (!pickable || pickable(c)) ? () => onCard(c) : undefined} dim={!!pickable && !pickable(c)} />
        ))}
        {g.distinction && <Card key={g.distinction} id={g.distinction} k={s.deck[g.distinction]} small className="honour" />}
        {g.deans && <Card key={g.deans} id={g.deans} k={s.deck[g.deans]} small className="honour" />}
      </div>
      {done && <div className="g-done">★ Complete</div>}
    </motion.div>
  );
}

function Transcript({ s, p, onOpen }: { s: GameState; p: number; onOpen?: () => void }) {
  const pl = s.players[p];
  const total = pl.transcript.reduce((a, c) => a + valueOf(s, c), 0);
  return (
    <button className="transcript" onClick={onOpen} disabled={!onOpen} title="Your transcript (banked credits)">
      <span className="coin-stack">
        {pl.transcript.slice(-5).map((c, i) => (
          <i key={c} style={{ bottom: i * 3 }} />
        ))}
      </span>
      <b>{total}</b> cr
    </button>
  );
}

function Stars({ n }: { n: number }) {
  return (
    <span className="stars" title={`${n} of 3 completed groups`}>
      {[0, 1, 2].map((i) => (
        <i key={i} className={i < n ? "on" : ""}>
          ★
        </i>
      ))}
    </span>
  );
}

// ── opponents ──────────────────────────────────────────────────────────────
function Opponent({ s, p, active, onOpen }: { s: GameState; p: number; active: boolean; onOpen: () => void }) {
  const pl = s.players[p];
  const done = completedColours(s, p).length;
  return (
    <motion.button layout className={`opp ${active ? "active" : ""}`} style={{ ["--pc" as string]: seatColour(p) }} onClick={onOpen} data-seat={p}>
      <div className="opp-top">
        <span className="tok">
          <TokenIcon token={seatToken(p)} size={30} />
        </span>
        <span className="opp-name">{pl.name}</span>
        <Stars n={done} />
      </div>
      <div className="opp-mid">
        <span className="hand-count" title="Cards in hand">
          <span className="mini-backs">
            {pl.hand.slice(0, 7).map((_, i) => (
              <i key={i} style={{ left: i * 5 }} />
            ))}
          </span>
          {pl.hand.length}
        </span>
        <span className="opp-cr">{pl.transcript.reduce((a, c) => a + valueOf(s, c), 0)} cr</span>
      </div>
      <div className="opp-groups">
        {pl.groups.map((g) => (
          <span key={g.id} className={`pip ${isComplete(s, g) ? "done" : ""}`} style={{ background: COLOUR[g.colour].hex, color: COLOUR[g.colour].ink }} title={COLOUR[g.colour].name}>
            {validCount(s, g)}/{COLOUR[g.colour].need}
            {g.distinction ? "✦" : ""}
            {g.deans ? "✦" : ""}
          </span>
        ))}
        {!pl.groups.length && <span className="none">no courses yet</span>}
      </div>
    </motion.button>
  );
}

// ── the sheet for a chosen card ────────────────────────────────────────────
type Flow =
  | { card: string; where: "hand" | "area" | "view"; step?: undefined }
  | { card: string; where: "hand"; step: "oh"; group?: string; target?: number; surges: number }
  | { card: string; where: "hand"; step: "pickGroup"; kind: "transfer" | "distinction" | "deans" }
  | { card: string; where: "hand"; step: "snipe" }
  | { card: string; where: "hand"; step: "adddrop"; mine?: string }
  | { card: string; where: "hand"; step: "fine" }
  | { card: string; where: "hand"; step: "enrol" };

function Sheet({ s, me, flow, setFlow, act, myTurn }: { s: GameState; me: number; flow: Flow; setFlow: (f: Flow | null) => void; act: (a: Action) => void; myTurn: boolean }) {
  const k = s.deck[flow.card];
  const d = DEFS[k];
  const left = PLAYS - s.plays;
  const others = s.players.map((_, i) => i).filter((i) => i !== me);
  const close = () => {
    audio.play("close");
    setFlow(null);
  };
  const go = (a: Action) => {
    act(a);
    setFlow(null);
  };
  const name = (i: number) => s.players[i].name;
  let body: React.ReactNode = null;
  let title = d?.name ?? "Card";

  if (!flow.step) {
    const opts: { label: string; sub?: string; on: () => void; cls?: string; off?: string }[] = [];
    if (flow.where === "hand" && myTurn && d) {
      const noPlays = left <= 0 ? "No plays left" : undefined;
      if (d.kind === "course" || d.kind === "cross") {
        const cs = placeColours(k);
        if (cs.length === 1) opts.push({ label: `Enrol in ${COLOUR[cs[0]].short}`, on: () => go({ type: "place", card: flow.card, colour: cs[0] }), cls: "red", off: noPlays });
        else opts.push({ label: "Enrol", sub: "choose a colour", on: () => setFlow({ card: flow.card, where: "hand", step: "enrol" }), cls: "red", off: noPlays });
      }
      if (d.kind === "oh") {
        const gs = ohGroups(s, me, flow.card);
        opts.push({
          label: d.any ? "Charge a classmate" : "Hold Office Hours",
          sub: gs.length ? undefined : "you need a matching course group",
          on: () => setFlow({ card: flow.card, where: "hand", step: "oh", surges: 0, group: gs.length === 1 ? gs[0].id : undefined }),
          cls: "red",
          off: noPlays ?? (gs.length ? undefined : "No matching group"),
        });
      }
      if (d.kind === "action") {
        const ok = playable(s, me, flow.card);
        const why = noPlays ?? (ok ? undefined : d.action === "surge" ? "Play it with Office Hours" : d.action === "appeal" ? "Saved for when you're targeted" : "No target right now");
        const a = d.action!;
        const on = () => {
          if (a === "typhoon") go({ type: "typhoon", card: flow.card });
          else if (a === "allnighter") go({ type: "allnighter", card: flow.card });
          else if (a === "fine") {
            if (others.length === 1) go({ type: "fine", card: flow.card, target: others[0] });
            else setFlow({ card: flow.card, where: "hand", step: "fine" });
          } else if (a === "snipe") setFlow({ card: flow.card, where: "hand", step: "snipe" });
          else if (a === "adddrop") setFlow({ card: flow.card, where: "hand", step: "adddrop" });
          else if (a === "transfer" || a === "distinction" || a === "deans") setFlow({ card: flow.card, where: "hand", step: "pickGroup", kind: a });
        };
        opts.push({ label: "Play it", on, cls: "red", off: why });
      }
      if (d.kind === "credit" || d.kind === "oh" || d.kind === "action") opts.push({ label: `Bank for ${d.value} cr`, on: () => go({ type: "bank", card: flow.card }), cls: "gold", off: noPlays });
    }
    if (flow.where === "area" && myTurn && d?.kind === "cross") {
      const here = s.players[me].groups.find((g) => g.cards.includes(flow.card))?.colour;
      for (const c of placeColours(k).filter((c) => c !== here)) opts.push({ label: `Move to ${COLOUR[c].short}`, sub: "free", on: () => go({ type: "move", card: flow.card, colour: c }), cls: "blue" });
    }
    body = (
      <>
        <div className="sheet-card">
          <div className="big-card">
            <CardFace k={k} />
          </div>
          <div className="sheet-text">
            {d?.flavour && <p className="flav">“{d.flavour}”</p>}
            <p className="rule">{d ? ruleOf(d) : ""}</p>
            <p className="worth">Worth {d?.value ?? 0} cr</p>
          </div>
        </div>
        <div className="opts">
          {opts.map((o) => (
            <button key={o.label} className={`btn ${o.cls ?? ""}`} disabled={!!o.off} onClick={() => (audio.play("click"), o.on())}>
              {o.label}
              {(o.off || o.sub) && <small>{o.off ?? o.sub}</small>}
            </button>
          ))}
          {flow.where === "hand" && !myTurn && <p className="hint">Wait for your turn to play this.</p>}
        </div>
      </>
    );
  } else if (flow.step === "enrol") {
    title = `Enrol: ${d.name}`;
    body = (
      <div className="colour-grid">
        {placeColours(k).map((c) => (
          <button key={c} className="colour-btn" style={{ background: COLOUR[c].hex, color: COLOUR[c].ink }} onClick={() => go({ type: "place", card: flow.card, colour: c })}>
            {COLOUR[c].short}
            <small>{s.players[me].groups.filter((g) => g.colour === c).map((g) => `${validCount(s, g)}/${COLOUR[c].need}`).join(", ") || "new"}</small>
          </button>
        ))}
      </div>
    );
  } else if (flow.step === "oh") {
    const gs = ohGroups(s, me, flow.card);
    const surgeCards = s.players[me].hand.filter((c) => s.deck[c] === "A_surge");
    const maxSurge = Math.min(2, surgeCards.length, left - 1);
    const g = gs.find((x) => x.id === flow.group);
    const tutor = !!d.any;
    const amount = g ? fee(s, g) * 2 ** flow.surges : 0;
    const ready = g && (!tutor || flow.target !== undefined);
    title = tutor ? "Private Tutoring" : "Office Hours";
    body = (
      <div className="oh-flow">
        <div className="step">1. Which group sets the fee?</div>
        <div className="group-pick">
          {gs.map((x) => (
            <button key={x.id} className={`gp ${x.id === flow.group ? "on" : ""}`} style={{ background: COLOUR[x.colour].hex, color: COLOUR[x.colour].ink }} onClick={() => (audio.play("select"), setFlow({ ...flow, group: x.id }))}>
              {COLOUR[x.colour].short} <b>{fee(s, x)} cr</b>
            </button>
          ))}
        </div>
        {tutor && (
          <>
            <div className="step">2. Who pays?</div>
            <div className="player-pick">
              {others.map((i) => (
                <button key={i} className={`pp ${flow.target === i ? "on" : ""}`} style={{ ["--pc" as string]: seatColour(i) }} onClick={() => (audio.play("select"), setFlow({ ...flow, target: i }))}>
                  <TokenIcon token={seatToken(i)} size={24} /> {name(i)}
                  <small>{tableWorth(s, i)} cr on the table</small>
                </button>
              ))}
            </div>
          </>
        )}
        {maxSurge > 0 && (
          <>
            <div className="step">{tutor ? 3 : 2}. Exam Week Surge?</div>
            <div className="surge-pick">
              {Array.from({ length: maxSurge + 1 }, (_, i) => (
                <button key={i} className={`sp ${flow.surges === i ? "on" : ""}`} onClick={() => (audio.play(i ? "surge" : "select"), setFlow({ ...flow, surges: i }))}>
                  {i === 0 ? "None" : `×${2 ** i}`}
                  <small>{i === 0 ? "1 play" : `${1 + i} plays`}</small>
                </button>
              ))}
            </div>
          </>
        )}
        <button
          className="btn red big"
          disabled={!ready}
          onClick={() => go({ type: "oh", card: flow.card, groupId: flow.group!, surges: surgeCards.slice(0, flow.surges), target: tutor ? flow.target : undefined })}
        >
          {ready ? `Charge ${amount} cr${tutor ? "" : " each"}` : "Choose above"}
        </button>
      </div>
    );
  } else if (flow.step === "pickGroup") {
    const kind = flow.kind;
    title = kind === "transfer" ? "Credit Transfer: take which group?" : kind === "distinction" ? "Distinction: on which group?" : "Dean's List: on which group?";
    const rows =
      kind === "transfer"
        ? others.map((i) => ({ i, gs: s.players[i].groups.filter((g) => isComplete(s, g)) })).filter((r) => r.gs.length)
        : [{ i: me, gs: s.players[me].groups.filter((g) => isComplete(s, g) && COLOUR[g.colour].honours && (kind === "distinction" ? !g.distinction : !!g.distinction && !g.deans)) }];
    body = (
      <div className="pick-rows">
        {rows.map((r) => (
          <div key={r.i} className="pick-row">
            {kind === "transfer" && <div className="pr-name" style={{ color: seatColour(r.i) }}>{name(r.i)}</div>}
            <div className="pr-groups">
              {r.gs.map((g) => (
                <button key={g.id} className="pick-group" onClick={() => go(kind === "transfer" ? { type: "transfer", card: flow.card, target: r.i, groupId: g.id } : { type: kind, card: flow.card, groupId: g.id })}>
                  <GroupView s={s} g={g} small />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  } else if (flow.step === "snipe" || flow.step === "adddrop") {
    const choosingMine = flow.step === "adddrop" && !flow.mine;
    title = flow.step === "snipe" ? "Waitlist Snipe: take which course?" : choosingMine ? "Add/Drop: give which of yours?" : "Add/Drop: take which of theirs?";
    const rows = choosingMine ? [me] : others;
    body = (
      <div className="pick-rows">
        {flow.step === "adddrop" && flow.mine && (
          <div className="swap-show">
            You give <b>{DEFS[s.deck[flow.mine]].name}</b>
            <button className="link" onClick={() => setFlow({ ...flow, mine: undefined })}>
              change
            </button>
          </div>
        )}
        {rows.map((i) => {
          const gs = s.players[i].groups.filter((g) => !isComplete(s, g));
          if (!gs.length) return null;
          return (
            <div key={i} className="pick-row">
              <div className="pr-name" style={{ color: seatColour(i) }}>
                {i === me ? "Your unfinished groups" : name(i)}
              </div>
              <div className="pr-groups">
                {gs.map((g) => (
                  <GroupView
                    key={g.id}
                    s={s}
                    g={g}
                    small
                    onCard={(c) => {
                      audio.play("select");
                      if (flow.step === "snipe") go({ type: "snipe", card: flow.card, target: i, cardId: c });
                      else if (choosingMine) setFlow({ ...flow, mine: c });
                      else go({ type: "adddrop", card: flow.card, target: i, mine: flow.mine!, theirs: c });
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  } else if (flow.step === "fine") {
    title = "Library Fine: who pays 5 cr?";
    body = (
      <div className="player-pick">
        {others.map((i) => (
          <button key={i} className="pp" style={{ ["--pc" as string]: seatColour(i) }} onClick={() => go({ type: "fine", card: flow.card, target: i })}>
            <TokenIcon token={seatToken(i)} size={24} /> {name(i)}
            <small>{tableWorth(s, i)} cr on the table</small>
          </button>
        ))}
      </div>
    );
  }

  return (
    <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.14 } }} onClick={close}>
      <motion.div className="sheet" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0, transition: { duration: 0.14 } }} transition={{ type: "spring", stiffness: 380, damping: 32 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3>{title}</h3>
          <button className="x" onClick={close}>
            ×
          </button>
        </div>
        {body}
        {flow.step && (
          <button className="btn plain" onClick={() => setFlow({ card: flow.card, where: "hand" })}>
            Back
          </button>
        )}
      </motion.div>
    </motion.div>
  );
}

// ── a player's whole area, for a closer look ───────────────────────────────
function AreaPeek({ s, p, onClose }: { s: GameState; p: number; onClose: () => void }) {
  const pl = s.players[p];
  return (
    <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.14 } }} onClick={onClose}>
      <motion.div className="sheet" initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 40, opacity: 0, transition: { duration: 0.14 } }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3 style={{ color: seatColour(p) }}>
            <TokenIcon token={seatToken(p)} size={28} /> {pl.name}
          </h3>
          <button className="x" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="peek-row">
          <span>{pl.hand.length} cards in hand</span>
          <span>{tableWorth(s, p)} cr on the table</span>
          <Stars n={completedColours(s, p).length} />
        </div>
        <div className="area">
          {pl.groups.map((g) => (
            <GroupView key={g.id} s={s} g={g} small />
          ))}
          {!pl.groups.length && <p className="hint">No courses yet.</p>}
        </div>
        <h4>Transcript</h4>
        <div className="transcript-list">
          {pl.transcript.map((c) => (
            <Card key={c} k={s.deck[c]} small layout={false} />
          ))}
          {!pl.transcript.length && <p className="hint">Nothing banked.</p>}
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── the log ────────────────────────────────────────────────────────────────
function Log({ s, open, onClose }: { s: GameState; open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: "smooth" });
  }, [s.n, open]);
  return (
    <aside className={`log ${open ? "open" : ""}`}>
      <div className="log-head">
        <b>Term diary</b>
        <button className="x" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="log-body" ref={ref}>
        {s.log
          .slice(-60)
          .map((e) => (
            <div key={e.n} className={`log-line t-${e.t}`}>
              {e.p !== undefined && <i style={{ background: seatColour(e.p) }} />}
              {e.text}
            </div>
          ))}
      </div>
    </aside>
  );
}

// ── the table ──────────────────────────────────────────────────────────────
export function Table({ client, onLeave }: { client: Client; onLeave: () => void }) {
  const s = client.view!;
  const me = client.me;
  const [flow, setFlow] = useState<Flow | null>(null);
  const [peek, setPeek] = useState<number | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [fxBusy, setFxBusy] = useState(false);
  const pend = s.pending;
  const myTurn = !!pend && pend.kind === "turn" && pend.p === me;
  const left = PLAYS - s.plays;
  const mine = s.players[me];
  const others = useMemo(() => {
    const N = s.players.length;
    return Array.from({ length: N - 1 }, (_, i) => (me + 1 + i) % N);
  }, [s.players.length, me]);

  useEffect(() => {
    if (!client.error) return;
    audio.play("error");
    setToast(client.error);
    client.error = null;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [client.error]);

  // a decision that is no longer ours closes the sheet
  useEffect(() => {
    if (!myTurn) setFlow((f) => (f && f.where !== "view" ? null : f));
  }, [myTurn]);
  useEffect(() => {
    if (flow && !mine.hand.includes(flow.card) && !mine.groups.some((g) => g.cards.includes(flow.card))) setFlow(null);
  }, [s.n]);

  const act = (a: Action) => client.act(a);
  useEffect(() => {
    if (s.phase === "play") audio.setScene("game");
  }, [s.phase]);

  const waitingFor = pend && pend.p !== me ? s.players[pend.p].name : null;
  const waitText =
    pend && waitingFor
      ? pend.kind === "turn"
        ? `${waitingFor}'s turn`
        : pend.kind === "appeal"
          ? `${waitingFor} is deciding whether to appeal…`
          : pend.kind === "pay"
            ? `${waitingFor} is paying ${s.players[pend.to].name} ${pend.amount} cr…`
            : pend.kind === "place"
              ? `${waitingFor} is placing a card…`
              : `${waitingFor} is discarding…`
      : null;

  const discardTop = s.discard[s.discard.length - 1];

  return (
    <div className={`table n${s.players.length}`} onPointerDown={() => audio.unlock()}>
      <div className="table-bg" />
      <header className="topbar">
        <button className="chip-btn" onClick={() => setConfirmLeave(true)} title="Leave">
          ←
        </button>
        <div className="title">
          <b>Red Bird Diaries</b>
          {client.online && <span className="code">Room {client.code}</span>}
        </div>
        <SoundToggles />
        <button className="chip-btn" onClick={() => (audio.play("open"), setLogOpen((x) => !x))} title="Term diary">
          📓
        </button>
      </header>

      <section className="opps">
        {others.map((p) => (
          <Opponent key={p} s={s} p={p} active={s.turn === p} onOpen={() => (audio.play("open"), setPeek(p))} />
        ))}
      </section>

      <section className="centre">
        <div className="pile">
          <div className="card deck-card">
            <CardFace k="" />
            <span className="pile-n">{s.drawCount ?? 0}</span>
          </div>
          <div className="card discard-card">{discardTop ? <CardFace k={s.deck[discardTop]} /> : <div className="face empty" />}</div>
        </div>
        <div className="turn-info">
          <AnimatePresence mode="wait">
            <motion.div key={myTurn ? "mine" : (waitText ?? "x")} className={`turn-banner ${myTurn ? "mine" : ""}`} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }}>
              {myTurn ? "Your turn" : (waitText ?? "")}
            </motion.div>
          </AnimatePresence>
          {myTurn && (
            <div className="plays" data-testid="plays-left">
              {Array.from({ length: PLAYS }, (_, i) => (
                <motion.i key={i} className={i < left ? "on" : ""} animate={{ scale: i < left ? 1 : 0.7 }} />
              ))}
              <span>{left} play{left === 1 ? "" : "s"} left</span>
            </div>
          )}
          {myTurn && (
            <motion.button className={`btn ${left === 0 ? "red pulse-btn" : "plain"} end`} onClick={() => (audio.play("click"), act({ type: "end" }))} whileTap={{ scale: 0.95 }}>
              End turn
            </motion.button>
          )}
        </div>
      </section>

      <section className="me" style={{ ["--pc" as string]: seatColour(me) }}>
        <div className="me-bar">
          <span className="tok">
            <TokenIcon token={seatToken(me)} size={30} />
          </span>
          <span className="me-name">{mine.name}</span>
          <Stars n={completedColours(s, me).length} />
          <Transcript s={s} p={me} onOpen={() => (audio.play("open"), setPeek(me))} />
        </div>
        <div className="area mine-area">
          {mine.groups.map((g) => (
            <GroupView key={g.id} s={s} g={g} onCard={(c) => (audio.play("select"), setFlow({ card: c, where: myTurn && DEFS[s.deck[c]]?.kind === "cross" ? "area" : "view" }))} />
          ))}
          {!mine.groups.length && <p className="hint area-hint">Enrol in courses to build groups. Complete three colours to graduate.</p>}
        </div>
      </section>

      <section className="hand" data-testid="hand">
        <AnimatePresence>
          {mine.hand.map((c, i) => (
            <motion.div key={c} className="hand-slot" style={{ zIndex: i }} exit={{ opacity: 0, y: -60, scale: 0.8 }}>
              <Card
                id={c}
                k={s.deck[c]}
                onClick={() => {
                  audio.play("select");
                  setFlow({ card: c, where: "hand" });
                }}
              />
            </motion.div>
          ))}
        </AnimatePresence>
        {!mine.hand.length && <p className="hint">Your hand is empty. You'll draw 5 next turn.</p>}
      </section>

      <Log s={s} open={logOpen} onClose={() => setLogOpen(false)} />

      <AnimatePresence>
        {flow && <Sheet key="sheet" s={s} me={me} flow={flow} setFlow={setFlow} act={act} myTurn={myTurn} />}
        {peek !== null && <AreaPeek key="peek" s={s} p={peek} onClose={() => setPeek(null)} />}
      </AnimatePresence>

      <Prompts s={s} me={me} act={act} hold={fxBusy} />
      <Effects s={s} me={me} onBusy={setFxBusy} />

      <AnimatePresence>
        {toast && (
          <motion.div className="toast" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }}>
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {s.phase === "over" && s.winner !== null && <Graduation s={s} me={me} client={client} onLeave={onLeave} />}

      <AnimatePresence>
        {confirmLeave && (
          <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.14 } }} onClick={() => setConfirmLeave(false)}>
            <motion.div className="sheet small-sheet" initial={{ scale: 0.9 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()}>
              <h3>Leave the table?</h3>
              <p className="hint">
                {client.isHost && client.online ? "You are the host. Leaving closes the room for everyone." : client.isHost ? "Your game is saved; you can resume it from the menu." : "You can rejoin with the same link."}
              </p>
              <div className="row">
                <button className="btn plain" onClick={() => setConfirmLeave(false)}>
                  Stay
                </button>
                <button className="btn red" onClick={onLeave}>
                  Leave
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

