// The battle table. Reads a MatchClient snapshot and renders the whole board.
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { type Card, cardFromId, cardName } from "../engine/cards";
import { type Action, type GameState, type Target, HIDDEN, canDeploy, powerOf, teamPower } from "../engine/game";
import { rulesOf, type MatchClient } from "../game/match";
import { GENERALS, TIPS } from "../data/story";
import { AtlasImage } from "./art/AtlasImage";
import { CardBack } from "./art/CardFace";
import { FieldRows, Hand, OppHand, PowerSeal, SeatBanner } from "./BoardParts";
import { DecreeModal, PickModal, promptFor } from "./Decisions";
import { BannerView, Embers, Toasts, flashCard, sfxFor, useToasts, type Banner } from "./Fx";
import { ZoomProvider } from "./zoom";
import { useCardSet } from "./art/sets";
import { audio } from "./audio";
import { CardView } from "./CardView";
import { rememberRect } from "./fly";

export interface Outcome {
  result: "win" | "loss" | "draw";
  conceded: boolean;
  view: GameState;
  myTeam: 0 | 1;
  stats: { spies: number; jokerRoundWin: boolean; kingslayer: boolean; blessed10: boolean; frugal: boolean; lostFirst: boolean; roundsWon: number };
}

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

/** What the battle screen tallies towards medals; saved with the battle. */
export interface BattleStats {
  spies: number;
  jokerRounds: number[];
  jokerRoundWin: boolean;
  kingslayer: boolean;
  blessed10: boolean;
  r1plays: number;
  roundsWon: number;
}

type StatsProps = { resumeStats?: BattleStats | null; onStats?: (s: BattleStats) => void };

export function Battle({ client, hints, onEnd, resumeStats, onStats }: { client: MatchClient; hints: boolean; onEnd: (o: Outcome) => void } & StatsProps) {
  const sub = useMemo(() => client.subscribe.bind(client), [client]);
  const snap = useSyncExternalStore(sub, () => client.snap());
  const rules = rulesOf(snap.meta);
  return (
    <ZoomProvider rules={rules}>
      <Table client={client} snap={snap} hints={hints} onEnd={onEnd} resumeStats={resumeStats} onStats={onStats} />
    </ZoomProvider>
  );
}

