// What a card in your hand can do, and the pickers for cards that need a target.
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { TokenIcon } from "./art";
import { audio } from "./audio";
import { Card, CardFace, ruleOf } from "./Card";
import { COLOUR, DEFS, placeColours } from "./engine/cards";
import { type Action, type GameState, fee, has, isComplete, ohGroups, playable, playsLeft, tableWorth, validCount, valueOf } from "./engine/game";
import { TUNE } from "./engine/halls";
import { GroupView } from "./Zones";
import { seatColour, seatToken } from "./seats";

export type Flow =
  | { card: string; where: "area" }
  | { card: string; step: "oh"; group?: string; target?: number; surges: number }
  | { card: string; step: "pickGroup"; kind: "transfer" | "distinction" | "deans" | "pod" }
  | { card: string; step: "snipe"; any?: boolean; target?: number }
  | { card: string; step: "clawback"; target?: number; picks: string[] }
  | { card: string; step: "raid" }
  | { card: string; step: "seal" }
  | { card: string; step: "peek" }
  | { card: string; step: "adddrop"; mine?: string }
  | { card: string; step: "fine" }
  | { card: string; step: "enrol" };

export interface Opt {
  label: string;
  sub?: string;
  off?: string;
  cls?: string;
  on: () => void;
}

/** The choices for a card in hand, shown right above it. */
export function handOptions(s: GameState, me: number, card: string, setFlow: (f: Flow) => void, go: (a: Action) => void): Opt[] {
  const k = s.deck[card];
  const d = DEFS[k];
  const left = playsLeft(s);
  const others = s.players.map((_, i) => i).filter((i) => i !== me);
  const noPlays = left <= 0 ? "No plays left" : undefined;
  const extraNoCourse = has(s, me, "h2") && !!TUNE.h2NoCourse && s.plays >= 3 ? "Your extra play can't enrol" : undefined;
  const opts: Opt[] = [];
  if (!d) return opts;
  if (d.kind === "course" || d.kind === "cross") {
    const cs = placeColours(k);
    if (cs.length <= 2) for (const c of cs) opts.push({ label: `Enrol · ${COLOUR[c].short}`, on: () => go({ type: "place", card, colour: c }), cls: "primary", off: noPlays ?? extraNoCourse });
    else opts.push({ label: "Enrol…", sub: "choose a colour", on: () => setFlow({ card, step: "enrol" }), cls: "primary", off: noPlays ?? extraNoCourse });
  }
  if (d.kind === "oh") {
    const gs = ohGroups(s, me, card);
    opts.push({
      label: d.any ? "Charge a classmate" : "Hold Office Hours",
      on: () => setFlow({ card, step: "oh", surges: 0, group: gs.length === 1 ? gs[0].id : undefined }),
      cls: "primary",
      off: noPlays ?? (gs.length ? undefined : "Needs a matching group"),
    });
  }
  if (d.kind === "action") {
    const ok = playable(s, me, card);
    const a = d.action!;
    const done = s.players[me].groups.filter((g) => isComplete(s, g));
    const honourWhy =
      !done.length
        ? "Needs a completed group"
        : !done.some((g) => COLOUR[g.colour].honours)
          ? "Sci Labs and Research can't hold honours"
          : a === "deans"
            ? "Needs a group with a Distinction"
            : "Your groups already have one";
    const why =
      noPlays ??
      (ok
        ? undefined
        : a === "surge"
          ? "Play with Office Hours"
          : a === "appeal"
            ? "Kept for when you are targeted"
            : a === "distinction" || a === "deans"
              ? honourWhy
              : a === "pod"
                ? "Needs one of your groups"
                : a === "clawback"
                  ? "No one has banked anything"
                  : a === "raid"
                    ? "Every hand is empty"
                    : "No target yet");
    opts.push({
      label: "Play",
      cls: "primary",
      off: why,
      on: () => {
        if (a === "typhoon") go({ type: "typhoon", card });
        else if (a === "allnighter") go({ type: "allnighter", card });
        else if (a === "fine") {
          if (others.length === 1 || has(s, me, "h9")) go({ type: "fine", card, target: others[0] });
          else setFlow({ card, step: "fine" });
        } else if (a === "snipe") setFlow({ card, step: "snipe" });
        else if (a === "priority") setFlow({ card, step: "snipe", any: true });
        else if (a === "adddrop") setFlow({ card, step: "adddrop" });
        else if (a === "clawback") setFlow({ card, step: "clawback", picks: [], target: others.length === 1 ? others[0] : undefined });
        else if (a === "raid") {
          if (others.length === 1) go({ type: "raid", card, target: others[0] });
          else setFlow({ card, step: "raid" });
        } else if (a === "transfer" || a === "distinction" || a === "deans" || a === "pod") setFlow({ card, step: "pickGroup", kind: a });
      },
    });
  }
  if (d.kind === "credit" || d.kind === "oh" || d.kind === "action") opts.push({ label: `Bank · ${d.value} cr`, on: () => go({ type: "bank", card }), cls: "gold", off: noPlays });
  return opts;
}

