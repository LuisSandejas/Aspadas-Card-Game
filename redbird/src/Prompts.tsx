import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { ActionIcon, DebtChip, HallCrest } from "./art";
import { audio } from "./audio";
import { payChoice, settleChoice } from "./bot";
import { Card, CardFace } from "./Card";
import { COLOUR, DEFS } from "./engine/cards";
import { type Action, type GameState, type Hit, TOKEN, payables, settleables, tokenReady, valueOf } from "./engine/game";

function hitText(s: GameState, h: Hit): { title: string; body: string; icon: string } {
  const who = s.players[h.from].name;
  const src = DEFS[s.deck[h.source]];
  switch (h.kind) {
    case "pay":
      return { title: h.label, body: `${who} wants ${h.amount} cr from you.`, icon: src?.action ?? "fine" };
    case "transfer": {
      const g = s.players[h.to].groups.find((g) => g.id === h.groupId);
      return { title: "Credit Transfer", body: `${who} wants your completed ${g ? COLOUR[g.colour].short : ""} group.`, icon: "transfer" };
    }
    case "snipe":
      return h.any
        ? { title: "Priority Enrolment", body: `${who} wants your ${DEFS[s.deck[h.cardId]]?.name ?? "course"}, even from a finished group.`, icon: "priority" }
        : { title: "Waitlist Snipe", body: `${who} wants your ${DEFS[s.deck[h.cardId]]?.name ?? "course"}.`, icon: "snipe" };
    case "swap":
      return { title: "Add/Drop", body: `${who} wants to swap their ${DEFS[s.deck[h.mine]]?.name} for your ${DEFS[s.deck[h.theirs]]?.name}.`, icon: "adddrop" };
    case "claw":
      return { title: "Bursary Clawback", body: `${who} wants ${h.picks.reduce((a, c) => a + valueOf(s, c), 0)} cr of notes from your bank.`, icon: "clawback" };
    case "raid":
      return { title: "Locker Raid", body: `${who} wants every card in your hand.`, icon: "raid" };
  }
}

export function payOk(s: GameState, p: number, amount: number, pick: string[]): boolean {
  const all = payables(s, p);
  const total = pick.reduce((a, c) => a + valueOf(s, c), 0);
  if (total < amount) return pick.length === all.length;
  const smallest = Math.min(...pick.map((c) => valueOf(s, c)));
  return total - smallest < amount;
}

export function Prompts({ s, me, act, hold }: { s: GameState; me: number; act: (a: Action) => void; hold?: boolean }) {
  const d = s.pending;
  // let the splash in front finish first, but never wait long
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    setWaited(false);
    const t = setTimeout(() => setWaited(true), 3200);
    return () => clearTimeout(t);
  }, [s.n]);
  const mine = !!d && d.p === me && d.kind !== "turn" && s.phase === "play" && (!hold || waited);
  useEffect(() => {
    if (mine) audio.play(d!.kind === "appeal" ? "gavel" : "open");
  }, [mine, d?.kind, s.n]);
  // No exit animation: a leaving prompt that lingers (fast changes can strand one) would sit on top of the new one and eat its taps.
  return mine ? (
    <motion.div key={d!.kind + s.n} className="scrim prompt-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.14 }}>
      {body(s, me, act)}
    </motion.div>
  ) : null;
}

function body(s: GameState, me: number, act: (a: Action) => void) {
  const d = s.pending!;
  switch (d.kind) {
    case "appeal":
      return <AppealPrompt s={s} me={me} act={act} />;
    case "pay":
      return <PayPrompt s={s} me={me} act={act} />;
    case "settle":
      return <SettlePrompt s={s} me={me} act={act} />;
    case "place":
      return <PlacePrompt s={s} act={act} />;
    case "discard":
      return <DiscardPrompt s={s} me={me} act={act} />;
    default:
      return null;
  }
}

