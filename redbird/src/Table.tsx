import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { HallCrest, TokenIcon } from "./art";
import { audio } from "./audio";
import { Card, CardFace, holdFlight } from "./Card";
import { COLOUR, DEFS, placeColours } from "./engine/cards";
import { HALLS, TUNE } from "./engine/halls";
import { type Action, type GameState, completedColours, has, isComplete, playsFor, playsLeft, powerReady, validCount } from "./engine/game";
import { useHandDrag } from "./Drag";
import { HallBadge, HallInfo, HallPick, PeekSheet, peeking } from "./Halls";
import { Effects } from "./Effects";
import { Graduation } from "./Graduation";
import { Prompts } from "./Prompts";
import { type Client, HostRoom } from "./room";
import { AdminPanel } from "./AdminPanel";
import { isAdmin } from "./admin";
import { seatColour, seatToken } from "./seats";
import { type Flow, Sheet, handOptions } from "./Sheet";
import { SoundToggles } from "./Sound";
import { AreaPeek, BankStack, Debts, GroupView, PlayedModal, PlayerZone, Stars, lastPlay } from "./Zones";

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
  const [hallInfo, setHallInfo] = useState<number | null>(null);
  const [showPeek, setShowPeek] = useState(false);
  const [played, setPlayed] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [fxBusy, setFxBusy] = useState(false);
  /** Cards just played from the hand, faded until the host's answer arrives (guests only). */
  const [sent, setSent] = useState<{ card: string; n: number } | null>(null);
  const pend = s.pending;
  const myTurn = s.phase === "play" && !!pend && pend.kind === "turn" && pend.p === me;
  const left = playsLeft(s);
  const mine = s.players[me];
  const others = useMemo(() => {
    const N = s.players.length;
    return Array.from({ length: N - 1 }, (_, i) => (me + 1 + i) % N);
  }, [s.players.length, me]);

  useEffect(() => {
    if (!client.error) return;
    audio.play("error");
    setToast(client.error);
    setSent(null);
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
    if (flow && "card" in flow && flow.card && !mine.hand.includes(flow.card) && !mine.groups.some((g) => g.cards.includes(flow.card))) setFlow(null);
    if (sent && s.n !== sent.n) setSent(null);
  }, [s.n]);
  // A move the host never answers must not leave a card faded for good.
  useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => setSent(null), 4000);
    return () => clearTimeout(t);
  }, [sent]);
  useEffect(() => {
    if (s.phase === "play") audio.setScene("game");
  }, [s.phase]);
  // Hall V: show the hand we just peeked at.
  const isPeeking = peeking(s, me);
  useEffect(() => {
    if (isPeeking) setShowPeek(true);
    else setShowPeek(false);
  }, [isPeeking]);

  const act = (a: Action) => {
    setSel(null);
    if (!client.isHost && "card" in a && a.card && mine.hand.includes(a.card)) setSent({ card: a.card, n: s.n });
    client.act(a);
  };

  const say = (msg: string) => {
    audio.play("error");
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2400);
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
    // The card lands where it was dropped, rather than flying back from the hand.
    holdFlight(c);
    if (t === "bank") {
      if (!bank) return say("Courses can't be banked. Drop it on your courses.");
      return bank.off ? say(bank.off) : (audio.play("bank"), bank.on());
    }
    if (t.startsWith("g:")) {
      const [, col, gid] = t.split(":");
      const g = mine.groups.find((x) => x.id === gid);
      if ((d.kind === "course" || d.kind === "cross") && placeColours(k).includes(col as never)) {
        const m = main[0];
        if (m?.off) return say(m.off);
        return act({ type: "place", card: c, colour: col as never });
      }
      // Honours and Study Pods go straight onto the group they are dropped on.
      if (d.action === "distinction" || d.action === "deans") {
        if (g && !COLOUR[g.colour].honours) return say(`${COLOUR[g.colour].short} groups can't hold a Distinction or Dean's List.`);
        if (g && !isComplete(s, g)) return say("Finish this group first: honours go on completed groups.");
        if (g && d.action === "deans" && !g.distinction) return say("A Dean's List needs a Distinction on that group first.");
        if (g) return act({ type: d.action, card: c, groupId: g.id });
      }
      if (d.action === "pod" && g) {
        if (g.pod) return say("That group already has a Study Pod.");
        if (validCount(s, g) < 1) return say("A Study Pod needs a real course in the group.");
        return act({ type: "pod", card: c, groupId: g.id });
      }
    }
    if (t.startsWith("opp:")) {
      const target = +t.slice(4);
      if (d.action === "fine") return act({ type: "fine", card: c, target });
      if (d.action === "raid") return s.players[target].hand.length ? act({ type: "raid", card: c, target }) : say("Their locker is empty.");
      if (d.action === "clawback") return s.players[target].transcript.length ? setFlow({ card: c, step: "clawback", target, picks: [] }) : say("Their bank is empty.");
      if (d.action === "snipe" || d.action === "priority") return setFlow({ card: c, step: "snipe", any: d.action === "priority", target });
    }
    if (d.kind === "credit") return act({ type: "bank", card: c });
    const ok = main.filter((o) => !o.off);
    if (!ok.length) return say(main[0]?.off ?? "That card can't be played now.");
    if (ok.length === 1) return ok[0].on();
    setFlow({ card: c, step: "enrol" });
  };
  const hd = useHandDrag(myTurn && !flow, drop);
  const drag = hd.drag;
  const dropT = hd.over;
  const dz = (key: string, cls = "") => ({ "data-drop": key, className: `${cls} ${drag ? "can-drop" : ""} ${dropT === key ? "over" : ""}` });

  // One tap does the obvious thing: bank credits, enrol single-colour courses.
  const tapHand = (c: string) => {
    if (hd.justDragged()) return;
    if (!myTurn) {
      audio.play("select");
      setSel((x) => (x === c ? null : c));
      return;
    }
    const k = s.deck[c];
    const d = DEFS[k];
    const noCourse = has(s, me, "h2") && !!TUNE.h2NoCourse && s.plays >= 3;
    if (left > 0 && d?.kind === "credit") return act({ type: "bank", card: c });
    if (left > 0 && d?.kind === "course" && !noCourse) return act({ type: "place", card: c, colour: placeColours(k)[0] });
    audio.play("select");
    setSel((x) => (x === c ? null : c));
  };

  const opts = sel && myTurn ? handOptions(s, me, sel, (f) => (setSel(null), setFlow(f)), act) : [];

  const waitingFor = pend && pend.p !== me ? s.players[pend.p].name : null;
  const waitText =
    s.phase === "pick"
      ? "Choosing halls"
      : pend && waitingFor
        ? pend.kind === "turn"
          ? `${waitingFor}'s turn`
          : pend.kind === "appeal"
            ? `${waitingFor} is deciding whether to appeal`
            : pend.kind === "pay"
              ? `${waitingFor} is paying ${s.players[pend.to].name} ${pend.amount} cr`
              : pend.kind === "settle"
                ? `${waitingFor} is settling a debt chip`
                : pend.kind === "place"
                  ? `${waitingFor} is placing a card`
                  : `${waitingFor} is discarding`
        : null;

  const last = lastPlay(s, me);
  const spotKey = last?.key ?? null;
  const handN = mine.hand.length;
  const myHall = s.rules?.halls ? mine.hall : null;
  const hallOk = !!myHall && myHall in HALLS;
  const plays = s.phase === "play" ? playsFor(s, s.turn) : 3;

  // Active powers on my turn: Hall III's seal and Hall V's peek.
  const power =
    myTurn && hallOk
      ? myHall === "h3" && mine.groups.length && (mine.seal || powerReady(s, me))
        ? { label: mine.seal ? "Move seal" : "Place seal", on: () => setFlow({ card: "", step: "seal" }) }
        : myHall === "h5" && mine.held && others.some((i) => s.players[i].hand.length)
          ? { label: "Peek & take", on: () => setFlow({ card: "", step: "peek" }) }
          : myHall === "h5" && isPeeking
            ? { label: "See their hand", on: () => setShowPeek(true) }
            : null
      : null;

  return (
    <div className={`table n${s.players.length} ${drag ? "dragging" : ""}`} onPointerDown={() => audio.unlock()}>
      <div className="table-bg" />
      <header className="topbar">
        <button className="icon-btn" onClick={() => setConfirmLeave(true)} aria-label="Leave">
          ←
        </button>
        <div className="title">
          <b>Red Bird Diaries</b>
          {s.rules?.deck === "nomercy" && <span className="code nm">No Mercy</span>}
          {client.online && <span className="code">Room {client.code}</span>}
        </div>
        <SoundToggles />
        <button className="icon-btn" onClick={() => (audio.play("open"), setLogOpen((x) => !x))} aria-label="Term diary">
          ☰
        </button>
      </header>
      {client.stale && <div className="net-note">Reconnecting to the host…</div>}

      <div className="board">
        <main className="field">
          <section className={`opps n${others.length}`}>
            {others.map((p) => (
              <div key={p} {...dz(`opp:${p}`, "opp-drop")}>
                <PlayerZone s={s} p={p} me={me} active={s.turn === p && s.phase === "play"} onOpen={() => (audio.play("open"), setPeek(p))} onHall={setHallInfo} />
              </div>
            ))}
          </section>

          <section {...dz("area", "zone mine")} style={{ ["--pc" as string]: seatColour(me) }}>
            <header className="zone-head">
              <span className="tok">
                <TokenIcon token={seatToken(me)} size={22} />
              </span>
              <span className="zone-name">{mine.name}</span>
              <HallBadge s={s} p={me} onOpen={setHallInfo} size={26} />
              <Debts s={s} p={me} />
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
                      sealed={!!mine.seal && mine.seal === g.id}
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

          <section className={`hand ${myTurn ? "live" : ""}`} data-testid="hand" style={{ ["--hn" as string]: handN }}>
            {mine.hand.map((c, i) => (
              <div
                key={c}
                className={`hand-slot ${sel === c ? "lift" : ""} ${drag === c ? "held" : ""} ${sent?.card === c ? "sent" : ""}`}
                style={{ zIndex: sel === c ? 40 : i }}
                {...hd.bind(c, s.deck[c])}
              >
                {sel === c && myTurn && !drag && (
                  <motion.div className="act-bar" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.12 }}>
                    {opts.map((o) => (
                      <button key={o.label} className={`btn sm ${o.cls ?? ""}`} disabled={!!o.off} onClick={() => (audio.play("click"), o.on())}>
                        {o.label}
                        {o.off && <small>{o.off}</small>}
                      </button>
                    ))}
                  </motion.div>
                )}
                <div className="slot-in">
                  <Card id={c} k={s.deck[c]} selected={sel === c} onClick={() => tapHand(c)} />
                </div>
              </div>
            ))}
            {!handN && <p className="none">Your hand is empty. You will draw 5 next turn.</p>}
          </section>
        </main>

        <aside className="rail">
          <div className="turn-info">
            {/* No exit animation: a "wait" presence can get stuck on the old banner when turns change fast. */}
            <motion.div key={myTurn ? "mine" : (waitText ?? "x")} className={`turn-banner ${myTurn ? "mine" : ""}`} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.16 }}>
              {myTurn ? "Your turn" : (waitText ?? "")}
            </motion.div>
            {pend && s.phase === "play" && (
              <div className={`plays ${myTurn ? "" : "theirs"}`} data-testid="plays-left" style={{ ["--pc" as string]: seatColour(s.turn) }}>
                {Array.from({ length: plays }, (_, i) => (
                  <i key={i} className={i < left ? "on" : ""} />
                ))}
                <span>
                  {myTurn ? "" : `${s.players[s.turn].name.replace(/^Bot /, "")}: `}
                  {left} play{left === 1 ? "" : "s"} left
                </span>
              </div>
            )}
            {myTurn && (
              <div className="turn-btns">
                {power && (
                  <button className="btn gold sm power-btn" onClick={() => (audio.play("click"), power.on())}>
                    <HallCrest h={myHall!} size={20} /> {power.label}
                  </button>
                )}
                {!!mine.held && (
                  <button className="btn primary sm" onClick={() => (audio.play("click"), act({ type: "draw" }))}>
                    Draw {mine.held}
                  </button>
                )}
                <button className={`btn ${left === 0 ? "primary glow" : "ghost"} end`} onClick={() => (audio.play("click"), act({ type: "end" }))}>
                  End turn
                </button>
              </div>
            )}
          </div>

          <div {...dz("play", "spot")}>
            <div className="spot-label">{drag ? "Drop here to play" : last ? last.caption : "Nothing played yet"}</div>
            <AnimatePresence mode="popLayout" initial={false}>
              {spotKey ? (
                <motion.button
                  key={spotKey + (last?.caption ?? "")}
                  className="card spot-card"
                  initial={{ opacity: 0, scale: 0.92, rotateY: 70 }}
                  animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  transition={{ type: "spring", stiffness: 260, damping: 24 }}
                  onClick={() => (audio.play("open"), setPlayed(true))}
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
            <div className="deck-mini">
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
          {myTurn && <p className="rail-tip">Drag a card onto your courses to enrol, onto your bank to bank it, onto a classmate or onto this pile to play it. You can also tap it.</p>}
        </aside>
      </div>

      <Log s={s} open={logOpen} onClose={() => setLogOpen(false)} />

      <AnimatePresence>
        {flow && <Sheet key="sheet" s={s} me={me} flow={flow} setFlow={setFlow} act={act} myTurn={myTurn} />}
        {peek !== null && <AreaPeek key="peek" s={s} p={peek} me={me} onClose={() => setPeek(null)} />}
        {played && <PlayedModal key="played" s={s} me={me} onClose={() => setPlayed(false)} />}
        {hallInfo !== null && <HallInfo key="hall" s={s} p={hallInfo} me={me} onClose={() => setHallInfo(null)} />}
        {showPeek && isPeeking && !flow && <PeekSheet key="peekhand" s={s} me={me} act={act} onClose={() => setShowPeek(false)} />}
      </AnimatePresence>

      {s.phase === "pick" && <HallPick s={s} me={me} act={act} />}
      <Prompts s={s} me={me} act={act} hold={fxBusy} />
      <Effects s={s} me={me} onBusy={setFxBusy} />
      {hd.ghost}

      <AnimatePresence>
        {toast && (
          <motion.div className="toast" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}>
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {s.phase === "over" && s.winner !== null && <Graduation s={s} me={me} client={client} onLeave={onLeave} />}
      {client instanceof HostRoom && client.state && s.phase !== "over" && isAdmin() && <AdminPanel client={client} />}

      <AnimatePresence>
        {confirmLeave && (
          <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: "none", transition: { duration: 0.14 } }} onClick={() => setConfirmLeave(false)}>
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
