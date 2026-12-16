// Pieces of the battle table: seat banners, field rows, hands, power seals.
import { AnimatePresence, motion } from "framer-motion";
import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Card, isNumbered, kindOf, tierOf } from "../engine/cards";
import type { FieldCard, GameState, Target } from "../engine/game";
import { canRecharge, powerOf, rechargeOf, seatPower } from "../engine/game";
import type { Ruleset } from "../engine/rules";
import { COMMANDS } from "../engine/generals";
import { CardView } from "./CardView";
import { EASE, rememberRect } from "./fly";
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
  // A spent Command that may yet come back shows how near it is.
  const need = rechargeOf(view.rules);
  const charging = !!cmd && p.commandUsed && need > 0 && canRecharge(view, seat);
  const charge = Math.min(need, p.cmdCharge ?? 0);
  const spent = !!cmd && p.commandUsed && !charging;
  // The moment it returns, make it ring.
  const wasUsed = useRef(p.commandUsed);
  const [back, setBack] = useState(false);
  useEffect(() => {
    if (wasUsed.current && !p.commandUsed) {
      setBack(true);
      const t = window.setTimeout(() => setBack(false), 1800);
      wasUsed.current = p.commandUsed;
      return () => clearTimeout(t);
    }
    wasUsed.current = p.commandUsed;
  }, [p.commandUsed]);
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
          className={`sb-command ${spent ? "used" : ""} ${charging ? "charging" : ""} ${back ? "recharged" : ""} ${props.canCommand ? "ready" : ""}`}
          disabled={!props.canCommand}
          onClick={props.onCommand}
          title={`${cmd.name}: ${cmd.text}${charging ? ` (spent: it returns after ${need - charge} more card${need - charge === 1 ? "" : "s"} from hand)` : spent ? " (spent for this match)" : ""}`}
        >
          <SuitEmblem suit={cmd.suit} size={26} />
          <span>{cmd.name}</span>
          {charging && (
            <em className="sb-charge" aria-label={`${charge} of ${need} cards towards the Command's return`}>
              <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden>
                <circle cx="10" cy="10" r="8" className="ring-bg" />
                <circle cx="10" cy="10" r="8" className="ring-fg" style={{ strokeDasharray: `${(50.27 * charge) / need} 50.27` }} />
              </svg>
              <b>
                {charge}/{need}
              </b>
            </em>
          )}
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
// The hand is plain DOM with CSS transitions: no layout animations, so a card
// answers the pointer at once. Cards slide aside with a small FLIP when the
// hand changes, and a card that leaves flies to the field through ./fly.
type HandFns = {
  onSelect: (id: string) => void;
  onPlay: (id: string) => void;
  onBlocked?: (id: string) => void;
  onDrop?: (id: string) => void;
};

/** Pixels the pointer must travel before a press becomes a drag. */
const DRAG_START = 10;

// Anywhere on the field counts, so long as the card has left the hand.
function overField(x: number, y: number) {
  const hand = document.querySelector(".dock .hand")?.getBoundingClientRect();
  if (hand && y > hand.top + 10) return false;
  return document.elementsFromPoint(x, y).some((el) => el.closest(".battle .side, .battle .midline, .board .side, .board .midline"));
}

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
  // Steady handlers, so that a slot draws itself again only when it changes.
  const fns = useRef<HandFns>(props);
  fns.current = props;
  const stable = useRef<HandFns>({
    onSelect: (id) => fns.current.onSelect(id),
    onPlay: (id) => fns.current.onPlay(id),
    onBlocked: (id) => fns.current.onBlocked?.(id),
    onDrop: (id) => fns.current.onDrop?.(id),
  }).current;
  const sorted = props.cards.slice().sort((a, b) => order(a) - order(b));
  const key = sorted.map((c) => c.id).join(",");
  const box = useRef<HTMLDivElement>(null);
  const lefts = useRef(new Map<string, number>());
  // FLIP: when a card comes or goes, the others glide to their new places.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const next = new Map<string, number>();
    for (const slot of Array.from(el.children) as HTMLElement[]) {
      const id = slot.dataset.id!;
      const x = slot.offsetLeft;
      next.set(id, x);
      const was = lefts.current.get(id);
      if (was !== undefined && Math.abs(was - x) > 1) slot.animate([{ translate: `${was - x}px 0px` }, { translate: "0px 0px" }], { duration: 320, easing: EASE });
    }
    lefts.current = next;
  }, [key]);
  const single = props.selected.length === 1;
  return (
    <div className="hand" ref={box} style={{ ["--n" as any]: n }}>
      {sorted.map((c, i) => {
        const mid = (n - 1) / 2;
        const blocked = !!props.blocked?.has(c.id);
        return (
          <HandSlot
            key={c.id}
            card={c}
            rules={props.rules}
            rot={n > 1 ? (i - mid) * Math.min(4, 28 / n) : 0}
            lift={Math.abs(i - mid) * Math.abs(i - mid) * Math.min(1.6, 14 / n)}
            z={i}
            sel={props.selected.includes(c.id)}
            single={single}
            selectable={props.selectable}
            blocked={blocked}
            canDrag={!!props.onDrop && props.selectable && !blocked}
            isNew={props.newIds.has(c.id)}
            fns={stable}
          />
        );
      })}
    </div>
  );
});

