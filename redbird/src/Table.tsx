import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { TokenIcon } from "./art";
import { audio } from "./audio";
import { Card, CardFace } from "./Card";
import { DEFS, placeColours } from "./engine/cards";
import { type Action, type GameState, PLAYS, completedColours } from "./engine/game";
import { Effects } from "./Effects";
import { Graduation } from "./Graduation";
import { Prompts } from "./Prompts";
import type { Client } from "./room";
import { seatColour, seatToken } from "./seats";
import { type Flow, Sheet, handOptions } from "./Sheet";
import { SoundToggles } from "./Sound";
import { AreaPeek, BankStack, GroupView, PlayedFeed, PlayedModal, PlayerZone, Stars } from "./Zones";

export { GroupView };

function Log({ s, open, onClose }: { s: GameState; open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: "smooth" });
  }, [s.n, open]);
  return (
    <aside className={`log ${open ? "open" : ""}`}>
      <div className="log-head">
        <b>Term diary</b>
        <button className="x" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="log-body" ref={ref}>
        {s.log.slice(-80).map((e) => (
          <div key={e.n} className={`log-line t-${e.t}`}>
            {e.p !== undefined && <i style={{ background: seatColour(e.p) }} />}
            {e.text}
          </div>
        ))}
      </div>
    </aside>
  );
}

