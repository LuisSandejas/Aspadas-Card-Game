// Pieces of the battle table: seat banners, field rows, hands, power seals.
import { AnimatePresence, motion } from "framer-motion";
import { memo, useRef, useState } from "react";
import { type Card, isNumbered, kindOf, tierOf } from "../engine/cards";
import type { FieldCard, GameState, Target } from "../engine/game";
import { powerOf, seatPower } from "../engine/game";
import type { Ruleset } from "../engine/rules";
import { COMMANDS } from "../engine/generals";
import { CardView } from "./CardView";
import { Portrait } from "./art/Portrait";
import { SuitEmblem } from "./art/Emblems";
import { tierTitle, useCardSet } from "./art/sets";
import type { SeatInfo } from "../game/match";

// ── Seat banner ─────────────────────────────────────────────────────────────
export const SeatBanner = memo(function SeatBanner(props: {
  info: SeatInfo;
  seat: number;
  view: GameState;
  active: boolean;
  thinking: boolean;
  mine: boolean;
  canCommand: boolean;
  onCommand?: () => void;
  side: "top" | "bottom";
  quote?: string | null;
}) {
  const { info, view, seat } = props;
  const p = view.seats[seat];
  const team = view.teams[p.team];
  const cmd = p.command ? COMMANDS[p.command] : null;
  return (
    <div className={`seat-banner ${props.side} ${props.active ? "active" : ""} ${p.passed ? "passed" : ""}`}>
      <div className="sb-portrait">
        <Portrait p={info.portrait} />
        {props.thinking && (
          <div className="sb-thinking" aria-label="thinking">
            <i />
            <i />
            <i />
          </div>
        )}
      </div>
      <div className="sb-info">
        <div className="sb-name">{info.name}</div>
        <div className="sb-meta">
          <span className="gems" title={`${team.wins} round${team.wins === 1 ? "" : "s"} won`}>
            {[0, 1].map((i) => (
              <span key={i} className={`gem ${i < team.wins ? "on" : ""}`} />
            ))}
          </span>
          <span className="sb-hand" title="Cards in hand">
            <svg viewBox="0 0 20 24" width="14" height="17" aria-hidden>
              <rect x="1" y="1" width="14" height="20" rx="2" fill="#6e1b1d" stroke="#d4a948" />
              <rect x="5" y="3" width="14" height="20" rx="2" fill="#6e1b1d" stroke="#d4a948" />
            </svg>
            {p.hand.length}
          </span>
          {p.passed && <span className="sb-passed">Holds the line</span>}
        </div>
      </div>
      {cmd && (
        <button
          className={`sb-command ${p.commandUsed ? "used" : ""} ${props.canCommand ? "ready" : ""}`}
          disabled={!props.canCommand}
          onClick={props.onCommand}
          title={`${cmd.name}: ${cmd.text}${p.commandUsed ? " (used)" : ""}`}
        >
          <SuitEmblem suit={cmd.suit} size={26} />
          <span>{cmd.name}</span>
        </button>
      )}
      <AnimatePresence>
        {props.quote && (
          <motion.div key={props.quote} className={`quote ${props.side}`} initial={{ opacity: 0, y: props.side === "top" ? -8 : 8, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}>
            “{props.quote}”
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

// ── Power seal ──────────────────────────────────────────────────────────────
export function PowerSeal({ value, lead, label }: { value: number; lead: boolean; label: string }) {
  return (
    <div className={`power-seal ${lead ? "lead" : ""}`} aria-label={`${label} power ${value}`}>
      <AnimatePresence mode="popLayout">
        <motion.span key={value} initial={{ y: -14, opacity: 0, scale: 1.4 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 14, opacity: 0 }} transition={{ type: "spring", stiffness: 400, damping: 26 }}>
          {value}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

// Field rows: the numbered piles and the special cards.
function pileOf(f: FieldCard): 1 | 2 | 3 {
  if (f.stunned) return 1; // stunned cards fall to the pile of 1 power, as in the tabletop rules
  return tierOf(f.card) as 1 | 2 | 3;
}


export const FieldRows = memo(function FieldRows(props: {
  view: GameState;
  seat: number;
  rules: Ruleset;
  flip: boolean;
  targets: Target[];
  onTarget: (t: Target) => void;
  newIds: Set<string>;
  fromTop: boolean;
}) {
  const { view, seat, rules } = props;
  const set = useCardSet();
  const field = view.seats[seat].field;
  const numbered = field.filter((f) => isNumbered(f.card));
  const specials = field.filter((f) => !isNumbered(f.card));
  const isT = (id: string) => props.targets.some((t) => t.seat === seat && t.id === id);
  const card = (f: FieldCard) => (
    <CardView
      key={f.card.id}
      card={f.card}
      rules={rules}
      power={powerOf(f, rules)}
      stunned={f.stunned}
      prot={f.prot}
      blessed={f.blessed}
      conscript={f.conscript}
      compact
      className="field-card"
      target={isT(f.card.id)}
      onClick={isT(f.card.id) ? () => props.onTarget({ seat, id: f.card.id }) : undefined}
      enterFrom={props.newIds.has(f.card.id) ? (props.fromTop ? "top" : "bottom") : null}
    />
  );
  const numRow = (
    <div className="row row-num">
      {[1, 2, 3].map((t) => {
        const cs = numbered.filter((f) => pileOf(f) === t);
        const sum = cs.reduce((a, f) => a + powerOf(f, rules), 0);
        return (
          <div className="pile" key={t}>
            <div className="pile-label">
              {tierTitle(t as 1 | 2 | 3, set)}
              {sum > 0 && <b>{sum}</b>}
            </div>
            <div className="pile-cards" style={{ ["--n" as any]: cs.length }}>
              <AnimatePresence mode="popLayout">{cs.map(card)}</AnimatePresence>
            </div>
          </div>
        );
      })}
    </div>
  );
  const specRow = (
    <div className="row row-spec">
      <div className="pile-label spec">Royals · Aces · Jokers</div>
      <div className="pile-cards spec" style={{ ["--n" as any]: specials.length }}>
        <AnimatePresence mode="popLayout">{specials.map(card)}</AnimatePresence>
      </div>
    </div>
  );
  return <div className={`field ${props.flip ? "flip" : ""}`}>{props.flip ? [<div key="s">{specRow}</div>, <div key="n">{numRow}</div>] : [<div key="n">{numRow}</div>, <div key="s">{specRow}</div>]}</div>;
});

export function seatTotal(view: GameState, seat: number) {
  return seatPower(view, seat);
}

// ── My hand ─────────────────────────────────────────────────────────────────
export const Hand = memo(function Hand(props: {
  cards: Card[];
  rules: Ruleset;
  selectable: boolean;
  selected: string[];
  onSelect: (id: string) => void;
  onPlay: (id: string) => void;
  newIds: Set<string>;
  /** Cards that may not leave the hand just now (a second Espiya in one round). */
  blocked?: Set<string>;
  onBlocked?: (id: string) => void;
  /** Drag a card out of the hand onto the battlefield to deploy it. */
  onDrop?: (id: string) => void;
}) {
  const n = props.cards.length;
  const dragged = useRef(false);
  const [held, setHeld] = useState<string | null>(null);
  // Anywhere on the field counts, so long as the card has left the hand.
  const onField = (x: number, y: number) => {
    const hand = document.querySelector(".dock .hand")?.getBoundingClientRect();
    if (hand && y > hand.top + 10) return false;
    return document.elementsFromPoint(x, y).some((el) => el.closest(".battle .side, .battle .midline, .board .side, .board .midline"));
  };
  const sorted = props.cards.slice().sort((a, b) => order(a) - order(b));
  return (
    <div className="hand" style={{ ["--n" as any]: n }}>
      {/* No exit animation here: a played card flies to the field through its layoutId,
          and an exiting slot left behind (after a drag) would sit over the hand and eat clicks. */}
      <>
        {sorted.map((c, i) => {
          const mid = (n - 1) / 2;
          const rot = n > 1 ? (i - mid) * Math.min(4, 28 / n) : 0;
          const lift = Math.abs(i - mid) * Math.abs(i - mid) * Math.min(1.6, 14 / n);
          const sel = props.selected.includes(c.id);
          return (
            <div
              key={c.id}
              className={`hand-slot ${sel ? "sel" : ""} ${held === c.id ? "held" : ""}`}
              style={{ ["--rot" as any]: `${rot}deg`, ["--lift" as any]: `${lift}px`, zIndex: sel ? 50 : i }}
              onPointerDownCapture={() => (dragged.current = false)}
              onPointerMove={(e) => {
                if (e.pointerType !== "mouse") return;
                const r = e.currentTarget.getBoundingClientRect();
                const x = (e.clientX - r.left) / r.width - 0.5;
                const y = (e.clientY - r.top) / r.height - 0.5;
                e.currentTarget.style.setProperty("--tx", `${(-y * 14).toFixed(1)}deg`);
                e.currentTarget.style.setProperty("--ty", `${(x * 16).toFixed(1)}deg`);
                e.currentTarget.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(0)}%`);
                e.currentTarget.style.setProperty("--gy", `${((y + 0.5) * 100).toFixed(0)}%`);
              }}
              onPointerLeave={(e) => {
                e.currentTarget.style.setProperty("--tx", "0deg");
                e.currentTarget.style.setProperty("--ty", "0deg");
              }}
            >
              <motion.div
                className="drag-wrap"
                drag={!!props.onDrop && props.selectable && !props.blocked?.has(c.id)}
                dragSnapToOrigin
                dragMomentum={false}
                dragElastic={0.6}
                whileDrag={{ scale: 1.03, rotate: -2 }}
                onDragStart={() => {
                  setHeld(c.id);
                  document.body.classList.add("card-held");
                }}
                onDrag={(e) => {
                  const pe = e as PointerEvent;
                  document.body.classList.toggle("card-over-field", onField(pe.clientX, pe.clientY));
                }}
                onDragEnd={(e, info) => {
                  const pe = e as PointerEvent;
                  // A wobble while clicking is still a click; only a real drag swallows it.
                  dragged.current = Math.hypot(info.offset.x, info.offset.y) > 14;
                  const ok = onField(pe.clientX, pe.clientY);
                  document.body.classList.remove("card-held", "card-over-field");
                  setHeld(null);
                  if (ok) props.onDrop?.(c.id);
                  setTimeout(() => (dragged.current = false), 60);
                }}
              >
                <CardView
                  card={c}
                  rules={props.rules}
                  className="hand-card"
                  selected={sel}
                  dim={!props.selectable || !!props.blocked?.has(c.id)}
                  onClick={
                    props.selectable
                      ? props.blocked?.has(c.id)
                        ? () => props.onBlocked?.(c.id)
                        : () => {
                            if (dragged.current) return;
                            if (sel && props.selected.length === 1) props.onPlay(c.id);
                            else props.onSelect(c.id);
                          }
                      : undefined
                  }
                  enterFrom={props.newIds.has(c.id) ? "deck" : null}
                />
              </motion.div>
            </div>
          );
        })}
      </>
    </div>
  );
});

function order(c: Card): number {
  const k = kindOf(c);
  const s = c.suit ? "OCLB".indexOf(c.suit) : 4;
  if (k === "numbered") return (c.rank as number) * 10 + s;
  if (k === "ace") return 200 + s;
  if (k === "royal") return 300 + "JQK".indexOf(c.rank as string) * 10 + s;
  return 500;
}

// ── Opponent hand (card backs) ──────────────────────────────────────────────
export function OppHand({ count, small }: { count: number; small?: boolean }) {
  return (
    <div className={`opp-hand ${small ? "small" : ""}`} style={{ ["--n" as any]: count }}>
      <AnimatePresence>
        {Array.from({ length: count }, (_, i) => (
          <motion.div key={i} className="opp-card" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} style={{ ["--i" as any]: i }}>
            <CardViewBack />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

import { CardBack } from "./art/CardFace";
const CardViewBack = memo(() => <CardBack />);