const HandSlot = memo(function HandSlot(p: {
  card: Card;
  rules: Ruleset;
  rot: number;
  lift: number;
  z: number;
  sel: boolean;
  single: boolean;
  selectable: boolean;
  blocked: boolean;
  canDrag: boolean;
  isNew: boolean;
  fns: HandFns;
}) {
  const id = p.card.id;
  const slot = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const rect = useRef<DOMRect | null>(null);
  const press = useRef<{ x: number; y: number; pid: number } | null>(null);
  const dragging = useRef(false);
  const swallow = useRef(false);
  const [held, setHeld] = useState(false);
  const latest = useRef(p);
  latest.current = p;

  // Leaving the hand: remember where the card stood, so it may fly from there.
  useLayoutEffect(() => () => rememberRect(id, wrap.current?.querySelector(".cardv") ?? wrap.current), [id]);

  const tilt = (x: number, y: number) => {
    const el = slot.current;
    if (!el) return;
    el.style.setProperty("--tx", `${(-y * 14).toFixed(1)}deg`);
    el.style.setProperty("--ty", `${(x * 16).toFixed(1)}deg`);
    el.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(0)}%`);
    el.style.setProperty("--gy", `${((y + 0.5) * 100).toFixed(0)}%`);
  };

  const endDrag = (e: PointerEvent, cancel = false) => {
    const w = wrap.current;
    const wasDragging = dragging.current;
    press.current = null;
    dragging.current = false;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    if (!wasDragging || !w) return;
    swallow.current = true;
    window.setTimeout(() => (swallow.current = false), 80);
    document.body.classList.remove("card-held", "card-over-field");
    const ok = !cancel && overField(e.clientX, e.clientY) && latest.current.canDrag;
    if (ok) {
      // Stay where it was let go; the play takes it from here. Should the
      // play not be taken after all, come home.
      latest.current.fns.onDrop?.(id);
      window.setTimeout(() => wrap.current && wrap.current.style.translate && home(), 400);
      return;
    }
    home();
  };
  const home = () => {
    const w = wrap.current;
    if (!w) return;
    const from = w.style.translate || "0px 0px";
    w.style.translate = "";
    setHeld(false);
    w.animate([{ translate: from }, { translate: "0px 0px" }], { duration: 220, easing: EASE });
  };
  const onMove = (e: PointerEvent) => {
    const pr = press.current;
    const w = wrap.current;
    if (!pr || !w || e.pointerId !== pr.pid) return;
    const dx = e.clientX - pr.x;
    const dy = e.clientY - pr.y;
    if (!dragging.current) {
      if (Math.hypot(dx, dy) < DRAG_START) return;
      dragging.current = true;
      setHeld(true);
      document.body.classList.add("card-held");
    }
    e.preventDefault();
    w.style.translate = `${dx}px ${dy}px`;
    document.body.classList.toggle("card-over-field", overField(e.clientX, e.clientY));
  };
  const onUp = (e: PointerEvent) => endDrag(e);
  const onCancel = (e: PointerEvent) => endDrag(e, true);

  // If the slot goes while held (the card was played), tidy up after it.
  useEffect(
    () => () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      if (dragging.current) document.body.classList.remove("card-held", "card-over-field");
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const onClick = !p.selectable
    ? undefined
    : p.blocked
      ? () => p.fns.onBlocked?.(id)
      : () => {
          if (swallow.current) return;
          if (p.sel && p.single) p.fns.onPlay(id);
          else p.fns.onSelect(id);
        };

  return (
    <div
      ref={slot}
      data-id={id}
      className={`hand-slot ${p.sel ? "sel" : ""} ${held ? "held" : ""}`}
      style={{ ["--rot" as any]: `${p.rot}deg`, ["--lift" as any]: `${p.lift}px`, zIndex: p.sel ? 50 : p.z }}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") rect.current = e.currentTarget.getBoundingClientRect();
      }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || dragging.current) return;
        const r = (rect.current ??= e.currentTarget.getBoundingClientRect());
        tilt((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => {
        rect.current = null;
        tilt(0, 0);
      }}
    >
      <div
        ref={wrap}
        className={`drag-wrap ${p.canDrag ? "can-drag" : ""}`}
        onPointerDown={(e) => {
          swallow.current = false;
          if (!p.canDrag || (e.pointerType === "mouse" && e.button !== 0)) return;
          press.current = { x: e.clientX, y: e.clientY, pid: e.pointerId };
          window.addEventListener("pointermove", onMove, { passive: false });
          window.addEventListener("pointerup", onUp);
          window.addEventListener("pointercancel", onCancel);
        }}
      >
        <CardView card={p.card} rules={p.rules} className="hand-card" selected={p.sel} dim={!p.selectable || p.blocked} onClick={onClick} enterFrom={p.isNew ? "deck" : null} layout={false} />
      </div>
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