function AppealPrompt({ s, me, act }: { s: GameState; me: number; act: (a: Action) => void }) {
  const d = s.pending as Extract<GameState["pending"], { kind: "appeal" }>;
  const h = d.hit;
  const appeals = s.players[me].hand.filter((c) => s.deck[c] === "A_appeal");
  const token = tokenReady(s, me, h);
  const defending = h.to === me;
  const t = hitText(s, h);
  return (
    <motion.div className="sheet prompt appeal" initial={{ scale: 0.8, rotate: -2 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 18 }}>
      <div className="prompt-icon">
        <ActionIcon id={(defending ? t.icon : "appeal") as never} size={64} />
      </div>
      <h3>{defending ? (d.appeals ? "They appealed your appeal!" : t.title) : "They appealed your card!"}</h3>
      <p>{defending ? t.body : `${s.players[h.to].name} played an Academic Appeal against your ${t.title}.`}</p>
      <p className="hint">
        You hold {appeals.length} Academic Appeal{appeals.length === 1 ? "" : "s"}
        {token ? " and your Student Union token" : ""}.
      </p>
      <div className="row">
        <button className="btn ghost" onClick={() => (audio.play("click"), act({ type: "accept" }))}>
          {defending ? "Accept it" : "Let it stand"}
        </button>
        {token && (
          <button className="btn gold token-btn" onClick={() => act({ type: "appeal", card: TOKEN })}>
            <HallCrest h="h7" size={22} /> Use the token
          </button>
        )}
        {appeals.length > 0 && (
          <button className="btn primary big" onClick={() => act({ type: "appeal", card: appeals[0] })}>
            Appeal!
          </button>
        )}
      </div>
    </motion.div>
  );
}