function Table({ client, snap, hints, onEnd, resumeStats, onStats }: { client: MatchClient; snap: ReturnType<MatchClient["snap"]>; hints: boolean; onEnd: (o: Outcome) => void } & StatsProps) {
  const { view, me, meta } = snap;
  const rules = view.rules;
  const myTeam = view.seats[me].team;
  const d = view.pending;
  const mine = snap.myTurn && d ? d : null;
  const [selected, setSelected] = useState<string[]>([]);
  const [armed, setArmed] = useState(false);
  const [menu, setMenu] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [discard, setDiscard] = useState<0 | 1 | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [quotes, setQuotes] = useState<Record<number, string | null>>({});
  const [fire, setFire] = useState(false);
  const { toasts, push } = useToasts();
  const bk = useRef(0);

  // reset selection whenever the decision changes
  useEffect(() => {
    setSelected([]);
    setArmed(false);
  }, [view.n, d?.kind, d?.seat]);

  const act = useCallback(
    (a: Action) => {
      audio.play("click");
      // Cards leaving the hand fly to the field from where they stand now.
      const out = a.type === "play" ? [a.id] : a.type === "conscript" ? a.ids : [];
      for (const id of out) rememberRect(id, document.querySelector(`.hand-slot [data-cid="${CSS.escape(id)}"]`));
      client.act(a);
    },
    [client],
  );

  // ── seat arrangement ───────────────────────────────────────────────────
  const bottom = view.seats.filter((p) => p.team === myTeam).sort((a, b) => (a.seat === me ? -1 : b.seat === me ? 1 : a.seat - b.seat));
  const top = view.seats.filter((p) => p.team !== myTeam);

  // ── newly-arrived cards (for entrance animations) ──────────────────────
  const prev = useRef<{ hand: Set<string>; field: Set<string>; n: number } | null>(null);
  const fresh = useMemo(() => {
    const hand = new Set(view.seats[me].hand.map((c) => c.id));
    const field = new Set(view.seats.flatMap((p) => p.field.map((f) => f.card.id)));
    const p = prev.current;
    const newField = new Set<string>();
    const newHand = new Set<string>();
    if (p) {
      for (const id of field) if (!p.field.has(id) && !p.hand.has(id)) newField.add(id);
      for (const id of hand) if (!p.hand.has(id) && !p.field.has(id)) newHand.add(id);
    }
    prev.current = { hand, field, n: view.n };
    return { field: newField, hand: newHand };
  }, [view, me]);

  // ── events → sound / toasts / banners / barks ──────────────────────────
  const lastN = useRef<number>(-1);
  const stats = useRef({ spies: 0, jokerRoundWin: false, kingslayer: false, blessed10: false, r1plays: 0, roundsWon: 0, ...resumeStats, jokerRounds: new Set<number>(resumeStats?.jokerRounds ?? []) });
  const ended = useRef(false);
  const bark = useCallback(
    (seat: number, kind: "intro" | "roundWin" | "roundLose" | "win" | "lose" | "pass") => {
      const gid = meta.seats[seat]?.generalId;
      const g = gid ? GENERALS[gid] : null;
      if (!g || meta.seats[seat].ctl.kind !== "ai") return;
      const l = g.lines[kind];
      const text = Array.isArray(l) ? pick(l) : l;
      setQuotes((q) => ({ ...q, [seat]: text }));
      window.setTimeout(() => setQuotes((q) => (q[seat] === text ? { ...q, [seat]: null } : q)), 4200);
    },
    [meta],
  );

  useEffect(() => {
    const evs = view.log;
    if (lastN.current < 0) {
      lastN.current = evs.length ? evs[evs.length - 1].n : 0;
      for (const p of top) window.setTimeout(() => bark(p.seat, "intro"), 900);
      return;
    }
    const fresh = evs.filter((e) => e.n > lastN.current);
    if (!fresh.length) return;
    lastN.current = fresh[fresh.length - 1].n;
    let sounds = 0;
    fresh.forEach((e, i) => {
      const s = sfxFor(e, myTeam, view);
      if (s && sounds < 4) {
        sounds++;
        window.setTimeout(() => audio.play(s), i * 140);
      }
      const theirs = e.seat !== undefined && view.seats[e.seat]?.team !== myTeam;
      const byMe = e.seat === me;
      switch (e.type) {
        case "stun":
        case "protect":
        case "banish":
          if (e.target) flashCard(e.target.id, e.type);
          if (!byMe) push(e.text, e.type === "protect" ? (theirs ? "info" : "good") : theirs ? "bad" : "good");
          if (byMe && e.type === "banish" && e.ids?.[0] && cardFromId(e.ids[0]).rank === "K") stats.current.kingslayer = true;
          break;
        case "play":
        case "hire":
          if (e.ids?.[0]) flashCard(e.ids[0], "play");
          if (byMe && view.round === 1 && e.type === "play") stats.current.r1plays++;
          if (theirs && e.type === "hire") push(e.text, "info");
          break;
        case "spy":
          if (byMe) stats.current.spies++;
          push(e.text, theirs ? "info" : "gold");
          break;
        case "joker":
          setFire(true);
          window.setTimeout(() => setFire(false), 4200);
          if (byMe && e.round) stats.current.jokerRounds.add(e.round);
          push(e.text, "bad");
          break;
        case "command":
        case "recharge":
          push(e.text, theirs ? "bad" : "gold");
          break;
        case "decree":
          if (!byMe) push(e.text, "info");
          break;
        case "recover":
          if (!byMe) push(e.text, "info");
          break;
        case "pass":
          if (!byMe) push(e.text, "info");
          if (e.seat !== undefined && theirs && Math.random() < 0.6) bark(e.seat, "pass");
          break;
        case "autopass":
          push(e.text, "info");
          break;
        case "roundEnd": {
          const w = e.winner;
          const [a, b] = e.power ?? [0, 0];
          const mp = myTeam === 0 ? a : b;
          const tp = myTeam === 0 ? b : a;
          if (w === myTeam) {
            stats.current.roundsWon++;
            if (e.round && stats.current.jokerRounds.has(e.round)) stats.current.jokerRoundWin = true;
          }
          if (view.phase !== "over" || fresh.every((x) => x.type !== "matchEnd"))
            setBanner({ k: ++bk.current, title: w === null || w === undefined ? "A Bitter Tie" : w === myTeam ? "The Round Is Yours" : "The Round Is Lost", sub: `${mp} to ${tp}${w === null || w === undefined ? " · a tie is ruin for both" : ""}`, tone: w === null || w === undefined ? "even" : w === myTeam ? "good" : "bad" });
          for (const p of top) bark(p.seat, w === p.team ? "roundWin" : "roundLose");
          break;
        }
        case "matchEnd": {
          const won = view.winner === myTeam;
          const draw = view.winner === "draw";
          window.setTimeout(() => setBanner({ k: ++bk.current, title: draw ? "Neither Side Prevails" : won ? "Victory" : "Defeat", sub: draw ? "Both hosts lie broken upon the field." : won ? "The field is yours, traveler." : "Your banners fall.", tone: draw ? "even" : won ? "gold" : "bad" }), 400);
          for (const p of top) bark(p.seat, won ? "lose" : "win");
          break;
        }
      }
    });
    // blessed medal check
    for (const p of view.seats) if (p.team === myTeam) for (const f of p.field) if (f.blessed && powerOf(f, rules) >= 10) stats.current.blessed10 = true;
    onStats?.({ ...stats.current, jokerRounds: [...stats.current.jokerRounds] });
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // match over → report after the banner
  useEffect(() => {
    if (view.phase !== "over" || ended.current) return;
    ended.current = true;
    const t = window.setTimeout(() => {
      const r = view.winner === "draw" ? "draw" : view.winner === myTeam ? "win" : "loss";
      const st = stats.current;
      onEnd({
        result: r,
        conceded: false,
        view,
        myTeam,
        stats: {
          spies: st.spies,
          jokerRoundWin: st.jokerRoundWin,
          kingslayer: st.kingslayer,
          blessed10: st.blessed10,
          frugal: view.results[0]?.winner === myTeam && st.r1plays <= 3,
          lostFirst: view.results[0]?.winner !== myTeam,
          roundsWon: st.roundsWon,
        },
      });
    }, 3600);
    return () => clearTimeout(t);
  }, [view.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const concede = () => {
    setMenu(false);
    ended.current = true;
    const st = stats.current;
    onEnd({ result: "loss", conceded: true, view, myTeam, stats: { spies: st.spies, jokerRoundWin: false, kingslayer: false, blessed10: false, frugal: false, lostFirst: true, roundsWon: st.roundsWon } });
  };

  // ── interaction ────────────────────────────────────────────────────────
  const handMode: "play" | "multi" | null = mine ? (mine.kind === "turn" || mine.kind === "extra" ? "play" : mine.kind === "muster" || mine.kind === "conscript" ? "multi" : null) : null;
  const multiMax = mine?.kind === "muster" ? mine.max : mine?.kind === "conscript" ? mine.count : 0;
  const onSelect = (id: string) => {
    audio.play("select");
    if (handMode === "play") setSelected([id]);
    else if (handMode === "multi")
      setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < multiMax ? [...s, id] : multiMax === 1 ? [id] : s));
  };
  const blocked = useMemo(
    () => new Set(handMode === "play" ? view.seats[me].hand.filter((c) => !canDeploy(view, me, c)).map((c) => c.id) : []),
    [handMode, view, me],
  );
  const onBlocked = () => {
    audio.play("error");
    push("One Espiya is all a general may send in a round. Keep this one for the next.", "info");
  };
  const onPlay = (id: string) => {
    if (handMode === "play") act({ type: "play", id });
    else onSelect(id);
  };
  // Steady props, so the field rows need not draw themselves again on every touch of the hand.
  const targets: Target[] = useMemo(() => (mine && (mine.kind === "protect" || mine.kind === "stun" || mine.kind === "banish") ? mine.targets : []), [mine]);
  const onTarget = useCallback((t: Target) => act({ type: "target", target: t }), [act]);

  // keyboard: Enter deploys, Esc clears
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelected([]);
        setMenu(false);
        setLogOpen(false);
      }
      if (e.key === "Enter" && handMode === "play" && selected[0]) act({ type: "play", id: selected[0] });
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [handMode, selected, act]);

  const cardSet = useCardSet();
  const tp = [teamPower(view, 0), teamPower(view, 1)];
  const myP = tp[myTeam];
  const theirP = tp[1 - myTeam];
  const prompt = mine ? promptFor(mine, view, selected, cardSet) : null;
  const waitingOn = d && !snap.myTurn ? view.seats[d.seat].name : null;
  // The herald: the last few things done upon the field, so that a quick
  // run of moves by other generals can still be followed.
  const herald = useMemo(() => {
    const SHOWN = new Set(["play", "spy", "hire", "stun", "protect", "banish", "pass", "autopass", "command", "recharge", "recover", "decree", "conscript", "joker"]);
    return view.log.filter((e) => SHOWN.has(e.type) && (e.priv === undefined || e.priv === me) && e.round === view.round).slice(-3);
  }, [view.log, view.round, me]);
  const hint = hints && mine?.kind === "turn" ? coachHint(view, me) : null;
  const myHand = view.seats[me].hand.filter((c) => !c.id.startsWith(HIDDEN));

  return (
    <div className={`battle seats-${view.seats.length}`}>
      <div className="battle-bg">
        <AtlasImage variant="table" />
      </div>
      <div className="table-felt" />
      <div className="table-candle" />
      <LayoutGroup>
        {/* ── top: the enemy ─────────────────────────────────────── */}
        <div className="side top">
          {top.map((p) => (
            <div className="seat-col" key={p.seat}>
              <div className="seat-head">
                <SeatBanner info={meta.seats[p.seat]} seat={p.seat} view={view} active={d?.seat === p.seat} thinking={snap.thinking === p.seat} mine={false} canCommand={false} side="top" quote={quotes[p.seat]} />
                <OppHand count={p.hand.length} small={view.seats.length > 2} />
              </div>
              <FieldRows view={view} seat={p.seat} rules={rules} flip targets={targets} onTarget={onTarget} newIds={fresh.field} fromTop />
            </div>
          ))}
        </div>

        {/* ── the centre line ───────────────────────────────────── */}
        <div className="midline">
          <button className="pile draw-pile" title={`${view.draw.length} cards in the Draw Pile`} onClick={() => setLogOpen(true)}>
            <div className="stack">
              {Array.from({ length: Math.min(4, Math.ceil(view.draw.length / 6)) }, (_, i) => (
                <div key={i} className="stack-card" style={{ transform: `translate(${i * -1.5}px, ${i * -1.5}px)` }}>
                  <CardBack />
                </div>
              ))}
            </div>
            <span>{view.draw.length}</span>
          </button>
          <div className="score">
            <div className="score-side">
              <small>{view.seats.length > 2 ? "Your team" : "You"}</small>
              <PowerSeal value={myP} lead={myP > theirP} label="your" />
            </div>
            <div className="round-mark">
              <span>Round</span>
              <b>{["I", "II", "III", "IV", "V"][view.round - 1] ?? view.round}</b>
              <div className="pips">
                {view.results.map((r, i) => (
                  <i key={i} className={r.winner === null ? "even" : r.winner === myTeam ? "won" : "lost"} />
                ))}
              </div>
            </div>
            <div className="score-side">
              <small>{view.seats.length > 2 ? "Enemy" : top[0]?.name.split(" ")[0]}</small>
              <PowerSeal value={theirP} lead={theirP > myP} label="enemy" />
            </div>
          </div>
          <div className="discards">
            <button className="pile disc" onClick={() => setDiscard(myTeam)} title="Your discard pile">
              <span className="disc-n">{view.teams[myTeam].discard.length}</span>
              <small>Fallen</small>
            </button>
            <button className="pile disc enemy" onClick={() => setDiscard((1 - myTeam) as 0 | 1)} title="Enemy discard pile">
              <span className="disc-n">{view.teams[1 - myTeam].discard.length}</span>
              <small>Their fallen</small>
            </button>
          </div>
        </div>

        {/* ── bottom: you (and ally) ────────────────────────────── */}
        <div className="side bottom">
          {bottom.map((p) => (
            <div className="seat-col" key={p.seat}>
              <FieldRows view={view} seat={p.seat} rules={rules} flip={false} targets={targets} onTarget={onTarget} newIds={fresh.field} fromTop={false} />
              {p.seat !== me && (
                <div className="seat-head ally">
                  <SeatBanner info={meta.seats[p.seat]} seat={p.seat} view={view} active={d?.seat === p.seat} thinking={snap.thinking === p.seat} mine={false} canCommand={false} side="bottom" quote={quotes[p.seat]} />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* ── my hand and controls ──────────────────────────────── */}
        <div className="dock">
          <div className="dock-left">
            <SeatBanner
              info={meta.seats[me]}
              seat={me}
              view={view}
              active={d?.seat === me}
              thinking={false}
              mine
              canCommand={!!mine && mine.kind === "turn" && !!view.seats[me].command && !view.seats[me].commandUsed && rules.commands}
              onCommand={() => {
                if (armed) act({ type: "command" });
                else {
                  audio.play("select");
                  setArmed(true);
                }
              }}
              side="bottom"
            />
            {armed && <div className="armed-tip">Touch it once more to give the Command</div>}
          </div>
          <Hand cards={myHand} rules={rules} selectable={!!handMode} selected={selected} onSelect={onSelect} onPlay={onPlay} newIds={fresh.hand} blocked={blocked} onBlocked={onBlocked} onDrop={handMode === "play" ? (id) => act({ type: "play", id }) : undefined} />
          <div className="dock-right">
            {herald.length > 0 && view.seats.length > 2 && (
              <ol className="herald" aria-live="polite">
                <AnimatePresence initial={false}>
                  {herald.map((e, i) => (
                    <motion.li
                      key={e.n}
                      layout
                      className={`${i === herald.length - 1 ? "now" : ""} ${e.seat !== undefined && view.seats[e.seat]?.team === myTeam ? "ours" : "theirs"}`}
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      {e.text}
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ol>
            )}
            <AnimatePresence mode="wait">
              {prompt ? (
                <motion.div key={`${mine!.kind}`} className="prompt" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                  <h3>{prompt.title}</h3>
                  <p>{prompt.sub}</p>
                  <div className="prompt-btns">
                    {mine!.kind === "turn" && (
                      <>
                        {selected[0] && (
                          <button className="btn gold" onClick={() => act({ type: "play", id: selected[0] })}>
                            Deploy
                          </button>
                        )}
                        <button className="btn ghost" onClick={() => act({ type: "pass" })}>
                          Pass
                        </button>
                      </>
                    )}
                    {mine!.kind === "extra" && (
                      <>
                        {selected[0] && (
                          <button className="btn gold" onClick={() => act({ type: "play", id: selected[0] })}>
                            Deploy
                          </button>
                        )}
                        {mine!.kind === "extra" && mine!.hire && view.draw.length > 0 && (
                          <button className="btn gold" onClick={() => act({ type: "hire" })}>
                            Hire a sword
                          </button>
                        )}
                        {(mine!.optional || !view.seats[me].hand.length) && (
                          <button className="btn ghost" onClick={() => act({ type: "skip" })}>
                            Keep the coin
                          </button>
                        )}
                      </>
                    )}
                    {(mine!.kind === "protect" || mine!.kind === "stun" || mine!.kind === "banish") && mine!.optional && (
                      <button className="btn ghost" onClick={() => act({ type: "skip" })}>
                        {mine!.kind === "stun" ? "Hold fire" : "Skip"}
                      </button>
                    )}
                    {mine!.kind === "muster" && (
                      <button className="btn gold" onClick={() => act({ type: "muster", ids: selected })}>
                        {selected.length ? `Send away ${selected.length}` : "Keep my hand"}
                      </button>
                    )}
                    {mine!.kind === "conscript" && (
                      <button className="btn gold" disabled={selected.length !== mine!.count} onClick={() => act({ type: "conscript", ids: selected })}>
                        Into the fire ({selected.length}/{mine!.count})
                      </button>
                    )}
                  </div>
                  {hint && <div className="coach">{hint}</div>}
                </motion.div>
              ) : (
                <motion.div key="wait" className="prompt waiting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  {view.phase === "over" ? <h3>The dust settles</h3> : waitingOn ? (
                    <>
                      <h3>{waitingOn}</h3>
                      <p className="dots">ponders</p>
                    </>
                  ) : (
                    <h3>…</h3>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </LayoutGroup>

      {/* ── chrome ─────────────────────────────────────────────── */}
      <div className="chrome">
        <button className="icon-btn" onClick={() => setMenu(true)} aria-label="Menu">
          <svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
        <button className="icon-btn" onClick={() => setLogOpen((o) => !o)} aria-label="Chronicle">
          <svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 3h10l3 3v15H6z M9 9h7M9 13h7M9 17h5" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinejoin="round" /></svg>
        </button>
        {snap.net && <span className="net-badge">{snap.net}</span>}
      </div>

      <Toasts toasts={toasts} />
      <Embers on={fire} />

      <AnimatePresence>
        {mine && (mine.kind === "study" || mine.kind === "recover") && mine.options.length > 0 && <PickModal key="pick" d={mine} rules={rules} onPick={(id) => act({ type: "pick", id })} />}
        {mine && mine.kind === "decree" && <DecreeModal key="decree" rules={rules} onSuit={(s) => act({ type: "suit", suit: s })} />}
      </AnimatePresence>

      <AnimatePresence>
        {logOpen && (
          <motion.aside className="chronicle" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", stiffness: 260, damping: 30 }}>
            <header>
              <h3>The Chronicle</h3>
              <button className="icon-btn" onClick={() => setLogOpen(false)} aria-label="Close">✕</button>
            </header>
            <ol>
              {view.log
                .slice(-60)
                .reverse()
                .map((e) => (
                  <li key={e.n} className={`ev ev-${e.type} ${e.seat !== undefined && view.seats[e.seat]?.team === myTeam ? "ours" : "theirs"}`}>
                    {e.text}
                    {e.priv === me && e.ids && e.ids.length > 0 && <em> ({e.ids.map((id) => cardName(cardFromId(id))).join(", ")})</em>}
                  </li>
                ))}
            </ol>
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {discard !== null && (
          <motion.div className="modal-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDiscard(null)}>
            <motion.div className="pick-modal wide" initial={{ y: 30 }} animate={{ y: 0 }} onClick={(e) => e.stopPropagation()}>
              <h2>{discard === myTeam ? "Your Fallen" : "The Enemy's Fallen"}</h2>
              {view.teams[discard].discard.length === 0 ? (
                <p>None have fallen yet.</p>
              ) : (
                <div className="pick-row grid">
                  {view.teams[discard].discard.map((c: Card) => (
                    <CardView key={c.id} card={c} rules={rules} className="mini-card" layout={false} />
                  ))}
                </div>
              )}
              <button className="btn ghost" onClick={() => setDiscard(null)}>
                Close
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {menu && (
          <motion.div className="modal-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMenu(false)}>
            <motion.div className="menu-sheet" initial={{ scale: 0.92 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()}>
              <h2>The War Council</h2>
              <button className="btn gold" onClick={() => setMenu(false)}>
                Return to battle
              </button>
              <SoundToggles />
              <div className="menu-rules">
                <b>Remember</b>
                <ul>
                  <li>When every general has passed, the greater power takes the round. A tie is ruin for both.</li>
                  <li>Your hand is kept from round to round{rules.roundDraw ? `, with ${rules.roundDraw} fresh card at each new round` : ""}. Two rounds of three win the war.</li>
                  <li>Press and hold any card to look upon it closely.</li>
                </ul>
              </div>
              <button className="btn danger" onClick={concede}>
                {meta.mode === "online" ? "Leave the table" : "Yield the match"}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <BannerView banner={banner} onDone={useCallback(() => setBanner(null), [])} />

      <AnimatePresence>
        {snap.curtain && (
          <motion.div className="curtain" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="curtain-inner">
              <p>Pass the device to</p>
              <h1>{snap.curtain}</h1>
              <p className="muted">Let no other eyes look upon it. The cards of the other general are hidden.</p>
              <button
                className="btn gold big"
                onClick={() => {
                  audio.play("slide");
                  client.reveal();
                }}
              >
                I am {snap.curtain}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SoundToggles() {
  const [, force] = useState(0);
  const s = audio.settings;
  return (
    <div className="sound-toggles">
      <label>
        Effects
        <input type="range" min={0} max={1} step={0.05} value={s.sfx} onChange={(e) => { audio.set("sfx", +e.target.value); force((x) => x + 1); }} />
      </label>
      <label>
        Music
        <input type="range" min={0} max={1} step={0.05} value={s.music} onChange={(e) => { audio.set("music", +e.target.value); force((x) => x + 1); }} />
      </label>
    </div>
  );
}

/** Brief counsel for the newly come, fitted to the moment. */
function coachHint(v: GameState, me: number): string | null {
  const team = v.seats[me].team;
  const mine = teamPower(v, team);
  const theirs = teamPower(v, (1 - team) as 0 | 1);
  const foes = v.seats.filter((p) => p.team !== team);
  const allPassed = foes.every((p) => p.passed);
  const myHand = v.seats[me].hand.length;
  const theirHand = foes.reduce((a, p) => a + p.hand.length, 0);
  const wins = v.teams[team].wins;
  if (allPassed && mine > theirs) return "Your foe has passed, and you lead. Pass now, and the round is yours without spending another card.";
  if (allPassed) return `Your foe has passed. You need ${theirs - mine + 1} more power to take the round, or you may let it go and keep your cards.`;
  if (v.round === 1 && mine - theirs >= 8) return "You lead by a goodly margin. To pass early saves cards for the rounds ahead.";
  if (v.round > 1 && wins === 1 && myHand < theirHand - 2) return "You have won a round already. Make them spend, for every card they burn now is one fewer in the last.";
  if (theirs - mine >= 10 && v.round === 1) return "Far behind? At times it is wiser to yield the round and keep your cards for the two to come.";
  return TIPS[(v.round * 3 + myHand) % TIPS.length];
}