export function Sheet({ s, me, flow, setFlow, act, myTurn }: { s: GameState; me: number; flow: Flow; setFlow: (f: Flow | null) => void; act: (a: Action) => void; myTurn: boolean }) {
  const k = s.deck[flow.card];
  const d = DEFS[k];
  const left = playsLeft(s);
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
  let body: ReactNode = null;
  let title = d?.name ?? "Card";

  if ("where" in flow) {
    const here = s.players[me].groups.find((g) => g.cards.includes(flow.card))?.colour;
    const moves = myTurn && d?.kind === "cross" ? placeColours(k).filter((c) => c !== here) : [];
    body = (
      <>
        <div className="sheet-card">
          <div className="big-card">
            <CardFace k={k} />
          </div>
          <div className="sheet-text">
            {d?.flavour && <p className="flav">“{d.flavour}”</p>}
            <p className="rule">{d ? ruleOf(d) : ""}</p>
            {myTurn ? <p className="hint">Moving a cross-listed course is free.</p> : <p className="hint">You can move it on your turn.</p>}
          </div>
        </div>
        <div className="colour-grid">
          {moves.map((c) => (
            <button key={c} className="colour-btn" style={{ background: COLOUR[c].hex, color: COLOUR[c].ink }} onClick={() => go({ type: "move", card: flow.card, colour: c })}>
              Move to {COLOUR[c].short}
            </button>
          ))}
        </div>
      </>
    );
  } else if (flow.step === "enrol") {
    title = `Enrol in ${d.name}`;
    body = (
      <div className="colour-grid">
        {placeColours(k).map((c) => (
          <button key={c} className="colour-btn" style={{ background: COLOUR[c].hex, color: COLOUR[c].ink }} onClick={() => go({ type: "place", card: flow.card, colour: c })}>
            {COLOUR[c].short}
            <small>
              {s.players[me].groups
                .filter((g) => g.colour === c)
                .map((g) => `${validCount(s, g)}/${COLOUR[c].need}`)
                .join(", ") || "new group"}
            </small>
          </button>
        ))}
      </div>
    );
  } else if (flow.step === "oh") {
    const gs = ohGroups(s, me, flow.card);
    const surgeCards = s.players[me].hand.filter((c) => s.deck[c] === "A_surge");
    const maxSurge = Math.min(2, surgeCards.length, left - 1);
    const g = gs.find((x) => x.id === flow.group);
    const tutor = !!d.any && !has(s, me, "h9");
    const amount = g ? fee(s, g) * 2 ** flow.surges + (has(s, me, "h4") ? TUNE.h4Add : 0) : 0;
    const ready = g && (!tutor || flow.target !== undefined);
    title = d.any ? "Private Tutoring" : "Office Hours";
    body = (
      <div className="oh-flow">
        <div className="step">1 · Which group sets the fee?</div>
        <div className="group-pick">
          {gs.map((x) => (
            <button key={x.id} className={`gp ${x.id === flow.group ? "on" : ""}`} style={{ ["--c" as string]: COLOUR[x.colour].hex }} onClick={() => (audio.play("select"), setFlow({ ...flow, group: x.id }))}>
              <span>{COLOUR[x.colour].short}</span> <b>{fee(s, x)} cr</b>
            </button>
          ))}
        </div>
        {tutor && (
          <>
            <div className="step">2 · Who pays?</div>
            <div className="player-pick">
              {others.map((i) => (
                <button key={i} className={`pp ${flow.target === i ? "on" : ""}`} style={{ ["--pc" as string]: seatColour(i) }} onClick={() => (audio.play("select"), setFlow({ ...flow, target: i }))}>
                  <TokenIcon token={seatToken(i)} size={20} /> {name(i)}
                  <small>{tableWorth(s, i)} cr on the table</small>
                </button>
              ))}
            </div>
          </>
        )}
        {maxSurge > 0 && (
          <>
            <div className="step">{tutor ? 3 : 2} · Exam Week Surge?</div>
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
          className="btn primary big"
          disabled={!ready}
          onClick={() => go({ type: "oh", card: flow.card, groupId: flow.group!, surges: surgeCards.slice(0, flow.surges), target: tutor ? flow.target : undefined })}
        >
          {ready ? `Charge ${amount} cr${tutor ? "" : " each"}` : "Choose above"}
        </button>
      </div>
    );
  } else if (flow.step === "pickGroup") {
    const kind = flow.kind;
    title = kind === "transfer" ? "Credit Transfer · take which group?" : kind === "distinction" ? "Distinction · on which group?" : kind === "pod" ? "Study Pod · on which group?" : "Dean's List · on which group?";
    const rows =
      kind === "transfer"
        ? others.map((i) => ({ i, gs: s.players[i].groups.filter((g) => isComplete(s, g)) })).filter((r) => r.gs.length)
        : kind === "pod"
          ? [{ i: me, gs: s.players[me].groups.filter((g) => validCount(s, g) >= 1 && !g.pod) }]
          : [{ i: me, gs: s.players[me].groups.filter((g) => isComplete(s, g) && COLOUR[g.colour].honours && (kind === "distinction" ? !g.distinction : !!g.distinction && !g.deans)) }];
    body = (
      <div className="pick-rows">
        {rows.map((r) => (
          <div key={r.i} className="pick-row">
            {kind === "transfer" && <div className="pr-name" style={{ color: seatColour(r.i) }}>{name(r.i)}</div>}
            <div className="pr-groups">
              {r.gs.map((g) => (
                <button key={g.id} className="pick-group" onClick={() => go(kind === "transfer" ? { type: "transfer", card: flow.card, target: r.i, groupId: g.id } : { type: kind, card: flow.card, groupId: g.id })}>
                  <GroupView s={s} g={g} size="table" still sealed={s.players[r.i].seal === g.id} />
                  {s.players[r.i].seal === g.id && kind === "transfer" && <small className="seal-note">Sealed: the seal will stop it</small>}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  } else if (flow.step === "snipe" || flow.step === "adddrop") {
    const choosingMine = flow.step === "adddrop" && !flow.mine;
    const any = flow.step === "snipe" && !!flow.any;
    title = flow.step === "snipe" ? (any ? "Priority Enrolment · take which course?" : "Waitlist Snipe · take which course?") : choosingMine ? "Add/Drop · give which of yours?" : "Add/Drop · take which of theirs?";
    const only = flow.step === "snipe" ? flow.target : undefined;
    const rows = choosingMine ? [me] : others.filter((i) => only === undefined || i === only);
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
          const gs = s.players[i].groups.filter((g) => any || !isComplete(s, g));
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
                    size="table"
                    still
                    sealed={s.players[i].seal === g.id}
                    pickable={(c) => g.cards.includes(c)}
                    onCard={(c) => {
                      audio.play("select");
                      if (flow.step === "snipe") go({ type: any ? "priority" : "snipe", card: flow.card, target: i, cardId: c });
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
  } else if (flow.step === "clawback") {
    title = "Bursary Clawback · take up to two notes";
    const t = flow.target;
    const bank = t === undefined ? [] : s.players[t].transcript.slice().sort((a, b) => valueOf(s, b) - valueOf(s, a));
    const total = flow.picks.reduce((a, c) => a + valueOf(s, c), 0);
    body = (
      <div className="oh-flow">
        {others.length > 1 && (
          <>
            <div className="step">1 · Whose bank?</div>
            <div className="player-pick">
              {others.map((i) => (
                <button key={i} className={`pp ${t === i ? "on" : ""}`} style={{ ["--pc" as string]: seatColour(i) }} disabled={!s.players[i].transcript.length} onClick={() => (audio.play("select"), setFlow({ ...flow, target: i, picks: [] }))}>
                  <TokenIcon token={seatToken(i)} size={20} /> {name(i)}
                  <small>{s.players[i].transcript.reduce((a, c) => a + valueOf(s, c), 0)} cr banked</small>
                </button>
              ))}
            </div>
          </>
        )}
        {t !== undefined && (
          <>
            <div className="step">{others.length > 1 ? "2 · " : ""}Pick one or two from {name(t)}'s bank</div>
            <div className="pay-cards">
              {bank.map((c) => (
                <Card
                  key={c}
                  k={s.deck[c]}
                  small
                  layout={false}
                  selected={flow.picks.includes(c)}
                  onClick={() => {
                    audio.play("select");
                    const has = flow.picks.includes(c);
                    setFlow({ ...flow, picks: has ? flow.picks.filter((x) => x !== c) : flow.picks.length < 2 ? [...flow.picks, c] : [flow.picks[1], c] });
                  }}
                />
              ))}
            </div>
          </>
        )}
        <button className="btn primary big" disabled={!flow.picks.length || t === undefined} onClick={() => go({ type: "clawback", card: flow.card, target: t!, picks: flow.picks })}>
          {flow.picks.length ? `Claw back ${total} cr` : "Choose above"}
        </button>
      </div>
    );
  } else if (flow.step === "raid" || flow.step === "peek") {
    const raid = flow.step === "raid";
    title = raid ? "Locker Raid · whose locker?" : "Grapevine · peek at whose hand? (you skip your draw and take 1 card)";
    body = (
      <div className="player-pick">
        {others.map((i) => (
          <button key={i} className="pp" style={{ ["--pc" as string]: seatColour(i) }} disabled={!s.players[i].hand.length} onClick={() => go(raid ? { type: "raid", card: flow.card, target: i } : { type: "peek", target: i })}>
            <TokenIcon token={seatToken(i)} size={20} /> {name(i)}
            <small>{s.players[i].hand.length} cards in hand</small>
          </button>
        ))}
      </div>
    );
  } else if (flow.step === "seal") {
    title = "Warden's Seal · protect which group?";
    const mine = s.players[me];
    body = (
      <div className="pick-rows">
        <p className="hint">The seal stops the next card that would take from this group, then breaks. Moving it is free.</p>
        <div className="pr-groups">
          {mine.groups.map((g) => (
            <button key={g.id} className="pick-group" disabled={mine.seal === g.id} onClick={() => go({ type: "seal", groupId: g.id })}>
              <GroupView s={s} g={g} size="table" still sealed={mine.seal === g.id} />
            </button>
          ))}
        </div>
      </div>
    );
  } else if (flow.step === "fine") {
    title = `Library Fine · who pays ${5 + (has(s, me, "h4") ? TUNE.h4Add : 0)} cr?`;
    body = (
      <div className="player-pick">
        {others.map((i) => (
          <button key={i} className="pp" style={{ ["--pc" as string]: seatColour(i) }} onClick={() => go({ type: "fine", card: flow.card, target: i })}>
            <TokenIcon token={seatToken(i)} size={20} /> {name(i)}
            <small>{tableWorth(s, i)} cr on the table</small>
          </button>
        ))}
      </div>
    );
  }

  return (
    <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: "none", transition: { duration: 0.14 } }} onClick={close}>
      <motion.div className="sheet" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0, transition: { duration: 0.14 } }} transition={{ type: "spring", stiffness: 380, damping: 34 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3>{title}</h3>
          <button className="x" onClick={close} aria-label="Close">
            ×
          </button>
        </div>
        {body}
      </motion.div>
    </motion.div>
  );
}
