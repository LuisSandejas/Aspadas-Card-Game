import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { TokenIcon } from "./art";
import { audio } from "./audio";
import { Card, CardFace } from "./Card";
import { COLOUR, DEFS, placeColours } from "./engine/cards";
import { type Action, type GameState, PLAYS, completedColours, isComplete } from "./engine/game";
import { Effects } from "./Effects";
import { Graduation } from "./Graduation";
import { Prompts } from "./Prompts";
import type { Client } from "./room";
import { seatColour, seatToken } from "./seats";
import { type Flow, Sheet, handOptions } from "./Sheet";
import { SoundToggles } from "./Sound";
import { AreaPeek, BankStack, GroupView, PlayedModal, PlayerZone, Stars, lastPlay } from "./Zones";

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
  const [drag, setDrag] = useState<string | null>(null);
  const [dropT, setDropT] = useState<string | null>(null);
  const dragging = useRef(false);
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

  const say = (msg: string) => {
    audio.play("error");
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2400);
  };

  // Drag and drop: what lies under the pointer, and what dropping there means.
  const targetAt = (x: number, y: number): string | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      if (el.closest(".hand")) continue;
      const z = el.closest("[data-drop]");
      if (z) return z.getAttribute("data-drop");
    }
    return null;
  };
  const drop = (c: string, t: string | null) => {
    if (!t || !myTurn) return;
    const k = s.deck[c];
    const d = DEFS[k];
    if (!d) return;
    if (left <= 0) return say("No plays left this turn. End your turn.");
    const opts = handOptions(s, me, c, (f) => (setSel(null), setFlow(f)), act);
    const bank = opts.find((o) => o.cls === "gold");
    const main = opts.filter((o) => o.cls === "primary");
    if (t === "bank") {
      if (!bank) return say("Courses can't be banked. Drop it on your courses.");
      return bank.off ? say(bank.off) : (audio.play("bank"), bank.on());
    }
    if (t.startsWith("g:")) {
      const [, col, gid] = t.split(":");
      if ((d.kind === "course" || d.kind === "cross") && placeColours(k).includes(col as never)) return act({ type: "place", card: c, colour: col as never });
      // Honours go straight onto the group they are dropped on.
      if (d.action === "distinction" || d.action === "deans") {
        const g = mine.groups.find((x) => x.id === gid);
        if (g && !COLOUR[g.colour].honours) return say(`${COLOUR[g.colour].short} groups can't hold a Distinction or Dean's List.`);
        if (g && !isComplete(s, g)) return say("Finish this group first: honours go on completed groups.");
        if (g && d.action === "deans" && !g.distinction) return say("A Dean's List needs a Distinction on that group first.");
        if (g) return act({ type: d.action, card: c, groupId: g.id });
      }
    }
    if (t.startsWith("opp:") && d.action === "fine") return act({ type: "fine", card: c, target: +t.slice(4) });
    if (d.kind === "credit") return act({ type: "bank", card: c });
    const ok = main.filter((o) => !o.off);
    if (!ok.length) return say(main[0]?.off ?? "That card can't be played now.");
    if (ok.length === 1) return ok[0].on();
    setFlow({ card: c, step: "enrol" });
  };
  const dz = (key: string, cls = "") => ({ "data-drop": key, className: `${cls} ${drag ? "can-drop" : ""} ${dropT === key ? "over" : ""}` });

  // One tap does the obvious thing: bank credits, enrol single-colour courses.
  const tapHand = (c: string) => {
    if (dragging.current) return;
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

  const last = lastPlay(s, me);
  const spotKey = last?.key ?? null;
  const handN = mine.hand.length;

  return (
    <div
      className={`table n${s.players.length} ${drag ? "dragging" : ""}`}
      onPointerDown={() => audio.unlock()}
    >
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

      <div className="board">
        <main className="field">
          <section className={`opps n${others.length}`}>
            {others.map((p) => (
              <div key={p} {...dz(`opp:${p}`, "opp-drop")}>
                <PlayerZone s={s} p={p} me={me} active={s.turn === p} onOpen={() => (audio.play("open"), setPeek(p))} />
              </div>
            ))}
          </section>

          <section {...dz("area", "zone mine")} style={{ ["--pc" as string]: seatColour(me) }}>
            <header className="zone-head">
              <span className="tok">
                <TokenIcon token={seatToken(me)} size={22} />
              </span>
              <span className="zone-name">{mine.name}</span>
              <Stars n={completedColours(s, me).length} />
              <span className="zone-hint">{completedColours(s, me).length}/3 colours complete</span>
            </header>
            <div className="zone-body">
              <div {...dz("bank", "bank-drop")}>
                <BankStack s={s} p={me} size="mine" onOpen={() => (audio.play("open"), setPeek(me))} />
              </div>
              <div className="groups">
                {mine.groups.map((g) => (
                  <div key={g.id} {...dz(`g:${g.colour}:${g.id}`, "group-drop")}>
                    <GroupView
                      s={s}
                      g={g}
                      size="mine"
                      onCard={(c) => {
                        if (DEFS[s.deck[c]]?.kind !== "cross") return;
                        audio.play("select");
                        setFlow({ card: c, where: "area" });
                      }}
                    />
                  </div>
                ))}
                {!mine.groups.length && <p className="none">Your courses go here. Complete groups in three different colours to graduate.</p>}
              </div>
            </div>
          </section>

          <section className="hand" data-testid="hand" style={{ ["--hn" as string]: handN }}>
            <>
              {mine.hand.map((c, i) => (
                <motion.div
                  key={c}
                  className={`hand-slot ${sel === c ? "lift" : ""} ${drag === c ? "held" : ""}`}
                  style={{ zIndex: drag === c ? 200 : sel === c ? 40 : i }}
                  drag={myTurn}
                  dragSnapToOrigin
                  dragMomentum={false}
                  dragElastic={0.6}
                  whileDrag={{ scale: 1.08, rotate: -3 }}
                  onDragStart={() => {
                    dragging.current = true;
                    setSel(null);
                    setDrag(c);
                    audio.play("select");
                  }}
                  onDrag={(e) => {
                    const pe = e as PointerEvent;
                    const t = targetAt(pe.clientX, pe.clientY);
                    setDropT((x) => (x === t ? x : t));
                  }}
                  onDragEnd={(e) => {
                    const pe = e as PointerEvent;
                    const t = targetAt(pe.clientX, pe.clientY);
                    setDrag(null);
                    setDropT(null);
                    drop(c, t);
                    setTimeout(() => (dragging.current = false), 60);
                  }}
                >
                  {sel === c && myTurn && !drag && (
                    <motion.div className="act-bar" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                      {opts.map((o) => (
                        <button key={o.label} className={`btn sm ${o.cls ?? ""}`} disabled={!!o.off} onClick={() => (audio.play("click"), o.on())} title={o.off}>
                          {o.label}
                          {o.off && <small>{o.off}</small>}
                        </button>
                      ))}
                    </motion.div>
                  )}
                  <Card id={c} k={s.deck[c]} selected={sel === c} onClick={() => tapHand(c)} layout={drag !== c} />
                </motion.div>
              ))}
            </>
            {!handN && <p className="none">Your hand is empty. You will draw 5 next turn.</p>}
          </section>
        </main>

        <aside className="rail">
          <div className="turn-info">
            <AnimatePresence mode="wait">
              <motion.div key={myTurn ? "mine" : (waitText ?? "x")} className={`turn-banner ${myTurn ? "mine" : ""}`} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }}>
                {myTurn ? "Your turn" : (waitText ?? "")}
              </motion.div>
            </AnimatePresence>
            {pend && s.phase === "play" && (
              <div className={`plays ${myTurn ? "" : "theirs"}`} data-testid="plays-left" style={{ ["--pc" as string]: seatColour(s.turn) }}>
                {Array.from({ length: PLAYS }, (_, i) => (
                  <i key={i} className={i < left ? "on" : ""} />
                ))}
                <span>
                  {myTurn ? "" : `${s.players[s.turn].name.replace(/^Bot /, "")}: `}
                  {left} play{left === 1 ? "" : "s"} left
                </span>
              </div>
            )}
            {myTurn && (
              <button className={`btn ${left === 0 ? "primary glow" : "ghost"} end`} onClick={() => (audio.play("click"), act({ type: "end" }))}>
                End turn
              </button>
            )}
          </div>

          <div {...dz("play", "spot")}>
            <div className="spot-label">{drag ? "Drop here to play" : last ? last.caption : "Nothing played yet"}</div>
            <AnimatePresence mode="popLayout">
              {spotKey ? (
                <motion.button
                  key={spotKey + (last?.caption ?? "")}
                  className="card spot-card"
                  initial={{ opacity: 0, scale: 0.92, rotateY: 70 }}
                  animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  transition={{ type: "spring", stiffness: 260, damping: 24 }}
                  onClick={() => (audio.play("open"), setPlayed(true))}
                  title="See every card played"
                >
                  <CardFace k={spotKey} />
                </motion.button>
              ) : (
                <div className="card spot-card spot-empty">
                  <span>The latest card played shows here</span>
                </div>
              )}
            </AnimatePresence>
          </div>

          <div className="rail-foot">
            <div className="deck-mini" title="Draw pile">
              <div className="card">
                <CardFace k="" />
              </div>
              <span>
                <b>{s.drawCount ?? 0}</b> in the deck
              </span>
            </div>
            <button className="btn ghost sm" onClick={() => (audio.play("open"), setPlayed(true))}>
              History
            </button>
          </div>
          {myTurn && <p className="rail-tip">Drag a card onto your courses to enrol, onto your bank to bank it, or onto this pile to play it. You can also tap it.</p>}
        </aside>
      </div>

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