function PayPrompt({ s, me, act }: { s: GameState; me: number; act: (a: Action) => void }) {
  const d = s.pending as Extract<GameState["pending"], { kind: "pay" }>;
  const all = useMemo(() => payables(s, me), [s.n]);
  const [pick, setPick] = useState<string[]>(() => payChoice(s, me, d.amount));
  const total = pick.reduce((a, c) => a + valueOf(s, c), 0);
  const ok = payOk(s, me, d.amount, pick);
  const worth = all.reduce((a, c) => a + valueOf(s, c), 0);
  const fromTranscript = new Set(s.players[me].transcript);
  const toggle = (c: string) => {
    audio.play("select");
    setPick((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  };
  const section = (title: string, cards: string[]) =>
    cards.length > 0 && (
      <>
        <div className="step">{title}</div>
        <div className="pay-cards">
          {cards.map((c) => (
            <Card key={c} k={s.deck[c]} small layout={false} selected={pick.includes(c)} onClick={() => toggle(c)} />
          ))}
        </div>
      </>
    );
  return (
    <motion.div className="sheet prompt pay" initial={{ y: 60 }} animate={{ y: 0 }}>
      <h3>
        Pay {s.players[d.to].name} <span className="amt">{d.amount} cr</span>
      </h3>
      <p className="hint">{d.label}. Choose what to hand over. No change is given.</p>
      {section("Transcript", all.filter((c) => fromTranscript.has(c)))}
      {section("Course area (the receiver keeps them)", all.filter((c) => !fromTranscript.has(c)))}
      <div className="pay-foot">
        <div className={`pay-total ${total >= d.amount ? "ok" : ""}`}>
          {total} / {d.amount} cr
        </div>
        {worth < d.amount && <span className="hint">You can't cover it: hand over everything.</span>}
        <button className="btn ghost" onClick={() => setPick(payChoice(s, me, d.amount))}>
          Suggest
        </button>
        {worth < d.amount && (
          <button className="btn ghost" onClick={() => setPick(all.slice())}>
            Everything
          </button>
        )}
        <button
          className="btn primary big"
          disabled={!ok}
          onClick={() => {
            audio.play("coin");
            act({ type: "pay", cards: pick });
          }}
        >
          {ok ? "Pay" : total < d.amount ? "Not enough" : "Too much"}
        </button>
      </div>
    </motion.div>
  );
}

/** No Mercy: settle a debt chip from your hand. */
function SettlePrompt({ s, me, act }: { s: GameState; me: number; act: (a: Action) => void }) {
  const d = s.pending as Extract<GameState["pending"], { kind: "settle" }>;
  const all = useMemo(() => settleables(s, me), [s.n]);
  const [pick, setPick] = useState<string[]>(() => settleChoice(s, me, d.amount));
  const total = pick.reduce((a, c) => a + valueOf(s, c), 0);
  const worth = all.reduce((a, c) => a + valueOf(s, c), 0);
  const ok = total >= d.amount ? total - Math.min(...pick.map((c) => valueOf(s, c))) < d.amount : pick.length === all.length;
  const free = s.players[me].hand.filter((c) => !all.includes(c));
  return (
    <motion.div className="sheet prompt pay settle" initial={{ y: 60 }} animate={{ y: 0 }}>
      <h3>
        <DebtChip size={30} /> Settle your debt to {s.players[d.to].name} <span className="amt">{d.amount} cr</span>
      </h3>
      <p className="hint">Hand over cards from your hand. {s.players[d.to].name} plays them at once: courses join their area, the rest is banked.</p>
      <div className="pay-cards">
        {all.map((c) => (
          <Card key={c} k={s.deck[c]} small layout={false} selected={pick.includes(c)} onClick={() => (audio.play("select"), setPick((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c])))} />
        ))}
        {free.map((c) => (
          <Card key={c} k={s.deck[c]} small layout={false} dim />
        ))}
      </div>
      {free.length > 0 && <p className="hint">A Free Elective can't settle a debt.</p>}
      <div className="pay-foot">
        <div className={`pay-total ${total >= d.amount ? "ok" : ""}`}>
          {total} / {d.amount} cr
        </div>
        {worth < d.amount && <span className="hint">Not enough: hand over everything you can, and the rest is torn up.</span>}
        <button className="btn ghost" onClick={() => setPick(settleChoice(s, me, d.amount))}>
          Suggest
        </button>
        <button className="btn primary big" disabled={!ok} onClick={() => (audio.play("coin"), act({ type: "settle", cards: pick }))}>
          {ok ? "Settle" : total < d.amount ? "Not enough" : "Too much"}
        </button>
      </div>
    </motion.div>
  );
}

function PlacePrompt({ s, act }: { s: GameState; act: (a: Action) => void }) {
  const d = s.pending as Extract<GameState["pending"], { kind: "place" }>;
  return (
    <motion.div className="sheet prompt place" initial={{ y: 60 }} animate={{ y: 0 }}>
      <h3>Where does it go?</h3>
      <div className="sheet-card">
        <div className="big-card">
          <CardFace k={s.deck[d.card]} />
        </div>
        <p className="hint">You received {DEFS[s.deck[d.card]].name}. Choose which colour it counts as.</p>
      </div>
      <div className="colour-grid">
        {d.options.map((c) => (
          <button key={c} className="colour-btn" style={{ background: COLOUR[c].hex, color: COLOUR[c].ink }} onClick={() => (audio.play("place"), act({ type: "receive", colour: c }))}>
            {COLOUR[c].short}
          </button>
        ))}
      </div>
    </motion.div>
  );
}

function DiscardPrompt({ s, me, act }: { s: GameState; me: number; act: (a: Action) => void }) {
  const d = s.pending as Extract<GameState["pending"], { kind: "discard" }>;
  const [pick, setPick] = useState<string[]>([]);
  const hand = s.players[me].hand;
  return (
    <motion.div className="sheet prompt discard" initial={{ y: 60 }} animate={{ y: 0 }}>
      <h3>Too many cards!</h3>
      <p className="hint">
        {hand.length - d.count > 0 ? `Your bag holds ${hand.length - d.count}.` : "Let one go."} Discard {d.count} ({pick.length}/{d.count} chosen).
      </p>
      <div className="pay-cards">
        {hand.map((c) => (
          <Card
            key={c}
            k={s.deck[c]}
            small
            layout={false}
            selected={pick.includes(c)}
            onClick={() => {
              audio.play("select");
              setPick((p) => (p.includes(c) ? p.filter((x) => x !== c) : p.length < d.count ? [...p, c] : p));
            }}
          />
        ))}
      </div>
      <button className="btn primary big" disabled={pick.length !== d.count} onClick={() => act({ type: "discard", cards: pick })}>
        Discard
      </button>
    </motion.div>
  );
}