export function Table({ client, onLeave }: { client: Client; onLeave: () => void }) {
  const s = client.view!;
  const me = client.me;
  const [flow, setFlow] = useState<Flow | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [peek, setPeek] = useState<number | null>(null);
  const [played, setPlayed] = useState(false);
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

  useEffect(() => {
    if (!myTurn) {
      setFlow(null);
      setSel(null);
    }
  }, [myTurn]);
  useEffect(() => {
    if (sel && !mine.hand.includes(sel)) setSel(null);
    if (flow && !mine.hand.includes(flow.card) && !mine.groups.some((g) => g.cards.includes(flow.card))) setFlow(null);
  }, [s.n]);
  useEffect(() => {
    if (s.phase === "play") audio.setScene("game");
  }, [s.phase]);

  const act = (a: Action) => {
    setSel(null);
    client.act(a);
  };

  // One tap does the obvious thing: bank credits, enrol single-colour courses.
  const tapHand = (c: string) => {
    if (!myTurn) {
      audio.play("select");
      setSel((x) => (x === c ? null : c));
      return;
    }
    const k = s.deck[c];
    const d = DEFS[k];
    if (left > 0 && d?.kind === "credit") return act({ type: "bank", card: c });
    if (left > 0 && d?.kind === "course") return act({ type: "place", card: c, colour: placeColours(k)[0] });
    audio.play("select");
    setSel((x) => (x === c ? null : c));
  };

  const opts = sel && myTurn ? handOptions(s, me, sel, (f) => (setSel(null), setFlow(f)), act) : [];

  const waitingFor = pend && pend.p !== me ? s.players[pend.p].name : null;
  const waitText =
    pend && waitingFor
      ? pend.kind === "turn"
        ? `${waitingFor}'s turn`
        : pend.kind === "appeal"
          ? `${waitingFor} is deciding whether to appeal`
          : pend.kind === "pay"
            ? `${waitingFor} is paying ${s.players[pend.to].name} ${pend.amount} cr`
            : pend.kind === "place"
              ? `${waitingFor} is placing a card`
              : `${waitingFor} is discarding`
      : null;

  const discardTop = s.discard[s.discard.length - 1];
  const handN = mine.hand.length;

  return (
    <div className={`table n${s.players.length}`} onPointerDown={() => audio.unlock()}>
      <div className="table-bg" />
      <header className="topbar">
        <button className="icon-btn" onClick={() => setConfirmLeave(true)} title="Leave" aria-label="Leave">
          ←
        </button>
        <div className="title">
          <b>Red Bird Diaries</b>
          {client.online && <span className="code">Room {client.code}</span>}
        </div>
        <SoundToggles />
        <button className="icon-btn" onClick={() => (audio.play("open"), setLogOpen((x) => !x))} title="Term diary" aria-label="Term diary">
          ☰
        </button>
      </header>

      <section className={`opps n${others.length}`}>
        {others.map((p) => (
          <PlayerZone key={p} s={s} p={p} me={me} active={s.turn === p} onOpen={() => (audio.play("open"), setPeek(p))} />
        ))}
      </section>

      <section className="centre">
        <div className="pile">
          <div className="card deck-card" title="Draw pile">
            <CardFace k="" />
            <span className="pile-n">{s.drawCount ?? 0}</span>
          </div>
          <button className="card discard-card" onClick={() => (audio.play("open"), setPlayed(true))} title="See every card played">
            {discardTop ? <CardFace k={s.deck[discardTop]} /> : <div className="face empty">Discard</div>}
          </button>
        </div>
        <PlayedFeed s={s} me={me} onOpen={() => (audio.play("open"), setPlayed(true))} />
        <div className="turn-info">
          <AnimatePresence mode="wait">
            <motion.div key={myTurn ? "mine" : (waitText ?? "x")} className={`turn-banner ${myTurn ? "mine" : ""}`} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }}>
              {myTurn ? "Your turn" : (waitText ?? "")}
            </motion.div>
          </AnimatePresence>
          {myTurn && (
            <>
              <div className="plays" data-testid="plays-left">
                {Array.from({ length: PLAYS }, (_, i) => (
                  <i key={i} className={i < left ? "on" : ""} />
                ))}
                <span>
                  {left} play{left === 1 ? "" : "s"} left
                </span>
              </div>
              <button className={`btn ${left === 0 ? "primary glow" : "ghost"} end`} onClick={() => (audio.play("click"), act({ type: "end" }))}>
                End turn
              </button>
            </>
          )}
        </div>
      </section>

      <section className="zone mine" style={{ ["--pc" as string]: seatColour(me) }}>
        <header className="zone-head">
          <span className="tok">
            <TokenIcon token={seatToken(me)} size={22} />
          </span>
          <span className="zone-name">{mine.name}</span>
          <Stars n={completedColours(s, me).length} />
          <span className="zone-hint">{completedColours(s, me).length}/3 requirements</span>
        </header>
        <div className="zone-body">
          <BankStack s={s} p={me} size="mine" onOpen={() => (audio.play("open"), setPeek(me))} />
          <div className="groups">
            {mine.groups.map((g) => (
              <GroupView
                key={g.id}
                s={s}
                g={g}
                size="mine"
                onCard={(c) => {
                  if (DEFS[s.deck[c]]?.kind !== "cross") return;
                  audio.play("select");
                  setFlow({ card: c, where: "area" });
                }}
              />
            ))}
            {!mine.groups.length && <p className="none">Enrol in courses to build groups. Complete three colours to graduate.</p>}
          </div>
        </div>
      </section>

      <section className="hand" data-testid="hand" style={{ ["--hn" as string]: handN }}>
        <AnimatePresence>
          {mine.hand.map((c, i) => (
            <motion.div key={c} className={`hand-slot ${sel === c ? "lift" : ""}`} style={{ zIndex: sel === c ? 40 : i }} exit={{ opacity: 0, y: -80, transition: { duration: 0.2 } }}>
              {sel === c && myTurn && (
                <motion.div className="act-bar" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                  {opts.map((o) => (
                    <button key={o.label} className={`btn sm ${o.cls ?? ""}`} disabled={!!o.off} onClick={() => (audio.play("click"), o.on())} title={o.off}>
                      {o.label}
                      {o.off && <small>{o.off}</small>}
                    </button>
                  ))}
                </motion.div>
              )}
              <Card id={c} k={s.deck[c]} selected={sel === c} onClick={() => tapHand(c)} />
            </motion.div>
          ))}
        </AnimatePresence>
        {!handN && <p className="none">Your hand is empty. You will draw 5 next turn.</p>}
      </section>
      {myTurn && !sel && handN > 0 && <div className="hand-tip">Tap a credit to bank it, a course to enrol. Other cards show their choices.</div>}

      <Log s={s} open={logOpen} onClose={() => setLogOpen(false)} />

      <AnimatePresence>
        {flow && <Sheet key="sheet" s={s} me={me} flow={flow} setFlow={setFlow} act={act} myTurn={myTurn} />}
        {peek !== null && <AreaPeek key="peek" s={s} p={peek} me={me} onClose={() => setPeek(null)} />}
        {played && <PlayedModal key="played" s={s} me={me} onClose={() => setPlayed(false)} />}
      </AnimatePresence>

      <Prompts s={s} me={me} act={act} hold={fxBusy} />
      <Effects s={s} me={me} onBusy={setFxBusy} />

      <AnimatePresence>
        {toast && (
          <motion.div className="toast" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}>
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {s.phase === "over" && s.winner !== null && <Graduation s={s} me={me} client={client} onLeave={onLeave} />}

      <AnimatePresence>
        {confirmLeave && (
          <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.14 } }} onClick={() => setConfirmLeave(false)}>
            <motion.div className="sheet small-sheet" initial={{ scale: 0.96 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()}>
              <h3>Leave the table?</h3>
              <p className="hint">
                {client.isHost && client.online ? "You are the host. Leaving closes the room for everyone." : client.isHost ? "Your game is saved; you can resume it from the menu." : "You can rejoin with the same link."}
              </p>
              <div className="row">
                <button className="btn ghost" onClick={() => setConfirmLeave(false)}>
                  Stay
                </button>
                <button className="btn primary" onClick={onLeave}>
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
